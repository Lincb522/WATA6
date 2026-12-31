import * as T from 'three'
import {seedRandom} from './model.js'

// A tile of impact sites covers 24 m of pavement. Both the surface normal and
// the airborne beads use these exact byte values and the same clock.
const impactData = new Uint8Array(64*16*4)
const random = seedRandom(572824)
for(let i=0;i<impactData.length;i++) impactData[i]=Math.floor(random()*256)
export const impactMap = new T.DataTexture(impactData,64,16)
impactMap.wrapS=impactMap.wrapT=T.RepeatWrapping
impactMap.minFilter=impactMap.magFilter=T.NearestFilter
impactMap.needsUpdate=true

export const impactGLSL = `
vec2 siteOffset(vec4 seed){return .5+.304*(seed.xy-.5);}
float siteAge(float t,vec4 seed){return fract(t*(1.35+.87*seed.y)+seed.z);}
float sitePower(float rain,vec4 seed){return smoothstep(0.,.17,1.17*rain-seed.w);}
`

const common = `
uniform float rain,wet,clockTime,wind,storm,dusk,veil;
uniform vec2 drift, rider;
uniform float speed;
uniform vec3 cameraV;
uniform mat3 oldBasis;
uniform float inverseDt;
varying vec2 shape;
varying float amount;
varying vec3 tint;
void cull(){
  amount=0.;
  tint=vec3(0.);
  shape=vec2(0.);
  gl_Position=vec4(2.,2.,2.,1.);
}
vec3 dropColor(){
  return mix(vec3(.78,.91,1.12),vec3(.54,.733,.96),storm)*(1.-.46*dusk);
}
`

const rainVertex=common+`
attribute vec4 seed;
attribute vec4 params;
void main(){
  float rank=params.z;
  float activeRain=smoothstep(0.,.21,rain*1.21-rank);
  if(activeRain<.002){cull();return;}
  float extent=params.w;
  vec3 size=vec3(extent,extent*.84,extent);
  float speedY=5.55+3.97*params.y;
  float slip=.64+.49*params.x;
  float phase=seed.w*6.283185+clockTime*1.86;
  vec3 offset=vec3(drift.x*slip+.093*sin(phase),-clockTime*speedY,drift.y*slip+.066*cos(phase));
  // Wrap in world coordinates at the edges, never glue the field to the lens.
  vec3 rel=mod(seed.xyz*size+offset-cameraPosition+.5*size,size)-.5*size;
  vec3 p=mat3(viewMatrix)*rel;
  float depth=-p.z;
  if(depth<.38){cull();return;}
  vec3 v=vec3(-wind*3.47*slip+.173*cos(phase),-speedY,-wind*1.29*slip-.123*sin(phase));
  // The shutter streak includes both truck motion and camera rotation.
  vec3 screenV=mat3(viewMatrix)*(v-cameraV)+(p-oldBasis*rel)*inverseDt;
  float shutter=.015+.014*seed.x;
  vec3 trail=screenV*shutter;
  trail*=min(1.,.475/max(.0001,length(trail)));
  vec2 projected=trail.xy-trail.z*p.xy/p.z;
  vec2 across=normalize(vec2(-projected.y,projected.x)+vec2(.000001,0.));
  float softness=1.-smoothstep(.36,2.17,depth);
  float radius=.00132+.00303*seed.w*seed.w+.0027*softness;
  float width=max(radius,.00114*depth/projectionMatrix[1][1]);
  p+=trail*(position.y*.5);
  p.xy+=position.x*width*across;
  gl_Position=projectionMatrix*vec4(p,1.);
  shape=position.xy;
  float edge=max(abs(rel.x),max(abs(rel.z),abs(rel.y)/.84))/extent;
  float fade=(1.-smoothstep(.411,.5,edge))*smoothstep(.38,1.32,depth);
  fade*=exp(-depth*(.019+.018*veil));
  float opacity=(.183+.376*seed.w)*(.77+.23*rain)*mix(1.,.49,softness);
  amount=activeRain*opacity*sqrt(radius/width)*fade;
  tint=dropColor()*(.74+.46*seed.x);
}
`

const rainFragment=`
varying vec2 shape;
varying vec3 tint;
varying float amount;
void main(){
  float q=1.-abs(shape.x);
  float fade=smoothstep(0.,.36,1.-abs(shape.y));
  float alpha=amount*q*fade*(.75+.25*shape.y);
  gl_FragColor=vec4(tint,alpha);
}
`

const splashVertex=common+impactGLSL+`
attribute vec4 site;
attribute vec4 seed;
attribute vec3 params;
void main(){
  vec3 p;
  float alpha,radius;
  if(params.z<.5){
    float power=sitePower(rain,seed);
    float age=siteAge(clockTime,seed)/(1.35+.87*seed.y);
    float duration=.135+.13*params.y;
    if(power<.01 || age>duration){cull();return;}
    vec2 h=(site.xy+siteOffset(seed))*.375;
    h.x=mod(h.x-rider.x+12.,24.)-12.+rider.x;
    float a=site.z;
    float d=(.16+.39*site.w)*age;
    h+=vec2(cos(a),sin(a))*d;
    float height=.006+4.905*age*(duration-age);
    p=vec3(h.x,height,h.y);
    alpha=(.31+.4*params.x)*power*(1.-smoothstep(.41,1.,age/duration));
    radius=.0028+.006*params.x;
  }else{
    // The tyres release fine spray at the trailing edge of each contact patch.
    float scale=clamp(speed*.185,0.,1.32);
    float power=wet*smoothstep(.3,2.,speed);
    float age=fract(clockTime*(2.91+site.w)+seed.z);
    if(seed.w>power || age>.91){cull();return;}
    float sx=site.x-(.031+.116*seed.x)-age*(.17+.396*seed.x)*scale;
    float sz=site.y*(.021+age*(.052+.194*seed.y));
    float height=.008+age*(.91-age)*(.086+.39*params.y)*scale;
    p=vec3(rider.x+sx,height,rider.y+sz);
    alpha=(.23+.43*params.x)*(1.-smoothstep(.18,.91,age))*power;
    radius=.0021+.0048*params.x;
  }
  vec4 eye=viewMatrix*vec4(p,1.);
  float depth=-eye.z;
  if(depth<.14 || depth>14.){cull();return;}
  float width=max(radius,.00114*depth);
  eye.xy+=position.xy*width*vec2(.84,1.15+.52*params.y);
  gl_Position=projectionMatrix*eye;
  shape=position.xy;
  amount=alpha*radius/width*(1.-smoothstep(6.,14.,depth));
  tint=dropColor()*1.38;
}
`

const splashFragment=`
varying vec2 shape;
varying vec3 tint;
varying float amount;
void main(){
  float d=dot(shape,shape);
  float ring=smoothstep(.1,.51,d)*(1.-smoothstep(.54,.94,d));
  float glint=1.-smoothstep(.02,.461,dot(shape-vec2(-.19,.25),shape-vec2(-.19,.25)));
  gl_FragColor=vec4(tint,amount*(.31*ring+.96*glint));
}
`

export function createRain(scene){
  const group=new T.Group()
  group.name='Rain and road spray'
  group.visible=false
  scene.add(group)
  const rand=seedRandom(193173)
  const u={
    rain:{value:0},wet:{value:0},clockTime:{value:0},wind:{value:0},storm:{value:0},
    dusk:{value:0},veil:{value:0},speed:{value:0},rider:{value:new T.Vector2()},
    drift:{value:new T.Vector2()},cameraV:{value:new T.Vector3()},
    oldBasis:{value:new T.Matrix3()},inverseDt:{value:0}
  }
  function layer(name,vs,fs,sets){
    const geometry=new T.InstancedBufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    geometry.setIndex([0,1,2,0,2,3])
    for(const [key,data,dim] of sets){
      geometry.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(data),dim))
    }
    geometry.instanceCount=sets[0][1].length/sets[0][2]
    const material=new T.ShaderMaterial({
      vertexShader:vs,fragmentShader:fs,uniforms:u,transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.frustumCulled=false
    mesh.renderOrder=3
    group.add(mesh)
    return mesh
  }
  const keys=[],shape=[]
  for(const [extent,count] of [[8.6,1690],[22,7630],[49,3470]]) {
    for(let i=0;i<count;i++){
      keys.push(rand(),rand(),rand(),rand())
      shape.push(rand(),rand(),rand(),extent)
    }
  }
  const falling=layer('Windblown rain',rainVertex,rainFragment,[['seed',keys,4],['params',shape,4]])
  const sites=[],phases=[],params=[]
  for(let x=0;x<64;x++) for(let z=-7;z<7;z++){
    const i=4*(x+((z+16)%16)*64)
    const values=Array.from(impactData.subarray(i,i+4),q=>q/255)
    const a=rand()*Math.PI*2
    for(let j=0;j<3;j++){
      sites.push(x,z,a+j*2.09+rand()*.56,rand())
      phases.push(...values)
      params.push(rand(),rand(),0)
    }
  }
  for(const wheel of [-.64,.64]) for(let i=0;i<74;i++){
    sites.push(wheel,rand()<.5?-1:1,0,rand())
    phases.push(rand(),rand(),rand(),rand())
    params.push(rand(),rand(),1)
  }
  const spray=layer('Raindrop impacts and tyre spray',splashVertex,splashFragment,
    [['site',sites,4],['seed',phases,4],['params',params,3]])
  const previous=new T.Vector3(),oldRot=new T.Quaternion(),current=new T.Vector3(),rotation=new T.Quaternion()
  let last=NaN
  function update(t,camera,weather={},x=0,z=0,speed=4.8,flight=0){
    const {rain=0,wet=rain,wind=.22,storm=0,dusk=0,fog=0}=weather
    falling.visible=rain>.001
    spray.visible=rain>.001 || wet>.01 && speed>.35
    group.visible=falling.visible || spray.visible
    if(!group.visible){last=NaN;return}
    camera.updateWorldMatrix(true,false)
    current.setFromMatrixPosition(camera.matrixWorld)
    rotation.setFromRotationMatrix(camera.matrixWorld)
    const dt=t-last
    const moving=dt>.00025 && dt<.25
    const stable=moving && previous.distanceToSquared(current)<dt*dt*576 && rotation.angleTo(oldRot)<dt*3.45
    if(stable){
      u.cameraV.value.subVectors(current,previous).multiplyScalar(1/dt)
      u.inverseDt.value=1/dt
    }else{
      u.cameraV.value.set(speed,0,0)
      u.inverseDt.value=0
    }
    if(moving){
      u.drift.value.x-=3.47*wind*dt
      u.drift.value.y-=1.29*wind*dt
    }else if(dt!==0)u.drift.value.set(-3.47*wind*t,-1.29*wind*t)
    u.clockTime.value=t
    u.rider.value.set(x,z)
    u.rain.value=rain
    u.wind.value=wind
    u.storm.value=storm
    u.wet.value=wet*(1.-flight)
    u.speed.value=speed
    u.dusk.value=dusk
    u.veil.value=fog
    if(stable)u.oldBasis.value.setFromMatrix4(oldRotMatrix)
    oldRotMatrix.copy(camera.matrixWorldInverse)
    oldRot.copy(rotation)
    previous.copy(current)
    last=t
  }
  const oldRotMatrix=new T.Matrix4()
  return {group,update}
}
