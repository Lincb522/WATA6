import * as T from 'three'
import {seedRandom} from '../model.js'
import {reliefMaterial,reliefMap} from '../surfaceDetail.js'

const {floor,min,max,abs,cos,sin}=Math
let pavement,paint,slabs,plaster
function map(data,w,h,name,channel=0,color=false){
 const t=new T.DataTexture(new Uint8Array(data.buffer),w,h)
 t.name='WATA · '+name;t.channel=channel
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
 if(color)t.colorSpace=T.SRGBColorSpace
 return t
}
function field(rand,w,h){
 const seeds=Float32Array.from({length:w*h},()=>rand()-.5)
 return function(x,y,stride){
   x/=stride;y/=stride
   const X=floor(x),Y=floor(y),a=X&(w/stride-1),b=Y&(h/stride-1)
   const c=(X+1)&(w/stride-1),d=(Y+1)&(h/stride-1)
   let u=x-X,v=y-Y
   u=u*u*(3-2*u);v=v*v*(3-2*v)
   return (seeds[b*w+a]*(1-u)+seeds[b*w+c]*u)*(1-v)+(seeds[d*w+a]*(1-u)+seeds[d*w+c]*u)*v
 }
}

// This layer spans 21.4 × 10.7 metres. At this scale the same stone cannot
// also resolve correctly under a tyre, so the original 3.84 m tangent relief
// remains independent. Tyre wear follows the road, repairs stay world-locked.
export function roadSkin(city=false){
 if(!pavement){
   const w=1024,h=512,rand=seedRandom(91274),sample=field(rand,w,h)
   const pixels=new Uint8ClampedArray(w*h*4)
   const at=(x,y)=>4*((x&1023)+(y&511)*1024)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=at(x,y),s=sample(x,y,128),c=sample(x+19*s,y,32)
     const f=sample(x,y+c*5,8),grit=rand()+rand()-1
     const oil=min(1,max(0,(.68*s+c+.32*f+.12*grit-.35)*5))
     const dust=s*.54-f*.29+c*.34
     const k=189+41*s+23*c+20*f+52*grit-34*oil-(grit<-.74?53:0)
     pixels[i]=k+dust*13;pixels[i+1]=k+2;pixels[i+2]=k+4-17*dust;pixels[i+3]=255
   }
   // Repaired seams feather into the older binder. Branches taper instead of
   // ending at a UV edge; wrap the actual strokes as well as the noise.
   function split(x,y,angle,length,width){
     for(let j=0;j<length;j++){
       angle+=(rand()-.5)*.45
       x+=cos(angle)+(rand()-.5)*.62;y+=sin(angle)+(rand()-.5)*.62
       const strength=min(1,j/13,(length-j)/26)
       const r=width*(.5+.47*rand()),extent=Math.ceil(r*1.9)
       for(let u=-extent;u<=extent;u++)for(let v=-extent;v<=extent;v++){
         const d=(u*u+v*v)/(r*r)
         if(d>3.5)continue
         const i=at(floor(x)+u,floor(y)+v)
         const factor=1+strength*(d<1?-.28:d<1.67?-.104:.021)
         for(let k=0;k<3;k++)pixels[i+k]*=factor
       }
       if(width>1&&rand()<.028)split(x,y,angle+(rand()>.5?.9:-.87),37+rand()*69,.79)
     }
   }
   for(let i=0;i<12;i++)split(rand()*w,rand()*h,rand()*6.28,47+rand()*147,.72+rand()*1.1)
   const coast=map(pixels,w,h,'weathered chipseal',0,true)
   coast.repeat.set(.2,.4)
   // Transverse wear uses normalized lane coordinates. Baking the stripe
   // profile here avoids eight extra strips on every curved road segment.
   const swept=pixels.slice()
   for(let y=0;y<h;y++){
     const side=abs(y/h-.5),d=min(abs(side-.163),abs(side-.338))
     for(let x=0;x<w;x++){
       const k=at(x,y),sag=sample(x,y,128)
       const dust=max(0,1-abs(d+sag*.016)/.062)
       const factor=1-dust*(.156+sag*.072)+.045*max(0,1-min(side,.5-side)/.08)
       for(let j=0;j<3;j++)swept[k+j]*=factor
     }
   }
   const metro=map(swept,w,h,'wheel paths',0,true)
   pavement={coast,metro}
 }
 return city?pavement.metro:pavement.coast
}

// The paint is a worn solid film. Scuffs expose asphalt color in the
// aggregate troughs without introducing transparent depth-sorting errors.
export function roadPaintMaterial(){
 if(!paint){
   const n=256,rand=seedRandom(7351),sample=field(rand,n,n)
   const pixels=new Uint8ClampedArray(n*n*4)
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const k=(y*n+x)*4,s=sample(x,y,32),f=sample(x,y,4)
     const grit=rand()-.5,loss=min(1,max(0,(s*.42+f*.6+grit*.53-.23)*7))
     const tint=219+34*s+32*grit+24*f-125*loss
     pixels[k]=tint;pixels[k+1]=tint;pixels[k+2]=tint+2;pixels[k+3]=255
   }
   paint=map(pixels,n,n,'thermoplastic line paint',1,true)
 }
 return reliefMaterial(new T.MeshStandardMaterial({
   vertexColors:true,map:paint,side:T.DoubleSide,roughness:.79
 }),'asphalt',.29,1)
}

export function sidewalkMaterial(){
 if(!slabs){
   const n=512,rand=seedRandom(19381),sample=field(rand,n,n)
   const color=new Uint8ClampedArray(n*n*4),depth=new Uint8ClampedArray(n*n*4)
   const courses=Float32Array.from({length:128},()=>rand()-.5)
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     const k=(y*n+x)*4,row=y>>5,w=(x+(row%2)*32)&511
     const bound=min(y&31,31-(y&31),w&63,63-(w&63))
     const block=courses[row*8+(w>>6)],grit=rand()-.5
     const stain=sample(x,y,128)+.56*sample(x,y,16)+.27*sample(x,y,4)
     const joint=max(0,1-bound*.45+.36*grit)
     const value=221+28*stain+35*block+33*grit-81*joint
     color[k]=value-3;color[k+1]=value;color[k+2]=value+6+13*block;color[k+3]=255
     depth[k]=123+29*grit+12*block-82*joint+11*stain
     depth[k+1]=209+52*stain+29*block+42*joint
     depth[k+2]=depth[k+3]=255
   }
   const roughnessMap=map(depth,n,n,'paver bevel and grout',1)
   slabs={map:map(color,n,n,'staggered paving',1,true),roughnessMap,normalMap:reliefMap(roughnessMap)}
 }
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide,...slabs})
 mat.normalScale.setScalar(.59)
 return mat
}

// Coastal neighborhoods share one batch with 16 atlas cells. Tile joints,
// stucco, shutters, polished glass and the metal shop frames must therefore
// share UVs, but not the same reflectance or surface depth.
export function coastalFinish(material){
 if(!plaster){
   const n=512,rand=seedRandom(3821),sample=field(rand,n,n)
   const data=new Uint8ClampedArray(n*n*4)
   for(let j=0;j<256;j++)for(let i=0;i<n;i++){
     const k=((511-j)*n+i)*4,cell=(i>>7)+(j>>7)*4
     const x=(i&127)*3+1,y=(j&127)*3+1
     const grit=rand()-.5,damp=sample(i,j,16),pore=sample(i,j,4)
     let h=128,r=235
     if(cell===1){
       h+=31*grit+14*pore+23*damp-(grit<-.46?23:0)
       r+=24*damp+15*pore+17*grit
     }else if(cell===2){
       const tile=(y+4)%28
       h+=cos((x-8)*.39)*32+tile*.95+9*grit-(tile>23?51:0)
       r=178+33*damp+19*grit+(tile>23?48:0)
     }else if(cell===3||cell===7){
       const wood=cell===7,joint=(y+4)%(wood?24:41)<3
       h+=24*grit+17*pore+(wood?8*sin(y*1.12+2*damp):0)-(joint?41:0)
       r=(wood?185:223)+21*damp+17*pore+22*grit
     }else if(cell===4||cell===5){
       const frame=x<27||x>=356||y<20||y>=358||(x>=185&&x<199)||(y>=129&&y<139)||(y>=252&&y<262)
       const wall=cell===5&&y<126&&(x-192)**2+(y-126)**2>177**2
       h+=wall?71+19*grit:frame?50:1.5*damp
       r=wall?204:frame?156:53+23*damp+6*pore
     }else if(cell===6){
       if(x>30&&x<354&&y>24&&y<367)h+=y>171&&y<192?40:((y-24)%13)*4
       r=185+13*grit+17*damp
     }
     data[k]=h;data[k+1]=r
   }
   for(let i=0;i<n*n/2;i++){data[4*i]=128;data[4*i+1]=214}
   for(let i=0;i<n*n;i++)data[4*i+2]=data[4*i+3]=255
   plaster=map(data,n,n,'harbor masonry and glass')
 }
 material.roughnessMap=plaster;material.normalMap=reliefMap(plaster)
 material.normalScale.setScalar(.53)
 return material
}
