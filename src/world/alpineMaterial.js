import * as T from 'three'
import {seedRandom,smooth} from '../model.js'
import {alpineKernel} from './alpineSurface.js'
import {surfaceSun,surfaceFlux,surfaceAir} from '../surfaceLight.js'
const {floor,abs,cos,sin}=Math

// Irrigation basins are irregular polygons. Lots sharing a boundary have
// similar drainage directions, individual widths and narrow margins. Bake
// this once, not a per-fragment nearest-neighbour search on mobile.
function allotments(){
 const rand=seedRandom(144131),count=16,mask=count-1
 const seeds=Array.from({length:count*count},()=>{
   const angle=rand()*Math.PI
   return {x:.09+.82*rand(),y:.09+.82*rand(),tone:.22+.52*rand(),a:cos(angle),b:sin(angle),
     width:1.2+2.2*rand(),strip:Array.from({length:8},()=>(rand()-.5)*.36)}
 })
 return (u,v)=>{
   const x=u*count,y=v*count,i=floor(x),j=floor(y)
   let best=100,second=100,lot,s,t
   for(let dy=j-1;dy<=j+1;dy++)for(let dx=i-1;dx<=i+1;dx++){
     const q=seeds[(dx&mask)+count*(dy&mask)]
     const r=x-dx-q.x,h=y-dy-q.y,d=r*r+h*h
     if(d<best){second=best;best=d;lot=q;s=r;t=h}
     else if(d<second)second=d
   }
   const stripe=floor((s*lot.a+t*lot.b)*lot.width+.5)
   return (lot.tone+lot.strip[stripe&7])*(.32+.68*smooth(.0,.116,second-best))
 }
}

// Reuse a single mipmapped texture and one sampler. RG are rock ribs
// and joints, B carries a continuous warped landscape, A the field mosaic.
// Sampling different scales in the fragment shader keeps large features
// visible far past the distance where the granular layer is mip-filtered.
function stone(){
 const n=256,rand=seedRandom(67030)
 const values=Float32Array.from({length:n*n},rand)
 const read=(x,y,mask)=>values[(x&mask)+n*(y&mask)]
 function noise(x,y,f){
   x*=f;y*=f
   const i=floor(x),j=floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j),m=f-1
   return (1-v)*((1-u)*read(i,j,m)+u*read(i+1,j,m))+v*((1-u)*read(i,j+1,m)+u*read(i+1,j+1,m))
 }
 const data=new Uint8ClampedArray(n*n*4),parcel=allotments()
 for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
   const u=x/n,v=y/n
   const a=u+.119*noise(u,v,4)+.018*noise(u,v,16)+.004*noise(u,v,64)
   const b=v+.075*noise(v,u,4)+.021*noise(v,u,16)+.007*noise(v,u,64)
   let ridge=0,joints=0
   for(let f=4,amp=1;f<=128;f*=2,amp*=.69){
     const s=noise(2*a,b,f)-.5
     const r=noise(a,2*b,f)-.5
     ridge+=(.17-abs(s))*amp
     joints+=(smooth(.006,.105,abs(r))-.73)*amp
   }
   data[k]=115+216*ridge
   data[k+1]=145+106*joints
   const c=a+.014*noise(b,a,32)+.0024*noise(b,a,128)
   const d=b+.012*noise(a,b,32)+.003*noise(a,b,128)
   const fluid=.50*noise(c,d,4)+.28*noise(d,c,8)+.17*noise(c,d,16)+.11*noise(d,c,32)+.063*noise(c,d,64)+.039*noise(d,c,128)
   data[k+2]=128+252*(fluid-.581)
   data[k+3]=255*parcel(u+.017*noise(u,v,4)+.003*noise(v,u,16),v+.021*noise(v,u,4)+.003*noise(u,v,16))
 }
 const t=new T.DataTexture(new Uint8Array(data.buffer),n,n)
 t.wrapT=t.wrapS=T.RepeatWrapping
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true
 t.anisotropy=4;t.needsUpdate=true
 return t
}

function glAlpine(field,scan,folds,climate){
 const mat=new T.MeshStandardMaterial({roughness:.93})
 mat.customProgramCacheKey=()=>'continental-face-5'
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{slopeField:{value:field},alpineStone:{value:scan},alpineFolds:{value:folds},alpineSky:{value:climate},
     alpineSun:{value:surfaceSun},alpineFlux:{value:surfaceFlux},alpineAir:{value:surfaceAir}})
   const vary='varying vec4 vGrid; varying vec3 vAlpinePosition; varying vec2 vSite;\n'
   shader.vertexShader=vary+'attribute vec4 alpine;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vGrid=alpine;vSite=uv;vAlpinePosition=(modelMatrix*vec4(position,1.)).xyz;`)
   shader.fragmentShader=vary+'uniform sampler2D slopeField,alpineStone,alpineFolds; uniform vec4 alpineSky; uniform vec3 alpineSun,alpineFlux; uniform vec2 alpineAir;\n'+alpineKernel(false)+'\n'+shader.fragmentShader
     .replace('#include <normal_fragment_maps>',`
       mat4 faceData=alpineFace(vAlpinePosition,cameraPosition,inverseTransformDirection(normal,viewMatrix),vSite,vGrid,alpineSky,alpineSun,alpineFlux,alpineAir.x,slopeField,alpineStone,alpineFolds);
       roughnessFactor=faceData[1].a;
       diffuseColor.rgb=faceData[0].rgb;
       normal=normalize(mat3(viewMatrix)*faceData[1].xyz);
       totalEmissiveRadiance=faceData[2].rgb;
     `).replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
       material.specularColor*=faceData[0].a;
       material.specularF90*=faceData[0].a;
     `)
 }
 return mat
}

export function alpineMaterial(scene,preview=false){
 const field=new T.DataTexture(new Uint8Array(4),1,1)
 field.magFilter=T.LinearFilter;field.minFilter=T.LinearFilter;field.needsUpdate=true
 const climate=new T.Vector4(1,0,0,0)
 const folds=preview?new T.DataTexture(new Uint8Array([128,128,128,128]),1,1):stone()
 // Both preview sources must be filterable, just like the live ones.
 // A nearest-only DataTexture omits its WGSL sampler binding in Three.
 if(preview){
   folds.wrapS=folds.wrapT=T.RepeatWrapping
   folds.magFilter=folds.minFilter=T.LinearFilter
   folds.needsUpdate=true
 }
 const material=(scene.userData.alpineGPU||glAlpine)(field,scene.userData.limestone,folds,climate)
 let last
 return {material,climate,bind(atlas){
   if(last===atlas)return
   if(!last){
     field.image={data:atlas.data,width:atlas.width,height:atlas.width}
   }else field.image.data=atlas.data
   field.needsUpdate=true;last=atlas
 },dispose(){material.dispose();field.dispose();folds.dispose()}}
}
