import {gpuCycle} from './gpuCycle.js';
import {uniform,uv,texture,mix,smoothstep,wgslFn,cameraPosition,positionWorld,normalWorld,diffuseColor,float} from 'three/tsl';

// Surface response in world space. The lighting rig supplies the same
// spectral gain to both backends as the sun moves behind the bill.
const plumage=wgslFn(`
fn rimLight(n:vec3f,eye:vec3f,L:vec3f,fibers:vec3f,strength:vec3f,membrane:f32)->vec3f{
 let contour=pow(1.-clamp(dot(n,eye),0.,1.),2.58);
 let back=dot(-eye,L);
 let scatter=contour*(.324+.75*max(dot(n,L),0.))*(.2+max(back,0.));
 let thin=smoothstep(.09,.85,back*.73-.31*dot(n,L));
 let glow=membrane*(.109+thin*.77+contour*.38);
 return strength*(scatter*(.19+.72*fibers)+glow*sqrt(max(vec3f(0.),fibers))*vec3f(1.1,.79,.405));
}`);
const glass=wgslFn(`
fn lensReflection(n:vec3f,eye:vec3f,blue:f32)->vec3f{
 let ray=reflect(-eye,n);
 let horizon=smoothstep(-.10,.09,ray.y);
 let fade=1.-smoothstep(.0,.87,ray.y);
 let cloud=smoothstep(.3,.69,ray.y+.065*sin(ray.x*9.));
 let sea=mix(vec3f(.004,.013,.018),vec3f(.13,.284,.387),horizon*fade);
 return sea*(.49+.51*cloud)*min(1.,blue*9.);
}`);
const cornea=wgslFn(`
fn wetEye(n:vec3f,eye:vec3f,uv:vec2f,lit:vec3f)->vec3f{
 let r=reflect(-eye,n);
 let glint=smoothstep(.04,.42,r.y)*(1.-smoothstep(.71,.83,r.y))*(.19+.81*smoothstep(-.2,.6,r.x));
 let cap=mix(.21,1.7,smoothstep(.51,.65,length(uv)));
 return lit*(cap/max(cap,max(max(lit.r,lit.g),lit.b)))+vec3f(.23,.36,.55)*glint*.34;
}`);
export function dress(renderer,hero,sun,scatter){
 const dynamic=[gpuCycle(renderer,hero.children[0])],converted=new Map();
 const eye=cameraPosition.sub(positionWorld).normalize(),direction=uniform(sun),light=uniform(scatter);
 hero.children[1].traverse(o=>{
   const src=o.material;if(!src?.isMeshStandardMaterial)return;
   if(converted.has(src)){o.material=converted.get(src);return}
   const iris=src.userData.iris;
   const down=!src.userData.edge&&src.metalness<=.1&&src.roughness>=.32;
   if(!iris&&!down&&o.name!=='Goggle lens')return;
   const m=renderer.library.fromMaterial(src);
   if(iris){
     const p=uv().sub(.5).mul(2),g=uniform(iris.gaze.value),pupil=uniform(1);
     const lens=p.sub(g.mul(smoothstep(.48,1,p.length()).oneMinus()));
     const irisUV=lens.mul(pupil.sub(1).mul(smoothstep(.54,.87,lens.length()).oneMinus()).add(1)).mul(.5).add(.5);
     m.colorNode=texture(src.map,irisUV).rgb.mul(mix(.29,1.18,smoothstep(-.79,.23,p.y.negate())));
     const lighting=m.setupLighting.bind(m);
     m.setupLighting=builder=>cornea(normalWorld,eye,p.sub(g),lighting(builder));
     dynamic.push(()=>pupil.value=iris.pupil.value);
   }else if(o.name==='Goggle lens'){
     m.emissiveNode=glass(normalWorld,eye,diffuseColor.b);
   }else{
     m.emissiveNode=plumage(normalWorld,eye,direction,diffuseColor.rgb,light,float(src.userData.transmission??0));
   }
   dynamic.push(()=>{m.roughness=src.roughness;m.opacity=src.opacity});
   o.material=m;converted.set(src,m);
 });
 return w=>{for(const update of dynamic)update(w)};
}
