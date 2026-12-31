// Game-envelope aircraft performance. Speeds are metres per second,
// angles are converted to radians once. The two physics backends share
// the servo and energy limits rather than sharing a single vertical rate.
const {abs,atan2,cos,exp,hypot,max,min,PI,sin,sqrt,tan}=Math
const rad=PI/180,clip=(x,a=0,b=1)=>min(b,max(a,x))
const move=(x,y,step)=>x+clip(y-x,-step,step)
const lag=(x,y,h,t)=>y+(x-y)*exp(-h/t)
const defs={
 //              configuration   Vr   climb  sink  bank  roll/s pitch tau spool tau lift device
 plane:       ['轻型活塞', 15,  7.6,  10, 48,  77, .39, .46,'襟翼'],
 biplane:     ['双翼特技', 12, 10.2,  13, 65, 111, .29, .45,'特技舵'],
 floatplane:  ['水陆两栖', 16,  6.3, 8.5, 39,  53, .55, .68,'襟翼'],
 glider:      ['无动力滑翔',11, 3.9,  11, 54,  46, .52, .76,'扰流板'],
 solar:       ['太阳能电动',10, 2.8,   6, 22,  24, .88,1.20,'节能'],
 jet:         ['变后掠翼', 31,   62,  60, 71, 152, .25, .53,'襟翼'],
 j35:         ['舰载双发', 30,   54,  54, 66, 135, .28, .62,'襟翼'],
 f35:         ['短距垂直', 29,   49,  47, 63, 121, .31, .72,'升力扇'],
 canard:      ['鸭翼特技', 22,   41,  45, 74, 175, .21, .39,'高机动'],
 flyingwing:  ['无尾飞翼', 28,   26,  31, 49,  57, .47, .91,'开裂舵'],
 airliner:    ['民航运输', 28, 13.4,  14, 29,  18, .96,1.55,'襟翼'],
 cargojet:    ['重型运输', 24, 10.8,  13, 25,  14,1.16,1.88,'襟翼'],
 heli:        ['单旋翼',    0,  8.4, 6.1, 29,  57, .48, .60,'悬停'],
 rescue:      ['纵列双旋翼',0,  6.7, 4.8, 23,  39, .71, .85,'悬停'],
 autogyro:    ['自转旋翼', 10,  5.2, 7.8, 35,  51, .55, .50,'预旋'],
 tiltrotor:   ['倾转旋翼', 18, 12.1, 9.8, 34,  42, .71, .87,'短距垂直'],
 balloon:     ['热气球',    0,  4.7, 4.1,  3,   3,2.82,3.10,'持续加热'],
 blimp:       ['轻型飞艇',  0,  4.4, 5.3, 12,  17,1.75,1.95,'定点']
}
const gear=new Set('floatplane glider solar jet j35 f35 canard flyingwing airliner cargojet tiltrotor blimp'.split(' '))
const hover=new Set('heli rescue tiltrotor f35 blimp'.split(' '))
const gliders=new Set(['balloon','glider'])
export function performanceFor(id,a){
 const def=defs[id]
 if(!def)return null
 let [name,vr,climb,sink,bank,roll,tau,spool,device]=def
 let gross=1,cruise=0,thrust=0
 if(a&&id==='airliner'){
   // Passenger load and span vary independently. The game mass refers
   // to the loaded design mass. Empty seats reduce inertia and Vr.
   const seats=max(1,a.seats||150),full=clip((a.passengers??seats)/seats)
   const span=clip(a.span||sqrt(seats)*3,12,85)
   const mass=clip(a.mass||seats*454,3100,680000)
   gross=1-clip(91*seats/mass,.06,.28)*(1-full)
   cruise=clip(a.cruise||192,43,280)
   vr=clip((a.vRotate||cruise*.33)*sqrt(gross),20,min(90,cruise*.75))
   const scale=clip(span/34,.45,2.4)
   roll=clip(21/scale,9,32);bank=clip(34-scale*3,24,34)
   tau=.53+.37*scale;spool=1.03+.42*scale
   climb=clip((cruise*.094+2)/(sqrt(scale)*gross),6.4,24)
   sink=clip(cruise*.083,7,21)
   thrust=clip(3.65/sqrt(scale)/gross,2.55,5.7)
   name=a.code||a.name||name
 }
 return {id,name,vr,climb,sink,bank:bank*rad,roll:roll*rad,tau,spool,device,cruise,thrust,gross,
   flaps:device==='襟翼',retract:gear.has(id),hover:hover.has(id),noPower:gliders.has(id),
   rotor:id==='heli'||id==='rescue',gas:id==='blimp'||id==='balloon'}
}
export function canFly(d){
 return d?.region==='alps'&&(d.wide||d.world)&&!d.world?.foot&&!d.deck&&!d.runway&&!d.airReturn&&!d.challenge&&!d.job&&!d.preview
}
export function flightControls(d){
 const a=d.aircraft
 if(d.foil&&d.foil.code===a?.code&&d.foil.passengers===a?.passengers&&d.foil.type.id===d.id)return d.foil
 const type=performanceFor(d.id,a)
 if(!type)return null
 if(d.unit){
   const k=d.unit.mobility/86
   type.name=d.unit.name
   type.thrust*=.62+.42*k;type.roll*=.54+.47*k;type.tau*=1.44-.43*k
   type.climb*=.71+.34*k;type.spool*=1.37-.35*k
   type.cruise*=.68+.33*k;type.vr*=1.154-.16*k
 }
 const ground=!!d.world?.ground
 return d.foil={type,code:a?.code,passengers:a?.passengers,power:null,gearMode:-1,
   gear:ground||!type.retract?1:0,setting:0,device:0,flaps:0,brake:false,drag:0,
   yaw:0,pedal:0,yawRate:0,pitch:0,bank:0,spool:ground?0:.68,hover:0,
   stall:false,rotation:type.vr,altHold:null,warning:'',net:0,ay:0,stick:0,flightPath:0}
}
export function trimAircraft(d){
 const f=d.foil
 if(!f)return
 f.power=null;f.brake=false;f.pedal=0;f.altHold=null;f.setting=0;d.targetAlt=undefined
}
export function configureAircraft(d,op,value){
 const f=flightControls(d)
 if(!f)return
 const p=f.type,w=d.world
 if(op==='gear'||op==='toggleGear'){
   if(!p.retract)return '固定起落架'
   if(w?.ground)return '接地保护 · 不能收轮'
   f.gearMode=op==='toggleGear'||f.gearMode===-1?+(f.gear<.5):f.gearMode===1?0:-1
   return f.gearMode<0?'自动起落架':f.gearMode?'放下起落架':'收起起落架'
 }
 if(op==='device'){
   f.setting=(f.setting+1)%(p.flaps?3:2)
   if(!f.setting)return p.device+' · 关闭'
   return p.device+(p.flaps?' · '+(f.setting===1?'起飞':'着陆'):' · 开启')
 }
 if(op==='hold'){
   if(w?.ground)return '离地后可锁定高度'
   f.altHold=f.altHold==null?(w?.y??d.alt+53):null
   d.targetAlt=undefined
 }
 if(op==='throttle'){
   f.power=value==null?null:clip(value)
   if(f.power>0)f.brake=false
 }
 if(op==='brake')f.brake=!f.brake
 if(op==='rudder')f.pedal=clip(value,-1,1)
 // Stick overrides are consumed by courseInputs before its next setpoint.
 if(d.navigator&&op!=='gear'&&op!=='device')d.manualControl=true
}
export function advanceFoil(d,f,h,input,roll,lift,throttle,brake,cruise,top,cap,braking){
 const p=f.type,id=d.id,w=d.world,v=d.speed,ground=w?.ground
 const guided=!!d.navigator,alt=w?.y??53+d.alt
 const agl=alt-max(0,w?.aglBase??0)
 if(guided){f.setting=0;f.power=null;f.altHold=null;f.brake=false;f.pedal=0}
 if(lift){f.altHold=null;d.targetAlt=undefined}
 const hold=f.altHold??(d.targetAlt==null?null:d.targetAlt+53)
 const up=hold==null?lift:clip((hold-alt-.44*d.vertical)/(p.climb*.93),-1,1)
 f.stick=lag(f.stick,up,h,.28*p.tau)
 f.device=move(f.device,p.flaps?f.setting*.5:f.setting,h/(p.flaps?2.2:1.1))
 f.flaps=p.flaps?f.device:0
 const autoGear=ground?1:clip(1-(agl-10)/39)
 f.gear=move(f.gear,!p.retract||ground?1:f.gearMode<0?autoGear:f.gearMode,h*.53)
 f.hover=p.hover?max(f.device,id==='f35'||id==='tiltrotor'?d.action:0):0
 if(p.hover)d.vtol=f.hover
 const poweredLift=p.rotor||p.gas||f.hover>.68
 const aeroBrake=(!guided&&f.brake)?1:max(brake,(id==='flyingwing'||id==='airliner')?d.action:0,
   id==='flyingwing'||id==='glider'?f.device:0)
 f.drag=lag(f.drag,clip(aeroBrake),h,.28)
 const nominal=p.cruise||cruise
 const acceleration=(p.thrust||cap)*(id==='solar'?.56+.44*(1-(d.night||0)):1)
 const takeoff=f.power!=null?f.power:0
 f.taxi=ground?max(throttle,takeoff,lift>0?1:0):0
 const command=ground?f.taxi:f.power??clip(.68*d.trim+.32*throttle)
 f.spool=lag(f.spool,command,h,p.spool)
 const full=max(throttle,f.spool)
 const boost=1+.49*d.boost
 const setting=f.power==null?d.trim+.6*throttle:full/.68
 const loadFlap=.085*f.flaps+.038*f.gear*+p.retract
 const induced=(1-cos(f.bank))*.19+abs(f.yaw)*.034
 const scale=id==='solar'?1-.26*f.device:1
 let target=nominal*setting*boost*scale
 if(d.burner)target+=(top-target)*d.burner
 // A balloon follows the prevailing current. A glider can only trade
 // kinetic energy for altitude. Holding nose-down regains airspeed.
 if(id==='balloon')target=clip(4+7*d.wind+sin(alt*.006)*1.15,1.2,11)
 if(id==='glider')target=nominal*(1-.31*f.stick)
 target*=max(0,1-loadFlap-induced-.45*f.drag-.125*max(0,f.stick))
 target*=1-f.hover
 const deficit=target-v
 const service=braking*(.72+.82*f.drag)
 const power=acceleration*(d.burner?1:.44+.56*clip(f.spool*2))
 f.net=clip(deficit/(p.spool*.86+.43),-service,power)
 if(id==='glider'&&!ground)f.net=clip(deficit*.52-9.81*d.vertical/max(9,v)-3.6*f.drag,-6.5,4.8)
 f.rotation=p.vr*(1-.145*f.flaps)*(id==='autogyro'?1-.35*f.device:1)
 if(poweredLift)f.rotation=0
 const vr=f.rotation
 const bankScale=(id==='biplane'||id==='canard')?.74+.26*f.device:1
 const allowed=p.bank*bankScale*(1-.26*f.flaps)*(1-.57*f.hover)
 const speedAuthority=poweredLift?1:clip(v/max(1,vr))
 f.bank=move(f.bank,ground?0:allowed*roll*speedAuthority,p.roll*bankScale*h)
 const yaw=(input.has('yawRight')?1:0)-(input.has('yawLeft')?1:0)||f.pedal
 f.yaw=lag(f.yaw,yaw,h,max(.1,.6*p.tau))
 const yawAuthority=poweredLift?.65:.12*clip(v/12)/(1+v/150)
 const coordinated=9.81*tan(f.bank)/max(11,v)
 f.yawRate=(ground?roll*.45*clip(v/6):poweredLift?(id==='balloon'?.095:id==='blimp'?.23:.83)*roll:
   clip(coordinated,-.94,.94))+f.yaw*yawAuthority
 const speed=vr*.82/sqrt(max(.43,cos(f.bank)))
 f.stall=!ground&&vr>0&&v<speed
 const liftMargin=vr?clip((v/max(speed,.1)-.57)/.59):1
 const ceilingFactor=clip(1-max(0,alt-11200)/5000,.15,1)
 const maxClimb=poweredLift?min(p.climb,10.6):min(p.climb,v*(p.bank>1?.64:.32))
 const maxDescent=min(p.sink,8+v*.52)
 const effort=f.stick>0?maxClimb*ceilingFactor:maxDescent
 let rate=effort*f.stick*liftMargin-(1-liftMargin)*8.5
 if(p.rotor&&f.power!=null&&hold==null)rate=clip(rate+(f.spool-.68)*p.climb*1.8,-p.sink,p.climb)
 if(id==='balloon')rate=clip(rate+p.climb*max(f.device,d.action)-f.drag*4,-p.sink,p.climb)
 if(id==='glider'&&!guided&&hold==null)rate+=-.51-.78*abs(f.bank)-f.drag*5+max(0,sin(d.travel/470))*.41
 if(guided&&f.stick>0)rate=max(rate,min(p.climb,2)*f.stick)
 if(alt>=16199&&rate>0)rate=0
 f.ay=clip((rate-d.vertical)/p.tau,-max(9,p.sink),max(9,p.climb))
 f.rate=rate
 d.throttle=clip(f.spool+.054*max(0,deficit))
 d.brake=ground?+(lift<0||f.brake):f.drag
}
export function attitude(d,f,h){
 // Render the path once, after the terrain/contact step. Never integrate
 // the stabilized pitch into altitude or stack it with climb a second time.
 const v=d.speed,p=f.type
 f.flightPath=atan2(d.vertical,max(2,v))
 const maxPitch=p.bank>=1?.59:.32
 let aim=clip(f.flightPath,-maxPitch,maxPitch)
 if(p.rotor||f.hover>.5)aim=clip(-d.accel*.023,-.19,.16)*(p.rotor?1:f.hover)
 else if(p.gas)aim=p.id==='balloon'?0:aim*.49
 if(d.world?.ground)aim=f.rotation>0?.081*clip(f.stick)*clip((v/f.rotation-.90)*10):0
 f.pitch=lag(f.pitch,aim,h,.11+p.tau*.24)
 d.bodyPitch=f.pitch;d.bank=f.bank
 f.warning=f.stall?'失速 · 低头增速':f.gearMode===0&&d.vertical<0&&d.world?.y-(d.world?.aglBase??0)<80?'放轮':null
}
