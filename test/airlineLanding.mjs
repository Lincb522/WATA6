import {Box3} from 'three'
import {buildCivil} from '../src/airliner.js'
import assert from 'node:assert/strict'
import {airports,schedule,models,plane,manifest,dispatch,point} from '../src/world/airlinePlan.js'
import {approachDistance,setApproach} from '../src/world/airlineShortcuts.js'
import {offset} from '../src/world/geoid.js'
import {ground as coast} from '../src/world/geo.js'
import {highways,roadHeight} from '../src/world/roadGraph.js'
import {pointHeight} from '../src/world/continent.js'

const {abs,min,max,sin,cos}=Math
const near=(a,b,e=1e-6)=>assert(abs(a-b)<e,a+' != '+b+' tolerance '+e)
const sample=(leg,s)=>leg.evaluate(s)
function checkFix(leg,s,x){
 const p=sample(leg,s),to=leg.to,[u,v]=offset(to.ref,p.lon,p.lat)
 near(u,x,1e-5)
 near(v,to.strip,.001)
 near(p.yaw,0,.0001)
 return p
}
highways()
let legs=0,cases=0,shortest=Infinity,longest=0
const tiles=new Map()
for(const from of airports)for(const row of schedule(from.id)){
 const leg=dispatch(manifest(row,plane(row.model))),env=leg.landingProfile
 const begin=sample(leg,leg.finalStart),before=sample(leg,leg.finalStart-.00001)
 for(const name of ['target','alt','pitch','gear','yaw'])near(begin[name],before[name],.0001)
 near(begin.altOffset,0,.0001)
 near(begin.yaw,0,.0001)
 assert(begin.landingState&&!begin.landingState.main)
 const quick=approachDistance(leg,true)
 assert(leg.finalStart<=approachDistance(leg)&&approachDistance(leg)<quick)
 const q=sample(leg,quick)
 assert(q.landingState.rollTime< -11&&q.landingState.rollTime> -21)
 const touch=checkFix(leg,leg.landing,env.touchX)
 near(touch.landingState.rollTime,0)
 assert(touch.ground&&touch.landingState.main&&!touch.landingState.nose)
 near(touch.target,env.vTouch)
 near(touch.alt,leg.to.level)
 const exit=checkFix(leg,leg.rolloutEnd,env.exitX)
 assert(exit.landingState.exitReady&&exit.landingState.nose)
 near(exit.target,7.5)
 near(exit.landingState.rollTime,env.rollSeconds)
 near(exit.landingState.reverse,0)
 near(exit.landingState.spoiler,0)
 near(leg.advance(quick,-q.landingState.rollTime),leg.landing,.0001)
 near(leg.advance(quick,env.rollSeconds-q.landingState.rollTime),leg.rolloutEnd,.0001)
 const end=checkFix(leg,leg.length,env.stopX)
 assert.equal(end.target,0)
 assert.equal(end.phase,'抵达')
 assert.equal(leg.advance(quick,400),leg.length)
 legs++
}
for(const to of airports){
 const from=to.id==='island'?'city':'island'
 const route=schedule(from).find(v=>v.id===to.id)
 const high={local:p=>offset(to.ref,p.lon,p.lat),ground:()=>to.level}
 for(const m of models){
   const t=manifest(route,m)
   const plan=dispatch(t),env=plan.landingProfile
   const d={world:{clearance:m.clearance},aircraft:{...m,passengers:t.passengers},id:'airliner',serviceGoal:point(to)}
   const run={plan,d,t}
   setApproach(run,high,()=>{},true)
   assert(d.crew&&d.serviceLeg&&run.skipped&&!d.world.ground)
   assert(d.landingState&&!d.landingState.main)
   assert(env.vTouch<env.vRef&&env.vTouch>30&&env.vRef<105)
   assert(env.brakeDemand>0&&env.brakeDemand<1)
   const flare=env.sample(-env.flareDistance),before=env.sample(-.0001)
   assert(flare.pitch<before.pitch&&before.pitch<.1)
   near(-before.vertical,env.sinkRate,.0001)
   assert(env.sinkRate<1.3&&env.sinkRate>.4)
   const early=env.sample(env.advance(0,.34)),front=env.sample(env.advance(0,env.noseTime+.32))
   assert(early.compression>.3&&!early.nose&&early.noseSquat===0)
   assert(front.nose&&front.noseCompression>.3&&front.pitch<early.pitch&&front.spoiler>.99)
   assert(front.reverse>0&&front.brake>0)
   const h=m.clearance-.7*m.radius,axle=.053*m.length+(m.span>30?min(m.radius*.195,.51)*1.095:0)
   for(const state of [early,front]){
     // Wheel clearance with the same local axis and strut scaling as buildCivil.
     const y=m.clearance+state.altOffset
     near(y-axle*sin(state.pitch)-(m.clearance-h*state.mainSquat)*cos(state.pitch),0)
     const noseGap=y+.316*m.length*sin(state.pitch)-(m.clearance-h*state.noseSquat)*cos(state.pitch)
     if(state.nose)near(noseGap,0)
     else assert(noseGap>.1)
   }
   let v=Infinity
   for(const f of [0,.01,.05,.1,.25,.5,.75,.9,.999,1]){
     const t=env.rollSeconds*f,q=env.advance(0,t),st=env.sample(q)
     near(st.rollTime,t,.0001)
     assert(st.speed<v&&st.speed>=7.5-.0001)
     assert(st.compression>=0&&st.compression<=1)
     assert(st.mainSquat<=.11&&st.noseSquat<=.11)
     v=st.speed
   }
   shortest=min(shortest,env.rollSeconds);longest=max(longest,env.rollSeconds)
   if(m.code==='B748'){
     // Check terrain along the approach after highway profiling. Database
     // elevations may differ from the game's airport reference surface.
     for(let q=-2400;q<=env.exitX-env.touchX;q+=4){
       const x=env.touchX+q,p=point(to,x),g=to.id==='island'?coast(x,to.strip):
         roadHeight(p.lon,p.lat,pointHeight(tiles,p.lon,p.lat),true)
       assert(g<=to.level+env.sample(q).agl+.001,to.id+' runway intrusion '+q)
     }
   }
   cases++
 }
}
// Check the rendered airframe at both compression peaks. The interior-only
// window frame stays hidden during exterior camera shots.
for(const m of models){
 const kit=buildCivil(m),t=manifest(schedule('city').find(r=>r.id==='island'),m)
 const profile=dispatch(t).landingProfile
 const bounds=new Box3(),meshBounds=new Box3()
 try{
   for(const time of [0,.3,profile.noseTime,profile.noseTime+.25,profile.rollSeconds]){
     const q=profile.advance(0,time),st=profile.sample(q)
     kit.update({t:time,throttle:st.power,landingState:st,gearDown:1,grounded:true,flaps:st.flaps,travel:q})
     kit.group.rotation.z=st.pitch
     kit.group.position.y=m.clearance+st.altOffset
     kit.group.updateMatrixWorld(true)
     bounds.makeEmpty()
     kit.group.traverseVisible(o=>{if(o.isMesh)bounds.union(meshBounds.setFromObject(o,true))})
     assert(abs(bounds.min.y)<.04,m.code+' visible airframe runway contact '+bounds.min.y)
   }
 }finally{kit.dispose()}
}
// Compare large time steps with fractional frame steps across touchdown.
for(const code of ['DHC6','C919','A388','B748']){
 const row=schedule('island').find(r=>r.id==='lhacity')
 const leg=dispatch(manifest(row,plane(code)))
 const start=approachDistance(leg,true),t=-leg.evaluate(start).landingState.rollTime+6.78
 for(const count of [11,75,240,1300]){
   let s=start
   for(let i=0;i<count;i++)s=leg.advance(s,t/count)
   near(s,leg.advance(start,t),.0005)
 }
}
console.log('PASS',legs,'routes,',cases,'airport/airframe pairs, rollout',shortest.toFixed(1),'to',longest.toFixed(1),'s, aligned gear contact and frame-independent taxi handoff')
