import {surveyFor,surveyed,requestSurvey,geoMarks,drawSurvey} from './citySurvey.js'
import {home,coordinates,offset} from './geoid.js'
import {hubs,heightAt,roads} from './geo.js'
import {causewayRoute} from './causeway.js'
import {surveyGround} from './atlas.js'
import {roadLayer} from './roadGuide.js'
import {highways} from './roadGraph.js'
import {cities} from './continent.js'
import {urbanForm} from './urbanForm.js'
import {cityLandmarks} from './metropolisLandmarks.js'

const {PI,abs,max,min,cos,sin,round,hypot}=Math
const deg=PI/180
const bounded=(v,a,b)=>max(a,min(b,v))
const color={island:'#ffcc81',city:'#70f5d7',peak:'#ffe3b0',link:'#9bc9ff',nature:'#bfeba6',hot:'#ff6da5'}
const blank='#16162c'
const surveySpan=69/36
const stamp=(p)=>Number.isFinite(p?.lat)&&Number.isFinite(p?.lon)
const path=(g,arr)=>{g.beginPath();for(const xy of arr)g.lineTo(...xy)}
function ink(g,c,width){
 g.strokeStyle=c;g.lineWidth=width;g.stroke()
}
function dot(g,x,y,r,c,border=blank){
 g.beginPath();g.arc(x,y,r,0,PI*2);g.fillStyle=c;g.fill()
 if(border)ink(g,border,1.6)
}
const point=(x,z)=>coordinates(home,x,z)
export const islandPorts=hubs.map(s=>({...s,id:'home-'+s.id,craft:'bike',region:'bay',part:0,a:0,land:true,island:true,...point(s.x,s.z)}))
export const islands={...islandPorts[0],name:'蔚蓝群岛',id:'islands'}
export function atlasBounds(w,h){
 const tiny=h<380
 const width=min(w-(tiny?20:64),(h-(tiny?48:82))*surveySpan)
 return {width:max(12,width),height:max(8,width/surveySpan)}
}
export function flightBounds(w,h,flight,p){
 const b=atlasBounds(w,h)
 let left=1,right=0,top=1,bottom=0
 for(const wp of [flight.origin,...(flight.trail||[]),flight.destination,p]){
   if(!stamp(wp))continue
   const x=(wp.lon-67)/69,y=(54-wp.lat)/36
   left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y)
 }
 const fitX=w*.72/(b.width*(right-left)),fitY=h*.61/(b.height*(bottom-top))
 const zoom=bounded(min(fitX,fitY),1,flight.destination?1100:230)
 return {zoom,cx:zoom===1?.5:(left+right)/2,cy:zoom===1?.5:(top+bottom)/2}
}
function route(g,xy,flight,p){
 const start=flight.origin,end=flight.destination
 if(!stamp(start))return
 const travel=[start,...(flight.trail||[]).filter(stamp),p]
 function line(points,c,w,dash=[]){
   path(g,points.map(xy));ink(g,'#12132fcf',w+2.8)
   g.setLineDash(dash);ink(g,c,w);g.setLineDash([])
 }
 g.save()
 if(stamp(end)){
   line([start,end],'#ffb7cb',1.8,[7,6])
   line([p,end],'#ff72a5',2.4,[8,5])
 }
 line(travel,'#72ffed',3.2)
 for(const [pt,c] of [[start,'#72ffed'],[end,'#ff72a5']]){
   if(!stamp(pt))continue
   const [x,y]=xy(pt)
   dot(g,x,y,6,c,'white')
 }
 g.restore()
}

// This inset is generated from the same height sampler, road splines and bridge
// as the island. Never stretch the continental raster into a street map.
let coast
function coastChart(){
 if(coast)return coast
 const n=320,step=8100/n
 coast=document.createElement('canvas');coast.width=coast.height=n
 const ctx=coast.getContext('2d'),im=ctx.createImageData(n,n),dem=new Float32Array(n*n)
 for(let i=0;i<n*n;i++)dem[i]=heightAt((i%n-n/2)*step,(Math.floor(i/n)-n/2)*step)
 surveyGround(ctx,dem,im,n,step)
 const mask=ctx.createRadialGradient(n/2,n/2,n*.38,n/2,n/2,n*.5)
 mask.addColorStop(0,'#fff');mask.addColorStop(1,'#fff0')
 ctx.globalCompositeOperation='destination-in';ctx.fillStyle=mask;ctx.fillRect(0,0,n,n)
 return coast
}
function localDetails(g,xy,zoom,width,height,w,h,request){
 const surveys=[]
 if(zoom<80)return surveys
 const [x,y]=xy(home),sx=width/(home.east*69),sz=height/(home.north*36)
 if(x+sx*6000>0&&x-sx*5200<w&&y+sz*6000>0&&y-sz*13500<h){
   g.drawImage(coastChart(),x-4050*sx,y-4050*sz,sx*8100,sz*8100)
   const line=(pairs,c,k)=>{path(g,pairs.map(([u,v])=>[x+u*sx,y+v*sz]));ink(g,c,k)}
   for(const r of roads)line(r,'#e9d6ba',1.4)
   line(causewayRoute,'#ffbb71',2.2)
   for(const z of [-1270,-1040])line([[-1140,z],[1510,z]],'#e0f0ff',2.4)
 }
 for(const site of cities){
   const [x,y]=xy(site),u=width/(site.ref.east*69),v=height/(site.ref.north*36)
   if(surveyed(site)&&x+u*20000>0&&x-u*20000<w&&y+v*20000>0&&y-v*20000<h){
     const data=surveyFor(site)
     if(data){
       drawSurvey(g,data,x,y,u,v,zoom)
       surveys.push({site,data,x,y,u,v})
       continue
     }
     if(request)requestSurvey(site).then(a=>{if(a)request()})
   }
   if(x+u*2000<0||x-u*2000>w||y+v*2200<0||y-v*2200>h)continue
   const form=urbanForm(site)
   g.save();g.translate(x,y);g.scale(u,v)
   g.beginPath();form.fill(g);g.fillStyle='#293349';g.fill()
   for(const main of [false,true]){
     g.beginPath();form.stroke(g,main)
     ink(g,main?'#f7d0a8':'#7a8f9c',(main?1.4:.52)/u)
   }
   g.fillStyle='#c4cede';g.fillRect(-1570,-2008,3140,76)
   g.restore()
 }
 return surveys
}
function compass(g,x,y){
 g.save();g.translate(x,y)
 g.fillStyle='#f6f6ff';g.textAlign='center';g.font='bold 10px system-ui';g.fillText('N',0,-15)
 path(g,[[-6,10],[0,-11],[6,10],[0,6],[-6,10]]);g.fill()
 path(g,[[0,-11],[6,10],[0,6]]);g.fillStyle='#50ddcd';g.fill();g.restore()
}
function pilot(g,x,y,a,air){
 g.save();g.translate(x,y);g.rotate(a+PI/2)
 g.lineJoin='round'
 path(g,air?[[0,-14],[2,-10],[2,-3],[13,4],[13,7],[2,3],[1,9],[5,12],[5,14],[0,12],[-5,14],[-5,12],[-1,9],[-2,3],[-13,7],[-13,4],[-2,-3],[-2,-10]]:[[0,-11],[7,8],[0,5],[-7,8]])
 g.closePath();ink(g,'#0d1323',4);g.fillStyle='#f5fbff';g.fill();g.restore()
}
function typeOf(s){
 return s.island?'island':s.city?'city':s.region?'link':s.alt&&s.distance===4800?'nature':'peak'
}
function symbol(g,s,x,y,r,c){
 if(s.city){dot(g,x,y,r+1,c);dot(g,x,y,max(1.15,r*.43),blank,null);return}
 if(s.island){dot(g,x,y,r+2,c);return}
 if(typeOf(s)==='peak')path(g,[[x,y-r-1],[x-r-1,y+r],[x+r+1,y+r]])
 else path(g,[[x,y-r-1],[x-r-1,y],[x,y+r+1],[x+r+1,y]])
 g.closePath();g.fillStyle=c;g.fill();ink(g,blank,1.25)
}
function raster(g,img,l,t,width,height,w,h){
 if(!img.naturalWidth)return
 // Crop before drawing. Some mobile canvas implementations allocate a
 // temporary surface at the requested destination size, including offscreen.
 const a=max(0,l),b=max(0,t),dx=min(w,l+width)-a,dy=min(h,t+height)-b
 if(dx<=0||dy<=0)return
 const u=img.naturalWidth/width,v=img.naturalHeight/height
 g.drawImage(img,(a-l)*u,(b-t)*v,dx*u,dy*v,a,b,dx,dy)
 g.fillStyle='#0a11272f';g.fillRect(a,b,dx,dy)
}
export function drawContinent(g,model){
 const {img,w,h,p,heading,cx,cy,zoom,selected,mode,plan,choice,flight,active,places,points}=model
 const base=atlasBounds(w,h),width=base.width*zoom,height=base.height*zoom
 const l=w/2-cx*width,t=h/2-cy*height
 const box={width,height,l,t,labels:[]}
 const xy=pt=>[l+(pt.lon-67)*width/69,t+(54-pt.lat)*height/36]
 const compact=w<610||h<380
 g.lineJoin='round';g.lineCap='round'
 g.fillStyle='#101528';g.fillRect(0,0,w,h)
 raster(g,img,l,t,width,height,w,h)
 const step=[10,5,2,1,.5,.2,.1,.05,.02,.01,.005].find(v=>v*width/69<(compact?98:168))||.005
 const labelSize=compact?10:w<900?11.5:13
 const lo=67-69*l/width,lat=54+36*t/height
 g.font='600 '+(compact?8:10)+'px ui-monospace,monospace'
 g.fillStyle='#a3c4db98';g.beginPath()
 for(let d=Math.ceil(lo/step)*step;d<lo+69*w/width;d+=step){
   const x=xy({lon:d,lat:0})[0]
   g.moveTo(x,0);g.lineTo(x,h)
   if(x>44&&x<w-68)g.fillText(+d.toFixed(3)+'°E',x+5,15)
 }
 for(let d=Math.floor(lat/step)*step;d>lat-36*h/height;d-=step){
   const y=xy({lon:0,lat:d})[1]
   g.moveTo(0,y);g.lineTo(w,y)
   if(y>54&&y<h-38)g.fillText(+d.toFixed(3)+'°N',5,y-5)
 }
 ink(g,'#c3e2fb1a',.8)
 g.strokeStyle='#aacdf92d';g.strokeRect(l,t,width,height)
 g.save();g.lineCap='round'
 roadLayer(g,box,plan,choice,zoom)
 const surveys=localDetails(g,xy,zoom,width,height,w,h,model.request)
 box.surveys=surveys.map(q=>q.site.id)
 if(flight)route(g,xy,flight,p)
 else if(!plan&&stamp(selected)&&mode!=='all'){
   path(g,[xy(p),xy(selected)]);g.setLineDash([5,5]);ink(g,'#f5fbff9f',1.3);g.setLineDash([])
 }
 g.restore()
 const [px,py]=xy(p)
 points.clear()
 const inside=(x,y)=>x>=0&&x<w&&y>=0&&y<h
 const on=(x,y)=>x>4&&x<w-4&&y>11&&y<h-23
 const occupied=[{x:w-54,y:0,w:54,h:204},{x:px-10,y:py-10,w:20,h:20}]
 const block=(x,y,W,H)=>occupied.some(b=>x<b.x+b.w+2&&x+W+2>b.x&&y<b.y+b.h+2&&y+H+2>b.y)
 const tags=[]
 function tag(s,text,x,y,kind='',priority=false){
   if(!on(x,y))return
   const accent=kind==='hot'||kind==='flight'
   const size=kind==='road'?labelSize-1:labelSize
   g.font=(accent?'800 ':'650 ')+size+'px system-ui'
   const W=round(g.measureText(text).width)+12,H=size+8,G=14
   const opts=[[G,-H/2],[-W-G,-H/2],[-W/2,-H-G],[-W/2,G],[G,-H-9],[-W-G,-H-9],[G,9],[-W-G,9]]
   if(priority)opts.push([G,G+H],[-W-G,G+H],[G,-H*2-G],[-W-G,-H*2-G])
   for(const [a,b] of opts){
     const X=round(x+a),Y=round(y+b)
     if(X<3||X+W>w-4||Y<17||Y+H>h-26||block(X,Y,W,H))continue
     const r={x:X,y:Y,w:W,h:H}
     occupied.push(r)
     if(s)box.labels.push({...r,site:s})
     const colorKey=color[kind]||'#fff'
     if(abs(b)>H*.65&&kind!=='road'){
       path(g,[[x,y],[bounded(x,X,X+W),bounded(y,Y,Y+H)]]);ink(g,accent?'#ff9ec7':'#efffff85',.9)
     }
     g.fillStyle=accent?kind==='hot'?'#c42e65':'#116c73':kind==='road'?'#63472c':'#111629d6'
     g.beginPath()
     if(g.roundRect)g.roundRect(X,Y,W,H,4);else g.rect(X,Y,W,H)
     g.fill()
     g.fillStyle=accent||kind==='city'?'#fff':colorKey
     g.fillText(text,X+6,Y+size+2)
     return
   }
 }
 const cityMode=mode==='roads'||mode==='cities'
 const list=[...places]
 if(zoom>=125)list.push(...islandPorts)
 list.push(islands)
 const selectedIsPin=selected.id==='pin'
 if(selectedIsPin)list.push(selected)
 for(const s of list){
   if(s===islands&&zoom>=125&&s!==selected)continue
   if(!stamp(s))continue
   const [x,y]=xy(s)
   if(!inside(x,y))continue
   const steady=active.includes(s)||s===selected||s.island&&mode!=='roads'||mode==='all'
   if(!steady&&mode==='roads')continue
   const kind=typeOf(s)
   const muted=!steady
   if(!muted)points.set(s,[x,y])
   if(muted){dot(g,x,y,1.9,'#f9faff72',null);continue}
   if(s.corridor&&s!==selected&&zoom<6&&s.id!=='city')continue
   if((s.region==='reef'||s.id==='bay0')&&zoom<195&&s!==selected&&mode!=='links')continue
   if(mode==='all'&&zoom<2.5&&s.region&&!s.park&&s!==selected)continue
   symbol(g,s,x,y,s.city?4:3.25,color[kind])
   if(s!==selected){
     const weight=s===islands?1:s.city?2:s.island?3:s.park?4:5
     tags.push({s,x,y,kind,weight})
   }
 }
 if(flight){
   for(const [i,pt] of [flight.origin,flight.destination].entries())if(stamp(pt)){
     tag(null,!i&&pt.name.endsWith('起点')?pt.name:(i?'终点  ':'起点  ')+pt.name,...xy(pt),i?'hot':'flight',true)
   }
 }
 if(stamp(selected)){
   const [x,y]=xy(selected)
   if(on(x,y)){
     dot(g,x,y,5,color.hot,'white')
     g.beginPath();g.arc(x,y,9,0,PI*2);ink(g,'#fff',1.45)
     if(!flight||selected.name!==flight.destination?.name)tag(selected,selected.name,x,y,'hot',true)
   }
 }
 const nearHome=hypot(...offset(home,p.lon,p.lat))<4800&&zoom<120
 if(inside(px,py))tag(nearHome?islands:null,nearHome?'蔚蓝群岛 · 当前位置':'我的位置',px,py,'flight',true)
 for(const {s,x,y,kind,weight} of tags.sort((a,b)=>a.weight-b.weight)){
   if(s===islands&&nearHome)continue
   if(mode==='all'&&zoom<1.65&&kind==='peak'&&!['k2','everest','kailash','namtso','gongga'].includes(s.id))continue
   if(flight&&[flight.destination?.name,flight.origin?.name].includes(s.name))continue
   if(!s.city&&compact&&zoom<1.75&&mode==='all'&&weight>3)continue
   tag(s,s.name,x,y,kind,s.city||s.island)
 }
 if(zoom>=110&&mode!=='roads')for(const city of cities){
   const [x,y]=xy(city)
   const projected=box.surveys.includes(city.id)
   if(!projected&&!inside(x,y))continue
   for(const [idx,mark] of (projected?geoMarks(city):cityLandmarks(city)).entries()){
     const loc={...coordinates(city.ref,mark.x,mark.z),idx,mark,site:city}
     const [a,b]=xy(loc)
     if(!inside(a,b))continue
     symbol(g,loc,a,b,4,color.hot);tag(loc,mark.name,a,b,'link',true)
     points.set(loc,[a,b])
   }
 }
 for(const {data,x,y,u,v} of surveys){
   const points=[]
   for(const [labels,kind] of [[data.places,'city'],[zoom>410&&data.names,'road']]){
     if(!labels)continue
     for(const [name,[a,b]] of Object.entries(labels)){
       const X=x+a*u,Y=y+b*v
       if(!on(X,Y)||points.some(([hx,hy])=>hypot(hx-X,hy-Y)<(kind==='road'?78:zoom<250?129:91)))continue
       tag(null,name,X,Y,kind);points.push([X,Y])
     }
   }
 }
 const codes=[]
 if(mode==='roads'||zoom>=1.6||!compact&&cityMode)for(const r of highways()){
   const i=r.n>>1
   const [x,y]=xy({lon:r.lon[i],lat:r.lat[i]})
   if(!on(x,y)||codes.some(m=>m.code===r.code&&hypot(m.x-x,m.y-y)<186))continue
   codes.push({code:r.code,x,y});tag(null,r.code,x,y,'road')
 }
 if(inside(px,py))pilot(g,px,py,heading,!!flight)
 compass(g,w-27,26)
 const kmPerPx=111.32*cos((54-36*cy)*deg)*69/width
 const n=10**Math.floor(Math.log10((compact?57:100)*kmPerPx))
 const km=n*[5,2,1].find(f=>f*n/kmPerPx<=(compact?60:104))
 const span=km/kmPerPx
 g.fillStyle='#0d1124e8';g.fillRect(0,h-24,w,24)
 g.fillStyle='#f4f7ff';g.font='bold '+(compact?10:11)+'px system-ui';g.textAlign='right'
 g.fillText(zoom.toFixed(1)+'×',w-10,h-7)
 g.fillRect(w-60-span,h-11,span,2)
 for(const e of [0,span])g.fillRect(w-60-e,h-15,1.8,6)
 g.fillText(km<1?round(km*1000)+' m':km+' km',w-69-span,h-7)
 g.textAlign='left'
 return box
}
