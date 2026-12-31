import {viewport} from './viewport.js';
import {PI,cos,sin} from './model.js';
const $=id=>document.getElementById(id);
// A still is an independent view of a frozen 3D scene. The movie clock,
// rider simulation, camera presets and weather are left alone.
export function director(canvas,enter,leave,render,save){
 const crop=$('matte'),mark=$('focusPoint'),coords=new Map();
 const zoom=$('lensZoom'),ev=$('lensEV'),dof=$('lensDOF');
 const reel=$('reel'),peak=$('peak');
 let take,angle=0,tilt=0,format=0,focus,dirty=false,open=false,grid=false;
 const ratios=[['原幅',0],['2.39∶1',2.39],['16∶9',16/9],['4∶3',4/3],['1∶1',1],['9∶16',9/16]];
 const aspect=()=>viewport.width/viewport.height;
 const formatRatio=()=>ratios[format][1]||aspect();
 function box(){
   const ratio=formatRatio();
   return [Math.min(1,ratio/aspect()),Math.min(1,aspect()/ratio)];
 }
 function frame(){
   const shot=take.get(+reel.value,formatRatio());
   const {cam,at}=shot,r=cam.map((x,i)=>x-at[i]),distance=Math.hypot(...r);
   const yaw=Math.atan2(r[0],-r[2])+angle;
   const pitch=Math.min(1.485,Math.max(-1.485,Math.asin(r[1]/distance)+tilt));
   const eye=[at[0]+distance*sin(yaw)*cos(pitch),at[1]+distance*sin(pitch),at[2]-distance*cos(yaw)*cos(pitch)];
   const z=eye[2]+(shot.z||0);
   // Avoid passing through the deck or under the water while orbiting.
   let bottom=-9.22;
   if(Math.abs(z)<3.4&&(shot.y||0)+cam[1]>=0)bottom=.17;
   eye[1]=Math.max(bottom-(shot.y||0),eye[1]);
   const scale=1/Number(zoom.value);
   const fov=Math.min(142,360/PI*Math.atan(Math.tan(shot.fov*PI/360)*scale));
   const pick=focus;
   return {...shot,cam:eye,fov,pick,aperture:+dof.value,exposure:(shot.exposure||1)*2**(+ev.value)};
 }
 function show(){
   if(!open)return;
   const [w,h]=box();
   crop.style.width=w*100+'%';crop.style.height=h*100+'%';
   canvas.style.cssText='position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:'+w*100+'%;height:'+h*100+'%';
   $('moment').textContent=take.label(+reel.value);
   reel.setAttribute('aria-valuetext',$('moment').textContent);
   $('ratio').textContent=ratios[format][0];
   mark.hidden=!focus;
   if(focus){mark.style.left=(.5+(focus[0]-.5)*w)*100+'%';mark.style.top=(.5+(.5-focus[1])*h)*100+'%'}
   $('zoomRead').textContent=(+zoom.value).toFixed(2)+'×';
   $('evRead').textContent=(ev.value>0?'+':'')+(+ev.value).toFixed(1);
   $('dofRead').textContent=(+dof.value).toFixed(1);
   if(!dirty){dirty=true;requestAnimationFrame(()=>{dirty=false;if(open)render(frame(),...box())})}
 }
 function reset(){
   focus=null;angle=tilt=format=0;zoom.value=1;ev.value=0;
   dof.value=take.get(+reel.value,aspect()).aperture??.88;show();
 }
 function start(){
   if(open)return;
   take=enter();reel.max=take.limit;reel.value=take.start;
   $('reelKind').textContent=document.body.classList.contains('movie')?'选帧':'回看';
   peak.hidden=take.peak<0;open=true;grid=false;coords.clear();document.body.classList.add('studio');
   $('thirds').setAttribute('aria-pressed','false');crop.classList.remove('grid');
   reset();
 }
 function close(){
   if(!open)return;
   open=false;take=null;document.body.classList.remove('studio');coords.clear();canvas.style.cssText="";leave();
 }
 function shoot(){save(frame(),formatRatio())}
 reel.oninput=()=>{focus=null;show()};
 function step(by){reel.value=+reel.value+by;reel.oninput()}
 peak.onclick=()=>{reel.value=take.peak;angle=tilt=0;zoom.value=1;dof.value=.1;reel.oninput()};
 $('studioExit').onclick=close;$('lensReset').onclick=reset;$('shutter').onclick=shoot;
 $('ratio').onclick=()=>{format=(format+1)%ratios.length;focus=null;show()};
 $('thirds').onclick=()=>{
   grid=!grid;crop.classList.toggle('grid',grid);$('thirds').setAttribute('aria-pressed',String(grid));
 };
 for(const el of [zoom,ev,dof])el.oninput=show;
 const span=()=>{const [a,b]=coords.values();return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
 const on=(name,action)=>canvas.addEventListener(name,e=>{
   if(!open)return;
   e.stopImmediatePropagation();e.preventDefault();action(e);
 },{capture:true,passive:false});
 on('pointerdown',e=>{
   if(e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   coords.set(e.pointerId,{x:viewport.x(e),y:viewport.y(e),dist:0});
   if(coords.size>1)for(const p of coords.values())p.dist=99;
 });
 on('pointermove',e=>{
   const a=coords.get(e.pointerId);if(!a)return;
   const old=coords.size===2?span():0;
   const dx=viewport.x(e)-a.x,dy=viewport.y(e)-a.y;
   a.dist+=Math.abs(dx)+Math.abs(dy);a.x=viewport.x(e);a.y=viewport.y(e);
   if(old)zoom.value=(+zoom.value)*span()/old;
   else{angle-=dx*4.18/viewport.width;tilt+=dy*2.5/viewport.height}
   show();
 });
 on('pointerup',e=>{
   const p=coords.get(e.pointerId);coords.delete(e.pointerId);
   if(!p||p.dist>5)return;
   const [w,h]=box(),u=viewport.x(e)/viewport.width,v=1-viewport.y(e)/viewport.height;
   if(Math.abs(u-.5)>w/2||Math.abs(v-.5)>h/2)return;
   focus=[(u-.5)/w+.5,(v-.5)/h+.5];show();mark.animate([{transform:'translate(-50%,-50%) scale(1.65)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:255,easing:'ease-out'});
 });
 for(const name of ['lostpointercapture','pointercancel'])on(name,e=>coords.delete(e.pointerId));
 on('wheel',e=>{zoom.value*=Math.exp(-e.deltaY*(e.ctrlKey?.011:.0014));show()});
 on('dblclick',()=>{focus=null;show()});
 return {get active(){return open},start,close,shoot,show,step};
}
