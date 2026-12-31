import {getMotor} from './dynamics.js'
import {fleet} from './routes.js'
import {resolve,restore,setupContacts,worldFor} from './contactsWorld.js'
import {scenery} from './contactsArt.js'

// Activation happens on entering the actual scene. Thumbnails, the scripted
// movie, guided launches and old replay frames don't advance collision state.
export function contactScene(scene){
  const draw=scenery(scene)
  return (d,hero,camera,weather,vehicle)=>{
    const world=d&&!d.lunar&&!d.preview&&!d.deck&&!d.runway&&!d.launch&&(!d.orbital||d.job)&&!d.airReturn&&!d.returnFlight?
      setupContacts(d,vehicle?.size):null
    draw(d,world,hero)
  }
}

export function rescue(d){
  if(!d||d.deck||d.runway||d.launch||d.orbital&&!d.job||d.returnFlight||d.airReturn)return restore(d)
  const bike=d.id==='bike'
  const sim=getMotor(d,bike?'bike':d.region,bike?1.81:fleet[d.id].bound)
  return restore(d,sim.body,sim.height)
}

// The bicycle camera owns its longitudinal integration. Apply the swept
// correction once after that tick, including the over-water flying path.
export function cycleContacts(q,h){
  if(!(h>0))return
  q.damage??=0
  const world=worldFor(q)??setupContacts(q,[2.16,2.42,1.28])
  if(q.route>0&&q.route<=.93)return
  const flying=q.route>.93,body=flying?null:getMotor(q,'bike',1.81).body
  if(q.disabledAt&&q.t-q.disabledAt>1.46||q.stuck>.89){rescue(q);return}
  const y=flying?q.height:0,z=flying?q.lane:q.z,v=[q.velocity,flying?q.vertical:0,q.vz]
  world.bounds[0].r[2]=flying?1.74:.64+.6*(q.spread||0)
  const from=[q.x-v[0]*h,y-v[1]*h,z-v[2]*h]
  const out=resolve(q,world,from,[q.x,y,z],v,h,95,!flying)
  if(q.damage>.22)q.velocity=Math.max(0,q.velocity-h*.31*q.damage)
  if(!out.hit)return
  q.travel+=out.p[0]-q.x;q.x=out.p[0]
  q.velocity=Math.max(0,Math.min(12.25,out.v[0]))
  q.vz=Math.min(4.24,Math.max(-4.24,out.v[2]))
  if(flying){
    q.lane=Math.min(3.18,Math.max(-4.16,out.p[2]))
    q.height=Math.min(72,Math.max(.27,out.p[1]))
    q.vertical=out.v[1]
  }else{
    const bound=1.81-.61*(q.spread||0)
    q.z=Math.max(-bound,Math.min(bound,out.p[2]))
    body.position.x=q.travel;body.position.z=q.z
    body.velocity.x=q.velocity;body.velocity.z=q.vz
  }
  if(q.physics)q.physics.impact=Math.max(out.shock,q.physics.impact)
}
