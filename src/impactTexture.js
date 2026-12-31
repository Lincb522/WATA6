// Cross-backend textures baked in linear light. Cache CPU samples only,
// leaving the event owner responsible for releasing the renderer handles.
import * as T from 'three'
import {seedRandom,smooth,clamp} from './model.js'
import {handheld} from './handheld.js'
const {floor,min,max,sqrt,sin,cos,abs}=Math
const cells=Float32Array.from({length:256*256},seedRandom(40951))
const sample=(i,j,n)=>cells[(i&(n-1))+((j&(n-1))<<8)]
function noise(x,y,n){
 const X=floor(x*n),Y=floor(y*n),u=smooth(0,1,x*n-X),v=smooth(0,1,y*n-Y)
 return (1-v)*((1-u)*sample(X,Y,n)+u*sample(X+1,Y,n))+v*((1-u)*sample(X,Y+1,n)+u*sample(X+1,Y+1,n))
}
// Distance between the two closest bubbles. Subtracting their radii
// leaves thin, broken seams as the bubbles meet.
function cellsAt(x,y,n){
 const u=x*n,v=y*n,i=floor(u),j=floor(v)
 let first=10,second=10
 for(let t=j-1;t<=j+1;t++)for(let s=i-1;s<=i+1;s++){
   const dx=s+.13+.74*sample(s,t,n)-u,dz=t+.13+.74*sample(t,s+7,n)-v
   const q=dx*dx+dz*dz
   if(q<first){second=first;first=q}else second=min(second,q)
 }
 return sqrt(second)-sqrt(first)
}
const saved=new Map()
export function impactTexture(layer){
 const size=handheld?128:256
 let rgba=saved.get(layer)
 if(!rgba){
   rgba=new Uint8ClampedArray(4*size**2)
   const water=layer!=='mineral'
   for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=4){
     const x=(i+.5)/size,y=(j+.5)/size
     const a=noise(x,y,4),b=noise(y+.125,x,8),c=noise(x,y,32)
     const u=x+.116*a+.061*b+.012*c,v=y+.096*b+.037*a+.017*c
     const d=noise(u,v,16),e=noise(v,u,32),f=noise(u,v,64),g=noise(v,u,128)
     let grey,alpha=1
     if(layer==='lava'){
       // Two sizes of chilled crust plates, torn open by shear. Keep a thin
       // luminous vein inside a much broader red-hot fracture.
       const gap=cellsAt(u+.036*d,v+.044*f,8)
       const skin=smooth(.29,.024,gap)
       const hot=smooth(.13,.013,gap)*(.39+.61*f)
       const split=smooth(.173,.012,cellsAt(v,u,16))*smooth(.33,.72,d)
       const crust=.009+.038*g+.031*e
       rgba[k]=255*(crust+.34*skin+.69*hot+.45*split)
       rgba[k+1]=255*(crust*.276+.113*skin+.91*hot+.56*split)
       rgba[k+2]=255*(crust*.86+.11*skin+.91*hot)
       rgba[k+3]=255
       continue
     }
     if(!water){
       const grain=(sample(i,j,256)-.5)*.16
       const vein=smooth(.24,0,cellsAt(u,v,8))
       grey=.29+.21*b+.18*d+.167*e+.212*f+.224*g+grain-.21*vein*c
     }else if(layer==='froth'){
       const cover=.34*a+.21*b+.17*d+.115*e+.098*f+.067*g
       const large=smooth(.21,.009,cellsAt(u,v,8)),small=smooth(.18,.012,cellsAt(u,v,32))
       const bubbles=max(large*.81,small*.92)*smooth(.235,.5,cover)
       const white=smooth(.42,.66,cover+.12*(f-.5))
       grey=.56+.51*cover+.16*bubbles
       alpha=clamp(.042+.89*white+.67*bubbles+.06*g)
     }else{
       // Tangled capillary waves. A directional train stretches along
       // the wind, while opposing short waves break the long highlights.
       const train=sin((6*u+15*v)*6.283+4*d+3*e)
       const chop=cos((17*u-24*v)*6.283+4*b+4*f)
       const h=.38*train+.21*chop+.63*(e-.5)+.54*(d-.5)+.46*(f-.5)+.22*(g-.5)
       grey=layer==='gradient'?.49+.39*h:.864+.133*h+.04*g
     }
     rgba[k]=rgba[k+1]=rgba[k+2]=255*grey;rgba[k+3]=255*alpha
   }
   saved.set(layer,rgba)
 }
 const map=new T.DataTexture(new Uint8Array(rgba.buffer),size,size)
 map.name='Field detail · '+layer
 map.anisotropy=2;map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
