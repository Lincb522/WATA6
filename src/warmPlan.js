import {warmScenes} from './warmScenes.js'
import {lookScenes} from './warmLooks.js'

// Scene checkpoints refer to indices. A change in any ordered part of the
// itinerary must invalidate checkpoints even when its length stays the same.
export function warmPlan(worldScenes){
 const classic=warmScenes(),islands=worldScenes?.()||[],looks=lookScenes()
 const panels=[]
 if(islands.length){
   // Separate WebGL surfaces use the same renderers on first use. One view
   // per distinct wardrobe variant, both actors and every custody shot.
   panels.push({aux:'figure',label:'奶蛙原型手办',group:'手机收藏'})
   const parts=new Set()
   for(const {female,outfit,label} of looks){
     const key=[female,JSON.stringify(outfit)].join('/')
     if(parts.has(key))continue
     parts.add(key)
     panels.push({aux:'closet',group:'衣柜展台',label,female,outfit})
   }
   const beats=[[1.56,'举手'],[3.99,'上铐'],[5.68,'警车'],[8.4,'进警局'],[11.5,'登记'],[14.45,'拍照'],[15.6,'结算']]
   for(const female of [false,true])for(const [t,name] of beats){
     panels.push({aux:'custody',group:'海湾警局',label:(female?'女':'男')+'主角 · '+name,t,female})
   }
 }
 const all=[...classic,...islands,...looks,...panels]
 let layout=2166136261
 for(const p of all){
   const tag=[p.region,p.id,p.part,p.mode,p.action,p.group,p.label,p.weather,p.t,p.elapsed,p.art,p.seat,p.pan,p.tilt,p.aux,p.female,p.survey,p.landing,JSON.stringify(p.outfit)].join('|')
   for(let i=0;i<tag.length;i++)layout=Math.imul(layout^tag.charCodeAt(i),16777619)
 }
 return {all,revision:(layout>>>0).toString(36),classic:classic.length,islands:islands.length,looks:looks.length,panels:panels.length}
}
