import {reliefMaterial} from './surfaceDetail.js'
import {lunarCabin} from './crewEnclosure.js'
import {horizonTiles} from './continuity.js';
import {tractionFX} from './tractionFX.js';
import {airfield} from './airport.js';
import {plate,preparePlates,desert,ridge,highland,lunarFloor} from './topography.js';
import {orbitSector} from './spaceDock.js';
import {lunarSurface} from './lunarSurface.js';
import {solarSystem,skyControls} from './planetarium.js';
import {milkyWay} from './celestial.js';
import {islandPort} from './islandPort.js';
import {marineSpray} from './marineSpray.js';
import * as T from 'three';
import {buildSteps,requestArt,saveArt,consumeArt} from './regionPrep.js';
import {V,PI,cos,sin,tau,group,seedRandom,clamp,smooth} from './model.js';
import {scans} from './media.js';
import {missionEarth} from './flightHorizon.js';
import {makeEarth} from './earth.js';
import {loop,baseZ,baseY,localX,roadZ,roadSlope,isSpace,isAir} from './routes.js';

function noise(x,z){
 const a=sin(x*264.17+z*127.69)*37914.2892;
 return (a-Math.floor(a))*2-1;
}
function value(x,z){
 const a=Math.floor(x),b=Math.floor(z),i=smooth(0,1,x-a),j=smooth(0,1,z-b);
 return (noise(a,b)*(1-i)+noise(a+1,b)*i)*(1-j)+(noise(a,b+1)*(1-i)+noise(a+1,b+1)*i)*j;
}
export function fBm(x,z){
 return value(x,z)*.51+value(x*2.34,z*2.34)*.274+value(x*4.28,z*4.28)*.157+value(x*9,z*9)*.07;
}
const white=new T.Color(0xffffff);
const unitBox=new T.BoxGeometry(),dome=new T.IcosahedronGeometry(1,0);
const tmp=new T.Object3D();
function set(t,x,y,z,a,b,c,rx,ry,rz){
 t.position.set(x,y,z);t.scale.set(a,b,c);t.rotation.set(rx,ry,rz);t.updateMatrix();return t.matrix;
}
// Bake repeated static detail into a few contiguous vertex buffers per sector.
const cylinders=new Map();
export function builder(parent,material,shadow=true){
 // Transform directly into shared typed storage. A box keeps its original
 // 24 vertices and UV seams, with no geometry clones or normals regenerated.
 let pts,norm,uv,rgb,ix,n=0,tri=0;
 const normal=new T.Matrix3(),v=V(),tint=new T.Color(),a=V(),b=V(),up=V(0,1,0);
 function grow(data,needed,Type){
   if(data?.length>=needed)return data;
   const next=new Type(Math.max(needed,(data?.length||384)*2));
   if(data)next.set(data);
   return next;
 }
 function add(geo,color,matrix){
   const {position:p,normal:m,uv:t}=geo.attributes,index=geo.index?.array;
   const end=n+p.count,count=index?.length??p.count;
   pts=grow(pts,end*3,Float32Array);norm=grow(norm,end*3,Float32Array);
   rgb=grow(rgb,end*3,Float32Array);uv=grow(uv,end*2,Float32Array);
   ix=grow(ix,tri+count,Uint32Array);
   tint.set(color);if(matrix)normal.getNormalMatrix(matrix);
   for(let i=0;i<p.count;i++){
     const k=3*(n+i);
     v.fromBufferAttribute(p,i);if(matrix)v.applyMatrix4(matrix);v.toArray(pts,k);
     v.fromBufferAttribute(m,i);if(matrix)v.applyNormalMatrix(normal);v.toArray(norm,k);
     tint.toArray(rgb,k);
   }
   if(t)uv.set(t.array,2*n);
   if(index)for(let i=0;i<count;i++)ix[tri++]=index[i]+n;
   else for(let i=0;i<count;i++)ix[tri++]=i+n;
   n=end;
 }
 function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){add(unitBox,c,set(tmp,x,y,z,w,h,d,rx,ry,rz))}
 function gem(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){add(dome,c,set(tmp,x,y,z,w,h,d,rx,ry,rz))}
 function rod(c,A,B,r,r2=r,count=7,caps=false){
   a.fromArray(A);b.fromArray(B);
   const h=a.distanceTo(b);tmp.position.lerpVectors(a,b,.5);
   const even=r===r2&&r>0&&h>0,key=2*count+Number(caps);
   if(even)tmp.scale.set(r,h,r);else tmp.scale.set(1,1,1);
   tmp.quaternion.setFromUnitVectors(up,b.sub(a).normalize());tmp.updateMatrix();
   if(even&&!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(1,1,1,count,1,!caps));
   add(even?cylinders.get(key):new T.CylinderGeometry(r2,r,h,count,1,!caps),c,tmp.matrix);
 }
 function done(){
   if(!n)return;
   const g=new T.BufferGeometry();
   for(const [key,buffer,size] of [['position',pts,3],['normal',norm,3],['color',rgb,3],['uv',uv,2]])
     g.setAttribute(key,new T.BufferAttribute(buffer.slice(0,n*size),size));
   g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(ix.subarray(0,tri)):ix.slice(0,tri),1));
   const o=new T.Mesh(g,material);o.castShadow=shadow;o.receiveShadow=true;
   pts=norm=rgb=uv=ix=null;n=tri=0;
   parent.add(o);return o;
 }
 return {add,gem,box,rod,done};
}
export function field(...args){return buildSteps(()=>fieldSteps(...args)).take()}
export function* fieldSteps(parent,m,w,h,point,cast=false){
 const size=(w+1)*(h+1),pts=new Float32Array(size*3),cols=new Float32Array(size*3);
 const uv=new Float32Array(size*2),idx=new (size<65536?Uint16Array:Uint32Array)(w*h*6);
 let q=0,n=0;
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   if(!i&&!(j%8))yield;
   const [x,y,z,c,u,v]=point(i/w,j/h,i,j);
   pts[n*3]=x;pts[n*3+1]=y;pts[n*3+2]=z;
   cols[n*3]=c.r;cols[n*3+1]=c.g;cols[n*3+2]=c.b;uv[2*n]=u;uv[2*n+1]=v;
   if(j&&i){
     idx[q++]=n-w-2;idx[q++]=n-1;idx[q++]=n-w-1;
     idx[q++]=n-w-1;idx[q++]=n-1;idx[q++]=n;
   }
   n++;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pts,3));g.setAttribute('color',new T.BufferAttribute(cols,3));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();
 const o=new T.Mesh(g,m);o.receiveShadow=true;o.castShadow=cast;parent.add(o);return o;
}
function tex(name){
 const map=scans[name].clone();map.colorSpace=T.NoColorSpace;map.anisotropy=4;map.needsUpdate=true;
 return map;
}
function materials(){
 const stone=tex('limestone');
 const make=(extra={})=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85,...extra});
 return {
   sand:reliefMaterial(make({map:plate("strata")}),"silt",.61),
   regolith:reliefMaterial(make({map:plate("basalt")}),"granite",.82),
   rock:reliefMaterial(make({map:stone}),"granite",.77),
   asphalt:reliefMaterial(make({map:plate("grit")}),"asphalt",.51),
   plain:make(),lamps:new T.MeshBasicMaterial({vertexColors:true}),
   metal:make({metalness:.39,roughness:.39})
 };
}
export function label(parent,message,x,y,z,w,h,c='#ffcf75',bg='#213433',ry=0){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=224;
 const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,224);ctx.strokeStyle=c;ctx.lineWidth=5;
 ctx.strokeRect(9,9,750,206);ctx.textAlign='center';ctx.font='italic 1000 125px Arial';ctx.fillStyle=c;ctx.fillText(message,382,158,680);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
 panel.position.set(x,y,z);panel.rotation.y=ry;parent.add(panel);
}
function plateau(parent,m,rnd,x,z,r,h,shade){
 const alpha=rnd()*6,steps=[[-.18,1.7],[.08,1.31],[.24,1],[.34,.92],[.43,.884],[.455,.929],[.48,.897],[.68,.75],[.72,.81],[.74,.78],[.89,.72],[.91,.741],[.98,.71],[1,.64],[1.032,.34],[1.04,.003]];
 const n=69;
 field(parent,m.sand,n,steps.length-1,(u,v,i,j)=>{
   const a=u*tau,dx=cos(a),dz=sin(a);
   const flute=fBm(dx*2+alpha,dz*2),profile=fBm(dx*5+alpha+v*.24,dz*5);
   const rad=r*steps[j][1]*(1+.32*flute+.116*profile+.056*sin(7*a+alpha));
   const y=h*(steps[j][0]+(.04*flute+.016*profile)*steps[j][1]);
   const c=new T.Color([0x9b4328,0xbf5932,0xd77342,0xc4552e,0xb54a29,0xe0854c,0xf1995f,0xca542e,0xea8053,0xb24830,0xe5804c,0xf3bc7c,0xc65d30,0xe28454,0xe08959,0xf59963][j]);
   c.multiplyScalar(shade*(1.31+.49*profile+.23*flute));
   return [x+rad*dx,y-1,z+rad*dz*.76,c,u*r*.59,(steps[j][0]+flute*.024)*h*.31];
 });
}
function* mesa(g,m,rnd,k,tick){
 if(k>=8)for(let j=0;j<3;j++)windmill(g,m,12+j*43,-1,42+10*cos(j),22+3*j,tick);
 const base=k*128,b=builder(g,m.plain),emit=builder(g,m.lamps,false),metal=builder(g,m.metal);
 const asphalt=m.asphalt;
 yield* fieldSteps(g,asphalt,108,48,(u,v)=>{
   const x=u*128,a=base+x,t=v*2-1,d=5.17*t,road=roadZ(a);
   const c=new T.Color(0x666162).multiplyScalar(.94+.12*fBm(a*.4,t*3)+.24*smooth(4,5.1,Math.abs(d))-.14*Math.exp(-((Math.abs(Math.abs(d)-2.22)-.8)**2)/.086));
   return [x,-.012-.013*t*t,road+d,c,x*.375,d*.4];
 });
 for(const side of [-1,1]){
   yield* fieldSteps(g,m.rock,64,31,(u,v)=>{
     const x=128*u,a=x+base,l=v*4+186*v**2.6,z=roadZ(a)+side*(4.99+l);
     const n=fBm(cos(a*tau/loop)*56+v*17,sin(a*tau/loop)*56+side*v*6);
     const y=-.09+smooth(0,10,l)*(.62+n*1.49)+smooth(16,163,l)*(6+21*n);
     return [x,y,z,new T.Color(0xe48a53).multiplyScalar(1.26+n*.6),x*.125,z*.125];
   });
   for(const d of [side*.127,side*4.68]){
     field(g,m.plain,72,1,(u,v)=>[128*u,.001-(Math.abs(d)>2?.011:0),roadZ(base+128*u)+d+.104*(v-.5),new T.Color(Math.abs(d)>2?0xeee3b7:0xffb728),u,v]);
   }
   for(let j=0;j<4;j++){
     const x=2+32*j+18*rnd(),z=side*(58+130*rnd()),r=12+29*rnd();
     plateau(g,m,rnd,x,side*Math.max(Math.abs(z),28+1.73*r),r,r*(.78+1.87*rnd()),.73+rnd()*.34);
   }
   yield;
   for(let j=0;j<18;j++){
     const x=128*rnd(),d=12+32*rnd(),z=roadZ(base+x)+side*d,s=.7+3*rnd();
     b.gem(0xb75432,x,-.29,z,s*1.55,s*.64,s*1.08,0,rnd()*4,rnd()*.4);
   }
   for(let j=0;j<112;j++){
     const x=128*rnd(),z=roadZ(base+x)+side*(5.3+8*rnd()**2),h=.118+.41*rnd(),p=rnd();
     if(p<.08){
       const c=0x426441,H=h*6.13;
       b.rod(c,[x,-.21,z],[x,H,z],H*.069,H*.045,9);
       for(let s of [-1,1]){
         const a=H*(.29+.32*rnd()),xx=x+H*.197*s;
         b.rod(c,[x,a,z],[xx,a+.17,z],H*.035);b.rod(0x5b824b,[xx,a+.13,z],[xx,a+H*.44,z],H*.038,H*.024);
       }
     }else if(p<.4){
       b.gem(p>.23?0x9a563c:0xda8a58,x,0,z,h,h*.47,h*.77,rnd(),rnd(),rnd());
     }else{
       for(let s=0;s<6;s++)b.gem(s%2?0x837440:0xcd9b4c,x+(rnd()-.5)*h,.23*h,z+(rnd()-.5)*h,.053,h*(.46+rnd()*.67),.068,rnd()-.5,0,rnd()*1.77-.89);
     }
   }
   for(let j=0;j<8;j++){
     const x=j*16+2,z=roadZ(base+x)+side*5.46;
     b.box(0xd3bd9a,x,.32,z,.107,.87,.113);b.box(0x343335,x,.62,z,.119,.21,.118);
     emit.box(0xff9325,x,.605,z,.132,.074,.125);
   }
 }
 for(let j=0;j<4;j++){
   const x=32*j,z=roadZ(base+x)-9;
   b.rod(0x553827,[x,-1,z],[x,7.4,z],.145,.089);
   b.box(0x604239,x,6.9,z,.14,.15,2.9);
   for(const d of [-1.23,0,1.23]){
     b.box(0xa3ad9e,x,7.05,z+d,.12,.25,.12);
     for(let i=0;i<6;i++){
       const pt=q=>[x+32*q,7.16-.96*sin(PI*q),z+d+(roadZ(base+x+32)-roadZ(base+x))*q];
       metal.rod(0x282423,pt(i/6),pt((i+1)/6),.014,.014,4);
     }
   }
 }
 if(k%3===0){
   const x=33,z=roadZ(base+x)+17;
   b.box(0xb33225,x,1.07,z,10.6,3.68,5.6);b.box(0xfee4ab,x,3.13,z,11.1,.46,6.1);
   b.box(0xbc392d,x,3.46,z,11.4,.26,6.45);
   for(let i=-4;i<=4;i++){
     metal.box(0x33565d,x+i,1.58,z-2.83,.92,1.93,.11);
     emit.box(0xffdd80,x+i,2.71,z-2.88,.83,.079,.06);
   }
   b.box(0xf6c5a1,x,3.89,z-4,11.76,.31,6);
   for(let i of [-1,1]){
     b.box(0xab3420,x+i*5,1.75,z-6,.25,4.5,.25);
     for(let j of [-1,1]){b.box(0xbe2e21,x+i*3+j*.65,.7,z-5,.66,1.41,.84);b.box(0xffe9b2,x+i*3+j*.65,1.08,z-5,.69,.62,.87)}
   }
   const signX=x-8;
   metal.box(0x2a9a95,signX,3.15,z-4.4,.36,7.7,.32);
   label(g,k===0?'OCTANE':k===3?'MOTEL':'SUNSET',signX,6.55,z-4.65,6.1,1.82,'#ffefbb','#b83020',2.99);
 }
 yield* desert(g,m,k,tick);
 b.done();emit.done();metal.done();
}
export function palm(b,r,x,y,z,h){
 const l=r()*2.17-1.085;
 for(let j=0;j<9;j++){
   const p=i=>[x+l*(i/9)**2,y+h*i/9,z+.36*sin(i*.34)];
   b.rod(j%2?0x89552d:0x745137,p(j),p(j+1),h*(.041-.0017*j),h*(.037-.0017*j));
 }
 for(let j=0;j<13;j++){
   const a=j*2.4,w=(.26+r()*.18)*h,s=cos(a),t=sin(a);
   for(let v=0;v<5;v++){
     const d=(v+.5)/5,u=sin(d*PI);
     b.gem(j%2?0x598936:0x356f32,x+l+w*d*s,y+h+w*(.45*u-.21*d+.06*(j%5)*d),z+w*d*t,w*.246,.075,w*.175*u,0,-a,.69*cos(d*PI)-.15);
   }
 }
}
function windmill(g,m,x,y,z,h,tick){
 const b=builder(g,m.plain);
 b.rod(0xf2ecde,[x,y,z],[x,y+h,z],h*.041,h*.018,12);
 b.box(0xe9e4cc,x,y+h,z,h*.055,h*.048,h*.128);b.done();
 const hub=group(g,x,y+h,z-h*.074),a=builder(hub,m.plain,false);
 for(let n=0;n<3;n++){
   const k=n*tau/3,c=cos(k),s=sin(k);
   a.rod(0xf9f4ee,[0,0,0],[h*.4*s,h*.4*c,0],h*.024,h*.004);
   a.rod(0xd03323,[h*.37*s,h*.37*c,0],[h*.41*s,h*.41*c,0],h*.008,h*.004);
 }
 a.done();tick.push((t,w)=>hub.rotation.z=t*(.38+.59*w.wind)+x);
}
function* reef(g,m,r,k,tick){
 g.position.y=-10;g.position.z=342;
 const b=builder(g,m.plain),e=builder(g,m.lamps,false);
 const harbors=[1,4,7];
 for(const s of [-1,1]){
   yield;
   const cx=57+r()*31,cz=(64+48*r())*s,R=19+r()*14,H=5+r()*26;
   field(g,m.rock,56,18,(u,v,i,j)=>{
     const a=u*tau,p=cos(a),q=sin(a),fr=fBm(p*3+k,q*3+s),rad=R*(1-v)*(1+.18*fr);
     let level=v<.14?-2.21+v*18:.29+Math.pow(smooth(.14,.93,v),1.6)*H*(1+fr*(1.22-v));
     const tint=level<.9?0xffe3a3:v<.46?0x628834:fr>.007?0x44762f:0x655a4b;
     return [cx+rad*p,level,cz+q*rad*.71,new T.Color(tint).multiplyScalar(1.56+fr*.6),u*14,level*.23+v*4];
   });
   for(let j=0;j<9;j++){
     const a=j/8*PI;
     palm(b,r,cx+R*.7*cos(a),0,cz-s*R*.49*sin(a),4+r()*5);
   }
   if(k%2===1&&s===1)for(let i=0;i<3;i++)windmill(g,m,i*41+19,-1,160+r()*41,27+r()*31,tick);
   if(harbors.includes(k)&&s===-1){
     const y=1,z=-35;
     b.box(0x785839,cx,y,z,51,.58,3.35);
     for(let j=-6;j<=6;j++){
       for(let side of [-1,1])b.rod(0x593628,[cx+j*4,-2,z+side*1.23],[cx+j*4,1.49,z+side*1.23],.149);
       e.gem(0xffb354,cx+j*4,1.68,z+1.23,.13,.22,.13);
       if(j%2)continue;
       const x=cx+j*4;
       b.box(0xeaba7b,x,2.28,z-1.7,4.64,2.48,4.7);b.box(0x295f64,x,2.24,z+.7,3.88,1.86,.15);
       for(let h of [-1,1])b.box(0xb35c2b,x,4.09,z-1.7+h*1.37,5,.26,3.43,h*.498);
     }
   }
 }
 if(k===5||k===9){
   const c=62; b.box(0xb4b1a1,c,19,0,8,1.7,385);
   for(const side of [-1,1]){
     for(const dx of [-4,4]){
       const x=c+dx;
       b.box(0xd54130,x,22,side*53,1.5,50,2);
       for(let j=0;j<21;j++){
         const z=j*5;
         const point=n=>[x,22+23*((n-53)/53)**2,n*side];
         b.rod(0xca4129,point(z),point(z+5),.29);
         b.rod(0xb34332,point(z),[x,19,z*side],.082);
       }
       e.gem(0xff5148,x,47.2,side*53,.4,.45,.43);
     }
     for(let h of [25,35,44])b.box(0xa03122,c,h,53*side,8,1.65,1.55);
   }
 }
 b.done();e.done();
}
function* sprite(size,cb){
 const sheet=document.createElement('canvas');sheet.width=sheet.height=size;
 yield* cb(sheet.getContext('2d'),size);const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;return map;
}
function* vapor(r){
 const map=yield* sprite(512,function*(ctx,n){
   const img=ctx.createImageData(n,n),a=img.data;
   const puffs=Array.from({length:27},()=>[.19+r()*.62,.38+r()*.27,.076+r()*.12]);
   const key='vapor-v1',saved=consumeArt(key,Uint8ClampedArray,a.length);
   if(saved)a.set(saved);
   else for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     if(!i&&!(j%8))yield;
     const x=i/n,y=j/n;let f=0,top=0;
     for(const [cx,cy,rad] of puffs){
       const d=(x-cx)**2+(y-cy)**2;
       if(d<rad*rad){f+=1-d/(rad*rad);top+=(cy-y)/rad*(1-d/(rad*rad))}
     }
     let l=4*(j*n+i);if(!f)continue;
     const q=fBm(x*26,y*31)+.48*fBm(x*83,y*83);
     const light=clamp(.628+.89*(.51-y)+top*.42+q*.27);
     a[l]=154+101*light;a[l+1]=179+76*light;a[l+2]=211+44*light;
     a[l+3]=244*smooth(.04,.94,f+.61*q-.08)*smooth(0,.051,Math.min(x,1-x));
   }
   if(!saved)saveArt(key,a);
   ctx.putImageData(img,0,0);
 });
 return new T.SpriteMaterial({map,transparent:true,depthWrite:false,opacity:.79});
}
function* mountains(g,m,r,k,tick){
 const b=builder(g,m.plain,false),base=128*k;
 // Join the two mountain sheets at matching vertices around a winding glacial channel.
 yield* fieldSteps(g,m.rock,72,55,(u,v)=>{
   const x=128*u,a=(x+base)*tau/loop,z=92*v-46;
   const edge=fBm(cos(a)*5+1.17,sin(a)*5);
   const crags=fBm(cos(a)*28+z*.034,sin(a)*28+z*.074);
   const channel=12*sin(4*a)+5*cos(13*a)+2.6*sin(23*a+.22);
   const valley=Math.abs(z-channel+1.65*crags);
   const bank=smooth(5.7,9.5,valley),out=smooth(15,46,Math.abs(z));
   const river=-48+.16*crags;
   const y=river*(1-out)+(-22+19*edge)*out+bank*(1-out)*(6.8+crags*6+.19*valley);
   const col=new T.Color(0x4699ae).lerp(new T.Color(0xc5dbd8),smooth(3.1,6.5,valley));
   col.lerp(new T.Color(0x354a45),bank).lerp(new T.Color(0x36424c),out).multiplyScalar(1.62+.81*crags);
   return [x,y,z,col,x*.061,(z*.72+y)*.046];
 });
 for(let side of [-1,1]){
   yield* fieldSteps(g,m.rock,102,101,(u,v)=>{
     const x=128*u,z=(46+v*373)*side,[elev,erosion,cut,crag]=ridge(x+base,z);
     const snow=smooth(105,143,elev+erosion*25+11*cut-9*crag);
     const grass=smooth(-.67,.58,erosion+.37*cut-.35*crag);
     const rock=smooth(19,113,elev-33*erosion+15*crag);
     const col=new T.Color(0x31533d).lerp(new T.Color(0x80974f),grass).lerp(new T.Color(0x686967),rock).lerp(white,snow);
     col.multiplyScalar(1.4+cut*.53+erosion*.2+.13*crag);
     return [x,elev,z,col,x*.095,(z*.63+elev)*.067];
   });
   for(let j=0;j<8;j++){
     const cloud=new T.Sprite(m.clouds),w=64+r()*102;
     const nearStrip=k<=5||k>=8;
     cloud.position.set(128*r(),nearStrip?45+39*r():-16+44*r(),side*((nearStrip?114:35)+106*r()));
     cloud.scale.set(w,w*(.38+r()*.25),1);g.add(cloud);
   }
   if(k===2||k===5||k===6||k===9)for(let i=0;i<3;i++){
     const x=22+r()*80,z=side*(48+r()*54),y=41+r()*56,h=5+r()*5;
     field(g,m.plain,28,17,(u,v,n)=>{
       const radius=h*(.139+.94*sin(PI*v)**.77)*(.61+v*.65);
       const col=new T.Color(n%4>1?0xffdf92:[0xe53528,0x167b93,0xed7021][i]);
       return [x+cos(u*tau)*radius,y+v*h*2.36,z+sin(u*tau)*radius,col,u,v];
     });b.box(0x6d3923,x,y-1.5,z,h*.26,1.35,h*.26);
     for(let s of [-1,1])b.rod(0x522415,[x+h*s*.111,y-1,z],[x+h*s*.1,y+.32,z],.04);
   }
 }
 b.done();yield;highland(g,m,k,tick);
}
function* lunar(g,m,r,k,tick){
 const b=builder(g,m.plain);
 yield* lunarFloor(g,m,k,tick);
 if(k%3===0){
   const z=k%2?-23:23;
   for(let j=0;j<4;j++){
     const x=23+j*10;
     b.rod(0xf1eddd,[x-4,1.4,z],[x+4,1.4,z],2.57,2.57,22,true);
     b.rod(0xe9ab48,[x-3,1.4,z],[x-2.58,1.4,z],2.635,2.635,22);
     b.box(0x26394a,x,2.07,z-Math.sign(z)*2.33,5.7,1.49,.53);
     b.box(0xb7afa0,x,-.7,z,11,2.74,5.4);
     for(let n=0;n<3;n++)b.box(0x162848,x+n*2.64-2.61,4.64,z,2.48,.11,4.61,.42);
   }
   const mast=group(g,62,6.55,z);
   const scope=builder(mast,m.metal);
   scope.rod(0xe4dfd6,[0,-.38,0],[0,1.9,0],.42,4.56,42);
   for(let j=0;j<9;j++){
     let a=tau*j/9;
     scope.rod(0x69717e,[0,-.44,0],[4.55*cos(a),1.89,4.55*sin(a)],.117,.05);
     if(j%3===0)scope.rod(0x484860,[4.5*cos(a),1.88,4.5*sin(a)],[0,3.06,0],.055);
   }
   scope.rod(0xdc9323,[0,-.42,0],[0,3.24,0],.101);scope.gem(0xf1ae54,0,3.14,0,.41,.32,.41);
   scope.done();mast.rotation.order='YXZ';mast.rotation.z=.73;
   tick.push(t=>mast.rotation.y=.55+t*.084);
   b.rod(0xf4ecdd,[62,0,z],[62,6.6,z],1.64,.65,24,true);
   b.rod(0xf7f3ea,[18,-1,z],[18,7,z],.15);
   label(g,'BASE  '+String(7+k).padStart(2,'0'),18,6,z-Math.sign(z)*.17,5.49,1.61,'#111c26','#ffae35',z>0?PI:0);
 }
 b.done();
}
function* planets(root,lunar,gpuEarth){
 const sky=group(root),globe=group(sky),r=lunar?37:214;
 yield* milkyWay(sky,lunar);

 const updateEarth=makeEarth(globe,r,lunar,gpuEarth);
 globe.rotation.z=-.3;
 globe.position.set(lunar?-113:19,lunar?69:-214,lunar?348:154);
 yield;
 const rdm=seedRandom(5534),stars=new T.InstancedMesh(dome,new T.MeshBasicMaterial({fog:false}),5250);
 for(let i=0;i<5250;i++){
    if(!(i%1024))yield;
    const theta=tau*rdm(),u=rdm()*2-1,a=Math.sqrt(1-u*u),rad=.095+.53*rdm()**9;
    const c=new T.Color([0xe9f7ff,0xb7d5ff,0xffdac0,0xddeeff][i%4]).multiplyScalar(.21+1.54*rdm());
    stars.setMatrixAt(i,set(tmp,552*a*sin(theta),552*u,552*a*cos(theta),rad,rad,rad,0,0,0));stars.setColorAt(i,c);
 }
 sky.add(stars);
 const survey=yield* solarSystem(sky,lunar,globe,gpuEarth?.sun);
 return (eye,t,d)=>{
   const flight=missionEarth(d)
   // Below this point the flight sky still has unit opacity everywhere.
   // Cull the concealed stars before drawing millions of covered fragments.
   sky.visible=!flight||flight.height>15500
   if(!sky.visible)return
   sky.position.copy(eye.position);sky.rotation.y=.024*sin(t*.126);
   if(!flight)updateEarth(t,d.orbital);
   globe.position.y=lunar?64:-214;
   if(!lunar){
     globe.position.z=154+17*sin(.007*t);
     globe.position.x=19+11*sin(.011*t);
     globe.rotation.z=d.orbital?-.32+d.orbital.latitude:-.32+.082*sin(t*.015);
   }
   survey(eye,t,d)
   // The mission renderer owns the whole disk at *all* altitudes.
   // Keep the normal sphere for astronomical survey and Moon views.
   if(flight)globe.visible=false
 };
}
function gateSet(root){
 const rings=[],pulse=new T.MeshBasicMaterial({color:new T.Color(3.5,1.49,.102),fog:false});
 const shell=new T.MeshStandardMaterial({color:0xc57823,metalness:.57,roughness:.345});
 for(let i=0;i<3;i++){
   const g=group(root),hoop=group(g);
   for(let k=0;k<2;k++){
     const o=new T.Mesh(new T.TorusGeometry(k?1.061:1,k?.041:.022,8,92),k?shell:pulse);
     o.rotation.y=PI/2;hoop.add(o);
   }
   const tabs=builder(hoop,new T.MeshBasicMaterial({vertexColors:true}),false);
   for(let j=0;j<24;j++){
     const a=j*PI/12;
     tabs.box(j%3?0xffcc49:0xfff6c7,0,1.064*sin(a),1.064*cos(a),.104,j%3?.042:.094,.104,-a);
   }
   tabs.done();rings.push({g,hoop});
 }
 return (d,x)=>{
   const {challenge:c,region:r}=d;
   for(const [i,{g,hoop}] of rings.entries()){
     const p=c&&!c.done&&c.points[c.at+i],dx=p?p.dist-d.travel:0;
     g.visible=!!p&&dx<400;
     if(!g.visible)continue;
     g.position.set(x+dx,baseY(r)+(isAir(r)?p.alt:r==='mesa'?.89:r==='moon'?1.02:1.31),baseZ(r,x+dx)+p.lane);
     g.scale.setScalar(p.rad);g.rotation.y=r==='mesa'?-Math.atan(roadSlope(x+dx)):0;
     hoop.rotation.x=d.t*.49;
   }
 };
}
export function expeditionArt(scene,gpuEarth){
 const root=group(scene),maps={},gates=gateSet(root),waterFX=marineSpray(root),dust=tractionFX(root);
 root.visible=false;
 const regions=['mesa','alps','reef','moon','orbit'];
 requestArt(['plate-v1-strata','plate-v1-basalt','plate-v1-grit','galaxy-v1','vapor-v1']);
 function* build(region){
   yield* preparePlates();
   const m=materials(),world=group(),sectors=[],r=seedRandom(3741);
   if(region==='alps')m.clouds=yield* vapor(r);
   const cosmos=isSpace(region)?yield* planets(world,region==='moon',gpuEarth):null;
   const create=({mesa,reef,alps:mountains,orbit:orbitSector,moon:lunar})[region];
   for(let k=0;k<10;k++){
     const g=group(world),tick=[];
     yield;
     yield* create(g,m,r,k,tick);
     yield;
     const terrain=horizonTiles(world,g,m,region);
     const apron=region==='alps'?group(g):null;
     if(apron)yield* airfield(apron,m,seedRandom(911+k),k,tick);
     if(region==='reef')yield* islandPort(g,m,seedRandom(39511+k*79),k,tick);
     sectors.push({g,tick,terrain,apron});
   }
   const traverse=region==='moon'?lunarSurface(world,m):null
   return {world,m,cosmos,sectors,traverse};
 }
 for(const key of regions)maps[key]=buildSteps(()=>build(key));
 let active;
 const controls=skyControls()
 function show(d,craft,hero,eye,w){
   controls(d)
   const trip=d?.launch||d?.returnFlight
   root.visible=!!d;
   if(!root.visible){active?.removeFromParent();active=null;return}
   const {t,region}=d;
   const {world,m,cosmos,sectors,traverse}=maps[region].take();
   if(active!==world){active?.removeFromParent();active=world;root.add(world)}
   if(cosmos)cosmos(eye,t,d)
   const atlas=d.lunar&&(d.survey||d.astrolabe?.target)==='moon'
   if(traverse)traverse(atlas?null:d.lunar)
   m.asphalt.roughness=.81-w.wet*.52;
   m.asphalt.color.setScalar(1-.32*w.wet);
   if(m.clouds)m.clouds.opacity=(.52+.26*w.cover)*(1-.96*smooth(78,330,eye.position.y));
   if(m.clouds)m.clouds.color.copy(scene.fog.color).lerp(white,.76-.65*w.night-.41*w.storm);
   const x=hero.position.x;
   for(const [i,{g,tick,terrain,apron}] of sectors.entries()){
     if(trip||d.orbital||d.lunar||(region==='orbit'&&(d.survey||d.astrolabe?.target)&&!d.job&&!d.challenge&&!d.launch)){g.visible=false;continue}
     const delta=localX(i*128+64-x);
     g.position.x=x+delta-64;
     if(region==='orbit')g.position.y=0;
     g.visible=!!terrain||Math.abs(delta)<(cosmos?498:461);
     if(terrain)terrain(x,delta,d.start+d.travel);
     if(apron)apron.visible=!!d.phase||Math.abs(d.start+d.travel+delta-320)<510;
     if(region==='reef'){
       const k=Math.floor((d.start+d.travel+delta)/1280);
       g.position.y=-10-(i===9||i===5?0:Math.max(0,Math.sin(k*1.4617+i*8.18)-.62)*14);
     }
     if(g.visible)for(const f of tick)f(t,w);
   }
   gates(d,x);waterFX(d,craft.size,hero,eye,w);dust(d,craft,hero);
 }
 const plan=key=>maps[key==='launch'?'orbit':key==='runway'?'alps':key];
 show.prepare=key=>plan(key)?.step()??true;
 show.peek=key=>plan(key)?.ready?[plan(key).peek().world]:[];
 show.evict=(keep,trees)=>{
   for(const key of regions){
     if(keep.has(key))continue;
     const job=maps[key],world=job.peek()?.world;
     if(world){
       if(active===world)active=null;
       trees.add(world);
     }
     job.reset();
   }
 };
 return show;
}
export function moonRover(){
 const m={metal:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.39,roughness:.39}),
          lamps:new T.MeshBasicMaterial({vertexColors:true})};
 const g=group(),wheels=[],b=builder(g,m.metal),e=builder(g,m.lamps,false);
 const chalk=0xf5f2df,black=0x232332,gold=0xe9aa36;
 b.box(chalk,0,.574,0,2.88,.26,1.48);
 b.box(black,0,.49,0,2.77,.34,1.43);b.box(gold,-1.11,.95,0,.75,.61,1.31);
 b.box(chalk,.98,.955,0,.83,.56,1.5);b.box(black,-.387,.754,0,.78,.18,.72);
 b.box(black,-.71,1.08,0,.14,.83,.77,0,0,.22);
 const nickel=0x9da1aa,gray=0x555969;
 b.box(nickel,.965,1.25,0,.82,.048,1.51);
 b.box(black,1.405,.947,0,.043,.42,.697);
 for(let j=-4;j<=4;j++)b.box(nickel,1.43,.947+j*.04,0,.036,.009,.64);
 b.box(gray,.984,1.282,0,.53,.024,1.31);
 for(let i=-2;i<=2;i++)for(let j=-4;j<=4;j++)b.box(0x19295d,.984+i*.1,1.303,j*.14,.094,.016,.13);
 b.rod(nickel,[1.502,.723,-.786],[1.502,.723,.786],.049,.049,12,true);
 b.box(black,.517,1.158,0,.108,.24,.442,0,0,.24);
 e.box(0x24798d,.455,1.17,0,.016,.155,.365,0,0,.24);
 for(let k=-2;k<=2;k++)e.box(k===0?0xf89134:0x88faff,.44,1.144,k*.061,.016,k*k*.01+.047,.038,0,0,.24);
 b.box(black,-1.127,1.273,0,.749,.062,1.358);
 b.box(gold,-1.127,1.327,0,.697,.049,1.229);
 for(let j=-2;j<=2;j++)b.box(0xffc244,-1.127,1.357,j*.228,.667,.028,.184);
 b.rod(gray,[-1.34,1.31,-.428],[-1.34,2.1,-.428],.018);
 b.rod(nickel,[-1.34,2.067,-.428],[-1.34,2.686,-.428],.01);
 e.gem(0xff3421,-1.34,2.689,-.428,.039,.046,.039);
 for(let s of [-1,1]){
   const z=s*.757;
   b.box(black,.978,.956,z,.72,.421,.041);
   for(let j=0;j<11;j++)b.box(nickel,.67+j*.061,.951,z*1.031,.029,.383,.044,0,0,-.09);
   b.box(gold,.98,.743,z*1.021,.735,.069,.05);
   for(let i=0;i<7;i++)b.box(black,.672+i*.101,.743,z*1.032,.049,.07,.051,0,0,-.36);
   b.box(0x9a5f14,-1.11,1.006,s*.66,.704,.47,.017);
   for(let i=0;i<9;i++)b.box(i%2?0xe9a737:0xf4bc4b,-1.412+i*.074,1.01,s*.68,.061,.45,.042);
   for(let u of [-1.414,-.81]){
     b.box(black,u,1.033,s*.699,.048,.536,.04);
     b.box(chalk,u,1.04,s*.721,.062,.091,.03);
   }
   b.rod(nickel,[-.733,.795,s*.525],[-.53,.945,s*.525],.032);
   b.rod(nickel,[-.54,.945,s*.525],[.31,.945,s*.525],.032);
   b.rod(nickel,[.31,.945,s*.525],[.58,.739,s*.525],.032);
   b.rod(black,[1.304,.74,s*.68],[1.53,.74,s*.68],.042);
   b.box(gray,1.382,.959,s*.558,.113,.505,.319);
   b.box(black,1.436,.99,s*.55,.07,.23,.264);
   e.box(0xff5a29,1.459,.83,s*.539,.079,.045,.219);
   b.box(black,-1.51,1.19,s*.38,.085,.142,.395);
   e.box(0xff2424,-1.55,1.19,s*.38,.02,.089,.345);
   b.rod(black,[.36,.721,s*.284],[.36,1.17,s*.284],.043);
   b.rod(chalk,[.36,1.17,s*.284],[.25,1.17,s*.284],.049);
   for(let i=-1;i<=1;i++){
     const wheel=group(g,i*1.08,.375,s*.865);
     const rim=builder(wheel,m.metal);
     rim.rod(black,[0,0,-.18],[0,0,.18],.35,.35,32);
     for(let j=0;j<22;j++){
       const a=tau*j/22;rim.box(0x54535a,.36*cos(a),.36*sin(a),0,.032,.082,.385,0,0,a);
     }
     for(const side of [-1,1]){
       rim.add(new T.CircleGeometry(.35,32),black,new T.Matrix4().makeTranslation(0,0,side*.18));
       rim.add(new T.CircleGeometry(.258,24),chalk,new T.Matrix4().makeTranslation(0,0,side*.184));
       rim.add(new T.CircleGeometry(.156,16),gold,new T.Matrix4().makeTranslation(0,0,side*.197));
       for(let j=0;j<6;j++)rim.gem(black,.203*sin(j*PI/3),.203*cos(j*PI/3),side*.19,.028,.028,.04);
     }
     rim.add(new T.CircleGeometry(.115,18),gray,new T.Matrix4().makeTranslation(0,0,s*.204));
     rim.rod(nickel,[0,0,s*.205],[0,0,s*.241],.066,.049,8,true);
     for(let j=0;j<5;j++)rim.gem(black,.131*sin(tau*j/5),.131*cos(tau*j/5),s*.212,.013,.013,.022);
     b.rod(nickel,[i*1.08-.21,.66,s*.677],[i*1.08,.35,s*.84],.04);
     b.rod(gold,[i*1.08+.2,.66,s*.677],[i*1.08,.35,s*.84],.037);
     rim.done();wheels.push(wheel);
     b.rod(0xa3a4aa,[i*.95,.73,0],[i*1.08,.36,s*.83],.075);
   }
   b.box(gold,1.41,.894,.55*s,.044,.56,.24);
   e.box(0xd8ffff,1.475,.99,.55*s,.054,.14,.204);
   for(let j=0;j<5;j++)b.box(black,-1.492,1.105-j*.076,s*.35,.034,.022,.52);
 }
 b.rod(chalk,[-1.24,.96,.39],[-1.24,2.49,.39],.033);
 const dish=group(g,-1.24,2.41,.39),shell=builder(dish,m.metal);
 shell.rod(chalk,[0,0,0],[0,.21,0],.091,.492,32);shell.rod(black,[0,0,0],[0,.39,0],.026);
 shell.gem(gold,0,.38,0,.082,.063,.082);shell.done();
 b.done();e.done();
 const seat=[-.086,.846,0,.773]
 lunarCabin('rover',g,b,e,seat,.696)
 b.done();e.done()
 return {group:g,size:[3.02,2.81,2.24],seat,update:({travel,steer,t,action})=>{
   for(const w of wheels){w.rotation.order='YXZ';w.rotation.z=-travel/.375;w.rotation.y=w.position.x>0?-.23*steer:0}
   dish.rotation.order='YXZ';dish.rotation.y=.62*t;dish.rotation.z=.82;dish.position.y=2.41+action*.19;
 }};
}
