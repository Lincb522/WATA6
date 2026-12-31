import assert from 'node:assert/strict'
import {departure,fleet,localX,pilot,travelFrame} from '../src/routes.js'
import {initialize,simulator} from '../src/world/motion.js'
import {ground,runway} from '../src/world/geo.js'
import {beginAirReturn,tickAirReturn,airReturnInfo,airReturnCommand} from '../src/airReturn.js'

const aircraft=Object.values(fleet).filter(a=>a.region==='alps')
const normal=new Set(),dt=1/20
function fly(a,island,goAround){
 const d=departure(a.id),v=a.cruise
 if(island)d.world={x:243,z:-278,y:230,a:1.15,ground:false,clearance:1.6}
 else Object.assign(d,{start:24019,lane:-28,alt:1210,wide:true})
 const x=d.world?.x??localX(d.start+d.travel),z=d.world?.z??d.lane
 beginAirReturn(d)
 const p=d.airReturn
 assert.equal(x,p.x);assert.equal(z,p.z)
 assert.equal(p.runway,island?'27':'09')
 assert.equal(p.rate,1)
 assert.equal(airReturnInfo(d).length,3)
 const phases=new Set(),input=new Set()
 let peakFan=0,fast=false,steps=0,touch=false,retry=false
 airReturnCommand(d)
 while(d.airReturn&&steps++<7000){
   const {x,z,height}=p,before=d.speed
   if(goAround&&p.phase==='approach'&&!retry){
     if(goAround==='manual'){airReturnCommand(d);assert.equal(p.phase,'missed')}
     else input.add(goAround)
   }
   if(p.phase==='missed'&&!retry){input.clear();retry=true;airReturnCommand(d)}
   tickAirReturn(d,dt,input,v,ground)
   const elapsed=p.rate*dt
   fast ||= p.rate>1
   assert(Number.isFinite(p.height+p.x+p.z+d.speed+d.vertical))
   assert(Math.hypot(p.x-x,p.z-z)<(Math.max(before,d.speed)+5)*elapsed+.03,a.id+' discontinuous position')
   assert(Math.abs(p.height-height)<elapsed*30+.01,a.id+' discontinuous altitude')
   if(island){
      assert(Math.abs(p.x-d.world.x)+Math.abs(p.z-d.world.z)<.01)
      assert(p.height>=ground(p.x,p.z)-.01)
   }else{
      assert(Math.abs(localX(p.x)-localX(d.start+d.travel))<.01)
      assert(Math.abs(p.z-d.lane)<.01)
   }
   peakFan=Math.max(peakFan,d.vtol)
   phases.add(p.phase)
   if(p.phase==='rollout'&&!touch){
      assert(p.gear>.99&&p.height===0&&p.rate===1)
      assert(Math.abs(p.z-p.line)<.3)
      assert(island?runway(p.x,p.z):p.x>0&&p.x<608)
      assert.equal(d.physics.contacts,3)
      assert(d.physics.impulse>0)
      assert(Math.abs(p.x-p.touch)<3)
      touch=true
      airReturnCommand(d)
   }
 }
 assert(fast&&touch&&phases.has('approach'),a.id+' has no landing')
 assert(p.hover?phases.has('hover')&&phases.has('sink'):phases.has('flare'))
 if(p.fan)assert(peakFan>.98)
 assert.equal(p.misses,goAround?1:0)
 assert.equal(d.speed,0)
 assert.equal(d.airReturn,null)
 if(island)assert(d.world.ground&&d.world.landed)
 else assert.equal(d.runway.phase,'parked')
}
for(const a of aircraft)for(const island of [false,true])fly(a,island)
for(const action of ['right','slower','gas','manual'])fly(fleet.j35,true,action)
fly(fleet.f35,false,'manual')
const d=departure('jet')
d.deck={}
beginAirReturn(d)
assert(!d.airReturn)
d.deck=null
beginAirReturn(d)
for(let i=0;i<96;i++)tickAirReturn(d,dt,normal,fleet.jet.cruise)
beginAirReturn(d)
for(let i=0;d.airReturn&&i<1200;i++)tickAirReturn(d,dt,normal,fleet.jet.cruise)
assert(!d.airReturn&&Math.abs(d.lane)<24&&!d.runway)
console.log(aircraft.length+' airframes × 2 airports, 5 go-arounds, carrier exclusion and manual handoff passed')

const craft={size:[12,5,7],seat:[1,1,0,1],groundHeight:1.65}
const weather={wind:.21,wet:0,night:0}
const gas=new Set(['gas'])
for(const id of ['jet','j35','f35','canard','plane']){
 const d=departure(id)
 for(let i=0;i<600;i++)pilot(d,dt,gas,false)
 const air=travelFrame(d,1.6,weather,craft).course.sonic
 assert(air.velocity===d.speed&&air.height===53+d.alt)
 assert(id==='plane'?air.mach<.25:air.mach>1&&air.mach<1.5)
 beginAirReturn(d);airReturnCommand(d)
 let speed=d.speed,steps=0
 while(d.airReturn&&steps++<2400){
   const p=d.airReturn
   pilot(d,dt,normal,false)
   if(speed>130)assert(d.speed<=speed&&speed-d.speed<dt*p.rate*22)
   speed=d.speed
   const f=travelFrame(d,1.6,weather,craft)
   assert([f.x,f.y,f.z,f.yaw,f.pitch,f.lean,...f.cam,...f.at].every(Number.isFinite))
   if(d.airReturn)assert.equal(f.course.gearDown,d.airReturn.gear)
 }
 assert.equal(d.runway?.phase,'parked')
}
await initialize()
const sim=simulator([],{update(){},obstacles:[]},()=>{},ground)
try{
 const d=departure('j35')
 d.world={x:100,z:-352,y:292,a:.31,course:.31,ground:false,clearance:1.65,grade:0,intro:0}
 beginAirReturn(d);airReturnCommand(d)
 for(let i=0;i<2550&&d.airReturn;i++)sim.step(d,dt,normal,craft,false)
 assert(d.world.landed&&d.world.ground&&runway(d.world.x,d.world.z))
 for(let i=0;i<100;i++)sim.step(d,dt,new Set(['faster']),craft,false)
 assert(!d.world.ground&&d.world.y>4)
}finally{sim.dispose()}
console.log('Reheat, supersonic recovery, Rapier island landing and departure passed')
