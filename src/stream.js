import {materialQueue} from './materialQueue.js'
// Stage detached geometry in the renderer's normal vertex/index stores.
// Jobs hold only keys; an evicted model cannot be kept alive or re-uploaded.
export function uploads(scene,graphics,prime){
 const programs=prime?materialQueue(scene):null
 const {renderer:r}=scene
 const sent=new WeakSet(),textures=new WeakSet(),pending=new WeakMap(),ready=new WeakSet()
 const stats={geometry:0,textures:0,programs:0}
 function* walk(root,coast,reflections){
   const stack=[root]
   while(stack.length){
     const o=stack.pop()
     for(const child of o.children)stack.push(child)
     const g=o.geometry
     if(!g||o.isSprite)continue
     if(!sent.has(g)&&r.stageGeometry&&!g.isInstancedBufferGeometry&&!o.isInstancedMesh){
       const attrs=Object.values(g.attributes)
       if(attrs.every(a=>a.array&&a.usage===35044&&!a.isInterleavedBufferAttribute&&!a.isStorageBufferAttribute)){
         r.stageGeometry(g)
         sent.add(g);stats.geometry++
         yield
       }
     }
     if(!o.material)continue
     for(const m of Array.isArray(o.material)?o.material:[o.material]){
       for(const map of [m.map,m.normalMap,m.bumpMap,m.roughnessMap,m.alphaMap,m.metalnessMap]){
         if(!map||textures.has(map)||map.isRenderTargetTexture||map.isVideoTexture||!map.image||map.isCubeTexture)continue
         if(map.generateMipmaps&&!map.isCanvasTexture&&map.anisotropy!==graphics.texture){
           map.anisotropy=graphics.texture;map.needsUpdate=true
         }
         r.initTexture(map);textures.add(map);stats.textures++
         yield
       }
     }
     if(programs?.compile(o,coast,reflections))stats.programs++
     yield
   }
 }
 function step(kind,id,ms){
   const stop=performance.now()+ms
   const coast=kind==='world'?id==='bay':id==='bike'
   const roots=kind==='world'?scene.prepareRegion.peek(id):scene.peek(kind,id)
   if(kind==='world'&&id==='bay')roots.unshift(...scene.coastal)
   if(kind==='world'&&id==='reef')roots.unshift(...scene.ocean)
   for(const root of roots){
     if(!root||ready.has(root))continue
     let it=pending.get(root)
     if(!it){it=walk(root,coast,kind==='world'&&(coast||id==='reef'||id==='deck')&&!scene.ocean.includes(root));pending.set(root,it)}
     do{
       if(it.next().done){ready.add(root);pending.delete(root);break}
     }while(performance.now()<stop)
     if(performance.now()>=stop)return false
   }
   return true
 }
 return {step,stats,links:()=>programs?.link()||0}
}
