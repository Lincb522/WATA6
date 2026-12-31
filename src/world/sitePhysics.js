import R from '@dimforge/rapier3d-compat'
import {siteLayout} from '../responseArt.js'

const {abs,min,max,hypot,atan2,sin,cos}=Math
// The dispatch station stays fixed in the survey's frame. Emergency
// equipment shares the vehicle/foot controller's world and its CCD steps.
export function createSitePhysics(drive){
 const world=drive.world
 let event,items=[],ox=0,oy=0,oz=0
 const q={x:0,y:0,z:0,w:1}
 function reset(){
   for(const o of items){
     if(o.body?.isValid())world.removeRigidBody(o.body)
     o.body=null
   }
   if(event){delete event.siteItems;delete event.siteImpacts}
   event=null;items=[]
 }
 function overlaps(o,w){
   const dx=w.x-o.X,dz=w.z-o.Z
   if(w.foot&&abs(dx*event.dx+dz*event.dz)<o.w*.5+.41&&
      abs(dz*event.dx-dx*event.dz)<o.d*.5+.41&&
      abs(w.y+.83-o.Y)<.94+o.h*.5)return true
   const car=drive.playerVehicle?.()
   if(!car||abs(car.y-o.Y)>.2+(o.h+car.h)*.5)return false
   const a=cos(car.yaw),b=-sin(car.yaw),c=event.dx,s=event.dz
   const u=car.x-o.X,v=car.z-o.Z
   const C=abs(a*c+b*s),S=abs(a*s-b*c)
   return abs(a*u+b*v)<.09+(car.w+C*o.w+S*o.d)*.5&&
     abs(a*v-b*u)<.09+(car.d+S*o.w+C*o.d)*.5&&
     abs(c*u+s*v)<.09+(o.w+C*car.w+S*car.d)*.5&&
     abs(c*v-s*u)<.09+(o.d+S*car.w+C*car.d)*.5
 }
 function install(o){
   const bd=o.mass?R.RigidBodyDesc.dynamic():R.RigidBodyDesc.fixed()
   bd.setTranslation(o.X,o.Y,o.Z).setRotation(q)
   if(o.mass)bd.setLinearDamping(.16).setAngularDamping(.34).setCcdEnabled(true)
   const body=o.body=world.createRigidBody(bd)
   function box(w,h,d,x=0,y=0,z=0,fraction=1){
     const shape=R.ColliderDesc.cuboid(w*.5,h*.5,d*.5)
       .setTranslation(x,y,z).setFriction(.68).setRestitution(o.type==='cone'?.31:.12)
     if(o.mass)shape.setMass(o.mass*fraction)
     world.createCollider(shape,body)
   }
   if(o.type==='rail'){
     box(.122,.437,o.d,0,.281,0,.54)
     for(const s of [-1,1]){
       const z=s*(o.d*.5-.271)
       box(.798,.121,.184,0,-.439,z,.14)
       box(.122,.737,.094,0,-.034,z,.09)
     }
   }else if(o.type==='cone'){
     box(.395,.074,.395,0,-.328,0,.68)
     const cone=R.ColliderDesc.cone(.328,.175)
     world.createCollider(cone.setTranslation(0,.037,0).setMass(o.mass*.32).setRestitution(.26),body)
   }else box(o.w,o.h,o.d)
 }
 function step(d,dt,e,enabled){
   const w=d?.world
   if(!enabled||!e||!w||w.inside||!world){
     if(event)reset()
     return
   }
   if(event!==e||abs(e.x-ox)+abs(e.z-oz)+abs(e.y-oy)>.015&&items.length){
     reset()
     items=siteLayout(e)
     event=e;ox=e.x;oy=e.y;oz=e.z
     if(!items.length)return
     Object.defineProperty(e,'siteItems',{value:items,configurable:true})
     e.siteImpacts=0
     const half=-atan2(e.dz,e.dx)*.5
     q.y=sin(half);q.w=cos(half)
     for(const o of items){
       o.X=ox+o.x*e.dx-o.z*e.dz
       o.Y=oy+o.y+o.h*.5+.017
       o.Z=oz+o.z*e.dx+o.x*e.dz
     }
   }
   let entered=false
   for(const o of items){
     if(!o.body){
       if(hypot(w.x-o.X,w.z-o.Z)>35)continue
       // Never place the player inside a solid when an event is created.
       // Wait until the occupied footprint is clear, with no position write.
       if(overlaps(o,w)){o.skip=true;continue}
       o.skip=false
       install(o);entered=true
       continue
     }
     const b=o.body
     if(!o.mass||b.isSleeping())continue
     const p=b.translation(),v=b.linvel(),r=b.rotation()
     if(!o.struck&&(hypot(p.x-o.X,p.z-o.Z)>.31||hypot(r.x,r.z)>.27)){
       e.siteImpacts++;o.struck=true
       const car=drive.playerVehicle?.()
       if(car&&!w.foot&&abs(car.y-p.y)<car.h+1&&hypot(car.x-p.x,car.z-p.z)<car.w*.5+o.d*.5+1.1){
         const speed=hypot(car.vx,car.vz)
         if(speed>1.3&&Number.isFinite(d.speed)){
           // The hull is kinematic. Return the displaced mass's acquired
           // momentum to the driving model without moving the hull.
           d.speed=max(0,d.speed-min(speed,hypot(v.x,v.z))*o.mass/1320)
           d.hold=false
           if((d.t??0)-(d.collision?.t??-1)>.17)d.collision={
             seq:(d.collision?.seq||0)+1,t:d.t??0,kind:'hit',point:p,
             material:o.type==='rail'?'metal':'soft',name:'应急设施',
             speed,strength:min(.58,speed*o.mass/760)}
         }
       }
     }
     // At the edge of the local terrain mesh keep the last stable pose.
     if(max(abs(w.x-p.x),abs(w.z-p.z))>38&&p.y<e.ground(p.x,p.z)+.14)b.sleep()
   }
   if(entered)world.propagateModifiedBodyPositionsToColliders()
 }
 return {step,reset}
}
