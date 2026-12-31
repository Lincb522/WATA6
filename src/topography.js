import {pineStand} from './alpineForest.js';
import {buildSteps,consumeArt,saveArt} from './regionPrep.js';
import * as T from 'three';
import {PI,tau,sin,cos,smooth,clamp,group,seedRandom} from './model.js';
import {roadZ,roadSlope} from './routes.js';
import {builder,field,fieldSteps,label,fBm} from './expeditionArt.js';

// Multi-scale, tileable height and colour variation. Texture coordinates are in metres.
const plates={};
function plateJob(type){return plates[type]??=buildSteps(()=>generate(type))}
export function plate(type){return plateJob(type).take()}
export function* preparePlates(kinds=['strata','basalt','grit']){
 for(const kind of kinds)while(!plateJob(kind).step())yield;
}
function* generate(type){
 const key='plate-v1-'+type,N=512,saved=consumeArt(key,Uint8Array,N*N*4);
 const bytes=saved||new Uint8Array(N*N*4),rng=seedRandom(7394);
 const grains=saved?null:new Float32Array(N*N);
 if(!saved)for(let i=0;i<N*N;i++){if(!(i%32768))yield;grains[i]=rng()}
 function layer(x,y,n,m){
   const i=Math.floor(x*=n),j=Math.floor(y*=m),u=smooth(0,1,x-i),v=smooth(0,1,y-j);
   const g=(dx,dy)=>grains[((j+dy)&(m-1))*512+((i+dx)&(n-1))];
   return ((1-u)*g(0,0)+u*g(1,0))*(1-v)+((1-u)*g(0,1)+u*g(1,1))*v;
 }
 if(!saved)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   if(!i&&!(j%16))yield;
   let x=i/N,y=j/N,k=(j*N+i)*4;
   const grit=layer(x,y,128,128),gravel=layer(x,y,32,32),lo=layer(x,y,8,8);
   let tone;
   if(type==='strata'){
     const warp=.069*layer(x,y,4,4)+gravel*.008+grit*.004;
     tone=102+43*grit+33*lo+45*layer(x,y+warp,16,128)+29*gravel+41*layer(x,y+warp,4,32)+20*rng();
   }else if(type==='basalt'){
     tone=93+49*grit+55*gravel+43*lo+35*rng()+19*layer(x,y,4,4);
     if(grit>.83)tone+=32;
     if(grit<.18)tone-=45;
   }else{
     tone=115+35*grit+29*gravel+26*lo+55*rng()+22*layer(x,y,4,4);
   }
   bytes[k]=bytes[k+1]=bytes[k+2]=Math.min(255,tone);bytes[k+3]=255;
 }
 if(!saved)saveArt(key,bytes);
 const t=new T.DataTexture(bytes,N,N);t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t;
}

export function* desert(g,m,k,tick){
 const r=seedRandom(8947+k),b=builder(g,m.plain),s=builder(g,m.metal),e=builder(g,m.lamps,false),base=k*128;
 const road=x=>roadZ(x+base),rot=x=>-Math.atan(roadSlope(x+base));
 for(const side of [-1,1]){
   yield;
   for(let i=0;i<32;i++){
     const x=i*4+.35,z=road(x)+4.76*side;
     s.box(0x868477,x,-.002,z,.143,.026,.083,0,rot(x));e.box(0xffebbb,x,.012,z,.08,.016,.059,0,rot(x));
   }
   for(let i=0;i<154;i++){
     const x=r()*128,d=4.86+r()**1.45*2.56,z=road(x)+side*d,a=.013+r()**3*.12;
     b.gem(i%2?0xab6744:0x9d764c,x,-.052+(d-5)*.057,z,a,a*.63,a*.74,0,3*r(),.22);
   }
   // Etched old asphalt joints, sand at the two road shoulders.
   for(let i=0;i<5;i++){
     const x=r()*125,len=r()*2.4+.36;
     let start=[x,-.006,road(x)+4.65*side];
     for(let j=1;j<10;j++){
       const end=[x+len*.54*j/9+.36*r(),-.006,road(x)+(4.65-len*j/9)*side];
       b.rod(0x3d332f,start,end,.011,.009,4);start=end;
     }
   }
   // Creosote bushes and fan-shaped flowering yucca.
   for(let j=0;j<29;j++){
     const x=128*r(),d=5.71+4*r(),z=road(x)+side*d,h=.26+.62*r();
     if(k%3===0&&side>0&&x>22&&x<43)continue;
     for(let l=0;l<13;l++){
       const angle=l*2.4,o=h*(.21+.55*r()),f=h*(.35+r()*.92);
       b.gem([0x5c692f,0x81904f,0x989357,0xb28b46][l%4],x+o*cos(angle)*.42,.03+f*.44,z+o*sin(angle)*.42,h*.081,f*.69,h*.065,0,-angle,-Math.atan2(o,f));
     }
     if(j%3===0){
       b.rod(0x886338,[x,.1,z],[x,2*h,z],.026,.012,5);
       for(let n=0;n<6;n++)b.gem(n%3?0xffad39:0xff6232,x+.071*cos(n*2),h*(1.57+n*.09),z+.057*sin(n*2),.058,.109,.06);
     }
   }
   if((side>0&&k%3===1)||(side<0&&k%3===2)){
     for(let i=0;i<29;i++){
       const x=6+i*4,z=road(x)+side*5.32,end=road(x+4)+side*5.32;
       s.box(0x7e7974,x,.28,z,.125,1.05,.13);
       for(const h of [.48,.645])s.rod(0xc4bfab,[x,h,z-side*.1],[x+4,h,end-side*.1],.106,.106,6);
       e.box(i%4?0xe7c884:0xff5431,x,.69,z-side*.23,.12,.066,.04);
     }
   }
 }
 if(k%3===0){
   const z=road(33)+17;
   b.box(0xaa8562,33,.018,z-3,22,.15,11);
   for(let i=-4;i<=4;i++){
     s.box(0xe6c597,33+i,1.56,z-2.91,.06,2.14,.07);
     e.box(0xffdea6,33+i,1.97,z-2.98,.76,.041,.01);
     b.box(0x9f3524,33+i,3.93,z-7.04,1,.22,.1);
   }
   for(let side of [-1,1]){
     const x=33+side*5.34;
     for(let i=-1;i<=1;i++){
       s.box(0x1b4751,x,1.73,z+i*1.42,.11,1.64,1.21);
       b.box(0xffdd92,x+side*.06,1.46,z+i*1.42,.13,.064,1.38);
     }
     for(let dx of [-.65,.65]){
       const u=33+side*3+dx;
       b.box(0x23282c,u,1.19,z-5.449,.52,.218,.04);
       e.box(0xffe8a1,u,1.19,z-5.478,.31,.043,.02);
       for(let i=0;i<9;i++){
         const pt=t=>[u+.32+sin(t*PI)*.28,1.32-.72*sin(t*PI)-.31*t,z-5.32-.24*t];
         b.rod(0x342d29,pt(i/9),pt((i+1)/9),.022,.022,5);
       }
       b.box(0xaf2721,u,.97,z-5.56,.087,.21,.11);
     }
     b.box(0xb52b24,x,4.63,z,1.71,1.18,1.78);
     for(let n=0;n<5;n++)s.box(0x503c37,x,4.24+n*.17,z-.94,1.5,.063,.13);
   }
   label(g,k===3?'VACANCY':'FULL SERVICE',33,4.14,z-7.14,5.2,.98,'#fff4d3','#c3331c',PI);
 }
 if(k===2||k===6){
   field(g,m.sand,94,40,(u,v)=>{
     const a=u*PI,t=v*tau,d=fBm(cos(a)*8+sin(t),sin(a)*8+cos(t)),h=sin(a);
     const radius=3.44+2.14*d+3.65*(1-h)**3+.24*cos(9*t);
     const y=(16+radius*cos(t))*h-1.6;
     return [62+.83*sin(5*a)+radius*sin(t),y,road(62)+(16+radius*cos(t))*cos(a),
       new T.Color(0xd4693e).multiplyScalar(.83+.43*d+.14*cos(y*2.15)+.14*h),u*5+v*1.3,y*.26+.35*cos(t)];
   },true);
 }
 // A working lattice wind pump and a riveted tank in the lee of the ridge.
 if(k%2===0){
   const x=86,z=road(x)+27;
   for(const h of [-1,1])for(const q of [-1,1]){
     const at=(n,p=q)=>[x+h*(2.2-.12*n),n,z+p*(2.2-.12*n)];
     s.rod(0x786454,at(-2),at(15),.103,.05);
     for(let j=0;j<5;j++)s.rod(0x836c54,at(j*3),at(j*3+3,-q),.056);
   }
   const wheel=group(g,x,15,z-.94),w=builder(wheel,m.metal);
   for(let j=0;j<16;j++){
     const a=j*tau/16;
     w.rod(0x7f705a,[0,0,0],[4.25*cos(a),4.25*sin(a),0],.056);
     w.box(j%4?0xd2b590:0x9e3f27,3.26*cos(a),3.26*sin(a),0,1.94,.91,.071,.22,0,a);
   }
   w.done();tick.push((t,c)=>wheel.rotation.z=t*(.52+c.wind));
   s.rod(0x957966,[x+6,-1,z],[x+6,5,z],2.72,2.68,26,true);
   for(let j=0;j<6;j++)s.rod(0x765239,[x+6,j-.1,z],[x+6,j,z],2.75,2.75,26);
 }
 b.done();e.done();s.done();
}
// Trees, buildings and lift stations sample the same circular terrain as the render mesh.
export function ridge(x,z){
 const a=x*tau/1280,s=Math.sign(z),v=(Math.abs(z)-46)/373;
 const oct=(i,d)=>fBm(cos(a)*i+d+v*i*.68,sin(a)*i+s*v*i*.83);
 const high=oct(5,1.17),erosion=oct(21,0),cut=oct(65,6);
 const crag=1-Math.abs(oct(15,2.08)*1.92),rise=smooth(.008,.33,v);
 const spur=oct(2,.32),fan=1-smooth(.62,1,v);
 const y=-22+rise*(24+22*high+7*erosion+2.4*cut+8*crag+25*spur*fan)+78*v+19*high;
 return [y,erosion,cut,crag];
}
export function highland(g,m,k,tick){
 const r=seedRandom(22+k),b=builder(g,m.plain,false),e=builder(g,m.lamps,false),base=128*k;
 const stand=pineStand(600),tmp=new T.Object3D();
 let cnt=0;
 for(let side of [-1,1])for(let i=0;i<300;i++){
   const x=128*r(),z=side*(49+104*r()),[y,erosion]=ridge(x+base,z);
   if(y>38+10*erosion||r()<.22)continue;
   const h=4.2+r()*6.7;
   tmp.scale.set(h*.87,h,h*.87);tmp.position.set(x,y-1.25,z);tmp.rotation.set(.03*r(),r()*tau,r()*.1-.05);tmp.updateMatrix();
   stand.setMatrixAt(cnt,tmp.matrix);
   const c=new T.Color(0x538677).lerp(new T.Color(0xabca98),r()*.78);
   stand.setColorAt(cnt++,c.lerp(new T.Color(0xc7d7d8),smooth(17,44,y)));
 }
 stand.count=cnt;g.add(stand);
 if(k%2===0||k===7){
   const z=k===4?-91:89;
   const point=(u,l=0)=>[5+u*118,55-14*sin(PI*u)+6*u,z+22*u+l];
   for(const i of [0,1]){
     const [x,h,t]=point(i),y=ridge(base+x,t)[0]-6;
     for(let s of [-1,1]){
       b.rod(0x444d4d,[x,y,t+s*4],[x,h,t+s*1.32],.72,.46);
       for(let j=0;j<6;j++){
         const H=q=>y+(h-y)*q/6;
         b.rod(0x989fa1,[x,H(j),t+s*(4-.43*j)],[x,H(j+1),t-s*(4-.43*(j+1))],.15);
       }
     }
     b.box(0xad3324,x,h,t,2.45,1.28,10);
     e.gem(0xff6250,x,h+1,t,.32,.4,.32);
   }
   for(let side of [-1,1]){
     for(let j=0;j<32;j++)b.rod(0x34383c,point(j/32,side*3.8),point((j+1)/32,side*3.8),.079,.079,5);
     const cab=group(g),lift=builder(cab,m.metal,false);
     lift.rod(0x273235,[0,0,0],[0,-2.41,0],.102);
     lift.box(0xc82e20,0,-3.94,0,4.6,3.42,2.88);
     lift.box(0xeee5ce,0,-2.24,0,4.75,.28,3.02);
     for(let i=-1;i<=1;i++)lift.box(0x173849,i*1.45,-3.45,0,1.34,1.83,2.93);
     lift.box(0x173849,0,-3.45,0,4.66,1.83,2.48);lift.box(0xccc7b2,0,-5.36,0,4.77,.14,2.99);
     lift.done();cab.rotation.y=-.184;
     tick.push(t=>{cab.position.set(...point(.5+side*.485*sin(k+t*.15-.74),side*3.8));cab.rotation.x=sin(2*t)*.036});
   }
 }
 if(k%3!==2){
   const x=k===0?13:72,z=70+r()*12,y=Math.max(21,ridge(base+x,z)[0]+3);
   for(let n=-1;n<=1;n++)for(let s of [-1,1])b.rod(0x554d40,[x+n*9,-36,z+5*s],[x+n*9,y,z+5*s],1.16,.91);
   field(g,m.rock,47,26,(u,v)=>{
     const a=u*tau,fr=fBm(cos(a)*3+v,sin(a)*3+k),rad=(14+40*(1-v)**2)*(1+fr*.23);
     return [x+rad*cos(a),y-2.7-(1-v)*64+fr*4,z+rad*.78*sin(a),new T.Color(v>.94?0xc1c7c6:0x5d615d).multiplyScalar(.91+fr*.38),u*9,v*8];
   });
   b.box(0x584033,x,y,z,24,2,13);
   b.box(0x83442b,x,y+4,z,19,7.2,10);
   for(let side of [-1,1]){
     b.box(0xcfdcea,x,y+9,z+3*side,22,.75,7.78,.51*side);
     b.box(0x492b20,x,y+8.48,z+3*side,22,.46,7.73,.51*side);
     for(let j=-4;j<=4;j++){
       e.box(j%2?0xe9c78a:0x838e8e,x+j*1.99,y+5.3,z+side*5,1.45,2.31,.12);
       b.box(0x513222,x+j*1.99,y+5.3,z+side*5.09,.106,2.51,.14);
     }
   }
   b.box(0x5d5547,x+6,y+10,z,1.2,6.12,1.6);
   b.rod(0xddddcc,[x-9,y,z-5.4],[x-9,y+15,z-5.4],.136);
   b.box(0xdf2c29,x-7.25,y+14,z-5.4,3.55,2.23,.15);
   for(const s of [0,1])b.box(0xfff9df,x-7.25,y+14,z-5.55,s?1.31:.46,s?.46:1.31,.12);
 }
 b.done();e.done();
}

export function* lunarFloor(g,m,k,tick){
 const b=builder(g,m.plain,false),e=builder(g,m.lamps,false),s=builder(g,m.metal),r=seedRandom(67544+k),base=128*k;
 // A fine strip at the tyre contact patch opens onto wide impact basins.
 const pits=Array.from({length:14},(_,i)=>{
   const radius=3+12*r()**2;
   return [radius*1.5+(128-radius*3)*r(),(16+radius+56*r())*(i%2?1:-1),radius];
 });
 function sample(x,z){
   const a=(x+base)*tau/1280,d=Math.abs(z);
   const n=fBm(cos(a)*18+z*.033,sin(a)*18+z*.178),h=fBm(cos(a)*4+z*.014,sin(a)*4+z*.034);
   const grit=fBm(cos(a)*120+z*.72,sin(a)*120+z*.318);
   let y=-.022+.034*n+.019*grit+smooth(13,44,d)*(2*h+4*n)+smooth(28,147,d)*(10+14*h+4*n),t=0;
   for(const [a,b,radius] of pits){
     if(Math.abs(x-a)>1.5*radius||Math.abs(z-b)>1.5*radius)continue;
     const ratio=Math.hypot(x-a,z-b)/radius,rim=Math.exp(-((ratio-1)**2)*54);
     const ejecta=Math.max(0,1-ratio**2);
     y+=radius*(rim*(.107+.067*grit)-.313*ejecta);
     t+=rim*.31-ejecta*.34;
   }
   const wheel=Math.abs(d-1.07+.27*sin(6*a)),paths=smooth(.28,.087,wheel);
   const col=new T.Color(0x9c9690).multiplyScalar(1.02+n*.51+h*.35+grit*.38+t-.21*paths);
   return [x,y,z,col,x*.38,z*.38];
 }
 yield* fieldSteps(g,m.regolith,144,170,(u,v)=>{
   const t=2*v-1;return sample(128*u,t*(26+201*t*t));
 });
 for(let i=0;i<382;i++){
   const x=r()*128,z=(2.67+r()**1.45*65)*(i%2?1:-1),size=.027+(Math.abs(z)>14?1.69:.126)*r()**3;
   const y=sample(x,z)[1];
   b.gem([0x736e6b,0x4f4b48,0x8b867f,0x68625e][i%4],x,y,z,size*1.46,size*.72,size,r()*.43,5*r(),r()*.52);
 }
 for(let side of [-1,1])for(let i=0;i<8;i++){
   const x=i*16+8,z=side*13.94;
   s.rod(0x34444f,[x,-.35,z],[x,.52,z],.12,.065,7);
   b.box(0xf5ae41,x,.28,z,.22,.18,.22);
   e.box(i%2?0x8ce5ff:0xffc857,x,.5,z,.22,.11,.22);
 }
 const side=k%3===0?(k%2?-1:1):k%2?1:-1;
 const z=side*21;
 for(let i=0;i<6;i++){
   const x=18+8*i;
   s.rod(0x78818b,[x,-.7,z-side*3.91],[x,.73,z-side*3.91],.114);
   b.box(0x485368,x,.43,z-side*3.91,.22,.16,.91);
   for(let j=0;j<2;j++)s.rod(j?0xcb984c:0xbabaca,[x,.58,z-side*(3.67+j*.48)],[x+8,.58,z-side*(3.67+j*.48)],.124);
   e.box(0xa6f6ff,x,.89,z-side*3.91,.154,.46,.15);
 }
 if(k%3===0){
   for(let j=0;j<4;j++){
     const x=23+j*10;
     for(let n=-3;n<=3;n++)s.rod(0x5f7589,[x+n,1.4,side*23],[x+n+.064,1.4,side*23],2.62,2.62,24);
     for(let n=-2;n<=2;n++){
       b.box(0x304657,x+n,2.11,side*20.5,.93,1.19,.19);
       e.box(0xfdd693,x+n,2.11,side*20.33,.76,.69,.14);
       s.box(0x627485,x+n,2.11,side*20.19,.075,.85,.05);
     }
     s.rod(0xb2bcc3,[x+4,1.4,side*23],[x+6,1.4,side*23],1.27,1.27,20);
     for(let n=-12;n<=12;n++)s.box(0x617889,x+n*.304,4.72,side*23,.027,.045,4.61,.42);
   }
 }else{
   for(let i=0;i<3;i++){
     const x=23+i*14;
     s.rod(0x546074,[x,-1.8,z],[x,1.75,z],5.4,5.36,30,true);
     field(g,m.metal,42,18,(u,v,i,j)=>{
       const a=u*tau,l=v*PI*.5;
       const rad=5.36*cos(l);
       return [x+rad*cos(a),1.74+5.45*sin(l),z+rad*sin(a),new T.Color(i%3===0||j%4===0?0xc1cbd5:0x30586e),u,v];
     });
     s.rod(0xd1822f,[x,1.34,z],[x,1.59,z],5.44,5.44,34);
     for(let j=0;j<30;j++){
       const a=tau*j/30;
       e.box(j%3?0xa8f5ff:0xffb350,x+5.44*cos(a),1.12,z+5.44*sin(a),.16,.21,.52,0,-a);
     }
     if(i<2)s.rod(0xc9cbd6,[x,1.21,z],[x+14,1.21,z],1.04,1.04,12);
   }
 }
 for(let j=0;j<4;j++){
   const x=79+j*8;
   s.rod(0xb9c5ce,[x,-2,z],[x,4,z],.36);
   b.box(0x1b2b49,x,4.1,z,7.6,.22,7.8,.74);
   for(let n=-5;n<=5;n++)s.box(0x95a2ae,x+n*.743,4.24,z,.042,.07,7.86,.74);
 }
 b.done();s.done();e.done();
}
