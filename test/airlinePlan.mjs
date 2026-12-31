import assert from 'node:assert/strict'
import {models,airports,airport,point,plane,schedule,manifest,dispatch} from '../src/world/airlinePlan.js'
import {buildCivil} from '../src/airliner.js'
import {createEconomy} from '../src/world/economy.js'
import {range} from '../src/world/flightLog.js'
import {runway} from '../src/world/geo.js'
import {worldScenes} from '../src/world/warmWorld.js'
import * as T from 'three'
const frames=new Set(worldScenes().map(s=>s.aircraft?.code).filter(Boolean))
assert.equal(frames.size,models.length)
for(const m of models){
  assert(frames.has(m.code))
  const kit=buildCivil(m)
  for(const gearDown of [0,1]){
    kit.update({t:13,gearDown,flaps:gearDown,throttle:.8})
    kit.group.updateMatrixWorld()
    const bounds=new T.Box3().setFromObject(kit.group,true)
    assert(bounds.min.toArray().concat(bounds.max.toArray()).every(Number.isFinite))
    assert(bounds.getSize(new T.Vector3()).z>m.span*.98,m.code)
    if(gearDown)assert(Math.abs(bounds.min.y+m.clearance)<.1,m.code+' wheel contact '+bounds.min.y)
  }
  kit.dispose()
}
const routes=new Set()
for(const from of airports){
 const list=schedule(from.id)
 assert.equal(list.length,airports.length-1)
 for(const row of list){
   const model=plane(row.model)
   assert(row.meters/1000<=model.range,row.code)
   const t=manifest(row,model),leg=dispatch(t)
   assert(t.passengers>0&&t.passengers<=model.seats)
   assert.equal(airport(t.id),leg.to)
   assert.equal(leg.from,from)
   assert(!routes.has(t.code))
   routes.add(t.code)
   assert(range(leg.evaluate(0),point(leg.from,leg.from.spawn))<.02)
   assert(range(leg.evaluate(leg.length),point(leg.to,leg.to.id==='island'?1130:610))<.02)
   assert.equal(leg.evaluate(leg.length).phase,'抵达')
   assert.equal(leg.evaluate(leg.length).target,0)
   assert(leg.liftoff<leg.landing)
   for(let i=0;i<=12;i++){
     const p=leg.evaluate(leg.length*i/12)
     assert([p.lon,p.lat,p.alt,p.yaw,p.target,p.pitch,p.gear].every(Number.isFinite),row.code)
   }
 }
}
const island=airport('island')
assert(runway(island.spawn,island.strip)&&runway(-385,island.strip)&&runway(1130,island.strip))
const bank=createEconomy({storage:null}),before=bank.balance
assert.equal(bank.flight('wa-test',401,'飞行结算'),401)
assert.equal(bank.flight('wa-test',401,'飞行结算'),0)
assert.equal(bank.balance,before+401)
console.log('PASS',models.length,'airframe bounds, gear and warm catalogue;',routes.size,'routes; single flight payout')
