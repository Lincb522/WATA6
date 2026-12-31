import {airProfile,airShot,serviceTrack} from '../airLandings.js'
import {arrivalPose} from './arrivalCast.js'
import {viewport} from '../viewport.js'
import {arrivalSounds} from './arrivalEffects.js'
const {sin,cos,min,max,hypot,round}=Math
const lerp=(a,b,k)=>a+(b-a)*k
const smooth=(a,b,x)=>{const k=min(1,max(0,(x-a)/(b-a)));return k*k*(3-2*k)}
export const boardingEnd=16.4
export function arrivalLens(f,aspect=viewport.width/viewport.height){
 const scene=f.course.arrivalShot
 if(!scene||!f.course.aircraft)return
 const {part,roll,progress,t}=scene
 const m=f.course.aircraft,L=m.length,B=m.span,H=m.clearance,R=m.radius
 const c=cos(f.yaw),s=sin(f.yaw),ground=-H-.09
 const spec=airProfile(f.course)
 function tracking(index,u){
   const tag=spec.beats[index]
   lens(tag,...airShot(tag,u,[L,H+R*2,B],ground,spec.side))
 }
 const local=([x,y,z])=>[x*c+z*s,y,z*c-x*s]
 function lens(n,eye,aim,fov){
   const k=max(1,(1.62/aspect)**.8)
   f.cam=local(eye.map((a,i)=>lerp(aim[i],a,k)))
   f.at=local(aim)
   f.fov=fov;f.focus=hypot(...eye.map((a,i)=>(a-aim[i])*k))
   f.aperture=.025;f.watch=f.roll=0;f.film=true
   f.course.arrivalCut=n
 }
 if(part==='gate'){
   const p=arrivalPose(m,t,scene.role)
   const offset=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z]
   const variation=spec.stand
   const service=f.course.airLanding
   // Follow the actual equipment coming to the parking stand. The middle
   // shots stay on the actor's side of the cabin and match the door sill.
   if(t<3.05&&variation==='bags'){
     const k=smooth(0,3.05,t)
     lens('baggage',offset(p.cart,4+2*k,1.39+1.6*k,-7),offset(p.cart,0,1,-1.84),42)
   }else if(t<3.05&&variation==='crew'){
     lens('marshal',offset(p.greeter,-3.9-.52*t,1.26+.41*t,-3),offset(p.greeter,1.26,1,.65),43)
   }else if(t<3.05&&variation==='arrival'){
     lens('sill',offset(p.foot,3.4+t,1.46+t,-4),offset(p.stairs,.4,-.24,.1),42)
   }else if(t<3.05&&service&&['ramp','bus','escort'].includes(variation)){
     const {x,z}=serviceTrack(service),u=smooth(0,3,t)
     lens('dispatch',[x-7.4+u,ground+3+u*1.41,z+6.72],[x,ground+1.04,z],38)
   }else if(t<3.05){
     const u=smooth(0,3.6,t)
     // Keep the camera on the apron side of the floodlight towers.
     const front=min(.316*L+11.5,L*(.97-.19*u))
     lens('gate',[front-3*u,4+.204*L-2*u,-B*(.93+.1*u)],[.075*L,0,-R-.06*B],38)
   }else if(t<6.15){
     const u=smooth(3,6.5,t)
     lens('door',offset(p.door,3.85-.7*u,1.8-.36*u,-5.1-.8*u),offset(p.lead,0,.98,.12),32)
   }else if(t<11.7){
     const u=smooth(5.95,12,t)
     const wide=variation==='ramp'||variation==='escort'
     const reverse=variation==='bags'||variation==='crew'
     lens('stairs',offset(p.lead,(reverse?-1:1)*(4.8-.9*u),1.43+.59*u+(wide?2.6:0),-3.87-.43*u),offset(p.lead,0,.88,0),wide?41:32)
   }else if(t<14.6){
     const u=smooth(11.6,14.8,t)
     lens('welcome',offset(p.lead,3.7-.9*u,1.29,-3.57+.76*u),offset(p.lead,-.2,.99,0),32)
   }else{
     tracking(2,smooth(14.6,17.9,t))
   }
 }else if(part==='taxi'){
   const u=progress
   if(u<.36)tracking(2,u/.36)
   else if(u<.79)lens('taxi',[L*(.95-.34*u),2+.14*B,1.02*B],[.1*L,0,0],37)
   else lens('stand',[.82*L,ground+3.5+.13*L,-B*(.84-.18*u)],[.183*L,0,0],41)
 }else if(roll< -8.5){
   tracking(0,smooth(-21,-8,roll))
 }else if(roll< -2.1){
   tracking(1,smooth(-9,-1.95,roll))
 }else if(roll<2.18){
   const u=smooth(-2.4,2.6,roll)
   const above=max(0,f.y-f.course.world.floor+ground)
   lens('wheels',[L*(-.26+.18*u),ground+.63+.48*u-min(3.2,above*.7),-B*.4-2.1],
     [-L*.044,ground+1.4+R*.24,-min(B*.097,R*1.62)],35)
   f.roll=.0045*max(0,1-Math.abs(roll)*1.65)*sin(roll*24)
 }else if(roll<8.2){
   const u=smooth(1.6,9,roll)
   lens('nose',[max(L,B)*(1.22-.12*u),ground+1.65+.052*L,-min(33,B*(.76+.22*u))],[L*.07,.16*R,0],39)
 }else{
   const u=smooth(8,45,roll)
   lens('braking',[-max(B,L)*1.24,.31*B+.2*B*u,B*(.19-.47*u)],[.02*L,0,0],36)
 }
}
// The film is driven by the aircraft state, not by elapsed page time. Changing
// playback speed scales simulation steps; it never moves a wheel to a new path.
export function createDirector(api,hud){
 const band=document.createElement('div')
 band.id='arrivalFilm';band.hidden=true
 band.innerHTML=`<div class="airSlug"><svg viewBox="0 0 32 25" aria-hidden="true"><path d="M0 4 14 9 30 2Q34 5 23 11L10 18 4 17l5-4L0 7ZM15 17l9-4-3 10h-4Z"/></svg> WATA AIR <b></b></div>
 <div id="arrivalRoute"></div>
 <div id="arrivalPlace"><em></em><strong></strong><div></div></div>
 <div id="arrivalStatus"><i></i><strong></strong><span></span></div>`
 document.body.append(band)
 const [slug,route,place,status]=band.children
 const sound=arrivalSounds(api)
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text}
 function show(run){
   if(!band.hidden)return
   const {plan,t}=run
   document.body.classList.add('arrival-mode')
   band.hidden=false
   slug.lastElementChild.textContent=t.code+'　/　'+t.variant
   route.textContent=plan.from.iata+'　⟶　'+plan.to.iata+'　 ·　'+t.destination
   api.clear();api.dismiss();api.outside()
   if(api.paused())api.pause(false)
   run.d.watch=false;run.d.windowSide=0
 }
 function hide(d){
   band.hidden=true
   document.body.classList.remove('arrival-mode')
   sound.stop()
   if(d){d.arrivalShot=null;d.arrival=null}
   delete hud.dataset.arrival
   delete hud.dataset.contact
 }
 function draw(run){
   const {d,t,plan,phase,taxi}=run
   const a=d.arrivalShot
   if(!a){
     if(d.landingState?.main)sound.update(d)
     else sound.stop()
     return
   }
   const {part,roll}=a
   if(hud.dataset.arrival!==part)hud.dataset.arrival=part
   const gear=part==='final'?d.landingState:null
   const gearName=gear?gear.nose?'nose':gear.main?'main':'airborne':'park'
   if(hud.dataset.contact!==gearName)hud.dataset.contact=gearName
   const parked=part==='gate',end=parked&&a.t>=11.48
   const intro=part==='final'&&roll< -9
   const card=end?'finish':intro?'arrival':''
   if(band.dataset.title!==card){
     band.dataset.title=card
     if(card){
       place.children[0].textContent=end?'FLIGHT COMPLETE   /   '+plan.to.iata:'FINAL APPROACH   /   '+plan.to.iata
       place.children[1].textContent=(end?'抵达':'飞往')+t.destination
       place.children[2].textContent=end
         ?t.code+'  ·  '+t.passengers+' 位旅客  ·  '+(t.role==='passenger'?'欢迎抵达':run.skipped?'体验航班完成':'执飞报酬 +$'+t.wage)
         :t.model+'  ·  '+plan.from.name+'  →  '+t.destination
     }
   }
   set(status.children[1],phase)
   let info
   if(parked)info='机位 '+taxi.gate+'　·　'+t.passengers+' 位旅客'
   else if(taxi)info=round(d.speed*1.94384)+' kt　·　距机位 '+round(taxi.remaining)+' m'
   else{
     const height=max(0,round((d.world.y-d.world.floor-d.world.clearance-.09)*3.28084))
     info=round(d.speed*1.94384)+' kt　·　'+(roll<0?'离地 '+height+' ft':gear?.reverse>.05?'反推 '+round(gear.reverse*100)+'%':gear?.nose?'地面滑跑':'主轮承重')
   }
   set(status.lastElementChild,info)
   band.style.setProperty('--filmFade',String(parked?smooth(15.94,boardingEnd,a.t):0))
   sound.update(d,a)
 }
 return {show,hide,draw}
}
