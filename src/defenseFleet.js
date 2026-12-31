import {militaryAir} from './defenseAir.js'
import {militaryNavy} from './defenseNavy.js'
import {militaryTracks} from './defenseTracks.js'
import {militaryWheels} from './defenseWheels.js'

// Showroom, live driving and shader preflight always use the same factory.
export function militaryCraft(u){
 const build=u.region==='reef'?militaryNavy:u.region==='alps'?militaryAir:u.variant>4?militaryTracks:militaryWheels
 const kit=build(u)
 const ownDispose=kit.dispose?.bind(kit)
 kit.group.userData.military=u.name+' / '+u.number
 kit.dispose=ownDispose||(()=>{
   const geometry=new Set(),mat=new Set()
   kit.group.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)mat.add(o.material)})
   for(const g of geometry)g.dispose()
   for(const m of mat){
     if(m.map?.isCanvasTexture)m.map.dispose()
     m.dispose?.()
   }
 })
 return kit
}
