// Material batches remain intact in the normal (undamaged) world. Record
// disjoint index intervals so a single facade can leave a shared draw call.
// Weak keys avoid serializing meshes in the map, save or collision records.
const entities=new WeakMap(),writes=new WeakMap()
export const structureOf=o=>entities.get(o)
export function structure(o){
 let entry=entities.get(o)
 if(!entry){
   entry={lot:o,surfaces:[],hulls:[],broken:false}
   entities.set(o,entry)
 }
 return entry
}
export function connectPart(o,link){
 if(o&&link)entities.set(o,structure(link))
}
export function structureHull(o,hull){
 const entry=structureOf(o)
 if(!entry)return
 entry.hulls=entry.hulls.filter(a=>a.isValid())
 entry.hulls.push(hull)
 if(entry.broken)hull.setEnabled(false)
}
export function surfaceRecord(o,mesh,start,end){
 if(!o||start>=end)return
 const entry=structure(o)
 const rec={mesh,start,end}
 entry.surfaces.push(rec)
 if(entry.broken)mask(rec,true)
}
export function mask(r,hide){
 const idx=r.mesh.geometry.index
 if(hide&&!r.indices){
   r.indices=idx.array.slice(r.start,r.end)
   idx.array.fill(r.indices[0],r.start,r.end)
 }else if(!hide&&r.indices){
   idx.array.set(r.indices,r.start);r.indices=null
 }else return
 idx.addUpdateRange(r.start,r.end-r.start)
 idx.needsUpdate=true
}
export function capture(...builders){
 const starts=builders.map(b=>b.i.length)
 return owner=>{
   if(!owner)return
   for(let k=0;k<builders.length;k++){
     const b=builders[k],start=starts[k],end=b.i.length
     if(end<=start)continue
     if(!writes.has(b))writes.set(b,[])
     writes.get(b).push({owner,start,end})
   }
 }
}
export function bindRanges(builder,mesh){
 const ranges=writes.get(builder)
 if(!ranges)return
 for(const r of ranges)surfaceRecord(r.owner,mesh,r.start,r.end)
 writes.delete(builder)
 // Survey storefronts and authored detail tiles have shorter lifetimes
 // than the base lot. Do not retain obsolete vertex buffers after eviction.
 mesh.geometry.addEventListener('dispose',()=>{
   for(const r of ranges){
     const e=structureOf(r.owner)
     if(e)e.surfaces=e.surfaces.filter(q=>q.mesh!==mesh)
   }
 })
}
