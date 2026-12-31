import R from '@dimforge/rapier3d-compat'
import {footMotor,footContact} from './footMotor.js'
import {wavePoint} from '../water.js'
import {waterStep} from './swim.js'
import {eyeDrop} from './footCamera.js'

const {abs,min,max,exp,hypot}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
// From the sculpt in street metres: crown 1.88 m, belly 0.82 m across.
// The 27 mm sole clearance is independent of the crouch and stair offsets.
export const standing=new R.Capsule(.523,.424),center=.974
export const upright={x:0,y:0,z:0,w:1}
const gravity=9.81,step=.288
const flags=R.QueryFilterFlags.EXCLUDE_SENSORS

export function footPhysics(drive,surface,land,sound){
 const {world}=drive,controller=world.createCharacterController(.024)
 controller.setSlideEnabled(true)
 controller.setApplyImpulsesToDynamicBodies(true)
 controller.setCharacterMass(32.26)
 controller.setMaxSlopeClimbAngle(.78)
 controller.setMinSlopeSlideAngle(.84)
 controller.enableAutostep(step,.21,false)
 const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0})
 const solid=c=>c!==drive.floor
 const place={x:0,y:0,z:0}
 let height=0
 function support(x,z){
   const base=surface(x,z)
   ray.origin.x=x;ray.origin.y=height;ray.origin.z=z
   const hit=world.castRayAndGetNormal(ray,.78,false,flags,undefined,drive.walker,undefined,solid)
   return hit&&hit.normal.y>.69?max(base,height-hit.timeOfImpact+.002):base
 }
 function move(w,h,fore,right,freeLook){
   const walker=drive.walker
   const collecting=w.time-(w.collectAt??-1)
   let lower=w.crouching?1:collecting>=0&&collecting<.49?.78*Math.sin(Math.PI*collecting/.49):0
   if(lower<w.crouch&&w.crouch>.003){
     place.x=w.x;place.y=w.y+center;place.z=w.z
     if(world.intersectionWithShape(place,upright,standing,flags,undefined,walker,undefined,solid)){
       lower=w.crouch;w.crouching=true;w.jumpBuffer=w.windup=0
     }
   }
   w.crouch+=(lower-w.crouch)*(1-exp(-h*16))
   const drop=w.crouch*eyeDrop*.5
   if(abs(drop-(w.lastDrop||0))>.00025){
     walker.setHalfHeight(standing.halfHeight-drop)
     walker.setTranslation({x:w.x,y:w.y+center-drop,z:w.z})
     w.lastDrop=drop
   }
   w.grace=w.airborne?max(0,(w.grace||0)-h):.088
   if(w.stun||w.boarding||w.swimming)w.windup=w.jumpBuffer=w.grace=0
   if(w.jumpBuffer>0&&w.grace>0&&!w.windup&&w.crouch<.35){
     w.windup=.075;w.jumpBuffer=0
   }
   w.jumpBuffer=max(0,(w.jumpBuffer||0)-h)
   if(w.windup>0){
     w.windup=max(0,w.windup-h)
     if(!w.windup){w.vy=4.47;w.grace=0;w.airborne=true}
   }
   w.jumpPrep=w.windup?1-w.windup/.075:0
   const motion=footMotor(w,h,fore,right,freeLook)
   const b=w.boarding
   if(b){
     const u=b.x-w.x,v=b.z-w.z,r=hypot(u,v)
     const facing=b.approach?Math.max(0,Math.cos(w.a-b.a)):1
     const k=min(1,h*min(1.76,10*r)*facing*facing/max(.001,r))
     motion.dx=u*k;motion.dz=v*k
   }
   let {dx,dz}=motion
   const oldFloor=w.floor
   let elevation=surface(w.x+dx,w.z+dz)
   // Check a body-sized baseline rather than the frame displacement, so
   // a steep face cannot turn into tiny walkable stairs at high frame rates.
   const stride=hypot(dx,dz)
   if(stride>.00001&&elevation>w.y+.93*stride&&!w.swimming){
     const u=.405*dx/stride,v=.405*dz/stride
     const rise=surface(w.x+u,w.z+v)-w.y
     if(rise>.434){
       const gx=surface(w.x+.21,w.z)-surface(w.x-.21,w.z)
       const gz=surface(w.x,w.z+.21)-surface(w.x,w.z-.21)
       const into=max(0,dx*gx+dz*gz)/max(.000001,gx*gx+gz*gz)
       dx-=gx*into;dz-=gz*into
       elevation=surface(w.x+dx,w.z+dz)
     }
   }
   if(elevation-w.y>max(step,hypot(dx,dz)*.98)){
     // Try a contour slide instead of building up speed into a cliff.
     if(surface(w.x+dx,w.z)-w.y<=step)dz=0
     else if(surface(w.x,w.z+dz)-w.y<=step)dx=0
     else dx=dz=0
     elevation=surface(w.x+dx,w.z+dz)
   }
   const wasAir=w.airborne,water=w.swimming
   const sea=w.seaY=w.y< -7?wavePoint(w.x,w.z,w.time,drive.traffic?.wind??.2).y:-10
   const submerged=sea-w.y
   if((elevation<sea-1.02&&submerged>.83)||(water&&elevation<sea-.83)){
     if(!water){
       w.swimEffort=w.swimPitch=w.swimFast=w.swimVertical=w.swimTurn=0
       w.swimFacing=w.a;w.swimPhase=0
     }
     w.swimming=true;w.crouching=w.aimHeld=w.toggleAim=w.holdAim=false
     // Buoyancy and water drag are integrated at the same rate as gravity.
     // Limit the entry impulse so the camera resurfaces after a long fall.
     waterStep(w,h,sea,elevation)
   }else{
     w.swimming=false
     if(w.aqua){
       const s=w.aqua
       s.dip=s.effort=s.depth=s.axis=s.goal=0
       s.air=min(1,s.air+h*.187);s.stamina=min(1,s.stamina+h*.14)
       s.breathHeld=s.shallow=false
       s.returning=s.air<.34;s.rest=s.stamina<.18
     }
     w.vy-=h*gravity
   }
   let dy=h*(w.vy+(w.swimming?0:.5*h*gravity))
   let ground=elevation
   // The streamed terrain is queried analytically, so Rapier's native
   // autostep alone has no floor contact from which to climb a kerb.
   // Check the leading edge AND the tread behind it. Reject rails and
   // high steps. Sweep the rise under the ceiling before trusting it.
   let tread=-Infinity
   const length=hypot(dx,dz)
   if(!wasAir&&!w.swimming&&length>.0001&&w.vy<=0){
     const ax=dx/length,az=dz/length
     height=w.y+step+.012
     const near=support(w.x+dx+ax*.466,w.z+dz+az*.466)
     if(near>ground+.024&&near<=w.y+step){
       const far=support(w.x+dx+ax*.655,w.z+dz+az*.655)
       if(Math.abs(near-far)<.035){
         tread=Math.min(near,w.y+h*3.95)
         ground=Math.max(ground,tread)
       }
     }
   }
   if(!wasAir&&!w.swimming&&ground>=w.y-.115&&ground<=w.y+step)dy=ground-w.y
   // Always sweep the complete vector, including upward headroom. A floor
   // sample can constrain a fall but must not cancel its vertical momentum.
   controller.computeColliderMovement(walker,{x:dx,y:dy,z:dz},flags,undefined,solid)
   const m=controller.computedMovement()
   w.x+=m.x;w.z+=m.z;w.y+=m.y
   if(w.vy>0&&m.y<dy-.001)w.vy=0
   height=w.y+.19
   w.floor=support(w.x,w.z)
   if(tread<=w.y+.002)w.floor=max(w.floor,tread)
   const snap=!wasAir&&w.vy<=0&&w.floor>=oldFloor-.095?.096:.012
   const planted=w.y<=w.floor+snap&&w.vy<=0||controller.computedGrounded()&&w.vy<=0
   if(w.y<w.floor||planted&&w.y<=w.floor+snap)w.y=w.floor
   w.swimDepth=max(0,sea-w.y)
   w.soaked=w.swimDepth>.2?1:max(0,(w.soaked||0)-h*.083)
   w.airborne=!planted&&!w.swimming
   w.ground=planted&&!w.swimming
   if(w.ground){
     if(wasAir&&!water){
       w.land=clamp(-w.vy/4.47,0,1.6)
       if(w.vy< -10){w.fallSpeed=-w.vy;land(Math.ceil((-w.vy-9)*6))}
       else sound('step',.175+.19*w.land)
     }
     w.vy=0
   }
   if(w.swimming&&!water)sound('splash',.81)
   const before=w.swimPhase||0
   place.x=w.x;place.y=w.y+center-drop;place.z=w.z
   walker.setTranslation(place)
   const stepped=footContact(w,h,m.x,m.z,support)
   if(stepped&&!w.swimming)sound(w.swimDepth>.04?'splash':'step',(.17+.11*w.sprint)*(1-.62*w.crouch))
   if(w.swimming&&!w.aqua?.breathHeld&&Math.floor(before/Math.PI)!==Math.floor(w.swimPhase/Math.PI))sound('splash',.18+.22*w.swimEffort)
 }
 return (w,dt,fore,right,freeLook,jump)=>{
   if(jump)w.jumpBuffer=.17
   // Bound the travelled distance per contact, even on a 12 fps phone.
   const ticks=max(1,Math.ceil(dt*60-1e-6))
   for(let i=0;i<ticks;i++)move(w,dt/ticks,fore,right,freeLook)
 }
}
