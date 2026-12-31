// A render itinerary, independent of the player's journey, controls and timeline.
// Keep all uses of each craft together so small outfit and cabin caches work too.
import {touchdown,landings} from './lunarTraverse.js'
import {views,rideCamera,filmCamera} from './camera.js'
import {climates,climate} from './climate.js'
import {worlds,manifest,fleet,freeRoute,departure,travelFrame,challenge,isSpace} from './routes.js'
import {jobs} from './jobs.js'
import {sites,span,pointsFor,labels,trackSite} from './landmarks.js'
import {prepare,command,flightTick,canLaunch} from './flightOps.js'
import {beginReentry,startOrbit,stageLabels} from './orbitalFlight.js'
import {omega,radius,sample} from './spacePhysics.js'
import {initEntry} from './entryGuidance.js'
import {beginAirReturn,tickAirReturn} from './airReturn.js'
import {naval,deckStart,deckCommand,deckStep} from './deckOps.js'

const skies=Object.keys(climates)
const ports={bay:['海岸骑行','RIVIERA','海岸公路'],...worlds}
const trials={roadster:1,jetski:2,plane:2,shuttle:1,rover:0}
const idle=new Set()
// Positive IDs belong to live contact sessions. Reuse a single staging slot
// across all renders so a full tour doesn't evict the driver's traffic state.
const staging=-1

// jobArt stores separate models per (art, region). Place rarer assets first,
// using only vehicles that actually encounter the object during their mission.
function assignProps(ids){
 const choices=new Map(),loads=new Map(ids.map(id=>[id,[]]))
 for(const id of ids)for(const s of jobs[id].stages){
   if(!s.art)continue
   if(!choices.has(s.art))choices.set(s.art,new Map())
   choices.get(s.art).set(id,s.name)
 }
 for(const [art,options] of [...choices].sort((a,b)=>a[1].size-b[1].size)){
   const id=[...options.keys()].sort((a,b)=>loads.get(a).length-loads.get(b).length)[0]
   loads.get(id).push({art,title:options.get(id)})
 }
 return loads
}

function coastFrame(p,aspect){
 if(p.mode==='film')return filmCamera(p.t,aspect)
 const [angle,tilt,dist,fov]=views[p.view||0]
 const t=p.t,x=p.x??26,travel=x-24
 const rider={id:'bike',contactsId:staging,job:!!p.art,t,x,travel,crank:travel,wheel:travel,
   air:!!p.route,route:p.route||0,stroke:.76,height:p.height??.54,vertical:0,lane:0,direct:1,
   z:0,velocity:5.35,speed:5.35,lean:0,yaw:0,wingCamera:0,watch:false,portrait:p.portrait||0,
   notice:-10,cursorX:0,cursorY:0,ocean:p.surf?1:0,surf:p.surf||0,view:p.view||0,
   spread:p.route?1:0,ring:.45,bell:t-.32,angle,tilt,dist,fov,rpm:.44,throttle:.64,brake:0}
 return {...rideCamera(rider,aspect),rider}
}

// Disconnected shader warm-up poses ONLY. These are not a flight path. Each
// draw owns a fresh staging vehicle; never interpolate or run these in gameplay.
// Sample the same atmosphere and rotating Earth as the actual flight at that pose.
function renderPose(d,s,p){
 const {height=0,vertical=0,east=0}=p
 s.position=[radius+height,0,0]
 s.vector=[vertical,east+omega*(radius+height),0]
 sample(s)
 const contact=s.contactAge>=0||s.mode==='launch'&&!s.liftoff
 s.alt=height+(s.base||0)
 s.shock=s.mach===null?0:Math.exp(-(((s.mach-1.01)/.13)**2))
 s.zero=+(s.load<.1&&!contact)
 d.t=p.t;d.bank=s.bank;d.vertical=s.vy;d.speed=Math.min(62,s.airSpeed)
 d.rpm=d.throttle=s.thrust
 Object.assign(d.physics,{contacts:contact?3:0,heave:height,vx:east,vy:vertical,
   pitch:s.pitch,roll:s.bank,load:s.load,impact:s.impulse})
}
function launchPose(d,p){
 const s=d.launch,shuttle=s.id==='shuttle',star=s.id==='starship',t=p.elapsed,stage=p.cuts?.length||0
 const powered=t>0&&stage<(shuttle?2:3),oms=p.insertion?1:0
 Object.assign(s,{time:t,elapsed:t,stage,stageStart:p.cuts?.at(-1)||0,
   phase:t<0?s.armed?'countdown':'pad':stage===3?'insertion':'ascent',
   pitch:p.tilt*Math.PI/180,liftoff:t>0,liftoffAt:0,load:powered?1.45:t<0?1:0,
   mainThrottle:+(powered&&(!star||stage>0)),boosterThrottle:+(powered&&stage<(star?2:1)),
   thrust:powered?1:oms,oms,impulse:stage&&!oms?.4:0})
 renderPose(d,s,p)
 for(let i=0;i<stage;i++){
   const cut=s.cuts[i]=p.cuts[i],age=t-cut
   const attitude=s.attitudes[i]=[s.bank,s.pitch,s.heading]
   if(shuttle&&i===1||star&&i!==1)continue
   s.separations[i]={elapsed:cut,attitude,j2:s.j2,mass:shuttle?174000:45000,solidFuel:0,
     vector:s.vector.slice(),position:s.position.map((x,j)=>x-s.vector[j]*age)}
 }
 if(s.id==='rocket')for(const [event,cut,mass] of [[3,106,2050],[4,180,1720]]){
   if(t>=cut)s.separations[event]={elapsed:cut,attitude:[s.bank,s.pitch,s.heading],j2:s.j2,mass,solidFuel:0,
     vector:s.vector.slice(),position:s.position.map((x,j)=>x-s.vector[j]*(t-cut))}
 }
}
function entryPose(d,p){
 beginReentry(d)
 const s=d.returnFlight,wing=s.type==='wing',chute=s.type==='chute'
 if(p.event==='coast'){
   Object.assign(s,{coast:true,phase:'coast',elapsed:960,load:0})
 }else{
   initEntry(s)
   Object.assign(s,{entered:true,entryAt:1060,entryClock:p.elapsed,elapsed:1060+p.elapsed,
     phase:p.event,thermal:p.thermal||0,load:p.thermal?3.6:1,bank:p.thermal?.34:0,
     pitch:chute?Math.PI/2:wing&&p.thermal?.5:0})
   if(p.event==='drogue'){s.drogue=1;s.drogueAge=5}
   if(p.event==='main'){s.main=1;s.mainAge=6}
   if(p.event==='approach'||p.event==='contact'){
     if(chute){s.main=p.atContact?.7:1;s.mainAge=58;s.phase='main'}
     else s.gear=1
     if(wing){s.phase='flare';s.pitch=.087;s.x=p.atContact?65:-230}
     else if(!chute&&!p.atContact){s.phase='braking';s.landingBurn=s.thrust=.86}
     if(p.atContact){
       s.contactAge=.93;s.impulse=.11;s.phase=wing?'rollout':'landed'
       if(wing)s.wheelSpeed=p.east
     }
   }
 }
 if(s.id==='rocket')Object.assign(s,{moduleCut:p.event==='coast'?959:890,mass:3240,fuel:0,capacity:0})
 if(s.id==='starship'){
   if(p.event==='flip')Object.assign(s,{pitch:.93,flip:.592,flipping:true})
   if(p.height<50||p.atContact||p.event==='crew')Object.assign(s,{flip:1,pitch:Math.PI/2})
 }
 if(p.event==='crew')Object.assign(s,{filmTime:p.filmTime,contactAge:p.filmTime,phase:'landed',main:0,drogue:0,
    wheelSpeed:0,gear:1,landingBurn:0,thrust:0,padLock:1,ramp:1,flip:s.id==='starship'?1:0,pitch:s.id==='starship'||chute?Math.PI/2:0})
 renderPose(d,s,p)
}
function operation(d,p){
 if(p.mode==='reentry'){
   entryPose(d,p)
 }else if(p.mode==='orbit'){
   const s=startOrbit(d)
   s.ignited=true;s.throttle=s.thrust=d.rpm=d.throttle=1;d.t=p.t
 }else if(p.mode==='airReturn'){
   freeRoute(d,0);beginAirReturn(d)
   tickAirReturn(d,p.elapsed,idle,fleet[d.id].cruise)
 }else if(p.mode==='deck'){
   deckStart(d,p.landing)
   if(!p.landing&&p.elapsed)deckCommand(d)
   if(p.beforeCommand){
     deckStep(d,p.beforeCommand,idle)
     deckCommand(d)
   }
   deckStep(d,p.elapsed,idle)
 }else{
   const cruise=fleet[d.id].cruise
   prepare(d,p.mode==='launch'?'launch':p.landing?'landing':'takeoff',cruise)
   if(p.mode==='launch'){
     if(p.elapsed>d.launch.elapsed)command(d)
     launchPose(d,p)
     return
   }
   if((!p.landing&&(p.elapsed||p.seek))||p.goAround)command(d)
   // Rotation, braking and the hover descent depend on the aircraft. Seek
   // their real transitions, without assigning fake contact or gear flags.
   if(p.seek){
     while(d.runway&&d.runway.phase!==p.seek&&d.t<45)flightTick(d,.1,idle,cruise)
     if(d.runway?.phase!==p.seek)throw Error(d.id+' cannot reach '+p.seek)
   }
   flightTick(d,p.elapsed,idle,cruise)
 }
}

function makeFrame(p,scene,aspect){
 const {id,part,weather,seat,mode,art}=p
 const craft=id==='bike'?null:scene.craft(id)
 let f
 if(id==='bike')f=coastFrame(p,aspect)
 else{
   const d=departure(id,part)
   d.contactsId=staging
   if(p.elapsed!=null)operation(d,p)
   else{
     d.t=p.t
     if(mode==='challenge'){
       challenge(d)
       d.travel=d.challenge.points[0].dist*.52
     }else{
       freeRoute(d,part)
       if(p.view!=null)d.view=p.view
       d.job=!!art
       if(!seat&&art)d.view=1
       if(!seat&&mode==='exterior'){
         d.pulse=.41;d.action=.91;d.boost=.67;d.throttle=.88
       }
       if(p.skid)Object.assign(d,{steer:.81,slip:.78,brake:.75,turn:.61})
       if(p.turn)Object.assign(d,{steer:.7,turn:.68,drift:1.4,bank:.11,travel:d.speed*.08,lane:.1})
       if(p.preview)Object.assign(d,{preview:true,speed:0,az:.36,el:.18})
       if(p.depth){
         d.depth=d.targetDepth=p.depth
         d.start=p.x
         d.searchlight=p.searchlight!==false
         if(p.sonar)Object.assign(d,{pulse:.32,action:.84})
         if(p.site){
           d.site={...p.site}
           trackSite(d)
           ;[d.az,d.el,d.zoom]=d.target
           d.manual=true
         }else{d.az=p.side>0?.12:Math.PI;d.el=-.09}
       }
     }
   }
   if(p.survey)d.survey=p.survey
   if(mode==='landing')d.lunar=touchdown(p.landing)
   if(p.base)d.job=true
   if(p.face){d.watch=true;d.approach=1}
   d.dt=1/60
   // The atlas's wide framing reserves pixels for the live sidebar. Use its
   // compact camera when the catalogue is inspected without a viewport.
   const ratio=p.preview&&typeof innerWidth==='undefined'?Math.min(aspect,1):aspect
   f=travelFrame(d,ratio,climate(weather,d.t),craft)
 }
 f.weather??=climate(weather,f.t)
 if(f.rider)Object.assign(f.rider,{wet:f.weather.wet,night:f.weather.night})
 if(seat)f.seatView={mode:p.dials??0,light:p.light!==false,pan:p.pan||0,tilt:p.tilt||0,unit:p.region==='reef'?1:0}
 if(art){
   const {region='bike',lane=0}=f.course||f.rider
   // Ahead of the hull, on the camera axis in both cockpit and chase view.
   const dx=Math.max(region==='alps'?48:region==='orbit'?28:12,(craft?.size[0]||0)*1.6)
   f.objective={id,art,region,lane,dx,dy:0,progress:p.progress??.63}
 }
 if(p.impact){
   f.course.damage=.68
   f.course.collision={kind:'scrape',t:f.t-.14,strength:.72,material:p.material||'steel',
     normal:[-.8,.24,.52],point:[f.course.start+1,(f.y||0)+.94,f.course.lane]}
 }
 return f
}

function coast(add){
 // Cover every film cut, including the focus pulls, whale and water-level shot.
 for(const [t,name] of [[1.34,'开场特写'],[8,'海湾拉升'],[13,'车轮'],[17.4,'车铃'],
   [21.7,'掠过浪尖'],[24,'追随'],[26.6,'回望'],[30.6,'滑翔'],[34.2,'鲸跃'],
   [39.4,'回桥'],[42.6,'落地'],[47,'全景']])add('film','电影 · '+name,{t})
 add('surf','海面环视',{view:5,x:188,surf:1,weather:'mist'})
 add('glide','越过护栏',{x:96,route:.32,weather:'clouds'})
 add('glide','贴海飞行',{x:144,route:1,weather:'sunset'})
 add('glide','高空滑翔',{x:210,view:3,route:1,height:82,weather:'clearing'})
 add('film','电影 · 鲸跃入水',{t:36.17})
 add('coast','湿路倒影与车轮溅水',{view:2,weather:'shower'})
 add('coast','夜景人像',{view:4,portrait:1,weather:'blue'})
 add('coast','雷暴与闪电',{view:6,weather:'thunder'})
 add('glide','滑翔座舱',{x:165,route:1,height:8,seat:true,dials:1})
}

function dive(add){
 // Each side has its own shipwrecks, arches and temples. Aim the same survey
 // camera used by the player; include both wrap seams and the bottom vents.
 for(const [x,depth,name] of [[0,6,'珊瑚台地'],[640,24,'海藻森林'],[0,86,'峭壁'],
   [640,147,'峡谷'],[0,225,'深渊'],[76,260,'热液喷口']]){
   add('dive',name+' · '+depth+' 米',{x,depth,side:1})
 }
 for(let i=0;i<sites.length;i++)for(const side of [-1,1]){
   for(const [offset,y,key] of pointsFor(i,side)){
     const depth=-y-10-({wreck:16,temple:12,arch:17})[key],x=i*span+offset
     const z=side*({wreck:46,temple:49,arch:50})[key]
     add('dive',labels[key]+' · '+depth+' 米',{x,depth,site:{x,z,depth,key}})
   }
 }
 // Turning off the submarine's two spots changes the material light count.
 add('dive','暗海浮游生物',{x:640,depth:147,side:-1,searchlight:false})
 add('dive','深潜座舱与声呐',{x:76,depth:226,side:1,seat:true,sonar:true,dials:2})
}

function flights(id,add){
 if(fleet[id]?.region==='alps'){
   const runway=(phase,name,landing,elapsed,details={})=>add('runway',name,{
     phase,landing,elapsed,weather:landing?'sunset':'clear',...details
   })
   // Retain the original timed shots. Other aircraft get their own gear,
   // moving surfaces, powered lift and ground contact in the same phases.
   runway('ready','跑道待命',false,0)
   runway('roll','起飞推力',false,id==='plane'?2.6:.92)
   runway('climb','离地爬升',false,id==='plane'?5:id==='f35'?3:.98,
     id==='plane'||id==='f35'?{}:{seek:'climb'})
   runway('approach',id==='f35'?'垂直降落':'机场进近',true,id==='jet'?8:id==='f35'?15:3.6)
   runway('rollout','接地减速',true,id==='jet'?11:.02,id==='jet'?{}:{seek:'rollout'})
   runway('parked','停稳',true,.15,{seek:'parked',weather:'blue'})
   runway('missed','复飞',true,.8,{goAround:true,weather:'clouds'})
   if(id==='f35')runway('approach','垂直起降点悬停',true,9.6,{weather:'mist'})
   if(id==='plane')runway('approach','仪表进近',true,12,{seat:true,dials:1,weather:'shower'})
 }
 if(naval(id)){
   const deck=(phase,name,landing,elapsed,details={})=>add('deck',name,{
     phase,landing,elapsed,weather:landing?'sunset':'clear',...details
   })
   deck('ready','航母待命',false,0)
   if(id==='j35'){
     deck('spool','弹射器蓄能',false,.82)
     deck('catapult','弹射起飞',false,3)
     deck('climb','离舰爬升',false,6)
     deck('approach','返舰进近',true,7)
     deck('arrest','尾钩拦阻',true,9)
     deck('parked','拦阻停稳',true,12.1,{weather:'blue'})
     deck('patrol','舰队巡航',false,12)
     deck('missed','收钩复飞',true,.6,{beforeCommand:7})
     deck('approach','座舱放钩',true,8,{seat:true,dials:2})
   }else{
     deck('rise','垂直离舰',false,3)
     deck('hover','舰上悬停',false,6)
     deck('climb','转入平飞',false,1.6,{beforeCommand:6})
     deck('patrol','舰队巡航',false,6.5,{beforeCommand:6})
     deck('approach','减速返舰',true,8)
     deck('hover','座舱对位',true,13,{seat:true,dials:1})
     deck('sink','垂直着舰',true,18)
     deck('missed','中断下降',true,.5,{beforeCommand:18})
     deck('parked','垂直停稳',true,23,{weather:'blue'})
   }
 }
 if(fleet[id]?.region==='alps')add('airReturn','自动返航',{elapsed:.2})
 if(fleet[id]?.region==='orbit'){
   const wing=['shuttle','interceptor'].includes(id),chute=['rocket','capsule','probe','sailship'].includes(id)
   add('orbit','在轨变轨点火',{elapsed:0})
   add('reentry','离轨滑行',{event:'coast',elapsed:-100,height:132000,east:7320,vertical:-90,seat:true})
   add('reentry','再入热防护',{event:'heat',elapsed:386,height:61600,east:6100,vertical:-100,thermal:.86})
   add('reentry','座舱热辉光',{event:'heat',elapsed:422,height:54700,east:4800,vertical:-150,thermal:.72,seat:true})
   add('reentry','跨音速减速',{event:'decel',elapsed:771,height:12000,east:212,vertical:-207})
   add('reentry','大气边缘',{event:'entry',elapsed:97,height:107000,east:7220,vertical:-98})
   add('reentry','云顶下降',{event:'cloud',elapsed:809,height:4580,east:wing?130:24,vertical:-88})
   add('reentry','穿越积云',{event:'cloud',elapsed:875,height:2210,east:wing?114:11,vertical:-36,seat:true})
   add('reentry','回收进近',{event:'approach',elapsed:951,height:23,east:wing?92:0,vertical:wing?-3:-6})
   if(id==='starship')add('reentry','星舰翻身',{event:'flip',elapsed:930,height:780,vertical:-106})
   for(const filmTime of [9,20.5])add('reentry',filmTime===9?'开舱撤离':'地勤迎接',{event:'crew',elapsed:970+filmTime,height:0,filmTime,atContact:true})
   add('reentry','接地回收',{event:'contact',elapsed:968,east:wing?83:0,atContact:true})
   if(chute){
     add('reentry','左舷热流',{event:'heat',elapsed:425,height:52500,east:4410,vertical:-124,thermal:.84,seat:true,pan:1.06,dials:2})
     add('reentry','减速伞',{event:'drogue',elapsed:843,height:5600,vertical:-97})
     add('reentry','右舷开伞',{event:'drogue',elapsed:846,height:5100,vertical:-79,seat:true,pan:-1.05,dials:1})
     add('reentry','返回舱主伞',{event:'main',elapsed:912,height:1160,vertical:-11,seat:true})
     add('reentry','返回舱接地',{event:'approach',elapsed:967,height:1.08,vertical:-5,seat:true})
     add('reentry',id==='rocket'?'主伞展开':'三伞展开',{event:'main',elapsed:905,height:1300,vertical:-16})
   }
 }
 if(canLaunch(id)){
   const pose=(name,elapsed,height,vertical,east,tilt,extra={})=>
     add('launch',name,{elapsed,height,vertical,east,tilt,...extra})
   pose('跨音速',42,8100,298,79,71)
   pose('发射场',-5,0,0,0,90)
   pose('发射臂解锁',-1.4,0,0,0,90)
   pose('点火升空',3,22,15,0,90)
   pose('进入积云',23,1800,161,9,87)
   pose('云间座舱',32,3620,214,26,84,{seat:true,dials:2})
   pose('越过卷云',66,16500,423,289,55)
   pose('平流层地平线',88,28800,510,615,47)
   const cuts=id==='shuttle'?[123,501,509]:id==='starship'?[134,136,357]:[137,157,527],labels=stageLabels(id)
   const part=n=>({cuts:cuts.slice(0,n)})
   if(id==='rocket'){
     pose('逃逸塔抛离',106.6,39000,557,830,39)
     pose('整流罩抛离',180.42,98000,840,3100,22,part(2))
   }
   pose(labels[0],cuts[0]+.48,49000,620,1020,32,part(1))
   pose(labels[1],cuts[1]+.4,166000,180,5110,8,part(2))
   pose(labels[2],cuts[2]+.52,185000,52,7210,2,part(3))
   pose('接入轨道',604,200000,1,7281,0,{...part(3),insertion:true})
   pose('发射座舱',14,600,81,4,88,{seat:true,dials:2})
 }
}

export function warmScenes(){
 const itinerary=[]
 for(const [region,[group]] of Object.entries(ports)){
   const ids=region==='bay'?['bike']:manifest.filter(row=>row[1]===region).map(row=>row[0])
   const props=assignProps(ids)
   ids.forEach((id,index)=>{
     const part=index%(ports[region].length-2),name=fleet[id]?.name||'自行车'
     const add=(mode,description,details={})=>{
       const p={group,id,region,part,mode,seat:mode==='cockpit',weather:'clear',...details}
       // Repeated stages using the same physical prop share one draw. Keep
       // the stage indices visible to catalogue validation and diagnostics.
       if(p.art)p.stages=jobs[id].stages.flatMap((s,i)=>s.art===p.art?[i]:[])
       p.t??=p.weather==='thunder'?2.1:6.7
       p.label=[name,description,p.title,p.weather!=='clear'&&climates[p.weather].name].filter(Boolean).join(' · ')
       itinerary.push({...p,frame:(scene,aspect=16/9)=>makeFrame(p,scene,aspect)})
     }
     const weather=i=>isSpace(region)?'clear':skies[i%skies.length]
     const assigned=props.get(id),[cabin,exterior,...extra]=assigned
     add('exterior',ports[region][2+part],{...exterior,weather:weather(index),impact:id==='chopper',view:id==='bike'?1:0})
     const cabinWeather=weather(index+4)
     add('cockpit','座舱',{...cabin,weather:cabinWeather})
     // Spray is a time-integrated emitter. A single isolated view (or a
     // teleport to another port) clears its pool and never submits droplets.
     const next=(cabinWeather==='thunder'?2.1:6.7)+.08
     if(id==='speedboat')add('effects','转向破浪与撞击',{turn:true,t:next,impact:true,material:'wood',weather:cabinWeather})
     if(id==='jetski')add('effects','浪花与夜间仪表',{turn:true,t:next,seat:true,dials:1,light:false,weather:'blue'})
     for(const side of [-1,1])add('peripheral',side>0?'座舱左侧与座椅':'座舱右侧与侧窗',
       {seat:true,pan:side*1.54,tilt:-.41,light:side<0,weather:weather(index+2)})
     if(id!=='bike')add('portrait','驾驶员正脸',{face:true})
     if(id==='probe'){
       for(const [survey,label] of Object.entries({sun:'太阳',mercury:'水星',venus:'金星',earth:'地球',mars:'火星',jupiter:'木星',saturn:'土星',uranus:'天王星',neptune:'海王星',pluto:'冥王星',moon:'月球',galaxy:'银河系'}))add('survey',label,{survey})
     }
     if(id==='rover'){
       add('survey','完整月球',{survey:'moon'})
       landings.forEach(([title],landing)=>add('landing',title,{landing}))
       add('base','月面任务基地',{base:true})
     }
     for(const prop of extra)add('objective','任务',{...prop})
     // The other departure points double as task views. Select a different
     // prop of this vehicle's actual job at each stop, never a Cartesian
     // product of jobs, ports, weather and camera modes.
     const seen=new Set(assigned.map(s=>s.art)),pending=[]
     for(const {art,name:title} of jobs[id].stages){
       if(!art||seen.has(art))continue
       pending.push({art,title});seen.add(art)
     }
     for(let j=0;j<ports[region].length-2;j++)if(j!==part){
       const prop=pending.shift()
       add('location',ports[region][2+j],{part:j,weather:weather(index+j+1),
         view:prop?1:j===3?3:0,...prop})
     }
     for(const prop of pending)add('objective','任务',prop)
     if(id==='bike')coast(add)
     if(id==='sub')dive(add)
     if(id==='roadster')add('effects','漂移扬尘与碎石',{skid:true,impact:true,material:'stone'})
     if(id==='sub')add('effects','潜航任务标记',{depth:86,x:0,art:'wreck',progress:.98})
     if(id==='moonbuggy')add('effects','月面车辙与月尘',{skid:true})
     if(id!=='bike'){
       if(index===0)add('preview','载具预览',{preview:true})
       add('challenge','航标挑战',{part:trials[id]??part})
     }
     flights(id,add)
   })
 }
 return itinerary
}
