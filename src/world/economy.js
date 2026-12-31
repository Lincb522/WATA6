import {hubs,runway} from './geo.js'
import {byId,pathTo,lengthOf} from './navigation.js'

// One local game account for both characters. Amounts are whole game credits.
// Keep each payment, receipt and entitlement in the same storage transaction.
import {streetCatalog} from './interiorsPlan.js'
export const economyKey='wata6.economy.1'
export const discoveryReward=120
export const missionRewards=Object.freeze([320,580,1150,880,1560])
export const catalog=Object.freeze([
 {id:'heal',name:'随身医疗包',price:90,permanent:false,description:'立即恢复全部体力'},
 {id:'repair',name:'车辆维修',price:150,permanent:false,description:'修复当前载具的损伤'},
 {id:'armor',name:'轻型护甲',price:850,permanent:true,description:'永久降低 35% 受到的伤害'},
 {id:'figure',name:'奶蛙原型藏品',price:350,permanent:true,description:'收藏可旋转欣赏的 3D 奶蛙'},
 {id:'neon',name:'底盘霓虹灯',price:480,permanent:true,description:'解锁车辆底盘氛围灯'}
].map(item=>Object.freeze(item)))
const stories=['海风邮差','灯塔补给','蓝色航线','追星之旅','群岛接力']
const cargo=['冲印照片','鲜花礼盒','手冲咖啡','潜水镜','露营灯','展览画册','乐器配件','冲浪蜡','节日明信片']
const startingFunds=1200,arrival=58,history=160
const positive=n=>Number.isSafeInteger(n)&&n>=0
const stock=[...catalog,...streetCatalog]
const items=id=>stock.find(item=>item.id===id)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const routeCache=new Map()
const claimable=id=>id!=='village'&&!!byId(id)
const jobId=i=>positive(i)&&i<missionRewards.length
const safePoint=w=>Number.isFinite(w?.x)&&Number.isFinite(w?.z)
const groundTrip=d=>safePoint(d?.world)&&!d.preview&&!d.world.warm&&!d.world.airborne&&
 !d.world.bodyImpact&&(d.world.foot||d.region==='mesa')
const near=(d,id)=>groundTrip(d)&&dist(d.world,byId(id))<=arrival
function home(d){
 const w=d?.world
 if(!safePoint(w))return null
 if(!w.foot&&d.region==='alps'&&runway(w.x,w.z))return byId('airfield')
 return hubs.reduce((a,b)=>dist(a,w)<=dist(b,w)?a:b)
}
// Each origin has a local, a middle-distance and a cross-island job. The
// nonce advances on acceptance, so reloading the phone cannot reroll jobs.
function offersFrom(origin,round,legacy=false){
 let routes=routeCache.get(origin.id)
 if(!routes){
   routes=hubs.filter(h=>h!==origin).map(h=>({
     to:h.id,distance:Math.round(lengthOf(pathTo(origin.x,origin.z,h)))
   })).sort((a,b)=>a.distance-b.distance)
   routeCache.set(origin.id,routes)
 }
 // Preserve delivery IDs for orders issued before the south cape opened.
 if(legacy)routes=routes.filter(o=>o.to!=='caldera')
 const offset=legacy?round%2:round%2+6*Math.floor(round/2)
 return [0,1,2].map(i=>{
   const {to,distance}=routes[(2*i+offset)%routes.length]
   const reward=5*Math.round((92+.139*distance)/5)
   return {id:[round,origin.id,to].join('-'),from:origin.id,to,distance,reward,
     cargo:cargo[(hubs.indexOf(origin)*3+round+i*4)%cargo.length]}
 })
}
function resumeOrder(saved,round){
 const h=byId(saved?.from)
 if(!h||round===0||!['pickup','delivery'].includes(saved.phase))return null
 const offer=offersFrom(h,round-1).find(o=>o.id===saved.id)||
   (h.id!=='caldera'&&offersFrom(h,round-1,true).find(o=>o.id===saved.id))
 if(!offer)return null
 // Never take the reward, destination or price from an incoming UI object.
 const picking=saved.phase==='pickup'
 return {...offer,phase:saved.phase,goal:picking?offer.from:offer.to,
   travelled:!picking&&Number.isFinite(saved.travelled)?Math.max(0,Math.min(1e7,saved.travelled)):0}
}
function storageDefault(){
 try{return globalThis.localStorage||null}catch{return null}
}
const receipt=row=>positive(row?.id)&&positive(row.time)&&positive(row.balance)&&Number.isSafeInteger(row.amount)
 &&typeof row.label==='string'&&typeof row.kind==='string'&&typeof row.ref==='string'
function restore(raw){
 if(!raw)return null
 let s
 try{s=JSON.parse(raw)}catch{return null}
 if(s?.version!==1||!positive(s.balance)||!positive(s.serial)||!positive(s.round)||
    !Array.isArray(s.ledger)||!s.ledger.length||!s.ledger.every(receipt))return null
 if(s.ledger[0].balance!==s.balance||s.ledger[0].id!==s.serial)return null
 // The phone renders receipt titles in its own markup. A restored label
 // is always plain text, even when the save was edited outside the game.
 for(const row of s.ledger)row.label=row.label.slice(0,96).replace(/[<>&]/g,'')
 const list=key=>Array.isArray(s[key])?s[key]:[]
 const purchases={}
 for(const item of stock){
   const count=s.purchases?.[item.id]
   if(positive(count))purchases[item.id]=item.permanent?Math.min(1,count):count
 }
 return {version:1,serial:s.serial,balance:s.balance,ledger:s.ledger.slice(0,history),
    discoveries:list('discoveries').filter(claimable),missions:list('missions').filter(jobId),
    pickups:list('pickups').filter(k=>typeof k==='string'&&k.length<=90),
    arrests:list('arrests').filter(x=>typeof x==='string'),lastFine:positive(s.lastFine)?s.lastFine:null,
    purchases,round:s.round,completed:positive(s.completed)?Math.min(s.completed,s.round):0,
    order:resumeOrder(s.order,s.round)}
}
export function createEconomy({storage=storageDefault(),now=Date.now,visited=[],done=[]}={}){
 let state,raw=null,last=null,sinceSave=0,sinceSync=0,dirty=false
 function clock(){const t=Math.floor(now());return positive(t)?t:0}
 // Re-read on account actions so an older character or tab cannot replay
 // an already posted award. Keep storage and JSON work out of the frame loop.
 function refresh(){
   if(!storage)return
   try{
     const next=storage.getItem(economyKey)
     if(next===raw)return
     const value=restore(next)
     if(value){
       if(state?.order?.id!==value.order?.id||state?.order?.phase!==value.order?.phase)last=null
       else if(state?.order)value.order.travelled=Math.max(value.order.travelled,state.order.travelled)
       state=value
     }
     raw=next
   }catch{storage=null}
 }
 function save(){
   sinceSave=0;dirty=false
   if(!storage)return
   try{
     const next=JSON.stringify(state)
     storage.setItem(economyKey,next)
     raw=next
   }catch{storage=null}
 }
 function orderCopy(){return state.order?{...state.order,travelled:Math.floor(state.order.travelled)}:null}
 function result(ok,reason='',row=null){
   return {ok,reason,amount:row?.amount??0,balance:state.balance,
     entry:row?{...row}:null,order:orderCopy()}
 }
 function post(kind,ref,label,amount){
   const balance=state.balance+amount
   if(!positive(balance))return result(false,'余额超出范围')
   const row={id:++state.serial,time:clock(),kind,ref:String(ref),label,amount,balance}
   state.ledger.unshift(row)
   if(state.ledger.length>history)state.ledger.length=history
   state.balance=balance
   save()
   return result(true,'',row)
 }
 function cash(amount,id){
   refresh()
   if(!positive(amount)||!amount||id&&typeof id!=='string')return 0
   if(id&&state.pickups.includes(id))return 0
   if(id)state.pickups.push(id)
   return post('pickup',id||'street','拾取现金',amount).amount
 }
 function discover(id){
   refresh()
   if(!claimable(id))return result(false,id==='village'?'出发地':'未知地标')
   if(state.discoveries.includes(id))return result(false,'已领取发现奖励')
   state.discoveries.push(id)
   return post('discovery',id,'发现 '+byId(id).name,discoveryReward)
 }
 function mission(i){
   refresh()
   if(!jobId(i))return result(false,'未知委托')
   if(state.missions.includes(i))return result(false,'已领取委托奖励')
   state.missions.push(i)
   return post('mission',i,'完成 '+stories[i],missionRewards[i])
 }
 function buy(id){
   refresh()
   const item=items(id)
   if(!item)return result(false,'商品不存在')
   if(item.permanent&&state.purchases[id])return result(false,'已拥有该商品')
   if(item.price>state.balance)return result(false,'余额不足')
   state.purchases[id]=(state.purchases[id]||0)+1
   return post(item.permanent?'purchase':'service',id,item.name,-item.price)
 }
 function consume(id){
   refresh()
   if(!items(id)?.recover||!state.purchases[id])return false
   state.purchases[id]--
   save();return true
 }
 function fine(stars=1,eventId){
   refresh()
   const t=clock(),explicit=eventId!==undefined&&eventId!==null
   const ref=explicit?String(eventId):''
   if(explicit&&(!(typeof eventId==='string'||positive(eventId))||!ref||ref.length>160))return result(false,'无效的逮捕编号')
   if(explicit?state.arrests.includes(ref):state.lastFine!==null&&Math.abs(t-state.lastFine)<3000)
     return result(false,'本次罚款已结算')
   const n=Number.isFinite(stars)?Math.max(1,Math.min(5,Math.round(stars))):1
   const fee=Math.min(n*120,state.balance)
   // Record zero-value settlements too. A later deposit must never pay an
   // old arrest a second time when the scene respawns or the tab reopens.
   if(explicit)state.arrests.push(ref)
   state.lastFine=t
   return post('fine',ref,n+' 星罚款',fee?-fee:0)
 }
 function offers(d){
   refresh()
   const h=home(d)
   return h?offersFrom(h,state.round):[]
 }
 function take(d){
   const order=state.order
   order.phase='delivery';order.goal=order.to
   last={x:d.world.x,z:d.world.z}
 }
 function accept(id,d){
   if(d?.region!=='mesa')return result(false,'请先换乘公路载具')
   const available=offers(d)
   if(state.order)return result(false,'请先完成或放弃当前配送')
   const offer=available.find(o=>o.id===id)
   if(!offer||d.preview||d.world.warm)return result(false,'订单已更新，请重新选择')
   state.order={...offer,phase:'pickup',goal:offer.from,travelled:0}
   state.round++
   if(near(d,offer.from))take(d)
   save()
   return result(true)
 }
 function abandon(){
   refresh()
   if(!state.order)return result(false,'没有配送中的订单')
   state.order=last=null;save()
   return result(true)
 }
 function progress(d,dt){
   if(!Number.isFinite(dt)||dt<=0||!state.order)return null
   sinceSave+=dt;sinceSync+=dt
   if(sinceSync>=1){refresh();sinceSync=0}
   const o=state.order
   if(!o)return null
   if(!groundTrip(d)){last=null;return null}
   if(o.phase==='pickup'){
     if(!near(d,o.from))return null
     take(d);save()
     return {...result(true),event:'pickup'}
   }
   const w=d.world
   if(last){
     const step=dist(last,w)
     // Restoring a parked vehicle, quick travel and rescue cannot count
     // as driven metres. Allow the fastest road car plus solver correction.
     if(step>0&&step<=.85+Math.min(.3,dt)*(w.foot?14:142)){
       o.travelled=Math.min(1e7,o.travelled+step);dirty=true
     }
     last.x=w.x;last.z=w.z
   }else last={x:w.x,z:w.z}
   if(dirty&&sinceSave>=1.5){
     refresh()
     if(state.order?.id!==o.id)return null
     save()
   }
   if(!near(d,o.to))return null
   const minimum=.8*(dist(byId(o.from),byId(o.to))-2*arrival)
   if(o.travelled<minimum)return null
   refresh()
   if(state.order?.id!==o.id||state.order.phase!=='delivery')return null
   const delivered=orderCopy()
   state.order=last=null;state.completed++
   const payment=post('courier',o.id,'送达 '+byId(o.to).name+' · '+o.cargo,o.reward)
   return {...payment,event:'complete',order:delivered}
 }
 refresh()
 if(!state){
   state={version:1,balance:0,serial:0,round:0,completed:0,ledger:[],discoveries:[],
     missions:[],pickups:[],purchases:{},order:null,lastFine:null,arrests:[]}
   post('grant','welcome','初始资金',startingFunds)
 }
 // Existing saves already contain the visited landmark and job sets.
 // Reconcile on every load, including an interrupted scene save.
 for(const id of visited||[])if(claimable(id)&&!state.discoveries.includes(id))discover(id)
 for(const i of done||[])if(jobId(i)&&!state.missions.includes(i))mission(i)
 return {
   get balance(){return state.balance},
   get persistent(){return !!storage},
   exercise(id,amount){
     refresh()
     if(!positive(amount)||!id||state.ledger.some(r=>r.ref===id))return 0
     return post('exercise',id,'靶机演练 · 通过两轮',amount).amount
   },
   flight(id,amount,label){
     refresh()
     if(!positive(amount)||!id||state.ledger.some(r=>r.ref===id))return 0
     return post('flight',id,label,amount).amount
   },
   get ledger(){return state.ledger.map(row=>({...row}))},
   get owned(){return catalog.filter(i=>i.permanent&&state.purchases[i.id]).map(i=>i.id)},
   get order(){return orderCopy()},
   get completed(){return state.completed},
   has:id=>!!items(id)?.permanent&&!!state.purchases[id],
   count:id=>items(id)?state.purchases[id]||0:0,
   cash,takenCash:id=>state.pickups.includes(id),
   buy,consume,discover,mission,fine,offers,accept,abandon,progress,refresh,
   flush(){refresh();if(dirty)save()}
 }
}
