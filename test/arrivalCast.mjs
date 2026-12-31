import assert from 'node:assert/strict'
import * as T from 'three'
import {models} from '../src/world/airlinePlan.js'
import {civilDoor,buildCivil} from '../src/airliner.js'
import {arrivalPose,createArrivalCast} from '../src/world/arrivalCast.js'

const scene=new T.Scene(),hero=new T.Group(),cast=createArrivalCast(scene)
hero.position.set(574,2.38,-1800)
hero.rotation.y=-Math.PI/2
const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' versus '+b)
const rig=new Set()
let count=0,maxCalls=0
for(const m of models){
 const door=civilDoor(m),v=buildCivil(m)
 assert.ok(door.height>1.5&&door.y<0)
 const data={t:8,role:'passenger'}
 v.update({arrival:data,t:8,travel:0,throttle:0})
 assert(v.door.position.x>door.w)
 const pose=cast.update(data,hero,v,false)
 assert.ok(pose.door[0]>.25*m.length)
 near(pose.door[1],door.y)
 near(pose.door[2],-m.radius)
 near(pose.foot[1],-m.clearance)
 assert.ok(pose.foot[2]<pose.stairs[2]&&pose.stairs[2]<pose.door[2])
 const stair=cast.root.getObjectByName('WATA AIR / passenger boarding stairs')
 let disposed=false
 stair.geometry.addEventListener('dispose',()=>{disposed=true})
 const globe=cast.root.localToWorld(new T.Vector3(...pose.foot))
 near(globe.x,hero.position.x-pose.foot[2])
 near(globe.z,hero.position.z+pose.foot[0])
 rig.add(cast.root.getObjectByName('WATA6 · residents').geometry.uuid)
 for(const role of ['pilot','passenger']){
   const start=arrivalPose(m,3.1,role),end=arrivalPose(m,14.8,role)
   assert(start.lead[2]>start.door[2])
   assert(end.lead[2]<end.foot[2])
   near(end.lead[1],end.foot[1])
   let last=start
   for(let t=3.15;t<15;t+=.05){
     const p=arrivalPose(m,t,role)
     assert(p.lead[1]<=last.lead[1]+1e-6&&p.lead[2]<=last.lead[2]+1e-6)
     assert(Math.hypot(...p.lead.map((x,i)=>x-last.lead[i]))<.106)
     last=p
   }
 }
 cast.update({t:13,role:'pilot'},hero,v,true)
 scene.updateMatrixWorld()
 let calls=0
 cast.root.traverseVisible(o=>{
   if(!o.geometry)return
   assert(o.matrixWorld.elements.every(Number.isFinite))
   if(o.geometry.attributes.position.usage===T.DynamicDrawUsage)
     assert(o.geometry.attributes.position.array.every(Number.isFinite),o.name)
   calls++
 })
 maxCalls=Math.max(maxCalls,calls)
 assert(calls<=20)
 assert(cast.root.getObjectByName('Captain visor and wing badge').visible)
 v.update({t:0,travel:0,throttle:0})
 near(v.door.position.length(),0)
 cast.update(null)
 assert(!cast.root.visible&&disposed)
 v.dispose();count++
}
assert.equal(count,96);assert.equal(rig.size,1)
console.log('PASS',count,'airframes, both arrival roles, max visible cast meshes',maxCalls)
