import {airport,airports,point} from './airlinePlan.js'
import {range} from './flightLog.js'
import {flightControls} from '../airControl.js'

export function departureAirport(w,high){
 if(!w.highland)return 'island'
 if(airport(w.city))return w.city
 const here=high.pos(w)
 return airports.reduce((a,b)=>range(here,point(a))<=range(here,point(b))?a:b).id
}

export function departureBlocked(d){
 const w=d?.world
 if(!w||w.practice||w.inside||w.boarding||w.dispatching||w.airborne||w.stun>0||w.knocked||w.bodyImpact)
   return '请先结束当前动作，再打开快捷航班'
 if(d.serviceGoal||d.passenger)return '航班进行中，可用「快速降落」前往目的地'
 if(w.swimming||!w.foot&&(d.region==='reef'||d.region==='alps'&&!w.ground))
   return '请先返回地面，再打开快捷航班'
 if(!w.foot&&Math.abs(d.speed)>1.5)return '请先停稳，再打开快捷航班'
 return ''
}

// Stay inside the last straight segment even on short island services.
// This is also the part of the scheduled descent with gear fully extended.
export function approachDistance(plan,short=false){
 const straight=plan.landing-plan.waypoints.at(-3).s
 // Keep ~15 seconds of aligned inbound flight even on lighter aircraft.
 const inbound=short?Math.min(1270,Math.max(715,plan.landingProfile.vRef*15)):2300
 return plan.landing-Math.min(inbound,straight*.88)
}

export function canApproach(run){
 const {d,plan}=run
 return !run.skipped&&!d.unloading&&!run.landOK&&(!d.crew||d.serviceLeg.s<approachDistance(plan))
}

// Reposition only the existing flight. Replacing the vehicle via spawn()
// would lose the current pilot, cabin, manifest and in-flight navigation.
export function setApproach(run,high,rebase,short=false){
 const {plan,d}=run,w=d.world,s=approachDistance(plan,short),p=plan.evaluate(s)
 if(short)d.crew=true
 const st=p.landingState
 const [x,z]=high.local(p),floor=high.ground(x,z),y=Math.max(p.alt,floor)+w.clearance+.09+p.altOffset
 const inland=plan.to.id!=='island'
 Object.assign(w,{x,z,y,a:p.yaw,course:p.yaw,floor,aglBase:floor,ground:false,landed:false,started:true,yawKick:0,
   highland:inland,inland,surveyBlend:Number(inland)})
 Object.assign(d,{alt:y-53,speed:p.target,accel:st.acceleration,vertical:st.vertical,bank:0,climb:p.pitch,
   landingState:d.crew?st:null,
   foil:null,navigator:null,airReturn:null,targetAlt:undefined,unloading:false,action:0,boost:0,brake:0,helm:0,reverse:false})
 const f=flightControls(d)
 d.throttle=st.power
 d.rpm=.15+d.throttle*.8
 Object.assign(f,{gearMode:1,gear:1,setting:2,device:1,flaps:1,spool:d.throttle,
   power:d.throttle,pitch:p.pitch,flightPath:Math.atan2(d.vertical,p.target)})
 d.serviceLeg=d.crew?{s,length:plan.length,rate:1}:null
 Object.assign(run,{airborne:true,landOK:false,previousGround:false,end:1,phase:p.phase,index:0,skipped:true})
 // Exclude the teleport from velocity, ETA and the travelled-distance log.
 const leg=high.flight
 if(leg?.destination===d.serviceGoal){
   leg.last={lat:p.lat,lon:p.lon}
   leg.trail.push(leg.last)
   leg.remaining=range(leg.last,d.serviceGoal)
   leg.progress=Math.max(0,1-leg.remaining/Math.max(1,leg.total))
   leg.closure=0;leg.eta=null;leg.arrived=false;leg.held=0
 }
 rebase(w)
}

export function flightReward(run,direct,eco){
 const {t,d}=run
 if(direct||run.skipped||!d.unloading||t.role==='passenger')return 0
 return eco.flight(t.ref,t.wage,'客运 '+t.code+' · '+t.destination)
}
