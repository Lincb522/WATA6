// One set of values is used by both realtime renderers, reflected cameras,
// layer selection and the options editor. No settings are inferred from labels.
import {sensorDefaults} from './sensor.js'
const defaults={...sensorDefaults,volume:1,puddles:1,shoulder:.85,sunPower:1.025,fillPower:1.04,skyReflections:1.08,shutterAngle:90,persistence:1,sunContacts:1,scatter:1,stock:1,resolution:3840,scale:100,fps:0,aa:'taa',msaa:0,rt:0,ao:1,motionBlur:1,bloom:1,dof:1,sharpness:1,
 grain:1,vignette:1,exposure:1,shadows:2048,reflections:1640,range:18000,trees:3400,clouds:100,
 texture:4,particles:100,rain:true,road:true,haze:1,fov:1,shake:1,meter:false,preload:true}
export const presets={
 low:{...defaults,clarity:0,contactSamples:6,airSamples:8,lensSamples:12,sunContacts:0,scatter:.85,stock:.84,resolution:1280,aa:'fxaa',ao:0,motionBlur:0,dof:0,grain:0,shadows:512,reflections:480,texture:1,range:4500,trees:1100,clouds:42,particles:30,road:false},
 auto:{...defaults,clarity:.18,contactSamples:10,airSamples:14,resolution:0,msaa:2,shadows:1024,reflections:900,texture:2,range:9600,trees:2000,clouds:73,particles:60},
 high:{...defaults,clarity:.28,contactSamples:12,airSamples:16,lensSamples:24,resolution:1920,aa:'taa+',msaa:2,reflections:1180,range:12500,trees:2800,clouds:88,particles:85},
 ultra:{...defaults,clarity:.36,contactSamples:16,airSamples:20,lensSamples:32,resolution:2560,aa:'taa+',texture:8,rt:1},
 uhd:{...defaults,clarity:.32,airSamples:20,lensSamples:32},
 cinema:{...defaults,clarity:.4,contactSamples:24,airSamples:32,lensSamples:48,highlight:-.24,lift:.12,aa:'taa+',rt:2,shadows:4096,reflections:2400,texture:16,range:22000,trees:5200,clouds:121,bloom:1.17,ao:1.12,grain:.64,sharpness:1.08}
}
const names={low:'流畅',auto:'自适应',high:'高清',ultra:'超高',uhd:'原生 4K',cinema:'电影 4K',custom:'自定义'}
const looks={
  '标准':{temperature:0,contrast:1.025,saturation:1,vibrance:.085,highlight:-.08,lift:.055,stock:1},
  '清透':{temperature:-.16,contrast:1.075,saturation:1.025,vibrance:.18,highlight:-.25,lift:.16,stock:.45},
  '暖阳':{temperature:.39,contrast:1.05,saturation:.975,vibrance:.12,highlight:-.36,lift:.13,stock:1.2},
  '银幕':{temperature:-.08,contrast:1.125,saturation:.825,vibrance:.18,highlight:-.48,lift:.16,stock:1.45}
}
const lookKeys=Object.keys(looks['标准'])
const colorButtons='<div id="gfxLooks">'+Object.keys(looks).map(name=>'<button data-tone="'+name+'"><i></i>'+name+'</button>').join('')+'</div>'
const samples=values=>values.map(v=>[v,v+' 次'])
const categories=[
 ['显示',[
  ['resolution','渲染分辨率',[[0,'动态分辨率'],[1280,'720p'],[1600,'900p'],[1920,'1080p'],[2560,'1440p'],[3200,'1800p'],[3840,'2160p · 4K']],'按画面比例计算实际像素，动态档按性能调整分辨率。'],
  ['scale','渲染比例',50,100,5,'%'],['fps','帧率上限',[[0,'跟随屏幕'],...[24,30,45,60,90,120].map(x=>[x,x+' FPS'])]],
  ['fov','外景视野',.78,1.35,.01,'×'],['shake','碰撞震动',0,1.5,.05,'×'],
  ['meter','性能监视',true],['preload','启动时全量预热',true,'预热当前画质下的开放世界、角色、载具、任务和特效。保留本地着色器源码与进度，打开时只补齐缺项。']
 ]],
 ['光照',[
  ['rt','屏幕空间光追',[[0,'关'],[1,'标准'],[2,'精细']],'沿深度缓冲步进光线，计算反射与遮蔽。画面外或被遮挡的物体无法完整反射，不使用硬件 RT 核心。'],
  ['sunPower','太阳光强度',.3,1.8,.025,'×'],['fillPower','环境补光',.3,1.8,.01,'×'],['skyReflections','HDRI 环境光',0,2,.01,'×','按天空亮度与材质粗糙度计算环境漫反射和镜面反射。'],
  ['ao','环境光遮蔽',0,2,.01,'×'],
  ['sunContacts','日光接触阴影',0,1.5,.05,'×','使用场景深度朝阳光方向追踪短距离遮挡，强化轮胎、檐口、枝叶与地面的接触。'],
  ['contactSamples','接触阴影采样',samples([6,10,12,16,24]),'采样越多，轮胎和物体底部的阴影越平滑。开启日光接触阴影后生效。'],
  ['volume','体积光与雾',0,2,.05,'×','控制空气散射的强度。树冠、建筑和山体会遮挡穿过雾气的阳光。'],
  ['airSamples','体积光采样',samples([8,14,16,20,24,32]),'提高逆光、云影和低空薄雾的细节。'],
  ['scatter','远景空气透视',0,2,.01,'×','按距离、高度和日照方向计算远山与海岸之间的空气散射。'],
  ['stock','电影调色',0,1.5,.05,'×','保留暗部细节，柔化高光，随天气控制饱和度。'],
  ['shadows','动态阴影',[[0,'关'],[512,'512'],[1024,'1024'],[2048,'2048'],[4096,'4096']]],
  ['reflections','海面反射长边',...[ [480,640,720,900,1180,1640,2048,2400].map(x=>[x,x+' px']) ]],
  ['road','湿路实时反射',true,'使用镜像相机渲染湿路的倒影。开启后会增加一次场景绘制。'],
  ['puddles','开放世界积水反射',0,1.5,.05,'×','雨天与雨后在近处的平坦路面、广场和跑道生效。'],['exposure','曝光',.5,2,.025,'×'],['bloom','泛光',0,2,.01,'×'],
  ['threshold','泛光阈值',.25,2.5,.025,'×','数值越低，越多明亮物体参与泛光。']
 ]],
 ['环境',[
  ['range','远景裁剪',...[ [4500,7200,9600,12500,15000,18000,22000].map(x=>[x,x/1000+' km']) ],'控制海空及太空远景，能见度还会受天气和水深影响。'],
  ['trees','山林可视距离',800,6000,100,' m'],['clouds','远景云量',0,150,1,'%'],
  ['texture','纹理各向异性',[1,2,4,8,16].map(x=>[x,x===1?'关':x+'×'])],
  ['particles','浪花、风雪与碎屑',0,100,5,'%'],['rain','镜头雨滴',true],['haze','空气雾霭',.5,1.8,.05,'×']
 ]],
 ['镜头',[
  ['aa','抗锯齿', [['off','关'],['fxaa','FXAA'],['taa','TAA · 8 相位'],['taa+','TAA 16 + FXAA']],'快速近似抗锯齿开销较低。时间抗锯齿利用前帧改善细线和运动边缘。'],
  ['msaa','额外多重采样',[[0,'关'],[2,'自动'],[4,'4× MSAA']],'自动档仅在较低像素数启用。4K 多重采样会增加显存占用。'],
  ['persistence','时域抗锯齿累积',.4,1.1,.025,'×','仅 TAA 有效。降低可减少运动拖影，提高可减少远处细线闪烁。'],
  ['motionBlur','动态模糊',0,2,.01,'×'],['shutterAngle','动态快门角度',0,270,5,'°','以 24 帧为基准。角度越大，运动轨迹越长。'],
  ['dof','景深',0,2,.01,'×'],['lensSamples','散焦采样上限',samples([12,16,24,32,48])],
  ['flare','太阳镜头光晕',0,2,.01,'×'],['sharpness','锐化',0,2,.01,'×'],
  ['vignette','暗角',0,2,.01,'×'],['grain','胶片颗粒',0,2,.01,'×']
 ]],
 ['调色',[
  ['temperature','冷暖平衡',-1,1,.01,''],['contrast','对比度',.7,1.4,.025,'×'],
  ['saturation','色彩饱和度',0,1.5,.025,'×'],['vibrance','自然饱和度',-.5,.75,.005,''],
  ['shoulder','电影高光过渡',0,1.5,.05,'×','控制车漆、雪面、霓虹和云层高光过渡到白色的速度。'],
  ['highlight','高光',-1,.5,.005,' EV'],['lift','暗部',-.6,1,.005,' EV'],
  ['clarity','局部纹理对比',0,1.25,.01,'×','在相近深度的表面上细化纹理，避开天空、轮廓和虚焦区域。']
 ]]
]
const all=categories.flatMap(c=>c[1]),key='tailwind.display.11'
const load=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}}
function valid(p){
 const out={...defaults}
 for(const [k,,a,b] of all){
   if(Array.isArray(a)?a.some(([v])=>p?.[k]===v):a===true?typeof p?.[k]==='boolean':Number.isFinite(p?.[k])&&p[k]>=a&&p[k]<=b)out[k]=p[k]
 }
 return out
}
let memory=load(),saved=valid(memory.custom),mode=Object.hasOwn(names,memory.mode)?memory.mode:'auto'
export const gfx=valid(mode==='custom'?saved:presets[mode])
// The old preload preference only covered eight samples and defaulted to off.
gfx.preload=memory.allScenes!==false
gfx.meter=memory.meter===true
export const isAuto=()=>mode==='auto'
export function setAutoProfile(settings){
 Object.assign(presets.auto,settings)
 if(isAuto())qualityPreset('auto')
}
export function qualityPreset(id){
 const p=presets[id];if(!p)return
 const {meter,preload}=gfx;Object.assign(gfx,p,{meter,preload});mode=id
}
export const modeName=()=>names[mode]
const $=id=>document.getElementById(id)
function widget([k,title,a,b,step,unit,detail]){
 const id='gfx-'+k,choice=Array.isArray(a),toggle=a===true,note=choice||toggle?b:detail
 const control=choice?'<select id="'+id+'">'+a.map(([v,label])=>'<option value="'+v+'">'+label+'</option>').join('')+'</select>':
 toggle?'<input type="checkbox" id="'+id+'">':'<input type="range" min="'+a+'" max="'+b+'" step="'+step+'" id="'+id+'"><output></output>'
 return '<label for="'+id+'" class="graphicRow '+(toggle?'toggle':choice?'pick':'slider')+'"><span>'+title+'</span>'+control+(note?'<small>'+note+'</small>':'')+'</label>'
}
export function displayPanel(api){
 const dialog=$('displayPanel')
 const style=document.createElement('style')
 style.textContent=`
 #gfxLooks{display:grid;gap:6px;grid-template-columns:repeat(4,minmax(0,1fr));padding:11px 0 4px}
 #gfxLooks button{display:flex;justify-content:center;align-items:center;gap:6px}
 #gfxLooks i{display:inline-block;width:13px;height:13px;border-radius:50%;background:linear-gradient(130deg,#fcdb95 50%,#4486a8 51%)}
 #gfxLooks button:nth-child(2) i{background:linear-gradient(130deg,#e4ffff 50%,#13bcbc 51%)}
 #gfxLooks button:nth-child(3) i{background:linear-gradient(130deg,#ffe49d 50%,#eb6d53 51%)}
 #gfxLooks button:nth-child(4) i{background:linear-gradient(130deg,#eaafbc 50%,#413764 51%)}
 #displayPanel #gfxLooks [aria-pressed=true]{color:#ffbbdc;border-color:#ff7cb2;background:#ff70a11f}
 #displayPanel #gfxInspect{margin-left:auto}
 #displayPanel :is(#gfxCompare,#gfxInspect){margin-right:8px;padding:4px 10px;touch-action:none;user-select:none;-webkit-touch-callout:none}
 #displayPanel[open]::backdrop{background:linear-gradient(90deg,transparent 55%,#0b031a6b);backdrop-filter:none}
 #displayPanel.comparing{background:transparent!important;border-color:transparent;box-shadow:none;backdrop-filter:none}
 #displayPanel[open].comparing::backdrop{background:transparent;backdrop-filter:none}
 #displayPanel.comparing :is(#gfxBody,#gfxProfiles,#gfxInfo,#gfxAuto,#gfxTabs,.warmRow,footer,.gfxHead>div,#gfxCancel){visibility:hidden}
 #displayPanel.comparing .gfxHead button:not([aria-pressed=true]){visibility:hidden}
 #displayPanel.comparing .gfxHead button[aria-pressed=true]{color:#ffebf4;background:#321b33e0}
 #displayPanel .graphicRow small{color:#d0becf}
 #displayPanel .graphicRow input[type=range]{touch-action:pan-y;min-width:0}
 @media(max-height:570px) and (orientation:landscape){
   #displayPanel :is(#gfxCompare,#gfxInspect){font-size:10px;padding:3px 6px;margin-right:5px}
   #displayPanel #gfxTabs{align-self:center}
   #displayPanel .gfxHead h2{font-size:clamp(12px,1.9vw,18px)}
   #displayPanel #gfxTabs button{font-size:11px;padding:0 2px;min-width:0}
   #displayPanel #gfxBody{min-height:0}
   #displayPanel .graphicRow{min-height:42px;padding:8px 0}
 }
 @media(max-height:360px) and (orientation:landscape){
   #displayPanel #gfxAuto{display:none}
   #displayPanel{grid-template-rows:auto auto auto 1fr auto;gap:2px 10px;padding-block:7px}
   #displayPanel #gfxBody{grid-area:1/2/5/3}
   #displayPanel .warmRow{display:grid;gap:1px}
   #displayPanel .warmState{max-width:100%;text-align:left}
 }
 `
 document.head.appendChild(style)
 const content=categories.map(([title,rows],i)=>'<section data-view="'+i+'"'+(i?' hidden':'')+'>'+(title==='调色'?colorButtons:'')+rows.map(widget).join('')+'</section>').join('')
 dialog.innerHTML='<div class="gfxHead"><div><small>WATA6　/　GRAPHICS</small><h2>画质设置</h2></div><button id="gfxInspect" title="按住查看当前画面">按住预览</button><button id="gfxCompare" title="按住对比打开设置前的颜色和灯光">原色</button><button id="gfxCancel" aria-label="取消并关闭">×</button></div>'+
 '<div id="gfxInfo"></div><div id="gfxAuto"></div><div id="gfxProfiles">'+Object.entries(names).map(([k,v])=>'<button data-preset="'+k+'">'+v+'</button>').join('')+'</div>'+
 '<div id="gfxTabs">'+categories.map(([title],i)=>'<button data-pane="'+i+'">'+title+'</button>').join('')+'</div><div id="gfxBody">'+content+'</div>'+
 '<div class="warmRow"><div class="cacheButtons"><button id="compileShaders" title="重新编译材质并绘制全部场景">重新预热</button><button id="clearShaders" title="清除本机着色器和设备测试记录，保留画质设置与进度">清缓存</button></div><div class="warmState"><span id="compiled" role="status"></span><progress id="warmProgress" hidden max="1" value="0"></progress></div></div><footer><button id="gfxReset">恢复默认</button><button id="gfxRevert">取消</button><button id="gfxSave">应用并保存</button></footer>'
 let old,original,editing,warming=false,timer,comparing
 const compare=$('gfxCompare')
 const compareKeys=[...lookKeys,'exposure','clarity','sunPower','fillPower','skyReflections','volume','puddles','shoulder','bloom','threshold','flare']
 function previewFull(press,button){
   if(!dialog.open||warming||!!comparing===press)return
   clearTimeout(timer)
   if(press){
     comparing={button,values:{...gfx}}
     button.setAttribute('aria-pressed','true')
     if(button===compare)for(const k of compareKeys)gfx[k]=old[k]
   }else{
     if(button&&button!==comparing.button)return
     comparing.button.setAttribute('aria-pressed','false')
     Object.assign(gfx,comparing.values);comparing=null
   }
   dialog.classList.toggle('comparing',press)
   api.update()
 }
 for(const button of [compare,$('gfxInspect')]){
   button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);previewFull(true,button)}
   button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>previewFull(false,button)
   button.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();previewFull(true,button)}}
   button.onkeyup=button.onblur=()=>previewFull(false,button)
 }
 window.addEventListener('blur',()=>previewFull(false))
 const label=()=>{
   $('gfxInfo').textContent=$('deviceInfo').textContent+'　/　'+modeName()
   $('gfxAuto').textContent=api.advice()
   if(!warming)$('compiled').title=$('compiled').textContent=api.report()
 }
 function tab(n){
   for(const b of dialog.querySelectorAll('[data-pane]'))b.setAttribute('aria-pressed',+b.dataset.pane===n)
   for(const c of dialog.querySelectorAll('[data-view]'))c.hidden=+c.dataset.view!==n
   $('gfxBody').scrollTop=0
 }
 function refresh(){
   label()
   for(const b of dialog.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',b.dataset.preset===mode)
   for(const b of dialog.querySelectorAll('[data-tone]'))b.setAttribute('aria-pressed',lookKeys.every(key=>gfx[key]===looks[b.dataset.tone][key]))
   for(const [k,,a,,,unit] of all){
     const el=$('gfx-'+k)
     if(a===true)el.checked=gfx[k];else el.value=String(gfx[k])
     if(typeof a==='number'){
       el.nextElementSibling.textContent=Number(gfx[k].toFixed(3))+unit
       el.style.setProperty('--fill',100*(gfx[k]-a)/(Number(el.max)-a)+'%')
     }
   }
 }
 function preview(){
   clearTimeout(timer);timer=setTimeout(()=>{if(dialog.open&&!warming){api.update();label()}},75)
   refresh()
 }
 function choose(id){
   if(id==='custom'){const {preload,meter}=gfx;Object.assign(gfx,editing,{preload,meter});mode=id}
   else qualityPreset(id)
   preview()
 }
 function open(){
   if(dialog.open)return
   old={...gfx};original=mode;editing={...saved}
   api.enter();tab(0);refresh();dialog.showModal();$('gfxCancel').focus()
 }
 function finish(apply){
   if(warming)return
   previewFull(false)
   clearTimeout(timer)
   if(!apply){Object.assign(gfx,old);mode=original}
   else{
     saved={...editing}
     try{localStorage.setItem(key,JSON.stringify({mode,custom:saved,meter:gfx.meter,allScenes:gfx.preload}))}catch{}
   }
   dialog.close();api.update();api.leave()
 }
 dialog.oncancel=e=>{e.preventDefault();finish(false)}
 dialog.onclick=e=>{
   const b=e.target.closest('button');if(!b||warming)return
   if(b.dataset.preset)choose(b.dataset.preset)
   if(b.dataset.tone){Object.assign(gfx,looks[b.dataset.tone]);mode='custom';editing={...gfx};preview()}
   if(b.hasAttribute('data-pane'))tab(+b.dataset.pane)
 }
 for(const [k,,a] of all){
   $('gfx-'+k).oninput=e=>{
     gfx[k]=a===true?e.target.checked:k==='aa'?e.target.value:+e.target.value
     if(k!=='meter'&&k!=='preload'){mode='custom';editing={...gfx}}
     preview()
   }
 }
 $('graphics').onclick=$('advanced').onclick=open
 $('gfxReset').onclick=()=>{mode='auto';Object.assign(gfx,presets.auto,{meter:false,preload:true});preview()}
 $('gfxSave').onclick=()=>finish(true)
 $('gfxCancel').onclick=$('gfxRevert').onclick=()=>finish(false)
 $('clearShaders').onclick=async()=>{
   if(warming)return
   warming=true
   const buttons=dialog.querySelectorAll('button,input,select')
   for(const el of buttons)el.disabled=true
   try{$('compiled').title=$('compiled').textContent=await api.clear()}
   finally{warming=false;for(const el of buttons)el.disabled=false}
 }
 $('compileShaders').onclick=async()=>{
   if(warming){api.cancel();return}
   warming=true;clearTimeout(timer)
   for(const b of dialog.querySelectorAll('input,select,button:not(#compileShaders)'))b.disabled=true
   $('compileShaders').textContent='停止预热'
   const bar=$('warmProgress')
   bar.value=0;bar.hidden=false
   try{await api.warm((v,p,done,total)=>{
     $('compiled').textContent=/^已(预热|停止)/.test(v)?v:done+' / '+total+' · '+v
     $('compiled').title=v;bar.value=p
   })}
   catch(err){console.error(err);$('compiled').textContent='预热中止，已恢复画面'}
   finally{
     warming=false;bar.hidden=true
     for(const b of dialog.querySelectorAll('input,select,button'))b.disabled=false
     $('compileShaders').textContent='重新预热';label()
   }
 }
 $('compiled').textContent=api.report()
 return {open,label}
}
