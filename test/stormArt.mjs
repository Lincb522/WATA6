import assert from 'node:assert/strict'
import * as T from 'three'
import {stormArt} from '../src/stormArt.js'
import {evolve,hazardWater,locate,stormIds,seaLevel} from '../src/hazardMath.js'

const sea=new Set(['tsunami','surge','rogue','waterspout'])
const camera=new T.PerspectiveCamera(52,16/9,.05,1800)
for(const quality of [.21,1]){
 const scene=new T.Scene()
 scene.fog=new T.FogExp2(0x7198bb,.0011)
 const art=stormArt(scene)
 const root=scene.getObjectByName('Dynamic weather and flooding')
 let count=0
 for(const id of stormIds){
   const w={x:-210,z:65,a:.19,y:sea.has(id)?seaLevel:46}
   const y0=sea.has(id)?-13:46
   const e=locate({id,level:5,quality},w,w.a,(x,z)=>y0+.23*Math.sin(.18*x+.29*z))
   const base=scene.fog.clone()
   // All weather geometry must stay in the same coordinate frame as the
   // moving storm. Anchor the camera off centre and on a sloping coast.
   camera.position.set(w.x-8,w.y+3,w.z-.7)
   camera.lookAt(e.startX,w.y+1,e.startZ)
   camera.updateMatrixWorld(true)
   for(const phase of [.13,.51,.947]){
     evolve(e,w,e.duration*phase)
     art.update(e,camera)
     let vertices=0
     root.traverseVisible(mesh=>{
       if(!mesh.isMesh)return
       for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite),id+' geometry')
       const p=mesh.geometry.attributes.position
       vertices+=p.count
       if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),id+' transforms')
       if(mesh.name==='Weather · moving flood surface'){
         // Small optical ripples are layered over the physical water height.
         for(let i=0;i<p.count;i+=59){
           const y=hazardWater(e,p.getX(i),p.getZ(i))
           assert(Math.abs(p.getY(i)-y)<1,id+' water height')
         }
       }
     })
     assert(vertices>0,id+' has no visible layers at phase '+phase)
   }
   evolve(e,w,e.duration);art.update(e,camera)
   assert(!root.visible,id+' retained when over')
   assert.equal(scene.fog.density,base.density,id+' lingering fog')
   assert(scene.fog.color.equals(base.color),id+' lingering tint')
   count++
 }
 // End-of-warmup and actual gameplay both release this root.
 art.dispose()
 assert(!root.parent)
 console.log('PASS',count,'weather effects · density',quality,'· alignment, finite buffers, decay and release')
}
