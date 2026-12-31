import * as T from 'three'

import {reefRelief,reefSpan} from '../reefRelief.js'

// Fringing reefs below the -10 m datum. Cross-channels slope back down to
// the original ocean. No changes to beaches, bridge heights or navigability.
export function shelfDepth(x,z){
 const {sin,cos,min,max,abs}=Math
 if(z<12||z>640||x< -1900||x>1980)return 50
 const patch=sin(x*.053+cos(z*.09))*.44+cos(z*.074+x*.019)*.73+sin(x*.17-z*.037)*.21
 const v=z+18*sin(x*.028)+26*cos(x*.011)
 const u=x+22*sin(z*.037)+33*cos(z*.011+x*.005)
 const edge=max(0,z-63)*.092+2.35+patch
 const bowl=(a,b,w,h,d)=>{
   const S=(u-a)/w,T=(v-b)/h,R=S*S+T*T
   return d+.76*R+3.3*R*R+patch
 }
 const depth=min(edge,bowl(-636,239,241,169,3.6),bowl(-161,96,147,113,4.1),
   bowl(589,366,184,207,5.3),bowl(1635,217,254,161,3.2),
   bowl(1147,111,304,85,3.6),bowl(-1171,176,221,104,5.1))
 const rim=max(0,abs(x-40)-1740)*.29+max(0,25-z)*2.7+max(0,z-540)*.37
 // The dive route at the west end of the bridge opens into a canyon.
 // Cut the shelf below this channel instead of drawing coral over it.
 const across=abs(z-396-5.8*sin(.058*(x-530))-2.7*sin(.144*(x-530)))
 const canyon=35-1.58*across-.2*max(0,abs(x-530)-68)
 return min(50,max(2.23,depth,canyon)+rim)
}

function shoals(parent){
 const points=[],uv=[],color=[],faces=[]
 const step=8,x0=-1912,z0=8,w=490,h=81
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const x=x0+i*step,z=z0+j*step,d=shelfDepth(x,z)
   points.push(x,-10-d,z);uv.push(x/reefSpan,z/reefSpan)
   const light=Math.exp(-d*.05)
   color.push(.142*light,.86*light,.81*light)
   if(!i||!j)continue
   const p=i+j*w
   if(Math.max(points[3*p+1],points[3*(p-1)+1],points[3*(p-w)+1],points[3*(p-w-1)+1])< -40)continue
   faces.push(p-w-1,p-1,p,p,p-w,p-w-1)
 }
 const geom=new T.BufferGeometry()
 geom.setIndex(faces)
 for(const [key,arr,n] of [['position',points,3],['uv',uv,2],['color',color,3]])geom.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 // The WebGPU camera and mirrored view request normals even on the
 // pre-coloured reef bed. Derive them from the same grid used for depth.
 geom.computeVertexNormals()
 const bed=new T.Mesh(geom,new T.MeshBasicMaterial({map:reefRelief(),vertexColors:true}))
 bed.name='Lagoon · submerged terrace'
 parent.add(bed)
}

// Bake the actual triangles at 4 m/texel. R stores water depth (in units of
// 1/1.8 m), G height above sea level. Empty cells are open ocean. A linear
// sampler follows the coastline as swells run up the inclined shelf.
export function bathymetry(parent){
 const w=1792,h=1536,pixels=new Uint8Array(w*h*4)
 // Blue holds the nearest optical floor in 32 metres. The last channel
 // identifies cells backed by submerged geometry, including around coves.
 new Uint32Array(pixels.buffer).fill(0x00ff00ff)
 shoals(parent)
 for(const mesh of parent.children){
   const terrace=mesh.name==='Lagoon · submerged terrace'
   if(!terrace&&mesh.name!=='Limestone shelf')continue
   const {index,attributes}=mesh.geometry,q=attributes.position.array,I=index.array
   for(let k=0;k<I.length;k+=3){
     const a=3*I[k],b=3*I[k+1],c=3*I[k+2]
     const X=q[a]*.25+895.5,Z=q[a+2]*.25+719.5,Y=q[a+1]+10
     const dx=(q[b]-q[a])*.25,dz=(q[b+2]-q[a+2])*.25,dy=q[b+1]-q[a+1]
     const ex=(q[c]-q[a])*.25,ez=(q[c+2]-q[a+2])*.25,ey=q[c+1]-q[a+1]
     const inv=1/(dx*ez-dz*ex)
     const left=Math.max(0,Math.ceil(X+Math.min(0,dx,ex))),right=Math.min(w-1,X+Math.max(0,dx,ex))
     const near=Math.max(0,Math.ceil(Z+Math.min(0,dz,ez))),far=Math.min(h-1,Z+Math.max(0,dz,ez))
     for(let z=near;z<=far;z++)for(let x=left;x<=right;x++){
       const u=((x-X)*ez-(z-Z)*ex)*inv,v=((z-Z)*dx-(x-X)*dz)*inv
       if(u<-.0001||v<-.0001||u+v>1.0001)continue
       const elev=Y+dy*u+ey*v,i=(x+z*w)*4
       pixels[i+2]=Math.min(pixels[i+2],Math.max(0,Math.round(-elev*255/32)))
       pixels[i+3]=255
       if(terrace)continue
       pixels[i]=Math.min(pixels[i],Math.max(0,Math.round(-elev*11.475)))
       pixels[i+1]=Math.max(pixels[i+1],Math.min(255,Math.round(elev*2.65625)))
     }
   }
 }
 const tex=new T.DataTexture(pixels,w,h)
 tex.name='Archipelago · coastal elevation'
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter
 tex.generateMipmaps=tex.needsUpdate=true
 return tex
}
