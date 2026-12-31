import {impactAt,bodyForce} from '../impactField.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {createVehicleSweep,sweepBall,separateBall} from './bodySweep.js'
import {wavePoint} from '../water.js'
import {standing,center} from './footPhysics.js'
import {walkScale,solePlane} from '../frogMotion.js'

const {sin,cos,abs,max,min,hypot,exp}=Math
const V=(...args)=>new T.Vector3(...args),Q=()=>new T.Quaternion()
const up=V(0,1,0),identity=Q(),radius=.451,half=.478
const pivot=solePlane+1/walkScale
const unit=T.MathUtils.clamp
const riseTime=.72

// Only active after impact. A torso and four two-link chains replace
// the walking collider in the same world used by traffic, debris and terrain.
// The regular skinned character consumes their transforms, including the
// wardrobe. There is no proxy character drawn over the player.
export function heroImpact(drive,surface,hurt,sound){
 const {world}=drive,sweeps=createVehicleSweep(drive)
 const before=V(),a=V(),b=V(),centre=V(),axis=V(),delta=V(),velocity=V()
 const q=Q(),inverse=Q()
 const parts=[]
 let state=null
 function remember(w){before.set(w.x,w.y,w.z)}
 function release(){
   for(const part of parts)if(part.body.isValid())world.removeRigidBody(part.body)
   parts.length=0
 }
 function clear(){
   release()
   sweeps.reset()
   if(state){
     if(drive.walker?.isValid())drive.walker.setEnabled(true)
     state=null
   }
 }
 function body(p,v,spin,h,r,m){
   const rb=world.createRigidBody(R.RigidBodyDesc.dynamic()
     .setTranslation(p.x,p.y,p.z).setRotation(q)
     .setLinvel(v.x,v.y,v.z).setAngvel(spin)
     .setLinearDamping(.34).setAngularDamping(1.94)
     .setAdditionalSolverIterations(5).setCcdEnabled(true).setSoftCcdPrediction(.032))
   world.createCollider(R.ColliderDesc.capsule(h,r).setMass(m).setFriction(.78).setRestitution(.09),rb)
   parts.push({body:rb,h,r})
   return rb
 }
 function launch(w,car,h){
   const disaster=car.kind==='hazard',falling=car.kind==='fall'||disaster
   if(!falling)drive.onVehicleContact?.(car.source)
   const horizontal=hypot(h.nx,h.nz)||1
   const nx=h.nx/horizontal,nz=h.nz/horizontal
   const off=(w.z-car.z)*nx-(w.x-car.x)*nz
   const side=off>=0?1:-1
   const force=unit(h.speed,2.8,34)
   // The bumper transfers its normal velocity; the tangential component
   // depends on how far off centre it clipped the body.
   const normal=max(0,nx*h.vx+nz*h.vz)
   const tangent=(h.vz*nx-h.vx*nz)*.32+side*min(6.1,1.05+.24*force+abs(off)*1.3)
   const push=min(28,normal*.86+.19*force)
   velocity.set(nx*push-nz*tangent,min(6.7,1.59+.223*force)+max(0,w.vy)*.44,nz*push+nx*tangent)
   if(falling)velocity.set(w.vx*.71,.47,w.vz*.71)
   if(disaster)velocity.set(w.vx*.52+nx*1.13,.44,w.vz*.52+nz*1.13)
   drive.walker.setEnabled(false)
   centre.set(w.x,w.y+1,w.z)
   q.setFromAxisAngle(up,-w.a)
   const spin=V(nz,.057*side,-nx).multiplyScalar(min(6.82,2.71+.172*force))
   const torso=body(centre,velocity,spin,half,radius,23)
   // Off-centre impulses spin the trunk. The wrists and ankles lag behind
   // independently, with joints anchored to its shoulders and pelvis.
   const ends=[],hinges=[],chains=[]
   for(let i=0;i<4;i++){
     const leg=i>=2,s=i%2?1:-1
     const top=V(.016,leg?-.348:.194,s*(leg?.186:.316))
     const proximal=leg?.304:.294,distal=leg?.276:.268
     const v=velocity.clone().multiplyScalar(leg?.96:.81)
     v.y+=(leg?-.57:.66)*s*side
     const rot=V(-s*(leg?1.2:3.8),0,nx*1.7)
     const shoulder=V(0,proximal*.5,0)
     const p=top.clone().sub(shoulder).applyQuaternion(q).add(centre)
     const upper=body(p,v,rot,leg?.07:.065,leg?.094:.083,leg?1.76:1.04)
     const base=world.createImpulseJoint(R.JointData.spherical(top,shoulder),torso,upper,true)
     base.setContactsEnabled(false)
     const lowerAt=top.clone().sub(V(0,proximal+distal*.5,0)).applyQuaternion(q).add(centre)
     const lower=body(lowerAt,v,rot,.071,leg?.069:.065,leg?1:.83)
     // Opposite bend directions keep the knee behind the thigh, forearm
     // in front of the elbow. A weak damped motor resists end-stop chatter.
     const swivel=R.JointData.revolute(V(0,-proximal*.5,0),V(0,distal*.5,0),V(0,0,leg?-1:1))
     const flex=world.createImpulseJoint(swivel,upper,lower,true)
     flex.setContactsEnabled(false)
     flex.setLimits(-.035,leg?2.17:2.34)
     flex.configureMotorPosition(leg?.27:.49,9,2.6)
     chains.push({upper,lower,proximal,distal})
     ends.push(V());hinges.push(V())
   }
   state=w.bodyImpact={age:0,force,side,nx,nz,kind:car.kind,ends,hinges,chains,safeX:w.x,safeZ:w.z,
     tilt:Q(),centerY:1,blend:1,settle:0,rising:false,planted:false,spin:1}
   w.boarding=null
   w.aimHeld=w.toggleAim=w.holdAim=w.crouching=false
   w.jumpBuffer=w.windup=w.jumpPrep=w.ads=w.pace=w.sprint=w.photoUntil=w.moveVX=w.moveVZ=0
   w.immune=w.time+1.9
   w.viewMuzzle=w.viewEject=null
   w.airborne=true
   if(!falling){
     hurt(w,min(89,Math.round(3.5+2.54*force)),car.kind==='police'?'警车撞击':'车辆撞击')
     sound('metal',min(.84,.21+.027*force))
   }
 }
 function sample(w){
   const torso=parts[0].body
   centre.copy(torso.translation())
   q.copy(torso.rotation()).normalize()
   axis.copy(up).applyQuaternion(q)
   const depth=radius+half*abs(axis.y)
   w.x=centre.x;w.z=centre.z;w.floor=surface(w.x,w.z)
   w.y=max(w.floor,centre.y-depth)
   state.centerY=centre.y-w.y
   velocity.copy(torso.linvel())
   w.vx=velocity.x;w.vy=velocity.y;w.vz=velocity.z
   w.airborne=w.y>w.floor+.054
   state.spin=min(1,delta.copy(torso.angvel()).length()*.179)
   state.tilt.setFromAxisAngle(up,w.a).multiply(q)
   inverse.copy(q).invert()
   for(let j=0;j<4;j++){
     const {upper,lower,proximal,distal}=state.chains[j]
     const tip=state.ends[j],bend=state.hinges[j]
     bend.set(0,-proximal*.5,0).applyQuaternion(upper.rotation()).add(upper.translation())
     tip.set(0,-distal*.5,0).applyQuaternion(lower.rotation()).add(lower.translation())
     bend.sub(centre).applyQuaternion(inverse).multiplyScalar(1/walkScale)
     tip.sub(centre).applyQuaternion(inverse).multiplyScalar(1/walkScale)
     bend.y+=pivot;tip.y+=pivot
   }
 }
 function translate(v){
   for(const part of parts)part.body.setTranslation(a.copy(part.body.translation()).add(v),true)
 }
 // Swept detection catches a fast car even if both frame endpoints miss
 // the player. Separate continuously, including during invulnerability.
 function standingContact(w,cars){
   let best=null,by
   for(const car of cars){
     if(car.kind==='player'||abs(w.x-car.x)+abs(w.z-car.z)>car.hx+car.hz+9)continue
     const drop=.333*(w.crouch||0)
     for(const y of [.357,.945-drop*.45,1.494-drop]){
       a.copy(before);a.y+=y;b.set(w.x,w.y+y,w.z)
       const hit=sweepBall(car,a,b,y===.357?.323:.449)
       if(!hit||abs(hit.ny)>.72||!Number.isFinite(hit.speed))continue
       const incoming=hit.nx*hit.vx+hit.nz*hit.vz
       if(incoming>1.86&&hit.speed>2.81&&(!best||hit.time<best.time)){
         best=hit;by=car
       }
     }
   }
   if(best&&!state){
     const shift=max(.004,best.depth+.012)
     w.x+=best.nx*shift;w.z+=best.nz*shift
     launch(w,by,best)
     return
   }
   // A slow nudge or a parked car is solid without being a knockdown.
   for(const car of cars){
     if(car.kind==='player'||abs(w.x-car.x)+abs(w.z-car.z)>car.hx+car.hz+3)continue
     for(const y of [.331,.978,1.434-.31*(w.crouch||0)]){
       const h=separateBall(car,b.set(w.x,w.y+y,w.z),y<.4?.31:.42)
       if(!h||h.depth<=0||abs(h.ny)>.69)continue
       w.x+=h.nx*(h.depth+.004);w.z+=h.nz*(h.depth+.004)
     }
   }
   drive.walker.setTranslation(a.set(w.x,w.y+center-(w.lastDrop||0),w.z))
 }
 // The solver handles the moving hulls. Also project the end of the capsule
 // against the final car pose: police steering may run after world.step().
 function separate(cars){
   const torso=parts[0].body
   for(let i=0;i<3;i++){
     let corrected=false
     for(const car of cars){
       centre.copy(torso.translation())
       if(car.kind==='player'||abs(centre.x-car.x)+abs(centre.z-car.z)>car.hx+car.hz+3)continue
       axis.copy(up).applyQuaternion(torso.rotation())
       for(const d of [-half,0,half]){
         const hit=separateBall(car,b.copy(centre).addScaledVector(axis,d),radius+.055)
         if(!hit||hit.depth<=.001)continue
         delta.set(hit.nx,hit.ny,hit.nz).multiplyScalar(hit.depth+.004)
         translate(delta);centre.add(delta);corrected=true
         const v=velocity.copy(torso.linvel())
         const closing=(hit.vx-v.x)*hit.nx+(hit.vy-v.y)*hit.ny+(hit.vz-v.z)*hit.nz
         if(closing>0)torso.setLinvel(v.addScaledVector(delta.normalize(),closing),true)
       }
     }
     if(!corrected)break
   }
 }
 function ready(x,y,z){
   return y>=-10.5&&!world.intersectionWithShape(a.set(x,y+center,z),identity,standing,
     R.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,drive.walker,undefined,drive.solid)
 }
 function rise(w){
   if(!ready(w.x,w.floor,w.z)){
     if(state.age<2.4)return
     // Pinned beside a wall: only get up where the whole capsule fits.
     let spot=false
     for(let j=0;j<36;j++){
       const r=.32+.038*j,x=w.x+r*cos(2.4*j),z=w.z+r*sin(2.4*j),y=surface(x,z)
       if(abs(y-w.floor)<.41&&ready(x,y,z)){w.x=x;w.z=z;w.floor=y;spot=true;break}
     }
     if(!spot){
       if(state.age<3)return
       // A fall below the shoreline or beneath an overhang must not leave
       // controls locked. Prefer the last dry contact, then the boarding spot.
       for(const [x,z] of [[state.safeX,state.safeZ],[w.doorX,w.doorZ]]){
         if(!Number.isFinite(x)||!Number.isFinite(z))continue
         const y=surface(x,z)
         if(ready(x,y,z)){w.x=x;w.z=z;w.floor=y;spot=true;break}
       }
       if(!spot)return
     }
   }
   release()
   state.chains=null
   state.rising=true;state.from=state.tilt.clone();state.restY=state.centerY
   state.elapsed=0;state.spin=0
   w.airborne=false;w.y=w.floor;w.vx=w.vy=w.vz=0
   w.crouch=w.lastDrop=w.land=0
   drive.walker.setTranslation(a.set(w.x,w.y+center,w.z))
   drive.walker.setHalfHeight(standing.halfHeight);drive.walker.setEnabled(true)
 }
 const field={},pressure={},kick=V()
 function exposed(w,e,dt){
   const f=impactAt(e,w.x,w.y,w.z,field)
   const shove=hypot(f.ax,f.az)
   const hit=f.swirl>.29||f.lift>10||f.depth>.69&&f.drag>0||f.shock>.32||f.cut>.5||f.quake>.68||shove>14||f.drag>1.3&&hypot(f.fx,f.fz)>2.5
   if(hit&&!state&&!w.boarding&&!w.swimming){
     const dx=f.ax+f.fx,dz=f.az+f.fz,h=hypot(dx,dz)
     launch(w,{kind:'hazard',x:w.x,z:w.z},{nx:h?dx/h:cos(w.a),nz:h?dz/h:sin(w.a),speed:4+f.force*6,vx:w.vx,vz:w.vz})
     sound(f.wash?'splash':'hit',.72)
   }
   if(!state||state.rising)return false
   e.bodyPeak=max(e.bodyPeak||0,w.y-w.floor)
   e.bodyDrift=max(e.bodyDrift||0,hypot(w.x-e.originX,w.z-e.originZ))
   for(const part of parts){
     const rb=part.body,p=rb.translation(),v=rb.linvel()
     if(f.wash)f.depth=max(0,f.water-p.y+part.r)
     const a=bodyForce(f,v.x,v.y,v.z,62,part.r*2,pressure)
     // Gravity is owned by Rapier. Different limb velocities and immersion
     // depths generate torque through the constrained shoulder/hip chains.
     kick.set(a.x,a.y+9.81,a.z)
     if(f.swirl>.05)kick.z+=f.swirl*(part===parts[0]?3:-6)
     if(kick.lengthSq()>.0001)rb.applyImpulse(kick.clampLength(0,109).multiplyScalar(rb.mass()*min(.1,dt)),true)
   }
   return hit||f.swirl>.16
 }
 function update(w,dt,player){
   if(!w.foot||dt<=0)return
   const cars=sweeps.begin(dt,player)
   if(!state||state.rising)standingContact(w,cars)
   const event=w.hazard?.damageEnabled&&!w.inside&&w.hazard.event
   const carried=event&&exposed(w,event,dt)
   if(w.fallSpeed>10&&!state&&!w.swimming){
     launch(w,{x:w.x,z:w.z,kind:'fall'},{nx:cos(w.a),nz:sin(w.a),speed:w.fallSpeed,vx:w.vx,vz:w.vz})
   }
   w.fallSpeed=0
   if(!state)return
   w.stun=.52;w.knocked=true
   state.age+=dt
   if(state.rising){
     state.elapsed+=dt
     const t=min(1,state.elapsed/riseTime),u=T.MathUtils.smoothstep(t,.08,1)
     state.blend=1-u
     state.tilt.copy(state.from).slerp(identity,u)
     axis.copy(up).applyQuaternion(state.tilt)
     state.centerY=state.restY+(1-state.restY)*abs(axis.y)
     if(t>=1){
       w.stun=0;w.knocked=false;w.bodyImpact=state=null
       w.immune=w.time+.31
     }
     return
   }
   separate(cars);sample(w)
   // A moving bumper can throw the actor off a pier. Catch the waterline
   // before the rigid bodies reach the seabed, retaining horizontal drift.
   if(w.y< -9&&!(carried&&event.wash)){
     const sea=wavePoint(w.x,w.z,w.time,drive.traffic?.wind??.2).y
     w.seaY=sea
     if(w.floor<sea-1.08&&w.y<sea-.9){
       release()
       w.stun=0;w.knocked=false;w.bodyImpact=state=null
       w.airborne=w.ground=false;w.swimming=true
       w.crouch=w.lastDrop=w.land=0;w.immune=w.time+.8
       w.swimDepth=sea-w.y;w.soaked=1;w.vx*=.3;w.vz*=.3;w.vy=max(-2.5,w.vy)
       drive.walker.setTranslation(a.set(w.x,w.y+center,w.z))
       drive.walker.setHalfHeight(standing.halfHeight);drive.walker.setEnabled(true)
       sound('splash',.92)
       return
     }
   }
   // Prevent the body sinking between the terrain's sampled triangles.
   if(state.centerY<radius+half*abs(axis.y)-.023){
     delta.set(0,radius+half*abs(axis.y)-state.centerY,0)
     translate(delta);sample(w)
   }
   if(!w.airborne&&state.age>.25&&!state.planted){state.planted=true;sound('hit',.69)}
   if(w.floor>=-10.5){state.safeX=w.x;state.safeZ=w.z}
   const stable=!w.airborne&&abs(w.vy)<.86&&hypot(w.vx,w.vz)<1.83
   state.settle=stable?state.settle+dt:0
   if(!carried&&(state.age>.93&&state.settle>.19||state.age>2.65&&!w.airborne||state.age>3.4&&abs(w.vy)<.15&&!w.airborne||state.age>4&&abs(w.vy)<.05&&hypot(w.vx,w.vz)<.2&&w.y<w.floor+.6))rise(w)
 }
 return {remember,update,clear}
}
