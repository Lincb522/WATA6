import {manifest} from '../routes.js'
import {catalog} from './economy.js'
import {streetCatalog} from './interiorsPlan.js'
import {byId,metres} from './navigation.js'
import {showcase} from './figure.js'

const $=id=>document.getElementById(id)
export const price=n=>'$'+Math.round(n).toLocaleString('en-US')
const signed=n=>(n<0?'−':'+')+price(Math.abs(n))
const stamp=n=>new Date(n).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
const apps={
 valet:['叫车'],
 wallet:['钱包','#26a580','#0e6d68','M3 8h17v12H3z M3 8V5l13-3v6 M21 12h-6v4h6z'],
 orders:['配送','#ffaf47','#ff6234','M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l10 5v4'],
 shop:['商店','#ff76a6','#ce2167','M5 8h14l2 13H3L5 8z M8 10V7a4 4 0 1 1 8 0v3'],
 story:['委托','#ae84f4','#6041c8','M3 7h18v13H3z M8 7V4h8v3 M3 10l9 4 9-4 M12 13v3'],
 garage:['车库','#4e8cff','#3445ae','M4 11l2-6h12l2 6 M4 11h16l2 3v4H2v-4z M5 18v2 M19 18v2 M6 14h2 M16 14h2'],
 figure:['收藏','#efc56a','#b56821','M6 20h12 M12 17v3 M7 3h10v7a5 5 0 0 1-10 0z M7 5H3v2q0 5 5 5 M17 5h4v2q0 5-5 5'],
 inbox:['消息','#5adc99','#15a76c','M21 11a9 8 0 0 1-11 8l-6 2 1-5A9 8 0 1 1 21 11z M8 11h.1 M12 11h.1 M16 11h.1'],
 map:['地图','#54d7ec','#0e7fb9','M2.5 5l6-2.5L16 5l5.5-2v16l-6 2-7.5-2-5.5 2z M9 3v8 M16 13v8 M12 15l3-5-5 2'],
 closet:['衣柜','#f78c8a','#dd4762','M8 3c2 4 6 4 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z'],
 back:['','','','M15 5l-7 7 7 7'],close:['','','','M6 6l12 12M6 18 18 6'],
 phone:['','','','M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2z M10 18h4'],
 repair:['','#82c6fc','#4563cc','M14 6a5 5 0 0 1 6-3l-4 4 2 2 4-4a6 6 0 0 1-8 8l-8 8-3-3 8-8a6 6 0 0 1 3-4z'],
 heal:['','#ff948f','#d82c55','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
 armor:['','#8493d5','#4e4b9b','M12 2 3 6v5q0 6 9 11 9-5 9-11V6z M8 12l3 3 5-6'],
 neon:['','#f59aff','#802fbf','M14 2 4 13h7l-1 9 10-12h-7z']
}
const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+apps[id][3]+'"/></svg>'
const tile=id=>'<i style="--a:'+apps[id][1]+';--b:'+apps[id][2]+'">'+icon(id)+'</i>'
const item=(a,label,cls='')=>'<button type="button" class="'+cls+'" data-act="'+a+'">'+label+'</button>'
const launcher=id=>item('app:'+id,tile(id)+'<span>'+apps[id][0]+'</span>','wtIcon')
const line=(title,note,end='')=>'<div class="wtLine"><div><b>'+title+'</b><small>'+note+'</small></div>'+end+'</div>'
const amount=n=>'<strong class="'+(n<0?'out':'in')+'">'+signed(n)+'</strong>'

export function createPhone(eco,world){
 const phone=document.createElement('section')
 phone.id='wPhone';phone.hidden=true
 phone.setAttribute('role','dialog');phone.setAttribute('aria-modal','true');phone.setAttribute('aria-label','游戏手机')
 const hud=document.createElement('button')
 hud.id='phoneKey';hud.title='打开手机 (9)';hud.setAttribute('aria-label','打开手机')
 hud.innerHTML=icon('phone')+'<b></b><kbd>9</kbd>'
 $('heat').before(hud)
 phone.innerHTML='<div id="wtDevice"><div class="wtStatus"><span id="wtClock"></span><b></b><span>5G <i></i></span></div>'+
    '<header><button data-act="back" aria-label="返回">'+icon('back')+'</button><b></b><button data-act="close" aria-label="关闭手机">'+icon('close')+'</button></header>'+
    '<div id="wtScreen" tabindex="-1"></div><div id="wtPop" hidden></div><button id="wtHome" data-act="home" aria-label="主屏幕"></button></div>'
 document.body.append(phone)
 const {api}=world,screen=$('wtScreen'),device=$('wtDevice'),pop=$('wtPop')
 const controls=Array.from(document.querySelectorAll('#screen,.hud'))
 let page='',paused=false,stopModel,timer,interval,cache
 const balance=()=>{
   if(eco.balance!==cache){hud.querySelector('b').textContent=price(eco.balance);cache=eco.balance}
   hud.dataset.order=eco.order?'yes':'no'
 }
 function clock(){
   const now=stamp(Date.now());$('wtClock').textContent=now
   const big=$('wtBig')
   if(big)big.textContent=now
 }
 function flash(note){
   clearTimeout(timer);pop.textContent=note;pop.hidden=false
   timer=setTimeout(()=>{pop.hidden=true},1950)
 }
 function close(){
   if(phone.hidden)return
   phone.hidden=true;clearInterval(interval);stopModel?.();stopModel=null
   document.body.classList.remove('phoneOpen')
   for(const el of controls)el.inert=false
   screen.replaceChildren();api.pause(paused);api.clear()
   balance();world.refresh()
 }
 function show(mode){
   if(!phone.hidden||world.blocked())return
   eco.refresh();balance();api.gesture();api.dismiss();paused=api.paused();api.pause(true);api.clear()
   hud.blur();phone.hidden=false;document.body.classList.add('phoneOpen')
   for(const el of controls)el.inert=true
   draw(mode==='valet'?'valet':'home');clock();interval=setInterval(clock,6000)
   phone.querySelector('[data-act="close"]').focus({preventScroll:true})
 }
 function home(){
   return '<div class="wtLanding"><div class="wtIntro"><small>WATA6　/　'+world.place()+'</small><strong id="wtBig">'+stamp(Date.now())+'</strong>'+
    '<div class="wtQuick">'+item('app:wallet',icon('wallet')+price(eco.balance),'wtBalance')+item('app:valet',icon('garage')+'叫车','wtHail')+'</div></div>'+
    '<div class="wtApps">'+['wallet','orders','shop','story','garage','figure'].map(launcher).join('')+
    '</div><div class="wtDock">'+['inbox','map','closet'].map(launcher).join('')+'</div></div>'
 }
 function cars(){
   const d=world.current(),w=d.world
   if(!w.foot)return '<article><h2>路边叫车</h2><p>停车后按 Q 或点「下车」，即可让车辆开到你附近。也可以在车库直接换乘。</p>'+item('app:garage','打开车库','wtBuy')+'</article>'
   if(w.dispatching)return '<article><h2>车辆正在驶来</h2><p>留意薄荷绿色箭头，车辆停稳后按 Q 上车。</p>'+item('close','查看车辆','wtBuy')+'</article>'
   return '<div class="wtBand">路边送车<b>免费</b></div><p>送至最近的空车道，停稳后靠近上车。</p>'+
    [['bike','mesa','经典自行车','自由骑行','站姿冲刺'],...manifest].filter(v=>v[1]==='mesa').map(([id,,name,,skill])=>'<div class="wtProduct">'+tile('garage')+line(name,skill,item('call:'+id,'呼叫','wtPrice'))+'</div>').join('')
 }
 function wallet(){
   return '<div class="wtCard"><small>可用余额</small><strong>'+price(eco.balance)+'</strong><span>已完成配送　'+eco.completed+' 单</span></div>'+
     (eco.persistent?'':'<p>本次余额仅在当前页面有效</p>')+
     '<h3>最近收支</h3>'+eco.ledger.map(v=>line(v.label,new Date(v.time).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'})+'　'+stamp(v.time),amount(v.amount))).join('')
 }
 const route=o=>byId(o.from).name+' → '+byId(o.to).name
 function orders(){
   const d=world.current(),o=eco.order
   if(o)return '<h3>配送中</h3><article><small>'+route(o)+'</small><h2>'+o.cargo+'</h2>'+line(o.phase==='pickup'?'等待取货':'送往收件地',byId(o.goal).name,amount(o.reward))+
     '<p>步行或驾驶公路载具进入地标附近，自动完成交接。</p>'+item('go',icon('map')+'继续导航','wtBuy')+item('cancel','放弃订单','wtLite')+'</article>'
   if(world.mission())return '<article><h2>正在执行委托</h2><p>结束或完成当前委托后，就能接取配送订单。</p>'+item('app:story','查看委托','wtBuy')+'</article>'
   if(d.region!=='mesa')return '<article><h2>公路配送</h2><p>请先在车库取一辆公路载具。接单后，也可以下车步行送达。</p>'+item('app:road','选择公路载具','wtBuy')+'</article>'
   const offers=eco.offers(d)
   return '<h3>附近订单　·　'+offers.length+'</h3>'+offers.map(o=>'<article><small>'+route(o)+'</small>'+line(o.cargo,metres(o.distance),amount(o.reward))+item('take:'+o.id,'接单并导航','wtBuy')+'</article>').join('')
 }
 function shop(){
   const bag=streetCatalog.filter(p=>eco.count(p.id)>0)
   const contents=bag.length?'<h3>随身背包</h3>'+bag.map(p=>
     line(p.name+' ×'+eco.count(p.id),p.description,p.permanent?'<strong class="in">已收藏</strong>':item('eat:'+p.id,'使用','wtPrice'))
   ).join('')+'<h3>在线商店</h3>':''
   return '<div class="wtBand">可用余额<b>'+price(eco.balance)+'</b></div>'+contents+catalog.map(p=>{
     const owned=p.permanent&&eco.has(p.id)
     return '<div class="wtProduct">'+tile(p.id)+line(p.name,p.description,item('buy:'+p.id,owned?(p.id==='figure'?'查看':p.id==='neon'?(world.glow()?'关闭':'打开'):'已装备'):price(p.price),'wtPrice'))+'</div>'
   }).join('')
 }
 function purchase(id){
   const p=catalog.find(p=>p.id===id)
   if(!p)return
   if(p.permanent&&eco.has(id)){
     if(id==='figure')return draw(id)
     if(id==='neon'){world.toggleGlow();draw('shop');return flash(world.glow()?'霓虹灯已打开':'霓虹灯已关闭')}
     return flash('护甲已装备')
   }
   const deny=world.restrict(id)
   if(deny)return flash(deny)
   if(eco.balance<p.price)return flash('余额不足')
   draw('pay',id)
 }
 function pay(id){
   const deny=world.restrict(id)
   if(deny)return flash(deny)
   const result=eco.buy(id)
   if(!result.ok)return flash(result.reason)
   world.apply(id);balance()
   draw(id==='figure'?'figure':'shop')
   flash('支付成功　'+signed(result.amount))
 }
 function inbox(){
   const o=eco.order
   const msg=(name,copy,link,label)=>'<article><b>'+name+'</b><p>'+copy+'</p>'+item('app:'+link,label+' →','wtText')+'</article>'
   return msg('海风速运',o?o.cargo+'已接单，下一站是'+byId(o.goal).name+'。':'从附近的地标出发，按里程结算配送费。','orders',o?'查看订单':'查看报价')+
    msg('群岛银行',eco.ledger[0]?eco.ledger[0].label+'　'+signed(eco.ledger[0].amount)+'。当前余额 '+price(eco.balance)+'。':'钱包已开通。','wallet','打开账单')+
    msg('海岸车行',world.current().damage>.01?'车辆有损伤，可以在手机里安排维修。':'地库已开放，随时可取车。',world.current().damage>.01?'shop':'garage','查看详情')+
    msg('收藏家','奶蛙原型手办已入库，支持旋转鉴赏。','figure','查看手办')
 }
 function draw(name='home',id){
   stopModel?.();stopModel=null;pop.hidden=true
   page=name;device.dataset.page=name
   device.querySelector('header b').textContent=apps[name]?.[0]||(name==='pay'?'确认支付':'')
   let html
   if(name==='home')html=home()
   if(name==='valet')html=cars()
   if(name==='wallet')html=wallet()
   if(name==='orders')html=orders()
   if(name==='shop')html=shop()
   if(name==='inbox')html=inbox()
   if(name==='pay'){
     const p=catalog.find(k=>k.id===id)
     html='<article class="wtCheckout">'+tile(id)+'<h2>'+p.name+'</h2><p>'+p.description+'</p>'+line('本次支付','余额 '+price(eco.balance),amount(-p.price))+
       item('pay:'+id,'确认支付 '+price(p.price),'wtBuy')+item('app:shop','取消','wtLite')+'</article>'
   }
   if(name==='figure'){
     const owned=eco.has('figure')
     html='<div class="wtGallery"><div id="wtSculpt">加载模型…</div><article><small>WATA6　/　ORIGINAL 01</small><h2>奶蛙原型</h2><p>拖动旋转　·　50,124 个三角面</p>'+
       (owned?'<strong class="in">已收藏</strong>':item('buy:figure','收藏　'+price(catalog.find(p=>p.id==='figure').price),'wtBuy'))+'</article></div>'
   }
   screen.innerHTML=html;screen.scrollTop=0
   if(name!=='home')screen.focus({preventScroll:true})
   if(name==='figure')stopModel=showcase($('wtSculpt'))
 }
 function back(){
   if(page==='home')close()
   else draw(page==='pay'?'shop':'home')
 }
 function action(what,id){
   if(what==='close')return close()
   if(what==='home')return draw()
   if(what==='back')return back()
   if(what==='app'){
     if(['garage','road','map','story','closet'].includes(id)){
       close();return world.link(id)
     }
     return draw(id)
   }
   if(what==='eat'){
     const p=streetCatalog.find(g=>g.id===id)
     const w=world.current()?.world
     if(!p?.recover||!w?.foot||w.bodyImpact||w.swimming||w.stun||w.boarding)return flash('请先下车并站稳')
     if(w.health>=100)return flash('体力已满')
     if(!eco.consume(id))return flash('这件物品已用完')
     w.health=Math.min(100,w.health+p.recover)
     world.refresh()
     draw('shop');return flash('已使用'+p.name)
   }
   if(what==='buy')return purchase(id)
   if(what==='pay')return pay(id)
   if(what==='call'){
     const error=world.call(id)
     return error?flash(error):close()
   }
   if(what==='take'){
     const result=eco.accept(id,world.current())
     if(!result.ok)return flash(result.reason)
     close();world.delivery()
   }
   if(what==='go'){close();world.delivery()}
   if(what==='cancel'){
     screen.innerHTML='<article><h2>放弃本次配送？</h2><p>本单将不再结算。</p>'+item('abandon','确认放弃','wtBuy')+item('app:orders','继续配送','wtLite')+'</article>'
   }
   if(what==='abandon'){eco.abandon();world.delivery();balance();draw('orders');flash('已放弃配送')}
 }
 phone.onclick=e=>{
   if(e.target===phone)return close()
   const b=e.target.closest('[data-act]')
   if(!b)return
   const [what,...parts]=b.dataset.act.split(':')
   action(what,parts.join(':'))
 }
 hud.onclick=show;balance()
 return {show,close,balance,key(k){if(k==='Escape')back();else if(k==='Digit9'||k==='Numpad9')close()},get open(){return !phone.hidden}}
}
