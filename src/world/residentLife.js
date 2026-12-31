import {crossings} from './geo.js'
const {sin,cos,PI,hypot,abs,min,max,atan2}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const relax=(n,t,dt)=>n+(t-n)*(1-Math.exp(-dt*7))
// Distinct shifts in simulated seconds. Nobody waits at a waypoint because
// another district was unloaded. Intent advances before any path search.
const schedules=[
 ['shop','commute','call','shop','chat','vista','commute'],
 ['jog','vista','call','chat','shop','commute','photo'],
 ['call','shop','chat','commute','vista','jog','photo'],
 ['chat','commute','shop','photo','commute','shop','call'],
 ['commute','photo','jog','call','vista','shop','chat'],
 ['photo','chat','shop','commute','call','jog','commute'],
 ['vista','call','chat','shop','jog','photo','commute']
]
const empty=Object.freeze([])
const landmark=(x,z)=>z<-820?'terminal':abs(z)<25&&x>=-745&&x<=-84?'coast':'lookout'
const stationary={call:true,chat:true,photo:true,vista:true}
const occupied=a=>a.response||a.hidden||a.offDuty||a.down||a.stun||a.rising||a.fear>0||a.faction||a.driver
const point=(x,z,mode,facing,pace=1.1)=>({x,z,mode,facing,pace,stop:.39})
function closest(list,x,valid){
 let r=Infinity,best
 for(const item of list){
   if(!valid(item))continue
   const diff=abs((typeof item==='number'?item:item.x)-x)
   if(diff<r){best=item;r=diff}
 }
 return best
}

export function residentLife(people,fronts=empty,clear){
 let rain=false,night=false,dusk=false,period=0,time=0
 const regular=people.filter(a=>!a.faction&&!a.driver)
 for(const a of regular){
   const district=landmark(a.x0,a.z0)
   const building=district==='coast'&&closest(fronts,a.x0,()=>true)
   a.life={district,building,plan:schedules[(a.id*5+Math.floor(a.seed))%schedules.length],
     start:Math.floor(a.seed*2.27),shift:32+(a.id%8)*2,slot:-1,
     carryUntil:0,pauseUntil:0,stops:0,bag:false,drink:false,trip:0,
     sociable:a.id%3!==2,umbrella:a.id%4!==0}
 }
 // Neighbours keep their acquaintance across trips, instead of talking
 // to whoever happens to be nearest on each frame.
 for(const a of regular){
   if(a.life.friend||!a.life.sociable)continue
   let nearest,r=21
   for(const b of regular){
     if(b===a||b.life.friend||!b.life.sociable||a.life.district!==b.life.district||
        abs(a.z-b.z)>3.1)continue
     const d=distance(a,b)
     if(d<r){nearest=b;r=d}
   }
   if(nearest){a.life.friend=nearest;nearest.life.friend=a}
 }
 function weather(w){
   const wet=(w.rain||0)>(rain?.09:.21),dark=(w.night||0)>(night?.31:.55)
   const sunset=!dark&&(w.dusk||0)>.51
   if(rain!==wet||night!==dark||dusk!==sunset)period++
   rain=wet;night=dark;dusk=sunset
 }
 function begin(now){time=now}
 function open(a,x,shelter){
   return closest(fronts,x,o=>(shelter||!o.closed)&&abs(o.x-a.x0)<76)
 }
 function freePoint(a,target){
   // Keep a standing spot outside rather than inside storefront colliders,
   // kiosks and the stepped thresholds of shop and terminal entrances.
   for(const spread of [0,1.36,2.72,4.1,6.3])for(const side of [1,-1]){
     const x=target.x+spread*side,z=target.z
     if(Number.isFinite(clear(x,z,a.y))){target.x=x;return target}
   }
   return point(a.x0,a.z0,'home',a.dir>0?0:PI)
 }
 function plan(a,slot){
   const life=a.life,zone=life.district,coastal=zone==='coast',plane=zone==='terminal'
   const partner=life.friend
   const evening=night||dusk
   const phase=(slot+life.trip+life.plan.length*2)%life.plan.length
   const shift=a.id%2?-1:1,segment=slot%2===0?1:-1
   let action=life.plan[phase]
   if(partner&&!occupied(partner)&&distance(a,partner)<28&&
      Math.floor((time+min(a.id,partner.id)*2.83)/41)%4===0)action='chat'
   if(action==='chat'&&(!partner||occupied(partner)||distance(a,partner)>28))action='call'
   if(!coastal&&action==='shop')action=plane?'depart':'photo'
   if(plane&&action==='commute')action='depart'
   if(evening&&action==='vista')action=dusk?'photo':'home'
   if(night&&action==='jog')action=a.id%2?'shop':'home'
   if(rain)action=coastal&&!life.umbrella?'shelterRain':plane?'depart':a.id%3===1?'call':'home'
   const start=a.x0,dir=a.dir*segment,base=a.z0
   const along=start+dir*(8+(a.id%5)*2.2)
   const x=coastal?clamp(along,-729,-98):along
   let target,shop
   if(action==='shelterRain'||action==='shop'){
     const shelter=action==='shelterRain'
     shop=open(a,shelter?a.x:x,shelter)
     if(shop&&(!shelter||abs(shop.x-a.x)<46)){
       const scatter=(a.id%5-2)*.65
       target=point(shop.x+scatter,shop.z+(shelter?1.37:2.38),action,-PI*.5,shelter?1.95:1.22)
     }else action='home'
   }
   if(action==='chat'){
     const center=(partner.x0+start)*.5,side=a.id<partner.id?-1:1
     target=point(center+.88*side,(partner.z0+base)*.5,action,side<0?0:PI)
   }
   if(action==='call')target=point(a.x+1.13*shift,a.z,action,a.a+.49)
   if(action==='photo'||action==='vista'){
     target=point(start+.32*(x-start),coastal?max(base,6.33):base,action,plane?-PI*.5:coastal?PI*.5:Math.atan2(-base,-start))
   }
   if(action==='depart')target=point(x,base+.55*shift,action,-PI*.5,rain?1.81:1.32)
   if(action==='home'){
     const dest=life.building
     target=point(dest?.x??start,dest?dest.z+2.96:base,action,coastal?-PI*.5:0,rain?1.81:1.03)
   }
   if(!target)target=point(x,base+.28*shift,action,dir>0?0:PI,action==='jog'?2.23:1.26)
   life.target=freePoint(a,target)
   life.shop=shop;life.slot=slot;life.period=period;life.arrived=false
   life.pauseUntil=0;life.started=time;life.cross=null
   life.until=time+max(18,life.shift-5)
   // A crossing consists of two explicit kerb targets. The traffic
   // predictor remains responsible for accepting a gap in each lane.
   const z=life.target.z
   if(coastal&&a.z*z<0&&abs(a.z)>4.45&&abs(z)>4.45){
     const x=closest(crossings,(a.x+target.x)*.5,()=>true)
     if(abs(x-a.x)<40){
       const side=Math.sign(a.z)
       life.cross={at:0,path:[point(x,5.71*side,'crossing',-PI*.5*side,1.46),
         point(x,-5.91*side,'crossing',-PI*.5*side,1.61)]}
     }else if(action==='photo'||action==='vista'){
       life.target.z=base;life.target.x=start+dir*2.97
     }else{
       // Stay on the current pavement until the crossing is reachable.
       life.target=point(x,a.z,'commute',a.a,1.33)
     }
   }
   a.stuck=0;a.path=null
 }
 function choose(a){
   const l=a.life
   if(!l)return
   const slot=Math.floor((time+l.start)/l.shift)
   const closed=l.shop?.closed&&l.target?.mode==='shop'
   const next=l.pauseUntil>0&&l.pauseUntil<=time||time>=l.until||a.stuck>1.85
   if(slot!==l.slot||l.period!==period||next||closed){
     if(next||closed)l.trip++
     plan(a,slot)
   }
   l.action=l.target.mode
   if(l.cross){
     const target=l.cross.path[l.cross.at]
     if(distance(a,target)>.72)return target
     if(++l.cross.at>1)l.cross=null
     else return l.cross.path[1]
   }
   const goal=l.target,at=distance(a,goal)<.73
   if(at&&!l.arrived){
     l.arrived=true;l.entered=time;l.stops++
     l.pauseUntil=time+(stationary[l.action]?5+a.id%7:l.action==='shelterRain'?17:l.action==='shop'?4.7:1.8)
   }
   if(l.arrived&&l.action==='shop'&&at&&time-l.entered>1.74&&l.sold!==l.started&&!l.shop?.closed){
     l.sold=l.started;l.carryUntil=time+25
     l.drink=/咖啡|酒馆|音乐厅/.test(l.shop?.name)
     l.bag=!l.drink
   }
   if(l.action==='chat'&&l.friend){
     const b=l.friend,d=distance(a,b)
     if(occupied(b)){l.pauseUntil=time;return goal}
     goal.facing=atan2(b.z-a.z,b.x-a.x)
     if(d<2.1&&d>1.24&&b.life.action==='chat'&&a.speed<1.45){
       goal.x=a.x;goal.z=a.z
     }
   }
   return goal
 }
 function animate(a,dt){
   const l=a.life
   if(!l)return
   const active=!occupied(a)&&a.behavior!=='escape'&&a.behavior!=='shelter'
   const stopped=a.gait<.48,at=l.arrived&&stopped&&active
   const speaking=at&&l.action==='chat'&&l.friend&&distance(a,l.friend)<3.1
   const answer=speaking&&sin(time*1.51+min(a.id,l.friend.id)*.41)*(a.id<l.friend.id?-1:1)>.045
   const holding=active&&time<l.carryUntil
   const umbrella=active&&rain&&l.umbrella&&l.action!=='shelterRain'
   // Phone and cup share the right palm. A bag, when carried, uses the
   // other hand, so no gesture can accidentally duplicate an object.
   let prop='',gesture=''
   if(at&&l.action==='photo')prop='photo'
   else if(at&&l.action==='call')prop='phone'
   else if(holding&&l.drink)prop='cup'
   if(answer&&!prop)gesture='speak'
   if(at&&l.action==='shop'&&time-l.entered<1.74&&!prop)gesture='browse'
   const left=umbrella?'umbrella':holding&&l.bag?'bag':''
   const right=prop||gesture
   for(const side of ['left','right']){
     const k=side+'Blend',desired=side==='left'?left:right
     const visible=desired===l[side]
     l[k]=relax(l[k]||0,visible&&desired?1:0,dt)
     if(!visible&&l[k]<.07){l[side]=desired;l[k]=0}
   }
   l.nod=relax(l.nod||0,speaking?(answer?.063:.108):0,dt)
   l.sip=relax(l.sip||0,prop==='cup'&&sin(time*1.84+a.seed)>.64?1:0,dt)
   l.working=active
 }
 return {begin,weather,choose,animate,reset(){
   for(const a of regular){
     const l=a.life
     l.slot=-1;l.period=-1;l.until=l.carryUntil=l.stops=l.trip=l.leftBlend=l.rightBlend=l.sip=l.nod=0
     l.left=l.right=l.action='';l.working=false;l.target=l.shop=null
   }
 }}
}
