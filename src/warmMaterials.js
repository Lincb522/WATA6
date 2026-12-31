import {materialQueue} from './materialQueue.js'

// A distant building, a dormant emitter or the reverse side of a vehicle
// might never survive frustum culling. Compile those layouts as well. Resolve
// objects after each lazy mount and before any garage eviction can happen.
export function warmMaterials(stage){
 const queue=materialQueue(stage),visited=new Set(),seen=[new WeakSet(),new WeakSet()]
 function scan(root,mirrored){
   if(!root)return
   const done=seen[+mirrored],objects=[]
   root.traverse(o=>{
     if(!o.geometry||!o.material||done.has(o))return
     done.add(o)
     objects.push(o)
   })
   for(const o of objects)queue.compile(o,false,mirrored)
 }
 function collect(p){
   const mirrored=['bay','reef'].includes(p.region)||p.mode==='deck'||p.mode==='world'||p.mode==='look'
   // The scene now contains the active environment, its lights and effects.
   // Revisit when a different code path can lazily attach new scenery.
   const family=[p.region,p.mode,p.art,p.foot||false,p.action].join('/')
   if(!visited.has(family)){
     visited.add(family)
     scan(stage.scene,mirrored)
   }
   if(p.id!=='bike')for(const o of stage.peek('craft',p.id))scan(o,mirrored)
   if(p.seat)for(const o of stage.peek('seat',p.id))scan(o,false)
   if(p.mode==='look')for(const o of stage.peek('outfit',p.id))scan(o,true)
 }
 return {collect,finish:queue.finish,get count(){return queue.count}}
}
