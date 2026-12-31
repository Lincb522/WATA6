import assert from 'node:assert/strict'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {createBuildingDamage} from '../src/world/buildingDamage.js'
import {structureOf,structureHull} from '../src/world/buildingParts.js'
import {surveyVolume} from '../src/world/surveyVolume.js'
import {createSettlements} from '../src/world/settlements.js'
import {locate,evolve} from '../src/hazardMath.js'
import {lookup} from '../src/world/hazardCatalog.js'
import {initScenario} from '../src/world/hazardResponse.js'

await R.init()
const scene=new T.Scene(),cam=new T.PerspectiveCamera()
cam.position.set(-647,2.5,1);cam.lookAt(-611,2,-8)
const town=createSettlements(scene),world=new R.World({x:0,y:-9.81,z:0})
const w={x:-641,y:2,z:2.65,a:0},d={world:w},ground=()=>0
const lots=town.obstacles.filter(o=>structureOf(o)&&Math.hypot(o.x-w.x,o.z-w.z)<91)
world.createCollider(R.ColliderDesc.cuboid(135,.1,135).setTranslation(w.x,-.1,w.z))
for(const o of lots)world.createCollider(R.ColliderDesc.cuboid(o.w/2,o.h/2,o.d/2).setTranslation(o.x,o.y,o.z))
const count=world.colliders.len(),system=createBuildingDamage(scene,town,{}, {world},ground)
const frames=scene.children.at(-1)
const dt=1/30
world.timestep=dt*.5
function play(key,limit,level=5,damage=true){
 const e=locate(initScenario(lookup(key),level),w,0,ground)
 let airborne=0,bodies=0,heights=[],peak=0
 for(let i=1;i<limit/dt;i++){
   evolve(e,w,i*dt);system.step(d,dt,e,damage)
   world.step();world.step()
   if((i%6)!==0)continue
   system.render(d,cam,false)
   const state=system.stats()
   if(state.buildings){
     for(const o of lots){
       const q=structureOf(o)
       if(!q.broken)continue
       assert.ok(q.hulls.length)
       for(const c of q.hulls)assert.equal(c.isEnabled(),false)
       for(const s of q.surfaces)assert.ok(s.indices&&s.indices.length>0)
     }
     for(const mesh of frames.children.slice(1)){
       const a=mesh.geometry.attributes.position
       for(let j=0;j<a.count;j+=126)assert.ok(Number.isFinite(a.getX(j)))
     }
   }
   if(state.moving)airborne++
   heights=[]
   world.forEachRigidBody(b=>heights.push(b.translation().y))
   if(heights.length){
     peak=Math.max(peak,...heights)
     bodies=Math.max(heights.length,bodies)
   }
 }
 const state=system.stats()
 console.log(key,level,state,'peak',peak,'avg',heights.length?heights.reduce((a,b)=>a+b,0)/heights.length:0)
 if(key==='earthquake'&&damage){
   const lot=lots.find(o=>structureOf(o).broken)
   const owner=structureOf(lot)
   const p={x:lot.x,z:lot.z,y:lot.y-lot.h/2,foot:true}
   system.step({world:p},dt,null,false)
   assert.ok(owner.broken&&owner.hulls.every(c=>!c.isEnabled()),'recovery may not entomb the player')
   system.step({world:{...w,park:p}},dt,null,false)
   assert.ok(owner.broken&&owner.hulls.every(c=>!c.isEnabled()),'do not trap a parked car')
 }
 system.step(d,dt,null,false)
 assert.equal(world.colliders.len(),count)
 assert.equal(frames.children.length,1)
 assert.equal(system.stats().bodies,0)
 for(const o of lots){
   const q=structureOf(o)
   assert.equal(q.broken,false)
   for(const c of q.hulls)assert.equal(c.isEnabled(),true)
   for(const s of q.surfaces)assert.ok(!s.indices)
 }
 return {airborne,bodies,...state,peak,heights}
}
assert.equal(play('earthquake',7,5,false).buildings,0)
assert.equal(play('fog',6).buildings,0)
const main=play('earthquake',14)
assert.ok(main.buildings>=3&&main.airborne>6)
assert.ok(main.heights.filter(y=>y<main.peak*.5).length>main.bodies*.64)
for(const id of ['industrial','tornado','tsunami','fire']){
 const r=play(id,14)
 assert.ok(r.airborne>0,id)
 if(id==='tornado'){
   assert.ok(r.peak<17,'wind peeled heavy panels far above the roof')
   assert.ok(r.heights.filter(y=>y<6).length>r.bodies*.8,'masonry should fall despite funnel lift')
 }
}
// A non-axis-aligned map tile with an elevation datum and a shifted world.
const site={id:'map',level:415},o={x:5,z:1,w:16,d:16,id:1,row:[18,-3,7,2,-7,13,-4,10,9,-3,7]}
const ctx={group:new T.Group(),material:new T.MeshBasicMaterial({vertexColors:true}),marks:[],site,obstacles:[]}
const update=surveyVolume(ctx,{blocks:[o],nearby:()=>[o]},true,()=>417)
update(0,0,3)
const metro={buildings:{site,x:110,z:216,y:415,obstacles:ctx.obstacles}}
const s=createBuildingDamage(scene,town,metro,{world},()=>417)
const add=a=>{
 const c=world.createCollider(R.ColliderDesc.trimesh(a.vertices,a.indices).setTranslation(110+a.x,415+a.y,216+a.z))
 structureHull(a,c)
 return c
}
const first=add(ctx.obstacles[0])
const city={x:118,z:206,y:419,highland:true,a:0}
const e=locate(initScenario(lookup('earthquake'),5),city,0,()=>417)
for(let i=0;i<180;i++){
 evolve(e,city,i*dt);s.step({world:city},dt,e,true)
 world.step();world.step()
}
assert.equal(s.stats().buildings,1)
assert.equal(first.isEnabled(),false)
world.removeCollider(first,true)
update(50,0,3)
const renewed=add(ctx.obstacles[0])
assert.equal(renewed.isEnabled(),false,'streaming the same damaged building restores no ghost collider')
s.reset()
assert.equal(renewed.isEnabled(),true)
console.log('PASS • facade release, moving shells, map collider streaming, reset')
world.free()
