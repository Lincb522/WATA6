import * as T from 'three'

// Use the same camera and target as the real passes so the native renderer
// can keep both its shader programs and its camera-specific bindings.
// No view is replayed and nothing is drawn to the canvas.
export function materialQueue(stage){
 const {renderer:r,camera,scene}=stage
 const native=stage.backend==='WebGPU',keys=new Set()
 const rigs=[new T.Scene(),new T.Scene()]
 const links=new Set(),pending=new Set()
 let failure
 function waitFor(job){
   const task=job.catch(e=>{failure=e;console.warn('材质准备失败',e)}).finally(()=>pending.delete(task))
   pending.add(task)
 }
 async function finish(){
   if(pending.size)await Promise.all(pending)
   if(failure)throw failure
   while(links.size){
     const before=links.size
     link()
     if(links.size===before){
       if(r.getContext().isContextLost())throw Error('WebGL context lost')
       await new Promise(resolve=>setTimeout(resolve,4))
     }
   }
 }
 // WebGL defers attribute/uniform reflection until first use. Resolve only
 // linked programs and keep polling out of the render loop.
 function link(){
   for(const entry of links){
     if(!entry.program){links.delete(entry);continue}
     if(!entry.isReady())continue
     links.delete(entry)
     entry.getUniforms();entry.getAttributes()
     break
   }
   return links.size
 }
 const properties=['map','alphaMap','roughnessMap','normalMap','bumpMap','metalnessMap','emissiveMap','aoMap','envMap']
 function compile(o,coast,reflections){
   const m=o.material
   if(!o.geometry||!m||Array.isArray(m)||!m.visible||o.isSprite||o.isBatchedMesh)return false
   const key=[coast,reflections,o.type,!!o.isInstancedMesh,!!o.instanceColor,!!o.isSkinnedMesh,o.receiveShadow,
     Object.entries(o.geometry.attributes).map(([k,a])=>k+a.itemSize+Number(a.normalized)+(a.offset||0)).join(),
     o.skeleton?.bones.length,m.type,m.side,m.fog,m.transparent,m.blending,m.depthWrite,
     !!m.clearcoat,!!m.transmission,!!m.emissiveMap,!!m.metalness,!!m.bumpScale,
     m.vertexColors,m.flatShading,m.alphaTest>0,m.polygonOffset,m.wireframe,m.premultipliedAlpha,
     properties.map(k=>Number(!!m[k])).join(''),
     m.isShaderMaterial||m.isNodeMaterial?m.id:m.customProgramCacheKey()].join('/')
   if(keys.has(key))return false
   keys.add(key)
   const sample=native?scene:rigs[Number(coast)]
   const children=sample.children,parts=o.children
   if(!native){sample.fog=scene.fog;sample.environment=scene.environment}
   const visible=o.visible,cull=o.frustumCulled,previous=r.getRenderTarget()
   const lights=stage.lights(coast),shadow=lights.find(l=>l.castShadow)?.shadow
   const enabled=shadow?.autoUpdate,refresh=shadow?.needsUpdate
   const states=lights.map(l=>l.visible)
   try{
     for(const l of lights)l.visible=true
     if(shadow){shadow.autoUpdate=false;shadow.needsUpdate=false}
     o.visible=true;o.frustumCulled=false
     // A shallow traversal for the compiler, without reparenting the object.
     sample.children=[...lights,o];o.children=[]
     r.setRenderTarget(stage.colorTarget())
     if(native){
       waitFor(r.compileAsync(sample,camera))
       if(reflections){
         r.setRenderTarget(stage.mirror.target)
         waitFor(r.compileAsync(sample,stage.mirror.camera))
       }
     }else{
       r.compile(sample,camera)
       const entry=r.properties.get(m).currentProgram
       if(entry)links.add(entry)
     }
   }finally{
     r.setRenderTarget(previous)
     sample.children=children;o.children=parts;o.visible=visible;o.frustumCulled=cull
     for(let i=0;i<lights.length;i++)lights[i].visible=states[i]
     if(shadow){shadow.autoUpdate=enabled;shadow.needsUpdate=refresh}
   }
   return true
 }
 return {compile,link,finish,get count(){return keys.size}}
}
