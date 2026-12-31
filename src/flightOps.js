// Mission phases keep their own local clock. Positions remain in the same world
// coordinates as the normal route so the transition to cruise needs no camera cut.
import {mix,sin,cos,clamp,PI,smooth} from './model.js';
import {contact,parked,airProfile} from './airLandings.js'
import {clearMotor,physicalProfile} from './dynamics.js';
import {startLaunch,missionTick,missionInfo,missionState,missionCommand} from './orbitalFlight.js'
import {clearPadBuildings} from './padClearance.js'
import {launchConfig} from './launchGuidance.js'
export const canLaunch=id=>Object.hasOwn(launchConfig,id);
const limit=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const landingSpot=100;
export function prepare(d,mode,cruise){
 clearMotor(d);d.touchdown=null;
 d.vtol=d.vertical=d.accel=d.gForce=0;
 d.travel=0;d.lane=d.alt=d.climb=d.drift=d.turn=d.steer=d.bank=d.speed=d.throttle=d.brake=0;
 d.trigger=-20;d.action=0;d.watch=d.manual=false;d.view=0;d.approach=0;
 d.az=d.target[0]=.47;d.el=d.target[1]=.12;d.zoom=d.target[2]=1;d.trim=1;
 if(mode==='launch'){
   if(d.id!=='shuttle')d.az=d.target[0]=d.id==='starship'?-.19:.18
   if(d.id==='rocket')d.el=d.target[1]=.28
   d.start=0;startLaunch(d);
   return;
 }
 const fan=d.id==='f35',vertical=fan||['heli','rescue','balloon','blimp','tiltrotor'].includes(d.id);
 const approach=mode==='landing',v=fan?Math.min(27,cruise*.68):vertical?Math.min(15,cruise):Math.max(15,cruise*.68);
 d.start=approach?(vertical?-64:-218):fan?landingSpot:32;
 d.runway={approachProfile:airProfile(d),phase:approach?'approach':'ready',height:approach?31:0,clock:0,offset:0,gear:1,
   vertical,fan,v,rotation:vertical?0:Math.max(9,cruise*.62),auto:false,pitch:0};
 d.physics={mass:physicalProfile(d.id)[0],ax:0,ay:0,az:0,contacts:approach?0:3,impact:0,
   compression:[0,0,0,0],impulse:0,load:1,roll:0,pitch:0,heave:d.runway.height,vx:approach?v:0,vy:0,vz:0};
 if(approach){
   d.speed=v;d.view=1;d.az=d.target[0]=-1.57;d.el=d.target[1]=.24;
 }
}
function phase(p,name){p.phase=name;p.clock=0}
function spool(d,p,auto){
 d.touchdown=null
 if(p.phase==='parked'&&!p.fan){d.start=32;d.travel=d.lane=0}
 p.auto=auto;p.fullBrake=false;phase(p,'roll');
}
export function command(d){
 const p=d.runway;
 if(missionState(d))return missionCommand(d,'action')
 if(!p)return;
 if(['ready','parked'].includes(p.phase)){
    spool(d,p,true);return p.fan?'升力风扇启动':p.vertical?'松刹 · 提升总距':'松刹 · 起飞推力';
 }
 if(p.phase==='approach'){phase(p,'missed');return '复飞 · 正推力爬升'}
 if(p.phase==='roll'){
   p.auto=true;
   if(p.fan)return '喷口转向 · 垂直起飞';
   return d.speed<p.rotation?'保持加速 · 到达抬轮速度后离地':'抬轮';
 }
 if(p.phase==='rollout'){p.fullBrake=true;return p.fan?'接地 · 降低推力':'刹车'}
}
import {airReturnInfo} from './airReturn.js'
export function phaseInfo(d){
 if(missionState(d))return missionInfo(d)
 if(d.airReturn)return airReturnInfo(d)
 const p=d.runway;
 if(!p)return;
 const h=p.height.toFixed(1)+' m',run=Math.round(608-d.start-d.travel);
 if(p.fan){
   const axis=Math.abs(d.lane)<1?'对准中心':(d.lane>0?'← ':'→ ')+Math.abs(d.lane).toFixed(1)+' m';
   switch(p.phase){
     case 'ready':return ['云岭机场 · 垂直起降点','↑ 或空格起飞 · ↓ 取消','垂直起飞'];
     case 'roll':return ['升力风扇启动','喷口 '+Math.round(90*d.vtol)+'° · 推力 '+Math.round(100*d.throttle)+'%','垂直起飞'];
     case 'climb':return [d.vtol>.98?'垂直爬升   '+h:'转入平飞   '+h,'喷口 '+Math.round(90*d.vtol)+'° · ↑ ↓ 升降','爬升中'];
     case 'approach':return [(p.sinking?'垂直降落':p.hover?'定点悬停':'减速进近')+'   '+h,axis+'  ·  ↑ ↓ 调整下降','复飞'];
     case 'rollout':return ['垂直接地','起落架承重 · 风扇减速','收起喷口'];
     case 'parked':return ['停稳 · 垂直起降点','升力风扇已关闭','再次起飞'];
   }
 }
 switch(p.phase){
   case 'ready':return ['云岭机场  ·  09','↑ 或空格起飞  ·  ↓ 刹车','开始起飞'];
   case 'roll':return ['滑跑   '+Math.max(0,run)+' m',p.vertical?'垂直起飞':d.speed>=p.rotation?'↑ 抬轮':'抬轮速度  '+Math.ceil(p.rotation*3.6)+' km/h','辅助起飞'];
   case 'missed':return ['复飞   '+h,'爬升后可再次进近','爬升中'];
   case 'climb':return ['离地   '+h,p.gear>.1?'爬升 · 收起起落架':'爬升至巡航高度','爬升中'];
   case 'approach':{
     const dev=Math.abs(d.lane);
     const axis=dev<1.6?'对准中线':(d.lane>0?'←':'→')+' 修正 '+dev.toFixed(1)+' m';
     return ['跑道 09   '+h,axis+'  ·  ↑ ↓ 修正下滑','复飞'];
   }
   case 'rollout':return ['接地   '+Math.max(0,run)+' m','减速滑跑 · ↓ 加强制动','全力制动'];
   case 'parked':return ['停稳  ·  09','停靠完成，可再次起飞','再次起飞'];
 }
}
// Keep the existing runway phases so replay and the landing gear have the same
// contact boundaries. Height is above the wheel contact plane in metres.
function verticalJet(d,p,h,cruise,up,power,lever,brake){
 const damp=k=>1-Math.exp(-k*h),s=p.phase,t=p.clock;
 const flying=s==='climb'||s==='missed',land=s==='approach';
 const authority=smooth(.1,3,p.height)*(land||flying?1:0);
 d.drift=mix(d.drift,(d.steer*(land?6.2:5)-(!d.steer&&land?.64*d.lane:0))*authority,damp(4.6));
 d.lane=limit(d.lane+d.drift*h,-23,23);
 d.turn=d.drift/6.2;
 d.bank=mix(d.bank,.154*d.turn*authority,damp(5.5));
 d.brake=0;
 if(s==='ready'||s==='parked'){
   d.brake=1;d.throttle=d.speed=d.vertical=0;
   d.vtol=Math.max(0,d.vtol-.82*h);
   if((up>.14||power||lever>.12)&&!brake)spool(d,p,up>.14);
 }else if(s==='roll'){
   const stop=up<-.12||brake>.12;
   const target=stop?0:(power||p.auto||up>.14)?1:lever;
   d.brake=1;d.speed=0;
   d.throttle=mix(d.throttle,target,damp(4.2));
   d.vtol=limit(smooth(.03,1.32,t),d.vtol-1.6*h,d.vtol+1.23*h);
   if(target<=.09){
     d.brake=1;p.auto=false;phase(p,'ready');
   }else if(t>=1.34&&d.throttle>.72){
     phase(p,'climb');p.auto=false;d.vtol=1;
   }
 }else if(flying){
   // Rotate the nozzle only after clearing the field. A go-around with the
   // fan stowed keeps its forward momentum and needs no conversion to hover.
   const blend=smooth(12,32,p.height);
   d.vtol=Math.min(d.vtol,1-blend);
   d.throttle=mix(d.throttle,1,damp(3.6));
   d.speed=mix(d.speed,cruise*(1-d.vtol),damp(1.5));
   d.vertical=mix(d.vertical,7.45+3.41*up,damp(2.6));
   p.height=Math.min(53,p.height+Math.max(0,d.vertical)*h);
   p.gear=1-smooth(5,18,p.height)*smooth(.16,1.71,t);
   p.pitch=mix(p.pitch,.158*(1-d.vtol),damp(2.2))*(1-smooth(44,53,p.height));
   d.travel+=d.speed*h;
   if(p.height>=53){
     d.runway=null;d.vtol=d.alt=d.climb=d.vertical=0;d.trim=1;
   }
 }else if(land){
   // Integral of a smooth cubic braking curve. Arrival is exactly on the
   // reference point and at rest for every frame rate, with no final snap.
   const span=5.9,start=(landingSpot-d.start)/p.v-.5*span,end=start+span;
   const u=clamp((t-start)/span),prior=p.height;
   p.hover=t>=end;p.sinking=t>=end+1.34;
   d.speed=p.v*(1-smooth(0,1,u));
   d.travel=p.hover?landingSpot-d.start:p.v*(Math.min(t,start)+span*(u-u**3+.5*u**4));
   d.vtol=smooth(start-.76,end-.48,t);
   d.throttle=.43+.37*d.vtol-(p.sinking?.106:0);
   p.pitch=.093*sin(PI*u);
   if(!p.sinking){
     p.offset=limit(p.offset+h*(up*3.2-.68*p.offset),-4.48,5.67);
     p.height=31-20.64*smooth(0,end,t)+p.offset;
     d.vertical=(p.height-prior)/h;
   }else{
     const sink=limit(.66+.263*p.height-1.77*up,.28,3.6);
     d.vertical=mix(d.vertical,-sink,damp(4));
     p.height=Math.max(0,p.height+h*d.vertical);
   }
   if(power||lever>.91||(Math.abs(d.lane)>7.2&&(p.hover||p.height<4))){
     p.offset=0;phase(p,'missed');
   }else if(!p.height){
     d.speed=d.drift=d.vertical=d.turn=d.bank=0;
     p.offset=p.pitch=0;contact(d);phase(p,'rollout');
   }
 }else if(s==='rollout'){
   const end=p.fullBrake?1.06:1.81;
   d.speed=d.vertical=0;d.brake=1;
   d.vtol=1-smooth(.15,end,t);
   d.throttle=.694*(1-smooth(0,end-.24,t));
   if(t>=end){parked(d);phase(p,'parked');p.fullBrake=false}
 }
}

// Measure the change in momentum across the prescribed flight path. The
// contact impulse drives the same pilot springs used by the free-flight rig.
function senseRunway(d,p,h){
 const q=d.physics,blend=1-Math.exp(-10*h);
 const grounded=p.height===0,contact=grounded&&!q.contacts;
 const step=(p.height-q.heave)/h;
 const vy=grounded?0:p.fan?d.vertical:step;
 q.ax=mix(q.ax,(d.speed-q.vx)/h,blend);
 q.ay=mix(q.ay,limit((vy-q.vy)/h,-120,120),blend);
 q.az=mix(q.az,(d.drift-q.vz)/h,blend);
 if(contact){
   const rate=Math.max(-q.vy,p.fan?0:31*p.v/(landingSpot-d.start)*(p.vertical?.37:.9));
   q.impulse=q.mass*rate;
   q.impact=clamp(rate/3.8);
 }else{
   q.impulse*=Math.exp(-12*h);
   q.impact*=Math.exp(-6.81*h);
 }
 q.vx=d.speed;q.vy=vy;q.vz=d.drift;q.contacts=grounded?3:0;
 q.roll=d.bank;q.pitch=p.pitch;q.heave=p.height;q.load=limit(1+q.ay/9.81,-2,5);
 q.compression.fill(grounded?.015+.037*q.impact:0);
 d.accel=q.ax;d.climb=limit(vy/11,-1,1);
}
export function flightTick(d,dt,drive,cruise){
 if(!(dt>0))return;
 if(missionState(d))return missionTick(d,dt,drive);
 const a=drive.analog||{};
 const leftRight=(+drive.has('right')-+drive.has('left'))||drive.wheel||a.steer||0;
 const up=(+drive.has('faster')-+drive.has('slower'))||drive.pull||a.lift||0;
 const power=drive.has('gas')||a.thrust>.12,brake=a.brake||0;
 const lever=clamp(drive.lever??0);
 d.dt=dt;
 const n=Math.max(1,Math.ceil(dt*90)),h=dt/n,damp=x=>1-Math.exp(-x*h);
 for(let i=0;i<n;i++){
   d.t+=h;d.steer=mix(d.steer,leftRight,damp(5));
   const p=d.runway,x=d.start+d.travel;
   p.clock+=h;
   if(p.fan){
     verticalJet(d,p,h,cruise,up,power,lever,brake);
     d.rpm=mix(d.rpm,.12+.83*d.throttle,damp(3));
     if(!d.runway){clearMotor(d);break}
     senseRunway(d,p,h);
     continue;
   }
   const rising=p.phase==='climb'||p.phase==='missed';
   const land=p.phase==='approach',motor=p.phase==='roll';
   const runwaySpeed=clamp(d.speed/7);
   const slow=p.phase==='rollout',park=p.phase==='parked'||p.phase==='ready';
   const correction=land?Math.min(10,.37*p.v):rising?7:3.7;
   d.drift=mix(d.drift,d.steer*correction*runwaySpeed,damp(land?3.3:6));
   d.lane=limit(d.lane+h*d.drift,land||rising?-23:-12,land||rising?23:12);
   d.turn=d.drift/correction;
   d.bank=mix(d.bank,d.turn*(land||rising?.21:0)*smooth(1,8,p.height),damp(5));
   if(park){
     d.speed=0;d.brake=1;d.throttle=0;
     if(up>.14||power||lever>.12)spool(d,p,up>.14);
   }else if(motor){
     const stop=Math.max(0,-up,brake),push=power||p.auto||up>.1?1:lever;
     d.throttle=mix(d.throttle,stop?0:push,damp(3.5));d.brake=stop;
     const accel=Math.min(d.p.power,cruise*.24)*d.throttle-d.p.braking*stop*(1-d.wet*.26)-.28;
     d.speed=limit(d.speed+accel*h,0,cruise);
     const ready=p.vertical?p.clock>1.3&&push:d.speed>=p.rotation;
     if(ready&&(p.vertical||p.auto||up>.1||lever>.75||x>400)&&!stop){phase(p,'climb');p.auto=false}
     if(stop){p.auto=false;if(d.speed<.05)phase(p,'ready')}
     if(x>502&&p.phase==='roll'){phase(p,'rollout');p.fullBrake=true}
   }else if(rising){
     d.throttle=1;d.brake=0;
     d.speed=mix(d.speed,cruise,damp(p.vertical?.36:.61));
     d.vertical=mix(d.vertical,(p.vertical?6.7:9.3)+up*3.8,damp(2));
     p.height=Math.min(53,p.height+d.vertical*h);
     p.gear=1-smooth(5,18,p.height)*smooth(.16,1.71,p.clock);
     p.pitch=(p.vertical?.025:.215)*smooth(0,.98,p.clock)*(1-smooth(39,53,p.height));
     if(p.height>=53){
       d.runway=null;d.alt=0;d.climb=d.vertical=0;d.trim=1;
     }
   }else if(land){
     const progress=clamp(d.travel/(100-d.start));
     const setup=p.approachProfile
     const flare=smooth(1-(p.vertical?.34:setup.flare/(100-d.start)),1,progress)
     d.speed=p.v*(1-(p.vertical?.92-.019*setup.angle:.098)*flare);
     d.throttle=.29-.13*progress;d.brake=0;
     p.offset=limit(p.offset+h*(up*4.1-.24*p.offset),-7,8);
     const aim=31*(1-progress)+p.offset;
     p.height=Math.max(.04,aim);
     p.pitch=(p.vertical?.028*sin(PI*flare):setup.angle*flare);
     if(power||lever>.91||(progress>.94&&(Math.abs(d.lane)>9.6||Math.abs(p.offset)>3.45))){
        phase(p,'missed');p.offset=0;
     }else if(progress>=1){
        p.height=0;contact(d);phase(p,'rollout');p.offset=0;d.bank=d.turn=0;
     }else p.height=Math.max(.012,31*(1-progress)*(1-(p.vertical?.16:.48)*flare)+p.offset*(1-smooth(.92,1,progress)));
   }else if(slow){
     d.throttle=0;d.brake=Math.max(.44,-up,brake,p.fullBrake?1:0);
     p.pitch=mix(p.pitch,0,damp(2.9));
     d.speed=Math.max(0,d.speed-h*(.86+Math.min(10,d.p.braking)*d.brake*(1-.21*d.wet)));
     if(d.speed<=.04||x>575){parked(d);phase(p,'parked');d.speed=0;p.fullBrake=false}
   }
   d.rpm=mix(d.rpm,.12+.83*d.throttle,damp(3));
   d.travel+=d.speed*h;
   if(!d.runway){clearMotor(d);break}
   senseRunway(d,p,h);
 }
}
export function launchView(d,ratio,f){
 const L=d.launch,t=L.time,u=Math.max(0,t-(L.liftoffAt||0));
 const shuttle=d.id==='shuttle',turn=smooth(50,27000,L.height),tilt=L.pitch;
 const age=t-L.cuts[2];
 const join=smooth(3,14,age),orbit=1-join;
 const shake=(1-smooth(1.3,6,u))*smooth(-.5,.6,t)*L.thrust;
 const separation=L.cuts.reduce((v,a)=>Math.max(v,smooth(0,.55,t-a)*(1-smooth(3,9,t-a))),0);
 const spec=launchConfig[d.id],upper=smooth(0,4,t-L.cuts[1])
 const lookAt=mix(spec.lookAt,d.id==='rocket'?-5.2:shuttle?spec.lookAt:0,upper)*(1-smooth(0,3,age));
 const padRoom=shuttle?2:(d.id==='starship'?8:9)*(1-upper)
 const az=d.az-.28*turn+(d.view===1?-.36:0),dist=(spec.distance+padRoom-6.2*turn-(!shuttle?upper*18:0)+12*separation)*Math.max(1,.79/ratio)*(1+.085*smooth(1.91,2.17,ratio)*(1-turn))*d.zoom;
 const side=sin(az)*dist,front=-cos(az)*dist;
 const tiltY=d.view===3?.62:limit(d.el-.24+.27*smooth(2,6,u)+.052*turn,-.64,.8);
 const at=[lookAt*cos(tilt)*cos(L.heading),lookAt*sin(tilt),-lookAt*cos(tilt)*sin(L.heading)];
 const cam=[side*cos(tiltY)+at[0],dist*sin(tiltY)+at[1]+.096*sin(84*t)*shake,front*cos(tiltY)+at[2]];
 f.x=mix(shuttle?-2.65*(1-smooth(0,3,u)):0,19,join);f.z=d.lane;f.y=Math.min(6200,L.alt)*(1-join);
 f.lean=L.bank;f.yaw=L.heading;f.pitch=tilt;
 f.at=f.at.map((v,i)=>mix(v,at[i],orbit));f.cam=f.cam.map((v,i)=>mix(v,cam[i],orbit));
 if(L.height<120)clearPadBuildings(f.cam,f.at,L.alt,f.x)
 f.cam[1]=Math.max(1.2-L.alt,f.cam[1]);
 f.roll=.05*d.bank+shake*.0019*sin(91*t);f.fov=mix(f.fov,43,orbit);
 f.course.launch={...L,cuts:L.cuts.slice(),attitudes:L.attitudes.slice(),separations:L.separations.slice()};return f;
}
