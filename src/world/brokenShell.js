import * as T from 'three'
const {abs,min,max}=Math
// Interpolate every vertex attribute through a fracture plane. Clipping the
// triangle, rather than classifying its centre, preserves whole-storey atlas
// quads and keeps shop windows attached to their own piece of the wall.
function split(poly,dist,negative,positive){
 let a=poly.at(-1),u=dist(a)
 const lo=[],hi=[]
 for(const b of poly){
   const v=dist(b)
   if(u*v<0){
     const t=u/(u-v),vertex=a.map((x,i)=>x+(b[i]-x)*t)
     lo.push(vertex);hi.push(vertex)
   }
   if(v<=0)lo.push(b)
   if(v>=0)hi.push(b)
   a=b;u=v
 }
 if(lo.length>2)negative?.(lo)
 if(hi.length>2&&poly.some(p=>dist(p)>0))positive?.(hi)
}
const box=new T.BoxGeometry(1,1,1)
// One draw per material for all the fragments of a building. Only positions
// and normals move. Do not modify the streamed tile's original vertex data.
function batch(mat,parts){
 const geo=new T.BufferGeometry(),pos=[],norm=[],color=[],uv=[],detail=[],indices=[],ranges=[]
 for(const p of parts){
   const polys=p.polys.get(mat)
   if(!polys)continue
   const start=pos.length
   for(const poly of polys){
     const i=pos.length/3
     for(const v of poly){
       pos.push(v[0]-p.x,v[1]-p.y,v[2]-p.z)
       norm.push(v[3],v[4],v[5]);uv.push(v[6],v[7]);detail.push(v[11],v[12]);color.push(v[8],v[9],v[10])
     }
     for(let j=2;j<poly.length;j++)indices.push(i,i+j-1,i+j)
   }
   ranges.push({p,start,end:pos.length})
 }
 const xyz=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
 const nor=new T.Float32BufferAttribute(norm,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',xyz);geo.setAttribute('normal',nor)
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 if(mat.normalMap?.channel===1)geo.setAttribute('uv1',new T.Float32BufferAttribute(detail,2))
 geo.setIndex(indices)
 const m=new T.Mesh(geo,mat)
 m.castShadow=!mat.transparent;m.receiveShadow=true;m.frustumCulled=false
 const a=xyz.array,b=nor.array
 function sync(){
   let dirty=false
   for(const {p,start,end} of ranges){
     if(!p.dirty)continue
     const r=p.matrix.elements
     for(let i=start;i<end;i+=3){
       const x=pos[i],y=pos[i+1],z=pos[i+2],nx=norm[i],ny=norm[i+1],nz=norm[i+2]
       for(let k=0;k<3;k++){
         a[i+k]=r[k]*x+r[4+k]*y+r[8+k]*z+r[12+k]
         b[i+k]=r[k]*nx+r[4+k]*ny+r[8+k]*nz
       }
     }
     dirty=true
   }
   if(dirty)xyz.needsUpdate=nor.needsUpdate=true
 }
 return {mesh:m,sync}
}
export function breakShell(lot,concrete,rng){
 const {owner,x,y,z,w,h,d,offsetX,offsetY,offsetZ,hit}=lot
 const bins=new Map(),mats=new Set()
 const tiers=h>19?3:2,tilt=(rng()-.5)*.37,slope=(rng()-.5)*.22
 const left=v=>v[0]-x+tilt*(v[1]-y-.5*h)+slope*(v[2]-z)
 const plane=v=>v[1]-y+.067*(v[0]-x)+tilt*(v[2]-z)
 function emit(poly,mat,wall,level,col){
   const key=wall*10+level*2+col
   if(!bins.has(key))bins.set(key,{polys:new Map(),wall,level,col,matrix:new T.Matrix4()})
   const p=bins.get(key)
   if(!p.polys.has(mat))p.polys.set(mat,[])
   p.polys.get(mat).push(poly);mats.add(mat)
 }
 function partition(poly,mat,wall,level=0){
   function panel(q){
     if(wall===2||wall===3)emit(q,mat,wall,level,0)
     else split(q,left,a=>emit(a,mat,wall,level,0),a=>emit(a,mat,wall,level,1))
   }
   if(level===tiers-1||wall===4)panel(poly)
   else split(poly,v=>plane(v)-h*(level+1)/tiers,panel,a=>partition(a,mat,wall,level+1))
 }
 for(const {mesh,start,end} of owner.surfaces){
   const {index,attributes:{position:P,normal:N,uv:U,color:C,uv1:D}}=mesh.geometry,mat=mesh.material
   if(mat.transparent&&mat.depthWrite===false)continue
   const shade=(hit.heat>.25?.32:.77)*(.88+.12*rng())
   function read(i){
     const k=index.array[i]
     return [P.getX(k)+offsetX,P.getY(k)+offsetY,P.getZ(k)+offsetZ,
       N.getX(k),N.getY(k),N.getZ(k),U.getX(k),U.getY(k),
       C.getX(k)*shade,C.getY(k)*shade,C.getZ(k)*shade,D?.getX(k)??0,D?.getY(k)??0]
   }
   for(let i=start;i<end;i+=3){
     const a=read(i),b=read(i+1),c=read(i+2)
     const dx=(a[0]+b[0]+c[0]-3*x)/w,dz=(a[2]+b[2]+c[2]-3*z)/d
     const low=min(a[1],b[1],c[1]),high=max(a[1],b[1],c[1])
     const span=max(abs(a[0]-b[0]),abs(a[2]-b[2]),abs(a[0]-c[0]),abs(a[2]-c[2]))
     // Slab soffits and roofs must never ride on one vertical sidewall.
     // Remove the underside below pavement rather than lifting it with a wall.
     if(high<y+.035&&span>min(w,d)*.48)continue
     const floor=span>min(w,d)*.46&&high-low<.05&&abs(a[4])>.55
     const roof=low>=y+h-.39||low>=y+h*.75&&floor
     if(floor&&!roof){
       const tier=Math.round(max(0,min(tiers-1,(low-y)/h*tiers)))
       split([a,b,c],left,p=>emit(p,mat,5,tier,0),p=>emit(p,mat,5,tier,1))
       continue
     }
     const wall=roof?4:abs(dx)>abs(dz)?dx>0?2:3:dz>0?0:1
     if(min(a[1],b[1],c[1])<y-.12)split([a,b,c],v=>v[1]-y,null,q=>partition(q,mat,wall))
     else partition([a,b,c],mat,wall)
   }
 }
 const pieces=[...bins.values()]
 for(const p of pieces){
   const bounds=new T.Box3(),v=new T.Vector3()
   for(const polys of p.polys.values())for(const poly of polys)for(const a of poly)bounds.expandByPoint(v.fromArray(a))
   const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(v)
   const roof=p.wall>=4,side=p.wall===2||p.wall===3
   const sign=p.wall%2?-1:1
   p.nx=side?sign:0;p.nz=roof||side?0:sign
   p.x=side?x+p.nx*(w*.5-.31):center.x
   p.z=p.nz?z+p.nz*(d*.5-.31):center.z
   p.y=roof?min(y+h,center.y)-.14:center.y
   p.sx=side?.48:max(.21,min(w*(roof?.46:.47),size.x*.89))
   p.sz=p.nz?.48:max(.21,min(d*(roof?.86:.91),size.z*.91))
   p.sy=roof?.32:max(.34,min(1.07*h/tiers,size.y*.88))
   if(lot.survey){p.x=center.x;p.z=center.z}
   // Localise the panel to the actual fracture envelope. No discarded
   // backface may extend through the building when a piece turns over.
   for(const polys of p.polys.values())for(const poly of polys)for(const a of poly){
     if(side)a[0]=p.x+max(-1.66,min(1.66,a[0]-p.x))
     if(p.nz)a[2]=p.z+max(-1.8,min(1.8,a[2]-p.z))
   }
   // Dark inner faces plus exposed bond beams behind the textured shell.
   const core=[]
   function beam(sx,sy,sz,height,tint){
     const g=box.attributes
     for(let j=0;j<36;j+=3){
       const tri=[]
       for(let k=0;k<3;k++){
         const i=box.index.array[j+k]
         tri.push([p.x+g.position.getX(i)*sx,p.y+height+g.position.getY(i)*sy,p.z+g.position.getZ(i)*sz,
            g.normal.getX(i),g.normal.getY(i),g.normal.getZ(i),0,0,tint,tint*.88,tint*.76,0,0])
       }
       core.push(tri)
     }
   }
   const base=hit.heat>.25?.024:.087
   beam(p.sx,p.sy,p.sz,0,base*(rng()+.64))
   if(!roof)beam(p.sx+.12,.18,p.sz+.1,p.sy*.39,base*2.15)
   p.polys.set(concrete,core);mats.add(concrete)
 }
 const draws=[...mats].map(m=>batch(m,pieces))
 for(const p of pieces)delete p.polys
 return {pieces,draws}
}
