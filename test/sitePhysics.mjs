import assert from 'node:assert/strict'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {responseArt,siteLayout} from '../src/responseArt.js'
import {createSitePhysics} from '../src/world/sitePhysics.js'
import {vehicleBodies} from '../src/world/vehicleBodies.js'
await R.init()
const world=new R.World({x:0,y:-9.81,z:0})
world.createCollider(R.ColliderDesc.cuboid(100,1,100).setTranslation(0,-1,0))
const drive=vehicleBodies(world,{obstacles:[]})
const site=createSitePhysics(drive)
const w={x:0,y:0,z:0,foot:false}
const d={world:w,t:0,speed:0}
drive.create(d,4.4,1.41,1.84,w.x,.73,w.z,0)
const dt=1/40
const scene=new T.Scene(),art=responseArt(scene),camera=new T.PerspectiveCamera()
const event=(id,angle=0)=>({id,age:1,quality:1,power:1,px:0,py:1,pz:0,windX:0,windZ:0,x:21,y:0,z:0,ground:()=>0,dx:-Math.cos(angle),dz:-Math.sin(angle)})
function validate(e){
 art.update(e,camera)
 scene.updateMatrixWorld()
 const cones=scene.getObjectByName('Temporary perimeter')
 let index=0
 const m=new T.Matrix4(),v=new T.Vector3(),u=new T.Vector3()
 for(const o of e.siteItems){
   if(o.type!=='cone'||o.skip)continue
   cones.getMatrixAt(index++,m)
   v.setFromMatrixPosition(m.premultiply(cones.matrixWorld))
   if(o.body){
     u.set(0,.39-o.h*.5,0).applyQuaternion(o.body.rotation()).add(o.body.translation())
     assert.ok(v.distanceTo(u)<.0002,'pose mismatch')
   }
 }
 assert.equal(cones.count,index)
}
for(const type of ['medical','supply','power','station','rescue','closure','aid','rubble']){
 const e=event(type,.534)
 site.step(d,dt,e,true)
 assert.equal(world.bodies.len(),siteLayout(e).length+1)
 for(let i=0;i<42;i++){site.step(d,dt,e,true);drive.step(dt,w.x,.73,w.z,0)}
 validate(e)
 const moved=e.siteItems.filter(o=>o.struck)
 console.log(type,e.siteItems.length,moved.map(o=>o.type))
 assert.equal(e.siteImpacts,0,type+' props must start stable')
 site.step(d,dt,null,true)
 assert.equal(world.bodies.len(),1)
 assert.ok(!e.siteItems)
}
const e=event('closure')
for(let i=0;i<88;i++){
 d.t+=dt;d.speed=12
 w.x=i*dt*d.speed;site.step(d,dt,e,true)
 drive.step(dt,w.x,.73,w.z,0)
 const actual=drive.playerVehicle().body.translation()
 assert.ok(Math.abs(actual.x-w.x)<.0001)
}
assert.ok(e.siteItems.some(o=>o.type==='rail'&&o.struck))
validate(e)
console.log('struck',e.siteImpacts,d.collision?.name)
site.step(d,dt,e,false)
assert.equal(world.bodies.len(),1)
const other=event('medical')
other.x=w.x+1.2
site.step(d,dt,other,true)
assert.ok(other.siteItems.some(o=>o.skip))
assert.equal(w.x,87*dt*12)
site.reset();site.reset()
assert.equal(world.bodies.len(),1)
world.free();art.dispose()
console.log('PASS response props, local contacts, disabled damage and cleanup')
