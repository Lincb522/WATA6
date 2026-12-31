import R from '@dimforge/rapier3d-compat'
import {Vector3} from 'three'
const {min,max,sin,cos,exp,abs}=Math
// Hold a level horizon while the subject tumbles. Ray-test several camera
// booms. The normal camera only knows about standing-height obstructions.
export function disasterLens(drive){
 const origin=new Vector3(),vector=new Vector3(),ray=new R.Ray(origin,vector)
 const directions=[0,.52,-.52,1.13,-1.13,1.82,-1.82,2.61,-2.61]
 let bearing=0,height=0,length=0,last=0,tracking
 return (frame,d)=>{
   const w=frame.course?.world
   const state=w?.foot?w.bodyImpact:w?.wreck
   if(!state||w.foot&&state.kind!=='hazard'||!w.foot&&d.manual||w.warm){
     tracking=null;return
   }
   const dt=min(.1,max(0,w.time-last))
   if(tracking!==state){tracking=state;bearing=0;height=0;length=0}
   last=w.time
   const rise=min(1,max(0,(w.y-w.floor)/8)),swell=w.hazard?.water
   const amount=w.foot?min(1,state.age*2.5)*state.blend:state.shot
   if(amount<.005)return
   const focus=w.foot?state.centerY:state.pivot
   origin.set(w.x,w.y+focus,w.z)
   const dist=(w.foot?5.4:7.45)+rise*3.3
   const elev=.33+.38*rise+(swell?.37:0)
   const exclude=drive.shape
   function gap(angle,el){
     vector.set(-cos(w.a+angle)*cos(el),sin(el),-sin(w.a+angle)*cos(el))
     const hit=drive.world.castRay(ray,dist+.42,true,R.QueryFilterFlags.EXCLUDE_SENSORS,
       undefined,exclude,undefined,c=>{
         // Skip character capsules, including our own ragdoll.
         if(c.shapeType()===R.ShapeType.Capsule)return false
         return true
       })
     return hit?max(.9,hit.timeOfImpact-.43):dist
   }
   let best=-Infinity,next=0,high=elev
   for(const delta of directions){
     for(let j=0;j<2;j++){
       const el=elev+j*.44
       const score=gap(delta,el)-abs(delta-bearing)*1.75-abs(delta)*.84-j*.76
       if(score>best){best=score;next=delta;high=el}
     }
     if(best>dist-.25)break
   }
   const blend=1-exp(-dt*7)
   bearing+=(next-bearing)*blend
   height+=(high-height)*blend
   const reach=gap(bearing,height)
   length=min(reach,(length||reach)+(dist-length)*blend)
   const span=max(min(dist*.36,2.46),length)
   const cam=frame.cam,at=frame.at
   cam[0]+=(vector.x*span-cam[0])*amount
   cam[1]+=(focus+vector.y*span-cam[1])*amount
   cam[2]+=(vector.z*span-cam[2])*amount
   at[0]*=1-amount;at[1]+=(focus-at[1])*amount;at[2]*=1-amount
   frame.roll*=1-amount
   frame.fov+=(58-frame.fov)*amount
 }
}
