import R from '@dimforge/rapier3d-compat'
import {footPhysics,standing as capsule,center,upright as identity} from './footPhysics.js'
import * as T from 'three'
import {streetDoor,vehicleDoor,beginBoard,stepBoard,doorReach,saddleVehicle} from './boardVehicle.js'
import {createCrowd} from './crowd.js'
import {createFracture} from './fracture.js'
import {timber} from './timber.js'
import {createPickups} from './pickups.js'
import {createCombat} from './combat.js'
import {airPavement,hubs,bridge,heightAt} from './geo.js'
import {docks} from './navigation.js'
import {viewport} from '../viewport.js'
import {footCamera,cameraLabel} from './footCamera.js'
import {heroImpact} from './heroImpact.js'
import {lungs,swimOrder,releaseSwim,shoalFloor,floating,relativeBearing} from './swim.js'
import {swimHud} from './swimHud.js'

const {sin,cos,max,min,abs,hypot}=Math
const V=(...v)=>new T.Vector3(...v)
const $=id=>document.getElementById(id)
const clamp=(x,a,b)=>min(b,max(x,a))
const actionKeys=['KeyO','KeyI','KeyH','Digit2','StartFire','StopFire','PrevWeapon','KeyF','KeyU','Space','KeyJ','KeyL','KeyR','Digit5','Digit6','Digit7','Cycle','Sprint','Blood','Attack','KeyB','KeyE','KeyC','Digit1','Numpad1','KeyX','HoldAim','ReleaseAim']

import {personalRange} from './practice.js'
import {mountArsenal} from './arsenal.js'
export function createStreet(root,drive,terrain,obstacles,api,scene,journey){
 const ground=terrain.groundAt
 const {world}=drive
 function coast(x,z){
   const w=journey.state?.world
   const g=w?.y< -7&&!w.highland&&bridge(x,z)?heightAt(x,z):ground(x,z)
   return g< -10&&!w?.highland?max(g,shoalFloor(scene.scene.userData.soundings,x,z)):g
 }
 let view=footCamera(drive,coast,()=>crowd.targets())
 const cargo=createFracture(root,world,ground,obstacles)
 const forest=timber(root,world,terrain)
 const props={
   owns:c=>cargo.owns(c)||forest.owns(c),
   damage(c,...args){
     if(!cargo.owns(c))return forest.damage(c,...args)
     const hit=cargo.damage(c,...args)
     if(hit?.broken&&hit.material==='木箱')loot.crate(args[0])
     return hit
   }
 }
 const crowd=createCrowd(root,world,ground,obstacles.concat(cargo.obstacles),{
   drive,fronts:api.fronts,fallen:a=>loot.fallen(a),notify:api.toast,sound:(...args)=>combat.sound(...args),
   onHit(damage,faction){
     const d=journey.state,w=d?.world
     if(!w)return
     if(w.foot){if(w.immune<=w.time)hurt(w,damage,faction==='police'?'警方拦截':'帮派反击',false)}
     else{d.damage=min(.94,(d.damage||0)+damage*.004);combat.sound('hit',.4)}
   }
 })
 let combat=createCombat(root,drive,crowd,props,api,scene.camera)
 // The equipment browser always targets the current simulation. No
 // range-only ammunition or model selection enters the street inventory.
 const openArsenal=mountArsenal({
   get loadout(){return combat.loadout},
   equip:(...args)=>combat.equip(...args),stopFire:()=>combat.stopFire()
 },journey,api)
 const surface=(x,z)=>coast(x,z)+(airPavement(x,z)||.026)
 let simulate=footPhysics(drive,surface,n=>hurt(journey.state.world,n,'跌伤'),combat.sound)
 const loot=createPickups(root,drive,surface,combat,api)
 let running=false,jump=false,collisionTime=-5
 const original={view,simulate,combat}
 const trial=personalRange({scene,journey,api,
   swap(sim){
     running=jump=false
     combat.clear()
     view=sim.view;combat=sim.combat;simulate=sim.simulate
     panel(journey.state)
   },
   restore(d,silent){
     view=original.view;combat=original.combat;simulate=original.simulate
     running=jump=false;combat.clear()
     if(!silent){if(d.world.foot)combat.tick(d.world,0);panel(d)}
   }
 })
 const tumble=heroImpact(drive,surface,hurt,combat.sound)
 function hurt(w,n,why='撞伤',knockdown=true){
   w.health=max(0,w.health-(api.protected?.()?Math.ceil(n*.65):n));w.immune=w.time+1.7
   // Flinch on a hit, but don't swallow the player's reload or movement.
   w.knocked=knockdown||w.health===0
   w.stun=w.knocked?.56:.26
   combat.sound('hit');api.toast(w.health?why+' · 体力 '+Math.round(w.health)+'%':'体力耗尽 · 返回载具',1200)
 }
 const go=$('dismount').querySelector('span')
 const mooring=w=>hubs.find(h=>docks[h.id]&&hypot(w.x-docks[h.id][0],w.z-docks[h.id][1])<68)
 const swimming=swimHud(api,journey,()=>{
   const d=journey.state
   if(d?.world&&!d.world.foot&&d.region==='reef'&&!journey.browsing)exit(d,true)
 })
 const button=(id,k)=>$(id).onclick=e=>{e.currentTarget.blur();key(k)}
 for(const [id,k] of Object.entries({seizeVehicle:'KeyH',sheathe:'Digit2',takeItem:'KeyF',dropItem:'KeyU',dismount:'KeyQ',carry:'Cycle',refill:'KeyR',blood:'Blood',leap:'Space',pose:'KeyL',sprint:'Sprint',attack:'Attack',footView:'KeyC',shoulderSwap:'KeyX',aimDown:'KeyE',duck:'KeyB'}))button(id,k)
 function pressed(id,value){
   const el=$(id)
   if(el.getAttribute('aria-pressed')!==String(value))el.setAttribute('aria-pressed',String(value))
 }
 const hud=$('onFoot'),eye=$('footView').querySelector('span')
 const pose=$('pose')
 pose.title='正脸环绕 · 比耶 (L)'
 function panel(d){
   document.body.classList.toggle('walking',!!d.world.foot)
   const posing=!!d.world.foot&&d.world.photoUntil>d.world.time
   $('pose').setAttribute('aria-pressed',String(posing))
   $('reticle').hidden=posing||!!d.world.portrait||!!d.world.bodyImpact||!!d.world.swimming||!!d.world.boarding||!!d.world.holstered
   $('sprint').setAttribute('aria-pressed',String(running))
   const w=d.world
   if(w.foot){
     const portrait=w.portrait?'yes':'no'
     if(hud.dataset.portrait!==portrait){
       hud.dataset.portrait=portrait
       pose.querySelector('span').textContent=w.portrait?'返回':'正脸'
       pose.setAttribute('aria-label',w.portrait?'退出正脸环绕':'正脸环绕与比耶')
     }
     const name=w.portrait?'正脸环绕':cameraLabel[w.viewMode]
     if(eye.textContent!==name)eye.textContent=name
     if(hud.dataset.water!==String(!!w.swimming))hud.dataset.water=String(!!w.swimming)
     if(hud.dataset.view!==w.viewMode)hud.dataset.view=w.viewMode
     const state=w.ads>.85?'sight':w.aimHeld?'raising':'free'
     if(hud.dataset.focus!==state)hud.dataset.focus=state
     const gap=w.aimGap??clamp(Math.round((w.spread||0)*viewport.height*.69+4+8*(w.recoil||0)),4,39)
     if(hud.style.getPropertyValue('--gap')!==gap+'px')hud.style.setProperty('--gap',gap+'px')
     pressed('aimDown',!!w.aimHeld)
     pressed('sheathe',!!w.holstered)
     const caption=w.holstered?'拔出':'收起'
     if($('sheathe').lastElementChild.textContent!==caption)$('sheathe').lastElementChild.textContent=caption
     pressed('duck',!!w.crouching)
     pressed('shoulderSwap',w.shoulder<0&&w.viewMode==='shoulder')
   }else{
     if(document.pointerLockElement===scene.renderer.domElement)document.exitPointerLock?.()
     delete hud.dataset.view;delete hud.dataset.water
   }
   swimming.panel(w,!w.foot&&d.region==='reef'&&d.depth<=.3&&mooring(w))
   const phase=w.boarding?.phase||''
   if(hud.dataset.takeover!==phase)hud.dataset.takeover=phase
   const range=w.foot?vehicleDoor(w).distance:0
   const candidate=w.foot&&streetDoor(w,drive)
   const takeover=$('seizeVehicle')
   takeover.hidden=!candidate||candidate.distance<range
   if(!takeover.hidden){
     const name=candidate.car.source.parkedId?'取车':candidate.car.source.occupied?'拖出司机':'抢车'
     if(takeover.firstElementChild.textContent!==name){
       takeover.firstElementChild.textContent=name
       takeover.title=name+' (H)'
     }
   }
   const label=w.foot?w.boarding&&!w.boarding.out?(phase==='pulling'?'拉出司机':phase==='stumble'?'松手':phase==='seating'?'上车中':w.boarding.car&&!w.boarding.car.source.parkedId?'抢车中':d.region==='mesa'?'上车中':d.region==='alps'?'登机中':'登船中'):candidate&&candidate.distance<range?(candidate.car.source.parkedId?'上车':candidate.car.source.occupied?'拖出司机':'抢车'):range>doorReach?'载具 '+Math.ceil(range)+' m':d.region==='mesa'?'上车':d.region==='alps'?'登机':'登船':
    d.region==='alps'?'下机':d.region==='reef'?'下水':'下车'
   let caption=label
   if(w.tender&&(w.swimming||w.boarding?.water)){
     caption=w.boarding?(w.boarding.out?'下水中':'登船中'):w.aqua?.breathHeld?'先上浮':
       range>doorReach?relativeBearing(w,w.park)+' 船艇 '+Math.ceil(range)+' m':'登船'
   }
   if(go.textContent!==caption)go.textContent=caption
 }
 function reset(d){
   if(trial.running)trial.leave(true)
   swimming.clear();tumble.clear()
   if(drive.walker){world.removeCollider(drive.walker,true);drive.walker=null}
   running=jump=false;loot.clear();combat.clear();collisionTime=-5
   $('onFoot').style.removeProperty('--injury')
   if(d){forest.stream(d.world.x,d.world.z);panel(d)}
 }
 function enter(d,force=false){
   if(trial.running)return trial.leave()
   if(!force&&d.world.park?.wreck)return api.toast('等载具落稳再上车')
   if(!force&&d.world.dispatching)return api.toast('车辆正在驶来，请等它停稳')
   const w=d.world,target=vehicleDoor(w),range=target.distance
   if(!force&&w.boarding&&!w.boarding.out)return
   if(!force&&w.tender&&(w.swimming||range<=doorReach)){
     if(w.boarding||w.stun)return
     if(w.aqua?.breathHeld||w.aqua?.goal>.3){
       swimOrder(w,0)
       return api.toast('先浮出水面，再从船侧登船')
     }
     if(range>doorReach)return api.toast('靠近船侧登船 · 距船舷 '+Math.ceil(range)+' m')
     return board(w,{...target,saddle:saddleVehicle(d.id)})
   }
   const door=!force&&streetDoor(w,drive)
   if(door&&door.distance<range)return board(w,door)
   if(!force&&range>doorReach){
     api.toast('请靠近车门 · 距载具 '+Math.ceil(range)+' m　可用手机叫车',1600)
     return
   }
   if(!force&&w.swimming)return api.toast('请先游回岸边')
   if(!force){
     if(w.airborne||w.stun)return api.toast('请先站稳')
     return board(w,{...target,saddle:saddleVehicle(d.id)})
   }
   d.world={...w.park,time:w.time,started:true,intro:0}
   d.rearArc=d.reverseView=d.backingFor=0;d.rearward=false
   if(d.view===1){d.manual=false;d.lookHome=null;d.az=d.target[0]=-Math.PI/2}
   api.clear();reset(d);api.toast('已返回载具')
 }
 function board(w,target){
   combat.stopFire()
   running=jump=false
   beginBoard(w,target)
 }
 function finishBoard(d,b,result){
   if(result==='seat'){
     d.world.park.exitSide=-b.side
     return enter(d,true)
   }
   if(result==='blocked')return api.toast('通往车门的路被挡住了')
   if(result==='cancel')return api.toast('车辆已离开或登车被中断')
   if(result!=='take')return
   const w=d.world,car=b.car
   if(!api.takeCar(car,-b.side))return api.toast('车辆已离开')
   if(car.source.parkedId)return api.toast('已重新上车')
   if(!b.reported)crowd.carjack(w,car)
   api.toast('已夺取车辆 · 警方接到报案',1800)
 }
 function exit(d,ashore=false,entrance=null){
   const w=d.world,sea=d.region==='reef',air=d.region==='alps'
   if(w.wreck)return api.toast('载具失控中，落稳后可下车')
   if(air&&(!w.ground||d.airReturn))return api.toast('请先着陆并停稳')
   if(abs(d.speed)>2)return api.toast('请先减速至 7 km/h 以下')
   const width=w.streetCar?1.873:scene.craft(d.id,d.unit||d.aircraft).size[2],points=[]
   const water=sea&&!ashore
   if(sea&&d.depth>.3)return api.toast('请先驾驶潜艇浮出水面')
   if(water){
     const boat=scene.craft(d.id,d.unit||d.aircraft),bowOffset=Math.max(-boat.size[0]*.3,Math.min(.2,boat.seat?.[0]||0))
     for(const along of [bowOffset,0,-boat.size[0]*.26])for(const side of [1,-1]){
       const across=side*(width*.51+.91)
       points.push([w.x+along*cos(w.a)-sin(w.a)*across,w.z+along*sin(w.a)+cos(w.a)*across])
     }
   }else if(sea){
     const pier=mooring(w)
     if(!pier)return api.toast('请先在白帆港或南岬渡口靠岸')
     for(const dz of [4,-4,2,0])points.push([pier.x,pier.z+dz])
   }else{
     const preferred=w.exitSide===-1?-1:1
     for(const forward of [0,1,-1,2,-2])for(const s of [preferred,-preferred]){
       const out=s*(width*.51+.87)
       points.push([w.x-sin(w.a)*out+cos(w.a)*forward,w.z+cos(w.a)*out+sin(w.a)*forward])
     }
   }
   const spot=entrance?[entrance.x,entrance.z]:points.find(([x,z])=>{
     const y=surface(x,z)
     return (water?y< -11.4:y>-.36)&&!world.intersectionWithShape({x,y:(water?-10-floating:y)+center,z},identity,capsule,undefined,undefined,undefined,undefined,drive.solid)
   })
   if(!spot)return api.toast('两侧空间不足，请移至开阔处')
   const [x,z]=spot,y=water?-10-floating:surface(x,z)
   api.outside();api.clear();api.hush()
   d.hold=d.watch=false;d.manual=true;d.site=null
   d.speed=d.throttle=d.accel=d.bank=d.heave=d.turn=d.steer=d.bodyPitch=d.vertical=d.gForce=d.brake=d.slip=0
   d.world={park:{...w},foot:true,highland:!!w.highland,inland:!!w.inland,health:100,immune:w.time+1,stun:0,doorX:x,doorZ:z,x,y,z,a:w.a,time:w.time,course:w.a,floor:y,grade:0,ground:true,
     clearance:0,started:true,intro:0,pace:0,stride:0,vx:0,vz:0,vy:0,airborne:false,aim:w.highland?.012:.128,distance:w.highland?4.76:4.12}
   drive.walker=world.createCollider(R.ColliderDesc.capsule(capsule.halfHeight,capsule.radius).setTranslation(x,y+center,z))
   view.init(d.world)
   Object.assign(d.world,{gangway:sea||air,doorRadius:width*.5+.57,doorOffset:saddleVehicle(d.id)?0:.18})
   if(water){
     const a=d.world,boat=scene.craft(d.id,d.unit||d.aircraft)
     d.targetDepth=d.depth=0
     Object.assign(a,{floor:surface(x,z),seaY:-10,soaked:1,swimming:true,swimDepth:floating,
       swimPhase:0,swimEffort:0,ground:false,splashAt:w.time+.62,aim:.226,
       tender:{length:boat.size[0]*.5,beam:width*.51+.63,seat:boat.seat}})
     lungs(a)
   }
   if(entrance){combat.tick(d.world,0);panel(d);return}
   beginBoard(d.world,{...vehicleDoor(d.world),x,z,saddle:saddleVehicle(d.id)},true)
   combat.tick(d.world,0);panel(d)
   if(water)return api.toast(document.documentElement.hasAttribute('data-touch')?'左摇杆游动 · 长按下潜或上浮，松开定深':'WASD 游泳　Shift 冲刺　O 下潜　I 上浮　Q 登船',2600)
   api.toast(document.documentElement.hasAttribute('data-touch')?'左摇杆移动 · 瞄准时横移 · 右侧拖动观察':
     viewport.width>940?'WASD 移动　H 抢车　右键瞄准横移　1 第一人称':'WASD 移动　1 第一人称　右键瞄准横移',2600)
 }
 function key(k,u,v){
   if(k==='StopFire'){combat.stopFire();return true}
   const d=journey.state,w=d?.world
   if(!w||journey.browsing||!(k==='KeyQ'||w.foot&&actionKeys.includes(k)))return false
   if(w.practice){
     if(k==='KeyQ'){trial.leave();return true}
     if(trial.done||['KeyH','KeyF','KeyU','KeyI','KeyO','Blood'].includes(k))return true
   }
   if(k==='ReleaseAim'){w.holdAim=false;w.aimHeld=!!w.toggleAim;return true}
   api.gesture()
   if(api.paused())api.pause(false)
   if(w.boarding?.out&&!w.boarding.water&&k!=='KeyQ')w.boarding=null
   if(k==='KeyQ'){if(!w.bodyImpact){if(w.foot)enter(d);else exit(d)}return true}
   if(['KeyC','Digit1','Numpad1','KeyX'].includes(k)){
     const label=view.mode(w,k)
     api.toast(label,850);panel(d);return true
   }
   if(w.boarding||w.knocked&&w.stun>0)return true
   if(w.swimming){
     if(k==='Space')swimOrder(w,0)
     if(k==='KeyO'||k==='KeyB'||k==='KeyI'){
       if(w.boarding)return true
       swimOrder(w,k==='KeyI'?-1:1,true)
       if(k==='KeyB')releaseSwim(w,1)
     }
     if(!['KeyL','Sprint','Blood'].includes(k))return true
   }
   if(k==='KeyH'){
     const target=streetDoor(w,drive)
     if(target)board(w,target)
     else api.toast('靠近已停稳或慢行车辆的前门再抢车',1400)
     return true
   }
   if(k==='Digit2'){combat.holster(w);panel(d);return true}
   if(k==='KeyL'){
     view.portrait(w)
     if(w.portrait)api.toast('拖动环绕 · 缩放看近景 · 再点笑脸返回',1250)
     panel(d);return true
   }
   if(w.portrait&&['KeyJ','Attack','StartFire','KeyE','HoldAim','KeyF','KeyU'].includes(k)){
     view.portrait(w,false);panel(d)
     if(k==='KeyJ'||k==='Attack'||k==='StartFire')return true
   }
   if(k==='KeyF'){loot.collect(w);return true}
   if(k==='KeyU'){loot.drop(w);return true}
   if(k==='KeyB'){
     w.crouching=!w.crouching
     running=false;panel(d);return true
   }
   if(k==='KeyE'||k==='HoldAim'){
     if(w.holstered)combat.holster(w,false)
     if(w.weapon===0){api.toast('近战武器 · 切换到远程武器可瞄准',1400);return true}
     if(k==='KeyE')w.toggleAim=!w.toggleAim
     else w.holdAim=true
     w.aimHeld=!!(w.holdAim||w.toggleAim)
     running=false;panel(d);return true
   }
   if(k==='Space'){jump=true;w.crouching=false}
   if(k==='Sprint'){running=!running;if(running)w.crouching=false;panel(d)}
   if(k==='KeyJ'||k==='Attack')combat.attack(w,scene.camera,u,v)
   if(k==='StartFire')combat.startFire(w,scene.camera)
   if(k==='Cycle')combat.cycle()
   if(k==='PrevWeapon')combat.cycle(-1)
   if(k==='KeyR')combat.fill()
   if(k==='Blood')combat.blood()
   if(k.startsWith('Digit'))combat.select(+k.at(-1)-5)
   if(k==='Cycle'||k==='PrevWeapon'||k.startsWith('Digit')){
     combat.tick(w,0)
     if(!w.weapon)w.toggleAim=w.holdAim=w.aimHeld=false
   }
   return true
 }
 function walk(w,dt,input){
   const pad=input.footStick||input.analog
   if(w.boarding?.out&&!w.boarding.water&&(input.has('faster')||input.has('slower')||pad?.lift||pad?.steer))w.boarding=null
   const knocked=w.boarding||w.stun&&w.knocked
   const fore=knocked?0:(+input.has('faster')-input.has('slower'))||pad?.lift||0
   const right=knocked?0:(+input.has('right')-input.has('left'))||pad?.steer||0
   if(w.stun||fore||right)w.photoUntil=0
   if(w.stun){
     w.stun=max(0,w.stun-dt);if(!w.stun)w.knocked=false;$('onFoot').style.setProperty('--injury',w.stun.toFixed(2))
   }
   if(w.health>0&&w.health<100&&w.time>w.immune)w.health=min(100,w.health+dt*3.5)
   const sprint=!knocked&&!(w.swimming&&(w.aqua?.rest||w.aqua?.returning))&&!w.crouching&&!w.aimHeld&&(w.firstPerson&&!w.swimming?fore>.15:Math.hypot(fore,right)>.15)&&(running||input.has('gas'))
   w.sprint+=(+sprint-w.sprint)*(1-Math.exp(-dt*9.5))
   const wet=w.swimming,held=w.aqua?.breathHeld
   simulate(w,dt,fore,right,input.freeLook,jump&&!knocked)
   if(!wet&&w.swimming){running=false;combat.stopFire()}
   if(wet&&held&&!w.aqua?.breathHeld)combat.sound('inhale',.68)
   if(w.aqua?.breathHeld&&(!held||w.time>w.aqua.bubblesAt)){
     combat.sound('bubbles',.47)
     w.aqua.bubblesAt=w.time+1.7-.63*w.sprint
   }
   if(w.splashAt&&w.time>=w.splashAt){w.splashAt=0;combat.sound('splash',.84)}
   if(wet&&(!w.swimming||w.aqua?.rest||w.aqua?.returning))running=false
   jump=false
   view.advance(w,dt)
   w.course=w.a;combat.tick(w,dt)
 }
 drive.onImpact((collider,p,vx,vz,v,d)=>{
   if(!props.owns(collider)||v<1.6||d.world.time-collisionTime<.075)return false
   const impulse=V(vx,.2*v,vz).setLength(min(120,v*6))
   const hit=props.damage(collider,V(p.x,p.y,p.z),impulse,min(v*14,400),'vehicle')
   collisionTime=d.world.time
   if(hit?.broken){combat.sound('hit');crowd.law.report('smash')}
   return hit?.broken
 })
 function update(d,dt,input,craft){
   const w=d.world
   if(w.practice){
     if(trial.before(dt))walk(w,dt,input)
     trial.after();panel(d);return
   }
   if(w.foot){
     tumble.remember(w)
     if(w.bodyImpact){
       // Rapier owns the body until it has landed and can safely stand.
       jump=running=false
       w.stun=max(.01,w.stun-dt)
       view.advance(w,dt);combat.tick(w,dt)
     }else walk(w,dt,input)
     if(!w.health&&!w.stun)return enter(d,true)
   }
   const p={x:w.x,y:w.y,z:w.z,a:w.a,foot:!!w.foot,speed:w.foot?hypot(w.vx,w.vz):d.speed*(d.reverse?-1:1),
     hazard:w.hazard,highland:!!w.highland,boarding:w.boarding,crouch:w.crouch||0,aimHeld:!!w.aimHeld,length:craft.size[0],width:craft.size[2],gore:combat.gore,traffic:drive.traffic.obstacles}
   forest.update(p.x,p.z,dt,w.highland?null:w.hazard);cargo.update(dt,p);crowd.update(dt,p)
   if(w.foot&&!w.bodyImpact&&crowd.limitWalker(w)){
     p.x=w.x;p.z=w.z
     w.moveVX=w.vx;w.moveVZ=w.vz
   }
   loot.update(w,dt)
   if(w.foot){
     const prior=!!w.bodyImpact
     tumble.update(w,dt,p)
     if(!prior&&w.bodyImpact)crowd.panic(p.x,p.z)
     if(prior||w.bodyImpact){
       $('onFoot').style.setProperty('--injury',w.bodyImpact?max(0,.55-w.bodyImpact.age*.68).toFixed(2):'0')
       if(!w.bodyImpact&&!w.health)return enter(d,true)
     }
   }
   w.responders=crowd.law.marks
   w.nearby=crowd.active
   if(hud.dataset.activity!==crowd.activity)hud.dataset.activity=crowd.activity
   if(crowd.emergency)hud.dataset.evacuation=crowd.emergency
   else if(hud.dataset.evacuation)delete hud.dataset.evacuation
   if(crowd.law.consumeArrest()){
     d.speed=d.throttle=d.accel=d.steer=0
     d.hold=false;api.clear()
     return 'arrest'
   }
   if(w.foot&&w.boarding){
     const b=w.boarding,result=stepBoard(w,dt)
     if(result&&result!=='stepOff')return finishBoard(d,b,result)
   }
   if(w.foot)panel(d)
   else if(d.region==='reef')swimming.panel(w,d.depth<=.3&&mooring(w))
 }
 const camera=frame=>view.camera(frame)
 function orbit(dx,dy,factor){
   view.orbit(journey.state.world,dx,dy,factor)
 }
 function warm(w,stage){
   crowd.warm(w,stage)
   combat.warm(w,stage)
   loot.warm(w,stage)
   cargo.warm(w,stage)
   forest.warm(w,stage)
 }
 function danger(w,event,amount){
   if(w.foot&&!w.inside&&amount&&w.health>0&&w.immune<=w.time)hurt(w,amount,event.source.name,false)
 }
 return {openArsenal,practice:trial.enter,renderPractice:trial.render,danger,atTerminal:(d,p)=>exit(d,false,p),key,enter,reset,update,camera,orbit,warm,weather:crowd.weather,
   get arrestStars(){return crowd.law.arrestStars},
   release(){crowd.clear();loot.reset();reset()}
 }
}
