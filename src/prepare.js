import {handheld} from './handheld.js'
import {keepRegions} from './residency.js'
import {viewport} from './viewport.js';
import {warmPlan} from './warmPlan.js'
import {warmMaterials} from './warmMaterials.js'
import {temporaryContacts} from './contactsWorld.js'
import {departure,travelFrame,freeRoute} from './routes.js'
import {climate} from './climate.js'
import {controller,deviceBudget,displayLimit,median,recommend} from './adaptive.js'
import {gfx,presets,setAutoProfile} from './graphics.js'

const yieldFrame=()=>new Promise(requestAnimationFrame)
export const ceiling=budget=>displayLimit(budget,viewport.width,viewport.height,devicePixelRatio)
const pixel=new Uint8Array(4)
const present=async (scene,measure=false)=>{
 const queue=scene.renderer.backend?.device?.queue
 if(queue)await queue.onSubmittedWorkDone()
 else{
   const gl=scene.renderer.getContext()
   // A browser can defer finish() to its graphics process. Force a real
   // one-pixel readback only at calibration boundaries and the final batch.
   if(measure)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   else gl.finish()
 }
}

export async function calibrate(scene,notify,store){
 const budget=deviceBudget(store.env)
 scene.limitCabins(budget.cabins)
 // Time the same scene and effects at both pixel counts. Exclude cold pipeline
 // creation and allocation, submit several frames before waiting for the queue.
 const original={...gfx},restore=temporaryContacts()
 const cached=store.timings(),timings=cached||[]
 try{
   // Generate the first landscape in interruptible chunks as well.
   while(!scene.prepareRegion('mesa',16))await new Promise(resolve=>setTimeout(resolve,0))
   if(!cached)Object.assign(gfx,presets.auto,{msaa:0,shadows:1024})
   else setAutoProfile(controller(budget,recommend(...timings,budget.fps),ceiling(budget)).settings)
   const d=freeRoute(departure('chopper'))
   const draw=()=>{
     d.t+=1/60;d.travel+=d.speed/60
     const f=travelFrame(d,16/9,climate('clear',d.t),scene.craft(d.id))
     scene.show({...f,temporal:true})
   }
   if(cached){
     // Still validate the new GPU context. A failed adapter can fall back
     // before UI and vehicle controls have been attached.
     const scale=(gfx.resolution||1280)*gfx.scale/100/Math.max(viewport.width,viewport.height)
     const samples=gfx.msaa===2&&scale*scale*viewport.width*viewport.height>=5000000?0:gfx.msaa
     scene.size(480,270,samples);draw();await present(scene,true)
   }else for(const [width,height] of [[960,540],[1600,900]]){
     notify(width,height)
     await yieldFrame()
     scene.size(width,height,0);draw();draw();await present(scene,true)
     const samples=[]
     for(let i=0;i<3;i++){
       const t=performance.now()
       draw();draw()
       await present(scene,true)
       samples.push((performance.now()-t)/2)
       if(performance.now()-t>55)await yieldFrame()
     }
     timings.push(median(samples))
   }
   if(scene.flush)await scene.flush()
 }finally{Object.assign(gfx,original);restore()}
 const index=recommend(...timings,budget.fps)
 const adaptive=controller(budget,index,ceiling(budget))
 setAutoProfile(adaptive.settings)
 if(!cached)store.saveTimings(timings)
 return {adaptive,budget,timings,cached:!!cached}
}

// Use the live renderer and the chosen sample count, so the warm passes use
// the same shader programs as gameplay. Only the temporary render size changes.
export const plan=warmPlan
export async function prepare(scene,samples,notify,stop,{all=plan().all,completed=new Set(),checkpoint}={}){
 const female=scene.female,outfits=[scene.getOutfit(false),scene.getOutfit(true)]
 const total=all.length,restore=temporaryContacts(),base=completed.size
 const work=all.map((frame,i)=>({...frame,i})).filter(p=>!completed.has(p.i))
 let done=base,processed=0,failed=0,lastSaved=base
 const batches=[],materials=warmMaterials(scene)
 const capacity=scene.cacheStats?.().vehicles.capacity
 let zone='',lastTrim=0
 const zoneOf=f=>f.aux?'panels':f.mode==='world'||f.mode==='look'?'world':f.region
 const gl=scene.renderer.backend?.device?null:scene.renderer.getContext()
 const check=()=>{if(scene.contextGap||gl?.isContextLost())throw Error('WebGL context lost')}
 const report=async()=>{
   const batch=batches.shift()
   await batch.fence
   check()
   await materials.finish()
   for(const i of batch.good)completed.add(i)
   if(checkpoint&&completed.size<total&&(lastSaved===0||completed.size-lastSaved>=(handheld?48:90))){
     await checkpoint(completed)
     lastSaved=completed.size
   }
   notify(batch.status)
 }
 const summary=()=>({materials:materials.count,done,total,failed,reused:base,rendered:processed,interrupted:processed<work.length})
 try{
   if(handheld)scene.limitCabins(2)
   scene.world?.beginWarm?.()
   notify({group:'全量预热',label:'准备材质和几何体',...summary()})
   await yieldFrame()
   scene.size(handheld?256:480,handheld?144:270,samples)
   while(processed<work.length&&!stop()){
     check()
     if(handheld){
       const next=zoneOf(work[processed])
       if(next!==zone){
         while(batches.length)await report()
         if(zone&&checkpoint&&completed.size>lastSaved){
           await checkpoint(completed)
           lastSaved=completed.size
         }
         keepRegions(scene,next,next==='world'?'sub':null)
         zone=next
         await yieldFrame()
       }
       if(processed-lastTrim>=16){
         scene.residency?.trim()
         lastTrim=processed
       }
     }
     const t=performance.now(),first=processed,good=[]
     let frame
     do{
       check()
       frame=work[processed++]
       try{
         if(frame.aux)await scene.world.preparePanel(frame)
         else{
           const state=frame.frame(scene,16/9)
           scene.show({...state,temporal:true,still:false})
           materials.collect(frame)
         }
         good.push(frame.i);done++
       }catch(err){
         check()
         failed++
         console.error('场景预热失败',frame.group,frame.label,err)
       }
       // Avoid piling up GPU submissions or blocking the cancel button when
       // the first draw of a vehicle needs a new pipeline.
     }while(processed<work.length&&processed-first<(handheld?3:5)&&performance.now()-t<(handheld?16:34)&&work[processed].group===frame.group)
     // Keep at most two bounded submissions in flight. Progress follows
     // completed fences, not the number of models queued on the CPU.
     batches.push({good,fence:present(scene,processed===work.length),status:{group:frame.group,label:frame.label,...summary()}})
     if(batches.length>=2||!scene.flush)await report()
     if(performance.now()-t>=13||processed===work.length||work[processed].group!==frame.group)await yieldFrame()
   }
   while(batches.length)await report()
   if(scene.flush)await scene.flush()
   else if(scene.renderer.getContext().isContextLost())throw Error('WebGL context lost')
   return summary()
 }finally{
   restore()
   scene.world?.endWarm?.()
   if(handheld){
     keepRegions(scene,'world')
     scene.residency?.trim(true)
     scene.limitCabins(capacity)
   }
   scene.setOutfit(outfits[0],false);scene.setOutfit(outfits[1],true)
   scene.setFemale(female)
 }
}
