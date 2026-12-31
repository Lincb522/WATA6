import * as T from 'three';
import {builder,label} from './expeditionArt.js';
import {group,tau,sin,cos} from './model.js';

const shell=0xf5eee3,rail=0xbcbdc3,steel=0x718196,ink=0x1b2536,gold=0xeaa039,
 amber=0xffcd63,cyan=0x8dfaff,red=0xe24e27,sides=[-1,1];
const transform=new T.Matrix4();
const at=(x,y,z)=>transform.makeTranslation(x,y,z);
function batches(g,m){
 const b=builder(g,m.metal,false),e=builder(g,m.lamps,false);
 return {b,e,finish(){b.done();e.done()}};
}
// Cylindrical pressure modules, with a shoulder, docking hatch, service
// conduits and a circumferential belt of windows. Local axis is +Z.
function moduleBody(b,e,x,y,z,h,r,accent=gold){
 const p=(d,a=0,k=0)=>[x+k*r*cos(a),y+k*r*sin(a),z+d];
 function ring(c,d,w,rad,taper=rad){
   b.rod(c,p(d),p(d+w),rad*r,taper*r,24,true);
 }
 ring(shell,-h*.39,h*.78,1);
 for(let i=0;i<8;i++){
   const a=tau*i/8;
   b.rod(i%2?rail:steel,p(-h*.38,a,1),p(h*.38,a,1),r*.024);
   e.gem(i%2?cyan:amber,...p(-h*.21,a,1.009),r*.062,r*.062,h*.025);
 }
 for(const s of sides){
   ring(ink,h*s*.371,h*s*.052,1.042);
   ring(rail,h*s*.422,h*s*.078,1.037,.741);
   ring(ink,h*s*.496,h*s*.029,.754);
   ring(accent,h*s*.293,h*s*.062,1.031);
   ring(rail,h*s*.524,h*s*.021,.616);
 }
}
function dish(parent,m,x,y,z,size,tilt,tick){
 const axis=group(parent,x,y,z),{b,e,finish}=batches(axis,m);
 axis.scale.setScalar(size);
 const at=(r,a)=>[cos(a)*r,sin(a)*r,-.394*r*r];
 for(let i=0;i<6;i++){
   let u=i/6,v=(i+1)/6;
   b.rod(i%2?shell:0xe0e5eb,[0,0,-.394*u*u],[0,0,-.394*v*v],u,v,32);
 }
 b.add(new T.TorusGeometry(1,.027,6,38),steel,transform.makeTranslation(0,0,-.394));
 for(let i=0;i<12;i++){
   const a=tau*i/12;
   b.rod(steel,at(0,a),at(.57,a),.019);
   b.rod(steel,at(.57,a),at(1,a),.019);
   if(!(i%3))b.rod(ink,at(1,a),[0,0,-.777],.017);
 }
 b.rod(gold,[0,0,.443],[0,0,-.829],.061,.036,12,true);
 e.gem(amber,0,0,-.795,.081,.081,.06);finish();
 axis.rotation.order='YXZ';axis.rotation.x=tilt;
 tick.push(t=>axis.rotation.y=.69*sin(t*.256+z));
}
// Photovoltaic blankets. Thin cell strips are grouped into modules with
// conducting seams. One common hinge drives both pairs at a switching bay.
function array(b,x,y,z,width,height,n,m){
 b.box(0x91a9c1,x,y,z,width,height,.127);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
   const color=[0x10214d,0x244e90,0x202860,0x335a98,0x142653][(i+3*j)%5];
   b.box(color,x+width*((i+.5)/n-.5),y+height*((j+.5)/m-.5),z,
     width*.964/n,height*.944/m,.162);
 }
 for(const s of sides)b.box(gold,x+s*width*.496,y,z,.095,height+.119,.209);
 b.box(0xbaa885,x,y,z,.083,height+.287,.22);
}
function truss(b,start,end,y,z,d,n){
 const dx=(end-start)/n;
 for(const s of sides)for(const k of sides){
   const point=(i,j=s)=>[start+dx*i,y+d*j,z+d*k];
   b.rod(rail,point(0),point(n),.103,.103,6);
   for(let i=0;i<n;i++){
     b.rod(i%2?gold:steel,point(i),point(i+1,-s),.066,.066,5);
     if(k>0)b.rod(shell,point(i),[start+dx*i,y+d*s,z-d*k],.094,.094,5);
   }
 }
}
function centrifuge(station,m,tick){
 const wheel=group(station,0,0,-3.614),{b,e,finish}=batches(wheel,m);
 const polar=(a,r,z)=>[cos(a)*r,sin(a)*r,z];
 for(const [r,d,c] of [[14,.981,steel],[12.77,.221,gold],[15.45,.133,rail],[4.63,.23,ink]]){
   b.add(new T.TorusGeometry(r,d,8,88),c);
 }
 for(const z of [-1.36,1.36])b.add(new T.TorusGeometry(13.991,.177,6,80),rail,at(0,0,z));
 for(let i=0;i<24;i++){
   const a=tau*i/24,delta=tau/24;
   b.box(i%6?0xdddcd9:gold,...polar(a,14,0),2.321,3.273,2.626,0,0,a);
   b.box(i%3?rail:ink,...polar(a,14,-1.322),2.051,2.765,.251,0,0,a);
   b.box(ink,...polar(a,14,-1.465),.931,2.65,.168,0,0,a);
   b.rod(shell,polar(a-delta*.5,13.357,-1),polar(a-delta*.5,15.55,.976),.121);
   for(const k of [-1,0,1])e.box(i%3?cyan:amber,...polar(a+.056*k,14,-1.563),.413,.466,.067,0,0,a);
   if(i%3)continue;
   // Cross-braced spokes run to a rotating central hub.
   for(const s of sides){
     b.rod(shell,polar(a+.212*s,3,0),polar(a+.063*s,13.22,0),.16,.204);
     b.rod(steel,polar(a+.215*s,3.94,s*1.34),polar(a+.101*s,13.214,0),.093);
     for(let j=0;j<4;j++){
       const d=4.31+2.103*j;
       b.rod(steel,polar(a+.74*s/d,d,0),polar(a-.74*s/(d+2.103),d+2.103,0),.071);
     }
   }
   b.box(ink,...polar(a,7.465,0),3.789,1.124,.651,0,0,a);
   b.box(gold,...polar(a,7.465,-.371),3.067,.821,.164,0,0,a);
   e.gem(i%2?cyan:amber,...polar(a,15.57,0),.321,.321,.391);
 }
 b.rod(rail,[0,0,-1.815],[0,0,1.815],3.724,3.724,44,true);
 b.rod(ink,[0,0,-1.86],[0,0,1.86],3.289,3.289,44,true);
 finish();
 tick.push(t=>wheel.rotation.z=t*.134);
}
function* station(g,m,tick){
 const base=group(g,68,7.5,98),{b,e,finish}=batches(base,m);
 base.name='Aurora orbital habitat';
 base.rotation.set(-.166,-.383,.223,'YXZ');
 moduleBody(b,e,0,0,.156,21.56,2.804,red);
 moduleBody(b,e,0,0,-13.533,5.396,1.733);
 b.rod(ink,[0,0,-16.347],[0,0,-17.189],1.174,.939,24,true);
 b.add(new T.TorusGeometry(.899,.129,6,26),rail,at(0,0,-17.2));
 for(let j=0;j<6;j++){
   const a=tau*j/6;
   e.gem(cyan,1.293*cos(a),1.293*sin(a),-16.41,.142,.142,.112);
 }
 yield;centrifuge(base,m,tick);yield;
 truss(b,-39,39,0,6.74,1.147,26);
 b.rod(steel,[-39,0,6.74],[39,0,6.74],.459,.459,12,true);
 for(const s of sides){
   yield;moduleBody(b,e,5.16*s,0,7.92,8.35,1.684,s<0?gold:red);
   for(const i of [0,1]){
     const x=(24.23+10.227*i)*s;
     const wing=group(base,x,0,6.74),p=builder(wing,m.metal,false);
     for(const k of sides){
       array(p,0,10.674*k,0,8.32,17.08,4,14);
       p.box(ink,0,1.857*k,0,7.392,.362,.613);
       p.box(rail,0,1.112*k,0,.526,2.691,.524);
     }
     p.done();
     tick.push(t=>wing.rotation.x=-.274+.292*sin(.157*t+s*.43+i*.28));
     b.box(rail,x,0,6.74,6.28,2.569,2.68);
     b.box(ink,x,0,5.317,4.43,1.28,.218);
     for(let j=-3;j<=3;j++)e.box(j===2?amber:cyan,x+.536*j,0,5.201,.319,.616,.067);
     // Opposing radiator vanes behind the photovoltaic truss
     b.box(steel,13.365*s,5.191*(i?1:-1),7.22,5.61,8.967,.298);
     for(let j=0;j<8;j++)b.box(shell,13.365*s,(1.95+j*.999)*(i?1:-1),7.221,5.345,.916,.367);
   }
   b.box(gold,39.21*s,0,6.74,.815,2.912,2.766);
   b.rod(rail,[39*s,0,6.74],[42*s,0,6.74],.143);
   e.gem(s<0?0xff3926:cyan,42*s,0,6.74,.442,.442,.442);
   b.rod(steel,[18*s,0,6.74],[18*s,-5.416,3.946],.242);
   dish(base,m,18*s,-5.416,3.946,2.379,-.51,tick);
 }
 // A hinged service manipulator and its grasping head.
 const p=[-8.384,1.134,6.732],q=[-9.731,8.181,2.471],r=[-14.61,11.769,-3.36];
 for(const [a,d] of [[p,q],[q,r]]){
   b.rod(shell,a,d,.476,.397,12,true);
   b.add(new T.SphereGeometry(.781,12,8),gold,at(...d));
 }
 b.rod(steel,r,[-15.132,11.821,-5.427],.276,.592,12,true);
 e.gem(amber,-15.132,11.821,-5.451,.41,.426,.224);
 finish();
 label(base,'AURORA  01',-24.23,0,5.073,5.29,1.573,'#fff1ca','#1d2c43',Math.PI);
}
// A separate observatory, with a deep optical baffle and an open aperture
// door, makes the reverse view of the station sector distinct.
function telescope(g,m,tick){
 const base=group(g,75,-6.122,-84),{b,e,finish}=batches(base,m);
 base.rotation.set(.36,1.092,.228,'YXZ');
 moduleBody(b,e,0,0,-5.591,9.72,3.456);
 moduleBody(b,e,0,0,1.985,5.485,2.921,red);
 for(const z of [4.087,6.71,9.326,11.933]){
   b.rod(rail,[0,0,z],[0,0,z+2.66],2.622,2.622,38);
   b.rod(steel,[0,0,z+.021],[0,0,z+2.69],2.483,2.483,38);
   b.rod(ink,[0,0,z+.067],[0,0,z+.296],2.764,2.764,38);
 }
 b.rod(ink,[0,0,7.325],[0,0,8.275],2.596,2.596,36,true);
 b.rod(0x4773ae,[0,0,8.179],[0,0,8.344],2.31,2.31,36,true);
 for(const s of sides){
   b.rod(gold,[2.638*s,0,-3.512],[16.414*s,0,-3.512],.188);
   array(b,10.516*s,0,-3.491,11.217,6.546,12,5);
   b.rod(steel,[2.442*s,0,5.381],[4.429*s,-3.329,5.428],.204);
   dish(base,m,4.429*s,-3.329,5.428,1.518,.392,tick);
 }
 b.add(new T.TorusGeometry(2.575,.14,6,40),gold,at(0,0,14.604));
 const cover=group(base,0,2.629,14.739);
 const door=builder(cover,m.metal,false);
 door.rod(shell,[0,2.78,-.093],[0,2.78,.093],2.784,2.784,32,true);
 door.rod(ink,[0,2.78,.09],[0,2.78,.129],2.451,2.451,32,true);
 door.done();finish();
 tick.push(t=>{
   base.rotation.z=.306+.29*sin(.08*t);
   cover.rotation.x=.699+.29*sin(.123*t);
 });
}
function satellite(g,m,tick,x,y,z,size,phase,variant){
 const base=group(g,x,y,z),{b,e,finish}=batches(base,m);
 base.scale.setScalar(size);base.rotation.order='YXZ';
 const h=variant?1.726:1.329;
 b.box(ink,0,0,0,3.021,2*h,3.107);
 for(const side of sides){
   b.box(rail,0,h*side,0,3.241,.114,3.146);
   b.box(steel,1.534*side,0,0,.151,h*2.053,3.144);
   b.box(gold,0,0,1.553*side,2.892,h*1.843,.139);
   for(let i=-2;i<=2;i++){
     b.box(i%2?0xe8a335:0xffbf62,.519*i,.034,1.655*side,.463,h*1.677,.089);
     b.box(i%2?rail:shell,1.661*side,.401*i,.034,.108,.297,2.822);
   }
   b.rod(steel,[1.512*side,0,0],[2.651*side,0,0],.276,.224,12,true);
   const a=variant?3.87:2.622;
   array(b,(2.652+a)*side,0,0,a*2,variant?4.81:3.13,variant?8:6,4);
   b.rod(rail,[side,1,1],[side,4.562,2.74],.079,.025);
   e.gem(side<0?red:cyan,side,4.562,2.74,.101,.147,.112);
   b.rod(steel,[0,side*1.123,1.654],[0,1.392*side,2.544],.215,.358,12,true);
 }
 b.rod(ink,[0,0,-1.637],[0,0,-2.276],.867,.533,16,true);
 if(variant) dish(base,m,0,0,-2.449,2.257,-.312,tick);
 else{
   b.rod(steel,[0,0,-2.223],[0,0,-3.731],.822,.975,20,true);
   b.rod(ink,[0,0,-3.712],[0,0,-3.915],.886,.863,20,true);
   b.rod(0x21306e,[0,0,-3.908],[0,0,-3.962],.735,.735,20,true);
   b.add(new T.TorusGeometry(.946,.067,5,20),gold,at(0,0,-3.654));
 }
 finish();
 tick.push(t=>{
   base.position.y=y+2.1*sin(.247*t+phase);
   base.rotation.set(.203+.197*sin(.218*t+phase),-.277+.371*sin(t*.167+phase),.535*cos(.122*t+phase),'YXZ');
 });
}

// A rock has a continuous radial displacement field sampled on the unit
// sphere. Differently oriented bowls and raised rims leave a cratered face.
// The fleet is batched per sector; only its closest two bodies tumble.
function rock(size,detail,r){
 const shape=new T.IcosahedronGeometry(1,detail),p=shape.attributes.position;
 const tones=detail>3?new Float32Array(p.count):null;
 const axis=[.75+r()*.74,.51+r()*.52,.64+r()*.54];
 const phase=r()*tau;
 const craters=Array.from({length:detail*2+3},()=>{
   const a=tau*r(),y=2*r()-1,h=Math.sqrt(1-y*y);
   return [cos(a)*h,y,sin(a)*h,1/(.014+.105*r())];
 });
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   let f=1+.138*sin(3.19*x+1.473*z+phase)*cos(4.37*y+phase)
     +.088*sin(7.731*x+8.927*z+phase)*cos(3.12*z+4.116*y)
     +.059*cos(12.341*y+3.71*x+5.27*z+phase);
   for(const [a,b,c,span] of craters){
     const d=(1-a*x-b*y-c*z)*span;
     if(d<1.39)f+=d<.85?-.19*(1-d/.85)**2:.046*Math.sin(Math.PI*(d-.85)/.54);
   }
   // Fold broad occlusion in the bowls and a second mineral stratum
   // into the albedo before bump-mapping the surface.
   if(tones)tones[i]=Math.max(.38,1+(f-1)*1.43+.147*sin(17*y+2*sin(x*19)+6.11*z+phase));
   p.setXYZ(i,x*size*f*axis[0],y*size*f*axis[1],z*size*f*axis[2]);
 }
 shape.computeVertexNormals();
 if(tones){
   const n=shape.attributes.normal;
   for(let i=0;i<p.count;i++){
     const q=new T.Vector3().fromBufferAttribute(p,i);
     q.x/=axis[0]**2;q.y/=axis[1]**2;q.z/=axis[2]**2;
     q.normalize().lerp(new T.Vector3().fromBufferAttribute(n,i),.719).normalize();
     n.setXYZ(i,q.x,q.y,q.z);
   }
   shape.userData.tones=tones;
 }
 return shape;
}
function* belt(g,m,r,k,tick){
 const dense=k>=7,b=builder(g,m.rock,false);
 const palette=[0x918387,0x776977,0xa8a5ad,0x625e76,0x88786b,0xb4a399];
 // Keep even the largest turning bodies clear of the outer navigation limits.
 const tmp=new T.Object3D();
 for(let i=0;i<(dense?73:19);i++){
   if(!(i%9))yield;
   const side=i%2?1:-1,size=.178+r()**3*(dense?5.23:1.811);
   const color=palette[Math.floor(r()*palette.length)];
   tmp.position.set(r()*128,(r()-.5)*139,side*(69+145*r()));
   tmp.rotation.set(tau*r(),tau*r(),tau*r());tmp.updateMatrix();
   const shape=rock(size,size>2.57?2:size>1.253?1:0,r);
   b.add(shape,color,tmp.matrix);shape.dispose();
 }
 b.done();
 if(!dense)return;
 for(const side of sides){
   yield;
   const size=6.411+6.116*r(),offset=r()*tau;
   const base=group(g,side>0?25+37*r():82+21*r(),(side>0&&k===7)?13:(r()-.5)*51,side*(78+16*r()));
   const b=builder(base,m.rock,false),shape=rock(size,8,r);
   b.add(shape,side>0?0x918887:0x9a8a7b);shape.dispose();
   for(let i=0;i<12;i++){
     const p=tau*r(),distance=size*(1.22+.74*r());
     const stone=rock(.177+r()*size*.114,1,r);
     b.add(stone,palette[i%6],at(cos(p)*distance,(r()-.5)*size*1.3,sin(p)*distance));
     stone.dispose();
   }
   const out=b.done(),color=out.geometry.attributes.color;
   for(const [i,a] of shape.userData.tones.entries()){
     color.setXYZ(i,color.getX(i)*a,color.getY(i)*a,color.getZ(i)*Math.sqrt(a));
   }
   tick.push(t=>base.rotation.set(.043*t+offset,.082*t*side,.031*t+.16*offset));
 }
}
export function* orbitSector(g,m,r,k,tick){
 if(k===2)yield* station(g,m,tick);
 if(k===3)telescope(g,m,tick);
 if(k===0)satellite(g,m,tick,54,12,88,1.043,1.367,false);
 if(k===1)satellite(g,m,tick,49,-14,-76,1.208,.523,true);
 if(k===4)satellite(g,m,tick,72,8.324,95,1.2,1.494,false);
 if(k===5){
   yield;
   satellite(g,m,tick,6,13.262,78,1.363,.411,true);
   yield;
   satellite(g,m,tick,51,-12.8,109,.932,1.77,false);
   yield;
   satellite(g,m,tick,94,3.24,-82,1.137,3.951,true);
 }
 if(k===6){
   yield;
   satellite(g,m,tick,22,10.39,102,1.062,4.741,false);
   yield;
   satellite(g,m,tick,64,-19.432,71,1.054,1.239,true);
 }
 yield* belt(g,m,r,k,tick);
}
