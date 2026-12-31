import * as T from 'three'
import {surface} from './lunarTraverse.js'
import {seedRandom,group,smooth} from './model.js'

// Five nested grids. The outer two cells are stitched onto the actual parent
// triangles. A small overlap hides the hole as the child origin snaps.
function layer(root,mat,level,parent){
 const step=.5*4**level,half=40,w=half*2+1,n=w*w
 const pos=new Float32Array(n*3),rgb=new Float32Array(n*3),uv=new Float32Array(n*2),indices=[]
 for(let j=0;j<w-1;j++)for(let i=0;i<w-1;i++){
   if(level&&i>=half-8&&i<half+8&&j>=half-8&&j<half+8)continue
   const a=j*w+i
   indices.push(a,a+w,a+1,a+1,a+w,a+w+1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
 geometry.setAttribute('color',new T.BufferAttribute(rgb,3).setUsage(T.DynamicDrawUsage))
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage))
 geometry.setIndex(indices)
 geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage))
 const tile=new T.Mesh(geometry,mat)
 tile.name='Lunar clipmap / '+step+'m';tile.receiveShadow=!level;tile.frustumCulled=false;root.add(tile)
 let cx,cz,key,originLat,originLng
 function height(x,z){
   const a=(x-cx)/step+half,b=(z-cz)/step+half,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j
   const q=3*(j*w+i)+1,r=q+w*3
   return u+v<=1?pos[q]*(1-u-v)+pos[q+3]*u+pos[r]*v:pos[r+3]*(u+v-1)+pos[r]*(1-u)+pos[q+3]*(1-v)
 }
 function update(g,changed){
   const ox=Math.floor(g.x/step),oz=Math.floor(g.z/step)
   if(g.lat!==originLat||g.lng!==originLng){key=null;originLat=g.lat;originLng=g.lng}
   if(!changed&&key===g&&cx===ox*step&&cz===oz*step)return false
   const hopX=ox-cx/step,hopZ=oz-cz/step
   const reuse=key===g&&Number.isFinite(hopX)&&Math.abs(hopX)<w&&Math.abs(hopZ)<w
   cx=ox*step;cz=oz*step;key=g
   const backwards=hopZ<0||(!hopZ&&hopX<0)
   const origin=level>2?.01:.33
   for(let m=0;m<n;m++){
     const id=backwards?n-m-1:m,i=id%w,j=Math.floor(id/w),x=cx+(i-half)*step,z=cz+(j-half)*step
     const dst=3*id,edge=Math.max(Math.abs(i-half),Math.abs(j-half))
     const oi=i+hopX,oj=j+hopZ
     if(reuse&&edge<half-7&&Math.max(Math.abs(oi-half),Math.abs(oj-half))<half-7){
       const old=(oj*w+oi)
       if(old!==id){
         for(let k=0;k<3;k++){pos[dst+k]=pos[old*3+k];rgb[dst+k]=rgb[old*3+k]}
         uv[2*id]=uv[2*old];uv[2*id+1]=uv[2*old+1]
       }
       continue
     }
     let y=surface(g,x,z,step)
     if(parent&&edge>=half-7){
       const t=smooth(half-7,half-1,edge)
       y+=(parent.height(x,z)-y-.025*step)*t
     }
     const f=.72+.235*Math.sin(x*.085+y*1.37)*Math.cos(z*.09-y*1.27)+.075*Math.sin(x*7.14+z*6.31)
     pos[dst]=x;pos[dst+1]=y;pos[dst+2]=z
     rgb[dst]=f*.286;rgb[dst+1]=f*.269;rgb[dst+2]=f*.251
     uv[2*id]=x*origin;uv[2*id+1]=z*origin
   }
   for(const a of Object.values(geometry.attributes))a.needsUpdate=true
   geometry.computeVertexNormals()
   return true
 }
 return {update,height}
}
export function lunarSurface(world,m){
 const root=group(world);root.visible=false
 const grids=[]
 for(let level=4;level>=0;level--)grids.push(layer(root,m.regolith,level,grids.at(-1)))
 const rockGeo=new T.IcosahedronGeometry(1,0),rockMat=new T.MeshStandardMaterial({roughness:.95})
 const count=1800,rocks=new T.InstancedMesh(rockGeo,rockMat,count),piece=new T.Object3D()
 rocks.frustumCulled=false;rocks.name='Basalt fragments';rocks.castShadow=true;rocks.receiveShadow=true;root.add(rocks)
 const random=seedRandom(72145)
 const seeds=Array.from({length:count},(_,i)=>{
   const period=i<960?41:i<1530?137:560
   const size=(.00045+.00194*random()**4)*period
   const tint=.088+.21*random();rocks.setColorAt(i,new T.Color(tint,tint*.96,tint*.91))
   return [period,period*random(),period*random(),size,random()*4,random()*6]
 })
 let oldX,oldZ,last,prevLng,prevLat
 return state=>{
   root.visible=!!state
   if(!state)return
   let changed=false
   for(const grid of grids)changed=grid.update(state,changed)
   const x=Math.round(state.x/4)*4,z=Math.round(state.z/4)*4
   if(oldX===x&&oldZ===z&&state===last&&prevLng===state.lng&&prevLat===state.lat)return
   prevLng=state.lng;prevLat=state.lat
   oldX=x;oldZ=z;last=state
   for(let i=0;i<count;i++){
     const [p,u,v,s,tilt,spin]=seeds[i]
     const a=u+Math.round((x-u)/p)*p,b=v+Math.round((z-v)/p)*p
     const d=Math.max(Math.abs(a-x),Math.abs(b-z))
     const k=s*(1-smooth(.38,.503,d/p))*smooth(0,Math.min(11,s*48),d)
     piece.position.set(a,surface(state,a,b)-k*.12,b)
     piece.rotation.set(tilt,spin,tilt*.47)
     piece.scale.set(k*1.35,k*.81,k)
     piece.updateMatrix()
     rocks.setMatrixAt(i,piece.matrix)
   }
   rocks.instanceMatrix.needsUpdate=true
 }
}
