import {vent} from '../caldera.js'
import {profiles} from '../hazardMath.js'
import {hazards} from './hazardCatalog.js'
// Each row groups events that have the same observable consequence at game scale.
// Required service and the physical effect are separate: a relief mission is
// not an attempt to simulate the underlying biology or social dynamics.
export const services={rescue:'搜救',medics:'医疗',works:'工程',grid:'抢修',supply:'补给',watch:'监测',brigade:'消防',harbor:'海事'}
export const response=new Map()
function register(ids,service,info,visual='',template=null,system=false){
 for(const id of ids.split(' '))response.set(id,{service,info,visual:visual||id,template,system})
}
register('typhoon hurricane cyclone','rescue','眼墙横风与强降雨，进入风眼后风力暂时减弱')
register('tornado waterspout dustdevil','rescue','上升气流能掀翻车辆、卷起行人与碎片，越靠近风柱越危险')
register('sandstorm','watch','沙墙向前推进，视程下降，侧风增强')
register('blizzard','works','风雪遮挡道路，车辆制动距离增加')
register('hail','rescue','冰雹撞击车体，积水降低抓地力')
register('icestorm','works','路面结冰，滑跑和转向受影响')
register('squall','watch','移动风带伴随阵雨和乱流')
register('fog','watch','能见距离缩短，地面交通减速')
register('cloudburst','works','雨幕遮挡标线，湿滑路面延长制动')
register('lightning','brigade','闪电、雷声和短时阵风')
register('surge rogue tsunami','harbor','浪头和回流影响船身浮沉与航向，淹没低地时能冲走行人、车辆和货物')
register('flashflood flood','rescue','水深影响行人与车辆，急流推动车体')
register('avalanche landslide rockfall mudslide','rescue','碎屑沿坡向移动，正面接触造成冲击和减速')
register('earthquake','rescue','主震与余震会让附近建筑开裂坍塌，坠落的楼板会阻挡道路')
register('sinkhole','works','近地面塌落，陷坑边缘有失速和受损风险')
register('fire wildfire','brigade','火线随风移动，近距离热量会损伤角色和载具')
register('volcano','rescue','熔岩与喷发物沿地表扩展')
register('ashfall','watch','灰羽遮挡视线，地面摩擦下降')
register('industrial','brigade','事故点出现火球、浓烟与冲击')
register('meteor','watch','先观察到火流星，撞击后附近受到冲击')
register('downburst','watch','强下沉气流与近地辐散风影响升力','squall',[104,6,284,41,35])
register('wind','watch','横风造成偏流，空中和水面更明显','wind',[32,2,790,67,25])
register('smog smoke','watch','颗粒物降低能见度，区域交通减速','fog',[8,1,640,64,4])
register('drought heat uv','supply','高温和暴晒消耗体力，地表出现热浪','heat',[24,0,720,73,4])
register('cold frost','works','路面附着力下降，步行体力消耗增加','frost',[47,0,480,69,7])
register('thaw','works','融水汇集，地面变得湿滑','flood',[8,.36,206,68,4])
register('snow','works','积雪遮挡道路，转向和制动效能降低','blizzard',[62,2,510,69,8])
register('seaice','harbor','碎冰漂移，船舶阻力上升','seaice',[35,.65,143,68,12])
register('marineheat algae','watch','水面变色，海域监测任务开启','algae',[28,.38,220,76,7],true)
register('geomagnetic solar','grid','导航链路间歇失效，地平线上出现极光','aurora',[26,0,4000,63,0])
register('airburst','watch','空爆闪光与延迟冲击','meteor',[87,0,143,42,7])
register('asteroid debris','watch','地平线上有飞掠光迹，跟踪窗口受限','streak',[65,0,1800,48,0])
register('pyroclastic','rescue','热灰云沿坡扩散，视线与体力受影响','ashfall',[82,6,119,36,21])
register('gas','rescue','区域管制，室外暴露会损失体力','plume',[26,.86,32,62,3])
register('rupture liquefaction subsea','works','地面开裂、松动，车辆转向与通过性下降','earthquake',[11,0,150,39,0])
register('subsidence','works','地表产生局部沉陷，车辆可能受阻','sinkhole',[15,0,12,60,0])
register('acid','watch','污染性降水出现，视程和地面附着力下降','cloudburst',[44,.66,510,68,7],true)
register('spill','harbor','污染带随时间扩展，车辆和船只受到影响','spill',[22,.37,59,70,3])
register('pests locust','watch','虫群掠过，影响近地视野','swarm',[35,2,88,55,8])
register('blackout','grid','街区照明中断，部分商店暂停结账','power',[16,0,530,63,0])
register('radio outage','grid','导航服务间歇中断，修复后恢复','power',[16,0,1100,69,0],true)
register('rubble collapse bridge closure','works','局部路段有障碍物，接近时减速绕行','rubble',[24,0,14,70,0],true)
register('aircrash shipwreck rail crash','rescue','事故区域封控，现场设置搜救点','rescue',[27,0,38,67,0],true)
register('flotsam','harbor','漂浮物影响近海航行','flotsam',[19,.32,100,57,4])
register('erosion ecology crops livestock wildlife','watch','区域监测点发出求援，调派巡查人员','station',null,true)
register('medical','medics','医疗站需要支援，调度人员并交接物资','medical',null,true)
register('exclusion cleanup','works','区域管制，调度工程处置，现场交通减速','closure',null,true)
register('recall drinking supply','supply','物资周转受阻，部分商品暂停供应','supply',null,true)
register('records','grid','线上服务暂时中断，请求恢复保障','power',null,true)
register('aid crowd','rescue','人群疏散，设置临时援助站','aid',null,true)
export const oceanTypes=new Set(['typhoon','hurricane','surge','tsunami','rogue','waterspout','seaice','flotsam','subsea','marineheat','algae','shipwreck'])
export function initScenario(h,level,opts={}){
 const r=response.get(h.effect)
 const {visual,template}=r
 const effect=h.effect
 // Slow-moving social and environmental cases are timed aid operations.
 return {id:visual,source:h,key:h.key,effect,level,quality:1,service:r.service,system:r.system,template:template||profiles[visual]||[21,0,162,63,0],
   southern:!!opts.southern,dispatch:0,aid:0,team:null,full:!!opts.full,serial:opts.serial||0}
}
export const previewCases=[...new Map(hazards.map(h=>[response.get(h.effect).visual,h])).values()]
// Select terrain from the surface, never from the aircraft's altitude.
// Draw uncommon scenarios by family so the large medical list does not
// dominate gameplay. These are gameplay weights, not real probabilities.
const alpine=new Set(['avalanche','rockfall','landslide','mudslide','thaw','blizzard','snow'])
const maritime=new Set(['fog','squall','wind','storm','downburst','solar','lightning','geomagnetic','meteor','airburst','spill','radio','cyclone','debris','hail','asteroid'])
const cockpit=new Set(['fog','wind','squall','downburst','lightning','cloudburst','hail','solar','geomagnetic','radio','ashfall','airburst','asteroid','debris'])
export function localScenario(w,ground,random=Math.random){
 const height=ground(w.x,w.z),sea=height< -8,hill=height>1950,air=w.y-Math.max(-10,height)>350
 const common=air?['wind','squall','downburst','lightning','hail','radio','ashfall']:
   sea?['waterspout','hurricane','rogue','surge','typhoon','tsunami','lightning','squall']:
   hill?['avalanche','blizzard','hail','rockfall','earthquake','landslide','frost','cold']:
   ['fog','cloudburst','fire','wind','tornado','earthquake','blackout','heat','hail','crash','squall','wildfire']
 const pick=list=>list[Math.floor(random()*list.length)]
 if(random()<.7)return pick(common)
 const groups=new Map()
 for(const h of hazards){
   const ok=air?cockpit.has(h.effect):sea?oceanTypes.has(h.effect)||maritime.has(h.effect):
     !oceanTypes.has(h.effect)&&(hill||!alpine.has(h.effect))
   if(!ok||h.effect==='volcano'&&(w.highland||Math.hypot(w.x-vent.x,w.z-vent.z)>365))continue
   if(!groups.has(h.family))groups.set(h.family,[])
   groups.get(h.family).push(h.key)
 }
 return pick(pick([...groups.values()]))
}
