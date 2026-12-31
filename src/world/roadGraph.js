import data from './roadData.js'
import {origin,offset,coordinates} from './geoid.js'
import {cityById} from './continent.js'
const {min,max,floor,hypot,abs,cos,sin,atan2,round}=Math
const cell=180,hash=(i,j)=>i*16384+j
let lines,segments,blocks
function insert(map,u,v,x,z,margin,entry){
 const a=floor((min(u,x)-margin)*cell),b=floor((max(u,x)+margin)*cell)
 const c=floor((min(v,z)-margin)*cell),d=floor((max(v,z)+margin)*cell)
 for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
   const k=hash(i,j),list=map.get(k)
   if(list)list.push(entry)
   else map.set(k,[entry])
 }
}
// One static longitudinal profile per corridor. The reference point changes
// every few km, so no mesh or collision lookup stores shifted coordinates.
export function highways(){
 if(lines)return lines
 segments=new Map();blocks=new Map()
 lines=data.map(({data,stops,...meta},id)=>{
   const first=cityById(meta.from),raw=atob(data),n=raw.length/6+1
   const lon=new Float64Array(n),lat=new Float64Array(n),y=new Float32Array(n),s=new Float64Array(n)
   const road={...meta,gaps:new Set(meta.gaps),tunnels:new Set(meta.tunnels),id,lon,lat,s,y,n,half:meta.fast?10:6.15}
   const short=k=>raw.charCodeAt(k)|(raw.charCodeAt(k+1)<<8)
   lon[0]=first.lon;lat[0]=first.lat;y[0]=first.level
   let ref
   for(let i=1,k=0;i<n;i++,k+=6){
     lon[i]=lon[i-1]+(short(k)<<16>>16)*1e-6
     lat[i]=lat[i-1]+(short(k+2)<<16>>16)*1e-6
     y[i]=short(k+4)*.1
     if(i%8===1)ref=origin(lon[i-1],lat[i-1])
     s[i]=s[i-1]+hypot((lon[i]-lon[i-1])*ref.east,(lat[i]-lat[i-1])*ref.north)
     insert(segments,lon[i-1],lat[i-1],lon[i],lat[i],.00285,(i-1)*32+id)
   }
   road.length=s[n-1]
   road.stops=stops.map(([i,kind,name])=>({i,kind,name,s:s[i],lon:lon[i],lat:lat[i],y:y[i],road}))
   for(let i=0;i<n-1;i+=10){
     const end=min(i+10,n-1),mid=(end+i)>>1
     const b={road,i,end,lon:lon[mid],lat:lat[mid],y:y[mid],stops:road.stops.filter(p=>p.i>=i&&p.i<end)}
     insert(blocks,b.lon,b.lat,b.lon,b.lat,0,b)
   }
   return road
 })
 return lines
}
export function forNearby(pt,r,fn){
 highways()
 const a=floor((pt.lon-r/61800)*cell),b=floor((pt.lon+r/61800)*cell)
 const c=floor((pt.lat-r/110500)*cell),d=floor((pt.lat+r/110500)*cell)
 for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
   const list=blocks.get(hash(i,j))
   if(list)for(const b of list)fn(b)
 }
}
export function roadAt(lon,lat,range=160,only=null){
 if(!lines)highways()
 const a=segments.get(hash(floor(lon*cell),floor(lat*cell)))
 if(!a)return
 const east=111460*cos(lat*.01745329252),north=110960
 let best=range*range,hit,idx,t,side
 for(let k=0;k<a.length;k++){
   const m=a[k],p=lines[m&31],i=m>>5
   if(only&&only!==p)continue
   const u=(lon-p.lon[i])*east,v=(p.lat[i]-lat)*north
   const x=(p.lon[i+1]-p.lon[i])*east,z=(p.lat[i]-p.lat[i+1])*north
   const l=x*x+z*z,f=min(1,max(0,(x*u+z*v)/l)),d=(u-x*f)**2+(v-z*f)**2
   if(d<best){best=d;t=f;idx=i;hit=p;side=(x*v-z*u)<0?-1:1}
 }
 if(!hit)return
 const s=hit.s[idx]+t*(hit.s[idx+1]-hit.s[idx]),d=Math.sqrt(best)
 return {road:hit,i:idx,s,d,side:d*side,y:hit.y[idx]+(hit.y[idx+1]-hit.y[idx])*t,edge:min(s,hit.length-s)}
}
function seek(list,value,key){
 let a=0,b=list.length
 while(a<b){const i=(a+b)>>1;if((key?list[i][key]:list[i])<value)a=i+1;else b=i}
 return a
}
export function pointOn(road,s,side=0){
 const i=min(road.n-2,max(0,seek(road.s,s)-1)),j=i+1
 const base=origin(road.lon[i],road.lat[i])
 const [x,z]=offset(base,road.lon[j],road.lat[j]),a=atan2(z,x)
 const f=min(1,max(0,(s-road.s[i])/(road.s[j]-road.s[i])))
 return {...coordinates(base,x*f-sin(a)*side,z*f+cos(a)*side),a,y:road.y[i]+(road.y[j]-road.y[i])*f}
}
export function nextStop(r,s,sign=1){
 const i=seek(r.stops,s,'s')
 return r.stops[sign===1?i:i-1]
}
export function stopAt(a){
 const list=a.road.stops,i=seek(list,a.s,'s')
 for(const p of [list[i-1],list[i]])if(p&&abs(p.s-a.s)<186)return p
}
// Across abutments the DEM may change when higher detail arrives. Cut the
// shoulder into the slope but hold deck, pavement and courtyards fixed.
export function roadHeight(lon,lat,h,drive=false){
 const a=roadAt(lon,lat,202)
 if(!a||a.edge<1698)return h
 const {d,y,road:r}=a
 let distance=d-r.half
 const stop=stopAt(a)
 if(stop)distance=min(distance,max(abs(a.s-stop.s)-109,d-(stop.kind===1?113:83)))
 if(drive&&distance<1)return y
 const u=max(0,min(1,(distance-13)/(stop?56:min(174,59+max(0,h-y)*.64)))),f=u*u*(3-2*u)
 const shelf=drive?y:y-.14-max(0,distance)*.05
 // Leave the valley below tall bridges; retain the level town platform.
 if(!stop&&h<y-8&&distance>(drive?1:-14)&&a.edge>2040)return h
 return shelf+(h-shelf)*f
}
export function roadUse(p){
 const a=roadAt(p.lon,p.lat,119)
 return a&&a.edge>1698&&(a.d<a.road.half+.6||stopAt(a)&&a.d<85)
}
export function planRoad(from='shanghai',to='lhacity',national=false){
 const q=[{id:from,cost:0,steps:[],length:0}],seen=new Set()
 while(q.length){
   q.sort((a,b)=>b.cost-a.cost)
   const p=q.pop()
   if(seen.has(p.id))continue
   if(p.id===to&&p.steps.length)return {...p,from,to,national}
   seen.add(p.id)
   for(const r of highways()){
     if(r.from!==p.id&&r.to!==p.id)continue
     const sign=r.from===p.id?1:-1,id=sign>0?r.to:r.from
     if(!seen.has(id))q.push({id,cost:p.cost+r.length*(r.fast===national?1.57:1),length:p.length+r.length,
       steps:[...p.steps,{road:r,sign,start:p.length,id}]})
   }
 }
}
export function roadSpawn(plan,step=0,metres=355){
 const {road,sign}=plan.steps[step],s=sign>0?metres:road.length-metres
 const p=pointOn(road,s,sign*(road.fast?5.55:3.1))
 return {...p,a:p.a+(sign>0?0:Math.PI),name:road.name+' · '+cityById(plan.to).name,id:'tour',land:true,exact:true,
   trip:{from:plan.from,to:plan.to,national:plan.national,step}}
}
// Recovery searches the current corridor, projecting onto neighbouring
// segments even if the driver went beyond the narrow road spatial index.
export function recoverRoad(high,w){
 const p=high.pos(w),plan=high.trip,step=plan?.steps[plan.step]
 const edge=roadAt(p.lon,p.lat,190)
 const r=edge?.road||step?.road
 if(!r)return
 const ref=origin(p.lon,p.lat)
 let s=edge?.s
 if(s==null){
   let best=Infinity
   for(let i=0;i<r.n;i++){
     const u=(r.lon[i]-p.lon)*ref.east,v=(r.lat[i]-p.lat)*ref.north
     if(u*u+v*v<best){s=r.s[i];best=u*u+v*v}
   }
   if(best>3500**2)return
 }
 const sign=step?.road===r?step.sign:cos(pointOn(r,s).a-w.a)>0?1:-1
 const site=pointOn(r,s,(r.fast?5.65:2.85)*sign)
 const [x,z]=high.local(site)
 return {x,z,a:site.a+(sign>0?0:Math.PI),time:w.time,streetCar:w.streetCar,highland:true}
}
export function roadPreview(name){
 if(!['highway','g318','service','village','canton','tibet','journey','summitdrive','restbay'].includes(name))return
 const plan=planRoad(),idx=name==='g318'||name==='tibet'||name==='summitdrive'?3:0
 const r=plan.steps[idx].road
 const k={service:2,restbay:2,village:0,canton:1,tibet:1}[name]
 const stop=r.stops.find(s=>s.kind===k&&(idx===0||s.name==='理塘'))
 const start=roadSpawn(plan,idx,stop?stop.s-71:name==='journey'?355:name==='summitdrive'?r.stops.find(s=>s.name==='理塘').s-3800:idx?r.stops.find(s=>s.name==='康定').s+5170:10710)
 if(name==='restbay')Object.assign(start,pointOn(r,stop.s-45,30))
 return start
}
