import {contact,parked} from './airLandings.js'
import {getMotor,clearMotor} from './dynamics.js';
import {clamp,mix,smooth,sin,cos,PI} from './model.js';
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
export const naval=id=>id==='f35'||id==='j35';
function phase(p,k){p.phase=k;p.clock=0}
function swell(p,t,w){
 p.surface=(.104+.18*w)*sin(t*.869);
 p.pitch=(.0022+.0032*w)*sin(t*.76+.416);
 p.roll=(.0077+.015*w)*sin(t*.618+.82);
}
export function deckStart(d,landing=false){
 clearMotor(d);d.touchdown=null;
 const jet=d.id==='j35';
 const x=landing?(jet?-244:-140):(jet?134:102);
 d.start=x;d.travel=0;d.lane=d.alt=d.vertical=d.climb=d.drift=d.turn=d.steer=d.bank=d.throttle=d.brake=0;
 d.speed=landing?(jet?34:25):0;
 d.gear=1;d.boost=d.action=0;d.pulse=1;d.trigger=-20;
 d.launch=d.runway=null;d.watch=false;d.approach=0;d.manual=false;
 d.deck={jet,x,lift:landing?28:0,clock:0,phase:landing?'approach':'ready',pitch:0,roll:0,surface:0,
    wire:null,hook:landing&&jet?1:0,hookX:x-5.663,hookZ:342,fan:0,armed:landing,gear:1,
    nose:0,trim:0,offset:0,forward:0,contact:0,land:landing,tension:0,brake:false};
 d.view=landing?1:0;d.az=d.target[0]=landing?-1.57:.45;d.el=d.target[1]=landing?.235:.18;
 d.zoom=d.target[2]=1;swell(d.deck,d.t,d.wind);
 const sim=getMotor(d,'deck');
 sim.body.position.set(x,sim.height+d.deck.lift,0);
 if(landing&&jet)sim.body.velocity.y=-3.27;
}
export function deckCommand(d,cmd='action'){
 const p=d.deck;if(!p)return;
 const jet=p.jet;
 if(cmd==='hook'&&jet&&p.phase==='approach'){p.armed=!p.armed;return p.armed?'尾钩放下':'尾钩收起 · 未挂索将复飞'}
 if(cmd==='hook')return;
 if(cmd==='land'){
   if(!jet&&p.phase==='hover'){p.land=true;phase(p,'sink');return '垂直下降'}
   if(['patrol','climb','missed'].includes(p.phase)){deckStart(d,true);return '转入返舰航段'}
   return;
 }
 if(p.phase==='ready'){phase(p,jet?'spool':'rise');return jet?'弹射器蓄能':'升力风扇启动'}
 if(p.phase==='parked'){deckStart(d);return '已就位'}
 if(p.phase==='approach'||p.phase==='sink'){
   p.armed=false;p.land=false;phase(p,'missed');return '复飞'}
 if(p.phase==='patrol'){deckStart(d,true);return '进近 · 检查中线'}
 if(p.phase==='hover'){p.land=false;phase(p,'climb');return '喷口转换 · 离舰'}
 if(p.phase==='rise'&&p.lift>6){p.land=true;phase(p,'sink');return '返回起降点'}
 if(p.phase==='arrest'){p.brake=true;return '加强轮刹'}
}
export function deckReadout(d){
 const p=d.deck,course=p.phase,h=p.lift.toFixed(1)+' m',lane=Math.abs(d.lane);
 const cue=lane<1?'中线对准':(d.lane>0?'← ':'→ ')+lane.toFixed(1)+' m';
 switch(course){
 case 'ready':return p.jet?['弹射位  01','前轮锁定 · 甲板净空','弹射起飞']:['垂直起降区  B','升力风扇待机','垂直起飞'];
 case 'spool':return ['弹射器锁定','推力  '+Math.round(d.throttle*100)+'%','蓄能中'];
 case 'catapult':return ['弹射滑跑',Math.max(0,Math.round(245-p.x))+' m  ·  牵引中','弹射中'];
 case 'rise':return ['垂直爬升   '+h,'喷口 90° · 保持悬停',p.lift>6?'垂直降落':'爬升中'];
 case 'hover':return ['悬停   '+h,p.land?'对位后下降':'O 垂直降落 · ↑ ↓ 调高','转平飞'];
 case 'climb':return [p.jet?'离舰爬升':'转入平飞',h+'  ·  收轮','离舰中'];
 case 'patrol':return ['舰队上空   '+h,'方向键驾驶 · O 返舰','返舰降落'];
 case 'approach':return [p.jet?'拦阻进近   '+h:'垂直进近   '+h,cue+(p.jet?(p.armed?'  ·  尾钩放下':'  ·  J 放钩'):'  ·  减速对位'),'复飞'];
 case 'sink':return ['垂直下降   '+h,cue+'  ·  ↑ ↓ 控制下降','复飞'];
 case 'arrest':return ['挂住 '+(1+(p.wire-38)/10)+' 号索',Math.max(0,p.hookX-p.wire).toFixed(1)+' m  ·  放索制动','轮刹'];
 case 'missed':return ['复飞   '+h,p.jet?'收钩 · 重新爬升':'离开起降区','爬升中'];
 case 'parked':return [p.jet?'拦阻停稳':'垂直着舰',p.jet?'已卸载拦阻索':'关闭升力风扇','再次就位'];
 }
}
export function deckStep(d,dt,drive){
 if(!(dt>0))return;
 const sim=getMotor(d,'deck'),b=sim.body,m=sim.mass;
 const a=drive.analog||{},steer=limit((+drive.has('right')-+drive.has('left'))||drive.wheel||a.steer||0,-1,1);
 const up=limit((+drive.has('faster')-+drive.has('slower'))||drive.pull||a.lift||0,-1,1);
 const gas=drive.has('gas')||a.thrust>.3||drive.lever>.3;
 const n=Math.ceil(dt*120),h=dt/n;
 const damp=r=>1-Math.exp(-h*r);
 d.dt=dt;
 for(let i=0;i<n;i++){
   const p=d.deck,jet=p.jet,s=p.phase,u=b.velocity,x=b.position.x;
   p.clock+=h;d.t+=h;swell(p,d.t,d.wind);
   const rise=s==='climb'||s==='missed',holding=s==='hover',approach=s==='approach',arrest=s==='arrest';
   const onGround=s==='ready'||s==='parked'||s==='spool'||s==='catapult'||arrest;
   const flying=s==='patrol',height=Math.max(0,b.position.y-sim.height);
   d.steer=mix(d.steer,steer,damp(6.6));
   const sideRate=onGround?0:(flying?12:(p.lift<3?2.6:5.4)),side=d.steer*sideRate;
   let ax=0,vy=0,power=0,brake=0,nozzle=0,ground=onGround;
   if(s==='ready'){
     brake=1;if(gas||up>.2)deckCommand(d);
   }else if(s==='spool'){
     power=1;brake=1;if(p.clock>=1.12)phase(p,'catapult');
   }else if(s==='catapult'){
     power=1;ax=12.36-.026*u.x;
     if(x>=245)phase(p,'climb');
   }else if(s==='rise'){
     power=1;nozzle=1;ground=p.clock<1.28;
     if(!ground)vy=Math.min(6.2,Math.max(.31,17-height));
     if(height>=16.78){p.setpoint=17;phase(p,'hover')}
   }else if(holding){
     power=.82;nozzle=1;p.setpoint=limit(p.setpoint+up*h*4,4,31);
     vy=limit((p.setpoint-height)*1.6,-3.2,3.2);ax=limit((102-x)*1.1-2.1*u.x,-5,5);
     if(p.land&&p.clock>1.87)phase(p,'sink');
   }else if(s==='sink'){
     power=.72;nozzle=1;
     ax=limit((102-x)*1.17-u.x*2,-4,4);
     vy=-limit(.72+.21*height-up*1.59,.25,4.1);
     if(height<4&&Math.abs(d.lane)>5.3){p.land=false;phase(p,'missed')}
     else if(height<.01&&u.y<=.04){p.contact=1;contact(d);parked(d);phase(p,'parked')}
   }else if(rise||flying){
     power=flying?(gas?1:.59):1;
     const blend=jet?1:smooth(.1,3.44,p.clock);
     nozzle=flying?0:1-blend;
     ax=limit(((jet?45:41)*(gas?1.35:1)-u.x)*1.21,-12,jet?12:10.5)*blend;
     const dest=flying?limit(height+up*37,19,1700):48;
     vy=flying?limit((dest-height)*1.6,-41,41):limit((dest-height)*1.6,-10,10.6);
     if(!flying&&height>47.55&&u.x>29)phase(p,'patrol');
   }else if(approach){
     power=jet?.48:.55;nozzle=jet?0:smooth(-103,93,x);
     if(gas){p.armed=false;phase(p,'missed')}
     if(jet){
       ax=limit((34-u.x)*2,-8,6);
       p.offset=limit(p.offset+h*(up*5.2-.16*p.offset),-4.7,7);
       const path=(36-x)*.1+p.offset;
       vy=limit(-3.4+(path-height)*2.32,-7,4.4);
       if(x<16&&height<.45||x>15&&Math.abs(d.lane)>9.1||x>74.5){p.armed=false;phase(p,'missed')}
       else if(height<.022&&x>16){
         ground=true;p.contact=1;
         const old=p.hookX,pred=x-5.663+u.x*h;
         const wire=[38,48,58,68].find(z=>old<=z&&pred>=z);
         if(wire&&p.armed&&p.hook>.96&&Math.abs(d.lane)<8.56){
           contact(d);p.wire=wire;sim.latch(wire);phase(p,'arrest');
         }
       }
     }else{
       const dx=102-x;
       const target=limit(dx*.67,-4,25);
       ax=limit((target-u.x)*2.5,-9,6);
       vy=limit((15+13*clamp(dx/242)-height)*1.4+2.5*up,-4,4);
       if(Math.abs(dx)<.81&&Math.abs(u.x)<1){p.setpoint=15;phase(p,'hover')}
     }
   }else if(arrest){
     brake=p.brake||up<-.1?1:.45;
     if(sim.cable)sim.cable.applyForce();
     p.tension=clamp((x-5.66-p.wire)/75);
     ax=-brake*2.9;
     if(u.x<.33){u.x=0;sim.cable=null;b.force.setZero();p.armed=false;parked(d);phase(p,'parked')}
   }else if(s==='parked'){
     brake=1;nozzle=jet?0:1-smooth(.24,2.4,p.clock);
     if(p.clock>1.27)p.wire=null;
   }
   if(['ready','spool','parked'].includes(s)){u.x=0;ax=0}
   const oldX=u.x,oldY=u.y,oldZ=u.z;
   b.force.x+=ax*m;
   if(!ground)b.force.y+=m*(sim.g+limit((vy-u.y)*(jet?6.8:4.15),-13,16));
   b.force.z+=m*(side-u.z)*3.9;
   sim.world.step(h);
   if(b.position.y<sim.height&&ground){b.position.y=sim.height;u.y=Math.max(0,u.y)}
   if(!ground&&Math.abs(b.position.z)>25){b.position.z=limit(b.position.z,-25,25);u.z=0}
   if(arrest&&u.x<0)u.x=0;
   if(s==='patrol'&&b.position.x>16000)b.position.x-=32000;
   p.x=b.position.x;p.lift=Math.max(0,b.position.y-sim.height);
   p.gear=mix(p.gear,flying||rise&&p.lift>12?0:1,damp(2.9));
   p.hook=mix(p.hook,jet&&p.armed?1:0,damp(6));
   p.hookX=p.x-5.663;p.hookZ=342+b.position.z;
   p.fan=mix(p.fan,nozzle,damp(3.25));p.contact*=Math.exp(-6*h);
   p.nose=mix(p.nose,(jet?.021:u.x*.0004)+.013*u.y,damp(3))*smooth(.15,2,p.lift);
   d.throttle=mix(d.throttle,power,damp(5.5));d.brake=brake;
   d.rpm=.1+.85*d.throttle;d.vertical=u.y;d.climb=limit(u.y/11,-1,1);
   d.speed=Math.hypot(u.x,u.y,u.z);d.travel=p.x-d.start;d.lane=b.position.z;d.drift=u.z;
   d.turn=d.drift/12;d.bank=mix(d.bank,d.turn*.47*smooth(0,7,p.lift),damp(5.8));
   d.physics=sim.sense(h,oldX,oldY,oldZ);d.physics.contacts=ground?3:0;
   d.physics.impact=Math.max(p.contact,d.physics.impact);d.accel=d.physics.ax;
 }
}
export function deckFrame(d,craft,f){
 const p=d.deck,g=1-smooth(0,6,p.lift);
 f.x=p.x;f.z=342+d.lane;
 f.y=craft.groundHeight+p.lift+g*(p.surface+p.pitch*(p.x-130)-p.roll*d.lane);
 f.lean=d.bank+p.roll*g;f.yaw=-Math.atan2(d.drift,Math.max(28,d.speed))*.58;
 f.pitch=p.nose+p.pitch*g;
 f.roll=-d.bank*.135;
 f.cam[1]=Math.max(1.15-f.y,f.cam[1]);
 if(d.view===1&&!d.manual){
   const L=Math.max(20,-f.cam[0]);f.cam[0]=-L;
   f.cam[1]=L*.263+2.2;f.at[0]=5;f.at[1]=.48;
 }
 Object.assign(f.course,{deck:{...p},phase:p.phase,gearDown:p.gear,grounded:p.lift<.035,vtol:p.fan});
 return f;
}
