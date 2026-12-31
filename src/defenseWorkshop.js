import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {schemes} from './world/defenseCatalog.js'

const {PI,round}=Math
const colorsByCode={
 '99a':[0x768459,0x415338,0x2e3f37,0xb7b287],15:[0x7a7b56,0x595b3b,0x464543,0xbbaa7e],
 abrams:[0xc3a97e,0xa48b68,0x766349,0xe6d2ae],merkava:[0x827864,0x655e50,0x4e493e,0xa39a85],
 namer:[0x92876d,0x665c4a,0x453f38,0xb5ac8c],leo:[0x555d40,0x493c2f,0x292d28,0x717559],
 t90:[0x565b40,0x414632,0x33352b,0x817955],k2:[0x59603f,0x6b5037,0x2b2c25,0xb5ad82],
 type10:[0x646046,0x555638,0x433928,0x787253],challenger:[0x53593c,0x404634,0x292e29,0x676948],
 cv90:[0x425940,0x203d2d,0x262c2a,0x687960],oplot:[0x74774c,0x495337,0x373726,0xb9aa72]
}
function variation(unit){
 let n=Number(unit.number)*1781
 return ()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296
}
export function workshop(unit,parent){
 const root=parent
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.818,metalness:.099,side:T.DoubleSide})
 const camo=paint.clone(),batches=new Map()
 const rand=variation(unit),colors=colorsByCode[unit.code]||schemes[unit.palette]
 if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=c.height=512
   const ctx=c.getContext('2d')
   const fill=i=>'#'+colors[i].toString(16).padStart(6,'0')
   ctx.fillStyle=fill(0);ctx.fillRect(0,0,512,512)
   const pixels=['中国','乌克兰','瑞典'].includes(unit.country)
   const solid=['以色列','美国','俄罗斯','印度','巴基斯坦','南非','阿联酋'].includes(unit.country)
   for(let i=0;i<(pixels?67:26);i++){
     const x=round(rand()*32)*16,y=round(rand()*32)*16
     ctx.fillStyle=fill([1,1,2,3,0][i%5])
     if(!pixels){
       ctx.globalAlpha=solid?.074:.82
       const a=rand()*Math.PI*2,size=38+rand()*69
       for(const u of [-512,0,512])for(const v of [-512,0,512]){
         ctx.beginPath();ctx.ellipse(x+u,y+v,size,size*.53,a,0,Math.PI*2);ctx.fill()
         ctx.beginPath();ctx.ellipse(x+u+size*Math.cos(a),y+v+size*Math.sin(a),size*.61,size*.37,a-.72,0,Math.PI*2);ctx.fill()
       }
       ctx.globalAlpha=1;continue
     }
     let dx=0,dy=0
     for(let k=0;k<7;k++){
       dx+=round(rand()*2-1)*16;dy+=round(rand()*2-1)*16
       for(const u of [-512,0,512])for(const v of [-512,0,512])ctx.fillRect(x+u+dx,y+v+dy,48,32)
     }
   }
   // Sun-faded blotches and fine powder streaks under the hard edges.
   for(let i=0;i<86;i++){
     const x=rand()*512,y=rand()*512,r=rand()*67+9
     const g=ctx.createRadialGradient(x,y,0,x,y,r)
     g.addColorStop(0,i%3?'#31262121':'#ead4a229');g.addColorStop(1,'#76665400')
     ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
   }
   for(let i=0;i<10000;i++){
     ctx.fillStyle=i%2?'#29252622':'#edecdf22';ctx.fillRect(rand()*512,rand()*512,rand()*4,1.5)
   }
   const map=camo.map=new T.CanvasTexture(c)
   map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
   map.anisotropy=4
 }
 function add(parent,c,g){
   const a=g.index?g.toNonIndexed():g
   if(g!==a)g.dispose()
   const v=a.attributes.position,colour=new T.Color(c??0xffffff),arr=new Float32Array(v.count*3),uv=new Float32Array(v.count*2)
   const norm=a.attributes.normal
   for(let i=0;i<v.count;i++){
     // Contact darkening on recessed road wheels, underside and lower hull.
     const low=parent===root?Math.max(0,Math.min(1,(1.22-v.getY(i))*.73)):0
     const factor=(1-low*.39)*(1-.12*Math.max(0,-norm.getY(i)))
     arr[i*3]=colour.r*factor;arr[i*3+1]=colour.g*factor;arr[i*3+2]=colour.b*factor
     const nx=Math.abs(norm.getX(i)),ny=Math.abs(norm.getY(i)),nz=Math.abs(norm.getZ(i))
     uv[i*2]=(nx>ny&&nx>nz?v.getZ(i):v.getX(i))*.224
     uv[i*2+1]=(ny>=nx&&ny>nz?v.getZ(i):v.getY(i))*.224
   }
   a.setAttribute('color',new T.BufferAttribute(arr,3))
   a.setAttribute('uv',new T.BufferAttribute(uv,2))
   if(!batches.has(parent))batches.set(parent,[[],[]])
   batches.get(parent)[c==null?1:0].push(a)
 }
 const box=(p,c,x,y,z,l,h,w,tilt=0,r=0,sweep=0)=>{
   const g=r?new RoundedBoxGeometry(l,h,w,1,r):new T.BoxGeometry(l,h,w)
   add(p,c,g.rotateZ(tilt).rotateY(sweep).translate(x,y,z))
 }
 const rod=(p,c,a,b,r,R=r,N=12)=>{
   const v=new T.Vector3(...a),end=new T.Vector3(...b)
   const g=new T.CylinderGeometry(R,r,v.distanceTo(end),N)
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().sub(end).normalize().negate()))
   add(p,c,g.translate(...v.lerp(end,.5).toArray()))
 }
 const joint=(p,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
 const tag=(p,x,y,z,w,h,s)=>{
   if(typeof document==='undefined')return
   const c=document.createElement('canvas');c.width=256;c.height=96
   const ctx=c.getContext('2d');ctx.textAlign='center';ctx.fillStyle='#fff5e0'
   ctx.font='900 78px monospace';ctx.fillText(unit.number,128,76)
   ctx.fillRect(19,12,8,69);ctx.fillRect(228,12,8,69)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
   p.add(m);m.position.set(x,y,z);m.rotation.y=s===-1?PI:0
 }
 function finish(){
   for(const [p,sets] of batches)sets.forEach((pieces,i)=>{
     if(!pieces.length)return
     const m=new T.Mesh(mergeGeometries(pieces),i?camo:paint)
     m.receiveShadow=m.castShadow=true;p.add(m)
     for(const g of pieces)g.dispose()
   })
   batches.clear()
 }
 return {box,joint,rod,tag,finish,rand,colors,add}
}
