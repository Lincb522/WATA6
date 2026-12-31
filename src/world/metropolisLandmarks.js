import * as T from 'three'
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'

const {cos,sin,PI,hypot,min,max,abs,floor,round,sqrt}=Math,tau=2*PI
const ink=0x2b303d,red=0xa12f1f,white=0xf2ede3,gold=0xeaa84b,steel=0xa6b5be,
      slate=0x38536b,marble=0xd9d3c6,bronze=0x725443,tile=0x273f4d,light=0xffd382
// Names identify references for original, street-scale game models. The
// coordinates are district-local game plots, never geographic survey points.
const monuments=[
 [['潮汐之帆','sail',306],['双湾金融港','bridge',198]],
 [['天坛祈年殿','heaven',42],['中国尊','zun',528]],
 [['东方明珠','pearl',468],['上海中心大厦','twist',632],['上海环球金融中心','aperture',492],['金茂大厦','jinmao',421]],
 [['广州塔','canton',600],['珠江花城台','orchid',56]],
 [['天府双塔','panda',218],['交子之环','loop',16]],
 [['平安金融中心','ping',599],['湾区云帆','sail',266]],
 [['布达拉宫','potala',54],['大昭寺','jokhang',22]],
 [['重庆来福士','raffles',350],['山城吊脚楼','terrace',54]],
 [['西安钟楼','bell',36],['大雁塔','goose',64]],
 [['黄鹤楼','crane',51],['江城云廊','bridge',138]],
 [['国际大巴扎','bazaar',80],['丝路穹顶','dome',34]],
 [['金马碧鸡坊','gates',16],['春城花馆','orchid',34]],
 [['雷峰塔','lei',71],['杭州国际会议中心','sphere',82]],
 [['圣索菲亚教堂','sofia',53],['冰城音乐厅','ice',51]],
 [['五月的风','wind',30],['滨海观澜阁','pavilion',22]],
 [['金穗粮仓','silo',48],['丰收市集','gates',14]],
 [['河心之眼','wheel',66],['水岸艺术馆','sphere',34]],
 [['雨林温室','garden',32],['花谷展馆','orchid',39]],
 [['双桥云街','bridge',112],['河谷之环','loop',16]],
 [['林川木塔','timber',47],['林海书院','pavilion',23]],
 [['雪山缆车站','snow',43],['冰川剧场','ice',39]]
]
const anchors=[[50,-50],[250,150],[150,-150],[250,-50]]
export function cityIndex(site){
 const v=/^valley([0-5])$/.exec(site.id)
 return v?15+Number(v[1]):site.variant>=0&&site.variant<21?site.variant:0
}
export function cityLandmarks(site){
 return monuments[cityIndex(site)].map(([name,kind,h],i)=>({name,kind,h,x:anchors[i][0],z:anchors[i][1]}))
}

// Author each monument about its own local origin. Glass UVs advance with
// real height; narrowing profiles and rotations never distort floor spacing.
function workshop(target,anchor){
 const {solid,glass,lights,obstacles,far}=target
 const {x:X,z:Z,kind,h:H}=anchor
 const rotate=['potala','jokhang','aperture','panda','raffles','gates','wheel'].includes(kind)
 const pt=([x,y,z])=>rotate?[X-z,y,Z+x]:[X+x,y,Z+z]
 function face(c,a,b,e,d,m=solid,u=0,v=0,U=1,V=1){
   if(far)solid.face(m===glass?0x7397ae:c,pt(a),pt(b),pt(e),pt(d))
   else m.face(pt(a),pt(b),pt(e),pt(d),c,u,v,U,V,.77)
 }
 function box(c,x,y,z,w,h,d,m=solid){
   if(rotate){[x,z]=[-z,x];[w,d]=[d,w]}
   if(far)solid.box(m===glass?0x7397ae:c,X+x,y+h/2,Z+z,w,h,d)
   else m.box(c,X+x,y,Z+z,w,h,d)
 }
 function hull(x,z,w,d,h=H,y=0){
   if(rotate){[x,z]=[-z,x];[w,d]=[d,w]}
   if(!far)obstacles.push({x:X+x,y:y+h*.5,z:Z+z,w,h,d})
 }
 function beam(c,a,b,width,m=solid){
   const line=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
   if(line.lengthSq()<1e-6)return
   const n=abs(line.y)>line.length()*.95?new T.Vector3(0,0,1):new T.Vector3(0,1,0)
   const u=n.cross(line).normalize().multiplyScalar(width*.5)
   const v=new T.Vector3().crossVectors(line,u).normalize().multiplyScalar(width*.5)
   let l,r
   for(let j=0;j<=4;j++){
     const s=j===1||j===2?1:-1,t=j===2||j===3?1:-1
     const move=P=>[P[0]+u.x*s+v.x*t,P[1]+u.y*s+v.y*t,P[2]+u.z*s+v.z*t]
     const p=move(a),q=move(b)
     if(j)face(c,l,p,q,r,m)
     l=p;r=q
   }
 }
 function sweep(c,l,r,style=-1,m=solid,windows=5){
   const n=l.length
   for(let i=0;i<n;i++){
     const j=(i+1)%n,a=l[i],b=l[j],e=r[j],d=r[i]
     if(style<0)face(c,a,b,e,d,m)
     else{
       const w=hypot(a[0]-b[0],a[2]-b[2])
       const u=style*.125+.001
       face(c,a,b,e,d,glass,u,a[1]/128,u+min(.123,max(.007,w/(windows*8))),d[1]/128)
     }
   }
 }
 const orbit=(x,z,r,y,n=16,rotation=0,D=r)=>Array.from({length:n},(_,j)=>[x+cos(rotation-tau*j/n)*r,y,z+sin(rotation-tau*j/n)*D])
 function drum(c,x,z,y,r,R,h,n=16,m=solid,cap=true){
   n=far?min(n,8):n
   const upper=orbit(x,z,R,y+h,n)
   sweep(c,orbit(x,z,r,y,n),upper,-1,m)
   if(cap&&R>.02)sweep(c,upper,upper.map(()=>[x,y+h,z]),-1,m)
 }
 const rect=(x,z,w,d,y)=>[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]]
 function globe(c,x,z,y,r,h=r,n=24,rows=14){
   if(far){n=9;rows=6}
   for(let k=0;k<rows;k++){
     const u=PI*(k/rows-.5),v=u+PI/rows
     const layer=t=>orbit(x,z,r*cos(t),y+h*sin(t),n)
     sweep(c,layer(u),layer(v))
   }
 }
 function needle(y,h,r,c=steel,x=0,z=0){
   drum(c,x,z,y,r,r*.19,h,10)
   if(!far)drum(0xff4936,x,z,y+h-.47,max(r*.3,.32),max(r*.23,.28),.47,8,lights)
 }
 return {face,box,hull,beam,sweep,orbit,drum,rect,globe,needle,kind,H,far,glass,lights}
}

function pearl(w){
 const {box,drum,hull,beam,globe,needle,lights,far}=w
 // Three inclined lower legs carry three small foot spheres, the two large
 // globes, five suspended capsules and the high observation sphere.
 const pink=0xb74a70
 drum(steel,0,0,.2,34,30,6,36);drum(0x334f67,0,0,6.2,30,29,5,36)
 for(let i=0;i<3;i++){
   const a=i*tau/3+.4,c=cos(a),s=sin(a)
   beam(white,[31*c,5,31*s],[8*c,76,8*s],6.72)
   globe(pink,26*c,26*s,21,7.7)
   drum(0xe4dbd5,c*8,s*8,9,4.3,4.21,282,12)
   if(!far)for(let j=0;j<3;j++)beam(0x429ca5,[c*12,114+j*46,s*12],[c*12,151+j*46,s*12],.62,lights)
 }
 drum(slate,0,0,70,4,4,266,16)
 drum(white,0,0,275,8,5.8,67,16)
 const orb=(y,r)=>{
   globe(pink,0,0,y,r,r,32,18)
   if(far)return
   for(let i=-2;i<=2;i++){
     const R=r*sqrt(1-(i*.22)**2)
     drum(i===0?0xdaeaf1:i===1?slate:0x9e3e50,0,0,y+i*r*.22-.84,R+.12,R+.12,1.75,36)
   }
   for(let i=0;i<16;i++)for(let j=0;j<9;j++){
     const pt=k=>{
       const angle=k*PI/9,a=i*tau/16
       return [(r+.1)*sin(angle)*cos(a),y+(r+.1)*cos(angle),(r+.1)*sin(angle)*sin(a)]
     }
     beam(0xe8a1a3,pt(j),pt(j+1),.19)
   }
   drum(0xff8d9d,0,0,y+.5,r+.23,r+.23,.65,36,lights,false)
 }
 orb(93,25)
 for(let i=0;i<5;i++){
   const y=139+22*i
   globe(0xbf5672,0,0,y,10.6,9,18,9)
   if(!far)drum(white,0,0,y,11,11,.94,20)
 }
 orb(268,22.5);orb(341,8.9)
 for(let j=0;j<6;j++)drum(j%2?white:0xb94c4a,0,0,349+j*17,3.6-.45*j,3.15-.45*j,17,12)
 needle(451,17,1.06)
 hull(0,0,51,51,120);hull(0,0,22,22,124,120)
 hull(0,0,40,40,47,244);hull(0,0,12,12,177,291)
}
function towers(w){
 const {kind,H,far,lights,box,sweep,beam,needle,orbit,rect,hull,drum}=w
 const aqua=0x79ddff
 function crown(from,to,r,R,style=2){
   sweep(white,orbit(0,0,r,from,8,.39),orbit(0,0,R,to,8,.39),style)
 }
 if(kind==='twist'||kind==='ping'||kind==='zun'){
   const twist=kind==='twist',ping=kind==='ping'
   const segments=far?8:36,sides=twist?(far?9:30):8
   const point=(i,t)=>{
     const v=-tau*i/sides
     if(twist){
       const a=t*tau/3+.68,r=32.5*(1-.39*t)*(1+.119*cos(3*v))
       return [r*cos(v+a),t*H,r*sin(v+a)]
     }
     const [x,z]=[[1,.68],[1,-.68],[.68,-1],[-.68,-1],[-1,-.68],[-1,.68],[-.68,1],[.68,1]][i]
     const r=ping?31-10*t-19*(max(0,t-.88)/.12)**1.15:24.3+31*(t-.53)**2
     return [r*x,H*t,r*z]
   }
   let prev=Array.from({length:sides},(_,i)=>point(i,0))
   for(let j=1;j<=segments;j++){
     const t=j/segments,now=prev.map((_,i)=>point(i,t))
     sweep(twist?0xd1f0ff:0xecf4fe,prev,now,ping?3:0)
     if(!far)for(let i=0;i<sides;i++){
       const k=(i+1)%sides
       if(!twist||i%10===0)beam(twist?0xc5ecf1:white,prev[i],now[i],twist?.88:ping?2.13:1.51)
       if(j%4===0)beam(j===segments?aqua:steel,now[i],now[k],j===segments?1.6:.47,j===segments?lights:undefined)
     }
     prev=now
   }
   sweep(steel,prev,prev.map(()=>[0,H,0]))
   hull(0,0,54,54,H*.55);hull(0,0,kind==='zun'?53:38,kind==='zun'?53:38,H*.45,H*.55)
 }else if(kind==='aperture'){
   // The trapezoidal void passes all the way through the tower.
   sweep(white,rect(0,0,68,60,0),rect(0,0,49,24,419),1)
   box(steel,0,419,0,49,1,24)
   for(const q of [-1,1]){
     sweep(white,rect(q*19,0,11,24,420),rect(q*21.5,0,5,20,475),1)
     beam(steel,[q*13.5,420,12],[q*19,475,10],1.46)
     if(!far)for(const k of [-1,1]){
       beam(white,[q*34,0,k*30],[q*24.5,419,k*12],1.65)
       beam(steel,[q*34,0,k*30],[-q*24.5,419,k*12],1.22)
     }
   }
   sweep(white,rect(0,0,48,20,475),rect(0,0,46,19,491),2)
   box(steel,0,491,0,46,1,19);box(aqua,0,476,0,48.3,1,20.7,lights)
   hull(0,0,58,43,420);hull(0,0,48,20,17,475)
   for(const q of [-1,1])hull(q*20,0,7,22,55,420)
 }else if(kind==='jinmao'){
   let y=0
   for(let j=0;j<13;j++){
     const h=11+(12-j)*2.93,r=34-2.06*j
     crown(y,y+h,r,r,3)
     drum(steel,0,0,y+h-2,r+.6,r+.6,2,8)
     if(!far)for(let i=0;i<8;i++){
       const a=i*PI/4+.39
       beam(white,[r*cos(a),y,r*sin(a)],[r*cos(a),y+h,r*sin(a)],1.2)
     }
     y+=h
   }
   needle(y,421-y,5.2);hull(0,0,47,47,215);hull(0,0,23,23,206,215)
 }else if(kind==='canton'){
   const n=far?12:24,rows=far?9:30
   drum(steel,0,0,0,10,8,453,16)
   let prev
   for(let i=0;i<=rows;i++){
     const t=i/rows,R=11.4+78*(t-.58)**2
     const r=orbit(0,0,R,450*t,n,-.15+1.96*t,R*.84)
     if(prev)for(let j=0;j<n;j++){
       beam(white,prev[j],r[j],far?1.47:.98)
       if(!far)beam(steel,prev[j],r[(j+1)%n],.48)
       beam([0x7d99ff,0x49eeeb,0xee90fc,0xffbfa1][i%4],r[j],r[(j+1)%n],.53,lights)
     }
     prev=r
   }
   drum(0x376186,0,0,421,19,23,23,32)
   for(let j=0;j<16;j++)w.globe(0xc3eaff,19*cos(j*PI/8),19*sin(j*PI/8),451,2.26,2.47,9,5)
   needle(453,147,6)
   hull(0,0,48,48,102);hull(0,0,22,22,498,102)
 }else if(kind==='sail'||kind==='panda'||kind==='raffles'||kind==='bridge'){
   const cluster=kind==='raffles',double=kind==='panda'
   const count=cluster?8:2
   for(let j=0;j<count;j++){
     const x=cluster?(j%4-1.5)*17.6:(j-.5)*36,z=cluster?(j<4?13:-13):0
     const h=cluster?(j===4||j===7?H:244):double||j===0?H:H*.78
     const width=cluster?13:26,q=Math.sign(x)
     let prev
     const n=far?4:14
     for(let i=0;i<=n;i++){
       const u=i/n,curve=sin(u*PI)
       const X=x+(cluster?0:double?2*q*curve:-q*6*u*u)
       const R=width*(kind==='sail'?1-.86*u**1.6:double?.88+curve*.19:1)
       const band=rect(X,z-(cluster?4:8)*u*u,R,cluster?17:35,u*h)
       if(prev){
         sweep(white,prev,band,double?0:2)
         if(!far)for(let k=0;k<4;k++)beam(white,prev[k],band[k],.85)
       }
       if(i&&i%3===0)beam(double?0xf4a775:aqua,band[0],band[1],.74,lights)
       prev=band
     }
     sweep(steel,prev,prev.map(()=>[x,h,z-4]))
     hull(x,z,width,cluster?17:32,h)
   }
   if(cluster||kind==='bridge'){
     const y=cluster?236:116
     box(0x507c91,0,y,cluster?10:0,70,12,18)
     box(aqua,0,y+12,cluster?10:0,70,1.2,18,lights)
     if(!far)for(let k=-14;k<=14;k++)box(white,k*2.4,y,cluster?10:0,.27,12.46,18.52)
     hull(0,cluster?10:0,70,18,13,y)
   }
 }
}

// Curved hip roofs with raised corner ridges, exposed purlins and a
// contrasting fascia. Used at different scales throughout the historic sites.
function roof(w,x,y,z,W,D,h,c,pointed=false){
 const {face,sweep,rect,beam,box,far}=w
 const n=far?1:10,m=far?1:4
 const profile=(v,t,i)=>{
   const a=rect(x,z,W*(1-(pointed?.99:.56)*v),D*(1-.97*v),y)
   const l=a[i],r=a[(i+1)%4]
   return [l[0]+(r[0]-l[0])*t,y+h*(v**1.63+.33*(1-v)**3*(2*t-1)**4),l[2]+(r[2]-l[2])*t]
 }
 for(let i=0;i<4;i++){
   for(let j=0;j<n;j++){
     const a=j/n,b=(j+1)/n
     for(let k=0;k<m;k++){
       const p=k/m,q=(k+1)/m
       face(c,profile(p,a,i),profile(p,b,i),profile(q,b,i),profile(q,a,i))
       if(j===0&&!far)beam(gold,profile(p,a,i),profile(q,a,i),h*.067)
     }
     if(!far){
       const l=profile(0,a,i),r=profile(0,b,i),down=([u,v,f])=>[u,v-h*.122,f]
       face(bronze,down(l),down(r),r,l)
       beam(c,l,r,h*.075)
     }
   }
 }
 box(c,x,y+h-.12,z,W*(pointed?.035:.52),.31,D*.071)
 if(!far)box(0x835038,x,y-.26,z,W*.86,.34,D*.85)
}
function palace(w){
 const {box,hull,beam,drum,rect,sweep,kind,far}=w
 const redwall=0x912f25,limestone=0xeae2d3,ochre=0xc58641
 const fortress=kind==='potala'
 function rooms(x,z,y,W,D,H,tint,n,rows,cap=false){
   const taper=min(.58,W*.05),roofY=y+H
   sweep(tint,rect(x,z,W+taper,D+taper,y),rect(x,z,W,D,roofY))
   const band=tint===redwall?0x552422:0x872b20
   box(band,x,roofY-.51,z,W+.26,.83,D+.26)
   box(0x362929,x,roofY+.29,z,W+.44,.21,D+.45)
   if(cap){
     roof(w,x,roofY+.56,z,W*.94,D*.95,min(2.7,D*.42),gold)
     if(!far)for(const q of [-1,0,1])drum(gold,x+q*W*.19,z,roofY+min(2.7,D*.42)+.48,.23,.03,1.24,6)
   }
   if(far)return
   const pitch=(H-.9)/rows
   for(let i=0;i<4;i++){
     const edge=i%2?D:W,count=i%2?max(2,round(n*D/W)):n
     for(let k=0;k<count;k++)for(let j=0;j<rows;j++){
       const shift=edge*((k+.5)/count-.5)*.91,q=i<2?1:-1
       const offset=(i%2?W:D)*.5+taper*.5*(1-j/rows)
       const u=x+(i%2?q*offset:shift),v=z+(i%2?shift:q*offset)
       const sill=y+pitch*(j+.43),width=edge/count*.56
       const frame=(color,Y,length,height,d=.18)=>box(color,u,Y,v,i%2?d:length,height,i%2?length:d)
       frame(0x2d2022,sill,width,pitch*.47)
       frame(0x412626,sill+pitch*.47,width*1.24,.12,.24)
       if(i!==2)frame(j===rows-1&&k%4===1?light:0xb89362,sill+pitch*.05,width*.08,pitch*.36,.21)
     }
   }
   if(W>12)for(let j=-2;j<=2;j++)box(gold,x+j*W*.167,roofY-.18,z+D*.5+.16,.23,.21,.12)
 }
 if(fortress){
   const r=seedRandom(173)
   // Broken, stepped rock terraces leave a broad approach below the white
   // palace. A darker central mass rises behind both residential wings.
   let last
   for(let i=0;i<6;i++){
     const layer=w.orbit(0,-1,35-i*2.1,i*3.6,far?10:32,0,28-i*1.9)
     for(const p of layer){
       p[0]+=r()*1.6-.8;p[2]+=r()*2.1-1
       if(i)p[1]+=3*r()-1.5
     }
     if(last)sweep([0,0x9b6246,0xb08058,0x855a42,0x85634b,0xac7049][i],last,layer)
     last=layer
   }
   sweep(0x75533f,last,last.map(()=>[0,18,-1]))
   rooms(-.2,-3,13,49,27,13,limestone,23,4)
   rooms(-3,-3,22,32,22,10,limestone,16,4)
   rooms(-4,-1,31,25.2,18.7,12.1,redwall,16,5)
   rooms(-4.8,-.1,41,21.6,14.4,4.5,redwall,12,2)
   rooms(-5.6,1,45.4,8.96,8.4,3.6,ochre,5,1,true)
   rooms(-12.2,-2,45.3,5.7,6,2.7,redwall,3,1,true)
   rooms(2.53,1.1,45.4,5.1,5.2,3.13,redwall,3,1,true)
   rooms(13.7,-2.1,25.4,13.6,15.2,10.8,limestone,7,4)
   rooms(15,-1,36.2,8.9,8,2.61,ochre,5,1,true)
   rooms(-21.4,-3.5,23,8.5,16.3,11.6,limestone,5,4)
   rooms(-20.8,-5,34.5,6.7,9,2.7,redwall,4,1,true)
   for(const q of [-1,1]){
     rooms(q*27,-2,8,9.6,19,13,limestone,4,4)
     rooms(q*29,-4,18,6.1,13,6.1,limestone,3,2)
     rooms(q*22,10,8,10.8,8.3,9.9,limestone,5,3)
     rooms(q*17.6,14.2,5.51,7.3,6.6,6.72,limestone,4,2)
     rooms(q*9,13.4,15,9.2,7.5,6.21,limestone,5,2)
     if(!far){
       // White switchbacks are solid flights with separate parapet rails.
       for(let i=0;i<5;i++){
         const base=i*3.83,f=27.7-i*2.66
         for(let j=0;j<17;j++){
           const t=(j+.5)/17,u=q*(5+13*(i%2?t:1-t))
           box(limestone,u,base,f,.81,t*3.83+.31,2.63)
         }
         for(const k of [0,1])beam(white,[q*5,base+(i%2?1:4.83),f+1.12-k*2.13],[q*18,base+(i%2?4.83:1),f+1.12-k*2.13],.26)
       }
     }
   }
   if(!far){
     rooms(0,13.5,8.8,9.42,8.71,5.34,limestone,5,2)
     // The zigzag ascent is anchored by a small gate and alternating stair
     // landings. Prayer flags bridge the two outer retaining walls.
     rooms(0,26.39,.26,9.5,3.9,4.2,limestone,4,1,true)
     box(ink,0,.29,28.42,2.14,3.6,.26)
     for(const q of [-1,1]){
       for(let i=0;i<4;i++)box(limestone,q*(i%2?5:18),i*3.83+3.54,26.4-i*2.66,1.68,.61,4.92)
       beam(bronze,[q*22,.27,21],[q*22,15,21],.13)
       for(let k=0;k<18;k++){
         const pt=u=>[q*(22+5*u),14.6+6*u-1.68*sin(PI*u),21-8*u]
         const a=pt(k/18),b=pt((k+1)/18)
         const lower=([x,y,z])=>[x,y-.57,z+.16]
         beam(bronze,a,b,.035)
         const c=[0x265aa1,white,0xce3228,0x288f63,gold][k%5]
         w.face(c,a,b,lower(b),lower(a));w.face(c,b,a,lower(a),lower(b))
       }
     }
   }
   hull(0,0,64,45,19);hull(0,-1,47,26,14,19);hull(-4,-1,26,19,19,33)
 }else{
   rooms(0,0,.2,50,45,9,limestone,18,3)
   rooms(0,1,9.3,35,32,5,redwall,14,2)
   for(const q of [-1,1]){
     rooms(q*16,3,13.9,10,15,2.9,ochre,5,1,true)
     rooms(q*14,-13,13.8,12,9,3.1,redwall,6,1,true)
   }
   rooms(0,-3,14.7,19.8,18,3.4,ochre,8,1,true)
   rooms(0,17,9.4,14,8,4.2,redwall,7,1,true)
   if(!far){
     box(ink,0,.2,22.84,9.2,6.3,.86)
     for(let i=-5;i<=5;i++)box(red,i*2.45,.16,26,.47,6,.47)
     box(ochre,0,6.11,24,28,.4,7)
     w.globe(gold,0,21,15.55,1.51,1.42,14,7)
     for(const q of [-1,1])w.globe(gold,q*2.8,21,15.12,1.21,.64,12,7)
   }
   hull(0,0,50,45,13);hull(0,0,35,32,9,13)
 }
}
function temple(w){
 const {drum,globe,beam,box,hull,sweep,kind,far,needle,orbit,lights,H}=w
 if(kind==='heaven'){
   for(let j=0;j<3;j++){
     const R=31-j*4,y=2*j+.2
     drum(marble,0,0,y,R,R,2,48)
     if(!far){
       const ring=orbit(0,0,R-.78,y+2,80)
       ring.forEach(([x,Y,z],i)=>{
         const [a,,b]=ring[(i+1)%80]
         if(i%10===0)return
         box(white,x,Y,z,.28,1.25,.28)
         beam(white,[x,Y+1,z],[a,Y+1,b],.22)
       })
     }
   }
   const blue=0x164d92
   for(let j=0;j<3;j++){
     const R=19-2.2*j,Y=[16,23,30][j],y=j?Y-3.3:6.11
     drum(0x741e16,0,0,y,R-5,R-5,Y-y,36)
     drum(0x167568,0,0,Y-1.11,R-2,R-2,1,36)
     if(!far)for(let k=0;k<28;k++){
       const a=tau*k/28
       if(j===0){
         const u=R-5+.14
         const P=(r,h)=>[u*cos(a-r),h,u*sin(a-r)]
         w.face(0x533727,P(.02,7),P(.19,7),P(.19,14.27),P(.02,14.27))
         for(let i=0;i<5;i++)beam(gold,P(.02,9+i),P(.19,9+i),.077)
         for(let i=0;i<4;i++)beam(0xcd743d,P(.03+i*.05,7),P(.03+i*.05,14.27),.093)
       }
       drum(0xcf3124,(R-4)*cos(a),(R-4)*sin(a),y,.36,.31,Y-y,6)
     }
     const he=j===2?9.1:4.8
     for(let i=0;i<6;i++){
       const rad=t=>R*(1-(j===2?.95:.49)*t)
       drum(blue,0,0,Y+he*(i/6)**1.74,rad(i/6),rad((i+1)/6),he*(((i+1)/6)**1.74-(i/6)**1.74),40,undefined,false)
     }
     drum(gold,0,0,Y-.29,R,R,.23,40,undefined,false)
   }
   if(!far)for(let q=0;q<4;q++){
     const a=q*PI/2
     for(let i=0;i<24;i++){
       const d=34-i*.64
       box(white,d*cos(a),.16,d*sin(a),q%2?5:.77,.254*(i+1),q%2?.77:5)
     }
   }
   globe(gold,0,0,39.71,1.42);needle(40.27,1.89,.62,gold)
   hull(0,0,49,49,6);hull(0,0,27,27,35,6)
 }else if(kind==='gates'){
   for(const q of [-1,1]){
     const z=q*17
     for(const x of [-12,-6,6,12]){
       box(marble,x,.24,z,1.16,9.6,1.68)
       box(steel,x,.24,z,2.3,1.32,2.46)
       hull(x,z,1.53,1.73,9.8)
     }
     for(const k of [-1,0,1]){
       const x=k*9.36,W=k?8.33:14.3,y=k?8.66:12.22
       box(red,x,6.79,z,W-.92,y-6.79,1.23)
       box(0x315976,x,y-1.94,z,W-.5,1.94,1.45)
       if(!far)for(const dir of [-1,1]){
         for(let j=-3;j<=3;j++)box(gold,x+W*j*.123,y-1.46,z+dir*.79,.39,.82,.15)
         box(gold,x,6.82,z+dir*.63,W-.49,.25,.28)
         for(const t of [-1,1])box(0x932222,x+t*W*.38,5.56,z+dir*.61,.33,1.31,.32)
       }
       roof(w,x,y,z,W,5.7,k?1.7:2.63,gold)
     }
     hull(0,z,26,1.3,6.91,6.72)
   }
 }else if(kind==='goose'){
   for(let i=0;i<7;i++){
     const W=28-i*2.39,y=.3+i*8.5
     sweep(0xc49267,w.rect(0,0,W,W,y),w.rect(0,0,W-1.5,W-1.5,y+8))
     for(let j=0;j<3;j++)box(j===0?bronze:0xd5a776,0,y+7.77+.25*j,0,W+j*.51,.27,W+j*.51)
     for(const q of [-1,1]){
       box(ink,0,y+.51,q*W*.478,1.92,4.71,.71)
       box(ink,q*W*.478,y+.51,0,.71,4.71,1.92)
     }
   }
   needle(59.7,4.32,1.8,gold);hull(0,0,22,22)
 }else{
   const bell=kind==='bell',crane=kind==='crane',lei=kind==='lei',wood=kind==='timber'
   const count=bell?3:crane||lei?5:wood?6:2
   const base=bell?8.3:lei?6.2:1.05
   const height=(H-base-(lei?10:2))/count
   if(bell){
     box(0x8f8880,0,.15,0,34,base,34)
     for(const k of [-1,1]){
       box(ink,0,.12,k*17,5.2,6.2,.31)
       box(ink,k*17,.12,0,.31,6.2,5.2)
     }
   }else drum(marble,0,0,.12,20,20,base,lei?8:24)
   for(let j=0;j<count;j++){
     const y=base+j*height,R=(bell?16:lei?18:wood?13:15)-(wood?1.37:1.56)*j
     const n=lei||wood?8:4,h=height*.59
     if(n===8){
       drum(0x87402b,0,0,y,R-4,R-4,h,n)
       drum(bronze,0,0,y-.12,R-1,R-1,.41,n)
       drum(0x3d4b4e,0,0,y+h,R,j===count-1?1:R-8,height-h,n)
     }else{
       box(red,0,y,0,1.39*R,h,1.39*R)
       box(0xdfb576,0,y,0,1.73*R,.39,1.73*R)
       roof(w,0,y+h,0,2*R,2*R,height-h,crane?0xd88432:tile,j===count-1)
     }
     if(!far){
       const l=orbit(0,0,R-2,y,16)
       if(n===8)for(const [x,,z] of l)drum(wood?bronze:red,x,z,y,.21,.21,h,5)
       else for(const q of [-1,1])for(let k=-3;k<=3;k++){
         const x=k*R*.232
         box(ink,x,y+.58,q*R*.7,R*.14,h*.62,.29)
         box(ink,q*R*.7,y+.58,x,.29,h*.62,R*.14)
         box(red,x,y,q*R*.806,.39,h,.39)
         box(red,q*R*.806,y,x,.39,h,.39)
       }
       if(n===8)drum(light,0,0,y+h-.22,R-2,R-2,.18,n,lights,false)
       else box(gold,0,y+h-.36,0,R*1.67,.26,R*1.67)
     }
   }
   needle(lei?H-10:H-2,lei?10:2,lei?1.55:.83,gold)
   hull(0,0,25,25)
 }
}

export function model(target,anchor){
 const w=workshop(target,anchor),k=w.kind
 if(k==='pearl')pearl(w)
 else if(k==='potala'||k==='jokhang')palace(w)
 else if(['gates','heaven','crane','lei','bell','goose','timber','pavilion'].includes(k))temple(w)
 else if(['twist','zun','ping','panda','aperture','jinmao','raffles','canton','sail','bridge'].includes(k))towers(w)
 else specialty(w)
}
export function makeSkylineLandmarks(site,list=cityLandmarks(site)){
 const root=new T.Group()
 root.name=site.name+' · 地标远景'
 const solid=new Stonework()
 for(const a of list)model({solid,far:true,glass:'glass',lights:'lights'},a)
 solid.finish(root,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'天际线',false)
 return root
}
export function landmarkDistrict(site,solid,glass,lights,obstacles){
 const list=cityLandmarks(site)
 for(const a of list)model({solid,glass,lights,obstacles,far:false},a)
 return new Set(list.map(a=>a.x+','+a.z))
}

// Gradually reveal the historic skyline from adjoining streets. Secondary
// business centres and dense residential bands move away from older cores.
export function districtHeight(site,x,z,h){
 const v=cityIndex(site),d=hypot(x,z)
 const scale=[.91,.76,1,.98,.73,.99,.18,1,.46,.74,.58,.55,.68,.63,.69,.21,.42,.26,.51,.28,.25][v]
 const radius=[118,362,207,236,279,190,900,172,460,331,341,486,311,418,429,375,334,453,310,410,500][v]
 const away=min(1,max(0,(d-radius)/297))
 const core=[50,18,78,60,42,62,12,72,17,21,20,15,21,19,15,13,15,14,18,13,13][v]
 const maxH=[264,196,259,285,164,324,23,300,116,170,142,136,162,127,165,35,84,49,93,51,48][v]
 const cap=core+(maxH-core)*away*away*(3-2*away)
 const clear=abs(z)<80&&x<0&&x> -395
 const compressed=min(cap,8+(h-7)*scale)
 return floor(max(10,compressed*(.76+.24*abs(sin(x*.028+z*.035+v*.64)))*(clear?.75:1)))
}

function specialty(w){
 const {box,beam,face,globe,drum,hull,sweep,orbit,rect,kind,far,lights,H,needle}=w
 const teal=0x3b898d
 if(['sofia','dome','bazaar'].includes(kind)){
   const sofia=kind==='sofia',bazaar=kind==='bazaar'
   const brick=sofia?0x984434:0xc9915b,patina=sofia?0x39635b:0x2694a4
   function onion(x,z,y,r){
     const sections=[[0,.8],[.22,.97],[.54,1],[.78,.91],[1.12,.59],[1.46,.19],[1.7,.047]]
     for(let j=1;j<sections.length;j++){
       const [a,u]=sections[j-1],[b,v]=sections[j]
       drum(patina,x,z,y+a*r,r*u,r*v,r*(b-a),24,undefined,false)
       if(!far)for(let k=0;k<16;k++){
         const p=t=>[x+cos(k*PI/8)*r*t[1],y+r*t[0],z+sin(k*PI/8)*r*t[1]]
         beam(0x8d9c68,p(sections[j-1]),p(sections[j]),.11)
       }
     }
     needle(y+1.69*r,r*.28,r*.059,gold,x,z)
     if(sofia)box(gold,x-.01,y+r*1.86,z,.27*r,.14,.15)
   }
   function arches(x,z,y,n,d,R){
     if(far)return
     for(let k=0;k<n;k++){
       const a=k*tau/n,u=R*cos(a),v=R*sin(a)
       drum(ink,x+u,z+v,y,.51,.5,d,6)
       globe(ink,x+u,z+v,y+d,.5,.62,6,4)
     }
   }
   if(sofia){
     for(let i=0;i<2;i++){
       box(brick,0,.21,0,i?17:41,18,i?46:17)
       box(0x763624,0,18,0,i?19:43,1,i?48:19)
       roof(w,0,19,0,i?19:43,i?48:19,6,patina)
     }
     for(const q of [-1,1])for(const a of [-1,1]){
       drum(brick,q*11,11*a,0,3.65,3.65,19,12)
       drum(patina,q*11,11*a,19,4,.29,8,8)
       needle(27,2,.28,gold,q*11,11*a)
     }
     drum(brick,0,0,18,11,11,13,16)
     drum(0xac5a3e,0,0,30,11,12,2,16)
     arches(0,0,24,16,4,10.9)
     onion(0,0,31.4,10.8)
     for(const q of [-1,1]){
       box(ink,0,.18,q*23,4.8,7,.27)
       globe(ink,0,q*23,7,2.41,2.4,12,8)
     }
     hull(0,0,41,17,20);hull(0,0,17,46,21);hull(0,0,22,22,30,21)
   }else if(bazaar){
     drum(brick,0,0,.2,15,13.2,8.3,16)
     drum(brick,0,0,8,11.8,6.17,53,20)
     for(let i=0;i<12;i++){
       const R=11.82-i*.45
       drum(i%2?bronze:patina,0,0,8+4.29*i,R+.3,R+.12,1.22,20)
       drum(gold,0,0,9.07+4.29*i,R+.32,R+.21,.18,20)
     }
     drum(ochreColor,0,0,59,6.2,10,3.6,16)
     drum(brick,0,0,62.4,9.9,9.9,7,16)
     arches(0,0,63,16,4.53,9.7)
     drum(teal,0,0,69,11.6,6,3,16);needle(72,8,1.36,gold)
     for(const q of [-1,1]){
       box(brick,q*23,.25,0,16,9.3,51)
       for(const d of [-1,1])onion(q*23,d*17,9.42,6.73)
       hull(q*23,0,16,51,11)
     }
     hull(0,0,19,19,75)
   }else{
     box(brick,0,.3,0,46,11,40)
     onion(0,0,10.4,12)
     for(const q of [-1,1])for(const a of [-1,1]){
       drum(brick,q*21,a*19,.2,3.4,2.3,20,10);onion(q*21,a*19,20,3.24)
     }
     hull(0,0,46,40,11);hull(0,0,20,20,19,11)
   }
 }else if(kind==='wind'){
   drum(marble,0,0,.16,29,29,.84,32)
   const steps=far?46:288
   for(let i=0;i<steps;i++){
     const point=(j,edge=0)=>{
       const t=j/steps,a=t*tau*7.25,R=5.4+8.3*sin(t*PI*.82)+3.16*t
       return [R*cos(a)+sin(4*t)*3.1,1+26*t+2.21*t*cos(a)+edge,R*sin(a)]
     }
     const a=point(i),b=point(i+1),d=point(i,2.37),e=point(i+1,2.37)
     face(0xde3221,a,d,e,b);face(0xa52218,b,e,d,a)
     beam(0xf33d1d,d,e,.96)
   }
   hull(0,0,27,27,29)
 }else if(['loop','wheel'].includes(kind)){
   const ferris=kind==='wheel'
   const pt=(a,R,h=0)=>ferris?[R*cos(a),35+R*sin(a),h]:[R*cos(a),11+3*cos(2*a)+h,R*sin(a)]
   const count=far?16:48
   for(let j=0;j<count;j++){
     const a=j*tau/count,b=(j+1)*tau/count
     if(ferris){
       for(const q of [-1,1]){
         beam(0xfcf2db,pt(a,28,q*1.7),pt(b,28,q*1.7),.69)
         if(!(j%2))beam(steel,pt(a,28,q*1.7),pt(0,0,q*1.7),.28)
       }
       if(!(j%2)){
         const [x,y,z]=pt(a,28)
         globe(j%4?red:teal,x,z,y-2,2.21,2.31,8,5)
       }
     }else{
       beam(white,pt(a,29),pt(b,29),2.17)
       beam(0xffbb71,pt(a,29,1.4),pt(b,29,1.4),.41,lights)
       if(!(j%4)){
         const [x,y,z]=pt(a,29)
         drum(white,x,z,0,.83,.57,y,8);hull(x,z,1.3,1.3,y)
       }
     }
   }
   if(ferris)for(const q of [-1,1]){
     for(const j of [-1,1])beam(white,[14*j,.16,q*5],[0,35,q*2.41],1.1)
     hull(0,q*5,23,2,36)
   }
 }else if(kind==='sphere'||kind==='garden'||kind==='orchid'){
   if(kind==='sphere'){
     drum(steel,0,0,.18,34,34,H*.19,36)
     globe(0xd39942,0,0,H*.57,H*.399,H*.43,36,22)
     if(!far)for(let i=-7;i<=7;i++){
       const R=sqrt(1-(i/8)**2)*H*.399
       drum(0xf4ca71,0,0,H*(.57+i*.43/8),R+.28,R,.39,36,undefined,false)
     }
     hull(0,0,H*.64,H*.64,H)
   }else if(kind==='garden'){
     for(let i=0;i<5;i++){
       const a=i*PI/2,r=i?13:18,x=i?19*cos(a):0,z=i?19*sin(a):0
       globe(0x62aa9c,x,z,8,r,i?11:22,20,12)
       drum(steel,x,z,0,r,r,8,20)
       hull(x,z,r*1.53,r*1.53,i?18:31)
     }
   }else{
     drum(0x55879b,0,0,0,18,21,H*.44,32)
     for(let k=0;k<15;k++){
       const a=k*tau/15
       const outer=(u,q)=>{
         const angle=a+q*.31*sin(u*PI),r=14+17*u
         return [r*cos(angle),H*(.27+u*(k%2?.59:.72)),r*sin(angle)]
       }
       const n=far?3:8
       for(let i=0;i<n;i++){
         const a=i/n,b=(i+1)/n
         for(const q of [-1,1]){
           const p=[outer(a,0),outer(a,q),outer(b,q),outer(b,0)]
           face(q>0?white:0xf2b7b0,...p);face(0xdaa599,...p.reverse())
         }
       }
     }
     hull(0,0,33,33)
   }
 }else if(kind==='ice'||kind==='snow'){
   const r=seedRandom(286)
   for(let j=-3;j<=3;j++){
     const x=j*8.25,h=H*(1-abs(j)*.17)*(.95+.09*r())
     const layer=(u,a)=>[[x-4.82,u*h,19],[x+4.82,u*h,19],[x+4.82,u*h,-19],[x-4.82,u*h,-19]]
       .map(([v,y,z],i)=>[v+(i%3?3:0)*a,y-(i%3?.15*h*a:0),z*(1-.26*a)])
     sweep(0xb2efff,layer(0,0),layer(1,1),2)
     face(white,...layer(1,1))
     hull(x,0,8.33,34,h)
   }
   if(kind==='snow')for(const q of [-1,1]){
     beam(ink,[q*8,14,17],[q*9,29,34],.25)
     box(red,q*8.66,18,28,4.57,3.81,4.13)
     box(0x285169,q*8.66,19,28,4.63,1.7,4.19)
     beam(ink,[q*9,21.76,28],[q*9,24.2,28],.17)
   }
 }else if(kind==='silo'){
   for(let i=-2;i<=2;i++)for(const q of [-1,1]){
     const x=i*13,z=q*7,h=33-abs(i)*3
     drum(0xd7b68c,x,z,0,6.47,6.47,h,14)
     drum(0xaa452c,x,z,h,6.91,.46,4,14)
     for(let k=1;k<8;k++)drum(steel,x,z,h*k/8,6.63,6.62,.28,14,undefined,false)
   }
   box(marble,0,0,-21,13,46,11);box(red,0,46,-21,14,2,12)
   hull(0,0,64,28,31);hull(0,-21,13,11,46)
 }else if(kind==='terrace'){
   for(let i=0;i<6;i++){
     const x=i%2?2:-2,y=i*8,z=23-i*8,W=57-i*3
     box(bronze,x,y,z,W,7,12)
     roof(w,x,y+7,z,W+4,16,3.26,0x423930)
     if(!far)for(let k=-5;k<=5;k++){
       const t=x+k*W/12
       box(red,t,0,z+5.8,.5,y+7,.5)
       box(light,t,y+2.13,z+6.11,1.56,2.45,.41,lights)
     }
     hull(x,z,W,12,y+8)
   }
 }
}
const ochreColor=0xd9a064
