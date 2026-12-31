// Each hidden preview owns a WebGL renderer separate from the game.
// Shrinking its drawing buffer alone still leaves the whole model and its
// programs resident. Release the private objects before dropping the canvas.
export function retirePreview(renderer,scene){
 const items=new Set()
 renderer.setDrawingBufferSize(1,1,1)
 scene.traverse(o=>{
   if(o.isInstancedMesh)items.add(o)
   if(o.skeleton)items.add(o.skeleton)
   if(o.geometry&&!o.isSprite)items.add(o.geometry)
   if(!o.material)return
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
     items.add(m)
     for(const key of ['map','normalMap','roughnessMap','alphaMap','bumpMap','emissiveMap','metalnessMap']){
       const map=m[key]
       if(map?.isTexture&&!map.isRenderTargetTexture)items.add(map)
     }
   }
 })
 for(const item of items)item.dispose()
 scene.clear()
 renderer.dispose()
}
