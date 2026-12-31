// Runway-tangent coordinates in metres. q = 0 at main-gear contact,
// q < 0 in flight. The simulation samples the same clock at any frame rate
// or crew speed multiplier. This is a game model, not certified performance.
const {min,max,abs,sqrt,exp,sin,cos,atan2,PI}=Math
const clamp=x=>min(1,max(0,x))
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const rad=PI/180,G=9.80665
const FINAL=2400
const endPoints={
 island:{touchX:-385,exitX:1050,stopX:1130},
 mainland:{touchX:-920,exitX:530,stopX:610}
}

// Standard-density attenuation, payload relative to the catalogue's reference
// load and a type-specific flare. Dynamic pressure is evaluated with ground
// speed in still air so high-altitude runways require more energy to stop.
export function landingEnvelope(m,to,passengers){
 const prop=m.style==='prop',large=clamp((m.length-17)/52)
 const density=(1-max(to.level,0)/44330)**4.256
 const empty=m.mass*(prop?.66:.69)
 const kg=empty+min(m.seats,passengers??m.seats*.78)*91
 const referenceKg=empty+m.seats*.78*91
 const vRef=m.vRotate/1.055*sqrt(kg/(density*referenceKg))
 const vTouch=vRef*(prop?.936:.949)
 const flareDistance=(vRef+vTouch)*.5*(3.36+large*.94)
 const sinkRate=.70+clamp((vTouch-38)/50)*.36
 const normalPitch=(prop?1.32:1.94)*rad
 const flarePitch=min((prop?3.18:4.68)*rad,Math.atan((m.clearance-.62*m.radius)/(.42*m.length))*.79)
 const noseTime=1.74+large*1.09+(prop?0:.26)
 return {...endPoints[to.id==='island'?'island':'mainland'],kg,rho:1.225*density,
   vRef,vTouch,flareDistance,sinkRate,normalPitch,flarePitch,noseTime,exitSpeed:7.5}
}

// Precompute longitudinal work in short distance cells. Wheel braking is
// limited by supported weight, aided by aerodynamic drag and engine reverse.
// Solve for the autobrake demand once per dispatch to meet the taxi exit
// speed. The crew never teleports to the end of the strip on a slow frame.
function groundRun(m,env){
 const {touchX,exitX,stopX,kg,rho,vTouch,noseTime,exitSpeed}=env
 const prop=m.style==='prop',length=exitX-touchX
 const cells=Math.ceil(length/2),dx=length/cells
 const speed=new Float64Array(cells+1),time=new Float64Array(cells+1)
 const wing=m.span*m.span/(prop?11.15:9.4)
 const dragFactor=.5*rho*wing/kg
 const reverseStart=prop?.29:.5
 const revGain=(prop?.41:.73)*min(1,(vTouch/72)**2)
 const spoiler=t=>smooth(.04,.88,t)
 const reverse=(t,v)=>smooth(reverseStart,reverseStart+1.63,t)*smooth(prop?15:24,prop?30:40,v)
 const brake=(t,v)=>smooth(.25,noseTime+.42,t)*(.45+.55*smooth(exitSpeed,22,v))
 function integrate(demand,save=false){
   let v=vTouch,t=0
   if(save)speed[0]=v
   for(let i=1;i<=cells;i++){
     const mid=t+dx/(2*v),liftDump=spoiler(mid)
     const supported=clamp(1-(1-liftDump*.81)*.83*(v/vTouch)**2)
     const tyre=(.0125+.446*demand*brake(mid,v))*G*supported
     const aero=dragFactor*v*v*(prop?.033+.038*liftDump:.059+.104*liftDump)
     const decel=tyre+aero+revGain*reverse(mid,v)
     const vv=v*v-2*dx*decel
     if(vv<=0)return 0
     const next=sqrt(vv)
     t+=2*dx/(v+next);v=next
     if(save){speed[i]=v;time[i]=t}
   }
   return v
 }
 let lo=0,hi=1
 for(let i=0;i<28;i++){
   const demand=(lo+hi)*.5
   if(integrate(demand)>exitSpeed)lo=demand
   else hi=demand
 }
 const demand=(lo+hi)*.5
 const achieved=integrate(demand,true)
 if(abs(achieved-exitSpeed)>.002)throw Error('Unable to meet taxi handoff speed for '+m.code)
 speed[cells]=exitSpeed
 const rollSeconds=time[cells]
 // Preserve the original straight-ahead fallback for sessions without
 // apron routing. The taxi controller normally takes over at exitX.
 const stopDistance=stopX-exitX,slowDown=.5*exitSpeed**2/stopDistance
 function state(q){
   const exitReady=q>=length-1e-6
   let v,t,decel
   if(exitReady){
     const x=min(stopDistance,max(0,q-length))
     v=sqrt(max(0,exitSpeed**2-2*slowDown*x))
     t=rollSeconds+2*x/(v+exitSpeed)
     decel=slowDown
   }else{
     const i=min(cells-1,Math.floor(q/dx)),delta=q-i*dx
     const a=speed[i],b=speed[i+1]
     decel=(a*a-b*b)/(2*dx)
     v=sqrt(max(0,a*a-2*decel*delta))
     t=time[i]+2*delta/(a+v)
   }
   const retract=smooth(8,20,v)
   return {speed:v,rollTime:t,exitReady,acceleration:-decel,
     spoiler:spoiler(t)*retract,reverse:reverse(t,v),
     brake:exitReady?slowDown/(.446*G):demand*brake(t,v),
     flaps:.36+.64*smooth(exitSpeed,24,v)}
 }
 function distance(t){
   if(t>=rollSeconds){
     const u=min(t-rollSeconds,exitSpeed/slowDown)
     return length+u*(exitSpeed-.5*slowDown*u)
   }
   let a=0,b=cells
   while(b>a+1){
     const k=(a+b)>>1
     if(t<time[k])b=k
     else a=k
   }
   const dt=t-time[a],accel=(speed[b]-speed[a])/(time[b]-time[a])
   return a*dx+dt*(speed[a]+.5*accel*dt)
 }
 return {state,distance,rollSeconds,demand}
}

// Airborne timings use the integral of reciprocal ground speed. A constant
// deceleration flare meets the wheel-speed solution without a speed step.
function finalLeg(env,inbound){
 const {vRef,vTouch,flareDistance:D,sinkRate,normalPitch,flarePitch}=env
 const slope=.055,terminal=sinkRate/vTouch
 const bend=(slope-terminal)/(2*D),offset=.5*D*(slope-terminal)
 const decel=.5*(vRef*vRef-vTouch*vTouch)/D
 const k=(inbound-vRef)/(FINAL-1200)
 const flareTime=2*D/(vRef+vTouch),stableTime=flareTime+(1200-D)/vRef
 const speedAt=x=>x<D?sqrt(vTouch*vTouch+2*decel*x):vRef+max(x-1200,0)*k
 function until(x){
   if(x<D)return 2*x/(vTouch+speedAt(x))
   if(x<=1200)return flareTime+(x-D)/vRef
   return stableTime+(abs(k)<1e-9?(x-1200)/vRef:Math.log1p((x-1200)*k/vRef)/k)
 }
 function distance(t){
   if(t<flareTime)return t*(vTouch+.5*decel*t)
   if(t<stableTime)return D+(t-flareTime)*vRef
   return 1200+vRef*(abs(k)<1e-9?t-stableTime:Math.expm1((t-stableTime)*k)/k)
 }
 function state(x){
   const v=speedAt(x),flaring=x<D
   // Align value and derivative to the cruise planner's 5.7% descent at
   // the outer fix. Fall rate then eases continuously to the sink target.
   const u=clamp((x-D)/(FINAL-D)),blend=u*u*(3-2*u)
   const correction=offset+x*(.057-slope)
   const agl=flaring?x*(terminal+bend*x):slope*x-offset+blend*correction
   const gradient=flaring?terminal+2*bend*x:
     slope+blend*(.057-slope)+6*u*(1-u)*correction/(FINAL-D)
   const flare=1-smooth(0,D,x)
   const power=.068+(.68*v/max(1,env.cruise*.877)-.068)*(1-flare)
   return {speed:v,agl,pitch:mix(normalPitch,flarePitch,flare),power,vertical:-gradient*v,
     rollTime:-until(x),acceleration:flaring?-decel:x>1200?-k*v:0,
     phase:flaring?'拉平':'最后进近',exitReady:false,spoiler:0,flaps:1,brake:0,reverse:0}
 }
 return {state,distance,until,seconds:until(FINAL)}
}

// Main bogie and nose-wheel coordinates match buildCivil(). Resolve pitch
// around the main-wheel contact patch, then damp each strut independently.
function gearPose(m,env){
 const longGear=m.span>30
 const mainArm=.053*m.length+(longGear?min(m.radius*.195,.51)*1.095:0)
 const wheelbase=.316*m.length+mainArm
 const leg=m.clearance-m.radius*.7
 const travel=min(.36,.11*leg)
 const load=.53+.08*clamp(env.kg/m.mass)
 const compress=t=>t<=0?0:clamp(load*(1-exp(-4.85*t)*cos(9.2*t)))
 return st=>{
   const t=st.rollTime,main=t>=0,nose=t>=env.noseTime
   const compression=compress(t),noseCompression=compress(t-env.noseTime)
   const squat=compression*travel,front=noseCompression*travel
   const settle=atan2(squat-front,wheelbase)
   const pitch=main?mix(env.flarePitch,settle,smooth(.04,env.noseTime,t)):st.pitch
   const altOffset=(mainArm*sin(pitch)+(m.clearance-squat)*cos(pitch)-m.clearance)*smooth(136,108,st.agl??0)
   return {pitch,altOffset,compression,noseCompression,main,nose,
     mainSquat:squat/leg,noseSquat:front/leg}
 }
}

export function makeLandingProfile(m,to,passengers,cruise=m.cruise){
 const env=landingEnvelope(m,to,passengers)
 env.cruise=m.cruise
 const inbound=mix(env.vRef,cruise,(FINAL-1200)/(29500-1200))
 const air=finalLeg(env,inbound),run=groundRun(m,env),pose=gearPose(m,env)
 const limit=env.stopX-env.touchX
 function sample(q){
   const st=q<0?air.state(-q):run.state(q)
   const gear=pose(st)
   if(q>=0){
     st.agl=0
     st.power=.06+.48*st.reverse
     st.vertical=0
     st.phase=q>=limit-1e-6?'抵达':!gear.nose?'主轮接地':
       st.rollTime<env.noseTime+.88?'前轮落地':
       st.reverse>.1?'反推减速':st.speed>13?'刹车滑跑':'低速滑行'
   }
   return {...st,...gear,sinkRate:env.sinkRate,elapsed:air.seconds+st.rollTime}
 }
 function advance(q,seconds){
   const t=(q<0?-air.until(-q):run.state(q).rollTime)+seconds
   return t<0?-air.distance(-t):min(limit,run.distance(t))
 }
 return {...env,finalDistance:FINAL,rollSeconds:run.rollSeconds,finalSeconds:air.seconds,
   brakeDemand:run.demand,sample,advance}
}
