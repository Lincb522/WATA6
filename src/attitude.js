import {Quaternion,Vector3,Euler,Matrix4} from 'three'

// The scene uses +X nose, +Y up, +Z right. Positive body rates therefore
// mean right roll, left yaw and pitch up. Engineering estimates for game
// craft: squared radii of gyration (m²), available RCS couples (N m),
// command limit (deg/s) and effective thruster moment arm (m).
const specs={
 starship:    [[10,186,186], [55000,340000,340000],6,19],
 rocket:      [[1.9,8.8,8.8], [2150,4200,4200], 12,3.7],
 shuttle:     [[26,120,106],  [72000,185000,165000],7,12],
 capsule:     [[1.75,2.7,2.7],[740,910,910],15,1.65],
 interceptor: [[4.2,24,21],   [3700,8900,8100],11,5.8],
 starliner:   [[7,18,18],     [11800,23500,23500],10,4.5],
 saucer:      [[9,16,9],      [2000,3300,2000],13,3.6],
 probe:       [[2.1,4.4,3.5], [98,165,147],10,1.45],
 sailship:    [[19,22,4],     [610,780,245],8,3.4]
}
const {abs,atan2,cos,hypot,max,min,sin,sqrt,PI}=Math
const bounded=(n,a)=>min(a,max(-a,n))
const rad=PI/180
const q=new Quaternion(),frame=new Quaternion(),targetQ=new Quaternion(),dq=new Quaternion()
const mid=new Quaternion(),inverse=new Quaternion(),stepQ=new Quaternion()
const basis=new Matrix4(),angles=new Euler()
const east=new Vector3(),up=new Vector3(),south=new Vector3()
const momentum=new Vector3(),rates=new Vector3(),inertia=new Vector3(),limit=new Vector3()
const torque=new Vector3(),applied=new Vector3(),midL=new Vector3(),desired=new Vector3()
const tracking=new Vector3(),error=new Vector3(),nose=new Vector3(),aim=new Vector3()
const initialL=new Vector3(),change=new Vector3()
function horizon(position){
 up.fromArray(position).normalize()
 east.set(-up.y,up.x,0)
 if(east.lengthSq()<1e-20)east.set(0,1,0)
 else east.normalize()
 south.crossVectors(east,up)
 frame.setFromRotationMatrix(basis.makeBasis(east,up,south))
}
function localToWorld(out,a){
 angles.set(a.bank||0,a.heading,a.pitch,'YXZ')
 return out.setFromEuler(angles).premultiply(frame)
}
// Shortest rotation vector. The quaternion and its negative describe the
// same pose. Pick one hemisphere to avoid taking the long way around.
function logRotation(out,d){
 const n=hypot(d.x,d.y,d.z)
 const k=(d.w<0?-1:1)*(n>1e-12?2*atan2(n,abs(d.w))/n:2)
 return out.set(d.x*k,d.y*k,d.z*k)
}
function rotate(out,start,w,h){
 const n=w.length(),a=.5*n*h,k=n>1e-12?sin(a)/n:.5*h
 stepQ.set(w.x*k,w.y*k,w.z*k,cos(a))
 return out.multiplyQuaternions(start,stepQ).normalize()
}
function bodyRates(worldL,pose){
 inverse.copy(pose).invert()
 rates.copy(worldL).applyQuaternion(inverse).divide(inertia)
}
function coast(h){
 // Solve the body-frame Euler top by implicit midpoint, then use its
 // matching Cayley rotation. The free step preserves rotational energy
 // as well as inertial angular momentum, including asymmetric tumbling.
 initialL.copy(rates).multiply(inertia)
 midL.copy(initialL)
 for(let i=0;i<6;i++){
   change.crossVectors(midL,rates)
   if(change.lengthSq()===0)break
   midL.copy(initialL).addScaledVector(change,.5*h)
   rates.copy(midL).divide(inertia)
 }
 stepQ.set(.5*h*rates.x,.5*h*rates.y,.5*h*rates.z,1).normalize()
 q.multiply(stepQ).normalize()
}
function slew(e,accel,speed){
 // Leave torque in reserve for coupling and target tracking. Slow further
 // in the terminal region for smooth capture with no instantaneous stop.
 const v=min(speed,.84*sqrt(2*accel*abs(e)),1.3*abs(e))
 return e<0?-v:v
}
function command(s,target,speed){
 if(s.rcsOff)return torque.set(0,0,0)
 if(target){
   logRotation(error,dq.multiplyQuaternions(inverse,targetQ))
   desired.set(slew(error.x,limit.x/inertia.x,speed),
               slew(error.y,limit.y/inertia.y,speed),
               slew(error.z,limit.z/inertia.z,speed))
   desired.add(aim.copy(tracking).applyQuaternion(inverse))
 }else{
   // Neutral stick is rate damping, not a snap to the local horizon.
   desired.set(bounded(s.rollInput||0,1),-bounded(s.bankInput||0,1),bounded(s.pitchInput||0,1)).multiplyScalar(speed)
 }
 // Body Euler equation: torque = I * commanded acceleration + w × Iw.
 const {x,y,z}=rates
 torque.set(bounded(inertia.x*(desired.x-x)/.26+y*z*(inertia.z-inertia.y),limit.x),
            bounded(inertia.y*(desired.y-y)/.26+z*x*(inertia.x-inertia.z),limit.y),
            bounded(inertia.z*(desired.z-z)/.26+x*y*(inertia.y-inertia.x),limit.z))
}
// Attitude and angular momentum are integrated in ECI. The three Euler
// angles below are outputs for the existing YXZ render rig, never the
// integration state. The translational integrator consumes thrustAxis.
export function attitudeStep(s,dt,target){
 const [k2,maxTorque,maxRate,arm]=specs[s.id]||specs.capsule
 inertia.fromArray(k2).multiplyScalar(s.mass)
 limit.fromArray(maxTorque)
 horizon(s.position)
 if(s.attitudeQ){
   q.fromArray(s.attitudeQ)
   momentum.fromArray(s.angularMomentum)
 }else{
   localToWorld(q,s)
   momentum.fromArray(s.rates||[0,0,0]).multiply(inertia).applyQuaternion(q)
 }
 tracking.set(0,0,0)
 if(target){
   localToWorld(targetQ,target)
   if(s.rcsGoal&&s.rcsDt>0){
     inverse.fromArray(s.rcsGoal).invert()
     logRotation(tracking,dq.multiplyQuaternions(targetQ,inverse)).multiplyScalar(1/s.rcsDt)
     if(tracking.length()>.04)tracking.set(0,0,0) // a new command, not target motion
   }
   s.rcsGoal=targetQ.toArray(s.rcsGoal||[])
 }else s.rcsGoal=null
 s.rcsDt=dt
 // Midpoint Lie-group update. With RCS disabled inertial L is constant
 // even when the body rates change due to a non-spherical inertia tensor.
 const steps=2*max(1,Math.ceil(dt/.1)),h=dt/steps
 let impulse=0
 for(let i=0;i<steps;i++){
   bodyRates(momentum,q)
   command(s,target,maxRate*rad)
   if(!torque.lengthSq())coast(h)
   else{
     rotate(mid,q,rates,.5*h)
     applied.copy(torque).applyQuaternion(mid)
     midL.copy(momentum).addScaledVector(applied,.5*h)
     bodyRates(midL,mid)
     rotate(q,q,rates,h)
     momentum.addScaledVector(applied,h)
     impulse+=(abs(torque.x)+abs(torque.y)+abs(torque.z))*h/arm
   }
   if(i+1===steps/2)s.thrustAxis=nose.set(1,0,0).applyQuaternion(q).toArray(s.thrustAxis||[])
 }
 // Estimated isolated RCS expenditure (kg, representative Isp 280 s).
 // This is telemetry only; the main propulsion tanks are independent.
 s.rcsPropUsed=(s.rcsPropUsed||0)+impulse/(280*9.80665)
 bodyRates(momentum,q)
 s.rates=rates.toArray(s.rates||[])
 s.rcsTorque=torque.toArray(s.rcsTorque||[])
 s.attitudeQ=q.toArray(s.attitudeQ||[])
 s.angularMomentum=momentum.toArray(s.angularMomentum||[])
 s.inertia=inertia.toArray(s.inertia||[])
 nose.set(1,0,0).applyQuaternion(q)
 s.pointingError=target?Math.acos(bounded(nose.dot(aim.set(1,0,0).applyQuaternion(targetQ)),1)):0
 inverse.copy(frame).invert()
 dq.multiplyQuaternions(inverse,q)
 angles.setFromQuaternion(dq,'YXZ')
 s.bank=angles.x
 s.heading=angles.y
 s.pitch=angles.z
 nose.applyQuaternion(inverse)
 s.axisHeading=atan2(-nose.z,nose.x)
 s.axisPitch=atan2(nose.y,hypot(nose.x,nose.z))
}
