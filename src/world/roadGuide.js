import {highways,roadAt,nextStop,stopAt,pointOn,forNearby,planRoad,roadSpawn} from './roadGraph.js'
import {cities,cityById} from './continent.js'
import {offset,origin} from './geoid.js'
const $=id=>document.getElementById(id)
const {min,max,round,abs,hypot,cos,sin,atan2,PI}=Math
const dist=d=>d<1000?round(d)+' m':(d/1000).toFixed(d<100000?1:0)+' km'
const city=id=>cityById(id).name
export function roadPlanner(high,player,redraw,travel,canTravel,resume){
 const from=$('roadFrom'),to=$('roadTo'),type=$('roadType'),list=$('plateauSites')
 let plan,choice
 for(const s of cities){
   from.add(new Option(s.name,s.id));to.add(new Option(s.name,s.id))
 }
 from.value='shanghai';to.value='lhacity'
 function setChoice(s){
   choice=s
   for(const b of list.children)b.setAttribute('aria-pressed',String(+b.dataset.key===s.key))
   $('roadBegin').textContent='从'+s.name+'出发'
   redraw()
 }
 function recalc(){
   if(from.value===to.value)to.value=from.value==='lhacity'?'shanghai':'lhacity'
   plan=planRoad(from.value,to.value,type.value==='national')
   list.replaceChildren()
   const stops=plan.steps.flatMap(p=>p.road.stops)
   const rest=stops.filter(p=>p.kind===2).length
   $('plateauInfo').textContent=dist(plan.length)+'　·　'+rest+' 服务区　·　'+(stops.length-rest)+' 村镇'
   $('roadBegin').disabled=!canTravel()
   $('roadNavigate').hidden=player().city!==from.value
   $('roadNavigate').disabled=!canTravel()
   $('endTrip').hidden=!high.trip
   let first
   function option(i,metres,name,label,kind){
     const b=document.createElement('button'),badge=document.createElement('span')
     const s={i,metres,name,key:list.children.length}
     b.dataset.key=s.key;b.textContent=name
     badge.textContent=label;b.append(badge)
     b.className=kind;b.onclick=()=>setChoice(s)
     list.append(b)
     first??=s
   }
   for(const [i,step] of plan.steps.entries()){
     const {road,sign}=step,start=sign>0?road.from:road.to
     option(i,355,city(start),road.code+' · '+road.name,'gateway')
     for(const place of sign>0?road.stops:[...road.stops].reverse()){
       const m=sign>0?place.s:road.length-place.s
       option(i,m-92,place.name,(place.kind===2?'P  ':'')+dist(step.start+m),place.kind===2?'service':'place')
     }
   }
   const final=document.createElement('button')
   final.className='gateway';final.textContent='终点　'+city(plan.to);final.disabled=true
   list.append(final);setChoice(first);list.scrollTop=0
 }
 for(const sel of [from,to,type])sel.onchange=recalc
 $('roadBegin').onclick=()=>travel(roadSpawn(plan,choice.i,choice.metres))
 $('roadNavigate').onclick=()=>{if(canTravel())resume(plan)}
 $('endTrip').onclick=()=>resume(null)
 return {
   enter(){
     const pos=player()
     if(high.trip){
       from.value=high.trip.from;to.value=high.trip.to;type.value=high.trip.national?'national':'fast'
     }else if(pos.city)from.value=pos.city
     recalc()
   },
   get plan(){return plan},
   get choice(){return choice&&roadSpawn(plan,choice.i,choice.metres)}
 }
}
// Canvas paths use the same geodetic samples as the asphalt. Only
// decimate them at continental scales where individual bends are subpixel.
export function roadLayer(g,box,plan,choice,zoom){
 const {l,t,width,height}=box,u=width/69,v=height/36
 const x=lon=>l+(lon-67)*u,y=lat=>t+(54-lat)*v
 const stride=zoom<3?43:zoom<10?13:4
 function stroke(r,color,w){
   g.beginPath();g.strokeStyle=color;g.lineWidth=w
   g.moveTo(x(r.lon[0]),y(r.lat[0]))
   for(let i=stride;i<r.n;i+=stride)g.lineTo(x(r.lon[i]),y(r.lat[i]))
   g.lineTo(x(r.lon[r.n-1]),y(r.lat[r.n-1]));g.stroke()
 }
 g.save();g.lineJoin='round';g.lineCap='round'
 for(const r of highways())stroke(r,r.fast?'#ffdb92c4':'#9ae4dbbd',zoom>3?2.25:1.36)
 if(plan){
   for(const {road} of plan.steps)stroke(road,'#230e28',5.8)
   for(const {road} of plan.steps)stroke(road,'#ff5d9d',3.55)
   for(const {road} of plan.steps)for(const s of road.stops)if(zoom>8||s.kind===1){
     g.fillStyle=s.kind===2?'#70ffef':'#fff5c3'
     g.beginPath();g.arc(x(s.lon),y(s.lat),zoom>8?3:1.75,0,7);g.fill()
   }
   if(choice){
     g.beginPath();g.arc(x(choice.lon),y(choice.lat),7,0,7)
     g.lineWidth=3;g.fillStyle='#12bd9e';g.strokeStyle='white';g.fill();g.stroke()
   }
 }
 g.restore()
}
export function tripReading(high,d,pos){
 const w=d.world
 if(d.region!=='mesa'&&!w.foot)return
 const plan=high.trip,ref=origin(pos.lon,pos.lat)
 let step=plan?.steps[plan.step],r=step?.road
 const any=roadAt(pos.lon,pos.lat,181)
 let a=r?roadAt(pos.lon,pos.lat,181,r):any
 // Changing the guidance leg never writes vehicle position, speed or time.
 if(step&&a&&abs(a.s-(step.sign>0?r.length:0))<39){
   if(plan.step===plan.steps.length-1){
     high.trip=null;return {arrived:city(plan.to)}
   }
   step=plan.steps[++plan.step];r=step.road
   a=roadAt(pos.lon,pos.lat,181,r)
 }
 if(!a&&!any&&!step)return
 const edge=a||any
 if(!step&&edge.edge<1650)return
 let sign=step?.sign
 if(!sign){
   const angle=pointOn(edge.road,edge.s).a
   sign=cos(w.a-angle)>=0?1:-1
 }
 const road=r||edge.road
 if(!a||a.d>113){
   const [x,z]=offset(ref,road.lon[0],road.lat[0])
   let X=x,Z=z,best=hypot(x,z)
   // Search the planned road only when genuinely off the corridor.
   for(let i=1;i<road.n;i+=3){
     const u=(road.lon[i]-pos.lon)*ref.east,v=(pos.lat-road.lat[i])*ref.north
     if(u*u+v*v<best*best){best=hypot(u,v);X=u;Z=v}
   }
   return {angle:atan2(Z,X),title:'返回 '+road.code,info:'距路线 '+dist(best),edge:any,road}
 }
 const look=pointOn(road,a.s+sign*max(35,min(136,d.speed*2.5+21)),sign*(road.fast?5.6:2.85))
 const [x,z]=offset(ref,look.lon,look.lat)
 const next=nextStop(road,a.s+sign*12,sign)
 const end=sign===1?road.length:0,left=abs(a.s-end),remaining=plan?plan.length-step.start-road.length+left:left
 const stop=stopAt(a),nearby=stop&&abs(stop.s-a.s)<120
 const title=road.code+'  '+(nearby?stop.name:next?.name||city(sign>0?road.to:road.from))
 const text=(nearby?stop.kind===2?'服务区':stop.kind?'城镇':'村庄':dist(abs(a.s-(next?.s??end))))+
   '  ·  '+(plan?city(plan.to)+' '+dist(remaining):road.name)
 const service=nearby&&stop.kind===2&&a.side>12&&a.side<72&&abs(a.s-stop.s)<89
 return {road,edge:a,angle:atan2(z,x),title,info:text,service,remaining,nearby,stop,sign}
}
export function radarRoads(g,ref,trip,yaw,w,urban){
 const m=w.foot?2.05:urban?5.4:9
 g.save()
 if(!urban){g.fillStyle='#243d38';g.fillRect(0,0,100,100)}
 g.translate(50,50);g.rotate(-yaw-PI/2);g.scale(1/m,1/m)
 g.lineJoin='round';g.lineCap='round'
 const nearby=[]
 forNearby(ref,m*82+1300,b=>nearby.push(b))
 for(const top of [false,true])for(const b of nearby){
   const r=b.road
   if((r===trip.road)!==top)continue
   g.beginPath()
   for(let i=b.i;i<=b.end;i++)g.lineTo(...offset(ref,r.lon[i],r.lat[i]))
   g.strokeStyle='#141b2c';g.lineWidth=max(m*4,r.half*2+3);g.stroke()
   g.strokeStyle=top?'#ff77ad':'#e5d3a6';g.lineWidth=max(m*2.1,r.half*1.52);g.stroke()
 }
 for(const b of nearby)for(const p of b.stops){
   const [x,z]=offset(ref,p.lon,p.lat)
   g.save();g.translate(x,z);g.rotate(yaw+PI/2)
   g.fillStyle=p.kind===2?'#88ffe3':'#ffdf97'
   g.fillRect(-4*m,-4*m,8*m,8*m)
   g.fillStyle='#182234';g.font='bold '+(m*7)+'px system-ui';g.textAlign='center'
   g.fillText(p.kind===2?'P':p.kind?'镇':'村',0,m*2.5);g.restore()
 }
 g.restore()
}
