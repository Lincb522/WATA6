import {Euler,Quaternion} from 'three'
import {mix,sin,cos,clamp,smooth,PI} from './model.js'
import {propagate,sample,radius,omega} from './spacePhysics.js'
import {guideEntry,touchdown} from './entryGuidance.js'
import {profiles,suspension} from './returnSignature.js'
import {approachScale} from './groundBlend.js'
const {min,max,abs,exp,hypot,atan2}=Math
const wrap=x=>atan2(sin(x),cos(x))
const wingGear={shuttle:[2.109,1.303,.295,249.9],interceptor:[1.73,1.02,.216,28.6]}

// The recovery set is procedural. Place it once, before it comes into view,
// by forecasting a hands-off landing from the current state. The prediction
// never feeds position, velocity or fuel back into the flying vehicle.
function forecast(s){
 // Run the forecast ahead of the flight in small slices to keep a full
 // descent prediction off the critical path of a single rendered frame.
 const p=s.forecast??={...s,manual:false,action:false,pitchInput:0,bankInput:0,deadline:s.elapsed+2500}
 let budget=s.height<2350?Infinity:12
 while(p.height>0&&p.elapsed<p.deadline){
   if(--budget<0)return null
   const dt=p.height<5000?.02:.1
   const lastH=p.height,lat=p.latitude,lon=p.longitude
   propagate(p,dt,guideEntry(p,dt))
   if(p.type==='wing'&&lastH>=2800&&p.height<2800)p.finalFix={lat,lon,height:lastH}
   if(p.height<=0){
     const k=lastH/(lastH-p.height)
     const site={lat:mix(lat,p.latitude,k),lon:lon+wrap(p.longitude-lon)*k,
       heading:p.type==='wing'?p.groundHeading:s.groundHeading}
     // Infer the glide-slope aim-point offset due to the flare. This
     // depends on the flying mass, aerodynamics and the available energy.
     if(p.finalFix){
       const fix=p.finalFix
       site.aim=distance(fix.lat,fix.lon,site)-fix.height/Math.tan(19.5*PI/180)
     }
     return site
   }
 }
 return {lat:s.latitude,lon:s.longitude,heading:s.groundHeading}
}

function distance(lat,lon,site){
 const a=sin((lat-site.lat)/2)**2+cos(lat)*cos(site.lat)*sin((lon-site.lon)/2)**2
 return 2*radius*Math.asin(Math.sqrt(clamp(a)))
}

// Project the rotating Earth onto the recovery site's local tangent plane.
// The +X direction is down the runway, +Z points to the pilot's right.
function localPosition(s){
 const site=s.recoverySite
 if(!site)return
 const lat=s.latitude,lon=s.longitude-site.lon
 const east=radius*cos(lat)*sin(lon)
 const north=radius*(sin(lat)*cos(site.lat)-cos(lat)*sin(site.lat)*cos(lon))
 s.x=east*cos(site.heading)+north*sin(site.heading)
 s.z=east*sin(site.heading)-north*cos(site.heading)
 s.siteRange=distance(s.latitude,s.longitude,site)
 s.crossTrack=radius*Math.asin(max(-1,min(1,s.z/radius)))
}

function siteFailure(s){
 if(s.type==='wing'){
   if(abs(s.z)>27.5-wingGear[s.id][1])return '偏出跑道'
   if(s.x< -600)return '未到跑道'
   if(s.x>2200)return '冲出跑道末端'
 }
 if(s.type==='powered'&&hypot(s.x,s.z)>(s.id==='starship'?8:23))return '偏出着陆坪'
 return ''
}

// Surface normal impulse removes the incoming sink rate. Continue integrating
// tangential motion on a rotating sphere, then reconstruct ECI observables.
// At rest the craft still has the local eastward speed of Earth's rotation.
function surface(s,dt,distance,speed,heading){
 const lat0=s.latitude,lat=lat0+distance*sin(heading)/radius
 const lon=s.longitude+distance*cos(heading)/(radius*max(1e-9,cos((lat0+lat)/2)))
 s.elapsed+=dt
 s.entryClock+=dt
 const angle=lon+s.elapsed*omega,x=cos(angle),y=sin(angle),l=cos(lat),k=sin(lat)
 const ve=speed*cos(heading)+omega*radius*l,vn=speed*sin(heading)
 s.position=[radius*l*x,radius*l*y,radius*k]
 s.vector=[-ve*y-vn*k*x,ve*x-vn*k*y,vn*l]
 sample(s)
 s.height=0
 s.vy=0
 s.heading=heading
 s.wheelSpeed=speed
 if(speed===0){
   // Remove the last floating-point residual of the rotating-frame
   // subtraction. The nonzero inertial velocity is deliberately retained.
   s.airHorizontal=s.airSpeed=s.airEast=s.airNorth=s.q=s.mach=0
 }
 localPosition(s)
}

function crash(s,reason){
 s.phase='crashed'
 s.failure=reason
 s.force=s.landingBurn=s.throttle=s.retro=0
}

function groundStep(s,dt){
 s.contactAge+=dt
 const wing=s.type==='wing',wet=s.type==='chute'
 const a=s.contactAge,v=s.wheelSpeed
 const heading=s.heading
 let yaw=heading,braking=0
 if(wing&&v>0){
   // Tire force is limited by the available normal load. As the nose
   // settles and the speed brake opens, more weight reaches the wheels.
   const qm=s.q*wingGear[s.id][3]/s.mass
   const normal=max(0,s.gravity-qm*(.075+2.25*max(0,s.pitch)))
   s.brakePanel=mix(s.brakePanel,1,1-exp(-dt*2.4))
   const pressure=s.fullBrake?.56:.34
   const mu=pressure*smooth(0,.75,a)+.021
   braking=mu*normal+qm*(.066+.107*s.brakePanel)
   if(s.id==='shuttle'){
     // Brake chute extraction, inflation under load and low-speed jettison.
     // Once released it still drifts into the wake but cannot pull the craft.
     if(v<27&&s.chuteReleased==null)s.chuteReleased=a
     s.dragChute=smooth(.24,1.62,a)*(s.chuteReleased==null?1:1-smooth(0,1.87,a-s.chuteReleased))
     if(s.chuteReleased==null)braking+=s.q*24*s.dragChute**2/s.mass
   }
   const axis=s.recoverySite.heading
   const steering=s.manual?-(s.bankInput||0)*.34:
      wrap(axis+atan2(s.z,max(18,v*2.5))-heading)
   const turn=v*Math.tan(max(-.35,min(.35,steering)))/(s.id==='shuttle'?5.15:3.87)
   const limit=.24*normal/max(v,.01)
   yaw+=max(-limit,min(limit,turn))*dt
 }else if(v>0){
   braking=wet?.9*v+.4:.38*s.gravity
 }
 const speed=max(0,v-braking*dt)
 const distance=.5*(v+speed)*(speed>0?dt:v>0?v/braking:0)
 s.roll+=distance
 surface(s,dt,distance,speed,yaw)
 if(speed===0)braking=0
 s.ax=-braking*cos(yaw);s.az=-braking*sin(yaw);s.ay=0
 s.pitch=wet?PI/2:mix(s.pitch,s.id==='starship'?PI/2:0,1-exp(-dt*(wing?1.24:4)))
 s.bank*=exp(-dt*5)
 s.impulse=a>=5?0:exp(-a*(wet?3.1:5))
 if(s.id==='starship'&&s.phase==='landed'){
   const inReach=hypot(s.x,s.z)<2&&abs(s.pitch-PI/2)<.015&&abs(s.bank)<.015&&speed<.01
   s.padLock=inReach?smooth(1.7,6.5,a):0
 }
 if(s.id==='rocket')s.ramp=smooth(8,14,a)
 s.load=hypot(1+s.impulse*s.touchSink/(wet?3.6:2.9),braking/9.81)
 if(wet){
   s.mainAge+=dt
   s.main=s.contactMain*(1-smooth(.15,3.5,a))
 }
 s.phase=wing&&speed>0?'rollout':'landed'
 const problem=siteFailure(s)
 if(problem)crash(s,problem)
}

function contact(s){
 s.contactAge=0
 s.touchSink=abs(s.vy)
 s.touchSpeed=s.airHorizontal
 s.touchX=s.x;s.touchZ=s.z
 s.contactMain=s.main
 s.force=s.landingBurn=s.throttle=s.retro=s.thermal=s.zero=0
 s.roll=0
 s.impulse=1
 const problem=touchdown(s)||siteFailure(s)
 if(problem){
   s.height=0
   crash(s,problem)
   return
 }
 surface(s,0,0,s.airHorizontal,s.groundHeading)
 s.phase=s.type==='wing'?'rollout':'landed'
 s.ax=s.ay=s.az=0
 s.load=1+s.touchSink/(s.type==='chute'?3.6:2.9)
}

export function entryStep(s,dt){
 if(!(dt>0)||s.phase==='crashed')return
 if(s.contactAge>=0){groundStep(s,dt);return}
 if(!s.recoverySite&&s.height<=120000){
   s.recoverySite=forecast(s)
   if(s.recoverySite){s.forecast=null;localPosition(s)}
 }
 // Resolve contact inside the integration step. Replaying only the partial
 // step avoids burning propellant or applying lift after touching down.
 const previous=s.height<max(1,(-s.vy+10)*dt)?{...s}:null
 propagate(s,dt,guideEntry(s,dt))
 let remaining=0
 const landed=s.height<=0
 if(landed&&previous){
   const dtAir=max(1e-10,dt*previous.height/(previous.height-s.height))
   remaining=dt-dtAir
   Object.assign(s,previous)
   propagate(s,dtAir,guideEntry(s,dtAir))
 }
 if(s.airHorizontal>.05)s.heading=s.groundHeading
 s.shock=s.mach==null?0:smooth(.83,.98,s.mach)*(1-smooth(1,1.22,s.mach))
 s.zero=1-smooth(.025,.28,s.load)
 localPosition(s)
 if(s.entryFailure){crash(s,s.entryFailure);return}
 if(s.id==='starship'&&s.recoverySite&&s.height<40){
   // Swept clearance for the two tower columns, bridge and retracted
   // carriages. Manual excursions can hit the hardware before the pad.
   const x=abs(s.x),d=abs(s.z+12.4)
   if((d<3.35&&abs(x-9.5)<3.45&&s.height<34)||
      (d<3.52&&x<13&&s.height>16&&s.height<34.2)||
      (abs(s.z)<2.6&&x>2.96&&x<11.8&&s.height<14.8)){
     crash(s,'撞击回收塔');return
   }
 }
 if(landed){
   contact(s)
   if(remaining>0&&s.phase!=='crashed')groundStep(s,remaining)
 }
}

const attitude=new Euler(),rollOver=new Quaternion()
export function reentryFrame(d,f,craft){
 const r=d.returnFlight,h=max(0,r.height),wing=r.type==='wing',chute=r.type==='chute'
 const a=max(0,r.contactAge),time=r.elapsed-(r.returnStart||0),k=smooth(0,4,time)
 const splash=r.impulse||0
 let y=h+r.clearance
 if(chute&&r.id!=='rocket'&&r.contactAge>=0)y-=min(2.65,r.clearance*.46)*smooth(0,.42,a)+.36*sin(a*7)*exp(-.91*a)
 if(wing&&r.gear>.9){
   const [arm,,wheel]=wingGear[r.id]
   y+=max(0,arm*sin(r.pitch)+(r.clearance-wheel)*(cos(r.pitch)-1))*smooth(.9,1,r.gear)
 }
 const position=approachScale(h,r.x,r.z)
 f.x=mix(f.x,r.x*position,k)
 f.y=mix(f.y,min(6200,y),smooth(0,27,time))
 f.z=mix(f.z,r.z*position,k)
 const axis=r.recoverySite?.heading??r.groundHeading
 const yaw=r.entered&&!wing?0:wrap(r.heading-axis)
 // The capsule coasts with aft heat shield leading. Preserve the nose
 // direction across the yaw/pitch convention change, then roll upright
 // about the craft's own longitudinal axis.
 if(chute&&r.entered&&r.entryClock<12){
   rollOver.setFromEuler(attitude.set(PI*(1-smooth(0,12,r.entryClock)),0,r.entryClock>0?r.pitch:PI-r.pitch,'ZXY'))
   attitude.setFromQuaternion(rollOver,'YXZ')
   f.pitch=attitude.z;f.yaw=attitude.y;f.lean=attitude.x+r.bank
 }else{
   f.pitch=mix(f.pitch,r.pitch,k)
   f.yaw+=wrap(yaw-f.yaw)*k
   f.lean=mix(f.lean,r.bank+.036*splash*sin(12*a),k)
 }
 const cut=r.mainAge>=0&&r.mainAge<9?.6*(1-smooth(0,3,r.mainAge)):0
 const canopy=chute?max(r.main,r.drogue*.6,cut):0
 if(chute&&canopy>0){
   // The suspended cabin follows the same shroud deflection as the
   // parachutes. Opening excites a damped pendulum, not camera noise.
   const age=r.mainAge>=0?r.mainAge:r.drogueAge
   const length=r.mainAge>=0?suspension[r.id][2]:7.76
   const omega=Math.sqrt(9.81/length)
   const swing=.075*sin(omega*age)*exp(-.177*max(0,age))
   const settle=canopy*(1-smooth(0,.72,a))
   const wind=.071*sin(r.entryClock*.52)+.034*cos(.341*r.entryClock)
   f.pitch-=settle*(wind+swing)
   f.lean+=settle*(.48*wind+.41*swing)
 }
 const close=r.id==='rocket'?.2+.8*smooth(10,154,h):1
 const [entryAz,bearing,el]=profiles[r.id]
 const fabric=chute?suspension[r.id]:null
 const drag=r.id==='shuttle'?(r.dragChute||0):0
 const reach=max(16,(r.id==='rocket'&&r.moduleCut!=null?14:craft.size[0]*2.28),craft.size[2]*1.71)+
   canopy*close*(fabric?fabric[2]*1.52+fabric[1]:0)+drag*10
 const near=smooth(13000,1500,h),land=near*(1-smooth(0,5,a))
 const az=(d.manual?d.az:d.view===1?-1.57:d.view===2?-.56:d.view===3?-1.22:
     mix(entryAz,bearing,land)+.14*sin(time*.008))-(d.manual||!wing||!r.entered?0:yaw)
 const automatic=!d.manual&&(!d.view||d.view===0)
 const framing=r.id==='starship'&&automatic?smooth(1620,975,h):0
 const overhead=framing*smooth(1,76,h)
 // Pitch the automatic camera above the descent line as the landing
 // ellipse enters range. Preserve the suspended cabin and the canopy in
 // frame. Manual orbit and the other lens presets remain independent.
 const search=r.id==='rocket'&&automatic?canopy*smooth(630,240,h)*smooth(18,155,h):0
 const theta=d.manual?d.el:d.view===3?.96:(automatic?el:.22)+.14*near-.12*canopy+overhead*.67+search*.54
 const dist=reach*d.zoom*(1+.34*overhead)
 const aim=[automatic?-drag*5:0,canopy*close*(fabric?(fabric[2]+fabric[1]*.63)*.575:0),0]
 const cam=[aim[0]+sin(az)*cos(theta)*dist,aim[1]+dist*sin(theta),-cos(az)*cos(theta)*dist]
 let fov=47+4*canopy
 if(framing>0){
   // Use lines of sight to both extremes rather than a camera cut as
   // the ground approaches. The tower remains below the ship in frame.
   const horizontal=hypot(cam[0],cam[2])
   const nose=atan2(cam[1]-7,horizontal)
   const base=atan2(cam[1]+y,max(.3,hypot(cam[0]+r.x,cam[2]+r.z)))
   const angle=.48*nose+.52*base
   aim[1]=framing*(cam[1]-horizontal*Math.tan(angle))
   fov=mix(fov,min(70,max(49,(base-nose)*180/PI+22)),framing)
 }
 f.at=f.at.map((v,i)=>mix(v,aim[i],k));f.cam=f.cam.map((v,i)=>mix(v,cam[i],k))
 f.cam[1]=max(.88-y,f.cam[1]);f.roll=f.roll*(1-k)-r.bank*.17
 f.fov=mix(f.fov,fov,k)
 Object.assign(f.course,{returnFlight:{...r,forecast:null},gearDown:r.gear,grounded:r.contactAge>=0,phase:r.phase})
 return f
}

const events={flip:'翻身点火',hover:'悬停对准',settle:'垂直落台',cushion:'着陆缓冲',deorbit:'离轨制动',coast:'无动力滑行',entry:'再入界面',heat:'再入热流',decel:'气动减速',
 glide:'无动力滑翔',final:'跑道进近',flare:'拉平接地',fall:'稳定下降',drogue:'减速伞展开',main:'主伞下降',
 approach:'制动进近',braking:'反推减速',rollout:'接地滑跑',landed:'回收完成',crashed:'回收失败'}
export function recoveryInfo(d){
 const s=d.returnFlight,wing=s.type==='wing',wet=s.type==='chute'
 const t=max(0,Math.floor(s.elapsed-(s.returnStart||0)))
 const event=(events[s.phase]||'离轨返航')+'  T+'+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
 if(s.phase==='crashed')return [event,s.failure,'重新开始']
 if(s.phase==='landed')return [event,wing?'跑道停稳':s.id==='rocket'?'草原软着陆 · 搜救到场':wet?'海面溅落 · 等待回收':'着陆坪停稳','载具库']
 if(s.phase==='rollout')return [event,Math.round(s.wheelSpeed*3.6)+' km/h · 剩余 '+Math.round(2200-s.x)+' m','加强制动']
 let hint=wing?'无动力滑翔':s.id==='rocket'?'东风着陆场':wet?'海上回收':'动力着陆'
 let action='时间 ×'+s.rate
 if(!s.entered)hint=s.phase==='deorbit'?'逆行制动 · 降低近地点':'惯性滑行 · 120 km 进入大气'
 else if(s.height<12000){
   const sink=' · 垂速 '+s.vy.toFixed(1)+' m/s'
   if(wet)hint=(s.mainAge>=0?'主伞 '+Math.round(s.main*100)+'%':s.drogueAge>=0?(s.id==='rocket'?'主伞 ≤ 85 m/s':'主伞 ≤ 67 m/s'):'减速伞 ≤ 168 m/s')+sink
   else if(wing)hint=(s.recoverySite?'中线偏差 '+s.z.toFixed(1)+' m':'减速板 '+Math.round(100*s.brakePanel)+'%')+sink
   else hint=(s.recoverySite?'距坪 '+s.siteRange.toFixed(1)+' m':'推力 '+Math.round(100*s.landingBurn)+'%')+sink
 }else hint+=' · 迎角 '+(s.alpha*180/PI).toFixed(1)+'°'
 if(s.recoverySite&&s.height>=(wet?9000:2300)){
   const range=s.siteRange>=10000?Math.round(s.siteRange/1000)+' km':Math.round(s.siteRange)+' m'
   const z=abs(s.crossTrack)
   const offset=z>=1000?(z/1000).toFixed(1)+' km':Math.round(z)+' m'
   hint='距场 '+range+(wing?' · '+(z<.5?'中线':(s.crossTrack>0?'右偏 ':'左偏 ')+offset):' · 高度 '+(s.height/1000).toFixed(1)+' km')
 }
 if(s.entered)action=wet?(s.mainAge>=0?'主伞已开':s.drogueAge>=0?'开主伞':'开减速伞'):
   s.gearSelected?(s.manual?'收起落架':s.gear<1?'放轮中':'已放轮'):'放起落架'
 return [event,s.entryWarning||hint,action]
}
