import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {createCombat} from './combat.js'
import {footPhysics,center,standing} from './footPhysics.js'
import {footCamera} from './footCamera.js'
import {gunByKey} from './armoryData.js'
import {rangeArt} from './practiceArt.js'
import {stageY,createTrial,lane,points,labels,goal} from './practiceGame.js'

const $=id=>document.getElementById(id)
const mark=(el,s)=>{if(el.textContent!==s)el.textContent=s}
const stopKeys=new Set(['KeyQ','KeyH','KeyF','KeyU','KeyY','Digit0','Digit9','Numpad0','Numpad9','Digit4','Enter','F2','KeyT','KeyV','Digit8','KeyI','KeyO'])
const ignored=()=>document.querySelector('dialog[open]')||document.body.matches('.phoneOpen,.inSettings,.working,.studio,.warming,.mapOpen,.chartOpen,.movie')
const accuracy=s=>s.shots?Math.round(100*s.hits/s.shots)+'%':'—'

// The street player, colliders, ammo and ongoing incidents remain untouched.
// The range uses the live weapon controller against a second Rapier world.
export function personalRange({scene,journey,api,swap,restore}){
 const overlay=document.createElement('div')
 overlay.id='practiceHud';overlay.hidden=true
 overlay.innerHTML=`<div class="trialTop">
  <div class="trialInfo"><b id="trialTitle"></b><span id="trialHint"></span></div>
  <div class="trialModes" role="group" aria-label="训练项目">
  ${labels.map((name,i)=>'<button data-trial="'+i+'">'+name+'</button>').join('')}</div>
  <button id="trialAgain">重置</button><button id="trialLeave">离场 <kbd>Q</kbd></button>
 </div>
 <div id="trialMetrics"><strong id="trialPoints">0</strong><div><b id="trialProgress"></b><span id="trialAccuracy"></span></div><div id="trialTimer"></div></div>
 <div id="trialGuide" hidden></div>
 <section id="trialResults" hidden><small>WATA6　/　训练报告</small>
 <h2></h2><strong></strong><p></p><div>
 <button id="trialReplay">再来一轮</button><button id="trialReturn">返回大世界</button></div></section>`
 document.body.append(overlay)
 const modes=Array.from(overlay.querySelectorAll('[data-trial]'))
 const title=$('trialTitle'),hint=$('trialHint'),timer=$('trialTimer'),score=$('trialPoints'),progress=$('trialProgress'),ratio=$('trialAccuracy')
 const result=$('trialResults'),guide=$('trialGuide')
 let store
 try{if(!api.isolated)store=localStorage}catch{}
 const trial=createTrial(store)
 let arena,sim,session,elapsed=0,oldKey
 const physical=[]
 const active=()=>session&&session.d===journey.state&&session.d.world===session.w
 function art(){
   if(!arena)arena=rangeArt(scene.scene)
   return arena
 }
 function physics(){
   if(sim)return
   const world=new R.World({x:0,y:-9.81,z:0})
   const wall=(x,y,z,w,h,l)=>world.createCollider(R.ColliderDesc.cuboid(w*.5,h*.5,l*.5).setTranslation(x,stageY+y,z))
   const floor=wall(8,-.12,0,32,.24,16)
   wall(8,5.83,0,32,.21,16)
   wall(-7.87,2.9,0,.3,6,16);wall(23,2.9,0,1.96,6,16)
   for(let side of [-1,1]){
     wall(8,2.9,side*7.54,32,5.8,.51)
     wall(-5.5,1.09,side*6.8,3.76,2.18,1.2)
   }
   const walker=world.createCollider(R.ColliderDesc.capsule(standing.halfHeight,standing.radius).setTranslation(0,stageY+center,0))
   const drive={world,walker,floor}
   const targets=new Map()
   for(let i=0;i<3;i++){
     // Thin cylinders face the player. Their actual contacts, including
     // off-centre pellet impacts and melee swipes, are used for scoring.
     const c=world.createCollider(R.ColliderDesc.cylinder(.05,.61).setRotation({x:0,y:0,z:-Math.SQRT1_2,w:Math.SQRT1_2}))
     physical.push({c})
     targets.set(c.handle,i)
   }
   const props={owns:c=>targets.has(c.handle),damage(c,p){
     const index=targets.get(c.handle),loc=physical[index].loc
     const ring=points(loc,p)
     const s=trial.state
     const hit=trial.hit(index,ring)
     if(ring)arena.plates[index].stamp(s.age,(p.y-stageY-loc.y)*.61/loc.radius,(p.z-loc.z)*.61/loc.radius)
     if(hit?.value)sim.combat.sound(ring===10?'precision':'contact',.68)
     return {material:s.near?'木':'钢',label:hit?.label||s.feedback||'触靶'}
   }}
   const fx=new T.Group()
   fx.name='Training / local effects';scene.scene.add(fx)
   const combat=createCombat(fx,drive,{law:{report(){}},targets:()=>[],panic(){}},props,{...api,isolated:true,legacyLoadout:true},scene.camera)
   const surface=()=>stageY
   sim={world,walker,combat,fx,view:footCamera(drive,surface),simulate:footPhysics(drive,surface,()=>{},combat.sound)}
 }
 function move(){
   const s=trial.state,w=session.w
   const reach=sim.combat.loadout.arms[w.weapon]?.range??2
   for(const [i,p] of physical.entries()){
     const loc=p.loc=lane(i,s.near,s.mode,s.age,reach)
     if(p.radius!==loc.radius){p.radius=loc.radius;p.c.setRadius(loc.radius)}
     p.c.setTranslation({x:loc.x,y:stageY+loc.y,z:loc.z})
     arena.plates[i].move(loc,s)
   }
   sim.world.step()
 }
 function display(){
   const s=trial.state
   const challenge=s.mode===2
   const count=s.hits+' / '+(challenge?goal:s.shots)
   mark(title,s.near?'近战训练':'射击训练')
   const touch=document.documentElement.hasAttribute('data-touch')
   mark(hint,challenge?(s.shots?'击中亮靶，连击加分':'首次攻击开始计时'):s.near?'接近靶面后挥击':touch?'拖动看向目标，点准星开火':'J 开火 · R 换弹 · 1 切换视角')
   guide.hidden=!challenge||s.done
   if(!guide.hidden){
     const p=physical[s.active].loc,w=session.w
     const dx=p.x-w.x,dz=p.z-w.z
     const theta=Math.atan2(dz,dx)-w.viewYaw
     const a=Math.atan2(Math.sin(theta),Math.cos(theta))
     const distance=Math.hypot(dx,dz)
     const arrow=Math.abs(a)<.08?'◎':a>0?'→':'←'
     const far=s.near&&distance>(sim.combat.loadout.arms[0]?.range||1.8)
     mark(guide,arrow+'　0'+(s.active+1)+' 号亮靶　'+distance.toFixed(1)+' m'+(far?'　靠近':''))
   }
   mark(score,s.score+'')
   mark(progress,'命中 '+count+'　连击 '+s.chain)
   mark(ratio,'命中率 '+accuracy(s)+'　靶心 '+s.tens)
   timer.hidden=!challenge
   if(challenge)mark(timer,Math.ceil(s.clock)+' s')
   for(const [key,value] of Object.entries({points:s.score,shots:s.shots,hits:s.hits,mode:s.mode,near:+s.near})){
     if(overlay.dataset[key]!==String(value))overlay.dataset[key]=String(value)
   }
   if(s.done&&result.hidden){
     sim.combat.stopFire()
     if(document.pointerLockElement)document.exitPointerLock?.()
     result.querySelector('h2').textContent=s.hits===goal?'挑战完成':'时间到'
     result.querySelector('strong').textContent=s.score+' 分'
     result.querySelector('p').textContent='命中 '+count+'　命中率 '+accuracy(s)+'　最高连击 '+s.top+'　'+(s.record?'新纪录':'最佳 '+s.best+' 分')
     result.hidden=false
   }
 }
 function reset(mode,refill=true){
   if(!active())return
   const {w}=session,{combat,walker,view}=sim
   combat.clear();combat.tick(w,0)
   const a=gunByKey.get(w.armKey)||combat.loadout.arms[1]
   if(refill)combat.equip(a.key,w)
   oldKey=a.key
   const near=!a.slot
   trial.reset(mode,near);elapsed=0
   w.x=w.z=w.a=w.course=w.vx=w.vy=w.vz=w.stride=w.pace=w.lastDrop=0
   w.y=w.floor=stageY;w.aim=near?Math.atan2(.395,lane(1,true,0,0,a.range).x-.056):.009;w.distance=3.1;w.portrait=w.toggleAim=w.holdAim=w.airborne=false
   w.footMotor=undefined;w.ground=true
   view.init(w)
   if(!w.firstPerson)view.mode(w,'Digit1')
   walker.setHalfHeight(standing.halfHeight)
   walker.setTranslation({x:0,y:stageY+center,z:0})
   arena.plates.forEach(p=>p.reset())
   modes.forEach((el,i)=>el.setAttribute('aria-pressed',String(mode===i)))
   result.hidden=true
   combat.tick(w,0);move();display()
 }
 function enter(d,key){
   const base=d?.world
   if(!base||session||d!==journey.state||journey.browsing||ignored()||!document.body.classList.contains('roaming'))return
   if(base.inside||base.dispatching||base.boarding||base.airborne||base.bodyImpact||base.stun||base.swimming||d.serviceGoal||d.passenger||d.navigator||base.hazard){
     api.toast('请先结束当前活动，回到室外地面');return
   }
   if(!base.foot&&(d.region!=='mesa'||Math.abs(d.speed)>1.5)){
     api.toast('请先停车或上岸步行，再进入训练场');return
   }
   api.dismiss?.();api.clear();api.outside();api.hush()
   const paused=api.paused()
   if(paused)api.pause(false)
   art();physics()
   const w={park:base.park||base,foot:true,health:100,immune:0,stun:0,time:0,
      x:0,y:stageY,z:0,a:0,course:0,floor:stageY,grade:0,ground:true,inside:'practice',inland:true,
      clearance:0,started:true,intro:0,pace:0,stride:0,vx:0,vy:0,vz:0,aim:.009,distance:3.1,
      practice:{shot:trial.shot}}
   session={d,w,base,paused,t:d.t,manual:d.manual,speed:d.speed,hold:d.hold,watch:d.watch}
   d.world=w;d.speed=0;d.manual=true;d.hold=d.watch=false
   swap(sim)
   sim.view.init(w)
   const name=gunByKey.has(key)?key:'pistol'
   sim.combat.clear();sim.combat.equip(name,w)
   render(d,false);reset(0,false)
   return true
 }
 function leave(silent=false){
   if(!session)return
   const {d,base,paused,t,manual,speed,hold,watch}=session
   session=null;api.clear()
   sim.combat.clear()
   if(document.pointerLockElement)document.exitPointerLock?.()
   Object.assign(d,{world:base,t,manual,speed,hold,watch})
   render(null,false)
   restore(d,silent)
   if(!silent){
     if(paused)api.pause(true)
     api.toast('训练结束 · 已恢复原装备和弹药',1150)
   }
 }
 function render(c,warming){
   const preview=!!(warming&&c?.world?.practicePreview)
   if(preview){
     art().room.position.set(c.world.x,stageY,c.world.z)
     arena.plates.forEach((p,i)=>p.move(lane(i,false,0,0,1),{active:-1,near:false,age:0}))
   }
   const show=!!(!warming&&session&&c?.world?.practice)
   if(arena){
     arena.room.visible=preview||show
     if(show)arena.room.position.set(0,stageY,0)
   }
   if(sim)sim.fx.visible=show
   if(overlay.hidden===show){
     overlay.hidden=!show
     document.body.classList.toggle('practicing',show)
   }
 }
 function before(dt){
   if(!active())return false
   const a=gunByKey.get(session.w.armKey)
   if(a&&a.key!==oldKey)reset(trial.state.mode,false)
   if(trial.state.done){if(result.hidden)display();return false}
   trial.step(dt);move();elapsed+=dt
   return !trial.state.done
 }
 function after(){
   if(elapsed>.065||trial.state.done){display();elapsed=0}
 }
 function action(fn){
   return e=>{e.currentTarget.blur();api.gesture();api.clear();fn()}
 }
 modes.forEach((el,i)=>el.onclick=action(()=>reset(i)))
 $('trialAgain').onclick=$('trialReplay').onclick=action(()=>reset(trial.state.mode))
 $('trialReturn').onclick=$('trialLeave').onclick=action(()=>leave())
 window.addEventListener('wataPractice',e=>enter(journey.state,e.detail))
 window.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||ignored()||$('loading'))return
   if(e.code==='F6'&&journey.state?.world&&!journey.browsing){
     e.preventDefault();e.stopImmediatePropagation()
     if(!e.repeat){
       api.gesture()
       if(active())leave()
       else enter(journey.state)
     }
   }else if(active()&&stopKeys.has(e.code)){
     e.preventDefault();e.stopImmediatePropagation()
     if(!e.repeat&&e.code==='KeyQ')leave()
   }
 },true)
 return {enter,leave,render,before,after,get done(){return trial.state.done},get running(){return !!session}}
}
