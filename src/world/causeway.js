import * as T from 'three'
import {highwayFinish} from '../surfaceDetail.js'
import {home,offset} from './geoid.js'
import {cityById} from './continent.js'
import {seedRandom,smooth} from '../model.js'
import {Stonework} from './settlements.js'

const {cos,sin,PI,abs,hypot,min,max,floor}=Math
const city=cityById('city')
const [cityX,cityZ]=offset(home,city.lon,city.lat)
const end=cityZ+1700
const bends=[],spatial=new Map()
const key=(x,z)=>x*1024+z
const level=(x,z)=>{
 // Keep flight paths above the northbound straight low and clear. The
 // high crest and stayed span are offshore to the south of the airport.
 if(z===0&&x<2590){
   const v=(x-1560)/1030
   return .026+v*(31+v*(79-63*v))
 }
 if(z===0)return 47.026-20*smooth(3210,4170,x)
 return 27.026+81*smooth(1490,4020,-z)-(108.026-city.level-.035)*smooth(8350,-end,-z)
}
function anchor(x,z){
 const prev=bends.at(-1)
 const s=prev?prev.s+hypot(x-prev.x,z-prev.z):0
 const half=6.46+1.94*smooth(6,144,s)+.60*smooth(9840,10410,-z)
 bends.push({x,z,y:level(x,z),s,half})
}
// Retain exact tangent joints at each hand-off. The curve leaves the airport
// approach straight before crossing the shoreline in a wide reverse curve.
for(let x=1560;x<=4260;x+=15)anchor(x,0)
for(let i=1;i<=54;i++){
 const a=i*PI/108
 anchor(4260+395*sin(a),395*(cos(a)-1))
}
for(let k=1;k<=175;k++)anchor(4655,-395-2695*k/175)
for(let k=1;k<=485;k++){
 const v=k/485,u=1-v
 anchor(4655*u*u*(1+2*v)+cityX*v*v*(1+2*u),-3090*u**3-3*5550*v*u*u-3*6200*v*v*u-8700*v**3)
}
for(let k=1;k<=128;k++)anchor(cityX,-8700+(end+8700)*k/128)
export const causewayRoute=bends.map(p=>[p.x,p.z])
for(let i=0;i<bends.length;i++){
 const p=bends[i],a=bends[max(0,i-1)],b=bends[min(bends.length-1,i+1)]
 const d=hypot(b.x-a.x,b.z-a.z)
 p.tx=(b.x-a.x)/d;p.tz=(b.z-a.z)/d
 if(i+1===bends.length)break
 const dx=b.x-p.x,dz=b.z-p.z,inv=1/(dx*dx+dz*dz)
 const span={a:p,b,dx,dz,inv}
 for(let j=floor((min(b.x,p.x)-10)/72);j<=floor((max(b.x,p.x)+10)/72);j++){
   for(let k=floor((min(b.z,p.z)-10)/72);k<=floor((max(b.z,p.z)+10)/72);k++){
     const id=key(j,k)
     if(!spatial.has(id))spatial.set(id,[])
     spatial.get(id).push(span)
   }
 }
}
// Only the local 72 m cell is visited. Accept the end caps, so a wheel
// crossing a tangent or the island-city reference boundary never drops out.
export function deck(x,z){
 if(x< -10||x>4665||z>10||z<end-.5)return
 const cell=spatial.get(key(floor(x/72),floor(z/72)))
 if(!cell)return
 let best=Infinity,y
 for(const {a,b,dx,dz,inv} of cell){
   const u=x-a.x,v=z-a.z,t=min(1,max(0,(u*dx+v*dz)*inv))
   const d=(u-dx*t)**2+(v-dz*t)**2
   const edge=.5+a.half+t*(b.half-a.half)
   if(d<best&&d<=edge*edge){
     if(a===bends[0]&&x<1559.5)continue
     best=d;y=a.y+t*(b.y-a.y)
   }
 }
 return y
}

export function asphalt(twoLane=false){
 // One repeat spans twelve metres of carriageway: two 4 m lanes each
 // direction, double amber centreline, reflective edge stripe and repairs.
 const n=512,data=new Uint8Array(n*n*4),r=seedRandom(294418)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const k=(i*n+j)*4,u=i/n*12,v=abs((j+.5)/n-.5)*16.8
   const tire=abs(abs(v%4.2-2.1)-.86)
   const tone=87+21*(r()+r()-1)-9*(1-smooth(.07,.45,tire))+2*sin(v*52)+4*cos(v*3.2)
   const edge=v>7.86&&v<8.04,amber=abs(v-.153)<.078
   const stripe=edge||amber||(!twoLane&&abs(v-4.2)<.087&&u<5.1)
   const c=stripe?214+30*r():tone
   data[k]=amber?249:c;data[k+1]=amber?179:c+2;data[k+2]=amber?44:c+(stripe?-5:8);data[k+3]=255
 }
 const map=new T.DataTexture(data,n,n)
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.anisotropy=8;map.needsUpdate=true
 return map
}
const steel=0x657684,white=0xeceadc,teal=0x235575,concrete=0xb8baba,ink=0x293d4c,amber=0xffaf48
function pos(p,d,h=0,along=0){
 return [p.x-p.tz*d+p.tx*along,p.y+h,p.z+p.tx*d+p.tz*along]
}
// A section is swept between consecutive bridge normals. The boxes of
// separate road pieces would have left triangular gaps around the bends.
function beam(b,c,a,t,u,v,y,h,edge=true){
 const A=pos(a,u+(edge?a.half*Math.sign(u):0),y),B=pos(t,u+(edge?t.half*Math.sign(u):0),y)
 const C=pos(t,v+(edge?t.half*Math.sign(v):0),y),D=pos(a,v+(edge?a.half*Math.sign(v):0),y)
 const lift=p=>[p[0],p[1]+h,p[2]]
 const E=lift(A),F=lift(B),G=lift(C),H=lift(D)
 b.face(c,E,H,G,F)
 b.face(c,A,B,C,D,0,.37)
 b.face(c,A,E,F,B,0,.74)
 b.face(c,D,C,G,H,0,.87)
}
function pier(b,p){
 const [x,y,z]=pos(p,0,-2.7)
 const bottom=p.z< -4620?35:-23
 if(y-bottom<2)return
 b.column(0xa1a99f,x,bottom,z,y-bottom-2,2.41,2.12,8)
 b.column(0xaeb7b6,x,y-2,z,2,2.13,4.77,8)
 b.rod(steel,pos(p,-7,-2.72),pos(p,7,-2.72),1.01,1.01,6)
 if(bottom<0){
   b.column(0x778783,x,-1.3,z,3.2,3.41,3.41,10)
   b.column(0xe29344,x,1.26,z,.46,3.42,3.42,10)
 }
}
function lamp(b,e,p,q){
 const d=q*(p.half+.26),x=pos(p,d,.21)
 b.rod(steel,x,pos(p,d,8.83),.127,.071,6,false)
 b.rod(steel,pos(p,d,8.72),pos(p,d-2.5*q,9.46),.075,.061,6,false)
 b.rod(ink,pos(p,d-2.44*q,9.46),pos(p,d-3.34*q,9.46),.122,.115,6,false)
 e.rod(0xfff4cb,pos(p,d-2.41*q,9.38),pos(p,d-3.37*q,9.38),.092,.092,6,false)
}
function towers(b,e){
 // The central opening has no piers. Backstays land on the short side
 // spans. No high tower or stay is under the island runway extensions.
 for(const [a,span] of [[78,14],[106,14]]){
   const p=bends[a]
   for(const q of [-1,1]){
     const d=10.62*q
     const lower=pos(p,d,-56),foot=pos(p,d,-2.7),peak=pos(p,d*.58,96)
     b.rod(concrete,lower,foot,3.27,2.62,8)
     b.rod(white,foot,peak,2.94,1.49,8)
     b.rod(teal,pos(p,d+2.82*q,0),pos(p,d*.58+1.47*q,96),.28,.17,6)
     b.rod(0xe87543,pos(p,d*.58,93),pos(p,d*.58,97),1.59,1.38,8)
     e.rod(0xff5344,peak,pos(p,d*.58,98),.43,.31,6)
     for(const k of [-1,1])for(let j=2;j<=span;j++){
       const top=pos(p,q*(8.8-j*.179),35+4.11*j)
       const toe=pos(bends[a+k*j],q*8.94,.19)
       b.rod(0xe5dfcb,top,toe,.096,.081,5,false)
       const lug=toe.map((v,i)=>v+(top[i]-v)*.027)
       b.rod(teal,toe,lug,.147,.147,6,false)
     }
   }
   for(const y of [-2.2,39,85]){
     b.rod(white,pos(p,-10.6+y*.045,y),pos(p,10.6-y*.045,y),1.43,1.43,8)
   }
 }
}

function direction(root,b,p,outbound,distance){
 const q=outbound?1:-1,d=4.21*q
 const x=pos(p,d,6.54)
 const sign=[outbound?'海风新城':'蔚蓝小镇',distance]
 const id=outbound?'SEABREEZE CITY':'AZURE BAY'
 const map=()=>{
   if(typeof document==='undefined')return null
   const c=document.createElement('canvas')
   c.width=1024;c.height=320
   const g=c.getContext('2d')
   g.fillStyle=outbound?'#176554':'#185778'
   g.fillRect(0,0,1024,320)
   g.strokeStyle='#fffae6';g.lineWidth=6;g.strokeRect(12,12,1000,296)
   g.fillStyle='#fffbe5';g.textBaseline='middle'
   g.font='bold 113px system-ui,sans-serif';g.fillText(sign[0],58,120,506)
   g.font='bold 48px Arial';g.fillText(id,62,231,527)
   g.fillStyle='#ffd863';g.font='bold 76px Arial';g.fillText(sign[1],604,139,237)
   g.fillStyle='#fffff7';g.fillRect(907,104,17,142)
   g.beginPath();g.moveTo(856,142);g.lineTo(915,62);g.lineTo(975,142)
   g.lineTo(915,111);g.fill()
   const t=new T.CanvasTexture(c)
   t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
   return t
 }
 const panel=new T.Mesh(new T.PlaneGeometry(7.16,2.24),new T.MeshBasicMaterial({map:map()}))
 panel.name=sign.join(' · ')
 panel.position.fromArray(x)
 panel.rotation.y=Math.atan2(-p.tx*q,-p.tz*q)
 root.add(panel)
 const post=(r,h)=>pos(p,d+r,6.54+h,.065*q)
 const corners=[post(-3.6,-1.14),post(3.6,-1.14),post(3.6,1.14),post(-3.6,1.14)]
 b.face(0x60767d,...corners);b.face(0x60767d,...corners.reverse())
 const u=8.57*q
 b.rod(steel,pos(p,u,.52),pos(p,u,7.46),.166,.16,7)
 b.rod(steel,pos(p,u,7.38,.16*q),pos(p,.87*q,7.38,.16*q),.125,.125,7)
 b.rod(steel,pos(p,u,5.75,.16*q),pos(p,.87*q,5.75,.16*q),.125,.125,7)
}
export function causeway(root){
 const group=new T.Group()
 group.name='海风跨海大桥 · 岛城连接线'
 root.add(group)
 const structure=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
 const lights=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
 const deckMaterial=highwayFinish(new T.MeshStandardMaterial({map:asphalt(),vertexColors:true,roughness:.82}))
 const b=new Stonework(),road=new Stonework(),e=new Stonework()
 towers(b,e)
 for(const i of [12,57,209,532,807,957]){
   const p=bends[i],toCity=bends.at(-1).s-p.s
   for(const q of [-1,1]){
     const km=(q>0?toCity:p.s)*.001
     direction(group,b,p,q>0,km.toFixed(1)+' km')
   }
 }
 for(let i=0;i<bends.length-1;i++){
   const a=bends[i],t=bends[i+1]
   const A=pos(a,-a.half),B=pos(a,a.half),C=pos(t,t.half),D=pos(t,-t.half)
   const u=road.uv.length
   road.face(0xffffff,A,B,C,D)
   road.uv.splice(u,8,0,a.s/12,1,a.s/12,1,t.s/12,0,t.s/12)
   const junction=i<3||i>=bends.length-4
   if(!junction){
     for(const q of [-1,1]){
       // Independent shoulders leave a straight sight line at every joint.
       const inner=q<0?-.54:.014,outer=q<0?-.014:.54
       beam(b,i%9?0xaeb7b7:0xc6c5ba,a,t,inner,outer,-1.06,1.47)
       b.rod(steel,pos(a,q*(a.half+.24),.88),pos(t,q*(t.half+.24),.88),.075,.075,4,false)
       b.rod(steel,pos(a,q*(a.half+.24),.37),pos(a,q*(a.half+.24),.94),.067,.067,4,false)
       e.rod(q>0?amber:0xf5f2cd,pos(a,q*(a.half+.04),.49),pos(a,q*(a.half+.04),.61),.071,.071,5,false)
       if(i%5===1&&i!==106)lamp(b,e,a,q)
     }
   }
   beam(b,0x7c929d,a,t,-.012,.012,-1.17,1.154)
   beam(b,i%7?teal:0x2d5971,a,t,-5.1,5.1,-2.87,1.73,false)
   if(i%4===0&&(i<67||i>117))pier(b,a)
   if(i%47===46||i===bends.length-2){
     road.finish(group,deckMaterial,'双向四车道 · 桥面',false)
     b.finish(group,structure,'预应力箱梁与桥墩',false)
     e.finish(group,lights,'航标与反光护栏',false)
     for(const m of [b,e,road])m.p.length=m.c.length=m.uv.length=m.i.length=0
   }
 }
 return group
}
