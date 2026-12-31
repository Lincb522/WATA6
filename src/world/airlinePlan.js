import {makeLandingProfile} from './airlineLanding.js'
import geodesic from 'geographiclib-geodesic'
import {airportData,airframes} from './airlineData.js'
import {cities} from './continent.js'
import {home,coordinates,origin,offset} from './geoid.js'
const WGS=geodesic.Geodesic.WGS84
const {max,min,abs,hypot,cos,sin,PI}=Math
const ramp=(a,b,x)=>max(0,min(1,(x-a)/(b-a)))
export const models=airframes.map(([code,name,make,seats,length,span,mass,engines,style,vref])=>{
 const prop=style==='prop'
 const cruise=prop?min(183,85+seats*.95):min(254,196+span*.86)
 const radius=style==='jumbo'?3.45:style==='wide'?2.95:seats<20?.92:seats<60?1.36:seats<119?1.65:2.01
 return {code,name,make,seats,length,span,mass,engines,style,cruise,radius,
  vRotate:min(84,max(32,(vref||cruise*.3)*1.055)),clearance:radius*1.53+.58,
  range:prop?min(2450,850+seats*18):span>45?15500:seats<105?3150:6250}
})
const codes=['island','city','valley0','valley1','valley2','valley3','valley4','valley5']
const titles=['首都','浦东','白云','天府','宝安','贡嘎','江北','咸阳','天河','天山','长水','萧山','太平','胶东']
export const airports=[{id:'island',name:'海风机场',iata:'HFW',ref:home,strip:-1040,level:0,spawn:-565},
 ...cities.map(c=>{
   const k='beijing shanghai guangzhou chengdu shenzhen lhacity chongqing xian wuhan urumqi kunming hangzhou harbin qingdao'.split(' ').indexOf(c.id),data=airportData[c.id]
   return {id:c.id,name:c.name+(data?titles[k]:'机场'),city:c.name,ref:c.ref,level:c.level,strip:-1970,spawn:-1180,
     iata:data?.iata||'W0'+codes.indexOf(c.id),survey:data}
 })]
export const airport=id=>airports.find(p=>p.id===id)
export const plane=code=>models.find(m=>m.code===code)
export const point=(port,x=0)=>coordinates(port.ref,x,port.strip)
export function line(from,to){
 const a=point(from),b=point(to)
 const inv=WGS.Inverse(a.lat,a.lon,b.lat,b.lon)
 return {meters:inv.s12,minutes:Math.ceil(inv.s12/12000+18)}
}
export function schedule(id,time=8*60){
 const from=airport(id)
 const list=airports.filter(p=>p!==from).map(to=>({to,...line(from,to)})).sort((a,b)=>a.meters-b.meters)
 return list.map(({to,meters},i)=>{
   const n=airports.indexOf(from)*30+airports.indexOf(to),code='WA'+(1600+n)
   const type=plane(meters<60000?'AT76':meters<500000?'C919':meters>2400000?'A359':['A20N','B38M','B789','C919','A333'][i%5])
   const stamp=(Math.ceil(time/10)*10+10+i*12)%1440
   const departure=String(Math.floor(stamp/60)).padStart(2,'0')+':'+String(stamp%60).padStart(2,'0')
   return {id:to.id,origin:id,destination:to.name,code,departure,gate:'A0'+(i%3+1),meters,model:type.code,load:.58+((n*23)%38)/100}
 })
}
export function manifest(row,type){
 const passengers=max(1,Math.floor(type.seats*row.load)),km=row.meters/1000
 const minutes=Math.round(row.meters/(type.cruise*52)+10)
 const wage=Math.round((2.1+km*.002)*passengers+120)
 return {...row,model:type.name,variant:type.code,passengers,minutes,wage,ref:row.code+'-'+Date.now().toString(36)}
}
function inverse(a,b){return WGS.Inverse(a.lat,a.lon,b.lat,b.lon)}
function direct(a,angle,meters){
 const g=WGS.Direct(a.lat,a.lon,angle,meters)
 return {lon:g.lon2,lat:g.lat2}
}
// The scheduled crew follows runway centre lines, arc joins and a WGS84 leg.
// The player can release the crew at any time and fly the same aircraft.
export function dispatch(ticket){
 const from=airport(ticket.origin),to=airport(ticket.id),m=plane(ticket.variant)
 const len=ticket.meters,small=len<40000
 const cruise=m.cruise*(small?.75:1)
 const landingProfile=makeLandingProfile(m,to,ticket.passengers,cruise)
 const {touchX,exitX,stopX,finalDistance,vRef}=landingProfile
 const out=point(from,small?2190:4350),fin=point(to,small?-5350:-7950)
 const arc=inverse(out,fin),c=arc.azi1
 const entry=min(arc.s12*.19,small?1200:5300)
 const first=direct(out,c,entry),last=direct(fin,arc.azi2+180,entry)
 const nodes=[]
 function add(p){
   const a=nodes.at(-1)
   const gap=a?inverse(a,p).s12:0
   if(!a||gap>.02)nodes.push({...p,s:(a?.s||0)+gap})
 }
 function corner(a,b,c){
   for(let i=0;i<=24;i++){
     const t=i/24,k=1-t
     add({lon:k*k*a.lon+2*k*t*b.lon+t*t*c.lon,lat:k*k*a.lat+2*k*t*b.lat+t*t*c.lat})
   }
 }
 add(point(from,from.spawn))
 corner(point(from,small?1130:2080),out,first)
 const legs=Math.ceil(arc.s12/11000)
 for(let i=1;i<legs;i++)add(direct(out,c,entry+(arc.s12-2*entry)*i/legs))
 corner(last,fin,point(to,small?-3560:-4240))
 const touchdown=point(to,touchX)
 add(touchdown)
 const landing=nodes.at(-1).s
 add(point(to,stopX))
 const length=nodes.at(-1).s
 // The geographic distance and airport-local metres differ slightly in
 // a tangential map. Anchor touchdown and exit to the actual pavement.
 const scale=(length-landing)/(stopX-touchX)
 const rolloutEnd=landing+(exitX-touchX)*scale
 const finalStart=landing-finalDistance*scale
 const liftoff=min(1720,max(490,m.vRotate**2/3.72))
 const top=max(from.level,to.level)+min(m.style==='prop'?5950:10900,len*.041)
 let segment=0
 function sample(s){
   s=max(0,min(length,s))
   while(segment<nodes.length-2&&s>nodes[segment+1].s)segment++
   while(segment>0&&s<nodes[segment].s)segment--
   const a=nodes[segment],b=nodes[segment+1],p=ramp(a.s,b.s,s)
   return {lon:a.lon+(b.lon-a.lon)*p,lat:a.lat+(b.lat-a.lat)*p}
 }
 function evaluate(s){
   const p=sample(s),left=landing-s
   const here=origin(p.lon,p.lat),ahead=sample(s+45),prev=sample(s-45)
   const [x,z]=offset(here,ahead.lon,ahead.lat),[u,v]=offset(here,prev.lon,prev.lat)
   const yaw=Math.atan2(z-v,x-u)
   if(s>=finalStart){
     const st=landingProfile.sample(min(stopX-touchX,(s-landing)/scale))
     return {...p,yaw,target:st.speed,alt:to.level+st.agl,phase:st.phase,ground:st.main,
       gear:1,pitch:st.pitch,altOffset:st.altOffset,landingState:st}
   }
   const v0=m.vRotate
   const target=min(s<liftoff?max(4,v0*Math.sqrt(s/liftoff)):v0+(cruise-v0)*ramp(liftoff,liftoff+17000,s),
      vRef+(cruise-vRef)*ramp(1200,29500,left/scale))
   const rise=from.level+max(0,s-liftoff)*.12,fall=to.level+left/scale*.057
   const alt=min(top,rise,fall)
   const phase=s<liftoff?'起飞滑跑':left<3000?'最后进近':alt===fall?'下降':alt===rise?'爬升':'巡航'
   const pre=ramp(5100,finalDistance,left/scale)
   const pitch=phase==='爬升'?.117:phase==='下降' || phase==='最后进近'?-.055:0
   return {...p,yaw,target,alt,phase,ground:s<liftoff||left<=0,
     pitch:pitch+(landingProfile.normalPitch-pitch)*pre*pre*(3-2*pre),
     gear:max(1-ramp(liftoff+90,liftoff+780,s),1-ramp(finalDistance,3700,left/scale))}
 }
 function advance(s,dt,speed){
   if(s>=length||dt<=0)return min(length,s)
   if(s<finalStart){
     const v=max(5,speed??evaluate(s).target)
     if(s+dt*v<finalStart)return s+dt*v
     dt-=(finalStart-s)/v;s=finalStart
   }
   const q=landingProfile.advance((s-landing)/scale,dt)
   return q>=stopX-touchX-1e-7?length:landing+q*scale
 }
 return {from,to,m,evaluate,advance,length,liftoff,landing,waypoints:nodes,
   landingProfile,rolloutEnd,finalStart}
}
