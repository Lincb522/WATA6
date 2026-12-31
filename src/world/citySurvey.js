// © OpenStreetMap contributors, supplied through OpenFreeMap / OpenMapTiles.
// All positions are WGS84. See plateau-data/cities/credits.html for the ODbL
// database download and tools/city-survey.py for the vector-tile conversion.
import {cityLandmarks} from './metropolisLandmarks.js'
import {surveyRoads} from './surveyRoads.js'
import {streetPlan,trafficLane} from './surveyJunction.js'
import {offset,coordinates} from './geoid.js'

const pins={
 beijing:[[116.406624,39.882250,38],[116.460236,39.911501,528]],
 shanghai:[[121.495167,31.241938],[121.501267,31.235619,632],[121.503040,31.236577,492],[121.501420,31.237250,420.5]],
 guangzhou:[[113.318347,23.109241]],chengdu:[[104.062265,30.585043,218]],
 shenzhen:[[114.050355,22.53664,599.1]],
 lhacity:[[91.1175176,29.657894],[91.131834,29.652827]],
 chongqing:[[106.583205,29.567597],[106.575296,29.565073]],
 xian:[[108.942342,34.261012,36],[108.959426,34.219797,64.1]],
 wuhan:[[114.297047,30.547078,51.4]],urumqi:[[87.615165,43.778805]],
 kunming:[[102.70864,25.036264]],hangzhou:[[120.145013,30.233884,71.7]],
 harbin:[[126.621285,45.76819]],qingdao:[[120.38015,36.06121]]
}
export const surveyed=site=>!!pins[site?.id]
export function geoMarks(site){
 const list=cityLandmarks(site)
 return (pins[site.id]||[]).map(([lon,lat,h],idx)=>{
   const mark=list[idx],[x,z]=offset(site.ref,lon,lat)
   return {...mark,x,z,h:h??mark.h,idx,lon,lat}
 })
}
export function publishedMarks(site){return surveyed(site)?geoMarks(site):cityLandmarks(site)}
export function snapSurveySpawn(site,data){
 if(!data||site.mode!=='drive'||site.landmark?.air)return site
 const mark=site.landmark,marks=geoMarks(site)
 const network=surveyRoads(data)
 const point=network.nearest(mark?.x??-315,mark?.z??4,1700,true,marks)
 if(!point)return site
 const {edge}=point
 const s=point.t*edge.length
 const pair=streetPlan(network,edge).pairs.find(q=>s>=q.lo&&s<=q.hi)
 const a=pair?Math.atan2(edge.v*pair.dir,edge.u*pair.dir):point.a
 // Place the car on the right-hand lane and leave room at both ends.
 const side=trafficLane(edge,pair)
 let x=point.x-Math.sin(a)*side,z=point.z+Math.cos(a)*side
 if(network.contains(x,z,2.65)){x=point.x;z=point.z}
 const next={...site,...coordinates(site.ref,x,z),a}
 if(mark)next.landmark={...mark,dx:mark.x-x,dz:mark.z-z}
 return next
}
const cache=new Map(),pending=new Map(),failed=new Map()
let live
export function retainSurvey(id,data){live=data?{id,data}:null}
export const surveyFor=site=>live&&site?.id===live.id?live.data:cache.get(site?.id)
export function requestSurvey(site){
 const id=site?.id
 if(!surveyed(site))return Promise.resolve()
 if(live&&live.id===id)return Promise.resolve(live.data)
 if(cache.has(id)){
   const a=cache.get(id);cache.delete(id);cache.set(id,a)
   return Promise.resolve(a)
 }
 if(pending.has(id))return pending.get(id)
 if(Date.now()<(failed.get(id)||0))return Promise.resolve()
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),12000)
 const task=fetch('./plateau-data/cities/'+id+'.json',{signal:controller.signal})
   .then(r=>r.ok?r.json():Promise.reject(new Error('HTTP '+r.status)))
   .then(data=>{
     if(!data?.roads?.length||!data?.buildings||!data.water)throw new Error('Invalid city data')
     cache.set(id,data)
     while(cache.size>2)cache.delete(cache.keys().next().value)
     return data
   }).catch(e=>{
     failed.set(id,Date.now()+30000)
     console.warn('城市数据暂不可用，保留游戏街区',id,e)
   }).finally(()=>{clearTimeout(timer);pending.delete(id)})
 pending.set(id,task)
 return task
}
function path(out,row,i=0,close=true){
 out.moveTo(row[i],row[i+1])
 for(i+=2;i<row.length;i+=2)out.lineTo(row[i],row[i+1])
 if(close)out.closePath()
}
const vectors=new WeakMap()
export function cityVectors(data){
 let v=vectors.get(data)
 if(!v){
   const roads=Array.from({length:6},()=>new Path2D()),parks=new Path2D(),water=new Path2D(),blocks=new Path2D()
   for(const a of data.roads)path(roads[a[0]],a,1,false)
   for(const a of data.parks)path(parks,a)
   for(const set of data.water)for(const a of set)path(water,a)
   for(const a of data.buildings)path(blocks,a,1)
   vectors.set(data,v={roads,parks,water,blocks})
 }
 return v
}
export function drawSurvey(g,data,x,y,u,v,zoom){
 const {roads,parks,water,blocks}=cityVectors(data)
 g.save();g.translate(x,y);g.scale(u,v)
 const bg=g.createRadialGradient(0,0,0,0,0,16400)
 bg.addColorStop(0,'#242c42');bg.addColorStop(.65,'#21283e');bg.addColorStop(1,'#21283e00')
 g.fillStyle=bg;g.fillRect(-16400,-16400,32800,32800)
 g.fillStyle='#265247';g.fill(parks)
 g.fillStyle='#176589';g.fill(water,'evenodd')
 g.strokeStyle='#4492a6';g.lineWidth=.63/u;g.stroke(water)
 if(zoom>=250){
   g.fillStyle='#4b5670';g.fill(blocks)
 }
 for(let i=zoom<155?3:zoom<300?4:5;i>=0;i--){
   g.strokeStyle=['#f9b871','#f0c997','#ddc4b2','#9ca5bf','#757e95','#556277'][i]
   g.lineWidth=Math.max([1.52,1.29,1.08,.83,.64,.43][i]/u,[29,25,23,17,13,8][i])
   g.stroke(roads[i])
 }
 g.restore()
}
