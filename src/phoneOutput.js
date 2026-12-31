// Relay the game's existing stereo mix to an inline media player on demand.
// The stream comes entirely from game audio. No capture device is opened.
export function phoneOutput(mobile,enable){
 const buttons=['bootRoute','audioRoute'].map(id=>document.getElementById(id));
 const ctxClass=window.AudioContext||window.webkitAudioContext;
 const available=mobile&&!!ctxClass?.prototype.createMediaStreamDestination&&'srcObject' in new Audio();
 const key='pelican.mediaOutput';
 let selected=false,playing=false,context,output,feed,player,timer,generation=0;
 try{selected=available&&localStorage.getItem(key)==='media'}catch{}
 // A dedicated link also works when the messenger keeps an older page cached.
 if(available&&new URLSearchParams(location.search).get('audio')==='media')selected=true;
 function save(){
   try{localStorage.setItem(key,selected?'media':'standard')}catch{}
 }
 function show(error=false){
   for(const el of buttons){
     el.hidden=!available||!!context&&!output;
     el.setAttribute('aria-pressed',String(selected));
     el.textContent=error?'兼容播放不可用，已切回标准':selected?'兼容播放已开 · 切回标准':'开启兼容播放';
   }
 }
 function reset(){
   ++generation;clearTimeout(timer);
   if(player){
     player.pause();
     player.srcObject=null;
     player.remove();
     player=null;
   }
   if(feed){
     output.disconnect(feed);
     feed.stream.getTracks().forEach(t=>t.stop());
     feed=null;
     output.connect(context.destination);
   }
   playing=false;
 }
 function fail(id){
   if(id!==generation)return;
   reset();selected=false;save();show(true);
 }
 function play(){
   if(!selected||!context||!output||document.hidden||playing)return;
   const id=++generation;
   try{
     if(!player){
       const stream=context.createMediaStreamDestination();
       player=new Audio();
       player.id='phoneMedia';player.hidden=true;
       player.setAttribute('playsinline','');player.setAttribute('webkit-playsinline','');
       player.srcObject=stream.stream;
       document.body.appendChild(player);
       output.connect(stream);
       output.disconnect(context.destination);
       feed=stream;
     }
     playing=true;
     timer=setTimeout(()=>fail(id),4200);
     Promise.resolve(player.play()).then(()=>{
       if(id!==generation)return;
       clearTimeout(timer);save();show();
     },()=>fail(id));
   }catch{fail(id)}
 }
 function pause(){
   ++generation;clearTimeout(timer);playing=false;
   if(player)player.pause();
 }
 for(const el of buttons)el.onclick=()=>{
   selected=!selected;
   if(!selected){reset();save()}
   show();
   enable();
   const panel=document.getElementById('about');
   if(panel.open)panel.close();
 };
 show();
 return {
   connect(ctx,node){
     if(context!==ctx){reset();context=ctx;output=node;show()}
     play();
   },
   resume(){if(player?.paused)playing=false;play()},
   pause,close:reset,
   get active(){return !!feed}
 };
}
