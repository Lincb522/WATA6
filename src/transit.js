import {fleet,manifest} from './routes.js'
import {uploads} from './stream.js'
import {handheld} from './handheld.js'
import {keepRegions} from './residency.js'

// One queue, shared by idle browsing, keyboard, touch and automatic relay legs.
// A higher priority moves existing work, never duplicates the object being built.
export function transit(scene,gfx,budget,canvas,busy){
 const queue=new Map(),worlds=new Set()
 let gpu,zone
 function invalidate(){
   if(!handheld)return
   worlds.clear();queue.clear();demand=null;zone=null
 }
 const groups={bay:['bike']}
 for(const [id,r] of manifest)(groups[r]??=[]).push(id)
 const region=id=>id==='bike'?'bay':fleet[id]?.region||'bay'
 let scheduled=false,paused=false,stamp=0,nextReport=0,errors=0
 // The graphics process can still be presenting the first frame while the
 // main thread restores landscape data. Yield between chunks for both input
 // and animation. A new selection replaces any outstanding urgent request.
 const urgent=new MessageChannel()
 let firstUntil=0,demand,posted=false
 const early=['reef','alps','orbit','moon','bay']
 const post=()=>{if(!posted){posted=true;urgent.port2.postMessage(0)}}
 urgent.port1.onmessage=()=>{
   posted=false
   if(document.hidden||busy())return
   const current=demand||(performance.now()<firstUntil&&early.find(id=>!worlds.has(id)))
   if(!current)return
   try{
     if(scene.prepareRegion(current,budget.low?2.4:4)){
       worlds.add(current);queue.delete('world/'+current)
       enqueue('upload-world',current,demand?9:3)
       if(demand===current)demand=null
     }
   }catch(e){errors++;console.warn('后台地形准备失败',current,e);return}
   if(demand||performance.now()<firstUntil)post()
 }
 function schedule(){
   if(!gpu||!queue.size||scheduled||document.hidden)return
   scheduled=true
   if(globalThis.requestIdleCallback)requestIdleCallback(run,{timeout:21})
   else requestAnimationFrame(()=>setTimeout(()=>run(),0))
 }
 function enqueue(kind,id,priority){
   if(!id)return
   const name=kind+'/'+id,prev=queue.get(name)
   if(kind==='world'&&worlds.has(id))return
   if(!prev||priority>prev.priority)queue.set(name,{kind,id,priority,stamp:++stamp})
   schedule()
 }
 function next(){
   let best
   for(const job of queue.values()){
     if(!best||job.priority>best.priority||job.priority===best.priority&&job.priority>=7&&job.stamp>best.stamp)best=job
   }
   return best
 }
 function step(job,ms){
   const {kind,id,priority}=job
   if(kind==='link')return !gpu.links()
   if(kind.startsWith('upload-')){
     const finished=gpu.step(kind.slice(7),id,ms)
     if(gpu.links())enqueue('link','gl',.2)
     return finished
   }
   if(kind==='world'){
     if(!scene.prepareRegion(id,ms))return false
     worlds.add(id)
   }else if(kind==='craft')scene.prepareCraft(id)
   else if(kind==='seat')scene.prepareSeat(id)
   else if(kind==='outfit')scene.prepareOutfit(id)
   enqueue('upload-'+kind,id,priority-.4)
   return true
 }
 function report(){
   const {vehicles,seats,outfits}=scene.cacheStats()
   Object.assign(canvas.dataset,{resident:vehicles.count+'/'+seats.count+'/'+outfits.count,
     preparedRegions:worlds.size,streamErrors:errors,uploaded:gpu.stats.geometry+'/'+gpu.stats.textures,
     stagedPrograms:gpu.stats.programs,pending:queue.size})
   nextReport=performance.now()+420
 }
 function run(deadline){
   scheduled=false
   if(document.hidden)return
   if(busy()){if(!paused){paused=true;setTimeout(()=>{paused=false;schedule()},180)}return}
   const room=deadline?.timeRemaining()??3
   if(room<.5&&!deadline?.didTimeout)return setTimeout(schedule,3)
   const ms=Math.min(Math.max(deadline?.didTimeout?3.1:1.3,room-.55),budget.low?2.5:4.6)
   const end=performance.now()+ms
   do{
     const job=next()
     if(!job)break
     const name=job.kind+'/'+job.id
     try{
       if(!step(job,Math.max(.5,end-performance.now())))break
     }catch(e){
       errors++
       console.warn('后台资源准备失败',name,e)
     }
     queue.delete(name)
   }while(performance.now()<end&&!navigator.scheduling?.isInputPending?.())
   if(!queue.size||performance.now()>nextReport)report()
   schedule()
 }
 function world(r,p){enqueue('world',r,p)}
 function vehicle(id,p,seat=false){
   if(id!=='bike'&&!fleet[id])return
   if(id!=='bike'){
     enqueue('craft',id,p)
     enqueue('outfit',id,p-.1)
   }
   if(seat)enqueue('seat',id,p-.2)
 }
 function hint(id,view=false){
   const r=region(id)
   if(!handheld||view)world(r,10)
   vehicle(id,9,true)
   if(id==='sub')world('sub',8)
   if(id==='carrier'||id==='j35'||id==='f35'){
     world('deck',8)
     for(const key of ['carrier','j35','f35'])if(key!==id)vehicle(key,5)
   }
   if(r==='alps')world('runway',6)
   if(r==='orbit')world('recovery/'+id,5)
   if(id==='shuttle'||id==='rocket'||id==='starship')world('launch',7)
   if(view&&!handheld){
     const list=groups[r],i=list.indexOf(id)
     for(const offset of [-1,1,2])vehicle(list[(i+offset+list.length)%list.length],4)
   }
 }
 function seed(){
   const [done,total]=canvas.dataset.preheated?.split('/')||[]
   gpu=uploads(scene,gfx,!total||canvas.dataset.preparedNow!==total)
   schedule()
   // Cold preheats have already drawn the entire fleet. A reopened page
   // restores geometry and material bindings without drawing more views.
   if(!handheld&&gfx.preload&&+canvas.dataset.reused>0&&done===total){
     firstUntil=performance.now()+(budget.low?320:580)
     post()
     for(const key of ['bay','reef','alps','orbit','moon','sub','deck','runway','launch'])world(key,3)
     for(const ids of Object.values(groups))vehicle(ids[0],2,true)
     if(budget.cabins>manifest.length)for(const [id] of manifest)vehicle(id,1,true)
   }
   if(!handheld)hint('chopper',true)
   report()
 }
 // If a selection arrives before a large landscape is ready, finish it in
 // bounded slices. Keep the current canvas intact and simulation time stopped
 // until the selected view can be drawn at the current display settings.
 function ready(d){
   if(handheld){
     const area=d?.world?'world':d?.region||'bay'
     const key=area+(d?.id==='sub'?'/sub':'')
     if(zone!==key){
       const obsolete=keepRegions(scene,area,d?.id==='sub'?'sub':null)
       for(const id of obsolete){
         worlds.delete(id);queue.delete('world/'+id);queue.delete('upload-world/'+id)
       }
       zone=key
     }
     if(d?.world&&d.id!=='sub'){demand=null;return true}
   }
   if(!d){demand=null;return true}
   const r=d.deck?'deck':d.launch&&d.launch.height<2800?'launch':d.runway?'runway':
     d.id==='sub'&&d.depth>.4?'sub':d.region
   if(worlds.has(r)){demand=null;return true}
   world(r,12)
   const ok=scene.prepareRegion(r,budget.low?2.5:4)
   if(ok){
     demand=null
     worlds.add(r);queue.delete('world/'+r);enqueue('upload-world',r,5)
   }else{demand=r;post()}
   return ok
 }
 document.addEventListener('visibilitychange',schedule)
 return {seed,ready,hint,world,invalidate}
}
