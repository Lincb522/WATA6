import * as T from 'three';
import {PI,tau,sin,cos,V,smooth,group,mesh,mat,ball,rod,line} from './model.js';
const dark=mat(0x3c211e,.6),cognac=mat(0x884824,.56),seam=mat(0xd09254,.58),gold=mat(0xf8b94f,.265,.74),bronze=mat(0xc07d34,.31,.72);
// Pressed grain, with shallow pores and small areas polished by wear.
function leather(){
 const n=256,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=tau*x/n,v=tau*y/n;
  const g=sin(18*u+4.3*cos(14*v+sin(u*5)))+cos(13*v+2.7*sin(9*u-12*v));
  const shade=220+14*g+7*sin(57*u+21*v)+9*cos(32*v+sin(u*16)*4.2)+8*sin(39*x+17*y);
  const i=4*(x+y*n);data[i]=data[i+1]=data[i+2]=Math.min(255,shade);data[i+3]=255;
 }
 const tex=new T.DataTexture(data,n,n);
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(6,1);tex.needsUpdate=true;return tex;
}
const grain=leather();
for(const m of [cognac,dark]){m.map=grain;m.bumpMap=grain;m.bumpScale=.00076}
const glass=new T.MeshPhysicalMaterial({color:0x12445a,metalness:.39,roughness:.136,clearcoat:1,clearcoatRoughness:.085,envMapIntensity:1.45});
const highlight=new T.MeshBasicMaterial({color:0xc5f2fa}),glow=new T.MeshBasicMaterial({color:0xffffff});
// A single instanced draw per curved surface. Condensation fades as the sky clears.
export function moisture(){
 const drops=[],sphere=new T.SphereGeometry(1,10,7);
 const water=mat(0xc6d8df,.065,.08,{emissive:0x263749,envMapIntensity:1.4,transparent:true,depthWrite:false});
 function add(parent,points) {
   const o=new T.InstancedMesh(sphere,water,points.length),dummy=new T.Object3D();
   points.forEach(([x,y,z,r],i)=>{
     dummy.position.set(x,y,z);dummy.scale.set(r,r*(1+.35*sin(i*8)),r);
     dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);
   });
   parent.add(o);drops.push({o,points,glass:parent.name==='Goggle lens',dummy});o.visible=false;
 }
 function update(wet,rain,t=0,night=0) {
   const moisture=smooth(.24,.96,wet);
   for(const {o,dummy,points,glass} of drops){
     o.visible=moisture>.015;
     if(!o.visible||!glass)continue;
     for(let i=0;i<points.length;i++){
       const [x,y,z,r]=points[i];
       const age=(t*(.18+.073*cos(21*i))+i*.393)%1;
       const slide=smooth(.38,1,age);
       const a=x-.012*slide+.0011*sin(age*9+16*i);
       const h=.109*Math.sqrt(Math.max(.001,1.-(a/.11)**2));
       const b=y-(h+y)*slide;
       const v=r*(.21+.86*smooth(.0,.32,age))*(1.-smooth(.912,1.,age));
       dummy.position.set(a,b,Math.sign(z)*(.085+.042*Math.sqrt(Math.max(0,1.-(a/.114)**2-(b/.113)**2))));
       dummy.scale.set(v,v*(1+.72*slide),v*.89);
       dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);
     }
     o.instanceMatrix.needsUpdate=true;
   }
   water.opacity=moisture*(.35+.34*rain);
   glass.roughness=.136-.059*wet;
   glass.clearcoatRoughness=.085-.037*wet;
   glass.envMapIntensity=(1.31+rain*.46)*(1-.28*night);
   glass.color.setRGB(.008,.069,.114).multiplyScalar(1.-night*.6);
   highlight.color.setRGB(.65,.94,1.18).multiplyScalar(1.-night*.72);
   glow.color.setRGB(.91,1.,1.).multiplyScalar(1.-night*.64);
 }
 return {add,update};
}
export function aviator(parent,head,dew){
 const h=group(parent,-.032,.023,0);
 h.scale.set(.53,.49,.509);
 // Leather follows the curvature of the forehead. The copper mounting rings are tilted up.
 const attr=head.geometry.attributes.position;
 function surface(ang,dy,thick){
   const y=(.169+.064*sin(ang)+dy)*h.scale.y+h.position.y;
   let r=0;
   while(attr.getY((r+1)*56)<y)r++;
   let a=(ang/tau+2)*56,j=Math.floor(a),v=a-j;
   const ring=k=>V().fromBufferAttribute(attr,k*56+j%56).lerp(V().fromBufferAttribute(attr,k*56+(j+1)%56),v);
   const q=ring(r),p=ring(r+1),f=(y-q.y)/(p.y-q.y);
   return q.lerp(p,f).sub(h.position).divide(h.scale).addScaledVector(V(sin(ang),0,cos(ang)),thick);
 }
 const p=[],uv=[],idx=[],ribbon=new T.BufferGeometry();
 const profile=[[-.039,-.01],[-.039,.005],[-.035,.011],[0,.012],[.035,.011],[.039,.005],[.039,-.01]];
 for(let j=0;j<112;j++)for(let k=0;k<7;k++){
   const q=surface(j/112*tau,...profile[k]);
   p.push(...q.toArray());uv.push(j/112,k/6);
   const a=j*7+k,b=(j+1)%112*7+k;
   if(k<6)idx.push(a,b,b+1,a,b+1,a+1);
 }
 ribbon.setIndex(idx);ribbon.setAttribute('position',new T.Float32BufferAttribute(p,3));ribbon.setAttribute('uv',new T.Float32BufferAttribute(uv,2));ribbon.computeVertexNormals();
 mesh(h,ribbon,cognac);
 for(let y of [-.028,.028]){
   const pos=[],idx=[];
   for(let j=0;j<69;j++){
     const offset=j/69*tau,base=pos.length/3;
     for(let k=0;k<=4;k++){
       const a=offset+k*.018;
       for(let sign of [-1,1]){
         const p=surface(a,y+.0024*sign,.0121+.0024*sin(k*PI/4));
         pos.push(p.x,p.y,p.z);
       }
       const n=base+2*k;
       if(k)idx.push(n-2,n,n+1,n-2,n+1,n-1);
     }
   }
   const geo=new T.BufferGeometry();geo.setIndex(idx);
   geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.computeVertexNormals();seam.side=T.DoubleSide;
   mesh(h,geo,seam);
 }
 for(let side of [-1,1]){
   const s=side;
   const g=group(h,.115,.311,.148*s);
   g.name='Goggle lens';
   // Adjustable leather tabs connect each earcup to the strap.
   line(h,dark,[[.129,.244,s*.209],[.038,.223,s*.252],[-.036,.18,.283*s]],.036,18,9);
   line(h,cognac,[[.117,.238,.232*s],[.047,.206,.272*s],[-.038,.181,.297*s]],.023,18,8);
   ball(h,gold,.026,.207,.289*s,.015,.015,.009,true);
   g.rotation.order='YXZ';g.rotation.y=s*.926;g.rotation.x=-s*.75;
   // The soft leather cup sits behind a double rolled metal rim and convex blue glass.
   ball(g,dark,-.006,-.003,-.017*s,.154,.151,.086);
   ball(g,cognac,0,0,s*.012,.147,.14,.066);
   rod(g,bronze,[0,0,s*.023],[0,0,s*.084],.136,.128,48);
   for(let z of [.038,.077,.086])mesh(g,new T.TorusGeometry(z===.086?.117:z===.038?.136:.129,.0056,10,44),gold,0,0,z*s);
   rod(g,dark,[0,0,s*.083],[0,0,s*.089],.12,.117,44);
   ball(g,glass,0,0,.085*s,.114,.113,.042);
   dew.add(g,Array.from({length:17},(_,i)=>{
     const a=i*2.4+1.6*s, r=.097*Math.sqrt((i+.5)/17);
     return [cos(a)*r,sin(a)*r,s*(.085+.042*Math.sqrt(1-(r/.114)**2)),.0021+.0042*cos(i*7.16+s)**4];
   }));
   line(g,highlight,[[-.086,.018,.111*s],[-.065,.061,.111*s],[-.031,.081,.111*s]],.006,12);
   line(g,highlight,[[.046,-.086,.107*s],[.077,-.062,.107*s],[.093,-.033,.107*s]],.0028,10);
   ball(g,glow,-.01,.087,.111*s,.008,.008,.006,true);
   const a0=s===1?.113:PI-.113;
   const buckle=[[-.112,-.042],[.096,-.042],[.106,-.036],[.106,.036],[.096,.042],[-.112,.042],[-.112,-.042]].map(([a,y])=>surface(a0+a*s,y,.019).toArray());
   line(h,gold,buckle,.0068,32);
   for(let i=0;i<2;i++)ball(h,bronze,...surface(a0-(.204+i*.123)*s,0,.012).toArray(),.01,.01,.01,true);
   if(s===1)line(h,bronze,[[.193,.358,-.061],[.183,.376,0],[.193,.358,.061]],.018);
 }
}
export function weave(parent){
 for(let i of [0,1]){
  let b=mesh(parent,new T.TorusGeometry(.223,.038,18,96),mat(i?0xf02c23:0xcf1214,.86),0,i?.045:-.041,0);b.rotation.set(PI/2-.09,.09-.12*i,0);b.scale.x=1.086;
  const p=b.geometry.attributes.position;
  for(let j=0;j<p.count;j++){
   const a=Math.atan2(p.getY(j),p.getX(j));
   p.setZ(j,p.getZ(j)+.012*sin(a*2.0+i*2.2)+.011*cos(a*3.-.3)+.005*sin(6.*a+i*1.71));
   const stretch=1+.018*sin(a*5.+i*2.);
   p.setX(j,p.getX(j)*stretch);p.setY(j,p.getY(j)*stretch);
  }
  b.geometry.computeVertexNormals();
 }
}
