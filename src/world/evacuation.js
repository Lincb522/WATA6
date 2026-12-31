import {hazardWater,localRisk} from '../hazardMath.js'

const {abs,max,min,cos,sin,atan2,hypot}=Math
const limit=(v,l=0,h=1)=>min(h,max(l,v))
const kinds=new Map()
function responses(kind,ids){
 for(const id of ids.split(' '))kinds.set(id,kind)
}
// Key on the physical effect, not the icon: e.g. ash, harmful vapour
// and smoke share visual primitives, but they do not spread the same way.
responses('vortex','tornado waterspout dustdevil')
responses('storm','typhoon hurricane cyclone downburst squall wind')
responses('water','tsunami surge rogue flood flashflood thaw')
responses('quake','earthquake rupture liquefaction subsea')
responses('slide','rockfall avalanche mudslide landslide pyroclastic')
responses('impact','meteor airburst industrial collapse')
responses('fire','fire wildfire volcano')
responses('plume','smoke gas ashfall sandstorm acid')
responses('shelter','cloudburst lightning hail blizzard icestorm snow pests locust')
responses('cordon','exclusion cleanup spill bridge closure sinkhole subsidence rubble crash aircrash rail shipwreck crowd wildlife')
responses('visibility','smog fog frost cold blackout')
responses('rest','drought heat uv')
responses('watch','geomagnetic solar asteroid debris')
responses('service','medical supply aid recall drinking radio outage records crops livestock ecology erosion seaice marineheat algae flotsam')
export const responseTo=effect=>kinds.get(effect)

function forecast(e,x,z,y,kind){
 const u=x-e.x,v=z-e.z,r=hypot(u,v),h=e.radius
 const along=u*e.dx+v*e.dz,cross=v*e.dx-u*e.dz
 const risk=localRisk(e,x,z)
 const wave=kind==='water',flowing=e.effect==='flashflood'||kind==='slide'
 const corridor=kind==='vortex'||flowing
 const water=wave?max(0,hazardWater(e,x,z)-y):0
 // An approaching front is visible before it hits the current position.
 // Do not send pedestrians into the eye just because it is temporarily calm.
 const lookAhead=e.speed*(flowing?13:kind==='vortex'?24:wave?21:3)
 const threat=along>0?hypot(max(0,along-lookAhead),cross):r
 const buffer=kind==='cordon'?11:kind==='fire'?25:kind==='impact'?34:18
 const spread=min(180,h*(kind==='vortex'?1.44:1.19))+buffer
 let warn=limit((spread-threat)/max(10,spread*.43))
 if(kind==='service')warn*=.72
 if(wave&&e.effect!=='flood'&&e.effect!=='thaw'&&!flowing){
   // Run-up is bounded even if a high inland city is in the map footprint.
   warn*=limit((13-y)/8)
 }
 const rush=max(risk,water>.23?.98:0,warn)
 let dx=u/max(.1,r),dz=v/max(.1,r)
 const side=cross<0?-1:1
 if(corridor&&along> -h&&along<lookAhead+h){
   // Exit the predicted path laterally, including when outrunning a
   // slide would be impossible. Do not choose an unstable sign at zero.
   dx=-side*e.dz+dx*.34;dz=side*e.dx+dz*.34
 }else if(wave&&!flowing&&e.effect!=='flood'&&e.effect!=='thaw'){
   dx=e.dx;dz=e.dz
 }else if(kind==='plume'){
   dx=-side*e.dz-.54*e.dx;dz=side*e.dx-.54*e.dz
 }
 const norm=max(.01,hypot(dx,dz))
 return {risk,water,rush,dx:dx/norm,dz:dz/norm,distance:r}
}

function intent(a,s,e,indoors){
 const {kind,risk,water,rush,distance}=s
 const police=a.faction==='police'||a.staff
 const aid=police&&risk<.52&&water<.28
 const shelter=kind==='storm'||kind==='shelter'||kind==='plume'||kind==='rest'
 const danger=kind==='fire'||kind==='slide'||kind==='impact'||kind==='cordon'||kind==='vortex'||kind==='water'
 const safe=s.escaped>=(kind==='quake'?7:kind==='shelter'?13:kind==='storm'?21:kind==='rest'?6:32)+a.id%5
 const hold=safe&&(!danger||rush<.18||risk<.28&&distance>e.radius+8)
 const quake=kind==='quake'&&risk>.47
 const guard=kind==='impact'&&risk>.69&&e.age<s.alertAt+1.15
 s.cover=shelter||kind==='vortex'
 s.stationary=hold||guard||quake||s.cover&&s.reached||s.stage==='notice'
 s.guide=aid&&(s.stationary||s.escaped>5||indoors)&&s.stage!=='notice'
 s.run=danger||kind==='quake'||kind==='storm'||kind==='plume'||kind==='shelter'
 s.crouch=quake||guard||s.stationary&&s.run&&!s.guide&&kind!=='water'
 let pace=s.run?3.76+.21*e.level+.34*sin(a.seed):1.18
 if(kind==='visibility')pace=.68+.34*(1-risk)
 if(kind==='service')pace=.93
 if(kind==='rest')pace=1.06
 if(kind==='storm')pace*=1-.38*risk
 if(water>.14)pace*=limit(1-water*.66,.22,1)
 if(indoors)pace=min(pace,2.85)
 if(a.hp<55)pace*=.57+.43*limit(a.hp/55)
 if(s.stationary)pace=0
 s.pace=pace
 s.gesture=s.guide?'guide':s.crouch||quake||guard?'brace':kind==='plume'||e.effect==='smog'?'mask':
   kind==='storm'||kind==='shelter'||kind==='vortex'||kind==='rest'?'shield':
   kind==='watch'?'look':s.stage==='notice'?'startle':null
 s.watch=kind==='watch'||kind==='service'
 s.steer=kind!=='visibility'&&kind!=='watch'&&kind!=='service'
 if(s.watch){
   s.run=false;s.crouch=false;s.stationary=s.age<1.4||kind==='watch'&&s.age<4
   if(s.stationary)s.pace=0
 }
 if(s.guide)s.pace=0
}

// All districts call this in the active world coordinates. Sampling is
// staggered; response times and stride speeds are stable per resident.
export function observeIncident(a,load,dt,x=a.x,y=a.y,z=a.z,indoors=false){
 const e=load?.event
 let s=a.evac
 if(!e&&!s)return
 if(e&&(!s||e.serial!==s.serial||e.key!==s.key)){
   const kind=kinds.get(e.effect)
   if(!kind||e.phase>.91&&e.power<.1){a.evac=null;return}
   const r=forecast(e,x,z,y,kind)
   if(r.rush<.12){a.evac=null;return}
   const delay=.19+(.5+.5*sin(a.seed*42.471+a.id*3.7))*(a.faction==='police'?.53:1.42)
   s=a.evac={kind,serial:e.serial,key:e.key,age:0,alertAt:e.age,delay,escaped:0,check:0,stage:'notice',
     cool:0,blink:0,mode:'notice',risk:0,water:0,ox:x,oz:z,...r}
 }
 s.age+=dt;s.check-=dt
 if(e&&s.check<=0){
   Object.assign(s,forecast(e,x,z,y,s.kind))
   s.check=.105+.019*(a.id%6)
   s.ox=e.x;s.oz=e.z
   if(s.risk>.56)s.reached=false
 }
 s.cool=!e||s.rush<.075||e.phase>.91&&e.power<.1?s.cool+dt:0
 if(s.cool>1.28+.17*(a.id%7)){
   a.evac=null;a.path=null;a.escape=null
   a.stuck=0
   return
 }
 s.event=e
 if(s.age<s.delay*.37)return
 if(!e||s.cool>.34){
   s.stage='recover';s.run=s.crouch=s.guide=false
   s.gesture=null;s.stationary=true;s.pace=0
 }else{
   s.stage=s.age<s.delay?'notice':'evacuate'
   s.escaped+=min(5.7,max(0,a.gait??a.speed))*dt
   intent(a,s,e,indoors)
   if(s.stage!=='notice')s.stage=s.guide?'guide':s.crouch?'brace':s.stationary?'shelter':
     s.watch?'observe':s.run?'evacuate':'caution'
 }
 // Blend down the previous IK target before moving from a face guard
 // to an overhead signal. Free running arms carry the rest of the pose.
 if(s.pose!==s.gesture){
   s.blink=max(0,s.blink-dt*6.45)
   if(!s.blink)s.pose=s.gesture
 }
 if(s.pose&&s.pose===s.gesture)s.blink=min(1,s.blink+dt*5.18)
 if(s.watch&&!s.stationary&&s.age>5)return
 if(!a.down&&!a.rising&&s.stage!=='observe'){
   a.pursuing=a.readyWeapon=false
   a.wait=0
 }
 return s
}

// Gameplay damage is integrated over time, separately from the sight of
// an event. Rumours, road closures and aid missions cannot cause injury.
export function exposureLoss(s,dt,underwater=false){
 const e=s?.event
 if(!e||dt<=0||s.risk<.12)return 0
 const f=s.kind
 const dose=f==='fire'?32:f==='impact'?21:f==='slide'?29:
   f==='vortex'?13:f==='quake'?5:f==='plume'?6:
   f==='water'?(underwater?16:s.water>1.23?3:0):
   e.effect==='hail'?2.5:f==='storm'?2:0
 const shelter=s.screened&&f!=='water'&&f!=='quake'?.34:1
 const help=1-.73*limit(e.aid||0)
 return dose*dt*s.risk*s.risk*shelter*help
}

export function carLimit(e,x,z,y,a,speed){
 if(!e||!Number.isFinite(x+z+a))return Infinity
 const kind=kinds.get(e.effect)
 if(kind==='watch'||kind==='rest'||kind==='service')return Infinity
 const metres=min(64,max(8,speed*.68+speed*speed/13.4)),u=cos(a),v=sin(a)
 const X=x+metres*u,Z=z+metres*v
 const broad=kind==='storm'||kind==='visibility'||kind==='shelter'||kind==='plume'
 const here=localRisk(e,x,z),ahead=localRisk(e,X,Z)
 let peak=max(here,ahead)
 if(!broad){
   // Catch a narrow closure or a small fire between the two probes.
   const k=limit((e.x-x)*u+(e.z-z)*v,0,metres)
   peak=max(peak,localRisk(e,x+k*u,z+k*v))
 }
 if(peak<.043)return Infinity
 if(kind==='water'&&max(hazardWater(e,x,z),hazardWater(e,X,Z))>y+.29)return 0
 if(!broad&&peak>.29&&ahead>=here*.92)return 0
 if(kind==='quake'&&here>.47)return 0
 return max(1.25,17-peak*(broad?14:16.4))
}
