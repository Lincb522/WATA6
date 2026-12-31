import {handheld} from './handheld.js'

// Texture.dispose / BufferGeometry.dispose release Three's GL binding, not
// the source data. The next draw of that object uploads it transparently.
// Keep render targets, material programs and the shader library untouched.
export function trackResidency(scene){
 if(!handheld||scene.renderer.backend?.device)return
 const renderer=scene.renderer,seen=new Map()
 let batch=0,frames=0
 function dropped({target}){
   target.removeEventListener('dispose',dropped)
   seen.delete(target)
 }
 function use(resource){
   if(!seen.has(resource))resource.addEventListener('dispose',dropped)
   seen.set(resource,batch)
 }
 // Back pressure for mobile WebGL. Never spin or wait on the main thread
 // when a new camera angle makes two consecutive frames expensive.
 const gl=renderer.getContext()
 const fences=[]
 let sync=typeof gl.fenceSync==='function'
 function available(){
   if(!sync)return true
   while(fences.length){
     const s=fences[0]
     const status=gl.clientWaitSync(s,0,0)
     if(status===gl.TIMEOUT_EXPIRED)return fences.length<2
     gl.deleteSync(fences.shift())
     if(status===gl.WAIT_FAILED)sync=false
   }
   return true
 }
 const attach=()=>{
   renderer.info.trackUpload=use
   fences.length=0
 }
 attach()
 renderer.domElement.addEventListener('webglcontextrestored',attach)
 function trim(reset=false){
   for(const [obj,at] of seen)if(reset||at<batch-1)obj.dispose()
   batch++
 }
 scene.residency={
   trim,available,
   frame(){
     if(sync&&!gl.isContextLost()){
       const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
       if(fence)fences.push(fence)
       else sync=false
     }
     if(++frames%60===0)trim()
   }
 }
}

// Warm-up frames use the same render path as gameplay. Only the active zone
// is kept resident. The shader checkpoint and vehicle LRU are independent.
export function keepRegions(scene,region,extra){
 const keep=new Set([region])
 if(extra)keep.add(extra)
 const removed=scene.evictRegions?.(keep)||[]
 scene.residency?.trim()
 return removed
}
