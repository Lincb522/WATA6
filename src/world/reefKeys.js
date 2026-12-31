// Coastal landmarks are additions to the existing island. All horizontal
// positions are in the survey's metres, including the -10 m sea datum.
import * as T from 'three'
import {Stonework} from './settlements.js'
import {heightAt,roadDistance} from './geo.js'
import {seedRandom} from '../model.js'

const {abs,hypot,min,max,sin,cos,PI}=Math,tau=2*PI
const cream=0xffedcb,iron=0x303d49,white=0xfff6e1,pearl=0xe2e2d6,teal=0x0a807f,
  tile=0xb7482d,steel=0x81959a,amber=0xffb348,cobalt=0x164d6b,clay=0xef7052,glass=0x315863
const signalColors=[teal,clay,amber,cobalt,0xecd6b1]
function curved(m,c,n,r,point){
 let a=point(0)
 for(let j=1;j<=n;j++){
   const b=point(j/n)
   m.rod(c,a,b,r,r,5,false)
   a=b
 }
}
function fanPalm(m,x,z,size,lean,rand){
 const y=heightAt(x,z),X=x+lean,Z=z+.2*lean,top=y+size
 const at=t=>[x+lean*t**1.8,y-1.1+t*(size+1.1),z+.2*lean*t]
 for(let k=0;k<9;k++)m.rod(k%2?0x734d31:0x845639,at(k/9),at((k+1)/9),.37-k*.015,.31-k*.012,7,false)
 for(let j=0;j<15;j++){
   const a=j*2.4+lean*.6,l=size*(.228+.233*rand())
   const lift=(.78-j*.096)*l,p=rand()
   const leaf=(t,q)=>[X+cos(a)*l*t-q*sin(a),top+lift*t+l*.36*sin(PI*t)-abs(q)*.71,Z+sin(a)*l*t+q*cos(a)]
   const tint=[0x5e793c,0x4f743b,0x486636,0x638647,0x3e6d40][j%5]
   for(let i=0;i<7;i++){
     const u=i/7,v=(i+1)/7
     for(const e of [-1,1]){
       const width=e*(.12+p*.043)*l*Math.sqrt(sin((u+v)*PI*.5))
       m.face(tint,leaf(u,0),leaf(v,0),leaf(v+.085,width*.63),leaf(u+.104,width),0,.67+.41*u)
     }
   }
 }
 m.oval(0xa47936,X,top-.53,Z,.44,.83,.5)
}

function palmBay(m,l,detail,block,animate,group,mat){
 const r=seedRandom(1879)
 for(let i=0;i<23;i++){
   const x=-851+i*18.29+5*r(),z=12.7+3.32*r()
   if([-811,-697,-565,-452].some(t=>abs(t-x)<11))continue
   fanPalm(detail,x,z,10+r()*8,3*r()-1.5,r)
   block(x,5,z,.5,10,.5)
 }
 // A closed two-rope line. The sheave arcs at the terminals are tangent
 // to the straight spans, so a cabin never flips direction at an endpoint.
 const towers=[[-811,21],[-697,29],[-565,33],[-452,23]]
 const z=18.62,gap=2.62,span=359,loop=2*span+tau*gap
 const yAt=x=>{
   const j=x< -697?0:x< -565?1:2
   const [a,y]=towers[j],[b,h]=towers[j+1],u=(x-a)/(b-a)
   return y+(h-y)*u-2.43*4*u*(1-u)
 }
 for(let i=0;i<4;i++){
   const [x,h]=towers[i],terminal=i===0||i===3
   m.column(0xb7a793,x,-2,z,3.2,2.26,1.86)
   m.column(white,x,1,z,h-1,.92,.61,10)
   m.box(iron,x,h+.81,z,1.4,1.28,8.46)
   for(const e of [-1,1]){
     m.rod(steel,[x,h-3,z],[x,h+.68,z+e*3.64],.243)
     for(const k of [-1,0,1])m.rod(iron,[x+k*.72,h+.31,z+e*gap-.28],[x+k*.72,h+.31,z+e*gap+.28],.33,.33)
   }
   l.column(amber,x,h+1.54,z,.34,.26)
   if(!terminal){block(x,h*.5,z,1.88,h,1.88);continue}
   const accent=i===0?teal:clay
   m.box(0xe2c7a2,x,(h-6)*.5-1,z,10.86,h-4,10.26,3)
   block(x,(h-6)*.5-1,z,10.86,h-4,10.26)
   m.box(glass,x,h-9,z,10.97,4,10.37,4)
   m.box(white,x,h-5.99,z,15.59,.69,12.8)
   for(const a of [-6,6])for(const e of [-1,1]){
     m.column(white,x+a,h-6,z+e*5.39,8,.29)
   }
   m.box(accent,x,h+1.86,z,16.46,.8,13.41)
   m.box(white,x,h+2.38,z,17.4,.47,14)
   l.box(0xffbf75,x,h-5.91,z+6.42,14.59,.21,.2)
 }
 for(const side of [-1,1]){
   for(let j=0;j<3;j++){
     const a=towers[j][0],b=towers[j+1][0]
     curved(m,iron,19,.065,t=>{
       const x=a+(b-a)*t
       return [x,yAt(x),z+side*gap]
     })
   }
   const [x,h]=towers[side===1?3:0]
   curved(m,iron,16,.065,t=>[x+side*gap*sin(t*PI),h,z-gap*cos(t*PI)])
 }
 for(let k=0;k<9;k++){
   const car=new Stonework(),base=[teal,clay,amber,0xb85e6d][k%4]
   car.rod(iron,[0,-.13,0],[0,-2,0],.137)
   car.box(iron,0,0,0,.87,.27,.34)
   car.box(white,0,-1.98,0,3.24,.26,2.67)
   car.box(base,0,-4.35,0,3.05,.96,2.49)
   car.box(iron,0,-4.88,0,2.83,.16,2.21)
   car.box(0x315871,0,-2.985,0,3.1,1.84,2.39,4)
   for(const e of [-1,1])for(const a of [-1.49,.02,1.49])car.box(white,a,-2.95,e*1.21,.13,1.94,.13)
   const mesh=car.finish(group,mat,'棕榈湾 · 跨湾缆车 '+k,false)
   animate.push((t,w)=>{
     let u=((t*4.63+k*loop/9)%loop+loop)%loop,angle=0,x,q
     if(u<span){x=-811+u;q=-gap}
     else if(u<span+PI*gap){
       angle=(u-span)/gap;x=-452+gap*sin(angle);q=-gap*cos(angle)
     }else if(u<2*span+PI*gap){
       angle=PI;x=-452-(u-span-PI*gap);q=gap
     }else{
       angle=PI+(u-2*span-PI*gap)/gap;x=-811+gap*sin(angle);q=-gap*cos(angle)
     }
     mesh.position.set(x,yAt(max(-811,min(-452,x))),z+q)
     mesh.rotation.set(.032*w*sin(t*1.4+k),-angle,.016*sin(t*.97+k),'YXZ')
   })
 }
}

function whitePort(m,l,f,block,animate,group,mat){
 // The existing stair centres at -219, -165 and -111 remain unobstructed.
 for(const [x,s] of [[-248,1],[-79,-1]]){
   const z=15.8,orange=0xe79b3f
   block(x,5,z,3.9,12,4.2)
   m.column(0xc2ad8c,x,-1,z,2.72,3.11,2.6,10)
   m.column(iron,x,1.4,z,8.2,1.23,.82,10)
   m.column(orange,x,8.5,z,1.77,2,2.04,12)
   m.box(iron,x,10.1,z,7,1.4,4.6)
   m.box(cream,x+2.23*s,12.29,z,2.64,3.05,3.25)
   m.box(glass,x+2.23*s,12.68,z,2.7,1.74,3.32,4)
   m.box(orange,x+2.23*s,13.9,z,3.16,.31,3.64)
   const boom=(u,d=0)=>[x+s*(.98+u*10),10.91+u*10.39+d,z+u*10]
   const tip=boom(1),head=[x-1.88*s,18.42,z]
   for(const y of [0,1.04])m.rod(orange,boom(0,y),boom(1,y),.22,.19,7)
   m.rod(orange,[x-3*s,10.58,z],head,.29)
   m.rod(orange,boom(0),head,.2)
   m.rod(iron,tip,head,.073)
   for(let j=0;j<12;j++)m.rod(orange,boom(j/12,j%2),boom((j+1)/12,1-j%2),.084)
   m.rod(iron,tip,[tip[0],9,tip[2]],.076)
   m.box(orange,tip[0],8.83,tip[2],.71,1.42,.71)
   l.oval(0xff4b1f,tip[0],tip[1]+1.21,tip[2],.253,.254)
 }
 const r=seedRandom(62119)
 for(const x of [-207,-194,-181,-149,-136,-123]){
   const z=17.6,tint=signalColors[Math.floor(4*r())]
   m.box(0xb49b76,x,.01,z,9.72,.66,6.19,7)
   block(x,.01,z,9.72,.66,6.19)
   for(const q of [-1,1])for(const e of [-1,1]){
     f.column(cream,x+q*4.44,.22,z+2.6*e,3.69,.155)
     block(x+q*4.44,1.71,z+2.6*e,.27,3.39,.27)
   }
   for(let j=0;j<10;j++){
     const a=x-5+j,c=j%2===0?tint:cream
     for(const e of [-1,1]){
       m.face(c,[a,3.79,z+3.53*e],[a+1,3.79,z+3.53*e],[a+1,5.08,z],[a,5.08,z])
       f.box(c,a+.5,3.542,z+3.53*e,1,.49,.075)
       if(j%3===1)l.oval(0xffcf85,a+.5,3.297,z+3.19*e,.122,.172,.121)
     }
   }
   f.box(0x85543a,x,1,z+1.6,7.72,1.4,1.11,7)
   block(x,1,z+1.6,7.72,1.4,1.11)
   for(let j=-2;j<3;j++){
     const X=x+j*1.47
     f.box(0xc69b6d,X,1.705,z+1.61,1.27,.26,.94,7)
     for(let q=0;q<4;q++)f.oval(j%2?0xe8af4c:0xdd5745,X+(r()-.5)*.895,1.856+.102*r(),z+1.62+(r()-.5)*.44,.194,.176,.186,5,3)
   }
 }
 // Keep all rope and pennant geometry on shore, behind the moorings.
 for(const x of [-231,-187,-143,-99]){
   f.column(iron,x,0,22,9.75,.105,.083)
   l.oval(cream,x,9.75,22,.202,.216)
 }
 for(let k=0;k<3;k++){
   const X=-231+k*44,at=t=>[X+t*44,9.52-2.14*sin(t*PI),22]
   curved(f,0x99745a,24,.045,at)
   const flags=new Stonework()
   for(let j=0;j<19;j++){
     const p=at((j+.17)/19),q=at((j+.85)/19)
     flags.face(signalColors[(j+k)%5],p,q,[(p[0]+q[0])*.5,p[1]-1.66,22.47])
   }
   const mesh=flags.finish(group,mat,'白沙港 · 渔汛旗',false)
   const pos=mesh.geometry.attributes.position
   animate.push((t,wind)=>{
     for(let j=2;j<pos.count;j+=3)pos.setZ(j,22+.83*wind+.33*sin(t*4.8+j*.39))
     pos.needsUpdate=true
   })
 }
}

function channel(m,l,f,block,animate,group,mat){
 // Everything structural is attached to the existing two pylons or the
 // underside of the deck. Leave the full original navigation envelope.
 for(const z of [285,555]){
   for(const x of [762.34,777.66]){
     for(let i=0;i<7;i++){
       const h=1.59+5.59*i
       m.box(0xb2412c,x,h,z,2.74,.33,3.45)
       for(const e of [-1,1]){
         f.rod(0xe67041,[x+1.19*e,h,z-1.51],[x+1.19*e,h+5.59,z+1.51],.095)
         f.rod(0xa8392e,[x+1.19*e,h,z+1.51],[x+1.19*e,h+5.59,z-1.51],.084)
         if(i%2===0)l.rod(0xff9851,[x+1.21*e,h+.45,z-1.42],[x+1.21*e,h+.45,z+1.42],.074)
       }
     }
     m.box(0xb84130,x,43.46,z,3.47,.83,4.39)
     m.column(white,x,43.88,z,4.13,.172,.136)
     l.oval(0xff3013,x,48.05,z,.287,.323)
   }
   for(const side of [-1,1]){
     for(let j=0;j<4;j++){
       const a=763.45+3.22*j
       m.rod(0xc14932,[a,30.94,z+side*.635],[a+3.22,38.04,z+side*.635],.284)
       m.rod(0xe56640,[a,38.04,z+side*.635],[a+3.22,30.94,z+side*.635],.288)
     }
     const x=770+6.53*side
     for(const e of [-1,1]){
       const mark=z+e*5.52
       l.box(e<0?0xff4832:0x64ffaf,x,-.36,mark,.325,.65,1.21)
     }
   }
 }
 for(const e of [-1,1]){
   const x=770+6.681*e
   for(let i=0;i<81;i++){
     const z=115+i*7.5
     const y=z<285?1.17+40*((z-105)/180)**2:z>555?1.17+40*((z-735)/180)**2:7.5+33.67*((z-420)/135)**2
     l.oval(0xffbea0,770+6.978*e,y+.203,z,.13,.14,.13,5,3)
     m.rod(tile,[x,.04,z],[x,-1.13,z+3.75],.076)
     m.rod(tile,[x,-1.13,z+3.75],[x,.04,z+7.5],.076)
   }
   for(let j=0;j<4;j++){
     const z=390+20*j
     m.box(iron,x,-.57,z,.18,.88,5.48)
     for(let k=0;k<3;k++)l.box(j===0?0xff4431:j===3?0x58ffb6:0xffdfa7,x+.11*e,-.56,z+(k-1)*1.22,.14,.454,.46)
   }
 }
 // Soaring birds bank together in the shear rising over the parapets.
 const wing=new Stonework()
 for(const e of [-1,1]){
   const tip=[-.43,.42,e*1.43]
   wing.face(white,[.22,0,0],[.16,.36,e*.71],[-.3,.41,e*.86],[-.47,0,0])
   wing.face(0x42515c,[.16,.36,e*.71],tip,[-.3,.41,e*.86])
 }
 wing.oval(cream,0,0,0,.51,.148,.182)
 wing.rod(amber,[.41,.056,0],[.71,.04,0],.069,0)
 const flock=[]
 for(let i=0;i<15;i++){
   const bird=i?flock[0].clone():wing.finish(group,mat,'桥畔 · 银鸥',false)
   if(i)group.add(bird)
   flock.push(bird)
 }
 animate.push((t,w)=>{
   for(let i=0;i<flock.length;i++){
     const a=i*2.49+t*(.097+(i%4)*.011),r=27+15*(i%4)
     const x=683+17*sin(i)+r*cos(a),z=391+64*cos(i*5.2)+r*sin(a)
     const bird=flock[i]
     bird.position.set(x,4+13*(i%5)+3*sin(a*2),z)
     bird.rotation.set(-.24-.2*w*sin(a),-PI*.5-a,.046*sin(2*a),'YXZ')
   }
 })
}

function shoreWind(m,l,f,block,animate,group,mat){
 const rotor=new Stonework()
 rotor.rod(white,[0,0,-2.6],[0,0,3.48],2.49,1.306,15)
 rotor.oval(white,0,0,3.31,1.29,1.29,.71,12,6)
 for(let blade=0;blade<3;blade++){
   const a=blade*tau/3
   const point=(x,y,z)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z]
   let prev
   for(const [r,w,s] of [[1.14,.85,0],[6,1.09,.11],[10,2.21,.49],[19,2.37,1.24],[32,1.41,2.45],[37,1.16,3.76],[40,.96,4.66],[47,.26,6.34]]){
     const row=[point(s-w,r,-.36),point(s-.214*w,r,.89),point(s+w,r,.29)]
     if(prev)for(let j=0;j<3;j++)rotor.face(r===40?clay:white,prev[j],row[j],row[(j+1)%3],prev[(j+1)%3])
     prev=row
   }
 }
 const beacons=new Stonework(),blades=[]
 // Both the east cape and the northern edge of the offshore island have
 // real terrain. The middle of the strait is intentionally left open.
 const stations=[[1646,-5],[1701,-91],[1753,-174],[1810,-292],[1745,-376],
   [2110,646],[2160,516],[2220,438],[2325,409],[2449,444],[2553,543],[2483,702]]
 for(let j=0;j<stations.length;j++){
   const [x,z]=stations[j],y=heightAt(x,z)
   if(y<0||roadDistance(x,z,25)<22)continue
   const h=76+8.5*sin(j*1.93),Y=y+h,a=j<5?-.29:.92
   m.column(0x82786e,x,y-14,z,15.6,7.4,6.47,14)
   m.column(white,x,y+1,z,h-1,3.91,1.71,16)
   for(let k=0;k<3;k++)m.column(k===1?white:0xdd6726,x,y+1.61+k*2,z,2,3.97-k*.05,3.92-k*.05)
   m.column(iron,x,Y-3.41,z,.74,1.89,1.95,16)
   const at=q=>[x+sin(a)*q,Y,z+cos(a)*q]
   m.rod(pearl,at(-9.26),at(4.71),3.39,2.72,12)
   m.rod(tile,at(-9.29),at(-8.07),3.46,3.35,12)
   for(const e of [-1,1]){
     f.rod(steel,[x+.304*e,y+3,z+3.91],[x+.304*e,Y-3,z+1.8],.09)
   }
   for(let k=0;k<47;k++)f.rod(steel,[x-.304,y+3+k*1.21,z+3.91-k*.04],[x+.304,y+3+k*1.21,z+3.91-k*.04],.066)
   beacons.oval(0xff3513,x,Y+3.68,z,.451,.515)
   block(x,y+h*.5,z,6.12,h,6.12)
   const blade=blades.length?blades[0].clone():rotor.finish(group,mat,'远海风场 · 复合叶轮',false)
   if(blades.length)group.add(blade)
   blade.position.set(...at(6.11))
   blade.rotation.set(-.051,a,j*2.43,'YXZ');blades.push(blade)
 }
 const flash=beacons.finish(group,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'远海风场 · 障碍灯',false)
 let last
 animate.push((t,wind)=>{
   const delta=last==null?0:max(0,min(.14,t-last));last=t
   for(let j=0;j<blades.length;j++)blades[j].rotation.z+=delta*(.66+.64*wind+.032*sin(j))
   flash.visible=t%2.43<.29
 })
}

export function reefKeys(root){
 const coast=new T.Group()
 coast.name='珊瑚群岛 · 沿岸地标'
 root.add(coast)
 const map=root.getObjectByName('Quai de la Marine')?.material?.map
 const mat=new T.MeshStandardMaterial({vertexColors:true,map:map||null,roughness:.66,side:T.DoubleSide})
 const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
 const obstacles=[],zones=[]
 const block=(x,y,z,w,h,d)=>obstacles.push({x,y,z,w,h,d})
 function district(name,x,z,size,range,build){
   const group=new T.Group();group.name=name;coast.add(group)
   const animate=[],main=new Stonework(),lights=new Stonework(),fine=new Stonework()
   build(main,lights,fine,block,animate,group,mat)
   main.finish(group,mat,name+' · 岸线')
   lights.finish(group,lit,name+' · 夜航灯',false)
   const trim=fine.finish(group,mat,name+' · 近景',false)
   zones.push({group,x,z,size,range,animate,trim})
 }
 district('棕榈湾',-640,16,257,1270,palmBay)
 district('白沙港',-160,25,96,820,whitePort)
 district('海峡大桥',770,420,412,1830,channel)
 district('远海风场',2066,201,876,2390,shoreWind)
 function update(w,weather={}){
   coast.visible=!!w&&!weather.submerged
   if(!coast.visible)return
   const t=w.time||0,wind=weather.wind??.24
   mat.roughness=.73-.38*(weather.wet||0)
   lit.color.setScalar(.77+.68*(weather.dusk||0)+2.1*(weather.night||0))
   for(const zone of zones){
     const d=hypot(w.x-zone.x,w.y||0,w.z-zone.z)-zone.size
     zone.group.visible=d<zone.range
     if(!zone.group.visible)continue
     if(zone.trim)zone.trim.visible=d<360
     for(const tick of zone.animate)tick(t,wind)
   }
 }
 update.obstacles=obstacles
 update.dispose=()=>{
   coast.removeFromParent()
   const assets=new Set([mat,lit])
   coast.traverse(o=>{if(o.isMesh){assets.add(o.material);assets.add(o.geometry)}})
   for(const resource of assets)resource.dispose()
 }
 return update
}
