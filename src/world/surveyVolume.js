import {capture,bindRanges,connectPart} from './buildingParts.js'
import * as T from 'three'
import {approachCap} from './surveyRoads.js'
const {min,max,hypot,abs,floor,ceil}=Math
// Mesh, collision triangles and close shop fronts use a common footprint.
// Triangulated caps retain concavities that a cuboid or convex hull fills in.
function polygon(b){
 const ring=[]
 for(let j=1;j<b.row.length;j+=2)ring.push(new T.Vector2(b.row[j],b.row[j+1]))
 if(ring[0].equals(ring.at(-1)))ring.pop()
 return ring
}
function shape(b,base){
 const ring=polygon(b),n=ring.length,h=b.height
 if(n<3)return
 const vertices=new Float32Array(n*6),faces=[]
 for(let i=0;i<n;i++){
   const {x,y:z}=ring[i],j=(i+1)%n
   vertices.set([x-b.x,-6,z-b.z,x-b.x,h,z-b.z],6*i)
   faces.push(i*2,i*2+1,j*2+1,i*2,j*2+1,j*2)
 }
 for(const [a,c,d] of T.ShapeUtils.triangulateShape(ring,[]))faces.push(2*a+1,2*d+1,2*c+1)
 const o={x:b.x,z:b.z,w:b.w,d:b.d,y:base,h,vertices,indices:new Uint32Array(faces)}
 connectPart(o,b)
 return o
}
const white=new T.Color(0xffffff),grey=new T.Color(0xb5bdbe)
function build(items,group,material,ground){
 const xyz=[],uv=[],index=[],c=[]
 const vert=(a,y,z,s,t,col=white)=>{xyz.push(a,y,z);uv.push(s,t);c.push(col.r,col.g,col.b)}
 const ledger={i:index}
 for(const b of items){
   const collect=capture(ledger)
   const poly=polygon(b),base=ground(b.x,b.z),h=b.height,top=base+h
   const k=xyz.length/3,n=poly.length,s=b.style*.125+.001
   if(n<3)continue
   for(const p of poly)vert(p.x,top,p.y,.014,.001,grey)
   for(const [a,c,d] of T.ShapeUtils.triangulateShape(poly,[]))index.push(k+a,k+d,k+c)
   for(let i=0;i<n;i++){
     const a=poly[i],b=poly[(i+1)%n],span=a.distanceTo(b),count=max(1,ceil(span/42))
     for(let j=0;j<count;j++){
       const dx=(b.x-a.x)/count,dz=(b.y-a.y)/count
       const x=a.x+j*dx,z=a.y+j*dz
       const q=xyz.length/3,u=s+.123*min(1,span/count/29),t=h/117
       vert(x,base-6,z,s,-6/117,grey);vert(x,top,z,s,t)
       vert(x+dx,top,z+dz,u,t);vert(x+dx,base-6,z+dz,u,-6/117,grey)
       index.push(q,q+1,q+2,q,q+2,q+3)
     }
   }
   collect(b)
 }
 const geo=new T.BufferGeometry()
 for(const [name,array,count] of [['position',xyz,3],['uv',uv,2],['color',c,3]])geo.setAttribute(name,new T.Float32BufferAttribute(array,count))
 geo.setIndex(index);geo.computeVertexNormals()
 const m=new T.Mesh(geo,material)
 bindRanges(ledger,m)
 m.name='楼宇轮廓 · OSM';m.receiveShadow=true;group.add(m)
 return m
}
export function surveyVolume(ctx,network,mobile,ground){
 const {group,material,marks,site}=ctx
 const grid=new Map(),live=new Map()
 const rise=['beijing','lhacity','xian'].includes(site.id)?.53:1
 const size=338
 for(const b of network.blocks){
   const {x,z,id,row}=b
   if(marks.some(m=>hypot(m.x-x,m.z-z)<(m.kind==='potala'?132:m.kind==='bell'?22:58))){
     b.omit=true
     continue
   }
   const seed=abs((Math.imul(floor(x),22571)^Math.imul(floor(z),53789))%10000)
   b.height=row[0]>3?min(636,row[0]):b.w*b.d>6000?10+seed%10:7+3.15*floor((seed/10000)**2*rise*(b.w*b.d>900?18:9))
   b.height=min(b.height,approachCap(x,z,b.w,b.d))
   b.style=seed%4+(b.height>45?0:4)
   const i=floor(x/size),j=floor(z/size),k=i*1024+j
   const tile=grid.get(k)||{x:(i+.5)*size,z:(j+.5)*size,tall:0,items:[]}
   tile.items.push(b)
   tile.tall=max(tile.tall,b.height)
   grid.set(k,tile)
 }
 const fixed=ctx.obstacles.slice()
 let lastX=Infinity,lastZ=Infinity,prevX=Infinity,prevZ=Infinity,list=[]
 function update(x,z,agl){
   if(hypot(prevX-x,prevZ-z)>100){
     prevX=x;prevZ=z
     for(const t of grid.values()){
       t.range=hypot(t.x-x,t.z-z)
       t.cost=t.range-min(1,max(0,(t.range-700)/2400))*t.tall*7-(live.has(t)?77:0)
     }
     list=[...grid.values()].sort((a,b)=>a.cost-b.cost)
     let n=0,cut=0
     for(const t of list){
       if(n>=(mobile?3200:7800)||t.cost>7800&&cut>0)break
       n+=t.items.length;cut++
     }
     list.length=cut
     const keep=new Set(list)
     for(const [t,m] of live){
       if(!keep.has(t)){m.removeFromParent();m.geometry.dispose();live.delete(t)}
       else m.castShadow=t.range<(mobile?320:560)
     }
   }
   const until=performance.now()+(mobile?3:5)
   let count=0
   for(const t of list){
     if(!live.has(t)){
       if(performance.now()>until&&t.range>315)break
       const m=build(t.items,group,material,ground)
       m.castShadow=t.range<(mobile?320:560);live.set(t,m)
     }
     count+=t.items.length
   }
   group.userData.footprints=count
   if(hypot(x-lastX,z-lastZ)>35||ctx.high!==(agl>800)){
     lastX=x;lastZ=z;ctx.high=agl>800
     const items=fixed.slice()
     if(!ctx.high)for(const b of network.nearby(x,z,205,'blocks')){
       if(b.omit||abs(b.x-x)>205+b.w*.5||abs(b.z-z)>205+b.d*.5)continue
       const a=shape(b,ground(b.x,b.z)-site.level)
       if(a)items.push(a)
     }
     ctx.obstacles=items
   }
 }
 return update
}
