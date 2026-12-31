import {surveyed,geoMarks,publishedMarks as cityLandmarks,surveyFor,requestSurvey} from './citySurvey.js'
import {surveyRoads,apron} from './surveyRoads.js'
import {regions,offset,origin,northCamp,inSurvey,home} from './geoid.js'
import {cities,cityStart,siteAt,gateways,cityStrip} from './continent.js'
import {catalog,vistas,stopGroup} from './worldDestinations.js'
import {nextTurn} from './surveyJunction.js'
import {cityDrawing,cityPath,snapStreet,waypointLine} from './streetAtlas.js'
import {mesaRoute} from './mesaPark.js'
import {cityChannel} from './riverBend.js'
import {urbanForm} from './urbanForm.js'
import {roadPlanner,tripReading,radarRoads} from './roadGuide.js'
import {landmarkVisit} from './landmarkTour.js'
import {drawContinent,flightBounds,islands,islandPorts} from './continentAtlas.js'
import {distance as distanceText} from './flightLog.js'
import {flightRadar} from './flightRadar.js'
export {flightRadar}
import {viewport} from '../viewport.js'
const $=id=>document.getElementById(id)
const {min,max,round,hypot,atan2,cos,sin,PI}=Math
const desc=p=>p.lon.toFixed(3)+'°E   '+p.lat.toFixed(3)+'°N'
const peaks=[regions[0],northCamp,...regions.slice(1)]
const groups={cities,roads:cities,peaks,nature:vistas,links:catalog}
const landPoints=[...cities,...peaks,...vistas,...catalog.filter(a=>!a.space)]
groups.all=[...cities,islands,...islandPorts,...peaks,...vistas,...catalog]
const names={all:'全图',roads:'城际公路',cities:'都会与航站',peaks:'青藏高原',nature:'山川湖海',links:'载具分区'}
const project=(lon,lat)=>[(lon-67)/69,(54-lat)/36]
const clamp=(v,a,b)=>min(b,max(a,v))
function distance(a,b){
 const r=PI/180
 return 12742*Math.asin(min(1,Math.sqrt(sin((a.lat-b.lat)*r/2)**2+cos(a.lat*r)*cos(b.lat*r)*sin((a.lon-b.lon)*r/2)**2)))
}
export function plateauMap(high,player,go,back,canTravel,assist,garage,original,metro,resume){
 const canvas=$('reliefMap'),panel=$('plateauPanel'),list=$('plateauSites')
 const img=new Image(),g=canvas.getContext('2d')
 let selected=regions[0],busy=false,box,mode='peaks',zoom=1,cx=.5,cy=.5
 const rect=()=>viewport.rect(canvas)
 const points=new Map()
 const planner=roadPlanner(high,player,draw,async site=>{
   if(busy||!canTravel())return
   busy=true;$('roadBegin').disabled=true
   try{await go(site)}
   catch(e){$('plateauInfo').textContent='公路未就绪，请重试';console.error(e)}
   finally{busy=false;$('roadBegin').disabled=false}
 },canTravel,resume)
 const dialog=$('islandMap'),header=dialog.querySelector('header')
 const button=(id,title,where,before)=>{
   const b=document.createElement('button')
   b.type='button';b.id=id;b.textContent=title
   where.insertBefore(b,before||null)
   return b
 }
 const terminal=button('goTerminal','航站楼',$('launchCity'),$('goRunway'))
 const overview=button('worldOverview','全图',header,$('plateauSwitch'))
 const layers=button('atlasSidebar','收起目录',header,$('closeChart'))
 const track=button('atlasTrack','航迹',header,$('metroSwitch'))
 const target=button('atlasTarget','目标',$('worldZoom'))
 const search=document.createElement('input')
 search.id='atlasFind';search.type='search';search.placeholder='搜索城市、地标或目的地'
 search.autocomplete='off';search.setAttribute('aria-label',search.placeholder)
 list.before(search)
 const credit=$('plateauView').querySelector('a')
 const source=credit.textContent,link=credit.getAttribute('href')
 const legend=document.createElement('div')
 legend.id='atlasLegend';$('plateauView').append(legend)
 let streets,full=false,queued=0
 const request=()=>{if(!queued)queued=requestAnimationFrame(()=>{queued=0;draw()})}
 const setSide=hide=>{
   panel.classList.toggle('canvasOnly',hide)
   layers.textContent=hide?'显示目录':'收起目录'
   layers.setAttribute('aria-expanded',String(!hide))
   request()
 }
 layers.hidden=track.hidden=true
 layers.onclick=()=>setSide(!panel.classList.contains('canvasOnly'))
 overview.onclick=()=>{
   if(busy)return
   if(panel.hidden)toggle(true,'all')
   else if(mode!=='all')chooseGroup('all',selected)
   showLocal(false);zoom=1;cx=cy=.5
   draw()
 }
 function followFlight(){
   if(!high.flight||busy)return
   showLocal(false)
   ;({zoom,cx,cy}=flightBounds(rect().width,rect().height,high.flight,high.pos(player())))
   draw()
 }
 track.onclick=followFlight
 function showLocal(on,mark){
   const p=player(),at=p&&siteAt(high,p.x,p.z)
   const near=at&&at.site.id===selected.id&&surveyed(selected)
   streets=on?{x:mark?.x??(near?at.x:0),z:mark?.z??(near?at.z:-150),zoom:mark?5.5:1}:null
   if(on&&surveyed(selected)&&!surveyFor(selected))requestSurvey(selected).then(request)
   $('streetView').textContent=on?'世界':'街区'
 }
 $('streetView').onclick=()=>{showLocal(!streets);draw()}
 function previewMark(){
   if(!selected.city)return
   const idx=+$('sightList').value
   const pin=!streets&&geoMarks(selected)[idx]
   if(pin)focus(pin,max(zoom,620))
   else showLocal(true,cityLandmarks(selected)[idx])
   draw()
 }
 $('sightList').onchange=previewMark
 function focusSelection(){
   if(streets)previewMark()
   else if(!selected.space){
     focus(selected,selected.island||selected.region==='reef'?830:selected.city?190:35)
     draw()
   }
 }
 target.onclick=focusSelection
 function caption(){
   const flight=high.flight
   const icon=(key,text)=>'<span class="'+key+'">'+text+'</span>'
   const link=streets?'street':flight?'flight':'continent'
   const title=streets?selected.name+(surveyed(selected)?' · 实景路网':' · 互动街区'):mode==='all'?'世界全图':names[mode]
   if(dialog.dataset.chart!==title){
     dialog.dataset.chart=title
     dialog.querySelector('h2').textContent=title
   }
   overview.setAttribute('aria-pressed',String(full))
   track.hidden=!flight
   target.hidden=!!selected.space
   legend.dataset.layer=link
   if(flight&&!streets){
     const destination=flight.destination
     const first=flight.origin?.name||'起飞点'
     const last=destination?.name||'自由飞行'
     const value=flight.arrived?100:min(99.9,Math.floor(10000*clamp(flight.progress||0,0,1))/100)
     const progress=value.toFixed(value<1?2:1)
     const next=destination?'剩余 '+distanceText(flight.remaining)+'  ·  '+progress+'%':''
     const line=first+'  →  '+last
     const text='已飞 '+distanceText(flight.flown)
     const key=[line,text,next].join('|')
     if(legend.dataset.cache!==key){
       legend.dataset.cache=key
       legend.innerHTML='<strong></strong>'+icon('done',text)+(destination?icon('todo',next):'')
       legend.firstChild.textContent=line
       legend.style.setProperty('--progress',progress+'%')
     }
   }else if(legend.dataset.cache!==link){
     legend.dataset.cache=link
     legend.innerHTML=streets?'':icon('station','城市机场')+icon('highway','高速')+icon('national','国道')+icon('peak','山峰')+icon('wild','自然')+icon('port','载具')
   }
   legend.hidden=!!streets
 }
 function draw(){
   if(panel.hidden||!dialog.open)return
   const {width:w,height:h}=rect(),pos=player(),p=high.pos(pos)
   if(!w||!h)return
   const scale=min(devicePixelRatio||1,2)
   if(canvas.width!==round(w*scale)||canvas.height!==round(h*scale)){
     canvas.width=round(w*scale);canvas.height=round(h*scale)
   }
   g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h);g.save()
   full=mode==='all'&&!streets&&zoom===1
   caption()
   canvas.dataset.flight=high.flight?.destination?.name||(high.flight?'free':'')
   canvas.dataset.trail=String(high.flight?.trail?.length||0)
   canvas.dataset.layer=streets?'street':mode
   canvas.dataset.gps=p.lon.toFixed(6)+','+p.lat.toFixed(6)
   if(streets){
     const at=siteAt(high,pos.x,pos.z)
     const local=at?.site.id===selected.id
     const goal=local&&high.streetGoal?.city===selected.id?high.streetGoal:null
     const focus=local?at:{site:selected,remote:true}
     box=cityDrawing(g,w,h,focus,local?metro.obstacles:[],pos.a,goal,streets)
     canvas.dataset.focus=selected.id;canvas.dataset.zoom=streets.zoom.toFixed(2)
   }else{
     const tour=mode==='roads'
     if(tour)selected=cities.find(a=>a.id===planner.plan.to)
     box=drawContinent(g,{request,img,w,h,p,heading:pos.viewYaw??pos.a??0,cx,cy,zoom,selected,mode,
       plan:tour?planner.plan:high.trip,choice:tour?planner.choice:null,flight:high.flight,
       active:groups[mode],places:landPoints,points})
     canvas.dataset.focus=selected.id;canvas.dataset.zoom=zoom.toFixed(2)
   }
   const detailed=!!box.surveys?.length||!!(streets&&surveyed(selected))
   canvas.dataset.survey=box.surveys?.join(',')||''
   credit.textContent=detailed?'© OpenStreetMap contributors · OpenFreeMap · © OpenMapTiles ↗':source
   credit.href=detailed?'./plateau-data/cities/credits.html':link
   g.restore()
 }

 function focus(site,k){
   zoom=clamp(k,1,2200)
   ;[cx,cy]=zoom===1?[.5,.5]:project(site.lon,site.lat)
 }
 function select(site,move=false){
   if(busy)return
   selected=site
   const posNow=player()
   const local=!!site.city&&site.id===posNow.city
   $('streetView').hidden=!site.city
   showLocal(local&&mode!=='all')
   if(move&&!site.space){
     const k=site.island||['reef','bay'].includes(site.region)?860:site.corridor?22:site.park?670:site.city?(surveyed(site)?218:6):14
     focus(site,k)
   }
   const city=!!site.city,linked=!!site.region
   $('sightGo').hidden=!city
   if(city){
     $('sightList').replaceChildren(...cityLandmarks(site).map((m,i)=>new Option(m.name,i)))
     $('sightStreet').disabled=$('sightFly').disabled=!canTravel()
   }
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.place===site.id))
   const pos=high.pos(player()),d=site.space?'':'　·　'+distanceText(high.flight?.destination?.name===site.name?high.flight.remaining:distance(pos,site)*1000)
   const help=site.island?'蔚蓝群岛 · '+site.kind:site.id==='pin'?desc(site):linked?stopGroup(site):city?site.district+(surveyed(site)?' · 1:1 米制路网 · 中心选区':' · '+cityLandmarks(site).length+' 处地标'):site.land?'营地探索':'可选任意坐标'
   $('plateauInfo').textContent=site.name+d+'\n'+(canTravel()?help:'请先完成当前任务或订单')
   for(const id of ['guideHigh','trekHigh','goHigh','goCoast','goTerminal','goRunway','cityCar'])$(id).disabled=!canTravel()
   terminal.hidden=!city&&site.id!=='home-airfield'&&site.id!=='islands'
   terminal.textContent=city?'航站楼':'海风 T1 航站楼'
   $('launchCity').hidden=!city&&!linked&&terminal.hidden
   $('goRunway').hidden=linked&&(site.region==='bay'||site.space)
   $('goRunway').textContent=linked?'原景远征':'跑道起飞'
   $('cityCar').textContent=linked?'自选载具':'换乘载具'
   $('highOptions').hidden=linked
   $('trekHigh').hidden=!!site.land&&!city
   $('trekHigh').textContent=city?(surveyed(site)?'地理航览':'空中俯瞰'):'越野探索'
   $('goHigh').textContent=site.island?'前往群岛':linked?'分区出发':city?'市中心':site.land?'前往营地':'快速前往'
   draw()
 }
 function chooseGroup(name,site){
   if(busy)return
   mode=name
   search.hidden=mode!=='all'
   search.value=''
   panel.dataset.mode=mode
   const dest=site||groups[mode][0]
   for(const b of $('continents').children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
   const road=mode==='roads'
   for(const id of ['roadActions','roadOptions'])$(id).hidden=!road
   $('plateauGo').hidden=road
   if(road){
     showLocal(false);$('streetView').hidden=true
     $('sightGo').hidden=$('launchCity').hidden=$('highOptions').hidden=true
     list.dataset.mode=mode;zoom=1;cx=cy=.5;planner.enter()
     return
   }
   list.replaceChildren()
   for(const s of groups[mode]){
     const b=document.createElement('button')
     b.dataset.place=s.id;b.textContent=s.name
     b.dataset.find=s.name+(s.city?cityLandmarks(s).map(m=>m.name).join(''):'')
     const badge=document.createElement('span')
     badge.textContent=s.island?s.kind:s.city?(s.corridor?'北线':'机场'):s.region?stopGroup(s):s.lon.toFixed(2)+'° E'
     b.append(badge);b.onclick=()=>{
       select(s,true)
       if(s.city&&search.value.trim()){
         const i=cityLandmarks(s).findIndex(m=>m.name.includes(search.value.trim()))
         if(i!==-1){$('sightList').value=String(i);previewMark()}
       }
     };list.append(b)
   }
   focus(dest,mode==='peaks'?2.55:1)
   list.dataset.mode=mode
   if(mode==='peaks'){cx=.30;cy=.62}
   select(dest)
   const active=list.querySelector('[aria-pressed="true"]')
   list.scrollTop=active?active.offsetTop-list.firstChild.offsetTop:0
 }
 search.oninput=()=>{
   for(const b of list.children)b.hidden=!b.dataset.find.includes(search.value.trim())
   list.scrollTop=0
 }
 search.onkeydown=e=>{
   if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';search.oninput()}
   if(e.key==='Enter'){e.preventDefault();list.querySelector('button:not([hidden])')?.click()}
   e.stopPropagation()
 }
 $('continents').onclick=e=>{if(e.target.dataset.mode)chooseGroup(e.target.dataset.mode)}
 const at=e=>[viewport.x(e)-rect().left,viewport.y(e)-rect().top]
 function scaleAt(x,y,k,toX=x,toY=y){
   if(!box)return
   if(streets){
     const ratio=streets.zoom/clamp(streets.zoom*k,1,18)
     streets.x=clamp(streets.x+((x-rect().width/2)-(toX-rect().width/2)*ratio)/box.s,-10500,10500)
     streets.z=clamp(streets.z+((y-rect().height/2)-(toY-rect().height/2)*ratio)/box.s,-10500,10500)
     streets.zoom/=ratio
   }else{
     const f=zoom/clamp(zoom*k,1,2200)
     zoom/=f
     cx=clamp(cx+((x-rect().width/2)-(toX-rect().width/2)*f)/box.width,0,1)
     cy=clamp(cy+((y-rect().height/2)-(toY-rect().height/2)*f)/box.height,0,1)
     if(zoom<=1.001){cx=cy=.5;zoom=1}
   }
   draw()
 }
 let start,drag,prev
 const fingers=new Map()
 function pinch(){
   const [a,b]=fingers.values()
   return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,max(1,hypot(a[0]-b[0],a[1]-b[1]))]:[...a,1]
 }
 canvas.onpointerdown=e=>{
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId)
   start=at(e);fingers.set(e.pointerId,start);drag=fingers.size>1;prev=pinch()
 }
 canvas.onpointermove=e=>{
   if(!fingers.has(e.pointerId)||!box)return
   fingers.set(e.pointerId,at(e))
   const p=pinch()
   if(!drag&&hypot(p[0]-start[0],p[1]-start[1])<=4)return
   drag=true
   scaleAt(prev[0],prev[1],p[2]/prev[2],p[0],p[1]);prev=p
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(fingers.delete(e.pointerId)&&fingers.size)prev=pinch()
 }
 function reveal(){
   if(panel.classList.contains('canvasOnly'))setSide(false)
   const active=list.querySelector('[aria-pressed="true"]')
   if(active)list.scrollTop=active.offsetTop-list.firstChild.offsetTop
 }
 canvas.onpointerup=e=>{
   if(!fingers.delete(e.pointerId))return
   if(fingers.size){prev=pinch();return}
   if(drag||!box||busy)return
   const [x,y]=at(e),{l,t,width,height}=box
   const label=box.labels?.find(q=>x>=q.x&&x<=q.x+q.w&&y>=q.y&&y<=q.y+q.h)
   if(streets){
     if(label?.cancel){high.streetGoal=null;draw();return}
     if(label?.mark&&box.remote){
       $('sightList').value=String(label.idx)
       previewMark();reveal();return
     }
     const gx=(x-l)/box.s,gz=(y-t)/box.s
     if(box.remote){streets.x=gx;streets.z=gz;streets.zoom=min(12,streets.zoom*1.6);draw();return}
     const goal=snapStreet(label?.mark?.x??gx,label?.mark?.z??gz,selected),prior=high.streetGoal
     if(!goal){$('plateauInfo').textContent='附近找不到街道，请点选道路';return}
     if(label?.mark)goal.name=label.mark.name
     high.streetGoal=prior?.city===selected.id&&hypot(prior.x-goal.x,prior.z-goal.z)*box.s<14?null:{...goal,city:selected.id}
     draw();return
   }
   const lon=67+69*(x-l)/width,lat=54-36*(y-t)/height
   let nearest,range=14
   for(const [s,[u,v]] of points){
     const d=hypot(u-x,v-y)
     if(d<range){nearest=s;range=d}
   }
   if(label?.site)nearest=label.site
   if(mode==='roads'){
     if(nearest?.city){$('roadTo').value=nearest.id;$('roadTo').onchange();reveal()}
     return
   }
   if(nearest?.mark){
     select(nearest.site)
     $('sightList').value=String(nearest.idx)
     previewMark()
   }else if(nearest?.island){
     select(nearest)
     if(zoom<130)focusSelection()
   }else if(nearest||inSurvey(lon,lat)){
     select(nearest||{id:'pin',name:'自选坐标',lon,lat,bearing:0,distance:0})
   }else return
   reveal()
 }
 canvas.onwheel=e=>{e.preventDefault();scaleAt(...at(e),Math.exp(-clamp(e.deltaY,-180,180)*(e.ctrlKey?.009:.003)))}
 canvas.ondblclick=e=>{if(!streets)scaleAt(...at(e),2)}
 canvas.tabIndex=0
 canvas.onkeydown=e=>{
   const k=e.key
   if(!['+','=','-','Home','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))return
   e.preventDefault();e.stopPropagation()
   const x=rect().width/2,y=rect().height/2
   if(k==='Home')overview.click()
   else scaleAt(x,y,k==='-'?.5:k==='+'||k==='='?2:1,x+(k==='ArrowLeft'?60:k==='ArrowRight'?-60:0),y+(k==='ArrowUp'?60:k==='ArrowDown'?-60:0))
 }
 $('worldZoom').onclick=e=>{
   const k=Number(e.target.dataset.z)
   if(k===0){
     const w=player(),at=siteAt(high,w.x,w.z)
     if(at?.site.city&&selected.id===at.site.id&&mode!=='roads'){
       streets={x:at.x,z:at.z,zoom:4}
     }else{
       showLocal(false)
       focus(high.pos(w),!w.highland&&!high.flight?780:high.flight?40:46)
     }
     draw()
   }else if(k)scaleAt(rect().width/2,rect().height/2,k)
 }
 function toggle(on,tab){
   if(busy)return
   $('mapColumns').hidden=on;panel.hidden=!on
   dialog.classList.toggle('wideAtlas',on)
   layers.hidden=!on;track.hidden=!on||!high.flight
   setSide(false)
   $('plateauSwitch').textContent=on?'群岛地图':'世界地图'
   $('metroSwitch').textContent=on?'载具换乘':'城市直达'
   $('plateauSwitch').setAttribute('aria-pressed',String(on))
   overview.setAttribute('aria-pressed','false')
   dialog.querySelector('h2').textContent=on?'世界全图':'蔚蓝群岛'
   delete dialog.dataset.chart
   dialog.querySelector('header small').textContent=on?'WATA6　 /　 WORLD ATLAS':'WATA6　 /　 ISLAND ATLAS'
   $('visits').style.visibility=on?'hidden':''
   if(!on)return
   if(!img.src){img.onload=draw;img.src='./plateau-data/continent.png'}
   const w=player(),near=siteAt(high,w.x,w.z)?.site
   const target=high.flight?.destination||(near?.city?near:high.target)||selected
   const group=tab||((high.flight||!w.highland)?'all':high.trip&&!near?'roads':Object.keys(groups).find(key=>key!=='all'&&groups[key].some(s=>s.id===target.id))||'all')
   const same=groups[group].find(s=>s.id===target.id)
   chooseGroup(group,same||(!tab&&target.id==='pin'?target:undefined))
   if(high.flight&&!tab)followFlight()
 }

 async function visit(action){
   if(busy||!canTravel())return
   const buttons=['sightFly','sightStreet','goHigh','goCoast','trekHigh','guideHigh','goTerminal','goRunway','cityCar'].map($)
   busy=true
   for(const b of buttons)b.disabled=true
   const btn=$(action==='terminal'?'goTerminal':action==='runway'?'goRunway':action==='air'?'trekHigh':'goHigh'),label=btn.textContent
   btn.textContent=action==='air'&&!selected.city?'寻找缓坡…':'加载中…'
   try{
     if(action==='sightFly'||action==='sightStreet')await go(landmarkVisit(selected,+$('sightList').value,action==='sightFly'))
     else if(action==='terminal')await go(selected.city?cityStart(selected,'terminal'):{id:'island',mode:'terminal'})
     else if(selected.region&&action==='runway')original(selected)
     else await go(selected.city?cityStart(selected,action):action==='air'?{...selected,land:true,trail:true}:selected)
     if(high.target?.trail)high.target=selected
   }catch(e){
     $('plateauInfo').textContent=e.message==='trail'?'附近未找到有精细高程的缓坡，请换点或选择空中飞越':'地形未就绪，请重试'
     if(e.message!=='trail')console.error(e)
   }finally{
     busy=false;btn.textContent=label
     for(const b of buttons)b.disabled=false
   }
 }
 $('sightFly').onclick=()=>visit('sightFly')
 $('sightStreet').onclick=()=>visit('sightStreet')
 $('goHigh').onclick=()=>visit('drive')
 terminal.onclick=()=>visit('terminal')
 $('goRunway').onclick=()=>visit('runway')
 $('trekHigh').onclick=()=>visit('air')
 $('guideHigh').onclick=()=>{if(!busy&&canTravel())assist(selected)}
 $('goCoast').onclick=()=>{if(!busy&&canTravel())back()}
 $('cityCar').onclick=()=>{if(!busy)garage(selected)}
 return {toggle,draw,get open(){return !panel.hidden},get busy(){return busy}}
}

function roadChart(g,w,at,yaw,drive,air,path){
 const urban=at.site.city
 const m=air?47:w.foot?1.84:urban?5.4:13
 g.save()
 g.fillStyle=urban?'#213b33':'#845449';g.fillRect(0,0,100,100)
 g.translate(50,50)
 g.rotate(-yaw-PI/2)
 g.scale(1/m,1/m);g.translate(-at.x,-at.z)
 if(urban){
   const data=surveyFor(at.site)
   if(data){
     const network=surveyRoads(data)
     for(const e of network.nearby(at.x,at.z,m*76)){
       g.strokeStyle=e.k<3?'#ebbb81':'#8398ac';g.lineWidth=max(1.13*m,e.half*2)
       g.beginPath();g.moveTo(e.x,e.z);g.lineTo(e.X,e.Z);g.stroke()
     }
     if(!air)for(const b of network.nearby(at.x,at.z,m*76,'blocks')){
       g.fillStyle=b.row[0]>70?'#768294':'#4a5566'
       g.beginPath()
       for(let i=1;i<b.row.length;i+=2)g.lineTo(b.row[i],b.row[i+1])
       g.fill()
     }
   }else{
   const form=urbanForm(at.site)
   g.fillStyle='#222438';g.beginPath();form.fill(g,at.x,at.z,m*75);g.fill()
   cityChannel(g,at.site)
   for(const main of [false,true]){
     g.strokeStyle=main?'#b5bac7':'#788998';g.lineWidth=main?20:11
     g.beginPath();form.stroke(g,main,at.x,at.z,m*75);g.stroke()
   }
   }
   g.fillStyle='#ff8db8'
   for(const p of cityLandmarks(at.site))g.fillRect(p.x-3*m,p.z-3*m,6*m,6*m)
   g.fillStyle='#ffcb6b';if(!data)g.fillRect(-max(8,m),cityStrip,max(16,m*2),1970)
   g.fillRect(-1570,cityStrip-38,3140,76)
   g.fillStyle='#ffeccd'
   if(!air)for(const a of drive.vehicles())if(a.kind==='city'){
     g.fillRect(at.x+a.x-w.x-m,at.z+a.z-w.z-m,2*m,2*m)
   }
 }else{
   g.strokeStyle='#fff0ce';g.lineWidth=m*2.4
   g.beginPath()
   for(const p of mesaRoute)g.lineTo(...p)
   g.stroke()
 }
 if(path)waypointLine(g,path,2.2*m)
 g.restore()
}
export function highlandHUD(high,d,drive){
 const w=d.world,loc=high.pos(w),ref=origin(loc.lon,loc.lat)
 const at=siteAt(high,w.x,w.z)
 const [site,range]=landPoints.concat(high.target?.id==='pin'?[high.target]:[]).map(s=>[s,hypot(...offset(ref,s.lon,s.lat))]).sort((a,b)=>a[1]-b[1])[0]
 const airborne=d.region==='alps'&&!w.foot&&!w.ground
 const flightGoal=d.navigator||(d.region==='alps'&&!w.foot&&high.flight?.destination)
 const target=flightGoal||(at?.site.city?at.site:at?.site.park?site:high.target||site),[x,z]=offset(ref,target.lon,target.lat)
 let angle=atan2(z,x)-(w.viewYaw??w.a)
 let route
 if(at?.site.city&&!flightGoal&&d.region==='mesa'&&high.streetGoal?.city===at.site.id){
   const p=high.streetGoal
   if(hypot(p.x-at.x,p.z-at.z)<14)high.streetGoal=null
   else{
     route=cityPath(at,p)
     const [X,Z]=route.find(([a,b])=>hypot(a-at.x,b-at.z)>14)||route.at(-1)||[p.x,p.z]
     angle=atan2(Z-at.z,X-at.x)-(w.viewYaw??w.a)
   }
 }
 $('navArrow').textContent='↑';$('navArrow').style.transform='rotate('+angle+'rad)'
 $('dest').textContent=flightGoal?(d.navigator?'引导 · ':'目的地 · ')+target.name:at?.site.city?at.site.name+(apron(at.x,at.z)?'机场':''):high.target||range<34000?target.name:'大陆航线'
 $('navRange').textContent=at?.site.city&&!flightGoal&&d.region==='mesa'?at.site.district+'　·　距机场 '+(hypot(at.x,at.z-cityStrip)/1000).toFixed(1)+' km':round(w.y)+' m　·　'+distanceText(flightGoal&&high.flight?.destination?high.flight.remaining:hypot(x,z))
 if(route){
   const m=route.slice(1).reduce((acc,[x,z],i)=>acc+hypot(x-route[i][0],z-route[i][1]),0)
   $('dest').textContent=nextTurn(route,w.a)
   $('navRange').textContent=route.length?high.streetGoal.name+' · '+(m>=1000?(m/1000).toFixed(1)+' km':round(m)+' m'):'请在街区地图重新选点'
   if(!route.length){$('navArrow').textContent='×';$('navArrow').style.transform='none'}
 }
 const trip=!route&&tripReading(high,d,loc)
 high.service=trip?.service?trip.stop:null
 if(trip?.road){
   $('dest').textContent=trip.title;$('navRange').textContent=trip.info
   angle=trip.angle-(w.viewYaw??w.a)
   $('navArrow').style.transform='rotate('+angle+'rad)'
 }else if(trip?.arrived)high.arrived=trip.arrived
 $('interaction').textContent=high.service?'停靠整备':'世界地图'
 if(airborne)flightRadar(high,d)
 else{
 const radar=$('radar'),g=radar.getContext('2d')
 const size=round((viewport.rect(radar).width||100)*min(2,devicePixelRatio||1))
 if(radar.width!==size||radar.height!==size)radar.width=radar.height=size
 g.setTransform(size/100,0,0,size/100,0,0)
 g.fillStyle='#16152a';g.fillRect(0,0,100,100)
 const yaw=w.viewYaw??w.a,dx=cos(yaw),dz=sin(yaw),spacing=w.foot?8:d.region==='mesa'?80:740
 // Ground clearance display sampled from the same DEM as the aircraft.
 if(at&&(w.foot||d.region==='mesa'||w.y-at.site.level<1100))roadChart(g,w,at,yaw,drive,d.region==='alps'&&!w.foot,route)
 else if(!trip?.road)for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++){
   const h=high.ground(w.x-spacing*(dz*i+dx*j),w.z+spacing*(dx*i-dz*j))
   const k=(h-w.y)/(spacing*6)
   g.fillStyle=h<0?'#163552':k>0?'#c85a57':k>-.11?'#bd8653':k>-.25?'#776874':k>-.5?'#635974':'#30304d'
   g.fillRect(48+i*5,48+j*5,5,5)
 }
 if(trip?.road)radarRoads(g,ref,trip,yaw,w,at?.site.city)
 g.translate(50,50);g.strokeStyle='#ffffff57';g.lineWidth=.7
 g.beginPath();g.arc(0,0,35,0,PI*2);g.stroke()
 g.fillStyle='#fff';g.beginPath();g.moveTo(0,-8);g.lineTo(-5,6);g.lineTo(0,3);g.lineTo(5,6);g.fill()
 g.rotate(angle);g.fillStyle='#ffdf79';g.fillRect(-2,-40,4,10)
 g.setTransform(size/100,0,0,size/100,0,0)
 g.font='bold 8px system-ui';g.fillStyle='white';g.fillText(loc.lat.toFixed(3)+'°N',3,10)
 g.fillText(loc.lon.toFixed(3)+'°E',3,94)
 }
 const c=$('screen').querySelector('canvas')
 c.dataset.road=trip?.road?.code||''
 c.dataset.destination=high.trip?.to||''
 c.dataset.remaining=trip?.remaining==null?'':String(round(trip.remaining))
 c.dataset.service=high.service?.name||''
 c.dataset.geoCity=high.airSurvey?.id||''
 c.dataset.footprints=String(high.airSurvey?high.surveyCount||0:0)
 c.dataset.survey=loc.lon.toFixed(6)+','+loc.lat.toFixed(6)
 c.dataset.demLevel=String(high.level(loc));c.dataset.relief=String(high.version)
 c.dataset.clearance=String(round(w.y-high.ground(w.x,w.z)))
}
