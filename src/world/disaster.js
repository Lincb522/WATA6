import {physicalProfile} from '../dynamics.js'
import {vent} from '../caldera.js'
import {impactAt} from '../impactField.js'
import {locate,evolve,groundIds,stormIds,waterMotion,hazardWater,seaLevel} from '../hazardMath.js'
import {createDeposits,illuminateImpact} from '../incidentField.js'
import {stormArt} from '../stormArt.js'
import {hazardArt} from '../hazardArt.js'
import {responseArt} from '../responseArt.js'
import {hazardPanel} from './hazardPanel.js'
import {lookup,cascades} from './hazardCatalog.js'
import {localScenario,initScenario} from './hazardResponse.js'
const {sin,cos,min,max,hypot,abs}=Math
const clamp=x=>max(0,min(1,x))
const funnels=new Set(['tornado','dustdevil','waterspout'])
const damage=new Set(['avalanche','mudslide','rockfall','landslide','industrial','earthquake','volcano','fire','wildfire','meteor','sinkhole','hail','rubble','plume','seaice'])
const weak=new Set(['uv','heat','drought','cold','acid','gas','pyroclastic'])
const dark=new Set(['radio','geomagnetic','solar','outage','records'])
const frozen=new Set(['icestorm','blizzard','frost'])
const cloud=new Set(['sandstorm','ashfall','wildfire','volcano','blizzard','fog','avalanche','plume','swarm'])
const rain=new Set(['typhoon','hurricane','cyclone','tornado','waterspout','flood','flashflood','cloudburst','hail','surge','squall','lightning','icestorm'])
const key='wata6.emergencies.1'
function preferences(){
 const o={level:3,auto:false,chain:true,damage:true}
 try{
   const v=JSON.parse(localStorage.getItem(key))
   if(Number.isInteger(v?.level)&&v.level>=1&&v.level<=5)o.level=v.level
   for(const k of ['auto','chain','damage'])if(typeof v?.[k]==='boolean')o[k]=v[k]
 }catch{}
 return o
}
export function secondary(e,ground){
 if(e.key==='earthquake'){
   if(e.level<3)return null
   const coast=[0,1,2,3,4,5,6,7].some(i=>ground(e.originX+350*cos(i*.7854),e.originZ+350*sin(i*.7854))<seaLevel)
   if(coast)return 'tsunami'
   return abs(ground(e.originX+47,e.originZ)-ground(e.originX-47,e.originZ))>8?'landslide':'rupture'
 }
 return cascades[e.key]||null
}
export function hazardClimate(w,e){
 const id=e.id
 const k=max(e.exposure,funnels.has(id)?e.power*.64*e.aloft*clamp((4-e.distance/e.radius)*.59):0)
 if(e.wash&&e.power>0){
   const level=e.waterLevel-max(seaLevel,e.ground(e.px,e.pz))
   w.wet=max(w.wet||0,clamp(level+.12)*e.power)
   // Interior water has its own optical surface. Avoid a duplicate wet
   // road mirror above the flood.
   w.flooded=level>.16
 }
 if(!k)return
 const wet=rain.has(id),dust=cloud.has(id)
 if(wet){w.rain=max(w.rain,k);w.wet=max(w.wet,k)}
 if(wet&&id!=='flood'&&id!=='icestorm'){
   w.storm=max(w.storm,k)
   w.flash=max(w.flash,k*(e.flash||0)*.83)
 }
 if(wet||dust||id==='frost')w.cover=max(w.cover,k)
 if(dust||wet)w.fog=max(w.fog,k*(id==='volcano'?.28:dust?.92:.34))
 if(id==='heat'||id==='wind'){
   w.fog=max(w.fog,k*.16)
   if(id==='heat'){w.rain*=1-k;w.wet*=1-k;w.cover*=1-k;w.dusk=max(w.dusk,k*.42)}
 }
 if(id==='aurora'||id==='streak')w.night=max(w.night,e.power*.94)
 if(e.effect==='blackout'){
   w.night=max(w.night,k*.97)
   w.outage=k>.19
 }
 w.wind=max(w.wind,clamp(hypot(e.windX,e.windZ)/31))
 w.emergency=k*(e.system?.65:1)
}
export function hazardLoad(e,d){
 const w=d.world,k=e.exposure,air=d.region==='alps'&&!w.ground,sea=d.region==='reef'&&!w.foot
 const float=sea?clamp(1-(d.depth||0)/23):0
 const water=e.wash?waterMotion(e,w.x,w.z,w.a):null
 const surface=sea&&water?seaLevel+float*(water.y-seaLevel):seaLevel
 const depth=water&&!sea&&!air?max(0,water.y-w.y):0
 const direct=e.contact??k
 const amp=e.id==='earthquake'?direct*(.72+.28*sin(e.t*12)):e.id==='meteor'?direct*clamp(1-abs(e.phase-.204)*14):
   e.effect==='industrial'?clamp(1-(e.t%5.49)*3)*direct*.71:direct*(e.wash?.13:funnels.has(e.id)?.35:0)
 const gust=hypot(e.windX,e.windZ)
 const mass=d.unit?.mass||d.p?.mass||(d.id==='bike'?100:d.id==='chopper'?290:1470)
 const windDrag=clamp((gust-7)/56)
 const f=air?.75:sea?.113*float:w.foot?.024+.099*windDrag:.003+min(.088,17/max(80,mass))*windDrag
 const push=e.wash&&!air?clamp(sea?(abs(water.pitch)*2+abs(water.y+10)*.04)*float:depth*.68)*3:0
 const debris=['mudslide','landslide','rockfall','avalanche'].includes(e.id)
 const slide=debris?direct*min(8,e.speed)*.82:0
 // Retreating flow pulls back toward the sea between fronts.
 const wavePhase=((w.x-e.x)*e.dx+(w.z-e.z)*e.dz+116+17600)%176-90
 const tide=e.id==='tsunami'?Math.tanh(wavePhase/12):1
 const impulse=e.id==='meteor'?amp*6:e.id==='industrial'?amp*3.8:0
 const shove=push*tide+slide
 const x=e.windX*f+e.dx*shove+(w.x-e.x)/max(1,e.distance)*impulse
 const z=e.windZ*f+e.dz*shove+(w.z-e.z)/max(1,e.distance)*impulse
 const disruption=dark.has(e.effect)&&k>.2&&sin(e.t*.91)>.015
 const shop=(['recall','supply','blackout','drinking','outage'].includes(e.effect)&&k>.19)
 const funnel=funnels.has(e.id)?e.power*clamp((4-e.distance/e.radius)*.59):0
 const ice=frozen.has(e.id)?k:e.id==='spill'?k*.8:e.id==='ashfall'?k*.49:e.id==='cloudburst'?k*.24:0
 const drag=clamp(depth*.54)*1.72+(debris||e.id==='rubble'||e.id==='sinkhole'?direct*2.61:sea&&['seaice','flotsam','spill'].includes(e.id)?k*.71:0)
 const burst=e.effect==='downburst'?-19*direct:0
 const turbulence=air?burst+k*(sin(e.t*4.31)+cos(e.t*2.13))*gust*.14:0
 return {x,z,depth,water,surface,float,amp,drag,ice,turbulence,disruption,shop,funnel}
}
export function snapshot(h,w,level,ground){
 const e=locate(initScenario(h,level),w,w.a,ground)
 return evolve(e,w,e.duration*(e.id==='meteor'?.209:e.id==='earthquake'?.2:e.id==='tsunami'?.183:.37))
}
function alertAudio(api,e){
 const audio=api.sound?.()
 if(!audio||audio.ctx.state!=='running')return
 const {ctx,bus}=audio,t=ctx.currentTime
 // Non-musical scene effects, mixed into the existing game effects bus.
 const quake=e.id==='earthquake'||e.id==='meteor'||e.id==='industrial'
 const span=quake?2.1:.62
 const buffer=ctx.createBuffer(1,Math.ceil(span*ctx.sampleRate),ctx.sampleRate)
 const noise=buffer.getChannelData(0)
 for(let i=0;i<noise.length;i++)noise[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/noise.length)**.65
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
 src.buffer=buffer;filter.type=quake?'lowpass':'bandpass'
 filter.frequency.value=quake?132:1240;filter.frequency.exponentialRampToValueAtTime(quake?58:516,t+span)
 gain.gain.value=quake?.31:.067
 src.connect(filter).connect(gain).connect(bus);src.start()
 src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()}
}
export function createDisasters({parent,current,terrain,api,street,drive,journey,params,coast,caldera}){
 const ground=(x,z)=>terrain.groundAt(x,z)
 let event=null,pending=params.get('hazard'),storm,fire,other,display,cover,serial=0,cooldown=65
 const surface=document.querySelector('#screen canvas'),options=preferences()
 const panel=hazardPanel({api,current,journey,options,coast,run:start,stop:off,active:()=>event,send,
   save(){try{localStorage.setItem(key,JSON.stringify(options))}catch{}}})
 function off(){
   display?.clear();display=null;cover?.clear();other?.clear()
   if(event?.world)event.world.hazard=null
   event=null;panel.draw(null)
   document.body.classList.remove('signalLost')
   if(surface){delete surface.dataset.hazard;delete surface.dataset.hazardPhase;delete surface.dataset.impacts}
 }
 function start(id,level=options.level,chain=0){
   const h=lookup(id)
   if(!h)return
   if(h.effect==='volcano'){
     const w=current().world
     if((w.highland||w.inside||hypot(w.x-vent.x,w.z-vent.z)>450)&&!caldera?.())return
   }
   off()
   const d=current(),w=d.world
   if(!d.manual&&w.intro>0&&!w.foot){w.started=true;w.intro=0;d.view=1}
   const e=event=locate(initScenario(h,min(5,max(1,Math.round(level)||3)),{serial:++serial}),w,w.a,ground)
   Object.assign(e,{world:w,chain,lastDamage:-3,lastAlert:-2,lastHUD:-1})
   evolve(e,w,0)
   if(surface)surface.dataset.hazard=e.key
   panel.draw(e)
   alertAudio(api,e)
   if(chain)api.toast('次生事件 · '+h.name,2100)
 }
 function send(){
   if(!event||event.team)return
   event.team=event.service
   event.dispatch=event.age
 }
 function tick(d,dt){
   const w=d.world
   if(pending&&!document.getElementById('loading')){
     start(pending,Number(params.get('level'))||options.level);pending=null
   }
   if(!event){
     w.hazard=null
     if(options.auto&&!w.inside&&!(d.serviceGoal||d.passenger||d.navigator)&&(cooldown-=dt)<=0){
       start(localScenario(w,ground))
       cooldown=90+Math.random()*120
     }
     return
   }
   const e=event
   if(e.world!==w){e.world.hazard=null;e.world=w}
   evolve(e,w,e.age+dt)
   if(e.phase>=1){
     const next=options.chain&&e.chain<2&&!(e.aid===1&&e.service==='brigade')&&secondary(e,ground)
     off();cooldown=80+Math.random()*160
     if(next){
       start(next,max(1,e.level-1),e.chain+1)
       // The cascade occurs at the incident, not beside a player who fled.
       if(event){
         const at={x:e.x,z:e.z,y:e.y,a:Math.atan2(-e.dz,-e.dx)}
         locate(event,at,at.a,ground);evolve(event,w,0)
       }
     }
     else api.toast(e.source.name+' · 事件结束'+(e.aid===1?'　支援完成':''),1350)
     return
   }
   if(e.team){
     e.aid=clamp((e.age-e.dispatch)/(4+e.level*1.46))
     // A dispatched crew limits losses and restores services. Only a local
     // fire or support incident can be ended by the crew itself.
     if(e.aid===1&&(e.system||['fire','industrial','blackout'].includes(e.effect))){
       e.exposure*=.11
       e.power*=clamp(1-(e.age-e.dispatch-4-e.level*1.46)/6)
       if(e.power===0)e.age=e.duration
     }
   }
   const load=w.hazard=hazardLoad(e,d)
   Object.defineProperty(load,'event',{value:e})
   load.damageEnabled=options.damage
   const field=impactAt(e,w.x,w.y,w.z,e.pressure??={})
   // The same footprint derates gripping surfaces and systems. Remote
   // warnings and aid operations cannot kick over physical objects.
   if(!w.inside&&e.aloft>.05){
     load.drag+=field.slow*.74
     load.ice=max(load.ice,field.ice*.9)
     if(field.systems>.48)load.disruption=true
     if(d.region==='reef'&&field.wash&&!w.foot){
       const wave=load.float*min(1.1,28.7/Math.sqrt(max(40,d.unit?.mass||physicalProfile(d.id)?.[0]||1200)))
       load.x+=field.fx*wave;load.z+=field.fz*wave
     }
     if(options.damage&&!w.foot&&!d.crew){
       const rate=field.wear*.023+max(0,field.heat-.1)*.085+field.shock*.21+
         (field.wash&&d.region==='mesa'?min(1,field.depth)*.055:0)
       if(rate>0)d.damage=min(.94,(d.damage||0)+rate*e.aloft*dt*(1-e.aid*.74))
     }
   }
   const risk=(e.contact??e.exposure)*(1-e.aid*.69)
   const harm=damage.has(e.id)||weak.has(e.effect)||hypot(e.windX,e.windZ)>31||load.depth>.72
   if(e.age-e.lastAlert>=1){
     e.lastAlert=e.age
     e.panic=harm&&risk>.21||['crowd','crash','collapse'].includes(e.effect)&&risk>.32
     const loss=options.damage&&harm&&!w.inside&&!d.crew&&risk>.25&&e.age-e.lastDamage>=2
     if(loss){
       e.lastDamage=e.age
       if(!w.foot&&!weak.has(e.effect))d.damage=min(.94,(d.damage||0)+risk*.038)
     }
     if(e.panic||loss)street.danger(w,e,loss?Math.ceil(risk*11):0)
   }
   if(e.age-e.lastHUD>.126){
     e.lastHUD=e.age;panel.draw(e)
     document.body.classList.toggle('signalLost',load.disruption)
     if(surface){
       surface.dataset.hazardPhase=e.phase.toFixed(3)
       const wreck=(w.park||w).wreck
       surface.dataset.impacts=JSON.stringify({people:e.flyingPeople||0,traffic:e.flyingCars||0,
         loose:e.loose||0,broken:e.broken||0,barriers:e.siteImpacts||0,trees:e.felled||0,...e.ruins,
         bodyPeak:+(e.bodyPeak||0).toFixed(2),carPeak:+(e.carPeak||0).toFixed(2),drift:+(e.carDrift||0).toFixed(2),
         lifted:!!wreck,water:+field.depth.toFixed(2)})
     }
   }
 }
 function draw(e,cam,quality){
   const next=!e?null:stormIds.has(e.id)?storm??=stormArt(parent):groundIds.has(e.id)?fire??=hazardArt(parent):other??=responseArt(parent)
   if(display!==next){display?.clear();display=next}
   if(other&&next!==other)other.clear()
   if(next){
     e.quality=max(.2,min(1,quality))
     next.update(e,cam)
     if(e.team&&next!==other)(other??=responseArt(parent)).update(e,cam)
   }
 }
 function render(d,cam,weather,warm){
   const w=d?.world
   const e=warm?w?.hazardPreview:w&&!w.inside&&!journey.browsing?event:null
   if(!warm&&e?.wash&&drive){
     const wakes=e.wakes??=[]
     wakes.length=0
     const near=o=>o&&hypot(o.x-e.px,o.z-e.pz)<58
     const own=drive.playerVehicle()
     if(near(own))wakes.push(own)
     for(const o of drive.vehicles()){
       if(wakes.length>=12)break
       if(o.source?.displaced&&near(o))wakes.push(o)
     }
   }
   draw(e,cam,(weather.graphics?.particles??100)*.01)
   if(e){
     illuminateImpact(parent.userData.incidentLight,e)
     ;(cover??=createDeposits(parent)).update(e,warm)
   }else cover?.clear()
 }
 return {open:panel.open,active:()=>event,start,off,tick,render,weather:(w,d)=>{if(d.world===event?.world)hazardClimate(w,event)},
   waterLevel:(x,z)=>event?.wash?hazardWater(event,x,z):seaLevel,
   rebase(x,z){if(event){event.startX+=x;event.startZ+=z;event.originX+=x;event.originZ+=z;if(event.stroke!=null){event.boltX+=x;event.boltZ+=z}}},
   endWarm(){draw(null);cover?.dispose();cover=null;fire?.dispose();storm?.dispose();other?.dispose();other=storm=fire=null}}
}
