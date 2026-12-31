import * as T from 'three'
import {V,clamp,smooth,mix} from './model.js'
import {solve} from './rig.js'

// All measurements are relative to the actual palm heel, which can sit a
// fair distance behind the controller/prop socket used by the IK chain.
export function wristPose(side,palm){
 const data=palm.userData
 const direction=V(),axis=V(),reach=V(),heel=V(),pivot=V(),candidate=V()
 const turn=new T.Quaternion(),shift=new T.Quaternion()
 const right=V(0,0,1)
 const gestureWrist=V(),elbow=V(),finger=V(),normal=V(),across=V()
 const frame=new T.Matrix4(),goal=new T.Quaternion()
 function align(start,hinge,target,q,g){
   const {mode,open}=data
   if(mode==='swim'&&g?.swim){
     // The authored hand roll is relative to the waterline of a level
     // swimmer. Carry the catch along when descending or ascending.
     q.premultiply(turn.setFromAxisAngle(right,g.water.pitch*g.swim))
   }
   axis.copy(data.axis).applyQuaternion(q)
   heel.copy(data.wrist).applyQuaternion(q)
   if(!open){
     // Move the elbow towards the back of a grip before rotating the hand.
     // Keep the forearm on its own side of the body during close holds.
     const contact=mode==='bars'||mode==='bicycle'||mode==='trigger'||mode==='support'
     if(contact){
       const length=hinge.distanceTo(target),arm=hinge.distanceTo(start)
       candidate.copy(target).add(heel).addScaledVector(axis,-length*.93)
       candidate.z=side*Math.max(side*candidate.z,.29)
       candidate.sub(start).setLength(arm).add(start)
       const d=candidate.distanceTo(target)
       const fit=smooth(.24,.33,d)*(1-smooth(.43,.62,d))
       const close=mode==='support'?smooth(.55,.91,g?.support??1):1
       hinge.lerp(candidate,fit*close*(mode==='bars'?.72:.54))
     }
   }
   // Solve the offset from the grip centre analytically. If U points down
   // the metacarpal and H is the heel offset, elbow -> socket = L*U - H.
   // Rotate that entire vector toward the forearm, preserving pronation.
   direction.subVectors(target,hinge)
   const d=direction.length()
   if(d<.001)return
   direction.multiplyScalar(1/d)
   const h=axis.dot(heel)
   const length=h+Math.sqrt(Math.max(.0001,d*d-heel.lengthSq()+h*h))
   reach.copy(axis).multiplyScalar(length).sub(heel).normalize()
   if(!open&&(mode==='bars'||mode==='bat')){
     // Roll around the bar/rim tangent or bat handle first. The fingers
     // stay wrapped around the same spot along its length.
     if(mode==='bat')pivot.set(1,0,0)
     else pivot.set(0,0,1).applyQuaternion(data.hand.quaternion)
     pivot.applyQuaternion(q)
     const sn=pivot.dot(candidate.crossVectors(reach,direction))
     const cs=reach.dot(direction)-reach.dot(pivot)*direction.dot(pivot)
     // When the bat passes parallel to the forearm both projected axes
     // vanish. Unwind by signed lateral travel instead of flipping 180°.
     const angle=mode==='bat'?
       mix(-1.83,1.102,smooth(-.825,.762,direction.dot(candidate.set(0,.54,.842).applyQuaternion(q)))):
       T.MathUtils.clamp(Math.atan2(sn,Math.max(.146,cs)),-1.17,1.17)
     turn.setFromAxisAngle(pivot,angle)
     q.premultiply(turn);reach.applyQuaternion(turn)
   }
   turn.setFromUnitVectors(reach,direction)
   const angle=2*Math.acos(clamp(turn.w))
   const max=mode==='swim'?.159:open?.155:.28
   if(angle>.0001)q.premultiply(shift.identity().slerp(turn,1-max*Math.tanh(angle/max)/angle))
 }
 // A salute touches the temple with fingertips. Solve to the fingertips
 // as a single straight radius, then put the wrist partway down it.
 function gesture(kind,amount,swing,head,start,hinge,target,q){
   const salute=kind==='salute',s=side
   const len=.189
   if(salute){
     finger.set(.167,.129,s*.348).applyMatrix4(head)
     pivot.set(.07,-.14,s)
     solve(start,finger,pivot,.407,.376+len,elbow)
     direction.subVectors(finger,elbow).normalize()
     gestureWrist.copy(finger).addScaledVector(direction,-len)
     normal.set(-.11,1,0)
   }else{
     elbow.copy(start).add(candidate.set(.181,.009,.364*s))
     direction.set(.129,1,s*(.079+.359*swing)).normalize()
     gestureWrist.copy(elbow).addScaledVector(direction,.382)
     normal.set(-1,.14,-.087*s)
   }
   // Lift from the elbow and sweep the wrist forwards. The initial and
   // destination forearms often point in opposite directions. Interpolate
   // through an outward bend to avoid folding the hand through the elbow.
   const lift=4*amount*(1-amount)
   reach.subVectors(target,hinge)
   const forearm=mix(reach.length(),gestureWrist.distanceTo(elbow),amount)
   reach.normalize().lerp(direction,amount)
   reach.x+=lift*.89;reach.z+=s*lift*.19
   const upper=mix(start.distanceTo(hinge),start.distanceTo(elbow),amount)
   hinge.lerp(elbow,amount).sub(start).setLength(upper).add(start)
   target.copy(hinge).addScaledVector(reach.normalize(),forearm)
   axis.copy(direction).multiplyScalar(-s)
   across.crossVectors(axis,normal).normalize()
   normal.crossVectors(across,axis)
   goal.setFromRotationMatrix(frame.makeBasis(normal,across,axis))
   // Transport both rolls onto one forward axis first. A shortest-path
   // slerp from a hanging palm directly to a raised one can change its
   // rotation direction halfway through a wave.
   pivot.set(1,0,0)
   axis.set(0,0,-s).applyQuaternion(q)
   q.premultiply(turn.setFromUnitVectors(axis,pivot))
   goal.premultiply(turn.setFromUnitVectors(direction,pivot))
   q.slerp(goal,amount).premultiply(turn.setFromUnitVectors(pivot,reach))
   if(amount>.27)data.pose('salute',0,undefined,0)
   align(start,hinge,target,q)
 }
 return {align,gesture}
}
