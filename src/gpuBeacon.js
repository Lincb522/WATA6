import * as T from 'three/webgpu'
import {wgslFn,texture,sampler,uniform,attribute,positionGeometry,positionView,
  normalGeometry,normalViewGeometry} from 'three/tsl'

// A single evaluation feeds the lit material's color, roughness, normal,
// metalness and emission. All texture derivatives are taken outside the
// per-surface branches to keep gradients valid at a boundary in the mesh.
const station=wgslFn(`
fn stationFinish(p:vec3f,axis:vec3f,paint:vec3f,finish:f32,
    eyeP:vec3f,eyeN:vec3f,weather:vec3f,beam:vec2f,
    rockMap:texture_2d<f32>,tile:sampler)->mat4x4f {
  let lamps=weather.x;
  let damp=weather.y;
  let strength=weather.z;
  let local=normalize(axis);
  let delta=p.xz-vec2f(-1.79,-.27);
  let uv=vec2f(p.x+.677*p.z,p.y-.38*p.z);
  let wash=(textureSample(rockMap,tile,uv*.123+vec2f(.781,.324)).r-.5)*strength;
  let fine=(textureSample(rockMap,tile,uv*.54).r-.5)*strength;
  let w=local*local*local*local;
  let st=p*vec3f(.142,.202,.142);
  let rock=dot(w,vec3f(textureSample(rockMap,tile,st.zy).r,
                       textureSample(rockMap,tile,st.xz).r,
                       textureSample(rockMap,tile,st.xy).r)-vec3f(.5))
                       *strength/max(.0001,w.x+w.y+w.z);
  let bed=p.y+.107*p.x-.057*p.z+.16*sin(.83*p.x+.57*p.z)+wash*.61;
  let strataUV=vec2f(p.x*.069-p.z*.058,bed*.446)+vec2f(.274,.853);
  let bedding=(textureSample(rockMap,tile,strataUV).r-.5)*strength;
  let angle=atan2(delta.x,delta.y);
  let run=(textureSample(rockMap,tile,vec2f(angle*1.64,p.y*.059)).r-.5)*strength;
  let detail=1.-smoothstep(.06,.26,fwidth(bed));
  let mortar=1.-smoothstep(.035,.175,fwidth(p.y));
  var albedo=paint;
  var glow=vec3f(0.);
  var rough=.78;
  var metal=0.;
  var relief=0.;
  if(finish<.5){
    // Bedding planes continue through the detached rocks at sea level.
    let fissure=(1.-smoothstep(.02,.142,abs(fract(bed*.91+.076*fine)-.5)))*detail;
    let porous=clamp(1.+rock*1.92+wash*.62+fine*.38+bedding*.78,.34,1.91);
    let salt=smoothstep(.11,.31,wash+rock*.48+bedding*.35);
    let lichen=smoothstep(.36,.815,local.y+wash*.96)*smoothstep(-5.9,-.2,p.y);
    let tide=1.-smoothstep(-8.57,-7.06,p.y+wash*1.93+rock);
    let wet=max(tide,damp*.74);
    albedo*=porous*(1.-.278*fissure)*(1.-.21*wet);
    albedo+=vec3f(.058,.064,.041)*salt;
    albedo=mix(albedo,vec3f(.109,.157,.046)*porous,lichen*.8);
    albedo*=mix(vec3f(1.),vec3f(.41,.62,.56),tide);
    rough=clamp(.84-.432*wet+rock*.24,.19,1.);
    relief=.241*rock+.087*wash+.113*bedding+.049*fine-.031*fissure;
  }else if(finish<1.5){
    let tower=1.-smoothstep(2.38,2.53,length(delta));
    let lintel=exp(-max(0.,10.78-p.y)*2.27)*step(p.y,10.79);
    let seam=(1.-smoothstep(.009,.039,abs(fract(p.y*2.94+fine*.116)-.5)))*mortar;
    let sillDist=min(abs(p.y-3.28),min(abs(p.y-5.52),abs(p.y-7.70)));
    let sills=exp(-4.*sillDist)*(1.-smoothstep(.081,.26,min(abs(delta.x),abs(delta.y))));
    let streaks=tower*(lintel*(.232+.69*max(run,0.))+.225*sills+.067*seam);
    let eaves=(1.-tower)*smoothstep(2.16,2.87,p.y)*(1.-smoothstep(2.87,2.94,p.y));
    let foot=1.-smoothstep(.13,1.05,p.y+fine*.31);
    let age=clamp(1.+.39*fine+.266*wash-streaks-.267*foot-.32*eaves,.38,1.3);
    albedo*=age*(1.-damp*.16);
    rough=.791-.21*damp;
    relief=.021*fine-.007*seam;
  }else if(finish<2.5){
    albedo*=(.91+.32*wash+.736*fine+.168*local.y)*(1.-.234*damp);
    relief=.053*fine;
  }else if(finish<3.5){
    let windowLight=.88+.145*sin(p.x*8.+p.z*7.);
    let interior=1.-.59*smoothstep(2.79,3.28,p.y);
    glow+=vec3f(2.29,.98,.267)*lamps*windowLight*interior;
    rough=.146;
    metal=.223;
  }else{
    albedo*=.973+fine*.36+wash*.29;
    rough=.358-.113*damp;
    metal=.53;
  }

  let height=p.y-13.05;
  let distanceSq=dot(delta,delta)+height*height;
  let sweep=max(0.,dot(beam,delta/max(.01,length(delta))));
  glow+=vec3f(.96,.456,.083)*exp(-distanceSq*.62)*(.46+1.53*sweep*sweep)*(.46+.96*lamps);
  let dx=dpdx(eyeP);
  let dy=dpdy(eyeP);
  let sx=cross(dy,eyeN);
  let sy=cross(eyeN,dx);
  let det=dot(dx,sx);
  let grad=(dpdx(relief)*sx+dpdy(relief)*sy)*sign(det)/max(abs(det),.0000001);
  let normal=normalize(eyeN-grad*min(1.,.938/max(.001,length(grad))));
  return mat4x4f(vec4f(albedo,rough),vec4f(normal,metal),vec4f(glow,0.),vec4f(0.));
}`)

export function gpuStation(mesh){
  const fields=mesh.material.userData.fields
  const weather=uniform(new T.Vector3())
  const fallback=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1)
  fallback.minFilter=fallback.magFilter=T.LinearFilter
  fallback.needsUpdate=true
  const stone=texture(fields.stoneScan.value||fallback)
  const material=new T.MeshStandardNodeMaterial()
  const data=station(positionGeometry,normalGeometry,attribute('color','vec3'),
    attribute('surfaceId','float'),positionView,normalViewGeometry,
    weather,uniform(fields.beamDir.value),stone,sampler(stone)).toVar()
  material.colorNode=data[0].rgb
  material.roughnessNode=data[0].a
  material.normalNode=data[1].xyz
  material.metalnessNode=data[1].a
  material.emissiveNode=data[2].rgb
  material.userData.fields=fields
  mesh.material=material
  return ()=>{
    const {lamps,damp,hasScan,stoneScan}=fields
    weather.value.set(lamps.value,damp.value,hasScan.value)
    if(stoneScan.value&&stoneScan.value!==stone.value)stone.value=stoneScan.value
  }
}
