// Capsule display in the existing 1200 x 392 instrument drawing space.
// The two side strips stay in place while the pilot cycles the centre screen.
const white='#ecfffc',cyan='#71eeff',mint='#74ffc4',dim='#a9c8d5'
const amber='#ffc56b',red='#ff8163',ink='#05121a',rule='#385363'
const deg=180/Math.PI
const phases={deorbit:'离轨调姿',burn:'离轨制动',coast:'惯性滑行',entry:'进入大气',heat:'再入热流',
  decel:'气动减速',fall:'自由下降',drogue:'减速伞',main:'主伞下降',cushion:'着陆反推',crashed:'回收失败'}
const valid=Number.isFinite
function fmt(v,n=0){
 if(!valid(v))return '—'
 const s=v.toFixed(n)
 return Number(s)===0?Math.abs(v).toFixed(n):s
}
function distance(v){
 return Math.abs(v)>=10000?fmt(v/1000,2)+' km':fmt(v,Math.abs(v)<100?1:0)+' m'
}
function status(r){
 if(r.phase==='crashed')return r.failure||phases.crashed
 if(r.phase==='landed')return r.id==='rocket'?'安全着陆':'海面溅落'
 if(r.entryWarning)return r.entryWarning
 if(r.moduleCut!=null&&r.elapsed-r.moduleCut<4)return '返回舱分离'
 return phases[r.phase]||'返回舱'
}
export function returnButtons(r,action){
 const idle=(r.mainAge>=0||!r.entered&&(r.moduleCut!=null||r.fuel<=0))&&r.phase!=='landed'&&r.phase!=='crashed'
 return [['背光','light'],['暂停','pause'],['切页','mode'],idle?['单位','unit']:[action,'skill'],['外景','outside']]
}

export function returnPanel(g,{rect,line,type,arc}){
 const number=(text,x,y,size,color=white,width=285)=>{
   g.font='bold '+size+'px Menlo,Consolas,monospace'
   g.textAlign='center';g.textBaseline='middle';g.fillStyle=color
   g.fillText(text,x,y,width)
 }
 const value=(x,y,label,text,color=white)=>{
   type(label,x,y,34,dim,600,266)
   number(text,x,y+64,67,color,268)
 }
 function ball(pitch,bank){
   g.save()
   g.translate(600,223)
   g.beginPath();g.arc(0,0,65,0,2*Math.PI);g.clip()
   // The capsule can turn base-first. Project the vertical instead of
   // clamping a 170° nose attitude to the top stop of an aircraft ladder.
   const y=64*Math.sin(pitch)
   g.rotate(-bank)
   if(Math.cos(pitch)<0)g.scale(1,-1)
   rect(-80,-80,160,160,'#83472a')
   rect(-80,-80,160,80+y,'#216e9a')
   line(-70,y,70,y,white,4)
   for(const dy of [-44,-22,22,44]){
     const w=Math.abs(dy)===22?14:24
     line(-w,y+dy,w,y+dy,'#c4e2e7',2)
   }
   g.restore()
   arc(600,223,65,0,2*Math.PI,'#94b6c2',4)
   line(554,223,582,223,amber,7);line(618,223,646,223,amber,7)
   line(582,223,600,233,amber,6);line(600,233,618,223,amber,6)
 }
 function nav(r){
   const locked=!!r.recoverySite&&valid(r.siteRange)
   const track=valid(r.groundHeading)&&r.airHorizontal>.05?Math.round(450-r.groundHeading*deg)%360+'°':'—'
   type('地面航迹',439,102,32,dim,600,196)
   number(track,439,159,48,white,184)
   type(locked?'距着陆点':'近地点高度',709,102,32,dim,600,287)
   number(distance(locked?r.siteRange:r.periapsis),709,159,47,cyan,310)
   line(338,202,862,202,rule,3)
   const pos=(v,a,b)=>valid(v)?fmt(Math.abs(v*deg),3)+'°'+(v>=0?a:b):'—'
   number(pos(r.latitude,'N','S'),459,252,42,white,228)
   number(pos(r.longitude,'E','W'),735,252,42,white,256)
 }
 function inertial(r){
   // Acceleration components are local east/up/north from spacePhysics.
   // The live load is the magnitude of non-gravitational acceleration in G.
   const values=[['东',r.ax],['上',r.ay],['北',r.az]]
   type('加速度   m/s²',600,91,31,dim)
   for(let i=0;i<3;i++){
     const [axis,a]=values[i],y=144+i*56
     type(axis,365,y,34,dim)
     rect(411,y-6,249,12,rule,2)
     const dx=valid(a)?124*Math.tanh(a/19.62):0
     rect(535+Math.min(dx,0),y-8,Math.abs(dx),16,dx<0?amber:mint,2)
     line(535,y-16,535,y+16,white,3)
     number(fmt(a,2),766,y,42,white,192)
   }
 }
 function guidance(r){
   const pitch=r.pitch,bank=r.bank
   type('高度',395,112,38,dim)
   number(distance(r.height),675,111,65,white,381)
   if(valid(pitch)&&valid(bank))ball(pitch,bank)
   type('俯仰',428,194,34,dim)
   number(fmt(pitch*deg)+'°',428,251,49,white,184)
   type('滚转',773,194,34,dim)
   number(fmt(bank*deg)+'°',773,251,49,white,183)
 }
 return function draw(r,s){
   const mode=s.mode||0,unit=s.unit||0
   const danger=!!r.entryWarning||r.phase==='crashed'
   const touch=r.contactAge>=0
   const phase=status(r)
   rect(0,0,1200,392,'#02070c')
   rect(6,6,305,291,ink,7);rect(318,6,564,291,ink,7);rect(889,6,305,291,ink,7)
   line(22,152,294,152,rule,3);line(905,152,1178,152,rule,3)
   const horizontal=r.airHorizontal*[3.6,1.943844,2.236936][unit]
   value(158,38,'地速   '+['km/h','kt','mph'][unit],fmt(horizontal,horizontal<100?1:0),cyan)
   const sink=touch?r.touchSink:Math.abs(r.vy)
   value(158,184,(touch?'接地':r.vy>0?'上升':'下沉')+'   m/s',fmt(sink,sink<100?2:1),amber)
   value(1042,38,'过载   G',fmt(r.load,2),r.load>8?red:mint)
   if(touch){
     value(1042,184,'接地平速  m/s',fmt(r.touchSpeed,2),white)
   }else if(!r.entered&&r.moduleCut==null){
     value(1042,184,'油门   %',fmt(r.throttle*100),amber)
   }else if(r.landingBurn>0){
     value(1042,184,'反推   %',fmt(r.landingBurn*100),amber)
   }else if(r.mainAge>=0||r.drogueAge>=0){
     const main=r.mainAge>=0
     value(1042,184,(main?'主伞':'减速伞')+'   %',fmt(100*(main?r.main:r.drogue)),mint)
   }else{
     value(1042,184,'热流   kW/m²',fmt(r.heatFlux/1000),r.heatFlux>3.2e6?red:r.thermal>.2?amber:cyan)
   }
   rect(321,7,558,56,danger?'#6d261e':'#123241',5)
   if(danger)type(phase,600,36,36,white,700,540)
   else{
     type(r.manual?'手动':'自动',400,36,32,r.manual?amber:mint,700,121)
     type(phase,604,36,38,touch?mint:white,700,280)
     // Approximate link attenuation, not an RF model. The onboard
     // instruments remain available throughout the hot portion of entry.
     if(r.entered&&r.thermal>.08&&r.airSpeed>2600)type('黑障',806,36,33,amber,700,112)
     else for(let i=0;i<3;i++)rect(761+i*34,29,25,12,mode===i?cyan:'#48727f',2)
   }
   if(mode===1)nav(r)
   else if(mode===2)inertial(r)
   else guidance(r)
 }
}
