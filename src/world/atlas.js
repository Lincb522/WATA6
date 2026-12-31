import {viewport} from '../viewport.js'
import {airportFlights} from './airTraffic.js'
import {taxiLinks} from './geo.js'

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const span=12800
const bounds=n=>clamp(n,-6200,6200)
// The same inverse transform is used for keyboard zoom buttons, touch,
// wheel and picking. All distances remain in metres in the world frame.
export function surveyControls(canvas,refresh,pick,player){
 const view={x:0,z:-90,scale:1}
 const pointers=new Map()
 let drag=false,start,last,frame
 const request=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=null;refresh()})}
 view.redraw=request
 const pos=e=>{
   const b=viewport.rect(canvas)
   return [viewport.x(e)-b.left-b.width/2,viewport.y(e)-b.top-b.height/2]
 }
 function zoom(k,from=[0,0],to=from){
   const scale=clamp(view.scale*k,.32,48)
   if(!view.unit)return
   view.x=bounds(view.x+view.unit*(from[0]-to[0]*view.scale/scale))
   view.z=bounds(view.z+view.unit*(from[1]-to[1]*view.scale/scale))
   view.unit*=view.scale/scale;view.scale=scale
   request()
 }
 function pair(){
   const [a,b]=pointers.values()
   if(!b)return [a,1]
   return [[(a[0]+b[0])/2,(a[1]+b[1])/2],Math.hypot(a[0]-b[0],a[1]-b[1])||1]
 }
 function reset(){view.x=0;view.z=-90;view.scale=1;request()}
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*(e.ctrlKey?.009:.002),-.9,.9)),pos(e))},{passive:false})
 canvas.onpointerdown=e=>{
   if(e.button!==0)return
   canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,pos(e))
   drag=pointers.size>1;last=pair();start=last[0]
 }
 canvas.onpointermove=e=>{
   if(!pointers.has(e.pointerId))return
   pointers.set(e.pointerId,pos(e));const now=pair()
   if(!drag&&Math.hypot(now[0][0]-start[0],now[0][1]-start[1])<5)return
   drag=true;zoom(now[1]/last[1],last[0],now[0]);last=now
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{
   if(pointers.delete(e.pointerId)&&pointers.size)last=pair()
 }
 canvas.onpointerup=e=>{
   if(!pointers.delete(e.pointerId))return
   if(pointers.size){last=pair();return}
   if(drag)return
   const [x,z]=pos(e)
   pick(bounds(view.x+x*view.unit),bounds(view.z+z*view.unit),view.unit)
 }
 const button=(id,fn)=>document.getElementById(id).onclick=fn
 button('mapZoomIn',()=>zoom(1.72));button('mapZoomOut',()=>zoom(1/1.72))
 button('mapReset',reset)
 button('mapLocate',()=>{const p=player();view.x=p.x;view.z=p.z;view.scale=Math.max(5,view.scale);request()})
 return view
}

export function surveyGround(c,heights,im,size,spacing=11.75){
 const rgba=im.data,contrast=Math.min(24,11.75/spacing)
 for(let k=0;k<heights.length;k++){
   const h=heights[k],n=heights[k-size]??h,w=k%size?heights[k-1]:h
   const tone=h< -64?[18,24,47]:h< -29?[22,37,64]:h< -12?[28,66,89]:h< -8?[87,155,165]:h< -1?[191,176,161]:
     h<4?[76,70,91]:h<39?[67,82,91]:h<100?[65,92,99]:h<180?[92,107,112]:[151,143,149]
   const contour=h>22&&Math.floor(h/32)!==Math.floor(n/32)
   const gain=clamp(1+((h-w)*.048+(h-n)*.032)*contrast,.69,1.26)+(contour?.16:0)+.016*Math.sin(k*32.54)
   for(let j=0;j<3;j++)rgba[4*k+j]=tone[j]*gain
   rgba[4*k+3]=255
 }
 c.putImageData(im,0,0)
}
export function drawSurvey(g,u,view,rect,w,buildings,full,line){
 const {x,z}=view
 const near=(a,b,margin=30)=>Math.abs(a-x)<rect.width*u*.5+margin&&Math.abs(b-z)<rect.height*u*.5+margin
 const route=(p,col,size)=>line(g,p,col,size)
 const label=(a,b,text,color='#cdd7ec',font=10)=>{
   g.save();g.translate(a,b);g.scale(u,u)
   g.font='bold '+font+'px system-ui';g.textAlign='center';g.fillStyle=color
   g.lineWidth=3;g.strokeStyle='#132038e6';g.strokeText(text,0,0);g.fillText(text,0,0);g.restore()
 }
 if(full){
   const step=u>4?500:u>1?200:u>.38?50:20
   for(let j=-span/2;j<=span/2;j+=step){
     if(Math.abs(j-x)<rect.width*u/2)route([[j,-6400],[j,6400]],'#b2dff518',.7*u)
     if(Math.abs(j-z)<rect.height*u/2)route([[-6400,j],[6400,j]],'#b2dff518',.7*u)
   }
 }
 if(u<4.8&&near(84,-1100,1650)){
   // Match the concrete footprint and centre lines of both aprons.
   g.fillStyle='#48465a'
   for(const [a,b,d,e] of [[-255,-1186,750,106],[220,-1000,480,96],[-520,-992,229,84],[815,-992,373,84],[-172,-986,116,96]])g.fillRect(a,b,d,e)
   if(u<2.2)for(let i=-4;i<=4;i++){
     const a=120+73*i
     route([[a-11,-1125],[a-11,-1146],[a-2,-1146]],'#afa3bd',4.6)
     route([[a,-1181],[a,-1143]],'#efba68',.85*u)
     for(const s of [-21,21])route([[a+s,-1178],[a+s,-1132]],'#d9cfcd9e',.55*u)
     if(full&&u<1.4)label(a+7,-1156,'B0'+(i+5),'#f8d798',10)
   }
 }
 if(u<10){
   g.fillStyle='#282537'
   for(const b of buildings){
     if(b.w<=2||b.d<=2||!near(b.x,b.z,100))continue
     g.fillRect(b.x-b.w/2+u,b.z-b.d/2+u,b.w,b.d)
   }
   for(const b of buildings){
     if(b.w<=2||b.d<=2||!near(b.x,b.z,100))continue
     g.fillStyle=b.h>10?'#93869e':'#746983'
     g.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)
     if(u<1){g.strokeStyle='#d3b9cd70';g.lineWidth=.65*u;g.strokeRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)}
   }
 }
 if(full&&u>2.1){
   label(-520,538,'白　帆　海　峡','#80c2d9',12)
   label(1230,1455,'南 岬　/　SOUTH KEY','#97bed0',10)
   label(-834,-381,'西 岭 山 地','#aec7cf',10)
   label(-779,-1412,'海 风 国 际 机 场','#d7e9f2',11)
 }
 if(full&&u<3.1){
   for(const [cx,cz,t] of [[-414,16,'滨海大道'],[-160,132,'白帆客运码头'],[500,1146,'南岬渡口'],[120,-1095,'T2　国际航站楼'],[-615,-84,'小镇商圈'],[770,512,'跨海大桥'],[985,-16,'东岸公路']]){
     if(near(cx,cz))label(cx,cz,t,'#ffdaab',11)
   }
 }
 for(const [start,end,b,parallel] of [[-650,1500,-1040,-1001],[-1450,1520,-1270,-1194]]){
   if(Math.abs(z-b)>rect.height*u/2+170)continue
   const north=b===-1270
   const left=north?-1290:-631,right=north?647:1481
   if(north){
     for(const [a,s] of [[left,-1],[right,1]]){
       const path=Array.from({length:21},(_,i)=>[a+s*38*Math.sin(i*Math.PI/20),-1232-38*Math.cos(i*Math.PI/20)])
       route(path,'#313144',26)
       if(u<2)route(path,'#dbb477',.86*u)
     }
   }else for(const a of taxiLinks)route([[a,b],[a,parallel]],'#313144',22)
   route([[left,parallel],[right,parallel]],'#323144',Math.max(26,2*u))
   if(u<2)route([[left,parallel],[right,parallel]],'#dbb477',.86*u)
   route([[start,b],[end,b]],'#1b1f32',Math.max(north?54:48,5*u))
   g.setLineDash([Math.max(11,4*u),Math.max(7,3*u)]);route([[start,b],[end,b]],'#f3ecd5',Math.max(1.5,.9*u));g.setLineDash([])
   if(full&&u<2){
     for(const [a,s] of [[start,1],[end,-1]]){
       if(u<1.25)for(let k=-6;k<6;k++)route([[a+s*6,b+(k+.5)*3.7],[a+s*28,b+(k+.5)*3.7]],'#ece5d8',1.75)
       label(a+51*s,b+4*u,(s>0?'09':'27')+((s>0)===north?'L':'R'),'#fff')
     }
   }
 }
 if(!full&&u<.85)return
 for(const f of airportFlights(w.time||0)){
   if(!near(f.x,f.z))continue
   g.save();g.translate(f.x,f.z);g.scale(u,u);g.rotate(f.a);g.beginPath()
   for(const [a,b] of [[9,0],[6,1.4],[2,1.4],[-2,8],[-3.6,8],[-2,1.3],[-6,1],[-8,3.6],[-8,-3.6],[-6,-1],[-2,-1.3],[-3.6,-8],[-2,-8],[2,-1.4],[6,-1.4]])g.lineTo(a,b)
   g.closePath();g.lineWidth=2;g.strokeStyle='#172131';g.stroke();g.fillStyle=f.y>1?'#ffce83':'#c4f9f4';g.fill();g.restore()
   if(full&&u<4.6)label(f.x,f.z-13*u,f.id+' · '+f.phase,'#ffe7bd')
 }
}
