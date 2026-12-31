import {regions,home,coordinates} from './geoid.js'
import {worlds} from '../routes.js'
import {mesaSite} from './continent.js'
export const seaPorts=[[-641,305,-1.57],[-160,105,-1.57],[530,396,0],[1700,258,-1.57]]
import {mesaStarts as mesaPorts} from './mesaPark.js'
const sky=[regions[0],{lon:91.13,lat:29.65,bearing:.9,distance:5700,alt:5220},
 {lon:90.60,lat:30.72,bearing:1.46,distance:3900,alt:5510},regions[5]]
export const skyFest=sky[2]
export const catalog=[
 {id:'bay0',name:'海岸公路',region:'bay',part:0,craft:'bike',x:-641,z:2.65,a:0,...coordinates(home,-641,2.65)},
 ...Object.entries(worlds).flatMap(([region,labels],r)=>labels.slice(2).map((name,part)=>{
   const node={id:region+part,region,part,name,craft:['chopper','speedboat','j35','shuttle','rover'][r]}
   if(region==='mesa'){
     const [x,z,a]=mesaPorts[part]
     return {...node,...coordinates(mesaSite.ref,x,z),a,land:true,exact:true,park:true}
   }
   if(region==='reef'){
     const [x,z,a]=seaPorts[part]
     return {...node,...coordinates(home,x,z),x,z,a}
   }
   if(region==='alps')return {...sky[part],...node}
   return {...node,space:true}
 }))
]
export const findStop=(region,part)=>catalog.find(c=>c.region===region&&c.part===part)
export const stopGroup=s=>worlds[s.region]?.[0]||'海岸骑行'
export const vistas=[
 ['sand','鸣沙山',94.675,40.09,1790],['basin','塔里木盆地',83.51,38.26,2200],
 ['kunlun','昆仑山口',94.07,35.63,5800],['qinghai','青海湖',100.16,36.85,4400],
 ['altai','阿尔泰山',88.3,48.03,4200],['gobi','戈壁走廊',99,41,2800],
 ['kanas','喀纳斯',87.04,48.72,3350],['grass','呼伦贝尔草原',119.39,49.22,1700],
 ['lake','长白山天池',128.06,42.01,3240],['river','三峡',110.02,31.03,1980],
 ['guilin','桂林山水',110.33,25.22,1040],['huangshan','黄山',118.17,30.13,2430],
 ['wuyi','武夷山',117.96,27.66,1660],['dali','大理洱海',100.20,25.72,3050],
 ['hainan','海南东岸',110.45,18.84,1060],['yulong','玉龙雪山',100.18,27.1,6080]
].map(([id,name,lon,lat,alt])=>({id,name,lon,lat,alt,bearing:.48,distance:4800}))

// Preserve a geographic reference for each catalogue entry even when
// entering the independent loop or boarding a different vehicle there.
export function catalogueStop(id,region,part){
 const site=findStop(id==='bike'?'bay':region,part)
 return site&&{...site,craft:id}
}
