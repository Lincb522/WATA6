import {armsCatalog} from './armoryData.js'
import {createInspector} from './armoryViewer.js'

const domains=['全部','冷兵器','火器']
const styles=['短兵','刀剑','长兵','斧钺','锤棒','弓弩','近战','手枪','转轮','冲锋枪','步枪','精射','霰弹枪','机枪','古火器']
const actions={thrust:'突刺',chop:'劈砍',slash:'横斩'}
const domain=a=>a.slot===0||a.arch?1:2
const normalize=s=>s.trim().toLowerCase().replace(/[- .·]/g,'')
export function mountArsenal(combat,journey,api){
 if(!document.body?.append||!document.getElementById('kit'))return
 const btn=document.createElement('button'),modal=document.createElement('dialog')
 btn.id='footArmoryOpen';btn.textContent='武器库';document.getElementById('kit').append(btn)
 modal.id='footArmory';modal.setAttribute('aria-label','武器库')
 modal.innerHTML=`<header><strong>武器库</strong><div class="armTabs"></div><small id="armCount"></small><button aria-label="关闭" id="armExit">×</button></header>
 <section><div class="armIndex"><div class="armFilters"><input type="search" id="armFind" aria-label="搜索装备" placeholder="名称 / 地区" autocomplete="off">
 <select id="armType" aria-label="武器种类"></select></div><aside></aside></div>
 <div class="armDetail"><div class="armStage"><canvas aria-label="拖动旋转武器，滚轮缩放"></canvas>
 <article></article><div class="armLens"><button aria-label="缩小">−</button><button>复位</button><button aria-label="放大">＋</button></div>
 <span>拖动旋转</span></div>
 <footer></footer><div class="armActions"><output></output><button id="armPractice">前往训练场</button><button id="armEquip"></button></div></div></section>`
 document.body.append(modal)
 const $=s=>modal.querySelector(s),viewer=createInspector($('canvas'))
 const list=$('aside'),search=$('#armFind'),type=$('#armType')
 const equip=$('#armEquip'),practice=$('#armPractice'),description=$('output')
 let initial,selected,tab=0,arms,reserve,rounds,carried,trial,send
 const [less,reset,more]=$('.armLens').children
 less.onclick=()=>viewer.change(.78);reset.onclick=viewer.reset;more.onclick=()=>viewer.change(1.27)
 function inspect(a){
   selected=a
   for(const el of list.children)el.setAttribute('aria-pressed',String(el.dataset.key===a?.key))
   $('.armDetail').hidden=!a
   if(!a)return
   const i=a.slot
   $('article').innerHTML='<small>'+a.nation+'　/　'+a.style+'</small><strong>'+a.name+'</strong>'
   viewer.show(a)
   const stats=i===0?
     [['招式',actions[a.action]||'挥击'],['持握',a.two?'双手':'单手'],['距离',a.range.toFixed(1)+' m'],['间隔',a.delay.toFixed(2)+' s'],['威力',a.damage]]:
     [[a.arch?'箭矢':'容量',a.clip],[a.arch?'射击':'射速',(1/a.delay).toFixed(1)+' /秒'],['距离',a.range+' m'],['装填',a.reload+' s'+(a.pellets>1?'/发':'')],['威力',a.damage+(a.pellets>1?' × '+a.pellets:'')]]
   $('footer').innerHTML=stats.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
   description.textContent=trial?'训练场 · 独立装备与弹药':!carried[i]?i===2?'首次领取附 18 发，已丢弃需拾回':'请先拾回该槽位的武器':
      i?'槽位 0'+(i+1)+'　'+rounds[i]+' + '+reserve[i]+' 发':'槽位 01　近战'
   equip.textContent=trial?'试用':'装备'
 }
 function populate(){
   const word=normalize(search.value)
   const items=armsCatalog.filter(m=>(!tab||domain(m)===tab)&&(!type.value||type.value===m.style)&&
     (!word||normalize(m.name+m.key+m.nation+m.style).includes(word)))
   $('#armCount').textContent=items.length+' / '+armsCatalog.length
   list.replaceChildren()
   for(const item of items){
     const row=document.createElement('button')
     row.dataset.key=item.key
     row.innerHTML='<b>'+item.name+'</b><small>'+(carried[item.slot]&&item===arms[item.slot]?'已装备':item.style)+'</small>'
     row.onclick=()=>inspect(item);list.append(row)
   }
   if(!items.length)list.textContent='没有匹配项'
   inspect(items.includes(selected)?selected:items[0])
   list.scrollTop=0
   list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 function choose(i){
   tab=i
   for(const [j,b] of [...$('.armTabs').children].entries())b.setAttribute('aria-pressed',String(i===j))
   type.replaceChildren(new Option('全部类型',''))
   for(const style of styles)if(!tab||armsCatalog.some(a=>a.style===style&&domain(a)===tab))
     type.append(new Option(style,style))
   search.value='';populate()
 }
 domains.forEach((name,i)=>{
   const b=document.createElement('button');b.textContent=name;b.onclick=()=>choose(i);$('.armTabs').append(b)
 })
 search.oninput=type.onchange=populate
 $('#armExit').onclick=()=>modal.close()
 equip.onclick=()=>{
   if(!selected)return
   const error=combat.equip(selected.key,journey.state?.world)
   if(error){description.textContent=error;return}
   modal.close();api.toast((trial?'正在试用 ':'已装备 ')+selected.name,1200)
 }
 practice.onclick=()=>{if(selected&&!trial){send=selected.key;modal.close()}}
 function open(key){
   const w=journey.state?.world
   if(!w?.foot||modal.open)return
   api.gesture();combat.stopFire();api.clear();initial=api.paused();api.pause(true)
   ;({arms,reserve,rounds,carried}=combat.loadout)
   trial=!!w.practice;practice.hidden=trial;send=null
   selected=armsCatalog.find(a=>a.key===key)||arms[w.weapon>=0?w.weapon:1]
   modal.showModal();choose(0)
 }
 btn.onclick=()=>open()
 modal.onclose=()=>{
   viewer.close();api.clear();api.pause(initial);btn.focus({preventScroll:true})
   if(send)window.dispatchEvent(new CustomEvent('wataPractice',{detail:send}))
 }
 for(const name of ['pointerdown','click','wheel'])modal.addEventListener(name,e=>e.stopPropagation())
 window.addEventListener('keydown',e=>{
   if(!modal.open)return
   e.stopImmediatePropagation()
   if(e.code==='Escape'){e.preventDefault();modal.close()}
 },true)
 return open
}
