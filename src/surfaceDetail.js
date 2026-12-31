import * as T from 'three'
import {seedRandom} from './model.js'

const {min,max,floor,sqrt,abs}=Math
const normals=new WeakMap(),cache=new Map()
function texture(pixels,w,h,name,channel=0){
 const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h)
 map.name=name;map.channel=channel
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.anisotropy=4;map.generateMipmaps=true;map.needsUpdate=true
 return map
}

// Convert a periodic greyscale height field to a tangent-space normal.
// Mipmaps filter the vectors *before* normalization, so unresolved grain
// tends to the geometric normal rather than sparkling across the silhouette.
export function reliefMap(source){
 if(normals.has(source))return normals.get(source)
 const {data,height:h,width:w}=source.image,rgba=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=4*(x+w*y)
   const a=(data[x?k-4:k+4*(w-1)]-data[x===w-1?k-4*(w-1):k+4])/128
   const b=(data[y?k-4*w:k+4*w*(h-1)]-data[y===h-1?k-4*w*(h-1):k+4*w])/128
   const f=127/sqrt(1+a*a+b*b)
   rgba[k]=127.5+a*f;rgba[k+1]=127.5+b*f;rgba[k+2]=128+f;rgba[k+3]=255
 }
 const map=texture(rgba,w,h,source.name+' · tangent relief',source.channel)
 normals.set(source,map)
 return map
}

// A centimetre-scale aggregate overlay for unmarked surfaces. The base
// atlas still supplies the real line paint, joints, field tint and wear.
// Red stores height, green a microsurface roughness multiplier. A second
// UV channel keeps atlas coordinates independent from ground metres.
export function aggregate(kind='asphalt',channel=0){
 const key=kind+' / '+channel
 if(cache.has(key))return cache.get(key)
 if(channel){
   const src=aggregate(kind)
   const map=src.clone()
   map.channel=channel;map.needsUpdate=true
   const relief=reliefMap(src).clone()
   relief.channel=channel;relief.needsUpdate=true
   normals.set(map,relief);cache.set(key,map)
   return map
 }
 const n=256,stone=kind==='granite',sand=kind==='silt',paved=kind==='asphalt'
 const random=seedRandom(stone?7687:sand?3512:1466)
 const source=Float32Array.from({length:n*n},()=>random()-.5)
 const pixels=new Uint8ClampedArray(n*n*4)
 const index=(x,y)=>(x&255)+((y&255)<<8)
 function sample(x,y,p){
   const i=floor(x),j=floor(y)
   let u=x-i,v=y-j
   u=u*u*(3-2*u);v=v*v*(3-2*v)
   const a=i&(p-1),b=j&(p-1),c=(i+1)&(p-1),d=(j+1)&(p-1)
   return (source[a+b*n]*(1-u)+source[c+b*n]*u)*(1-v)+(source[a+d*n]*(1-u)+source[c+d*n]*u)*v
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=index(x,y),k=i*4
   const wash=sample(x/64,y/64,4)
   const pocket=sample(x/16+wash*1.61,y/16,16)
   const grain=sample(x/4,y/4+pocket*2,64)
   const seam=stone?max(0,1-abs(.11*wash+pocket+.047*grain)*36):0
   const pit=paved&&source[i]<-.412&&grain<.04?1:0
   pixels[k]=128+20*wash+33*pocket+grain*(sand?83:51)+source[i]*(stone?47:sand?59:88)-47*pit-60*seam
   pixels[k+1]=(paved?203:222)+64*wash-34*pocket+27*grain+34*source[i]+30*seam+25*pit
   pixels[k+2]=pixels[k+3]=255
 }
 // A few tapering mineral fractures and their raised, weathered edges.
 if(!sand)for(let i=0;i<(stone?18:5);i++){
   let x=random()*n,y=random()*n
   const steps=22+floor(random()*46),dir=random()-.5
   for(let j=0;j<steps;j++){
     x+=dir+1.24*(random()-.5);y+=.86
     const k=index(floor(x),floor(y))*4
     const amount=min(1,j/6,(steps-j)/8)
     pixels[k]-=48*amount;pixels[k+1]+=22*amount
     pixels[4*index(floor(x)+1,floor(y))]+=15*amount
   }
 }
 const map=texture(pixels,n,n,'WATA · '+kind)
 cache.set(key,map)
 return map
}

export function reliefMaterial(material,kind,scale=.4,channel=0){
 const map=aggregate(kind,channel)
 material.bumpMap=null
 material.roughnessMap=map
 material.normalMap=reliefMap(map)
 material.normalScale.setScalar(scale)
 return material
}

export function metricUV(geometry,scale=3.84){
 if(geometry.hasAttribute('uv1'))return
 const p=geometry.attributes.position
 const coords=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
   coords[2*i]=p.getX(i)/scale;coords[2*i+1]=p.getZ(i)/scale
 }
 geometry.setAttribute('uv1',new T.BufferAttribute(coords,2))
}

// The generated city façade atlas has eight bays across and 32 stories per
// style. This packed map follows the same mullions, windows and sill depths.
// Repeat vertically each floor instead of allocating another 2K RGBA image.
export function glazingMaterial(material,tibetan){
 const key='curtain / '+!!tibetan
 let map=cache.get(key)
 if(!map){
   const w=2048,h=32,pixels=new Uint8ClampedArray(w*h*4)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const style=x>>8,office=style<4,framed=tibetan&&!office
     const margin=framed?10:office?1:style===7?3:5
     const top=framed?10:office?(style===1?7:2):6
     const glass=(x&31)>=margin&&(x&31)<32-margin&&y>=top&&y<(framed?23:30)
     const frame=glass&&abs((x&31)-15.5)<1
     const i=((31-y)*w+x)*4
     pixels[i]=glass?(frame?148:98):153
     pixels[i+1]=glass&&!frame?(office?94:132):(office?202:247)
     pixels[i+2]=pixels[i+3]=255
   }
   map=texture(pixels,w,h,'WATA · window reveal')
   map.repeat.y=32;reliefMap(map).repeat.y=32
   cache.set(key,map)
 }
 material.normalMap=reliefMap(map);material.normalScale.setScalar(.34)
 material.roughnessMap=map;material.roughness=.72
 return material
}

// The highway UVs follow the swept road centreline. Match paint, wheel
// grooves and joint wear to causeway.asphalt() even when the road bends.
export function highwayFinish(material,twoLane=false){
 const key='carriageway / '+twoLane
 let map=cache.get(key)
 if(!map){
   const n=256,data=new Uint8ClampedArray(aggregate('asphalt').image.data)
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){
     const k=(i*n+j)*4,u=i/n*12,v=abs((j+.5)/n-.5)*16.8
     const tire=abs(abs(v%4.2-2.1)-.86)
     const paint=(v>7.86&&v<8.04)||abs(v-.153)<.078||(!twoLane&&abs(v-4.2)<.087&&u<5.1)
     const compressed=max(0,1-(tire/.39)**2)
     data[k]+=paint?45:-52*compressed
     data[k+1]-=paint?28:48*compressed
   }
   map=texture(data,n,n,'WATA · worn road')
   cache.set(key,map)
 }
 material.roughnessMap=map
 material.normalMap=reliefMap(map)
 material.normalScale.setScalar(.41)
 return material
}
