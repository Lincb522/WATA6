import {viewport} from './viewport.js'
import {radius as R} from './spacePhysics.js'

const entry=R+120000, tau=2*Math.PI
const deg=r=>r*360/tau
const clamp=x=>Math.max(0,Math.min(1,x))
function fmt(n,d=0){
  if(!Number.isFinite(n))return '—'
  const str=n.toFixed(d)
  return str[0]==='-'&&+str===0?str.slice(1):str
}
function altitude(m){
  if(!Number.isFinite(m))return m===Infinity?'∞':'—'
  if(Math.abs(m)<1000)return fmt(m)+' m'
  return fmt(m/1000,Math.abs(m)<1e6?2:Math.abs(m)<1e7?1:0)+' km'
}
function time(sec){
  if(!Number.isFinite(sec)||sec<0)return '—'
  const s=Math.floor(sec), minutes=Math.floor(s/60)
  const two=n=>String(n).padStart(2,'0')
  if(s>=86400)return fmt(s/86400,1)+' d'
  return (s>=3600?Math.floor(s/3600)+' : ':'')+two(minutes%60)+':'+two(s%60)
}
const directions=[
  ['free','自由','直接操控姿态'],['prograde','顺行','沿速度方向加速'],['retrograde','逆行','反向减速'],
  ['normal','法向','沿轨道面法线'],['antinormal','反法向','沿轨道面反法线'],
  ['radial','径向外','背向地心'],['inward','径向内','指向地心']
]

// The current osculating conic in the orbital plane, in units of metres.
// Ignore future thrust and drag. Plot only the part above Earth's surface.
function plot(ctx,s,onPad){
  const e=s.eccentricity, r=R+s.height, nu=s.anomaly
  const p=r*(1+e*Math.cos(nu))
  const closed=e<1&&Number.isFinite(s.apoapsis)
  const ap=closed?R+s.apoapsis:Infinity, pe=R+s.periapsis
  const extent=Math.max(1.18*R,1.08*r,Math.min(ap,Math.max(5*R,r*1.7)))
  const scale=63/extent, earth=R*scale
  ctx.setTransform(2,0,0,2,144,144)
  ctx.clearRect(-72,-72,144,144)
  function circle(x,y,rad,fill,stroke){
    ctx.beginPath();ctx.arc(x,y,rad,0,tau)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
  }
  ctx.lineWidth=.7
  for(const axis of [-1,1]){
    ctx.beginPath();ctx.moveTo(axis*68,0);ctx.lineTo(axis*(earth+1),0)
    ctx.moveTo(0,axis*68);ctx.lineTo(0,axis*(earth+1))
    ctx.strokeStyle='#b5c9f63a';ctx.stroke()
  }
  const light=ctx.createRadialGradient(-earth*.55,-earth*.8,0,0,0,earth*1.18)
  light.addColorStop(0,'#427a9a');light.addColorStop(.6,'#1a3858');light.addColorStop(1,'#09142c')
  circle(0,0,entry*scale,'#60cfff39','#71beed85')
  circle(0,0,earth,light,'#93d2ff88')
  ctx.strokeStyle='#89c8ec38'
  for(let i=-1;i<=1;i++){
    ctx.beginPath();ctx.ellipse(0,0,Math.abs(i)*.71*earth,earth,-.32,0,tau);ctx.stroke()
    ctx.beginPath();ctx.ellipse(i*earth*.18,i*earth*.54,earth*(i?.81:1),earth*.055,-.32,0,tau);ctx.stroke()
  }
  if(onPad)return s.phase==='crashed'?'飞行中止':s.mode==='launch'?'未离台':'已着陆'
  if(!(p>0&&Number.isFinite(e)&&e>=0))return '轨道待定'
  // Orient relative to the ascending node, or to inertial +X for an
  // equatorial orbit. This stays stable when a circular orbit has no apsides.
  const pos=s.position,v=s.vector
  let argument=0
  if(pos&&v){
    const hX=pos[1]*v[2]-pos[2]*v[1], hY=pos[2]*v[0]-pos[0]*v[2]
    const u=Math.hypot(hX,hY)<s.angular*1e-7?Math.atan2(pos[1],pos[0]):
      Math.atan2(pos[2]*s.angular,pos[1]*hX-pos[0]*hY)
    argument=u-nu
  }
  ctx.rotate(-argument)
  // Parameterize ellipses by eccentric anomaly for good sampling even
  // during the near-vertical portion of ascent. For escape orbits use ν.
  const a=closed?p/(1-e*e):0, b=closed?Math.sqrt(a*p):0
  const span=closed?Math.PI:Math.acos(Math.max(-1,Math.min(1,(p/(extent*1.6)-1)/e)))
  ctx.save();ctx.beginPath();ctx.arc(0,0,68,0,tau);ctx.clip()
  ctx.beginPath()
  let drawing=false
  for(let i=0;i<=240;i++){
    const u=span*(i/120-1), cos=Math.cos(u)
    const d=closed?a*(1-e*cos):p/(1+e*cos)
    const x=closed?a*(cos-e):d*cos, y=-(closed?b:d)*Math.sin(u)
    if(d<R-2||!Number.isFinite(d)){drawing=false;continue}
    if(drawing)ctx.lineTo(x*scale,y*scale)
    else ctx.moveTo(x*scale,y*scale)
    drawing=true
  }
  ctx.lineWidth=1.5;ctx.strokeStyle='#70efd8';ctx.stroke()
  ctx.restore()
  ctx.lineWidth=1
  ctx.font='bold 10px system-ui,sans-serif'
  function marker(x,label,color){
    circle(x,0,2.5,color,'#11152a')
    ctx.save();ctx.translate(x,0);ctx.rotate(argument)
    const left=x*Math.cos(argument)<0
    ctx.fillStyle=color;ctx.textAlign=left?'left':'right'
    ctx.fillText(label,left?5:-5,x*Math.sin(argument)>0?12:-5)
    ctx.restore()
  }
  if(e>1e-7&&ap<=extent&&ap>=R)marker(-ap*scale,'Ap','#80ffdd')
  if(e>1e-7&&pe>=R)marker(pe*scale,'Pe','#ffadcd')
  // Downward crossing at ν < 0. Skip intersections already passed.
  const incoming=closed||s.vy<0
  const crossing=e>0&&pe<entry&&ap>=entry&&incoming&&(r>=entry||(closed&&s.vy>0))
  if(crossing){
    const x=entry*scale*Math.max(-1,Math.min(1,(p/entry-1)/e))
    const y=Math.sqrt(Math.max(0,(entry*scale)**2-x*x))
    ctx.lineWidth=1.8;ctx.strokeStyle='#ff9c73';ctx.beginPath()
    ctx.moveTo(x-3,y-3);ctx.lineTo(x+3,y+3);ctx.moveTo(x+3,y-3);ctx.lineTo(x-3,y+3);ctx.stroke()
  }
  const x=r*scale*Math.cos(nu), y=-r*scale*Math.sin(nu)
  ctx.save();ctx.translate(x,y);ctx.rotate(-Math.atan2(e+Math.cos(nu),-Math.sin(nu)))
  ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(-3.6,-3.8);ctx.lineTo(-2,0);ctx.lineTo(-3.6,3.8);ctx.closePath()
  ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#080919';ctx.lineWidth=1;ctx.stroke();ctx.restore()
  return crossing?'×  入射 120 km':!closed?'逃逸轨道':pe<R?'亚轨道':pe<entry?'穿越大气层':e<1e-7?'圆轨道':'闭合轨道'
}

// Top-down metric view of the fixed recovery site. Right is local +Z,
// up is downrange +X. A short vector shows the current ground velocity.
function groundPlot(ctx,s){
  const wing=s.type==='wing',goal=wing?27.5:s.type==='chute'?75:s.id==='starship'?8:23
  const span=Math.max(goal*1.5,Math.hypot(s.x,s.z)*1.2),k=62/span
  const x=s.z*k,y=-s.x*k
  ctx.setTransform(2,0,0,2,144,144)
  ctx.clearRect(-72,-72,144,144)
  ctx.lineWidth=.72
  ctx.fillStyle='#56edc826';ctx.strokeStyle='#84f9df'
  ctx.beginPath()
  if(wing)ctx.rect(-goal*k,Math.max(-66,-2200*k),2*goal*k,Math.min(66,2200*k)+Math.min(66,600*k))
  else ctx.arc(0,0,goal*k,0,tau)
  ctx.fill();ctx.stroke()
  ctx.strokeStyle='#9eb8dc69'
  for(const r of [21,42,63]){ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.stroke()}
  ctx.beginPath();ctx.moveTo(-67,0);ctx.lineTo(67,0);ctx.moveTo(0,-67);ctx.lineTo(0,67);ctx.stroke()
  ctx.strokeStyle='#ffaf76';ctx.lineWidth=1.4
  ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.moveTo(0,-5);ctx.lineTo(0,5);ctx.stroke()
  const a=s.recoverySite.heading-s.groundHeading,v=Math.min(26,s.airHorizontal*k*2)
  ctx.strokeStyle='white';ctx.beginPath();ctx.moveTo(x,y)
  ctx.lineTo(x+v*Math.sin(a),y-v*Math.cos(a));ctx.stroke()
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(x,y,3,0,tau);ctx.fill()
  ctx.font='10px monospace';ctx.fillText(altitude(span),-66,65)
}
export function missionPanel(dispatch){
  const ui=document.createElement('section')
  ui.id='missionPanel';ui.hidden=true;ui.setAttribute('aria-label','航天飞控')
  ui.innerHTML=`
    <div class="mp-bar">
      <button data-cmd="manual" title="F 切换自动驾驶与手动控制"><i></i><span data-v="pilot"></span><kbd>F</kbd></button>
      <button data-cmd="rate" title="] 切换时间倍率"><span data-v="rate"></span><kbd>]</kbd></button>
      <button data-cmd="collapse" aria-expanded="true" aria-label="折叠飞控" title="折叠飞控"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 10l5-5 5 5" stroke="currentColor" stroke-width="1.7" fill="none"/></svg></button>
    </div>
    <div class="mp-hero">
      <div><small><span data-v="layer"></span> · 海拔</small><strong data-v="alt"></strong></div>
      <div><small data-v="speedLabel"></small><strong data-v="speed"></strong></div>
    </div>
    <button data-cmd="map" title="展开或收起轨道平面图" aria-controls="mpOrbit"><span>Ap <b data-v="ap"></b></span><span>Pe <b data-v="pe"></b></span><svg width="13" height="13" viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" stroke="currentColor" stroke-width="1.8" fill="none"/></svg></button>
    <div id="mpOrbit" title="瞬时二体密切轨道，未计后续推力及气动。白色为当前位置与速度方向，橙色十字为预计向下穿越 120 km。">
      <canvas width="288" height="288" aria-label="轨道平面图"></canvas>
      <div>
        <div data-v="orbitType"></div>
        <div>倾角 <b data-v="inc"></b></div><div>偏心率 <b data-v="ecc"></b></div>
        <div>周期 <b data-v="period"></b></div><div>至 Ap <b data-v="eta"></b></div>
      </div>
    </div>
    <div class="mp-detail">
      <div class="mp-line"><span>升降 <b data-v="vy"></b></span><span data-v="load"></span><span data-v="dyn"></span></div>
      <div class="mp-line"><span>俯仰 <b data-v="pitch"></b></span><span>航向 <b data-v="hdg"></b></span><span>滚转 <b data-v="bank"></b></span></div>
      <div class="mp-line"><span>推进剂 <b data-v="fuel"></b></span><span>Δv <b data-v="dv"></b></span></div>
      <div class="mp-meter"><i data-v="tank"></i></div>
    </div>
    <div class="mp-control">
      <div class="mp-line" id="mpBurn" hidden title="本次点火 Δv · m/s，零油门时按满推力估时"><span>余 <b data-v="budget"></b></span><span>已烧 <b data-v="burned"></b></span><span><span data-v="estimate"></span> <b data-v="duration"></b></span></div>
      <div class="mp-line" id="mpPower"><span><span data-v="powerLabel"></span> <b data-v="throttle"></b></span><span><span data-v="effect"></span> <b data-v="thrust"></b></span><span data-v="clock"></span></div>
      <div data-v="lever" role="slider" tabindex="0" aria-label="油门，拖动切换手动" aria-valuemin="0" aria-valuemax="100" title="拖动切换手动 · Shift 增大 · X 减小 · 0 关机"><div><i></i></div></div>
      <div class="mp-actions">
        <button data-cmd="steer" aria-expanded="false" aria-controls="mpDirections" title="推力方向与定量点火"><span data-v="steer"></span> Δv⌄</button>
        <button data-cmd="action"><span data-v="action"></span><kbd>空格</kbd></button>
        <button data-cmd="return" title="O 离轨返航">返航<kbd>O</kbd></button>
      </div>
      <div id="mpDirections" hidden>
        <div class="mp-target">
          <label for="mpBudget">Δv <small>m/s</small></label>
          <input id="mpBudget" type="text" inputmode="decimal" maxlength="9" autocomplete="off" placeholder="0.1–999" aria-label="定量点火，每秒 0.1 至 999 米，0 不限" title="本次点火 Δv，0 表示不限量">
          <button data-cmd="budget">设定</button><button data-cmd="continuous">不限</button>
        </div>
        ${directions.map(([v,name,title])=>`<button data-cmd="direction" data-dir="${v}" title="${title}">${name}</button>`).join('')}</div>
    </div>`
  document.getElementById('telemetry').after(ui)
  const refs=attr=>Object.fromEntries([...ui.querySelectorAll('['+attr+']')].map(el=>[el.getAttribute(attr),el]))
  const out=refs('data-v'), buttons=refs('data-cmd'), choices=refs('data-dir')
  const chart=ui.querySelector('#mpOrbit'), ctx=chart.querySelector('canvas').getContext('2d')
  const menu=ui.querySelector('#mpDirections'), lever=out.lever
  const budget=ui.querySelector('#mpBudget'),burn=ui.querySelector('#mpBurn'),power=ui.querySelector('#mpPower')
  const labels=['ap','pe','inc','ecc','period','eta'].map(key=>out[key].previousSibling)
  const orbitLabels=labels.map(node=>node.textContent),orbitHint=chart.title
  let remaining=0,groundMode=false
  let lastChart=-Infinity, lastRead=-Infinity, lastPhase, folded=false, showChart=null, drag=null
  const set=(key,txt)=>{if(out[key].textContent!==txt)out[key].textContent=txt}
  function layout(){
    const open=showChart??(viewport.height>=670&&viewport.width>=800)
    chart.hidden=!open;buttons.map.setAttribute('aria-expanded',String(open))
    buttons.collapse.setAttribute('aria-expanded',String(!folded))
    buttons.collapse.title=folded?'展开飞控':'折叠飞控'
    buttons.collapse.setAttribute('aria-label',buttons.collapse.title)
    ui.classList.toggle('mp-folded',folded)
    lastChart=-Infinity
  }
  layout();window.addEventListener('resize',layout)
  function popup(open){
    menu.hidden=!open;buttons.steer.setAttribute('aria-expanded',String(open))
    if(open){
      budget.value=remaining>0?String(+fmt(remaining,3)):''
      budget.removeAttribute('aria-invalid')
      menu.scrollIntoView({block:'nearest'})
    }else budget.blur()
  }
  function submitBudget(unlimited=false){
    const str=budget.value.trim().replace(/[,，]/,'.')
    const value=unlimited?0:Number(str)
    if(!unlimited&&(!/^(?:[0-9]+[.]?[0-9]*|[.][0-9]+)$/.test(str)||value>999||(value>0&&value<.1))){
      budget.setAttribute('aria-invalid','true');budget.focus();budget.select();return
    }
    popup(false);lastRead=-Infinity;dispatch('budget',value)
  }
  budget.oninput=()=>budget.removeAttribute('aria-invalid')
  budget.onkeyup=budget.onkeypress=e=>e.stopPropagation()
  budget.onkeydown=e=>{
    e.stopPropagation()
    if(e.isComposing||e.repeat)return
    if(e.key==='Enter'){e.preventDefault();submitBudget()}
    if(e.key==='Escape'){e.preventDefault();popup(false)}
  }
  ui.addEventListener('click',e=>{
    const btn=e.target.closest('button')
    if(!btn)return
    btn.blur()
    const action=btn.dataset.cmd
    if(action==='steer')return popup(menu.hidden)
    if(action==='budget'||action==='continuous')return submitBudget(action==='continuous')
    popup(false)
    if(action==='collapse'){folded=!folded;layout()}
    else if(action==='map'){showChart=chart.hidden;layout()}
    else dispatch(action,btn.dataset.dir)
    lastRead=-Infinity
  })
  function adjust(e){
    if(drag!==e.pointerId)return
    const r=viewport.rect(lever.firstElementChild)
    const val=clamp((viewport.x(e)-r.left)/r.width)
    dispatch('throttle',val<.015?0:val>.985?1:val);lastRead=-Infinity
  }
  lever.onpointerdown=e=>{
    if(e.button!==0||drag!==null)return
    e.preventDefault();drag=e.pointerId;lever.setPointerCapture(drag);adjust(e)
  }
  lever.onpointermove=adjust
  lever.onlostpointercapture=e=>{if(drag===e.pointerId)drag=null}
  lever.onkeydown=e=>{
    const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:1,ArrowDown:-1,Home:-100,End:100}[e.key]
    if(step==null)return
    e.preventDefault();e.stopPropagation()
    dispatch('throttle',clamp((+lever.getAttribute('aria-valuenow')+step)/100));lastRead=-Infinity
  }
  return function update(s,actionLabel){
    if(!s){if(!ui.hidden){ui.hidden=true;popup(false);lastRead=-Infinity};return}
    ui.hidden=false
    const now=performance.now()
    if(lastPhase!==s.phase){lastChart=-Infinity;lastPhase=s.phase}
    else if(now-lastRead<60)return
    lastRead=now
    const end=s.phase==='landed'||s.phase==='crashed'
    const steer=!end&&s.moduleCut==null&&(s.mode==='orbit'||(s.mode==='return'&&!s.entered))
    const hot=s.mode==='return'&&s.entered
    const onPad=end||s.contactAge>=0||(s.mode==='launch'&&!s.liftoff)
    const pointing=steer&&s.direction!=='free'&&Number.isFinite(s.pointingError)
    const slewing=pointing&&s.pointingError>.01
    const speed=s.mach!=null?s.airSpeed:s.velocity
    const ground=!!(hot&&s.height<12000&&s.recoverySite)
    if(ground!==groundMode){
      groundMode=ground;lastChart=-Infinity
      const words=ground?['偏距 ','垂速 ','纵向 ','横向 ','地速 ','触地 ']:orbitLabels
      labels.forEach((node,i)=>node.textContent=words[i])
      chart.title=ground?'橙色为目标，白点为当前位置，白线为两秒地速向量，长线截短。绿色标示回收区。':orbitHint
      const name=ground?'着陆引导图':'轨道平面图'
      buttons.map.title='展开或收起'+name
      ctx?.canvas.setAttribute('aria-label',name)
    }
    if(ground){
      const range=Math.hypot(s.x,s.z)
      set('ap',range<10?fmt(range,2)+' m':altitude(range))
      set('pe',fmt(s.vy,1)+' m/s')
      if(!chart.hidden&&ctx&&now-lastChart>70){
        groundPlot(ctx,s);lastChart=now
        set('orbitType',s.phase==='crashed'?'未能回收':s.phase==='landed'?'已回收':s.type==='wing'?'跑道中线':'着陆引导')
        set('inc',altitude(s.x));set('ecc',Math.abs(s.z)<10?fmt(s.z,2)+' m':altitude(s.z))
        set('period',fmt(s.airHorizontal,1)+' m/s')
        set('eta',s.touchSink!=null?fmt(s.touchSink,2)+' m/s':'—')
      }
    }else if(!chart.hidden&&ctx&&now-lastChart>110){
      set('orbitType',plot(ctx,s,onPad));lastChart=now
      set('inc',onPad?'—':fmt(deg(s.inclination),2)+'°')
      set('ecc',onPad?'—':fmt(s.eccentricity,4))
      set('period',!onPad&&s.periapsis>=0?time(s.period):'—')
      const hasApo=!onPad&&s.eccentricity>1e-7&&(s.vy>=0||s.periapsis>=0)
      set('eta',hasApo?time(s.timeToApo):'—')
    }
    ui.classList.toggle('mp-hand',s.manual);ui.classList.toggle('mp-hot',s.thermal>.7)
    ui.classList.toggle('mp-end',end);ui.classList.toggle('mp-slew',slewing)
    buttons.manual.disabled=buttons.rate.disabled=end
    buttons.manual.setAttribute('aria-pressed',String(s.manual))
    set('pilot',end?s.phase==='landed'?'着陆':'坠毁':s.manual?'手动':'自动')
    const limited=s.rateNow!=null&&s.rateNow!==s.rate
    set('rate',(limited?fmt(s.rateNow,Number.isInteger(s.rateNow)?0:1)+'× / ':'')+s.rate+'×')
    buttons.rate.title=limited?'实际 '+s.rateNow+'× · 设定 '+s.rate+'× · ] 切换倍率':'] 切换时间倍率'
    set('layer',s.layer||'地球');set('alt',altitude(s.height))
    set('speedLabel',s.mach!=null?'空速 · M '+fmt(s.mach,2):'惯性速度')
    set('speed',fmt(speed,speed<100?1:0)+' m/s')
    if(!ground){set('ap',onPad?'—':altitude(s.apoapsis));set('pe',onPad?'—':altitude(s.periapsis))}
    set('vy',fmt(s.vy,Math.abs(s.vy)<100?1:0)+' m/s')
    set('load',fmt(s.load,2)+' G')
    set('dyn',pointing?'偏差 '+fmt(deg(s.pointingError),2)+'°':hot&&s.airSpeed>1300?'热流 '+fmt(s.heatFlux/1000)+' kW/m²':'q '+fmt(s.q/1000,1)+' kPa')
    set('pitch',fmt(deg(steer?s.axisPitch??s.pitch:s.pitch),1)+'°')
    set('hdg',fmt((Math.round(90-deg(steer?s.axisHeading??s.heading:s.heading))%360+360)%360).padStart(3,'0')+'°')
    set('bank',fmt(deg(s.bank))+'°')
    const fuel=s.capacity>0?clamp(s.fuel/s.capacity):0
    set('fuel',fmt(100*fuel,1)+'%');out.fuel.title=fmt(s.fuel)+' / '+fmt(s.capacity)+' kg'
    out.tank.style.transform='scaleX('+fuel+')';set('dv',fmt(s.dv)+' m/s')
    set('clock',slewing?(s.ignited?'带推力调姿':'先调姿再点火'):'T'+(s.elapsed<0?'−':'+')+time(s.elapsed<0?Math.ceil(-s.elapsed):(s.stoppedAt??s.elapsed)))
    const wing=hot&&s.type==='wing'
    power.hidden=lever.hidden=s.moduleCut!=null||hot&&s.type==='chute'
    buttons.action.disabled=s.moduleCut!=null&&!hot&&!end
    set('powerLabel',wing?'减速板':'油门');set('effect',wing?'展开':'推力')
    lever.setAttribute('aria-label',(wing?'减速板':'油门')+'，拖动切换手动')
    set('thrust',fmt(100*(wing?s.brakePanel:s.thrust))+'%');set('throttle',fmt(100*s.throttle)+'%')
    lever.style.setProperty('--pos',clamp(s.throttle)*100+'%')
    lever.setAttribute('aria-valuenow',fmt(s.throttle*100))
    buttons.steer.hidden=!steer;buttons.return.hidden=end||s.mode!=='orbit'
    remaining=s.budget||0
    burn.hidden=!steer||!(s.ignited||remaining>0||s.burned>0)
    ui.classList.toggle('mp-burning',!burn.hidden)
    if(steer){
      set('budget',remaining>0?fmt(remaining,2):'—')
      set('burned',fmt(s.burned||0,2)+' m/s')
      set('estimate',remaining>0?'预计':'可燃')
      set('duration',s.burnTime>0&&Number.isFinite(s.burnTime)?fmt(s.burnTime,s.burnTime>100?0:1)+' s':'—')
      const dir=s.direction||'free'
      set('steer',choices[dir]?.textContent||'自由')
      for(const [key,btn] of Object.entries(choices))btn.setAttribute('aria-pressed',String(key===dir))
    }else if(!menu.hidden)popup(false)
    set('action',actionLabel||(s.mode==='orbit'?(s.ignited?'关机':'点火'):s.mode==='return'?'着陆操作':s.armed?'分级':'发射'))
  }
}
