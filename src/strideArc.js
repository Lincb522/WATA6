// Shared street gait. A cycle is left heel to left heel, not one footfall.
// 'stance' takes a fraction of that cycle. Flight begins as it falls below .5.
const {cos,sin,PI}=Math
export function supportWave(angle,stance){
 // Both the planted walk and the flight of a run need a low point *after*
 // contact. Phase the low point around mid-load as ground contact shortens.
 const sink=.047+Math.max(0,.48-stance)*.211
 return -cos(2*angle-4*PI*sink)
}

// Write directly into the foot state, including the delayed knee pickup
// and the strike that readies the heel for the next planted interval.
export function swingArc(foot,phase,stance,run){
 if(phase<stance){
   foot.travel=1-2*phase/stance
   foot.clearance=foot.liftOff=foot.strike=0
   return
 }
 const u=(phase-stance)/(1-stance),v=1-u
 // The derivative of relative travel must be -2/stance at BOTH ends.
 // Concentrate the rapid reversal at the ends of a sprint to keep the
 // foot beneath the hips. A clamped tangent makes the foot hit at speed.
 const turn=u*v*((1-run)*(u*u-v*v)+run*(u**10-v**10))
 foot.travel=2*u*u*(3-2*u)-1+2*turn*(1-stance)/stance
 const wave=sin(PI*u),early=u+(.079+.119*run)*wave
 foot.clearance=sin(PI*early)**2
 foot.liftOff=sin(PI*Math.min(1,early*1.32))**2
 foot.strike=sin(PI*Math.max(0,(u-.57)/.43))**2
}
