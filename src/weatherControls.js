import {climates,lightning,parameters} from './climate.js';
import {mix,smooth} from './model.js';
const ids=Object.keys(climates);
const icon={
 clear:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22M5 5l1.8 1.8m10.4 10.4L19 19M5 19l1.8-1.8M17.2 6.8 19 5"/>',
 clouds:'<path d="M3.5 14a4 4 0 1 1 6.2-5.1M7 2v1.5M1.8 4.3 3 5.5M12 4l-1 1M8 20a3.8 3.8 0 0 1 0-7.6 5.7 5.7 0 0 1 11.1.8 3.46 3.46 0 0 1-.9 6.8Z"/>',
 mist:'<path d="M3 11.3A3.5 3.5 0 0 1 7.3 7a5.1 5.1 0 0 1 9.8.7q4.8-.1 4.1 3.6M2 14h11m3 0h6M5 17.5h14M2 21h5m3 0h10"/>',
 shower:'<path d="M5 14a3.8 3.8 0 0 1 1.4-7.3 5.5 5.5 0 0 1 10.8.6A3.55 3.55 0 1 1 19 14M9 13l-2 5m6-3-2.5 6.5M17 13l-2 5"/>',
 thunder:'<path d="M6 14a3.8 3.8 0 0 1 .4-7.6 5.5 5.5 0 0 1 10.8.6 3.55 3.55 0 1 1 1 7M13.5 10l-5 6h6l-4 6"/>',
 clearing:'<path d="M2 17a10 10 0 0 1 20 0M5.3 17a6.7 6.7 0 0 1 13.4 0M8.6 17a3.4 3.4 0 0 1 6.8 0"/>',
 blue:'<path d="M20.9 14a9 9 0 0 1-11-11 9.1 9.1 0 1 0 11 11ZM17 2v6M14 5h6M21 9v2M20 10h2"/>',
 sunset:'<path d="M2 16h20M6 20h12M6 16a6 6 0 1 1 12 0M12 3v3M4.6 6.6l1.8 1.9M2 12h1.7m16.6 0H22M17.6 8.5l1.8-1.9"/>'
};
const svg=id=>'<svg viewBox="0 0 24 24">'+icon[id]+'</svg>';
function blend(a,b,p){
 const w={};
 for(let k of parameters)w[k]=mix(a[k],b[k],p);
 return w;
}
// The movie has its own fixed weather cue sheet so a seek always returns to the same light.
const cues=[[0,'clear'],[6.5,'clouds'],[12.3,'shower'],[16.3,'thunder'],[22.4,'shower'],[26.1,'mist'],[29.44,'clearing'],[31.6,'clearing'],[34.65,'clear'],[37.5,'sunset'],[42.1,'sunset'],[45.1,'blue'],[48,'blue']];
const cycle=[[0,'sunset'],[17,'blue'],[24,'clear'],[40,'clouds'],[46,'shower'],[52,'thunder'],[57,'mist'],[63,'clearing'],[69,'sunset']];
// Let a long flight stay in the same weather system for several minutes.
const flying=[[0,'sunset'],[17,'blue'],[24,'clear'],[242,'clouds'],[291,'shower'],[315,'thunder'],[333,'mist'],[349,'clearing'],[405,'sunset']];
export function weatherControls({tools,gesture,toast}){
 const $=id=>document.getElementById(id);
 const button=$('weather'),box=$('skyMenu'),auto=$('weatherAuto'),grid=$('weatherGrid');
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const query=new URLSearchParams(location.search);
 const day=['airport','meadow','swim'].includes(query.get('visit'))||query.get('sky')==='clear';
 // Preserve the original day and sunset tour links. A named weather
 // preview (e.g. clearing) stays selected until the player resumes cycling.
 const sky=query.get('sky'),fixed=ids.includes(sky)&&sky!=='clear'&&sky!=='sunset';
 let manual=fixed?sky:day?'clear':'sunset',current=manual,automatic=!fixed,prior=null,value=climates[manual],start=0,last='',offset=day?-24:0;
 const ms=reduce?250:1950;
 grid.innerHTML=ids.map(id=>'<button data-sky="'+id+'">'+svg(id)+climates[id].name+'</button>').join('');
 function menu(open){
   box.hidden=!open;button.setAttribute('aria-expanded',String(open));tools();
 }
 function sync(id){
   current=id;
   const vacuum=document.body.classList.contains('vacuum');
   if(last===id+automatic+vacuum)return;
   last=id+automatic+vacuum;
   if(vacuum){
     button.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="12" ry="3" transform="rotate(-35 12 12)"/></svg><span>太空</span>';
     button.setAttribute('aria-label','太空 · 画质设置');return;
   }
   button.innerHTML=svg(id)+'<span>'+climates[id].name+'</span><svg viewBox="0 0 12 12" class="downMark"><path d="m2 4 4 4 4-4"/></svg>';
   button.setAttribute('aria-label','天气 · '+(automatic?'自动流转 · ':'')+climates[id].name);
   for(const choice of grid.children)choice.setAttribute('aria-pressed',choice.dataset.sky===id);
   auto.setAttribute('aria-pressed',String(automatic));
 }
 function choose(id,loop){
   prior=value;start=performance.now();manual=id;automatic=loop;
   if(loop)offset=null;
   sync(id);menu(false);button.blur();
 }
 // Hold the light through a continuous approach and turnaround. Cloud
 // drift, rain, lightning and wind still animate on the simulation clock.
 let holding=false
 function sample(t,film,preview=false,inFlight=false,arrival=false){
   const hold=arrival&&automatic&&!film&&!preview
   if(!preview&&hold!==holding){
     holding=hold
     prior=hold?null:value;start=performance.now()
   }
   let target=hold?value:climates[manual];
   if(automatic&&!hold){
     const list=film?cues:inFlight?flying:cycle,period=list[list.length-1][0];
     if(offset===null&&!film)offset=t-(list.find(k=>k[1]===manual)?.[0]||0);
     const clock=film?t:((t-offset)%period+period)%period;
     let n=1;
     while(n<list.length-1&&list[n][0]<=clock)n++;
     const [when,a]=list[n-1],[end,b]=list[n],p=smooth(Math.max(when,end-(film?3.1:inFlight&&when>=24?13:4.25)),end,clock);
     target=blend(climates[a],climates[b],p);if(!preview)sync(p<.5?a:b);
   }
   if(preview)return {...target,flash:lightning(t)*target.storm*(reduce?.13:.86),drift:t*.00079};
   if(prior){
     const p=smooth(0,ms,performance.now()-start);
     value=blend(prior,target,p);if(p>=1)prior=null;
   }else value=target;
   return {...value,flash:lightning(t)*value.storm*(reduce?.13:.86),drift:t*.00079};
 }
 button.onclick=()=>{menu(box.hidden);button.blur()};
 grid.onclick=e=>{const b=e.target.closest('button');if(b){gesture();choose(b.dataset.sky,false)}};
 auto.onclick=()=>{gesture();choose(current,!automatic)};
 document.addEventListener('pointerdown',e=>{
   if(!box.hidden&&!box.contains(e.target)&&!button.contains(e.target)){
     menu(false);if(e.target.tagName==='CANVAS')e.stopPropagation();
   }
 },true);
 document.addEventListener('focusin',e=>{if(!box.hidden&&!box.contains(e.target)&&e.target!==button)menu(false)});
 sync(manual);
 return {sample,changing:()=>!!prior,close:()=>menu(false),next(){
    choose(ids[(ids.indexOf(current)+1)%ids.length],false);
    toast(climates[manual].name,1050);
 }};
}
