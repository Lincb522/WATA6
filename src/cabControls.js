import * as T from 'three';
import {handheld} from './handheld.js';
import {atelier} from './roadFleet.js';
import {grip} from './cabGrip.js';
import {group,cos,sin,PI,tau,clamp,seedRandom} from './model.js';

export {grip};
export const S=[-1,1],P='paint',M='metal',L='hide',R='rubber',G='glass',B='light',D='decal',W='timber',C='weave';
export const ink=0x10151c,carbon=0x1b2128,satin=0x35404c,nickel=0x89949a,rim=0xd2dade,brass=0xd6a35d,
 gold=0xffb52b,ivory=0xffefd3,red=0xe43129,teal=0x56efee,tan=0x944322,blue=0x178fc3,green=0x57ff9d;
export const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
const words=('PWR START LIGHTS MAIN AUTO FUEL TEMP OIL PUMP BATT ALT TRIM AIR LIFT NAV RADIO BILGE ANCHOR '+
 'GYRO CABIN AUX IGN MODE ENGINE MIX THRUST HEAT FAN VHF RUDDER COMMS GEAR LOCK MAIN BUS VOL RESET POWER '+
 'VTOL HOOK WING FLAP ROLL PITCH YAW SPEED DEPTH SONAR PRESS LAMP RCS SOLAR PANEL RPM DRIVE LOCKS STOP '+
 'CHARGE BOOST LIGHT BRAKE SPORT RUN HAZARD PIT TURBO SAIL TRAVEL BAT MOTOR GEN PROP TILT HOLD MANUAL '+
 'EVA TRACK SCAN LAND DESCENT CAM OXYGEN WATER DECK NOZZLE AC APU DRILL SAMPLE').split(' ');
let shared;
function surfaces(){
 if(shared)return shared;
 const random=seedRandom(325854);
 function tile(kind,repeat){
   const size=128,rgb=new Uint8Array(size*size*4);
   for(let i=0;i<rgb.length;i+=4){
     const x=i/4%size,y=Math.floor(i/(size*4)),a=x/size*tau,b=y/size*tau;
     const grain=kind===W?.76+.145*sin(11*b+1.86*sin(a+.53*sin(b*3))+sin(43*b))+.09*random():
       kind===L?.763+.149*random()+.067*sin(27*b+7*random())+.055*sin(9*a-11*b):
       kind===C?.622+.17*cos(16*(a+b))+.091*cos(16*(a-b))+.092*sin(48*(a+b))+.022*random():
       .871+.067*random()+.059*cos(38*b+.431*sin(9*b));
     const n=Math.round(255*clamp(grain));
     rgb[i]=rgb[i+1]=rgb[i+2]=n;rgb[i+3]=255;
   }
   const t=new T.DataTexture(rgb,size,size,T.RGBAFormat);
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...repeat);
   t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
   t.generateMipmaps=t.needsUpdate=true;t.anisotropy=4;
   return t;
 }
 const atlas=typeof document==='undefined'?null:document.createElement('canvas');
 if(atlas){
   atlas.width=atlas.height=handheld?1024:2048;
   const g=atlas.getContext('2d');
   // Keep the UV layout at 2048 units, including the gauge ticks.
   g.scale(atlas.width/2048,atlas.height/2048);
   g.fillStyle='#111820';g.fillRect(0,0,2048,2048);
   g.textAlign='center';g.textBaseline='middle';
   for(const [i,label] of words.entries()){
     const x=(i%8)*256+128,y=Math.floor(i/8)*96+48;
     g.fillStyle='#202b34';g.fillRect(x-124,y-44,248,88);
     g.fillStyle='#e6efeb';g.font='bold 48px Arial';
     g.fillText(label,x,y+2,220);
   }
   for(let j=0;j<4;j++){
     const x=256+j*512,y=1568;
     const shade=g.createRadialGradient(x,y,4,x,y,258);
     shade.addColorStop(0,'#303a42');shade.addColorStop(.84,'#11181f');shade.addColorStop(1,'#040607');
     g.fillStyle=shade;g.fillRect(x-256,y-256,512,512);
     for(let i=0;i<=50;i++){
       const a=(i*.03+.75)*PI;
       g.save();g.translate(x,y);g.rotate(a);
       g.fillStyle=i>41?'#fa6030':'#e0f1e7';
       g.fillRect(i%5?201:183,-(i%5?1.6:3.6),i%5?18:36,i%5?3.2:7.2);g.restore();
       if(i%5===0){
         g.font='bold 30px Arial';g.fillStyle='#d2ddd8';
         g.fillText(String(i/5*[1,10,20,2][j]),x+154*cos(a),y+154*sin(a));
       }
     }
     g.fillStyle='#e8f5ea';g.font='bold 26px Arial';g.fillText(['RPM','TEMP','VOLTS','BAR'][j],x,y+99);
     g.font='bold 18px Arial';g.fillStyle='#90a4a8';g.fillText(['× 1000','°C','DC','OIL'][j],x,y+133);
     g.lineWidth=4;g.strokeStyle='#61717e';g.beginPath();g.arc(x,y,236,0,tau);g.stroke();
   }
 }
 const print=atlas&&new T.CanvasTexture(atlas);
 if(print){print.colorSpace=T.SRGBColorSpace;print.anisotropy=8}
 shared={wood:tile(W,[1,2]),hide:tile(L,[5,3]),carbon:tile(C,[3,1]),brushed:tile(M,[2,1]),print};
 return shared;
}
export function cockpitMaterials(){
 const tx=surfaces();
 const mat=(roughness,metalness,extra={})=>new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,
   side:T.DoubleSide,fog:false,...extra});
 const basic=extra=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,...extra});
 return {
   [P]:mat(.282,.318),[R]:mat(.697,.064),
   [M]:mat(.252,.737,{map:tx.brushed}),
   [L]:mat(.604,.092,{map:tx.hide,bumpMap:tx.hide,bumpScale:.026}),
   [C]:mat(.314,.384,{map:tx.carbon,bumpMap:tx.carbon,bumpScale:.023}),
   [W]:mat(.286,.117,{map:tx.wood}),
   [B]:basic({}),[D]:basic({map:tx.print}),
   [G]:mat(.112,.19,{transparent:true,opacity:.091,depthWrite:false,forceSinglePass:true,envMapIntensity:1.411}),
   haze:basic({transparent:true,opacity:.092,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true})
 };
}
export function hardware(id,finish,sharedMaterials){
 const groupRoot=group();groupRoot.name=id+' · driver view';
 const materials=sharedMaterials??cockpitMaterials();
 const updates=[],builders=[];
 function joint(label,pos=[0,0,0],parent=groupRoot){
   const node=group(parent,...pos),m=atelier(node,materials);
   node.name=label;
   builders.push(m);
   function printed(geo,p,box,rot,shade=0xffffff){
     const uv=geo.attributes.uv;
     for(let i=0;i<uv.count;i++)uv.setXY(i,(box[0]+box[2]*uv.getX(i))/2048,1-(box[1]+box[3]*(1-uv.getY(i)))/2048);
     m.part(D,shade,geo,p,rot);
   }
   function text(label,x,y,z,width,rot){
     const i=words.indexOf(label);if(i<0)return;
     printed(new T.PlaneGeometry(width,.357*width),[x,y,z],[i%8*256+5,Math.floor(i/8)*96+4,246,88],rot);
   }
   function disc(k,c,x,y,z,r,h=.01,n=28){m.rod(k,c,[x,y,z-h],[x,y,z],r,r,n)}
   function screw(x,y,z,r=.006,col=nickel){
     disc(M,col,x,y,z,r,.004,10);
     m.box(R,ink,[x,y,z+.0005],[r*1.229,r*.25,.001],0,[0,0,.76*sin(x*61+y*91)]);
   }
   function bolt(x,y,z,r=.009,col=nickel){
     disc(M,steelGrey,x,y,z-.003,r*1.239,.004,16);
     disc(M,col,x,y,z,r,.007,6);disc(R,ink,x,y,z+.0004,r*.463,.001,6);
   }
   return Object.assign(m,{node,printed,text,disc,screw,bolt});
 }
 const body=joint('Instrument binnacle');
 function finishKit(){
   for(const m of builders)m.finish();
   builders.length=0;
   groupRoot.traverse(o=>{
     if(!o.isMesh)return;
     o.name=o.parent.name;o.castShadow=o.receiveShadow=false;
     // The camera can cross world sectors. Keep the coaming independent of
     // the world frustum and its transient cascade bounds.
     o.frustumCulled=false;
     if(o.material===materials[G])o.renderOrder=12;
     if(o.material===materials.haze)o.renderOrder=13;
   });
   const update=(d={})=>{
     const t=d.t??0,night=clamp(d.night??0),wet=clamp(d.wet??0);
     const rpm=clamp(d.rpm??0),power=clamp(d.throttle??0),action=clamp(d.action??0);
     const steer=Math.max(-1,Math.min(1,d.steer??0));
     const state={d,t,night,wet,rpm,power,action,steer,brake:clamp(d.brake??0),
       gear:d.gear??1,speed:d.speed??0,climb:d.climb??0,travel:d.travel??0,
       vibration:sin(t*55)*(.232+.768*rpm)*Math.min(1,Math.abs(d.speed??0)/4)};
     materials[B].color.setScalar(.964+.41*night+.056*action);
     materials[D].color.setScalar(.775-.38*night);
     materials[G].opacity=.064+.051*wet-.025*night;
     materials.haze.opacity=.089+.026*wet-.057*night;
     materials[P].roughness=.286-.12*wet;
     materials[M].roughness=.252-.082*wet;
     for(const fn of updates)fn(state);
   };
   // A detached shell must never change the active pilot's lighting.
   // helm.begin provides the initial control values when mounting it.
   if(!sharedMaterials)update();
   return {group:groupRoot,update};
 }
 return {id,group:groupRoot,body,joint,updates,finishKit,materials,...finish};
}
const steelGrey=0x596978;

// The independently rendered display is centred at (0,-.286,-.780).
// Keep its whole .781 by .255 touch area in front of the rolled gasket.
export function display(k,compact=false){
 const {body:m,trim,accent}=k;
 const h=compact?.296:.328,w=compact?.826:.867;
 m.box(R,carbon,[0,-.286,-.841],[w,h,.102],.035);
 m.box(M,trim,[0,-.286,-.812],[w-.014,h-.016,.042],.017);
 m.box(R,ink,[0,-.286,-.797],[.799,.273,.024],.011);
 for(const s of S){
   for(const y of [-.177,-.396])m.screw((w*.5-.013)*s,y,-.788,.006,nickel);
   m.box(P,accent,[s*(w*.5-.016),-.292,-.79],[.005,.077,.006]);
 }
 m.box(R,carbon,[0,-.286+h*.5,-.815],[w-.011,.018,.095],.008);
 m.box(M,trim,[0,-.286+h*.5+.006,-.793],[w-.014,.002,.039]);
}
export function gauge(k,x,y,z,r,index=0,bezel=nickel){
 const m=k.body;
 m.disc(R,carbon,x,y,z,r*1.142,.044);
 m.ring(M,bezel,[x,y,z],r*1.028,r*.084,undefined,44,9);
 m.printed(new T.CircleGeometry(r,46),[x,y,z+.003],[512*index,1312,512,512]);
 const hand=k.joint('Gauge pointer',[x,y,z+.005]);
 hand.box(B,index?gold:red,[0,r*.293,0],[.047*r,.987*r,.002]);
 hand.disc(M,nickel,0,0,.002,r*.104,.003,14);
 m.ball(G,0x81b2d3,[x,y,z+.005],[r,r,r*.111],undefined,22);
 k.updates.push(({rpm,power,speed,t,brake})=>{
   const v=[rpm,.39+.324*power,.689+.077*rpm-.044*brake,.292+.591*power][index];
   hand.node.rotation.z=(.757-1.504*v)*PI+.016*sin(t*29)*Math.min(1,speed*.086);
 });
}
export function dial(m,x,y,z,r=.026,metal=nickel){
 m.disc(R,ink,x,y,z,r*1.168,.024);
 m.disc(M,metal,x,y,z+.019,r,.027);
 m.disc(R,carbon,x,y,z+.021,r*.842,.009);
 for(let i=0;i<14;i++){
   const a=i*tau/14;
   m.box(M,metal,[x+cos(a)*r,y+sin(a)*r,z+.011],[r*.131,r*.107,.027],0,[0,0,a]);
 }
 m.box(B,ivory,[x-.234*r,y+.364*r,z+.022],[r*.112,r*.644,.003],0,[0,0,.47]);
}
export function switchRow(m,x,y,z,labels,style=0,gap=.07){
 labels.forEach((label,i)=>{
   const q=x+i*gap,c=i===0?red:i===1?green:gold;
   m.text(label,q,y+gap*.476,z+.004,gap*.894);
   if(style===1){
     m.box(R,ink,[q,y,z],[gap*.699,gap*.509,.017],.005);
     m.box(P,i===0?0xb73521:satin,[q,y,z+.009],[gap*.571,gap*.41,.013],.004,[.16,0,0]);
     m.box(B,c,[q,y+.004,z+.018],[gap*.243,.003,.002]);
   }else{
     const sign=i%3===0?-1:1;
     m.disc(M,nickel,q,y,z+.006,.157*gap,.014,8);
     m.rod(M,rim,[q,y,z+.006],[q,y+gap*.18*sign,z+.024],gap*.054,gap*.075,8);
     m.ball(P,i===0?red:ivory,[q,y+gap*.183*sign,z+.024],[gap*.087,gap*.109,gap*.087],undefined,9);
     m.disc(B,c,q,y-.261*gap,z+.004,gap*.046,.005,8);
   }
 });
}
export function vents(m,x,y,z,w=.146,h=.075,n=6){
 m.box(M,nickel,[x,y,z],[w+.014,h+.012,.024],.01);
 m.box(R,ink,[x,y,z+.009],[w,h,.016],.007);
 for(let i=1;i<n;i++)m.box(M,satin,[x,y-h*.5+h*i/n,z+.018],[w*.959,.003,.015],0,[.278,0,0]);
 m.box(P,steelGrey,[x,y,z+.029],[w*.187,.009,.014],.003);
}
// A moving rim, horn centre, stitched palms and exposed billet spoke ends.
// The lower spokes run beneath the display glass, leaving its entire face
// visible at either steering lock.
export function wheel(k,style='gt'){
 const {joint,accent,trim,updates}=k;
 const wood=style==='wood'||style==='ship',open=['yoke','f1','kart','bridge'].includes(style);
 const yoke=style==='yoke'||style==='bridge',f1=style==='f1'||style==='kart';
 const pos=[0,-.327,-.449],q=joint('Driver control rim',pos);
 const mat=wood?W:L,col=wood?0x914220:style==='bridge'?0x313b42:0x21252a;
 const thick=wood?.016:f1?.025:.023;
 const piece=(v,p)=>Math.sign(v)*Math.abs(v)**p;
 const outline=(a,delta=0)=>[(.363+delta)*piece(cos(a),.658),(.292+delta)*piece(sin(a),.642),-.029*sin(a)];
 const top=a=>outline(a,.001);
 if(!open){
   // Model the top half as one continuous moulding.
   q.path(mat,col,samples(68,v=>outline(PI*(v*1.13-.065))),thick,86,12);
   q.path(M,trim,samples(62,v=>{
     const p=outline(PI*v,-thick*.76);p[2]+=thick*.647;return p;
   }),.0017,74,5);
   const mark=joint('Steering index',pos);
   mark.rod(P,wood?brass:accent,[-.011,0,0],[.011,0,0],thick*1.084,thick*1.084,18);
   updates.push(({steer})=>{
     const a=PI*.5-.427*steer,p=top(a),u=top(a+.021);
     mark.node.position.set(p[0],p[1]+pos[1],p[2]+pos[2]);mark.node.rotation.z=Math.atan2(p[1]-u[1],p[0]-u[0]);
   });
 }
 for(const s of S){
   const handle=[[.154,-.032,.014],[.263,.008,.011],[.327,.049,.018],[.348,.135,0],[.339,.204,-.025]];
   if(open){
     if(f1){handle[3][0]=.337;handle[4][0]=.326}
     q.path(mat,col,handle.map(([x,y,z])=>[s*x,y,z]),thick*1.318,28,12);
     q.ball(mat,col,[s*handle[4][0],.204,-.025],[.031,.039,.036]);
     q.rod(M,trim,[s*.338,.061,.005],[s*.34,.078,.004],thick*1.396,thick*1.39,20);
     if(f1){
       q.box(C,0x333a46,[.304*s,.136,.016],[.073,.139,.048],.021,[.032,0,s*.082]);
       for(let j=0;j<3;j++){
         const y=.092+.042*j;
         q.disc(M,ink,.306*s,y,.044,.016,.016,14);
         q.disc(P,[accent,gold,s>0?blue:red][j],.306*s,y,.049,.012,.014,16);
       }
     }
     if(yoke){
       q.box(M,satin,[s*.332,.203,-.008],[.068,.063,.054],.012);
       q.disc(P,s>0?red:gold,s*.332,.201,.025,.016,.018,20);
       q.box(R,ink,[s*.335,.242,-.011],[.052,.016,.028],.007);
     }
   }else{
     for(let i=0;i<3;i++){
       const y=.011+i*.051;
       q.rod(M,trim,[s*.362,y,0],[s*.362,y+.006,0],thick*1.058,thick*1.058,18);
     }
     if(style==='ship')for(let j=0;j<3;j++){
       const a=.187+.457*j,p=outline(a);
       q.rod(W,0x99421b,[p[0]*s,p[1],p[2]],[s*(p[0]+cos(a)*.076),p[1]+sin(a)*.076,p[2]],.014,.017,15);
       q.ball(M,brass,[s*(p[0]+cos(a)*.077),p[1]+sin(a)*.077,p[2]],[.018,.018,.018]);
     }
   }
   // Broad flat rear paddles and slotted lower spokes.
   q.box(wood?M:C,wood?trim:0x4d5561,[s*.166,.025,.006],[.317,.035,.032],.009,[0,0,s*.124]);
   q.box(M,trim,[s*.217,.037,.023],[.143,.006,.006],.002,[0,0,s*.126]);
   for(let j=0;j<4;j++)q.disc(R,ink,s*(.092+j*.034),.02+j*.004,.024,.008,.005,12);
   if(style==='gt'||style==='f1'){
     q.box(M,trim,[s*.317,.128,-.057],[.046,.166,.014],.005,[0,0,s*.083]);
     q.box(P,accent,[s*.318,.184,-.049],[.028,.008,.005]);
   }
   if(!wood){
     for(let j=0;j<19;j++){
       const y=.064+.0066*j,x=open?.346-.009*Math.sin(.09*j):.365-.036*(j/19)**3;
       q.box(P,accent,[s*(x-.008),y,(open?.038:.021)-.02*(j/19)],[.003,.0041,.002],0,[0,0,s*.193]);
     }
   }
 }
 q.disc(R,ink,0,-.015,.016,.071,.026);
 q.disc(M,trim,0,-.015,.029,.069,.034);
 q.disc(L,carbon,0,-.015,.036,.061,.016);
 q.ring(M,trim,[0,0,.039],.038,.003);
 for(let i=0;i<8;i++)q.bolt(.055*cos(tau*i/8),.055*sin(tau*i/8),.039,.004);
 for(const s of S)q.rod(P,accent,[0,-.005,.042],[s*.026,.016,.042],.005,.002);
 updates.push(({steer,vibration,brake})=>{
   q.node.rotation.z=-(open?.226:.201)*steer;
   q.node.position.y=pos[1]+.0018*vibration-.003*brake;
   q.node.rotation.x=.027*brake;
   q.node.rotation.y=steer*.042;
 });
 for(const s of S)grip(k,q,s,open?[s*.341,.107,.004]:[s*.356,.089,-.005],open?'yoke':wood?'wood':'rim');
}
export function stick(k,s,type='stick',x=.377,y=-.31,z=-.438){
 const {body:m,joint,updates,accent,trim}=k;
 const base=[x*s,y,z],throttle=type==='throttle'||type==='marine',space=type==='space';
 m.box(R,carbon,[x*s,y-.03,z],[.152,.087,.261],.02,[-.101,0,0]);
 m.box(M,nickel,[x*s,y-.006,z-.028],[.114,.063,.224],.012);
 m.box(R,ink,[x*s,y+.022,z-.028],[.058,.029,.197],.012);
 const q=joint(throttle?'Throttle quadrant':'Flight stick',base);
 if(throttle){
   for(let i=0;i<10;i++)m.box(i%3?P:B,i%3?ivory:gold,[s*(x+.044),y+.028,z-.113+i*.018],[i%3?.009:.016,.004,.004]);
   for(const j of type==='marine'?[-1,1]:[0]){
     const a=j*.023;
     q.rod(M,rim,[a,0,0],[a,.143,0],.01,.014);
     q.box(R,ink,[a,.125,-.007],[.035,.066,.038],.009);
     q.box(P,j>0?red:type==='marine'?ivory:satin,[a,.151,0],[j?.037:.108,.049,.073],.015,[-.133,0,0]);
     q.box(P,accent,[a,.156,.034],[j?.023:.092,.011,.011],.004);
     if(!j)q.text('THRUST',0,.133,.038,.079);
   }
 }else{
   for(let j=0;j<5;j++)m.rod(R,carbon,[s*x,y+.017+j*.011,z],[s*x,y+.034+j*.011,z],.056-.006*j,.053-.006*j,20);
   q.path(L,carbon,[[0,.014,0],[0,.082,0],[-.013*s,.149,-.018],[-.018*s,.195,-.026]],.029,21,12);
   for(let i=0;i<4;i++)q.ball(R,carbon,[0,.077+.019*i,-.028],[.031,.016,.016]);
   q.box(P,space?accent:satin,[-.012*s,.187,-.022],[.094,.081,.069],.017,[.096,0,.159*s]);
   q.disc(M,trim,-.033*s,.192,.017,.022,.023);
   q.disc(P,red,-.033*s,.192,.022,.015,.017);
   q.disc(B,gold,.009*s,.184,.017,.008,.014);
   q.box(R,ink,[-.017*s,.229,-.017],[.033,.03,.036],.009);
   q.box(P,accent,[.019*s,.171,-.066],[.027,.063,.025],.009,[-.24,0,0]);
 }
 updates.push(({steer,power,brake,climb,vibration,action})=>{
   q.node.rotation.x=throttle?.369-.839*power+.103*brake:climb*.293-.096*action;
   q.node.rotation.z=throttle?0:-.128*steer;
   q.node.position.y=y+.0017*vibration;
 });
 grip(k,q,s,throttle?[0,.151,0]:[-.009*s,.113,-.012],throttle?'throttle':'stick');
}
// Framed windshield with a dark perimeter gasket. Restrict transparent
// highlights to the edges instead of veiling the road through a full pane.
export function frame(k,type='auto'){
 const {body:m,trim,accent}=k;
 const air=type==='jet'||type==='orbital',truck=type==='bridge'||type==='truck',round=type==='port';
 const steel=type==='cage'||type==='jet'||type==='orbital';
 const radius=air?.032:type==='cage'?.034:.047;
 const border=(s,u)=>{
   if(round)return [s*1.367*cos(PI*.721*u-.239),.451+1.231*sin(PI*.721*u-.239),-1.329];
   if(air)return [s*(1.047-.864*u*u),-.218+1.335*u-.285*u*u,-1.047-.092*sin(PI*u)+.097*u];
   if(truck)return [s*(1.139-.063*u),-.253+1.004*u,-1.081+.072*u];
   return [s*(1.083-.456*u),-.287+.861*u,-1.038+.326*u];
 };
 for(const s of S){
   const path=(shift=0,forward=0)=>samples(17,u=>{
     const p=border(s,u);p[0]+=s*shift;p[2]+=forward;return p;
   });
   m.path(R,ink,path(),radius*1.128,28,12);
   m.path(steel?M:L,steel?trim:carbon,path(.011,.029),radius*.892,28,12);
   m.path(M,nickel,path(-radius*.823,.024),.0047,28,7);
   for(let j=0;j<9;j++){
     const [x,y,z]=border(s,.074+.103*j);
     m.screw(x+s*.009,y,z+radius*.922+.031,.008);
   }
   const pane=(u,v)=>{
     const [x,y,z]=border(s,u);
     return [x-s*(.042+.271*v),y-.043*v,z-.031-.116*v];
   };
   if(type!=='cage'){
     m.sheet(G,0x7ca7c2,16,3,pane);
     for(const [offset,w] of [[.126,.011],[.156,.036],[.629,.007]]){
       m.sheet('haze',0xc7dff1,14,1,(u,v)=>pane(.011+.889*u,offset+w*v+.216*u));
     }
   }
   if(truck||type==='auto'){
     const blade=k.joint('Windscreen wiper',[s*.544,-.218,-1.136]);
     blade.rod(M,steelGrey,[0,0,0],[s*.314,.078,-.006],.011,.006);
     blade.box(R,ink,[s*.296,.087,-.016],[.512,.012,.013],0,[0,0,-s*.044]);
     blade.rod(R,carbon,[0,0,0],[s*.068,.017,0],.015,.016);
     k.updates.push(({t,wet})=>blade.node.rotation.z=s*1.363*clamp((wet-.238)*1.421)*Math.max(0,sin(t*4.29))**2);
   }
 }
 if(truck||type==='auto'||type==='cage'){
   const h=truck?.629:.43,z=truck?-1.043:-.767;
   m.box(L,carbon,[0,h+.096,z],[2.354,.151,.123],.044);
   m.box(M,trim,[0,h+.024,z+.046],[2.084,.009,.023],.004);
   if(!truck&&type!=='cage'){
     m.rod(M,satin,[.283,h+.061,z],[.287,h-.084,z+.063],.011,.018);
     m.box(R,ink,[.287,h-.074,z+.075],[.286,.082,.042],.017,[.098,-.193,0]);
     m.box(M,0x5a7780,[.285,h-.074,z+.091],[.262,.062,.026],.009,[.098,-.193,0]);
     m.box(G,0xbadff7,[.283,h-.07,z+.109],[.247,.042,.007],.003,[.098,-.193,0]);
   }
 }else if(air){
   m.path(steel?M:R,trim,samples(32,u=>[(2*u-1)*.556,.799-.113*(2*u-1)**2,-.993]),radius,42,9);
 }
}
// Wide side consoles angle around the screen without covering its corners.
// The bars, breaker rows, radio knobs and instrument needles are real geometry.
export function panel(k,kind,labels,extra={}){
 const {body:m,accent,trim}=k;
 const wood=kind==='wood',civil=kind==='liner',race=kind==='fast',soft=kind==='cream';
 const mat=wood?W:race?C:soft?L:P;
 const casing=wood?0x744226:civil?0x506277:soft?ivory:race?0x414f62:0x303b46;
 display(k);
 m.box(R,carbon,[0,-.432,-.966],[2.388,.513,.286],.057);
 m.box(mat,casing,[0,-.346,-.907],[2.277,.339,.211],.047);
 m.box(L,soft?0xa47553:wood?tan:carbon,[0,-.187,-.922],[2.172,.072,.251],.032);
 m.box(M,trim,[0,-.431,-.811],[2.202,.017,.032],.006);
 for(const s of S){
   const x=.644*s;
   m.box(M,trim,[x,-.323,-.797],[.414,.217,.04],.014);
   m.box(mat,wood?0x9a582d:civil?0x41546b:carbon,[x,-.324,-.781],[.405,.203,.029],.011);
   for(const sx of S)for(const sy of S)m.screw(x+.191*sx,-.32+.089*sy,-.763,.005);
   if(extra.vents&&s>0)vents(m,.544,-.284,-.755,.136,.062);
   else gauge(k,s*.532,-.297,-.748,.061,s<0?0:1,trim);
   if(wood||civil)gauge(k,.709*s,-.297,-.749,.053,s<0?3:2,trim);
   else{
     dial(m,.704*s,-.302,-.755,.032,trim);
     m.text(s>0?'MODE':'TRIM',.704*s,-.249,-.758,.078);
     for(let i=0;i<3;i++)m.disc(B,[green,gold,red][i],.784*s,-.26-.033*i,-.758,.008,.012,8);
   }
   switchRow(m,s*.619-.076,-.399,-.758,labels[s>0?1:0],wood?0:1,.081);
   m.box(P,accent,[s*.932,-.404,-.853],[.027,.307,.152],.012);
   if(!wood){
     m.box(M,satin,[s*.785,-.463,-.721],[.811,.112,.36],.032,[.11,0,.032*s]);
     for(let j=0;j<9;j++)m.box(j%4===0?P:R,j%4===0?accent:ink,[s*(.437+j*.045),-.419,-.583],[.033,.017,.043],.004);
   }
 }
}
