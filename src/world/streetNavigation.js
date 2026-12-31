import {localRisk,hazardWater} from '../hazardMath.js'
// Actors steer locally in open streets. Only a blocked segment needs a
// bounded A* search. Scratch buffers are shared between searches.
const {hypot,min,max,abs,cos,sin}=Math
const radius=20,width=radius*2+1,count=width**2,mid=(count-1)/2,cell=1.04
const steps=[1,-1,width,-width,width+1,width-1,-width+1,-width-1]

export function streetNavigation(floor,blocked){
 const height=new Float32Array(count),cost=new Float32Array(count),rank=new Float32Array(count)
 const from=new Int16Array(count),state=new Uint8Array(count),open=new Int16Array(count)
 const metrics={plans:0,expanded:0,detours:0,refuges:0,deferrals:0}
 const reserved=[]
 let budget=0,escapes=4
 function begin(){budget=3;escapes=4;reserved.length=0}
 function clear(x,z,y){
   const h=floor(x,z)
   return h>=-.32&&abs(h-y)<.35&&!blocked(x,z,h)?h:NaN
 }
 function straight(a,b,limit=Infinity){
   const dx=b.x-a.x,dz=b.z-a.z,len=hypot(dx,dz)
   if(len<.001)return true
   const distance=min(limit,len),n=Math.ceil(distance/.43),step=distance/len/n
   let y=a.y
   for(let k=1;k<=n;k++){
     y=clear(a.x+dx*k*step,a.z+dz*k*step,y)
     if(!Number.isFinite(y))return false
   }
   return true
 }
 function route(a,b){
   metrics.plans++
   const X=i=>a.x+cell*(i%width-radius),Z=i=>a.z+cell*(Math.floor(i/width)-radius)
   const distance=i=>hypot(X(i)-b.x,Z(i)-b.z)
   const valid=(i,y)=>{
     if(!state[i]){
       const x=X(i),z=Z(i),h=floor(x,z)
       height[i]=h;state[i]=h<-.32||!Number.isFinite(h)||blocked(x,z,h)?3:1
     }
     return state[i]!==3&&abs(height[i]-y)<.35
   }
   state.fill(0);cost.fill(Infinity)
   open[0]=mid;rank[mid]=cost[mid]=0;height[mid]=a.y;state[mid]=1
   let best=mid,near=distance(mid),n=1
   for(let iter=0;n&&iter<245;iter++){
     metrics.expanded++
     let i=0
     for(let j=1;j<n;j++)if(rank[open[j]]<rank[open[i]])i=j
     const k=open[i];open[i]=open[--n];state[k]=2
     const d=distance(k)
     if(d<near){best=k;near=d}
     if(d<cell*.77)break
     if(k<width||k>=count-width||k%width===0||k%width===width-1)continue
     for(const s of steps){
       const j=k+s,diag=abs(s)!==1&&abs(s)!==width
       const c=cost[k]+(diag?1.4142:1)
       if(state[j]===2||c>=cost[j]||!valid(j,height[k]))continue
       if(diag){
         const v=s>0?width:-width
         if(!valid(k+v,height[k])||!valid(k+s-v,height[k]))continue
       }
       // Catch narrow barriers between adjacent walkable cells.
       if(blocked((X(k)+X(j))*.5,(Z(k)+Z(j))*.5,(height[k]+height[j])*.5))continue
       if(cost[j]===Infinity)open[n++]=j
       cost[j]=c;from[j]=k;rank[j]=c+1.065*distance(j)/cell
     }
   }
   const path=[]
   for(let k=best;k!==mid;k=from[k])path.push({x:X(k),z:Z(k)})
   if(path.length)metrics.detours++
   return path
 }
 function next(a,target,time){
   const plan=a.path
   const change=!plan||plan.mode!==target.mode||hypot(target.x-plan.x,target.z-plan.z)>2.4
   if(change||time>=plan.until){
     const visible=straight(a,target,15)
     if(!visible&&!budget)return plan?.mode===target.mode&&plan.points.at(-1)||target
     if(!visible)budget--
     a.path={x:target.x,z:target.z,mode:target.mode,
       until:time+(visible?.23:.85)+(a.id%7)*.021,
       points:visible?[]:route(a,target)}
   }
   const points=a.path.points
   while(points.length&&hypot(a.x-points.at(-1).x,a.z-points.at(-1).z)<.62)points.pop()
   // Skip redundant corners without cutting through a wall.
   if(points.length>1&&straight(a,points.at(-2)))points.pop()
   return points.at(-1)||target
 }
 // Probe only the near end of a possible sightline. A wall right next
 // to a fugitive offers cover; a distant blocked lane need not do so.
 function protectedSpot(x,z,y,dx,dz,d){
   const reach=min(7.7,d-.54)
   for(let t=.38;t<reach;t+=.58){
     if(blocked(x+dx*t/d,z+dz*t/d,y))return true
   }
   return false
 }
 function shelter(a,x,z){
   if(!escapes){metrics.deferrals++;return null}
   escapes--
   const heading=Math.atan2(a.z-z,a.x-x)+(a.id%9-4)*.138
   const initial=hypot(a.x-x,a.z-z)
   let best=-Infinity,goal
   function consider(u,v,y,i,turn){
     const d=hypot(x-u,z-v)
     if(d<min(3.5,initial)||d<initial-1.2)return false
     const cover=d>4&&protectedSpot(u,v,y,x-u,z-v,d)
     // Prefer a nearby protected recess over another exposed block.
     let score=cover?23+.36*min(d,16)-i*.42:min(16,d-initial)+i*.13
     for(const spot of reserved)if((u-spot.x)**2+(v-spot.z)**2<2.56)score-=7
     for(const b of a.peers||[])if(b.escape&&b.fear>0&&
       (u-b.escape.x)**2+(v-b.escape.z)**2<2.56)score-=6
     score-=abs(turn)*.63
     if(score>best){best=score;goal={x:u,z:v,y,cover,mode:'escape',stop:cover?.49:.34}}
     return cover
   }
   for(const turn of [0,.64,-.64,1.17,-1.17,1.7,-1.7,2.16,-2.16]){
     const angle=heading+turn,dx=cos(angle),dz=sin(angle)
     let y=a.y
     for(let i=1;i<=24;i++){
       const u=a.x+dx*i*.64,v=a.z+dz*i*.64,h=clear(u,v,y)
       if(!Number.isFinite(h)){
         if(i>2)consider(u-.64*dx,v-.64*dz,y,i-1,turn)
         break
       }
       y=h
       if(i%8===0&&consider(u,v,y,i,turn))break
     }
   }
   if(goal){reserved.push(goal);if(goal.cover)metrics.refuges++}
   return goal||{x:a.x,z:a.z,mode:'escape'}
 }
 // Compare reachable streets, not a circle around the player. Trace each
 // ray in short steps; an exit across a wall or a drop is not an exit.
 function evacuation(a,s,e){
   if(!escapes){metrics.deferrals++;return null}
   escapes--
   const heading=Math.atan2(s.dz,s.dx)+.095*(a.id%7-3)
   const flood=s.kind==='water',quake=s.kind==='quake'
   let best=-Infinity,goal
   function consider(x,z,y,i,turn,wall){
     const safe=1-localRisk(e,x,z),away=cos(turn)
     const cover=s.cover&&wall
     let score=14*safe+7*away+i*(.24+.15*away)-abs(turn)*.78
     if(cover)score+=s.kind==='plume'?6:14
     if(cover&&i<4)score-=5
     if(quake){
       for(const [u,v] of [[2,0],[-2,0],[0,2],[0,-2]])if(blocked(x+u,z+v,y))score-=5
     }
     if(flood)score+=max(-12,min(12,(y-a.y)*9))-6*max(0,hazardWater(e,x,z)-y)
     for(const b of reserved)if((x-b.x)**2+(z-b.z)**2<3.61)score-=8
     for(const b of a.peers||[])if(b.response?.goal&&
       (x-b.response.goal.x)**2+(z-b.response.goal.z)**2<3.61)score-=7
     if(score>best){best=score;goal={x,y,z,mode:'evacuate',cover,stop:.57}}
   }
   for(const turn of [0,.48,-.48,.95,-.95,1.4,-1.4,1.95,-1.95,2.63,-2.63,Math.PI]){
     const dx=cos(heading+turn)*.55,dz=sin(heading+turn)*.55
     let y=a.y
     for(let i=1;i<=26;i++){
       const x=a.x+i*dx,z=a.z+i*dz,h=clear(x,z,y)
       if(!Number.isFinite(h)){
         if(i>2)consider(x-dx,z-dz,y,i-1,turn,blocked(x,z,y))
         break
       }
       y=h
       if(i===13||i===26)consider(x,z,y,i,turn,false)
     }
   }
   if(goal){reserved.push(goal);if(goal.cover)metrics.refuges++}
   return goal
 }
 return {clear,straight,next,shelter,evacuation,begin,metrics}
}
