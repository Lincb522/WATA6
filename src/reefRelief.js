import * as T from 'three'
import {seedRandom} from './model.js'

// A periodic, metric height field. Build it once in object space, so the
// two water renderers and the actual submerged mesh use identical colonies.
// RGB = linear substrate reflectance including local self-shadow; A = relief.
let cached
export const reefSpan=30
export function reefRelief(){
 if(cached)return cached
 const n=512,mask=n-1,N=n*n
 const rgb=new Uint8Array(N*4),h=new Float32Array(N),type=new Uint8Array(N)
 const r=seedRandom(713423),{sin,cos,floor,ceil,sqrt,min,max,PI}=Math
 const index=(x,y)=>(x&mask)+((y&mask)*n)
 const paints=[
   [241,220,157], // shell sand
   [95,90,61],[53,69,38],[67,62,39],[122,112,78], // rubble, turf
   [184,94,51],[226,145,69],[166,75,48],[225,163,118], // plates
   [235,173,94],[215,106,91],[242,180,138],[192,147,92],
   [54,74,59],[112,91,58],[76,90,41],[147,84,91]
 ]
 for(let j=0;j<n;j++){
   const band=1.8*sin(8*PI*j/n)+.76*sin(34*PI*j/n)
   for(let i=0;i<n;i++){
     const k=index(i,j)
     h[k]=.006+.014*r()+.011*(1+cos(2*PI*(37*i+14*j)/n+band+1.36*sin((i-2*j)*PI*12/n)))
   }
 }
 const tau=PI*2
 function dome(x,z,radius,lift,c,base=0,plate=false){
   const scale=.6+r()*.56,angle=tau*r(),u=cos(angle),v=sin(angle)
   const border=ceil(radius*1.3),phase=tau*r()
   for(let j=floor(z)-border;j<=z+border;j++)for(let i=floor(x)-border;i<=x+border;i++){
     const X=i-x,Z=j-z,dx=(X*u-Z*v)/radius,dz=(Z*u+X*v)/(radius*scale)
     const k=index(i,j)
     let d=dx*dx+dz*dz
     if(d>1.55)continue
     d+=.124*sin(dx*9+phase)*sin(11*dz)+.072*sin(dx*13.2+9*dz)
     if(d>=1)continue
     const y=base+lift*(plate?.61+.31*d:sqrt(1-d))+.026*r()
     if(y>h[k]){h[k]=y;type[k]=plate&&d>.76?8:c}
   }
 }
 function twig(x,z,y,angle,size,c,level){
   const vx=cos(angle),vz=sin(angle)
   for(let i=0;i<size;i++){
     const u=i/size,j=round(x+vx*i),k=round(z+vz*i)
     const p=index(j,k),H=y+u*.089
     if(H>h[p]){h[p]=H;type[p]=i>=size-1?11:c}
   }
   if(level>0)for(const e of [-1,1])twig(x+vx*size,z+vz*size,y+.09,angle+e*(.23+r()*.99),size*.71,c,level-1)
 }
 const {round}=Math
 for(let k=0;k<89;k++){
   const X=r()*n,Z=r()*n,w=6+26*r()**1.3
   dome(X,Z,w,.17+.009*w,1+floor(4*r()))
   const hue=5+floor(r()*3)
   for(let j=0;j<16;j++){
     const a=tau*r(),q=w*(r()+.077)
     const x=X+cos(a)*q,z=Z+sin(a)*q
     const height=h[index(floor(x),floor(z))]
     const s=(2.1+w*.19)*(.46+r())
     if(j<7)dome(x,z,s,.079+r()*.27,1+floor(4*r()),height*.7)
     else if(j<11)dome(x,z,s*.84,.07+.099*r(),hue,height+.032,true)
     else if(j<14){
       for(let l=0;l<8;l++)twig(x,z,height+.025,l*.785+r()*.36,s*.65,9+k%4,2)
     }else {
       const tone=13+k%4
       for(let l=0;l<19;l++)dome(x+(r()-.5)*s*2,z+(r()-.5)*s*2,1+2*r(),.17+r()*.16,tone,height*.96)
     }
   }
 }
 for(let i=0;i<2440;i++)dome(n*r(),n*r(),.48+2.7*r()**4,r()*.068,1+floor(r()*4))
 // Broad occlusion, a short raking shadow and a smaller-scale slope term.
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=index(i,j),p=4*k,y=h[k]
   const relief=h[index(i-1,j)]-h[index(i+1,j)]+h[index(i,j+1)]-h[index(i,j-1)]
   let cover=0
   for(const s of [1,3,7,12]){
     const a=h[index(i-s,j+s)]-y-.041*s
     const b=h[index(i,j+s)]-y-.029*s
     cover=max(cover,min(.73,4*max(a,b)/sqrt(s)))
   }
   const shade=(1-cover)*(.89+.166*r()+min(.18,max(-.32,relief*.98)))
   const albedo=paints[type[k]]
   for(let c=0;c<3;c++)rgb[p+c]=min(255,albedo[c]*shade)
   rgb[p+3]=min(255,y*183)
 }
 const tex=new T.DataTexture(rgb,n,n)
 tex.name='Lagoon · carbonate sand, staghorn and plate coral'
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return cached=tex
}
