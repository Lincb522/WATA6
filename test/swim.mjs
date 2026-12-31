import R from '@dimforge/rapier3d-compat'
import assert from 'node:assert/strict'
import {footPhysics,standing,center} from '../src/world/footPhysics.js'
import {swimOrder,releaseSwim,maxDive,tenderReach} from '../src/world/swim.js'
import {stepBoard,beginBoard} from '../src/world/boardVehicle.js'
import {footCamera} from '../src/world/footCamera.js'
await R.init()
for(const fps of [12,60,120]){
 const world=new R.World({x:0,y:-9.81,z:0}),dt=1/fps
 const surface=(x,z)=>-10-Math.max(0,x)*.61
 const w={x:0,y:-10,z:0,time:0,a:0,aim:.15,foot:true,airborne:false,health:100,
   ground:true,floor:-10,vx:0,vy:0,vz:0,stride:0,pace:0,distance:4.12}
 const walker=world.createCollider(R.ColliderDesc.capsule(standing.halfHeight,standing.radius).setTranslation(0,w.y+center,0))
 const drive={world,walker},motion=footPhysics(drive,surface,()=>{},()=>{}),view=footCamera(drive,surface)
 view.init(w)
 const frame={course:{world:w}}
 const tick=(t,fore=0,sprint=0)=>{
   for(let i=0;i<Math.round(t*fps);i++){
     w.time+=dt;w.sprint=sprint;world.step();motion(w,dt,fore,0,true,false)
     view.advance(w,dt);view.camera(frame)
     assert(frame.cam.every(Number.isFinite))
     assert(w.y>=surface(w.x,w.z)-.01)
   }
 }
 tick(5,1);assert(w.swimming&&!w.aqua.breathHeld)
 tick(1)
 swimOrder(w,1,true);tick(1.8)
 assert(w.aqua.breathHeld&&w.aqua.air<1)
 assert(frame.cam[1]+w.y<w.seaY)
 const air=w.aqua.air
 tick(.8);assert(w.aqua.air<air)
 releaseSwim(w,1);view.mode(w,'Digit1');tick(.5)
 assert(frame.eyeView&&w.y+frame.cam[1]<w.seaY)
 swimOrder(w,0);tick(3)
 assert(w.swimming&&!w.aqua.breathHeld)
 assert(frame.cam[1]+w.y>=w.seaY+.24)
 view.mode(w,'Digit1')
 tick(12,1,1)
 assert(w.aqua.rest&&w.aqua.stamina<.1)
 tick(9)
 assert(!w.aqua.rest&&w.aqua.stamina>.87)
 swimOrder(w,1,true);tick(9)
 assert(w.aqua.goal<=maxDive&&w.aqua.depth>9)
 let auto=false
 for(let j=0;j<42;j++){tick(1);auto||=w.aqua.returning}
 assert(auto&&w.aqua.air>.88&&!w.aqua.breathHeld&&w.swimming)
 w.park={x:w.x,z:w.z+2,a:0,y:-10}
 w.tender={length:3,beam:1.74,seat:[0,1,0,1]}
 assert(tenderReach(w).distance<.3)
 const target=tenderReach(w)
 assert(beginBoard(w,target))
 let board
 for(let k=0;k<3*fps&&!board;k++){tick(dt);board=stepBoard(w,dt)}
 assert.equal(board,'seat')
 delete w.tender;w.a=w.viewYaw=Math.PI
 tick(36,1)
 assert(w.ground&&!w.swimming&&w.y===-10)
 world.free()
 console.log('PASS',fps,'Hz · shore, free dive, cameras, sprint exhaustion, safety ascent, reboarding')
}
// Put the diver immediately under a hull with expired air and make sure
// a continued command towards the keel cannot pin the capsule under it.
{
 const world=new R.World({x:0,y:-9.81,z:0})
 const w={x:0,y:-14,z:.15,a:0,vx:0,vy:0,vz:0,aim:.12,pace:0,crouch:0,ads:0,time:0,stride:0,
   park:{x:0,z:0,a:0,y:-10},tender:{length:3,beam:1.77},sprint:0,foot:true,swimming:true,floor:-21}
 const walker=world.createCollider(R.ColliderDesc.capsule(standing.halfHeight,standing.radius).setTranslation(0,w.y+center,w.z))
 world.createCollider(R.ColliderDesc.cuboid(3,.6,1.1).setTranslation(0,-10,0))
 const move=footPhysics({world,walker},()=>-21,()=>{},()=>{})
 swimOrder(w,1,true);w.aqua.air=.09
 let escaped=false
 for(let i=0;i<220;i++){
   w.time+=1/60;world.step();move(w,1/60,0,escaped?0:-1,true,false)
   if(w.z>1.65&&w.swimDepth<1.51)escaped=true
 }
 assert(escaped&&w.aqua.air>.21&&!w.aqua.breathHeld)
 console.log('PASS · emergency ascent clears an overhead boat collider')
 world.free()
}
