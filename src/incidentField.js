// Deposits cling to the terrain instead of moving with camera-facing mist.
// A world-space lattice follows the observer in whole-cell increments. Stable
// noise UVs and a zero-density rim hide its boundary. Only one field is live.
import * as T from 'three'
import {fireFront,fireWidth,seaLevel} from './hazardMath.js'
import {throat,runout} from './caldera.js'
import {handheld} from './handheld.js'
import {impactTexture} from './impactTexture.js'
import {reliefMap} from './surfaceDetail.js'
import {smooth,clamp,seedRandom} from './model.js'
const {abs,sin,cos,min,max,floor,exp,hypot}=Math
const groundLayers={
 blizzard:[0xcaddec,.87,.188],frost:[0xa3bdce,.42,.057],hail:[0xe0edfb,.62,.072],
 icestorm:[0x84aabb,.21,.072],sandstorm:[0xb77f4b,.86,.113],ashfall:[0x81776e,.93,.08],
 fire:[0x201711,.91,.071],industrial:[0x291e1a,.89,.07],wildfire:[0x201712,.95,.087],
 earthquake:[0x91745f,.94,.065],tornado:[0x523f30,.89,.078],
 cloudburst:[0x577285,.16,.05],squall:[0x537088,.17,.05],typhoon:[0x586f7e,.23,.05],
 hurricane:[0x536879,.23,.05],cyclone:[0x4b6986,.22,.05]
}
const fire=new Set(['fire','wildfire','industrial'])
const rnd=seedRandom(52231),table=Float32Array.from({length:65536},rnd)
const at=(x,z,k=255)=>table[(x&k)+((z&k)<<8)]
function noise(x,z,k){
 const i=floor(x),j=floor(z),tx=x-i,tz=z-j
 const u=tx*tx*(3-2*tx),v=tz*tz*(3-2*tz)
 return (at(i,j,k)*(1-u)+at(i+1,j,k)*u)*(1-v)+(at(i,j+1,k)*(1-u)+at(i+1,j+1,k)*u)*v
}
let density
function pattern(){
 const n=128
 if(!density){
   density=new Uint8Array(4*n*n)
   for(let z=0,i=0;z<n;z++)for(let x=0;x<n;x++,i+=4){
     const d=.51*noise(x/16,z/16,7)+.248*noise(x/4,z/4,31)+.242*at(x,z)
     density[i]=density[i+1]=density[i+2]=176+78*d
     density[i+3]=255*smooth(.15,.63,d)
   }
 }
 const m=new T.DataTexture(density,n,n)
 m.wrapS=m.wrapT=T.RepeatWrapping
 m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipmapLinearFilter
 m.generateMipmaps=m.needsUpdate=true
 return m
}
export function createDeposits(parent){
 const n=handheld?32:48,width=n+1,count=width*width
 const grainMap=impactTexture('mineral')
 const mat=new T.MeshStandardMaterial({map:pattern(),normalMap:reliefMap(grainMap),roughnessMap:grainMap,
   transparent:true,vertexColors:true,depthWrite:false,
   roughness:.78,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const geo=new T.BufferGeometry(),field=new T.Mesh(geo,mat),idx=[]
 const attr=(name,size)=>{
   const a=new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage)
   geo.setAttribute(name,a);return a
 }
 const p=attr('position',3),c=attr('color',4),uv=attr('uv',2)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=j*width+i;idx.push(k,k+width,k+1,k+width,k+width+1,k+1)
 }
 geo.setIndex(idx)
 field.name='Incident · deposited snow, silt, frost and char'
 field.frustumCulled=false;field.receiveShadow=true;field.visible=false;parent.add(field)
 const height=new Float32Array(count),grain=new Float32Array(count)
 const cache=new Float32Array(4096),xs=new Float64Array(4096),zs=new Float64Array(4096)
 let last,stamp=-2,ox,oz
 function clear(){field.visible=false;last=null}
 function update(e,warm=false){
   const settings=groundLayers[e?.id]
   if(!settings||!e.power||e.aloft<.5||e.distance>e.radius*2.2+52)return clear()
   const {id,px,pz,t}=e
   const burn=fire.has(id),quake=id==='earthquake',path=id==='tornado'
   const snow=id==='blizzard',ice=id==='icestorm'||id==='frost'||id==='hail'
   const rain=settings[1]<.25&&!ice
   const step=burn?.68:handheld?1.47:1.14
   const X=floor(px/step)*step,Z=floor(pz/step)*step
   const move=e!==last||X!==ox||Z!==oz||stamp>t
   if(!move&&t-stamp<.104)return
   if(e!==last||stamp>t||abs(ox-X)+abs(oz-Z)>150)xs.fill(NaN)
   stamp=t;last=e;ox=X;oz=Z
   field.position.set(X,0,Z)
   mat.color.setHex(settings[0]);mat.roughness=settings[1]
   mat.normalScale.setScalar(rain?.081:ice?.18:snow?.23:burn?.43:.6)
   const wetness=smooth(.16,snow?12:ice?9:5,t)*smooth(0,.14,1-e.phase)
   const range=fireWidth(e),offset=e.speed*t
   let active=0
   for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++,k++){
     const a=(i-n*.5)*step,b=(j-n*.5)*step,x=X+a,z=Z+b
     if(move){
       // Local coordinates also preserve texture precision on continental tiles.
       const ux=Math.round(x/step),uz=Math.round(z/step),cell=(ux&63)+((uz&63)<<6)
       if(xs[cell]!==ux||zs[cell]!==uz){
         xs[cell]=ux;zs[cell]=uz;cache[cell]=e.ground(x,z)
       }
       height[k]=cache[cell]
       grain[k]=.61*noise(x*.28,z*.28)+.29*noise(x*.98,z*.98)+.1*noise(x*4,z*4)
       uv.setXY(k,x*.21,z*.21)
     }
     const grain0=grain[k],g=height[k],dx=x-e.x,dz=z-e.z
     const along=dx*e.dx+dz*e.dz,side=dz*e.dx-dx*e.dz
     const rim=1-smooth(.66,1,hypot(i-n/2,j-n/2)/(n*.5))
     let alpha=0
     if(g>seaLevel&&rim>0){
       if(burn){
         const edge=fireFront(side,t)+(grain0-.48)*5
         alpha=smooth(-2.8,1.4,edge-along)*smooth(-2,1.8,along+offset+2)*smooth(-2.9,1.9,range-abs(side)+(grain0-.5)*5)
       }else if(path){
         alpha=smooth(-2,6,along+offset)*smooth(-1,5,-along)*smooth(0,6,10+grain0*3.1-abs(side))
       }else if(quake){
         alpha=smooth(0,6,8+grain0*4-abs(side-along*.17))*(1-smooth(26,40,abs(along)))*.74
       }else{
         const bias=snow?.34:ice?.09:rain?-.07:.045
         alpha=clamp(smooth(.23,.72,grain0+bias)*e.exposure)
       }
     }
     const wet=alpha*rim*wetness
     const h=settings[2]*wet*(.32+grain0*1.26),tone=.69+.54*grain0
     p.setXYZ(k,a,g+.054+h,b)
     c.setXYZW(k,tone,tone,tone,wet*(rain?.47:ice?.68:.95))
     if(wet>.01)active++
   }
   field.visible=active>0||warm
   c.needsUpdate=p.needsUpdate=true
   if(move)uv.needsUpdate=true
   geo.computeVertexNormals()
 }
 return {update,clear,dispose(){clear();field.removeFromParent();geo.dispose();mat.map.dispose();grainMap.dispose();mat.normalMap.dispose();mat.dispose()}}
}

// Reuse the stage's resident point source. Lighting resets it every frame
// before this pass. Changing intensity does not rebuild the shader pipeline.
export function illuminateImpact(light,e){
 if(!light||!e)return
 const {id,x,y,z,t,power}=e
 let color=0xff823c,strength=0,reach=24
 let X=x,Y=y+2.94,Z=z
 if(e.flash>.013){
   X=e.boltX;Y=e.boltY+7.4;Z=e.boltZ
   color=0xc4dbff;strength=6300*e.flash;reach=91
 }else if(fire.has(id)||id==='volcano'){
   const eruption=id==='volcano'
   const span=eruption?0:fireWidth(e)
   const q=max(-span,min(span,(e.pz-z)*e.dx-(e.px-x)*e.dz))
   X-=q*e.dz;Z+=q*e.dx
   const head=eruption?runout(0,e.phase,e.level):0
   const toe=eruption&&e.pz-z>40?min(e.pz-z,head):0
   if(toe>0){X-=throat(toe,0);Z+=toe}
   Y=max(seaLevel,e.ground(X,Z))+(eruption?13-10*smooth(11,45,toe):2.64)+.49*sin(t*8.71)
   const flicker=.839+.106*sin(t*7.9)+.063*sin(t*12.3)+.094*cos(t*21.4)+.036*sin(t*37.4)
   const boom=id==='industrial'?exp(-(t%5.49)*2.89):0
   strength=(eruption?970:id==='fire'?56:112)*power*(flicker+boom*7)
   if(eruption)strength*=1-.877*smooth(11,51,toe)
   reach=eruption?54-31*smooth(11,51,toe):23+16*boom
 }else if(id==='meteor'){
   const elapsed=t-e.duration*.18
   if(elapsed<0)return
   Y+=e.effect==='airburst'?27:5
   strength=7800*exp(-2.47*elapsed);reach=110;color=0xffd8aa
 }else if(id==='power'){
   Y+=2.17
   strength=22*power*exp(-9*((t*.672)%1));color=0x82adff;reach=14
 }
 if(strength<.01)return
 light.position.set(X,Y,Z)
 light.intensity=strength;light.distance=reach;light.decay=1.84;light.color.setHex(color)
}
