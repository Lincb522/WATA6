import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {combatAudio} from './combatAudio.js'
import {createLoadout} from './loadout.js'
import {combatEffects} from './combatEffects.js'
import {viewport} from '../viewport.js'

const $=id=>document.getElementById(id)
const V=(...args)=>new T.Vector3(...args)
const {cos,sin,sqrt,PI,max,min,exp,random}=Math
const up=V(0,1,0),smooth=T.MathUtils.smoothstep
const handsBusy=w=>w.swimming||w.boarding||w.bodyImpact||w.knocked||w.portrait
import {gunByKey} from './armoryData.js'
export function createCombat(root,drive,crowd,props,api,viewCamera=null){
 const {world}=drive,sound=combatAudio(api),cursor=new T.Raycaster()
 const fx=combatEffects(root,sound),projectiles=[],hits=new Map()
 const loadout=createLoadout(api)
 const {arms,carried,reserve,rounds,limit}=loadout
 let weapon=loadout.selected,cooldown=0,reload=0,reloadLength=0,mark=0,swing=0,pending=null
 let shotAge=10,shotNumber=0,heat=0,kick=0,yaw=0,dump=false,blocked=false
 let trigger=null,buffered=null,queued=-1,dry=0,draw=0,scan=0
 let sequence=0,chain=0,wall=false,stowed=false
 const hud=$('onFoot'),cross=$('reticle'),label=$('strike')
 const touch=!!document.documentElement?.hasAttribute('data-touch')
 function status(name,value){
   if(hud.dataset[name]!==value)hud.dataset[name]=value
 }
 function hint(name,value){
   const style=hud.style
   if(style?.getPropertyValue?.(name)!==value)style?.setProperty(name,value)
 }
 let gore=true
 try{gore=localStorage.getItem('pelican.blood')!=='off'}catch{}
 function ui(update=true){
   if(update)loadout.changed(weapon)
   const a=arms[weapon]
   $('carry').querySelector('span').textContent=stowed?'空手':a.name
   $('carry').querySelectorAll('path').forEach((path,i)=>path.classList.toggle('shown',!stowed&&i===weapon))
   $('refill').hidden=stowed||!weapon
   $('refill').querySelector('b').textContent=reload&&a.pellets===1?'···':rounds[weapon]
   $('refill').querySelector('small').textContent=reload?'装弹中':weapon?'/ '+reserve[weapon]:''
   $('attack').querySelector('span').textContent=stowed?'取出':a.arch?'放箭':weapon?'开火':a.action==='thrust'?'突刺':a.action==='chop'?'劈砍':'挥击'
   $('refill').setAttribute('aria-label',a.name+' 装弹 · '+rounds[weapon]+' 发 · 备弹 '+reserve[weapon])
   status('magazine',stowed||!weapon?'':!rounds[weapon]?'empty':rounds[weapon]<=a.clip*.25?'low':'full')
   $('refill').title='装弹 (R) · 弹匣 '+rounds[weapon]+' / '+(a.clip||0)+' · 备弹 '+reserve[weapon]
   $('blood').setAttribute('aria-pressed',String(gore))
   $('onFoot').dataset.weapon=stowed?'empty':a.id
   $('onFoot').dataset.carried=arms.filter((a,i)=>carried[i]).map(a=>a.id).join(' ')
 }
 function unmark(){
   mark=0;label.textContent='';cross.classList.remove('confirm')
   status('impact','')
 }
 function stopFire(){
   trigger=null
   status('firing','')
 }
 function freeHands(){
   stopFire();buffered=pending=null;queued=-1
   swing=chain=sequence=draw=reload=reloadLength=kick=yaw=0
   dump=false;shotAge=10
 }
 // Holstering only changes the pose. Keep a valid equipped slot in storage
 // and preserve rounds already inserted before an interrupted reload.
 function holster(w,hidden=!stowed){
   if(hidden===stowed||handsBusy(w))return stowed
   freeHands();unmark()
   stowed=hidden;draw=.232;wall=false;scan=0
   if(hidden){
     w.holdAim=w.aimHeld=w.toggleAim=false
     w.viewMuzzle=w.viewEject=w.toolMuzzle=w.toolEject=null
     w.viewWeapon=w.toolWeapon=-1
   }
   sync(w);ui(false);status('aim','')
   return stowed
 }
 function clear(){
   cooldown=reload=swing=heat=kick=yaw=0;pending=null;shotAge=10;dump=blocked=false
   stopFire();queued=-1;buffered=null;draw=dry=scan=sequence=chain=0;wall=false
   status('aim','');status('action','')
   projectiles.length=0;hits.clear();fx.clear();unmark();ui(false)
 }
 function select(index){
   if(!arms[index])return
   if(!carried[index]){
     api.toast?.('未携带'+arms[index]?.name+'，靠近地面武器后拾取',1300);return
   }
   queued=-1
   if(weapon===index&&!stowed)return
   stopFire();buffered=null
   // Don't lose a switch pressed during a swing, pump or rapid tap burst.
   // The outgoing tool finishes its impact/ejection before the new one rises.
   if(cooldown>.12||pending){queued=index;return}
   stowed=false;weapon=index;reload=heat=kick=yaw=0;shotAge=10;dump=blocked=false
   draw=.232;sequence=chain=0;wall=false;scan=0
   unmark()
   ui();sound('load',.43)
 }
 function equip(key,w){
   const a=gunByKey.get(key)
   if(!a||!w?.foot||handsBusy(w))return '请在步行状态下换装'
   const error=loadout.equip(a,!!w.practice)
   if(error)return error
   freeHands();unmark()
   weapon=a.slot;stowed=false;wall=blocked=false;scan=heat=0;draw=.232
   w.viewWeapon=w.toolWeapon=-1
   sync(w);ui();sound('load',.5)
 }
 function cycle(step=1){
   if(stowed)return select(weapon)
   for(let i=1;i<=2;i++){
     const next=((queued===-1?weapon:queued)+step*i+3)%3
     if(carried[next])return select(next)
   }
   api.toast?.('只携带了一件武器')
 }
 function drop(){
   if(stowed){api.toast?.('请先拿出要丢弃的武器');return null}
   if(cooldown>0||pending||reload)return null
   if(carried.filter(Boolean).length<2){api.toast?.('至少需要保留一件武器');return null}
   const arm=arms[weapon],pack={kind:arm.id,ammo:rounds[weapon]}
   if(arm.key!==arm.id)pack.armKey=arm.key
   carried[weapon]=false;rounds[weapon]=0
   cycle();return pack
 }
 function recover(pack){
   if(cooldown>.12||pending||reload)return false
   if(pack.kind==='ammo'){
     if(reserve[1]>=limit[1]&&reserve[2]>=limit[2])return false
     reserve[1]=min(limit[1],reserve[1]+12);reserve[2]=min(limit[2],reserve[2]+6)
   }else{
     const i=arms.findIndex(a=>a.id===pack.kind)
     if(i<0)return false
     if(!carried[i]){
       const variant=gunByKey.get(pack.armKey)
       if(variant?.slot===i)arms[i]=variant
     }
     // Preserve every cartridge from a player drop. A duplicate gun
     // supplies its loaded magazine, never free ammunition on a swap.
     const total=rounds[i]+(pack.ammo??arms[i].clip??0)
     if(carried[i]&&(!arms[i].clip||pack.ammo===0||rounds[i]>=arms[i].clip&&reserve[i]>=limit[i]))return false
     if(!carried[i]&&i===2&&!pack.personal&&!reserve[i])reserve[i]=12
     carried[i]=true
     rounds[i]=min(arms[i].clip||0,total)
     reserve[i]=min(limit[i],reserve[i]+total-rounds[i])
     select(i)
   }
   ui();return true
 }
 function fill(auto=false){
   if(stowed)return
   const a=arms[weapon]
   if(!a.clip||reload||rounds[weapon]>=a.clip)return
   // Allow an early reload tap while the pump is still cycling. The first
   // shell waits for the ejection stroke, the other shells follow one by one.
   if(!reserve[weapon]){
     if(!dry){sound('dry');api.toast?.('没有备弹，请拾取弹药箱或武器',1300)}
     dry=.55;stopFire();return
   }
   if(!auto)stopFire()
   buffered=null
   reloadLength=a.reload*(a.pellets>1?min(reserve[weapon],a.clip-rounds[weapon]):1)
   reload=reloadLength+(a.pellets>1?max(0,cooldown-.135):0)
   sound('load',.63);ui()
 }
 function confirm(message,kind){
   label.textContent=message;cross.classList.add('confirm');mark=.44
   status('impact',kind)
   // Alternate keyframes so repeated hits give separate pulses without
   // reading layout or scheduling a timer on each pellet.
   status('pulse',hud.dataset.pulse==='a'?'b':'a')
 }
 function cast(origin,dir,range,pad=0){
   const ray=new R.Ray(origin,dir)
   const h=world.castRayAndGetNormal(ray,range,true,
     R.QueryFilterFlags.EXCLUDE_DYNAMIC|R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,drive.walker)
   let dist=h?.timeOfImpact??range,part
   for(const p of crowd.targets()){
     const x=p.x-origin.x,y=p.y-origin.y,z=p.z-origin.z
     const t=x*dir.x+y*dir.y+z*dir.z
     if(t<0||t>dist+p.r+pad)continue
     const r=(p.r+pad)**2-x*x-y*y-z*z+t*t
     if(r<0)continue
     const near=max(0,t-sqrt(r))
     if(near<dist){dist=near;part=p}
   }
   const point=origin.clone().addScaledVector(dir,dist)
   const normal=part||!h?null:V().copy(h.normal)
   if(normal&&normal.lengthSq()<.001)normal.copy(dir).negate()
   return {part,point,dist,normal,collider:part?null:h?.collider}
 }
 function record(hit,dir,arm,dist,quantity=1){
   const key=hit.part?hit.part.actorId+'-'+hit.part.index:hit.collider
   if(!key)return false
   let group=hits.get(key)
   if(!group){
     group={...hit,arm,dist,impulse:V(),damage:0}
     hits.set(key,group)
   }
   group.impulse.addScaledVector(dir,arm.force*quantity)
   group.damage+=arm.damage*quantity*(1-.43*min(1,dist/arm.range)**2)
   return true
 }
 function resolve(w){
   let result='',priority=0,contact='',loudness=0,pan=0,kind=''
   for(const hit of hits.values()){
     const {part,point,collider,impulse,damage,arm,normal,dist}=hit
     if(part){
       const {down,severed}=crowd.hit(part,point,impulse,damage,arm.id)
       const precision=part.index===2&&arm.clip
       const level=severed?5:down?4:precision?3:2
       if(level>priority){
         priority=level
         kind=down||severed?'down':precision?'precision':'hit'
         result=severed?'肢体分离':down?'击倒':precision?'精准命中':arm===arms[0]&&sequence>1?sequence+' 连击':'命中'
       }
     }else if(collider?.isValid()){
       const patrol=crowd.law.hitPatrol?.(collider,damage,arm.id)
       const item=!patrol&&props.owns(collider)?props.damage(collider,point,impulse,damage,arm.id):null
       if(item?.broken)crowd.law.report('smash')
       if(item&&priority<=1){priority=1;result=item.label||(item.material+(item.broken?' · 破碎':' · 受损'))}
       if(patrol&&priority<=1){priority=1;result=patrol.disabled?'警车瘫痪':'警车 · '+Math.ceil(patrol.hp)+'%'}
       const name=item?.material||''
       const surface=patrol||collider.parent()?.isKinematic?.()?'metal':
         /木|树/.test(name)?'wood':/玻璃/.test(name)?'glass':/铁|钢/.test(name)?'metal':'stone'
       fx.impact(point,normal,surface,damage,!item&&!patrol&&arm.clip&&!collider.parent())
       const v=.68/(1+dist*.075)
       if(v>loudness){
         contact=surface;loudness=v
         const view=w.viewYaw??w.a
         pan=.77*((point.z-w.z)*cos(view)-(point.x-w.x)*sin(view))/max(1,dist)
       }
     }
   }
   if(contact)sound(contact,loudness,pan)
   if(result){
     if(priority>1)sound(kind==='down'?'confirm':kind==='precision'?'precision':'contact',.67)
     confirm(result,kind||'prop')
   }
   hits.clear()
 }
 function swingBat(w,aim){
   const arm=arms[0],base=V(cos(w.a),0,sin(w.a))
   const origin=V(w.x,w.y+1.05-.31*(w.crouch||0),w.z)
   const dir=aim.clone().sub(origin).normalize()
   if(dir.dot(base)<.32)dir.copy(base)
   // Sample the arc in order of distance from the intended strike. Contact
   // with a wall in the central sweep stops the bat before it reaches a foe.
   const sign=sequence===2?-1:1
   for(const angle of arm.action==='thrust'?[0,-.099,.099]:arm.action==='chop'?[0,-.24,.24]:[0,-.39,.39,-.76,.76]){
     const sweep=dir.clone().applyAxisAngle(up,angle*sign)
     const hit=cast(origin,sweep,arm.range,angle?.22:.29)
     if(sequence===3){sweep.y+=.3;sweep.normalize()}
     if(record(hit,sweep,arm,hit.dist,sequence===3?1.45:1))break
   }
   resolve(w)
 }
 function spread(w){
   if(!weapon)return 0
   const stance=1-.67*(w.ads||0),crouch=1-.21*(w.crouch||0)
   const motion=.012*(w.pace||0)+.009*(w.sprint||0)+(w.airborne?.034:0)+
     .019*min(1,Math.hypot(w.sway||0,w.pitchLag||0)*7)+.012*min(1,w.land||0)
   return ((arms[weapon].pellets>1?(arms[weapon].cone??.047)-.012*(w.ads||0):(arms[weapon].cone??.0041)*stance)+
     motion*(.16+.84*stance)+.012*heat*(.48+.52*stance))*crouch
 }
 function socket(w,port){
   const eye=w.firstPerson||w.closeEye
   if(eye&&(w.viewWeapon??weapon)===weapon){
     const p=port?w.viewEject:w.viewMuzzle
     if(p)return p.clone()
   }
   if(!eye&&w.toolWeapon===weapon){
     const p=port?w.toolEject:w.toolMuzzle
     if(p)return p.clone()
   }
   // A switch and attack can arrive before the next render. Keep the
   // fallback in front of the shooter, never at the previous gun's socket.
   const x=port?.49:weapon===1?.76:1.36,z=.32
   return V(w.x+x*cos(w.a)-z*sin(w.a),w.y+1.19-.31*(w.crouch||0),w.z+x*sin(w.a)+z*cos(w.a))
 }
 function fire(w,aim,camera){
   const arm=arms[weapon],heavy=arm.pellets>1
   const muzzle=socket(w,false)
   const shoulder=V(w.x,w.y+1.18-.31*(w.crouch||0),w.z)
   const anchor=w.firstPerson||w.closeEye?camera.position:shoulder
   const along=muzzle.clone().sub(anchor),span=along.length()
   const cover=cast(anchor,along.normalize(),span)
   const base=aim.clone().sub(muzzle).normalize()
   // A long muzzle can poke through a thin obstacle or extend past a close
   // target. A pre-bore obstruction always wins over the camera's pick.
   blocked=!!(cover.part||cover.collider)
   if(!blocked&&base.x*cos(w.a)+base.z*sin(w.a)<.015){
     const reach=aim.clone().sub(shoulder),range=reach.length()
     if(range>span+.7||reach.x*cos(w.a)+reach.z*sin(w.a)<.01)return false
     const near=cast(shoulder,reach.normalize(),range+.065)
     if(!record(near,reach,arm,near.dist,arm.pellets))return false
     blocked=true
   }
   crowd.law.report('gun');crowd.panic(w.x,w.z)
   if(blocked){
     record(cover,along,arm,cover.dist,arm.pellets)
     resolve(w)
   }else{
     if(!arm.arch)fx.launch(muzzle,base,heavy,camera)
     const right=V().crossVectors(base,up).normalize(),vertical=V().crossVectors(right,base)
     const cone=spread(w),rotation=random()*PI*2
     for(let i=0;i<arm.pellets;i++){
       // Stratified rings keep each blast distinct without an empty centre.
       const radius=cone*(heavy?sqrt((i+random()*.72)/arm.pellets):sqrt(random()))
       const a=rotation+i*2.39996323+(random()-.5)*.36
       const velocity=base.clone().addScaledVector(right,cos(a)*radius)
         .addScaledVector(vertical,sin(a)*radius).setLength(arm.speed)
       projectiles.push({p:muzzle.clone(),velocity,arm,dist:0,trace:i<2})
     }
   }
   if(!heavy&&!arm.arch&&!arm.revolver&&!arm.old)fx.eject(socket(w,true),w.a,false,w.floor??w.y)
   dump=heavy
   return true
 }
 // Sweep every distance travelled this tick. Split longer paths into short
 // chords so gravity and moving targets work even at uneven frame rates.
 function advance(w,dt){
   for(let i=projectiles.length-1;i>=0;i--){
     const bullet=projectiles[i],{p,velocity,arm}=bullet
     let left=dt,done=false
     while(left>1e-6&&!done){
       const t=min(left,.036)
       const delta=velocity.clone().multiplyScalar(t);delta.y-=4.905*t*t
       const length=min(delta.length(),arm.range-bullet.dist),dir=delta.normalize()
       const hit=cast(p,dir,length)
       p.copy(hit.point);bullet.dist+=hit.dist
       done=record(hit,dir,arm,bullet.dist)||bullet.dist>=arm.range-.0001
       velocity.y-=9.81*t;left-=t
     }
     if(!done&&bullet.trace&&dt>0)fx.tracer(p,velocity,arm.pellets>1)
     if(done)projectiles.splice(i,1)
   }
   if(hits.size)resolve(w)
 }
 function sightline(w,camera,u=.5,v=.5){
   const arm=arms[weapon]
   cursor.setFromCamera({x:u*2-1,y:1-v*2},camera)
   const {origin,direction}=cursor.ray
   const range=arm.range+origin.distanceTo(V(w.x,w.y,w.z))
   const actual=cast(origin,direction,range,weapon?0:.16)
   if(!touch||!weapon||actual.part||w.ads<.65||u!==.5||v!==.5)return actual
   // Touch sights only nudge a near miss. Never redirect a hit, rotate
   // the character, follow a downed target or steer through hard cover.
   const edge=cast(origin,direction,min(range,actual.dist),.105)
   const part=edge.part
   if(!part||part.down||edge.dist<1.8||edge.dist>36)return actual
   const nudge=V(part.x,part.y,part.z).sub(origin).normalize()
   if(nudge.dot(direction)<.9994)return actual
   const corrected=cast(origin,nudge,range)
   return corrected.part?.actorId===part.actorId?corrected:actual
 }
 function preview(w,dt){
   const camera=viewCamera
   if(!camera?.isPerspectiveCamera||stowed||!weapon||handsBusy(w)||w.stun||w.loading>.1||
      Math.abs(w.faceGap||0)>.77){
     status('aim','');scan=0;wall=false;return
   }
   scan-=dt
   if(scan>0)return
   scan=w.aimHeld?.048:.125
   // Re-use the actual camera pick and sample the shoulder-to-bore span as
   // well as the first metres beyond it (a shoulder peek can clear a wall).
   const eye=w.firstPerson||w.closeEye
   const muzzle=socket(w,false)
   const start=eye?camera.position:V(w.x,w.y+1.18-.31*(w.crouch||0),w.z)
   const near=muzzle.clone().sub(start),span=near.length()
   const pick=sightline(w,camera),path=pick.point.clone().sub(muzzle),range=path.length()
   const contact=span>.001&&cast(start,near.normalize(),span)
   const obstruction=!contact?.collider&&range>.035&&cast(muzzle,path.normalize(),min(range-.023,2.25))
   wall=!!(contact?.collider||obstruction?.collider||
     (pick.collider&&range<.65&&!contact?.part))
   status('aim',wall?'blocked':(contact?.part||pick.part||obstruction?.part)?'aligned':'')
 }
 function startFire(w,camera){
   if(!camera||handsBusy(w)||queued>=0)return false
   if(stowed){
     holster(w,false)
     cooldown=max(cooldown,.232)
   }
   trigger=camera
   status('firing','yes')
   if(attack(w,camera))return true
   // Keep one late tap (roughly four to seven frames) until the bolt locks.
   // No recursive timeouts. Simulation time freezes when the game pauses.
   const wait=max(cooldown,reload)
   if(trigger&&wait>0&&wait<.123)buffered={camera,life:.132}
   return false
 }
 function attack(w,camera,u=.5,v=.5){
   if(stowed){holster(w,false);return false}
   if(cooldown>0||pending||queued>=0||handsBusy(w))return false
   // When running towards the lens the muzzle starts out facing away.
   // Commit one press to the turn, then shoot from the real weapon once
   // it has cleared the shoulder. Re-evaluate cover at that instant.
   if(!w.firstPerson&&Math.abs(w.faceGap||0)>.57){
     if(!buffered?.turn)buffered={turn:true,camera,u,v,life:.47}
     w.fireTurn=buffered.life
     return false
   }
   if(reload){
     if(!(arms[weapon].pellets>1)||!rounds[2])return false
     reload=0;ui()
   }
   if(weapon&&!rounds[weapon]){fill(true);return false}
   const arm=arms[weapon]
   const aim=sightline(w,camera,u,v).point
   draw=0
   if(!weapon){
     sequence=chain?sequence%3+1:1
     chain=.89;swing=arm.action?min(.66,.88*arm.delay):.435;pending=aim
   }
   else{
     const muzzle=socket(w,false)
     if(!fire(w,aim,camera))return false
     const dx=aim.x-muzzle.x,dz=aim.z-muzzle.z
     const offset=Math.atan2(dz,dx)-(w.viewYaw??w.a)
     w.pan=blocked?0:Math.atan2(sin(offset),cos(offset))
     w.elevation=blocked?-(w.aim||0):Math.atan2(aim.y-muzzle.y,Math.hypot(dx,dz))
     rounds[weapon]--;ui();shotAge=0;shotNumber++
     status('burst',shotNumber%2?'a':'b')
     const brace=(1-.33*(w.ads||0))*(1-.23*(w.crouch||0))
     kick=(arm.kick??(weapon===2?.096:.041))*brace*(1+.25*heat)
     // A repeatable lateral climb with a small organic variation.
     yaw=(sin(shotNumber*1.77)*.25+.07+(random()-.5)*.18)*kick
     heat=min(1.48,heat+(arm.form?arm.kick*6:weapon===2?.84:.49))
   }
   w.practice?.shot?.()
   buffered=null
   cooldown=arm.delay+(!weapon&&sequence===3?.17:0);sound(arm.arch?'arrow':arm.form&&!arm.old&&arm.pellets===1?'pistol':arm.id,arm.form?.78:1)
   sync(w)
   return true
 }
 function sync(w,firstFrame=false){
   const arm=arms[weapon],heavy=arm.pellets>1
   // A slow frame can span the entire muzzle pulse. Sample the firing
   // pose once, without extending cooldowns or slowing down the bullet.
   const action=firstFrame?min(.032,shotAge):shotAge
   const progress=reload?max(0,1-reload/reloadLength):0
   w.reloadProgress=progress
   w.shellProgress=heavy&&reload?max(0,reloadLength-reload)/arm.reload%1:0
   w.loading=smooth(progress,0,.14)*(1-smooth(progress,.83,1))
   w.holstered=stowed
   w.fireTurn=buffered?.turn?buffered.life:0
   w.armKey=arm.key;status('model',arm.key);w.weapon=stowed?-1:weapon;w.ammo=rounds[weapon];w.capacity=arm.clip||0;w.reserve=reserve[weapon]
   w.shotNumber=shotNumber;w.spread=stowed?0:spread(w)
   w.combo=sequence
   w.draw=smooth(draw,0,.232)
   w.swing=sin(PI*swing/(arm.action?min(.66,.88*arm.delay):.435))
   w.recoil=action>.84?0:(heavy?1.12:1)*exp(-action*(heavy?8.4:14.8))
   w.flash=blocked||arm.arch?0:1-smooth(action,.027,heavy?.089:.068)
   w.pull=1-smooth(action,.03,.14)
   w.slide=weapon===1?max(1-smooth(action,.029,.095),
     !rounds[weapon]?1-smooth(progress,.85,.91):smooth(progress,.78,.83)*(1-smooth(progress,.85,.91))):0
   w.pump=heavy?smooth(shotAge,.216,.342)*(1-smooth(shotAge,.415,.558)):0
   // Damped kick rises quickly, returns through a small undershoot and
   // converges to the precise pre-shot aim rather than drifting the input.
   const phase=action*(heavy?12.4:19.3)
   const recovery=(.17+1.94*sin(phase+.084))*exp(-phase*.88)
   w.kickPitch=kick*recovery;w.kickYaw=yaw*recovery
   w.pointing=weapon?(1-smooth(shotAge,.109,.41))*(1-w.loading):0
   // Stay squared to the lens through a pump stroke or rapid follow-up.
   // A held S during a shot must not spin the actor around between rounds.
   w.fireFacing=!stowed&&!!weapon&&!handsBusy(w)&&(!!trigger||shotAge<(heavy?.83:.52))
   const height=viewCamera?.fov&&typeof innerHeight==='number'?viewport.height:0
   if(height&&viewCamera?.fov)w.aimGap=max(4,min(56,Math.round(
     3+height*.5*w.spread/Math.tan(viewCamera.fov*PI/360)+w.recoil*7)))
   status('action',stowed?'':reload?'reload':queued>=0?'switch':w.fireTurn?'turn':heavy&&cooldown?'pump':!weapon&&swing?'swing':'')
   if(reload||heavy&&cooldown){
     const progressArc=reload?progress:1-cooldown/arm.delay
     hint('--feed',Math.round(progressArc*100)+'%')
   }
 }
 function tick(w,dt){
   if(handsBusy(w)){
     // Release both hands. Already fired projectiles and spent rounds keep
     // their history; no cached tap or interrupted reload can resume on land.
     const interrupted=reload>0
     freeHands()
     if(interrupted)ui(false)
   }
   draw=max(0,draw-dt);dry=max(0,dry-dt);chain=max(0,chain-dt)
   const left=cooldown
   cooldown=max(0,cooldown-dt)
   if(reload>0){
     const last=max(0,reloadLength-reload)
     reload=max(0,reload-dt)
     const elapsed=reloadLength-reload,unit=arms[weapon].reload
     if(arms[weapon].pellets>1){
       const loaded=t=>Math.floor(t/unit+.302)
       const n=loaded(elapsed)-loaded(last)
       if(n>0){const count=min(n,reserve[2],arms[2].clip-rounds[2]);rounds[2]+=count;reserve[2]-=count;sound('shell');ui()}
     }else if(last<unit*.71&&elapsed>=unit*.71)sound('shell')
     if(!reload){
       if(arms[weapon].pellets===1){
         const count=min(reserve[weapon],arms[weapon].clip-rounds[weapon])
         rounds[weapon]+=count;reserve[weapon]-=count
       }
       ui();sound('lock',.7)
     }
   }
   if(mark>0&&(mark-=dt)<=0)unmark()
   swing=max(0,swing-dt)
   if(pending&&swing<=(arms[weapon].action?min(.66,.88*arms[weapon].delay)*.53:.25)){swingBat(w,pending);pending=null}
   const previous=shotAge
   shotAge+=dt;heat*=exp(-dt*3.74)
   if(dump&&shotAge>=.306){
     fx.eject(socket(w,true),w.a,true,w.floor??w.y)
     sound('pump',.93);dump=false
   }
   if(arms[weapon].pellets>1&&previous<.477&&shotAge>=.477)sound('lock')
   if(queued>=0&&cooldown<=.12&&!pending)select(queued)
   sync(w,previous===0&&dt<=.08)
   fx.step(dt)
   if(projectiles.length)advance(w,dt)
   if(dt>0&&(trigger||buffered)&&!cooldown&&!pending&&(!reload||arms[weapon].pellets>1&&rounds[2])){
     if(attack(w,trigger||buffered.camera,buffered?.u,buffered?.v)&&left>0)
       cooldown=max(.001,cooldown-min(.075,dt-left))
   }
   if(buffered&&(buffered.life-=dt)<=0)buffered=null
   preview(w,dt)
 }
 function blood(){
   gore=!gore
   try{localStorage.setItem('pelican.blood',gore?'on':'off')}catch{}
   ui(false);api.toast(gore?'血迹与肢体分离已开启':'血迹与肢体分离已关闭')
 }
 ui(false)
 return {equip,tick,clear,select,holster,warm:fx.warm,cycle,drop,recover,loadout,attack,startFire,stopFire,blood,fill,sound,get gore(){return gore}}
}
