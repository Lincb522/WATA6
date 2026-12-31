import * as T from 'three';
import {clamp,PI,tau,cos,sin} from './model.js';
import {fleet} from './routes.js';
import {phaseInfo} from './flightOps.js';
import {returnPanel,returnButtons} from './returnPanel.js';
import {deckReadout} from './deckOps.js';

const white='#e9fff8',gold='#ffbd60',dim='#9cb6be',red='#fa5a37';
const air=d=>['alps','orbit'].includes(d.region);
const gravity=9.81;
export function buttons(d){
 if(d.returnFlight?.type==='chute')return returnButtons(d.returnFlight,phaseInfo(d)?.[2]??'操作');
 const bike=d.id==='bike',p=d.deck;
 if(d.aircraft&&!d.airReturn&&!d.runway)return [
   ['背光','light'],['平飞','hold',!d.crew&&d.trim===1],
   [d.flapSetting===1?'襟翼 T/O':d.flapSetting===2?'襟翼 LDG':'襟翼','airDevice',!!d.flapSetting],
   [d.grounded?'接地':d.gearDown>.5?'收轮':'放轮','airGear',d.gearDown>.5],['外景','outside']
 ];
 let middle=bike?[[d.air?'骑行':'滑翔','fly',d.air],['车铃','horn']]:
   [[air(d)?'平飞':'巡航','hold',air(d)?d.trim===1:d.hold],
    [air(d)?d.trim>1?'高速':d.trim<1?'低速':'标准':d.desiredReverse?'倒车':'前进','gear',air(d)?d.trim!==1:d.desiredReverse]];
 if(d.id==='sub'&&!d.challenge){
   return [['探照灯','lamp',d.searchlight],['上浮','ascend',!d.targetDepth],['定深','level'],[d.depth<.5&&d.targetDepth<.5?'下潜':'声呐','skill',d.action>0],['外景','outside']];
 }
 if(p)middle=[['舰桥','bridge'],p.jet&&p.phase==='approach'?[p.armed?'收钩':'放钩','hook',p.armed]:
     ['climb','patrol','missed','hover'].includes(p.phase)?[p.phase==='hover'?'垂降':'返舰','land']:['暂停','pause']];
 if(d.runway||d.launch||d.orbital&&!d.job||d.airReturn||d.returnFlight)middle=[['暂停','pause'],['鸣笛','horn']];
 if(bike&&!d.air)middle=[['定速','hold',!d.coasting],['车铃','horn']];
 if(bike&&d.world)return [['背光','light'],['定速','hold',d.hold],['车铃','horn'],['站姿冲刺','skill',d.action>0],['外景','outside']]
 const action=p?deckReadout(d)[2]:d.runway||d.launch||d.orbital&&!d.job||d.returnFlight||d.airReturn?phaseInfo(d)[2]:bike?d.air?(d.power?'滑翔':'加速'):(d.wings?'落地':'滑翔'):fleet[d.id].skill;
 return [['背光','light'],...middle,[action,'skill',d.action>0],['外景','outside']];
}
export function panel(){
 const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:false});
 c.width=1800;c.height=588;g.scale(1.5,1.5);
 const texture=new T.CanvasTexture(c);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const screen=new T.Mesh(new T.PlaneGeometry(.781,.255),new T.MeshBasicMaterial({map:texture,fog:false,toneMapped:false}));
 screen.position.set(0,-.286,-.779);screen.name='Flight and vehicle instruments';
 function rect(x,y,w,h,col,r=0){g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function line(x,y,u,v,col=white,k=2){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=k;g.stroke();
 }
 function type(v,x,y,size,col=white,bold=600,max=430){
   g.font=bold+' '+size+'px "Helvetica Neue",Arial,"PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(v,x,y,max);
 }
 function arc(x,y,r,a,b,col,w){
   g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(x,y,r,a,b);g.stroke();
 }
 function dial(x,value,label,max,lit,dec){
   const fraction=clamp(value/max),a=.748*PI,s=1.504*PI;
   g.save();g.translate(x,154);
   const sheen=g.createRadialGradient(-33,-40,0,0,0,140);
   sheen.addColorStop(0,'#233441');sheen.addColorStop(.77,'#0c151b');sheen.addColorStop(1,'#04080a');
   g.fillStyle=sheen;g.beginPath();g.arc(0,0,142,0,tau);g.fill();
   arc(0,0,141,0,tau,'#45535b',4);arc(0,0,136,a,a+s,'#2e4245',6);
   arc(0,0,136,a,a+s*fraction,lit,6);
   for(let j=0;j<=50;j++){
     const t=a+s*j/50,big=j%5===0,hot=j>43;
     const k=big?105:119;
     line(k*cos(t),k*sin(t),128*cos(t),128*sin(t),hot?red:big?white:dim,big?4:2);
     if(j%10===0)type(Math.round(max*(j/50)),88*cos(t),88*sin(t),21,hot?red:white,600);
   }
   const t=a+fraction*s;
   line(-16*cos(t),-16*sin(t),118*cos(t),118*sin(t),'#ff662e',6);
   arc(0,0,10,0,tau,'#cfac79',10);
   rect(-70,24,140,58,'#071216',9);
   type(value.toFixed(dec),0,54,49,lit,700,132);
   type(label,0,109,22,white,600,135);
   g.restore();
 }
 function horizon(pitch,roll,accent){
   g.save();g.translate(600,152);g.beginPath();g.arc(0,0,137,0,tau);g.clip();
   g.rotate(-roll);g.translate(0,Math.max(-121,Math.min(121,pitch*318)));
   rect(-320,-320,640,320,'#175978');rect(-320,0,640,320,'#73432e');
   line(-230,0,230,0,white,4);
   for(let i=-6;i<7;i++)if(i){
     const h=i*28,n=i%2===0?51:22;
     line(-n,h,n,h,white,2);
     if(n===51)type(-i*5,78,h,16,white,600);
   }
   g.restore();arc(600,152,138,0,tau,'#80969b',4);
   for(let j=-4;j<=4;j++){
     const a=j*PI/12;line(600+121*sin(a),152-121*cos(a),600+135*sin(a),152-135*cos(a),white,3);
   }
   line(521,152,570,152,gold,7);line(630,152,679,152,gold,7);
   line(570,152,600,163,gold,6);line(600,163,630,152,gold,6);
   rect(557,189,86,36,'#04151f',6);type(Math.round(pitch*180/PI)+'°',600,208,26,accent);
 }
 // The touch zones stay fixed across the fleet, but the indication depends
 // on the vehicle. Tape values follow the same unit selector as the gauges.
 function tape(x,value,unit,hue,step=10,dec=0){
   rect(x-129,14,258,276,'#0b1b20',9);
   const side=x<600?1:-1;
   const base=Math.round(value/step);
   for(let i=-8;i<=8;i++){
     const n=base+i,y=154-(n-value/step)*17;
     if(n<0||y<22||y>273)continue;
     const major=n%3===0;
     line(x+114*side,y,x+(major?74:92)*side,y,major?hue:dim,major?4:2);
     if(major)type((n*step).toFixed(dec),x+29*side,y,23,white,500,77);
   }
   rect(x-115,109,230,83,hue,6);
   rect(x-110,113,220,75,'#031117',4);
   type(value.toFixed(dec),x,151,53,hue,700,205);
   type(unit,x-62*side,247,23,hue,700,100);
   line(x+120*side,23,x+120*side,279,hue,2);
 }
 function racing(x,value,unit,limit,hue,dec){
   g.save();g.translate(x,151);
   for(let i=0;i<27;i++){
     const a=PI*(.77+i*.054);
     arc(0,0,117,a,a+.13,i>26*value/limit?'#27323a':i>22?red:hue,21);
   }
   type(value.toFixed(dec),0,3,65,white,800,168);
   type(unit,0,64,23,hue,750,164);
   g.restore();
 }
 function compass(heading){
   g.save();g.translate(600,147);
   arc(0,0,127,0,tau,'#2f6477',4);
   for(let i=0;i<72;i++){
     const a=(i*5-heading)*PI/180,major=i%9===0;
     line(124*sin(a),-124*cos(a),(major?103:114)*sin(a),-(major?103:114)*cos(a),major?white:dim,major?4:2);
     if(i%18===0)type('NESW'[i/18],87*sin(a),-87*cos(a),24,i?white:red);
   }
   line(0,-104,0,-131,gold,6);
   type(String(heading).padStart(3,'0')+'°',0,3,47,white,700,131);
   g.restore();
 }
 const capsule=returnPanel(g,{rect,line,type,arc});
 let last='',slots,rightKey='lever';
 function controls(d,s,accent){
   slots=buttons(d);
   for(const [i,[name,key,on]] of slots.entries()){
     const x=i*240+6,lit=s.pressed===key||on||i===0&&s.light;
     rect(x,307,228,77,lit?'#235052':'#1f2c35',8);
     rect(x+12,307,204,4,lit?accent:'#50636b',2);
     type(name,x+114,349,34,lit?accent:i===3?gold:white,600,204);
   }
   screen.material.color.setScalar(s.light?1:.49);
   texture.needsUpdate=true;
 }

 function update(d,s,pitch,roll,yaw){
   const r=d.returnFlight?.type==='chute'?d.returnFlight:null;
   const stamp=[d.id,d.aircraft?.code,d.aircraft?.passengers,d.crew,r?.phase,r?.manual,r?.entryWarning,r?.moduleCut,r?.ignited,Math.floor(d.t*30),s.mode,s.light,s.unit,d.gear,d.trim,d.hold,d.reverse,d.desiredReverse,d.phase,d.deck?.armed,d.deck?.phase,d.deck?.clock===0,d.coasting,d.wings,d.air,d.power,d.launch?.armed,d.runway?.phase,d.searchlight,d.targetDepth,s.pressed].join('/');
   if(last===stamp)return;last=stamp;
   rightKey=r&&(r.entered||r.moduleCut!=null)?'mode':'lever';
   if(r){capsule(r,s);controls(d,s,'#71eeff');return}
   const bike=d.id==='bike',sea=d.region==='reef',flight=air(d),p=d.physics||{},deck=d.deck;
   const tactical=['f35','j35','jet','flyingwing','canard','interceptor'].includes(d.id);
   const space=d.region==='orbit',moon=d.region==='moon';
   const rotor=['heli','rescue','autogyro','tiltrotor'].includes(d.id);
   const sport=['roadster','formula','kart','buggy','rally','superbike','quad','muscle'].includes(d.id);
   const heritage=['chopper','sidecar','vintage','vespa','bike','plane','biplane','tug','trawler','sail','paddle','clipper'].includes(d.id);
   const electric=['solar','moonbuggy','rover','crawler','drill','hopper'].includes(d.id);
   const sail=['clipper','sail','kayak','catamaran','trimaran'].includes(d.id);
   const accent=tactical?'#9affe2':sport?'#ff905b':heritage?'#ffda9f':sea?'#52e7fc':space||moon?'#91deff':flight?'#73fdd5':gold;
   const grad=g.createLinearGradient(0,0,0,392);
   grad.addColorStop(0,heritage?'#483525':sport?'#451623':tactical?'#0e3c32':sea?'#0c344a':'#20323d');
   grad.addColorStop(.35,'#0a151b');grad.addColorStop(1,'#060e10');
   rect(0,0,1200,392,grad);
   const liner=d.aircraft;
   const unit=s.unit??(sea||liner?1:0),speed=Math.abs(d.launch?.displaySpeed??d.returnFlight?.displaySpeed??d.orbital?.displaySpeed??d.speed??d.velocity??0),mult=[3.6,1.943844,2.236936][unit],max=Math.ceil(Math.max(speed,d.p?.top||12.25)*mult/50)*50;
   const velocity=['KM/H','KNOTS','MPH'][unit];
   const rpm=bike?d.cadence??speed/.96*60/tau:(d.rpm||0)*(d.p?.redline||6000);
   const rpmMax=Math.ceil((d.p?.redline||6000)/1000);
   const thrust=100*(d.throttle||0);
   const tapeMode=tactical||space||moon||d.id==='airliner'||d.id==='cargojet';
   if(tapeMode)tape(161,speed*mult,velocity,accent,max>800?50:max<120?2:10);
   else if(sport)racing(161,speed*mult,velocity,max,accent,0);
   else dial(161,speed*mult,velocity,max,accent,max<=100?1:0);
   if(liner){
     // Type-specific departure card and engine indications. Use the
     // effective rotation speed from the flight model, including payload.
     const vr=d.crew?liner.vRotate:d.rotationSpeed||liner.vRotate;
     const rotate=d.grounded&&speed>=vr-.1,eng=clamp(d.engineSpeed??d.throttle??0);
     rect(18,15,265,72,'#051821',5);
     type(liner.code,150,50,42,white,740,240);
     rect(18,206,265,81,'#051821',5);
     type((rotate?'抬轮  ':'VR  ')+Math.round(vr*mult)+' '+['KM/H','KT','MPH'][unit],150,246,31,rotate?gold:accent,740,250);
     rect(904,15,279,274,'#091a24',6);
     type((liner.style==='prop'?'NP':'N1')+'   × '+liner.engines,969,51,27,white);
     type((21+eng*79).toFixed(1)+'%',1104,51,34,accent);
     rect(923,82,238,9,'#28404d',2);rect(923,82,238*(.21+.79*eng),9,accent,2);
     type('PAX',966,134,27,dim);
     type((liner.passengers??0)+' / '+liner.seats,1096,134,31,white,650,143);
     type('FLAP',966,194,27,dim);
     type((d.flaps??0)>.76?'LDG':(d.flaps??0)>.1?'T/O':'UP',1096,194,31,gold);
     rect(924,228,236,45,'#153341',4);
     type(d.stall?'失速':d.crew?'机组自动':'机长手动',1042,252,28,d.stall?red:accent);
   }else if(tapeMode)tape(1039,thrust,space?'THR %':'PWR %',accent,5);
   else if(sport)racing(1039,rpm/1000,'RPM × 1000',rpmMax,accent,1);
   else if(flight||electric||sail)dial(1039,thrust,d.id==='balloon'?'HEAT %':sail?'EFFORT %':'PWR %',100,accent,0);
   else if(bike)dial(1039,rpm,'RPM',150,gold,0);
   else dial(1039,rpm/1000,'×1000 RPM',rpmMax,gold,1);
   const alt=deck?.lift??d.runway?.height??d.launch?.height??d.returnFlight?.height??d.orbital?.height??d.airReturn?.height??(d.alt||0)+(d.region==='alps'?53:d.region==='orbit'?200000:0);
   const hdg=(Math.round(90-(d.orbital?.axisHeading??d.returnFlight?.heading??yaw)*180/PI)+360)%360;
   const tab=(x,y,label,value,color=accent,w=167)=>{
     type(label,x,y,22,dim,600,w);type(value,x,y+41,39,color,650,w);
   };
   if(!s.mode&&d.id==='sub'&&!d.challenge){
     const sweep=d.t*1.51,fade=d.action||0,life=d.sightings||[];
     g.save();g.translate(598,148);
     for(const r of [41,86,129])arc(0,0,r,0,tau,'#246860',2);
     for(let i=0;i<12;i++)line(0,0,129*cos(tau*i/12),129*sin(tau*i/12),'#224849',1);
     for(let j=0;j<22;j++){
       g.globalAlpha=(22-j)*.018;
       line(0,0,129*cos(sweep-j*.036),129*sin(sweep-j*.036),'#51f7c3',4);
     }
     g.globalAlpha=1;
     for(const f of life){
       if(f.dist>80||f.dx==null)continue;
       const x=f.dz*1.61,y=-f.dx*1.61;
       arc(x,y,4.6,0,tau,f.dy>5?gold:'#77ffd6',5);
       if(fade)arc(x,y,8+fade*6,0,tau,'#92fddd',2);
     }
     type('▲',0,0,21,white);
     if(fade)arc(0,0,129*((d.t*1.08)%1),0,tau,accent,2);
     g.restore();
     tab(388,56,'深度  M',d.depth.toFixed(1),accent,141);
     tab(388,178,'目标  M',Math.round(d.targetDepth),gold,135);
     tab(806,56,'下潜  M/S',(-d.vertical||0).toFixed(1),white,135);
     tab(806,178,'海床  M',Math.round(268-d.depth),accent,137);
     type(life.length?life[0].name+'  '+Math.round(life[0].dist)+' m':'声呐   80 m',600,283,24,accent);
   }else if(!s.mode&&space){
     const liftoff=d.launch;
     const stage=d.id==='shuttle'?['SRB + SSME','SSME','MECO','OMS'][liftoff?.stage]:d.id==='starship'?['SUPER HEAVY','HOT STAGE','SHIP','COAST'][liftoff?.stage]:['CZ-2F + 4','CORE I','CORE II','SHENZHOU'][liftoff?.stage]
     const phase=d.returnFlight?d.returnFlight.phase.toUpperCase():liftoff?(liftoff.time<0?'COUNTDOWN':stage):fleet[d.id].name;
     type(phase,600,32,28,accent,700,450);
     if(liftoff){
       type((liftoff.time<0?'T − ':'T + ')+Math.abs(liftoff.elapsed).toFixed(1),600,101,47,white);
       for(let j=0;j<3;j++){
         const x=343+174*j;
         const done=j<liftoff.stage;
         rect(x,144,161,32,done?'#344752':j===liftoff.stage?accent:'#2a736d',4);
         type(done?(d.id==='shuttle'&&j===1?'MECO':d.id==='starship'?['IGN','SEP','SECO'][j]:'SEP'):String(j+1),x+80,160,20,done?white:'#091623',750);
       }
     }else if(d.orbital&&!d.job){
       const orb=d.orbital
       type('Ap '+(orb.apoapsis/1000).toFixed(1)+'   Pe '+(orb.periapsis/1000).toFixed(1)+' KM',600,96,32,white)
       type('INC '+(orb.inclination*180/PI).toFixed(2)+'°    ΔV '+Math.round(orb.dv)+' M/S',600,160,26,accent)
     }else{
       type(d.returnFlight?'ALT '+Math.round(alt)+' M':String(hdg).padStart(3,'0')+'°',600,105,d.returnFlight?46:65,white);
       type('PITCH   '+Math.round(pitch*180/PI)+'°      BANK   '+Math.round(roll*180/PI)+'°',600,166,24,accent);
     }
     tab(461,213,liftoff?'ALT M':'V/S M/S',liftoff?Math.round(alt):(d.vertical||0).toFixed(1),white,197);
     tab(743,213,'LOAD G',(liftoff||d.returnFlight||d.orbital?p.load??1:0).toFixed(2),gold,171);
   }else if(!s.mode&&sea){
     compass(hdg);
     tab(386,48,'HEEL',(roll*180/PI).toFixed(1)+'°',white,114);
     tab(814,48,'RUDDER',Math.round((d.steer||0)*100)+'%',accent,111);
     tab(386,187,'LOG KM',(Math.abs(d.travel||0)/1000).toFixed(1),accent,119);
     tab(814,187,'DRIVE',d.reverse?'REV':'FWD',d.reverse?red:white,110);
     type(fleet[d.id].name,600,288,20,accent,540,308);
   }else if(!s.mode&&moon){
     type(fleet[d.id].name,600,42,28,accent);
     type(d.reverse?'REV':'FWD',600,128,66,d.reverse?red:white,700);
     tab(445,205,'PITCH',Math.round(pitch*180/PI)+'°',white);
     tab(750,205,'TRACK KM',(Math.abs(d.travel||0)/1000).toFixed(1),accent);
   }else if(!s.mode&&flight){
     horizon(pitch,roll,accent);
     tab(389,45,'ALT   M',alt.toFixed(alt<100?1:0),accent,129);
     tab(389,184,'V/S   M/S',(d.vertical||0).toFixed(1),white,130);
     tab(811,45,deck?'DECK   M':'HDG',deck?Math.round(deck.x):String(hdg).padStart(3,'0')+'°',white,132);
     if(!deck&&(rotor||d.id==='balloon'||d.id==='blimp'||d.id==='glider'))tab(811,184,'BANK',Math.round(roll*180/PI)+'°',gold,135);
     else tab(811,184,deck?.jet?'HOOK':deck?'FAN':'GEAR',deck?.jet?(deck.armed?'DN':'UP'):deck?Math.round(deck.fan*100)+'%':d.gearDown>.5?'DN':'UP',gold,135);
   }else if(s.mode===2&&liner){
     type(liner.name,600,44,35,accent,720,535);
     tab(459,96,'翼展  M',liner.span.toFixed(1),white,185);
     tab(731,96,'机身长度  M',liner.length.toFixed(1),white,185);
     tab(459,202,'载客率',Math.round(100*(liner.passengers??0)/liner.seats)+'%',gold);
     tab(731,202,'推力',Math.round(thrust)+'%');
   }else if(s.mode===2){
     type('INERTIAL    /    3 AXIS',600,39,26,accent);
     for(const [i,v] of [p.ax,p.ay,p.az].entries()){
       const y=99+i*60;
       type(['X','Y','Z'][i],360,y,27,dim);
       rect(395,y-7,294,14,'#31414b',6);
       const end=144*Math.tanh((v||0)/gravity);
       rect(542+Math.min(0,end),y-7,Math.abs(end),14,i===0?gold:accent,4);
       line(542,y-18,542,y+18,white,3);
       type(((v||0)/gravity).toFixed(2)+' g',788,y,32,white);
     }
     type('LOAD   '+(p.load??1).toFixed(2)+' g      •      '+Math.round(p.mass||0)+' kg',600,273,23,dim);
   }else if(s.mode===1){
     type('NAV    /    '+(bike?'海岸公路':liner?.code??fleet[d.id].name),600,37,25,accent);
     const gate=d.challenge?.points[d.challenge.at],dx=gate?gate.lane-d.lane:-(d.lane||d.z||0);
     for(let k=-6;k<=6;k++){
       const x=600+k*41;
       line(x,79,x,79+(k%3===0?28:13),k===0?gold:white,k===0?6:3);
       if(k%3===0)type(String((hdg+k*5+360)%360).padStart(3,'0'),x,133,24,white);
     }
     tab(466,190,gate?'航标距离':deck?'甲板位置':'行程',Math.round(gate?gate.dist-d.travel:deck?deck.x:Math.abs(d.travel))+' m',white,245);
     tab(729,190,gate?'航标方位':'横向偏移',Math.abs(dx)<.05?'◎':(dx<0?'← ':'→ ')+Math.abs(dx).toFixed(1)+' m',gold,232);
   }else{
     type((bike?'RIVIERA  /  PELOTON':fleet[d.id].name),600,41,28,accent);
     const gear=bike?(d.reverse?'R':d.air?'AIR':'VÉLO'):d.reverse?'R':'D'+d.gear;
     type(gear,600,139,100,d.reverse?red:white,650,236);
     tab(391,94,bike?'PEDAL':'PWR',Math.round((d.throttle||0)*100)+'%',accent,136);
     tab(806,94,'BRAKE',Math.round(100*(d.brake||0))+'%',gold,143);
     rect(354,212,492,6,'#314453',3);rect(354,212,492*clamp(d.throttle||0),6,accent,3);
     type((bike?!d.coasting:d.hold)?'CRUISE':'MANUAL',465,258,25,white);
     type((Math.abs(d.travel)/1000).toFixed(2)+' km',737,258,28,accent);
   }
   controls(d,s,accent);
 }
 function hit(x,y){
   if(y> .77)return slots?.[Math.min(4,Math.floor(x*5))]?.[1];
   return x<.265?'unit':x>.735?rightKey:'mode';
 }
 return {screen,update,hit};
}

// Independent collimator on the combiner glass. The two diamonds show
// lateral alignment and glide slope in deck operations.
export function combiner(){
 const c=document.createElement('canvas');c.width=768;c.height=468;
 const g=c.getContext('2d'),tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
 const glass=new T.Mesh(new T.PlaneGeometry(.322,.196),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
 glass.name='Flight guidance';glass.position.set(0,-.019,-.93);glass.renderOrder=18;
 let stamp;
 function draw(d,s){
   const shown=d.returnFlight?.type!=='chute'&&['j35','f35','jet','flyingwing','saucer','interceptor','hopper'].includes(d.id);
   glass.visible=shown;
   if(!shown)return;
   const now=[d.id,s.quiet,s.unit,Math.round(20*d.t),d.deck?.phase,d.deck?.armed].join('|');
   if(stamp===now)return;stamp=now;
   g.clearRect(0,0,768,468);
   if(!s.quiet){
     const p=d.deck,lift=p?.lift??d.runway?.height??d.airReturn?.height??d.launch?.height??d.returnFlight?.height??d.orbital?.height??((d.alt||0)+(d.region==='alps'?53:d.region==='orbit'?200000:0));
     const speed=Math.round(Math.abs(d.launch?.displaySpeed??d.returnFlight?.displaySpeed??d.orbital?.displaySpeed??d.speed)*[3.6,1.943844,2.236936][s.unit||0]);
     g.lineJoin='round';g.strokeStyle='#09292b';g.lineWidth=8;g.textAlign='center';g.textBaseline='middle';
     function read(v,x,y,size=45,col='#8affdc'){
       g.font='700 '+size+'px Menlo,monospace';
       g.strokeText(v,x,y);g.fillStyle=col;g.fillText(v,x,y);
     }
     read(String(speed).padStart(3,'0'),121,85);read(Math.round(lift)+'M',643,85);
     read(['KM/H','KT','MPH'][s.unit||0],121,38,28);read('ALT',643,38,28);
     const vv=d.vertical||0;
     read((vv>=0?'+':'')+vv.toFixed(1),641,317,37);
     if(p){
       read(p.jet?p.armed?'HOOK':'UP':'VTOL',126,317,34,p.jet&&!p.armed?'#ffce6b':'#86ffd6');
       if(['approach','sink','hover'].includes(p.phase)){
         const z=384-240*Math.tanh(d.lane*.2);
         const goal=p.jet?Math.max(0,(36-p.x)*.1):p.phase==='sink'?0:p.setpoint||15;
         const y=168+113*Math.tanh((lift-goal)*.3);
         read('◇',z,353,60,'#fecc66');read('◇',480,y,56,'#fecc66');
         read('│',384,398,30);
       }
     }else read(d.gearDown>.5?'GEAR':'FLY',124,318,34);
   }
   tex.needsUpdate=true;
 }
 return {glass,draw};
}
