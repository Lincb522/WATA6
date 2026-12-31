// Inline, independent of Three.js, texture fetches and shader compilation.
// One graph owns the opening cue, all driving music and the in-game mixer.
import {speakerBus} from './surround.js';
import {phoneOutput} from './phoneOutput.js';
import {createSoundtrack} from './soundtrack.js';

// Built-ins used by the WebGL path may be absent in older embedded engines.
if(!Object.hasOwn)Object.defineProperty(Object,'hasOwn',{configurable:true,writable:true,value:(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key)});
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{configurable:true,writable:true,value:function(index){
 const i=Math.trunc(index)||0;
 return this[i<0?i+this.length:i];
}});

const button=document.getElementById('bootSound'),label=button.querySelector('span');
let ctx=null,graph,listener,muted=false,requested=false,track=null,waiting=false;
let session,originalType,watchdog=0,restarting=false,retryAt=0;
const running=()=>!muted&&ctx?.state==='running';
const mobile=navigator.maxTouchPoints>0||'ontouchstart' in window||matchMedia('(pointer:coarse)').matches||/iPhone|iPad|Android/.test(navigator.userAgent);
const route=phoneOutput(mobile,()=>request(true,true));
let initialVolume=.78;
try{
 const value=localStorage.getItem('tailwind.music.volume');
 if(value!==null&&Number.isFinite(+value))initialVolume=Math.min(1,Math.max(0,+value/100));
}catch{}

function mediaSession(on){
 if(!mobile)return;
 try{
   const s=navigator.audioSession;
   if(!s)return;
   if(on){
     if(!session){session=s;originalType=s.type}
     if(s.type!=='playback')s.type='playback';
   }else if(session){
     if(s.type==='playback')s.type=originalType;
     session=null;
   }
 }catch{} // Some in-app browsers expose a read-only session.
}
function show(){
 const on=running();
 button.setAttribute('aria-pressed',String(on));
 label.textContent=muted?'已静音':waiting?'轻触重试':track&&on?'声音已开启':on&&!initialVolume?'音效已开启':requested?'正在开声…':'开启声音';
}
function makeGraph(){
 const owner=ctx,bus=speakerBus(ctx,ctx.destination);
 const soundtrack=createSoundtrack(ctx,bus.score,id=>{
   if(ctx!==owner)return;
   track=id;
   if(id){waiting=false;retryAt=0;}
   show();
   graph?.onTrack?.(id);
 },(id,error)=>{
   if(ctx!==owner)return;
   waiting=true;show();
   if(graph?.onError)graph.onError(id,error);
   else console.warn('Opening cue failed',error);
 });
 soundtrack.volume(initialVolume);
 graph={bus,soundtrack};
 route.connect(owner,bus.outlet);
}
function update(){
 if(ctx?.state==='running'&&!muted&&retryAt&&!restarting){retryAt=0;waiting=false}

 if(ctx?.state==='closed'){graph=null;track=null}
 const on=running();
 if(on&&!graph)makeGraph();
 if(listener)listener(ctx,on);
 else if(graph){
   if(on&&!document.hidden&&initialVolume)graph.soundtrack.play('opening');
   else graph.soundtrack.silence(.04);
 }
 show();
}
// WebKit can report running while its render clock remains frozen after an
// interruption. Try a fresh resume and keep a real tap available to retry.
function observeClock(){
 clearTimeout(watchdog);
 if(!mobile||muted||!ctx||document.hidden)return;
 const owner=ctx,then=owner.currentTime;
 watchdog=setTimeout(()=>{
   if(ctx!==owner||document.hidden||muted)return;
   if(running()&&owner.currentTime>then+.01){restarting=false;retryAt=0;return}
   if(!restarting&&running()){
     restarting=true;
     owner.suspend().then(()=>{if(!muted&&ctx===owner&&!document.hidden)request()}).catch(()=>{waiting=true;show()});
   }else{
     waiting=true;retryAt=performance.now();show();
     document.getElementById('sound').setAttribute('data-waiting','');
   }
 },1400);
}
// Start a real audio source synchronously during a tap. The short physical
// click confirms the output even before the first AAC packet is decoded.
function feedback(){
 const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.105),ctx.sampleRate);
 const pcm=buffer.getChannelData(0);
 for(let i=0;i<pcm.length;i++){
   const t=i/ctx.sampleRate;
   pcm[i]=.085*Math.exp(-52*t)*(Math.sin(t*4100)+.35*Math.sin(t*7360))*(1-Math.exp(-t*1900));
 }
 const node=ctx.createBufferSource();
 node.buffer=buffer;node.connect(graph?.bus.fx||ctx.destination);node.onended=()=>node.disconnect();node.start();
}
function request(on=true,explicit=false){
 muted=!on;
 clearTimeout(watchdog);
 if(!on){route.pause();waiting=false;restarting=false;update();mediaSession(false);return}
 requested=true;
 mediaSession(true);
 try{
   if(waiting&&retryAt&&performance.now()-retryAt>300&&ctx){
     route.close();ctx.onstatechange=null;
     graph?.soundtrack.silence(.02);
     ctx.close().catch(()=>{});ctx=null;graph=null;track=null;retryAt=0;
   }
   waiting=false;
   if(!ctx||ctx.state==='closed'){
     ctx=new(window.AudioContext||window.webkitAudioContext)();
     if(!ctx.createStereoPanner){
       // Retain left/right automation on legacy iOS with a spatial panner.
       ctx.createStereoPanner=()=>{
         const p=ctx.createPanner();
         p.panningModel='equalpower';p.rolloffFactor=0;
         if(p.positionX){p.positionZ.value=-1;p.pan=p.positionX;return p}
         const pass=ctx.createGain();pass.pan=ctx.createGain().gain;return pass;
       };
     }
     ctx.onstatechange=update;
   }
   if(ctx.state!=='running')Promise.resolve(ctx.resume()).then(update,()=>{waiting=true;show()});
   if(!graph)makeGraph();
   else route.resume();
   if(explicit||ctx.state!=='running'){
     try{feedback()}catch{} // Allow the main mix if the cue is unsupported.
   }
   update();
   observeClock();
 }catch(error){
   waiting=true;show();console.warn('Sound activation failed',error);
 }
}
function interact(e){
 if(e.type==='pointerup'&&e.button!==0)return;
 if(!e.isTrusted||muted||(running()&&!waiting)||e.target.closest?.('#bootSound, #sound, #songToggle, #songVolume, .soundRoute'))return;
 request();
}
for(const type of ['pointerup','touchend','click'])document.addEventListener(type,interact,{capture:true,passive:true});
button.onclick=()=>request(!running()||waiting,true);
function bootKey(e){
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='KeyM'){request(!running()||waiting,true);return}
 if(e.target===button||!['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','KeyW','KeyA','KeyS','KeyD','Space','Enter'].includes(e.code))return;
 interact(e);
}
document.addEventListener('keydown',bootKey);
function retry(){
 if(!requested||muted||document.hidden)return;
 mediaSession(true);
 if(!running())request();
 else{route.resume();update();observeClock()}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){route.pause();clearTimeout(watchdog);if(!listener)graph?.soundtrack.silence();return}
 retry();
});
window.addEventListener('pageshow',retry);
window.addEventListener('pagehide',()=>{route.pause();mediaSession(false)});
// In-app browsers may initialize their media bridge after the user's tap.
for(const event of ['WeixinJSBridgeReady','QQJSBridgeReady'])document.addEventListener(event,retry);
window.pelicanAudio={
 set(on){request(on,true)},
 gesture(){if(!muted&&(!running()||waiting))request()},
 attach(fn){
   document.removeEventListener('keydown',bootKey);
   listener=fn;update();
   if(requested&&!muted&&!running())retry();
 },
 get muted(){return muted},get stalled(){return waiting&&!!retryAt},get graph(){return graph},get track(){return track}
};
