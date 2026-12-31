import * as T from 'three'
import {clamp,seedRandom,smooth,mix} from './model.js'

// A moving, body-fixed luminous boundary outside the pressure shell.
// The heat shield is at local -X. Advect two periodic fields aft around
// the hull so looking around reveals different parts of the flow.
function field(seed){
 const rnd=seedRandom(seed),w=512,h=256
 const noise=new Float32Array(w*h),data=new Uint8Array(4*w*h)
 for(let m=16;m<=w;m*=2){
   const n=m>>2,grid=Float32Array.from({length:m*n},()=>rnd()-.5)
   for(let j=0,i=0;j<h;j++){
     const t=j*n/h,y=Math.floor(t),v=smooth(0,1,t-y),a=y*m,b=((y+1)%n)*m
     for(let l=0;l<w;l++,i++){
       const p=l*m/w,x=Math.floor(p),x1=(x+1)%m,u=smooth(0,1,p-x)
       noise[i]+=mix(mix(grid[a+x],grid[a+x1],u),mix(grid[b+x],grid[b+x1],u),v)*(16/m)**.47
     }
   }
 }
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
   const k=noise[i],r=clamp(.49+.8*k)
   const filament=Math.exp(-Math.abs(k-.165)*19)
   data.set([255,39+92*r+57*filament,15+67*filament+32*r,255*clamp(.035+.73*r*r+.49*filament)],i*4)
 }
 const map=new T.DataTexture(data,w,h)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

function build(scene){
 const root=new T.Group()
 root.name='Capsule / aerothermal boundary'
 const map=field(1670)
 const layers=[0,1].map(i=>{
   const tex=i?map.clone():map
   tex.repeat.set(i?1.7:1,i?1.21:.68)
   if(i)tex.wrapS=T.MirroredRepeatWrapping
   const geom=new T.SphereGeometry(2.48+i*.38,76,44)
   const {position:p}=geom.attributes,colors=[]
   for(let j=0;j<p.count;j++){
     const u=p.getY(j)/(2.48+i*.38)
     // Strongest adjacent to the forebody, dim in the low-pressure wake.
     const gain=.09+.91*(1-smooth(-.76,.93,u))
     colors.push(gain*2.37,gain*1.59,gain*1.44)
   }
   geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   const mat=new T.MeshBasicMaterial({map:tex,vertexColors:true,transparent:true,
     side:T.BackSide,depthWrite:false,fog:false,blending:T.AdditiveBlending})
   const o=new T.Mesh(geom,mat)
   o.rotation.z=-Math.PI*.5
   o.renderOrder=-8+i
   root.add(o)
   return o
 })
 scene.add(root)
 return (r,hero)=>{
   root.visible=!!r&&r.thermal>.001
   if(!root.visible)return
   const t=r.elapsed
   root.position.copy(hero.position)
   root.quaternion.copy(hero.quaternion)
   root.rotateZ(r.alpha||0)
   const heat=smooth(.001,.83,r.thermal)**.63
   for(let i=0;i<2;i++){
     const m=layers[i].material
     m.map.offset.set((i?.004:-.007)*t,-(i?.482:.301)*t)
     m.opacity=heat*(i?.93:1.24)*(.94+.042*Math.sin(13*t)+.018*Math.sin(29*t))
   }
 }
}
export function entrySheath(scene){
 let update
 return (r,hero)=>{
   if(r&&!update)update=build(scene)
   update?.(r,hero)
 }
}
