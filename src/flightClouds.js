// The local cloud volume uses true metres even where the scene graph compresses
// altitude. Marching in a separate linear-light buffer keeps the cost independent
// of MSAA and of a 4K back buffer. Only the final composite is screen-sized.
import * as T from 'three'
import {seedRandom,clamp,smooth,mix} from './model.js'
import {buildSteps,requestArt,saveArt,consumeArt} from './regionPrep.js'
import {approachScale} from './groundBlend.js'

const N=160,H=40,plane=N*N,key='flight/cumulus-v1',period=21800
const {min,max,floor,exp}=Math

// Smooth periodic 3D octave. Use two horizontal noise grids per slice, so the
// prewarm job can yield every few milliseconds on a slower phone.
function* octave(out,nz,m,mz,weight,rnd){
 const lattice=Float32Array.from({length:m*m*mz},()=>rnd()-.5)
 const i0=new Uint16Array(N),i1=new Uint16Array(N),w=new Float32Array(N)
 for(let i=0;i<N;i++){
   const x=i*m/N,a=floor(x)
   i0[i]=a;i1[i]=(a+1)%m;w[i]=smooth(0,1,x-a)
 }
 for(let k=0;k<nz;k++){
   const z=k*mz/nz,j=floor(z),q=smooth(0,1,z-j),lo=j*m*m,hi=(j+1)%mz*m*m
   let off=plane*k
   for(let y=0;y<N;y++){
     const a=i0[y]*m,b=i1[y]*m,t=w[y]
     for(let x=0;x<N;x++){
       const r=i0[x],s=i1[x]
       const g=mix(mix(lattice[lo+a+r],lattice[lo+a+s],w[x]),mix(lattice[lo+b+r],lattice[lo+b+s],w[x]),t)
       const h=mix(mix(lattice[hi+a+r],lattice[hi+a+s],w[x]),mix(lattice[hi+b+r],lattice[hi+b+s],w[x]),t)
       out[off++]+=weight*mix(g,h,q)
     }
   }
   if(k%6===5)yield
 }
}

// R = droplet density. G = light arriving through the volume from the sun.
// BA = tileable fine turbulence, sampled at independent length scales by the
// ray marcher to erode silhouettes and break up long-range repetition.
function* weatherVolume(){
 const size=plane*H,data=new Uint8Array(size*4)
 const cover=new Float32Array(plane),field=new Float32Array(size)
 const rnd=seedRandom(118239)
 for(let i=0;i<5;i++)yield* octave(cover,1,5<<i,1,1.14*.61**i,rnd)
 for(let i=0;i<4;i++)yield* octave(field,H,10<<i,2<<i,.97*.61**i,rnd)
 for(let k=0;k<H;k++){
   const v=(k+.5)/H
   for(let i=0;i<plane;i++){
     const j=k*plane+i,tower=cover[i]+field[j]*.84
     const shape=tower+.26-.76*v-.52*v*v-7*max(0,.13-v)
     const d=smooth(-.12,.52,shape)*smooth(.002,.091,v)*(1-smooth(.895,1,v))
     data[4*j]=255*d
   }
   if(k%6===5)yield
 }
 // Recurrence along the site's sunlight vector (-.091,.246,.946).
 // Optical depth from the preceding slice is bilinearly interpolated along
 // the slanted light path, not from a vertical height map.
 const p=3400/H*N/period,dx=-.091/.246*p,dz=.946/.246*p
 const ux=floor(dx),uz=floor(dz),a=dx-ux,b=dz-uz
 for(let k=H-1;k>=0;k--){
   for(let y=0;y<N;y++){
     const row0=(y+uz+N)%N,row1=(row0+1)%N
     const hi=(k+1)*plane+row0*N,lo=(k+1)*plane+row1*N
     for(let x=0;x<N;x++){
       const i=k*plane+y*N+x,r=(x+ux+N)%N,s=(r+1)%N
       const along=k===H-1?0:mix(mix(field[hi+r],field[hi+s],a),mix(field[lo+r],field[lo+s],a),b)
       const density=data[4*i]/255
       field[i]=along*.92+density
       const tau=along+.37*density
       data[4*i+1]=255*(.67*exp(-1.21*tau)+.33*exp(-.22*tau))
     }
   }
   if(k%6===0)yield
 }
 for(let c=2;c<4;c++){
   field.fill(0)
   for(let i=0;i<3;i++)yield* octave(field,H,(c===2?12:20)<<i,4<<i,.94*.59**i,rnd)
   for(let i=0;i<size;i++)data[4*i+c]=255*clamp(.5+field[i])
   yield
 }
 saveArt(key,data)
 return data
}

// Shared arithmetic, with explicit LOD in every divergent branch. Non-uniform
// step spacing keeps nearby mist detailed during the crossing. Output is a
// premultiplied integral of in-scattering until the final division by opacity.
const marchBody=`
 vec3 d=normalize(ray);
 float h=eye.y;
 float mu=clamp(dot(sun,d),0.,1.);
 float silver=pow(mu,9.)*.55+pow(mu,74.)*1.37;
 float farLimit=31500.+max(0.,h-4500.)*2.51;
 
 float slope=d.y;
 if(abs(slope)<.00001){slope=.00001;}
 float nearT=(1200.-h)/slope;
 float farT=(4600.-h)/slope;
 float startT=max(12.,min(nearT,farT));
 float endT=min(farLimit,max(nearT,farT));
 float trans=1.;
 vec3 light=vec3(0.);
 vec3 daylight=vec3(1.24,1.19,1.12);
 vec3 veil=vec3(.56,.76,1.)+.25*vec3(silver);
 float jitter=fract(52.982*fract(dot(floor(st*budget.xy),vec2(.06711056,.00583715))));
 if(endT>startT){
   float count=min(budget.z,12.+(endT-startT)*.0096);
   float skew=.79*(1.-smoothstep(0.,5800.,startT));
   float last=startT;
   for(int i=0;i<68;i++){
     if(float(i)>=count||trans<.012){break;}
     float t=min(1.,(float(i)+1.)/count);
     float nextT=mix(startT,endT,t*(1.-skew+skew*t));
     float delta=nextT-last;
     float dist=last+delta*(.22+.56*fract(jitter+float(i)*.618034));
     last=nextT;
     vec3 p=eye.xyz+d*dist;
     float v=(p.y-1200.)/3400.+dist*dist*(1.-d.y*d.y)/43322800000.;
     if(v<=.01||v>=.99){continue;}
     vec2 curl=VOL(vec3(p.xz/137000.,.46)).ba-vec2(.5);
     vec2 loc=(p.xz+3010.*curl)/21800.;
     vec2 cloud=VOL(vec3(loc,v)).rg;
     if(cloud.r<.008){continue;}
     vec3 q=vec3(p.xz,p.y)/vec3(3450.,3450.,1320.);
     vec2 rolls=VOL(q).ba-vec2(.5);
     float edge=rolls.x*.56+rolls.y*.31;
     if(dist<12000.){
       edge+=(VOL(q*3.79).a-.5)*.151*(1.-smoothstep(6000.,12000.,dist));
     }
     float density=cloud.r*smoothstep(.024,.49,cloud.r+edge);
     float aerial=(1.-smoothstep(farLimit*.52,farLimit,dist));
     float depth=density*delta*.0042*aerial*budget.w;
     float absorbed=1.-exp(-depth);
     float lit=clamp(cloud.g+.31*edge,0.,1.);
     vec3 ambient=vec3(.134,.189,.278)+vec3(.26,.29,.32)*(v+.52*edge);
     vec3 direct=daylight*(.87+silver*(1.-.71*density))*lit;
     float mist=1.-exp(-.000034*dist*(1.-.42*smoothstep(4500.,16500.,h)));
     vec3 radiance=mix(ambient+direct,veil,.81*mist);
     light+=trans*absorbed*radiance;
     trans*=1.-absorbed;
   }
 }
 // High, sheared ice streaks above cumulus. Suppress the projection only
 // while the camera is crossing this very thin sheet at 9.7 km.
 float silkT=(9700.-h)/slope;
 if(silkT>0.&&silkT<127000.){
    vec2 q=eye.xz+d.xz*silkT;
    vec3 wind=vec3((q.x+.39*q.y)/115000.,(q.y-.23*q.x)/29000.,.72);
    vec2 high=VOL(wind).ba;
    vec2 tuft=VOL(wind*2.13+vec3(high.x*.08,high.y*.06,0.)).ba;
    float ice=smoothstep(.49,.96,high.x*.6+high.y*.19+tuft.x*.21);
    float a=ice*.252*smoothstep(0.,670.,abs(9700.-h))*(1.-smoothstep(69000.,127000.,silkT));
    vec3 white=vec3(.8,.92,1.02)+vec3(silver*.5);
    if(h>9700.){light=mix(light,white,a);}
    else{light+=trans*a*white;}
    trans*=1.-a;
 }
 // Ground intercepted by this ray. Read the integrated sunlight at the
 // lowest voxel, shifted by the solar slope from the surface. Accumulate
 // the shadow *behind* the clouds, never over their illuminated tops.
 if(d.y<-.005&&h<20000.&&trans>.01){
   float groundT=-h/d.y;
   if(groundT<20000.){
     vec2 foot=eye.xz+d.xz*groundT+sun.xz*(1242.5/max(.12,sun.y));
     vec2 shear=VOL(vec3(foot/137000.,.46)).ba-vec2(.5);
     vec2 projected=(foot+3010.*shear)/21800.;
     float through=VOL(vec3(projected,.0125)).g;
     float fade=(1.-smoothstep(4800.,20000.,groundT))*smoothstep(150.,980.,h);
     float shade=.235*(1.-through)*fade;
     light+=vec3(.012,.026,.049)*trans*shade;
     trans*=1.-shade;
   }
 }
 return vec4(light,1.-trans);
`

function cloudSource(gpu){
 const src=marchBody.replace(/VOL\((.*)\)\./g,(_,p)=>gpu?
   'textureSampleLevel(field,rep,'+p+',0.).':'textureLod(field,'+p+',0.).')
 if(!gpu)return src
 return 'fn flightCloudLight(ray:vec3f,st:vec2f,eye:vec4f,sun:vec3f,budget:vec4f,field:texture_3d<f32>,rep:sampler)->vec4f{'+
   src.replace(/\b(?:float|int|vec[234]) (\w+)=/g,'var $1=')
      .replace(/\bfloat\(/g,'f32(').replace(/\b(vec[234])\(/g,'$1f(')+'}'
}

function glClouds(u,src){
 return new T.ShaderMaterial({
   uniforms:Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}])),
   depthWrite:false,depthTest:false,
   vertexShader:`
    varying vec2 st;
    void main(){
      st=position.xy;
      gl_Position=vec4(st,0.,1.);
    }`,
   fragmentShader:`
    precision highp sampler3D;
    uniform sampler3D field;
    uniform mat4 rays;
    uniform vec3 sun;
    uniform vec4 eye,budget;
    varying vec2 st;
    vec4 clouds(vec3 ray){${src}}
    void main(){gl_FragColor=clouds((rays*vec4(st,1.,1.)).xyz);}`
 })
}

// Reconstruct the transmittance together with the scattered light. A single
// bilinear lookup in each quadrant touches all nine neighbouring texels.
// Resolution remains bounded by the cloud buffer even on a 4K display.
function glResolve(map,pixel){
 return new T.ShaderMaterial({
   uniforms:{source:{value:map},delta:{value:pixel}},depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 st;
    uniform sampler2D source;
    uniform vec2 delta;
    void main(){
     vec2 d=vec2(delta.x,-delta.y);
     vec4 p=(texture2D(source,st-delta)+texture2D(source,st+delta)+
             texture2D(source,st-d)+texture2D(source,st+d))*.25;
     gl_FragColor=vec4(p.rgb/max(.0001,p.a),p.a);
    }`
 })
}

export function flightClouds(scene,renderer,gpuClouds){
 const root=new T.Group()
 root.name='Flight clouds'
 root.visible=false
 scene.add(root)
 requestArt([key])
 const job=buildSteps(function*(){
   const data=consumeArt(key,Uint8Array,plane*H*4)??(yield* weatherVolume())
   const field=new T.Data3DTexture(data,N,N,H)
   field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
   field.format=T.RGBAFormat
   field.magFilter=field.minFilter=T.LinearFilter
   field.needsUpdate=true
   const u={field,eye:new T.Vector4(),rays:new T.Matrix4(),sun:new T.Vector3(),budget:new T.Vector4()}
   const pass=new T.Scene(),quad=new T.PlaneGeometry(2,2)
   const march=new T.Mesh(quad,(gpuClouds||glClouds)(u,cloudSource(!!gpuClouds)))
   march.frustumCulled=false
   pass.add(march)
   const size=new T.Vector2()
   const target=new T.RenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
   const filtered=target.clone(),pixel=new T.Vector2()
   const resolve=new T.Scene()
   const filter=new T.Mesh(quad,(gpuClouds?.resolve||glResolve)(target.texture,pixel))
   filter.frustumCulled=false
   resolve.add(filter)
   const layer=new T.Mesh(quad,new T.MeshBasicMaterial({
     map:filtered.texture,transparent:true,depthWrite:false,fog:false
   }))
   layer.frustumCulled=false
   layer.renderOrder=-20
   root.add(layer)
   yield
   return (d,camera,w,sunDir,h,quality)=>{
     const s=d.launch||d.returnFlight
     // The launcher remains near the origin, even after moving far downrange.
     // Recovery uses runway coordinates, partly suppressed by the local frame.
     const land=d.returnFlight?approachScale(s.height,s.x||0,s.z||0):0
     const x=d.returnFlight?(s.x||0)*(1-land):(s.longitude||0)*6371000
     const z=d.returnFlight?(s.z||0)*(1-land):-(s.latitude||0)*6371000
     const time=(s.elapsed??d.t??0)-(s.returnStart||0)
     const breeze=time*(3.2+3*(w.wind||0))
     const cameraPos=camera.position
     // Two site origins in the weather tile. The launch site sits by a
     // broken cumulus edge rather than below an unbroken overcast.
     const originX=d.launch?2150:7480,originZ=d.launch?3750:3040
     u.eye.set(originX+x+cameraPos.x-breeze,h,originZ+z+cameraPos.z+breeze*.31,0)
     if(sunDir)u.sun.copy(sunDir)
     else u.sun.set(-.091,.246,.946).normalize()
     u.rays.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
     renderer.getDrawingBufferSize(size)
     const q=min(1.2,max(.3,quality))
     const scale=min(1,(320+q*498)/Math.sqrt(max(1,size.x*size.y)))
     const width=max(1,Math.round(size.x*scale)),height=max(1,Math.round(size.y*scale))
     target.setSize(width,height)
     filtered.setSize(width,height)
     pixel.set(.58/width,.58/height)
     u.budget.set(width*.5,height*.5,Math.round(19+q*40),(d.launch?1:1.5)*(.8+.21*q+.28*(w.cover||0)))
     const prev=renderer.getRenderTarget()
     renderer.setRenderTarget(target)
     try{
       renderer.render(pass,camera)
       renderer.setRenderTarget(filtered)
       renderer.render(resolve,camera)
     }finally{renderer.setRenderTarget(prev)}
     // Deposit the integrated layer behind the vehicle, ahead of distant ground.
     // The depth buffer still protects foreground structures and the cockpit.
     // On the pad, a long lens can sit 150+ metres behind the vehicle.
     // Keep the cloud composite behind the mast, stack and chute on both
     // perspectives, then converge back to the in-cloud depth at altitude.
     const clearance=max(125,420*(1-smooth(200,740,h)))
     const depth=min(camera.far*.65,max(clearance,h-4600))
     const m=camera.projectionMatrix.elements
     root.position.copy(cameraPos)
     root.quaternion.copy(camera.quaternion)
     layer.position.set(depth*m[8]/m[0],depth*m[9]/m[5],-depth)
     layer.scale.set(depth/m[0],depth/m[5],1)
     layer.material.opacity=(1-smooth(18800,29500,h))*smooth(0,.3,quality)
   }
 })
 function update(d,camera,w={},sunDir,cameraAltitude){
   const state=d?.launch||d?.returnFlight,h=cameraAltitude??state?.height??0
   const quality=(w.graphics?.clouds??100)/100
   root.visible=!!state&&h<29500&&quality>0
   if(!root.visible)return
   job.take()(d,camera,w,sunDir,h,quality)
 }
 const applies=k=>k==='launch'||k==='orbit'||k==='reentry'||k?.startsWith?.('recovery/')
 update.prepare=k=>!applies(k)||job.step()
 update.peek=k=>applies(k)&&job.ready?[root]:[]
 return update
}
