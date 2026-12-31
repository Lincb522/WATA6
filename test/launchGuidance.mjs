import assert from 'node:assert/strict'
import {initialState,orbitHeight,orbitSpeed,propagate} from '../src/spacePhysics.js'
import {guideLaunch,initLaunch,launchPayload,stageDv} from '../src/launchGuidance.js'
import {missionCommand,missionTick,startLaunch} from '../src/orbitalFlight.js'

const near=(a,b,d=1e-5)=>assert(Math.abs(a-b)<=d,`${a} != ${b} ± ${d}`)
const idle=new Set()
function launch(id,dt){
 const s=initialState(id,0)
 initLaunch(s)
 let maxQ=0,maxLoad=0
 const events=[]
 const initialMass=s.mass
 let spent=0,dropped=0
 for(let i=0;s.elapsed<680&&!s.inserted;i++){
   const stage=s.stage,mass=s.mass,position=s.position.slice(),velocity=s.vector.slice()
   const controls=guideLaunch(s,dt)
   // No manoeuvre, including insertion or crossing a stage boundary,
   // may assign a position or velocity before the force integration.
   assert.deepEqual(s.position,position)
   assert.deepEqual(s.vector,velocity)
   if(stage!==s.stage){
     events.push(s.elapsed)
     const cut=s.separations[stage]
     if(id==='shuttle'&&stage===1||id==='starship'&&stage!==1){
       assert.equal(cut,undefined)
       near(s.mass,mass)
     }else{
       near(mass-s.mass,cut.mass)
       dropped+=cut.mass
       near(cut.elapsed,s.elapsed)
     }
     if(s.stage===3){
       if(id==='starship')assert(s.fuel>63000)
       else near(s.mass,launchPayload(id).mass)
       assert(s.periapsis>60000&&s.periapsis<68000)
     }
   }
   for(const key of [3,4]){
     const release=s.separations[key]
     if(release?.elapsed===s.elapsed)dropped+=release.mass
   }
   spent+=controls.flow*dt
   propagate(s,dt,controls)
   near(s.mass,initialMass-spent-dropped)
   assert(s.height>=0&&s.mass>0&&s.fuel>=0&&s.fuel<=s.capacity&&s.boosterFuel>=0)
   assert(Number.isFinite(stageDv(s))&&stageDv(s)>=0)
   maxQ=Math.max(maxQ,s.q)
   maxLoad=Math.max(maxLoad,s.load)
 }
 assert.deepEqual(events.length,3)
 assert(events[2]>events[1]&&events[1]>events[0])
 assert(s.inserted&&s.energy<0&&s.eccentricity<.0002)
 assert(maxQ>20000&&maxQ<40000&&maxLoad<3.11)
 assert(s.fuel>0&&s.fuel<s.capacity)
 near(s.mass-s.fuel,launchPayload(id).mass-launchPayload(id).capacity)
 near(s.height,orbitHeight,200)
 near(s.vx,orbitSpeed(s.height),.31)
 near(s.vy,0,.31)
 return s
}
for(const id of ['rocket','shuttle','starship']){
 const coarse=launch(id,.1),fine=launch(id,1/30)
 near(coarse.elapsed,fine.elapsed,1)
 near(coarse.fuel,fine.fuel,id==='starship'?450:1)
 near(coarse.periapsis,fine.periapsis,100)
 // Interrupt the guidance loop after max Q. The revised trajectory
 // must take longer and retain the actual out-of-plane velocity.
 const d={id,t:0},s=startLaunch(d)
 missionCommand(d,'action')
 s.rate=24
 while(s.elapsed<175&&s.phase!=='crashed')missionTick(d,.05,idle)
 missionCommand(d,'throttle',.5)
 const steer=new Set(['right'])
 for(let i=0;i<160;i++)missionTick(d,.05,i<60?steer:idle)
 assert(s.manual&&s.heading<-.1&&s.airNorth<0)
 missionCommand(d,'manual')
 s.rate=24
 while(s.elapsed<720&&d.launch&&s.phase!=='crashed')missionTick(d,.05,idle)
 assert(s.inserted&&s.insertedAt>coarse.elapsed+3&&s.inclination>.002)
 near(s.height,orbitHeight,200)
}
// Throttling below liftoff holds the rocket. Once it leaves the pad,
// cutting thrust makes a failed ascent ballistic, without fuel loss.
{
 const d={id:'rocket',t:0},s=startLaunch(d)
 missionCommand(d,'throttle',0)
 missionCommand(d,'action')
 for(let i=0;i<120;i++)missionTick(d,.05,idle)
 near(s.height,0)
 near(s.fuel,s.capacity)
 missionCommand(d,'throttle',1)
 for(let i=0;i<180;i++)missionTick(d,.05,idle)
 assert(s.height>100)
 const fuel=s.fuel
 missionCommand(d,'throttle',0)
 for(let i=0;i<600&&s.phase!=='crashed';i++)missionTick(d,.05,idle)
 assert.equal(s.phase,'crashed')
 near(s.fuel,fuel)
}
// Dropping all four liquid pods early discards their unused fuel.
// The independently fed core remains lit until a second command.
{
 const s=initialState('rocket',0)
 initLaunch(s)
 s.manual=true
 s.action=true
 const c=guideLaunch(s,.1)
 assert.equal(s.stage,1)
 assert(c.thrust>0)
 near(s.mass,312170)
 near(s.separations[0].mass,175200)
 propagate(s,.1,c)
 const next=guideLaunch(s,.1)
 assert.equal(s.stage,2)
 near(next.thrust,0)
 near(s.mass,116970)
}
// A high perigee on an escape trajectory is not a captured orbit.
{
 const s=initialState('rocket',orbitHeight,12000)
 initLaunch(s)
 Object.assign(s,{stage:3,manual:true,throttle:0,...launchPayload('rocket')})
 s.fuel=s.capacity
 guideLaunch(s,.1)
 assert(!s.inserted)
}
console.log('Launch mass conservation, staging, gravity turn, orbital insertion and manual control passed')

// An already powered manual insertion must not silently cut the main engine.
for(const id of ['starship','rocket']){
 const s=initialState(id,orbitHeight)
 initLaunch(s)
 Object.assign(s,{stage:3,manual:true,throttle:.57,elapsed:42,...launchPayload(id)})
 s.fuel=s.capacity
 const c=guideLaunch(s,.1)
 assert(s.inserted&&c.thrust>0)
 near(s.throttle,.57)
}
