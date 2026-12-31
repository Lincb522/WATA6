import assert from 'node:assert/strict'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {createCrowd} from '../src/world/crowd.js'
import {lookup} from '../src/world/hazardCatalog.js'
import {initScenario} from '../src/world/hazardResponse.js'
import {locate,evolve} from '../src/hazardMath.js'
import {metroLife} from '../src/world/metroLife.js'
import {vehicleBodies} from '../src/world/vehicleBodies.js'
await R.init()
const dt=.05
function check(key,damageEnabled=true,boat=false){
 const world=new R.World({x:0,y:-9.81,z:0})
 const floor=()=>boat?-33:0
 world.createCollider(R.ColliderDesc.cuboid(450,1,450).setTranslation(-641,floor()-1,0))
 const p={x:-641,y:boat?-10:0,z:2.65,a:0,speed:0,foot:true}
 const e=locate(initScenario(lookup(key),5,{serial:1}),p,0,floor)
 p.hazard={event:e,damageEnabled}
 const cars=[-630,-650,-641,-621].map((x,i)=>({x,y:boat?-9.62:.754,z:i%2?5.72:-5.72,yaw:0,w:4.34,h:1.465,d:1.873,roadCar:!boat,boat,ox:x,oz:i%2?5.72:-5.72}))
 const hulls=vehicleBodies(world,{obstacles:cars})
 hulls.create({world:p},1,1,1,p.x,p.y+.5,p.z,0)
 const crowd=boat?null:createCrowd(new T.Scene(),world,floor)
 let peak=0,altitude=0,roll=0,range=0,people=0,lifted=0
 for(let i=1;i<=31/dt;i++){
   evolve(e,p,i*dt)
   hulls.step(dt,p.x,p.y+.5,p.z,0)
   crowd?.update(dt,p)
   people=Math.max(people,e.flyingPeople||0)
   lifted=Math.max(lifted,e.flyingCars||0)
   for(const a of crowd?.snapshot()||[])if(a.down)peak=Math.max(peak,a.y-a.ground)
   for(const c of cars){
     altitude=Math.max(altitude,c.y-p.y)
     range=Math.max(range,Math.hypot(c.x-c.ox,c.z-c.oz))
     if(c.displaced)roll=Math.max(roll,Math.hypot(c.displaced.q.x,c.displaced.q.z))
   }
 }
 console.log(key,damageEnabled,boat,{peak,altitude,roll,range,people,lifted})
 assert.ok(Number.isFinite(peak+altitude+roll+range))
 if(!damageEnabled)assert.equal(range+roll+peak,0)
 if(damageEnabled&&key==='tornado')assert.ok(peak>2&&altitude>2&&roll>.5&&people&&lifted)
 if(boat)assert.ok(range>4)
 crowd?.clear();world.free()
}
check('tornado')
check('tornado',false)
check('tsunami',true,true)
check('flood')
const data={roads:[[2,-135,0,0,0,135,0],[2,0,-148,0,0,0,148]],buildings:[]}
for(const network of [data,null]){
 const scene=new T.Scene(),world=new R.World({x:0,y:-9.81,z:0})
 const drive=vehicleBodies(world,{obstacles:[]})
 const floor=()=>17
 const life=metroLife(scene,drive,{groundAt:floor},{id:'city-A',name:'City',variant:2},true,network)
 const w={x:2100,y:17,z:1084,highland:true,foot:true,a:0,time:0}
 const d={world:w,speed:0}
 const e=locate(initScenario(lookup('tornado'),5,{serial:2}),w,0,floor)
 w.hazard={event:e,damageEnabled:true}
 world.createCollider(R.ColliderDesc.cuboid(450,1,450).setTranslation(w.x,16,w.z))
 drive.create(d,1,1,1,w.x,w.y+.5,w.z,0)
 let people=0,cars=0
 for(let i=0;i<19/dt;i++){
   w.time+=dt;evolve(e,w,w.time)
   life.update(d,dt,2100,17,1080)
   drive.step(dt,w.x,w.y+.5,w.z,0)
   life.render({night:.2})
   people=Math.max(people,e.flyingPeople||0);cars=Math.max(cars,e.flyingCars||0)
 }
 console.log('metro',!!network,people,cars)
 assert.ok(people&&cars)
 life.dispose()
 assert.equal(world.bodies.len(),1)
 world.free()
}
