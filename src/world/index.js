import {catalog,catalogueStop,findStop,stopGroup,vistas} from './worldDestinations.js'
import {causeway} from './causeway.js'
import {reefKeys} from './reefKeys.js'
import {mainland,sceneryPreview} from './mainland.js'
import {cityById,cityStart,groundUse,siteAt,flyBy} from './continent.js'
import {unitByCode} from './defenseCatalog.js'
import {quartermaster} from './quartermaster.js'
import {createRange} from './trainingRange.js'
import {overlookLens} from './basalt.js'
import {disasterLens} from './disasterLens.js'
import {createSitePhysics} from './sitePhysics.js'
import {createBuildingDamage} from './buildingDamage.js'
import {sceneSound} from './hazardAudio.js'
import {arrivalLens} from './arrivalDirector.js'
import {createArrivalCast} from './arrivalCast.js'
import {makeLandingDust} from './arrivalEffects.js'
import {installCenter} from '../playCenter.js'
import {createAirline} from './airline.js'
import {point,plane,models} from './airlinePlan.js'
import {createInteriors} from './interiors.js'
import {createHighlands,reliefPreview} from './highlands.js'
import {buildInterior} from './interiorsArt.js'
import {plateauMap,highlandHUD,flightRadar} from './plateauMap.js'
import {createAlpineCamp} from './alpineCamp.js'
import {beginAirReturn} from '../airReturn.js'
import {landmarkVisit,beginLandmarkVisit,applyLandmarkLens} from './landmarkTour.js'
import {planRoad,roadPreview,recoverRoad} from './roadGraph.js'
import {flightTracker,renderFlight,arrive,distance as flightDistance} from './flightLog.js'
import {courseInputs} from './guide.js'
import {regions,coordinates,home as homeGeo,northCamp,inSurvey} from './geoid.js'
import {surveyControls} from './atlas.js'
import {viewport} from '../viewport.js';
import * as T from 'three'
import {warmFigure} from './figure.js'
import {valet} from './valet.js'
import {createStreet} from './street.js'
import {createDisasters} from './disaster.js'
import {createEconomy,missionRewards} from './economy.js'
import {createPhone,price} from './phone.js'
import {booking,makeUnderglow} from './booking.js'
import {stageProps} from './warmDraw.js'
export {worldScenes} from './warmWorld.js'
import {initialize,simulator} from './motion.js'
import {createTerrain} from './terrain.js'
import {createSettlements} from './settlements.js'
import {createTraffic} from './traffic.js'
import {grade,trails,chassisShade} from './effects.js'
import {hubs,ground,runway} from './geo.js'
import {byId,metres,planRoute,lengthOf,cartography,docks,nextTurn,project} from './navigation.js'
import {canLaunch} from '../flightOps.js'
import {departure,fleet,manifest} from '../routes.js'

const $=id=>document.getElementById(id)
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const press=(el,on)=>el.setAttribute('aria-pressed',String(on))
const dist=(w,x,z)=>Math.hypot(w.x-x,w.z-z)
const archive='pelican.archipelago.1'
const readBooking=b=>typeof b?.id==='string'&&Number.isInteger(b.stars)&&b.stars>=1&&b.stars<=5?b:null
const jobs=[
 ['海风邮差','沿海岸公路把明信片送到白帆港。',['mesa','port']],
 ['灯塔补给','从白帆港乘船前往南岬灯塔西侧的渡口。',['mesa','port'],['reef','lighthouse']],
 ['蓝色航线','到机场换飞机，飞越东岭风场和南岬灯塔，回机场着陆。',['mesa','airfield'],['alps','wind'],['alps','lighthouse'],['alps','airfield']],
 ['追星之旅','经金岩拱门和天文台取回星图，送到蔚蓝小镇。',['mesa','arch'],['mesa','observatory'],['mesa','village']],
 ['群岛接力','公路、海上和空中接力。跑完跨海公路，换船返港，最后飞往金岩拱门。',['mesa','lighthouse'],['reef','port'],['mesa','airfield'],['alps','arch']]
]
const env={mesa:'公路',reef:'海洋',alps:'飞行'}
const ridesIndex=[['bike','mesa','经典自行车','自由骑行','站姿冲刺'],...manifest]
const remoteRide=r=>r==='orbit'||r==='moon'
const stationId={mesa:'village',reef:'port',alps:'airfield'}
const need={mesa:'请换公路载具',reef:'请换船',alps:'请换飞机'}
const suggested={mesa:'chopper',reef:'speedboat',alps:'plane',moon:'rover',orbit:'starship'}
function compass(a){
 return ['东','东南','南','西南','西','西北','北','东北'][Math.round(a*4/Math.PI+80000)%8]
}
function marker(root){
 const beacon=new T.Group();root.add(beacon)
 const ring=new T.Mesh(new T.TorusGeometry(1,.038,5,44),new T.MeshBasicMaterial({color:0xffce51,transparent:true,opacity:.88,depthWrite:false}))
 ring.rotation.x=-Math.PI/2;beacon.add(ring)
 const spark=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffd572,fog:false}))
 beacon.add(spark)
 return (w,t)=>{
   beacon.visible=!!w.pin
   if(!beacon.visible)return
   const [x,y,z]=w.pin,r=Math.max(1,Math.min(13,dist(w,x,z)*.013))
   beacon.position.set(x,y,z);spark.position.y=r*3+1+Math.sin(t*2.4)*.32;spark.scale.set(.44*r,r*.78,r*.44);spark.rotation.y=t
   ring.scale.setScalar(Math.max(3.6,r*2))
 }
}
const nextFrame=()=>new Promise(requestAnimationFrame)
export async function createWorld(scene,journey,api){
 const root=new T.Group()
 root.name='Archipelago';root.visible=false;root.userData={...scene.scene.userData};scene.scene.add(root)
 const wasm=initialize()
 const terrain=createTerrain(root)
 const high=createHighlands(scene.scene,terrain.groundAt)
 const flight=flightTracker(high)
 const basin=new T.Vector3()
 $('flightRoute').onclick=()=>open()
 terrain.groundAt=high.ground
 await nextFrame()
 const town=createSettlements(root),traffic=createTraffic(root),reef=reefKeys(root)
 causeway(root)
 const particles=new T.Group(),samples=new T.Group(),mobileEffects=new T.Group()
 scene.scene.add(mobileEffects);mobileEffects.add(particles)
 const shadow=chassisShade(mobileEffects),fx=trails(particles),color=grade(scene.renderer,scene.camera),pin=marker(root)
 await wasm;await nextFrame()
 const fixed=[...terrain.obstacles,...town.obstacles,...reef.obstacles]
 const drive=simulator(fixed,traffic,api.toast,terrain.groundAt,(x,z)=>high.bridgeAt(x,z)!=null||high.paved(x,z)?1:groundUse(high,x,z))
 const metro=mainland(scene.scene,drive,terrain,high,matchMedia('(pointer: coarse)').matches)
 const alpine=createAlpineCamp(scene.scene,drive,high.ground)
 const taxi=valet(root,drive,terrain.groundAt,scene,api.toast)
 const map=$('islandMap')
 const trips=new Map()
 const rememberTrip=()=>{
   const d=journey.state
   if(d?.fromIsland)trips.set(d.tripKey||d.id,d)
 }
 function beginTrip(id,sector=0,original=false){
   rooms?.reset()
   rememberTrip();save()
   const resume=trips.get(id+(original?"/"+sector:""))
   if(resume&&resume===journey.state){api.pause(false);return}
   api.outside();journey.travelFromIsland(id,resume,sector,original)
   api.toast((resume?'继续 · ':original?findStop(fleet[id].region,sector).name+' · ':canLaunch(id)?'发射场 · 空格点火　':'远征 · ')+fleet[id].name+'　 ·　群岛地图可返回',2600)
 }
 function home(){
   rememberTrip();close(false);api.outside()
   journey.roam(current);navigate(current,false)
 }
 $('returnIsland').onclick=home

 // Local inspection routes are isolated from the regular save slot.
 const visits=new Map([['caldera',[byId('caldera').x,byId('caldera').z,byId('caldera').a]],['landing',[-641,2.65,0]],['practice',[-641,2.65,0]],['flightdeck',[-565,-1040,0]],['shop',[-642.14,-9.22,-Math.PI/2]],['driver',[-421,-1.92,Math.PI]],['hangar',[-465,-958,Math.PI/2]],['armory',[-1102,2.7,0]],['drill',[-1102,2.7,0]],['checkin',[296.5,-916.7,-Math.PI/2]],['terminal',[120,-1127,Math.PI/2]],['clock',[-586,-21,-Math.PI/2]],['approach',[-1130,-1231,-2.65]],['street',[-630,-1.92,Math.PI]],['taxi',[182,-1228,1.11]],['airport',[219,-1037,.507]],['meadow',[-340,-765,.43]],['causeway',[1470,2.65,0]],['span',[2560,2.65,0]],['harbor',[-641,2.65,0]],['lagoon',[-160,105,-1.57]],['swim',[-160,105,-1.57]]])
 const inspect=new URLSearchParams(location.search).get('visit')
 const cityPin=cityById(inspect)
 const params=new URLSearchParams(location.search)
 const cityVisit=cityPin&&(params.has('mark')?landmarkVisit(cityPin,+params.get('mark'),params.get('mode')!=='street'):cityStart(cityPin,params.get('mode')))
 const lookout=roadPreview(inspect)||(cityPin?cityVisit:inspect==='camp'?northCamp:regions.concat(flyBy,vistas,catalog.filter(s=>s.park||s.region==="alps")).find(a=>a.id===inspect))
 const visit=visits.get(inspect)||((lookout||inspect==='corridor')?[-641,2.65,0]:null)
 let saved={}
 if(visit){
   const [x,z,a]=visit
   saved={place:(inspect==='lagoon'||inspect==='swim')?{id:'speedboat',x:-160,y:-10,z:105,a:-1.57}:{id:'chopper',x,y:0,z,a},goal:null}
 }else try{saved=JSON.parse(localStorage.getItem(archive))||{}}catch{}
 const visited=new Set(['village',...(saved.visited||[])]),done=new Set(saved.done||[])
 const eco=createEconomy({visited,done,...(visit?{storage:null}:{})})
 let previousVehicle=null
 function releaseBay(){
   if(previousVehicle)previousVehicle.removeFromParent()
   previousVehicle=null;drive.clearBay()
 }
 const street=createStreet(root,drive,terrain,fixed,{...api,fronts:town.fronts,legacyLoadout:!!saved.place,isolated:!!visit,protected:()=>eco.has('armor'),takenCash:eco.takenCash,
   takeCar(car,exitSide){
     const w=current.world,park=current.region==='mesa'?{...w.park,id:current.id,seat:scene.craft(current.id,current.unit).seat}:null
     if(!drive.takeCar(car.source,park))return false
     if(previousVehicle)previousVehicle.removeFromParent()
     previousVehicle=null
     if(park&&!park.streetCar){
       // Share the original render resources. There is one extra parked
       // vehicle, with a matching persistent Rapier hull and door target.
       previousVehicle=scene.craft(current.id,current.unit).group.clone(true)
       previousVehicle.position.set(park.x,park.y,park.z)
       previousVehicle.rotation.set(0,-park.a,park.grade||0,'YXZ')
       previousVehicle.visible=true
       if(w.highland)scene.scene.add(previousVehicle);else root.add(previousVehicle)
     }
     const id=car.source.parkedId||'muscle'
     spawn(id,null,{x:car.x,z:car.z,a:-car.yaw,time:w.time,streetCar:car.source.streetCar,highland:w.highland})
     current.world.exitSide=exitSide
     current.world.started=true
     return true
   },
   pickCash(n,id){const amount=eco.cash(n,id);phone.balance();return amount}},scene,journey)
 const underside=makeUnderglow(mobileEffects)
 let neon=saved.neon!==false
 let pending=readBooking(saved.booking)
 // Compare the last booking observed by this tab before an autosave. A
 // background page must neither clear nor resurrect another tab's booking.
 let knownBooking=pending?.id
 let mission=jobs[saved.job]?saved.job:-1,step=saved.step||0,goal=saved.goal===null?null:byId(saved.goal)?.id||'port'
 let current,activePath=[],draw,selected,pane,vehicle,region,story,initialPause,interact,prior=-1,nextSave=0
 const custom=(x,z)=>({x,z,id:'pin',name:'自定义标记',kind:'地图标记'})
 const storefront=i=>{
   const a=town.fronts[i]
   return {...custom(a.x,a.z+2.5),name:a.name,kind:'滨海大道',address:i}
 }
 let pinGoal=Number.isFinite(saved.pin?.x)&&Number.isFinite(saved.pin?.z)?custom(saved.pin.x,saved.pin.z):null
 let pinChoice=pinGoal
 if(Number.isInteger(saved.pin?.address)&&town.fronts[saved.pin.address])pinChoice=pinGoal=storefront(saved.pin.address)
 if(saved.goal==='pin'&&pinGoal)goal='pin'
 if(eco.order){mission=-1;step=0;goal=eco.order.goal}
 const station=booking(api,()=>{
   pending=null;street.release()
   mission=-1;step=0;goal='port'
   spawn('chopper',null,{x:-641,z:2.65,y:.05,a:0})
   api.toast('已返回海岸公路　·　'+price(eco.balance),2100)
 })
 function arrest(restore=false){
   if(!pending){
     pending={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),stars:street.arrestStars||1}
     save()
   }
   const receipt=eco.fine(pending.stars,pending.id)
   const fee=Math.abs(receipt.entry?.amount??eco.ledger.find(v=>v.ref===pending.id)?.amount??0)
   if(eco.order)eco.abandon()
   goal=null;mission=-1;step=0;save();phone.balance()
   station.start({stars:pending.stars,vehicle:current.id,actor:scene.female?'rose':'jet',
     outfit:scene.getOutfit(),fee,balance:eco.balance},restore)
 }
 function delivery(event){
   const order=eco.order
   goal=order?.goal||null
   phone.balance();navigate(current,false);save()
   if(!order){
     if(event?.event==='complete'){
       api.gate();api.toast('配送完成　+'+price(event.amount),2400)
     }
     return
   }
   api.toast((order.phase==='pickup'?'前往取货':'送货至')+'　·　'+byId(goal).name,2200)
 }
 const phone=createPhone(eco,{
   api,current:()=>current,mission:()=>mission>=0,delivery,
   blocked:()=>station.active||!!current.world.bodyImpact||journey.browsing,
   place:()=>nearest(current).h.name,
   call(id){
     const {error,next}=taxi.request(current,id)
     if(error)return error
     current=next;prior=-1;nextSave=2;journey.roam(next)
     api.toast(fleet[id].name+' 正在驶来　·　请留在路边',1900)
   },
   refresh(){navigate(current,false);save()},
   glow:()=>neon,toggleGlow(){neon=!neon;save()},
   restrict(id){
     if(id==='heal'&&!current.world.foot)return '下车后可以使用医疗包'
     if(id==='heal'&&current.world.health>=100)return '体力已满'
     if(id==='repair'&&!(current.damage>.001))return '载具完好，无需维修'
   },
   apply(id){
     if(id==='heal')current.world.health=100
     if(id==='repair')current.damage=0
     if(id==='neon')neon=true
     save()
   },
   link(id){
     if(id==='closet')$('wardrobe').click()
     else if(id==='road')open('garage','mesa')
     else open(id==='story'?'stories':id==='garage'?'garage':'locations')
   }
 })
 function atTerminal(id,arriving=false){
   const [x,z]=id==='island'?[arriving?614:299,-917.1]:high.local(arriving?coordinates(cityById(id).ref,464,-1720.8):cityStart(cityById(id),'terminal'))
   const w=current.world
   w.x=x-2.5;w.z=z+.4;w.a=w.course=-Math.PI/2;current.speed=0
   street.atTerminal(current,{x,z})
   navigate(current,false)
 }
 const arrivalCast=createArrivalCast(scene.scene),tyres=makeLandingDust(scene.scene)
 const airline=createAirline({api,eco,high,
   current:()=>current,rebase:w=>drive.rebase(w),
   available:()=>journey.state===current&&!journey.browsing&&!station.active&&!phone.open&&!pending&&!eco.order&&mission<0&&!map.open&&!rooms.busy&&!high.loading&&!current.world.practice,
   start(port,aircraft){
     if(drive.parked)releaseBay()
     hazards.off()
     goal=pinGoal=null;high.target=null
     const [x,z]=port.id==='island'?[port.spawn,port.strip]:high.local(point(port,port.spawn))
     spawn('airliner',null,{x,z,a:0,aircraft,ground:true,highland:port.id!=='island'})
     current.el=current.target[1]=.185
     return current
   },
   async arrive(id){
     if(id==='island')spawn('chopper',null,{x:296.5,z:-916.7,a:-Math.PI/2})
     else await goHigh(cityStart(cityById(id),'terminal','roadster'),null,'scheduled')
     if(current.aircraft)throw Error('destination cancelled')
     atTerminal(id,true)
     phone.balance();save()
   }
 })
 const rooms=createInteriors({root,town,terrain,drive,api,eco,scene,journey,high,airline,current:()=>current,
   onSale:()=>{phone.balance();save()},blocked:()=>station.active||phone.open||map.open||!!pending||journey.browsing})
 let preferredPort='',preferredCity
 const originalTrip=site=>{close(false);beginTrip(site.craft,site.part,true)}
 function pickRide(site){
   const r=site?.region==='bay'?'mesa':site?.region
   open('garage',r||'mesa')
   preferredPort=site?.region?site.id:''
   preferredCity=site?.city?site:null
   if(site?.region)vehicle=site.craft
   updateMap()
 }
 async function reach(site,direct=false){
   if(site.mode==='terminal'){
     if(site.id==='island'){
       close(false);goal=pinGoal=null
       spawn('chopper',null,{x:296.5,z:-916.7,a:-Math.PI/2})
     }else await goHigh(site,null,direct)
     atTerminal(site.id)
     return
   }
   if(site.space)return originalTrip(site)
   if(site.region==='reef'||site.region==='bay'){
     close(false);goal=pinGoal=null;spawn(site.craft,null,site)
     api.toast(site.name+' · '+fleet[site.craft].name)
   }else await goHigh(site,null,direct)
 }
 const highMap=plateauMap(high,()=>current.world,site=>reach(site),()=>{
   close(false);goal=null;spawn('j35','airfield')
 },()=>mission<0&&!eco.order&&!pending&&!rooms.busy,site=>{
   close()
   if(current.region!=='alps'||current.world.foot||current.airReturn||journey.state!==current){
     const city=cityById(current.world.city)
     if(city)spawnInCity(city,'j35')
     else spawn('j35','airfield')
   }
   current.navigator=site;high.target=site;goal=null
   flight.update(current,0)
   api.toast('航向引导 · '+site.name+'　WASD 可随时接管',2600)
 },pickRide,originalTrip,metro,plan=>{
   high.trip=plan;high.streetGoal=null
   if(plan)plan.step=0
   finish(plan?'公路导航 · '+cityById(plan.to).name:'已结束公路导航')
 })
 $('metroSwitch').onclick=()=>{
   if(highMap.busy)return
   if(highMap.open)pickRide(cityById(current.world.city))
   else highMap.toggle(true,'cities')
 }
 function spawnInCity(city,id){
   const air=fleet[id].region==='alps'
   const start=cityStart(city,air?'runway':'drive',id)
   const [x,z]=high.local(start)
   goal=pinGoal=null;high.target=city
   spawn(id,null,{x,z,a:start.a,highland:true,ground:air})
 }
 $('plateauSwitch').onclick=()=>{
   highMap.toggle(!highMap.open)
   if(!highMap.open)updateMap()
 }
 async function goHigh(site,restored=null,direct=false){
   if(site.city&&!site.exact)site=cityStart(site)
   const land=!!site.land||fleet[restored?.id]?.region==='mesa'
   const craft=restored?.id||site.craft||(site.trip?(current?.region==='mesa'?current.id:'roadster'):land?(current?.region==='mesa'&&site.city?current.id:site.city?'roadster':'pickup'):current?.region==='alps'?current.id:'j35')
   const draft=await high.prepare(site,!!restored||land||site.exact,land||site.strip||restored?.ground)
   if(!draft)return
   if(current&&!map.open&&!restored&&direct!=='scheduled'&&!(direct&&journey.browsing))return
   if(drive.parked)releaseBay()
   const [x,z]=draft.commit()
   high.trip=site.trip?planRoad(site.trip.from,site.trip.to,site.trip.national):null
   if(high.trip)high.trip.step=high.trip.steps[site.trip.step]?site.trip.step:0
   high.streetGoal=null
   if(high.trip)high.target=cityById(high.trip.to)
   const y=high.ground(x,z)
   goal=pinGoal=null;close(false)
   const alt=land?y+.048:Math.max(y+400,site.alt??y+1330)
   spawn(craft,null,{...restored,port:site.part??restored?.port,x,z,time:restored?.time??current?.world.time??0,y:restored?.y??alt,a:draft.pt.a??restored?.a??0,ground:restored?.ground??(land||!!site.strip),highland:true})
   if(land)current.el=current.target[1]=site.city?.285:.126
   if(!land){
     current.el=current.target[1]=.092
     current.zoom=current.target[2]=1.25
   }
   beginLandmarkVisit(current,site)
   if(!restored)api.toast((site.landmark?.name||site.name)+'　·　'+(site.trail?'距目标 '+draft.pt.range+' m　Q 下车':land?'Q 下车　1 第一人称':'W / S 升降　·　A / D 转向'),2600)
 }
 window.addEventListener('keydown',e=>{
   if(journey.state?.fromIsland&&e.code==='Digit4'&&!journey.browsing&&!e.repeat){
     e.preventDefault();e.stopImmediatePropagation()
     if(map.open)close();else open('garage',journey.state.region)
     return
   }
   if(!phone.open&&!station.active)return
   if(e.ctrlKey||e.metaKey||e.altKey)return
   e.stopImmediatePropagation()
   if(e.code==='Tab'||phone.open&&['Space','Enter','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code))return
   e.preventDefault()
   if(!e.repeat)(station.active?station:phone).key(e.code)
 },true)
 function save(){
   if(visit||current.aircraft||(current.world.park||current.world).wreck)return
   const w=current.world.park||current.world
   try{
     let prior
     try{prior=JSON.parse(localStorage.getItem(archive))?.booking}catch{}
     if(readBooking(prior)?.id!==knownBooking)return
     localStorage.setItem(archive,JSON.stringify({visited:[...visited],done:[...done],job:mission,step,goal,pin:goal==='pin'?pinGoal:null,neon,booking:pending,
     place:{x:w.x,z:w.z,y:w.y,a:w.a,ground:w.ground,port:w.port,id:current.id,serviceUnit:current.unit?.code,streetCar:w.streetCar,exitSide:w.exitSide,
       geo:w.highland?{...high.pos(w),trip:high.trip&&{from:high.trip.from,to:high.trip.to,national:high.trip.national,step:high.trip.step},id:high.target?.id,name:high.target?.name||'大陆航线',a:w.a}:undefined}}))
     knownBooking=pending?.id
   }catch{}
 }
 function spawn(id,where,restored){
   rooms?.reset()
   if(!restored?.highland){high.trip=null;high.reset();alpine.hide();metro.detach();high.streetGoal=null}
   rememberTrip()
   const d=departure(id),r=d.region,boat=r==='reef',air=r==='alps'
   d.aircraft=restored?.aircraft
   const unit=unitByCode(restored?.serviceUnit)
   if(unit?.id===id){
     d.unit=unit;d.unitPose={kick:0,tilt:0,turn:0}
     const k=unit.mobility/65
     d.p={...d.p,top:r==='mesa'?8.5+unit.mobility*.19:d.p.top*(.82+k*.155),
       power:d.p.power*(r==='mesa'?.36+k*.36:.72+k*.26)}
   }
   const hub=byId(where)||byId(stationId[r]),craft=scene.craft(id,d.unit||d.aircraft)
   const [x,z]=air?[-560,-1040]:boat?docks[hub.id]||docks.port:where?[hub.x,hub.z+(hub.z===0?2.8:0)]:[-641,2.65]
   d.speed=d.throttle=0;d.rpm=.12;d.hold=false;d.gear=1;d.wide=air||boat
   d.view=1;d.az=d.target[0]=-Math.PI/2;d.el=d.target[1]=.24
   d.world={x,z,y:air?(craft.groundHeight||1.3)+.09:boat?-10:.048,ground:air,grade:0,floor:0,a:hub.a??0,course:hub.a??0,time:current?.world?.time||0,started:false,clearance:craft.groundHeight||1.3,intro:air||boat?0:1}
   if(drive.parked&&Math.hypot(drive.parked.x-(restored?.x??x),drive.parked.z-(restored?.z??z))<1.4)releaseBay()
   if(restored){
     const w=d.world
     if(id==='muscle'&&restored.streetCar){
       const slot=restored.streetCar.slot
       const o=drive.vehicles().find(car=>!car.source.parkedId&&car.source.streetCar?.slot===slot)
       if(o)drive.takeCar(o.source)
       w.streetCar=restored.streetCar.metro?restored.streetCar:traffic.owned(slot)
     }
     // A saved game may reopen on the bay that supplied the player's car.
     // Keep the saved vehicle and remove the overlapping traffic slot.
     if(!boat&&!air)for(const car of [...drive.vehicles()]){
       if(!car.source.parkedId&&car.source.pulledOver&&Math.abs(car.z-restored.z)<1.95&&Math.abs(car.x-restored.x)<4.4)drive.takeCar(car.source)
     }
     for(const k of ['x','z','a'])w[k]=restored[k]
     if(restored.highland){w.highland=true;w.inland=true;w.surveyBlend=1}
     w.port=restored.part??restored.port??0
     w.exitSide=restored.exitSide===-1?-1:1
     w.time=restored.time??0;w.intro=0;w.course=w.a;w.floor=terrain.groundAt(w.x,w.z)
     if(air&&restored.ground)w.y=w.floor+(craft.groundHeight||1.3)+.09
     if(air&&!restored.ground){
       w.ground=false;w.y=restored.y;d.speed=fleet[id].cruise;w.started=true
     }else if(!boat&&!air)w.y=w.floor+.048
   }
   d.alt=air?d.world.y-53:0
   current=d;prior=-1;nextSave=2
   street.reset(d);metro.update(d,0);journey.roam(d)
   navigate(d,false)
   save()
 }
 const leg=()=>jobs[mission]?.[step+2]
 function nearest(d){
   const w=d.world
   const list=hubs.map(h=>{
     const p=!w.foot&&d.region==='reef'?docks[h.id]:[h.x,h.z]
     let distance=p?dist(w,...p):Infinity
     if(!w.foot&&d.region==='alps'&&h.id==='airfield'&&runway(w.x,w.z))distance=0
     return {h,distance}
   }).sort((a,b)=>a.distance-b.distance)
   return list[0]
 }
 function navigate(d,live){
   const w=d.world,{h,distance}=nearest(d)
   const order=eco.order
   const required=leg()?.[0]
   const air=!w.foot&&d.region==='alps',sea=!w.foot&&d.region==='reef'
   const arrived=distance<(w.foot&&h.id==='airfield'?190:air?144:sea?58:36)&&(!air||h.id!=='airfield'||w.ground)
   if(live&&arrived&&!visited.has(h.id)){
     visited.add(h.id)
     const pay=eco.discover(h.id);phone.balance()
     api.toast('发现 '+h.name+'　·　'+visited.size+' / '+hubs.length+(pay.amount?'　+'+price(pay.amount):''),1900);save()
   }
   if(live&&!order&&arrived&&!w.foot&&goal===h.id&&(!required||required===d.region)){
     if(required){
       step++
       if(!leg()){
         const pay=eco.mission(mission);phone.balance()
         done.add(mission);api.toast('完成委托　·　'+jobs[mission][0]+(pay.amount?'　+'+price(pay.amount):''),2350)
         mission=-1;step=0;goal=null
       }else{
         goal=leg()[1];api.toast('下一站　·　'+byId(goal).name+'　'+(d.region!==leg()[0]?need[leg()[0]]:''),2300)
       }
     }else{goal=null;api.toast('抵达 '+h.name)}
     api.gate();save()
   }
   if(live&&goal==='pin'&&pinGoal&&dist(w,pinGoal.x,pinGoal.z)<(w.foot?4:air?95:14)){
     api.toast('已抵达 '+pinGoal.name)
     goal=null;pinGoal=null;api.gate();save()
   }
   const target=goal==='pin'?pinGoal:byId(goal),change=leg()&&leg()[0]!==d.region
   const active=!w.highland&&target&&!change&&(!sea||docks[goal]||goal==='pin')
   activePath=planRoute(d,active?target:null)
   const end=activePath.at(-1)
   w.pin=end?[end[0],sea?-9.4:Math.max(0,ground(...end))+.22,end[1]]:null
   const angle=nextTurn(d,activePath)
   $('navArrow').style.transform='rotate('+(angle||0)+'rad)'
   text('navArrow',angle==null?'◎':'↑')
   const district=w.x>=-1480&&w.x<=1570&&w.z>=-1350&&w.z<=-873?'海风机场':
     w.x>-550&&w.x<0&&w.z< -680&&w.z>-878?'西岭草甸':h.name
   text('dest',change?need[leg()[0]]:target?.name||district)
   text('navRange',(active?metres(lengthOf(activePath))+'　·　':compass(w.a)+'　·　')+(order?(order.phase==='pickup'?'取货':'送货')+' '+price(order.reward):leg()?'委托 '+(step+1)+'/'+(jobs[mission].length-2):visited.size+' / '+hubs.length+' 地标'))
   interact=change?leg()[0]:arrived?(sea?'mesa':h.id==='airfield'&&!air?'alps':docks[h.id]?'reef':'mesa'):null
   const quick=interact&&!air||air&&w.ground
   text('interaction',quick?interact==='reef'?'码头换船':interact==='alps'?'机场换乘':sea||air?'返回公路':'附近车库':leg()?'查看委托':'群岛地图')
   $('dockAction').onclick=()=>quick?open('garage',interact||'mesa'):open(leg()?'stories':'locations')
   if(!draw)draw=cartography(town.obstacles,traffic.obstacles,town.fronts)
   const frame=$('radarFrame'),hp=Math.round(w.health??100),hull=Math.max(0,Math.round(100*(1-(d.damage||0))))
   const vitality=hp+'%',condition=hull+'%'
   if(frame.style.getPropertyValue('--vitality')!==vitality)frame.style.setProperty('--vitality',vitality)
   if(frame.style.getPropertyValue('--hull')!==condition)frame.style.setProperty('--hull',condition)
   frame.title='体力 '+vitality+' · 载具 '+condition
   const surface=$('screen').querySelector('canvas')
   flight.update(d,0,active?target:null)
   if(air&&!w.highland&&high.flight?.destination&&!high.flight.destination.local){
     const f=high.flight
     text('dest',(f.arrived?'抵达 · ':d.navigator?'引导 · ':'目的地 · ')+f.destination.name)
     text('navRange',Math.round(w.y)+' m　·　'+flightDistance(f.remaining))
     const [tx,tz]=high.local(f.destination)
     $('navArrow').style.transform='rotate('+(Math.atan2(tz-w.z,tx-w.x)-w.a)+'rad)'
     text('navArrow','↑')
   }
   renderFlight(high,d,surface)
   if(w.highland){
     highlandHUD(high,d,drive);w.pin=null
     if(high.arrived){api.toast('公路旅程完成　·　抵达'+high.arrived,2800);high.arrived=null;save()}
     $('dockAction').onclick=()=>{
       if(!high.service)return open()
       if(!w.foot&&d.speed>1)return api.toast('请在服务区内停车')
       d.damage=0;w.health=100;api.toast(high.service.name+'　·　载具已修复，体力已恢复');save()
     }
   }else{
     if(air&&!w.ground)flightRadar(high,d)
     else draw($('radar'),d,activePath,visited,goal)
     if(surface.dataset.survey)for(const k of ['survey','demLevel','relief','clearance','road','destination','remaining','service'])delete surface.dataset[k]
   }
   surface.dataset.location=[w.x,w.y,w.z,w.a].map(n=>n.toFixed(2)).join(',')
   surface.dataset.dispatch=w.dispatching?'arriving':w.foot&&w.dispatch?'parked':''
   surface.dataset.shell=(w.park||w).streetCar?'strada-'+(w.park||w).streetCar.slot:d.id
   surface.dataset.gear=d.reverse?'R':String(d.gear)
   surface.dataset.simTime=w.time.toFixed(2)
   surface.dataset.locomotion=w.foot?'walk':'drive'
   surface.dataset.posture=!w.foot?'seated':w.bodyImpact?(w.bodyImpact.rising?'rising':'tumbling'):
     w.boarding?'boarding':w.swimming?'swimming':w.jumpPrep?'takeoff':w.airborne?'airborne':w.crouching?'low':'upright'
   surface.dataset.crowd=String(w.nearby||0)
   surface.dataset.district=w.city||(w.highland?'plateau':h.id);surface.dataset.grounded=String(w.ground)
 }
 function close(resume=true){
   if(!map.open)return
   map.close();document.body.classList.remove('chartOpen')
   if(resume)api.pause(initialPause)
 }
 function open(p='locations',r=current.region){
   const fresh=!map.open
   if(fresh||p!=='garage'){preferredCity=null;preferredPort=''}
   if(fresh){
     api.gesture();initialPause=api.paused();api.pause(true);api.clear()
     document.body.classList.add('chartOpen');map.showModal()
     pinChoice=pinGoal
     if(current.world.highland){chart.x=0;chart.z=-90;chart.scale=1}
     else if(Math.abs(current.world.x)>2000||Math.abs(current.world.z)>1600){
       chart.x=current.world.x;chart.z=current.world.z
     }
   }
   $('returnIsland').hidden=!journey.state?.fromIsland
   region=r;vehicle=journey.state?.region===r?journey.state.id:current.region===r?current.id:suggested[r]
   selected=goal||nearest(current).h.id;story=mission>=0?mission:jobs.findIndex((_,i)=>!done.has(i));if(story<0)story=0
   highMap.toggle(fresh&&(!!current.world.highland||!!high.flight)&&p==='locations')
   pane=p;updateMap()
 }
 function finish(note){
   close();navigate(current,false);save()
   if(note)api.toast(note,2000)
 }
 function updateMap(){
   if(highMap.open){highMap.draw();return}
   const d=current,w=d.world,h=selected==='pin'?pinChoice:byId(selected),near=nearest(d)
   const loc=pane==='locations',rides=pane==='garage',dest=rides?null:loc?h:byId(jobs[story][2][1])
   const route=rides?activePath:planRoute(d,dest)
   text('visits',visited.size+' / '+hubs.length+' 地标　'+done.size+' / '+jobs.length+' 委托')
   text('positionLabel','E '+Math.round(w.x)+'　S '+Math.round(w.z)+'　'+(w.foot?'步行':d.unit?.name||fleet[d.id].name))
   draw($('islandSurvey'),d,route,visited,dest?.id??goal,true,chart)
   $('waypoints').hidden=!loc;$('garage').hidden=!rides;$('stories').hidden=loc||rides
   for(const b of $('mapTabs').children)press(b,b.dataset.pane===pane)
   for(const b of $('surfaceTabs').children)press(b,b.dataset.env===region)
   const aux=$('mapAux'),go=$('mapGo')
   const order=eco.order
   go.disabled=aux.disabled=false
   if(loc){
     $('waypoints').innerHTML=hubs.map(b=>'<button data-id="'+b.id+'" aria-pressed="'+(b===h)+'"><i class="'+(visited.has(b.id)?'stamp':'')+'">'+(visited.has(b.id)?'✓':b.tag)+'</i>'+b.name+'<span>'+b.kind+'　'+metres(dist(w,b.x,b.z))+'</span></button>').join('')
     const access=w.foot||d.region!=='reef'||docks[h.id]||h.id==='pin'
     const same=goal===selected&&(selected!=='pin'||pinChoice===pinGoal)
     const goThere=visited.has(selected)&&mission<0&&!order
     text('selection',!access?'此处没有渡口，请先换乘公路载具。':mission>=0?'委托中　·　'+jobs[mission][0]+'，可在委托页结束。':h.kind+'　·　'+metres(lengthOf(route))+'　·　'+(goThere?'可快速前往':'抵达后解锁快速前往'))
     if(selected==='pin'&&mission<0){
       const shop=town.fronts[h.address]
       text('selection',shop?shop.name+'　·　'+(shop.closed?'已打烊':'营业中')+'　·　'+metres(lengthOf(route)):
         '自定义标记　·　'+metres(lengthOf(route))+'　/　'+Math.round(h.x)+', '+Math.round(h.z))
     }
     text('mapGo',same?'取消导航':'导航前往')
     if(order)text('selection','配送中　·　'+byId(order.goal).name+'，可在手机里管理订单。')
     go.disabled=mission>=0||!access||!!order
     go.onclick=()=>{goal=same?null:selected;pinGoal=goal==='pin'?pinChoice:null;finish(goal?'导航至 '+h.name:'已取消导航')}
     text('mapAux','快速前往');aux.disabled=!goThere
     aux.onclick=()=>{close(false);spawn(d.region==='mesa'?d.id:'chopper',selected);api.toast('已到达 '+h.name)}
   }else if(rides){
     const list=ridesIndex.filter(v=>v[1]===region)
     $('rides').innerHTML=list.map(([id,,name,,skill])=>'<button aria-pressed="'+(id===vehicle)+'" data-id="'+id+'">'+name+'<span>'+skill+'</span></button>').join('')
     journey.hintRide(vehicle)
     const choices=catalog.filter(c=>c.region===(vehicle==='bike'?'bay':region))
     const origins=$('ridePort')
     origins.replaceChildren(...choices.map(c=>new Option(stopGroup(c)+' · '+c.name,c.id)))
     if(choices.some(c=>c.id===preferredPort))origins.value=preferredPort
     else if(d.region===region&&choices[(w.park||w).port])origins.selectedIndex=(w.park||w).port
     origins.onchange=()=>{preferredPort=origins.value}
     $('drivePort').disabled=!!order||mission>=0||high.loading
     $('drivePort').onclick=async()=>{
       const port=catalog.find(c=>c.id===origins.value)
       $('drivePort').disabled=true
       try{await reach({...port,craft:vehicle})}
       catch{api.toast('地形未就绪，请重试')}
       finally{$('drivePort').disabled=false}
     }
     if(remoteRide(region)){
       const continuing=trips.has(vehicle)||journey.state?.id===vehicle
       go.disabled=!!order||mission>=0
       text('selection',go.disabled?'任务中，完成后可远征':fleet[vehicle].name+'　·　'+fleet[vehicle].skill)
       text('mapGo',continuing?'继续远征':region==='moon'?'降落月面':canLaunch(vehicle)?'前往发射台':'进入地球轨道')
       text('mapAux','返回群岛');aux.onclick=home
       go.onclick=()=>{close(false);beginTrip(vehicle)}
       return
     }
     const nearCity=cityById(w.city)
     const baseCity=preferredCity||nearCity
     if(baseCity&&!order&&mission<0&&region!=='reef'){
       const keep=baseCity===nearCity&&region==='mesa'&&d.region==='mesa'
       text('selection',baseCity.name+'　·　'+fleet[vehicle].name)
       text('mapGo',keep?'原地换车':region==='alps'?'城市机场起飞':'市中心出发')
       text('mapAux','世界地图');aux.onclick=()=>highMap.toggle(true,'cities')
       go.onclick=async()=>{
         if(baseCity===nearCity){
           close(false)
           if(keep)spawn(vehicle,null,{...(w.park||w),streetCar:null})
           else spawnInCity(baseCity,vehicle)
         }else{
           go.disabled=true
           try{await goHigh(cityStart(baseCity,region==='alps'?'runway':'drive',vehicle))}
           catch{api.toast('地形未就绪，请重试')}
           finally{go.disabled=false}
         }
       }
       return
     }
     const onSite=region===d.region
     const pier=docks[near.h.id]?near.h.id:'port'
     const where=region==='reef'?pier:region==='alps'?'airfield':near.h.id
     const carry=onSite&&region==='mesa'&&!w.foot
     const remote=region!==d.region&&near.h.id!==where||near.distance>175
     const eligible=order?carry:mission<0||carry||(!remote&&(!d.world||d.region!=='alps'||w.ground))
     text('selection',!eligible?(order?'配送途中仅可原地更换公路载具':'委托进行中，请先抵达换乘点。'):fleet[vehicle].name+'　·　'+(carry?'原地换车':byId(where).name+' 出发'))
     text('mapAux','返回地点');aux.onclick=()=>open('locations')
     text('mapGo',carry?'原地换车':region==='alps'?'跑道出发':region==='reef'?'下水出发':'返回公路')
     go.disabled=!eligible
     go.onclick=()=>{
       close(false);if(region==='alps'&&mission<0)goal='wind';if(region==='reef'&&!docks[goal]&&mission<0)goal=where==='port'?'lighthouse':'port'
       spawn(vehicle,where,carry?{...w,streetCar:null}:null)
       api.toast(region==='alps'?'按住 ↑ 加速起飞　·　↓ 下降和刹车':fleet[vehicle].name+'　·　'+fleet[vehicle].skill,2400)
     }
   }else{
     $('stories').innerHTML=jobs.map(([name],i)=>'<button data-id="'+i+'" aria-pressed="'+(story===i)+'"><i>0'+(i+1)+'</i>'+name+'<span>'+(i===mission?'进行中':done.has(i)?'✓ 完成':'首单 '+price(missionRewards[i]))+'</span></button>').join('')
     const j=jobs[story]
     text('selection',j[1]+'　'+j.slice(2).map(([r,id],i)=>(mission===story&&i<step?'✓ ':'')+byId(id).name).join(' → '))
     text('mapAux',mission>=0?'结束委托':'返回地点')
     aux.onclick=()=>{if(mission>=0){mission=-1;step=0;goal=null;finish('已退出委托')}else open('locations')}
     text('mapGo',mission===story?'继续委托':'接取委托')
     if(order)text('selection','请先完成配送，或打开手机放弃订单。')
     go.disabled=!!order||mission>=0&&mission!==story
     go.onclick=()=>{if(mission!==story){mission=story;step=0}goal=leg()[1];finish(j[1])}
   }
 }
 $('closeChart').onclick=()=>close()
 map.oncancel=e=>{e.preventDefault();close()}
 map.onclick=e=>{if(e.target===map)close()}
 $('mapTabs').onclick=e=>{if(e.target.dataset.pane)open(e.target.dataset.pane)}
 $('surfaceTabs').onclick=e=>{if(e.target.dataset.env)open('garage',e.target.dataset.env)}
 for(const id of ['waypoints','rides','stories'])$(id).onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   const scroll=$(id).scrollTop
   if(id==='waypoints'){
     selected=b.dataset.id
     if(chart.scale>1.5){const h=byId(selected);chart.x=h.x;chart.z=h.z}
   }
   if(id==='rides')vehicle=b.dataset.id
   if(id==='stories')story=+b.dataset.id
   updateMap();$(id).scrollTop=scroll
 }
 const chart=surveyControls($('islandSurvey'),()=>{
   if(!map.open)return
   const h=selected==='pin'?pinChoice:byId(selected)
   const target=pane==='garage'?null:pane==='locations'?h:byId(jobs[story][2][1])
   draw($('islandSurvey'),current,target?planRoute(current,target):activePath,visited,target?.id??goal,true,chart)
 },(x,z,u)=>{
   const near=hubs.find(h=>Math.hypot(h.x-x,h.z-z)<18*u)
   if(!near){
     const address=u<1.6?town.fronts.findIndex(a=>Math.abs(a.x-x)<a.w/2&&z>=a.z-10*u-2&&z<=a.z+5):-1
     pinChoice=address<0?custom(x,z):storefront(address)
   }
   selected=near?.id||'pin';pane='locations';updateMap()
 },()=>current.world)
 window.addEventListener('resize',()=>{if(map.open)updateMap()})
 $('minichart').onclick=()=>open()
 $('atlasQuick').onclick=()=>{
   open()
   $('worldOverview').click()
 }
 $('archipelago').hidden=false
 $('archipelago').onclick=e=>{
   e.currentTarget.blur()
   if(journey.state?.fromIsland)open('garage',journey.state.region)
   else if(journey.state?.world)open()
   else journey.roam(current)
 }
 window.addEventListener('pagehide',()=>{if(current){eco.flush();save()}})
 // The live trail contains persistent ship wakes and particle positions.
 // Run the same effect on a separate small pool while the player is paused.
 let warming=false,demoFX,role
 const previews=new Map()
 const undo=[]
 function clearStreet(){
   while(undo.length)undo.pop()()
 }
 const range=createRange({scene,drive,terrain,api,eco,current:()=>current,active:()=>journey.state===current&&!journey.browsing&&!map.open&&!station.active&&!phone.open&&!pending,isolated:!!visit})
 async function deploy(unit,sortie,slot,base='island'){
   if(map.open)close(false)
   if(journey.browsing)journey.close()
   api.outside();api.pause(false);api.clear();goal=pinGoal=null
   const air=unit.region==='alps',sea=unit.region==='reef'
   const city=cityById(base)
   if(city&&!sea){
     api.pause(true)
     try{
       await goHigh(cityStart(city,air?'runway':'drive',unit.id),{id:unit.id,ground:air,serviceUnit:unit.code})
     }catch(e){console.warn(e);return api.toast('出发地点加载失败，请重试')}
     finally{api.pause(false)}
     if(current.unit!==unit)return
   }else{
     const [x,z,a]=air?[-560,-1040,0]:sea?(base==='southern'?[500,1100,0]:[-160,105,0]):[-1102,2.76,0]
     spawn(unit.id,null,{x,z,a,ground:air,serviceUnit:unit.code})
   }
   current.view=1;current.world.intro=0;current.world.started=true
   current.el=current.target[1]=air?.19:sea?.246:.261
   range.start(current,sortie,slot)
 }
 const incidentSound=sceneSound(api)
 const hazards=createDisasters({parent:scene.scene,current:()=>current,terrain,high,api,street,drive,journey,params,
   caldera:()=>{const why=travelBlock();if(why){api.toast(why);return false}moveTo('caldera');return true},
   coast:()=>{const why=travelBlock();if(why){api.toast(why);return false}moveTo('lagoon');return true}
 })
 const stormCamera=disasterLens(drive)
 const site=createSitePhysics(drive)
 const collapse=createBuildingDamage(scene.scene,town,metro,drive,terrain.groundAt)
 const depot=quartermaster({api,deploy,record:range.record,available:()=>!eco.order&&mission<0&&!pending&&!rooms.busy&&!current.serviceGoal})
 function travelBlock(){
   if(current.serviceGoal||current.passenger)return '正在执行航班，可先点「快速降落」飞抵目的地'
   if(eco.order)return '配送中，请先用手机完成或放弃订单'
   if(mission>=0)return '委托中，可在「群岛委托」退出当前委托'
   if(current.world.practice)return '请先离开训练场'
   if(airline.ticket())return '请先用现有登机牌完成登机'
   if(rooms.busy)return '请先点「离开」或按 Q 走出建筑'
   if(pending||station.active||phone.open||high.loading||current.world.boarding||current.world.dispatching)return '当前操作还未完成，请稍后再试'
   return ''
 }
 function resetRoute(){
   goal=pinGoal=null;high.target=null
   if(drive.parked)releaseBay()
   hazards.off();api.clear();api.outside();api.pause(false)
 }
 const controller={
   civilModels:models,
   quickFlight(options){return airline.quick(options)},
   launchCivil(code,seat=true){
     const craft=plane(code),blocked=travelBlock()
     if(blocked||!craft){api.toast(blocked||'找不到这款机型');return false}
     close(false);resetRoute()
     spawn('airliner',null,{x:-565,z:-1040,a:0,ground:true,aircraft:craft})
     current.el=current.target[1]=.185
     if(seat)api.pilotView()
     return true
   },
   hazardWeather:hazards.weather,hazardLevel:hazards.waterLevel,
   releasePreviews(){
     api.warmCloset.release?.()
     station.releasePreview()
   },
   preparePanel(p){
     if(p.aux==='figure')return warmFigure()
     if(p.aux==='closet')return api.warmCloset(p)
     if(p.aux==='custody')return station.warm({...p,outfit:scene.getOutfit(p.female)})
     throw Error('Unknown auxiliary scene '+p.aux)
   },
   beginWarm(){
     if(warming)return
     role=scene.female;warming=true
     particles.visible=false;root.add(samples)
   },
   endWarm(){
     if(!warming)return
     warming=false
     hazards.endWarm()
     root.remove(samples);particles.visible=true
     for(const p of previews.values())p.disposal()
     previews.clear()
     clearStreet()
     scene.setFemale(role)
   },
   phone:mode=>phone.show(mode),
   async choose(id,part=0){
     const r=fleet[id].region
     if(!eco.order&&mission<0){
       const stop=catalogueStop(id,r,part)
       if(stop){
         $('worldLaunch').disabled=true
         try{await reach(stop,true)}
         catch(e){console.warn(e);api.toast('地形未就绪，请重试')}
         finally{$('worldLaunch').disabled=false}
         return
       }
     }
     if(eco.order&&r!=='mesa'){
       journey.roam(current);api.toast('配送中，请先完成或放弃订单');return
     }
     if(mission>=0&&r!=='mesa'){
       journey.roam(current);open('garage',r);vehicle=id;updateMap()
       return
     }
     if(r==='reef'&&!docks[goal])goal='lighthouse'
     if(r==='alps'&&mission<0)goal='wind'
     spawn(id,stationId[r],current.region==='mesa'&&r==='mesa'?{...(current.world.park||current.world),streetCar:null}:null)
     api.toast(r==='alps'?'按住 ↑ 加速起飞　·　↓ 降落':'蔚蓝群岛　·　'+fleet[id].name)
   },
   render(c,cam,w,y,hero,rig,vehicle,female){
     arrivalCast.update(c?.arrival??null,hero,vehicle,female)
     tyres(c,w)
     range.render(c,cam,warming)
     collapse.render(c,cam,warming)
     hazards.render(c,cam,w,warming)
     if(!warming)incidentSound(c?.world&&!journey.browsing?hazards.active():null,cam,w.cockpit||c?.world?.inside)
     high.render(c,w)
     metro.render(c,w,cam)
     if(w.graphics.stock)w.gradePass=color
     street.renderPractice?.(c,warming)
     const remote=high.remote&&!warming
     const [east,south]=remote?high.local(homeGeo):[0,0]
     root.position.set(east,0,south)
     // The transparent sea is camera-centred. In the cockpit, terrain and
     // sea can share the same depth value at only a few kilometres. Bound
     // this local sheet to the island basin, including after origin changes.
     if(c?.world&&c.world.surveyBlend>.9&&Math.hypot(c.world.x-east,c.world.z-south)<24000)
       w.seaWindow=basin.set(east,south,4920)
     root.visible=!!c?.world&&!w.submerged&&(!remote||Math.hypot(c.world.x-east,c.world.z-south)<85000)
     if(remote&&c?.world){
       const [x,z]=high.local(northCamp)
       if(Math.hypot(x-c.world.x,z-c.world.z)<500)alpine.update(x,z,c.world.time,w)
       else alpine.hide()
     }else if(!warming)alpine.hide()
     if(previousVehicle&&drive.parked)previousVehicle.visible=!!c?.world&&Math.hypot(drive.parked.x-c.world.x,drive.parked.z-c.world.z)<240
     mobileEffects.visible=!!c?.world&&!w.submerged
     if(remote&&mobileEffects.visible){
       shadow(c,w,rig)
       underside(c,c.world.valetDemo||neon&&eco.has('neon'),w.heroSize)
       fx(c,cam,hero,w)
     }
     if(!warming)rooms.render(c,w,cam)
     if(!root.visible||remote)return
     const {x,z,time}=c.world
     reef(c.world,w)
     terrain.update(x,z,time,w,y,cam);town.update(x,z,time,w,y);traffic.weather?.(w)
     if(!warming)street.weather?.(w)
     if(drive.parked&&!warming){
       const b=drive.parked.source.park
       if(previousVehicle)previousVehicle.visible=Math.hypot(b.x-x,b.z-z)<240
       if(b.streetCar)traffic.present(b,{parkedOnly:true,brake:0})
     }
     traffic.present(c.world.park||c.world,c)
     pin(c.world,time);shadow(c,w,rig);taxi.render(c.world,cam)
     underside(c,c.world.valetDemo||neon&&eco.has('neon'),w.heroSize)
     if(!warming){fx(c,cam,hero,w);return}
     const key=c.world.previewSet
     if(key&&!previews.has(key)){
       const sample=key==='room'?buildInterior(rooms.list.find(a=>a.brand===3)):key==='relief'?reliefPreview(scene.scene):sceneryPreview(key)
       previews.set(key,sample);samples.add(sample.root)
     }
     for(const [id,p] of previews){
       p.root.visible=id===key
       if(!p.root.visible)continue
       const y=c.world.y+30
       if(p.frame){p.frame(cam,w,x,y,z);continue}
       p.root.position.set(x,y,z)
       cam.position.set(x,y+1.65,z+3.75)
       cam.lookAt(x,y+(id==='room'?1.46:.42),z-1.65);cam.updateMatrixWorld(true)
     }
     if(c.world.warm&&c.world.foot){
       if(!undo.length)street.warm(c.world,stageProps(undo))
     }else clearStreet()
     demoFX??=trails(samples)
     // Seek slightly before the rendered frame so the real emitters have
     // live particles (a reset alone only records the initial waterline).
     if(c.world.warm&&c.speed>0)demoFX({...c,t:c.t-.066},cam,hero,w)
     demoFX(c,cam,hero,w)
   },
   camera(frame){if(frame.course?.arrivalShot)return arrivalLens(frame);street.camera(frame);applyLandmarkLens(current,frame);overlookLens(current,frame);stormCamera(frame,current)},orbit:street.orbit,
   tick(d,dt,inputs,paused){
     if(station.active||phone.open||pending)return
     const craft=scene.craft(d.id,d.unit||d.aircraft)
     if(d.world.practice){
       if(!paused){d.dt=dt;d.t+=dt;d.world.time+=dt;street.update(d,dt,inputs,craft)}
       return
     }
     if(d.unit)d.world.started=true
     if(!paused){
       const w=d.world,air=d.region==='alps'
       const park=drive.parked
       const loc=park&&high.pos(park)
       const prevX=w.x,prevZ=w.z
       if(high.shift(w,d.region==='mesa',air,d.speed)){
         hazards.rebase(w.x-prevX,w.z-prevZ)
         drive.rebase(w)
         if(park){
           const [x,z]=high.local(loc)
           Object.assign(park.source.park,{x,z});Object.assign(park.source,{x,z})
           if(previousVehicle){previousVehicle.position.x=x;previousVehicle.position.z=z}
         }
       }
       w.aglBase=w.highland?high.ground(w.x,w.z):0
       const [ox,oz]=high.local(homeGeo)
       w.inland=w.highland&&Math.hypot(w.x-ox,w.z-oz)>23000&&w.aglBase>=0&&d.region!=='reef'
       metro.update(d,dt)
       taxi.tick(d,dt)
     }
     if(!paused&&d.navigator){
       inputs=courseInputs(d,inputs,high.pos(d.world),(message,land,reached)=>{
         if(reached)arrive(high.flight)
         api.toast(message)
         if(land)beginAirReturn(d)
       })
     }
     if(!paused){
       hazards.tick(d,dt)
       const event=d.world.hazard?.event
       site.step(d,dt,event,d.world.hazard?.damageEnabled)
       collapse.step(d,dt,event,d.world.hazard?.damageEnabled)
       if(event&&collapse.stats)event.ruins=collapse.stats()
     }
     airline.step(d,dt,inputs,paused)
     drive.step(d,dt,inputs,craft,paused)
     range.tick(d,dt,paused)
     if(!paused&&street.update(d,dt,inputs,craft)==='arrest'){
       arrest();return
     }
     // Boarding a traffic car switches journey owners inside street.update.
     // Never advance the old vehicle's HUD, autosave or mission timers after it.
     if(current!==d)return
     if(!paused){
       flight.update(d,dt)
       rooms?.tick(d,dt)
       const event=eco.progress(d,dt)
       if(event)delivery(event)
     }
     if(!paused&&d.t>=nextSave){save();nextSave=d.t+3}
     if(prior<0||d.t-prior>.08){navigate(d,!paused);prior=d.t}
   },
   guideHome(){
     if(current.serviceGoal)return current.crew?'航班由机组执飞中':'执行航班中 · 请按航向前往目的地机场'
     if(current.navigator){
       current.navigator=null;flight.cancel(current)
       return '已取消航向引导'
     }
     current.navigator={...homeGeo,id:'island',name:'海风机场'}
     flight.update(current,0)
     return '海风机场　·　返航引导，方向键可接管'
   },
   rescue(){
     const d=current
     if(d.world.foot)return street.enter(d,true)
     if(d.world.highland&&d.region==='mesa'){
       const onto=recoverRoad(high,d.world)
       if(onto){
         spawn(d.id,null,onto)
         api.toast('已回到公路');return
       }
       const city=cityById(d.world.city)
       if(city){spawnInCity(city,d.id);api.toast('已回到市区');return}
     }
     if(d.region!=='mesa')spawn(d.id,stationId[d.region])
     else{
       const {point,edge}=project(d.world.x,d.world.z)
       const a=Math.atan2(edge[1][1]-edge[0][1],edge[1][0]-edge[0][0])
       spawn(d.id,'',{x:point[0]-Math.sin(a)*2.4,z:point[1]+Math.cos(a)*2.4,a})
     }
     api.toast('已复位')
   },
   key(k,u,v){
     if(rooms?.key(k))return true
     if(current.passenger&&['KeyQ','KeyH','Enter'].includes(k))return true
     if(street.key(k,u,v))return true
     if(k==='Digit4'){if(map.open)close();else open();return true}
     if(k==='Enter'){$('dockAction').click();return true}
     return false
   }
 }
 scene.installWorld(controller);journey.installWorld(controller)
 const p=saved.place,can=p&&env[fleet[p.id]?.region]&&[p.x,p.z,p.y,p.a].every(Number.isFinite)&&Math.max(Math.abs(p.x),Math.abs(p.z))<=6200
 if(lookout||p?.geo&&env[fleet[p.id]?.region]&&inSurvey(p.geo.lon,p.geo.lat)){
   try{await goHigh(lookout||p.geo,lookout?null:p)}
   catch(e){console.warn(e.message);api.toast('高程读取失败，已返回群岛')}
 }
 if(!current){
   if(inspect==='flightdeck'){
     const craft=plane((params.get('aircraft')||'C919').toUpperCase())||plane('C919')
     spawn('airliner',null,{aircraft:craft,x:-565,z:-1040,a:0,ground:true})
     current.el=current.target[1]=.185
     const sit=()=>{
       if($('loading'))requestAnimationFrame(sit)
       else if(current?.aircraft===craft&&journey.state===current)api.pilotView()
     }
     requestAnimationFrame(sit)
   }else if(inspect==='corridor')spawn('j35',null,{x:0,z:-3960,a:-Math.PI/2,y:2920,ground:false})
   else spawn(can?p.id:'chopper',null,can?p:null)
 }
 const scenarios={volcano:'caldera',tornado:'meadow',townVortex:'harbor',townWave:'harbor',blizzard:'meadow',lightning:'meadow',earthquake:'harbor',typhoon:'lagoon',tsunami:'lagoon',fire:'harbor',flood:'harbor'}
 const layers=['cities','peaks','nature','roads','links','all']
 const tools=['wardrobe','brand','ride','glide','movie','studio','graphics','weather','tour']
 const canOpenCenter=()=>!current.arrivalShot&&!station.active&&!pending&&!phone.open&&!current.world.practice&&!journey.inRecovery&&!document.body.matches('.studio,.working,.warming,.inSettings')
 function moveTo(place,id=place==='lagoon'?'speedboat':'chopper'){
   const [x,z,a]=visits.get(place)
   resetRoute();spawn(id,null,{x,z,a})
 }
 function blockPlay(key){
   if(['skipApproach','quickArrive','deplane','stop','notes','incident','phone','valet','story','atlas','island','brand','graphics','weather','studio','wardrobe'].includes(key)
     ||layers.includes(key)||key.startsWith('hazard/'))return ''
   if(['civil','tour','depot'].includes(key)||key.startsWith('model/'))return ''
   return travelBlock()
 }
 async function play(key,level){
   const [kind,id]=key.split('/')
   if(tools.includes(key))return $(key).click()
   if(key==='skipApproach'||key==='quickArrive'||key==='deplane')return $(key).click()
   if(key==='notes'){
     const before=api.paused()
     api.pause(true)
     $('releaseNotes').addEventListener('close',()=>api.pause(before),{once:true})
     return $('aboutNotes').click()
   }
   if(journey.state!==current)home()
   if(key==='stop'){hazards.off();return}
   if(key==='incident'||kind==='hazard')return hazards.open(id)
   if(scenarios[key]){
     moveTo(scenarios[key]);hazards.start(key==='townVortex'?'tornado':key==='townWave'?'tsunami':key,level)
     api.toast('事件已启动 · 点预警条可调整或结束',2500)
     return
   }
   if(key==='civil'||kind==='model')return journey.openCivil(id)
   if(key==='flight')return airline.quick()
   if(key==='runway')return controller.launchCivil('C919')
   if(key==='depot'||kind==='unit')return depot.show(id)
   if(kind==='craft')return journey.openCraft(id)
   if(key==='caldera'){moveTo('caldera');return}
   if(key==='terminal'){moveTo('checkin');atTerminal('island');return}
   if(key==='story')return open('stories')
   if(key==='atlas')return $('atlasQuick').click()
   if(key==='island'){open();highMap.toggle(false);updateMap();return}
   if(layers.includes(key)){open();highMap.toggle(true,key);return}
   if(kind==='city'){
     const before=api.paused(),city=cityById(id)
     api.pause(true);api.toast('正在前往'+city.name)
     try{
       await goHigh(cityStart(city,'drive','roadster'),null,'scheduled')
       hazards.off();api.outside()
     }finally{api.pause(before)}
     return
   }
   if(key==='phone'||key==='valet')return phone.show(key)
   if(key==='swim'||key==='sub'){
     moveTo('lagoon',key==='sub'?'sub':'speedboat')
     if(key==='swim')street.key('KeyQ')
     return
   }
   if(['rocket','rover','starship'].includes(key))return beginTrip(key)
   if(key==='shop'||key==='street'){
     moveTo(key);street.key('KeyQ');return
   }
   if(kind==='arm'||['arsenal','practice','sword','bow'].includes(key)){
     const w=current.world
     if(w.swimming||w.airborne||w.bodyImpact||w.stun||current.navigator||!w.foot&&(current.region!=='mesa'||Math.abs(current.speed)>1.5))moveTo('harbor')
     else if(hazards.active())hazards.off()
     if(kind==='arm'||key==='arsenal'){
       if(!current.world.foot)street.key('KeyQ')
       if(!current.world.foot){moveTo('harbor');street.key('KeyQ')}
       return street.openArsenal(id)
     }
     return street.practice(current,{sword:'jian',bow:'longbow',practice:'M4'}[key])
   }
 }
 const openCenter=installCenter({api,journey,canOpen:canOpenCenter,block:blockPlay,execute:play,active:hazards.active,models,
   scheduled:()=>!!current.serviceGoal})
 if(params.has('hub')&&!pending){
   const show=()=>{if($('loading'))requestAnimationFrame(show);else openCenter(params.get('hub'))}
   requestAnimationFrame(show)
 }
 if(inspect==='swim'&&params.get('entry')==='water'&&!params.has('hub')&&!params.has('map')){
   const enter=()=>{
     if($('loading'))requestAnimationFrame(enter)
     else if(current?.world?.tender==null&&current?.id==='speedboat'&&!current.world.foot)street.key('KeyQ')
   }
   requestAnimationFrame(enter)
 }
 if(inspect==='landing'&&!params.has('hub')){
   const start=()=>{if($('loading'))requestAnimationFrame(start)
     else airline.previewLanding(params.get('to'),params.get('aircraft')?.toUpperCase(),params.get('role'))}
   requestAnimationFrame(start)
 }
 if(inspect==='practice'){
   const start=()=>{if($('loading'))requestAnimationFrame(start);else street.practice(current,params.get('weapon'))}
   requestAnimationFrame(start)
 }
 if(inspect==='checkin'||(cityPin&&params.get('mode')==='terminal')){
   const enter=()=>{if($('loading'))requestAnimationFrame(enter);else atTerminal(cityPin?.id||'island')}
   requestAnimationFrame(enter)
 }
 if(inspect==='armory'||inspect==='drill'){
   const launch=()=>{
     if($('loading'))return requestAnimationFrame(launch)
     const code=params.get('unit')||'99a'
     if(inspect==='armory')depot.show(code)
     else deploy(unitByCode(code)||unitByCode('99a'),'practice',0)
   }
   requestAnimationFrame(launch)
 }
 if(visit&&params.get('map')==='full'){
   const view=()=>{
     if($('loading'))requestAnimationFrame(view)
     else $('atlasQuick').click()
   }
   requestAnimationFrame(view)
 }
 if(pending){
   const restore=()=>{if($('loading'))requestAnimationFrame(restore);else arrest(true)}
   requestAnimationFrame(restore)
 }
 if(visit&&current.region==='alps'){
   const to=new URLSearchParams(location.search).get('to')
   const site=regions.find(s=>s.id===to)||cityById(to)
   if(site){
     current.navigator=site;high.target=site;goal=null
     navigate(current,false)
   }
 }
 if(visit&&new URLSearchParams(location.search).get('view')==='portrait'){
   journey.gaze();current.approach=1
 }
 return controller
}
