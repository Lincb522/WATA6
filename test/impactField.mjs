import assert from 'node:assert/strict'
import {initialize,simulator} from '../src/world/motion.js'
import {hazards,lookup} from '../src/world/hazardCatalog.js'
import {initScenario,response} from '../src/world/hazardResponse.js'
import {impactClass,impactAt,bodyForce} from '../src/impactField.js'
import {departure} from '../src/routes.js'
import {locate,evolve} from '../src/hazardMath.js'
import {hazardLoad} from '../src/world/disaster.js'
const ground=()=>0,at={x:0,y:.048,z:0,a:0,floor:0}
const start=(key,level=5)=>locate(initScenario(lookup(key),level),at,0,ground)
for(const key of response.keys())assert(impactClass(key),key)
for(const h of hazards){
 for(const level of [1,5]){
   const e=locate(initScenario(h,level),at,0,ground)
   for(const fraction of [0,.03,.18,.205,.4,.7,.9,1]){
     evolve(e,at,fraction*e.duration)
     for(const [x,y,z] of [[e.x,e.y,e.z],[0,0,0],[e.x+12,2,e.z+7],[100000,50,100000]]){
       const f=impactAt(e,x,y,z)
       assert(f.kind,h.key)
       for(const n of Object.values(f))if(typeof n==='number')assert(Number.isFinite(n),h.key)
       for(const mass of [1,69,1290,28000]){
         const g=bodyForce(f,8,-1,7,mass,1.45)
         assert(Object.values(g).every(Number.isFinite),h.key)
       }
       if(x===100000)assert.equal(f.force,0,h.key)
     }
   }
 }
}
const storm=start('tornado')
evolve(storm,at,14.58)
const core=impactAt(storm,0,.05,0)
assert(bodyForce(core,0,0,0,80,1.6).y>bodyForce(core,0,0,0,1700,1.6).y)
console.log('PASS impact field finite for',hazards.length,'events and',response.size,'effects')
await initialize()
export function trial(key,id,rate,level=5,allow=true,full=false){
 const e=start(key,level),d=departure(id),w=d.world={...at,course:0,grade:0,ground:false,intro:0}
 const sim=simulator([],{obstacles:[],update(){}},()=>{},ground)
 Object.assign(d,{hold:false,speed:0})
 const craft={size:id==='chopper'?[2.3,1,.78]:[4.7,1.46,1.9]},input=new Set()
 let peak=0,roll=0,drift=0,carried=0
 const end=full?e.duration:25
 for(let i=0;i<rate*(end+10);i++){
   evolve(e,w,i/rate)
   w.hazard=i<rate*end?{...hazardLoad(e,d),event:e,damageEnabled:allow}:null
   sim.step(d,1/rate,input,craft,false)
   assert([d.speed,w.x,w.y,w.z,w.a,d.rpm].every(Number.isFinite),key)
   if(w.wreck){
     carried++
     const q=w.wreck.rotation
     roll=Math.max(roll,q.x*q.x+q.z*q.z)
   }
   peak=Math.max(peak,w.y)
   drift=Math.max(drift,Math.hypot(w.x,w.z))
 }
 const result={key,id,rate,level,allow,peak,drift,roll,carried,settled:!w.wreck}
 sim.dispose()
 console.log(JSON.stringify(result))
 return result
}
for(const rate of [15,60]){
 const t=trial('tornado','roadster',rate)
 const b=trial('tornado','chopper',rate)
 const wave=trial('tsunami','roadster',rate)
 const quake=trial('earthquake','roadster',rate)
 const safe=trial('tornado','roadster',rate,5,false)
 assert(t.peak>2&&b.peak>2&&b.roll>.3&&t.roll>.3)
 assert(wave.drift>5&&wave.peak>.6)
 assert(!!quake.carried)
 assert(!safe.carried)
 for(const r of [t,b,wave,quake])assert(r.settled,r.key)
}
for(const key of ['tsunami','tornado','flashflood','typhoon','industrial']){
 const full=trial(key,'chopper',30,5,true,true)
 assert(full.settled,'natural end '+key)
}
console.log('PASS grounded recovery, impact, current and vehicle tumble')
