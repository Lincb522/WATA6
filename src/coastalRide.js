import * as T from 'three'
import {buildSteps} from './regionPrep.js'
import {createCoast,coastData} from './coast.js'
import {createIsles} from './isles.js'
import {createBeacon} from './beacon.js'
import {createRoad} from './road.js'
import {createWhale} from './breach.js'
import {createBike} from './bike.js'
import {life} from './life.js'
import {riviera} from './riviera.js'
import {survey} from './mirror.js'
import {horizonMap} from './air.js'

// The town and rocky islets have static normals and linear RGB, including
// highlights above 1.0. Keep all positions, index buffers and triangles intact.
function pack(root){
 const seen=new Set()
 root.traverse(({geometry:g})=>{
   if(!g||seen.has(g))return
   seen.add(g)
   for(const key of ['color','normal']){
     const a=g.getAttribute(key)
     if(!a||a.isInterleavedBufferAttribute||a.usage!==T.StaticDrawUsage||!(a.array instanceof Float32Array))continue
     const v=a.array
     if(key==='normal'){
       const data=new Int16Array(v.length)
       for(let i=0;i<v.length;i++)data[i]=Math.round(Math.max(-1,Math.min(1,v[i]))*32767)
       g.setAttribute(key,new T.BufferAttribute(data,a.itemSize,true))
     }else{
       const data=new T.Float16BufferAttribute(v.length,a.itemSize)
       for(let i=0;i<v.length;i++)data.array[i]=T.DataUtils.toHalfFloat(v[i])
       g.setAttribute(key,data)
     }
   }
 })
}

// On handsets the classic bay lives independently of the open-world islands.
// Its contact shadows use a separate mount so rebuilding never leaves meshes
// on the persistent player. The fixed hero slots stay in their original order.
export function coastalRide(scene,renderer,sunDir,bikeSlot){
 let maps=coastData.maps
 const build=buildSteps(function*(){
   const root=new T.Group(),bike=createBike()
   root.name='Classic bay'
   root.userData={...scene.userData};root.fog=scene.fog
   const land=createCoast(root)
   pack(land)
   yield
   pack(createIsles(root))
   yield
   const beacon=createBeacon(root)
   // Offline fall-back for WebViews without streaming gzip and failed fetches.
   // Use an isolated scene so the live world's geometry cannot enter the bake.
   const bake=maps?null:new T.Scene()
   if(bake)bake.add(root)
   const chart=bake?survey(renderer,bake):null
   yield
   const road=createRoad(root,bikeSlot.parent,bike.group)
   const asphalt=root.getObjectByName('Asphalt'),fauna=life(root)
   if(bake){
     maps={chart,terrain:horizonMap(renderer,bake,sunDir,bike.group)}
     root.removeFromParent()
   }
   yield
   const whale=createWhale(root),harbor=riviera(root)
   return {root,bike,land,asphalt,beacon,road,fauna,whale,harbor}
 })
 if(!maps)build.take()
 return {
   ...maps,
   select(active){
     const kit=active?build.take():build.peek()
     if(!kit)return
     if(active){
       if(!kit.root.parent)scene.add(kit.root)
       if(!kit.bike.group.parent)bikeSlot.add(kit.bike.group)
     }else{
       kit.root.removeFromParent()
       kit.bike.group.removeFromParent()
     }
     return kit
   },
   prepare:key=>key!=='bay'||build.step(),
   peek:key=>key==='bay'&&build.ready?[build.peek().root,build.peek().bike.group]:[],
   evict(keep,trees){
     if(keep.has('bay'))return
     const kit=build.peek()
     if(kit){
       trees.add(kit.root);trees.add(kit.bike.group)
       // These uniforms live outside Three's normal map/normalMap slots.
       kit.root.traverse(o=>{
         const d=o.material?.userData
         d?.terrainField?.footprints?.dispose()
         d?.terrainSurface?.sheet?.value?.dispose()
       })
     }
     build.reset()
   }
 }
}
