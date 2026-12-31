import {canFly,flightControls,configureAircraft} from './airControl.js'

const keys={KeyG:'gear',KeyJ:'device',KeyB:'brake',BracketLeft:'minus',BracketRight:'plus',Semicolon:'expand',Quote:'hold'}
const glyph='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="10"/><g><path d="M2 12h6l2 2h4l2-2h6M8 7h8M10 4h4"/></g></svg>'
const css=`
#airDeck{position:absolute;right:max(var(--edge),env(safe-area-inset-right));bottom:calc(max(var(--row),env(safe-area-inset-bottom)) + 103px);display:grid;justify-items:end;gap:4px;z-index:5;color:#fff7f3;font-size:12px;font-weight:700;letter-spacing:.03em;line-height:1.2;pointer-events:auto;touch-action:none;font-variant-numeric:tabular-nums}
#airDeck[hidden],#airDeck [hidden],:is(.movie,.mapOpen,.walking,.chartOpen,.quiet,.clean,.warming,.studio,.working,.phoneOpen,.launchSeq) #airDeck{display:none!important}
#airDeck button{display:flex;gap:6px;align-items:center;justify-content:center;height:34px;padding:4px 8px;background:#ffffff0c;border:1px solid #ffebff27;border-radius:3px;color:inherit;font-size:12px;font-weight:700;white-space:nowrap;line-height:1;touch-action:none}
#airDeck button:disabled{opacity:.52;cursor:default}
#airDeck button:focus-visible,#airDeck button:hover:not(:disabled){border-color:#ffe7f6a6}
#airDeck button[aria-pressed=true]{border-color:#ff8fb9;color:#ffb7d2;background:#fc6ea328}
#airDeck kbd{color:#f9def599;font:11px/1 monospace;background:none}
#airDeck #airExpand{gap:7px;padding:4px 10px 4px 7px;background:#171128de;box-shadow:0 4px 12px #0d051737}
#airDeck #airExpand[aria-expanded=true]{border-color:#ff699e}
#airExpand svg{color:#87ecde}#airExpand svg g{transform-origin:12px 12px}
#airExpand span{color:#ffce91}#airExpand[data-alert=true] span{color:#ff90ae}
#airControls{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;background:linear-gradient(125deg,#171022f5,#261931ef);border:1px solid #ffe8fa42;box-shadow:0 6px 18px #0d081e4d;border-radius:5px;padding:10px;width:282px;box-sizing:border-box}
#airControls header,#airControls label,#airControls .servoStick,#airControls .servoLevers{display:flex;align-items:center;justify-content:space-between;gap:5px}
#airControls header{padding:0 1px 4px;color:#fea9c8;border-bottom:1px solid #ffedf520}
#airRead{color:#eef7ff;font-size:11px}
#airControls label{padding:1px 0;color:#91f0d5}
#airControls button{flex:1;min-width:0}
#airControls .servoLevers button{font-size:16px;flex:none;width:30px;height:29px}
#airThrottle{flex:1;min-width:55px;width:55px;display:block;touch-action:none;accent-color:#ff77ac;height:26px}
#airPower{width:66px;text-align:center;color:#ffcf93}
#airControls .servoStick button{display:grid;gap:4px;height:45px;align-content:center;min-width:0}
#airControls small{font-size:10px;color:#e0c6e6}
#airControls .servoStick b{font-size:12px}
body:has(#airExpand[aria-expanded=true]) #telemetry{visibility:hidden}
@media(max-height:600px),(max-width:800px){
 #airDeck{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 99px);right:max(12px,env(safe-area-inset-right));font-size:11px;gap:3px}
 #airDeck #airExpand{height:28px;padding:3px 8px;font-size:11px}
 #airExpand svg{width:17px;height:17px}
 #airControls{width:min(255px,37vw);gap:5px;padding:7px}
 #airDeck button{height:29px;font-size:11px;padding:3px 6px}
 #airControls .servoStick button{height:38px;gap:3px}
 #airControls .servoStick b,#airRead{font-size:10px}
 #airDeck kbd{display:none}
}
@media(max-height:365px){#airControls{padding:4px;gap:3px} #airControls header{padding-bottom:2px} #airDeck{bottom:97px}}
@media(orientation:portrait){#airControls{width:240px}}
`
const deg=n=>Math.round(n*180/Math.PI)
const signed=n=>String(n>0?'+'+n:n)+'°'
const set=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const attr=(node,key,value)=>{if(node.getAttribute(key)!==String(value))node.setAttribute(key,String(value))}
export function flightPanel(getState,api){
 const style=document.createElement('style');style.textContent=css
 document.head.appendChild(style)
 const root=document.createElement('section');root.id='airDeck';root.hidden=true
 root.innerHTML=`
 <div id="airControls" hidden>
  <header><b id="airType"></b><span id="airRead"></span></header>
  <div class="servoLevers">
   <button id="airMinus" aria-label="减小推力" title="减小推力 [">−</button>
   <input type="range" id="airThrottle" min="0" max="100" step="1" aria-label="推力">
   <button id="airPlus" aria-label="增大推力" title="增大推力 ]">+</button>
   <output id="airPower"></output>
  </div>
  <div class="servoStick">
   <button id="airGear" title="切换起落架 G"><small>起落架 G</small><b></b></button>
   <button id="airDevice" title="切换升力装置 J"><small></small><b></b></button>
   <button id="airBrake" title="减速 B"><small>减速 B</small><b></b></button>
  </div>
  <div class="servoStick">
   <button id="airLeft" title="按住向左偏航 ,">左舵 <kbd>,</kbd></button>
   <button id="airHold" title="锁定当前高度 '">定高</button>
   <button id="airRight" title="按住向右偏航 .">右舵 <kbd>.</kbd></button>
  </div>
 </div>
 <button id="airExpand" aria-expanded="false" aria-controls="airControls" title="飞行控制台（分号键）">${glyph}飞控<span></span><kbd>;</kbd></button>`
 document.getElementById('driveModes').after(root)
 const el=name=>root.querySelector('#air'+name),btn=el('Expand'),group=el('Controls'),range=el('Throttle')
 const mark=btn.querySelector('svg g'),read=el('Read'),feedback=btn.querySelector('span')
 const controls=Object.fromEntries(['Gear','Device','Brake','Hold','Left','Right','Plus','Minus'].map(name=>[name,el(name)]))
 let last,opened=false
 function open(on){opened=on;group.hidden=!on;attr(btn,'aria-expanded',on)}
 function issue(op,v){
   const d=getState()
   if(!canFly(d))return
   if(d.crew){api.toast('请先接管飞机，再手动操作飞控',1200);return}
   const f=flightControls(d)
   api.gesture()
   if(op==='expand'){open(!opened);update();return}
   api.unpause()
   if(op==='minus'||op==='plus'){
     v=(f.power??f.spool)+(op==='plus'?.1:-.1)
     op='throttle'
   }
   if(op==='throttle'&&f.type.noPower)return
   const msg=configureAircraft(d,op,v)
   if(msg)api.toast(msg,1000)
   update()
 }
 for(const n of ['Expand','Gear','Device','Brake','Hold','Plus','Minus']){
   el(n).onclick=e=>{e.currentTarget.blur();issue(n.toLowerCase())}
 }
 range.oninput=()=>issue('throttle',Number(range.value)/100)
 for(const dir of [-1,1]){
   const b=dir<0?controls.Left:controls.Right
   b.onpointerdown=e=>{
     if(e.button!==0)return
     b.setPointerCapture(e.pointerId)
     issue('rudder',dir)
   }
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{
     const f=getState()?.foil
     if(f?.pedal===dir)f.pedal=0
   }
 }
 function release(){if(last?.foil)last.foil.pedal=0}
 window.addEventListener('blur',release)
 function key(e){
   const d=getState()
   if(!canFly(d)||d.crew)return false
   if(e.code==='Comma'||e.code==='Period'){
     if(!e.repeat){api.gesture();api.unpause()}
     api.drive.add(e.code==='Comma'?'yawLeft':'yawRight')
     return true
   }
   const op=keys[e.code]
   if(!op)return false
   if(!e.repeat||op==='minus'||op==='plus')issue(op)
   return true
 }
 function update(hide=false){
   const d=getState()
   if(hide||!canFly(d)||d.crew&&d.windowSide!=null){
     if(!root.hidden){root.hidden=true;release();open(false)}
     return
   }
   const f=flightControls(d)
   if(!f)return
   if(d!==last){release();open(false);last=d}
   if(root.hidden)root.hidden=false
   if(d.crew){
     if(opened){release();open(false)}
     set(feedback,'接管后调节');attr(btn,'data-alert',false)
     return
   }
   const p=f.type,pitch=deg(f.pitch),bank=deg(f.bank),ground=d.world?.ground
   attr(btn,'data-alert',!!f.warning)
   set(feedback,f.warning||(ground?(f.rotation?'抬轮 '+Math.round(f.rotation*3.6)+' km/h':'垂直起飞'):signed(pitch)+' / '+signed(bank)))
   mark.style.transform='rotate('+-bank+'deg)'
   attr(root,'data-pitch',pitch);attr(root,'data-bank',bank)
   attr(root,'data-profile',p.id);attr(root,'data-gear',f.gear.toFixed(2))
   if(!opened)return
   set(el('Type'),p.name)
   set(read,'俯仰 '+signed(pitch)+'　坡度 '+signed(bank))
   const power=Math.round(100*(f.power??f.spool))
   if(+range.value!==power)range.value=String(power)
   controls.Minus.disabled=controls.Plus.disabled=range.disabled=p.noPower
   range.setAttribute('aria-label',p.noPower?'无动力':p.rotor?'总距':'推力')
   set(el('Power'),p.noPower?'无动力':(f.power==null?'自动':p.rotor?'总距':'推力')+power+'%')
   controls.Gear.disabled=!p.retract||!!ground
   set(controls.Gear.lastChild,!p.retract?'固定':(f.gearMode<0?'自动':'')+(f.gear>.98?'放下':f.gear<.02?'收起':'作动'))
   set(controls.Device.firstChild,p.device+' J')
   set(controls.Device.lastChild,f.setting?(p.flaps?f.setting===1?'起飞':'着陆':'开启'):'关闭')
   set(controls.Brake.lastChild,f.brake?'开启':'关闭')
   attr(controls.Gear,'aria-pressed',f.gearMode>=0)
   attr(controls.Device,'aria-pressed',!!f.setting)
   attr(controls.Brake,'aria-pressed',!!f.brake)
   attr(controls.Hold,'aria-pressed',f.altHold!=null)
   set(controls.Hold,f.altHold==null?'定高':Math.round(f.altHold)+' m')
   attr(controls.Left,'aria-pressed',f.yaw<-.1)
   attr(controls.Right,'aria-pressed',f.yaw>.1)
 }
 return {key,update,issue}
}
