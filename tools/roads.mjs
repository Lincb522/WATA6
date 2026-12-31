// Fictional road corridors anchored to geography. Regenerate offline with
// node tools/roads.mjs. No navigation provider or network request at runtime.
import {readFileSync,writeFileSync} from 'node:fs'
import {origin,offset,coordinates,mercator,sampleDEM} from '../src/world/geoid.js'
import {cityById} from '../src/world/continent.js'
import {out,decode} from './plateau-dem.mjs'
const {abs,round,hypot,min,max,cos,sin,PI}=Math
const links=[
 ['shanghai','wuhan','G42','沪蓉高速','苏州120.6,31.31 无锡120.3,31.58 常州119.97,31.76 镇江119.4,32.13 南京118.78,32.04 合肥117.23,31.82 六安116.5,31.75 金寨115.88,31.67 麻城115.02,31.18'],
 ['shanghai','wuhan','G318','沪聂国道','青浦121.12,31.15 湖州120.08,30.88 广德119.41,30.89 宣城118.76,30.95 南陵118.33,30.91 池州117.49,30.66 安庆117.06,30.53 潜山116.57,30.63 岳西116.36,30.85 英山115.67,30.74 黄冈114.88,30.45'],
 ['wuhan','chongqing','G50','沪渝高速','仙桃113.45,30.37 潜江112.9,30.41 荆州112.24,30.34 宜昌111.32,30.65 长阳111.16,30.46 野三关110.34,30.54 恩施109.48,30.28 利川108.94,30.3 石柱108.12,29.99 忠县108.04,30.26 垫江107.35,30.25 长寿107.07,29.84'],
 ['chongqing','chengdu','G5013','渝蓉高速','璧山106.22,29.6 大足105.72,29.69 安岳105.34,30.09 乐至105.02,30.28 简阳104.55,30.4'],
 ['chengdu','lhacity','G318','川藏南线','邛崃103.46,30.41 雅安103.01,29.99 天全102.76,30.06 新沟102.44,29.91 泸定102.23,29.92 瓦斯沟102.04,30.14 康定101.96,30.05 折多山101.8,30.08 新都桥101.5,30.04 雅江101.01,30.03 高尔寺100.88,30.19 剪子弯100.58,30.09 理塘100.27,30.0 海子山99.93,30.28 姊妹湖99.61,30.31 巴塘99.11,30.0 竹巴龙99.0,29.77 芒康98.59,29.68 如美98.33,29.53 东达山98.05,29.56 左贡97.84,29.67 邦达97.28,30.04 业拉山97.15,30.13 八宿96.92,29.76 安久拉96.95,29.58 然乌96.73,29.44 松宗96.12,29.77 波密95.77,29.86 古乡95.44,29.91 通麦95.06,30.1 排龙94.96,30.01 鲁朗94.73,29.76 色季拉94.62,29.6 林芝94.36,29.65 八一94.29,29.69 工布江达93.25,29.89 松多92.36,29.91 米拉山92.34,29.81 墨竹工卡91.73,29.84 达孜91.37,29.67'],
 ['shanghai','hangzhou','G60','沪昆高速','松江121.23,31.02 嘉善120.92,30.83 嘉兴120.75,30.76 海宁120.68,30.53'],
 ['hangzhou','wuhan','G56','杭瑞联络线','临安119.72,30.23 黄山118.33,29.71 景德镇117.17,29.29 九江116,29.71 黄石115.02,30.19'],
 ['harbin','beijing','G1','京哈高速','长春125.32,43.9 四平124.38,43.16 沈阳123.4,41.81 锦州121.13,41.09 山海关119.75,40 唐山118.16,39.63'],
 ['beijing','wuhan','G4','京港澳高速','保定115.47,38.86 石家庄114.5,38.01 邯郸114.48,36.6 安阳114.36,36.1 郑州113.63,34.75 许昌113.83,34.03 信阳114.06,32.12 孝感113.94,30.92'],
 ['wuhan','guangzhou','G4','京港澳高速','咸宁114.32,29.84 岳阳113.12,29.36 长沙112.98,28.2 株洲113.15,27.87 衡阳112.57,26.88 郴州113.02,25.8 韶关113.59,24.81 清远113.02,23.69'],
 ['guangzhou','shenzhen','G4','广深高速','增城113.63,23.13 东莞113.75,23.02 长安113.8,22.81'],
 ['beijing','qingdao','G20','京青联络线','天津117.2,39.12 沧州116.83,38.3 淄博118.05,36.82 潍坊119.17,36.71'],
 ['qingdao','xian','G30','青陇联络线','日照119.52,35.41 连云港119.22,34.62 徐州117.19,34.23 商丘115.65,34.42 开封114.3,34.8 郑州113.63,34.75 洛阳112.45,34.62 三门峡111.2,34.78 渭南109.5,34.49'],
 ['xian','urumqi','G30','连霍高速','宝鸡107.15,34.36 天水105.72,34.57 兰州103.83,36.06 武威102.64,37.93 张掖100.45,38.94 酒泉98.49,39.73 嘉峪关98.29,39.78 瓜州95.78,40.52 哈密93.51,42.83 鄯善90.21,42.87 吐鲁番89.17,42.94'],
 ['xian','chengdu','G5','京昆高速','周至108.2,34.18 佛坪107.99,33.52 汉中107.03,33.06 广元105.85,32.44 绵阳104.74,31.47 德阳104.39,31.12'],
 ['chengdu','kunming','G108','京昆国道','眉山103.85,30.07 汉源102.64,29.35 冕宁102.17,28.55 西昌102.27,27.89 攀枝花101.72,26.58 元谋101.87,25.7'],
 ['lhacity','valley5','W8','雪岭景观线','曲水90.73,29.36 日喀则88.88,29.27 拉孜87.62,29.08 定日87.13,28.65 绒布86.86,28.08 山口86.59,28.12 河谷86.38,27.85 云岭86.57,27.52 峡谷86.75,27.22'],
 ...Array.from({length:6},(_,i)=>['valley'+i,i?'valley'+(i-1):'city','W9','海风环线',(i%2?'林溪86.85,':'东麓87.00,')+(cityById('valley'+i).lat+cityById(i?'valley'+(i-1):'city').lat)/2])
]
const atlas=new Set(JSON.parse(readFileSync(out+'manifest.json')).tiles)
const tiles=new Map()
function altitude({lon,lat}){
 for(let z=6;z<=12;z++){
   const [u,v]=mercator(lon,lat,z)
   const key=z+'/'+Math.floor(u)+'/'+Math.floor(v)
   if(!tiles.has(key)&&atlas.has(key)){
     tiles.set(key,decode(readFileSync(out+key+'.png')))
     if(tiles.size>110)tiles.delete(tiles.keys().next().value)
   }
 }
 const h=sampleDEM(tiles,lon,lat,12)
 if(!Number.isFinite(h))throw Error('DEM '+lon+','+lat)
 return max(3,h+.8)
}
function line([from,to,code,name,via],id){
 const a=cityById(from),b=cityById(to),fast=code.startsWith('G')&&code.length!==4
 const stops=via.split(' ').map(s=>{const [,name,x,y]=s.match(/^([^0-9]+)([0-9.]+),([0-9.]+)/);return {name,lon:+x,lat:+y}})
 const leg=(c,s,t)=>coordinates(c.ref,Math.sign(s.lon-c.lon)*t,0)
 const pts=[a,leg(a,stops[0],1700),leg(a,stops[0],2580),...stops,leg(b,stops.at(-1),2580),leg(b,stops.at(-1),1700),b]
 const path=[],towns=[]
 const vector=(p,q)=>offset(origin(p.lon,p.lat),q.lon,q.lat)
 const unit=([x,z])=>[x/hypot(x,z),z/hypot(x,z)]
 const tangent=i=>{
   if(i<3)return unit(vector(pts[0],pts[1]))
   if(i>=pts.length-3)return unit(vector(pts.at(-2),pts.at(-1)))
   const [x,z]=unit(vector(pts[i-1],pts[i])),[u,v]=unit(vector(pts[i],pts[i+1]))
   return unit([x+u,z+v])
 }
 for(let i=0;i<pts.length-1;i++){
   const p=pts[i],q=pts[i+1],o=origin(p.lon,p.lat)
   const [x,z]=vector(p,q),dist=hypot(x,z),long=i>=2&&i<pts.length-3
   const [tx,tz]=tangent(i),[ux,uz]=tangent(i+1)
   const div=Math.ceil(dist/152*(long?1.26:1))
   if(i>2&&p.name)towns.push([p.name,path.length])
   const left=i===2?min(14700,dist*.8):dist*.82,right=i===pts.length-4?min(14700,dist*.8):dist*.82
   for(let j=0;j<div;j++){
     const f=j/div,g=1-f,l=f*g*g*left,r=-g*f*f*right,t=f*f*(3-2*f)
     const w=f*dist,phase=id+i+w/(fast?4600:1550)
     const ramp=min(1,w/6500,(dist-w)/6500)
     const amp=long?ramp*ramp*(3-2*ramp)*(fast?395:475)*(sin(phase)+.17*cos(phase*2.2)):0
     const h=long?coordinates(o,x*t+l*tx+r*ux-z/dist*amp,z*t+l*tz+r*uz+x/dist*amp):coordinates(o,x*f,z*f)
     path.push(h)
   }
 }
 path.push(b)
 let len=0
 path.forEach((p,i)=>{
   p.d=i?hypot(...vector(path[i-1],p)):0
   len+=p.d;p.s=len;p.h=altitude(p)
 })
 // Symmetric grade constraints anchored to the same city streets on both ends.
 const grade=fast?.052:.078
 for(const p of path){
   const x=max(0,p.s-3500)*grade,z=max(0,len-p.s-3500)*grade
   p.y=max(a.level-x,b.level-z,min(a.level+x,b.level+z,p.h))
 }
 for(const seq of [path,[...path].reverse()]){
   let prev
   for(const p of seq){
     if(prev){
       const bound=grade*abs(p.s-prev.s)
       p.y=min(prev.y+bound,max(prev.y-bound,p.y))
     }
     prev=p
   }
 }
 return {from,to,code,name,fast,path,towns,len}
}
const lines=links.map(line)
// Grade-match crossings and forks before encoding. This also gives the
// service courts a level stretch on either side of their access road.
for(const road of lines){
 const {path,len,towns}=road
 const stops=[]
 let serial=0
 function add(i,type,label){
   const p=path[i]
   if(p.s<4600||p.s>len-4600||stops.some(o=>abs(path[o[0]].s-p.s)<1250))return
   stops.push([i,type,label])
 }
 for(const [name,i] of towns)add(i,1,name)
 for(let s=road.from==='shanghai'&&road.code==='G42'?11500:7500,i=0;s<len-4000;s+=road.fast?11700:8300,serial++){
   while(path[i].s<s)i++
   const stem=towns.reduce((a,b)=>abs(path[a[1]].s-s)<abs(path[b[1]].s-s)?a:b)[0]
   const kind=serial%4===0?2:0
   add(i,kind,stem+(kind?'服务区':['·河湾村','·上庄','·东溪村','·新寨','·南岭村'][serial%5]))
 }
 road.stops=stops.sort((a,b)=>a[0]-b[0])
}
// Union flat courts, merging ramps and at-grade junctions. Propagate the
// tightest reachable upper bound in both directions to keep a safe grade.
const grid=new Map(),key=(x,z)=>x*30000+z
function root(p){return p.leader?p.leader=root(p.leader):p}
function join(a,b){
 a=root(a);b=root(b)
 if(a!==b){a.leader=b;b.y=min(a.y,b.y)}
}
for(const r of lines){
 const P=r.path
 for(const [i] of r.stops)for(let j=i-8;j<=i+8;j++)if(P[j]&&abs(P[j].s-P[i].s)<340)join(P[j],P[i])
 for(let i=0;i<P.length;i++){
   const p=P[i],u=Math.floor(p.lon*260),v=Math.floor(p.lat*260)
   p.y=min(6250,p.y)
   for(let x=u-1;x<=u+1;x++)for(let z=v-1;z<=v+1;z++){
     const bucket=grid.get(key(x,z))
     if(bucket)for(const [q,j] of bucket)if(hypot((q.lon-p.lon)*87000,(q.lat-p.lat)*110900)<174){
       for(const k of [-1,0,1]){
         if(P[i+k])join(p,P[i+k])
         if(j[k+1])join(p,j[k+1])
       }
       join(p,q);p.cross=q.cross=true
     }
   }
 }
 for(let i=0;i<P.length;i++){
   const p=P[i],cell=key(Math.floor(p.lon*260),Math.floor(p.lat*260))
   if(!grid.has(cell))grid.set(cell,[])
   grid.get(cell).push([p,[P[i-1],p,P[i+1]]])
 }
}
// Shared approach roads are level up to their last common lane.
for(const r of lines)for(const p of r.path){
 const a=root(p)
 if(p.s<3500||r.len-p.s<3500)a.fixed=cityById(p.s<3500?r.from:r.to).level
}
for(let k=0;k<8;k++)for(const {path,fast} of lines){
 for(const seq of [path,[...path].reverse()]){
   let prev
   for(const p of seq){
     const v=root(p)
     if(v.fixed!=null)v.y=v.fixed
     else if(prev){
       const dh=(fast?.051:.077)*abs(p.s-prev.s)
       v.y=min(v.y,root(prev).y+dh)
     }
     prev=p
   }
 }
}
for(const {path,from,to} of lines){
 for(const p of path)p.y=root(p).y
 if(path[0].y!==cityById(from).level||path.at(-1).y!==cityById(to).level)throw Error('port '+from+' '+to)
}
// Restore the lower bound outwards from each fixed port (also shared by forks).
for(let k=0;k<6;k++)for(const {path,fast} of lines)for(const seq of [path,[...path].reverse()]){
 let prev
 for(const p of seq){
   const v=root(p)
   if(prev&&v.fixed==null)v.y=max(v.y,root(prev).y-(fast?.051:.077)*abs(p.s-prev.s))
   prev=p
 }
}
for(const {path} of lines)for(const p of path)p.y=root(p).y
// The descending envelope alone biases the bed toward the valley floor.
// Reflect it against an ascending envelope constrained to the same ports.
for(const {path} of lines)for(const p of path){
 const q=root(p)
 q.top=q.fixed??max(q.top||0,min(6250,p.h))
}
for(let k=0;k<6;k++)for(const {path,fast} of lines)for(const seq of [path,[...path].reverse()]){
 let prev
 for(const p of seq){
   const v=root(p)
   if(prev&&v.fixed==null)v.top=max(v.top,root(prev).top-(fast?.051:.077)*abs(p.s-prev.s))
   prev=p
 }
}
for(let k=0;k<6;k++)for(const {path,fast} of lines)for(const seq of [path,[...path].reverse()]){
 let prev
 for(const p of seq){
   const v=root(p)
   if(prev&&v.fixed==null)v.top=min(v.top,root(prev).top+(fast?.051:.077)*abs(p.s-prev.s))
   prev=p
 }
}
for(const {path} of lines)for(const p of path)p.y=(p.y+root(p).top)*.5
const linesOut=lines.map(({path,from,to,code,name,fast,stops})=>{
 const gaps=[],tunnels=[]
 path.forEach((p,i)=>{
   if(p.cross)gaps.push(i)
   else if(p.h>p.y+172)tunnels.push(i)
 })
 stops=stops.filter(([i])=>!path[i].cross)
 let x=0,z=0
 const buf=Buffer.alloc((path.length-1)*6)
 path.forEach((p,i)=>{
   const u=round(p.lon*1e6),v=round(p.lat*1e6)
   if(i){
     buf.writeInt16LE(u-x,6*(i-1));buf.writeInt16LE(v-z,6*(i-1)+2)
     buf.writeUInt16LE(round(p.y*10),6*(i-1)+4)
   }
   x=u;z=v
 })
 return {from,to,code,name,fast,gaps,tunnels,stops,data:buf.toString('base64')}
})
const size=lines.reduce((n,a)=>n+a.len,0)
console.log(lines.length,'roads,',round(size/1000),'km', linesOut.flatMap(a=>a.stops).length,'POIs')
writeFileSync(new URL('../src/world/roadData.js',import.meta.url),'// Generated by tools/roads.mjs. Offsets in microdegrees, heights in decimetres.\nexport default '+JSON.stringify(linesOut)+'\n')
