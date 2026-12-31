import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {structureOf} from './buildingParts.js'
import {createFrog} from '../frog.js'
import {standing,center,upright} from './footPhysics.js'
import {airPavement} from './geo.js'
import {addresses,brands,storeGoods,streetCatalog} from './interiorsPlan.js'
import {airport} from './airlinePlan.js'
import {cityById} from './continent.js'
import {terminalVisit,terminalCrowd,departureGuidance} from './terminalVisit.js'
import {buildInterior} from './interiorsArt.js'

const {abs,min,max,hypot,PI}=Math
const names=['阿岚','白露','小禾','阿潮','露西','陈墨','果果','小川']
const outfits=[['stripe','cap','none'],['hood','beanie','phones'],['stripe','bandana','neck'],['palm','none','none'],['classic','none','hoops'],['court','cap','phones'],['stripe','sun','none'],['zip','bucket','none']]
const label=(e,v)=>{if(e.textContent!==v)e.textContent=v}
const $=id=>document.getElementById(id)
const ready=w=>w?.foot&&!w.boarding&&!w.swimming&&!w.stun&&!w.airborne&&!w.bodyImpact&&!w.dispatching
const hash=(x,y,z)=>[x,y,z].map(v=>Math.round(v*64)).join('/')
export function closestEntrance(list,w){
 if(!ready(w)||w.warm)return null
 let nearest=null,best=5.76
 for(const a of list){
   if(Boolean(a.city)!==Boolean(w.highland)||structureOf(a.o)?.broken)continue
   const dx=abs(a.entry.x-w.x),dz=(w.z-a.entry.z)*a.s
   if(dz<.1||dz>best||dx>(a.type==='terminal'||a.type==='hangar'?4:2.89))continue
   const range=hypot(dx,dz)
   if(range<best){nearest=a;best=range}
 }
 return nearest
}
// Airport concourses use the same local datum as the streamed runway.
// Only the nearest bay gets detailed geometry and a walkable interior.
export function cityEntrance(high,w){
 const site=cityById(w.city)
 if(!site?.city||!high||!ready(w))return null
 const [u,v]=high.local(site)
 if(abs(w.z-v+1724)>6)return null
 const side=w.x<u?-1:1,i=Math.round((abs(w.x-u)-88)/94)
 if(i<0||i>4)return null
 const x=u+side*(88+94*i),z=v-1750,id=site.id+'-'+(side>0?'A':'B')+'0'+(i+1)
 return closestEntrance([{o:{x,y:site.level+9.5,z,w:94,h:19,d:52},id:'terminal-'+id,airportId:site.id,
   city:true,type:'terminal',name:(airport(site.id)?.name||site.name+'机场')+' · '+(side>0?'东':'西')+(i+1)+'厅',s:1,offset:0,entry:{x,z:z+26}}],w)
}
// A building's full-size obstacle is exchanged for its shell only while
// occupied. The usual walker, camera casts and projectiles see all fixtures.
export function portals(list,drive,ground){
 const {world}=drive,registry=new Map(list.map(a=>[hash(a.o.x,a.o.y,a.o.z),a]))
 world.forEachCollider(c=>{
   const {x,y,z}=c.translation(),a=registry.get(hash(x,y,z))
   if(a&&c.shapeType()===R.ShapeType.Cuboid)a.hull=c
 })
 const surface=(x,z)=>ground(x,z)+(airPavement(x,z)||.026)
 const place=(w,x,y,z,a)=>{
   Object.assign(w,{x,y,z,a,course:a,viewYaw:a,lastFacing:a,lastLens:a,aim:.091,
      vx:0,vy:0,vz:0,pace:0,floor:y,moveVX:0,moveVZ:0,turnRate:0,faceGap:0,lookVX:0,lookVY:0,
      airborne:false,jumpBuffer:0,windup:0,crouching:false,ads:0,aimHeld:false,
      portrait:false,photoUntil:0,toggleAim:false,holdAim:false,closeEye:false,boom:.144,lastBoom:w.time})
   drive.walker?.setTranslation({x,y:y+center-(w.lastDrop||0),z})
 }
 function enter(a,room,w){
   const {o,s}=a
   if(a.city)world.forEachCollider(c=>{
     const p=c.translation()
     if(hypot(p.x-o.x,p.y-o.y,p.z-o.z)<.11&&c.shapeType()===R.ShapeType.Cuboid&&abs(c.halfExtents().x-47)<.1)a.hull=c
   })
   if(!a.hull?.isValid())return null
   let floor=surface(o.x,o.z)
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)floor=max(floor,surface(o.x+room.W*i/3,o.z+room.D*j/3))
   floor+=a.type==='lifeguard'?2.143:a.type==='shop'&&!a.front?1.019:.171
   const back={x:w.x,z:w.z,y:w.y,distance:w.distance}
   const objects=[]
   a.hull.setEnabled(false)
   for(const [x,y,z,l,h,d] of room.solids){
     const body=world.createCollider(R.ColliderDesc.cuboid(l*.5,h*.5,d*.5)
       .setTranslation(o.x+x*s,floor+y,o.z+z*s))
     objects.push(body)
   }
   let barrier
   if(room.hallPlan){
     const {lane,securityZ}=room.hallPlan
     barrier=world.createCollider(R.ColliderDesc.cuboid(1.075,1.23,.086)
       .setTranslation(o.x+lane*s,floor+1.23,o.z+securityZ*s))
     objects.push(barrier)
   }
   room.root.position.set(o.x,floor,o.z)
   room.root.rotation.y=s<0?PI:0
   const z=room.D-min(room.hallPlan?3.88:2.81,.455*room.D)
   const x=max(-room.W+1,min(room.W-1,a.type==='shop'?-.82:a.offset))
   place(w,o.x+x*s,floor+.017,o.z+z*s,-s*PI/2)
   w.inside=a.id;w.distance=3.03;w.immune=max(w.immune,w.time+.55)
   function close(restore=true){
     for(const b of objects)if(b.isValid())world.removeCollider(b,true)
     if(a.hull.isValid())a.hull.setEnabled(true)
     delete w.inside
     w.distance=back.distance
     if(!restore||!drive.walker?.isValid())return
     // A passing car could have stopped on the old footprint. Prefer the
     // sidewalk and check both sides before trying the original position.
     const candidates=[]
     for(const f of [2.75,1.97,1.17,3.87])for(const i of [0,.93,-.93,1.94,-1.94]){
       const x=a.entry.x+i,z=a.entry.z+f*s,y=surface(x,z)
       if(y>-.34)candidates.push({x,y,z})
     }
     const spot=candidates.find(p=>!world.intersectionWithShape(
        {x:p.x,y:p.y+center,z:p.z},upright,standing,undefined,undefined,drive.walker,undefined,drive.solid))||back
     place(w,spot.x,spot.y,spot.z,PI/2*s)
   }
   return {close,floor,back,barrier}
 }
 return {enter}
}

export function createInteriors({root,town,terrain,drive,api,eco,current,journey,onSale,blocked,scene,high,airline}){
 const list=addresses(town,terrain)
 const findEntry=w=>w?.highland?cityEntrance(high,w):closestEntrance(list,w)
 let visit,passengers
 const shells=[]
 const doors=portals(list,drive,terrain.groundAt)
 const ui=document.createElement('div')
 ui.id='addressUI'
 ui.innerHTML='<div id="roomNav" hidden><strong></strong><button id="roomLeave">离开 ↗</button></div>'+
 '<div id="airportArrow" hidden></div>'+
 '<div id="terminalGuide" hidden><span></span><strong></strong><small></small></div>'+
 '<button id="roomAction" hidden><span></span><kbd>↵</kbd></button>'+
 '<section id="roomDesk" role="dialog" aria-modal="true" aria-label="柜台" hidden>'+
 '<header><div><small></small><h3 id="roomTitle"></h3></div><button id="roomClose" aria-label="结束交谈">×</button></header>'+
 '<p id="roomSpeech" aria-live="polite"></p><div id="roomItems"></div>'+
 '<footer><strong id="roomBalance"></strong><button id="roomChat">聊聊附近</button><button id="roomBag">我的背包</button></footer></section>'
 document.body.appendChild(ui)
 const action=$('roomAction'),leave=$('roomLeave'),nav=$('roomNav'),desk=$('roomDesk'),items=$('roomItems'),speech=$('roomSpeech')
 const marker=new T.Mesh(new T.OctahedronGeometry(.125),new T.MeshBasicMaterial({color:0x6efbd6,toneMapped:false}))
 marker.name='Address · entrance'
 marker.scale.y=1.4;marker.visible=false
 const screen=$('screen').querySelector('canvas')
 const stage=new T.Group()
 const venue=scene?.scene||root
 const guide=departureGuidance(venue,list,high,$('airportArrow'))
 venue.add(stage,marker);stage.name='World · occupied address'
 stage.visible=false
 let owner,entry,room,gate,visitor,candidate,clerk,actor,bag=false,line=0,arrival=0,hello=0,helper,restoreWeapon=false,toggle=false
 const hidden=()=>blocked()||!journey.state?.world||journey.state!==current()||api.paused()
 const stock=()=>storeGoods(entry?.brand)
 const playing=()=>visitor?.foot&&visitor===current()?.world&&visitor.inside&&entry&&!hidden()
 const talkRange=()=>room?.staffed&&hypot(visitor.x-entry.o.x,(visitor.z-entry.o.z)*entry.s-room.counterZ+.75)<3.49
 const buttons=()=>{
   if(!entry)return
   const products=bag?streetCatalog.filter(p=>eco.count(p.id)):stock()
   $('roomBalance').textContent='$'+eco.balance.toLocaleString('en-US')
   $('roomBag').textContent=bag?'回到柜台':'我的背包'
   items.innerHTML=products.map(p=>{
     const n=eco.count(p.id)
     const title=bag?p.permanent?'已收藏':'使用':p.permanent&&n?'已拥有':'$'+p.price
     return '<div><span><b>'+p.name+(n?' ×'+n:'')+'</b><small>'+p.description+'</small></span>'+
       '<button '+(bag?'data-use':'data-buy')+'="'+p.id+'" '+(p.permanent&&(bag||n)?'disabled':'')+'>'+title+'</button></div>'
   }).join('')||'<p>'+(bag?'背包是空的':'营业时间请咨询前台')+'</p>'
 }
 function closeDesk(){
   if(desk.hidden)return
   desk.hidden=true
   document.body.classList.remove('talkingInside')
   api.clear()
 }
 function openDesk(){
   if(!playing()||!talkRange())return
   document.exitPointerLock?.()
   api.clear();bag=false;line=0
   visitor.vx=visitor.vz=visitor.moveVX=visitor.moveVZ=0
   visitor.aimHeld=visitor.holdAim=visitor.toggleAim=false
   hello=visitor.time
   eco.refresh()
   const b=entry.brand
   const label=entry.type==='terminal'?'航站服务':entry.type==='hotel'?'大堂接待':brands[b][0]
   desk.querySelector('small').textContent=label+'   /   '+names[b??0]
   $('roomTitle').textContent=entry.name
   speech.textContent=brands[b]?.[4]||(entry.type==='terminal'?'航站楼外有平行跑道。可以在群岛地图查看航班位置。':'欢迎到东岸来。沿海岸公路往西走可以到白帆港。')
   desk.hidden=false;action.hidden=true
   document.body.classList.add('talkingInside')
   buttons()
 }
 $('roomClose').onclick=closeDesk
 $('roomBag').onclick=()=>{bag=!bag;buttons()}
 $('roomChat').onclick=()=>{
   if(!playing())return
   const tips=entry.type==='terminal'?['北跑道接近三公里，记得避让滑行中的客机。','塔台就在南侧航站楼旁，想看看值班室吗？']:
    ['地图放到街区这一级，选招牌就能导航到店门口。','夜里别跑空，唱片行和平时一样早早打烊。','沿着海岸朝西走，钟楼下的广场很适合看日落。','今天到货的纪念品只卖一次，买完可以在背包里查看。']
   speech.textContent=tips[(line+++(entry.brand??0))%tips.length]
   hello=visitor.time
 }
 items.onclick=e=>{
   if(!playing()||desk.hidden||!talkRange())return closeDesk()
   const item=e.target.closest('button')
   if(!item||item.disabled)return
   const id=item.dataset.buy||item.dataset.use
   const p=streetCatalog.find(g=>g.id===id)
   if(!p)return
   if(bag&&item.dataset.use){
     if(visitor.health>=100)return label(speech,'体力已满，可以先留在包里。')
     if(!eco.consume(id))return label(speech,'这件物品已经用完了。')
     const hp=visitor.health
     visitor.health=min(100,hp+p.recover)
     speech.textContent='已使用'+p.name+'，恢复 '+Math.ceil(visitor.health-hp)+' 体力。'
   }else{
     if(!item.dataset.buy||bag||!stock().includes(p))return
     if(entry.front?.closed)return label(speech,'今天已打烊，明天再来吧。')
     if(current()?.world?.hazard?.shop){speech.textContent='区域应急管制，暂时停止结账。';return}
     const sale=eco.buy(id)
     speech.textContent=sale.ok?'收您 $'+p.price+'，'+p.name+' 已放进背包。':sale.reason
     if(sale.ok){hello=visitor.time;api.gate();onSale()}
   }
   buttons()
 }
 // The game keeps simulating the clerk and the street behind the dialog.
 // Consume character shortcuts while leaving standard tab focus intact.
 window.addEventListener('keydown',e=>{
   if(desk.hidden||e.ctrlKey||e.altKey||e.metaKey)return
   e.stopImmediatePropagation()
   if(e.code==='Tab'||e.target.closest?.('#roomDesk button')&&['Enter','Space'].includes(e.code))return
   e.preventDefault()
   if(e.code==='Escape'||e.code==='Enter')closeDesk()
 },true)
 function stageClerk(){
   if(!room.staffed)return
   if(!clerk){
     actor=new T.Group()
     actor.name='Interior · shopkeeper'
     clerk=createFrog(actor)
     clerk.limitWardrobe(4)
   }
   const i=entry.brand??0
   const [top,hat,accessory]=outfits[i]
   clerk.setFemale((Math.round(entry.o.x)&1)===0)
   clerk.setOutfit({top,hat,accessory,bottom:'cargo'})
   helper={x:0,y:0,z:0,a:0,aim:0,time:0,ads:0,foot:true,holstered:true,weapon:0,vx:0,vz:0,stride:0,pace:0,crouch:0,sprint:0}
   actor.position.set(room.hallPlan?.deskX||0,0,room.counterZ-.956)
   actor.rotation.y=-PI/2
   room.root.add(actor)
 }
 function holster(){
   toggle=true
   try{journey.worldKey('Digit2')}finally{toggle=false}
 }
 function reset(restore=true){
   closeDesk()
   visit?.close();visit=null
   if(gate)gate.close(restore&&visitor===current()?.world)
   if(restoreWeapon&&visitor?.holstered&&visitor===journey.state?.world)holster()
   restoreWeapon=false
   if(room){
     actor?.removeFromParent()
     room.disposal()
   }
   town.root.visible=true
   for(const obj of shells)obj.visible=true
   shells.length=0
   marker.visible=false;stage.visible=false;nav.hidden=action.hidden=true
   document.body.classList.remove('inAddress')
   gate=room=entry=visitor=owner=candidate=null
   if(screen)delete screen.dataset.interior
 }
 function open(a){
   const w=current().world
   if(!ready(w)||findEntry(w)?.id!==a.id)return
   if(a.front?.closed)return api.toast(a.name+' 已打烊，请白天再来。')
   api.gesture();api.clear()
   const prepared=buildInterior(a)
   gate=doors.enter(a,prepared,w)
   if(!gate){prepared.disposal();api.toast('入口暂不可用');return}
   owner=current();visitor=w;entry=a;room=prepared
   restoreWeapon=!w.holstered
   if(restoreWeapon)holster()
   if(room.hallPlan){
     // Keep the live apron, runway and horizon. Only the facades which
     // would cover the new occupied shell are temporarily set aside.
     venue.traverse(o=>{if(o.visible&&o.userData?.terminalShell){shells.push(o);o.visible=false}})
   }
   town.root.visible=!!room.hallPlan&&(!!shells.length||!!a.city)
   arrival=w.time;hello=w.time
   stageClerk()
   if(room.hallPlan&&airline){
     passengers??=terminalCrowd()
     visit=terminalVisit({room,gate,w,entry,passengers,action,guide:$('terminalGuide'),airline,screen,api,depart})
   }
   stage.add(room.root);stage.visible=true
   label(nav.firstElementChild,a.name)
   document.body.classList.add('inAddress')
   nav.hidden=false;action.hidden=true;candidate=null
   if(screen)screen.dataset.interior=a.name
 }
 function depart(){
   if(!gate)return
   api.clear()
   reset(true)
 }
 function interact(){
   if(!desk.hidden){closeDesk();return true}
   if(hidden())return false
   if(gate){
     if(visit)visit.interact()
     else if(talkRange())openDesk()
     else if(hypot(visitor.x-entry.entry.x,visitor.z-entry.entry.z)<3.6)depart()
     else api.toast(room.staffed?'靠近柜台与店员交谈，或点「离开」出门。':'靠近入口或点「离开」出门。')
     return true
   }
   const a=findEntry(current().world)
   if(!a)return false
   open(a);return true
 }
 leave.onclick=()=>{leave.blur();depart()}
 action.onclick=()=>{action.blur();interact()}
 function tick(d){
   const w=d.world
   if(gate&&(owner!==d||visitor!==w||!w.foot||Boolean(w.highland)!==Boolean(entry.city)))reset(false)
   if(hidden())return
   if(!desk.hidden){
     if(!playing()||!talkRange()||w.stun||w.bodyImpact)closeDesk()
     else return
   }
   if(gate){
     nav.hidden=false
     if(visit)return visit.tick()
     const talk=talkRange()
     action.hidden=!talk&&hypot(w.x-entry.entry.x,w.z-entry.entry.z)>=3.35
     if(!action.hidden){
       action.dataset.act=talk?'talk':'leave'
       label(action.firstElementChild,talk?'和 '+names[entry.brand??0]+' 交谈':'走出 '+entry.name)
     }
     return
   }
   const near=findEntry(w)
   action.hidden=!near
   if(!near){candidate=null;return}
   candidate=near
   const closed=!!near.front?.closed
   action.dataset.act=closed?'closed':'enter'
   label(action.firstElementChild,closed?near.name+' · 已打烊':'进入 '+near.name)
 }
 function render(c,w,cam){
   guide(gate?null:c?.world)
   marker.visible=!!(candidate&&!gate&&c?.world?.foot)
   if(marker.visible){
     const p=candidate.entry
     marker.material.color.setHex(candidate.front?.closed?0xe07875:0x77ffdb)
     marker.position.set(p.x,terrain.groundAt(p.x,p.z)+2.05+.06*Math.sin(c.world.time*3),p.z+.46*candidate.s)
     marker.rotation.y=c.world.time*2.1
   }
   if(!gate)return
   if(!c?.world?.inside){if(!c?.world?.warm)reset();return}
   const t=c.world.time,night=w.night||0
   if(cam&&!c.world.firstPerson&&!c.world.aimHeld&&!c.world.portrait){
     cam.fov+=(room.hallPlan?17:12)*Math.min(1,Math.max(0,(t-arrival)*5))
     cam.updateProjectionMatrix()
   }
   room.base.color.setRGB(1-.08*night,.95-.1*night,.96-.14*night)
   room.floor.color.copy(room.base.color)
   if(room.hallPlan){
     room.hallPlan.windows.opacity=.063+.128*night
     room.floor.color.setRGB(1-.31*night,1-.27*night,1-.26*night)
   }
   room.lit.color.setScalar(2.13+.4*night)
   if(!room.staffed)return
   visit?.render(t)
   const dx=(c.world.x-entry.o.x)*entry.s-actor.position.x,dz=(c.world.z-entry.o.z)*entry.s-room.counterZ+.956
   const yaw=max(-.66,min(.66,Math.atan2(dx,dz)))
   helper.time=t
   actor.rotation.y=-PI/2+.54*yaw
   clerk(t,0,0,.46*yaw,.27+.13*sinTalk(t),0,-1,{wet:0},{hello:(t-hello)*.67,cam:[4,1,0],course:{world:helper}})
 }
 function sinTalk(t){return desk.hidden?0:Math.sin(t*7)}
 function key(k){
   if(k==='Enter')return interact()
   if(toggle||!gate)return false
   if(k==='KeyQ'){depart();return true}
   return ['KeyH','StartFire','Attack','KeyJ','KeyU','KeyE','HoldAim','KeyF','Digit2','Digit5','Digit6','Digit7','Cycle','PrevWeapon'].includes(k)
 }
 return {reset,tick,render,key,list,get active(){return !!gate}, get busy(){return !!gate}}
}
