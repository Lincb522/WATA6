import {PI,tau,sin,cos,mix,clamp} from './model.js';
import {grip,S,P,M,R,L,G,C,W,B,ink,carbon,satin,nickel,rim,brass,ivory,red,teal,tan,blue,green,gold,samples,display,dial,panel,vents,switchRow,wheel,stick,frame,gauge} from './cabControls.js';

function overhead(k,labels,span=.814){
 const {body:m,id,accent,trim}=k;
 const roof=k.joint('Overhead controls',[0,.532,-.944]);
 roof.node.rotation.x=.328;
 roof.box(R,ink,[0,0,0],[span,.181,.094],.022);
 roof.box(M,satin,[0,.007,.042],[span-.023,.142,.026],.009);
 for(const s of S){
   switchRow(roof,s*span*.243-.099,0,.059,labels[s>0?0:1],0,.095);
   for(const x of [.024,span*.457])roof.bolt(x*s,.012,.057,.009);
 }
 roof.box(P,accent,[0,-.071,.044],[span-.071,.007,.017]);
 m.rod(M,trim,[0,.478,-.974],[0,.931,-1.007],.067);
}
function nose(k,shape){
 const {body:m,accent,trim,id}=k;
 const radial=shape==='radial',glide=shape==='glide';
 const len=radial?3.163:glide?2.298:3.967;
 const at=(u,v)=>{
   const a=(u-.5)*2.88;
   const r=(radial?.615:glide?.441:.656)*(radial?1+.084*v:1-.817*v);
   return [r*sin(a),-.191-r*.534*(1-cos(a))-.066*v+.053*sin(PI*v),-.974-len*v];
 };
 m.sheet(P,radial?accent:glide?ivory:satin,32,20,at);
 m.sheet(P,radial?ivory:accent,4,18,(u,v)=>at(.475+.05*u,v).map((x,j)=>j===1?x+.004:x));
 for(const s of S){
   m.path(M,trim,samples(17,u=>at(.5+.321*s,u)),.006);
   if(!glide)m.path(M,nickel,samples(17,u=>at(u,s<0?.28:.839)),.007);
 }
 if(radial){
   m.ring(M,trim,[0,-.309,-4.208],1.396,.009,undefined,88);
   const prop=k.joint('Propeller blur',[0,-.319,-4.237]);
   const count=id==='floatplane'?3:2;
   for(let j=0;j<count;j++){
     const a=tau*j/count;
     prop.sheet(G,0x7b8b8a,9,13,(u,v)=>{
       const d=.214+1.181*u,b=a-.031*u+.293*v;
       return [d*cos(b),d*sin(b),0];
     });
     prop.sheet('haze',ivory,4,9,(u,v)=>{
       const d=1.288+.084*u,b=a+.155*v;
       return [d*cos(b),d*sin(b),.008];
     });
   }
   k.updates.push(({travel,t})=>prop.node.rotation.z=1.611*travel+t*3.142);
 }
}
function biplane(k){
 const {body:m,id,accent,trim}=k;
 const high=id==='biplane';
 for(const s of S){
   const x=s*1.024;
   m.rod(M,ink,[s*1.094,-.339,-1.612],[x,.881,-2.067],.032);
   m.rod(M,trim,[s*.57,-.389,-1.871],[x,.881,-2.067],.007);
   m.rod(M,trim,[s*1.382,-.284,-1.604],[s*.623,.922,-2.118],.007);
   m.rod(M,ink,[s*1.094,-.339,-1.612],[1.98*s,.884,-2.065],.027);
 }
 m.ball(P,accent,[0,.962,-1.837],[4.16,.097,.622],undefined,28);
 m.rod(P,ivory,[-3.787,.933,-1.375],[3.787,.933,-1.375],.039);
 for(let j=-7;j<8;j++)m.rod(P,high?brass:trim,[j*.309,.889,-1.442],[j*.309,.901,-2.162],.012);
}
function basket(k){
 const {id,body:m}=k;
 display(k,true);
 const hot=id==='balloon';
 for(let j=0;j<16;j++){
   const y=-.498+j*.022;
   m.path(L,[0xbb753e,0x995222,0xda8e4f][j%3],samples(47,u=>[(u-.5)*2.132,y+.004*sin(49*u+j*PI),-.881+.268*(2*u-1)**4]),.014,60,6);
 }
 for(let j=-9;j<=9;j++)m.rod(L,0x683616,[j*.101,-.491,-.86+.265*(j/10)**4],[j*.101,-.171,-.849+.251*(j/10)**4],.014);
 m.path(L,0x733419,samples(27,u=>[(u-.5)*2.136,-.161,-.872+.268*(2*u-1)**4]),.033,42,10);
 for(const s of S){
   for(const x of [.767,.794])m.rod(L,0x7f421d,[s*x,-.27,-.766],[s*x*.778,.801,-.944],.012);
   m.rod(M,brass,[s*.782,-.287,-.795],[s*.609,.715,-.916],.017);
   for(const y of [-.122,-.091,-.058])m.rod(L,tan,[s*.789,y,-.789],[s*.771,y+.025,-.812],.027);
   if(hot){
     m.box(L,tan,[s*.541,-.318,-.73],[.19,.294,.083],.03);
     gauge(k,.541*s,-.261,-.672,.069,s<0?3:1,brass);
     m.text(s<0?'FUEL':'HEAT',s*.541,-.362,-.679,.114);
   }
 }
 if(hot){
   const cord=k.joint('Burner pull',[.618,.564,-.751]);
   cord.path(L,tan,[[0,.333,0],[.022,.133,.014],[0,-.326,0],[-.011,-.494,.015]],.009);
   cord.ring(M,brass,[-.011,-.55,.015],.059,.009);
   cord.rod(P,red,[-.077,-.606,.014],[.061,-.606,.014],.023);
   k.updates.push(({t,power,action,steer})=>{
     cord.node.rotation.z=steer*.154+.074*sin(t*1.547);
     cord.node.position.y=.564-.077*power-.151*action;
   });
   grip(k,cord,1,[-.011,-.606,.014],'cord');
   const rail=k.joint('Burner support',[-.482,-.153,-.599]);
   rail.rod(M,brass,[-.168,0,0],[.158,0,0],.025);
   for(const side of S)rail.rod(M,brass,[.158*side,0,0],[.158*side,-.24,-.24],.017);
   grip(k,rail,-1,[0,0,0],'cord');
 }
}
function hud(k,special=false){
 const {body:m,id}=k;
 const w=special?.202:.17;
 const at=(u,v)=>[(2*u-1)*(w-.025*v),-.156+v*.241,-1.061+.113*v];
 m.sheet(G,0x39cdca,6,6,at);
 for(const s of S){
   const x=s>0?1:0;
   m.rod(M,satin,at(x,0),at(x,.864),.009,.006);
   m.rod(P,carbon,[s*.274,-.211,-.899],at(x,.744),.014,.006);
   m.rod(B,teal,[s*.043,.007,-.974],[s*.098,.007,-.974],.0012);
   for(let i=0;i<5;i++){
     const y=.049-i*.039;
     m.rod(B,teal,[.128*s,y,-.96],[s*(i===2?.111:.119),y,-.96],.00077);
   }
 }
 m.ring(B,teal,[0,.007,-.941],.018,.0012,undefined,24,4);
 if(id==='f35')m.rod(B,teal,[0,-.011,-.948],[0,-.027,-.948],.0013);
}
function canopy(k,style='jet'){
 const {body:m,trim,accent}=k;
 frame(k,style);
 if(style==='jet'){
   for(const s of S){
     m.path(R,carbon,[[s*.762,-.091,-.724],[s*.829,-.116,-.892],[s*.727,-.15,-1.164],[s*.338,-.18,-1.424]],.041,24,10);
     m.path(M,nickel,[[s*.721,-.082,-.725],[s*.786,-.097,-.905],[s*.686,-.14,-1.164],[s*.322,-.175,-1.415]],.005);
     for(let j=0;j<5;j++)m.box(P,j%2?ink:gold,[s*(.749-j*.011),-.11-j*.004,-.986-j*.028],[.047,.021,.016],0,[0,.365*s,0]);
   }
 }else{
   for(const s of S)m.rod(M,trim,[s*.538,-.233,-1.283],[s*.392,.661,-1.118],.017);
 }
}
export function airCab(k){
 const {body:m,id,accent,trim}=k;
 const classic=['plane','biplane','floatplane','blimp','autogyro'].includes(id);
 const civil=['airliner','cargojet','tiltrotor','rescue','heli'].includes(id);
 const rotor=['heli','rescue','autogyro','tiltrotor'].includes(id);
 const fast=['j35','f35','jet','flyingwing','canard'].includes(id);
 const slow=id==='glider'||id==='solar';
 if(id==='balloon'){basket(k);return}
 const labels=id==='j35'?['HOOK','WING','TRIM']:id==='f35'?['VTOL','FAN','NOZZLE']:rotor?['LIFT','TRIM','FUEL']:['FLAP','GEAR','NAV'];
 panel(k,classic?'wood':civil?'liner':slow?'cream':'fast',[labels,['RPM','ALT','PWR']],{vents:fast});
 if(civil||id==='blimp'){
   canopy(k,'bridge');
   overhead(k,[['AIR','FAN','PUMP'],['FUEL','GEN','APU']],rotor?.817:1.147);
   if(id==='airliner'||id==='cargojet'||id==='tiltrotor'){
     for(const s of S){
       m.box(R,ink,[.632*s,-.166,-1.037],[.401,.097,.181],.016);
       for(let j=0;j<3;j++){
         const x=(.503+j*.135)*s;
         dial(m,x,-.151,-.945,.026);
         m.text(['ALT','NAV','TRIM'][j],x,-.195,-.942,.069);
       }
     }
   }
   if(id==='blimp'){
     for(const s of S)m.rod(M,brass,[s*.681,-.231,-1.226],[s*1.271,1.132,-1.026],.011);
     gauge(k,.694,-.146,-.951,.089,3,brass);
   }
   if(rotor){
     m.rod(M,satin,[0,.656,-1.238],[0,-.251,-1.384],.016);
     stick(k,1);stick(k,-1,'throttle');
     if(id==='rescue')m.box(P,accent,[.887,-.149,-.911],[.154,.095,.114],.021);
   }else wheel(k,id==='blimp'?'ship':'yoke');
   return;
 }
 if(classic){
   if(id!=='autogyro')nose(k,'radial');
   else{
     for(const s of S)m.rod(P,accent,[.818*s,-.384,-.857],[s*.978,.733,-.641],.023);
   }
   if(id==='biplane'||id==='floatplane')biplane(k);
   m.path(M,trim,samples(42,u=>[1.107*cos(PI*u),-.241+.566*sin(PI*u),-1.023-.391*sin(PI*u)]),.012,48,7);
   m.sheet(G,0x91ccea,32,9,(u,v)=>[1.107*cos(PI*u),-.241+.566*sin(PI*u)*v,-1.023-.391*sin(PI*u)]);
   if(id==='floatplane')wheel(k,'yoke');
   else{stick(k,-1,'throttle');stick(k,1)}
 }else{
   canopy(k);nose(k,slow?'glide':'jet');
   if(fast&&id!=='canard')hud(k,id==='j35'||id==='f35');
   if(id==='j35'){
     // Carrier-approach light bar with a mechanically mounted visor.
     m.box(R,ink,[-.337,-.104,-1.368],[.075,.171,.069],.013);
     m.rod(M,nickel,[-.337,-.245,-1.355],[-.337,-.143,-1.355],.02);
     for(let i=0;i<3;i++)m.disc(B,[red,gold,green][i],-.337,-.146+i*.042,-1.331,.011,.01,12);
     m.box(M,satin,[0,.709,-1.044],[.423,.112,.133],.021);
     switchRow(m,-.123,.646,-1.043,['HOOK','WING','GEAR'],1,.118);
   }else if(id==='f35'){
     m.box(R,ink,[0,.683,-.956],[.688,.165,.128],.026);
     m.box(B,teal,[0,.606,-.886],[.532,.006,.09]);
     for(const s of S){
       m.rod(M,satin,[s*.383,-.169,-1.166],[s*.516,-.043,-1.492],.019);
       m.box(M,satin,[s*.507,-.062,-1.454],[.224,.112,.091],.022);
       m.text(s>0?'NOZZLE':'FAN',s*.507,-.042,-1.406,.148);
       for(let i=0;i<6;i++)m.disc(B,i===5?gold:teal,s*.507+(i-2.5)*.026,-.079,-1.406,.008,.009,10);
     }
   }
   if(id==='solar')for(const s of S){
     for(let i=0;i<9;i++)m.box(P,0x30458a,[s*(.612+i*.079),-.188,-1.312],[.074,.018,.344]);
   }
   if(id==='j35'||id==='jet'){
     for(const s of S){
       m.box(R,ink,[.679*s,.429,-1.069],[.194,.084,.051],.013,[0,-.169*s,.322*s]);
       m.box(M,0x658699,[.674*s,.429,-1.052],[.173,.062,.037],.009,[0,-.169*s,.322*s]);
     }
   }
   if(id==='f35'||id==='flyingwing'){
     for(const s of S)m.box(B,id==='f35'?teal:blue,[s*.587,-.167,-.791],[.287,.004,.01]);
   }
   stick(k,1);stick(k,-1,slow?'stick':'throttle');
 }
}
function orbitalWindow(k,rad,projected=false){
 const {body:m,trim,accent}=k;
 for(const [r,w,c] of [[rad+.067,.074,carbon],[rad+.04,.036,trim],[rad-.019,.018,ink]]){
   const loop=samples(60,u=>[r*1.471*cos(u*tau),r*sin(u*tau)-.139,-1.086]);
   m.path(M,c,loop,w,96,8);
 }
 for(let i=0;i<40;i++){
   const a=tau*i/40;
   m.bolt(1.471*(rad+.04)*cos(a),-.139+(rad+.04)*sin(a),-1.042,.012);
 }
 m.sheet(P,satin,60,1,(u,v)=>[(rad+.072+v)*1.471*cos(u*tau),-.139+(rad+.072+v)*sin(u*tau),-1.121]);
 if(projected)for(const s of S)m.path(B,accent,samples(20,u=>[s*(rad-.039)*1.471*cos((u-.5)*1.45),-.139+(rad-.039)*sin((u-.5)*1.45),-1.041]),.004);
}
function rover(k){
 const {body:m,trim,id,accent}=k;
 const tread=id==='drill'||id==='crawler';
 panel(k,tread?'dark':'cream',[['EVA','CAM','AIR'],[id==='drill'?'DRILL':id==='hopper'?'LIFT':'TRACK','PWR','SCAN']]);
 if(tread){
   frame(k,'truck');
   overhead(k,[['AIR','HEAT','FAN'],['LOCK','AUX','CAM']]);
   stick(k,1,'space');stick(k,-1,'throttle');
 }else{
   for(const s of S){
     m.rod(M,satin,[s*.879,-.322,-.881],[s*.838,.962,-.966],.034);
     m.rod(M,trim,[s*1.037,-.238,-.941],[s*.706,1.041,-1.311],.021);
     m.box(P,accent,[s*.833,-.254,-.991],[.122,.317,.089],.023);
   }
   if(id==='hopper')hud(k);
   wheel(k,id==='moonbuggy'?'kart':'yoke');
 }
 for(const s of S){
   m.box(M,trim,[s*.729,-.355,-1.722],[.849,.349,1.221],.044);
   for(let i=0;i<7;i++)m.box(P,i%3?0x183969:0x26426c,[s*(.421+i*.099),-.174,-1.851],[.091,.01,.789]);
   m.rod(M,trim,[s*.934,-.243,-1.856],[s*.934,.343,-1.856],.011);
   m.ball(B,s>0?red:teal,[s*.934,.343,-1.856],[.024,.024,.024]);
 }
 if(id==='drill'){
   m.rod(M,satin,[.91,-.352,-1.619],[.891,.613,-1.918],.074);
   const auger=k.joint('Sample drill',[.92,0,-1.989]);
   auger.rod(M,nickel,[0,-.591,0],[0,.449,0],.052);
   auger.path(M,accent,samples(83,u=>[.083*cos(13*tau*u),-.519+.898*u,.083*sin(13*tau*u)]),.018,146);
   k.updates.push(({t,action})=>{auger.node.rotation.y=8*t;auger.node.position.y=.097-.239*action});
 }
}
export function spaceCab(k){
 const {id,body:m,accent,trim}=k;
 if(['rover','moonbuggy','hopper','crawler','drill'].includes(id)){rover(k);return}
 const future=['starship','starliner','interceptor','saucer'].includes(id),capsule=id==='rocket'||id==='capsule';
 panel(k,future?'fast':id==='sailship'?'wood':'liner',[['ALT','EVA','COMMS'],['RCS','NAV','AIR']]);
 if(capsule||id==='saucer'||id==='probe')orbitalWindow(k,id==='saucer'?.813:id==='capsule'?.681:.744,future);
 else if(id==='shuttle'){
   canopy(k,'bridge');
   overhead(k,[['MAIN','PWR','AIR'],['RCS','LAND','LOCK']],1.013);
 }else canopy(k,'orbital');
 if(id==='starship')overhead(k,[['LOX','CH4','RCS'],['FLAPS','FLIP','LAND']]);
 else if(id==='rocket'||id==='probe'||id==='starliner')overhead(k,[['FUEL','PUMP','RCS'],['GEN','SOLAR','EVA']]);
 if(id==='sailship'){
   wheel(k,'ship');
   for(const s of S)m.rod(M,brass,[s*.876,-.273,-1.054],[s*1.472,.618,-1.084],.013);
 }else if(id==='shuttle'||id==='starliner')wheel(k,'yoke');
 else{
   stick(k,1,'space');
   stick(k,-1,future?'space':'throttle');
 }
 if(id==='interceptor'||id==='saucer')hud(k,true);
 if(future){
   for(const s of S){
     m.path(B,accent,[[s*.974,-.117,-.882],[s*.667,-.148,-.867],[s*.419,-.148,-.902]],.004);
     for(let j=0;j<5;j++)m.box(B,j===4?gold:accent,[s*(.455+j*.042),-.221,-.768],[.026,.004,.009]);
   }
 }
 if(id==='probe')for(const s of S){
   m.rod(M,brass,[s*.891,-.372,-1.791],[s*1.896,.511,-2.466],.019);
   m.ring(M,rim,[s*1.101,-.04,-1.63],.146,.017);
 }
}
