import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {weapons} from './defenseCatalog.js'
import {viewport} from '../viewport.js'

const {min,max,atan2,cos,sin,PI,hypot,round}=Math
const wrap=a=>atan2(sin(a),cos(a))
const V=(...a)=>new T.Vector3(...a)
const text=(e,s)=>{if(e.textContent!==s)e.textContent=s}
const exerciseKey='wata6.training.1'

// A compact firing range with its own simulated targets. Rounds are stopped
// by the live world colliders and can only score against exercise drones.
export function createRange({scene,drive,terrain,api,eco,current,active,isolated}){
 const root=new T.Group()
 root.name='Exercise / target range'
 scene.scene.add(root)
 const hud=document.createElement('aside')
 hud.id='rangeHud';hud.hidden=true
 hud.innerHTML=`<div id="unitInfo"><b></b><span></span><progress></progress></div>
 <div id="rangeActions"><button id="changeMark">切目标 <kbd>Tab</kbd></button>
 <button id="counter">干扰</button><button id="serviceGun">装填 <kbd>R</kbd></button>
 <button id="swapGun"></button><button id="salvo">开火 <kbd>空格</kbd></button></div>
 <button id="tryRange">开始演练</button><div id="targetSight"><i></i><b></b></div>`
 document.body.append(hud)
 const $=s=>hud.querySelector(s),sight=$('#targetSight'),info=$('#unitInfo'),ammo=$('#swapGun'),counter=$('#counter'),reloadBtn=$('#serviceGun'),restart=$('#tryRange')
 let record={wins:0,best:0},session,held=false,time=0,nextFire=0,deflect=0,shield=0
 if(!isolated)try{
   const r=JSON.parse(localStorage.getItem(exerciseKey))
   if(r&&Number.isSafeInteger(r.wins)&&Number.isSafeInteger(r.best))record=r
 }catch{}
 const material=(color,light=false)=>light?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.26,roughness:.5})
 const body=material(0x3c4148),gold=material(0xff7425),orange=material(0xff802d,true),light=material(0xffebaa,true),aqua=material(0x6afafa,true)
 const mesh=(parent,g,m,x=0,y=0,z=0)=>{
   const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
 }
 const drones=[],spark=[],rounds=[]
 function init(){
   if(drones.length)return
   for(let i=0;i<3;i++){
     const g=new T.Group(),rotor=new T.Group()
     root.add(g);g.add(rotor)
     mesh(g,new T.OctahedronGeometry(.658,1),gold).scale.set(1,.66,1)
     mesh(g,new T.SphereGeometry(.265,10,6),body,0,-.3,0)
     mesh(g,new T.TorusGeometry(.694,.046,6,28),orange).rotation.x=PI/2
     for(const s of [-1,1]){
       mesh(g,new T.BoxGeometry(2.58,.13,.18),body).rotation.y=s*.785
       for(const v of [-1,1]){
         const x=.87*s,z=.87*v
         mesh(g,new T.TorusGeometry(.505,.057,6,18),body,x,.076,z).rotation.x=PI/2
         mesh(g,new T.CylinderGeometry(.112,.076,.33,9),gold,x,.1,z)
         mesh(g,new T.SphereGeometry(.068,6,5),orange,x,-.09,z)
       }
     }
     mesh(rotor,new T.BoxGeometry(1.18,.066,.086),light,0,.5,0)
     g.visible=false;drones.push({g,rotor,i})
   }
   const pellet=new T.SphereGeometry(.12,6,5)
   for(let i=0;i<36;i++){
     const o=mesh(root,pellet,light);o.visible=false;rounds.push({o,dir:V()})
   }
   const g=new T.OctahedronGeometry(.12,0)
   for(let i=0;i<68;i++){const o=mesh(root,g,i%3===0?light:orange);o.visible=false;spark.push({o,v:V()})}
 }
 function burst(pos,count,scale=1,tint=null){
   for(let i=0;i<count;i++){
     const s=spark.find(v=>!v.o.visible)
     if(!s)break
     s.o.position.copy(pos);s.o.visible=true;s.o.material=tint||(i%3?orange:light);s.life=.21+Math.random()*.43
     s.v.randomDirection().multiplyScalar((3+Math.random()*11)*scale);s.v.y+=3
     s.scale=scale
   }
 }
 let buffer
 function effect(loud,hit=false){
   const io=api.sound?.()
   if(!io)return
   const {ctx,bus}=io,t=ctx.currentTime
   if(!buffer){
     buffer=ctx.createBuffer(1,round(ctx.sampleRate*.55),ctx.sampleRate)
     const data=buffer.getChannelData(0)
     for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   const a=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),vol=ctx.createGain()
   a.buffer=buffer;filter.type='lowpass'
   filter.frequency.setValueAtTime(hit?4500:loud?1750:3350,t)
   filter.frequency.exponentialRampToValueAtTime(74,t+(loud?.33:.108))
   vol.gain.setValueAtTime(loud?.37:.14,t);vol.gain.exponentialRampToValueAtTime(.0001,t+(loud?.46:.148))
   a.connect(filter);filter.connect(vol);vol.connect(bus);a.start(t)
 }
 const player=()=>session?.d
 const can=()=>session&&active()&&player()===current()&&!player().world.foot&&!api.paused()&&!document.querySelector('dialog[open]')
 const slot=()=>session.slots[session.slot]
 const gun=()=>weapons[slot().id]
 const origin=()=>{
   const d=player(),w=d.world,u=d.unit
   return V(w.x,w.y+(u.region==='mesa'?1.98:u.region==='reef'?u.type==='sub'?1.26:2.22:.06),w.z)
 }
 function reset(){
   held=false;hud.hidden=true;root.visible=false;session=null;sight.hidden=true
   for(const a of [...rounds,...spark])a.o.visible=false
   for(const m of drones)m.g.visible=false
 }
 function mark(i){
   if(!session)return
   const t=drones[i],d=player(),w=d.world
   t.serial=(t.serial||0)+1
   const air=d.region==='alps',sea=d.region==='reef',base=air?108:sea?62:41
   const r=base*(1+i*.279)+max(0,d.speed)*(air?2.65:.52)
   const a=w.a+[0,-.218,.224][i],y=air?12+i*3:sea?6+i:3.15+i*.73
   t.base=origin().add(V(cos(a)*r,y,sin(a)*r))
   t.phase=time;t.facing=a;t.scale=air?2.34:sea?1.53:1
   t.hp=66+session.wave*12;t.g.visible=true;t.g.scale.setScalar(t.scale)
   t.g.position.copy(t.base)
 }
 function populate(){
   session.lock=0;session.target=0
   for(let i=0;i<3;i++)mark(i)
 }
 function start(d,sortie='free',index=0){
   reset();init()
   const trial=sortie==='practice'
   session={d,trial,slot:index,hits:0,kills:0,wave:1,score:0,target:0,lock:0,hp:d.unit.armor,
     slots:d.unit.guns.map(id=>({id,left:weapons[id][1],until:0})),last:V(d.world.x,d.world.y,d.world.z),
     pulse:6,remaining:trial?100:0,result:'',ref:d.unit.code+'-'+Date.now().toString(36)}
   nextFire=time=shield=deflect=0
   if(trial)populate()
   hud.hidden=false;hud.dataset.hits='0'
   restart.hidden=trial;restart.textContent='开始演练'
   updateHud()
   api.toast(d.unit.name+'　·　'+(trial?'拦截两波靶机　空格开火　M 换装':'自由驾驶　·　空格试射'),2200)
 }
 function next(){
   for(let i=1;i<=3;i++){
     const j=(session.target+i)%3
     if(drones[j].g.visible){session.target=j;session.lock=0;break}
   }
 }
 function finish(win){
   const r=session
   r.result=win?'演练完成':'演练结束'
   r.trial=false;held=false
   if(win){
     record.wins++;record.best=max(record.best,r.score)
     if(!isolated)try{localStorage.setItem(exerciseKey,JSON.stringify(record))}catch{}
     const prize=eco.exercise(r.ref,140+r.score)
     api.toast('获得演练勋章　·　+'+prize+'　·　最高分 '+record.best,3100)
   }
   for(const t of drones)t.g.visible=false
   for(const a of rounds)a.o.visible=false
   restart.hidden=false;restart.textContent='重新演练'
 }
 function reload(){
   const s=slot(),arm=gun()
   if(!s.until&&s.left<arm[1])s.until=time+arm[4]
 }
 function command(id){
   if(!can())return
   api.gesture()
   if(id==='changeMark')next()
   if(id==='swapGun'){session.slot=1-session.slot;nextFire=time+.12}
   if(id==='serviceGun')reload()
   if(id==='tryRange'){start(player(),'practice',session.slot);return}
   if(id==='counter'&&deflect<=time){
     shield=time+3.6;deflect=time+8.5
     burst(origin(),32,1.52,aqua)
   }
   updateHud()
 }
 const bindings={Space:'salvo',KeyM:'swapGun',Tab:'changeMark',KeyR:'serviceGun',KeyZ:'counter'}
 window.addEventListener('keydown',e=>{
   const id=bindings[e.code]
   if(!id||!can()||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
   e.stopImmediatePropagation();e.preventDefault()
   if(id==='salvo'){if(!held){held=true;shoot()}}
   else if(!e.repeat)command(id)
 },true)
 window.addEventListener('keyup',e=>{if(e.code==='Space')held=false},true)
 window.addEventListener('blur',()=>held=false)
 for(const b of hud.querySelectorAll('button')){
   if(b.id!=='salvo')b.onclick=()=>{b.blur();command(b.id)}
   else{
     b.onpointerdown=e=>{if(can()){e.preventDefault();api.gesture();held=true;b.setPointerCapture(e.pointerId);shoot()}}
     b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>held=false
     b.onclick=e=>{if(e.detail===0&&can())shoot()}
   }
 }
 function shoot(){
   const r=session,d=r.d,w=d.world,arm=gun(),s=slot(),a=rounds.find(b=>!b.o.visible)
   if(time<nextFire||s.until||!s.left||!a)return
   const t=r.trial?drones[r.target]:null,p=origin(),target=t?.g.position
   if(t&&r.lock<.55)return
   nextFire=time+arm[2];s.left--
   if(!s.left)reload()
   const heavy=arm[3]>44
   a.target=t;a.serial=t?.serial;a.hostile=false;a.damage=arm[3];a.guided=arm[5]==='追踪弹'||arm[5]==='水下弹'
   a.speed=(heavy?119:206)+Math.abs(d.speed)*1.3;a.life=3.7
   if(target)a.dir.copy(target).sub(p).normalize()
   else a.dir.set(cos(w.a),.026,sin(w.a)).normalize()
   a.o.position.copy(p).addScaledVector(a.dir,r.d.region==='reef'?5.4:3.8)
   a.o.material=light;a.o.visible=true
   const scale=heavy?1.92:.96
   a.o.scale.set(scale,scale,scale*7)
   a.o.lookAt(a.o.position.clone().add(a.dir))
   burst(a.o.position,heavy?12:3,scale*.44)
   d.unitPose.kick=1
   effect(heavy)
 }
 function collision(a,dt){
   const pos=a.o.position,step=a.speed*dt
   a.life-=dt
   const t=a.target,aim=a.hostile?origin():t?.g.visible&&a.serial===t.serial?t.g.position:null
   if(aim&&a.guided)a.dir.lerp(aim.clone().sub(pos).normalize(),min(1,dt*18)).normalize()
   const ray=new R.Ray(pos,a.dir)
   const wall=drive.world.castRay(ray,step,true,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,drive.shape)
   const hit=aim&&new T.Line3(pos,pos.clone().addScaledVector(a.dir,step)).closestPointToPoint(aim,true,V()).distanceTo(aim)<(a.hostile?2.4:t.scale*2.6)
   if(wall||a.life<0||hit){
     a.o.visible=false
     if(wall||!hit){if(wall)burst(pos,3,.5);return}
     if(a.hostile){
       if(shield<time)session.hp=max(0,session.hp-13)
       burst(aim,12,1,shield>=time?aqua:orange)
       return
     }
     t.hp-=a.damage;session.hits++;hud.dataset.hits=String(session.hits)
     burst(aim,t.hp<=0?24:6,t.scale)
     if(t.hp<=0){
       effect(true,true);t.g.visible=false;session.score+=40;session.kills++
       if(session.kills===6)finish(true)
       else if(session.kills===3){session.wave++;session.remaining+=18;populate();api.toast('第二波 · 靶机加速')}
       else next()
     }
     return
   }
   pos.addScaledVector(a.dir,step)
 }
 function updateHud(){
   const r=session,s=slot(),a=gun(),u=r.d.unit
   text(info.firstChild,u.name+'　·　'+(r.trial?'第 '+r.wave+' 波　'+r.kills+' / 6　'+Math.ceil(r.remaining)+' s':r.result||'自由驾驶'))
   text(info.children[1],r.result?r.score+' 分　/　勋章 '+record.wins:'装甲 '+r.hp+'　·　'+(r.trial?'来袭 '+Math.ceil(max(0,r.pulse-time))+' s':'武器试射'))
   info.lastChild.value=r.hp/u.armor
   text(ammo,a[0]+'　'+s.left+'/'+a[1]+'　⇄')
   text(counter,time<shield?'防护中':deflect>time?Math.ceil(deflect-time)+' s':'干扰 Z')
   text(reloadBtn,s.until?'装填 '+max(0,s.until-time).toFixed(1):'装填 R')
   counter.disabled=time<deflect;reloadBtn.disabled=!!s.until||s.left===a[1]
 }
 function tick(d,dt,paused){
   if(!d.unit){if(session)reset();return}
   if(player()!==d)start(d)
   const r=session,w=d.world
   if(paused||w.foot||!active()){held=false;return}
   time+=dt
   const jump=V(w.x,w.y,w.z).sub(r.last)
   if(jump.length()>110){
     for(const t of drones)if(t.base)t.base.add(jump)
     for(const a of [...rounds,...spark])if(a.o.visible)a.o.position.add(jump)
   }
   r.last.set(w.x,w.y,w.z)
   for(const s of r.slots)if(s.until&&time>=s.until){s.until=0;s.left=weapons[s.id][1]}
   const p=origin()
   if(r.trial){
     r.remaining-=dt
     for(const t of drones){
       if(!t.g.visible)continue
       const age=(time-t.phase),s=t.scale*min(age*2,1),z=sin(age*(.54+r.wave*.19)+t.i)*s*3.4
       t.g.position.copy(t.base).add(V(-sin(t.facing)*z,sin(age*1.7)*s*.65,cos(t.facing)*z))
       t.g.rotation.z=.13*sin(time*3+t.i);t.rotor.rotation.y=time*13
       const v=t.g.position.clone().sub(p)
       if(v.length()>max(135,d.speed*5.9+186)||v.x*cos(w.a)+v.z*sin(w.a)<10)mark(t.i)
     }
     const pos=drones[r.target].g.position,v=pos.clone().sub(p)
     const az=wrap(atan2(v.z,v.x)-w.a)
     d.unitPose.turn+=wrap(az-d.unitPose.turn)*min(1,dt*5.4)
     d.unitPose.tilt=min(.33,atan2(v.y,hypot(v.x,v.z)))
     r.lock=min(1,r.lock+dt*3.2)
     if(r.pulse<time){
       const a=rounds.find(a=>!a.o.visible)
       if(a){
         a.hostile=a.guided=true;a.target=null;a.speed=max(17,v.length()/1.8);a.life=3.2
         a.o.material=orange;a.o.visible=true;a.o.position.copy(pos);a.o.scale.setScalar(2.2);a.dir.copy(v).normalize().negate()
       }
       r.pulse=time+6
     }
     if(r.remaining<=0||r.hp<=0)finish(false)
   }
   if(held)shoot()
   d.unitPose.kick*=Math.exp(-dt*10)
   for(const a of rounds)if(a.o.visible)collision(a,dt)
   for(const a of spark)if(a.o.visible){
     a.life-=dt;a.v.y-=12*dt;a.o.position.addScaledVector(a.v,dt);a.o.visible=a.life>0
     a.o.scale.setScalar(max(0,a.life)*a.scale*1.65)
   }
   updateHud()
 }
 function render(course,camera,warming){
   const show=!!session&&!warming&&course?.unit===player().unit&&!course.world?.foot&&active()
   root.visible=show;hud.hidden=!show
   sight.hidden=true
   if(!show||!session.trial)return
   const target=drones[session.target],v=target.g.position.clone().project(camera)
   if(v.z>1||v.z<0||Math.abs(v.x)>.98||Math.abs(v.y)>.98)return
   sight.hidden=false
   sight.style.left=viewport.width*(1+v.x)*.5+'px'
   sight.style.top=viewport.height*(1-v.y)*.5+'px'
   sight.dataset.locked=+(session.lock>=.55)
   text(sight.lastChild,(session.lock<.55?'捕获中':round(target.g.position.distanceTo(origin()))+' m')+' · '+target.hp)
 }
 return {record:()=>record,start,tick,render}
}
