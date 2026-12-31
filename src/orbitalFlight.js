// Single mission state from pad to recovery. Position, velocity, time, and
// propellant never get reset at staging, insertion or the entry interface.
import {initialState,propagate,sample,vectorAngles,omega,radius} from './spacePhysics.js'
import {recoveryDuration} from './recoveryDuration.js'
import {initLaunch,guideLaunch,launchConfig,launchPayload,stageDv} from './launchGuidance.js'
import {attitudeStep} from './attitude.js'
import {initEntry} from './entryGuidance.js'
import {entryStep,recoveryInfo} from './reentry.js'
export {atmosphere,orbitHeight,orbitSpeed,radius,mu} from './spacePhysics.js'
const {min,max,sin,cos,atan2,abs,PI,exp,log}=Math
const g0=9.80665,rad=PI/180
const clamp=(n,a=0,b=1)=>min(b,max(a,n))
const angle=x=>atan2(sin(x),cos(x))
export const metres=h=>abs(h)<1000?Math.round(h)+' m':(h/1000).toFixed(abs(h)>=100000?1:2)+' km'
export const clock=t=>String(Math.floor(abs(t)/60)).padStart(2,'0')+':'+String(Math.floor(abs(t))%60).padStart(2,'0')
export const stageLabels=id=>launchConfig[id]?.labels||[]
const cycles=[1,8,24,100]
export function changeTime(s){
 s.rate=cycles[(cycles.indexOf(s.rate)+1)%cycles.length]
 return '任务时间 ×'+s.rate
}
// Wet mass [kg], propellant [kg], vacuum thrust [N], Isp [s], effective drag area [m²].
// The fictional craft are representative engineering estimates.
const vessels={
 rocket:{...launchPayload('rocket'),area:7},starship:{...launchPayload('starship'),area:64},shuttle:{...launchPayload('shuttle'),area:94},
 capsule:{mass:5460,capacity:790,thrust:27400,isp:317,area:11},
 interceptor:{mass:9270,capacity:1580,thrust:47600,isp:320,area:16},
 starliner:{mass:38400,capacity:7300,thrust:124000,isp:322,area:53},
 saucer:{mass:4700,capacity:900,thrust:16600,isp:322,area:16},
 probe:{mass:1360,capacity:208,thrust:3300,isp:307,area:3},
 sailship:{mass:1610,capacity:245,thrust:4200,isp:311,area:5}
}
const clearance={interceptor:1.39,starliner:3.23,saucer:1.68,capsule:2.54,probe:4.15,sailship:4.69}
export function settledHeight(id){
 const y=launchConfig[id]?.clearance??clearance[id]
 return ['probe','sailship','capsule'].includes(id)?y-Math.min(2.65,y*.46):y
}
export const recoveryType=id=>['shuttle','interceptor'].includes(id)?'wing':['starliner','saucer','starship'].includes(id)?'powered':'chute'
export const missionState=d=>d&&!d.preview&&!d.job&&!d.challenge&&(d.launch||d.orbital||d.returnFlight)||null
const ended=s=>s.phase==='landed'||s.phase==='crashed'
function vessel(id,launch){
 const s=initialState(id,launch?0:undefined),v=vessels[id]
 return Object.assign(s,{mass:v.mass,fuel:v.capacity,capacity:v.capacity,rate:8,rateNow:1,armed:!launch,
   budget:0,burned:0,burnTime:0,direction:'prograde',type:recoveryType(id),contactAge:-1,ignited:false,action:false,thrust:0,impulse:0,
   thermal:0,gear:0,main:0,drogue:0,landingBurn:0,retro:0,entered:false,clearance:launchConfig[id]?.clearance??clearance[id],
   x:0,z:0,entryClock:-1,mode:launch?'launch':'orbit',phase:launch?'pad':'orbit'})
}
export function startLaunch(d){
 const s=d.launch=vessel(d.id,true)
 d.returnFlight=d.orbital=null
 initLaunch(s)
 Object.assign(s,{elapsed:-5,time:-5,base:launchConfig[d.id].base,cuts:[1e8,1e8,1e8],attitudes:[],maxQ:0})
 sync(d,s)
 return s
}
export function startOrbit(d){
 const s=d.orbital=vessel(d.id,false)
 d.returnFlight=d.launch=null
 d.orbitTime=d.t;d.alt=d.lane=d.travel=0
 sync(d,s)
 return s
}
function enterOrbit(d,s){
 d.orbital=s;d.launch=null;d.start=19;d.travel=d.alt=d.action=0;d.orbitTime=d.t
 const burning=s.manual&&s.throttle>0&&s.fuel>0
 Object.assign(s,{mode:'orbit',phase:'orbit',direction:s.manual?'free':'prograde',
   thrust:burning?s.thrust:0,oms:0,ignited:burning,insertedAt:s.elapsed})
}
export function beginReentry(d){
 if(d.returnFlight||d.launch)return
 const s=d.orbital||startOrbit(d)
 d.returnFlight=s
 d.orbital=null
 Object.assign(s,{mode:'return',phase:'deorbit',returnStart:s.elapsed,action:false,ignited:false,
   direction:'retrograde',budget:0,burned:0,throttle:0,thrust:0,retro:0,coast:false,entryClock:-1})
 d.trigger=-18;d.action=0;d.pulse=1;d.watch=d.manual=false;d.site=null
 d.astrolabe=d.survey=null;d.reverse=false;d.boost=d.approach=0
 sync(d,s)
}
// Short approach practice uses exactly the same force integration as an
// orbital departure. Yield between batches so the hangar stays responsive.
export function* recoveryPractice(d,shortFinal=false){
 beginReentry(d)
 const s=d.returnFlight,neutral=new Set()
 const threshold=shortFinal?(d.id==='starship'?700:s.type==='wing'?88:s.type==='chute'?46:59):
   d.id==='starship'?1650:s.type==='wing'?350:s.type==='chute'?220:360
 s.rate=100
 while(d.returnFlight===s&&!ended(s)&&s.elapsed<7200&&s.height>threshold){
   missionTick(d,.15,neutral)
   yield
 }
 s.rate=8
 return s.entered&&s.height>0&&s.height<=threshold&&!ended(s)
}
function manual(s,on=true){
 if(on===s.manual)return
 s.manual=on
 if(on)s.rate=1
 else if(!s.entered){
   if(s.mode==='return'&&s.periapsis>0)s.coast=false
   s.direction=s.mode==='return'&&!s.coast?'retrograde':'prograde'
   if(s.mode!=='launch'){s.ignited=false;s.throttle=0;s.budget=0}
   else if(s.elapsed<0)s.throttle=1
 }
}
export function missionCommand(d,key,value){
 const s=missionState(d)
 if(!s||ended(s))return
 switch(key){
 case 'manual':
   manual(s,!s.manual)
   return s.manual?'手动接管 · 方向键操纵':'自动制导已接管'
 case 'rate':return changeTime(s)
 case 'budget':
   if(s.mode==='launch'||s.entered||!Number.isFinite(value))return
   manual(s)
   s.budget=value>0?clamp(value,.1,999):0
   s.burned=0
   return s.budget>s.dv?'推进剂不足 · 可用 Δv '+s.dv.toFixed(1)+' m/s':s.budget?'定量点火 · '+s.budget.toFixed(1)+' m/s':'连续点火'
 case 'throttle':
   if(s.entered&&s.type==='chute')return
   manual(s);s.throttle=clamp(value)
   if(!s.throttle&&s.mode!=='launch')s.ignited=false
   return
 case 'direction':
   if(s.entered||s.mode==='launch')return
   manual(s);s.direction=value;return
 case 'return':
   if(s.mode==='orbit'){beginReentry(d);return s.manual?'手动离轨 · 逆行点火降低近地点':'离轨制动 · 目标近地点 −35 km'}
   return
 case 'action':
   if(s.mode==='launch'){
     if(!s.armed){s.armed=true;s.phase='countdown';return '点火倒计时'}
     if(s.elapsed<0){s.time=s.elapsed=-.1;return '准备点火'}
     if(s.stage===3){manual(s);s.throttle=s.throttle>.001?0:1;return s.throttle?'轨道发动机点火':'发动机关机'}
     s.action=true
     return stageLabels(s.id)[s.stage]
   }
   if(s.phase==='rollout'){s.fullBrake=true;return '全力刹车'}
   if(s.entered){s.action=true;return}
   if(s.fuel<=0)return '推进剂耗尽'
   manual(s);s.ignited=!s.ignited
   if(s.ignited){s.burned=0;if(!s.throttle)s.throttle=1}
   return s.ignited?'轨道发动机点火':'发动机关机'
 }
}
export const launchCommand=d=>missionCommand(d,'action')
function steer(s,dt){
 if(s.mode==='launch'){
   if(s.manual){
     s.pitch=clamp(s.pitch+s.pitchInput*dt*rad*4,-PI/2,PI/2)
     s.heading=angle(s.heading-s.bankInput*dt*rad*4)
   }
   return
 }
 if(s.manual&&(s.pitchInput||s.bankInput||s.rollInput))s.direction='free'
 const target=s.direction==='free'?null:{...vectorAngles(s,s.direction),bank:0}
 if(target&&!s.manual&&s.mode==='return'&&s.coast){
   const gamma=atan2(s.vy,s.airHorizontal)
   target.pitch=s.type==='chute'?.21-gamma:gamma+(s.type==='wing'?.68:.45)
   target.heading=s.groundHeading+(s.type==='chute'?PI:0)
 }
 attitudeStep(s,dt,target)
}
function surface(s){
 // Pad constraint: follow the rotation of Earth until upward thrust exceeds weight.
 const a=omega*s.elapsed
 s.position=[radius*cos(a),radius*sin(a),0]
 s.vector=[-omega*s.position[1],omega*s.position[0],0]
 sample(s);s.height=0;s.load=1;s.ay=s.ax=s.az=0
}
function fail(s,msg){
 s.phase='crashed';s.failure=msg;s.throttle=s.thrust=s.oms=s.force=0;s.ignited=false
}
function launchStep(d,s,dt){
 if(s.elapsed<0){
   s.elapsed=min(0,s.elapsed+dt);s.time=s.elapsed;surface(s)
   return
 }
 steer(s,dt)
 const stage=s.stage,c=guideLaunch(s,dt)
 if(stage!==s.stage){
   s.cuts[stage]=s.elapsed
   s.attitudes[stage]=s.separations[stage]?.attitude||[s.bank,s.pitch,s.heading]
 }
 s.phase=s.stage===3?'insertion':'ascent'
 s.force=c.thrust;s.thrust=c.thrust>0?max(s.mainThrottle,s.boosterThrottle):0
 s.oms=s.stage===3?s.thrust:0
 const weight=s.mass*(s.gravity-omega**2*radius)
 if(!s.liftoff&&c.thrust*sin(s.pitch)<=weight){
   s.mass-=c.flow*dt;s.elapsed+=dt;surface(s)
   if(!s.fuel&&!s.boosterFuel&&s.stage===3)fail(s,'推进剂耗尽 · 未离地')
 }else{
   s.liftoffAt??=s.elapsed;s.liftoff=true
   propagate(s,dt,c)
   if(s.height<0){s.height=0;fail(s,'坠地 · 飞行器未能入轨')}
   else if(s.inserted)enterOrbit(d,s)
   else if(s.stage===3&&s.vy<0&&s.height<120e3&&s.maxHeight>=120e3){
     enterOrbit(d,s);interfaceEntry(d,s)
   }
 }
 s.time=s.elapsed;s.maxQ=max(s.maxQ,s.q);s.maxHeight=max(s.maxHeight||0,s.height)
 s.impulse=s.stage?exp(-2*(s.elapsed-s.stageStart)):0
}
// Release orbital and propulsion modules at relative rest. The reentry
// module retains its velocity and angular rate, not the service propellant.
function releaseModules(s){
 if(s.id!=='rocket'||s.moduleCut!=null)return
 if(s.angularMomentum)s.angularMomentum=s.angularMomentum.map(h=>h*3240/s.mass)
 Object.assign(s,{moduleCut:s.elapsed,mass:3240,fuel:0,capacity:0,ignited:false,throttle:0,force:0,thrust:0,retro:0})
}
function interfaceEntry(d,s){
 releaseModules(s)
 if(s.mode==='orbit')beginReentry(d)
 const heat=s.heatDose||0
 initEntry(s)
 s.heatDose=heat
 // Transfer the actual trim angle on a manual pass. The aerodynamic
 // model constrains sideslip, so project the nose onto the wind plane.
 if(s.manual&&Number.isFinite(s.axisPitch)){
   const gamma=atan2(s.vy,s.airHorizontal)
   const forward=cos(s.axisPitch)*cos(s.axisHeading-s.groundHeading)
   const pitch=atan2(sin(s.axisPitch),forward)
   s.alpha=s.type==='chute'?clamp(angle(PI+gamma-pitch),-.55,.55):clamp(angle(pitch-gamma),-.2,.97)
 }
 Object.assign(s,{entered:true,entryAt:s.elapsed,ignited:false,thrust:0,retro:0,force:0,action:false,direction:'free'})
}
function leaveAtmosphere(d,s){
 // A shallow pass can climb back above the interface. Keep the orbit,
 // expended propellant and accumulated heating, discard the missed site.
 d.orbital=s;d.returnFlight=null
 Object.assign(s,{phase:'orbit',mode:'orbit',entered:false,entryClock:-1,coast:false,
   forecast:null,recoverySite:null,x:0,z:0,attitudeQ:null,angularMomentum:null,thermal:0,
   direction:s.manual?'free':'prograde',thrust:0,force:0,ignited:false,throttle:0,
   skippedAt:s.elapsed})
}
function orbitStep(d,s,dt){
 const v=vessels[s.id],retro=s.mode==='return',automatic=retro&&!s.manual
 const miss=s.periapsis+35000
 if(automatic){
   // Feedback on the current osculating perigee. The rate of change of
   // specific energy and the resulting burn duration depend on actual mass.
   if(miss<=10)s.coast=true
   s.direction=s.coast?(s.type==='chute'?'retrograde':'prograde'):'retrograde'
 }
 if(retro&&(automatic?s.coast:s.periapsis<0&&!s.ignited))releaseModules(s)
 steer(s,dt)
 if(automatic){
   s.ignited=!s.coast&&s.pointingError<.003&&s.fuel>0
   s.throttle=s.ignited?clamp(miss*s.mass/(3200*v.thrust*max(.5,dt))):0
   s.phase=s.coast?'coast':s.ignited?'burn':'deorbit'
 }else if(retro)s.phase=s.ignited?'burn':'coast'
 const ve=g0*v.isp
 // Tsiolkovsky: limit propellant, including a partial last step. The
 // commanded impulse is finite and the environment acts through the burn.
 const limited=s.manual&&s.budget>0
 const cap=limited?-s.mass*Math.expm1(-s.budget/ve):Infinity
 const flow=s.ignited?min(s.fuel/dt,s.throttle*v.thrust/ve,cap/dt):0
 const delivered=-ve*Math.log1p(-flow*dt/s.mass)
 s.burned+=delivered
 if(limited){
   s.budget=max(0,s.budget-delivered)
   if(s.budget<1e-8){s.budget=0;s.ignited=false}
 }
 s.fuel=max(0,s.fuel-flow*dt)
 if(!s.fuel)s.ignited=false
 s.force=flow*ve;s.thrust=s.force/v.thrust;s.retro=retro?s.thrust:0
 s.impulse=0
 propagate(s,dt,{axis:s.thrustAxis,thrust:s.force,flow,dragArea:v.area})
 if(s.height<=120e3&&s.vy<0)interfaceEntry(d,s)
}
function sync(d,s){
 const contact=s.contactAge>=0||s.mode==='launch'&&!s.liftoff
 s.alt=s.height+(s.base||0)
 s.shock=s.mach==null?0:exp(-(((s.mach-1.01)/.13)**2))
 s.zero=contact?0:clamp((.31-s.load)/.29)
 s.dv=s.mode==='launch'&&s.stage<3?stageDv(s):g0*vessels[s.id].isp*log(s.mass/max(1,s.mass-s.fuel))
 s.displaySpeed=s.mach===null?s.velocity:s.airSpeed
 if(!s.entered&&s.mode!=='launch'){
   const v=vessels[s.id],ve=v.isp*g0
   s.burnTime=min(s.fuel,s.budget>0?-s.mass*Math.expm1(-s.budget/ve):Infinity)*ve/(v.thrust*(s.throttle||1))
 }
 d.lane=s.height<2750?s.z:0;d.bank=s.bank;d.vertical=s.vy;d.throttle=s.thrust;d.rpm=s.thrust
 d.speed=min(40,s.airSpeed);d.brake=+(s.contactAge>=0);d.climb=clamp(s.vy/200,-1,1)
 const impact=s.impulse||0
 d.physics={mass:s.mass,thrust:s.force||0,contacts:contact?3:0,ax:s.ax||0,ay:s.ay||0,az:s.az||0,
   vx:s.airEast,vy:s.vy,vz:-s.airNorth,impact,impulse:impact*s.mass*(s.touchSink||.1),compression:[0,0,0,0],
   heave:s.height,roll:s.bank,pitch:s.pitch,load:s.load}
}
function warp(s){
 if(s.contactAge>=0||ended(s)||s.elapsed<0)return 1
 if(s.mode==='launch'){
   if(s.id==='rocket'&&s.separations.slice(3).some(c=>c&&s.elapsed-c.elapsed<2))return min(s.rate,2)
   if(s.elapsed<3||s.stage&&s.elapsed-s.stageStart<2.5)return min(s.rate,3)
   return min(s.rate,s.height<1e4||s.stage===3?8:24)
 }
 if(s.entered)return min(s.rate,s.height<100?1:s.height<1000?3:s.height<5000?8:24)
 if(s.elapsed-s.moduleCut<3)return min(s.rate,1.5)
 if(s.mode==='orbit'&&s.elapsed-s.insertedAt<2)return min(s.rate,3)
 if(s.ignited||s.mode==='return'&&!s.coast&&!s.manual)return min(s.rate,8)
 return s.rate
}
export function missionTick(d,dt,drive){
 const s=missionState(d)
 if(!s||!(dt>0))return
 d.t+=dt;d.dt=dt
 if(ended(s)){
   if(s.phase==='landed'){
     s.filmTime=min(recoveryDuration,(s.filmTime||0)+dt)
     if(s.contactAge>=0&&s.contactAge<recoveryDuration){entryStep(s,dt);sync(d,s)}
   }
   return
 }
 const a=drive.analog||{}
 s.bankInput=(+drive.has('right')-+drive.has('left'))||drive.wheel||a.steer||0
 s.pitchInput=(+drive.has('faster')-+drive.has('slower'))||drive.pull||a.lift||0
 s.rollInput=+drive.has('rollRight')-+drive.has('rollLeft')
 const lever=a.thrust||0
 if(lever>.02||s.leverHeld)missionCommand(d,'throttle',lever)
 s.leverHeld=lever>.02
 const throttle=+drive.has('gas')-+drive.has('cutThrottle')
 if(throttle)missionCommand(d,'throttle',s.throttle+throttle*dt*.43)
 if(s.mode==='launch'&&!s.armed){
   if(s.pitchInput>0||throttle>0||a.thrust>.12)launchCommand(d)
   else return
 }
 if(s.phase==='rollout'&&s.pitchInput<-.1)s.fullBrake=true
 // Warp only schedules simulation steps. It never multiplies the forces.
 for(let left=dt;left>1e-10&&!ended(s);){
   const rate=s.rateNow=warp(s)
   // Sub-millisecond resolution for the final radar-triggered impulse.
   const limit=s.elapsed<0?min(-s.elapsed,.1):s.id==='rocket'&&s.entered&&s.height<2?.0005:s.entered&&s.height<5000?.02:.1
   const h=min(left*rate,limit)
   if(s.mode==='launch')launchStep(d,s,h)
   else if(s.entered){
     entryStep(s,h)
     s.thrust=s.landingBurn||0
     if(s.height>120000&&s.vy>0&&!ended(s))leaveAtmosphere(d,s)
   }else orbitStep(d,s,h)
   s.action=false;left-=h/rate
 }
 if(s.phase==='landed'){s.filmTime=0;s.stoppedAt=s.elapsed}
 sync(d,s)
}
export function finishRecovery(d){
 const s=missionState(d)
 if(s?.phase!=='landed'||!(s.filmTime<recoveryDuration))return
 // Settle the ropes, suspension, ground crew and tower even on an early skip.
 while(s.filmTime<recoveryDuration&&s.phase==='landed'){
   missionTick(d,Math.min(.1,recoveryDuration-s.filmTime))
 }
}
export function launchInfo(d){
 const s=d.launch,names=stageLabels(s.id)
 if(!s.armed)return ['发射场 · 准备就绪','空格点火 · F 手动操纵','点火发射']
 if(s.elapsed<0)return ['发射倒计时  T−'+clock(s.elapsed),'解除脐带连接 · 校验推力','跳过倒计时']
 const i=s.stage,aux=s.separations.findIndex((c,j)=>j>=3&&c&&s.elapsed-c.elapsed<2)
 const event=aux===3?'逃逸塔抛离':aux===4?'整流罩分离':i&&s.elapsed-s.stageStart<3?names[i-1]:s.shock>.48?'跨音速':s.q>22000&&s.q>=.98*s.maxQ?'最大动压区':i===3?'入轨修正':s.id==='shuttle'?['联合推进','主机推进','无动力滑行'][i]:s.id==='starship'?['超重型推进','热分级','星舰推进'][i]:['四助推器联合推进','芯一级推进','芯二级推进'][i]
 return [event+'  T+'+clock(s.elapsed),!s.liftoff?'推力不足 · 等待离台':s.manual?'W/S 俯仰 · A/D 航向':i===3?'圆化 · 目标 200 km':names[i]+' · 自动制导',names[i]||(s.throttle>.001?'关机':'点火')]
}
export function missionInfo(d){
 const s=missionState(d)
 if(!s)return
 if(s.phase==='crashed')return ['任务失败',s.failure||s.entryFailure||'回收失败','重新开始']
 if(s.mode==='launch')return launchInfo(d)
 if(s.entered)return recoveryInfo(d)
 const noFuel=s.fuel<=0
 const name=s.elapsed-s.moduleCut<4?'返回舱分离':s.mode==='orbit'?s.ignited?'在轨变轨':s.elapsed-s.skippedAt<30?'掠过大气层':'自由轨道':s.phase==='deorbit'?'调整离轨姿态':s.phase==='burn'?'离轨制动':'无动力滑行'
 const hint=s.moduleCut!=null?'返回舱独立飞行 · 与轨道舱及推进舱分离':noFuel?'推进剂耗尽':s.manual?s.pointingError>.01?'调姿中 · 确认指向再点火':'W/S 俯仰 · A/D 偏航 · Q/E 滚转':s.mode==='orbit'?'选择推力方向 · O 离轨返航':'近地点 '+metres(s.periapsis)
 return [name+'  T+'+clock(s.elapsed),hint,s.moduleCut!=null?'返回舱滑行':s.ignited?'发动机关机':'发动机点火']
}
