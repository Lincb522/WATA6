import * as T from 'three';
import {PI,tau,sin,cos,group,clamp,seedRandom,V} from './model.js';
import {roadZ,roadSlope} from './routes.js';

const ink=0x142634,rubber=0x202931,steel=0x617580,chrome=0xd5e0e2,
 ivory=0xf9efd6,amber=0xff9d23,red=0xec5128,gold=0xeab15a,blue=0x16678c,
 teal=0x128c89,cyan=0x6cf5e7,light=0xffd589;
const cache=new Map();
function shape(name,make){
 if(!cache.has(name))cache.set(name,make());
 return cache.get(name);
}

// Bake the rigid parts of each assembly into a painted shell and a lamp
// layer. Only the articulated links need separate meshes during playback.
function payload(art,region,paints){
 const root=group(),nodes=new Map(),motion=[];
 const air=region==='alps',space=region==='orbit',sea=region==='reef';
 const q=new T.Quaternion(),scale=V(),pivot=V(),local=V(),normal=V(),up=V(0,1,0);
 const matrix=new T.Matrix4(),normalMatrix=new T.Matrix3(),paint=new T.Color();
 const joint=(parent,x,y,z,update)=>{
   const o=group(parent,x,y,z);motion.push((t,p)=>update(o,t,p));return o;
 };
 function add(parent,g,color,x,y,z,w,h,d,rx,ry,rz,lit=false,rotation){
   if(!nodes.has(parent))nodes.set(parent,[null,null]);
   const layers=nodes.get(parent),batch=layers[+lit]??={xyz:[],normals:[],rgb:[],faces:[]};
   const base=batch.xyz.length/3;
   if(!rotation)q.setFromEuler(new T.Euler(rx||0,ry||0,rz||0));
   matrix.compose(pivot.set(x,y,z),rotation||q,scale.set(w,h,d));normalMatrix.getNormalMatrix(matrix);
   paint.set(color);if(lit)paint.multiplyScalar(2.11);
   const coords=g.attributes.position,n=g.attributes.normal;
   for(let k=0;k<coords.count;k++){
     local.fromBufferAttribute(coords,k).applyMatrix4(matrix);
     normal.fromBufferAttribute(n,k).applyNormalMatrix(normalMatrix);
     batch.xyz.push(local.x,local.y,local.z);batch.normals.push(normal.x,normal.y,normal.z);
     batch.rgb.push(paint.r,paint.g,paint.b);
   }
   if(g.index)for(const k of g.index.array)batch.faces.push(base+k);
   else for(let i=0;i<coords.count;i++)batch.faces.push(base+i);
 }
 const cube=shape('cube',()=>new T.BoxGeometry()),ball=shape('orb',()=>new T.SphereGeometry(1,18,11));
 const tube=shape('tube',()=>new T.CylinderGeometry(1,1,1,16));
 const box=(p,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,lit=false)=>add(p,cube,c,x,y,z,w,h,d,rx,ry,rz,lit);
 const orb=(p,c,x,y,z,w,h=w,d=w,lit=false)=>add(p,ball,c,x,y,z,w,h,d,0,0,0,lit);
 const pipe=(p,c,x,y,z,r,h,rx=0,rz=0,lit=false)=>add(p,tube,c,x,y,z,r,h,r,rx,0,rz,lit);
 const beam=(p,c,a,b,r=.025,lit=false)=>{
   const v=V(...b).sub(V(...a)),len=v.length();
   const rot=new T.Quaternion().setFromUnitVectors(up,v.normalize());
   add(p,tube,c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,len,r,0,0,0,lit,rot);
 };
 function hoop(p,c,x,y,z,r,th,axis='x',lit=false){
   const g=shape('tor'+th/r,()=>new T.TorusGeometry(1,th/r,7,48));
   add(p,g,c,x,y,z,r,r,r,axis==='y'?PI/2:0,axis==='x'?PI/2:0,0,lit);
 }
 function plate(p,y=.075,w=.75,d=.83){
   box(p,rubber,0,y,0,w,.14,d);box(p,amber,0,y+.086,0,w*.945,.045,d*.9);
   for(const z of [-1,1])box(p,ivory,-w*.501,y+.05,z*d*.349,.014,.036,d*.176);
 }
 function post(p,x,y,z,h,r=.087){
   pipe(p,ink,x,y+h*.5,z,r,h);
   for(const f of [.73,.87])pipe(p,ivory,x,y+h*f,z,r*1.026,h*.06);
   orb(p,cyan,x,y+h,z,r*1.07,r*.67,r*1.07,true);
 }
 function rotor(p,x,y,z,radius,sign){
   pipe(p,steel,x,y-.063,z,.081,.162);
   const blade=joint(p,x,y,z,(o,t)=>o.rotation.y=t*sign*42);
   for(let i=0;i<3;i++){
     const a=tau*i/3;
     box(blade,ink,.51*radius*cos(a),0,-.51*radius*sin(a),radius,.022,.053,0,a);
     box(blade,amber,.91*radius*cos(a),.002,-.91*radius*sin(a),radius*.14,.025,.054,0,a);
   }
   orb(p,ivory,x,y,z,.065);
 }
 function rotorcraft(p){
   const body=joint(p,0,0,0,(o,t)=>{o.position.y=.085*sin(t*2.72);o.rotation.z=.043*sin(t*2);o.rotation.x=.058*cos(t*2.5)});
   orb(body,ivory,0,0,0,.59,.209,.35);orb(body,ink,-.463,-.015,0,.18,.165,.225);
   orb(body,blue,-.594,-.012,0,.071,.09,.121);orb(body,cyan,-.651,.022,.03,.027,.027,.027,true);
   for(const a of [-1,1])for(const b of [-1,1]){
     beam(body,steel,[a*.15,0,b*.121],[a*.495,.163,b*.721],.053);
     rotor(body,a*.495,.24,b*.721,.423,a*b);
     orb(body,b>0?red:cyan,a*.495,.126,b*.721,.056,.036,.062,true);
   }
   for(const s of [-1,1]){
     beam(body,ink,[0,-.114,.154*s],[0,-.362,.312*s]);
     beam(body,rubber,[-.339,-.365,.312*s],[.339,-.365,.312*s],.033);
   }
 }
 let marker=2.4,radius=1.16,through=false;
 if(art==='ring'||art==='runway'||art==='cloud'||art==='station'){
   through=true;marker=1.48;radius=1.;
   const iris=joint(root,0,0,0,(o,t,p)=>{o.rotation.x=art==='station'?.143*t:0});
   const docking=art==='station',landing=art==='runway';
   const color=art==='cloud'?light:cyan;
   if(!landing){
     for(const s of [-1,1])hoop(iris,docking?steel:ink,s*.048,0,0,1.029,.019);
     hoop(iris,color,-.054,0,0,1.022,.011,'x',true);
   }
   for(let i=0;i<24;i++){
     const a=tau*i/24,cy=cos(a),cz=sin(a);
     if(landing&&cy>.01)continue;
     const big=i%3===0;
     box(iris,big?amber:chrome,0,cy*1.04,cz*1.04,.132,big?.078:.034,big?.151:.071,a);
     box(iris,color,-.069,cy*1.04,cz*1.04,.017,.024,big?.135:.056,a,0,0,true);
     if(docking&&big){
       box(iris,ink,.38,cy*1.065,cz*1.065,.767,.087,.195,a);
       box(iris,ivory,.72,cy*1.075,cz*1.075,.09,.094,.202,a);
     }
   }
   if(docking)hoop(iris,chrome,.72,0,0,1.038,.04);
   if(landing)for(let i=0;i<8;i++)for(const s of [-1,1]){
     box(root,steel,i*.42,-.813,s*.918,.16,.044,.154);
     box(root,i<3?red:ivory,i*.42,-.781,s*.918,.143,.026,.085,0,0,0,true);
   }
   if(art==='cloud')for(let i=0;i<14;i++){
     const buoy=joint(root,0,0,0,(o,t)=>{o.rotation.x=.39*t+i*.466;o.position.x=.3*sin(t+i)});
     orb(buoy,light,0,1.224,.072*sin(i),.015,.016,.058,true);
   }
 }else if(art==='drone'||art==='rescue'&&air){
   rotorcraft(root);marker=.97;
   if(art==='rescue'){
     beam(root,ink,[0,-.134,0],[0,-1.8,0],.012);
     box(root,red,0,-1.95,0,.613,.32,.883);box(root,ivory,-.312,-1.94,0,.014,.236,.069);
     box(root,ivory,-.312,-1.94,0,.014,.069,.246);
   }
 }else if(art==='mail'){
   plate(root);
   pipe(root,teal,0,.541,0,.126,.91);pipe(root,ink,0,.244,0,.168,.18);
   box(root,red,0,1.22,0,.631,.673,.85);pipe(root,red,0,1.54,0,.315,.85,PI*.5);
   box(root,ink,-.325,1.417,0,.05,.122,.614);
   box(root,gold,-.367,1.491,0,.126,.047,.675);
   box(root,ivory,-.325,1.181,0,.02,.219,.391);
   for(const s of [-1,1])beam(root,red,[-.346,1.263,.175*s],[-.346,1.128,0],.012);
   const lever=joint(root,0,1.38,.466,(o,t,p)=>o.rotation.z=-PI*.46*(1-p));
   box(lever,chrome,0,.295,0,.048,.632,.044);box(lever,amber,-.072,.549,0,.194,.146,.048);
   marker=2.38;
 }else if(art==='flag'){
   marker=2.57;
   for(const s of [-1,1]){
     const mast=group(root,0,0,s*(air?3.79:1.3));
     plate(mast,.061,.415,.473);post(mast,0,0,0,2.314,.041);
     const flag=joint(mast,0,2.237,0,(o,t)=>o.rotation.y=.184*sin(3*t+s));
     for(let i=0;i<7;i++)for(let j=0;j<4;j++){
       box(flag,(i+j)%2?ivory:ink,.041*sin(i*1.31),-.058-j*.119,s*(.071+i*.119),.022,.12,.122,0,.36*cos(i*1.31)*s);
     }
     box(mast,amber,0,1.218,0,.13,.665,.073);
   }
 }else if(art==='wheel'||art==='cable'||art==='drill'){
   plate(root,.079,1.04,1.39);
   const bit=art==='drill',winch=art==='cable';
   if(bit){
     for(const s of [-1,1])beam(root,amber,[0,.17,s*.46],[0,1.94,s*.28],.047);
     box(root,ink,0,1.963,0,.423,.156,.851);
     const shaft=joint(root,0,0,0,(o,t,p)=>{o.rotation.y=17*t;o.position.y=.32-.36*p});
     pipe(shaft,steel,0,.95,0,.115,1.65);
     for(let i=0;i<28;i++)beam(shaft,chrome,[.171*sin(i*.55),.212+i*.048,.171*cos(i*.55)],[.171*sin((i+1)*.55),.26+i*.048,.171*cos((i+1)*.55)],.041);
     pipe(shaft,teal,0,1.629,0,.273,.476);
     marker=2.459;
   }else{
     const rim=joint(root,0,.802,0,(o,t,p)=>o.rotation.x=2.055*t+p*tau);
     pipe(rim,steel,0,0,0,.503,.464,0,PI*.5);
     if(winch){
       for(let i=-4;i<=4;i++)hoop(rim,gold,.049*i,0,0,.51,.025);
       for(const s of [-1,1])pipe(rim,teal,.26*s,0,0,.585,.044,0,PI*.5);
       beam(root,gold,[-.1,.687,.53],[-.729,.193,1.297],.023);
     }else{
       hoop(rim,rubber,0,0,0,.496,.165);
       for(let k=0;k<23;k++){
         const a=k*tau/23;box(rim,ink,0,.637*cos(a),.637*sin(a),.205,.061,.127,a);
       }
     }
     pipe(rim,ink,-.256,0,0,.323,.082,0,PI*.5);
     for(let k=0;k<8;k++){
       const a=k*tau/8;box(rim,chrome,-.304,.18*cos(a),.18*sin(a),.038,.296,.055,a);
     }
     pipe(rim,amber,-.329,0,0,.119,.078,0,PI*.5);
     marker=1.961;
   }
 }else if(['crate','dock','bridge','camp','ramp'].includes(art)){
   if(art==='crate'){
     plate(root,.081,1.364,1.663);
     box(root,amber,0,.757,0,1.231,1.168,1.526);
     for(const s of [-1,1]){
       box(root,ink,0,.756,s*.517,1.285,1.172,.087);
       box(root,ink,.571*s,.751,0,.098,1.172,1.578);
       box(root,steel,0,.74+s*.528,0,1.312,.074,1.593);
     }
     box(root,ivory,-.636,.756,0,.049,.402,.564);
     for(let i=0;i<10;i++)box(root,ink,-.662,.744,-.201+i*.043,.018,.197,.017+.013*cos(i));
     marker=1.95;
   }else if(art==='camp'){
     for(const s of [-1,1]){
       box(root,s>0?amber:teal,0,.662,s*.472,2.526,1.591,.054,-s*.631);
       for(const x of [-1.155,1.155]){
         beam(root,chrome,[x,0,s*.956],[x,1.359,0]);
         beam(root,ivory,[x*1.413,0,s*1.2],[x,1.196,0],.009);
       }
     }
     box(root,rubber,0,.075,0,2.627,.128,2.01);
     beam(root,ivory,[-1.251,1.34,0],[1.251,1.34,0],.047);
     marker=1.845;
   }else{
     const ramp=art==='ramp',height=ramp?.537:sea?.321:.116;
     const tilt=ramp?.209:0,deck=group(root,0,height,0);deck.rotation.z=tilt;
     const long=art==='bridge'?8:4;
     box(deck,ink,0,0,0,long,.185,2.32);
     for(let i=0;i<long*3;i++)box(deck,i%2?steel:0x7a898e,(i+.5)/3-long/2,.127,0,.308,.077,2.18);
     for(const s of [-1,1]){
       box(deck,amber,0,.19,1.061*s,long,.066,.106);
       for(let i=0;i<4;i++)box(deck,ivory,i*.87-1.32,.221,s*.36,.118,.019,.814,0,-s*.564);
       if(!ramp)for(const x of [-1.63,1.63]){
         post(deck,x,.218,s*1.154,.781);
         hoop(deck,rubber,x,-.127,s*1.239,.28,.111,'z');
       }
     }
     radius=1.591;marker=ramp?1.28:1.882;
   }
 }else if(art==='satellite'||art==='sail'||art==='radar'){
   const satellite=art!=='radar',wing=group(root,0,space?0:.971,0);
   if(satellite){
     box(wing,gold,0,0,0,.813,.68,.76);box(wing,ink,.439,0,0,.148,.633,.711);
     for(let k=0;k<8;k++)box(wing,chrome,.52,-.276+k*.079,0,.028,.039,.552);
     for(const s of [-1,1]){
       beam(wing,steel,[0,0,0],[0,0,s*2.57],.034);
       const panel=joint(wing,0,0,s*.541,(o,t,p)=>o.rotation.z=.235*sin(t*.6)+.14+p*.456);
       const sail=art==='sail';
       box(panel,chrome,0,0,s*1.08,.07,sail?2.147:1.157,2.149);
       for(let i=0;i<7;i++)for(let j=0;j<4;j++){
         box(panel,sail?((i+j)%2?ivory:gold):((i+j)%2?0x1e4e90:0x19386a),-.043,(j-1.5)*(sail?.525:.276),s*(.18+i*.302),.034,sail?.507:.262,.279);
       }
     }
     marker=1.53;
   }else{
     pipe(root,ink,0,.5,0,.154,1.03);plate(root);
     marker=2.372;
   }
   const dish=joint(wing,satellite?-.59:0,satellite?0:.308,0,(o,t)=>{o.rotation.y=(satellite?.168:.765)*sin(t);o.rotation.z=-.304});
   if(satellite)dish.scale.setScalar(.497);
   for(let i=0;i<=5;i++)hoop(dish,chrome,-.01*i*i,0,0,.141*i+.023,.039);
   for(let j=0;j<18;j++){
     const a=j*tau/18;
     beam(dish,steel,[0,0,0],[-.24,.732*sin(a),.732*cos(a)],.021);
     if(!(j%6))beam(dish,ivory,[-.24,.723*sin(a),.723*cos(a)],[-.834,0,0],.017);
   }
   orb(dish,light,-.812,0,0,.109,.077,.077,true);
 }else if(['rock','debris','ice'].includes(art)){
   const r=seedRandom(2734),ice=art==='ice',orbit=art==='debris';
   const stone=joint(root,0,orbit?0:.18,0,(o,t)=>{if(orbit)o.rotation.set(.136*t,.287*t,-.224*t)});
   for(let i=0;i<14;i++){
     const h=i===0?1.12:.223+r()*.494;
     add(stone,shape('rock',()=>new T.IcosahedronGeometry(1,0)),
       ice?i%2?0xc7eaf8:0x99c8dc:i%2?0x887d75:0x5d626e,
       i?(r()-.5)*1.882:0,i?(r()-.5)*.545:.22,i?(r()-.5)*2.118:0,
       h,h*(ice?1.16:.801),h,.412*r(),tau*r(),.334*r());
   }
   marker=2.037;
 }else if(art==='fish'){
   for(let i=0;i<11;i++){
     const fish=joint(root,0,0,0,(o,t)=>{
       const a=t*.577+i*4.421;o.position.set(1.229*cos(a),.519*sin(a*.621+i),1.538*sin(a));o.rotation.y=-a-PI*.5;
     });
     orb(fish,i%2?0x53acbc:0x98bace,0,0,0,.38,.143,.093);
     box(fish,amber,-.354,0,0,.193,.203,.037,0,0,PI/4);
     for(const s of [-1,1])orb(fish,ink,.257,.031,.061*s,.025);
   }
   marker=1.37;
 }else if(art==='wreck'){
   const hull=group(root);hull.rotation.set(-.39,.516,.221);
   orb(hull,0x844a39,0,0,0,2.285,.53,.863);
   box(hull,steel,0,.34,0,3.302,.16,1.424);
   box(hull,0xa36744,-.096,.668,0,1.012,.611,1.038);
   for(let i=0;i<8;i++)for(const s of [-1,1])beam(hull,steel,[i*.42-1.454,.1,.716*s],[i*.42-1.454,.761,.857*s],.037);
   post(hull,-.341,.875,0,.91,.049);marker=2.458;
 }else if(art==='rescue'){
   hoop(root,red,0,.138,0,.944,.208,'y');
   pipe(root,rubber,0,.024,0,.883,.119);
   for(let i=0;i<8;i++){
     const a=i*tau/8;box(root,ivory,.946*cos(a),.132,.946*sin(a),.428,.4,.145,0,-a);
   }
   orb(root,amber,0,.381,0,.68,.32,.74);
   box(root,red,-.027,.676,0,.586,.043,.13);box(root,red,-.027,.678,0,.13,.045,.586);
   post(root,0,.22,-.91,1.154,.046);marker=1.698;
 }else if(art==='chute'){
   const canopy=joint(root,0,.564,0,(o,t)=>o.rotation.x=.109*sin(t*1.624));
   orb(canopy,ivory,0,.244,0,1.124,.378,1.126);
   for(let j=0;j<12;j++){
     const a=j*tau/12;
     orb(canopy,j%2?red:ivory,.764*sin(a),.128,.764*cos(a),.537,.32,.532);
     beam(canopy,steel,[1.17*sin(a),.01,1.17*cos(a)],[0,-1.7,0],.009);
   }
   pipe(canopy,ink,0,-1.788,0,.236,.306);orb(canopy,amber,0,-1.573,0,.223,.168,.224);
   marker=1.727;
 }else{
   const buoy=art==='buoy',flare=art==='flare';
   if(buoy){
     pipe(root,red,0,.179,0,.692,.547);hoop(root,rubber,0,.156,0,.696,.073,'y');
     pipe(root,ivory,0,.42,0,.638,.092);
   }else plate(root);
   pipe(root,amber,0,.718,0,.207,1.146);
   for(const y of [.536,.857,1.118])pipe(root,ink,0,y,0,.213,.107);
   pipe(root,steel,0,1.289,0,.341,.146);
   const lamp=joint(root,0,1.621,0,(o,t)=>o.rotation.y=3.286*t);
   pipe(lamp,ink,0,0,0,.177,.567);box(lamp,flare?red:light,0,0,0,.459,.311,.268,0,0,0,true);
   for(const s of [-1,1])orb(lamp,light,.235*s,0,0,.091,.163,.154,true);
   pipe(root,teal,0,1.97,0,.324,.121);marker=2.427;
   if(flare)for(let i=0;i<9;i++){
     const spark=joint(root,0,2,0,(o,t)=>{
       const v=(t*1.18+i*.129)%1;
       o.position.set(-.313*v+.084*sin(t+i),2+v*1.635,v*.18*cos(i));
       o.scale.setScalar(1-v);
     });
     orb(spark,i%2?light:red,0,0,0,.087,.217,.094,true);
   }
 }
 for(const [parent,layers] of nodes)layers.forEach((a,i)=>{
   if(!a)return;
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(a.xyz,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(a.rgb,3));
   geo.setAttribute('normal',new T.Float32BufferAttribute(a.normals,3));
   geo.setIndex(a.faces);
   const mesh=new T.Mesh(geo,paints[i]);parent.add(mesh);
   mesh.receiveShadow=!i;mesh.castShadow=!i;
 });
 return {root,marker,radius,through,tick:(t,p)=>{for(const fn of motion)fn(t,p)}};
}

export function objectiveArt(scene){
 const marker=group(scene),mount=group(marker),indicator=group(marker),pointer=group(indicator);
 marker.visible=false;
 const library=new Map(),paint=[new T.MeshStandardMaterial({vertexColors:true,roughness:.487,metalness:.263}),
   new T.MeshBasicMaterial({vertexColors:true})];
 const brass=new T.MeshBasicMaterial({color:0xffc363,side:T.DoubleSide});
 const accent=new T.MeshBasicMaterial({color:0x70fff1,side:T.DoubleSide});
 const dark=new T.MeshBasicMaterial({color:0x143035,side:T.DoubleSide});
 const arc=new T.RingGeometry(.963,1.,72,1,-PI*.5,tau);
 const ring=new T.Mesh(arc,accent);marker.add(ring);
 const bezel=new T.Mesh(new T.RingGeometry(.945,1.016,72),dark);marker.add(bezel);
 const diamond=new T.Mesh(new T.RingGeometry(.122,.171,4),brass);
 pointer.add(diamond);
 const tip=new T.Mesh(new T.ConeGeometry(.083,.103,4),accent);tip.rotation.z=PI;tip.position.y=-.279;pointer.add(tip);
 const lamp=new T.Mesh(new T.SphereGeometry(.036,9,6),accent);pointer.add(lamp);
 let last;
 return (objective,hero,camera,t=0)=>{
   marker.visible=!!objective;
   if(!objective)return;
   const {art,region,id}=objective,dx=Number(objective.dx??35),dy=Number(objective.dy??0),lane=Number(objective.lane??0);
   if(!Number.isFinite(dx+dy+lane)||dx< -15){marker.visible=false;return;}
   const sea=region==='reef',land=region==='mesa',air=region==='alps',space=region==='orbit',lunar=region==='moon',sub=id==='sub';
   const progress=clamp(Number(objective.progress)||0);
   const key=art+'-'+region;
   if(!library.has(key))library.set(key,payload(art,region,paint));
   const model=library.get(key);
   if(last!==model){
     if(last)mount.remove(last.root);mount.add(model.root);last=model;
   }
   const x=hero.position.x+dx,z=lane+(land?roadZ(x):sea?342:0);
   const y=(air||space||sub?hero.position.y:sea?-10:0)+dy;
   marker.position.set(x,y,z);
   const dist=camera.position.distanceTo(marker.position);
   if(dist>camera.far*.95||dist<.23){marker.visible=false;return;}
   const yaw=land?-Math.atan(roadSlope(x)):0;
   const gate=model.through;
   const scale=gate?(air?11.6:space?5.8:2.12):air?2.32:space?1.68:lunar?1.41:sea?1.34:.78;
   marker.scale.setScalar(scale);
   const offshore=sea&&!sub;
   const base=offshore?.114*sin(t*1.75+x*.035):0;
   const lift=art==='drone'?(air?0:sea?3.63:2.87):art==='fish'&&!sub?.216:0;
   mount.position.set(0,base+lift,0);
   mount.rotation.set(offshore?.038*sin(t*1.67):0,yaw,offshore?.026*cos(t*2.46):0);
   // As the pilot crosses a non-solid service target, leave its
   // guide in place without drawing the prop through the camera.
   const clearance=air||space?1.41:sea?1.05:.739;
   mount.visible=gate||art==='ramp'||art==='bridge'||art==='flag'||
     (dist>scale*1.24&&Math.hypot(dx,hero.position.z-z,hero.position.y-y-lift*scale)>clearance*scale);
   model.tick(t,progress);
   for(const deco of [ring,bezel]){
     deco.scale.setScalar(model.radius);
     deco.rotation.set(gate?0:-PI*.5,gate?PI*.5:0,0);
     deco.position.set(gate?(deco===ring?-.084:-.074):0,gate?0:(deco===ring?.072:.054)+base,0);
   }
   arc.setDrawRange(0,6*Math.floor(72*progress));
   indicator.position.set(0,model.marker+base+lift,0);
   indicator.lookAt(camera.position);
   indicator.scale.setScalar(Math.max(.74,Math.min(8,dist*.042/scale)));
   pointer.position.y=.041*sin(3.2*t);
   brass.color.set(progress>.95?0x5affd7:0xffbd48).multiplyScalar(1.38+.401*sin(t*3.4));
   accent.color.set(0x74fff1).multiplyScalar(1.91);
 };
}
