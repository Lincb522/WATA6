// Local tangent-plane scenery beneath the planet and cloud shells. Everything
// uses the renderer's native material opacity and four-channel vertex colour.
// This is shared by WebGL and WebGPU, including the shader warm-up poses.
import * as T from 'three'
import {smooth,seedRandom,cos,tau,clamp} from './model.js'

export const localCeiling=5200
export const baseVisibility=h=>1-smooth(1480,localCeiling,h)
const detailVisibility=h=>1-smooth(1260,3870,h)
const rangeVisibility=distance=>1-smooth(7550,14100,distance)

// Place the entire 5.2 km blend interval in the real, unscaled landing
// frame. Rebase only when there is no local geometry left to move.
export function approachScale(h,x,z){
 if(h<=localCeiling)return 1
 const cap=Math.min(1,36000/Math.max(1,Math.hypot(x,z)))
 return (1-smooth(5650,12300,h))*(1-smooth(localCeiling,7500,h)*(1-cap))
}

// Increase sampling distance with range in *both* directions. A warped
// Cartesian grid produces long slivers along its axes or radial creases.
// Stitch successive rings by advancing the next closest angular sample.
export function* groundRings(root,material,spacing,growth,point){
 const vertex=[],colour=[],uv=[],indices=[],random=seedRandom(279)
 function add(x,z){
   const [y,c,u,v]=point(x,z,vertex.length/3)
   vertex.push(x,y,z);colour.push(c.r,c.g,c.b);uv.push(u,v)
 }
 add(0,0)
 let radius=0,inner=0,n=1,ring=0
 while(radius<13600){
   if(++ring%8===0)yield
   const dr=spacing+growth*radius
   radius+=dr
   const outer=vertex.length/3,m=Math.round(tau*radius/dr)
   for(let k=0;k<m;k++){
     const a=tau*(k+.27*(random()-.5))/m
     const r=radius+dr*.29*(random()-.5)
     add(Math.cos(a)*r,Math.sin(a)*r)
   }
   if(inner===0){
     for(let j=0;j<m;j++)indices.push(0,outer+(j+1)%m,outer+j)
   }else{
     let i=0,j=0
     while(i<n||j<m){
       const a=inner+i%n,b=outer+j%m
       if((i+1)*m<(j+1)*n)indices.push(a,inner+(++i)%n,b)
       else indices.push(a,outer+(++j)%m,b)
     }
   }
   inner=outer;n=m
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 const mesh=terrain(new T.Mesh(g,material))
 mesh.receiveShadow=true
 root.add(mesh)
 return mesh
}
export function groundDisc(...args){
 const rows=groundRings(...args)
 let step
 do step=rows.next();while(!step.done)
 return step.value
}

// The edge attenuation is evaluated on terrain vertices both in site space
// (so the perimeter never appears as a rectangle) and relative to the viewer
// (so the far side of an off-centre airfield cannot pierce the planet shell).
export function terrain(mesh,radius=13000,waterline){
 mesh.userData.perimeter=radius
 mesh.userData.waterline=waterline
 return mesh
}

function softEdge(mesh){
 const geometry=mesh.geometry,{position,color}=geometry.attributes
 const n=position.count,samples=new Float32Array(4*n),basis=new Float32Array(n)
 const {perimeter:r,waterline}=mesh.userData
 for(let i=0;i<n;i++){
   const x=position.getX(i),z=position.getZ(i)
   const wet=waterline==null?0:smooth(waterline,waterline-1,position.getY(i))
   const a=(1-wet)*(1-smooth(r*.69,r,Math.sqrt(x*x+z*z)))
   samples.set([color.getX(i),color.getY(i),color.getZ(i),a],4*i)
   basis[i]=a
 }
 const rgba=new T.BufferAttribute(samples,4).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('color',rgba)
 let lastX=Infinity,lastZ=Infinity,lastH=Infinity
 return (x,z,h)=>{
   // Quantize only the distant, kilometres-wide skirt. Local vertices are
   // fully opaque. This avoids re-uploading the terrain during final hover.
   if(Math.abs(lastX-x)+Math.abs(lastZ-z)+Math.abs(lastH-h)<24)return
   lastX=x;lastZ=z;lastH=h
   for(let i=0;i<n;i++){
     const dx=position.getX(i)-x,dz=position.getZ(i)-z,dy=position.getY(i)-h
     const distance=Math.sqrt(dx*dx+dy*dy+dz*dz)
     samples[4*i+3]=basis[i]*rangeVisibility(distance)
   }
   rgba.needsUpdate=true
 }
}

// All materials here belong exclusively to one site. Shared atlases remain
// untouched. Restore animated lamp and particle opacity before their ticks.
export function groundBlend(root){
 const materials=new Map(),edges=[]
 root.traverse(obj=>{
   if(!obj.material)return
   const base=!!obj.userData.perimeter
   if(base)edges.push(softEdge(obj))
   const m=obj.material
   obj.renderOrder=base?(obj.userData.waterline==null&&obj.userData.perimeter>1000?-35:-34):!m.depthWrite?-27:m.isMeshBasicMaterial?-29:-32
   if(materials.has(m))return
   materials.set(m,{m,base,opacity:m.opacity,cut:m.alphaTest})
   m.transparent=true
   m.forceSinglePass=true
   m.alphaTest=Math.max(.0001,m.alphaTest)
 })
 const entries=[...materials.values()]
 return (h,x,z,animate)=>{
   for(const e of entries)e.m.opacity=e.opacity
   animate()
   const base=baseVisibility(h)
   const detail=detailVisibility(h)*rangeVisibility(Math.hypot(x,z,h))
   for(const e of entries){
     const alpha=e.base?base:detail
     e.opacity=e.m.opacity
     e.m.opacity=e.opacity*alpha
     e.m.alphaTest=Math.max(.0001,e.cut*alpha)
     e.m.visible=alpha>0
   }
   for(const fade of edges)fade(x,z,h)
 }
}

// A periodic wave slope map supplies the sub-metre chop between moving vertices.
export function chopMap(){
  const n=256, a=new Uint8Array(n*n*4),rand=seedRandom(39)
  const waves=Array.from({length:23},(_,i)=>[Math.floor(rand()*7)-3+Math.floor(i*.44),Math.floor(rand()*6)+2+i*2,rand()*tau])
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    let x=0,y=0
    for(const [u,v,p] of waves){
      const l=cos((u*i+v*j)*tau/n+p)
      x+=l*u/v;y+=l
    }
    const k=(j*n+i)*4
    a[k]=128+Math.min(112,Math.max(-112,23*x))
    a[k+1]=128+Math.min(112,Math.max(-112,11*y));a[k+2]=245;a[k+3]=255
  }
  const map=new T.DataTexture(a,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}


// Scatter colour in texture space so the aerial view does not inherit the
// elongated triangles at the outside of a high-density landing patch.
let terrainAtlas
export function landGrain(span){
 if(!terrainAtlas){
   const n=256,a=new Uint8Array(4*n*n),random=seedRandom(827)
   const noise=Float32Array.from({length:n*n},()=>random()-.5)
   for(let z=0,k=0;z<n;z++)for(let x=0;x<n;x++,k+=4){
     let v=0
     for(let octave=4;octave<=n;octave*=2){
       const tx=x*octave/n,tz=z*octave/n
       const i=Math.floor(tx),j=Math.floor(tz),p=smooth(0,1,tx-i),q=smooth(0,1,tz-j)
       const u=(i+1)%octave,w=(j+1)%octave
       v+=((noise[j*n+i]*(1-p)+noise[j*n+u]*p)*(1-q)
         +(noise[w*n+i]*(1-p)+noise[w*n+u]*p)*q)*(4/octave)**.28
     }
     const c=255*clamp(.77+.36*v-.12*Math.exp(-Math.abs(v)*19))
     a[k]=a[k+1]=a[k+2]=c;a[k+3]=255
   }
   terrainAtlas=new T.DataTexture(a,n,n)
   terrainAtlas.wrapS=terrainAtlas.wrapT=T.RepeatWrapping
   terrainAtlas.minFilter=T.LinearMipmapLinearFilter
   terrainAtlas.magFilter=T.LinearFilter
   terrainAtlas.generateMipmaps=true
   terrainAtlas.needsUpdate=true
 }
 const map=terrainAtlas.clone()
 map.repeat.setScalar(span/1840)
 return map
}
