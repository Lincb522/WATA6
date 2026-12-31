import {createTaxi} from './arrivalTaxi.js'
import {createDirector,boardingEnd} from './arrivalDirector.js'
import {newLeg} from './flightLog.js'
import {captainPhase} from './flightDirector.js'
import {flightStyle} from './airlineStyle.js'
import {departureAirport,departureBlocked,canApproach,approachDistance,setApproach,flightReward} from './airlineShortcuts.js'
import {schedule,airport,airports,point,models,plane,dispatch,manifest} from './airlinePlan.js'
import {flightControls} from '../airControl.js'
const {min,max,atan2,sin,cos,round}=Math
let context
// Share the game's audio context, volume and mute state. The desk speaker
// is only initialized after a player has actually used the desk.
async function signal(api,gate=false){
 const bus=api.sound?.()
 if(!bus)return
 try{
   const {Context,Oscillator,Gain}=await import('tone')
   if(!context||context.rawContext!==bus.ctx)context=new Context({context:bus.ctx,clockSource:'offline',lookAhead:0})
   const t=bus.ctx.currentTime+.025
   const level=new Gain({context,gain:0})
   level.connect(bus.bus)
   const beep=new Oscillator({context,type:'sine',frequency:gate?810:1120}).connect(level)
   level.gain.setValueAtTime(0,t).linearRampToValueAtTime(.085,t+.009).exponentialRampToValueAtTime(.0001,t+.29)
   beep.start(t).stop(t+.33)
   setTimeout(()=>{beep.dispose();level.dispose()},780)
 }catch(e){console.warn('值机提示音',e.message)}
}
export function createAirline({api,high,eco,start,arrive,current,available,rebase}){
 flightStyle()
 const transfer=document.createElement('dialog')
 transfer.id='airTransfer';transfer.ariaLive='polite';transfer.oncancel=e=>e.preventDefault()
 const dialog=document.createElement('dialog'),hud=document.createElement('aside')
 dialog.id='flightBoard';dialog.ariaLabel='航班值机'
 hud.id='airService';hud.hidden=true
 dialog.innerHTML=`<header><i>✈</i><b></b><label hidden>出发机场<select id="quickOrigin"></select></label><small>国内出发　/　DEPARTURES</small><button aria-label="关闭航班表">×</button></header>
 <main><section><div class="boardRow"><span>出发</span><span>航班</span><span>目的地</span><span>登机口</span></div><div id="airRows"></div></section>
 <article><small>WATA AIR　 /　 奶蛙航空</small><h2></h2><p></p>
 <label>执飞机型<select id="airTypes"></select></label><div class="planeSpec"></div>
 <label>航班身份<select id="airDuty"><option value="pilot" selected>机长 · 亲自执飞</option><option value="crew">机长 · 机组辅助</option><option value="passenger">乘客 · 靠窗座位</option></select></label><div id="dutyText"></div>
 <footer></footer><div class="airActions"><button id="bookFlight"></button><button id="quickBoard">快速登机 →</button></div></article></main>`
 hud.innerHTML='<span></span><button id="timeRate"></button><button id="takeFlight">接管</button><button id="deplane">下客结算</button><button id="cabinView">舷窗</button><button id="skipApproach">跳至进近</button><button id="quickArrive">快速降落</button>'
 document.body.append(dialog,hud,transfer)
 const $=s=>dialog.querySelector(s),rows=$('#airRows'),types=$('#airTypes'),duty=$('#airDuty'),book=$('#bookFlight')
 const film=createDirector(api,hud)
 const origin=$('#quickOrigin'),fast=$('#quickBoard'),skip=hud.querySelector('#skipApproach'),direct=hud.querySelector('#quickArrive')
 for(const port of airports)origin.append(new Option(port.iata+'　'+port.name,port.id))
 skip.title='直接进入目的地跑道最后进近段 · 跳段不结算报酬'
 direct.title='跳过巡航，由机组进近、着陆和滑行至机位 · 跳段不结算报酬'
 const rate=hud.children[1],take=hud.children[2],end=hud.children[3]
 const view=hud.children[4],rates=[1,4,15,60,240]
 view.onclick=()=>{
   if(!run||working)return
   const d=run.d
   api.outside();d.windowSide=d.windowSide===-1?1:d.windowSide?0:-1
   view.textContent=d.windowSide===-1?'右舷':d.windowSide?'外景':'舷窗'
 }
 let ticket,run,row,initial,proposed,working=false,owner,preferred
 for(const family of new Set(models.map(m=>m.make))){
   const g=document.createElement('optgroup');g.label=family
   for(const m of models.filter(m=>m.make===family))g.append(new Option(m.name+'  ·  '+m.seats+' 座',m.code))
   types.append(g)
 }
 function refresh(){
   const m=plane(types.value)
   proposed=manifest(row,m)
   const {destination,code,passengers,minutes,wage,gate,meters}=proposed
   const port=airport(row.id)
   $('h2').textContent=destination+'  '+port.iata
   $('h2').title=port.survey?port.survey.icao+'　参考坐标 '+port.survey.lat.toFixed(3)+'°N '+port.survey.lon.toFixed(3)+'°E　海拔 '+port.survey.elevation+' m':'群岛航线'
   $('p').textContent=code+'  /  '+gate+'　'+(meters/1000).toFixed(1)+' km　约 '+minutes+' 分'
   $('.planeSpec').textContent=m.code+'　翼展 '+m.span+' m　抬轮 '+round(m.vRotate*1.94384)+' kt'
   const passenger=duty.value==='passenger',pilot=duty.value==='pilot'
   if(pilot)proposed.wage=Math.ceil(wage*1.5)
   $('#dutyText').textContent=passenger?'可切换舷窗或外景。「快速降落」从最后进近开始，带你滑行至机位。':(pilot?'手动起降，停稳后结算。':'机组执飞，随时接管。')+'跳至进近或快速降落不计报酬。'
   $('footer').textContent=passengers+' 位旅客　·　'+(passenger?'座位 12A':'报酬 $'+proposed.wage)
   fast.disabled=book.disabled=meters>m.range*1000
   fast.textContent=fast.disabled?book.hidden?'超出航程，请换机型':'快速登机':'快速登机 →'
   book.textContent=book.disabled?'超出机型航程，请换机型':passenger?'确认值机　→':'接受执飞任务　→'
 }
 function routes(id,destination){
   const port=airport(id)
   $('header b').textContent=port.iata+'　'+port.name
   rows.replaceChildren()
   const list=schedule(id)
   for(const r of list){
     const item=document.createElement('button');item.className='boardRow';item.dataset.destination=r.id
     item.innerHTML='<time>'+r.departure+'</time><strong>'+r.code+'</strong><b>'+r.destination+'</b><span>'+r.gate+'</span>'
     item.onclick=()=>{
       rows.querySelector('.selected')?.classList.remove('selected')
       item.classList.add('selected');row=r
       types.value=preferred||(ticket?.code===r.code?ticket.variant:r.model)
       refresh()
     }
     rows.append(item)
   }
   rows.children[max(0,list.findIndex(r=>destination?r.id===destination:r.code===ticket?.code))].click()
   rows.scrollTop=0
 }
 function open(id,options=null){
   if(dialog.open||working||run||!airport(id))return false
   document.exitPointerLock?.()
   owner=current()
   api.gesture();api.clear();initial=api.paused();api.pause(true)
   origin.value=id;origin.parentElement.hidden=!options
   $('header b').hidden=book.hidden=!!options
   preferred=plane(options?.aircraft)?.code
   if(options)duty.value=['pilot','crew','passenger'].includes(options.role)?options.role:'crew'
   routes(id,options?.destination)
   dialog.showModal()
   rows.querySelector('.selected').scrollIntoView({block:'nearest'})
   return true
 }
 function quick(options={}){
   const d=current(),blocked=departureBlocked(d)
   if(blocked||!available()){
     api.toast(blocked||'请先结束当前任务，再打开快捷航班')
     return false
   }
   // The previous boarding pass stays valid if this modal is dismissed.
   const from=airport(options.origin)?.id||ticket?.origin||departureAirport(d.world,high)
   return open(from,{role:ticket?.role,...options})
 }
 origin.onchange=()=>routes(origin.value)
 types.onchange=()=>{preferred=types.value;refresh()}
 duty.onchange=refresh
 $('header button').onclick=()=>dialog.close()
 dialog.onclose=()=>{if(!dialog.open){owner=null;api.clear();api.pause(initial)}}
 dialog.oncancel=e=>{if(working)e.preventDefault()}
 const selection=()=>({...proposed,role:duty.value,auto:duty.value!=='pilot'})
 async function during(label,task){
   if(working)return
   const wasPaused=api.paused()
   working=true;api.clear();api.pause(true)
   try{
     transfer.textContent=label;transfer.showModal()
     await task()
   }
   catch(e){api.toast('场景尚未就绪，请再试一次');console.warn(e)}
   finally{
     working=false;transfer.close();api.clear()
     api.pause(dialog.open||(wasPaused&&!run))
   }
 }
 // The isolated landing preview uses the same range checks and manifests
 // as the airport board, and can never award a full-flight payment.
 async function previewLanding(destination,code,role){
   const to=airport(destination)?.id||'shanghai',from=to==='island'?'shanghai':'island'
   if(!quick({origin:from,destination:to,aircraft:plane(code)?.code||'C919',role:role==='passenger'?role:'crew'}))return
   if(fast.disabled){api.toast('超出机型航程，请选择其他机型');return}
   await fast.onclick()
   if(run)return jump(true)
 }
 fast.onclick=()=>{
   if(fast.disabled||!dialog.open||working||run||owner!==current())return
   if(book.hidden&&!available())return api.toast('请先结束当前任务，再打开快捷航班')
   const t=selection()
   return during('正在准备 '+t.code+' · '+t.variant,async()=>{
     if(book.hidden&&t.origin!=='island'){
       const port=airport(t.origin),draft=await high.prepare(point(port,port.spawn),true,true)
       if(!draft||!dialog.open||current()!==owner||!available())throw Error('departure cancelled')
       draft.commit()
     }
     high.trip=high.streetGoal=null
     api.outside()
     board(t)
     initial=false;dialog.close()
   })
 }
 book.onclick=()=>{
   if(working||book.hidden||book.disabled||!dialog.open)return
   ticket=selection()
   signal(api);dialog.close()
   api.toast(ticket.gate+' 登机口 · 请携带登机牌通过安检')
 }
 window.addEventListener('keydown',e=>{
   if(working){e.stopImmediatePropagation();e.preventDefault();return}
   if(dialog.open){e.stopImmediatePropagation();if(e.code==='Escape')dialog.close()}
   else if(run?.d.arrivalShot){
     e.stopImmediatePropagation()
     if(e.code==='Tab'||(e.target?.closest?.('#airService button')&&['Enter','Space'].includes(e.code)))return
     e.preventDefault()
     if(!e.repeat&&e.code==='Space'&&run.d.unloading)end.click()
   }
 },true)
 for(const el of [hud,dialog])for(const ev of ['pointerdown','pointerup','wheel','touchstart'])el.addEventListener(ev,e=>e.stopPropagation())
 function display(phase){
   const {d,t,index}=run
   const passenger=t.role==='passenger'
   const text=t.code+'　'+t.variant+' · '+(passenger?'12A':'机长 · 载客 '+t.passengers+' 人')+'　'+phase
   if(hud.firstChild.textContent!==text)hud.firstChild.textContent=text
   const filming=!!d.arrivalShot
   rate.hidden=!d.crew||d.unloading
   take.hidden=passenger||rate.hidden||!!run.taxi||!!d.landingState?.main
   view.hidden=!passenger||d.unloading||!!run.taxi
   if(!view.hidden)view.textContent=d.windowSide===-1?'右舷':d.windowSide?'外景':'舷窗'
   skip.hidden=filming||!canApproach(run)
   direct.hidden=filming||d.unloading||run.landOK
   end.textContent=run.retry?'重新进入航站楼':'跳过动画'
   hud.dataset.phase=phase
   end.hidden=!d.unloading
   const rateLabel=filming?(run.realTime?'加速播放':'原速播放'):'×'+rates[index]
   if(rate.textContent!==rateLabel)rate.textContent=rateLabel
   rate.title=filming?'切换原速与加速，接地时自动放慢':'机组最高倍速，进近及滑跑自动限速'
 }
 function board(t=ticket){
   if(!t||run)return
   const plan=dispatch(t)
   const d=start(plan.from,{...plan.m,passengers:t.passengers})
   ticket=null
   d.serviceGoal={...point(plan.to),id:'wa-'+t.id,name:t.destination,service:true}
   // Register the original takeoff position before a player can skip on frame one.
   high.flight=newLeg(high.pos(d.world),plan.from.name,d.serviceGoal)
   d.crew=t.auto;d.serviceLeg={s:0,length:plan.length,rate:1}
   d.world.started=true
   run={t,d,plan,index:1,airborne:false,landOK:false,previousGround:true}
   flightControls(d)
   if(t.role==='passenger'){d.windowSide=-1;view.textContent='右舷';api.outside()}
   if(t.role==='pilot')api.pilotView()
   hud.dataset.role=t.role;hud.dataset.destination=t.id;hud.dataset.skipped='false'
   d.passenger=t.role==='passenger'
   hud.hidden=false;display(t.auto?'机组准备':'手动驾驶')
   api.clear();signal(api,true)
   api.toast(t.model+'　'+t.passengers+' 位旅客已登机')
 }
 rate.onclick=()=>{
   if(!run||working||!run.d.crew||run.d.unloading)return
   if(run.d.arrivalShot)run.realTime=!run.realTime
   else {run.index=(run.index+1)%rates.length;run.realTime=run.index===0}
   display(run.phase||'机组执飞')
 }
 take.onclick=()=>{
   if(!run||working||!run.d.crew||run.t.role==='passenger'||run.taxi||run.d.landingState?.main)return
   const d=run.d
   film.hide(d)
   d.crew=false;d.serviceLeg=null;d.foil.power=d.throttle
   d.landingState=null
   d.foil.gearMode=-1
   if(run.phase==='最后进近'||run.phase==='拉平'){
     d.foil.gearMode=1;d.foil.device=1;d.foil.setting=2
     d.foil.power=Math.min(.95,.68*d.speed/(d.foil.type.cruise*.877))
   }
   api.clear()
   api.pilotView();display('手动驾驶');api.toast('已交接操纵权 · 请按航向飞往'+run.t.destination)
 }
 skip.onclick=()=>jump(false)
 direct.onclick=()=>jump(true)
 function jump(automatic){
   if(!run||working||current()!==run.d||run.d.arrivalShot||run.d.unloading||run.landOK)return
   if(!automatic&&!canApproach(run))return
   const {plan,d}=run
   if(automatic&&d.crew&&d.serviceLeg.s>=approachDistance(plan,true))return
   api.gesture()
   return during('正在接入 '+plan.to.name+' · 最后进近',async()=>{
     if(plan.to.id==='island')high.reset()
     else{
       const draft=await high.prepare(plan.evaluate(approachDistance(plan,automatic)),true,true)
       if(!draft||current()!==d||run?.d!==d)throw Error('approach cancelled')
       draft.commit()
     }
     high.trip=high.streetGoal=high.target=null
     setApproach(run,high,rebase,automatic)
     run.quick=automatic;run.realTime=false
     hud.dataset.skipped='true';display(run.phase)
     if(!automatic)api.toast(plan.to.name+' · '+(d.crew?'机组着陆中':'已放轮，请手动着陆')+(d.passenger?'':' · 本次不计报酬'))
   })
 }
 function finish(){
   const flight=run
   if(!flight||working||current()!==flight.d||!flight.taxi?.done||!flight.d.unloading)return
   const {t,d}=flight
   return during('正在抵达 '+t.destination+' · 航站楼',async()=>{
     await arrive(t.id)
     if(run!==flight)return
     film.hide(d)
     api.outside()
     const payment=flightReward(flight,false,eco)
     d.crew=false;run=null;hud.hidden=true
     signal(api,true)
     api.toast(t.destination+(payment?'　'+t.passengers+' 人已下机　+$'+payment:'　已到达 · 欢迎下次乘机'),3600)
   }).then(()=>{
     if(run===flight){
       run.retry=true
       d.arrival.t=14.5
       display('已停靠');film.draw(run)
     }
   })
 }
 end.onclick=finish
 function startTaxi(){
   const {d,plan}=run
   d.crew=true;d.unloading=false;d.windowSide=0;d.navigator=d.airReturn=null
   d.foil.gear=d.foil.gearMode=1
   d.serviceLeg??={s:plan.rolloutEnd}
   d.serviceLeg.s=plan.rolloutEnd
   if(d.landingState)Object.assign(d.landingState,{spoiler:0,reverse:0})
   run.taxi=createTaxi(d,high,plan.to)
   d.serviceLeg.length=plan.rolloutEnd+run.taxi.length
   d.arrivalShot={part:'taxi',progress:0}
   film.show(run)
   display('脱离跑道')
 }
 function groundLeg(dt){
   const {taxi,d,plan}=run
   if(!taxi.done){
     const leg=d.serviceLeg
     const rate=run.realTime?1:taxi.remaining<16?3:taxi.turning?6:min(28,14*max(1,taxi.duration/160))
     run.surfaceRate=(run.surfaceRate||5)+(rate-(run.surfaceRate||5))*(1-Math.exp(-dt*6))
     leg.rate=run.realTime?1:run.surfaceRate
     const done=taxi.step(dt*leg.rate)
     leg.s=plan.rolloutEnd+taxi.length-taxi.remaining
     d.arrivalShot.progress=taxi.progress
     if(!done)return taxi.phase
     d.unloading=true;leg.rate=1;leg.s=leg.length
     d.arrival=d.arrivalShot={part:'gate',t:0,role:d.passenger?'passenger':'pilot'}
     display('停稳靠位')
     signal(api,true)
   }
   if(run.retry)return '已停靠'
   const t=d.arrival.t=min(boardingEnd,d.arrival.t+dt)
   if(t>=boardingEnd)finish()
   return t<.72?'停稳靠位':t<2.55?'客梯对接':t<3.9?'开启舱门':t<11.48?'旅客下机':'航班完成'
 }
 function crewLeg(dt){
   const {d,plan}=run,w=d.world
   const leg=d.serviceLeg,f=flightControls(d),s=leg.s,last=plan.evaluate(s)
   const left=plan.landing-s,at=approachDistance(plan,true)
   const cap=min(s<plan.liftoff+1000||left<2400?16:s<9000||left<12000?42:240,750/max(1,dt*last.target))
   leg.rate=min(cap,rates[run.index])
   if(s>=at-.001&&last.landingState){
     const t=last.landingState.rollTime
     if(!d.arrivalShot){
       d.arrivalShot={part:'final',roll:t}
       film.show(run);display(last.phase)
     }
     // Keep the flare and both gear contacts legible even at high cruise rates.
     const fast=t< -5?min(5,max(1.45,1050/(plan.landingProfile.vRef*6))):t<3?1:t<7?1.55:7
     leg.rate=run.realTime?1:fast
   }
   const next=plan.advance(s,dt*leg.rate,last.target)
   leg.s=min(plan.rolloutEnd,s<at-.001?min(at,next):next)
   const p=plan.evaluate(leg.s),[x,z]=high.local(p),a=p.landingState
   const floor=high.ground(x,z),height=max(floor,p.alt)+w.clearance+.09+(p.altOffset||0)
   const turn=atan2(sin(p.yaw-w.a),cos(p.yaw-w.a))
   d.accel=(p.target-d.speed)/max(.01,dt*leg.rate)
   d.vertical=a?.vertical??(p.ground?0:(height-w.y)/max(.01,dt*leg.rate))
   d.speed=p.target;d.travel+=leg.s-s
   Object.assign(w,{x,z,a:p.yaw,course:p.yaw,y:height,ground:p.ground,floor,aglBase:floor})
   d.alt=height-53;d.throttle=a?.power??(p.phase==='下降'?.23:p.phase==='巡航'?.66:leg.s<plan.liftoff?1:.74)
   d.rpm=.15+d.throttle*.8
   d.landingState=a
   d.brake=a?.brake||0;f.drag=a?.spoiler||0
   f.gear=p.gear;f.pitch=p.pitch;f.spool=f.power=d.throttle;f.flaps=a?.flaps??(p.gear*(left<3000?.86:.35))
   f.bank+=(max(-.44,min(.44,-turn*26/max(.15,leg.rate)))-f.bank)*(1-Math.exp(-dt*4.2))
   d.bank=f.bank;d.climb=p.pitch
   if(a){
     if(d.arrivalShot)d.arrivalShot.roll=a.rollTime
     f.flightPath=Math.atan2(d.vertical,max(1,d.speed));f.setting=2;f.device=1
     if(a.main){run.landOK=true;w.landed=true}
   }
   if(leg.s>=plan.rolloutEnd){startTaxi();return '脱离跑道'}
   return p.phase
 }
 function step(d,dt,inputs,paused){
   if(!run||working)return
   if(d!==run.d){film.hide(run.d);hud.hidden=true;run=null;return}
   if(paused)return
   const w=d.world
   if(w.foot){film.hide(d);d.crew=false;d.serviceGoal=null;run=null;hud.hidden=true;api.toast('已退出客运任务');return}
   if(!w.ground)run.airborne=true
   if(d.passenger||d.arrivalShot){d.navigator=null;d.airReturn=null}
   if(d.crew&&(d.navigator||d.airReturn))take.onclick()
   let phase
   if(run.taxi)phase=groundLeg(dt)
   else if(d.crew)phase=crewLeg(dt)
   else{
     phase=captainPhase(run,high)
     // In manual flight the rigid body owns the pose and velocity. Only
     // emit tyre and wheel cues after a valid runway contact.
     if(run.landOK){
       const a=d.landingState??={main:true,nose:false,rollTime:0,sinkRate:run.sinkRate}
       a.rollTime+=dt
       a.nose ||= d.foil.pitch<.005||a.rollTime>=run.plan.landingProfile.noseTime
       a.spoiler=d.foil.drag
     }else{
       run.sinkRate=max(0,-d.vertical)
       d.landingState=null
     }
     if(d.unloading){
       startTaxi();phase='脱离跑道'
     }
   }
   run.previousGround=w.ground
   if(phase!==run.phase||(!skip.hidden&&!canApproach(run))){run.phase=phase;display(phase)}
   film.draw(run)
 }
 return {open,quick,board,previewLanding,ticket:()=>ticket,step}
}
