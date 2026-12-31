// PCM is independent of the audio device. Prepare it in parallel with the
// renderer, without opening an AudioContext or requesting playback access.
import {handheld} from './handheld.js';
const recipes=new Map(), clips=new Map(), queue=[];
const recent=new Map();
let recentBytes=0;
let worker,ready,finish,timeout,pending=0,idleOnly=false,idleHint;
const keyOf=(name,key)=>name+':'+key;

function store(recipe,key,pcm,ctx){
 const id=keyOf(recipe.name,key);
 if(clips.has(id))return clips.get(id);
 const bank={};
 for(const [name,data] of Object.entries(pcm)){
   if(typeof data==='number'){bank[name]=data;continue} // RNG continuation
   const buffer=ctx?ctx.createBuffer(1,data.length,recipe.rate):
     new AudioBuffer({numberOfChannels:1,length:data.length,sampleRate:recipe.rate});
   if(buffer.copyToChannel)buffer.copyToChannel(data,0);
   else buffer.getChannelData(0).set(data);
   bank[name]=buffer;
 }
 clips.set(id,bank);
 // A playing AudioBufferSource retains its own buffer. Eviction only drops
 // the spare copy from the cache, never a voice in a live crossfade.
 if(handheld&&recipe.keys){
   const bytes=Object.values(pcm).reduce((sum,b)=>sum+(b.byteLength||0),0);
   recent.set(id,bytes);recentBytes+=bytes;
   while(recentBytes>3*1024*1024&&recent.size>1){
     const first=recent.keys().next().value;
     recentBytes-=recent.get(first);recent.delete(first);clips.delete(first);
   }
 }
 return bank;
}

// Each recipe is self-contained, including constants. The same function
// runs in the offline renderer and if this browser blocks blob workers.
export function registerBank(name,rate,make,config,keys,priority){
 const recipe={name,rate,make,config,keys,priority};
 recipes.set(name,recipe);
 return (ctx,key='')=>{
   const id=keyOf(name,key),clip=clips.get(id);
   if(recent.has(id)){
     const bytes=recent.get(id);recent.delete(id);recent.set(id,bytes);
   }
   return clip??store(recipe,key,make(config,key),ctx);
 };
}

function done(){
 clearTimeout(timeout);queue.length=0;pending=0;
 worker?.terminate();worker=null;
 finish?.();finish=null;
}

function next(){
 // Keep several jobs in flight during long renderer frames. The job count
 // bounds peak transferable data, and lets previews reprioritize the rest.
 while(queue.length&&pending<(handheld?2:4)){
   const {name,key}=queue.shift();
   if(clips.has(keyOf(name,key)))continue;
   pending++;
   worker.postMessage({name,key});
 }
 if(!pending){done();return}
 // Wait at startup only for the two common banks.
 if(finish&&[...recipes.values()].every(r=>r.keys||clips.has(keyOf(r.name,'')))){
   finish();finish=null;
 }
 clearTimeout(timeout);
 timeout=setTimeout(fallback,12000);
}

function fallback(){
 idleOnly=true;
 worker?.terminate();worker=null;
 // Old file: origins may not permit workers. Only bake the two large common
 // banks here. Other sounds retain their ordinary on-demand path.
 try{
   if(typeof AudioBuffer==='function')for(const r of recipes.values()){
     if(!r.keys&&!clips.has(keyOf(r.name,'')))store(r,'',r.make(r.config));
   }
 }catch{}finally{done()}
}

function launch(){
 let url;
 try{
   const source=[];
   for(const {name,make,config} of recipes.values()){
     source.push(JSON.stringify(name)+':[('+make.toString()+'),'+(JSON.stringify(config)||'null')+']');

   }
   const code='const generators={'+source.join(',')+'};'+`
     self.onmessage=({data:{name,key}})=>{
       const [make,config]=generators[name],pcm=make(config,key);
       const transfer=Object.values(pcm).filter(v=>v instanceof Float32Array).map(v=>v.buffer);
       self.postMessage({name,key,pcm},transfer);
     };`;
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   worker=new Worker(url);
   worker.onmessage=({data:{name,key,pcm}})=>{
     if(!worker)return;
     try{pending--;store(recipes.get(name),key,pcm);next()}catch{fallback()}
   };
   worker.onerror=e=>{e.preventDefault();fallback()};
   worker.onmessageerror=fallback;
   next();
 }catch{setTimeout(fallback,0)}
 finally{if(url)URL.revokeObjectURL(url)}
}

export function prepareSounds(){
 if(ready)return ready;
 ready=new Promise(resolve=>{finish=resolve});
 for(const {name,keys} of recipes.values())if(!keys)queue.push({name,key:''});
 if(!handheld){
   for(const {name,keys} of recipes.values())if(keys)for(const key of keys)queue.push({name,key});
 }
 launch();
 return ready;
}

// When blob workers are disallowed, use genuinely idle slices only for
// the latest vehicle. Never force a timed task during an animation frame.
function hintIdle(id){
 if(!globalThis.requestIdleCallback||typeof AudioBuffer!=='function')return;
 const jobs=[];
 for(const r of recipes.values())if(r.priority){
   for(const key of r.priority(id))if(!clips.has(keyOf(r.name,key)))jobs.push({r,key});
 }
 if(idleHint)cancelIdleCallback(idleHint);
 let tries=0;
 function pump(deadline){
   idleHint=null;
   if(deadline.timeRemaining()>12){
     const {r,key}=jobs.shift();
     try{
       if(!clips.has(keyOf(r.name,key)))store(r,key,r.make(r.config,key));
     }catch{return}
   }
   if(jobs.length&&++tries<32)idleHint=requestIdleCallback(pump);
 }
 if(jobs.length)idleHint=requestIdleCallback(pump);
}

export function hintSounds(id){
 if(!id)return;
 if(idleOnly)return hintIdle(id);
 if(handheld){
   // Only the latest preview matters. An already-started sound can finish;
   // requests which miss the worker still use the normal synchronous path.
   if(!ready)return;
   for(let i=queue.length-1;i>=0;i--)if(queue[i].key)queue.splice(i,1);
   for(const r of recipes.values())if(r.priority){
     for(const key of new Set(r.priority(id))){
       if(!clips.has(keyOf(r.name,key)))queue.push({name:r.name,key});
     }
   }
   if(worker)next();else if(queue.length)launch();
   return;
 }
 if(!worker)return;
 for(const {name,priority} of recipes.values()){
   if(!priority)continue;
   const first=queue.findIndex(job=>job.name===name);
   if(first<0)continue;
   for(const key of priority(id).reverse()){
     const index=queue.findIndex(job=>job.name===name&&job.key===key);
     if(index>first)queue.splice(first,0,...queue.splice(index,1));
   }
 }
}
