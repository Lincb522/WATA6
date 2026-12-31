import {strict as assert} from 'node:assert'
import * as T from 'three'
import {hazardArt} from '../src/hazardArt.js'
import {locate,evolve,profiles,groundIds} from '../src/hazardMath.js'
const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1.6,.08,1200)
const w={x:1240,z:-618,y:6.942,a:1.147}
camera.position.set(w.x-5*Math.cos(w.a),w.y+3,w.z-5*Math.sin(w.a));camera.lookAt(w.x+13*Math.cos(w.a),w.y+3,w.z+13*Math.sin(w.a))
const ground=(x,z)=>6.9+.019*(x-w.x)+.013*(z-w.z)+.85*Math.sin(x*.05)
const art=hazardArt(scene),root=scene.children[0]
assert(!root.visible)
for(const id of groundIds){
 const e=locate({id,level:5,quality:1},w,w.a,ground)
 const start=performance.now()
 let solids=0,atmosphere=0,surface=0
 for(const age of [0,.061,.177,.183,.221,.396,.628,.804,.923,1,.19]){
   evolve(e,w,e.duration*age)
   art.update(e,camera)
   assert(root.visible)
   assert(root.position.toArray().every(Number.isFinite))
   assert(root.children.length<=3)
   for(const m of root.children){
     if(!m.visible)continue
     if(m.isInstancedMesh){
       assert(m.count>0&&m.count<=m.instanceMatrix.count)
       assert(m.instanceMatrix.array.every(Number.isFinite))
       assert(m.instanceColor.array.every(Number.isFinite))
       solids=Math.max(solids,m.count)
     }else{
       const g=m.geometry
       assert(g.drawRange.count <= (g.index?.count??g.attributes.position.count))
       for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),id+' '+a.name)
       if(g.index)atmosphere=Math.max(atmosphere,g.drawRange.count/6)
       else surface=Math.max(surface,g.drawRange.count/3)
     }
   }
 }
 assert(atmosphere>0,id+' should emit a density field')
 console.log(id,solids,'stones',atmosphere,'particles',surface,'triangles')
 art.clear();assert(!root.visible)
}
art.dispose();assert.equal(scene.children.length,0)
console.log('PASS ·',groundIds.size,'hazards across phases, ground sampling, bounded buffers, cleanup')
