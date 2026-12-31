import * as T from 'three'
import {reliefMaterial,metricUV} from '../surfaceDetail.js'
import {seedRandom} from '../model.js'
import {islandApron,mainlandApron} from './arrivalTaxi.js'
const {PI,sin,cos,hypot,abs,min,max}=Math
const white=0xf4f3ea,steel=0x8795a2,ink=0x182637,navy=0x164162,teal=0x007f8e,
 glass=0x356478,red=0xb93431,gold=0xfbc448,orange=0xec6116,rubber=0x232831
const sides=[-1,1],light=0xffedbf
// All apron dimensions in metres. +Z faces the gate, and the landing gear,
// the centreline and each folded passenger bridge share the stand datum.
function jet(m,l,block,x,z,accent,stretch){
 const point=(u,y,v)=>[x+u,y,z+v*stretch]
 const section=[[-18.5,.075,5.04],[-16.2,.59,4.87],[-12,1.61,4.17],[-9.2,1.96,3.84],
   [11.91,1.96,3.84],[13.9,1.87,3.81],[15.01,1.67,3.67],[16.39,1.31,3.37],
   [17.32,.92,3.21],[17.93,.511,3.11],[18.12,.05,3.12]]
 const ring=(i,j)=>{
   const [v,r,h]=section[i],q=PI*j/10
   return point(r*sin(q),h+r*cos(q),v)
 }
 for(let i=0;i<section.length-1;i++)for(let j=0;j<20;j++){
   const windshield=i===6&&min(j,19-j)>=1&&min(j,19-j)<=3
   const c=windshield?ink:j>=7&&j<=12?0xb2c2cc:j===6||j===13?accent:white
   m.face(c,ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1))
 }
 const wing=(p,q,r,s,c=white)=>{m.face(c,p,q,r,s);m.face(0xa5afb9,s,r,q,p)}
 for(const side of sides){
   const a=(u,y,v)=>point(u*side,y,v)
   for(let j=0;j<29;j++){
     const v=-9.6+j*.741
     m.face(ink,a(1.919,4.08,v),a(1.919,4.08,v+.316),a(1.869,4.473,v+.316),a(1.869,4.473,v))
   }
   for(const v of [-10.87,12.58]){
     m.box(steel,...a(1.843,3.76,v),.153,1.88,.917)
     m.box(white,...a(1.885,3.76,v),.144,1.78,.806)
     m.box(ink,...a(1.964,4.331,v),.089,.292,.279)
   }
   const tip=a(17.39,4.72,-5.86),edge=a(17.39,4.74,-7.07)
   wing(a(.6,3.64,3.66),tip,edge,a(.6,3.52,-4.01))
   wing(a(.6,3.49,-3.99),edge,a(17.32,4.68,-7.46),a(.62,3.29,-5.18),0xc3cbcc)
   wing(tip,a(18.14,6.67,-7.1),a(18.21,6.83,-7.75),edge,accent)
   l.box(side<0?0x4fff8d:0xff3311,...a(18.14,6.67,-7.1),.119,.146,.265)
   for(const t of [6,9,12])m.rod(steel,a(t,3.12+t*.075,-1),a(t,3.27+t*.075,-5.73-.164*t),.174,.047,6)
   const f=(v,dy=0,du=0)=>a(6.039+du,2.114+dy,v)
   m.rod(steel,f(-.8),f(-1.8),1.011,.68,12)
   m.rod(accent,f(-.832),f(3.41),1.087,1.243,18)
   m.rod(white,f(3.41),f(3.565),1.24,1.176,18)
   m.rod(ink,f(3.565),f(3.579),1.037,1.017,18)
   m.rod(steel,f(3.594),f(3.87),.239,.051,12)
   for(let j=0;j<13;j++){
     const p=(u,r)=>f(3.591,r*sin(j*2*PI/13+u),r*cos(j*2*PI/13+u))
     m.face(0x475e6d,p(0,.21),p(.29,.91),p(.43,.999),p(.24,.21))
   }
   m.rod(steel,a(6.09,2.6,2.17),a(6.06,3.685,.3),.34,.29,8)
   wing(a(.05,5.17,-12.4),a(5.8,5.9,-15.91),a(5.81,5.84,-17.08),a(.04,5.23,-16.25))
   m.face(accent,a(.144,5.21,-9.7),a(.084,11.3,-16.57),a(.065,11.61,-18.03),a(.14,4.92,-17.21))
   m.face(white,a(.155,6.81,-11.72),a(.106,8.52,-15.93),a(.09,9.82,-17.61),a(.156,7.23,-16.02))
   for(const [u,v,r] of [[2.863,-2.868,.579],[.249,12.01,.362]]){
     const Y=.074+r
     m.rod(steel,a(u,Y,v),a(u*.79,2.943,v-.062),.123,.14,7)
     m.rod(rubber,a(u-.157,Y,v),a(u+.164,Y,v),r,r,12)
     m.rod(steel,a(u+.154,Y,v),a(u+.183,Y,v),r*.49,r*.5,8)
     for(const dir of sides)m.box(gold,...a(u,.153,v+dir*r*.77),.53,.174,.244)
   }
 }
 l.box(0xff6359,...point(0,5.86,4),.33,.22,.34)
 block(x,3.3,z,4.05,5.87,36.67*stretch)
 block(x,4.08,z-1.44*stretch,34.4,1.285,8.17*stretch)
 block(x,7.24,z-15*stretch,.61,8.73,5.83*stretch)
}
function bridge(m,l,block,x,Z,pivot,reach,coupled){
 // Telescoping tunnel, glass side bays, rotunda, twin lift columns and
 // ribbed accordion seal. The drive bogie sits under the noseward segment.
 const arm=pivot-Z,depth=abs(arm),dir=Math.sign(reach)
 const rot=(x,z)=>{
   m.column(steel,x,.084,z,3.372,.76,.76,9)
   m.column(navy,x,3.216,z,3.8,2.627,2.627,12)
   m.column(white,x,6.963,z,.387,2.785,2.785,12)
 }
 const span=(x,z,w,d)=>{
   m.box(0x97afbe,x,4.79,z,w,3.32,d)
   m.box(white,x,6.469,z,w+.133,.281,d+.16)
   const xx=w>d,range=xx?w:d,n=Math.ceil(range/2.81)
   for(const side of sides){
     const p=v=>xx?[x+v,5.013,z+side*d*.5]:[x+side*w*.5,5.013,z+v]
     m.box(glass,...p(0),w+.067,1.822,d+.067)
     for(let i=0;i<=n;i++){
       m.box(white,...p((i/n-.5)*range),.139,2.14,.138)
     }
   }
 }
 span(x,Z+arm*.5,3.78,depth)
 rot(x,pivot)
 const end=x-reach
 span(x-reach/2,pivot,abs(reach),3.54)
 for(const side of sides){
   m.column(steel,end+2.9*dir,.88,pivot+side*1.117,3.27,.129,.153,7)
   m.rod(ink,[end+2.43*dir,.56,pivot+side*1.074],[end+3.34*dir,.56,pivot+side*1.074],.457,.457,10)
 }
 m.box(ink,end+.47*dir,4.532,pivot,1.816,3.317,3.252)
 for(let i=0;i<7;i++)m.box(0x546775,end+dir*(-.18+i*.21),4.533,pivot,.097,3.46,3.31)
 l.box(coupled?0x40ef9b:gold,x,6.039,pivot-2.641,.857,.174,.21)
 block(x,4.32,Z+arm/2,3.98,5.08,depth)
 block(x,3.66,pivot,5.35,7.42,5.34)
 block(x-reach*.5,4.51,pivot,abs(reach),3.84,3.79)
 block(end+2.9*dir,1.68,pivot,.994,3.31,2.79)
}
function tractor(m,l,block,x,z,tanker){
 const base=0xcfdae1
 const n=tanker?1:3
 for(let k=0;k<=n;k++){
   const u=x-k*3.6
   m.box(ink,u,.64,z,3.648,.28,1.681)
   if(!k){
     m.box(gold,u,1.031,z,3.19,.611,1.81)
     m.box(navy,u+.47,1.669,z,1.721,1.38,1.736)
     m.box(white,u+.47,2.403,z,1.932,.168,1.882)
     m.box(white,u+.47,1.218,z,1.718,.534,1.865)
     l.box(orange,u+.23,2.55,z,.289,.166,.221)
   }else if(tanker){
     m.rod(white,[u-1.991,1.66,z],[u+1.79,1.66,z],.889,.889,14)
     for(const q of sides)m.box(red,u,1.614,z+q*.894,3.798,.189,.041)
   }else{
     m.box(base,u,1.328,z,2.63,1.293,1.633)
     m.box(steel,u,1.422,z,2.337,.814,1.691)
     m.box(white,u,2.001,z,2.856,.131,1.809)
     for(const i of [-1,0,1])m.box(white,u+.732*i,1.477,z,.069,1.037,1.74)
   }
   for(const a of sides)m.rod(rubber,[u+a*1.118,.436,z-.873],[u+a*1.118,.436,z+.873],.359,.359,8)
 }
 block(x-n*1.8,1.283,z,n*3.6+3.92,2.45,1.88)
}
export function concrete(){
 if(typeof document==='undefined')return null
 const n=512,c=document.createElement('canvas'),g=c.getContext('2d')
 if(!g||typeof g.createImageData!=='function')return null
 c.width=c.height=n
 const p=g.createImageData(n,n),r=seedRandom(1774)
 if(!p?.data)return null
 for(let i=0;i<n*n;i++){
   const x=i%512,y=i>>9
   const shade=174+21*r()+8*sin(x*.047+y*.027)+4*cos(x*.286+y*.217)-min(x%128,y%128)*.025
   const a=shade-((x%128<2||y%128<2)?52:0)
   p.data.set([a,a-2,a-5,255],4*i)
 }
 g.putImageData(p,0,0)
 for(let j=0;j<120;j++){
   const x=r()*512,y=r()*512,k=r()*6
   g.fillStyle='#3f352d12';g.beginPath();g.ellipse(x,y,k,k*.49,r()*PI,0,PI*2);g.fill()
 }
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
 t.colorSpace=T.SRGBColorSpace
 return t
}
export function rampDetail(root,site,Stonework,block){
 const m=new Stonework(),lines=new Stonework(),slabs=new Stonework(),l=new Stonework()
 const random=seedRandom((site?.variant||0)+957)
 const island=!site
 const ao=new Stonework(),guidance=new Stonework(),labels=[]
 function pad(x,z,w,d,opacity=1,y=.094){
   ao.floor(new T.Color().setScalar(opacity).getHex(),x,y,z,w,d)
   ao.uv.splice(-8,8,0,0,1,0,1,1,0,1)
 }
 function board(word,x,y,z,face,w=5.24,h=1.644,bg='#193a54',fg='#ffda5e'){
   const index=labels.length
   labels.push({word,bg,fg})
   const X=x-w*face*.5,E=x+w*face*.5,U=(index%4)*.25,V=1-.125*(1+(index>>2))
   m.box(ink,x,y,z,w+.18,h+.18,.136)
   const v=z+.082*face
   guidance.face(white,[X,y-h/2,v],[E,y-h/2,v],[E,y+h/2,v],[X,y+h/2,v])
   guidance.uv.splice(-8,8,U+.003,V+.004,U+.247,V+.004,U+.247,V+.121,U+.003,V+.121)
 }
 function paving(x,z,w,d,c=white){
   slabs.floor(c,x,.041,z,w,d)
 }
 function stripe(c,x,z,X,Z,width,y=.073){
   const delta=hypot(x-X,z-Z)
   if(!delta)return
   const dx=(z-Z)*width/(delta*2),dz=(X-x)*width/(delta*2)
   lines.face(c,[x+dx,y,z+dz],[X+dx,y,Z+dz],[X-dx,y,Z-dz],[x-dx,y,z-dz])
 }
 function line(c,x,z,w,d,y=.073){lines.floor(c,x,y,z,w,d)}
 function turn(x,z,r,s){
   let a=x,b=z-r
   for(let j=1;j<=15;j++){
     const phi=PI*j/30,X=x+s*r*(1-cos(phi)),Z=z-r+r*sin(phi)
     stripe(gold,a,b,X,Z,.337,.084)
     a=X;b=Z
   }
 }
 function marks(x,z,half,h=.088){
   for(const s of sides){
     line(red,x+s*half,z,.305,46,h)
     line(white,x+s*(half+.422),z,.235,46,h)
     for(let i=0;i<9;i++)line(white,x+s*(half+2.8),z+20-i*5,.176,2.719,h)
     const u=x+s*(half-1.49)
     m.box(ink,u,.146,z-3.232,.599,.141,.623)
     m.column(orange,u,.172,z-3.23,.726,.247,.039,7)
     m.column(white,u,.471,z-3.23,.136,.172,.134,7)
     block(u,.39,z-3.23,.49,.799,.49)
     for(let k=0;k<4;k++)line(gold,x+s*2.09,z+10.62+k*.912,1.166,.201,h)
   }
   line(gold,x,z-5,.311,41,h)
   line(gold,x,z+13.61,5.318,.255,h)
 }
 function skid(x,z,dir,y){
   for(let k=0;k<82;k++){
     const u=x+dir*(152+random()*642),v=z+(k%2?1:-1)*(1.26+random()*3.13)
     stripe(k%2?0x393e41:0x44484a,u,v,u+dir*(18+random()*92),v+(random()-.5)*.46,.08+random()*.28,y)
   }
 }
 if(island){
   for(const q of sides){
     skid(q>0?-1450:1520,-1270,q,.099)
     skid(q>0?-650:1500,-1040,q,.099)
   }

   for(let i=0;i<9;i++){
     const x=-172+73*i
     marks(x,-1156,22.85,.094)
     pad(x-11,-1144,6.81,6.73,1,.116)
     bridge(m,l,block,x-11,-1125,-1144.18,-8.31,[-172,-26,193,412].includes(x))
     // B concourse is on the north side of the island. Its bridges swing
     // toward +X and meet the port-side door of the parked aircraft.
   }
   for(let x=-251;x<488;x+=12.6)line(0x747471,x,-1133,.066,104,.078)
   for(let z=-1182;z<-1080;z+=12.6)line(0x747471,120,z,745,.066,.078)
 }else{
   // Keep the service road, tower and 118-m runway safety strip unobstructed.
   paving(0,-1823.5,2840,44)
   for(const s of sides){
     paving(s*714.5,-1744,1411,81)
     if(s<0)paving(-991,-1793,858,17)
     else paving(969,-1793,902,17)
     skid(-s*1570,-1970,s,.054)
     for(let i=0;i<5;i++){
       const x=(800+i*120)*s
       board('H  /  0'+(i+1),x,17.091,-1796.41,-1,19.4,4.19)
       // Lead-in centreline to each maintenance bay.
       line(gold,x,-1823,.279,52,.073)
       line(gold,x,-1808,8.41,.31,.074)
       tractor(m,l,block,x+s*38,-1806,i%2===1)
       pad(x+s*38,-1806,13.42,3.65)
     }
     for(let j=0;j<6;j++){
       const x=-1300+j*514
       for(let i=0;i<2;i++)l.box(0xf7f6da,x+3*i,.069,-1970+s*.616,.433,.057,.17)
     }
   }
   for(const x of [-1534,-1040,-532,0,532,1040,1534]){
     for(const s of sides){
       turn(x,-1862,31,s)
       const H=-1913
       line(gold,x,H+s*.371,32,.162,.091)
       for(let i=-9;i<=9;i++)line(gold,x+1.71*i,H+s*.382+1.491,.846,.132,.091)
       for(let i=0;i<5;i++)l.box(0x88d9ff,x+s*18,.061,-1925+i*10,.294,.117,.242)
     }
     for(let j=0;j<9;j++)l.box(j===4?0x7fe4ca:0xff5942,x+(j-4)*3.74,.11,-1916,.311,.079,.192)
   }
   const tones=[0x107994,0xb54431,0x1c4c8d,0x17745c,0x712c4f]
   for(const side of sides){
     for(let i=0;i<5;i++){
       const x=side*(88+i*94),gate=x-23,park=i%2===0
       const stretch=i===2?.913:i===0?1.036:.989
       pad(x,-1816,7.43,8.08)
       pad(x+32,-1789.73,17.2,3.47)
       if(park){
         pad(gate,-1828,7.043,27.628)
         pad(gate,-1830,28.3,8.61)
         pad(gate,-1816,2.582,2.18)
         for(const q of sides)pad(gate+q*2.856,-1831.3,2.5,2.712)
       }
       board((side>0?'E':'W')+' 0'+(i+1),x,5.419,-1829+stretch*12.49-2.795,-1)
       bridge(m,l,block,x,-1776,-1829+stretch*12.49,park?20.654:9.3,park)
       marks(gate,-1825,21.97,.084)
       if(park)jet(m,l,block,gate,-1829,tones[(i+site.variant+(side>0?2:0))%5],stretch)
       tractor(m,l,block,x+36,-1789.73,i%2!==0)
       const X=x+39,Z=-1803
       m.column(steel,X,.09,Z,22,.314,.153,8)
       m.box(ink,X,22,Z,4.48,.638,1.898)
       for(let j=-1;j<=1;j++)l.box(light,X+j*1.229,21.658,Z,1.139,.146,1.422)
       block(X,11,Z,.692,22,.69)

     }
   }
 }
 // Dedicated arrivals bay. The nosewheel mark and curved lead-in use
 // the same survey as the taxi controller. No parked jet, baggage cart
 // or folded bridge occupies this stand when an arriving crew needs it.
 const field=island?islandApron:mainlandApron
 const {x:X,bar:stop,lane,strip}=field
 const y=island?.121:.092,from=lane+field.in
 if(island){
   slabs.floor(white,757.5,.067,-934.5,115,107)
   slabs.floor(white,681,.067,-892.5,38,23)
 }else{
   for(const x of field.exits)for(const dir of sides){
     if(x+dir*field.out>1570)continue
     let X=x,Z=strip+field.out
     for(let j=1;j<=22;j++){
       const phi=PI*j/44
       const u=x+dir*field.out*(1-cos(phi)),v=strip+field.out*(1-sin(phi))
       stripe(gold,X,Z,u,v,.36,.094)
       X=u;Z=v
     }
   }
 }
 let px=X+field.in,pz=lane
 for(let j=1;j<=30;j++){
   const q=PI*j/60,u=X+field.in*(1-sin(q)),v=lane+field.in*(1-cos(q))
   stripe(gold,px,pz,u,v,.393,y)
   if(j%5===0)l.box(0x51f0be,u,y+.025,v,.265,.049,.265)
   px=u;pz=v
 }
 stripe(gold,X,from,X,stop,.393,y)
 for(let z=from+4;z<stop-2;z+=6)l.box(0x60efc7,X,y+.025,z,.204,.045,.311)
 line(ink,X,stop,8.25,.851,y)
 line(gold,X,stop,8.16,.402,y+.008)
 for(const side of sides){
   const a=X+side*45.6
   for(let j=0;j<5;j++)line(gold,X+side*3.8,stop-1.54-j*1.26,1.15,.255,y)
   stripe(red,a,stop-55,a,stop+14,.31,y)
   stripe(white,a+side*.49,stop-55,a+side*.49,stop+14,.21,y)
   stripe(red,a,stop+14,X+side*32,stop+21,.31,y)
   for(let j=0;j<14;j++)line(white,a+side*3.46,stop-54+5*j,.24,2.93,y)
   const u=a+side*2.2,v=stop+16
   m.column(steel,u,.09,v,19.46,.326,.16,10)
   m.column(navy,u,.09,v,1.48,.565,.531,10)
   m.box(navy,u,19.55,v,4.89,.97,1.431)
   for(let j=-1;j<=1;j++)l.box(light,u+j*1.46,19.18,v-.62,1.19,.37,.43)
   block(u,9.85,v,1.12,19.7,1.12)
   pad(u,v,3.82,3.82,1,y+.015)
   for(const k of [-1,1]){
     const u=a+side*1.34,v=stop-19+8*k
     m.box(ink,u,.153,v,.578,.14,.568)
     m.column(orange,u,.19,v,.743,.23,.04,8)
     m.column(white,u,.49,v,.15,.16,.129,8)
     block(u,.449,v,.59,.91,.59)
   }
 }
 // Docking identifier, a high contrast alignment stripe and paired
 // lead-in lights sit beyond the longest aircraft's nose.
 const vdgs=stop+22
 m.column(navy,X,.07,vdgs,6.9,.267,.186,10)
 m.box(ink,X,5.33,vdgs,2.071,2.23,.49)
 for(const s of sides)l.box(gold,X+s*.674,5.27,vdgs-.26,.089,1.687,.113)
 l.box(0x4fe8a6,X,5.27,vdgs-.26,.118,1.716,.139)
 board(field.gate,X,7.43,vdgs,-1,5.81,1.87)
 block(X,3.77,vdgs,1.23,7.74,.761)
 for(let n=0;n<slabs.p.length/3;n++){
   slabs.uv[n*2]=slabs.p[n*3]/24
   slabs.uv[n*2+1]=slabs.p[n*3+2]/24
 }
 const mats=[],map=slabs.i.length?concrete():null
 const extra=[]
 function generate(size,draw){
   if(typeof document==='undefined')return null
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=size
   const g=canvas.getContext('2d')
   if(!g||typeof g.createRadialGradient!=='function')return null
   draw(g)
   const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
   extra.push(t)
   return t
 }
 const shadow=generate(64,g=>{
   const grad=g.createRadialGradient(32,32,0,32,32,32)
   grad.addColorStop(0,'#111d27ee');grad.addColorStop(.52,'#121d29a5');grad.addColorStop(1,'#111e2800')
   g.fillStyle=grad;g.fillRect(0,0,64,64)
 })
 const boards=labels.length?generate(1024,g=>{
   for(const [i,{word,bg,fg}] of labels.entries()){
     const x=i%4*256,y=(i>>2)*128
     g.fillStyle=bg;g.fillRect(x,y,256,128)
     g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font='bold 67px system-ui'
     g.fillText(word,x+128,y+64,236)
   }
 }):null
 function fill(batch,opts,name,shadow=false){
   if(!batch.i.length)return
   const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.65,...opts})
   const mesh=batch.finish(root,mat,name,shadow)
   if(batch===slabs){
     metricUV(mesh.geometry)
     reliefMaterial(mat,'granite',.24,1)
   }
   mats.push(mat)
   return mat
 }
 if(shadow){
   const decal=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,opacity:.78,
     polygonOffset:true,polygonOffsetFactor:-1.72,polygonOffsetUnits:-3})
   mats.push(decal);ao.finish(root,decal,'机坪 · 近接阴影',false)
 }
 if(boards)fill(guidance,{map:boards,emissiveMap:boards,emissive:0xffffff,emissiveIntensity:.26},'机位 · 识别号')
 const apron=fill(slabs,{map,roughness:.89,polygonOffset:true,polygonOffsetFactor:-.441,polygonOffsetUnits:-1},'机坪 · 混凝土伸缩缝')
 fill(m,{roughness:.456,metalness:.14},'航站 · 廊桥与地勤',true)
 fill(lines,{roughness:.831,polygonOffset:true,polygonOffsetFactor:-1.3,polygonOffsetUnits:-1.9},'机坪 · 机位线和滑行引导')
 const glow=fill(l,{emissive:0xffdb91,emissiveIntensity:.5},'机位 · 泛光灯')
 function update(night=0,wet=0){
   if(apron)apron.roughness=.89-.43*wet
   glow.emissiveIntensity=.14+1.18*night
 }
 return {update,dispose(){for(const a of mats)a.dispose();map?.dispose();for(const t of extra)t.dispose()}}
}
