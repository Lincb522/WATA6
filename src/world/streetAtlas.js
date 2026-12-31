import {nextTurn} from './surveyJunction.js'
import {cityStrip} from './continent.js'
import {cityChannel} from './riverBend.js'
import {urbanForm} from './urbanForm.js'
import {surveyFor,publishedMarks,drawSurvey} from './citySurvey.js'
import {surveyRoads,apron} from './surveyRoads.js'
const {min,max,abs,round,hypot}=Math

// Nearest point on a *rendered* street segment. In a district with a
// winding bank the nearest nominal grid line may not even exist.
function nearest(form,x,z){
 let best=Infinity,edge,t=0
 for(const e of form.edges){
   const {a,b}=e,dx=b.x-a.x,dz=b.z-a.z
   const u=min(1,max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
   const d=(x-a.x-u*dx)**2+(z-a.z-u*dz)**2
   if(d<best){best=d;edge=e;t=u}
 }
 const {a,b}=edge
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,t,edge}
}
export function snapStreet(x,z,site){
 const data=surveyFor(site)
 if(data){
   const p=surveyRoads(data).nearest(x,z)
   return p?{x:p.x,z:p.z,name:apron(x,z)?'航站楼':'街道标记'}:null
 }
 if(z< -1690)return {x:0,z:-1740,name:'航站楼'}
 const p=nearest(urbanForm(site),x,z)
 return {x:p.x,z:p.z,name:'街区标记'}
}

// The moving start changes every frame. Build a shortest-path tree from
// the user's destination once and reuse it until the goal changes.
const routes=new WeakMap()
function directions(form,goal){
 const previous=routes.get(form)
 if(previous&&goal.x===previous.x&&goal.z===previous.z)return previous
 const target=nearest(form,goal.x,goal.z)
 const cost=new Float64Array(form.corners.length).fill(Infinity)
 const next=new Int16Array(cost.length).fill(-1)
 const queued=new Uint8Array(cost.length)
 const {a,b,length}=target.edge
 const queue=[a,b]
 queued[a.id]=queued[b.id]=1
 cost[a.id]=length*target.t;cost[b.id]=length*(1-target.t)
 for(let k=0;k<queue.length;k++){
   const vertex=queue[k]
   queued[vertex.id]=0
   for(const e of vertex.links){
     const other=vertex===e.a?e.b:e.a
     const d=cost[vertex.id]+e.length
     if(d>=cost[other.id]-1e-6)continue
     cost[other.id]=d;next[other.id]=vertex.id
     if(!queued[other.id]){queue.push(other);queued[other.id]=1}
   }
 }
 const result={x:goal.x,z:goal.z,target,cost,next}
 routes.set(form,result)
 return result
}
export function cityPath(at,goal){
 const data=surveyFor(at.site)
 if(data)return surveyRoads(data).path(at.x,at.z,goal)
 const form=urbanForm(at.site),path=[[at.x,at.z]]
 const {target,cost,next}=directions(form,goal)
 const start=at.z< -1700?nearest(form,0,-1700):nearest(form,at.x,at.z)
 const add=(x,z)=>{const p=path.at(-1);if(hypot(p[0]-x,p[1]-z)>.01)path.push([x,z])}
 if(at.z< -1700)add(0,at.z)
 add(start.x,start.z)
 if(start.edge!==target.edge){
   const {a,b,length}=start.edge
   let vertex=cost[a.id]+length*start.t<=cost[b.id]+length*(1-start.t)?a:b
   while(vertex){
     add(vertex.x,vertex.z)
     vertex=form.corners[next[vertex.id]]
   }
 }
 add(target.x,target.z)
 if(goal.z< -1700)add(0,-1740)
 else path[path.length-1]=[goal.x,goal.z]
 return path
}
export function waypointLine(g,path,width){
 if(!path?.length)return
 g.beginPath()
 for(const p of path)g.lineTo(...p)
 g.lineWidth=width*1.7;g.strokeStyle='#150f28';g.lineJoin='round';g.stroke()
 g.lineWidth=width;g.strokeStyle='#ff5189';g.stroke()
 g.fillStyle='#ffdf90';g.beginPath();g.arc(...path.at(-1),width*1.66,0,7);g.fill()
}
export function cityDrawing(g,w,h,at,obstacles,heading,goal,view){
 const base=min(w/4600,(h-42)/3860),s=base*view.zoom
 const l=w/2-view.x*s,t=h/2-view.z*s
 const labels=[]
 g.fillStyle='#172439';g.fillRect(0,0,w,h)
 g.save()
 g.translate(l,t);g.scale(s,s)
 g.fillStyle='#294437';g.fillRect(-2580,-2300,5160,4700)
 const data=surveyFor(at.site)
 const form=data?null:urbanForm(at.site)
 if(data)drawSurvey(g,data,0,0,1,1,400)
 else{
 g.fillStyle='#34425a';g.beginPath();form.fill(g);g.fill();cityChannel(g,at.site)
 g.fillStyle='#4c6664';g.fillRect(-1600,-2090,3200,385)
 g.lineCap='round'
 for(const main of [false,true]){
   g.lineWidth=main?18:13;g.strokeStyle=main?'#c3c6c2':'#859299'
   g.beginPath();form.stroke(g,main);g.stroke()
 }
 g.fillStyle='#d4d0c0';g.fillRect(-10,-1920,20,301)
 }
 g.fillStyle='#1a1c2c';g.fillRect(-1570,cityStrip-38,3140,76)
 g.fillStyle='#ffe8a1'
 for(let i=-1540;i<=1540;i+=63)g.fillRect(i,cityStrip-4,32,8)
 if(!data)for(const o of obstacles){
   if(o.y-o.h*.5>1.6)continue
   g.fillStyle=o.h>55?'#7b84a2':o.h<2?'#509670':'#535e79'
   if(o.hull){
     g.beginPath()
     for(let j=0;j<24;j+=6)g.lineTo(o.x+o.hull[j],o.z+o.hull[j+2])
     g.closePath();g.fill()
   }else g.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d)
 }
 if(!data){g.fillStyle='#f6b75d';g.fillRect(-5,0,10,1710)}
 const route=goal?cityPath(at,goal):null
 if(route)waypointLine(g,route,4/s)
 g.restore()
 function label(name,x,z){
   const X=x*s+l,Y=t+z*s
   if(X<10||X>w-14||Y<26||Y>h-29)return
   g.font='bold '+(w>480?12:10)+'px system-ui';g.textAlign='center'
   const a=g.measureText(name).width+12
   g.fillStyle='#0b1022e1';g.fillRect(X-a/2,Y-10,a,19)
   g.fillStyle='#fdd396';g.fillText(name,X,Y+4)
 }
 label('✈  '+at.site.name+'机场',0,cityStrip)
 if(view.zoom<1.85)label(at.site.district,450,-390)
 for(const [idx,mark] of publishedMarks(at.site).entries()){
   const x=l+s*mark.x,y=t+s*mark.z
   if(x<0||x>w||y<25||y>h-26)continue
   g.fillStyle='#ff7aa6'
   g.beginPath();g.arc(x,y,4,0,Math.PI*2);g.fill()
   if(view.zoom<=1.85){labels.push({mark,idx,x:x-10,y:y-10,w:20,h:20});continue}
   g.font='bold '+(w>480?12:10)+'px system-ui';g.textAlign='left'
   const W=g.measureText(mark.name).width+12
   const X=Math.max(0,Math.min(w-W,x+(idx===0||idx===2?-W-10:10)))
   let Y=y-10
   while(labels.some(r=>X<r.x+r.w&&X+W>r.x&&Y<r.y+r.h&&Y+20>r.y))Y+=21
   g.strokeStyle='#ffaecc';g.lineWidth=1.3;g.beginPath();g.moveTo(x,y);g.lineTo(X+W/2,Y+10);g.stroke()
   g.fillStyle='#702441';g.fillRect(X,Y,W,19)
   g.fillStyle='#ffedf7';g.fillText(mark.name,X+6,Y+14)
   labels.push({mark,idx,x:X,y:Y,w:W,h:19},{mark,idx,x:x-9,y:y-9,w:18,h:18})
 }
 if(view.zoom<=1.85&&!data){
   for(const [name,x,z] of [['南路',0,1360],['西区',-930,-240],['东区',980,270]]){
     const point=form.point(x,z)
     const p=nearest(form,point.x,point.z)
     label(name,p.x,p.z)
   }
 }
 if(data){
   const cells=new Set()
   for(const [name,[x,z]] of Object.entries(view.zoom>2?data.names:data.places)){
     const u=l+s*x,v=t+s*z
     if(u<24||u>w-24||v<44||v>h-43)continue
     const key=Math.round(u/115)*100+Math.round(v/65)
     if(cells.has(key)||labels.some(q=>u>q.x-32&&u<q.x+q.w+32&&v>q.y-16&&v<q.y+q.h+16))continue
     label(name,x,z);cells.add(key)
   }
 }
 if(goal){
   const x=l+goal.x*s,y=t+goal.z*s
   if(!route.length){g.fillStyle='#ff7896';g.beginPath();g.arc(x,y,6,0,7);g.fill()}
   const top=y>67?-28:28
   label(goal.name,goal.x,goal.z+top/s)
   labels.unshift({cancel:true,x:x-18,y:y+top-10,w:36,h:20},{cancel:true,x:x-10,y:y-10,w:20,h:20})
 }
 if(!at.remote){
 g.save();g.translate(l+at.x*s,t+at.z*s);g.rotate(heading+Math.PI*.5)
 g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath()
 g.lineWidth=3;g.strokeStyle='#0e1522';g.stroke();g.fillStyle='#67ffdd';g.fill()
 g.restore()
 }
 g.fillStyle='#0c1122e6';g.fillRect(0,0,w,24);g.fillRect(0,h-26,w,26)
 g.textAlign='left';g.fillStyle='#ffcf93';g.font='bold 12px system-ui'
 const help=at.remote?'街区预览':!goal?'点街道或地标导航':!route.length?'道路未连通，请重选':
    (w>405?nextTurn(route,heading)+'   ·   ':'')+'点标记取消导航'
 g.fillText(at.site.name+'   /   '+help,10,16)
 g.textAlign='right';g.fillText('↑ N    '+view.zoom.toFixed(1)+' ×',w-10,16)
 if(data){g.textAlign='left';g.fillText('© OpenStreetMap · OpenFreeMap',9,h-8);g.textAlign='right'}
 g.fillText(Math.round(64/s)+' m',w-88,h-8);g.fillRect(w-76,h-14,64,3)
 return {l,t,s,labels,remote:!!at.remote}
}
