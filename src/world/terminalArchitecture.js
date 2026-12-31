import * as T from 'three'
import {Stonework} from './settlements.js'
import {airport,schedule} from './airlinePlan.js'

const {cos,abs,min,max,PI}=Math
const aluminum=0xdce6ea,shadow=0x203747,brass=0xcf995f,slate=0x5c7683,steel=0xa3b4bc,glass=0x417289
const both=[-1,1]
// Define structure, finishes and the check-in colour together. The local
// roof module also controls the position and width of its daylight bays.
export function terminalDesign(a){
 const id=a.airportId||'island',port=airport(id)
 const k=Array.from(id).reduce((n,ch)=>n+ch.charCodeAt(0),0)
 const style=id==='island'?(a.s>0?0:1):['beijing','chengdu','xian','lhacity'].includes(id)?2:['shanghai','shenzhen','guangzhou'].includes(id)?3:k%4
 const [color,trim,wood,seat,pitch,drop]=[
   [0x154368,0x5acab9,0xc28a58,0x0f536b,12.8,2.15],
   [0x214f54,0xffb454,0x8a9c9f,0x31685f,11.3,1.28],
   [0x693945,0xdfa949,0xac6038,0x7c4b41,12.3,1.84],
   [0x243957,0x53b5e7,0x95a8b3,0x3e5684,13.2,2.47]
 ][style]
 const name=port?.name||'海风机场',iata=port?.iata||'HFW'
 return {id,name,iata,style,color,trim,wood,seat,pitch,drop,number:a.s===-1?'T2':'T1',seed:k}
}

// A single contiguous shell. Each rib joins its Y-column, suspended
// services and clerestory. It never uses flat boxes in place of the vault.
export function terminalRoof({W,H,D,m,glow,block,lane,design,board,root}){
 const {pitch,wood,color,trim,drop,style}=design
 const height=x=>{
   const wave=(1-cos((x-lane)*PI/pitch))*.5
   return H-.29-drop*(style===2?Math.sqrt(wave):style===1?wave*wave:wave)
 }
 const bay=pitch/27
 const chord=(x,y,d)=>[x,height(x)+y,d]
 const beam=(x,y,z)=>[x,height(x)+y,z]
 for(let n=-Math.ceil((W+lane)/bay);n<(W-lane)/bay;n++){
   const x=max(-W,lane+n*bay),v=min(W,lane+(n+1)*bay)
   if(x>=v)continue
   const mid=(v+x)/2,lit=abs(cos((mid-lane)*PI/(2*pitch)))>.969
   const fill=lit?glow:m
   const tone=lit?0xb8dae5:wood
   fill.face(tone,chord(x,0,-D),chord(v,0,-D),chord(v,0,D),chord(x,0,D),0,lit?.86:.79+.12*cos(n*17))
   const seam=lit?aluminum:0x593f32
   m.face(seam,chord(x,0,-D),chord(x,-.119,-D),chord(x,-.119,D),chord(x,0,D))
   m.face(lit?slate:wood,chord(x,-.12,-D),chord(x+.086,-.12,-D),chord(x+.086,-.12,D),chord(x,-.12,D))
   if(n%9===0)glow.box(0xffecd4,x,height(x)-.147,0,.062,.036,D*2)
   for(const t of both){
     const z=t*(D-.24)
     m.face(slate,beam(x,-.2,z),beam(v,-.2,z),[v,H,z],[x,H,z])
   }
 }
 const trusses=[-D+.79,1.25,D-.79]
 for(const v of trusses){
   for(let i=-Math.ceil((W+lane)/1.6);i<(W-lane)/1.6;i++){
     const x=max(-W,lane+i*1.6),u=min(W,lane+(i+1)*1.6)
     if(x>=u)continue
     for(const r of [-.71,-.17])m.rod(aluminum,beam(x,r,v),beam(u,r,v),.1,.1,6,false)
     m.rod(steel,beam(x,-.71,v),beam(u,-.17,v),.034,.034,5,false)
     m.rod(steel,beam(x,-.17,v),beam(u,-.71,v),.034,.034,5,false)
   }
   for(const side of both)for(let t=1;t<9;t+=2){
     const x=lane+side*t*pitch
     if(abs(x)>W-.6)continue
     const h=height(x)-.8
     m.column(aluminum,x,0,v,h,.297,.209,10)
     m.column(slate,x,0,v,1.22,.318,.311,10)
     m.column(trim,x,1.22,v,.063,.318,.317,10)
     for(const sign of both){
       const q=x+sign*3.3
       m.rod(aluminum,[x,h*.605,v],beam(q,-.68,v),.239,.142,8,false)
       m.rod(steel,[x,h*.62,v+.17],beam(q,-.72,v+.128),.031,.031,5,false)
     }
     block(x,h/2,v,.63,h,.63)
   }
 }
 for(const v of [-D*.61,-D*.24,D*.41,D*.79])for(let n=-3;n<=3;n++){
   const x=lane+n*2*pitch
   if(abs(x)+1.9>=W)continue
   for(let i=-3;i<=3;i++)m.box(aluminum,x+i*.59,height(x)-.24,v,.6,.18,.111)
 }
 for(const s of both){
   const x=s*(W-.12)
   m.box(slate,x,1.84,0,.24,3.68,D*2)
   for(let i=-D+.5;i<D;i+=.49)m.box(wood,x-.155*s,3.45,i,.076,6.9,.336)
   glow.box(0xf8c887,x-.214*s,2.88,0,.033,.056,2*D)
 }
 // Passenger entrance and return signage on the curb-facing wall.
 const z=D-.29
 for(const s of both){
   const width=W-3.7-s*lane
   m.box(color,lane+s*(width/2+3.7),1.63,z,width,3.26,.206)
   for(let x=4;x<width+3.67;x+=2.34){
     m.box(glass,lane+s*x,4.89,z,2.31,3.1,.15)
     m.box(aluminum,lane+s*(x+.99),4.89,z-.15,.07,3.12,.215)
   }
   m.box(shadow,lane+s*1.75,1.73,z-.083,3.55,3.46,.25)
   for(const d of [1,2.75]){
     m.box(glass,lane+s*d,1.72,z-.22,1.59,3.22,.051)
     m.box(aluminum,lane+s*d,1.3,z-.25,1.6,.07,.021)
   }
   m.box(brass,lane+s*.31,1.15,z-.33,.078,.71,.079)
   m.box(aluminum,lane+s*3.64,1.94,z-.18,.217,3.88,.37)
 }
 m.box(shadow,lane,3.72,z,7.46,1.17,.73)
 board(root,lane,3.72,z-.375,7.34,1.06,'到达出口   ↑','ARRIVALS     /     GROUND TRANSPORT','#8cfbe7','#0a3045',[],0,true)
}

export function terminalFloor({W,D,lane,design,canvas,painted,root,solids,rand}){
 const geom=new Stonework(),w=2048,h=1024,c=canvas(w,h)
 geom.floor(0xffffff,0,.003,0,W*2,D*2)
 if(c){
   // Aggregate overlaid with granite joints, compass inlays and long
   // streaks of daylight projected from the roof's repeating bays.
   const img=c.createImageData(w,h),p=img.data
   for(let j=0;j<p.length;j+=4){
     const v=148+(rand()-.5)*14+(rand()>.985?38:0)
     p[j]=v;p[j+1]=v+4;p[j+2]=v+6;p[j+3]=255
   }
   c.putImageData(img,0,0)
   c.translate(w/2,h/2);c.scale(w/(2*W),h/(2*D))
   const tile=1.52
   for(let z=-D;z<D;z+=tile)for(let x=-W;x<W;x+=tile){
     c.fillStyle=rand()>.51?'#efe5cb12':'#1e385412';c.fillRect(x,z,tile,tile)
     c.fillStyle='#4653686b';c.fillRect(x,z,.022,tile);c.fillRect(x,z,tile,.021)
   }
   const pool=(x,z,w,d,a,b)=>{
     c.save();c.translate(x,z);c.scale(w,d)
     const g=c.createRadialGradient(0,0,0,0,0,1)
     g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(-1,-1,2,2)
     c.restore()
   }
   c.fillStyle='#d5dee743';c.fillRect(lane-3.12,-D,6.24,D*2)
   for(const s of both)for(const dx of [1.21,2.98,3.11]){
     c.fillStyle=dx===1.21?'#fff7cc':'#485b67'
     c.fillRect(lane+dx*s,-D,.046,D*2)
   }
   for(let k=-3;k<=3;k++){
     const x=lane+design.pitch*2*k
     if(abs(x)>W)continue
     pool(x,0,7,D*1.91,'#cdefff80','#8897ea00')
     c.save();c.transform(1,-.08,.18,1,x+.91,0)
     for(let d=-D-3;d<D+5;d+=3.87){
       c.fillStyle='#ffefc93a';c.fillRect(-1.68,d,3.36,3.68)
       c.fillStyle='#ffe6ab3e';c.fillRect(-1.68,d,.136,3.68)
     }
     c.restore()
   }
   for(let x=-W;x<W;x+=3.8){
     pool(x,-D,4.02,13.44,'#c3eaff98','#ffe4ea00')
     c.save();c.transform(1,0,.36,1,x,-D)
     const g=c.createLinearGradient(0,0,0,10)
     g.addColorStop(0,'#ffe6baca');g.addColorStop(1,'#ffe6ba00')
     c.fillStyle=g;c.fillRect(0,0,3.57,10)
     c.restore()
   }
   for(const [x,y,z,l,h,d] of solids){
     if(y-h*.5>.16||y<.001)continue
     pool(x,z,l*.87+.45,d*.94+.41,'#112433a6','#00112900')
     pool(x+.14,z+.073,l*.63+.11,d*.72+.12,'#131e2bc2','#00112500')
   }
 }
 return painted(root,geom,c,'Terminal · inlaid terrazzo')
}

export function departurePanel({design,root,canvas,painted,x,z,offset}){
 const geo=new Stonework(),c=canvas(1024,450)
 geo.front(0xffffff,x,4.13,z,8.7,3.78)
 if(c){
   const rows=schedule(design.id).slice(offset,offset+7)
   c.fillStyle='#081a2b';c.fillRect(0,0,1024,450)
   c.font='bold 34px system-ui';c.fillStyle='#ffcb73'
   c.fillText(design.iata+'   /   '+design.name+'   ·   国内出发',30,46)
   c.fillStyle='#a8cfdf';c.textAlign='right';c.fillText('DEPARTURES',993,46)
   c.textAlign='left';c.font='bold 31px system-ui'
   rows.forEach((r,i)=>{
     const y=69+i*53
     c.fillStyle=i%2?'#15334b':'#102940';c.fillRect(9,y,1006,51)
     for(const [v,u,tone] of [[r.departure,32,'#ffd482'],[r.code,210,'#ffffff'],[r.destination,435,'#fdfdfe'],[r.gate,824,'#9de5ff']]){
       c.fillStyle=tone;c.fillText(v,u,y+36,350)
     }
   })
 }
 return painted(root,geo,c,'Terminal · departures schedule')
}
