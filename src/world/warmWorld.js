// Drive only the render side of the installed archipelago. None of these
// departures are registered with the journey, physics world or saved game.
import {departure,manifest,travelFrame,fleet} from '../routes.js'
import {climates,climate} from '../climate.js'
import {ground,airPavement,hubs} from './geo.js'
import {docks} from './navigation.js'
import {arsenal} from './defenseCatalog.js'
import {armsCatalog} from './armoryData.js'
import {models as airframes} from './airlinePlan.js'
import {snapshot,hazardClimate} from './disaster.js'
import {previewCases,oceanTypes} from './hazardResponse.js'

const sky=Object.keys(climates),half=Math.PI/2
const names={mesa:'群岛公路',reef:'群岛海域',alps:'群岛空域'}
const bearings={village:0,port:half,airfield:-half,lighthouse:2.46,observatory:-half,wind:-.55,arch:1.47,caldera:-half}
const roads=hubs.map(({id,name,x,z})=>({hub:id,name,x,z:z||2.65,a:bearings[id]}))
roads.push(
 {name:'跨海大桥',x:770,z:229,a:half},
 {name:'航站楼机坪',x:314,z:-993,a:2.23},
 {name:'维修机库',x:-480,z:-988,a:half},
 {name:'机场草甸',x:-340,z:-765,a:.43,offroad:true},
 {name:'滨海夜市',x:-655,z:2.65,a:0},
 {name:'山地公路',x:-942,z:-750,a:.74},
 {name:'港区栈桥',x:-225,z:2.7,a:.12},
 {name:'岛屿环线',x:1180,z:1255,a:-.89}
)
const seas=[
 {name:'白帆港出海',x:docks.port[0],z:docks.port[1],a:.14},
 {name:'跨海桥下',x:719,z:388,a:0},
 {name:'南岬渡口',x:docks.lighthouse[0],z:docks.lighthouse[1],a:-.38},
 {name:'金岩海湾',x:-1173,z:192,a:-half},
 {name:'远海航道',x:-758,z:1432,a:2.98},
 {name:'群岛外海',x:1825,z:1623,a:2.92}
]
const air=[
 {name:'海风机场滑跑',x:-560,z:-1040,a:0},
 {name:'东岭飞越',x:1240,z:-598,a:-.22,y:124},
 {name:'南岬灯塔',x:407,z:1054,a:-.14,y:92},
 {name:'海岸巡航',x:-945,z:132,a:-.24,y:113},
 {name:'群岛俯瞰',x:-1410,z:1650,a:-.8,y:1150},
 {name:'山脊云层',x:-1151,z:-1276,a:.05,y:508},
 {name:'海风机场进近',x:-700,z:-1040,a:0,y:24},
 {name:'岛外高空',x:1660,z:-1244,a:-.36,y:875}
]

function renderFrame(p,scene,aspect){
 const {id,x,z,a,region,weather,foot,depth=0}=p
 const craft=scene.craft(id,p.unit||p.aircraft),d=departure(id),air=region==='alps',sea=region==='reef'
 if(p.unit){d.unit=p.unit;d.unitPose={turn:.19,kick:0,tilt:.05}}
 if(p.aircraft){d.aircraft=p.aircraft;d.windowSide=p.windowSide}
 const floor=region==='mesa'?ground(x,z):0
 const clearance=craft.groundHeight||1.3,t=weather==='thunder'?2.1:7.36
 const y=p.freeDive?-12.86:p.swim?-11.16:air?p.y??(clearance+.09):sea?-10-depth:floor+(airPavement(x,z)||.048)
 const speed=foot?0:d.speed
 Object.assign(d,{t,dt:1/15,view:1,az:-half,el:.24,contactsId:-1,wide:sea||air,
    travel:speed*t,speed,throttle:.82,rpm:.74,boost:foot?0:.73,slip:p.offroad?.61:.08,
    action:foot?0:.86,pulse:.39,alt:air?y-53:0,depth,targetDepth:depth})
 const w=d.world={warm:true,previewSet:p.previewSet,x,y,z,a,course:a,time:t,floor,clearance,grade:0,
   ground:air&&!p.y,offroad:!!p.offroad,started:true,intro:0}
 if(p.hub)w.pin=[x+11*Math.cos(a),floor+.22,z+11*Math.sin(a)]
 if(p.reverse)Object.assign(d,{reverse:true,desiredReverse:true,brake:.71,slip:.82,damage:.86,reverseView:p.backing?Math.PI:0})
 if(id==='bike'){
   if(p.reverse){d.speed=1.28;d.travel=-1.28*t;d.brake=0}
   d.crank=d.travel/.96;d.strokeForce=foot?0:.92;d.cadence=d.speed/.96*60/(2*Math.PI)
   d.rpm=d.cadence/d.p.redline;d.boost=foot||p.reverse?0:d.boost
 }
 if(p.steer)Object.assign(d,{turn:p.steer,steer:p.steer,helm:p.steer})
 if(foot){
   const park={...w}
   if(p.valet){
     w.valetDemo=true;w.dispatch={travel:8,speed:4,size:craft.size}
     park.x+=5;park.z-=1
   }
   Object.assign(w,{park,foot:true,health:100,stun:0,ground:true,clearance:0,
     z:z+1.49,pace:.73,stride:2.42,aim:.128,distance:4.12,weapon:p.weapon,
     swing:p.weapon?0:.55,recoil:p.weapon?.74:0,pointing:1,
     portrait:p.portrait,photoUntil:p.pose?t+1.58:0,viewMode:p.viewMode||'shoulder',
     firstPerson:p.viewMode==='first',ads:p.ads||0,viewSpeed:.72,
     followLag:p.followLag||0,collectAt:p.reach?t-.225:undefined,pull:p.fire?1:0,
     swimming:!!p.swim,aqua:p.freeDive?{dip:1,depth:1.5,breathHeld:true}:undefined,swimPhase:p.swim?1.5:0,swimDepth:p.swim?1.16:0,seaY:-10,
     holstered:!!p.relax,swimEffort:.83,waterBlend:p.swim?1:0,
     boarding:p.board?{progress:.59,side:-1,a}:null,
     moveVX:1.8,moveVZ:1.1,shoulderSide:p.left?-1:1,crouch:p.low?1:0,
     reloadProgress:p.reload||0,shellProgress:p.reload||0,loading:p.reload?.95:0,flash:p.fire?.95:0})
 }
 const env=climate(weather,t)
 if(p.practice){w.practicePreview=true;w.y=w.floor=420;w.aim=.024}
 if(p.armKey)w.armKey=p.armKey
 if(p.incident){
   w.hazardPreview=snapshot(p.incident,w,4,ground)
   hazardClimate(env,w.hazardPreview)
 }
 if(p.arrivalTest==='wheels'){
   d.landingState={main:true,nose:false,rollTime:.38,spoiler:.53,mainSquat:.08}
   d.arrivalShot={part:'final',roll:.38}
 }else if(p.arrivalTest){
   d.arrival=d.arrivalShot={part:'gate',role:p.arrivalTest,t:p.arrivalTest==='pilot'?13.6:8.7}
 }
 const f=travelFrame(d,aspect,env,craft)
 if(p.seat)f.seatView={mode:0,light:true,pan:p.pan||0,tilt:p.tilt||0,unit:sea?1:0}
 if(foot){
   // Also usable in the headless catalogue without a Rapier raycaster.
   f.cam=[-w.distance,2.1,.63];f.at=[.88,1.46,.63];f.phase=w.stride
   scene.setFemale?.(p.female)
 }
 if(!p.seat)scene.world?.camera?.(f)
 return f
}

export function worldScenes(){
 const list=[]
 for(const [region,locations] of [['mesa',roads],['reef',seas],['alps',air]]){
   const models=manifest.filter(row=>row[1]===region)
   if(region==='mesa')models.push(['bike',region,fleet.bike.name])
   models.forEach(([id,,name],i)=>{
     function add(place,description,weather,opts={}){
       const p={mode:'world',id,region,group:names[region],seat:false,weather,...place,...opts}
       p.label=[name,place.name,description,climates[weather].name].join(' · ')
       list.push({...p,frame:(scene,aspect=16/9)=>renderFrame(p,scene,aspect)})
     }
     if(id==='chopper'||id==='speedboat'){
       for(const h of previewCases){
         const marine=oceanTypes.has(h.effect)
         if(marine!==(id==='speedboat'))continue
         add(marine?seas[0]:h.effect==='volcano'?roads.find(site=>site.hub==='caldera'):roads[hubs.length+3],'灾害 · '+h.name,'clear',{incident:h})
       }
     }
     for(const unit of arsenal.filter(u=>u.id===id)){
       const place=region==='alps'?air[0]:locations[0]
       add(place,'军备 · '+unit.name,'clear',{unit})
       if(['99a','stryker','k9'].includes(unit.code))add(place,'装甲驾驶席 · '+unit.name,'blue',{unit,seat:true})
     }
     if(id==='airliner'){
       for(const aircraft of airframes){
         add(air[0],aircraft.name+' · 载客','clear',{aircraft})
         add(air[3],aircraft.name+' · 民航驾驶舱','clear',{aircraft,seat:true})
         if(aircraft.code==='C919'){
           add(air[3],'旅客舷窗','sunset',{aircraft,windowSide:-1})
           add(air[0],'主轮接地','clear',{aircraft,arrivalTest:'wheels'})
           add({name:'海风机场机位',x:614,z:-965,a:0},'旅客下机','sunset',{aircraft,arrivalTest:'passenger'})
           add({name:'海风机场机位',x:614,z:-965,a:0},'机长抵达','clear',{aircraft,arrivalTest:'pilot'})
         }
       }
     }
     const place=locations[i%locations.length]
     add(place,'外观',sky[i%sky.length])
     add(place,'座舱',sky[(i+3)%sky.length],{seat:true})
     const steer=i%2?1:-1
     add(place,'转向握姿与弯道跟随','sunset',{seat:true,steer,pan:-steer*.16,tilt:-.18})
     for(const side of [-1,1])add(place,side>0?'环顾左侧':'环顾右侧',sky[i%sky.length],{seat:true,pan:side*1.55,tilt:-.39})
     if(id==='bike'){
       add(roads[0],'下车与自行车停放','clear',{foot:true,weapon:-1,relax:true})
       add(roads[0],'雨天倒推与回头观察','shower',{reverse:true,backing:true})
       add(roads[0],'站姿冲刺','sunset',{steer:-.33})
     }else if(region==='mesa'){
       add(roads[0],'路边叫车与底盘灯','blue',{foot:true,valet:true,weapon:-1})
       add(roads[0],'倒车、轮胎与引擎烟雾','shower',{reverse:true})
       add(roads[0],'倒车跟拍','clear',{reverse:true,backing:true})
     }
     if(id==='sub'){
       for(const depth of [8,66,150,254]){
         const dive={name:'深潜 '+depth+' 米',x:246+depth*2,z:342,a:0,depth}
         add(dive,'水下观察','clear')
         if(depth===150)add(dive,'潜航座舱','mist',{seat:true})
       }
     }
     if(id==='chopper'){
       const street={name:'蔚蓝小镇',x:-641,z:2.65,a:0,foot:true}
       add(street,'个人训练场','clear',{foot:true,practice:true,weapon:1})
       for(const arm of armsCatalog.slice(3)){
         add(street,'随身装备 · '+arm.name,'clear',{weapon:arm.slot,armKey:arm.key,viewMode:'first'})
       }
       for(const female of [false,true]){
         for(const [weapon,gear] of ['球棒','手枪','霰弹枪'].entries()){
           add(street,(female?'女':'男')+'主角步行 · '+gear+(weapon?' · 街头追捕':' · 路人'),
             weapon===1?'blue':weapon?'thunder':'sunset',{female,weapon})
         }
       }
       for(const [weapon,label] of ['球棒','手枪','霰弹枪'].entries()){
         const first={female:false,weapon,viewMode:'first'}
         add(street,'第一人称 · '+label,'clear',first)
         if(weapon){
           add(street,'举枪瞄准 · '+label,'sunset',{...first,ads:1,fire:true})
           add(street,'蹲姿装填 · '+label,'blue',{...first,female:true,low:true,reload:.43})
         }
       }
       for(const viewMode of ['first','shoulder']){
         add(street,'空手 · '+(viewMode==='first'?'第一人称':'放松站姿'),'clear',{weapon:-1,relax:true,viewMode})
         add({...street,x:-158,z:105},'潜泳 · '+(viewMode==='first'?'第一人称':'过肩'),'clear',{swim:true,freeDive:true,weapon:-1,viewMode})
         add({...street,x:-815,z:51},'入水与划水 · '+(viewMode==='first'?'第一人称':'过肩'),'blue',{swim:true,weapon:-1,viewMode})
       }
       add(street,'拉门上车','sunset',{weapon:-1,board:true})
       add(street,'室内 · 冲浪社柜台','clear',{weapon:-1,relax:true,previewSet:'room'})
       for(const [previewSet,name,sky] of [['intercity','城际公路 · 驿站与沿途村镇','clear'],['metro','城市 · 立面、街巷与航站','blue'],['mesaPark','赤岩公路 · 地质公园','sunset'],['flightClouds','北上航线 · 分层云场','clear']]){
         add(street,name,sky,{weapon:-1,relax:true,previewSet})
       }
       add(street,'高原 · 岩层与积雪','clear',{weapon:-1,relax:true,previewSet:'relief'})
       add(street,'左肩瞄准','thunder',{female:true,weapon:1,low:true,left:true,ads:1})
       add(street,'街头合影','clear',{female:true,pose:true,weapon:-1})
       add(street,'过弯跟随','clear',{female:true,viewMode:'follow',weapon:1,followLag:.09})
       add(street,'第一人称伸手拾取','sunset',{weapon:0,viewMode:'first',reach:true})
       add(street,'步行正脸与拾取物','sunset',{weapon:0,portrait:true})
     }
   })
 }
 return list
}
