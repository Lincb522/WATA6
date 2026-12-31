import {hazards,featured,lookup,families,cascades,indexSize} from './hazardCatalog.js'
import {response,services,oceanTypes} from './hazardResponse.js'
const $=s=>document.getElementById(s)
const aliases={tornado:'陆龙卷',waterspout:'龙吸水 海龙卷',wildfire:'山火 林火 野火',fire:'失火 大火',storm:'雷雨 雷电',avalanche:'雪崩',blizzard:'暴雪 风吹雪',heat:'高温 酷暑',icestorm:'冰暴',blackout:'断电 大停电',flood:'洪灾 水灾 洪涝',flashflood:'暴洪',meteor:'小行星撞击 陨石撞击',aircrash:'空难 坠机',geomagnetic:'磁暴 太阳风暴',ashfall:'火山灰',crash:'车祸 交通事故',shipwreck:'海难 沉船',mudslide:'泥石流',smog:'雾霾',sinkhole:'天坑 塌陷',locust:'蝗虫',medical:'疫情 公共卫生'}
const mark=(el,t)=>{if(el.textContent!==t)el.textContent=t}
export function hazardPanel({api,current,journey,options,coast,run,stop,active,send,save}){
 const button=document.createElement('button')
 button.id='disasterMenu';button.innerHTML='<svg viewBox="0 0 24 24"><path d="m12 3 10 17H2L12 3Z M12 9v5m0 2v1"/></svg>灾害中心 <i>F2</i>'
 $('weatherAuto').after(button)
 const panel=document.createElement('dialog'),hud=document.createElement('div')
 panel.id='incident';panel.setAttribute('aria-label','灾害中心')
 hud.id='warningLine';hud.hidden=true
 panel.innerHTML=`<header><h2>灾害中心</h2><span>WATA6　/　应急调度</span><button id="hazardClose" aria-label="关闭">×</button></header>
 <div id="incidentTabs" role="group" aria-label="灾害分类"></div>
 <div class="incidentSplit">
 <section class="indexList"><input id="riskSearch" type="search" placeholder="搜索灾害名称或编号" autocomplete="off" aria-label="搜索灾害名称或编号">
 <div id="incidentCatalog"></div><small id="riskCount"></small></section>
 <section class="riskDetail"><div id="currentAlert" hidden></div>
 <small id="riskType"></small><h3 id="riskName"></h3><p id="incidentImpact"></p>
 <div id="riskStrip"><span>事件强度</span><div id="severity"></div></div>
 <div id="riskSwitch"><label><input id="domino" type="checkbox">连锁事件</label><label><input id="autoIncident" type="checkbox">自动发生</label>
 <label><input id="allowLoss" type="checkbox">允许损伤</label></div>
 <p id="chainDetail"></p><div id="riskRange"></div>
 <div id="riskActions"><button id="clearIncident">结束当前事件</button><button id="startIncident">启动事件　↗</button></div>
 </section></div>`
 hud.innerHTML='<button id="reportIncident"><span></span><b></b><i></i></button><button id="callRelief"></button>'
 document.body.append(panel,hud)
 let group='hot',selected=featured[0],wasPaused=false,serial=-1
 const tab=$('incidentTabs'),list=$('incidentCatalog'),q=$('riskSearch')
 const make=(p,text,data,value,click)=>{
   const b=document.createElement('button')
   b.textContent=text;b.dataset[data]=value;b.onclick=click;p.append(b);return b
 }
 for(const [id,label] of Object.entries({hot:'常用',...families,all:'全部'})){
   make(tab,label,'family',id,()=>{q.value='';group=id;populate()})
 }
 for(let n=1;n<=5;n++)make($('severity'),n,'intensity',n,()=>{options.level=n;save();detail()})
 for(const [id,key] of [['domino','chain'],['autoIncident','auto'],['allowLoss','damage']]){
   $(id).checked=options[key]
   $(id).onchange=()=>{options[key]=$(id).checked;save();detail()}
 }
 function detail(){
   const h=selected,r=response.get(h.effect),e=active()
   for(const el of list.children)el.setAttribute('aria-pressed',String(el.dataset.risk===h.key))
   for(const el of $('severity').children)el.setAttribute('aria-pressed',String(+el.dataset.intensity===options.level))
   mark($('riskType'),families[h.family]+'　/　'+h.code+'　·　'+(r.system?'区域应急':'现场模拟'))
   mark($('riskName'),h.name)
   mark($('incidentImpact'),r.info+'。')
   const next=cascades[h.key],follow=h.key==='earthquake'?'近海海啸或山地滑坡':lookup(next)?.name
   mark($('chainDetail'),'调度 · '+services[r.service]+(options.chain&&next?'　→　可能引发'+follow:'')+(options.auto?'　·　按地形随机发生':''))
   const water=oceanTypes.has(h.effect),far=current()?.world?.inland
   mark($('riskRange'),h.effect==='volcano'?'喷发固定在南岬火山。远处启动会前往环岛公路观测点。':water&&far?'当前远离海岸。启动时将换乘快艇，前往群岛近海。':water?'近海可观察完整过程，内陆地形会遮挡水面。':r.system?'以支援任务和区域状态表现，非现实灾情预报。':'地点取自当前区域。时间、距离与强度均为游戏尺度。')
   $('currentAlert').hidden=!e
   if(e)mark($('currentAlert'),'进行中　'+e.source.name+'　/　'+Math.ceil(e.duration-e.age)+' 秒')
   $('clearIncident').disabled=!e
   $('startIncident').disabled=!list.childElementCount
   mark($('startIncident'),water&&far?'前往近海并启动　↗':e?'切换事件　↗':'启动事件　↗')
 }
 function populate(){
   const word=q.value.trim().toLowerCase()
   const items=word?hazards.filter(h=>(h.code+' '+h.name+' '+h.key+' '+h.effect+' '+families[h.family]+' '+(aliases[h.key]||'')).toLowerCase().includes(word)):group==='hot'?featured:hazards.filter(h=>group==='all'||h.family===group)
   if(items.length&&!items.includes(selected))selected=items[0]
   for(const b of tab.children)b.setAttribute('aria-pressed',String(!word&&b.dataset.family===group))
   list.replaceChildren()
   if(!items.length){list.textContent='没有匹配项';$('startIncident').disabled=true}
   for(const h of items){
     const b=make(list,h.name,'risk',h.key,()=>{selected=h;detail()})
     const tag=document.createElement('small');tag.textContent=h.variant?'变体':h.code
     b.append(tag)
   }
   mark($('riskCount'),items.length+' 个场景　·　'+indexSize+' 项分类 + 4 种变体')
   if(items.length)detail()
   list.scrollTop=0
   list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 function close(){
   if(!panel.open)return
   panel.close();api.clear();api.pause(wasPaused)
 }
 function open(key){
   if(panel.open)return
   if(journey.state!==current()||journey.browsing||!document.body.classList.contains('roaming'))return api.toast('请先进入开放世界',1300)
   const e=active()
   const target=typeof key==='string'&&lookup(key)
   if(target||e){selected=target||e.source;group=featured.includes(selected)?'hot':selected.family}
   api.gesture();api.dismiss();wasPaused=api.paused();api.clear();api.pause(true)
   q.value='';panel.showModal();populate()
 }
 q.oninput=populate
 $('hazardClose').onclick=close
 panel.oncancel=ev=>{ev.preventDefault();close()}
 $('startIncident').onclick=()=>{
   const move=oceanTypes.has(selected.effect)&&current()?.world?.inland
   close()
   if(move&&!coast())return
   run(selected.key,options.level);api.pause(false)
 }
 $('clearIncident').onclick=()=>{stop();close()}
 button.onclick=$('reportIncident').onclick=open
 $('callRelief').onclick=()=>{api.gesture();send()}
 window.addEventListener('keydown',e=>{
   if(panel.open){
     e.stopImmediatePropagation()
     if(e.code==='Escape'||e.code==='F2'){e.preventDefault();close()}
   }else if(e.code==='F2'&&!e.repeat&&!document.querySelector('dialog[open]')&&!$('loading')){
     e.preventDefault();e.stopImmediatePropagation();open()
   }
 },true)
 const [label,line,progress]=$('reportIncident').children
 return {open,draw(e){
   hud.hidden=!e
   if(!e)return
   const responding=e.team!=null
   const status=e.aid>=1?'支援已到':responding?'调度中':e.phase<.1?'预警':e.phase>.76?'消退':'持续'
   if(e.serial!==serial){
     serial=e.serial;hud.dataset.hazard=e.key
   }
   const [,running,guides,down]=($('onFoot')?.dataset.evacuation||'').split(',').map(Number)
   const crowd=down>0?'附近 '+down+' 人倒地':running>0?'附近 '+running+' 人逃离':guides>0?'警员引导疏散':''
   const hull=e.world?.foot&&e.world?.bodyImpact?{height:e.world.y-e.world.floor}:e.world?.wreck
   const motion=hull?.height>1.2?'离地 '+Math.floor(hull.height)+' m':hull?.floating?'载具漂移':
     e.flyingCars?(e.wash?'冲走 ':e.id==='earthquake'?'震翻 ':'卷起 ')+e.flyingCars+' 辆车':e.flyingPeople?(e.wash?'落水 ':'卷起 ')+e.flyingPeople+' 人':
     e.ruins?.buildings?'受损建筑 '+e.ruins.buildings+' 栋':''
   const nearby=motion||crowd
   mark(label,e.source.name+' · '+e.level+' 级'+(nearby?'　'+nearby:''))
   const readout=e.wash?'水位 '+(e.waterLevel-(e.id==='flood'||e.id==='flashflood'?e.base:-10)).toFixed(1)+' m':e.gust>=12?'风速 '+Math.round(Math.hypot(e.windX,e.windZ))+' m/s':e.system?services[e.service]+'支援':Math.round(e.distance)+' m'
   mark(line,status+'　'+readout+'　'+Math.ceil(e.duration-e.age)+' s')
   progress.style.width=Math.round(e.phase*100)+'%'
   $('callRelief').disabled=responding
   mark($('callRelief'),responding?e.aid>=1?'已到场':Math.floor(e.aid*100)+'%':'请求'+services[e.service])
 }}
}
