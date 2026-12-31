// Follow intent is evaluated once on simulation time, never on additional
// renders (photo, preheat, replay or temporal accumulation).
const {PI,abs,min,max,hypot,exp,sin,cos,atan2}=Math
const arc=a=>atan2(sin(a),cos(a))
const decay=(from,to,hz,dt)=>to+(from-to)*exp(-dt*hz)
const limit=x=>min(1,max(0,x))

// The lens defines the movement axes. Never feed the turning actor's
// orientation back to a held stick: D and W+D must both describe lines.
export function walkHeading(w,dt,fore,right,looking=false){
 const board=w.boarding
 // A spawn/teleport may explicitly reset only the actor's heading.
 if(!board&&w.lastFacing!==undefined&&w.lastLens===w.viewYaw&&abs(arc(w.a-w.lastFacing))>1.4){
   w.viewYaw=w.a
   w.turnRate=0
 }
 const lens=w.viewYaw??=w.a
 const directed=w.firstPerson||w.aimHeld||w.ads>.15||w.pointing>.08||
   w.fireTurn>0||w.fireFacing||w.swing>.03||w.stun||w.bodyImpact
 const magnitude=min(1,hypot(fore,right))
 const moving=magnitude>.035
 const heading=moving?atan2(right,fore):0
 const desired=lens+heading
 let goal=null
 if(board){
   if(Number.isFinite(board.a))goal=board.a
 }else if(directed)goal=lens
 else if(moving)goal=desired
 if(moving&&!board&&!looking&&!w.portrait&&!w.aimHeld&&!w.fireTurn&&!w.fireFacing&&!(w.pointing>.08)&&
     w.time>=(w.lookUntil||0)&&Number.isFinite(w.aim)){
   w.aim=decay(w.aim,w.firstPerson?.036:.128,w.firstPerson?4.9:3.6,dt)
 }
 let step=0,lead=0
 const prior=w.turnRate||0
 if(w.firstPerson&&!board){
   w.a=lens;w.turnRate=0
 }else if(goal!==null){
   let error=arc(goal-w.a)
   // Close to a half-turn either direction is equivalent. Commit to the
   // loaded leg until the pivot has started, even with a noisy stick.
   if(abs(error)>PI-.215){
     const dir=abs(prior)>.34?Math.sign(prior):Math.sign(goal-w.a)||1
     if(dir*error<0)error+=dir*2*PI
   }
   const frequency=board?min(11,19/max(1,abs(error))):
     directed?18:w.airborne?7.2:(10.5+2.2*(w.sprint||0))*(.72+.28*Math.sqrt(magnitude))
   const residual=prior-frequency*error,falloff=exp(-frequency*dt)
   const speed=board?11:directed?14:8.4+1.3*(w.sprint||0)
   step=min(speed*dt,max(-speed*dt,error+(residual*dt-error)*falloff))
   w.turnRate=min(speed,max(-speed,(prior-residual*frequency*dt)*falloff))
   lead=Math.tanh(error*1.32)
 }else{
   w.turnRate=decay(prior,0,23,dt)
   step=(prior-w.turnRate)/23
 }
 w.a+=step
 w.lastFacing=w.a;w.lastLens=lens
 w.turnLead=decay(w.turnLead||0,lead,18,dt)
 w.faceGap=arc(lens-w.a)
 if(board||!moving)return [0,0]
 const error=arc(desired-w.a)
 // On a U-turn the leading foot plants before the body drives off it.
 // In aim and eye modes the avatar instead takes a real backward step.
 // Travelling straight backwards used to give the runner a negative
 // push before the turn even began. Pivot on the loaded foot, then feed
 // the drive in along the requested heading as the free foot comes round.
 const cosine=cos(error)
 const push=limit((cosine+.41)/1.22)
 const weight=directed||w.swimming?1:push*push*(3-2*push)
 return [cosine*magnitude*weight,sin(error)*magnitude*weight]
}

export function beginOrbit(d){
 if(!d.lookHome){
   d.lookHome=[...d.target]
   if(d.view===1){
     // Match the actual elevated trailing boom before handing it to drag.
     d.az=d.target[0]=d.lookHome[0]=-PI/2
     d.el=d.target[1]=d.lookHome[1]=chaseElevation(d)
   }
 }
 d.lookDelay=.42;d.lookReturning=false
}
export function chaseElevation(d){
 if(d.world?.highland&&d.region==='mesa')return d.world.city?.273:.173
 if(d.world&&d.region==='alps'&&!d.world.ground)return .151+.266*limit(((d.world.y-(d.world.aglBase??0))-180)/3250)
 return d.region==='mesa'?.304:d.wide&&d.region==='alps'?.151:.29
}
export function followVehicle(d,dt,held=false){
 if(d.preview||d.world?.foot||d.watch||d.site)return
 const moving=abs(d.speed)>.32
 if(d.view===1&&!held&&!d.deck&&!d.runway&&!d.launch&&!d.airReturn&&!d.returnFlight){
   // Avoid swinging the boom on a brake tap or in the neutral gear gap.
   if(moving&&d.reverse)d.backingFor=min(.24,(d.backingFor||0)+dt)
   else d.backingFor=max(0,(d.backingFor||0)-dt)
   if(d.backingFor>.13)d.rearward=true
   else if(!d.backingFor&&(!d.reverse||!moving))d.rearward=false
   const target=d.rearward?1:0
   if((d.rearArc||0)!==target){
     const t=limit((d.rearArc||0)+(target?1:-1)*dt*1.18)
     d.rearArc=t
     d.reverseView=PI*t*t*(3-2*t)
   }
 }
 if(!d.lookHome)return
 if(held){d.lookDelay=.42;return}
 if(!moving&&!d.lookReturning)return
 d.lookDelay-=dt
 if(d.lookDelay>0)return
 d.lookReturning=true
 const home=d.lookHome
 // Run the return through pilot's normal camera smoothing, taking the
 // shortest path even after several revolutions of the orbit control.
 d.target[0]=home[0]+Math.round((d.az-home[0])/(2*PI))*2*PI
 d.target[1]=home[1]
 if(abs(d.az-d.target[0])+abs(d.el-d.target[1])<.002){
   d.az=d.target[0]=home[0];d.el=home[1]
   d.manual=false;d.lookHome=null;d.lookReturning=false
 }
}

export function followSeat(s,d,dt,held=false){
 const pace=limit(abs(d.speed??d.velocity??0)/5)
 if(held){s.lookDelay=.42;return}
 s.lookDelay=max(0,(s.lookDelay||0)-dt)
 if(s.lookDelay>0)return
 if(pace>.06)s.centering=true
 if(!s.centering)return
 // The seat and controls remain bolted to the chassis. Only the driver's
 // gaze anticipates the bend, and recentres as steering is released.
 const pan=-(d.steer||0)*pace*(d.reverse?-.107:.16)
 s.pan=decay(s.pan,pan,6.7,dt);s.tilt=decay(s.tilt,0,7.4,dt)
 if(abs(s.pan)<.0005&&abs(s.tilt)<.0005&&!pace){
   s.pan=s.tilt=0;s.centering=false
 }
}
