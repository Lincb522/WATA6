import {viewport} from './viewport.js'
export function walkInput(canvas,journey,drive,toast){
 const pad=document.getElementById('walkPad'),knob=pad.querySelector('i')
 const button=document.getElementById('mouseCapture')
 const active=()=>!!journey.state?.world?.foot&&!journey.browsing
 const locked=()=>document.pointerLockElement===canvas
 const attack=document.getElementById('attack')
 const bindings=['Space','KeyB','KeyR','KeyQ','PrevWeapon','Cycle',null,null,'KeyC',null,'Sprint','KeyX','Digit2','KeyF','KeyU','KeyL']
 let held=0,padFire=false,padAim=false
 let finger=null,hold=false,trigger=null,mousing=false,wheelAt=-Infinity,lastTouch=-Infinity
 function analog(e){
   if(finger!==e.pointerId)return
   const r=viewport.rect(pad),radius=r.width*.365
   const x=(viewport.x(e)-r.left-r.width*.5)/radius,y=(viewport.y(e)-r.top-r.height*.5)/radius
   const length=Math.hypot(x,y),n=Math.max(1,length)
   knob.style.transform='translate('+x/n*radius+'px,'+y/n*radius+'px)'
   // Shrink a circular deadzone without flattening shallow diagonals.
   const k=length>.105?(Math.min(length,1)-.105)/(.895*length):0
   drive.footStick={steer:x*k,lift:-y*k}
 }
 function center(){
   finger=null;drive.footStick=null;knob.style.transform=''
 }
 pad.onpointerdown=e=>{
   if(finger!=null||!active())return
   finger=e.pointerId;pad.setPointerCapture(e.pointerId);analog(e)
 }
 pad.onpointermove=analog
 pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{if(finger===e.pointerId)center()}
 function release(){
   if(!hold)return
   hold=false
   const w=journey.state?.world
   if(w?.foot){w.holdAim=padAim;w.aimHeld=!!w.toggleAim||padAim}
 }
 function gamepad(pad,dt){
   if(!pad||!active()){
     if(padFire&&!trigger&&!mousing)journey.worldKey('StopFire')
     if(padAim&&!hold)journey.worldKey('ReleaseAim')
     held=0;padFire=padAim=false
     if(!pad)drive.analog={}
     return false
   }
   // Both sticks use a radial dead zone. Preserve the full diagonal
   // direction while allowing a very small deflection for fine aim.
   const [x=0,y=0,rx=0,ry=0]=pad.axes
   const reach=Math.hypot(x,y),look=Math.hypot(rx,ry)
   const k=reach>.137?(Math.min(reach,1)-.137)/(.863*reach):0
   const stick=drive.analog??={}
   stick.steer=k*x;stick.lift=-k*y;stick.brake=stick.thrust=0
   if(look>.128){
     const intensity=(Math.min(1,look)-.128)/.872
     const v=dt*intensity*(.22+.78*intensity)/look
     journey.orbit(rx*v*Math.min(viewport.width,1200)*.846,ry*v*viewport.height*1.24,1)
   }
   const aim=pad.buttons[6]?.value>(padAim?.19:.37)
   const fire=pad.buttons[7]?.value>(padFire?.19:.37)
   if(aim!==padAim&&!hold)journey.worldKey(aim?'HoldAim':'ReleaseAim')
   if(fire!==padFire&&!trigger&&!mousing)journey.worldKey(fire?'StartFire':'StopFire')
   padAim=aim;padFire=fire
   let next=0
   for(let i=0;i<bindings.length;i++)if(bindings[i]&&pad.buttons[i]?.pressed){
     next|=1<<i
     if(!(held&(1<<i)))journey.worldKey(bindings[i])
   }
   held=next
   return true
 }
 function reset(){
   gamepad(null,0)
   center();release()
   trigger=null;mousing=false
   if(journey.state?.world?.foot)journey.worldKey('StopFire')
   if(locked())document.exitPointerLock?.()
 }
 function toggle(){
   if(!active())return
   if(locked()){document.exitPointerLock();return}
   if(!canvas.requestPointerLock)return unavailable()
   try{canvas.requestPointerLock()?.catch(unavailable)}catch{unavailable()}
 }
 function unavailable(){toast('当前浏览器不支持鼠标锁定 · 按住拖动转向',1900)}
 button.hidden=!canvas.requestPointerLock
 button.onclick=()=>{button.blur();toggle()}
 document.addEventListener('pointerlockchange',()=>{
   const on=locked()
   button.setAttribute('aria-pressed',String(on))
   button.querySelector('span').textContent=on?'释放':'锁定'
   if(on){
     if(!active())return reset()
     toast('移动鼠标瞄准 · 左键攻击 · Esc 释放',1600)
   }else{release();releaseMouse()}
 })
 document.addEventListener('mousemove',e=>{
   if(active()&&locked())journey.orbit(e.movementX*.58,e.movementY*.58,1)
 })
 canvas.addEventListener('contextmenu',e=>{if(active())e.preventDefault()})
 // A fire-button drag is a second aiming surface. Capture independently of
 // the walking thumb, including when landscape is emulated with a transform.
 attack.title='按住攻击 (J) · 滑动调整准星'
 attack.setAttribute('aria-label',attack.title)
 attack.addEventListener('pointerdown',e=>{
   if(trigger||e.button!==0||!active())return
   e.preventDefault()
   attack.setPointerCapture(e.pointerId)
   trigger={id:e.pointerId,x:viewport.x(e),y:viewport.y(e)}
   journey.worldKey('StartFire')
 })
 attack.addEventListener('pointermove',e=>{
   if(e.pointerId!==trigger?.id||!active())return
   const x=viewport.x(e),y=viewport.y(e)
   journey.orbit(.76*(x-trigger.x),.76*(y-trigger.y),1)
   trigger.x=x;trigger.y=y
 })
 function releaseButton(e){
   if(e.pointerId!==trigger?.id)return
   trigger=null
   if(!mousing&&!padFire)journey.worldKey('StopFire')
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])attack.addEventListener(name,releaseButton)
 // Pointer events already fired on press. Keep the ordinary click handler
 // for keyboard and assistive technology, which use a zero click count.
 attack.addEventListener('click',e=>{if(e.detail)e.stopImmediatePropagation()},true)
 attack.addEventListener('contextmenu',e=>e.preventDefault())
 const carry=document.getElementById('carry')
 carry.title='切换武器 (5 / 6 / 7 或 Alt + 滚轮)'
 canvas.addEventListener('wheel',e=>{
   if(!active()||!e.altKey||e.ctrlKey||!e.deltaY)return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.timeStamp-wheelAt<140)return
   wheelAt=e.timeStamp
   journey.worldKey(e.deltaY>0?'Cycle':'PrevWeapon')
 },{capture:true,passive:false})
 function releaseMouse(){
   if(!mousing)return
   mousing=false
   if(!trigger&&!padFire)journey.worldKey('StopFire')
 }
 // Pointer events alone do not send a second pointerdown when the other
 // mouse button is already held. Mouse chords must also work while aiming.
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')lastTouch=e.timeStamp})
 canvas.addEventListener('mousedown',e=>{
   if(!active()||e.sourceCapabilities?.firesTouchEvents||e.timeStamp-lastTouch<420)return
   if(e.button===2){hold=true;journey.worldKey('HoldAim');e.preventDefault()}
   const w=journey.state.world
   if(e.button===0&&(locked()||hold||w.aimHeld||w.firstPerson)){
     mousing=true;journey.worldKey('StartFire');e.preventDefault()
   }
 })
 document.addEventListener('mouseup',e=>{if(e.button===2)release();if(!e.button)releaseMouse()})
 canvas.addEventListener('pointercancel',()=>{release();releaseMouse()})
 return {toggle,reset,locked,center,release,gamepad,firing:()=>mousing}
}
