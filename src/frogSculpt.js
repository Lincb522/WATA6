// Retopology of 烟小科.stl. Distances and sections are in the actor's bind
// frame. The original ornament is Z-up; the animated surface faces +X.
import * as T from 'three'
import {rows,arm,leg,indices,vertices,source} from './frogSculptData.js'
import {PI,tau,smooth,mix,clamp} from './model.js'

export const sculptLevels=rows.length-1
export const sculptSource=source
const columns=rows[0].length-3
function sample(row,k){
 const y=clamp(row/16)*sculptLevels,j=Math.min(sculptLevels-1,Math.floor(y))
 return mix(rows[j][k],rows[j+1][k],y-j)*.00001
}
export function sculptSection(row){
 const center=sample(row,1),r=sample(row,2)
 return [sample(row,0),center-r,center+r,sample(row,2+columns/2)]
}
export function sculptPoint(row,a){
 const angle=Math.abs(a%tau)
 const u=(angle>PI?tau-angle:angle)*columns/PI,i=Math.min(columns-1,Math.floor(u))
 return [sample(row,0),sample(row,1),mix(sample(row,2+i),sample(row,3+i),u-i)]
}
export function sculptRadius(isLeg,t){
 const profile=isLeg?leg:arm
 const f=clamp(t)*(profile.length-1),i=Math.min(profile.length-2,Math.floor(f))
 return mix(profile[i],profile[i+1],f-i)*.00001
}

// The articulated feet use the actual indexed STL triangles. A clustered
// version of the same vertices is used for distant instanced residents.
export function sculptFoot(side,resident=false){
 const p=[],tint=[],idx=[],remap=[],cells=new Map()
 const color=new T.Color(),toe=new T.Color(0x573221),heel=new T.Color(0x99602c)
 for(let i=0;i<vertices.length;i+=3){
   const x=vertices[i]*.0001,y=vertices[i+1]*.0001,z=vertices[i+2]*.0001*side
   if(resident){
     const key=[x,y,z].map(n=>Math.round(n/.012)).join('/')
     if(cells.has(key)){remap.push(cells.get(key));continue}
     cells.set(key,p.length/3)
   }
   remap.push(p.length/3)
   if(resident)p.push(x+.041,y-.072,z)
   else p.push(x,y,z)
   color.copy(heel).lerp(toe,smooth(-.08,.172,x))
     .multiplyScalar(.67+.34*smooth(.001,.04,y))
   tint.push(color.r,color.g,color.b)
 }
 for(let i=0;i<indices.length;i+=3){
   const a=remap[indices[i]],b=remap[indices[i+1]],c=remap[indices[i+2]]
   if(a===b||b===c||a===c)continue
   if(side>0)idx.push(a,b,c)
   else idx.push(a,c,b)
 }
 const g=new T.BufferGeometry()
 g.name='烟小科 · webbed foot';g.userData.source=source
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
