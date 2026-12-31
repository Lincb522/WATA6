import {manifest} from './routes.js'
import {civilMatch} from './civilFleet.js'
import {arsenal} from './world/defenseCatalog.js'
import {armsCatalog} from './world/armoryData.js'
import {cities} from './world/continent.js'
import {hazards} from './world/hazardCatalog.js'
const $=id=>document.getElementById(id)
const categories={home:'推荐',travel:'地图出行',air:'民航',disasters:'灾害',training:'装备训练',life:'街头生活',explore:'海陆空与太空',more:'模式与设置'}
const picks=['flight','tornado','practice','cities','incident','civil','atlas','arsenal','swim','rocket']
const entries=[
 // Identity, label, outcome or next action, section, search synonyms, shortcut.
 ['flight','快速航班','选机场与身份，可快速降落','air','乘客 机长 执飞 载客 飞机 快进 到达 跳过'],
 ['civil','民航客机库','检视机型，选跑道试飞或执飞','air','载具库 大飞机 波音 空客 商飞 C919'],
 ['terminal','海风航站楼','到出发厅门口，进门去柜台值机','air','机场 候机 安检 旅行'],
 ['runway','C919 试飞','在海风机场跑道进入驾驶舱','air','商飞 客机 第一人称 飞机 起飞'],
 ['atlas','世界全图','查看全部目的地，点地图选落点','travel','导航 地图 地标 群岛 中国'],
 ['cities','城市漫游','选城市，再选街道、机场或地标','travel','导航 建筑 城区 传送'],
 ['roads','城际自驾','选起终点，可走高速或国道','travel','路口 高速公路 路线 规划 导航'],
 ['peaks','青藏高原','选山峰，切换飞越或越野','travel','珠峰 雪山 营地 西藏'],
 ['nature','山川湖海','从自然景点出发','travel','湖泊 海岸 风景'],
 ['links','载具分区','前往各载具的原始地图','travel','独立地图 场景 切换'],
 ['island','群岛地图','设路标、传送或就近换车','travel','地点 地图 导航'],
 ['incident','自定义灾害','在当前地点选事件和强度，点启动','disasters','灾难 灾害中心 连锁 自动 预警 救援','F2'],
 ['tsunami','快艇遇海啸','驶入近海，立即触发海啸','disasters','灾难 海浪 巨浪 水灾'],
 ['townWave','海啸冲街','留在岸上看浪头越过堤岸，冲走车辆和货物','disasters','灾难 海浪 巨浪 水灾 海啸'],
 ['tornado','机场龙卷风','到机场草甸，立即触发龙卷风','disasters','灾难 大风 风暴'],
 ['townVortex','街区龙卷风','在风道里观察车辆翻滚和行人失衡，强风可卷起人车','disasters','灾难 疏散 逃生 逃跑 路人 风暴'],
 ['volcano','南岬火山喷发','前往环岛公路，看火山弹、灰柱和沿山沟蔓延的熔岩','disasters','火山 岩浆 熔岩 灾难 火山爆发'],
 ['earthquake','小镇地震','在街头观察主震、余震和建筑破坏','disasters','灾难 震灾'],
 ['typhoon','海上台风','在近海快艇上触发台风','disasters','灾难 飓风'],
 ['fire','街头火灾','观察人群疏散，呼叫消防队灭火','disasters','灾难 大火 灭火 消防 逃跑'],
 ['blizzard','草甸暴雪','观察积雪、风吹雪和制动距离','disasters','灾难 暴风雪 飘雪 积雪'],
 ['lightning','草甸雷暴','观察雷光和延迟抵达的雷声','disasters','灾难 闪电 雷击'],
 ['flood','暴涨的洪水','在小镇观察水位变化','disasters','灾难 内涝'],
 ['practice','个人训练场','定靶、移动靶和限时挑战','training','练枪 武器 靶场 训练 射击','F6'],
 ['arsenal','个人武器库','步行检视装备，可选前往训练场','training','武器 枪械 冷兵器 热兵器 装备'],
 ['sword','近战练习','带剑进入近靶区','training','剑 冷兵器 刀 格斗'],
 ['bow','长弓练习','带长弓进入靶场','training','弓箭 弩'],
 ['depot','军备库','挑选陆海空装备并部署','training','军火库 军事 坦克 舰船 战斗机 军舰'],
 ['story','群岛委托','接取任务、继续或退出委托','life','任务 配送'],
 ['phone','手机','查看钱包、配送订单和消息','life','赚钱 经济 商城 背包','9'],
 ['valet','路边叫车','步行时呼叫车辆，停稳后上车','life','召唤车 车库','0'],
 ['shop','小镇商店','在店外下车，进门后靠近柜台','life','买东西 购物 商铺 路人 室内'],
 ['street','街头漫步','下车探索，靠近车辆可接管','life','抢车 警察 通缉 犯罪 行人 步行'],
 ['wardrobe','衣柜','为当前主角换装','life','换衣服 服装 装扮','8'],
 ['brand','切换主角','选择角色，查看版本与画廊','life','男女 奶蛙 角色 关于'],
 ['tour','载具库','选择载具、起点与挑战','explore','汽车 摩托 飞行器 飞机 船 战斗机','V'],
 ['craft/carrier','航母舰载机','选歼-35 弹射或 F-35B 垂直起飞','explore','舰载机 航母 战机 起飞'],
 ['craft/j35','歼-35 着舰','在载具库点「拦阻着舰」','explore','歼35 航空母舰 舰载机'],
 ['craft/f35','F-35B 着舰','在载具库点「垂直着舰」','explore','战机 航母 垂直起降'],
 ['craft/shuttle','航天器返航','从轨道离轨，或直接开始末段回收','explore','太空 失重 返航 再入 回收'],
 ['caldera','南岬火山','从观测点探索火山口，沿环岛公路可回到南岬灯塔','explore','火山 观光 海岛 群岛地图'],
 ['swim','近海游泳','从快艇下水，靠近船可重新登船','explore','潜水 游泳 海底'],
 ['sub','潜艇深潜','从近海下潜，用声呐探索海底','explore','水下 海洋 潜水'],
 ['rocket','神舟发射','前往发射台，按点火升空','explore','航天 火箭 地球 宇宙'],
 ['starship','星舰','从发射台起飞或继续上次航程','explore','航天 火箭 飞船 宇宙'],
 ['rover','月球漫游','驾驶月球车探索月面','explore','登月 太空 宇宙'],
 ['ride','自由骑行','进入滨海骑行模式','more','自行车'],
 ['glide','海上滑翔','从滨海公路飞向海湾','more','飞行 滑翔'],
 ['movie','电影模式','播放海岸短片','more','剧情 CG 动画'],
 ['studio','定格摄影','暂停取景，调整镜头并拍照','more','截图 照相','Z'],
 ['graphics','画质设置','分辨率、画面效果与预热','more','流畅 4K 帧率 缓存 抗锯齿','3'],
 ['weather','天气与时间','切换天空，开启自动流转','more','夜晚 日落 雨雪','T'],
 ['notes','更新日志','查看 1.0 的新增与修复','more','版本 更新内容']
]
const byId=new Map(entries.map(e=>[e[0],e]))
const arrow='<svg class="playArrow" viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>'
const tag=(name,text)=>{const el=document.createElement(name);el.textContent=text;return el}
const normalize=s=>s.toLowerCase().replace(/[\s·.\-–—]/g,'')
const directHazard=k=>byId.get(k)?.[3]==='disasters'&&k!=='incident'
export function installCenter({api,journey,canOpen,block,execute,active,scheduled,models}){
 const modal=document.createElement('dialog')
 modal.id='experienceHub';modal.setAttribute('aria-labelledby','hubTitle')
 modal.innerHTML=`<div class="playHeadline"><div><small>WATA6　/　PLAY</small><h2 id="hubTitle">玩法中心</h2></div>
  <label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input type="search" placeholder="搜城市、机型、玩法或灾害" id="playSearch" autocomplete="off" aria-label="搜索玩法"></label>
  <button id="playClose" aria-label="返回游戏" autofocus>×</button></div>
  <div id="playTabs" role="group" aria-label="玩法分类"></div>
  <div id="playStatus"></div>
  <div id="playContent"><div id="playCards"></div><div id="playList"></div></div>
  <div id="playFoot"><span id="playTip" role="status"></span><button id="playResume">返回游戏</button></div>`
 document.body.append(modal)
 let tab='home',paused=false,level=4
 const search=$('playSearch'),cards=$('playCards'),list=$('playList'),bar=$('playStatus')
 const art=$('experienceArt').content
 const showTip=s=>$('playTip').textContent=s
 function button(id,label,description,group,key,feature=false){
   const b=document.createElement('button')
   b.dataset.play=id
   if(feature){
     const picture=art.querySelector('[data-name="'+id+'"]').cloneNode()
     picture.alt='';b.append(picture,tag('small',directHazard(id)?'立即触发':categories[group]))
   }
   const lines=document.createElement('span')
   lines.append(tag('b',label),tag('em',description))
   b.append(lines)
   if(!feature&&key)b.append(tag('kbd',key))
   b.insertAdjacentHTML('beforeend',arrow)
   return b
 }
 function draw(){
   const word=search.value.trim().toLowerCase()
   for(const b of $('playTabs').children)b.setAttribute('aria-pressed',String(!word&&b.dataset.page===tab))
   const hot=tab==='home'&&!word
   cards.replaceChildren();cards.hidden=!hot;list.replaceChildren();bar.replaceChildren()
   if(active()){
     const stop=tag('button','结束'+active().source.name)
     stop.dataset.play='stop';bar.append(stop)
   }
   if(scheduled()){
     for(const [id,label] of [['skipApproach','跳至进近'],['quickArrive','快速降落'],['deplane','下机']]){
       const node=$(id)
       if(node&&!node.hidden&&!node.disabled){
         const jump=tag('button',label);jump.dataset.play=id;bar.append(jump)
       }
     }
   }
   if(tab==='disasters'&&!word){
     bar.append(tag('span','一键体验强度'))
     for(let i=1;i<=5;i++){
       const n=tag('button',i);n.dataset.strength=i;n.setAttribute('aria-pressed',String(i===level));bar.append(n)
     }
   }
   bar.hidden=!bar.childElementCount
   const results=word?entries.filter(row=>row.join(' ').toLowerCase().includes(word)||categories[row[3]].includes(word)):
     hot?picks.map(id=>byId.get(id)):entries.filter(row=>row[3]===tab)
   results.forEach((row,i)=>{
     const top=hot&&i<4
     ;(top?cards:list).append(button(...row.slice(0,4),row[5],top))
   })
   if(word){
     for(const c of cities)if((c.name+c.id+c.district).toLowerCase().includes(word))list.append(button('city/'+c.id,c.name,c.district+' · 直接驾车前往'))
     for(const h of hazards)if((h.name+h.key+h.code).toLowerCase().includes(word)&&!results.some(r=>r[0]===h.key))list.append(button('hazard/'+h.key,h.name,'选择强度，再启动事件'))
     const query=normalize(word)
     const match=target=>query&&normalize(target).includes(query)
     for(const a of civilMatch(models,word))list.append(button('model/'+a.code,a.name,'民航客机库 · '+a.code))
     for(const [id,,name,,skill] of manifest)if(match(name+' '+id)&&!results.some(row=>row[0]==='craft/'+id))list.append(button('craft/'+id,name,'载具库 · '+skill))
     for(const u of arsenal)if(match(u.name+' '+u.label+' '+u.code+' '+u.country))list.append(button('unit/'+u.code,u.name,'军备库 · '+u.label))
     for(const a of armsCatalog)if(match(a.name+' '+a.key+' '+a.style+' '+a.nation))list.append(button('arm/'+a.key,a.name,'个人武器库 · '+a.style))
   }
   if(!list.childElementCount&&!hot)list.append(tag('p','没有找到，试试「上海」「海啸」或「C919」'))
   showTip(scheduled()?'跳过航段不计执飞报酬。':tab==='disasters'&&!word?'选场景会自动前往现场。点「自定义灾害」可查看发生地点。':hot?'点卡片直接体验。顶部「玩法中心」可随时返回。':'按名称搜索，或点分类浏览全部玩法。')
   $('playContent').scrollTop=0
 }
 function section(k){tab=k;search.value='';draw();$('playTabs').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})}
 for(const [id,name] of Object.entries(categories)){
   const b=tag('button',name);b.dataset.page=id
   b.onclick=()=>section(id);$('playTabs').append(b)
 }
 function close(){
   if(!modal.open)return
   modal.close();api.clear();api.pause(paused);document.activeElement?.blur()
 }
 function run(key){
   const why=block(key)
   if(why){if(modal.open)showTip(why);else api.toast(why,2300);return}
   close()
   Promise.resolve().then(()=>execute(key,level)).catch(e=>{console.warn('玩法暂不可用',key,e);api.toast('暂时无法打开，请稍后重试')})
 }
 function open(page='home'){
   if(!Object.prototype.hasOwnProperty.call(categories,page))page='home'
   if(modal.open||$('loading')||journey.browsing||document.querySelector('dialog[open]')||!canOpen())return
   api.gesture();api.dismiss();paused=api.paused();api.clear();api.pause(true)
   document.exitPointerLock?.()
   modal.showModal();section(page)
 }
 modal.onclick=e=>{
   if(e.target===modal){
     const r=modal.getBoundingClientRect()
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
   }
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.strength){
     level=+b.dataset.strength
     for(const n of bar.querySelectorAll('[data-strength]'))n.setAttribute('aria-pressed',String(n===b))
   }else if(b.dataset.play)run(b.dataset.play)
 }
 search.oninput=draw
 $('playClose').onclick=$('playResume').onclick=close
 modal.oncancel=e=>{e.preventDefault();close()}
 for(const id of ['playCenter','fastFlight','fastDisaster'])$(id).hidden=false
 document.body.classList.add('hasCenter')
 $('playCenter').onclick=()=>open()
 $('fastDisaster').onclick=()=>open('disasters')
 $('fastFlight').onclick=()=>scheduled()?open('air'):run('flight')
 window.addEventListener('keydown',e=>{
   if(modal.open){
     e.stopImmediatePropagation()
     if(['Escape','F1'].includes(e.code)){e.preventDefault();close()}
     else if(e.code==='Enter'&&e.target===search&&search.value.trim()&&!e.isComposing)list.querySelector('button')?.click()
   }else if(!e.repeat&&e.code==='F1'){
     e.preventDefault();open()
   }
 },true)
 return open
}
