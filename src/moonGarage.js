import {lunarCabin} from './crewEnclosure.js'
import * as T from 'three';
import {builder,label} from './expeditionArt.js';
import {group,PI,sin,cos,tau,smooth} from './model.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const bone=0xdde5eb,ice=0xf6f6ed,alloy=0x8390a2,graphite=0x2e3540,carbon=0x161921,
 copper=0xc98427,gold=0xe7b149,signal=0xff5721,blue=0x2660ae,ink=0x121c32;
const round=(b,c,x,y,z,a,h,w,k=.044)=>b.add(new RoundedBoxGeometry(a,h,w,2,k),c,new T.Matrix4().makeTranslation(x,y,z));
function disk(b,c,x,y,z,r,width){b.rod(c,[x,y,z-width/2],[x,y,z+width/2],r,r,28,true)}
function motor(b,x,y,z,r){
 disk(b,graphite,x,y,z,r,.32);disk(b,bone,x,y,z,r*.843,.35);disk(b,graphite,x,y,z,r*.666,.375);
 disk(b,copper,x,y,z,r*.38,.425);disk(b,alloy,x,y,z,r*.186,.444);
 for(let j=0;j<8;j++){
   const a=tau*j/8;
   b.box(ice,x+.562*r*cos(a),y+.562*r*sin(a),z,.39*r,.091*r,.39,0,0,a);
   b.gem(carbon,x+r*.284*cos(a),y+r*.284*sin(a),z+Math.sign(z||1)*.216,.016,.016,.018);
 }
}
function wheel(g,m,x,z,r,hubs){
 const hub=group(g,x,r,z),b=builder(hub,m);
 disk(b,carbon,0,0,0,r*.945,.46);motor(b,0,0,0,r*.72);
 for(let s of [-1,1]){
   disk(b,graphite,0,0,.232*s,r*.888,.015);
   disk(b,alloy,0,0,.244*s,r*.69,.018);disk(b,copper,0,0,.261*s,r*.396,.018);
   disk(b,graphite,0,0,.278*s,r*.226,.03);
   for(let i=0;i<8;i++){
     const a=tau*i/8;
     b.box(graphite,r*.539*cos(a),r*.539*sin(a),s*.254,r*.21,r*.11,.02,0,0,a);
     b.gem(bone,r*.314*cos(a),r*.314*sin(a),s*.274,.023,.023,.024);
   }
   for(let j=0;j<28;j++){
     const a=tau*j/28;
     b.box(j%2?0x51575e:0x434951,r*.957*cos(a),r*.957*sin(a),s*.124,r*.082,r*.107,.269,s*.36,0,a);
   }
 }
 b.done();hubs.push({hub,r,x});
}
function seat(b,e,s){
 const [x,y,z,k]=s;
 round(b,carbon,x-.16*k,y-.097,z,.81*k,.214,.795*k);
 round(b,graphite,x-.51*k,y+.29,z,.22,.68,.73*k);
 for(let sign of [-1,1]){
   const side=z+.302*sign*k;
   b.rod(alloy,[x+.57*k,y-.25,side],[x+.465*k,y+.38*k,side],.035);
   b.rod(carbon,[x+.32*k,y+.38*k,side],[x+.5*k,y+.38*k,side],.039);
   b.box(copper,x-.51*k,y+.59,side,.228,.065,.073);
 }
 b.box(ink,x+.55*k,y+.263*k,z,.097,.273,.443,0,0,.19);
 e.box(0x31b6d5,x+.496*k,y+.276*k,z,.01,.178,.326,0,0,.19);
 for(let i=0;i<4;i++)e.box(i===0?signal:0xacffff,x+.474*k,y+.29-.014*i,z+.06*i-.09,.02,.033+.021*i,.036);
}
function battery(b,x,y,z,n){
 round(b,graphite,x,y,z,.66,.567,n*.17+.047);
 for(let i=0;i<n;i++)round(b,i%2?gold:copper,x,y,z+(i-(n-1)*.5)*.17,.69,.603,.156,.024);
 for(let a of [-1,1])b.box(carbon,x+.225*a,y+.311,z,.052,.03,n*.17+.029);
}
function lamp(b,e,x,y,z){
 b.box(ink,x,y,z,.18,.175,.29);e.box(0xc6fdff,x+.096,y,z,.026,.119,.211);
}
export function moonMachine(id){
 const g=group(),metal=new T.MeshStandardMaterial({metalness:.51,roughness:.347,vertexColors:true,side:T.DoubleSide});
 const lamps=new T.MeshBasicMaterial({vertexColors:true}),b=builder(g,metal),e=builder(g,lamps,false);
 const all=[],hubs=[],tracked=id==='crawler',fly=id==='hopper',rig=id==='drill';
 const s=fly?[.138,1.432,0,.785]:tracked?[1.017,1.246,0,.807]:rig?[.822,1.071,0,.783]:[-.048,.945,0,.798];
 const size=fly?[3.86,3.04,3.34]:tracked?[5.48,3.27,2.6]:rig?[4.89,3.57,2.71]:[3.72,2.87,2.52];
 seat(b,e,s);
 lunarCabin(id,g,b,e,s,fly?1.17:tracked?.965:rig?.771:.689);
 if(fly){
   // Pressurized descent stage with four articulated landing legs and four nozzles.
   b.rod(copper,[0,.66,0],[0,1.16,0],1.07,1.33,8,true);
   b.rod(ice,[0,1.08,0],[0,1.185,0],1.37,1.37,8,true);
   b.rod(graphite,[0,.63,0],[0,.72,0],1.15,1.15,8,true);
   for(let i=0;i<4;i++){
     const ang=PI*.25+i*PI*.5;
     const base=group(g);base.rotation.y=ang;
     const a=builder(base,metal),leg=group(base,.792,.902,0),l=builder(leg,metal);
     for(let v of [-1,1]){
       l.rod(alloy,[0,.05,.32*v],[1.16,-.788,.054*v],.044);
       a.rod(ice,[.67,.87,.28*v],[.67,1.19,.28*v],.064);
     }
     l.rod(ice,[.14,.236,0],[1.16,-.793,0],.089,.044);
     l.rod(gold,[1.16,-.896,0],[1.16,-.81,0],.279,.149,20,true);l.done();
     a.rod(graphite,[.682,.276,0],[.682,.69,0],.225,.115,24);
     a.rod(alloy,[.682,.261,0],[.682,.324,0],.241,.209,24);
     const plume=group(base,.682,.31,0),fire=builder(plume,lamps,false);
     fire.rod(0x64cfff,[0,-.83,0],[0,0,0],.006,.162,23);
     fire.rod(0xf4ffff,[0,-.29,0],[0,.041,0],.018,.178,23);fire.done();a.done();
     all.push(({pulse,t})=>{const k=sin(PI*pulse);leg.rotation.z=.64*k;plume.visible=k>.015;plume.scale.y=(.94+sin(t*44)*.06)*k*1.68});
   }
   battery(b,-.845,1.482,0,8);
   for(let sign of [-1,1]){
     lamp(b,e,.995,1.21,.546*sign);
     const x=-.77,z=.673*sign;
     b.rod(ice,[x,1.26,z],[x,2.16,z],.181,.181,20,true);
     b.rod(blue,[x,1.76,z],[x,1.96,z],.196,.196,20);
     b.rod(carbon,[x,2.16,z],[x,2.29,z],.17,.054,20,true);
   }
 }else if(tracked){
   round(b,graphite,0,.713,0,4.58,.37,1.86);round(b,0xf7ba25,0,.957,0,4.76,.217,2.13);
   for(const sign of [-1,1]){
     const z=sign*1.067;
     for(let i=0;i<7;i++){
       const x=(i-3)*.626,hub=group(g,x,.41,z),m=builder(hub,metal);
       motor(m,0,0,.03*sign,.32);m.done();hubs.push({hub,x:0,r:.333});
     }
     const path=group(g,0,.406,z),a=builder(path,metal);
     for(let i=0;i<24;i++)for(const up of [-1,1]){
       a.box(carbon,i*.161-1.852,.36*up,0,.15,.082,.55);
       a.box(alloy,i*.161-1.852,.405*up,0,.051,.041,.539);
     }
     for(let end of [-1,1])for(let j=-5;j<=5;j++){
       const ang=j*.281;
       a.box(graphite,end*(1.86+.36*cos(ang)),.36*sin(ang),0,.089,.107,.53,0,0,ang*end);
     }
     a.done();
     lamp(b,e,2.332,1.153,.76*sign);
     for(let x of [-1.63,-.71,.21])battery(b,x,1.404,sign*.511,5);
     b.rod(graphite,[-2.14,1.11,.823*sign],[-2.14,1.96,.823*sign],.056);
     e.gem(signal,-2.14,2.01,.823*sign,.086,.105,.086);
   }
   const ramp=group(g,-2.387,1.094),a=builder(ramp,metal);
   for(let i=-5;i<=5;i++)a.box(i%2?0xe9ae28:graphite,0,.691,.169*i,.105,1.38,.168);
   for(let i=0;i<7;i++)a.box(ice,-.067,.198*i+.095,0,.048,.038,1.89);
   a.done();all.push(({pulse})=>ramp.rotation.z=2.36*sin(PI*pulse));
   round(b,bone,1.956,1.25,0,.715,.44,1.512);
   b.rod(graphite,[.37,.99,-.67],[.37,2.664,-.67],.036);
   e.gem(0xff7131,.37,2.68,-.67,.057,.057,.057);
 }else{
   const extent=rig?4.02:2.91;
   round(b,graphite,0,.543,0,extent,.275,1.46);
   round(b,rig?bone:signal,0,.695,0,extent,.203,1.58);
   for(let sign of [-1,1]){
     for(const x of (rig?[-1.52,0,1.52]:[-1.22,1.22])){
       const z=sign*(rig?1.072:1.009),r=rig?.543:.488;
       wheel(g,metal,x,z,r,hubs);
       for(let u of [-1,1]){
         b.rod(alloy,[x+.38*u,.724,sign*.46],[x,r,z],.05);
         b.rod(signal,[x+.25*u,.783,sign*.603],[x,r,z],.044);
       }
     }
     const x=rig?1.9:1.31;
     lamp(b,e,x,.962,.533*sign);e.box(0xff4e27,-x,.826,.53*sign,.219,.081,.323);
     b.rod(ice,[-x,.85,.77*sign],[x,.85,.77*sign],.033);
     b.rod(ice,[-x,.85,.77*sign],[-x,.577,.77*sign],.045);
     if(!rig){
       b.rod(alloy,[-1.3,.737,.57*sign],[-.58,1.529,.5*sign],.049);
       b.rod(bone,[-.58,1.529,.5*sign],[.46,.758,.53*sign],.053);
       b.rod(ink,[-1.17,1.09,.48*sign],[-1.315,2.47,.48*sign],.015);
       e.gem(0xf54520,-1.315,2.47,.48*sign,.033,.045,.033);
     }
   }
   if(rig){
     round(b,blue,-.712,1.045,0,1.472,.565,1.51);battery(b,-1.683,1.1,0,8);round(b,bone,1.767,1.065,0,.48,.466,1.3);
     const pivot=group(g,-.62,1.433),arm=group(pivot),a=builder(arm,metal);
     disk(b,copper,-.62,1.402,0,.231,.882);
     for(const sign of [-1,1]){
       a.box(gold,-.78,.242,.151*sign,1.799,.2,.113,0,0,-.28);
       a.rod(graphite,[-.12,.18,.15*sign],[-1.38,.898,.15*sign],.034);
       a.rod(bone,[-1.38,.898,.15*sign],[-1.68,.458,.15*sign],.054);
     }
     disk(a,graphite,-1.592,.471,0,.17,.46);a.done();
     const bit=group(pivot,-1.63,.47),z=builder(bit,metal);
     z.rod(bone,[0,.68,0],[0,.021,0],.2,.212,16,true);
     z.rod(graphite,[0,.1,0],[0,-1.16,0],.124,.044,16,true);
     for(let i=0;i<63;i++){
       const pt=t=>[.128*sin(t*.48),-.014-.0167*t,.128*cos(t*.48)];
       z.rod(alloy,pt(i),pt(i+1),.044);
     }
     z.done();all.push(({pulse,t})=>{const q=sin(PI*pulse);arm.rotation.z=.51*q;bit.position.set(-1.63*cos(.51*q)-.47*sin(.51*q),.47*cos(.51*q)-1.63*sin(.51*q),0);bit.rotation.y=t*17*q});
   }else{
     battery(b,-1.059,1.097,0,7);
     round(b,ice,.937,.831,0,.88,.152,1.34);
     for(let j=-3;j<=3;j++)b.box(ink,1.051,.911,.112*j,.495,.025,.078,0,0,.04);
     b.rod(bone,[-.58,1.53,-.5],[-.58,1.53,.5],.056);
   }
 }
 b.done();e.done();
 return {group:g,size,seat:s,update:c=>{
   for(const {hub,r,x} of hubs){hub.rotation.order='YXZ';hub.rotation.z=-c.travel/r;hub.rotation.y=x>.2?-.33*c.steer:0}
   for(const fn of all)fn(c);
 }};
}
