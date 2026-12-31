import assert from 'node:assert/strict'
import {vent,overlook,throat} from '../src/caldera.js'
import {localRisk} from '../src/hazardMath.js'
import {hazards,lookup,cascades,families,indexSize,featured} from '../src/world/hazardCatalog.js'
import {initScenario,response,services,previewCases,localScenario,oceanTypes} from '../src/world/hazardResponse.js'
import {locate,evolve,hazardWater,seaLevel} from '../src/hazardMath.js'
import {snapshot,hazardLoad,hazardClimate,secondary} from '../src/world/disaster.js'
const ground=()=>0,coast=()=>-20
const origin={x:0,z:0,y:0,a:0,floor:0,ground:true}
const at=(key,level=5,w=origin,g=ground)=>locate(initScenario(lookup(key),level),w,w.a,g)
const climate=e=>{
 const sky={rain:0,wet:0,storm:0,flash:0,cover:0,fog:0,dusk:0,night:0,wind:0}
 hazardClimate(sky,e)
 return sky
}
assert.equal(indexSize,281)
assert.equal(hazards.length,285)
assert.equal(Object.keys(families).length,8)
assert.equal(new Set(hazards.map(h=>h.code)).size,281)
assert.equal(new Set(hazards.map(h=>h.key)).size,hazards.length)
assert.equal(new Set(hazards.map(h=>h.effect)).size,response.size)
assert.equal(previewCases.length,50)
assert(featured.every(Boolean))
for(const h of hazards){
 assert.equal(lookup(h.key),h)
 assert.equal(lookup(h.code).code,h.code)
 assert(families[h.family]&&services[response.get(h.effect).service],h.name)
 const e=snapshot(h,origin,4,ground)
 for(const p of [0,.12,.5,.87,1]){
   evolve(e,origin,p*e.duration)
   const load=hazardLoad(e,{region:'mesa',world:origin})
   for(const k of [e.x,e.z,e.windX,e.windZ,e.exposure,e.waterLevel,e.power,load.x,load.z,load.amp,load.drag,load.depth,load.ice,load.turbulence,load.funnel,...Object.values(climate(e))])
     assert(typeof k==='boolean'||Number.isFinite(k),h.key+' '+p)
 }
}
for(const [a,b] of Object.entries(cascades))assert(lookup(a)&&lookup(b),a+' → '+b)
let seed=90377
const random=()=>((seed=seed*16807%2147483647)/2147483647)
const available=new Set()
for(const [y,floor] of [[-10,-20],[0,0],[2200,2200],[5000,0]])for(let i=0;i<12000;i++){
 const h=lookup(localScenario({...origin,y},()=>floor,random))
 assert(h)
 available.add(h.key)
 if(floor>=0)assert(!oceanTypes.has(h.effect))
 if(y===5000)assert(!['rockfall','avalanche','fire','crash'].includes(h.effect))
}
assert(!available.has('volcano'),'ambient eruptions must not follow the player to the harbour')
for(let i=0;i<12000;i++)available.add(localScenario({...origin,...overlook},ground,random))
assert.equal(available.size,hazards.length)
const eruption=at('volcano')
for(const t of [0,9,20,56,73]){
 evolve(eruption,overlook,t)
 assert.equal(eruption.x,vent.x)
 assert.equal(eruption.z,vent.z)
 const front=localRisk(eruption,vent.x-throat(180,0),vent.z+180)
 // Low ambient radiant heat is below the damage threshold before flow arrival.
 if(t<=20)assert(front<.01)
 if(t===56)assert(front>.8)
}
assert.equal(secondary(eruption,ground),'ashfall')
assert.equal(secondary(at('earthquake',2),coast),null)
assert.equal(secondary(at('earthquake'),coast),'tsunami')
assert.equal(secondary(at('earthquake'),x=>Math.max(0,x)),'landslide')
assert.equal(secondary(at('earthquake'),ground),'rupture')
assert.equal(secondary(at('typhoon'),ground),'surge')
const storm=at('hurricane')
const wall=climate(evolve(storm,origin,(144-52)/5))
const eye=climate(evolve(storm,origin,144/5))
assert(wall.rain>eye.rain*3&&wall.wind>eye.wind*5)
const start={...origin,y:-10,floor:-10}
const wave=at('tsunami',5,start,coast)
const height=t=>evolve(wave,start,t).waterLevel-seaLevel
assert(height(7)<0&&height(12.4)>10&&height(27)<3&&height(34.5)>10&&height(53)>6)
height(12.4)
const sea=depth=>hazardLoad(wave,{region:'reef',world:start,depth})
assert.equal(sea(0).surface,wave.waterLevel)
assert.equal(sea(48).surface,seaLevel)
assert.equal(hazardWater(wave,0,1200),seaLevel)
for(const key of ['surge','flood','flashflood']){
 const e=evolve(at(key,5,{...origin,y:3000},()=>3000),origin,15)
 assert(hazardWater(e,0,0)>seaLevel)
 assert.equal(hazardWater(e,2000,0),seaLevel)
 assert.equal(hazardWater(e,-2000,0),seaLevel)
 assert.equal(hazardWater(e,0,2000),seaLevel)
}
const ice=hazardLoad(evolve(at('icestorm'),origin,20),{region:'mesa',world:origin})
assert(ice.ice>.5)
console.log('PASS · 281 codes + 4 variants, 50 render paths, 86 responses, local impacts, cyclone eye, tsunami train and cascading events')
