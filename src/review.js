import {rideCamera,filmCamera} from './camera.js';
import {movieBreach} from './flight.js';

// Store poses, wheel travel, lens and weather, never pixel data. A frame can
// then be composed afresh from any angle, including in a different aspect.
export function takeRecorder(){
 const frames=[];
 const record=(state,weather,force=false)=>{
   const last=frames.at(-1);
   if(!force&&last&&state.t>last.t&&state.t-last.t<1/36)return;
   if(last&&last.t===state.t)frames.pop();
   frames.push({...state,pass:state.pass&&{...state.pass},weather});
   while(frames.length>1&&frames[0].t<state.t-10)frames.shift();
 };
 function view(movie,frame,sky){
   if(movie){
     const fps=24,limit=48*fps-1,start=Math.min(limit,Math.round(frame.t*fps));
     return {limit,start,peak:Math.round((movieBreach+2.8)*fps),
       get(i,ratio){
        const t=i/fps;
        return {...filmCamera(t,ratio),weather:sky(t,true,true)};
       },
       label:i=>(i/fps).toFixed(2)+'s'
     };
   }
   const take=frames.slice();
   if(take.at(-1)?.t!==frame.t)throw new Error('The last pose must be recorded before opening the viewer');
   const start=take.length-1;
   let peak=-1,best=.75;
   for(let i=start;i>=0;i--){
     const p=take[i];
     if(!p.pass)continue;
     const d=Math.abs(p.t-p.pass.start-2.8);
     if(d<best){best=d;peak=i}
   }
   return {limit:start,start,peak,
     get(i,ratio){const p=take[i];return {...rideCamera(p,ratio),weather:p.weather}},
     label:i=>i===start?'当前':(take[i].t-frame.t).toFixed(2)+'s'
   };
 }
 return {record,view};
}
