import {readAsset,decodeClip} from './asset.js';
import {handheld} from './handheld.js';
// Decode only the selected cue. Standalone files keep their base64 copy.
function cueBytes(id){
  const tag=document.getElementById('score-'+id);
  if(tag.dataset.url)return readAsset(tag.dataset.url);
  const code=tag.textContent;
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(code).buffer;
  const raw=atob(code),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes.buffer;
}
export function createSoundtrack(ctx,output,onChange,onFailure){
 const cache=new Map(),loading=new Map(),positions=new Map(),voices=new Set();
 const master=ctx.createGain();
 master.connect(output);
 let current=null,selection=null,timer=0,revision=0;
 let decodeTail=Promise.resolve();
 let media,mediaID,level=.78;
 function stopMedia(){
   if(!mediaID)return;
   positions.set(mediaID,media.currentTime||0);
   mediaID=null;
   media.pause();
 }
 // Some embedded players accept AAC through their native media decoder
 // but reject decodeAudioData. Keep one element for all such cues.
 async function playMedia(id,request){
   const tag=document.getElementById('score-'+id);
   if(!media){
     media=new Audio();
     media.loop=true;
     media.setAttribute('playsinline','');
     media.setAttribute('webkit-playsinline','');
   }
   stopMedia();
   mediaID=id;
   media.src=tag.dataset.url||'data:audio/mp4;base64,'+tag.textContent;
   media.volume=level;
   if(positions.get(id))try{media.currentTime=positions.get(id)}catch{}
   for(const v of voices)retire(v,.06);
   await media.play();
   if(request===revision&&mediaID===id)onChange(id);
 }
 function load(id){
   if(cache.has(id)){
     const buf=cache.get(id);cache.delete(id);cache.set(id,buf);return Promise.resolve(buf);
   }
   if(loading.has(id))return loading.get(id);
   const request=(async()=>{
     const bytes=await cueBytes(id);
     // Decode at most one mobile cue at a time. Fast previews may finish
     // downloading out of order, but stale selections never expand to PCM.
     let buf;
     if(handheld){
       if(selection!==id)return null;
       const task=decodeTail.then(()=>selection===id?decodeClip(ctx,bytes):null);
       decodeTail=task.then(()=>{},()=>{});
       buf=await task;
       if(!buf||selection!==id)return null;
     }else buf=await decodeClip(ctx,bytes);
     if(!(buf.duration>1))throw Error(id+' music: short buffer');
     cache.set(id,buf);
     while(cache.size>(handheld?1:3))cache.delete(cache.keys().next().value);
     return buf;
   })().finally(()=>loading.delete(id));
   loading.set(id,request);
   return request;
 }
 // Piecewise ramps can be interrupted mid-fade, even in WebKit. Re-evaluate
 // the previous envelope to keep a rapid third selection free of gain jumps.
 function ramp(v,end,duration){
   const now=ctx.currentTime,g=v.gain.gain;
   const phase=Math.max(0,Math.min(1,(now-v.at)/v.length));
   const start=Math.sqrt(v.from*v.from*(1-phase)+v.to*v.to*phase);
   g.cancelScheduledValues(now);g.setValueAtTime(start,now);
   for(let i=1;i<=24;i++){
     const p=i/24;
     g.linearRampToValueAtTime(Math.sqrt(start*start*(1-p)+end*end*p),now+p*duration);
   }
   v.from=start;v.to=end;v.at=now;v.length=duration;
 }
 function retire(v,duration){
   const now=ctx.currentTime;
   if(v.until<=now+duration)return;
   if(v===current){
     positions.set(v.id,(v.offset+now-v.began)%v.node.buffer.duration);
     current=null;
   }
   ramp(v,0,duration);
   v.until=now+duration;
   v.node.stop(v.until+.009);
 }
 function silence(duration=.063,release=false){
   revision++;selection=null;clearTimeout(timer);stopMedia();
   if(release&&handheld)cache.clear();
   for(const v of voices)retire(v,duration);
   onChange(null);
 }
 function play(id,preview=false){
   if(selection===id)return;
   const request=++revision;
   selection=id;clearTimeout(timer);stopMedia();
   if(current?.id===id)return;
   const start=async()=>{
     try{
       const buf=await load(id);
       if(revision!==request||document.hidden||!buf)return;
       const fade=current?(preview?.52:.84):.32;
       // At most one substantial outgoing tail, even while scrubbing the gallery.
       for(const v of voices)retire(v,v===current?fade:.064);
       const node=ctx.createBufferSource(),gain=ctx.createGain();
       node.buffer=buf;node.loop=true;
       node.connect(gain).connect(master);
       const now=ctx.currentTime,offset=(positions.get(id)||0)%buf.duration;
       const v={node,gain,id,offset,began:now,until:Infinity,from:0,to:0,at:now,length:1};
       gain.gain.value=0;
       node.onended=()=>{node.disconnect();gain.disconnect();voices.delete(v)};
       node.start(now,offset);
       voices.add(v);current=v;ramp(v,1,fade);onChange(id);
     }catch(error){
       if(request!==revision||document.hidden)return;
       try{await playMedia(id,request)}
       catch(mediaError){
         if(request===revision){silence(.18);onFailure(id,mediaError||error)}
       }
     }
   };
   // Coalesce rapid previews without delaying ordinary driving or relay transitions.
   if(preview&&!cache.has(id))timer=setTimeout(start,62);else start();
 }
 function volume(value){
   level=value;
   if(media)media.volume=value;
   master.gain.setTargetAtTime(value,ctx.currentTime,.028);
 }
 return {play,silence,volume};
}
