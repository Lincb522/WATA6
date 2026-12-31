import {PI,tau,cos,sin,mix} from './model.js';
import {grip,S,P,M,R,L,G,C,W,B,ink,carbon,satin,nickel,rim,brass,ivory,red,teal,tan,blue,green,gold,samples,display,dial,vents,switchRow,wheel,frame,gauge} from './cabControls.js';

export const street={
 bike:[0x09a293,brass],chopper:[0x79121c,rim],vespa:[0x54c6ba,ivory],
 superbike:[0x0052db,nickel],quad:[0xd6f024,steel()],sidecar:[0x46624d,brass],jetski:[0x07b8d9,nickel],
 roadster:[0xcd161d,rim],rally:[0xff8e08,nickel],formula:[0x08c9ba,rim],buggy:[0xffaf10,steel()],
 muscle:[0xec5119,nickel],pickup:[0x0b5487,rim],van:[0x12aeb3,ivory],semi:[0xa51422,rim],kart:[0xec2047,steel()],vintage:[0x074439,brass]
};
function steel(){return 0x606c74}
function mirrors(k,h,round=false){
 const m=k.body;
 for(const s of S){
   const x=s*.641;
   m.path(M,k.trim,[[.477*s,-.348,-.617],[.546*s,-.189,-.635],[.566*s,h-.076,-.697],[x,h,-.706]],.009);
   m.rod(M,satin,[x,h-.072,-.709],[x,h,-.709],.019,.031);
   if(round){
     m.disc(P,k.accent,x,h,-.677,.089,.048);
     m.ring(M,k.trim,[x,h,-.674],.082,.008);
     m.disc(M,steel(),x,h,-.668,.077,.01);
     m.ball(G,0x8eaec8,[x,h,-.667],[.078,.078,.009]);
   }else{
     m.box(P,k.accent,[x,h,-.708],[.247,.133,.077],.037,[0,-s*.199,.121*s]);
     m.box(R,ink,[x,h,-.674],[.236,.123,.045],.027,[0,-s*.199,.121*s]);
     m.box(M,0x6e8d9e,[x,h,-.657],[.212,.104,.035],.022,[0,-s*.199,.121*s]);
     m.box(G,rim,[x,h+.002,-.643],[.203,.094,.017],.015,[0,-s*.199,.121*s]);
   }
   m.path('haze',0xc5e4f7,[[x+.021*s,h+.063,-.639],[x-.011*s,h+.022,-.637],[x-.029*s,h-.021,-.637]],.006,9,5);
 }
}
function tank(k){
 const {body:m,accent,trim}=k;
 m.ball(P,accent,[0,-.517,-.462],[.32,.167,.376],undefined,40);
 m.box(L,carbon,[0,-.354,-.413],[.154,.068,.287],.018);
 m.rod(M,trim,[0,-.286,-.411],[0,-.261,-.411],.069,.069,32);
 m.ring(R,ink,[0,-.258,-.411],.052,.006,[PI*.5,0,0]);
 m.box(M,rim,[0,-.252,-.42],[.038,.014,.053],.005);
}
function bars(k){
 const {body:m,id,accent,trim,joint,updates}=k;
 const bike=id==='bike',chrome=bike||id==='chopper'||id==='sidecar',scooter=id==='vespa';
 const jetski=id==='jetski',sport=id==='superbike',trail=id==='quad';
 const h=bike?-.215:id==='chopper'?-.131:sport?-.244:-.201;
 const z=chrome?-.476:-.504;
 const pivot=joint('Steering stem',[0,0,-.568]);
 display(k,true);
 if(!bike)tank(k);
 m.rod(M,chrome?rim:steel(),[0,-.461,-.531],[0,-.375,-.621],.049,.038);
 m.box(M,ink,[0,-.518,-.708],[.272,.209,.134],.024);
 for(const s of S){
   m.rod(M,trim,[s*.197,-.409,-.796],[s*.064,-.344,-.556],.013);
   m.rod(M,satin,[s*.064,-.344,-.556],[s*.036,-.324,-.518],.019);
 }
 m.rod(M,trim,[-.111,-.321,-.521],[.111,-.321,-.521],.032,.032,24);
 for(const s of S)m.bolt(s*.083,-.318,-.481,.011);
 if(!bike){
   if(!jetski&&!trail)mirrors(k,chrome?.002:sport?-.051:-.033,chrome||scooter);
   if(sport||jetski||scooter){
     const at=(u,v)=>{
       const a=(u-.5)*2.831;
       return [.701*sin(a)*(1-.08*v),-.32+.326*v+.051*cos(a),-.73-.286*cos(a)+.061*v];
     };
     m.sheet(G,0x6895a9,42,10,at);
     m.path(M,chrome?trim:satin,samples(36,u=>at(u,1)),.006,49,6);
     for(const side of [0,1]){
       m.path(M,trim,samples(8,v=>at(side,v)),.008,10,6);
       m.rod(M,satin,at(side,.053),[side?.454:-.454,-.309,-.733],.016);
     }
     m.path(P,accent,samples(36,u=>at(u,.143)),.041,43,8);
     for(let i=0;i<8;i++)m.ball(M,rim,at((i+.5)/8,.242),[.009,.009,.01],undefined,8);
   }
   if(trail)for(const y of [-.341,-.273,-.204]){
     m.rod(M,satin,[-.783,y,-1.134],[.783,y,-1.134],.021);
     for(const s of S)m.rod(M,ink,[.743*s,-.379,-1.14],[.743*s,-.179,-1.14],.023);
   }
 }else{
   m.rod(P,accent,[0,-.536,-.467],[0,-.359,-.635],.034);
   m.rod(M,brass,[0,-.492,-.509],[0,-.42,-.556],.035);
 }
 for(const s of S){
   const y=h+.01*s*.21;
   const p=[.382*s,y,z+.568],start=[s*.296,y+.011,z+.557];
   const end=[.503*s,y-.008,z+.614];
   pivot.path(M,chrome?rim:steel(),[[0,-.379,.024],[.242*s,-.374,.026],[.336*s,-.289,.042],start,p,end],chrome?.017:.024,25,9);
   pivot.rod(M,trim,start,p,.031,.027,18);
   const a=[s*.341,y,z+.568],b=end;
   const point=u=>a.map((v,i)=>mix(v,b[i],u));
   pivot.rod(chrome?L:R,chrome?tan:carbon,a,b,.033,.036,28);
   for(let i=0;i<(chrome?11:19);i++){
     const t=(i+.12)/(chrome?11:19);
     pivot.rod(chrome?L:R,chrome?0x732b16:0x31373d,point(t),point(t+.012),.034+.003*t,.034+.003*t,16);
   }
   for(const i of [0,.944])pivot.rod(M,trim,point(i),point(i+.052),.038,.038,22);
   pivot.rod(P,accent,point(.998),point(1.051),.029,.027,20);
   const source=[s*.334,y+.016,z+.568];
   pivot.box(R,ink,source,[.064,.088,.076],.013);
   pivot.bolt(s*.332,y-.015,z+.607,.006);
   if(!bike){
     pivot.box(P,s>0?red:steel(),[s*.328,y+.029,z+.613],[.039,.026,.018],.004,[-.116,0,.07]);
     pivot.disc(B,s>0?green:gold,s*.343,y+.047,z+.614,.006,.005,12);
     if(sport||trail)pivot.box(R,carbon,[.353*s,y+.071,z+.541],[.098,.047,.068],.01);
   }
   const lever=joint('Brake lever',[s*.323,y+.042,z+.543],pivot.node);
   lever.path(M,chrome?rim:satin,[[0,0,0],[.03*s,.041,-.041],[.117*s,.045,-.054],[.168*s,.039,-.048]],.009);
   lever.ball(M,chrome?brass:nickel,[.17*s,.038,-.046],[.016,.015,.014]);
   lever.rod(M,nickel,[0,0,0],[0,.016,0],.014);
   updates.push(({brake,power})=>lever.node.rotation.x=s<0?-brake*.568:-power*.342);
   // Separate cable sheaths and their bright ferrules.
   pivot.path(R,ink,[source,[s*.349,y+.057,-.021],[s*.391,-.109,-.176],[s*.46,-.212,-.349],[s*.368,-.402,-.421]],.0055,25,6);
   pivot.rod(M,trim,[s*.304,y+.045,z+.531],[s*.286,y+.052,z+.553],.012);
   if(trail||jetski){
     pivot.path(P,accent,[[s*.337,y+.023,.013],[s*.401,y+.081,.009],[s*.553,y+.065,.024],[s*.556,y,.081]],.027);
     pivot.rod(R,carbon,[s*.338,y-.031,.051],[s*.56,y,.081],.019);
   }
   if(sport){
     pivot.rod(M,brass,[s*.299,-.336,.071],[s*.299,-.206,.071],.044,.04,21);
     pivot.rod(M,nickel,[s*.299,-.227,.071],[s*.299,-.191,.071],.036,.036,6);
   }
 }
 if(bike){
   const p=[-.353,-.168,-.51];
   m.rod(M,brass,[-.356,-.273,-.535],p,.012);
   m.rod(M,rim,[-.335,-.344,-.612],[-.356,-.209,-.48],.014);
   m.rod(R,ink,[p[0],p[1]-.022,p[2]],p,.047,.049,22);
   m.ball(M,brass,p,[.054,.036,.054],undefined,23);
   m.rod(M,rim,p,[p[0],p[1]+.038,p[2]],.006);
   const hammer=joint('Bell hammer',p);
   hammer.rod(M,steel(),[0,.01,0],[-.073,.04,0],.005);
   hammer.ball(M,rim,[-.059,.026,0],[.013,.013,.013]);
   updates.push(({d,action})=>hammer.node.rotation.z=action*.43+.271*Math.max(0,1-(d.horn??20)*3));
 }
 updates.push(({steer,vibration,brake})=>{
   pivot.node.rotation.y=-.096*steer;pivot.node.rotation.z=-.054*steer;
   pivot.node.position.y=.0016*vibration-.008*brake;
 });
 for(const s of S)grip(k,pivot,s,[s*.424,h-.004+.0021*s,z+.591],'bar',-s*.27);
}
function windowPillars(k,style){
 const {body:m,id,accent,trim}=k;
 if(style)frame(k,style);
 if(['rally','buggy','kart'].includes(id)){
   for(const s of S){
     m.path(P,accent,[[1.043*s,-.376,-.946],[.931*s,.038,-.849],[.744*s,.404,-.787],[.571*s,.535,-.756]],.022);
     for(const y of [-.073,.106,.281])m.rod(M,satin,[(.947-.41*y)*s,y,-.852+.165*y],[(.94-.41*y)*s,y+.019,-.851+.165*y],.034);
   }
 }
 if(style==='truck')for(const s of S){
   m.box(M,trim,[s*.946,.12,-.977],[.024,.673,.052],.006);
   m.box(R,ink,[s*.899,.272,-.962],[.103,.246,.038],.016);
   m.box(M,0x638399,[s*.898,.274,-.938],[.092,.221,.014],.006);
 }
 if(id==='van'){
   m.rod(M,ivory,[0,-.181,-1.106],[0,.761,-1.034],.015);
   const charm=k.joint('Swaying pendant',[.216,.556,-1.027]);
   charm.rod(L,tan,[0,0,0],[0,-.244,0],.004);
   for(const s of S)charm.rod(M,brass,[0,-.276,0],[.038*s,-.307,0],.004);
   charm.ring(M,brass,[0,-.279,0],.046,.005);charm.rod(M,brass,[0,-.234,0],[0,-.327,0],.004);
   k.updates.push(({t,steer,speed})=>charm.node.rotation.z=.23*steer+.036*sin(4*t)*Math.min(1,speed*.13));
 }
}
function hood(k){
 const {id,body:m,accent,trim}=k;
 const formula=id==='formula',kart=id==='kart',compact=formula||kart;
 const classic=id==='vintage',muscle=id==='muscle',semi=id==='semi',pickup=id==='pickup';
 const length=compact?2.97:classic?2.931:semi?1.893:3.012;
 const f=(u,v)=>{
   const x=2*u-1;
   return [x*(compact?.424:1.187)*(1-(compact?.53:.26)*v),-.199-.102*v-.074*x*x+.049*cos(8*x)*v,-1.02-(length-1.02)*v];
 };
 if(id!=='van'){
   m.sheet(P,accent,39,18,f);
   for(const s of S){
     const h=muscle?.159:formula?.212:.063;
     m.sheet(P,compact||muscle?ivory:trim,3,12,(u,v)=>{
       const p=f(.5+s*(h+.068*u),v);p[1]+=.003;return p;
     });
     if(muscle||pickup)m.path(M,trim,samples(12,v=>f(.5+s*.391,v)),.006);
   }
   if(muscle){
     m.box(P,accent,[0,-.189,-2.247],[.65,.119,.673],.045);
     m.box(R,ink,[0,-.198,-1.907],[.545,.068,.014],.006);
     for(let j=-6;j<=6;j++)m.box(M,satin,[j*.041,-.199,-1.898],[.006,.065,.013]);
   }
   if(classic||semi){
     m.rod(M,trim,[0,-.251,-length],[0,-.129,-length],.008);
     for(const s of S)m.rod(M,trim,[0,-.167,-length],[s*.066,-.126,-length],.014,.005);
     m.ring(M,trim,[0,-.159,-length],.061,.006);
   }
 }
 if(compact||id==='buggy'){
   for(const s of S){
     const x=s*(compact?.966:1.216),z=compact?-1.682:-1.556;
     for(const a of [-.394,.144])m.rod(C,carbon,[s*.256,-.291,-1.113+a],[x,-.28,z],.028);
     const tyre=k.joint('Exposed front slick',[x,-.307,z]);
     tyre.rod(R,carbon,[-.157,0,0],[.157,0,0],.316,.316,48);
     tyre.ring(R,carbon,[0,0,0],.172,.166,[0,PI*.5,0],48,15);
     for(const d of [-.127,.127]){
       tyre.ring(P,formula?gold:steel(),[d,0,0],.318,.005,[0,PI*.5,0],46,5);
       tyre.ring(R,ink,[d,0,0],.255,.042,[0,PI*.5,0],46,8);
     }
     k.updates.push(({steer,travel})=>tyre.node.rotation.set(-travel/.316,-.267*steer,0,'YXZ'));
   }
 }
 if(formula){
   m.path(C,carbon,[[-1.13,-.23,-1.251],[-.827,.361,-1.34],[0,.614,-1.265],[.827,.361,-1.34],[1.13,-.23,-1.251]],.051,44,14);
   m.path(C,carbon,[[0,-.182,-1.734],[0,.19,-1.663],[0,.534,-1.442],[0,.614,-1.265]],.032);
   m.path(P,accent,[[-.96,.182,-1.319],[-.618,.447,-1.321],[0,.595,-1.226],[.618,.447,-1.321],[.96,.182,-1.319]],.009);
 }
}
function auto(k){
 const {body:m,id,accent,trim}=k;
 const race=['formula','kart','rally','buggy'].includes(id),classic=id==='vintage',van=id==='van';
 const truck=['semi','pickup','van'].includes(id),f1=id==='formula'||id==='kart';
 const open=classic||f1||id==='roadster';
 display(k);
 const skin=classic?W:race?C:L;
 const hue=classic?0x7b361a:van?ivory:race?0x45505d:id==='roadster'?0x5c221d:carbon;
 m.box(R,ink,[0,-.481,-.958],[2.231,.54,.234],.066);
 m.box(skin,hue,[0,-.311,-.894],[2.173,.326,.205],.048);
 m.box(M,trim,[0,-.439,-.813],[2.094,.019,.029],.007);
 m.box(P,accent,[0,-.484,-.825],[2.094,.047,.054],.009);
 for(const s of S){
   m.path(L,hue,[[s*.417,-.157,-.872],[s*.568,-.158,-.819],[s*.784,-.214,-.778],[s*.934,-.213,-.612]],.029);
   m.path(P,accent,[[s*.432,-.172,-.833],[s*.568,-.173,-.791],[s*.773,-.231,-.749],[s*.928,-.234,-.585]],.003);
   for(let j=0;j<24;j++)m.box(P,classic?ivory:accent,[s*(.448+j*.017),-.172-.006*j,-.784+j*.003],[.008,.002,.002]);
   if(classic||f1||id==='muscle'||truck){
     gauge(k,.572*s,-.279,-.766,.073,s>0?1:0,trim);
     if(id==='semi'||classic)gauge(k,.75*s,-.313,-.751,.059,s>0?2:3,trim);
   }else{
     vents(m,.534*s,-.261,-.78,.129,.083);
     dial(m,.709*s,-.311,-.775,.034,trim);
   }
   switchRow(m,.562*s-.077,-.389,-.779,s>0?['START','FUEL','PWR']:['LIGHTS','AUTO','AIR'],race?0:1,.075);
   for(const a of [.434,.8])for(const y of [-.224,-.412])m.screw(s*a,y,-.777,.006);
 }
 hood(k);
 windowPillars(k,open?'':id==='buggy'||id==='rally'?'cage':truck?'truck':'auto');
 if(id==='roadster'||classic)mirrors(k,-.046,classic);
 wheel(k,classic?'wood':f1?'f1':id==='buggy'?'kart':'gt');
 if(!f1&&!classic){
   const shifter=k.joint('Gear selector',[.454,-.509,-.482]);
   shifter.rod(M,trim,[0,0,0],[0,.286,0],.014,.02);
   shifter.ball(L,carbon,[0,.291,0],[.046,.059,.047],undefined,20);
   shifter.ring(M,trim,[0,.287,0],.046,.005,[PI*.5,0,0]);
   shifter.disc(M,rim,0,.3,.043,.024,.011,22);
   shifter.text('DRIVE',0,.304,.046,.04);
   k.updates.push(({gear,brake})=>{
     shifter.node.rotation.x=gear>0?(gear%2?-.087:.11):.194;
     shifter.node.rotation.z=.044*(2-Math.ceil(gear/2))+.013*brake;
   });
 }
}
export function roadCab(k){
 if(['bike','chopper','vespa','superbike','sidecar','quad','jetski'].includes(k.id))bars(k);
 else auto(k);
}
