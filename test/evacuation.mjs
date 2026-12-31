import assert from 'node:assert/strict'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {createCrowd} from '../src/world/crowd.js'
import {hazards,lookup} from '../src/world/hazardCatalog.js'
import {initScenario} from '../src/world/hazardResponse.js'
import {locate,evolve} from '../src/hazardMath.js'
import {observeIncident,responseTo,carLimit,exposureLoss} from '../src/world/evacuation.js'
import {metroLife} from '../src/world/metroLife.js'
import {vehicleBodies} from '../src/world/vehicleBodies.js'

const dt=.05,floor=()=>0
let serial=0
function start(p,h){
 const e=locate(initScenario(typeof h==='string'?lookup(h):h,5,{serial:++serial}),p,0,floor)
 p.hazard={event:e,damageEnabled:false}
 return e
}
for(const h of hazards){
 const p={x:0,y:0,z:0,a:0}
 const e=start(p,h)
 assert.ok(responseTo(h.effect),h.key)
 const a={id:17,seed:8,speed:1,x:e.startX,z:e.startZ,y:0}
 let s
 for(let i=0;i<42;i++){
   evolve(e,p,i*dt)
   s=observeIncident(a,p.hazard,dt)
 }
 assert.ok(s&&Number.isFinite(s.dx+s.dz+s.pace+s.risk),h.key)
 for(let i=0;i<72;i++)observeIncident(a,null,dt)
 assert.equal(a.evac,null,h.key)
}
await R.init()
const scene=new T.Scene(),world=new R.World({x:0,y:-9.81,z:0})
world.timestep=dt
world.createCollider(R.ColliderDesc.cuboid(450,1,450).setTranslation(-641,-1,0))
const p={x:-641,y:0,z:2.65,a:0,speed:0,foot:true}
const crowd=createCrowd(scene,world,floor)
function run(key,n,harm=false){
 crowd.clear()
 const e=start(p,key)
 p.hazard.damageEnabled=harm
 let count=0,guide=0,fallen=0
 const poses=new Set(),timing=new Map()
 for(let i=1;i<=n;i++){
   evolve(e,p,i*dt)
   crowd.update(dt,p);world.step()
   const people=crowd.snapshot()
   count=Math.max(count,people.filter(a=>a.response&&a.speed>2.41&&!a.down).length)
   guide=Math.max(guide,people.filter(a=>a.pose==='guide').length)
   fallen=Math.max(fallen,people.filter(a=>a.down).length)
   for(const a of people){
     if(a.pose)poses.add(a.pose)
     if(a.response&&!timing.has(a.id))timing.set(a.id,i)
     assert.ok(Number.isFinite(a.x+a.z+a.a+a.speed))
   }
 }
 assert.equal(crowd.law.level(),0)
 assert.ok(new Set(timing.values()).size>3)
 console.log(key,count,guide,fallen,[...poses])
 return {count,guide,fallen,poses,e}
}
const f=run('fire',95)
assert.ok(f.count>=4&&f.guide>0)
assert.ok(carLimit(f.e,f.e.x-12,f.e.z,0,0,14)<10)
assert.ok(crowd.snapshot().every(a=>a.health===100),'disabled damage must not injure residents')
const hot={kind:'fire',event:f.e,risk:1}
const loss=exposureLoss(hot,1)
assert.ok(loss>0&&loss===2*exposureLoss(hot,.5))
assert.ok(exposureLoss({...hot,screened:true},1)<loss)
assert.ok(exposureLoss({...hot,event:{...f.e,aid:1}},1)<loss)
p.hazard=null
for(let i=0;i<65;i++)crowd.update(dt,p)
assert.ok(!crowd.snapshot().some(a=>a.response))
assert.ok(run('tornado',65).count>7)
assert.ok(run('earthquake',145).poses.has('brace'))
assert.ok(run('flood',165,true).fallen>0)
crowd.clear()
const data={roads:[[2,-135,0,0,0,135,0],[2,0,-148,0,0,0,148]],buildings:[]}
for(const network of [null,data]){
 const drive=vehicleBodies(world,{obstacles:[]})
 const life=metroLife(scene,drive,{groundAt:floor},{id:'city-A',name:'City',variant:2},false,network)
 const w={x:0,y:0,z:4,highland:true,foot:true,a:0,time:0}
 const e=start(w,'tornado')
 const d={world:w,speed:0}
 for(let i=0;i<60;i++){w.time+=dt;evolve(e,w,w.time);life.update(d,dt,0,0,0)}
 const moving=life.snapshot().filter(a=>a.response&&a.speed>2.4)
 console.log('metro',!!network,moving.length)
 assert.ok(moving.length>1)
 life.dispose()
}
world.free()
console.log('PASS',hazards.length,'hazards, island and both city systems')
