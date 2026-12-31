import {origin,offset,coordinates,home} from './geoid.js'
const {min,max,cos,sin,atan2,sqrt,round,PI}=Math
const rad=PI/180
export function range(a,b){
 // The island and streamed tiles change metre origins during flight.
 // Use continuous geographic coordinates for the travelled ground track.
 const phi=(b.lat-a.lat)*rad/2,lambda=(b.lon-a.lon)*rad/2
 const k=sin(phi)**2+cos(a.lat*rad)*cos(b.lat*rad)*sin(lambda)**2
 return 12742017.6*Math.asin(min(1,sqrt(k)))
}
export const heading=a=>(round(a/rad+90)%360+360)%360
export function localGoal(p){
 return p?{...coordinates(home,p.x,p.z),name:p.name,id:p.id,local:true}:null
}
const mark=(point,name)=>({lon:point.lon,lat:point.lat,name})
export function newLeg(point,name,destination=null){
 const origin=mark(point,name||'出发点'),total=destination?range(origin,destination):0
 return {origin,destination,total,remaining:total,flown:0,elapsed:0,progress:0,
   trail:[origin],last:origin,closure:0,eta:null,arrived:false,held:0,spacing:320}
}
export function advanceLeg(f,p,dt){
 if(!f||dt<=0)return
 if(f.arrived){f.held+=dt;return}
 const delta=range(f.last,p)
 f.flown+=delta;f.elapsed+=dt;f.last=p
 // Preserve tighter turns on the map without retaining one object per tick.
 const t=f.trail,n=t.length
 if(n===1||range(t[n-2],p)>f.spacing)t.push(p)
 else t[n-1]=p
 if(t.length>768){
   f.trail=t.filter((_,i)=>i%2===0)
   f.spacing*=2
 }
 if(!f.destination)return
 const left=range(p,f.destination)
 const v=(f.remaining-left)/dt
 f.closure+=(v-f.closure)*(1-Math.exp(-dt/1.1))
 f.eta=f.closure>3&&f.elapsed>1?left/f.closure:null
 f.remaining=left
 f.progress=max(0,min(.9999,1-left/max(1,f.total)))
 const radius=f.destination.local?110:f.destination.id==='island'?4200:1100
 if(!f.destination.service&&left<min(radius,max(15,f.total*.33)))arrive(f)
}
export function arrive(f){
 if(!f?.destination)return
 f.arrived=true;f.progress=1;f.remaining=0;f.eta=0
}
export function flightTracker(high){
 let owner,local
 function set(d,destination=null){
   owner=d
   const w=d.world
   high.flight=newLeg(high.pos(w),w.highland?(w.cityName||'航路起点'):'蔚蓝群岛',destination)
 }
 function update(d,dt,target){
   const w=d.world
   if(d.region!=='alps'||w.foot){
     owner=local=high.flight=null
     return
   }
   if(owner!==d){local=null;set(d)}
   let f=high.flight
   if(d.serviceGoal&&f.destination!==d.serviceGoal){local=null;set(d,d.serviceGoal)}
   else if(!d.serviceGoal&&d.navigator&&d.navigator!==f.destination){
     local=null;set(d,d.navigator)
   }else if(!d.navigator&&(!f.destination||f.destination.local)&&target!==undefined){
     const next=target&&localGoal(target)
     if(next&&(!local||range(next,local)>1||next.name!==local.name))set(d,next)
     else if(!next&&local&&!f.arrived){
       if(f.remaining<150)arrive(f)
       else set(d)
     }
     local=next
   }
   f=high.flight
   if(!w.ground||d.speed>.5||f.arrived)advanceLeg(f,high.pos(w),dt)
   if(d.serviceGoal&&d.crew&&d.serviceLeg){
     const {length,s,rate}=d.serviceLeg
     f.total=length;f.remaining=length-s;f.progress=s/length
     f.eta=d.speed>2?(length-s)/d.speed/rate:null
   }
   if(d.id==='airliner'){
     d.civilLeg=f
     d.civilBearing=null
     if(f.destination){
       const [x,z]=offset(origin(f.last.lon,f.last.lat),f.destination.lon,f.destination.lat)
       d.civilBearing=heading(atan2(z,x))
     }
   }
   if(d.unloading&&!f.arrived)arrive(f)
   if(!d.serviceGoal&&f.arrived&&f.held>10&&!d.navigator&&!d.airReturn)set(d)
 }
 function cancel(d){local=null;set(d)}
 return {update,cancel}
}
const pad=n=>String(n).padStart(2,'0')
function clock(t){
 if(t==null||!Number.isFinite(t))return '—'
 const s=round(t),h=Math.floor(s/3600)
 return (h?h+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
}
export function distance(m){
 return m<1000?round(m)+' m':(m/1000).toFixed(m<100000?2:1)+' km'
}
export function renderFlight(high,d,screen){
 const f=high.flight,ui=document.getElementById('flightRoute'),a=screen.dataset
 ui.hidden=!f
 if(!f){
   if(a.flightStatus)for(const k of ['flightStatus','flightDistance','flightRemaining','flightTotal','flightTarget','flightProgress','groundLayer'])delete a[k]
   return
 }
 const goal=f.destination,course=heading(d.world.a)
 const mode=f.arrived?'抵达':d.crew?'机组':d.navigator?'引导':goal?'手动':'自由飞行'
 const label=(key,text)=>{
   const node=document.getElementById(key)
   if(node.textContent!==text)node.textContent=text
 }
 const percent=f.arrived?100:Math.min(99.9,Math.floor(f.progress*10000)/100)
 label('legMode',mode)
 label('legName',goal?.name||('航向 '+String(course).padStart(3,'0')+'°'))
 label('legPct',goal?percent.toFixed(percent<1?2:1)+'%':clock(f.elapsed))
 label('legOdo','已飞 '+distance(f.flown))
 label('legLeft',goal?'剩余 '+distance(f.remaining):'距起点 '+distance(range(f.origin,f.last)))
 label('legETA',goal?f.arrived?'航段完成':f.eta==null?'预计 —':'预计 '+clock(f.eta):'设置航线 ›')
 ui.classList.toggle('freeFlight',!goal)
 ui.style.setProperty('--completed',(f.progress*100).toFixed(3)+'%')
 const bar=document.getElementById('legTrack')
 bar.setAttribute('aria-valuenow',String(percent))
 if(goal){
   const [x,z]=offset(origin(f.last.lon,f.last.lat),goal.lon,goal.lat)
   const bearing=heading(atan2(z,x))
   ui.title='航段 '+distance(f.total)+' · 目标方位 '+bearing+'° · 打开全图'
 }else ui.title='打开全图选择飞行目标'
 a.flightStatus=mode;a.flightDistance=f.flown.toFixed(1)
 a.flightTarget=goal?.name||'';a.flightTotal=f.total.toFixed(1)
 a.flightRemaining=f.remaining.toFixed(1);a.flightProgress=f.progress.toFixed(6)
 a.groundLayer=high.coverage
}
