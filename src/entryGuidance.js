import {radius as R} from './spacePhysics.js'

// Point-mass atmospheric guidance. Only control surfaces, attitude, engine
// and recovery equipment are commanded here. The propagator is the only
// owner of translational velocity, position and total mass.
const {PI,abs,max,min,sqrt,atan2,sin,cos}=Math
const deg=PI/180,G0=9.80665
const limit=(x,lo=0,hi=1)=>min(hi,max(lo,x))
const mix=(x,y,u)=>x+(y-x)*u
function ramp(a,b,x){const u=limit((x-a)/(b-a));return u*u*(3-2*u)}
function slew(x,y,rate,dt){return x+limit(y-x,-dt*rate,dt*rate)}

// Representative parameters for the game craft, not flight-test tables.
// Reference areas in m², forebody radius in m, descent thrust in N. Canopy
// entries are the effective CdA of a cluster at full inflation.
// https://www.nasa.gov/wp-content/uploads/2017/12/orion_parachutes.pdf
const craft={
 shuttle:{type:'wing',area:249.9,radius:1.15,landing:98,reference:98500},
 interceptor:{type:'wing',area:28.6,radius:.9,landing:88,reference:9050},
 capsule:{type:'chute',area:17.7,radius:2.36,drogue:33,main:1390},
 // One large canopy and an independent, short solid landing charge.
 // https://www.cmse.gov.cn/ztbd/xwzt/qzxzgcllszntbzt/fzlc/200909/t20090925_39618.html
 rocket:{type:'chute',area:7.45,radius:1.38,drogue:19.5,main:840},
 starship:{type:'powered',area:526,radius:3.6,thrust:6600000},
 probe:{type:'chute',area:5.1,radius:1.12,drogue:8,main:346},
 sailship:{type:'chute',area:6.8,radius:1.32,drogue:9.6,main:399},
 starliner:{type:'powered',area:129,radius:2.15,thrust:836000},
 saucer:{type:'powered',area:23.6,radius:2.7,thrust:104000}
}
export function initEntry(s){
 const {type}=craft[s.id]
 Object.assign(s,{type,phase:'entry',entryClock:0,drogue:0,main:0,landingBurn:0,gear:0,
  gearSelected:false,drogueAge:-1,mainAge:-1,entryFailure:'',entryWarning:'',
  brakePanel:0,loadTime:0,heatFlux:0,heatDose:0,thermal:0,alpha:type==='wing'?.68:type==='chute'?12*deg:.45,
  burning:false,flip:0,flipRate:0,flipping:false,hoverAge:0,settle:false,
  softFuel:s.id==='rocket'?10:0,turnSign:0,warningUntil:0,headingRef:s.groundHeading||0,
  recoverySite:null,forecast:null,contactAge:-1,fullBrake:false,roll:0,x:0,z:0})
 s.bank=s.bank||0
 s.throttle=0
}
function bankAngle(s,angle,dt){
 return slew(s.bank,s.manual?limit((s.bankInput||s.rollInput||0)*1.3,-1.3,1.3):angle,.48,dt)
}
function wheels(s,auto,dt){
 if(s.action){
   if(s.q>16700||s.airSpeed>190)s.entryWarning='超出放轮速度'
   else s.gearSelected=!s.manual||!s.gearSelected
 }
 if(!s.manual&&auto)s.gearSelected=true
 s.gear=slew(s.gear,s.gearSelected?1:0,.34,dt)
 if(s.gear>.25&&s.q>24800)s.entryFailure='起落架动压超限'
}

function wing(s,dt,veh,gamma,geff){
 const h=s.height,v=s.airSpeed,w=s.vy,g=s.gravity
 const qM=max(1e-5,s.q*veh.area/s.mass)
 const fast=ramp(480,1450,v)
 const equivalent=sqrt(2*s.q/1.225)
 wheels(s,h<156&&v<178,dt)
 // Limit pressure rise during the hypersonic pass. To first order
 // d(log q)/dt = -w/H + 2 v'/v. Use measured energy and lift margin
 // as feedback. No fixed waypoints or time-of-flight altitude commands.
 const final=ramp(630,240,v)
 const sinkHigh=limit(126+(5700-s.q)*.033,34,182)
 // https://www.nasa.gov/wp-content/uploads/2024/12/completeset.pdf#page=5
 // Trim glide angle to intersect the approach plane. The reference
 // is the fixed run-in aim point, never the predicted position of the craft.
 const site=s.recoverySite
 const correction=site&&Number.isFinite(site.aim)?atan2(h,max(100,-s.x-site.aim))-19.5*deg:0
 const slope=19.5*deg+limit(correction*1.7,-.1,.1)*ramp(10000,6900,h)*ramp(540,1100,h)
 const sinkGlide=v*sin(slope)
 // Decelerate toward a soft, positive wheel load, tapering the
 // commanded upward acceleration continuously over the last metre.
 const ease=Math.expm1(-max(0,h)/.8)
 const flare=sqrt(1.3**2+2*2.84*(max(0,h)+.8*ease))
 const pulling=flare<sinkGlide&&final>.98
 const sink=mix(sinkHigh,min(sinkGlide,flare),final)
 const response=pulling?limit(0.46+h/125,.46,2.2):mix(10,2.4,final)
 const normal=geff*cos(gamma)+(pulling?-2.84*ease:0)+(-sink-w)/response
 const demand=limit(normal/qM,.02,1.25)
 // Bank modulates projected vertical lift at high Mach while preserving
 // heat-shield angle. Alternate the turn as heading error changes sign.
 const shield=.68
 const highLift=1.06*sin(2*shield)
 const error=atan2(sin(s.groundHeading-s.headingRef),cos(s.groundHeading-s.headingRef))
 if(!s.turnSign||abs(error)>.075)s.turnSign=error>.075?1:-1
 // Subsonic capture: steer toward a point ahead on the extended
 // runway centreline. A coordinated turn needs tan(bank) = v*rate/g.
 let command=fast*s.turnSign*Math.acos(limit(demand/highLift,.12,1))
 if(site&&v<620){
   const lookahead=limit(-s.x*.33,410,14000)
   const target=site.heading+atan2(s.z,lookahead)
   const error=atan2(sin(s.groundHeading-target),cos(s.groundHeading-target))
   const rate=error*limit(3*v/lookahead,.05,.46)
   const capture=limit(atan2(v*rate,g),-.56,.56)
   command=mix(command,capture,ramp(620,420,v)*ramp(40,250,h))
 }
 const bank=bankAngle(s,command,dt)
 const lowTarget=limit((demand/max(.2,cos(bank))-.08)/3.6,-.04,.32)
 const desired=mix(lowTarget,shield,fast)
 const manual=limit(s.alpha+(s.pitchInput||0)*dt*.28,-.20,.97)
 const a=slew(s.alpha,s.manual?manual:desired,.34,dt)
 const clLow=(.08+3.6*min(.332,a))*(1-.66*ramp(.33,.76,a))
 const cl=mix(clLow,1.06*sin(2*a),fast)
 const cdBase=mix(.047+.253*clLow**2+.024*s.gear+.69*ramp(.34,.89,a),
                  .145+1.69*sin(a)**2,fast)+.053*ramp(212,325,v)*(1-ramp(326,552,v))
 // Regulate equivalent airspeed with the split rudder/speed brake.
 const target=veh.landing*sqrt(s.mass/veh.reference)+40*ramp(0,450,h)
 const drag=-g*sin(gamma)-w*v/15800+.24*(equivalent-target)
 const brake=s.manual?limit(s.throttle||0):limit((drag/qM-cdBase)/.36)*final
 if(!s.manual)s.throttle=brake
 s.brakePanel=slew(s.brakePanel,brake,1.55,dt)
 s.phase=h>82000?'entry':v>2250?'heat':v>400?'decel':
   pulling?'flare':h>2200?'glide':'final'
 if(a>.37&&fast<.05)s.entryWarning='失速 · 压低机头'
 s.alpha=a;s.pitch=gamma+a;s.bank=bank
 return {dragArea:(cdBase+.36*s.brakePanel)*veh.area,liftArea:cl*veh.area,bank,
         pitch:s.pitch,thrust:0,flow:0}
}

function chute(s,dt,veh,gamma){
 const h=s.height,q=s.q,v=s.airSpeed
 // The blunt base points into the relative wind. Offset the centre of
 // pressure to generate a small trim lift; banking turns its lift vector.
 const trim=12*deg*ramp(180,950,v)
 const desired=s.manual?limit(s.alpha+(s.pitchInput||0)*dt*.18,-.55,.55):trim
 const a=s.alpha=slew(s.alpha,s.drogueAge>=0?0:desired,.25,dt)
 const bank=s.bank=bankAngle(s,0,dt)
 s.pitch=gamma+PI-a
 const body=veh.area*(1-.27*sin(a)**2)
 const action=s.action
 const land=s.id==='rocket'
 const canDrogue=h<=(land?10500:8100)&&v<168&&q<7350
 const canMain=land?h<=8700&&v<85&&q<2250&&s.drogueAge>=10:h<=3700&&v<67&&q<1960
 if(s.drogueAge<0){
   if(canDrogue&&(action||!s.manual&&h<=(land?9600:5800)))s.drogueAge=0
   else if(action)s.entryWarning='减速伞超出开伞包线'
 }else if(s.mainAge<0){
   if(canMain&&(action||!s.manual&&h<=(land?8100:2740)))s.mainAge=0
   else if(action)s.entryWarning='主伞超出开伞包线'
 }
 if(s.drogueAge>=0)s.drogueAge+=dt
 if(s.mainAge>=0)s.mainAge+=dt
 // Inflation and staged disreefing. Limit opening shock by dynamic pressure,
 // not just the clock, while the fabric expands. Diameter is a render input.
 if(s.drogueAge>=0){
   const stretch=ramp(.12,3,s.drogueAge)
   const opening=limit((s.mass*G0*3.1/max(q,1)-body)/veh.drogue)
   s.drogue=max(s.drogue,min(stretch,sqrt(opening)))
 }
 if(s.mainAge>=0){
   s.drogue=0
   const open=.23*ramp(.20,3.6,s.mainAge)+.30*ramp(4.8,8.6,s.mainAge)+.47*ramp(10.8,16.2,s.mainAge)
   const opening=limit((s.mass*G0*2.6/max(q,1)-body)/veh.main)
   s.main=max(s.main,min(open,sqrt(opening)))
 }
 s.phase=s.mainAge>=0?'main':s.drogueAge>=0?'drogue':h>82000?'entry':v>2250?'heat':v>480?'decel':'fall'
 // A radar-altimeter trigger fires the four solid motors once. Resolve
 // sub-step ignition, including the final partial propellant charge.
 // https://www.cnsa.gov.cn/n6758968/n6758973/c6772124/content.html
 let thrust=0,flow=0
 if(land&&s.main>.9&&s.vy<0&&s.softFuel>0){
   const overlap=limit(1-(h-1.12)/(-s.vy*dt))
   const ve=G0*230
   flow=min(s.softFuel/dt,overlap*99000/ve)
   thrust=flow*ve
   s.softFuel=max(0,s.softFuel-flow*dt)
   if(thrust>0)s.phase='cushion'
 }
 s.landingBurn=thrust/99000
 return {dragArea:body+veh.main*s.main**2+veh.drogue*s.drogue**2,
     liftArea:body*1.19*sin(a),bank,pitch:s.pitch,thrust,flow}
}

function powered(s,dt,veh,gamma,geff){
 const h=max(0,s.height),v=s.airSpeed,w=s.vy
 const flight=ramp(155,1600,v)
 const trim=.45
 const a=s.alpha=slew(s.alpha,s.manual?limit(s.alpha+(s.pitchInput||0)*dt*.22,-.34,.88):trim,.28,dt)
 const ship=s.id==='starship'
 // The winged ship descends broadside. Estimate the altitude needed to
 // rotate, arrest its fall, and briefly hold over the landing platform.
 let control=3.7,desired=sqrt(.66**2+2*control*h)
 if(ship){
   const margin=w*w/(2*7)+max(0,-w)*5.6+105
   if(w<0&&h<min(1850,margin))s.flipping=true
   if(s.flipping){
     const rate=max(0,min(.42,sqrt(max(0,1-s.flip)*1.8)))
     s.flipRate=slew(s.flipRate,rate,.47,dt)
     s.flip=min(1,s.flip+dt*s.flipRate/(PI/2))
   }
   if(!s.manual&&s.burning&&abs(h-6)<.35&&abs(w)<.38)s.hoverAge+=dt
   if(s.hoverAge>1.5)s.settle=true
   const gap=h-6
   desired=s.settle?min(1.85,sqrt(.52**2+.94*h)):min(sqrt(max(0,14*gap)),gap*1.15)
   control=s.settle?(desired<1.85?.47:0):min(7,1.15*desired)
 }
 if(w<0&&h<3700&&-w>desired-3.4&&(!ship||s.flip>.8))s.burning=true
 const dragArea=veh.area*(1-.41*flight*sin(a-trim)**2)*(ship?1-.87*sin(s.pitch)**2*(1-flight):1)
 const dragVertical=-dragArea*s.q/s.mass*w/max(.01,v)
 wheels(s,h<147&&v<130,dt)
 let thrust=0,angle=0,bank=0,heading=0
 if(s.burning||s.manual&&h<6000&&(!ship||s.flip>.6)){
   const vertical=max(0,geff-dragVertical+control+(-desired-w)*5)
   // Critically damped lateral approach to the centre of a fixed pad.
   // Resolve the observed runway-frame miss into local east/north, then
   // tilt the thrust axis. The finite gimbal range limits cross-range.
   const axis=s.recoverySite?.heading||0,k=.56
   const dx=s.recoverySite?s.x*cos(axis)+s.z*sin(axis):0
   const dy=s.recoverySite?s.x*sin(axis)-s.z*cos(axis):0
   const east=k*k*dx+2*k*s.airEast
   const north=k*k*dy+2*k*s.airNorth
   const aim=limit(atan2(east,max(1,vertical)),-.51,.51)
   angle=slew(s.pitch-(ship?PI/2:0),s.manual?(s.pitchInput||0)*.47:aim,.62,dt)
   bank=bankAngle(s,limit(atan2(north,max(1,vertical)),-.37,.37),dt)
   heading=atan2(sin(bank),sin(angle)*cos(bank))
   const throttle=limit(s.manual?s.throttle:s.mass*vertical/(veh.thrust*cos(angle)*cos(bank)))
   thrust=min(throttle*veh.thrust,max(0,s.fuel)*G0*(ship?330:322)/dt)
   if(!s.fuel)s.entryWarning='着陆推进剂耗尽'
 }else{
   angle=slew(s.pitch,ship&&s.flipping?s.flip*PI/2:(gamma+a)*flight,.48,dt)
   bank=bankAngle(s,0,dt)
 }
 const flow=thrust/(G0*(ship?330:322))
 s.fuel=max(0,s.fuel-flow*dt)
 s.landingBurn=thrust/veh.thrust
 if(!s.manual)s.throttle=s.landingBurn
 s.pitch=angle+(ship&&(s.burning||s.manual&&h<6000&&s.flip>.6)?PI/2:0);s.bank=bank
 s.phase=h>82000?'entry':v>2250?'heat':v>480?'decel':s.burning||thrust?'braking':'approach'
 if(ship&&s.flipping){
   if(s.flip<1)s.phase='flip'
   else if(s.settle)s.phase='settle'
   else if(h<9&&s.burning)s.phase='hover'
 }
 const pitch=PI/2+Math.acos(limit(cos(angle)*cos(bank),-1,1))
 return {dragArea,liftArea:dragArea*.29*sin(2*a)/sin(2*trim)*ramp(500,2200,v),thrust,flow,pitch,heading,bank}
}

export function guideEntry(s,dt){
 const veh=craft[s.id]
 const v=s.airSpeed
 const gamma=atan2(s.vy,s.airHorizontal)
 const geff=s.gravity-s.vx*s.vx/(R+s.height)
 s.entryClock+=dt
 const previous=s.entryWarning
 s.entryWarning=''
 // Stagnation-point convective heating proxy, SI Sutton–Graves. Not
 // material temperature. Record the integrated heat dose independently.
 // https://ntrs.nasa.gov/api/citations/19900016720/downloads/19900016720.pdf#page=17
 s.heatFlux=1.74153e-4*sqrt(s.density/veh.radius)*v**3
 s.heatDose+=s.heatFlux*dt
 s.thermal=limit(s.heatFlux/1.54e6)
 s.loadTime=s.load>8?s.loadTime+dt:max(0,s.loadTime-2*dt)
 if(s.loadTime>.7)s.entryFailure='再入过载超限'
 if(s.heatFlux>3.2e6)s.entryFailure='防热层热流超限'
 const result=veh.type==='wing'?wing(s,dt,veh,gamma,geff):
   veh.type==='chute'?chute(s,dt,veh,gamma):powered(s,dt,veh,gamma,geff)
 s.force=result.thrust
 if(s.entryWarning)s.warningUntil=s.entryClock+3
 else if(s.entryClock<s.warningUntil)s.entryWarning=previous
 return result
}

export function touchdown(s){
 if(s.entryFailure)return s.entryFailure
 if(s.type==='chute'){
   if(s.main<.88)return '主伞未充分展开'
   if(s.id==='rocket'&&(abs(s.vy)>3.5||s.airHorizontal>4))return '缓冲反推不足'
   if(abs(s.vy)>11||s.airHorizontal>10)return '溅落速度过大'
 }else{
   if(s.gear<.98)return '未放下起落架'
   if(abs(s.bank)>.13)return '接地坡度过大'
   if(s.type==='wing'){
     if(abs(s.vy)>3.4)return '接地下沉率过大'
     if(s.airHorizontal>128||s.airHorizontal<67)return '速度超出着陆包线'
     if(s.pitch<-.026||s.pitch>.232)return '机体擦地'
   }else if(abs(s.vy)>2.2||s.airHorizontal>2.5||abs(s.pitch-(s.id==='starship'?PI/2:0))>.135)return '动力着陆失稳'
 }
 return ''
}
