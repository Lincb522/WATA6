import {PI,tau,sin,cos,mix} from './model.js';
import {grip,S,P,M,R,L,G,C,W,B,ink,carbon,satin,nickel,rim,brass,ivory,red,teal,tan,blue,green,gold,samples,display,dial,panel,switchRow,wheel,stick,frame,gauge} from './cabControls.js';

function prow(k,broad=false){
 const {body:m,id,accent,trim}=k;
 const sail=['sail','clipper','trimaran','catamaran','paddle','trawler'].includes(id);
 const split=id==='catamaran'||id==='trimaran';
 const wide=id==='carrier'||id==='cargo'||id==='ferry'||id==='hover';
 const L=broad?10.456:id==='kayak'?2.976:5.329,Wd=broad?3.238:id==='kayak'?.547:1.059;
 const at=(x,v,h=0)=>{
   const taper=wide?.17:split?.491:.912;
   return [x*Wd*(1-taper*v**2.612),-(broad?.897:.382)+v*.132+h,-1.126-L*v];
 };
 m.sheet(sail?W:P,sail?0x9c6138:id==='cargo'?0x854834:id==='kayak'?accent:broad?nickel:ivory,13,28,(u,v)=>at(2*u-1,v));
 for(let j=1;j<12;j++)m.path(M,sail?0x603416:trim,samples(11,v=>at(j/6-1,v,.002)),.004,12,5);
 for(const s of S){
   const h=broad?.624:.287;
   m.path(P,accent,samples(24,v=>at(s,v,.025)),.031,22,7);
   if(id!=='kayak'){
     m.path(M,trim,samples(22,v=>at(s,v,h)),.014,32,6);
     for(let j=1;j<8;j++)m.rod(M,trim,at(s,j/7),at(s,j/7,h),.012);
   }
   if(split){
     const x=s*(id==='trimaran'?1.801:1.363);
     m.ball(P,ivory,[x,-.384,-4.896],[.247,.276,2.298],undefined,20);
     m.rod(P,accent,[0,-.409,-3.926],[x,-.384,-3.926],.124);
     m.rod(M,trim,[x,-.21,-3.316],[x,-.174,-6.497],.017);
   }
 }
 if(id==='cargo'){
   for(let i=0;i<4;i++)for(let j=0;j<3;j++){
     const x=(i-1.5)*1.13,z=-6.09-j*1.891;
     const c=[0x983225,0x0d5961,0xe2b342,0x3f5376,0x8d9295][(i+j*2)%5];
     m.box(P,c,[x,-.398,z],[1.101,.955,1.824],.024);
     for(let q=-2;q<=2;q++)m.box(M,c,[x+q*.191,-.398,z+.921],[.038,.892,.041]);
   }
 }
 if(id==='carrier'){
   for(const x of [-2.92,-1.436,-.638,1.818,2.674])for(let j=0;j<11;j++)
     m.box(P,x<0?ivory:gold,[x,-.892+.012*j,-1.772-.879*j],[.041,.059,.702]);
   for(let i=0;i<3;i++){
     const a=2.073,z=-4.69-2.096*i;
     m.ball(P,satin,[a,-.587,z],[.138,.143,1.174]);
     for(const s of S){
       m.box(P,nickel,[a+s*.419,-.587,z+.21],[.796,.074,.567],0,[0,-s*.421,0]);
       m.box(M,steel(),[a+s*.163,-.429,z+.811],[.051,.463,.412],0,[-.292,0,-s*.132]);
     }
   }
 }
 if(id==='destroyer'||id==='icebreaker'){
   m.rod(M,trim,[-.672,-.723,-8.564],[-.672,.37,-8.564],.521,.352,12);
   m.box(P,accent,[-.672,.403,-8.564],[.806,.116,.272],.042);
   m.rod(M,trim,[-.672,.472,-8.564],[-.672,1.718,-8.564],.026);
 }
}
function steel(){return 0x65737f}
function sails(k){
 const {body:m,id,accent,trim}=k;
 const tall=id==='clipper';
 const x=tall?-.921:-.939,d=tall?-5.511:-3.498;
 m.rod(tall?W:M,tall?0x71411f:trim,[x,-.56,d],[x,4.96,d],.089,.046,16);
 for(let i=0;i<7;i++)m.rod(M,trim,[x,-.019+.437*i,d],[x,.021+.437*i,d],.094,.094,16);
 for(const s of S){
   m.rod(L,tan,[x,4.063,d],[s*1.104,-.279,-1.953],.012);
   m.rod(L,tan,[s*.781,-.272,-1.131],[s*1.881,2.996,-2.937],.016);
 }
 const q=k.joint('Sail boom',[x,.024,d]);
 for(let j=0;j<(tall?3:1);j++){
   const at=(u,v)=>[-.103-(2.16-1.275*v)*u,.356+.846*j+v*(tall?.808:3.96)-.242*u,.524*sin(u*PI)*sin(v*PI)+.221*u];
   q.sheet(L,j%2?ivory:0xe9e4d3,14,13,at);
   q.sheet(P,accent,12,2,(u,v)=>at(u,.14+.071*v));
   q.path(tall?W:M,tall?tan:trim,samples(10,u=>at(u,0)),.031);
 }
 k.updates.push(({t,steer})=>q.node.rotation.y=.171+.279*steer+.076*sin(t*1.342));
}
function port(k){
 const {body:m,trim}=k;
 const bezel=(center,r)=>{
   m.ring(M,trim,center,r,.057,undefined,96,10);
   m.ring(R,ink,[center[0],center[1],center[2]+.016],r-.061,.027,undefined,94);
   for(let j=0;j<28;j++){
     const t=tau*j/28;
     m.bolt(r*sin(t),center[1]+r*cos(t),center[2]+.064,.018,rim);
   }
 };
 bezel([0,-.278,-1.039],.912);
 m.sheet(M,0x344854,68,1,(u,v)=>[(.924+v)*cos(tau*u),-.278+(.924+v)*sin(tau*u),-1.047]);
 m.ring(G,0x6cdde7,[0,-.278,-1.151],.836,.042,undefined,96);
}
function dinghy(k){
 const {body:m,joint,updates,accent}=k;
 display(k,true);prow(k);
 for(const s of S){
   m.path(P,accent,[[s*.263,-.491,-.392],[s*.478,-.487,-.547],[s*.614,-.407,-.895],[s*.535,-.302,-1.337]],.074,20,12);
   m.ball(R,carbon,[s*.263,-.491,-.392],[.078,.078,.078]);
   m.rod(R,ink,[s*.506,-.422,-.627],[s*.558,-.31,-1.277],.012);
   for(const [x,y,z] of [[.506,-.422,-.627],[.558,-.31,-1.277]])m.ball(R,carbon,[s*x,y,z],[.034,.028,.042]);
 }
 m.box(R,ink,[0,-.493,-.752],[.38,.162,.332],.038);
 const paddle=joint('Touring paddle',[0,-.213,-.556]);
 // The lowered centre of a bent shaft clears the navigation panel.
 paddle.path(C,carbon,[[-.336,0,0],[-.299,-.012,.008],[-.253,-.104,.044],
   [-.212,-.115,.05],[0,-.115,.05],[.212,-.115,.05],[.253,-.104,.044],
   [.299,-.012,.008],[.336,0,0]],.016,48,12);
 for(const s of S){
   paddle.rod(C,carbon,[.352*s,0,0],[.935*s,0,0],.016);
   paddle.rod(L,tan,[.297*s,0,0],[.483*s,0,0],.024);
   paddle.ball(P,accent,[.952*s,0,0],[.313,.119,.017]);
 }
 updates.push(({t,steer,speed})=>{
   paddle.node.rotation.z=.173*sin(3.183*t)*Math.min(speed/3,1)+.116*steer;
   paddle.node.rotation.y=.121*cos(t*3.183);
 });
 for(const s of S)grip(k,paddle,s,[s*.39,0,0],'paddle');
}
export function marineCab(k){
 const {id,body:m,trim,accent}=k;
 if(id==='kayak')return dinghy(k);
 const yacht=['sail','catamaran','clipper','trimaran'].includes(id);
 const old=['clipper','trawler','paddle','tug','sail'].includes(id);
 const fast=['speedboat','lifeboat','hover','trimaran'].includes(id);
 const broad=!yacht&&!fast&&id!=='sub';
 const military=id==='destroyer'||id==='carrier';
 const layout=old?'wood':military?'dark':fast?'fast':id==='liner'||id==='ferry'?'cream':'liner';
 panel(k,layout,[['BILGE','BAT','FUEL'],military?['DECK','NAV','VHF']:['NAV','ANCHOR','RADIO']],{vents:military});
 if(id!=='sub')prow(k,broad||id==='clipper');
 if(id==='sub'){
   port(k);stick(k,-1,'throttle');stick(k,1,'stick');
   for(const s of S){
     m.rod(M,brass,[s*.933,-.516,-.931],[s*.933,.632,-.931],.041);
     m.ring(P,s>0?red:blue,[.91*s,.12,-.811],.083,.012);
   }
   return;
 }
 if(yacht)sails(k);
 const bridge=broad||id==='hover'||id==='lifeboat';
 if(bridge&&id!=='clipper'){
   frame(k,'bridge');
   for(const s of S){
     const x=military?.653:id==='ferry'?.474:.858;
     m.rod(M,trim,[x*s,-.22,-1.12],[x*s,.694,-1.25],military?.028:.017);
     if(id==='tug'||id==='trawler')m.rod(M,brass,[s*.725,.49,-.961],[s*.725,.287,-.961],.019);
   }
   if(military||id==='icebreaker'||id==='trawler'){
     m.box(R,satin,[.412,.568,-1.073],[.674,.148,.116],.017);
     switchRow(m,.192,.549,-1.009,['VHF','PWR','NAV','COMMS','FUEL','DECK'],0,.084);
   }
 }
 if(fast||yacht){
   for(const s of S){
     m.path(M,trim,[[s*.641,-.266,-.733],[s*.773,-.022,-.912],[s*.838,.021,-1.089]],.016);
     m.path(P,accent,[[s*.661,-.396,-.528],[s*.761,-.331,-.739],[s*.967,-.391,-1.733]],.045);
   }
   if(id==='speedboat'||id==='catamaran'){
     m.sheet(G,0x86a5bf,36,4,(u,v)=>[(u-.5)*1.83,-.253+.312*v-.072*sin(u*PI),-1.057-.286*sin(u*PI)+.185*v]);
     m.path(M,rim,samples(31,u=>[(u-.5)*1.83,.059-.072*sin(u*PI),-.872-.286*sin(u*PI)]),.01);
   }
 }
 if(old){
   wheel(k,'ship');
   if(id==='paddle'||id==='tug'){
     gauge(k,-.811,-.172,-.824,.089,3,brass);
     m.rod(M,brass,[-.811,-.415,-.856],[-.811,-.144,-.856],.023);
   }
 }else if(military||id==='cargo'||id==='hover'||id==='icebreaker'){
   stick(k,1,id==='hover'?'stick':'marine');stick(k,-1,'throttle');
 }else wheel(k,fast?'bridge':'gt');
 if(id==='liner'||id==='ferry'||id==='trawler'){
   const radio=k.joint('VHF receiver',[.862,-.164,-.803]);
   radio.box(R,ink,[0,0,0],[.105,.174,.056],.017);
   for(let i=0;i<7;i++)radio.box(M,satin,[0,.021+i*.006,.029],[.076,.003,.006]);
   radio.text('VHF',0,-.036,.029,.072);
   m.path(R,ink,samples(99,u=>[.85+.017*sin(u*31*PI),-.232-.26*u,-.766+.017*cos(31*PI*u)]),.005,133,5);
   k.updates.push(({t,steer})=>radio.node.rotation.z=.09*sin(2*t)-.079*steer);
 }
}
