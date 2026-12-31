import {walkHeading} from '../follow.js'

const {cos,sin,min,max,hypot,exp,PI}=Math
export const walkSpeed=1.72,runSpeed=6.85
const clamp=(v,lo,hi)=>min(hi,max(lo,v))
const blend=(a,b,k,h)=>a+(b-a)*(1-exp(-k*h))

// Movement is integrated in metres per second. Reuse one result per walker
// across substeps, including the values needed after Rapier clips the path.
export function footMotor(w,dt,fore,right,freeLook){
 const m=w.footMotor??={dx:0,dz:0,speed:0}
 const [forward,side]=walkHeading(w,dt,fore,right,freeLook)
 const h=dt||1e-6
 // walkHeading already projects the stick onto this frame's final pose.
 const a=w.a
 const swim=w.swimming
 const dive=w.aqua?.dip||0
 const energy=w.aqua?.rest?.78:1
 // Keep the centre of a short stick available for walking even when
 // sprint is toggled. Both gamepad and touch feed the same radial input.
 const reach=min(1,hypot(fore,right))
 const run=swim?w.sprint:w.sprint*clamp((reach-.21)/.79,0,1)
 const maxSpeed=swim?(1.55+1.16*w.sprint)*energy*(1-.156*dive-.186*Math.abs(w.aqua?.effort||0)):(walkSpeed+(runSpeed-walkSpeed)*run)*(1-.384*w.crouch)*(1-.31*w.ads)
 const stroke=w.swimPhase||0
 // Two thrusts per cycle. The leg drive follows the insweep, then
 // drag takes speed away through the glide. Crawl alternates power arms.
 const fast=w.swimFast??w.sprint
 const kick=swim?1+(1-fast)*(.137*cos(stroke-4.34)+.228*cos(2*stroke-2.49))
     +fast*.127*cos(2*stroke-3.17):1
 const speed=maxSpeed*kick*(fore<0&&(w.firstPerson||w.aimHeld||w.ads>.15)?(swim?.66:.8):1)/max(1,hypot(forward,side))
 let x=(forward*cos(a)-side*sin(a))*speed,z=(forward*sin(a)+side*cos(a))*speed
 if(swim&&w.aqua?.returning&&(w.aqua.clearX||w.aqua.clearZ)){
   x=2.3*w.aqua.clearX;z=2.3*w.aqua.clearZ
 }
 const force=w.hazard
 if(force&&!w.inside){
   const slow=1/(1+force.drag*.85)
   x=x*slow+force.x;z=z*slow+force.z
 }
 const vx=w.vx,vz=w.vz
 const brake=!x&&!z,reverse=vx*x+vz*z<0
 m.restart=!brake&&!m.command&&hypot(vx,vz)<.42
 m.command=!brake
 // Faster deceleration on release than on a direction reversal, with
 // less air control. Integrate the exponential, not just the end velocity.
 // Preserve takeoff momentum when a key is released in the air. On the
 // ground take a quick first step, then load the trailing leg before
 // reaching a sprint. Braking out of a sprint takes a longer step.
 const launch=clamp(1-hypot(vx,vz)/2.2,0,1)
 const response=force?.ice>.4&&!swim?2.4:swim?(brake?2.63:4.45):w.airborne?(brake?.39:2.22):
   brake?16.7-4.6*clamp((hypot(vx,vz)-walkSpeed)/(runSpeed-walkSpeed),0,1):reverse?12.4:11.2-4.5*run+2.2*launch*(1-run)
 w.vx=blend(vx,x,response,h)
 w.vz=blend(vz,z,response,h)
 m.dx=x*dt+(vx-w.vx)/response
 m.dz=z*dt+(vz-w.vz)/response
 m.speed=speed
 if(w.boarding){
   // Door alignment is handled by the vehicle, without residual input.
   w.vx=w.vz=m.dx=m.dz=0
 }
 return m
}

// Reconcile the desired velocity with the actual displacement. This avoids
// a burst of stored speed after leaving a wall and preserves the slide tangent.
export function footContact(w,dt,dx,dz,surface){
 const m=w.footMotor,h=max(dt,.001)
 const x=dx/h,z=dz/h
 const nx=m.dx-dx,nz=m.dz-dz
 const error=nx*nx+nz*nz
 if(error>(.009*h)**2){
   const loss=max(0,(w.vx*nx+w.vz*nz)/error)
   w.vx-=loss*nx;w.vz-=loss*nz
   if(hypot(dx,dz)<.009*h)w.vx=w.vz=0
 }
 const dist=hypot(dx,dz),speed=min(8.5,dist/h)
 m.blocked=error>(.009*h)**2&&speed<.014
 const accelX=(x-(w.moveVX||0))/h,accelZ=(z-(w.moveVZ||0))/h
 const forward=cos(w.a)*accelX+sin(w.a)*accelZ
 const lateral=cos(w.a)*accelZ-sin(w.a)*accelX
 const b=w.boarding,approach=b&&!b.out&&!b.progress
 const k=w.airborne||b&&!approach||w.swimming?0:1
 w.driveLean=blend(w.driveLean||0,clamp(forward/21,-1,1)*k,12,h)
 w.sideLean=blend(w.sideLean||0,clamp(lateral/14,-1,1)*k,11,h)
 w.moveVX=x;w.moveVZ=z
 m.support=k?surface:null
 w.pace=blend(w.pace,min(1,speed/walkSpeed),speed>.2?13:18,h)
 // A longer stride when running keeps step frequency believable. Do not
 // enumerate steps while airborne or when a wall blocks the desired motion.
 if(w.swimming){
   const lift=w.aqua?.effort||0
   const effort=min(1,hypot(speed,lift*1.44)/1.29)
   const stroke=w.sprint*clamp((speed-.56)/1.22,0,1)
   const yaw=Number.isFinite(w.swimFacing)?w.a-w.swimFacing:0
   w.swimFacing=w.a
   w.swimTurn=blend(w.swimTurn||0,clamp(Math.atan2(sin(yaw),cos(yaw))/(h*3.2),-1,1),8,h)
   w.swimFast=blend(w.swimFast||0,stroke,6.6,h)
   w.swimVertical=blend(w.swimVertical||0,lift,9.3,h)
   const pitch=Math.atan2(lift*1.76,.47+speed)
   w.swimPitch=blend(w.swimPitch||0,pitch,6.9,h)
   w.swimEffort=blend(w.swimEffort||0,effort,6,h)
   w.swimPhase=(w.swimPhase||0)+dt*(2.14+w.swimEffort*(1.88+1.34*w.swimFast))
   w.slopeX=w.slopeZ=0
   return false
 }
 if(surface&&k){
   // Fit a ground plane in actor space, excluding cliffs. The ankle IK
   // receives the height difference under each foot, not a root tilt.
   const u=.32*cos(w.a),v=.32*sin(w.a)
   const along=surface(w.x+u,w.z+v)-surface(w.x-u,w.z-v)
   const across=surface(w.x-v,w.z+u)-surface(w.x+v,w.z-u)
   w.slopeX=blend(w.slopeX||0,clamp(along/.64,-.38,.38),24,h)
   w.slopeZ=blend(w.slopeZ||0,clamp(across/.64,-.38,.38),24,h)
 }else w.slopeX=w.slopeZ=0
 // Start from mid-stance after a rest. This way the support leg is
 // underneath the hips and the free heel can lead the first step.
 if(k&&speed>.068&&(m.restart||(w.stillTime??1)>.31)){
   w.stride=PI*(Math.ceil(w.stride/PI-.498)+.498)
   w.pushOff=w.time
   w.stridePitch=4.42
 }
 w.stillTime=speed<.068&&k?(w.stillTime??1)+dt:0
 const last=w.stride
 // A light thumb input takes shorter steps, instead of playing a
 // full-length walking cycle at a fraction of its normal speed.
 // Each half-turn represents one footfall. The walking stride is
 // shorter than a running stride, with a smooth transition at push-off.
 const pace=min(1,speed/walkSpeed)
 const length=.147+.579*Math.sin(pace*PI*.5)+.174*max(0,speed-walkSpeed)
 const pitch=PI/(length*(1-.105*w.crouch))
 if(k&&speed>.068){
   // Do not wind up a very short shuffle on the very first step.
   const start=clamp((w.time-(w.pushOff??-1))/.255,0,1)
   const target=min(pitch,4.42+start*start*21)
   w.stridePitch=blend(w.stridePitch??target,target,19,h)
 }
 w.stridePitch??=PI/.726
 if(k&&(!approach||speed>.03))w.stride+=dist*w.stridePitch
 return Math.floor(w.stride/PI)!==Math.floor(last/PI)
}
