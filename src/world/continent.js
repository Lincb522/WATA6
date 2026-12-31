import {snapSurveySpawn,surveyFor,surveyed} from './citySurvey.js'
import {surveyRoads} from './surveyRoads.js'
import {origin,coordinates,home,sampleDEM} from './geoid.js'
import {overviewHeight} from './overview.js'
import {riverHeight} from './riverBend.js'
import {cityFeather,urbanForm} from './urbanForm.js'
// Continental cities use their own geodetic grids. Airports and the northern
// corridor towns remain authored inserts with shared physics and render heights.
const places=[
 ['city','海风新城',home.lon,25.066,54,'海湾金融区'],
 ['beijing','北京',116.39,39.9,50,'京城中轴'],
 ['shanghai','上海',121.49,31.24,6,'浦江天际线'],
 ['guangzhou','广州',113.32,23.12,6,'珠江新城'],
 ['chengdu','成都',104.07,30.66,510,'天府大道'],
 ['shenzhen','深圳',114.06,22.54,12,'湾区中心'],
 ['lhacity','拉萨',91.13,29.65,3656,'日光河谷'],
 ['chongqing','重庆',106.55,29.56,246,'山城街巷'],
 ['xian','西安',108.94,34.26,414,'长安广场'],
 ['wuhan','武汉',114.3,30.59,25,'江城商圈'],
 ['urumqi','乌鲁木齐',87.62,43.82,849,'天山北麓'],
 ['kunming','昆明',102.72,25.04,1899,'春城花街'],
 ['hangzhou','杭州',120.15,30.27,16,'钱塘新城'],
 ['harbin','哈尔滨',126.64,45.76,152,'冰城大道'],
 ['qingdao','青岛',120.38,36.07,16,'海滨高地'],
 ...[25.35,25.55,25.88,26.18,26.47,26.84].map((lat,i)=>['valley'+i,
   ['金穗镇','河心城','绿野镇','双桥市','林川镇','雪山门户'][i],home.lon,lat,
   [37,37,48,59,76,222][i],'北上航线 · '+(i+2)+' 站'])
]
export const cities=places.map(([id,name,lon,lat,level,district],i)=>({
 id,name,lon,lat,level,district,variant:i<15?i:[11,9,12,3,4,6][i-15],
 city:true,land:true,ref:origin(lon,lat),corridor:!i||i>=15
}))
export const gateways=cities.filter(c=>c.corridor)
export const cityById=id=>cities.find(c=>c.id===id)
export const cityStrip=-1970
export function cityStart(site,mode='drive',craft){
 if(!mode||mode==='street')mode='drive'
 const air=mode==='air',strip=mode==='runway',terminal=mode==='terminal'
 const [x,z]=air?[880,3850]:strip?[-1180,cityStrip]:terminal?[88,-1720.8]:[-315,4]
 const start={...site,...coordinates(site.ref,x,z),craft,mode,land:!strip&&!air,
   a:air?-1.795:terminal?-Math.PI/2:0,alt:site.level+(air?980:0),exact:true,strip}
 return snapSurveySpawn(start,surveyFor(site))
}
const {abs,min,max,floor}=Math
export const mesaSite={id:'mesa',name:'赤岩公路',lon:95.33,lat:40.22,level:1345,park:true,ref:origin(95.33,40.22)}
const lookup=new Map(),hash=(u,v)=>u*1000+v
for(const c of [...cities,mesaSite]){
 const u=floor(c.lon*10),v=floor(c.lat*10)
 for(let i=u-2;i<=u+2;i++)for(let j=v-2;j<=v+2;j++){
   const k=hash(i,j)
   if(!lookup.has(k))lookup.set(k,[])
   lookup.get(k).push(c)
 }
}
export function districtAt(lon,lat,limit=4200){
 const list=lookup.get(hash(floor(lon*10),floor(lat*10)))
 if(list)for(const c of list){
   if(max(abs((lon-c.lon)*c.ref.east),abs((lat-c.lat)*c.ref.north))<limit)return c
 }
}
export function siteAt(high,x,z,limit=2350){
 const p=high.pos({x,z}),site=districtAt(p.lon,p.lat,max(limit,10500))
 if(!site)return
 if(!surveyed(site)&&max(abs((p.lon-site.lon)*site.ref.east),abs((p.lat-site.lat)*site.ref.north))>=limit)return
 const [u,v]=high.local(site)
 return {site,x:x-u,z:z-v}
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
// Preserve the terrain outside the terminal area. Inside each airport's
// final approach fan, grade intrusive ridges below the 5.5% glidepath.
// Both surface tessellation and wheel contact sample this same function.
function approachHeight(city,x,z,h){
 const along=abs(x),away=abs(z-cityStrip)
 if(h<=city.level||along>7390)return h
 const run=max(0,along-1570),halfWidth=135+run*.112
 if(away>halfWidth+690)return h
 const cap=city.level+run*.034
 if(h<=cap)return h
 const feather=max(smooth((away-halfWidth)/690),smooth((along-6000)/1390))
 return cap+(h-cap)*feather
}
export function pointHeight(tiles,lon,lat){
 const dx=abs(lon-home.lon),dz=abs(lat-home.lat)
 const gap=dx<.1&&dz<.1?max(dx*home.east*.79,dz*home.north):Infinity
 if(gap<3940)return -68
 let h=sampleDEM(tiles,lon,lat)
 if(!Number.isFinite(h))h=overviewHeight(lon,lat)
 if(gap<5030)return -68+(h+68)*smooth((gap-3940)/1090)
 const c=districtAt(lon,lat,7400)
 if(c){
   if(c.city){
     const x=(lon-c.lon)*c.ref.east,z=(c.lat-lat)*c.ref.north
     const ground=surveyed(c)?c.level+(h-c.level)*cityFeather(c,x,z):max(abs(x),abs(z))<4200?riverHeight(c,x,z,c.level+(h-c.level)*cityFeather(c,x,z)):h
     return approachHeight(c,x,z,ground)
   }
   const r=max(abs((c.lon-lon)*c.ref.east),abs((c.lat-lat)*c.ref.north))
   return c.level+(h-c.level)*smooth((r-2240)/1850)
 }
 return h
}
export function groundUse(high,x,z){
 const at=siteAt(high,x,z)
 if(!at){
   const p=high.pos({x,z})
   return p.lat>25.0&&p.lat<26.86&&abs(p.lon-home.lon)*home.east<14?1:0
 }
 if(at.site.park)return 1
 if(abs(at.z-cityStrip)<38&&abs(at.x)<1570)return 2
 const survey=surveyFor(at.site)
 if(survey)return surveyRoads(survey).onRoad(at.x,at.z)?1:0
 return urbanForm(at.site).roadAt(at.x,at.z)?1:0
}
export const flyBy=[
 ['midway','恒河平原',86.9253,25.795,8200],
 ['climb','北向航路',86.9253,25.021,1650],
 ['foothills','喜马拉雅山麓',86.9253,26.79,6400],
 ['ridge','高原进场',86.9253,27.73,9550]
].map(([id,name,lon,lat,alt])=>({id,name,lon,lat,alt,a:-Math.PI/2}))
