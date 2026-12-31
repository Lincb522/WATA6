import R from '@dimforge/rapier3d-compat'
import {Quaternion,Vector3} from 'three'
import {impactAt,bodyForce} from '../impactField.js'
const {max,min,hypot,atan2,abs,exp}=Math
const up=new Vector3(0,1,0)
const clamp=x=>max(0,min(1,x))
// Transfer the existing collision hull between tyre control and the Rapier
// solver. No hidden second vehicle, timer-driven flight or camera rotation.
export function vehicleImpact(ground,impact){
 const sample={},force={},impulse=new Vector3(),lever=new Vector3(),axis=new Vector3()
 const q=new Quaternion(),zero={x:0,y:0,z:0}
 let body,mode,target,mass,car,driver
 function reset(){
   if(target)delete target.wreck
   if(driver)delete driver.disasterStep
   target=mode=body=car=driver=null
 }
 function push(c,dt){
   const e=driver.hazard?.damageEnabled&&driver.hazard.event
   if(!e||mode.righting)return
   const p=body.translation(),v=body.linvel()
   const f=impactAt(e,p.x,p.y-mode.pivot,p.z,sample)
   const {x,y,z}=bodyForce(f,v.x,v.y,v.z,mass,car.h,force)
   impulse.set(x,y+9.81,z).multiplyScalar(mass*dt)
   // Aerodynamic centre above the centre of mass; bow impact below it.
   lever.set(car.w*.14,car.h*(f.wash?-.32:.37),car.d*.19)
     .applyQuaternion(body.rotation()).add(p)
   body.applyImpulseAtPoint(impulse,lever,true)
   const s=body.angvel(),speed=hypot(s.x,s.y,s.z)
   if(speed>5.6)body.setAngvel(axis.copy(s).multiplyScalar(5.6/speed),true)
   mode.load=max(mode.load,f.swirl,f.shock,f.scour,f.quake*.69,f.force*.58)
   mode.floating=f.depth>.31&&f.drag>.4
 }
 function enter(d,hull,base,m){
   const w=d.world
   car=hull;target=w.park||w;driver=w;mass=m
   body=hull.body
   mode=target.wreck={pivot:base,rotation:new Quaternion().copy(body.rotation()),
     origin:{x:target.x,z:target.z},time:0,load:0,peak:0,priorY:0,rest:0,shot:0}
   w.disasterStep=push
   body.setBodyType(R.RigidBodyType.Dynamic,true)
   hull.collider.setMass(m)
   body.recomputeMassPropertiesFromColliders()
   body.setLinearDamping(.108);body.setAngularDamping(.58)
   body.setLinvel({x:hull.vx,y:hull.vy,z:hull.vz},true)
   body.setAngvel(zero,true)
   body.setAdditionalSolverIterations(3)
   if(!w.foot){d.hold=false;d.accel=d.heave=d.turn=d.bank=d.bodyPitch=d.throttle=0}
 }
 function prepare(d,hull,pivot,m){
   const w=d.world,a=w.park||w
   if(mode&&(target!==a||car!==hull||!body.isValid())){
     if(body?.isValid())release(d)
     else reset()
   }
   if(!mode){
     const e=w.hazard?.damageEnabled&&w.hazard.event
     if(!e||d.region!=='mesa'||d.crew||w.inside||w.boarding||!hull||!hull.body.isValid())return false
     if(w.foot&&hypot(w.x-a.x,w.z-a.z)>45)return false
     const f=impactAt(e,a.x,a.y,a.z,sample)
     const v=bodyForce(f,hull.vx,0,hull.vz,m,hull.h,force)
     const lift=v.y>-.8&&f.lift>0,water=f.depth>.3&&f.drag>.6&&hypot(f.fx,f.fz)>1.35
     const hit=f.shock>.34||f.quake>.59||f.cut>.61||f.kind==='slide'&&f.risk>.32
     const blow=f.swirl>.28||f.kind==='cyclone'||f.kind==='wind'
     if(!(lift||water||hit||blow&&hypot(v.x,v.z)>(d.brake?12:7.1)))return false
     enter(d,hull,pivot,m)
   }
   mode.load=0;mode.floating=false
   return true
 }
 function release(d){
   const a=target
   body.setLinvel(zero,true);body.setAngvel(zero,true)
   body.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
   body.setAdditionalSolverIterations(0)
   a.y=a.floor+.048
   car.x=a.x;car.z=a.z;car.y=a.y+mode.pivot;car.yaw=-a.a
   body.setTranslation({x:car.x,y:car.y,z:car.z},true)
   body.setRotation(q.setFromAxisAngle(up,car.yaw),true)
   car.reset=true
   a.grade=0;a.course=a.a
   if(!driver.foot){d.speed=d.accel=d.vertical=0}
   reset()
 }
 function finish(d,dt){
   const a=target,p=body.translation(),v=body.linvel(),m=mode
   m.time+=dt
   a.x=p.x;a.z=p.z;a.y=p.y-m.pivot;a.floor=ground(p.x,p.z)
   m.rotation.copy(body.rotation()).normalize()
   const clearance=max(0,a.y-a.floor)
   m.peak=max(m.peak,clearance)
   m.height=clearance
   m.shot+=(clamp(max(clearance/6,m.load)) - m.shot)*(1-exp(-dt*3.4))
   if(!driver.foot){
     d.speed=hypot(v.x,v.z);d.vertical=v.y
     d.travel+=d.speed*dt
   }
   if(m.priorY< -3.6&&v.y-m.priorY>3.1)impact(d,v.y-m.priorY,'坠落撞击')
   m.priorY=v.y
   const e=driver.hazard?.event
   if(e){
     e.carPeak=max(e.carPeak||0,m.peak)
     e.carDrift=max(e.carDrift||0,hypot(p.x-m.origin.x,p.z-m.origin.z))
   }
   m.rest=m.load<.27&&!m.floating&&abs(v.y)<1.6&&hypot(v.x,v.z)<3&&clearance<max(car.w,car.d)?m.rest+dt:0
   // Recover a submerged car or a parked vehicle left outside the local
   // terrain patch. Never restore steering in mid-air.
   if((a.y< -12&&a.floor<-.55)||a.y<a.floor-5||driver.foot&&hypot(a.x-driver.x,a.z-driver.z)>54){
     a.x=m.origin.x;a.z=m.origin.z;a.floor=ground(a.x,a.z)
     impact(d,18,'救援拖回')
     release(d);return
   }
   if(m.rest>.56&&!m.righting){
     m.righting=m.rotation.clone();m.recover=0;m.base=a.y
     axis.set(1,0,0).applyQuaternion(m.rotation)
     m.heading=atan2(axis.z,axis.x)
     m.delta=atan2(Math.sin(m.heading-a.a),Math.cos(m.heading-a.a))
   }
   if(m.righting){
     // Ease the grounded vehicle onto its wheels, blending the chase
     // heading only after the violent motion has ended.
     const k=clamp(m.recover+=dt/.76),s=k*k*(3-2*k)
     a.a=m.heading-m.delta*(1-s)
     m.rotation.copy(m.righting).slerp(q.setFromAxisAngle(up,-m.heading),s)
     a.y=m.base+(a.floor+.048-m.base)*s
     body.setRotation(m.rotation,true)
     body.setTranslation({x:a.x,y:a.y+m.pivot,z:a.z},true)
     body.setLinvel(zero,true);body.setAngvel(zero,true)
     if(k===1)release(d)
   }
 }
 return {prepare,finish,reset}
}
