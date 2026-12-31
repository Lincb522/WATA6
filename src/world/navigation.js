import {causewayRoute} from "./causeway.js"
import {surveyGround,drawSurvey} from './atlas.js'
import {viewport} from '../viewport.js';
import {heightAt,roads,hubs,crossings} from './geo.js'
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const edges=roads.flatMap(r=>r.slice(1).map((b,i)=>[r[i],b]))
const graph=new Map()
for(const [a,b] of edges)for(const [p,q] of [[a,b],[b,a]]){
 const key=p.join()
 if(!graph.has(key))graph.set(key,[])
 graph.get(key).push(q)
}
export function project(x,z){
 let best=Infinity,edge,point
 for(const [a,b] of edges){
   const dx=b[0]-a[0],dz=b[1]-a[1],k=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
   const q=[a[0]+dx*k,a[1]+dz*k],d=dist(q,[x,z])
   if(d<best){best=d;point=q;edge=[a,b]}
 }
 return {point,edge,best}
}
// Dijkstra seeded at the perpendicular foot on the current road segment.
export function pathTo(x,z,hub){
 const {point,edge}=project(x,z)
 const frontier=edge.map(p=>({p,cost:dist(point,p),path:[point,p]})),seen=new Set()
 while(frontier.length){
   frontier.sort((a,b)=>a.cost-b.cost)
   const {p,cost,path}=frontier.shift(),key=p.join()
   if(seen.has(key))continue
   seen.add(key)
   if(p[0]===hub.x&&p[1]===hub.z)return path
   for(const q of graph.get(key))frontier.push({p:q,cost:cost+dist(q,p),path:[...path,q]})
 }
 return [[hub.x,hub.z]]
}
export const lengthOf=points=>points.slice(1).reduce((sum,p,i)=>sum+dist(p,points[i]),0)
export const byId=id=>hubs.find(h=>h.id===id)
export const docks={port:[-160,105],lighthouse:[500,1100]}
export const metres=n=>n>999?(n/1000).toFixed(1)+' km':Math.round(n)+' m'
export function planRoute(d,h){
 const {x,z}=d.world
 if(!h)return []
 if(d.world.foot||d.region==='mesa'){
   if(h.id!=='pin')return [[x,z],...pathTo(x,z,h)]
   // Split the destination segment at the marker. Either endpoint may
   // be cheaper, and points on one straight road need no detour.
   const start=project(x,z),end=project(h.x,h.z)
   const paths=end.edge.map(([a,b])=>[...pathTo(x,z,{x:a,z:b}),end.point])
   if(start.edge[0]===end.edge[0]&&start.edge[1]===end.edge[1])paths.push([start.point,end.point])
   return [[x,z],...paths.sort((a,b)=>lengthOf(a)-lengthOf(b))[0],[h.x,h.z]]
 }
 if(d.region==='alps')return [[x,z],h.id==='airfield'?[400,-1040]:[h.x,h.z]]
 return [[x,z],docks[h.id]||[h.x,h.z]]
}
export function nextTurn(d,path){
 if(path.length<2)return null
 const {x,z,a}=d.world
 const p=path.slice(1).find(p=>dist(p,[x,z])>Math.max(9,d.speed*1.1))||path.at(-1)
 const angle=Math.atan2(p[1]-z,p[0]-x)-(d.world.foot?d.world.viewYaw??a:a)
 return Math.atan2(Math.sin(angle),Math.cos(angle))
}
export function cartography(buildings,traffic,fronts=[]){
 const raster=document.createElement('canvas'),c=raster.getContext('2d'),size=raster.width=raster.height=640
 const im=c.createImageData(size,size),heights=new Float32Array(size*size),span=7520
 for(let j=0;j<size;j++)for(let i=0;i<size;i++)heights[j*size+i]=heightAt((i/size-.5)*span,(j/size-.5)*span)
 surveyGround(c,heights,im,size)
 const line=(ctx,pts,col,width)=>{
   ctx.beginPath();for(const [x,z] of pts)ctx.lineTo(x,z)
   ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()
 }
 // Keep a single local relief layer. Dragging cancels stale work; the
 // route, icons and roads remain interactive on top of the overview.
 let pending,detail,delay,raf
 function relief(g,canvas,view,x,z,extent){
   const key=[x,z,extent].join(',')
   if(pending&&key!==pending){
     clearTimeout(delay);cancelAnimationFrame(raf);pending=null
   }
   if(extent>=3100){canvas.dataset.detail='overview';return}
   if(detail?.key===key){
     g.drawImage(detail.tile,x-extent/2,z-extent/2,extent,extent)
     canvas.dataset.detail='ready'
     return
   }
   if(pending===key)return
   pending=key;canvas.dataset.detail='pending'
   delay=setTimeout(()=>{
     const n=384,step=extent/n,field=new Float32Array(n*n)
     let j=0
     function sample(){
       if(key!==pending||!canvas.getClientRects().length){pending=null;return}
       const until=performance.now()+4
       do{
         const b=z+(j+.5-n/2)*step
         for(let i=0;i<n;i++)field[j*n+i]=heightAt(x+(i+.5-n/2)*step,b)
         j++
       }while(j<n&&performance.now()<until)
       if(j<n){raf=requestAnimationFrame(sample);return}
       const tile=document.createElement('canvas')
       tile.width=tile.height=n
       const ctx=tile.getContext('2d')
       surveyGround(ctx,field,ctx.createImageData(n,n),n,step)
       detail={key,tile};pending=null;view.redraw?.()
     }
     sample()
   },95)
 }
 function draw(canvas,d,route,visited,goal,full=false,view={x:0,z:-90,scale:1}){
   const link=full||d.world.x>1250||d.world.z< -2900
   const rect=viewport.rect(canvas)
   if(!rect.width)return
   const ratio=Math.min(2,devicePixelRatio||1),width=Math.round(rect.width*ratio),height=Math.round(rect.height*ratio)
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   const g=canvas.getContext('2d'),w=d.world
   g.setTransform(1,0,0,1,0,0);g.fillStyle='#161532';g.fillRect(0,0,width,height)
   const zoom=full?Math.min(width/4340,height/3590)*view.scale:width/(w.foot?180:d.region==='mesa'?580:d.region==='reef'?1450:2890)
   const x=full?view.x:w.x,z=full?view.z:w.z,u=ratio/zoom
   const lens=w.foot?w.viewYaw??w.a:w.a
   if(full){view.unit=u;canvas.dataset.center=x.toFixed(2)+','+z.toFixed(2)}
   g.translate(width/2,height/2)
   if(!full)g.rotate(-Math.PI*.5-lens)
   g.scale(zoom,zoom);g.translate(-x,-z);g.drawImage(raster,-span/2,-span/2,span,span)
   if(full)relief(g,canvas,view,x,z,Math.max(rect.width,rect.height)*u+u*4)
   g.lineCap=g.lineJoin='round'
   drawSurvey(g,u,{x,z},rect,w,buildings,full,line)
   if(link){
     line(g,causewayRoute,'#111229',Math.max(20,4.2*u))
     line(g,causewayRoute,'#f7c279',Math.max(15,2.3*u))
   }
   for(const r of roads)line(g,r,'#201e32',Math.max(17,4.1*u))
   for(const r of roads)line(g,r,'#e5e0e5',Math.max(12,2.15*u))
   if(u<1.48){
     g.setLineDash([4,4]);for(const r of roads)line(g,r,'#967653',Math.max(.18,.72*u));g.setLineDash([])
   }
   if(full&&u<1.6&&Math.abs(z)<rect.height*u/2+60){
     // The map and the awnings use the same list, including the closing
     // schedule. The clickable marker sits on the street side of each shop.
     g.fillStyle='#f8eed3'
     for(const v of crossings)for(let j=-6;j<6;j++)g.fillRect(v-1.43,(j+.5)*.86-.21,2.86,.42)
     let last=-Infinity
     for(const a of fronts){
       if(Math.abs(x-a.x)>rect.width*u/2+30)continue
       const tint=a.closed?'#9891a0':a.tint
       g.fillStyle=tint;g.strokeStyle='#151328';g.lineWidth=.85*u
       g.fillRect(a.x-a.w*.38,a.z-1.8,a.w*.76,1.8)
       g.beginPath();g.arc(a.x,a.z,3.3*u,0,2*Math.PI);g.fill();g.stroke()
       if(u>.67||a.x-last<68*u||hubs.some(h=>Math.abs(h.x-a.x)<56*u&&Math.abs(h.z-a.z)<35*u))continue
       last=a.x
       g.save();g.translate(a.x,a.z-9*u);g.scale(u,u)
       g.font='bold 10px system-ui';g.textAlign='center';g.lineWidth=3
       const title=a.name+(a.closed?' · 休':'')
       g.strokeText(title,0,0);g.fillText(title,0,0);g.restore()
     }
   }
   if(route.length>1){
     if(!d.world.foot&&d.region!=='mesa')g.setLineDash([7*u,5*u])
     line(g,route,'#35271699',6*u);line(g,route,'#ff4090',3.2*u);g.setLineDash([])
   }
   if(!full||u<3.5){
     for(const car of traffic){
       if(Math.abs(car.x-x)>rect.width*u||Math.abs(car.z-z)>rect.width*u)continue
       g.fillStyle=car.y<0?'#ade3e7':'#201731'
       g.beginPath();g.arc(car.x,car.z,2*u,0,7);g.fill()
     }
   }
   if(w.park){
     const {x:a,z:b}=w.park
     g.save();g.translate(a,b);g.scale(u,u);g.fillStyle='#69eff2';g.fillRect(-7,-7,14,14)
     g.fillStyle='#0b2231';g.font='bold 11px system-ui';g.textAlign='center';g.fillText('P',0,4);g.restore()
   }
   if(goal==='pin'&&route.length){
     const [a,b]=route.at(-1)
     g.beginPath();g.arc(a,b,6*u,0,7);g.fillStyle='#ff4080';g.fill();g.strokeStyle='#fff';g.lineWidth=2*u;g.stroke()
   }
   for(const h of hubs){
     const active=goal===h.id
     g.beginPath();g.arc(h.x,h.z,(active?7:4.5)*u,0,7)
     g.fillStyle=active?'#ff629b':visited.has(h.id)?'#86ffdb':'#f3f7f6';g.fill();g.lineWidth=2*u;g.strokeStyle='#122c39';g.stroke()
     if(full){
       g.save();g.translate(h.x,h.z);g.scale(u,u)
       g.textAlign='center';g.font='bold '+(rect.width<465?'10':'12')+'px system-ui';g.lineWidth=3.5;g.strokeStyle='#112735'
       const dy=h.id==='village'||h.id==='wind'?-13:22
       g.strokeText(h.name,0,dy);g.fillText(h.name,0,dy);g.restore()
     }
   }
   for(const a of w.responders||[]){
     g.beginPath()
     const r=(a.type==='car'?4.6:3.2)*u
     g.arc(a.x,a.z,r,0,7)
     g.fillStyle=a.type==='gang'?'#e850f1':a.type==='car'&&Math.sin(w.time*9)>0?'#ff456b':'#38baff'
     g.fill();g.strokeStyle='#170c24';g.lineWidth=1.4*u;g.stroke()
   }
   g.translate(w.x,w.z);g.rotate(w.a);g.scale(u,u)
   g.beginPath();g.moveTo(11,0);g.lineTo(-8,-7);g.lineTo(-4,0);g.lineTo(-8,7);g.closePath()
   g.fillStyle='#ffffff';g.strokeStyle='#152c36';g.lineWidth=3;g.stroke();g.fill()
   if(!full){
     g.setTransform(ratio,0,0,ratio,rect.width*ratio*.5,rect.height*ratio*.5)
     g.font='bold 10px system-ui';g.fillStyle='#fff';g.textAlign='center'
     const r=Math.min((rect.width*.5-9)/Math.abs(Math.cos(lens)),(rect.height*.5-9)/Math.abs(Math.sin(lens)))
     g.fillText('N',-Math.cos(lens)*r,Math.sin(lens)*r+3)
   }else{
     const metres=[5,10,20,25,50,100,200,250,500,1000,2000].filter(v=>v/u<rect.width*.23).at(-1)||5
     const px=metres/u
     g.setTransform(ratio,0,0,ratio,14*ratio,22*ratio)
     g.fillStyle='#0e1228cc';g.fillRect(-6,-14,px+13,28)
     line(g,[[0,3],[0,8],[px,8],[px,3]],'#f8edf1',1.6)
     g.fillStyle='#fff';g.font='bold 10px system-ui';g.fillText(metres>=1000?metres/1000+' km':metres+' m',0,0)
   }
 }
 return draw
}
const {abs}=Math
