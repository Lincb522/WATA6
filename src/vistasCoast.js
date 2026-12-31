import * as T from 'three';
import {group,seedRandom,smooth,clamp,tau,sin,cos,mix} from './model.js';
import {detailMaps,n2,wrap} from './vistasTerrain.js';
const {abs,min,max,sqrt,pow,floor}=Math;
const sea=-10;
// Centre, near shoreline, half frontage, depth, relief, geology, settlement.
// Breaks between landforms preserve views out to open ocean.
const headlands=[
 [-1015,1066,938,1268,369,0,1],[374,843,432,782,184,0,1],
 [-2036,654,321,1040,248,1],[2551,550,584,1164,252,0,1],
 [-461,-837,1157,1225,341,0,1],[1489,-585,406,1059,159,0],
 [-4569,-574,1249,1202,221,0,2],[3897,-839,1036,1467,418,0,1],
 [5575,874,1095,809,247,0,1],[7072,1803,1567,1230,279,0,2],
 [8660,861,637,1453,233,0],[9741,581,386,1027,172,1],
 [7374,-1015,1286,1085,291,0,2],[9306,-507,529,1280,362,1],
 [11484,727,1123,1192,376,0,1],[11903,-919,695,1564,253,1],
 [14588,1296,365,960,388,1],[15368,1048,268,527,274,1],
 [15980,1610,416,824,516,1],[16633,729,311,647,229,1],
 [17508,1347,681,1301,471,1],[15149,-680,583,1137,232,1],
 [16492,-1059,274,1227,413,1],[17830,-528,676,948,239,0,1],
 [19488,609,851,1236,223,0],[21454,1711,1234,1106,204,0,2],
 [23228,1228,1122,1175,168,0,3],[24747,672,772,1157,163,0,4],
 [22337,-680,883,1408,318,0,1],[24218,-1248,1276,1214,277,0,2],
 [26519,1084,712,1127,252,0,1],[28300,577,769,1236,211,0],
 [28842,-1235,847,926,358,0],[29971,-752,538,1019,261,0,1]
];
const palettes=[0x635a4c,0x9d8975,0xd8bf97,0x566c50,0x305a42,0x204543,0x588140,0x406544,0x596473,0xa2a8ae,0x516c72,0x89a9b5,0xe5ddc4].map(v=>new T.Color(v));

function island(root,desc,material,far=0){
 const [xc,s,rx,rz,peak,karst,city]=desc,side=Math.sign(s);
 const nx=far?(far===2?29:44):max(17,min(60,Math.ceil(rx/14)));
 const nz=far?(far===2?17:26):max(15,min(35,Math.ceil(rz/31)));
 const g=new T.BufferGeometry(),pos=[],tint=[],uv=[],ix=[],elev=[];
 const color=new T.Color(),c=palettes;
 const land=(u,v)=>{
   const x=u*rx+xc,z=s+side*v*rz;
   const a=n2(x,z,32),b=n2(x,z,64),k=n2(x,z,128),m=n2(x,z,256),n=n2(x,z,512),p=n2(x,z,1024);
   const boat=city&&abs(u)<.715;
   const shoreline=.19*u*u+(.077*b+.053*m+.029*p)*(boat?.2:1);
   const q=(v-shoreline)/(1-shoreline);
   const belt=smooth(1,.544,abs(u+.046*k))*(1-smooth(.662,1,q));
   const spine=clamp(1-abs(u+.183*a+.131*b+.157*k+.064*n)*1.1);
   const erosion=1-abs(b+.388*k+.151*m);
   const knoll=max(.047,.356+.478*spine+.29*a+.172*b+.21*erosion+.144*k+.094*m+.052*n+.043*p);
   const folds=.819+.208*(1-abs(k+.319*m))+.138*(1-abs(m+.418*n));
   const profile=karst?pow(smooth(0,.272+.086*b,q),.355):smooth(-.052,.549+.089*a+.123*k,q);
   let mass=profile*belt*pow(knoll,1.253)*folds;
   if(karst)mass*=smooth(.922,.533,abs(u+.209*k+.119*m));
   const detail=clamp(1.86*belt)*(.383*k+.246*m+.157*n+.102*p);
   const erosionLine=karst?.036:.096;
   const toe=smooth(-.072,erosionLine,q+.037*detail)*smooth(1,.869,abs(u))*(1-smooth(.833,1,q));
   let h=sea-28+(33+6*detail)*toe+peak*mass;
   if(boat&&v<.229){
     const zone=smooth(.716,.588,abs(u))*(1-smooth(.054,.229,v));
     h=mix(h,sea-16+smooth(-.058,.036,v)*22.3,zone);
   }
   if(abs(u)>=.999||v<=-.139||v>=.999)h=sea-28;
   return h;
 };
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const u=i/nx*2-1,v=j/nz*1.14-.14,x=u*rx,z=side*v*rz;
   const y=land(u,v);elev.push(y);
   pos.push(x,y,z);uv.push((x+.214*z)/128,(z*.719+y*.887)/136);
   const k=i+j*(nx+1);
   if(j&&i){
     const a=k-nx-2,b=a+1,d=k-1;
     if(max(elev[k],elev[a],elev[b],elev[d])>=sea-.25)ix.push(a,d,b,d,k,b);
   }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(side<0?ix.reverse():ix);g.computeVertexNormals();
 const norm=g.attributes.normal;
 for(let i=0;i<elev.length;i++){
   const y=elev[i],x=pos[i*3]+xc,z=pos[i*3+2]+s,h=y-sea;
   const rough=n2(x,z,128),grain=n2(x,z,512)+.5*n2(x,z,1024),broad=n2(x,z,32);
   const rock=smooth(.759,.246,norm.getY(i)+.323*grain+.161*rough);
   const high=smooth(378,1241,h+128*rough+118*broad);
   color.copy(c[5]).lerp(karst?c[7]:c[6],smooth(-.512,.671,rough+.723*grain));
   color.lerp(karst?c[9]:c[1],rock*(.724+.258*grain));
   color.lerp(c[8],high*.877);
   if(h<21&&!karst)color.lerp(c[2],smooth(21,4,h)*.854);
   if(h<8)color.lerp(c[12],smooth(7,-3,h)*.871);
   color.multiplyScalar((1.246+grain*.203+rough*.116)*(.773+.227*max(0,norm.getY(i))));
   tint.push(color.r,color.g,color.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 root.add(new T.Mesh(g,material));
 return (x,d)=>land(x/rx,d/rz);
}

// Atlas of recessed glass panels, picked out by a separate emissive channel.
function glass(){
 const r=seedRandom(842243),n=128,a=new Uint8Array(n*n*4),b=new Uint8Array(a.length);
 for(let j=0;j<n;j+=8)for(let i=0;i<n;i+=8){
   const shine=r(),lum=r()<.445?.279+.715*r():0;
   for(let yy=0;yy<8;yy++)for(let xx=0;xx<8;xx++){
     const k=((j+yy)*n+i+xx)*4;
     const edge=xx===0||yy<2;
     const value=edge?.977:.373+.366*shine;
     a[k]=value*222;a[k+1]=value*246;a[k+2]=value*255;a[k+3]=255;
     if(!edge){b[k]=255*lum;b[k+1]=196*lum;b[k+2]=118*lum}b[k+3]=255;
   }
 }
 return [a,b].map(data=>{
   const tex=new T.DataTexture(data,n,n);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;return tex;
 });
}
function builder(parent,materials){
 const units=[[],[],[]],temp=new T.Object3D(),up=new T.Vector3(0,1,0);
 const box=(color,x,y,z,w,h,d,mat=0,rot=0)=>{
   temp.position.set(x,y,z);temp.rotation.set(0,rot,0);temp.scale.set(w,h,d);temp.updateMatrix();
   units[mat].push([temp.matrix.clone(),color]);
 };
 const beam=(color,x,y,z,x1,y1,z1,width)=>{
   const dir=new T.Vector3(x1-x,y1-y,z1-z);
   temp.position.set((x+x1)*.5,(y+y1)*.5,(z+z1)*.5);temp.scale.set(width,dir.length(),width);
   temp.quaternion.setFromUnitVectors(up,dir.normalize());temp.updateMatrix();
   units[0].push([temp.matrix.clone(),color]);
 };
 const finish=()=>{
   const color=new T.Color();
   units.forEach((cells,i)=>{
     if(!cells.length)return;
     const item=new T.InstancedMesh(materials.box,materials.items[i],cells.length);
     cells.forEach(([m,c],k)=>{item.setMatrixAt(k,m);item.setColorAt(k,color.set(c))});
     parent.add(item);
   });
 };
 return {box,beam,finish};
}
function port(root,desc,ground,mats,r){
 const [xc,s,rx,rz,peak,karst,city]=desc,side=Math.sign(s);
 const {box,beam,finish}=builder(root,mats);
 const facing=[0xd3c5ab,0xd8dbda,0xa6c1cb,0xb7d7e6,0x82a3b7,0x688fa6,0xc1bebb];
 const old=[0xeadfc9,0xe8d5b9,0xf1e9cb,0xe38c61,0xe4ac7d,0xf6cc8c,0xf1d794];
 const roofs=[0xb64d32,0x967046,0xd6815a,0x9d4628];
 const area=rx*.548;
 const portLength=area*2.12;
 box(0x6f777c,0,sea+.25,side*15,portLength,8,81);
 box(0xcfcaab,0,sea+4.85,side*(-24),portLength,1.35,4);
 for(let x=-area;x<area;x+=51)box(0xffcb86,x,sea+6,side*(-24),1.6,1.72,1.6,2);
 if(city===1){
   for(let j=0;j<5;j++){
     for(let x=-area+r()*25;x<area;x+=19+r()*15){
       const z=j*min(36,rz*.027)+24+r()*16;
       const y=max(sea+4,ground(x,z)),h=9+r()*17,w=13+11*r(),d=14+10*r(),rot=(r()-.5)*.389;
       box(old[floor(r()*old.length)],x,(y+h-20)*.5,side*z,w,y+h+20,d,0,rot);
       box(roofs[floor(r()*roofs.length)],x,y+h+1.3,side*z,w+1.5,3.5,d+1.8,0,rot);
       if(j<2)for(const xx of [-.23,.23]){
         const off=w*xx;
         box(0x4e6568,x+off*cos(rot)-side*(d*.5+.36)*sin(rot),y+h*.68,side*z-off*sin(rot)-side*(d*.5+.36)*cos(rot),w*.163,h*.314,.742,0,rot);
       }
     }
   }
   const x=-area*.36,h=59;
   box(0xf9efd9,x,h*.5-4,side*21,14,h,14);
   box(0x9c4931,x,h-1,side*21,18,6,18);
   box(0xe7c77e,x,h+6,side*21,4.1,13,4.1,2);
 }else if(city===2||city===3){
   const height=city===3?343:218;
   for(let j=0;j<6;j++){
     for(let x=-area+r()*29;x<area;x+=38+29*r()){
       const z=19+j*57+14*r(),w=21+r()*23,d=23+23*r();
       const y=max(sea+4,ground(x,z)),pulse=.223+.388*clamp(1-abs(x/area))+.244*sin(.014*x+j*.446);
       const h=19+height*(.283+r()*.724)*pulse*(.32+.72*smooth(0,3,j));
       const color=facing[floor(r()*facing.length)],top=y+h;
       box(color,x,(top-20)*.5,side*z,w,top+20,d,1);
       box(0xd6dad5,x,top+.5,side*z,w+1,1.4,d+1);
       if(r()>.567){
         box(color,x,top+h*.051,side*z,w*.718,h*.1,d*.76,1);
         if(h>111){box(0xc4c4be,x,top+h*.129,side*z,1.9,h*.12,2);box(0xff6142,x,top+h*.19,side*z,2,1.5,2,2)}
       }
     }
   }
   const x=area*.097,h=city===3?423:287,z=side*148;
   for(let i=0;i<6;i++){
     const w=69-7.8*i;
     box(0x81a4b8,x-i*1.47,h*(.089+.159*i),z,w,h*.19,w*.927,1);
     box(0xf4ebcc,x-i*1.47,h*(.175+.159*i),z,w+2,2.76,w*.927+2);
   }
   box(0xeed8b2,x-8,h+.024*h,z,4.7,62,4.7);box(0xff8442,x-8,h+.024*h+31,z,3.1,4,3.1,2);
 }else{
   const colors=[0x31798c,0x2e4c71,0xb84f38,0xe5dab8,0xc18841];
   for(let i=0;i<289;i++){
     const x=(floor(r()*51)-25)*15,z=floor(r()*6)*8+3;
     box(colors[floor(r()*5)],x,sea+6,side*z,13,5+5*floor(r()*4),7);
   }
   for(let x=-area+54;x<area;x+=173){
     const red=0xc55031;
     for(const q of [-1,1]){
       beam(red,x+q*14,-6,side*23,x+q*11,54,side*2,3.5);
       beam(red,x+q*14,-6,-side*17,x+q*11,54,side*2,3.5);
       beam(red,x+q*9,54,side*60,x+q*9,54,-side*102,2.91);
       beam(red,x+q*9,54,-side*88,x+q*9,89,side*8,1.31);
       beam(red,x+q*9,54,side*54,x+q*9,89,side*8,1.31);
       beam(red,x+q*9,54,side*8,x+q*9,89,side*8,2.93);
     }
     box(0xede4d6,x,56,side*45,26,9,21);
   }
 }
 finish();
}

function suspension(root,mats){
 const {box,beam,finish}=builder(root,mats);
 const red=0xc24c34,cable=0xaa4336;
 for(const x of [-1014,-797,786,1014]){
   box(0x737a75,x,13,0,18,60,27);
   box(0xbdb69d,x,42,0,23,6,34);
 }

 for(const x of [-451,451]){
   for(const z of [-17,17]){
     box(0x797c76,x,2,z,32,27,27);box(red,x,111,z,14,219,11);
     box(0xe3ccba,x,222,z,14.5,6,12);box(0xff541f,x,227,z,2.6,3,3,2);
   }
   for(const y of [47,110,160,210])box(red,x,y,0,11,8,34);
 }
 const top=x=>abs(x)<=451?81+139*(x/451)**2:48+171*((1060-abs(x))/609)**2;
 const deck=x=>48+15*(1-(x/1060)**2);
 for(let j=-47;j<47;j++){
   const x=j*22.55,x1=x+22.55,h=deck(x);
   box(0x755a54,x+11.25,h,0,22.8,6,33);
   for(const z of [-16,16]){
     beam(cable,x,top(x),z,x1,top(x1),z,2.89);
     beam(cable,x,h,z,x,max(h+1,top(x)),z,1.22);
   }
   if(!(j%3))box(0xffcf81,x,h+4,-16,2.5,1.2,1.5,2);
 }
 finish();
}
export function* archipelago(root){
 const rand=seedRandom(346236),{stone}=detailMaps(),[glassMap,lit]=glass();
 const cliff=new T.MeshStandardMaterial({vertexColors:true,map:stone,bumpMap:stone,bumpScale:.21,roughness:.916});
 const towers=new T.MeshStandardMaterial({map:glassMap,emissiveMap:lit,emissive:0xffedc5,metalness:.119,roughness:.367});
 const lights=new T.MeshBasicMaterial();
 const mats={cone:new T.ConeGeometry(1,1,5,1,true).translate(0,.5,0),box:new T.BoxGeometry(),items:[new T.MeshLambertMaterial(),towers,lights]};
 const entries=[],regatta=sails(root,mats,seedRandom(3572));
 function add(desc,far=0){
   const [x,s]=desc,base=group(root,0,0,s);
   const sample=island(base,desc,cliff,far);
   const settlement=group(base);
   if(!far)windbreak(settlement,desc,sample,mats,seedRandom(5531+Math.floor(x*17)));
   if(desc[6])port(settlement,desc,sample,mats,rand);
   entries.push({base,x,settlement,bound:desc[2]});
 }
 for(const d of headlands){add(d);yield;}
 for(const side of [-1,1]){
   for(let j=0;j<10;j++){
     const x=j*3137+rand()*566,z=side*(2021+1491*rand());
     add([x,z,1768+rand()*1623,2263+rand()*1454,529+rand()*811,0],1);yield;
   }
   for(let j=0;j<6;j++){
     const x=j*5401+rand()*1932,z=side*(5169+rand()*2957);
     add([x,z,4013+2389*rand(),4902+2371*rand(),1483+rand()*1261,0],2);yield;
   }
   for(let j=0;j<25;j++){
     const x=j*1248+rand()*1122,z=side*(495+1416*rand());
     add([x,z,77+211*rand(),212+433*rand(),61+rand()*152,1],2);yield;
   }
 }
 const arch=group(root,0,0,1212);
 suspension(arch,mats);
 return (route,t,w)=>{
   regatta(route,t);
   const night=w.night||0,dusk=w.dusk||0;
   lights.color.setScalar(.44+4.37*night+1.11*dusk);
   towers.emissiveIntensity=.012+.861*night+.221*dusk;
   const d=wrap(7190-route);
   arch.position.x=d;arch.visible=abs(d)<9160;
   for(const {base,x,settlement,bound} of entries){
     const dx=wrap(x-route);base.position.x=dx;
     base.visible=abs(dx)<12300+bound;
     settlement.visible=abs(dx)<6900+bound;
   }
 };
}

// Smaller windbreak pines mark the scale of the buildings against the cliffs.
function windbreak(parent,desc,ground,mats,r){
 const [,s,rx,rz,,karst,city]=desc,side=Math.sign(s);
 const count=min(floor(rx*1.44),1050),trees=new T.InstancedMesh(mats.cone,mats.items[0],count);
 const c=new T.Color(),point=new T.Object3D(),green=new T.Color(0x5f813a),dark=new T.Color(0x1a4541);
 let k=0;
 for(let j=0;j<count*2&&k<count;j++){
   const x=(r()-.5)*rx*1.86,d=rz*(.051+.721*r());
   const planting=n2(x,d+s,128)+.627*n2(x,d,256);
   const y=ground(x,d);
   if(y<2||planting<-.292||abs(ground(x,d-7)-y)>11)continue;
   if(city&&abs(x)<.559*rx&&d<(city===1?181:318))continue;
   const h=10+r()*14;
   point.position.set(x,y-h*.621,d*side);
   point.scale.set(h*.307,h*1.328,h*.321);
   point.rotation.set(0,tau*r(),.096*(r()-.5));point.updateMatrix();
   trees.setMatrixAt(k,point.matrix);
   c.copy(dark).lerp(green,.212+planting*.195+r()*.446).multiplyScalar(.774+.481*r());
   trees.setColorAt(k,c);k++;
 }
 trees.count=k;if(k)parent.add(trees);
}
function sails(root,mats,r){
 const flags=[],sails=new T.MeshLambertMaterial({color:0xfdf8e9,side:T.DoubleSide});
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([
   .1,1.6,0, -10,2,.32, -.1,26,0,
   .8,2,.15, 8,1.3,0,1,22,.16
 ],3));g.computeVertexNormals();
 for(let i=0;i<35;i++){
   const p=group(root),h=.586+.445*r(),s=r()<.5?-1:1;
   const x=(i+.28*r())*921,z=(327+113*r())*(i%3?1:-1);
   const {box,beam,finish}=builder(p,mats);
   box(0xf1ebde,0,.15,0,19,2.5,5);
   box(0x2d4f65,0,1.19,0,9,1.74,4);
   box(0x9e9388,0,14,0,.29,27,.31);
   box(0xed7446,-1.2,26,0,2.5,.85,.13);
   finish();
   const sail=new T.Mesh(g,sails);p.add(sail);
   p.scale.setScalar(h);p.rotation.y=s>0?.214:Math.PI-.109;
   flags.push({p,x,z,s,h});
 }
 return (route,t)=>{
   for(const {p,x,z,s,h} of flags){
     const dx=wrap(x+2.378*s*t-route);
     p.visible=abs(dx)<4300;
     if(!p.visible)continue;
     p.position.set(dx,sea+.23+.141*sin(t*1.72+x),z+7*cos(t*.196+h));
     p.rotation.x=.09+.056*cos(1.264*t+h);
   }
 };
}

// The 278 m cycling route fits inside one visibility cell. Concatenate the
// same headlands into a static mesh and group every port by material. The
// far shore no longer needs a new draw list during the swing over the rail.
// Capture a fixed shoreline once, before its live 32 km counterpart moves.
// Retain only references and transforms. The bay can be prepared later without
// regenerating the archipelago or moving an active ship's horizon.
export function shoreSources(holder){
 const source=[];
 holder.updateMatrixWorld(true);
 holder.traverseVisible(o=>{
   if(o.isMesh&&(!o.isInstancedMesh||Math.abs(o.matrixWorld.elements[12])<=5300))
     source.push({o,matrix:o.matrixWorld.clone()});
 });
 return source;
}
export function* bayShore(root,source){
 const sets=new Map(),surfaces=[];
 const v=new T.Vector3(),mat=new T.Matrix4(),c=new T.Color();
 let stone,vertices=0,triangles=0;
 for(const {o,matrix} of source){
   const g=o.geometry,a=g.attributes;
   if(o.isInstancedMesh){
     const key=o.material.uuid+g.uuid;
     if(!sets.has(key))sets.set(key,{g,m:o.material,parts:[],count:0});
     const s=sets.get(key);s.parts.push({o,matrix});s.count+=o.count;
   }else if(a.color){
     stone=o.material;
     vertices+=a.position.count;triangles+=g.index.count;
     surfaces.push({g,matrix});
   }
 }
 const terrain=new T.BufferGeometry(),indices=vertices>65535?new Uint32Array(triangles):new Uint16Array(triangles);
 const pos=new Float32Array(3*vertices),normal=new Float32Array(pos.length),color=new Float32Array(pos.length),uv=new Float32Array(2*vertices);
 let k=0,index=0;
 for(const {g,matrix} of surfaces){
   const a=g.attributes;
   for(let i=0;i<a.position.count;i++)v.fromBufferAttribute(a.position,i).applyMatrix4(matrix).toArray(pos,3*(k+i));
   for(const i of g.index.array)indices[index++]=i+k;
   normal.set(a.normal.array,k*3);color.set(a.color.array,k*3);uv.set(a.uv.array,k*2);
   k+=a.position.count;
   yield;
 }
 terrain.setIndex(new T.BufferAttribute(indices,1));
 for(const [name,values,n] of [['position',pos,3],['normal',normal,3],['color',color,3],['uv',uv,2]])terrain.setAttribute(name,new T.BufferAttribute(values,n));
 root.add(new T.Mesh(terrain,stone));
 const mats=new Set();
 for(const {g,m,count,parts} of sets.values()){
   const field=new T.InstancedMesh(g,m,count);
   let k=0;
   for(const {o,matrix} of parts)for(let i=0;i<o.count;i++){
     if(!(k%2048))yield;
     o.getMatrixAt(i,mat);mat.premultiply(matrix);field.setMatrixAt(k,mat);
     if(o.instanceColor){o.getColorAt(i,c);field.setColorAt(k,c)}
     k++;
   }
   root.add(field);mats.add(m);
 }
 return w=>{
   for(const m of mats){
     if(m.isMeshBasicMaterial)m.color.setScalar(.44+4.37*w.night+1.11*w.dusk);
     if(m.emissiveMap)m.emissiveIntensity=.012+.861*w.night+.221*w.dusk;
   }
 };
}
