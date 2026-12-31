import * as T from 'three'
const {max,min,round,sin,cos,PI,abs}=Math
const pad=(n,count=3)=>String(round(n)).padStart(count,'0')
const rad=PI/180
const white='#f7faf9',mint='#60f89f',aqua='#6ddcf7',amber='#ffbb48',pink='#fa73ed',black='#050a0f',grey='#53656f'
const nav=['ARC','ROUTE','CONFIG']
const shared=new WeakMap()
export function civilReadout(d,s,p,pitch=0,roll=0,yaw=0){
 const a=d.aircraft,f=d.foil,w=d.world
 const unit=s.unit??1,scale=[3.6,1.94384449,2.23694][unit]
 const alt=w?.y??d.airReturn?.height??d.runway?.height??(d.alt??0)+53
 const altitude=round(alt*3.28084)
 const bearing=d.civilBearing,leg=d.civilLeg
 return {family:p.family,name:a?.name??p.name,code:a?.code??p.code,passengers:a?.passengers,
   engines:p.engines,prop:p.style==='prop',nav:nav[s.mode||0],unit:['KM/H','KT','MPH'][unit],dim:s.light===false,
   speed:round(abs(d.speed||0)*scale),heading:(round(90+(w?w.a:-yaw)/rad)%360+360)%360,
   agl:round(max(0,alt-(w?.floor??0)-(w?.clearance||0))*3.28084),altitude,
   vr:f?.rotation?round(f.rotation*scale):null,vs:round((d.vertical??0)*196.85/10)*10,
   pitch:(f?.pitch??d.bodyPitch??pitch)/rad,roll:(f?.bank??d.bank??roll)/rad,crew:!!d.crew,
   brake:!!(f?.brake||d.brake>.2),ground:!!(w?.ground||d.grounded),gear:f?.gear??d.gearDown??1,
   warning:f?.warning||'',setting:f?.setting??0,flap:f?.flaps??d.flaps??0,power:f?.spool??d.throttle??0,
   setPower:f?.power??d.throttle??0,hold:f?.altHold==null?null:round(f.altHold*3.28084),
   hasGoal:!!leg?.destination,progress:leg?.progress||0,remain:(leg?.remaining||0)/1852,
   distance:(leg?.flown??abs(d.travel||0))/1852,bearing,eta:leg?.eta}
}
// A single atlas per active renderer. Cached geometry only references this
// material. Changing a variant never leaves old CanvasTextures in the LRU.
export function civilDisplay(materials){
 if(shared.has(materials))return shared.get(materials)
 const el=globalThis.document?.createElement('canvas')
 const draw=el?.getContext('2d')
 const factor=globalThis.matchMedia?.('(pointer: coarse)')?.matches?.625:.9
 if(el){el.width=1600*factor;el.height=800*factor}
 const map=draw?new T.CanvasTexture(el):null
 if(map){
   map.colorSpace=T.SRGBColorSpace
   map.generateMipmaps=false;map.minFilter=T.LinearFilter
 }
 const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false,toneMapped:false})
 const display={material,update:draw?renderer(draw,map,factor):()=>{}}
 shared.set(materials,display)
 return display
}
function renderer(g,tex,factor){
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function line(x,y,X,Y,c=white,w=2){
   g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
 }
 function text(s,x,y,size=22,c=white,limit=384,align='center'){
   g.fillStyle=c;g.textAlign=align;g.textBaseline='middle'
   g.font='bold '+size+'px Menlo,monospace';g.fillText(String(s),x,y,limit)
 }
 const arc=(x,y,r,c,width=2,a=0,b=2*PI)=>{
   g.strokeStyle=c;g.lineWidth=width;g.beginPath();g.arc(x,y,r,a,b);g.stroke()
 }
 const circ=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill()}
 function zone(i,fn){
   g.save();g.translate((i%4)*400,Math.floor(i/4)*320)
   g.beginPath();g.rect(0,0,400,320);g.clip();fn();g.restore()
 }
 function horizon(x,y,r,a,circle){
   g.save();g.translate(x,y);g.beginPath()
   if(circle)g.arc(0,0,r,0,2*PI);else g.rect(-r,-r,r*2,r*2)
   g.clip();g.rotate(-a.roll*rad)
   const offset=a.pitch*r/25
   rect(-2*r,-2*r,4*r,r*2+offset,'#2787ce')
   rect(-2*r,offset,4*r,2*r,'#935734')
   line(-2*r,offset,2*r,offset,white,3)
   for(let i=-35;i<=35;i+=5)if(i){
     const y=offset-i*r/25,w=(i%10?.138:.296)*r
     line(-w,y,w,y,white,2)
     if(i%10===0)text(abs(i),-w-14,y,15)
   }
   g.restore()
   for(const s of [-1,1]){
     line(x+s*r*.732,y,x+s*r*.32,y,black,11)
     line(x+s*r*.732,y,x+s*r*.32,y,'#ffdc5d',5)
     line(x+s*r*.32,y,x+s*r*.32,y+12,'#ffdc5d',4)
   }
   circ(x,y,5,amber)
 }
 function primary(a){
   horizon(195,154,105,a,false)
   for(const side of [-1,1]){
     const x=side<0?49:348,n=side<0?a.speed:a.altitude,step=side<0?10:100
     rect(x-41,48,82,214,'#263945')
     for(let i=-3;i<=3;i++){
       const val=(round(n/step)+i)*step,y=154+(n-val)/step*39
       if(y<55||y>253||val<0)continue
       text(val,x,y,19,white,66);line(x-side*39,y,x-side*31,y)
     }
     rect(x-47,134,94,42,white);rect(x-44,137,88,36,black)
     text(n,x,155,30,mint,87);text(side<0?a.unit:'FT',x,281,18,aqua)
   }
   rect(0,0,400,38,'#13222b')
   text(a.crew?'AP':a.ground?'GND':'MAN',54,21,23,mint)
   text(a.warning||((a.hold!=null)?'ALT '+a.hold:a.ground&&a.vr?'VR '+a.vr:a.vs>200?'CLB':a.vs< -200?'DESC':'F/D'),195,21,20,a.warning?amber:mint,156)
   text(a.vs+'',347,21,20,white,93)
   for(let i=-6;i<=6;i++){
     const v=round(a.heading/5)*5+i*5,x=195+(v-a.heading)*4
     if(x>72&&x<309)line(x,269,x,v%10?275:282,white,2)
   }
   text(pad(a.heading)+'°',195,297,25,white);text(a.agl<2500?'RA '+a.agl:'',257,244,17,white)
 }
 function approach(a){
   const x=200,y=268,dir=a.bearing??a.heading
   text(a.nav,55,25,21,aqua)
   text(pad(a.heading)+'°',x,24,28,mint);text(a.hasGoal?a.remain.toFixed(1)+' NM':'TRK',331,25,18,mint,132)
   if(a.nav==='ROUTE'){
     text(a.name,200,80,34,aqua)
     text(a.hasGoal?'TO '+pad(dir)+'°':'FREE FLIGHT',x,131,26)
     rect(39,164,322,8,grey);rect(39,164,322*min(1,a.progress),8,mint)
     text((a.progress*100).toFixed(1)+'%',200,212,26,mint)
     text('DIST '+a.distance.toFixed(1)+' NM',x,257,24)
     text(a.eta!=null?'ETA +'+Math.ceil(a.eta/60)+' MIN':'',x,294,22,white)
   }else if(a.nav==='CONFIG')status(a,true)
   else{
     for(const r of [76,141,205])arc(x,y,r,r===205?white:grey,2,PI*1.16,PI*1.84)
     for(let i=-12;i<=12;i++){
       const hdg=round(a.heading/5)*5+i*5,v=(hdg-a.heading)*rad
       line(x+205*sin(v),y-205*cos(v),x+193*sin(v),y-193*cos(v))
       if(!(hdg%15))text(pad((hdg+360)%360),x+174*sin(v),y-174*cos(v),19)
     }
     g.save();g.translate(x,y);g.rotate((dir-a.heading)*rad)
     line(0,-193,0,42,a.hasGoal?pink:mint,4);arc(0,-109,9,pink,3);g.restore()
     line(200,236,200,290,amber,5);line(181,269,219,269,amber,5);line(191,287,209,287,amber,4)
     text('GS '+a.speed,63,290,22,mint)
     text('TGT '+pad(dir),334,290,20,a.hasGoal?pink:grey)
   }
 }
 function status(a,compact=false){
   if(!compact)text('FLIGHT CONTROLS',200,27,23,mint)
   text('GEAR',90,78,21);text('FLAPS',293,78,21)
   for(const [x,y] of [[94,115],[66,158],[122,158]]){
     arc(x,y,18,a.gear>.984?mint:a.gear>.015?amber:grey,6)
     if(a.gear>.984)circ(x,y,9,mint)
   }
   rect(226,118,126,8,grey);rect(226,118,126*a.flap,8,mint)
   text(a.flap<.005?'UP':a.flap>.96?'LDG':round(a.flap*100)+'%',286,164,23,mint)
   text(a.brake?'BRAKE ON':a.hold!=null?'ALT HOLD':'MANUAL',200,224,26,a.brake?amber:aqua)
   text(a.code+'    '+(a.passengers==null?'':a.passengers+' PAX'),200,274,22,white)
 }
 function engine(a){
   text(a.prop?'POWER':'THRUST',200,29,23,mint)
   const r=a.engines>2?38:65
   for(let i=0;i<a.engines;i++){
     const x=(i+.5)*392/a.engines+4,y=139,angle=PI*(.89+1.21*a.power)
     arc(x,y,r,grey,5,PI*.89,PI*2.1);arc(x,y,r,mint,6,PI*.89,angle)
     line(x,y,x+r*cos(angle),y+r*sin(angle),white,3)
     text(round(a.power*100)+'%',x,y+26,24,mint)
     text((a.prop?'P':'ENG')+(i+1),x,y+67,20,white)
   }
   text('FLAP '+round(a.flap*100)+'%',94,253,22,white)
   text('GEAR '+(a.gear>.97?'DN':a.gear<.03?'UP':'TRANS'),291,253,22,a.gear>.97?mint:amber)
   text(a.warning||a.name,200,295,21,a.warning?amber:aqua)
 }
 function dials(a,center){
   for(let j=0;j<6;j++){
     const x=68+(j%3)*131,y=j<3?87:232
     circ(x,y,63,'#171e20');arc(x,y,59,'#798389',5);circ(x,y,55,'#081013')
     if(!center&&j===1){horizon(x,y,52,a,true);continue}
     const [name,n,r]=center?[[a.prop?'P1':'THR',round(a.power*100),100],['FLP',round(a.flap*100),100],['PWR',round(a.setPower*100),100],['GEAR',round(a.gear*100),100],['A/P',+a.crew,1],['BRAKE',+a.brake,1]][j]:[[a.unit,a.speed,400],[],['ALT',a.altitude,1000],['BANK',round(a.roll),90],['HDG',a.heading,360],['VSI',a.vs,4000]][j]
     for(let i=0;i<24;i++){
       const v=i*PI/12,l=i%3?44:39
       line(x+50*sin(v),y-50*cos(v),x+l*sin(v),y-l*cos(v),white,2)
     }
     text(name,x,y-22,14);text(n,x,y+26,14,mint)
     const ang=n/r*2*PI
     line(x-sin(ang)*10,y+cos(ang)*10,x+sin(ang)*43,y-cos(ang)*43,white,3)
     circ(x,y,5,grey)
   }
 }
 function route(a){
   text('ACT  RTE      1/1',200,28,23,white)
   text(a.name,200,77,30,mint)
   const rows=[['DEST',a.hasGoal?pad(a.bearing??0)+'°   '+a.remain.toFixed(1)+'NM':'- - - -'],['ACT HDG',pad(a.heading)+'°'],['PAX',a.passengers??'-'],['VR',a.vr?a.vr+' '+a.unit:'-']]
   rows.forEach(([k,v],i)=>{
     text(k,17,126+i*52,22,aqua,155,'left')
     text(v,383,126+i*52,23,white,225,'right')
   })
 }
 function readouts(a){
   for(const [i,label,val] of [[0,a.unit,a.speed],[1,'HDG',pad(a.heading)],[2,'ALT',a.hold??a.altitude],[3,'V/S',a.vs]]){
     const x=i*225+110
     text(label,x,668,28,white);rect(x-102,695,204,80,'#100f0e')
     text(val,x,736,62,a.hold!=null&&i===2?mint:'#ffcb79',185)
   }
   text(a.code,1120,705,69,white,365)
   text(a.crew?'AP ENGAGED':a.ground?'ON GROUND':'MANUAL',1120,763,29,aqua)
   const value=round(a.setPower*100)
   rect(1330,669,261,113,'#0e1115');text('PWR '+value+'%',1460,714,37,mint)
   rect(1350,752,220,10,grey);rect(1350,752,value*2.2,10,mint)
 }
 let last,identity
 return (d,s,p,pitch,roll,yaw)=>{
   const a=civilReadout(d,s,p,pitch,roll,yaw)
   const stamp=[a.code,Math.floor(d.t*15),a.nav,a.unit,a.dim,a.gear>.5,a.setting,a.hold,a.brake,!!d.crew].join('/')
   if(d===identity&&stamp===last)return
   identity=d;last=stamp
   g.setTransform(factor,0,0,factor,0,0)
   rect(0,0,1600,800,black)
   zone(0,()=>primary(a));zone(1,()=>approach(a));zone(2,()=>engine(a));zone(3,()=>status(a))
   zone(4,()=>route(a));zone(5,()=>dials(a,false));zone(6,()=>dials(a,true))
   readouts(a)
   tex.needsUpdate=true;return a
 }
}
