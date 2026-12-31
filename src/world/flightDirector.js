// Guidance only. The game pilot keeps control of the stick, thrust, yaw,
// gear and brakes. Crossing the airport marker doesn't complete a service.
const {abs,atan2,cos,hypot,max,round}=Math
const azimuth=(dx,dz)=>round(atan2(dz,dx)*180/Math.PI+450)%360
export function captainPhase(run,high){
 const {d,plan}=run,w=d.world,port=plan.to,f=d.foil
 const [x,z]=high.local(d.serviceGoal)
 const dx=x-w.x,dz=z-w.z,dist=hypot(dx,dz)
 const home=port.id==='island',width=home?24:30
 const onStrip=abs(dz)<width&&dx<(home?650:1550)&&dx>-(home?1500:1550)
 const height=w.y-port.level-w.clearance-.09
 const vr=round(f.rotation*1.94384)
 if(!w.ground){
   run.landOK=false
   run.airborne=true
 }else if(!run.previousGround){
   run.landOK=onStrip&&run.airborne&&f.gear>.85
 }
 run.previousGround=w.ground
 d.unloading=!!(run.landOK&&w.ground&&onStrip&&abs(d.speed)<1)
 if(w.ground){
   if(d.unloading)return '抵达'
   if(run.landOK)return onStrip?'按住 ↓ 刹停':'滑回跑道'
   if(run.airborne)return '着陆未通过 · 复飞'
   return d.speed>=f.rotation?'抬轮 ↑':'起飞 ↑ · Vr '+vr+' kt'
 }
 // Vectors first lead to an approach fix, not directly to the middle of
 // the runway. Select the closer end once per attempt to avoid oscillation.
 if(dist>18500)run.end=0
 if(dist>20000)return '航向 '+azimuth(dx,dz)+'° · '+(d.vertical>1?'爬升':d.vertical< -1?'下降':'平飞')
 if(!run.end)run.end=abs(dx)>1700&&dx<0?-1:1
 const side=run.end
 const touchdown=side>0?(home?385:920):920
 const along=side*dx
 const glide=round(max(0,along-touchdown)*.055)
 const deviation=round(height-glide)
 const lined=abs(dz)<max(85,along*.19)&&along>0&&cos(w.a)*side>.5
 if(lined&&along<7300){
   const bearing=azimuth(side*max(350,along-touchdown),dz)
   if(along<touchdown+440&&height<19)return '拉平 · '+(side>0?'090':'270')+'°'
   return (f.gear<.8&&along<3200?'放轮 · ':'进近 ')+bearing+'° · '+(deviation>18?'高 ':deviation< -18?'低 ':'偏差 ')+abs(deviation)+' m'
 }
 // Target intersection height at 5.5% (220 m over field elevation).
 const approach=along>touchdown+3150&&abs(dz)<2300&&cos(w.a)*side>.25
 const fix=approach?touchdown:touchdown+4000
 return '进场 '+azimuth(dx-side*fix,dz)+'° · '+round(port.level+(approach?glide:220))+' m'
}
