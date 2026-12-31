// The browser owns the driver binaries. Record the exact, generated WGSL /
// GLSL translation units from this renderer, including Three's material
// variants, shadow, reflection, texture conversion and post processing passes.
const database='wata6.shaderLibrary.v1'
const maxProfiles=4
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0))
async function digest(text){
 const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
}
function transaction(mode,action){
 return new Promise(resolve=>{
   let db,result,closed=false
   const finish=value=>{closed=true;db?.close();clearTimeout(timer);resolve(value)}
   const timer=setTimeout(()=>finish(null),4500)
   try{
     const req=indexedDB.open(database,1)
     req.onupgradeneeded=()=>req.result.createObjectStore('profiles').createIndex('stamp','stamp')
     req.onerror=req.onblocked=()=>finish(null)
     req.onsuccess=()=>{
       db=req.result
       if(closed){db.close();return}
       try{
         const tx=db.transaction('profiles',mode)
         tx.onabort=tx.onerror=()=>finish(null)
         tx.oncomplete=()=>finish(result??true)
         action(tx.objectStore('profiles'),value=>{result=value})
       }catch{finish(null)}
     }
   }catch{finish(null)}
 })
}
export const clearLibrary=()=>transaction('readwrite',store=>store.clear())
export function shaderLibrary(renderer) {
 const gpu=renderer.backend?.device
 const gl=gpu?null:renderer.getContext()
 const units=new Map(),kinds=new WeakMap(),pending=new Set()
 let active=true,failed=false,available=true,restored=0,checked=0
 function remember(kind,source,shader){
   const id=kind+'\n'+source
   if(units.has(id))return units.get(id)
   const item={kind,source,shader}
   units.set(id,item)
   if(gpu&&shader.getCompilationInfo){
     const task=shader.getCompilationInfo().then(report=>{
       const e=report.messages.find(m=>m.type==='error')
       if(e){failed=true;console.error('着色器编译失败',e.message)}
     }).catch(()=>{failed=true}).finally(()=>pending.delete(task))
     pending.add(task)
   }
   return item
 }
 // Instrument just this device. No global prototype patches or frame polling.
 try{
   if(gpu){
     const create=gpu.createShaderModule.bind(gpu)
     gpu.createShaderModule=descriptor=>{
       const cached=units.get('wgsl\n'+descriptor.code)
       if(cached&&!descriptor.compilationHints&&!descriptor.sourceMap)return cached.shader
       const module=create(descriptor)
       if(active)remember('wgsl',descriptor.code,module)
       return module
     }
   }else{
     const create=gl.createShader.bind(gl),submit=gl.shaderSource.bind(gl)
     gl.createShader=type=>{
       const shader=create(type)
       if(shader)kinds.set(shader,type)
       return shader
     }
     gl.shaderSource=(shader,source)=>{
       submit(shader,source)
       if(active&&kinds.has(shader))remember(kinds.get(shader),source,shader)
     }
     const previous=renderer.debug.onShaderError
     renderer.debug.onShaderError=(...args)=>{
       if(gl.isContextLost())return
       failed=true
       if(previous)previous(...args)
       else console.error('WebGL 着色器链接失败',gl.getProgramInfoLog(args[1]))
     }
   }
 }catch{available=false}
 async function verify(){
   if(pending.size)await Promise.all(pending)
   if(gl){
     if(gl.isContextLost())throw Error('WebGL context lost')
     let i=0
     for(const item of units.values()){
       if(i++<checked)continue
       // Three can release both stages immediately after linking. Its
       // onShaderError hook above checks the combined program in this case.
       if(gl.isShader(item.shader)&&!gl.getShaderParameter(item.shader,gl.COMPILE_STATUS)){
         failed=true
         console.error('着色器编译失败',gl.getShaderInfoLog(item.shader))
       }
     }
     checked=units.size
   }
   if(failed)throw Error('着色器检查失败')
 }
 async function save(profile,indices){
   await verify()
   if(!available||!units.size||!indices.size)return false
   try{
     const text=JSON.stringify([...units.values()].map(s=>[s.kind,s.source]))
     const completed=[...indices].sort((a,b)=>a-b)
     const checksum=await digest(JSON.stringify([profile,completed])+text)
     return !!await transaction('readwrite',store=>{
       store.put({text,completed,checksum,stamp:Date.now()},profile)
       let n=0
       const cursor=store.index('stamp').openKeyCursor(null,'prev')
       cursor.onsuccess=()=>{
         const row=cursor.result
         if(!row)return
         if(++n>maxProfiles)store.delete(row.primaryKey)
         row.continue()
       }
     })
   }catch{return false}
 }
 async function restore(profile,indices,notify,stop){
   if(!available||!indices.size)return new Set()
   let row
   try{
     row=await transaction('readonly',(store,done)=>{
       const req=store.get(profile)
       req.onsuccess=()=>done(req.result||false)
     })
     if(!row||typeof row.text!=='string'||row.text.length>48*1024*1024||!Array.isArray(row.completed))return new Set()
     if(await digest(JSON.stringify([profile,row.completed])+row.text)!==row.checksum)return new Set()
     const sources=JSON.parse(row.text)
     if(!Array.isArray(sources)||!sources.length||!sources.every(([k,s])=>
       (gpu?k==='wgsl':k===gl.VERTEX_SHADER||k===gl.FRAGMENT_SHADER)&&typeof s==='string'&&s.length>0))return new Set()
     const tmp=[]
     try{
       let last=performance.now()
       for(const [kind,source] of sources){
         if(stop())return new Set()
         if(!units.has(kind+'\n'+source)){
           if(gpu)gpu.createShaderModule({code:source})
           else{
             const shader=gl.createShader(kind)
             tmp.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader)
           }
         }
         restored++
         if(performance.now()-last>12){
           notify(restored,sources.length)
           await yieldTask()
           last=performance.now()
         }
       }
       notify(restored,sources.length)
       await verify()
       return new Set(row.completed.filter(i=>indices.has(i)))
     }finally{for(const shader of tmp)gl.deleteShader(shader)}
   }catch(e){console.warn('着色器记录不可用',e);return new Set()}
 }
 // WebGL objects die with the context. Recompile the recorded translation
 // units in small batches, retiring temporary handles immediately.
 async function rebind(){
   if(!gl)return
   let i=0
   checked=0
   for(const item of units.values()){
     const shader=gl.createShader(item.kind)
     if(!shader)throw Error('WebGL context lost')
     try{
       gl.shaderSource(shader,item.source);gl.compileShader(shader)
       if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('着色器恢复失败')
       item.shader=shader
     }finally{gl.deleteShader(shader)}
     if(++i%12===0)await yieldTask()
   }
   checked=units.size
 }
 return {verify,save,restore,rebind,get count(){return units.size},get restored(){return restored},
   get supported(){return available},record(value){active=value}}
}
