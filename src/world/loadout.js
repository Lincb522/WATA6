// The equipped slot, ammunition and dropped weapons are one save. The
// collection renderer holds the same drop records, but no scene nodes
// or physics handles enter storage.
const key='wata6.loadout.1'
const names=['bat','pistol','shotgun']
import {gunFor} from './armoryData.js'
const stock=[0,120,48]
const bounded=(n,limit)=>Number.isInteger(n)?Math.max(0,Math.min(n,limit)):0
const triple=a=>Array.isArray(a)&&a.length===3
export function createLoadout({legacyLoadout:legacy=true,isolated=false}={}){
 let old,storage
 if(!isolated)try{
   storage=globalThis.localStorage
   old=JSON.parse(storage?.getItem(key)||'null')
 }catch{}
 const valid=triple(old?.carried)&&triple(old.rounds)&&triple(old.reserve)&&old.carried.includes(true)
 const carried=valid?old.carried.map(n=>n===true):[true,true,legacy]
 const arms=carried.map((_,i)=>gunFor(i,valid&&old.variants?.[i]))
 const clip=arms.map(a=>a.clip||0)
 let issued=carried[2]||!!(valid&&(old.issued||Array.isArray(old.drops)&&old.drops.some(o=>o?.kind==='shotgun')))
 function equip(a,practice=false){
   const i=a.slot
   if(practice&&isolated){
     arms[i]=a;carried[i]=true;rounds[i]=a.clip||0;reserve[i]=stock[i]
     return
   }
   if(!carried[i]&&(i!==2||issued))return '请先拾回这个槽位丢下的武器'
   if(i===0){arms[i]=a;return}
   if(rounds[i]+reserve[i]>stock[i]+a.clip)return '弹匣容量较小，备弹空间不足'
   if(!carried[i]){carried[i]=true;issued=true;rounds[i]=Math.min(18,a.clip);reserve[i]+=18-rounds[i]}
   reserve[i]+=Math.max(0,rounds[i]-a.clip)
   rounds[i]=Math.min(a.clip,rounds[i])
   arms[i]=a
 }
 const rounds=valid?old.rounds.map((n,i)=>carried[i]?bounded(n,clip[i]):0):[0,12,legacy?6:0]
 const reserve=valid?old.reserve.map((n,i)=>bounded(n,stock[i])):[0,36,legacy?12:0]
 const selected=valid&&Number.isInteger(old.weapon)&&carried[old.weapon]?old.weapon:carried.indexOf(true)
 const drops=[],collected=new Map()
 if(valid&&Array.isArray(old.drops)){
   for(const o of old.drops.slice(-18)){
     const i=names.indexOf(o?.kind)
     if(i<0||![o.x,o.z,o.angle].every(Number.isFinite)||Math.max(Math.abs(o.x),Math.abs(o.z))>6200)continue
     const variant=gunFor(i,o.armKey),armKey=variant.key!==variant.id?variant.key:undefined
     drops.push({kind:o.kind,x:o.x,z:o.z,angle:o.angle,ammo:bounded(o.ammo,variant.clip||0),...(armKey?{armKey}:{})})
   }
 }
 if(valid&&Array.isArray(old.collected))for(const pair of old.collected.slice(0,70)){
   if(Array.isArray(pair)&&typeof pair[0]==='string'&&Number.isFinite(pair[1])&&pair[1]>Date.now())collected.set(pair[0],pair[1])
 }
 let queued=false,active=selected
 function save(){
   queued=false
   if(!storage)return
   try{
     storage.setItem(key,JSON.stringify({carried,rounds,reserve,issued:issued||carried[2]||drops.some(o=>o.kind==='shotgun'),variants:arms.map(a=>a.key),weapon:active,collected:[...collected],
       drops:drops.map(({kind,ammo,x,z,angle,armKey})=>({kind,ammo,x,z,angle,armKey}))}))
   }catch{storage=null}
 }
 function changed(weapon=active){
   if(carried[2])issued=true
   active=weapon
   if(queued||!storage)return
   // The ground pickup and inventory exchange complete synchronously
   // before this microtask writes the final transaction.
   queued=true;queueMicrotask(save)
 }
 if(!valid)save()
 return {arms,equip,carried,rounds,reserve,limit:stock,selected,drops,collected,changed}
}
