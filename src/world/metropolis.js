import {capture,bindRanges,connectPart} from './buildingParts.js'
import {urbanForm} from './urbanForm.js'
import {cityIndex,districtHeight,landmarkDistrict,model} from './metropolisLandmarks.js'
import {airport} from './metropolisAirport.js'
import {airport as portFor} from './airlinePlan.js'
import {rampDetail} from './airportRamp.js'
import {airportFacade} from './airportFacade.js'
import {Stonework} from './settlements.js'
import * as T from 'three'
import {glazingMaterial,reliefMaterial,metricUV} from '../surfaceDetail.js'
import {foliageMaterial} from '../surfaceLight.js'
import {riverfront} from './riverfront.js'
import {seedRandom} from '../model.js'
import {cityAtlas} from './metropolisAtlas.js'

const {floor,ceil,hypot,sin,cos,PI,min,max,abs}=Math
const tau=2*PI
const white=0xffffff,steel=0x596776,slab=0xc7c6bd
const half=n=>n%400===0?9:7
const cache=new Map()
function dye(color){
 if(!cache.has(color))cache.set(color,new T.Color(color))
 return cache.get(color)
}
// Quads stored in road coordinates. All faces of a district sharing a
// material have one index buffer. No per-pane objects or per-frame draw list.
export class Batch{
 constructor(){this.p=[];this.u=[];this.c=[];this.i=[]}
 face(a,b,c,d,color=white,u=0,v=0,U=1,V=1,shade=1,light=1){
   const n=this.p.length/3,t=dye(color),r=t.r,g=t.g,b1=t.b
   this.p.push(...a,...b,...c,...d)
   this.u.push(u,v,U,v,U,V,u,V)
   for(let j=0;j<4;j++){
     const k=j<2?shade:light
     this.c.push(r*k,g*k,b1*k)
   }
   this.i.push(n,n+1,n+2,n,n+2,n+3)
 }
 flat(color,x,y,z,w,d){
   const a=x-w*.5,b=x+w*.5,k=z-d*.5,f=z+d*.5
   this.face([a,y,f],[b,y,f],[b,y,k],[a,y,k],color)
 }
 wall(color,x,y,z,w,h,d,u=0,v=0,U=1,V=1,shade=.75){
   this.face([x-w/2,y,z-d/2],[x+w/2,y,z+d/2],[x+w/2,y+h,z+d/2],[x-w/2,y+h,z-d/2],color,u,v,U,V,shade)
 }
 box(color,x,y,z,w,h,d,top=true){
   const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2
   this.wall(color,x,y,f,w,h,0)
   this.wall(color,x,y,b,-w,h,0)
   this.wall(color,l,y,z,0,h,d)
   this.wall(color,r,y,z,0,h,-d)
   if(top)this.flat(color,x,y+h,z,w,d)
 }
 // Straight-sided and tapered circular structures. UV width is measured
 // along the circumference, height in commercial floors.
 ring(color,x,y,z,r,R,h,n,style=-1,phase=0,twist=0){
   let a,b
   for(let j=0;j<=n;j++){
     const angle=phase-j*tau/n
     const p=[x+r*cos(angle),y,z+r*sin(angle)],q=[x+R*cos(angle+twist),y+h,z+R*sin(angle+twist)]
     if(j){
       const step=style<0?1:1/8
       this.face(a,p,q,b,color,max(0,style)*step+.001,0,max(0,style)*step+step-.001,h/125,.72)
     }
     a=p;b=q
   }
 }
 sign(tile,x,y,z,w,h,d){
   const u=(tile%4)*.25,v=.75-floor(tile/4)*.25
   this.wall(white,x,y,z,w,h,d,u+.002,v+.003,u+.248,v+.247,.92)
 }
 flush(parent,mat,name,cast=false){
   if(!this.i.length)return
   const g=new T.BufferGeometry()
   g.setIndex(this.i)
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2))
   if(mat.normalMap?.channel===1)metricUV(g)
   g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
   g.computeVertexNormals();g.computeBoundingSphere()
   const mesh=new T.Mesh(g,mat)
   mesh.castShadow=cast;mesh.receiveShadow=true;mesh.name=name
   mesh.matrixAutoUpdate=false;parent.add(mesh);bindRanges(this,mesh)
   this.p.length=this.c.length=this.i.length=this.u.length=0
 }
}
export function geographicLandmark(mark,facade,obstacles){
 const solid=new Batch(),glass=new Batch(),lights=new Batch(),root=new T.Group()
 model({solid,glass,lights,obstacles,far:false},mark)
 solid.flush(root,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),mark.name)
 glass.flush(root,facade,mark.name+' · 幕墙')
 if(lights.i.length)lights.flush(root,new T.MeshBasicMaterial({vertexColors:true}),mark.name+' · 灯带')
 return root
}
function roads(road,b,form){
 // A continuous curb-to-curb surface. UVs are cut at exactly the adjoining
 // road edge, including asymmetric joins between secondary and main roads.
 for(let a=-1600;a<=1600;a+=100){
   const w=half(a),v=w===9?.001:.501,V=v+.498
   for(let k=-1700;k<1700;k+=100){
     const l=k+(k===-1700?0:half(k)),r=k+100-(k===1600?0:half(k+100)),y=.035
     const u=(l-k)*.01,U=(r-k)*.01
     if(form.link(k+50,a,0))road.face([l,y,a+w],[r,y,a+w],[r,y,a-w],[l,y,a-w],white,u,v,U,V)
     if(form.link(a,k+50,1))road.face([a-w,y,l],[a-w,y,r],[a+w,y,r],[a+w,y,l],white,u,v,U,V)
     if(k>=-1600&&form.node(k,a)){
       const left=k-half(k),right=k+half(k)
       road.face([left,y,a+w],[right,y,a+w],[right,y,a-w],[left,y,a-w],white,.38,.535,.62,.69)
     }
   }
 }
}
const paint=[0xfdf9f6,0xe4f3fb,0xc9dfec,0xf1eae1,0xdfe5ea,0xeec7a6,0xe8eff8,0xf0d1c1]
const trim=[0x6d7884,0xe4dacd,0xc3c5bf,0x60798a,0x454f5d,0xb7875b,0x877563,0x798992]
function envelope(b,f,x,z,w,d,y,h,style,color,r){
 const t=style*.125+.001,u=t+.123*min(1,w/36),k=t+.123*min(1,d/36)
 const v=floor(r()*32)/32,V=v+max(1,Math.round(h/(style<4?4.2:3.48)))/32
 const shade=y<8?.41:.83
 f.wall(color,x,y,z+d/2,w,h,0,t,v,u,V,shade)
 f.wall(color,x,y,z-d/2,-w,h,0,t,v,u,V,shade)
 f.wall(color,x+w/2,y,z,0,h,-d,t,v,k,V,shade)
 f.wall(color,x-w/2,y,z,0,h,d,t,v,k,V,shade)
 b.flat(trim[style],x,y+h,z,w,d)
}
function plot(b,f,obstacles,x,z,w,d,H,style,r,variant){
 const color=paint[floor(r()*paint.length)],high=H>75
 const tibetan=variant===6
 if(tibetan){
   const h=H+.44
   envelope(b,f,x,z,w,d,.16,H,4+style%4,r()<.5?0xfffbf1:0xfff5e9,r)
   b.box(0x7b2d1d,x,h-.99,z,w+.33,.86,d+.33)
   b.box(0x392621,x,h-.13,z,w+.52,.29,d+.52)
   b.flat(0xe7dfc4,x,h+.19,z,w-.33,d-.33)
   const ox=x+w*(r()-.5)*.46,oz=z+d*(r()-.5)*.38
   const extent=.19+.22*r()
   if(r()<.73){
     b.box([0xc39870,0xfcf6da,0xf3debf][floor(r()*3)],ox,h+.22,oz,w*extent,2.04,d*.34)
     b.box(0x82392b,ox,h+2.24,oz,w*extent+.38,.34,d*.36)
   }
   if(r()<.4){
     b.box(0x46607a,x-w*.29,h+.32,z+d*.27,w*.17,.28,4.3)
     b.box(0x5c6370,x-w*.29,h+.62,z+d*.27,w*.018,.21,4.3)
   }
   obstacles.push({x,y:h/2,z,w,h,d})
   return
 }
 const podium=high?6.6:5.25
 const out=high&&r()>.23?2.6:.4
 // The podium and shaft are separate obstacles wherever they have a
 // substantial setback. Air traffic gets the actual height of each tier.
 const collider=(y,h,W,D)=>obstacles.push({x,z,y:y+h/2,w:W,h,d:D})
 envelope(b,f,x,z,w,d,.16,podium,0,0xc5d5de,r)
 b.box(trim[style],x,podium+.16,z,w+.34,.52,d+.34)
 collider(0,high?podium+.68:H+.52,w,d)
 const sides=style<4&&high&&r()>.67
 let y=podium+.68,W=w-out*2,D=d-out*2
 const tiers=high?(H>160&&r()>.49?3:r()>.34?2:1):1
 for(let i=0;i<tiers;i++){
   const h=i===tiers-1?H-y:(H-y)*(i===0?.74:.59)
   envelope(b,f,x,z,W,D,y,h,style,color,r)
   if(high)collider(y,h,W,D)
   if(sides)for(const s of [-1,1])for(const q of [-1,1]){
     b.box(0xa5acb0,x+s*(W*.5-.32),y,z+q*(D*.5-.32),.94,h,.94)
   }
   y+=h
   if(i+1!==tiers){W*=.84;D*=.82}
 }
 const pitched=H<58&&[1,8,10,12,13,14,15,19,20].includes(variant)
 if(pitched){
   const tile=variant===14||variant===13?0xa85336:variant===20?0xe2e0d7:variant===19?0x81563b:0x59636b
   const top=H+min(5,D*.127)
   const left=x-W*.515,right=x+W*.515
   const nw=[left,H,z-D*.52],ne=[right,H,z-D*.52],sw=[left,H,z+D*.52],se=[right,H,z+D*.52]
   const a=[x-W*.33,top,z],q=[x+W*.33,top,z]
   b.face(sw,se,q,a,tile);b.face(ne,nw,a,q,tile)
   b.face(nw,sw,a,a,tile);b.face(se,ne,q,q,tile)
   b.box(tile,x,top,z,W*.71,.46,.64)
   b.box(0x3f403f,x,H-.31,z,W*1.024,.34,D*1.024)
   return
 }
 // Parapets, plant rooms and lift overruns.
 b.box(0x8d97a0,x,H,z,W+.22,.52,D+.22)
 b.box(trim[(style+1+variant)%8],x,H+.52,z,W*.34,high?4.2:2.46,D*.45)
 if(high){
   const px=x-W*.29
   b.box(0x535e66,px,H+.52,z,W*.14,1.53,D*.64)
   for(let i=-1;i<=1;i++)b.flat(0x252f39,px,H+2.07,z+i*D*.216,W*.106,D*.16)
 }
}
function tree(t,x,z,h,i){
 const w=h*.85,u=i?.501:.001
 t.wall(white,x,.16,z,w,h,0,u,.003,u+.498,.998,.74)
 t.wall(white,x,.16,z,0,h,w,u,.003,u+.498,.998,.74)
}
function district(b,f,t,paving,blocks,obstacles,x,z,site,marks){
 const variant=cityIndex(site)
 const seed=(x*262147+z*743+variant*212709)|0
 const r=seedRandom(seed)
 const X=x-50+half(x-50),Z=z-50+half(z-50)
 const W=100-half(x-50)-half(x+50),D=100-half(z-50)-half(z+50)
 b.box(0xb1b0a9,X+W/2,0,Z+D/2,W,.16,D,false)
 paving.flat(white,X+W/2,.16,Z+D/2,W,D)
 const key=hypot(x,z)
 const factor=max(.05,1-key/1700)
 const historic=[1,6,8,9,10,11,12,13,14].includes(variant)
 const park=(abs(x)===150&&z===50)||(key>260&&r()<(variant>=15?.17:.094))||
   (historic&&x===-50&&abs(z)===50)||(variant===2&&abs(x)===50&&z===50)
 const mark=marks.has(x+','+z)
 const block={x,z,seed,plots:[],park,variant}
 blocks.set(x+','+z,block)
 if(mark){
   for(const q of [-1,1])for(const j of [-1,1]){
     const cx=x+q*30,cz=z+j*30
     const patio=variant===6||variant===8
     b.flat(patio?0xd8c9b1:0x70905c,cx,.19,cz,10,10)
     const height=variant===6?4.6:r()*2+6
     for(const k of [-1,1]){
       tree(t,cx+2.6*k,cz+1.83*k,height,k>0)
       b.box(0x9d9a8b,cx+2.6*k,.19,cz+1.83*k,1.69,.33,1.73)
       b.flat(0x567945,cx+2.6*k,.53,cz+1.83*k,1.43,1.47)
     }
     b.box(0xece4d6,cx,.19,cz+j*5,10,.36,.37)
     b.box(0xece4d6,cx+q*5,.19,cz,.37,.36,10)
     b.box(0x896556,cx,.19,cz-j*5.29,4,.41,.66)
   }
   return
 }
 if(park){
   for(const i of [-1,1])for(const j of [-1,1]){
     const cx=x+i*19,cz=z+j*19
     b.flat(0x748e50,cx,.17,cz,34,34)
     for(let k=0;k<9;k++)tree(t,cx+28*r()-14,cz+28*r()-14,6+r()*8,r()<.5)
   }
   b.ring(0xbeb4a1,x,.16,z,7,7,.7,16)
   b.ring(0x61aebf,x,.81,z,7,0,.001,16)
   obstacles.push({x,y:.51,z,w:12,h:.7,d:12})
   return
 }
 const tall=key<710&&r()<factor*.91&&(variant!==6||key>611)
 const rows=tall?1:2,cols=tall?1:r()<.68?2:1
 const theme=floor(r()*4)+(tall||r()<factor*.81?0:4)
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const w=(cols===1?54:28)+r()*(cols===1?16:4)
   const d=(rows===1?53:28)+r()*(rows===1?17:4)
   const a=x+(cols===1?0:j?20:-20),e=z+(rows===1?0:i?20:-20)
   const h=districtHeight(site,x,z,tall?85+factor*(88+r()*176):11+factor**1.36*r()*115+r()*23)
   const choice=r()<.2?(theme+variant+1)%8:theme
   const style=(historic&&h<55)||(variant>=15&&h<36)?4+choice%4:choice
   const collect=capture(b,f),before=obstacles.length
   plot(b,f,obstacles,a,e,w,d,h,style,r,variant)
   const shape=obstacles[before]
   collect(shape)
   shape.towerHeight=h
   for(let k=before+1;k<obstacles.length;k++)connectPart(obstacles[k],shape)
   block.plots.push({x:a,z:e,w,d,h,style,shape})
 }
 for(let i=-1;i<=1;i++)for(const q of [-1,1]){
   tree(t,x+q*(50-half(x+q*50)-1.12),z+i*21,6.8+r()*3.5,r()<.5)
   tree(t,x+i*21,z+q*(50-half(z+q*50)-1.12),7.2+r()*3.5,r()<.5)
 }
}

function street(b,s,l,ao,pools,block){
 const {x,z,seed,plots,variant}=block
 const r=seedRandom(seed*7)
 const side=(axis,q)=>{
   const w=half((axis?x:z)+50*q)
   const X=axis?x+q*(50-w):x,Z=axis?z:z+q*(50-w)
   function box(c,a,y,e,W,H,D){
     b.box(c,X+(axis?-q*e:a),y,Z+(axis?a:-q*e),axis?D:W,H,axis?W:D)
   }
   function plate(tile,a,y,e,W,H,side=q){
     s.sign(tile,X+(axis?-q*e:a),y,Z+(axis?a:-q*e),axis?0:W*side,H,axis?-W*side:0)
   }
   box(0xdddccf,0,.16,.153,81,.054,.305)
   box(0xc4a664,0,.16,2.11,81,.012,.36)
   for(const a of [-21,0,21]){
     box(0x695f51,a,.16,1.04,1.65,.035,1.26)
     const tx=X+(axis?-q:a),tz=Z+(axis?a:-q)
     ao.flat(0x293334,tx,.239,tz,7.6,7.6)
     ao.flat(0x20262a,tx+.43,.241,tz+.6,4.1,4.25)
     ao.flat(0x363a48,tx-q*(axis?-1.4:0),.099,tz-q*(axis?0:-1.4),7.6,7.6)
     for(let i=-2;i<=2;i++)box(0x434a45,a+i*.25,.193,1.04,.1,.017,1.15)
   }
   for(const a of [-29,29]){
     box(steel,a,.16,.65,.32,.56,.32)
     pools.flat(0xffbc76,X+(axis?q*2.45:a),.101,Z+(axis?a:q*2.45),14,14)
     pools.flat(0xffcf87,X+(axis?-q*.2:a),.212,Z+(axis?a:-q*.2),axis?5.8:12,axis?12:5.8)
     box(0x314153,a,.72,.65,.153,7.6,.153)
     box(steel,a,8.28,-.86,.15,.14,3.16)
     box(0x414e5f,a,8.19,-2.21,1.16,.2,.46)
     l.box(0xffe7b6,X+(axis?q*2.21:a),8.118,Z+(axis?a:q*2.21),axis?.39:1.06,.074,axis?1.06:.39)
   }
   if(w===9){
     const signAxis=axis?1:-1,dir=signAxis*q
     const a=-dir*17
     box(steel,a,.16,1.21,.27,7.5,.27)
     box(steel,a,7.44,-2.11,.19,.24,6.85)
     box(0x526476,a,5.89,-3.24,.18,2.02,4.13)
     // Driver-facing side of overhead sign. Advancing along +X sees -X.
     const A=axis?X+q*3.24:X+a-dir*.12,B=axis?Z+a-dir*.12:Z+q*3.24
     const variant=axis?(dir<0?13:14):(dir>0?12:14)
     s.sign(variant,A,5.94,B,axis?-4*dir:0,1.9,axis?0:4*dir)
   }
   // Benches and sheltered route boards in the strip clear of pedestrians.
   if(block.park||r()<.25){
     const a=-10
     for(const d of [-1,1])box(steel,a+d*1.3,.17,1.11,.15,2.85,.15)
     box(0x265763,a,3,1.1,4,.17,1.87)
     box(0x1c454f,a,1.09,1.52,2.82,1.41,.12)
     plate(15,a,1.14,1.449,2.71,1.29)
     for(let k=0;k<4;k++)box(0x82624a,a,.64,.63+.146*k,2.94,.063,.118)
     for(const d of [-1,1])box(steel,a+d,.17,.81,.12,.47,.47)
   }
 }
 for(const q of [-1,1]){side(false,q);side(true,q)}
 for(const p of plots)for(let axis=0;axis<2;axis++)for(const q of [-1,1]){
   const cx=axis?p.x-x:p.z-z
   if(q*cx<0)continue
   const collect=capture(s,b)
   const size=axis?p.d:p.w,n=Math.floor(size/(9+6*r())),span=size/n
   const edge=(axis?p.w:p.d)/2
   function shop(tile,a,y,e,W,H){
     s.sign(tile,p.x+(axis?q*(edge+e):a),y,p.z+(axis?a:q*(edge+e)),axis?0:q*W,H,axis?-q*W:0)
   }
   if(variant!==6)b.box(0x34434e,p.x+(axis?q*(edge+.18):0),3.65,p.z+(axis?0:q*(edge+.18)),axis?1.17:size,.18,axis?size:1.17)
   for(let i=0;i<n;i++){
     const shift=(i+.5)*span-size*.5,tile=floor(r()*8)
     if(variant===6){
       const coord=(c,d,y,off,W,H,D)=>b.box(c,p.x+(axis?q*(edge+off):d),y,p.z+(axis?d:q*(edge+off)),axis?D:W,H,axis?W:D)
       coord(0x4b2819,shift,.16,.28,span-.32,4.21,.54)
       coord(0x97351c,shift,4.37,.4,span,.51,1.13)
       coord(0xc28d3e,shift,4.87,.43,span,.124,1.29)
       shop(8+tile%4,shift,.24,.61,span-1.11,2.81)
       shop(tile,shift,3.11,.63,min(5.1,span-1),1.1)
       for(let k=-3;k<=3;k++){
         const d=shift+k*span*.126
         coord([0x3b75ab,0xe6d7ae,0xc34636,0x3c8f64,0xdeb243][(k+i+3)%5],d,4.17,1.06,.44,.61,.048)
       }
       continue
     }
     shop(8+tile%4,shift,.22,.066,span-.36,3.38)
     shop(tile,shift,3.85,.12,min(5+2.8*r(),span-.32),1.42)
     const door=shift-span*.25
     b.box(0x304151,p.x+(axis?q*(edge+.1):door),.18,p.z+(axis?door:q*(edge+.1)),axis?.17:2.48,3.44,axis?2.48:.17)
     for(const sign of [-1,1]){
       const u=door+sign*.59
       b.box(0x5f7a86,p.x+(axis?q*(edge+.18):u),.31,p.z+(axis?u:q*(edge+.18)),axis?.06:1.04,2.97,axis?1.04:.06)
       const pull=door+sign*.15
       b.box(0xe4d1a3,p.x+(axis?q*(edge+.28):pull),1.12,p.z+(axis?pull:q*(edge+.28)),.062,.87,.062)
     }
     const offset=shift+.5*span-.23
     b.box(trim[p.style],p.x+(axis?q*edge:offset),.16,p.z+(axis?offset:q*edge),.41,5.26,.41)
   }
   collect(p.shape)
 }
}

// The static skyline is kept resident as long as the parent geographic tile.
// Only shop glass, street furniture and luminaires are streamed locally.
export function buildMetropolis(site,mobile=false,geographic=false){
 const root=new T.Group(),obstacles=[],blocks=new Map(),tiles=new Map()
 root.name=site.name+' · 城区'
 const atlas=cityAtlas(site,mobile)
 const std=opts=>new T.MeshStandardMaterial({vertexColors:true,roughness:.84,...opts})
 const mats={
   facade:glazingMaterial(std({map:atlas.facade,emissiveMap:atlas.light,emissive:0xffffff,emissiveIntensity:.025}),cityIndex(site)===6),
   paving:reliefMaterial(std({map:atlas.pavement}),'granite',.31,1),
   ao:new T.MeshBasicMaterial({map:atlas.soft,vertexColors:true,transparent:true,opacity:.61,depthWrite:false}),
   pools:new T.MeshBasicMaterial({map:atlas.soft,vertexColors:true,transparent:true,blending:T.AdditiveBlending,opacity:0,depthWrite:false}),
   solid:std(),road:reliefMaterial(std({map:atlas.roads}),'asphalt',.47,1),sign:std({map:atlas.signs,emissiveMap:atlas.signs,emissive:0xffffff,emissiveIntensity:.14}),
   foliage:foliageMaterial({map:atlas.trees,vertexColors:true,side:T.DoubleSide,alphaTest:.41},true),
   light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
 }
 const form=geographic?null:urbanForm(site)
 const paving=new Batch(),ao=new Batch(),pools=new Batch(),b=new Batch(),f=new Batch(),l=new Batch(),t=new Batch(),s=new Batch()
 const block=(x,y,z,w,h,d)=>obstacles.push({x,y,z,w,h,d})
 const halls=airportFacade(root,site,Stonework,block,portFor)
 const apron=rampDetail(root,site,Stonework,block)
 const paint=new Batch()
 airport(b,f,l,s,obstacles,paint)
 // The same asphalt, infield and runway paint must survive the long
 // far plane needed for flight, even on a nearly horizontal sightline.
 mats.strip=reliefMaterial(std({map:atlas.roads,polygonOffset:true,polygonOffsetFactor:-.48,polygonOffsetUnits:-1}),'asphalt',.43,1)
 mats.stripe=std({polygonOffset:true,polygonOffsetFactor:-1.02,polygonOffsetUnits:-2})
 b.flush(root,mats.solid,'国际机场 · 航站楼与跑道')
 f.flush(root,mats.facade,'国际机场 · 玻璃幕墙')
 l.flush(root,mats.light,'国际机场 · 灯光带')
 s.flush(root,mats.strip,'国际机场 · 沥青')
 paint.flush(root,mats.stripe,'国际机场 · 跑道标识')
 if(geographic){
   // The fictional airport is an explicitly separate game space. Do not
   // generate the block grid or the hand-shaped river under an OSM district.
   return {root,obstacles,atlas,mats,update(t,w){
     halls.update(w.night||0,w.wet||0);apron.update(w.night||0,w.wet||0)
     mats.facade.emissiveIntensity=.012+.97*(w.night||0)
     mats.sign.emissiveIntensity=.16+.87*(w.night||0)
     mats.strip.roughness=mats.road.roughness=.91-(w.wet||0)*.56
   },dispose(){
     halls.dispose();apron.dispose();root.removeFromParent()
     root.traverse(o=>o.geometry?.dispose())
     for(const m of Object.values(mats))m.dispose()
     for(const map of Object.values(atlas))map?.dispose()
     root.clear()
   }}
 }
 const runway=new Set(root.children)
 roads(f,b,form)
 f.flush(root,mats.road,'车道 · 斑马线与导向')
 b.flush(root,mats.solid,'交叉路口')
 const marks=landmarkDistrict(site,b,f,l,obstacles)
 b.flush(root,mats.solid,'城市地标')
 f.flush(root,mats.facade,'地标 · 幕墙')
 l.flush(root,mats.light,'地标 · 景观灯带')
 for(let X=-1600;X<1600;X+=800)for(let Z=-1600;Z<1600;Z+=800){
   for(let x=X+50;x<X+800;x+=100)for(let z=Z+50;z<Z+800;z+=100){
     if(form.block(x,z))district(b,f,t,paving,blocks,obstacles,x,z,site,marks)
   }
   b.flush(root,mats.solid,'街区 · 屋面与基座')
   paving.flush(root,mats.paving,'街区 · 广场铺装')
   f.flush(root,mats.facade,'街区 · 建筑外墙')
   t.flush(root,mats.foliage,'街区 · 行道树')
 }
 // The green belt still has the full grid out to the ring-road handoff.
 for(let x=-1650;x<=1650;x+=100)for(let z=-1650;z<=1650;z+=100){
   if(max(abs(x),abs(z))<1600||!form.block(x,z))continue
   b.flat(0x778e51,x,.04,z,82,82)
   for(const q of [-1,1])for(let j=-3;j<4;j++)tree(t,x+j*10,z+31*q,7+abs(j),j%2)
 }
 t.flush(root,mats.foliage,'环城林带')
 b.flush(root,mats.solid,'绿道')
 form.deform(root,obstacles)
 const water=riverfront(root,site,obstacles)
 const drop=chunk=>{chunk.removeFromParent();chunk.traverse(o=>o.geometry?.dispose())}
 function detail(X,Z){
   const chunk=new T.Group()
   for(let i=0;i<2;i++)for(let j=0;j<2;j++){
     const block=blocks.get((X+50+i*100)+','+(Z+50+j*100))
     if(block)street(b,s,l,ao,pools,block)
   }
   b.flush(chunk,mats.solid,'沿街 · 候车亭与路灯',true)
   s.flush(chunk,mats.sign,'沿街 · 中文指示牌与橱窗')
   l.flush(chunk,mats.light,'沿街 · 灯箱')
   ao.flush(chunk,mats.ao,'沿街 · 树荫')
   pools.flush(chunk,mats.pools,'沿街 · 路灯光晕')
   form.deform(chunk)
   root.add(chunk);tiles.set(X+','+Z,chunk)
 }
 let px=Infinity,pz=Infinity,dead=false
 function update(time,weather,localX=0,localZ=0){
   water?.update(time)
   if(dead)return
   const night=weather?.night||0
   halls.update(night,weather?.wet||0);apron.update(night,weather?.wet||0)
   mats.pools.opacity=.47*night
   mats.pools.visible=night>.08
   mats.facade.emissiveIntensity=.012+.97*night
   mats.sign.emissiveIntensity=.16+.87*night
   mats.light.color.setScalar(.9+night*(1.58+.13*sin(time*2.7)))
   mats.strip.roughness=mats.road.roughness=.91-(weather?.wet||0)*.56
   ;({x:localX,z:localZ}=form.inverse(localX,localZ))
   if(hypot(localX-px,localZ-pz)<21)return
   px=localX;pz=localZ
   const radius=mobile?245:344,keep=new Set()
   const X=floor(px/200)*200,Z=floor(pz/200)*200
   for(let x=max(-1600,X-400);x<=min(1400,X+400);x+=200)
    for(let z=max(-1600,Z-400);z<=min(1400,Z+400);z+=200){
     const key=x+','+z
     if(hypot(x+100-px,z+100-pz)>radius+(tiles.has(key)?45:0))continue
     keep.add(key)
     if(!tiles.has(key))detail(x,z)
   }
   for(const [key,chunk] of tiles)if(!keep.has(key)){drop(chunk);tiles.delete(key)}
 }
 function dispose(){
   if(dead)return
   dead=true;water?.dispose();halls.dispose();apron.dispose();drop(root);tiles.clear();blocks.clear()
   for(const m of Object.values(mats))m.dispose()
   for(const map of Object.values(atlas))map?.dispose()
   root.clear()
 }
 let overflight=false
 function aerial(on){
   if(on===overflight)return
   overflight=on
   for(const part of root.children)if(!runway.has(part))part.visible=!on
 }
 return {root,obstacles,update,dispose,aerial}
}
