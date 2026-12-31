import {radius,mu,orbitSpeed,orbitHeight} from './spacePhysics.js'

const {PI,abs,asin,cos,sin,atan2,hypot,exp,log,sqrt,min,max}=Math
const DEG=PI/180,G0=9.80665
const clamp=(x,l=0,h=1)=>min(h,max(l,x))
const mix=(a,b,u)=>a+(b-a)*u
function smooth(a,b,x){
 const u=clamp((x-a)/(b-a))
 return u*u*(3-2*u)
}

// Scaled render dimensions; all physical masses and forces are SI.
// https://www.cmse.gov.cn/kpjy/htzs/ttsj/201509/t20150911_37314.html
// https://www.spacex.com/launches/starship-flight-7/
// Shuttle masses/engines are rounded, not a reconstruction of a specific STS.
// https://www.nasa.gov/space-shuttle-recordation/engines/
// https://www.nasa.gov/wp-content/uploads/2023/12/o45128943-1982-1.pdf
export const launchConfig={
 rocket:{base:28.85,size:[5.32,1.65,10.8],seat:[-.099,-.257,0,.39],clearance:.78,lookAt:-10.7,distance:53,
   labels:['四助推器分离','芯一级分离','船箭分离'],payload:{mass:8200,capacity:1100,thrust:11000,isp:305}},
 starship:{base:26.88,size:[14,2.52,5.4],seat:[4.28,-.21,0,.591],clearance:7.25,lookAt:-9.94,distance:50,
   labels:['星舰热分级点火','超重型助推器分离','星舰主机关机'],payload:{mass:183000,capacity:63000,thrust:2400000,isp:375}},
 shuttle:{base:10.8,size:[12.19,3.91,9.84],seat:[2.498,.793,0,.846],clearance:2.05,lookAt:-2.7,distance:33,
   labels:['双助推器分离','主发动机关机','外贮箱分离'],payload:{mass:101500,capacity:10000,thrust:53400,isp:313}}
}
export function launchPayload(id){return {...launchConfig[id].payload}}
// Propellant and inert mass in kg, vacuum and sea-level Isp in s, kg/s.
const booster={fuel:1007000,dry:174000,isp:270,sl:241,flow:1007000/123}
const tank={fuel:736500,dry:26500,isp:452,sl:366,flow:3*2279000/(452*G0)}
// Rounded representative engine/tank data. Four liquid strap-ons fire
// in parallel with the core. The reusable ship retains its upper tank.
const pods={fuel:162000,dry:13200,isp:292,sl:257,flow:1235}
const core={fuel:184000,dry:11200,isp:297,sl:257,flow:1220}
const upper={fuel:99500,dry:5500,isp:320,sl:232,flow:267}
const heavy={fuel:3000000,dry:230000,isp:355,sl:328,flow:19500}
const ship={fuel:775000,dry:120000,isp:375,sl:330,flow:3840}
const returnReserve=540000,towerMass=2050,fairingMass=1720
const loadLimit=3.1*G0
// Target a suborbital ellipse so that the spent tank or upper stage re-enters.
// Only the detached orbiter raises its perigee with the OMS.
const transferEnergy=-mu/(2*radius+orbitHeight+64000)
const transferSpeed=sqrt(2*(transferEnergy+mu/(radius+orbitHeight)))
const wet=t=>t.dry+t.fuel
function fuel(s,v,capacity=v){
 s.fuel=s.stageFuel=v
 s.capacity=s.stageCapacity=capacity
}
export function initLaunch(s){
 const shuttle=s.id==='shuttle',star=s.id==='starship'
 const mass=star?wet(heavy)+wet(ship):launchPayload(s.id).mass+(shuttle?
   wet(booster)+wet(tank):wet(core)+wet(upper)+wet(pods)+towerMass+fairingMass)
 Object.assign(s,{mass,stage:0,pitch:PI/2,heading:0,bank:0,
   autoPitch:PI/2,throttle:1,stageStart:0,inserted:false,mainThrottle:0,boosterThrottle:0,
   boosterFuel:shuttle?booster.fuel:star?0:pods.fuel,separations:[]})
 fuel(s,shuttle?tank.fuel:star?heavy.fuel:core.fuel)
}
function stageDue(s){
 if(s.stage>=3)return false
 if(s.action)return true
 if(s.manual)return false
 if(s.id==='shuttle'){
   if(s.stage===0)return s.boosterFuel<1e-6
   if(s.stage===2)return s.elapsed-s.stageStart>=8
 }else if(s.id==='starship'){
   if(s.stage===0)return s.fuel<=returnReserve
   if(s.stage===1)return s.elapsed-s.stageStart>=1.8
   if(s.fuel<=launchConfig.starship.payload.capacity)return true
 }else{
   if(s.stage===0)return s.boosterFuel<1e-6
   if(s.stage===1)return s.fuel<1e-6
 }
 return s.fuel<1e-6||s.energy>=transferEnergy-.01*transferSpeed&&s.apoapsis>=orbitHeight-1000
}
function release(s,event,mass,solidFuel=0){
 s.separations[event]={position:s.position.slice(),vector:s.vector.slice(),elapsed:s.elapsed,
    mass,solidFuel,j2:s.j2,attitude:[s.bank,s.pitch,s.heading]}
 s.mass-=mass
}
function detach(s){
 const i=s.stage,star=s.id==='starship'
 if(s.id==='shuttle'){
   if(i===0){
     release(s,i,booster.dry+s.boosterFuel,s.boosterFuel)
     s.boosterFuel=0
   }else if(i===2)release(s,i,tank.dry+s.fuel)
 }else if(star){
   if(i===0){
     s.boosterFuel=s.fuel
     fuel(s,ship.fuel)
   }else if(i===1){
     release(s,i,heavy.dry+s.boosterFuel)
     s.boosterFuel=0
   }else fuel(s,s.fuel,max(s.fuel,launchConfig.starship.payload.capacity))
 }else{
   if(i===0){
     release(s,i,pods.dry+s.boosterFuel)
     s.boosterFuel=0
   }else if(i===1){
     release(s,i,core.dry+s.fuel)
     fuel(s,upper.fuel)
   }else release(s,i,upper.dry+s.fuel)
 }
 s.stage++
 s.stageStart=s.elapsed
 if(s.stage===3&&!star)fuel(s,launchPayload(s.id).capacity)
}
const exhaust=(s,p)=>G0*mix(p.isp,p.sl,clamp(s.pressure/101325))
// Ideal delta-v to the next staging event at the current pressure. For
// parallel burn, assume full mains until the solid pair burns out.
function sequence(s){
 if(s.id==='starship'){
   if(s.stage===2)return [{...ship,fuel:max(0,s.fuel-launchConfig.starship.payload.capacity)}]
   if(s.stage===1)return [{...ship,fuel:min(s.fuel,ship.flow*max(0,1.8-s.elapsed+s.stageStart)),dry:heavy.dry+s.boosterFuel},
      {...ship,fuel:max(0,s.fuel-launchConfig.starship.payload.capacity)}]
   return [{...heavy,fuel:max(0,s.fuel-returnReserve),dry:heavy.dry+returnReserve},{...ship,fuel:ship.fuel-launchConfig.starship.payload.capacity}]
 }
 const shuttle=s.id==='shuttle',p=shuttle?tank:s.stage===2?upper:core
 if(s.stage===2)return shuttle?[]:[{...p,fuel:s.fuel}]
 const stages=[]
 let fuel=s.fuel
 if(s.stage===0){
   const a=shuttle?booster:pods,used=min(fuel,s.boosterFuel*p.flow/a.flow)
   const flow=a.flow+p.flow
   stages.push({flow,fuel:used+s.boosterFuel,dry:a.dry,isp:(a.flow*a.isp+p.flow*p.isp)/flow,sl:(a.flow*a.sl+p.flow*p.sl)/flow})
   fuel-=used
 }
 stages.push({...p,fuel})
 if(!shuttle)stages.push(upper)
 return stages
}
export function stageDv(s){
 if(s.stage===3)return G0*launchPayload(s.id).isp*log(s.mass/(s.mass-s.fuel))
 const p=sequence(s)[0]
 return p?exhaust(s,p)*log(s.mass/(s.mass-p.fuel)):0
}
function burn(s,p,dt,throttle){
 const flow=min(s.fuel/dt,clamp(throttle)*p.flow)
 s.mainThrottle=flow/p.flow
 fuel(s,max(0,s.fuel-flow*dt),s.capacity)
 return [flow*exhaust(s,p),flow]
}
// One half of the SRB pair. Also used if a pilot jettisons a live motor.
export function solidMotor(fuel,pressure,dt){
 const g=2*fuel/booster.fuel
 const rate=1.02+.09*smooth(.56,1,g)-.1*smooth(.35,.6,g)*(1-smooth(.62,.8,g))
 const flow=min(fuel/dt,booster.flow*.5*rate)
 return {flow,thrust:flow*exhaust({pressure},booster),power:flow/(booster.flow*.555)}
}

// Time-to-go estimate by staged rocket equation. Integrate each burn
// analytically as a full-flow segment followed by an acceleration-limited
// segment. This estimates steering authority, never position or velocity.
function burnTime(s,need){
 let m=s.mass,t=0,v=need
 for(const p of sequence(s)){
   const k=p.isp*G0,usable=p.fuel
   const full=clamp(m-p.flow*k/loadLimit,0,usable)
   const dv=k*log(m/(m-full))
   if(v<=dv)return t+m*(1-exp(-max(0,v)/k))/p.flow
   t+=full/p.flow
   m-=full
   v-=dv
   const rest=usable-full
   const dv2=k*log(m/(m-rest))
   if(v<=dv2)return t+v/loadLimit
   t+=dv2/loadLimit+2
   m-=rest+p.dry
   v-=dv2
 }
 return t+max(0,v/loadLimit)
}
function ascentPitch(s,thrust,drag){
 const shuttle=s.id==='shuttle',h=s.height
 const gamma=atan2(s.vy,s.airHorizontal)
 // Clear the tower, tip slightly, then let gravity turn the air-relative
 // velocity. The vacuum guidance law blends in above the high-q region.
 const tip=(shuttle?.21:s.id==='starship'?.76:.13)*DEG*(1-smooth(200,320,s.airHorizontal))
 const low=mix(PI/2,gamma-tip,smooth(105,200,h))
 const need=max(0,transferSpeed-s.vx)
 const t=max(4,burnTime(s,need*(1+.025*smooth(0,3500,need))))
 let acc=thrust/s.mass
 if(shuttle&&s.stage===0){
   const after=tank.flow*tank.isp*G0/(s.mass-booster.dry-s.boosterFuel)
   acc=mix(after,acc,smooth(.02,.23,s.boosterFuel/booster.fuel))
 }
 // Radial zero-effort miss/velocity feedback. Desired terminal climb is
 // zero. Compensate local gravity, centrifugal acceleration and drag.
 const support=s.gravity-s.vx*s.vx/(radius+h)+drag*s.q/s.mass*sin(gamma)
 const radial=support+6*(orbitHeight-h)/(t*t)-4*s.vy/t
 const high=asin(clamp(radial/max(.01,acc),-.45,.95))
 s.tgo=t
 return mix(low,high,shuttle?smooth(29500,56000,h):smooth(20000,51000,h))
}
function turn(s,target,rate,dt){
 const delta=target-s.heading
 s.heading+=clamp(atan2(sin(delta),cos(delta)),-rate*dt,rate*dt)
}
function insertion(s,p,dt){
 const r=radius+s.height,dv=orbitSpeed(s.height)-s.vx
 const circular=s.periapsis>=185000&&abs(dv)<.3&&abs(s.vy)<.3
 if(s.energy<0&&(s.manual||!s.fuel?s.periapsis>=160000:circular)){
   s.inserted=true
   if(!s.manual)s.throttle=0
   return s.pitch
 }
 if(s.manual)return s.pitch
 // Resolve remaining velocity error into tangential and radial control.
 // Do not fire through a turnaround if manual flight left us overspeed.
 const acc=p.thrust/s.mass
 const ax=.25*dv+.5*s.vx*s.vy/r
 const j2=s.j2?1.5*.00108262668*(6378137/r)**2*(1-3*sin(s.latitude)**2):0
 const ay=-.35*s.vy+s.gravity*(1+j2)-s.vx*s.vx/r
 const pitch=atan2(ay,abs(ax)),hdg=s.courseAngle+(ax<0?PI:0)
 turn(s,hdg,.15,dt)
 const alignment=sin(pitch)*sin(s.pitch)+cos(pitch)*cos(s.pitch)*cos(hdg-s.heading)
 s.throttle=clamp(hypot(ax,ay)/acc)*smooth(.93,.99,alignment)
 return pitch
}
function dragArea(s){
 const base=s.id==='shuttle'?(s.stage===0?38:22):s.id==='starship'?25:[11,6,4,3][s.stage]
 const transonic=s.mach==null?0:.58*exp(-(((s.mach-1.08)/.38)**2))
 const along=sin(s.pitch)*s.vy+cos(s.pitch)*s.airHorizontal*cos(s.heading-s.groundHeading)
 const incidence=s.airSpeed>1?clamp(1-(along/s.airSpeed)**2):0
 return base*(1+transonic+6*incidence)
}
// Called once per physical substep. Tank bookkeeping belongs here;
// propagate() alone integrates motion and subtracts the total mass flow.
export function guideLaunch(s,dt){
 if(stageDue(s))detach(s)
 const shuttle=s.id==='shuttle',star=s.id==='starship',i=s.stage,t=s.elapsed-s.stageStart
 if(s.id==='rocket'){
   // Tower clear after high-q; fairing unlatches independently of MECO.
   if(!s.separations[3]&&(i===3||s.height>38500&&s.q<5500))release(s,3,towerMass)
   if(!s.separations[4]&&(i===3||s.height>97500&&s.q<300))release(s,4,fairingMass)
 }
 const drag=dragArea(s)
 let thrust=0,flow=0,aim=s.pitch
 s.mainThrottle=s.boosterThrottle=0
 if(i===3){
   const p=launchPayload(s.id)
   aim=insertion(s,p,dt)
   if(t>=(star?.8:2))[thrust,flow]=burn(s,{...p,sl:p.isp,flow:p.thrust/(p.isp*G0)},dt,s.throttle)
 }else if(!shuttle||i<2){
   const p=shuttle?tank:star?(i===0?heavy:ship):(i===2?upper:core)
   let podPower=0
   if(shuttle&&i===0){
     const motor=solidMotor(s.boosterFuel*.5,s.pressure,dt)
     flow=2*motor.flow
     s.boosterFuel=max(0,s.boosterFuel-flow*dt)
     s.boosterThrottle=motor.power
     thrust=2*motor.thrust
   }else if(star&&i===1){
     // Hot staging. Three booster centre engines stay lit at reduced
     // thrust while all six ship engines start against the vented ring.
     flow=min(s.boosterFuel/dt,heavy.flow*(3/33)*.65*s.throttle)
     s.boosterFuel=max(0,s.boosterFuel-flow*dt)
     s.boosterThrottle=flow/heavy.flow
     thrust=flow*exhaust(s,heavy)
   }else if(!star&&!shuttle&&i===0&&s.boosterFuel>0)podPower=pods.flow*exhaust(s,pods)
   if(!s.manual){
     const available=p.flow*exhaust(s,p)+podPower
     const cap=clamp((s.mass*loadLimit-thrust)/available)
     s.throttle=min(cap,1-.32*smooth(27000,39200,s.q))
     // Fractional cutoff step. dE/dt = v · a avoids a frame-dependent
     // overshoot of several m/s before the much weaker OMS takes over.
     if(i===(shuttle?1:2)&&s.apoapsis>=orbitHeight-1000){
       const along=s.vy*sin(s.pitch)+s.vx*cos(s.pitch)*cos(s.heading-s.courseAngle)
       if(along>0)s.throttle=Math.min(s.throttle,clamp((transferEnergy-s.energy)*s.mass/(along*available*dt)))
     }
   }
   if(podPower){
     flow=min(s.boosterFuel/dt,pods.flow*s.throttle)
     s.boosterFuel=max(0,s.boosterFuel-flow*dt)
     s.boosterThrottle=flow/pods.flow
     thrust=flow*exhaust(s,pods)
   }
   const ignite=star&&i===1?smooth(0,.9,t):s.id==='rocket'&&i===2?smooth(.4,1.45,t):1
   const [force,used]=burn(s,p,dt,ignite*s.throttle)
   if(star&&i===0){s.boosterThrottle=s.mainThrottle;s.mainThrottle=0}
   thrust+=force
   flow+=used
   if(!s.manual&&thrust>10){
     aim=ascentPitch(s,thrust,drag)
     turn(s,s.airHorizontal<1?0:s.height<50000?s.groundHeading:s.courseAngle,2*DEG,dt)
   }
 }else s.throttle=0
 if(!s.manual){
   const maxTurn=(s.height<60000?2:3.1)*DEG*dt
   s.pitch+=clamp(aim-s.pitch,-maxTurn,maxTurn)
   s.autoPitch=aim
 }
 return {thrust,flow,dragArea:drag,pitch:s.pitch,heading:s.heading,bank:s.bank}
}
