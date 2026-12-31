import assert from 'node:assert/strict'
import {models} from '../src/world/airlinePlan.js'
import {civilMatch,classOf,civilSeries,frameAircraft} from '../src/civilFleet.js'

const codes=(...args)=>civilMatch(models,...args).map(m=>m.code)
assert.equal(models.length,96)
assert.equal(new Set(codes()).size,models.length)
for(const term of ['a-350','空客 A350','Airbus A350'])assert.deepEqual(codes(term),['A359','A35K'])
for(const term of ['波音 B738','Boeing 737-800','b737.800'])assert.deepEqual(codes(term),['B738'])
assert.deepEqual(codes('comac c919'),['C919'])
assert.deepEqual(codes('arj-21'),['AJ27'])
assert.deepEqual(codes('','ATR','prop'),['AT43','AT45','AT46','AT72','AT75','AT76'])
assert.deepEqual(codes('','ATR','jet'),[])
assert.deepEqual(codes('a380','','wide'),['A388'])
assert.deepEqual(codes('','波音','prop'),[])
assert.deepEqual(codes('not+a+plane'),[])

const areas=[[844/390,{w:.64,h:1,dx:.36,dy:0}],[390/844,{w:1,h:.51,dx:0,dy:.49}]]
const angles=[[.75,.315],[0,.034],[Math.PI/2,.067],[0,1.564]]
let n=0
for(const aircraft of models){
  assert.ok(codes(aircraft.code,civilSeries(aircraft),classOf(aircraft)).includes(aircraft.code),aircraft.code)
  for(const [aspect,area] of areas)for(const [az,el] of angles){
    const frame={course:{}}
    frameAircraft(frame,{aircraft,az,el,zoom:1},aspect,area,1)
    assert.ok([...frame.cam,...frame.at].every(Number.isFinite))
    const distance=Math.hypot(...frame.cam.map((v,i)=>v-frame.at[i]))
    assert.ok(distance>Math.max(aircraft.length,aircraft.span)*.5,aircraft.code)
    assert.equal(frame.course.gearDown,1)
    assert.ok(frame.course.flaps>0)
    n++
  }
}
console.log(models.length,'civil aircraft, search, filters and',n,'framing checks passed')
