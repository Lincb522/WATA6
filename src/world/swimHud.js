import {lungs,swimOrder,releaseSwim} from './swim.js'
const $=id=>document.getElementById(id)
const field=(el,name,value)=>{if(el.dataset[name]!==value)el.dataset[name]=value}
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const icons={
 fast:'<path d="M3 19q2-2 4 0t4 0 4 0 5 0M3 15l8-6 5 4 5 1M11 9l-3-4 5-2"/><circle cx="18" cy="8" r="2"/>',
 down:'<path d="M3 5q2-2 4 0t4 0 4 0 5 0M12 9v12m-6-6 6 6 6-6"/>',
 up:'<path d="M3 5q2-2 4 0t4 0 4 0 5 0M12 21V9m-6 6 6-6 6 6"/>',
 surface:'<path d="M4 18q2-2 4 0t4 0 4 0 4 0M12 14V3m-6 6 6-6 6 6"/>'
}
export function swimHud(api,journey,goAshore){
 const hud=$('onFoot'),actions=$('footActions')
 const shore=document.createElement('button')
 shore.id='landTender';shore.className='glass';shore.textContent='靠岸'
 shore.title='通过码头上岸';shore.hidden=true
 shore.onclick=e=>{e.currentTarget.blur();api.gesture();goAshore()}
 $('dismount').after(shore)
 const meter=document.createElement('div')
 meter.id='swimMeters'
 meter.innerHTML='<div><b></b><small></small></div><label>氧气<i><u></u></i><b></b></label><label>体力<i><u></u></i><b></b></label>'
 hud.append(meter)
 const bars=Array.from(meter.querySelectorAll('label'))
 const actor=()=>journey.state?.world
 const active=()=>{
   const w=actor()
   return w?.foot&&w.swimming&&!w.boarding&&!journey.browsing
 }
 const run=$('sprint'),defaultIcon=run.querySelector('svg').innerHTML
 function button(id,name,title,shortcut,icon,dir){
   const el=document.createElement('button')
   el.id=id;el.className='swimAction glass';el.title=title;el.setAttribute('aria-label',title)
   el.innerHTML='<svg viewBox="0 0 24 24">'+icons[icon]+'</svg><span>'+name+'</span><kbd>'+shortcut+'</kbd>'
   el.onpointerdown=e=>{
     if(e.button!==0||!active())return
     api.gesture();if(api.paused())api.pause(false)
     el.setPointerCapture(e.pointerId)
     swimOrder(actor(),dir,true)
   }
   el.onclick=e=>{
     e.currentTarget.blur()
     if(!e.detail&&active()){swimOrder(actor(),dir,true);releaseSwim(actor(),dir)}
   }
   el.onpointercancel=el.onpointerup=el.onlostpointercapture=()=>releaseSwim(actor(),dir)
   actions.append(el)
   return el
 }
 const down=button('swimDown','下潜','按住下潜 · 松开定深 (O)','O','down',1)
 const up=button('swimUp','上浮','按住上浮 · 松开定深 (I)','I','up',-1)
 button('swimSurface','出水','自动返回水面 (空格)','空格','surface',0)
 const clear=()=>{const a=actor()?.aqua;if(a)a.axis=0}
 window.addEventListener('blur',clear)
 document.addEventListener('visibilitychange',clear)
 document.addEventListener('keyup',e=>{
   if(['KeyO','KeyB','KeyI'].includes(e.code))releaseSwim(actor(),e.code==='KeyI'?-1:1)
 })
 let wet=false
 function panel(w,pier){
   shore.hidden=!pier
   if(wet!==!!(w.foot&&w.swimming)){
     wet=!wet
     run.querySelector('svg').innerHTML=wet?icons.fast:defaultIcon
     text(run.querySelector('span'),wet?'冲刺':'疾跑')
     run.title=wet?'自由泳冲刺 · 消耗体力 (Shift)':'疾跑 (按住 Shift)'
   }
   if(!wet)return
   const s=lungs(w),speed=Math.hypot(w.vx,w.vz)
   const mode=w.boarding?(w.boarding.out?'入水':'登船'):s.returning?'安全上浮':s.shallow?'浅水':s.effort>.31?'上浮':s.effort<-.31?'下潜':s.rest?'恢复中':s.breathHeld?(speed>.32?'潜泳':'悬停'):speed<.32?'踩水':w.sprint>.43?'冲刺':'游泳'
   const a=Math.ceil(s.air*100),b=Math.ceil(s.stamina*100)
   field(meter,'mode',mode);field(meter,'air',String(a));field(meter,'stamina',String(b))
   field(meter,'depth',s.depth.toFixed(1));field(meter,'low',String(a<31||s.returning))
   const style=mode==='游泳'||mode==='冲刺'?(w.swimFast>.5?'自由泳':'蛙泳'):mode
   field(meter,'styleName',style)
   text(meter.firstChild.firstChild,style)
   text(meter.firstChild.lastChild,s.depth.toFixed(1)+' m')
   for(let i=0;i<2;i++){
     const value=(i?b:a)+'%',bar=bars[i]
     if(bar.lastChild.textContent!==value){bar.lastChild.textContent=value;bar.querySelector('u').style.width=value}
   }
   for(const el of [down,up]){
     const held=String(s.axis===(el===down?1:-1))
     if(el.getAttribute('aria-pressed')!==held)el.setAttribute('aria-pressed',held)
   }
   if(s.alert){api.toast(s.alert,1650);s.alert=''}
 }
 return {panel,clear}
}
