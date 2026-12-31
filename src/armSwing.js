import * as T from 'three'
import {V,sin,cos,mix,smooth} from './model.js'

// Unoccupied hands are the end of a pair of swinging links, never a
// world-space handle. Local forward is X and the right shoulder is +Z.
export function freeArm(side){
 const elbow=V(),wrist=V(),x=V(),y=V(),z=V()
 const frame=new T.Matrix4(),orientation=new T.Quaternion()
 const s=side
 function link(from,to,length,angle,lateral){
   const reach=Math.sqrt(Math.max(.001,length*length-lateral*lateral))
   to.set(from.x+sin(angle)*reach,from.y-cos(angle)*reach,from.z+lateral)
 }
 return (g,start,hinge,target,q,k)=>{
   const {run,drive,turn,crouch,tuck,rise,forward,swim,breath}=g
   const intensity=drive*(1-.46*crouch)*(1-swim)
   const pace=s*intensity*(forward+.32*Math.abs(g.side))
   const upperBeat=pace*g.shoulderBeat,lowerBeat=pace*g.forearmBeat
   // At heel strike the opposite upper arm has nearly reversed, while
   // the wrist is finishing its arc. Elbows flex more in front than behind.
   const sprint=run*intensity
   // Run with an open backswing and a compact forearm in front. Lead
   // with the elbow, letting the palm trail on the way down. In a jump
   // push the hands behind the hips then spread them on descent.
   const carry=.25*tuck-.273*g.prep+.146*g.land
   const pitch=-.128-.423*sprint+(.281+.431*run)*upperBeat+
     .025*breath+s*(.094*turn+.046*g.bank)+.126*crouch+carry
   const flex=.272+.096*intensity+1.032*sprint+.36*crouch+.31*tuck+
     (.081+.283*run)*lowerBeat-.047*breath
   const lower=pitch+flex+.236*(lowerBeat-upperBeat)+s*.142*rise
   // The elbow clears the side of the belly. The wrist sweeps a little
   // inward in front of the ribcage and passes the hip during extension.
   const out=.518+g.sleeveGap+.037*crouch+.113*tuck+.011*sprint+.021*g.land
   const width=s*(start.z-g.hipZ)
   link(start,elbow,.377,pitch,s*T.MathUtils.clamp(out-width,.052,.212))
   const crossing=smooth(.32,1.23,lower)
   const wristOut=.527+g.sleeveGap+.036*crouch+.17*tuck-.141*crossing+.015*lowerBeat
   link(elbow,wrist,.356,lower,s*(wristOut-out))
   // -side * Z runs from wrist to fingertips in the rest sculpt.
   // Y points to the thumb, always towards the front, even in backswing.
   // Build a wrist frame along the forearm, allowing a little passive lag.
   const lag=.033+.041*pace*g.lagBeat+.022*breath
   z.subVectors(wrist,elbow).normalize()
   const dx=z.x,dy=z.y
   z.set(dx*cos(lag)+dy*sin(lag),dy*cos(lag)-dx*sin(lag),z.z*.76).normalize().multiplyScalar(-s)
   y.set(cos(lower),sin(lower),s*(.186-.115*sprint))
   x.crossVectors(y,z).normalize()
   y.crossVectors(z,x).normalize()
   orientation.setFromRotationMatrix(frame.makeBasis(x,y,z))
   hinge.lerp(elbow,k);target.lerp(wrist,k);q.slerp(orientation,k)
 }
}
