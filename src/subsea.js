import * as T from 'three';
import {V,group,seedRandom,PI,tau,mix,cos,sin,smooth,clamp} from './model.js';

const tint=new T.Color();
const wet=(a,b,k)=>tint.set(a).lerp(new T.Color(b),k);
function bubbleAtlas(air){
 const image=document.createElement('canvas');image.width=image.height=96;
 const c=image.getContext('2d'),g=c.createRadialGradient(48,48,1,48,48,47);
 for(const [k,value] of air?[[0,.03],[.5,.01],[.77,.17],[.91,.88],[.98,.28],[1,0]]:[[0,.87],[.45,.44],[1,0]])
   g.addColorStop(k,'rgba(175,246,255,'+value+')');
 c.fillStyle=g;c.fillRect(0,0,96,96);
 if(air){
   c.beginPath();c.ellipse(32,27,15,6,-.68,0,tau);c.fillStyle='#f4ffff';c.fill();
 }
 const map=new T.CanvasTexture(image);map.colorSpace=T.SRGBColorSpace;return map;
}
function particles(root,bubbles){
 const rnd=seedRandom(bubbles?37289:8504),n=bubbles?184:1550;
 const m=new T.MeshBasicMaterial({map:bubbleAtlas(bubbles),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:bubbles?.51:.38});
 const field=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,n);
 field.frustumCulled=false;field.renderOrder=7;root.add(field);
 const seeds=Array.from({length:n},()=>[rnd(),rnd(),rnd(),rnd(),rnd()]);
 const transform=new T.Object3D(),origin=V();
 const wrap=(x,r)=>x-r*Math.floor(x/r+.5);
 return (course,hero,camera)=>{
   const {t,speed,travel,vertical}=course;
   const p=hero.position;origin.copy(camera.position);
   transform.quaternion.copy(camera.quaternion);
   field.count=Math.floor(n*(course.particles??100)/100);
   for(let j=0;j<field.count;j++){
     const [a,b,c,d,e]=seeds[j];
     let size;
     if(bubbles){
       const age=((t*(.189+.053*b)+a)%1),u=age*4.3;
       transform.position.set(p.x-2.6-u*(.58+speed*.54)+(.22+u*.59)*cos(b*33+t),
         p.y+.06+u*(.89+1.09*d-.34*vertical),p.z+(j%2?1:-1)*.68+(u+.126)*.44*sin(11*c+t));
       size=(.034+.105*e*e)*Math.sin(PI*age)**.47;
     }else{
       const dx=wrap(a*68-travel+sin(.33*t+31*c)*.52,68);
       const dy=wrap(b*56-origin.y+t*(.13+.077*c),56);
       const dz=wrap(c*72-p.z+.53*sin(23*e+.16*t),72);
       transform.position.set(p.x+dx,origin.y+dy,p.z+dz);
       const range=transform.position.distanceToSquared(origin);
       size=(.009+.039*d*d)*(.68+.35*sin(e*48+t*1.67))*smooth(1,12,range)*(1-smooth(680,1250,range));
     }
     transform.scale.setScalar(size);transform.updateMatrix();field.setMatrixAt(j,transform.matrix);
   }
   field.instanceMatrix.needsUpdate=true;
 };
}
function kit(root){
 const motes=particles(root,false),air=particles(root,true),beam=group(root);
 const lamps=[];
 const fill=new T.PointLight(0xffebc1,19,11,1.83);
 root.add(fill);
 const shape=new T.CylinderGeometry(3.2,.11,19,36,18,true).rotateZ(-PI/2);
 const pos=shape.attributes.position,rgb=[];
 for(let i=0;i<pos.count;i++){
   const f=(pos.getX(i)+9.5)/19;
   rgb.push(.55,.9,1,.13*(1-f)**2);
 }
 shape.setAttribute('color',new T.Float32BufferAttribute(rgb,4));
 for(const s of [-1,1]){
   const bulb=group(beam,3.28,.275,s*.61);bulb.rotation.z=-.097;bulb.rotation.y=-s*.121;
   const cone=new T.Mesh(shape,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
       side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true}));
   cone.position.x=9.5;
   cone.material.opacity=.097;
   for(let k=0;k<9;k++){
     const ring=cone.clone();ring.scale.set(1,.51+.091*k,.51+.091*k);bulb.add(ring);
   }
   const lamp=new T.SpotLight(0xc6f8ff,480,86,.296,.85,1.52);
   lamp.target.position.x=34;
   bulb.add(lamp,lamp.target);lamps.push(lamp);
 }
 return (d,hero,camera,deep)=>{
   fill.position.set(1.4,3.72,-2.13).applyQuaternion(hero.quaternion).add(hero.position);
   beam.position.copy(hero.position);beam.quaternion.copy(hero.quaternion);
   beam.visible=!!d.searchlight;
   for(const lamp of lamps)lamp.intensity=205+315*deep;
   motes(d,hero,camera);air(d,hero,camera);
 };
}
export function subsea(scene){
 let root=group();root.name='Bathysphere • suspended life';
 const lamps=scene.children.filter(o=>o.isDirectionalLight);
 const hemi=scene.children.find(o=>o.isHemisphereLight);
 let draw;
 const background=new T.Color();
 function show(d,hero,eye,w,primary){
   const level=-10-eye.position.y;
   root.visible=!!d&&d.id==='sub'&&d.depth>.4&&level>.045;
   if(!root.visible){root.removeFromParent();return false}
   if(!root.parent)scene.add(root);
   draw??=kit(root);
   const deep=smooth(12,240,level);
   w.submerged=level;
   scene.fog.color.copy(wet(0x04647d,0x02182f,deep));
   scene.fog.density=.0058+.0031*deep;
   scene.background=background.copy(scene.fog.color);
   scene.environmentIntensity=.062-.048*deep;
   hemi.color.copy(wet(0xc4edff,0x89b7d4,deep));
   hemi.groundColor.copy(wet(0x338296,0x0b284f,deep));hemi.intensity=1.91-.48*deep;
   if(primary)lamps[0]=primary;
   for(const [i,o] of lamps.entries()){
     o.color.copy(wet(i===0?0xedfaff:0x98dfff,i===0?0xb6dff2:0x5798b8,deep));
     o.intensity=(i===0?6.44:i===1?1.72:.66)*(1-.53*deep)*(1-.42*w.night);
   }
   draw(d,hero,eye,deep);
   return true;
 }
 show.prepare=key=>{if(key==='sub')draw??=kit(root);return true};
 show.peek=key=>key==='sub'&&draw?[root]:[];
 show.evict=(keep,trees)=>{
   if(keep.has('sub')||!draw)return;
   trees.add(root);draw=null;
   root=group();root.name='Bathysphere • suspended life';
 };
 return show;
}
