import assert from 'node:assert/strict'
import {surveyRoads} from '../src/world/surveyRoads.js'
import {surveyTraffic} from '../src/world/surveyTraffic.js'
import {streetPlan,roadPaint,lightState,nextTurn} from '../src/world/surveyJunction.js'
import {readFileSync} from 'node:fs'
import {cities} from '../src/world/continent.js'
import {surveyed} from '../src/world/citySurvey.js'
const data={roads:[[2,-135,0,0,0,135,0],[2,0,-148,0,0,0,148]],buildings:[]}
const network=surveyRoads(data)
const edges=[...network.nearby(0,0,1)].sort((a,b)=>a.id-b.id)
const signals=[]
for(const e of edges){
 const plan=streetPlan(network,e)
 const a=plan.first||plan.last
 assert(a.light&&a.goesThrough)
 assert.equal(a.key,0)
 signals.push(a)
 let lines=0
 roadPaint(plan,e,0,e.length,(a,b,at,w,color)=>{
   const distance=e.x||e.z?e.length-b:a
   assert(distance>7.6,'no paint through crossroads')
   assert(color!==0xf2b64e||distance>12.9,'median cleared before stripe')
   assert(a<b)
   lines++
 })
 assert(lines>16)
}
for(let i=0;i<72;i+=.25){
 const [a,b,c,d]=signals.map(s=>lightState(s,i))
 assert(a===b&&c===d&&!(a!==2&&c!==2),'conflicting streams')
}
const disconnected=surveyRoads({roads:[[2,-72,0,72,0],[2,0,-72,0,72]],buildings:[]})
const crossing=streetPlan(disconnected,disconnected.nearest(-45,0).edge)
assert.equal(crossing.runs.length,2)
assert.equal(crossing.first,null)
assert.equal(crossing.last,null)
assert.deepEqual(disconnected.path(-45,0,{x:0,z:45}),[])
const divided=surveyRoads({roads:[[3,-82,0,82,0],[3,82,8,-82,8]],buildings:[]})
let yellow=0
for(const e of divided.nearby(0,0,30)){
 const plan=streetPlan(divided,e)
 assert.equal(plan.pairs[0].dir,-1)
 roadPaint(plan,e,0,e.length,(a,b,side,w,color)=>{
   if(color===0xf2b64e){yellow++;assert(Math.abs((e.z+side*e.u)-4)<.16)}
 })
}
assert.equal(yellow,2,'exactly one double median on divided avenue')
const flow=surveyTraffic(data,0,true,()=>0)
const car={x:-42,z:3.34,a:0,e:edges[0],dir:1,n:93,lane:3.34,w:4.34,speed:11,pace:12,travel:0}
const p={x:0,z:0,air:true}
flow.cars.push(car)
for(let i=0;i<300;i++){
 flow.cars.splice(1)
 flow.people.splice(0)
 flow.step(.025,17+i*.025,p,false,()=>{})
 assert(car.n<=signals[0].bar-2.669,'red crossing')
}
assert(Math.abs(car.n-signals[0].bar+2.67)<.01&&car.speed<.01,'car stopped before bar')
for(let i=0;i<200;i++){
 flow.cars.splice(1)
 flow.people.splice(0)
 flow.step(.025,36+i*.025,p,false,()=>{})
}
assert(car.x>0,'car passed green')
assert.equal(nextTurn([],0),'道路未连通')
assert.equal(nextTurn([[0,0],[0,3],[75,3],[75,-90]],0),'75 m 后左转')
assert.equal(nextTurn([[0,0],[0,3],[75,3],[75,90]],0),'75 m 后右转')
assert.equal(nextTurn([[0,0],[0,3],[-100,3]],0),'请掉头')
assert.equal(nextTurn([[0,0],[0,3],[100,3]],0),'沿路直行')
const stats={cities:0,edges:0,stops:0,lights:0}
for(const site of cities.filter(surveyed)){
 const d=JSON.parse(readFileSync(new URL('../plateau-data/cities/'+site.id+'.json',import.meta.url)))
 const n=surveyRoads(d)
 stats.cities++
 for(const edge of n.nearby(0,0,600)){
   const plan=streetPlan(n,edge)
   stats.edges++
   for(const [lo,hi] of plan.runs)assert(lo>=0&&lo<hi&&hi<=edge.length)
   for(const a of [plan.first,plan.last]){
     if(!a||a.omit)continue
     assert(a.bar>0&&a.bar<edge.length)
     stats.stops++
     if(a.light)stats.lights++
   }
 }
}
assert(stats.stops>0&&stats.lights>0)
console.log('PASS paint, signals, braking, guidance and city centre checks',stats)
