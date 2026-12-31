// Completion belongs to a specific bundle, adapter and pipeline layout.
// Keep measured timings independent of the display size and current preset.
import {handheld,ios} from './handheld.js'
const cacheKey='tailwind.warm.v2'
export const buildId=globalThis.__TAILWIND_BUILD__||'dev-13.3'
function read(){
 try{
   const data=JSON.parse(localStorage.getItem(cacheKey))
   if(data?.build===buildId&&Array.isArray(data.entries))return data.entries.filter(e=>typeof e?.id==='string')
 }catch{}
 return []
}
function find(id){return read().find(e=>e.id===id)}
function write(id,values){
 try{
   const entries=[{id,...values},...read().filter(e=>e.id!==id)].slice(0,16)
   localStorage.setItem(cacheKey,JSON.stringify({build:buildId,entries}))
   return true
 }catch{return false}
}
export function clearPreheat(){
 try{localStorage.removeItem(cacheKey);return true}catch{return false}
}
export function forRenderer(scene){
 const device=scene.renderer.backend?.device
 const gl=device?null:scene.renderer.getContext()
 const info=device?.adapterInfo
 const maxTexture=device?device.limits.maxTextureDimension2D:gl.getParameter(gl.MAX_TEXTURE_SIZE)
 const identity=device?[info?.vendor,info?.architecture,info?.device,info?.description,
   device.limits.maxBufferSize,device.limits.maxBindGroups]:
   [gl.getParameter(gl.RENDERER),gl.getParameter(gl.VERSION),gl.getParameter(gl.MAX_SAMPLES),
    gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),!!gl.getExtension('EXT_color_buffer_float')]
 const env={cores:navigator.hardwareConcurrency,ram:navigator.deviceMemory,
   touch:handheld,ios,maxTexture}
 return profileCache(JSON.stringify([navigator.userAgent,scene.backend,identity,env]),env,!!device)
}

export function profileCache(device,env,native){
 const tune='device/'+device
 return {
   env,
   timings(){
     const t=find(tune)?.ms
     if(Array.isArray(t)&&t.length===2&&t.every(x=>Number.isFinite(x)&&x>0&&x<30000))return t
   },
   saveTimings:ms=>write(tune,{ms}),
   profile(gfx,samples,total,revision=""){
     const aa=native&&samples?4:samples
     const id=JSON.stringify([device,aa,gfx.shadows,!!gfx.rt,!!gfx.road,!!gfx.rain,!!gfx.particles,!!gfx.stock,!!gfx.sunContacts,total,revision])
     function load(){
       const row=find(id)
       const bits=row?.bits
       if(typeof bits!=='string'||bits.length!==total||/[^01]/.test(bits))return new Set()
       return new Set(Array.from(bits,(bit,i)=>bit==='1'?i:null).filter(i=>i!=null))
     }
     function save(complete){
       // A cancelled manual rerun or another open tab cannot erase good work.
       const already=load()
       const bits=Array.from({length:total},(_,i)=>complete.has(i)||already.has(i)?'1':'0').join('')
       return write(id,{bits})
     }
     return {id,load,save}
   }
 }
}
