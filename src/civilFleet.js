import {civilProfile} from './civilCabProfile.js'
import {viewport} from './viewport.js'
const $=id=>document.getElementById(id)
const {sin,cos,tan,PI,min,max,abs}=Math
const normalize=s=>s.toLowerCase().replace(/[-_/.\s]/g,'')
const aliases={'空客':'空中客车 Airbus','波音':'Boeing','中国商飞':'COMAC','巴航工业':'Embraer 巴西航空','西飞':'新舟 西安飞机'}
export function civilSeries(m){
 if(m.make!=='支线')return m.make
 if(m.code.startsWith('CRJ'))return 'CRJ'
 if(m.code.startsWith('MD'))return 'MD'
 if(m.name.startsWith('ATR'))return 'ATR'
 if(m.code.startsWith('DH'))return 'DHC'
 if(m.name.startsWith('Fokker'))return 'Fokker'
 return '其他支线'
}
export function classOf(m){
 if(m.style==='prop')return 'prop'
 if(m.style==='wide'||m.style==='jumbo'||['A306','A310'].includes(m.code))return 'wide'
 return 'jet'
}
export function civilMatch(models,query='',series='',kind='all'){
 const q=normalize(query)
 return models.filter(m=>{
   if(kind!=='all'&&classOf(m)!==kind||series&&series!==civilSeries(m))return false
   if(!q)return true
   const makes=[m.make,civilSeries(m),...(aliases[m.make]||'').split(' ')].map(normalize)
   const types=[m.name,m.code,civilProfile(m.code).family].map(normalize)
   if(m.make==='波音')types.push('b'+types[0])
   return makes.some(name=>name.includes(q)||types.some(type=>type.includes(q)||(name+type).includes(q)))
 })
}

// Keep the preview on the live Three.js stage. Compose into the uncovered
// area, even for asymmetric screen insets and portrait landscape emulation.
export function frameAircraft(f,d,aspect,space,gear){
 const {length,span,radius}=d.aircraft
 const yaw=d.az,tilt=d.el,c=cos(yaw),s=sin(yaw),h=cos(tilt),v=sin(tilt)
 const zoom=d.zoom,half=tan(PI*36/360)
 const projectedX=max(abs(c)*length,abs(s)*span)+min(abs(c)*length,abs(s)*span)*.21
 const far=max(abs(s)*length,abs(c)*span)
 const projectedY=max(radius*3.2+length*.115,far*abs(v)+radius*1.55)
 const fit=max(projectedX/(.765*space.w*aspect),projectedY/(.71*space.h))*.5/half+far*.24
 const dist=fit*zoom
 const side=dist*aspect*half*space.dx,vertical=dist*half*space.dy
 const center=.054*length-.14*radius
 f.pitch=f.roll=f.lean=f.yaw=0
 f.fov=36;f.aperture=.015
 f.at=[c*side-s*v*vertical,center+h*vertical,s*side+c*v*vertical]
 f.cam=[f.at[0]+s*h*dist,f.at[1]+v*dist,f.at[2]-c*h*dist]
 f.course.gearDown=gear
 f.course.flaps=gear*.56
}
const views={orbit:[.754,.315],side:[0,.034],nose:[PI/2,.067],top:[0,1.564]}
export function civilFleet({panel,state,choose,back,close,fly,service}){
 const list=$('civilList'),make=$('civilMake'),input=$('civilSearch'),start=$('civilLaunch'),book=$('civilService')
 const [badge,title,stats]=$('civilInfo').children
 const filters=[...panel.querySelectorAll('button[data-kind]')],angles=[...panel.querySelectorAll('button[data-angle]')]
 const gearButton=$('civilGear')
 let models=[],filtered=[],kind,selected,view,gear=0,gearTarget=0,space,pending
 const edge=panel.querySelector('.airframes')
 function measure(){
   const r=viewport.rect(edge)
   const narrow=viewport.width/viewport.height<=1.17
   const dx=narrow?0:r.right/viewport.width
   const dy=narrow?1-r.top/viewport.height:0
   space={dx,dy,w:1-dx,h:1-dy}
 }
 const observer=new ResizeObserver(()=>{if(!panel.hidden)measure()})
 function orient(mode,immediate=false){
   view=mode
   for(const b of angles)b.setAttribute('aria-pressed',String(b.dataset.angle===view))
   if(!views[mode])return
   const d=state(),[az,tilt]=views[mode]
   const target=d.az+Math.atan2(sin(az-d.az),cos(az-d.az))
   d.target[0]=target;d.target[1]=tilt;d.target[2]=1
   if(immediate){d.az=target;d.el=tilt;d.zoom=1}
   d.manual=mode!=='orbit'
 }
 function retract(on){
   gearTarget=Number(on)
   gearButton.setAttribute('aria-pressed',String(!!on))
   gearButton.textContent=on?'收起起落架':'放下起落架'
 }
 function select(m,focus=false){
   if(!m)return
   const changed=m!==selected
   selected=m
   if(changed)choose(m)
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.airframe===m.code))
   const row=list.querySelector('[aria-pressed=true]')
   if(row){
     if(focus)row.focus({preventScroll:true})
     row.scrollIntoView({block:'nearest'})
   }
   const control=civilProfile(m.code).control==='side'?'侧杆':'驾驶盘'
   badge.textContent=m.make+'　/　'+m.code+'　·　'+control
   title.textContent=m.name
   stats.textContent='机身长 '+m.length.toFixed(1)+' m　翼展 '+m.span.toFixed(1)+' m　'+m.engines+' 发　'+m.seats+' 座'
   panel.dataset.aircraft=m.code
 }
 function update(){
   filtered=civilMatch(models,input.value,make.value,kind)
   for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.kind===kind))
   $('civilCount').textContent=filtered.length+' / '+models.length
   list.replaceChildren(...filtered.map(m=>{
     const row=document.createElement('button')
     row.dataset.airframe=m.code
     row.innerHTML='<span>'+m.code+'</span><b>'+m.name+'</b><em>'+m.seats+' 座</em>'
     row.title=m.make+' '+m.name+' · '+m.code
     return row
   }))
   book.disabled=start.disabled=!filtered.length
   if(!filtered.length){
     list.innerHTML='<p>没有匹配机型</p><button id="clearCivilSearch" type="button">重置筛选</button>'
     $('clearCivilSearch').onclick=()=>{make.value=input.value='';kind='all';update()}
     return
   }
   const exact=filtered.find(m=>m.code.toLowerCase()===normalize(input.value))
   select(exact||(filtered.includes(selected)?selected:filtered[0]))
 }
 function open(all,code,scheduled){
   models=all
   const query=String(code||'').toUpperCase()
   selected=models.find(m=>m.code===query)||models.find(m=>m.code==='C919')||models[0]
   make.replaceChildren(new Option('全部系列',''),...[...new Set(models.map(civilSeries))].map(s=>new Option(s,s)))
   book.hidden=!scheduled
   panel.dataset.waiting=''
   input.value='';kind='all'
   $('atlas').classList.add('civilBrowsing');panel.hidden=false
   observePanel()
   choose(selected);retract(false);gear=0;orient('orbit',true);update()
 }
 function observePanel(){observer.observe(edge);measure()}
 function hide(){
   observer.disconnect()
   panel.hidden=true;$('atlas').classList.remove('civilBrowsing')
   if(panel.contains(document.activeElement))document.activeElement.blur()
   delete panel.dataset.aircraft;delete panel.dataset.preview;delete panel.dataset.waiting
 }
 function launch(run){
   if(!filtered.length||!selected||pending)return
   pending=true
   try{run(selected.code)}finally{pending=false}
 }
 function advance(step){
   if(!filtered.length)return
   const i=filtered.indexOf(selected)
   select(filtered[(i+step+filtered.length)%filtered.length],true)
 }
 function keys(k){
   if(k==='Escape'){back();return}
   if(k==='KeyV'){close();return}
   if(k==='Enter'){launch(fly);return}
   if(k==='ArrowLeft'||k==='ArrowUp')advance(-1)
   if(k==='ArrowRight'||k==='ArrowDown')advance(1)
 }
 window.addEventListener('keydown',e=>{
   if(panel.hidden||document.querySelector('dialog[open]'))return
   e.stopImmediatePropagation()
   if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.code==='Tab')return
   if(e.target===make&&e.code!=='Escape'||e.target===input&&e.code!=='Escape'&&e.code!=='Enter')return
   if((e.code==='Enter'||e.code==='Space')&&e.target.tagName==='BUTTON'&&!e.target.dataset.airframe)return
   if(e.code==='Escape'&&e.target===input&&input.value){e.preventDefault();input.value='';update();return}
   e.preventDefault()
   if(!e.repeat||e.code.startsWith('Arrow'))keys(e.code)
 },true)
 for(const b of angles)b.onclick=()=>orient(b.dataset.angle)
 for(const b of filters)b.onclick=()=>{kind=b.dataset.kind;update()}
 list.onclick=e=>{
   const row=e.target.closest('[data-airframe]')
   if(row)select(filtered.find(m=>m.code===row.dataset.airframe))
 }
 input.oninput=make.onchange=update
 $('civilClose').onclick=close
 $('civilBack').onclick=back
 gearButton.onclick=()=>retract(!gearTarget)
 start.onclick=()=>launch(fly)
 book.onclick=()=>launch(service)
 return {open,hide,keys,get active(){return !panel.hidden},orbit(){
   if(view!=='free')orient('free')
 },frame(f,d,aspect){
   gear+=(gearTarget-gear)*(1-Math.exp(-6*(d.dt||0)))
   frameAircraft(f,d,aspect,space,gear)
   if(panel.dataset.preview!==d.aircraft.code)panel.dataset.preview=d.aircraft.code
   if(panel.hasAttribute('data-waiting'))delete panel.dataset.waiting
 }}
}
