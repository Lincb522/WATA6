import {vehicleForces,syncHull} from './trafficForces.js'
import R from '@dimforge/rapier3d-compat'
import {airportFlights,flightObstacle} from './airTraffic.js'

const {sin,cos,hypot,atan2,abs,min,max,ceil}=Math
const arc=a=>atan2(sin(a),cos(a))

// Each hull has a single owner. The steering controller, character sweeps,
// ray tests and rigid body contacts see the same box in world coordinates.
export function vehicleBodies(world,traffic){
 const active=[],index=new Map()
 const p={x:0,y:0,z:0},q={x:0,y:0,z:0,w:1}
 const aircraft=new Map(),forces=vehicleForces()
 let player=null,lastFlightTime,reserve
 function pose(x,y,z,yaw,pitch=0){
   p.x=x;p.y=y;p.z=z
   // Match the render rig's YXZ rotation (bank is zero).
   const u=sin(yaw*.5),v=cos(yaw*.5),s=sin(pitch*.5),c=cos(pitch*.5)
   q.x=u*s;q.y=u*c;q.z=v*s;q.w=v*c
 }
 function add(source,kind,w,h,d,x,y,z,yaw){
   pose(x,y,z,yaw)
   const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
     .setTranslation(x,y,z).setRotation(q).setCcdEnabled(true))
   const collider=world.createCollider(R.ColliderDesc.cuboid(.5*w,.5*h,.5*d)
     .setFriction(.49).setRestitution(.045),body)
   const car={source,body,collider,kind,w,h,d,x,y,z,yaw,prevX:x,prevY:y,prevZ:z,prevYaw:yaw,
     vx:0,vy:0,vz:0,turn:0,pitch:0,prevPitch:0,reset:true}
   if(kind==='player')player=car
   else{active.push(car);index.set(source,car)}
   return car
 }
 function remove(car){
   if(!car)return
   if(car.source?.displaced)delete car.source.displaced
   world.removeRigidBody(car.body)
   if(car===player)player=null
   else{index.delete(car.source);active.splice(active.indexOf(car),1)}
 }
 function snap(car,x,y,z,yaw,pitch=car.pitch){
   pose(x,y,z,yaw,pitch)
   car.body.setTranslation(p,true)
   car.body.setRotation(q,true)
 }
 function record(car,x,y,z,yaw,dt,pitch=0){
   const dx=x-car.x,dy=y-car.y,dz=z-car.z
   const limit=car.kind==='player'?380:car.kind==='flight'?85:65
   // Respawn/fast travel must not transfer momentum across the island.
   const discontinuity=car.reset||dt<=0||hypot(dx,dy,dz)>limit*dt+.18
   car.prevX=discontinuity?x:car.x;car.prevY=discontinuity?y:car.y
   car.prevZ=discontinuity?z:car.z;car.prevYaw=discontinuity?yaw:car.yaw
   car.turn=arc(yaw-car.prevYaw)
   car.prevPitch=discontinuity?pitch:car.pitch;car.pitch=pitch
   car.x=x;car.y=y;car.z=z;car.yaw=yaw
   car.vx=discontinuity?0:dx/dt;car.vy=discontinuity?0:dy/dt;car.vz=discontinuity?0:dz/dt
   car.reset=false
   if(discontinuity)snap(car,x,y,z,yaw)
 }
 for(const o of traffic.obstacles)add(o,'traffic',o.w,o.h,o.d,o.x,o.y,o.z,o.yaw||0)
 // Opt in from the world clock only. A newly visible flight has no
 // previous trajectory; never sweep the wrap across the entire island.
 function flights(time){
   const delta=time-lastFlightTime
   lastFlightTime=time
   const dt=delta>0&&delta<=.25?delta:0
   for(const state of airportFlights(time)){
     let car=aircraft.get(state.id)
     if(state.x<=-4500||state.x>=5300){
       if(car){remove(car);aircraft.delete(state.id)}
       continue
     }
     const {w,h,d,x,y,z,yaw}=flightObstacle(state)
     if(!car){
       car=add(state,'flight',w,h,d,x,y,z,yaw)
       aircraft.set(state.id,car)
     }else Object.assign(car.source,state)
     record(car,x,y,z,yaw,dt,state.pitch)
     snap(car,x,y,z,yaw)
     car.pending=true
   }
   world.propagateModifiedBodyPositionsToColliders()
 }
 function patrol(source,dt){
   let car=index.get(source)
   if(!source.active){remove(car);return null}
   if(car&&source.displaced)return car.collider
   const {x,z}=source,y=source.y+(source.metro?source.h/2:.825),yaw=-source.a
   if(!car)car=add(source,source.metro?'city':'police',source.w??4.94,source.h??1.61,source.d??2,x,y,z,yaw)
   record(car,x,y,z,yaw,dt)
   // Dispatch runs at the end of a tick. Queries see the displayed car
   // immediately. Its swept path is consumed by the next physics step.
   snap(car,x,y,z,yaw)
   world.propagateModifiedBodyPositionsToColliders()
   car.pending=true
   return car.collider
 }
 function next(car,t){
   const x=car.prevX+t*(car.x-car.prevX),y=car.prevY+t*(car.y-car.prevY),z=car.prevZ+t*(car.z-car.prevZ)
   pose(x,y,z,car.prevYaw+t*car.turn,car.prevPitch+t*(car.pitch-car.prevPitch))
   car.body.setNextKinematicTranslation(p)
   car.body.setNextKinematicRotation(q)
 }
 function step(dt,x,y,z,yaw){
   // Reset just the steering probe, then replay the resolved movement for
   // the rigid-body solver. Never teleport a moving bumper into a limb.
   const free=player.body.isDynamic()
   if(!free){
     snap(player,player.x,player.y,player.z,player.yaw)
     record(player,x,y,z,yaw,dt)
   }
   forces.begin(player)
   let speed=hypot(player.vx,player.vy,player.vz)
   for(const car of active){
     if(forces.enroll(car)){
       speed=max(speed,min(24,hypot(car.vx,car.vy,car.vz)))
       continue
     }
     if(car.kind==='traffic'){
       const o=car.source
       record(car,o.x,o.y,o.z,o.yaw||0,dt)
     }else{
       if(car.pending)snap(car,car.prevX,car.prevY,car.prevZ,car.prevYaw,car.prevPitch)
       else record(car,car.x,car.y,car.z,car.yaw,dt,car.pitch)
       car.pending=false
     }
     // A distant airliner must not increase the solver rate of a street
     // scene on the other side of the map.
     if(car.kind!=='flight'||abs(car.x-x)+abs(car.z-z)<260&&abs(car.y-y)<42)
       speed=max(speed,hypot(car.vx,car.vz))
   }
   world.propagateModifiedBodyPositionsToColliders()
   if(dt<=0)return
   // Resolve at least 90 Hz. When dynamic parts are present, also bound
   // travel per substep to roughly a limb radius at street speeds.
   const dynamic=world.bodies.len()>active.length+1
   // CCD takes care of airborne cars. Their vertical speed should not
   // multiply the solver workload of every joint and every fragment.
   const storm=forces.active||free
   const n=min(32,max(1,ceil(dt*90),dynamic?ceil(min(speed,storm?19.5:Infinity)*dt/.15):0))
   world.timestep=dt/n
   for(let i=1;i<=n;i++){
     const t=i/n
     if(!free)next(player,t)
     for(const car of active)if(!car.source?.displaced)next(car,t)
     if(forces.active)forces.apply(world.timestep)
     player?.source?.world?.disasterStep?.(player,world.timestep)
     world.step()
   }
   if(free)syncHull(player)
   if(forces.active){
     forces.finish()
     traffic.syncDisplaced?.()
   }
 }
 return {
   create(source,w,h,d,x,y,z,yaw){
     remove(player)
     return add(source,'player',w,h,d,x,y,z,yaw).collider
   },
   probe(x,y,z,yaw){
     if(player?.body.isDynamic())return
     snap(player,x,y,z,yaw)
     world.propagateModifiedBodyPositionsToColliders()
   },
   world,step,patrol,flights,get parked(){return reserve},clearBay(){
     remove(reserve);reserve=null
   },takeCar(o,park){
     const car=index.get(o)
     if(!car||car.kind!=='traffic'&&car.kind!=='city')return false
     if(car===reserve){reserve=null;o.taken=true}
     else if(car.kind==='city')o.taken=true
     else if(!traffic.take?.(o))return false
     remove(car)
     if(park&&player){
       remove(reserve)
       const {w,h,d}=player
       const source={parkedId:park.id,roadCar:true,pulledOver:true,park,x:park.x,z:park.z,
         y:park.y+h*.5,yaw:-park.a,streetCar:park.streetCar,w,h,d}
       reserve=add(source,'traffic',w,h,d,source.x,source.y,source.z,source.yaw)
     }
     return true
   },vehicles:()=>active,trafficCollider:o=>index.get(o)?.collider,playerVehicle:()=>player
 }
}
