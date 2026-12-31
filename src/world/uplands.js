// The survey layer covers the whole mainland. Turf relief and micro-occlusion
// use the original metre-based UVs and fade into this layer at altitude.
import * as T from 'three'
import {seedRandom} from '../model.js'
import {roadDistance,reserved} from './geo.js'
import {turfRelief} from './meadow.js'
const {min,max,abs,floor,cos,sin}=Math
const ramp=x=>min(1,max(0,x))
const blend=(a,b,t)=>a+(b-a)*t
export function landcover(parent,trees,sample,obstacles){
 const mesh=parent.children.find(m=>m.name==='Limestone shelf'),g=mesh.geometry
 const pos=g.attributes.position,n=g.attributes.normal,col=g.attributes.color
 const w=1968,h=1008,albedo=new Uint8ClampedArray(w*h*4),uv=new Float32Array(pos.count*2)
 const rand=seedRandom(17015),cell=Float32Array.from({length:65536},()=>rand()-.5)
 const at=(x,y)=>cell[(x&255)+((y&255)<<8)]
 function noise(x,z){
   const i=floor(x),j=floor(z)
   let a=x-i,b=z-j;a*=a*(3-2*a);b*=b*(3-2*b)
   return blend(blend(at(i,j),at(i+1,j),a),blend(at(i,j+1),at(i+1,j+1),a),b)
 }
 // Dusty grass between the ridges and sun-baked dolomite above tree line.
 // Occlusion from the skyline removes the bright seams at valley bottoms.
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)
   uv[i*2]=(x+1968)/3936;uv[i*2+1]=(z+1920)/2016
   const gradient=1-n.getY(i)
   let shade=0
   if(y>-.4&&z< -31)for(const r of [22,50,100,205,381]){
     const v=sample(x-r*.27,z+r)
     if(v!==undefined)shade=max(shade,(v-y)/r)
   }
   const occlusion=1-.33*ramp((shade-.32)*1.31)
   const airport=ramp((z+1360)/39)*ramp((-795-z)/51)*ramp((x+1520)/35)*ramp((1571-x)/35)
   const weight=airport*.988
   const lum=occlusion*(1.23-.11*gradient)
   // Keep the lit side cool enough under the warm coastal key light.
   const grass=ramp(1-gradient*5.1)*ramp((85-y)/57)*ramp((-z-19)/46)
   col.setXYZ(i,blend(col.getX(i)*(1-.25*grass),.092,weight)*lum,
     blend(col.getY(i)*(1+.13*grass),.193,weight)*lum,blend(col.getZ(i)*(1+.24*grass),.064,weight)*lum)
 }
 // Fractured rock gullies, irregular dark stands, open fields and
 // independent mowing passes on either side of the landing strip.
 // Factor the ground-cover waves by row/column to avoid millions of
 // trigonometric operations while warming the mainland surface.
 const cover=new Float32Array(w*4)
 for(let i=0;i<w;i++){
   const x=i*2-1967,a=.7*x+1.21*cos(x*1.27),b=x*.27
   cover[4*i]=sin(a);cover[4*i+1]=cos(a)
   cover[4*i+2]=sin(b);cover[4*i+3]=cos(b)
 }
 for(let j=0,k=0;j<h;j++){
   const z=2*j-1919
   const sa=sin(.8*z),ca=cos(.8*z),sb=sin(1.25*z),cb=cos(1.25*z)
   const strip=ramp((z+1360)/28)*ramp((-800-z)/46)
   const side=Math.min(abs(z+1040),abs(z+1270))
   const grassBand=side<26||side>68?0:1
   const swath=floor((z+1040)/7.9)
   const stripe=swath%2?-.047:.026
   const verge=ramp((3.4-abs(side-24.7))*.38)
   const service=ramp((4.6-abs(z+981.5))*.23)
   for(let i=0;i<w;i++,k+=4){
     const x=i*2-1967
     const region=noise(x*.0038,z*.0046),wash=noise(z*.014,x*.013)
     const field=noise(x*.026+wash,z*.044+region)
     const rock=noise((x+z*.615)*.117+field,(z-.25*x)*.053+wash)
     const patch=region*.33+wash*.29+field*.31+rock*.22
     const stone=ramp((abs(rock+.54*field)-.11)*4.4)
     const forest=ramp((.44*wash+field*.56+region-.13)*4)
     const airport=strip*ramp((x+1520)*.027)*ramp((1575-x)*.027)
     let l=.605+.54*patch+.131*stone-.233*forest
     const grit=(rand()-.5)*.199
     // Sub-metre thatch mottling broadens into cooler grass islands as
     // the 3D cover recedes. Use the same patch axes as the planted cells.
     const thatch=.53*(cover[4*i]*ca+cover[4*i+1]*sa)+.25*(cover[4*i+2]*sb+cover[4*i+3]*cb)
     let R=l+.108*wash-.078*forest,G=l+.045*field+.041*forest,B=l+.039+.05*forest-.056*wash
     R-=.069*thatch+.038
     G+=.039*thatch
     B+=.028*thatch
     if(airport>0){
       // Directional mowing, irregular clover beds and grass bleached by
       // hardstand runoff. Narrow parallel maintenance tracks follow the fence.
       const tuft=noise(x*.314+rock,z*.328+field)
       const damp=noise(x*.058+.24*field,z*.106+wash)
       const straw=ramp((tuft*.29+damp*.58+field*.31+.21*rock-.12)*3.95)
       const track=ramp(1.25-abs(abs(z+1094+2.05*sin(x*.013)+wash)-1.48)*.71)
       const dust=ramp((verge+service+track*.77)*(.84+.61*tuft+.46*wash))
       const wet=field*.18+wash*.17+.23*rock+tuft*.17+damp*.27
       const cut=(.52+.48*grassBand)*stripe*(1+wash*.6)
       const base=.55+cut+wet
       R=blend(R,base+.37*straw+.47*dust+.15*region,airport)
       G=blend(G,base+.077*straw+.071*dust+.057*wash,airport)
       B=blend(B,base-.13*straw+.11*dust+.14*wash,airport)
     }
     albedo[k]=255*(R+grit)
     albedo[k+1]=255*(G+grit)
     albedo[k+2]=255*(B+grit)
     albedo[k+3]=255
   }
 }
 // Smallholdings occupy shallow slopes only. Their footprints also
 // determine the positions of cottages, hedges and access tracks.
 const lots=[],farms=[]
 function stamp(x,z,r,opacity){
   const X=(x+1968)*.5,Z=(z+1920)*.5
   for(let b=max(0,floor(Z-r));b<min(h,Z+r);b++)for(let a=max(0,floor(X-r));a<min(w,X+r);a++){
     const k=(a+w*b)*4,L=1-opacity*ramp(1-((b-Z)**2+(a-X)**2)/(r*r))
     albedo[k]*=L;albedo[k+1]*=L;albedo[k+2]*=L
   }
 }
 for(let t=0;t<1900&&lots.length<68;t++){
   const x=-1630+rand()*3230,z=-854+rand()*743
   const y=sample(x,z)
   if(y==null||y<0||y>48||reserved(x,z)||roadDistance(x,z,120)<77)continue
   if(lots.some(q=>(q.x-x)**2+(q.z-z)**2<150*150))continue
   const a=rand()*.92-.46,c=cos(a),s=sin(a)
   const span=50+rand()*19,depth=36+rand()*18
   const point=(u,v)=>[x+u*c-v*s,z+u*s+v*c]
   if([[-1,-1],[1,-1],[1,1],[-1,1]].some(([u,v])=>{
     const [X,Z]=point(u*span,v*depth)
     return reserved(X,Z)||roadDistance(X,Z,20)<15||abs((sample(X,Z)??-500)-y)>11
   }))continue
   lots.push({x,z})
   const tones=[[.62,.78,.54],[.99,.78,.65],[.95,.95,.61],[.54,.71,.58],[.85,.74,.55],[.67,.87,.67]]
   const offset=floor(rand()*6)
   for(let j=-43;j<=43;j++)for(let i=-43;i<=43;i++){
     const u=(i*c+j*s)*2,v=(j*c-i*s)*2
     const edge=min(span-abs(u),depth-abs(v))
     if(edge<0)continue
     const m=(floor((x+1968)*.5)+i+w*(floor((z+1920)*.5)+j))*4
     const f=noise(i*.45,j*.25)+.7*noise(i*.13,j*.12)
     const plot=(offset+(u<0?2:0)+(v<4?1:0))%6
     const lane=abs(v-3+1.5*sin(.05*u))<1.75||abs(u)<1.32
     const rows=floor((plot%2?u:v)/3.6)%2
     for(let ch=0;ch<3;ch++){
       const tone=lane?[.96,.79,.71][ch]:tones[plot][ch]*(edge<3?.55:1)
       albedo[m+ch]=blend(albedo[m+ch],255*tone*(.89+.11*abs(rows)+.15*f),ramp(edge*.63))
     }
   }
   for(let i=-span;i<span;i+=6+rand()*4){
     if(rand()<.24)continue
     const [u,v]=point(i,depth+rand()*2)
     const H=sample(u,v)
     if(H>=0)trees[2].push({x:u,z:v,y:H-.24,a:rand()*6,s:.56+.35*rand(),l:.8+rand()*.32,g:1,b:.94})
   }
   const [X,Z]=point(-span+9,depth-9),Y=sample(X,Z)
   if(Y>=0&&abs(Y-(sample(X+6,Z)??0))<.9&&abs(Y-(sample(X,Z+6)??0))<.9){
     const width=9+rand()*6
     farms.push([X,Y,Z,width])
     obstacles.push({x:X,y:Y+2.48,z:Z,w:width,d:7.7,h:5.5})
     stamp(X,Z-4,6,.73)
   }
 }
 // Canopy shadows remain visible after a stand passes the 3D LOD range.
 for(const kind of [1,2])for(const tree of trees[kind]){
   const {x,z,s}=tree
   if(z>0||z< -1900||abs(x)>1920)continue
   stamp(x,z,(kind===1?3.6:2.4)*s,.46)
   stamp(x+.9*s,z-4.5*s,(kind===1?3.2:2.1)*s,.49)
 }
 const texture=new T.DataTexture(new Uint8Array(albedo.buffer),w,h)
 texture.name='Riviera · hills, terraces & grass';texture.channel=1
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.anisotropy=4;texture.generateMipmaps=true;texture.needsUpdate=true
 g.setAttribute('uv1',new T.BufferAttribute(uv,2))
 mesh.material=mesh.material.clone();mesh.material.map=texture
 turfRelief(mesh.material)
 return {farms,soil:mesh.material}
}
