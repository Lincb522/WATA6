// Spatial indexes use city-relative metres and never need to be rebuilt on
// floating origin shifts. Each drawn segment, surface query and AI lane uses
// the same endpoints. Road widths are class estimates, not surveyed lanes.
const {abs,min,max,floor,hypot,atan2}=Math
const indexes=new WeakMap()
const key=(x,z)=>x*4096+z
const size=200
export const halfWidth=[9.4,8.7,7.6,6.6,5.3,3.8]
// The game airport includes the approach lighting beyond each threshold.
// Use the nearest point of a building's box, not its centroid. A tall
// facade at the end of a long block must not intersect the glide path.
export function apron(x,z,rx=0,rz=0){
 const u=abs(x)-rx,v=abs(z+1970)-rz
 return u<1660&&v<340||u<2270&&v<213
}
export function approachCap(x,z,w,d){
 const u=abs(x)-w*.5,v=abs(z+1970)-d*.5
 const run=max(0,u-1570)
 if(u>7900||v>255+run*.088)return Infinity
 return max(7,12+run*.012)
}
export function surveyRoads(data){
 if(indexes.has(data))return indexes.get(data)
 const grid=new Map()
 function insert(left,top,right,bottom,item){
   for(let i=floor(left/size);i<=floor(right/size);i++)
     for(let j=floor(top/size);j<=floor(bottom/size);j++){
       const k=key(i,j)
       if(!grid.has(k))grid.set(k,{roads:[],blocks:[]})
       const c=grid.get(k)
       ;(item.row?c.blocks:c.roads).push(item)
     }
 }
 let id=0
 for(const row of data.roads){
   for(let i=1;i+3<row.length;i+=2){
     const x=row[i],z=row[i+1],X=row[i+2],Z=row[i+3]
     if(apron((x+X)*.5,(z+Z)*.5))continue
     const length=hypot(X-x,Z-z)
     if(length<.5)continue
     const edge={x,z,X,Z,id:id++,k:row[0],length,u:(X-x)/length,v:(Z-z)/length,half:halfWidth[row[0]]}
     insert(min(x,X),min(z,Z),max(x,X),max(z,Z),edge)
   }
 }
 const blocks=[]
 for(const row of data.buildings){
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
   for(let i=1;i<row.length;i+=2){
     left=min(left,row[i]);top=min(top,row[i+1]);right=max(right,row[i]);bottom=max(bottom,row[i+1])
   }
   const x=(left+right)/2,z=(top+bottom)/2
   if(apron(x,z,(right-left)*.5,(bottom-top)*.5)||left>=right||top>=bottom)continue
   const box={x,z,w:right-left,d:bottom-top,row,id:blocks.length}
   blocks.push(box);insert(left,top,right,bottom,box)
 }
 function nearby(x,z,r,kind='roads'){
   const result=new Set()
   for(let i=floor((x-r)/size);i<=floor((x+r)/size);i++)
     for(let j=floor((z-r)/size);j<=floor((z+r)/size);j++){
       const c=grid.get(key(i,j))
       if(c)for(const a of c[kind])result.add(a)
     }
   return result
 }
 function contains(x,z,r=0){
   for(const b of nearby(x,z,r,'blocks')){
     if(abs(b.x-x)>b.w*.5+r||abs(b.z-z)>b.d*.5+r)continue
     let inside=false
     const p=b.row
     for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
       const u=p[i],v=p[i+1],dx=p[j]-u,dz=p[j+1]-v
       if((v>z)!==(p[j+1]>z)&&x<u+(z-v)*dx/dz)inside=!inside
       if(r>0){
         const q=min(1,max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
         if((x-u-dx*q)**2+(z-v-dz*q)**2<r*r)return true
       }
     }
     if(inside)return true
   }
   return false
 }
 function nearest(x,z,r=800,spawn=false,marks=[]){
   let best=Infinity,out
   for(const e of nearby(x,z,r)){
     const n=spawn?min(22,e.length*.4):0
     const t=max(n,min(e.length-n,(x-e.x)*e.u+(z-e.z)*e.v))
     const X=e.x+e.u*t,Z=e.z+e.v*t
     const distance=hypot(X-x,Z-z)
     if(distance>r||apron(X,Z))continue
     const score=distance+(spawn?(e.k===0?65:e.k>3?21:0)+max(0,48-e.length)*1.09:0)
     if(score>=best)continue
     if(spawn&&(contains(X,Z,3)||marks.some(a=>hypot(a.x-X,a.z-Z)<(a.kind==='potala'?128:65))))continue
     const dir=e.u>=0?1:-1
     out={x:X,z:Z,t:t/e.length,edge:e,a:atan2(e.v*dir,e.u*dir),distance}
     best=score
   }
   return out
 }
 function onRoad(x,z){
   const c=grid.get(key(floor(x/size),floor(z/size)))
   const a=x/size-floor(x/size),b=z/size-floor(z/size)
   const list=min(a,b,1-a,1-b)>.05?c?.roads:nearby(x,z,10)
   if(list)for(const e of list){
     const t=max(0,min(e.length,(x-e.x)*e.u+(z-e.z)*e.v))
     if((x-e.x-e.u*t)**2+(z-e.z-e.v*t)**2<e.half**2)return true
   }
   return false
 }
 const byPoint=new Map()
 function junction(x,z){
   const k=x*100000+z
   if(!byPoint.has(k)){
     const links=[]
     for(const e of nearby(x,z,2.5)){
       if(hypot(x-e.x,z-e.z)<2.5)links.push({e,dir:1})
       if(hypot(x-e.X,z-e.Z)<2.5)links.push({e,dir:-1})
     }
     byPoint.set(k,links)
   }
   return byPoint.get(k)
 }
 // A* on actual connected endpoints. Never draw a fictitious link if two
 // road components cannot be reached via the source street network.
 let previous
 function path(x,z,goal){
   const start=nearest(x,z,32)||nearest(x,z,160)||nearest(x,z)
   const end=nearest(goal.x,goal.z,32)||nearest(goal.x,goal.z)
   if(!start||!end)return []
   if(start.edge===end.edge)return [[x,z],[start.x,start.z],[end.x,end.z]]
   if(previous?.edge===start.edge&&goal===previous.goal)return previous.path.length?[[x,z],[start.x,start.z],...previous.path]:[]
   const heap=[],cost=new Map()
   function offer(x,z,dist,prev){
     const k=x*100000+z
     if((cost.get(k)??Infinity)<=dist)return
     cost.set(k,dist)
     const entry={x,z,dist,k,prev,rank:dist+hypot(x-end.x,z-end.z)}
     let i=heap.length
     while(i>0){
       const parent=(i-1)>>1
       if(heap[parent].rank<=entry.rank)break
       heap[i]=heap[parent];i=parent
     }
     heap[i]=entry
   }
   const e=start.edge
   offer(e.x,e.z,start.t*e.length);offer(e.X,e.Z,(1-start.t)*e.length)
   while(heap.length){
     const top=heap[0],tail=heap.pop()
     if(heap.length){
       let i=0
       while(2*i+1<heap.length){
         let child=2*i+1
         if(heap[child+1]?.rank<heap[child].rank)child++
         if(tail.rank<=heap[child].rank)break
         heap[i]=heap[child];i=child
       }
       heap[i]=tail
     }
     if(cost.get(top.k)<top.dist)continue
     for(const {e,dir} of junction(top.x,top.z)){
       if(e===end.edge){
         const route=[[end.x,end.z]]
         for(let p=top;p;p=p.prev)route.push([p.x,p.z])
         previous={edge:start.edge,goal,path:route.reverse()}
         return [[x,z],[start.x,start.z],...previous.path]
       }
       offer(dir>0?e.X:e.x,dir>0?e.Z:e.z,top.dist+e.length,top)
     }
   }
   previous={edge:start.edge,goal,path:[]}
   return []
 }
 const index={blocks,nearby,onRoad,nearest,contains,junction,path}
 indexes.set(data,index)
 return index
}
