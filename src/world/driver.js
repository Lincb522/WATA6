// Seated, doorway and stumble are three poses of one citizen. Angles use
// the car's forward (+X) and right (+Z); the near door is at -side * Z.
import {Quaternion,Vector3} from 'three'
import {alignElbow} from './residentMotion.js'

const {sin,cos,min,max,PI}=Math
const ease=(l,h,t)=>{const x=min(1,max(0,(t-l)/(h-l)));return x*x*(3-2*x)}
const q=new Quaternion(),v=new Vector3(),X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1)
export function driverPose(a,car,b,time){
 const j=car.source?.displaced||car.displaced
 const t=b?.progress||0,side=b?.side||1,heading=j?0:-car.yaw,u=cos(heading),w=sin(heading)
 const grab=ease(.10,.26,t),scoot=ease(.14,.40,t),out=ease(.27,.54,t),release=ease(.46,.67,t)
 const twist=ease(.21,.52,t)
 const brace=ease(.39,.54,t)*(1-ease(.55,.685,t))
 const back=sin(PI*release),step=ease(.29,.645,t)
 const forward=.087-.088*scoot-.047*out-1.58*ease(.52,.748,t)
 const depth=-.35+(.35-side*.48)*grab-side*(.374*scoot+.787*out+.752*release)
 const lean=.035*sin(time*1.22+a.seed)
 a.x=car.x+u*forward-w*depth
 a.z=car.z+w*forward+u*depth
 a.a=heading-side*(1.43*twist+1.146*release)
 a.y=car.y-car.h/2+.015
 a.s=.778+(a.stature-.778)*step
 a.yaw.setFromAxisAngle(Y,-a.a)
 a.stride=null
 a.behavior=t===0?'driving':t<.19?'opening':t<.49?'pulling':'stumble'
 const parts=a.parts,s=a.s
 function orient(j,roll=0,tilt=0,pan=0){
   const o=parts[j]
   o.q.copy(a.yaw).multiply(q.setFromAxisAngle(Z,roll))
   if(tilt)o.q.multiply(q.setFromAxisAngle(X,tilt))
   if(pan)o.q.multiply(q.setFromAxisAngle(Y,pan))
   if(j===0)return
   const parent=parts[o.parent]
   o.p.copy(o.socket).multiplyScalar(s).applyQuaternion(parent.q).add(parent.p)
   o.p.sub(v.copy(o.anchor).multiplyScalar(s).applyQuaternion(o.q))
 }
 const height=.57+(.899*s-.57)*out-.131*brace-.032*back
 parts[0].p.set(a.x,a.y+height,a.z)
 orient(0,.043*(1-out),.146*brace*side)
 const pull=grab*(1-release)
 orient(1,.054*(1-grab)-.26*pull-.318*brace,side*(.288*pull+.169*back),side*.314*pull)
 orient(2,.022+lean-.075*pull+.118*brace,side*.166*pull,side*.53*pull+lean)
 for(let j=0;j<2;j++){
   const e=j?1:-1,arm=3+2*j,leg=7+2*j,outside=side===e
   const wheel=1-grab
   orient(arm,.68*wheel-.061*pull+.501*brace,-e*(.23+.48*pull+.36*brace),.14*side*pull)
   orient(arm+1,1.89*wheel+(outside?1.57:.91)*pull+1.41*brace,-e*(.09+.79*pull+.44*brace))
   alignElbow(parts[arm],parts[arm+1])
   const foot=ease(outside?.326:.4,outside?.52:.61,t),flail=sin(foot*PI)
   orient(leg,1.515*(1-foot)+.34*flail+.557*brace+(outside?.4:-.32)*back,-e*(.062+.39*flail+.12*brace))
   orient(leg+1,.278*(1-foot)-.754*flail-.57*brace+(outside?.15:-.48)*back,-e*(.09+.164*flail))
   parts[leg+1].ankle.copy(a.yaw).multiply(q.setFromAxisAngle(Z,.16*(1-foot)-.438*flail))
 }
 if(b){
   // The player reaches the actual near shoulder and sleeve in world
   // space; no separate recorded trajectory is used for the hands.
   const grip=b.grip??={hands:[new Vector3(),new Vector3()]}
   const near=side>0?3:5
   grip.hands[0].set(.092*s,.067*s,-.046*s*side).applyQuaternion(parts[near].q).add(parts[near].p)
   grip.hands[1].set(.161*s,.094*s,-.151*s*side).applyQuaternion(parts[1].q).add(parts[1].p)
 }
 if(j){
   v.set(car.x,car.y,car.z)
   for(const o of parts){
     o.p.sub(v).applyQuaternion(j.q).add(v)
     o.q.premultiply(j.q)
     o.ankle?.premultiply?.(j.q)
   }
 }
}

// Blend the last bracing pose back into the locomotion rig. Recompute all
// joint anchors to avoid stretching links or separating the shoulder seam.
export function leaveSeat(a,b,time){
 a.handoff={time,p:a.parts[0].p.clone(),q:a.parts.map(o=>o.q.clone()),s:a.s}
 a.s=a.stature
 Object.assign(a,{x0:a.x,z0:a.z,offDuty:false,retire:time+40,fear:7.2,stun:0,
   heading:a.a,fx:b.centerX,fz:b.centerZ,escapeUntil:0,escape:null,
   gait:.49,speed:.49,turnRate:0,behavior:'stumble',vx:cos(a.a)*.49,vz:sin(a.a)*.49})
}
export function settleDriver(a,time){
 const from=a.handoff
 if(!from)return
 const w=1-ease(0,.34,time-from.time)
 if(w<=0){a.handoff=null;return}
 const parts=a.parts
 for(let i=0;i<parts.length;i++){
   const o=parts[i]
   o.q.slerp(from.q[i],w)
   if(!i){o.p.lerp(from.p,w);continue}
   const parent=parts[o.parent]
   o.p.copy(o.socket).multiplyScalar(a.s).applyQuaternion(parent.q).add(parent.p)
   o.p.sub(v.copy(o.anchor).multiplyScalar(a.s).applyQuaternion(o.q))
 }
}
