import {strict as assert} from 'node:assert'
import * as T from 'three'
import {responseArt} from '../src/responseArt.js'
import {locate,evolve} from '../src/hazardMath.js'
import {initScenario,previewCases} from '../src/world/hazardResponse.js'
const s=new T.Scene(),c=new T.PerspectiveCamera(63,1.54,.08,1400),m=responseArt(s)
const w={x:423,y:3,z:521,a:.8},ids=new Set('wind heat frost seaice algae aurora streak plume spill swarm power rubble rescue flotsam station medical closure supply aid'.split(' '))
c.position.set(418,8,511);c.lookAt(432,7,528)
for(const h of previewCases){
 const e=initScenario(h,4),id=e.id
 if(!ids.has(id))continue
 ids.delete(id)
 locate(e,w,w.a,()=>3)
 let total=0
 for(const u of [.016,.104,.316,.671,.83,1,.141]){
   evolve(e,w,u*e.duration);m.update(e,c)
   const root=s.children[0];assert(root.visible,id)
   for(const child of root.children){
     if(!child.visible)continue
     assert(child.isMesh)
     if(child.isInstancedMesh){
       assert(child.instanceMatrix.array.every(Number.isFinite),id)
       assert(child.instanceColor.array.every(Number.isFinite),id)
       total+=child.count
     }else{
       for(const attr of Object.values(child.geometry.attributes))assert(attr.array.every(Number.isFinite),id)
       total++
     }
   }
 }
 assert(total>0,id);console.log(id, total)
 m.clear();assert(!s.children[0].visible)
}
assert.equal(ids.size,0)
m.dispose();assert.equal(s.children.length,0)
console.log('PASS · 19 responses')
