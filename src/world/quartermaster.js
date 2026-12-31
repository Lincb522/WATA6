import * as T from 'three'
import {arsenal,unitByCode,weapons,branches} from './defenseCatalog.js'
import {militaryCraft} from '../defenseFleet.js'
import {cities} from './continent.js'
import {viewport} from '../viewport.js'
const {cos,sin,PI,min,max,hypot}=Math
// The preview owns a single disposable 3D kit. Neither simulation nor
// the active vehicle is replaced until the player confirms deployment.
export function showroom(canvas){
 let renderer,kit,frame,time=0,last,radius=1,drag,spin=true,az=1,el=.29,zoom=1
 const world=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.065,580),at=new T.Vector3()
 const ortho=new T.OrthographicCamera(-1,1,1,-1,.01,580)
 let view='orbit',extent,region
 const pose=(dt,t)=>({t,dt,travel:0,speed:0,steer:0,grounded:true,gearDown:1,throttle:0,rpm:.08,unitPose:{turn:0,kick:0,tilt:0,pivot:0}})
 const selectView=name=>{
   view=name
   const model=canvas.parentElement
   for(const btn of model.querySelectorAll('[data-facing]'))btn.setAttribute('aria-pressed',String(btn.dataset.facing===name))
   if(name==='orbit'){spin=true;az=region==='alps'?1.012:1.132;el=region==='alps'?.436:region==='reef'?.351:.255}
   else if(name!=='free')spin=false
   if(name!=='free')zoom=1
 }
 const key=new T.DirectionalLight(0xffedd2,3.25)
 key.position.set(6,8,4)
 key.castShadow=true
 key.shadow.mapSize.set(1024,1024)
 key.shadow.bias=-.00024
 const shade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.34,transparent:true,depthWrite:false}))
 shade.rotation.x=-PI/2;shade.receiveShadow=true;world.add(shade)
 const back=new T.DirectionalLight(0xaac7ed,1.96)
 back.position.set(-4,3,-7)
 world.add(new T.HemisphereLight(0xe4f3ff,0xb69c87,1.796),key,back)
 const grid=new T.GridHelper(108,72,0x5a6780,0x394054)
 grid.material.transparent=true;grid.material.opacity=.38
 world.add(grid)
 const soft=document.createElement('canvas');soft.width=soft.height=192
 const g=soft.getContext('2d'),gradient=g.createRadialGradient(96,96,2,96,96,96)
 gradient.addColorStop(0,'#000e');gradient.addColorStop(.56,'#000a');gradient.addColorStop(1,'#0000')
 g.fillStyle=gradient;g.fillRect(0,0,192,192)
 const ground=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:new T.CanvasTexture(soft),transparent:true,opacity:.85,depthWrite:false}))
 ground.rotation.x=-PI/2;world.add(ground)
 function draw(now){
   if(!kit)return
   const dt=min(.04,(now-last)*.001||0)
   last=now;time+=dt
   if(spin&&!drag)az+=dt*.078
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(w&&h){
     const r=min(devicePixelRatio,1.5,1152/w)
     if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r))renderer.setSize(Math.round(w*r),Math.round(h*r),false)
     kit.update(pose(dt,time))
     const fixed=view==='front'||view==='side'||view==='top',lens=fixed?ortho:camera
     const shift=Math.round(h*.038)
     if(fixed){
       const a=w/h,top=view==='top',side=view==='side'
       const half=zoom*.5*max((side||top?extent.x:extent.z)/(a*.88),(top?extent.z:extent.y)/.72)
       Object.assign(ortho,{left:-a*half,right:a*half,top:half,bottom:-half})
       ortho.up.set(0,top?0:1,top?-1:0)
       ortho.position.set(!top&&!side?radius*3:0,top?radius*3:0,side?radius*3:0).add(at)
     }else{
       camera.aspect=w/h
       const d=radius*zoom*max(region==='alps'?3.14:2.59,3.99/camera.aspect)
       camera.position.set(d*cos(az)*cos(el),d*sin(el),d*sin(az)*cos(el)).add(at)
     }
     lens.setViewOffset(w,h,0,shift,w,h)
     lens.lookAt(at);lens.updateProjectionMatrix()
     grid.visible=shade.visible=ground.visible=!fixed
     renderer.render(world,lens)
   }
   frame=requestAnimationFrame(draw)
 }
 function stop(){cancelAnimationFrame(frame);if(kit){kit.group.removeFromParent();kit.dispose();kit=null}renderer?.renderLists.dispose();drag=null}
 canvas.onpointerdown=e=>{
   if(view==='top'){az=PI/2;el=1.48}
   if(view==='front'||view==='side'){az=view==='front'?0:PI/2;el=.018}
   selectView('free');drag=e;canvas.setPointerCapture(e.pointerId);spin=false
 }
 canvas.onpointermove=e=>{
   if(!drag)return
   az-=(viewport.x(e)-viewport.x(drag))*.012
   el=max(.018,min(1.39,el+(viewport.y(e)-viewport.y(drag))*.009));drag=e
 }
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>drag=null
 canvas.onwheel=e=>{e.preventDefault();zoom=min(1.48,max(.59,zoom+e.deltaY*.001))}
 return {stop,orient:selectView,reset(){selectView('orbit')},show(u){
   stop()
   renderer??=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
   kit=militaryCraft(u);world.add(kit.group)
   region=u.region
   kit.update(pose(0,0))
   const bounds=new T.Box3().setFromObject(kit.group,true)
   bounds.getCenter(at)
   const b=bounds.getSize(new T.Vector3())
   extent=b
   radius=hypot(b.x*.5,b.y*.43,b.z*.49)
   key.position.set(2*radius,3.2*radius,1.53*radius)
   const r=radius*1.37
   Object.assign(key.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.1,far:r*7})
   key.shadow.normalBias=radius*.0017;key.shadow.camera.updateProjectionMatrix()
   shade.position.y=bounds.min.y-.028
   shade.scale.setScalar(radius*5)
   grid.position.y=bounds.min.y-.045
   grid.scale.setScalar(radius/6)
   ground.position.y=bounds.min.y-.022
   ground.scale.set(b.x*.74,b.z*.73,1)
   if(view==='free'||view==='orbit')this.reset()
   last=performance.now();frame=requestAnimationFrame(draw)
 }}
}

export function quartermaster({api,available,deploy,record}){
 const dialog=document.createElement('dialog')
 dialog.id='armory';dialog.ariaLabel='军事载具库'
 document.body.append(dialog)
 dialog.innerHTML=`<header><div><small>WATA6　/　MOTOR POOL</small><b>军事载具库</b></div>
 <nav><button data-r="all">全部</button><button data-r="mesa">陆军</button><button data-r="alps">空军</button><button data-r="reef">海军</button></nav>
 <button id="armClose" aria-label="关闭">×</button></header>
 <section><aside><div class="filters"><select id="byCountry" aria-label="按国家筛选"></select><input id="byName" autocomplete="off" type="search" placeholder="搜型号、类型"></div>
 <div id="armList"></div><div id="armCount"></div></aside>
 <main><div class="unitArt"><canvas aria-label="三维装备预览，拖动旋转"></canvas><div id="unitAngles" role="group" aria-label="预览角度"><button data-facing="front">正面</button><button data-facing="side">侧面</button><button data-facing="top">俯视</button><button data-facing="orbit" id="orbitUnit">环看 ⟳</button></div><b id="unitTag"></b>
 <div class="unitTitle"><small></small><h2></h2></div></div>
 <section class="supply"><div class="specs"></div><div class="armoryBottom"><label>出发地点<select id="deployBase"></select></label><label>出动方式<select id="sortie"><option value="practice">靶机演练</option><option value="free">自由驾驶</option></select></label>
 <label>初始挂载<select id="mainGun"></select></label><button id="deployUnit">部署出发　↗</button></div></section></main></section>`
 const $=s=>dialog.querySelector(s),list=$('#armList'),country=$('#byCountry'),query=$('#byName'),gun=$('#mainGun'),deployBtn=$('#deployUnit')
 const countries=[...new Set(arsenal.map(v=>v.country))]
 country.append(new Option('全部国家',''),...countries.map(t=>new Option(t,t)))
 const preview=showroom($('canvas'))
 let chosen=arsenal[0],branch='all',paused=false,last
 function select(u){
   const origin=$('#deployBase'),lastBase=origin.value
   chosen=u
   const air=u.region==='alps',sea=u.region==='reef'
   origin.replaceChildren(new Option(air?'海风机场':sea?'白帆港':'滨海公路','island'))
   if(sea)origin.append(new Option('南岬渡口','southern'))
   else for(const c of cities)origin.append(new Option(c.name+(air?'机场':'城区'),c.id))
   if([...origin.options].some(o=>o.value===lastBase))origin.value=lastBase
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.unit===u.code))
   $('#unitTag').textContent='NO. '+u.number
   $('.unitTitle small').textContent=[u.country,branches[u.region],u.label].join('　/　')
   $('h2').textContent=u.name
   const stats=[['机动',u.mobility],['装甲',u.armor],['主武器',weapons[u.guns[0]][0]],['副武器',weapons[u.guns[1]][0]]]
   $('.specs').innerHTML=stats.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')
   gun.replaceChildren(...u.guns.map((k,i)=>new Option(weapons[k][0]+' · '+weapons[k][1]+' 发',i)))
   if(last!==u.code){
     try{preview.show(u);last=u.code}
     catch(e){preview.stop();$('#unitTag').textContent='预览不可用';console.warn(e.message)}
   }
 }
 function filter(){
   const match=query.value.toLowerCase().trim()
   const names=u=>[u.name,u.code,u.country,u.label,...u.guns.map(g=>weapons[g][0])].join(' ').toLowerCase()
   const set=arsenal.filter(u=>(branch==='all'||u.region===branch)&&(!country.value||country.value===u.country)&&names(u).includes(match))
   list.innerHTML=set.map(u=>'<button data-unit="'+u.code+'"><i>'+u.number+'</i><b>'+u.name+'</b><small>'+u.country+'</small></button>').join('')
   $('#armCount').textContent=set.length+' / '+arsenal.length+' 款　·　'+countries.length+' 国　·　勋章 '+record().wins
   for(const b of dialog.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.r===branch))
   deployBtn.disabled=!set.length
   $('main').hidden=!set.length
   if(!set.length){list.innerHTML='<p>没有符合条件的装备</p>';return}
   select(set.includes(chosen)?chosen:set[0]);list.scrollTop=0
   list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 country.onchange=query.oninput=filter
 $('nav').onclick=e=>{if(e.target.dataset.r){branch=e.target.dataset.r;filter()}}
 list.onclick=e=>{const u=unitByCode(e.target.closest('button')?.dataset.unit);if(u)select(u)}
 $('#unitAngles').onclick=e=>{if(e.target.dataset.facing)preview.orient(e.target.dataset.facing)}
 function show(code){
   if(dialog.open)return
   api.gesture();paused=api.paused();api.clear();api.pause(true)
   if(code)chosen=unitByCode(code)||chosen
   branch='all';country.value=query.value=''
   dialog.showModal();filter()
 }
 function close(){
   if(!dialog.open)return
   preview.stop();last=null;dialog.close();api.clear();api.pause(paused)
 }
 $('#armClose').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 window.addEventListener('keydown',e=>{if(dialog.open){e.stopImmediatePropagation();if(e.code==='Escape')close()}},true)
 deployBtn.onclick=()=>{
   if(!available())return api.toast('请先结束当前委托或航班')
   close();deploy(chosen,$('#sortie').value,+gun.value,$('#deployBase').value)
 }
 const link=(id,label)=>{
   const b=document.createElement('button');b.id=id;b.textContent=label;b.type='button'
   b.onclick=e=>{e.stopPropagation();show()}
   return b
 }
 document.getElementById('surfaceTabs').append(link('militaryVehicles','军备'))
 document.getElementById('mapTabs').append(link('armoryTab','军备库'))
 document.querySelector('#atlas .atlasTitle')?.querySelector('#closeAtlas')?.before(link('armoryAtlas','军备库'))
 return {show,dialog}
}
