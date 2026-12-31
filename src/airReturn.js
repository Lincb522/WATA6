// Assisted recovery in metres. The island has a ridge on the western final,
// so its approach is over water onto 27. The alpine strip faces east (09).
import {contact,parked,airProfile} from './airLandings.js'
import {clearMotor,physicalProfile} from './dynamics.js'

const {PI,sin,cos,abs,min,max,atan,atan2,sqrt,hypot,exp}=Math
const tau=2*PI
const clamp=(x,l=0,h=1)=>min(h,max(l,x))
const arc=a=>atan2(sin(a),cos(a))
const positive=a=>((a%tau)+tau)%tau
const ramp=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(x,y,u)=>x+(y-x)*u
const vertical=new Set(['f35','heli','rescue','tiltrotor','blimp','balloon'])
const jets=new Set(['jet','j35','f35','canard','flyingwing'])
const heavy=new Set(['cargojet','airliner'])
const finalPhases=new Set(['approach','flare','hover','sink'])
const g=9.81,glide=Math.tan(PI/60)
const localX=x=>((x+640)%1280+1280)%1280-640
function phase(p,name){
 if(p.phase!==name){p.phase=name;p.clock=0}
}
function point(seg,along){
 const {x,z,a,k}=seg,u=a+k*along
 if(!k)return {x:x+cos(a)*along,z:z+sin(a)*along,a}
 return {x:x+(sin(u)-sin(a))/k,z:z+(cos(a)-cos(u))/k,a:u}
}
// Two tangential arcs joined by a straight. Choose the shortest feasible
// candidate, including internal tangents for turns in opposite directions.
function circuit(start,end,r){
 let best
 for(const u of [-1,1])for(const v of [-1,1]){
   const dx=end.x-start.x+r*(u*sin(start.a)-v*sin(end.a))
   const dz=end.z-start.z+r*(v*cos(end.a)-u*cos(start.a))
   const normal=(u-v)*r,len=hypot(dx,dz)
   if(len<abs(normal)+1e-5)continue
   const heading=atan2(dz,dx)+Math.asin(normal/len)
   const first=positive(u*(heading-start.a))*r,last=positive(v*(end.a-heading))*r
   const line=sqrt(max(0,len*len-normal*normal)),total=first+last+line
   if(!best||best.total>total)best={first,last,line,u,v,total}
 }
 return best||{first:tau*r,last:0,line:0,u:1,v:1,total:tau*r}
}
function sample(p,distance){
 const seg=p.path.find(k=>distance<k.end)||p.path.at(-1)
 return {...point(seg,clamp(distance-seg.start,0,seg.length)),segment:seg}
}
function plan(p,cruise,ground){
 const r=clamp(cruise*cruise/(g*.76),p.soft?20:p.hover?36:62,p.island?245:120)
 let cursor={x:p.x,z:p.z,a:p.heading}
 const path=[]
 let length=0
 function add(label,k,span){
   if(span<1e-6)return
   const seg={...cursor,k,label,length:span,start:length,end:length+span}
   path.push(seg);length+=span;cursor=point(seg,span)
 }
 // No tight pattern turns at transonic speed. Bleed energy on a long
 // straight and select the local strip in the repeated mountain scenery.
 if(!p.island&&p.entrySpeed>cruise*1.35){
   const span=(p.entrySpeed**2-cruise**2)/(2*p.speedBrake)
   add('slow',-arc(p.heading)/span,span)
   p.touch=110+1280*Math.round(cursor.x/1280)
   p.entrySpeed=0
 }
 const gate={x:p.touch-p.dir*p.final,z:p.line,a:p.dir>0?0:PI}
 if(p.phase==='missed')add('missed',0,max(130,cruise*8.4))
 const {first,last,line,u,v,total}=circuit(cursor,gate,r)
 // If too high to intercept the approach, shed energy with complete
 // descending turns instead of cutting the aircraft down to the glideslope.
 const target=p.final*p.slope+(p.hover?6:0)
 const gradient=p.soft?.194:p.hover?.204:p.glider?.095:.165
 const turns=max(0,Math.ceil(((p.height-target)/gradient-total-length)/(tau*r)))
 if(turns)add('descent',u/r,turns*tau*r)
 add('pattern',u/r,first)
 add('return',0,line)
 add('align',v/r,last)
 if(!path.length)add('pattern',u/r,tau*r)
 p.length=length;p.path=path;p.distance=0;p.inner=r;p.gate=target
 p.remaining=length+p.final
 // Sample the terrain corridor once, with a backwards pass to begin each
 // climb in time. The last leg intercepts a stable glide slope over water.
 const n=Math.ceil(length/15),step=length/n,profile=new Float64Array(n+1)
 for(let i=n;i>=0;i--){
   const here=sample(p,i*step),left=length-i*step
   const terrain=p.island?max(0,ground?.(here.x,here.z)||0):0
   const margin=i===n?0:min(69,left*.27)
   const groundPath=terrain+margin
   const arrival=target+left*gradient
   const hold=max(p.height,p.island?98:55)
   profile[i]=max(groundPath,min(hold,arrival),i<n?profile[i+1]-step*.32:0)
 }
 for(let i=1;i<=n;i++)profile[i]=max(profile[i],profile[i-1]-step*.255)
 p.profile=profile;p.sampleStep=step
}
function profileHeight(p,distance){
 const f=clamp(distance/p.sampleStep,0,p.profile.length-1),i=Math.floor(f)
 return mix(p.profile[i],p.profile[min(i+1,p.profile.length-1)],f-i)
}
function abandon(d){
 const p=d.airReturn
 if(!d.world&&(abs(arc(p.heading))>.055||abs(p.z)>22||p.height<31)){
   // The mountain free-flight corridor only accepts an easterly heading.
   // Bank back onto that heading first, preserving the current position.
   phase(p,'join');p.rate=1;p.fast=false
   return '退出返航 · 改平并接回自由航线'
 }
 if(d.world)d.drift=0
 d.airReturn=null;d.trim=1;d.targetAlt=undefined
 clearMotor(d)
 return '已交还操纵'
}
export function beginAirReturn(d){
 if(!d||d.region!=='alps'||d.deck||d.world?.foot||d.runway||d.challenge)return '当前航段不可返航'
 if(d.airReturn){
   const p=d.airReturn
   if(p.phase==='rollout')return airReturnCommand(d)
   if(finalPhases.has(p.phase))return miss(d)
   return abandon(d)
 }
 const w=d.world,island=!!w
 if(w?.ground)return '已经接地 · 按住刹车停稳'
 const hover=vertical.has(d.id),soft=d.id==='blimp'||d.id==='balloon'
 const heading=w?w.a:atan2(d.drift||0,max(1,d.speed))*.56
 const height=w?max(.01,w.y-(w.clearance||1.3)-.09):max(.01,53+d.alt)
 const x=w?w.x:localX(d.start+d.travel),z=w?w.z:d.lane
 d.touchdown=null
 const p=d.airReturn={
   approachProfile:airProfile(d),
   x,z,height,heading,phase:'return',clock:0,gear:w?1-ramp((w.y-8)/35):0,
   pitch:d.physics?.pitch||0,bank:d.bank||0,island,dir:island?-1:1,
   line:island?-1040:0,runway:island?'27':'09',touch:island?1120:110,
   final:island?hover?655:1090:hover?186:574,slope:hover?(soft?.119:.096):glide,
   hover,soft,fan:d.id==='f35',glider:d.id==='glider'||d.id==='solar',
   jet:jets.has(d.id),heavy:heavy.has(d.id),side:0,bias:0,elapsed:0,misses:0,rate:1,fast:false
 }
 p.remaining=hypot(p.touch-x,p.line-z)
 p.entrySpeed=d.speed;p.speedBrake=max(3,d.p.braking*.62)
 d.burner=0;d.vtol=d.vtol||0;d.brake=0;d.watch=false;d.targetAlt=undefined;d.trim=1;d.hold=false
 d.trigger=-20;d.action=d.boost=0;d.pulse=1
 if(w){w.intro=0;w.started=true}
 clearMotor(d)
 d.physics={mass:physicalProfile(d.id)[0],ax:0,ay:0,az:0,vx:d.speed,vy:d.vertical||0,vz:d.drift||0,
   impact:0,contacts:0,compression:[0,0,0,0],impulse:0,load:1,roll:d.bank||0,pitch:p.pitch,heave:height}
 return (island?'海风机场':'云岭机场')+' · '+p.runway+' 跑道返航引导'
}
function miss(d){
 const p=d.airReturn
 phase(p,'missed')
 p.path=null;p.bias=p.side=0;p.misses++;p.fast=false
 return '复飞 · 收轮爬升后重新进近'
}
export function airReturnCommand(d){
 const p=d.airReturn
 if(!p)return
 if(p.phase==='rollout'){p.hardBrake=true;return '接地 · 加强制动'}
 if(finalPhases.has(p.phase))return miss(d)
 if(p.phase==='join')return '正在接回自由航线'
 p.fast=!p.fast
 return p.fast?'返航加速 · 末段自动恢复正常时间':'恢复正常时间'
}
export function airReturnInfo(d){
 const p=d.airReturn
 if(!p)return
 const h=Math.round(p.height)+' m',dist=p.remaining||0
 const range=dist>=1000?(dist/1000).toFixed(1)+' km':Math.round(dist)+' m'
 const gear=p.gear>=.995?'三绿':p.gear>.05?'放轮中':'收轮'
 const action=p.fast?'正常时间':'加速返航'
 const name=({slow:'收油减速',return:'返场航段',pattern:'加入航线',align:'切入五边',descent:'盘旋下降',join:'接回航线',missed:'复飞爬升'})[p.phase]
 if(name){
   const hdg=String(Math.round(positive(PI/2+p.heading)*180/PI)%360).padStart(3,'0')
   return [name+'　'+p.runway+'  ·  '+range,hdg+'°  ·  '+h+'  ·  '+(p.fast?'时间 ×'+p.rate.toFixed(1):'自动引导'),action]
 }
 if(p.phase==='rollout')return [p.hover?'接地 · 收回升力':'接地滑跑  ·  '+Math.round(d.speed*3.6)+' km/h',p.hover?'起落架承重':'减速板与轮刹 · ↓ 加强制动','全力制动']
 const align=abs(p.side)<1?'中线':(p.side>0?'← ':'→ ')+abs(p.side).toFixed(1)+' m'
 const status=p.phase==='flare'?'拉平':p.phase==='hover'?'定点悬停':p.phase==='sink'?'垂直下降':
  p.hover?p.fan?'喷口转换':'减速进近':'3° 下滑道'
 const hint=abs(p.bias)>1.3?(p.bias>0?'偏高 ↓':'偏低 ↑'):p.hover?'距地 '+p.height.toFixed(1)+' m':gear
 return [status+'  ·  '+range+(p.fast?' ×'+p.rate.toFixed(1):''),align+'  ·  '+hint+'  ·  '+(d.vertical||0).toFixed(1)+' m/s','复飞']
}
function finish(d,p,cruise){
 parked(d)
 d.speed=d.steer=d.helm=d.turn=d.bank=d.drift=d.vtol=d.throttle=d.gForce=d.bodyPitch=d.climb=d.vertical=0
 d.brake=1;d.airReturn=null;d.rpm=.12
 if(d.world){
   d.world.ground=d.world.landed=true;clearMotor(d)
 }else{
   d.start=localX(p.x);d.travel=0;d.alt=-53
   d.runway={phase:'parked',height:0,clock:0,offset:0,gear:1,vertical:p.hover,fan:p.fan,
     v:p.fan?min(27,cruise*.68):p.hover?min(15,cruise):max(15,cruise*.68),rotation:p.hover?0:max(9,cruise*.62),auto:false,pitch:0}
 }
}
function step(d,h,cruise,ground,right,up,power){
 const p=d.airReturn,w=d.world,q=d.physics
 const prevX=p.x,prevZ=p.z,prevH=p.height,prevSpeed=d.speed,prevY=d.vertical||0
 const damp=k=>1-exp(-k*h)
 const approach=cruise*(p.heavy?.753:p.jet?.691:p.glider?.736:.677)
 p.clock+=h;p.elapsed+=h
 if(!p.path)plan(p,cruise,ground)
 let curvature=0,pitch=0,desired=cruise,alt=p.height,flaps=0
 let inertia=p.heavy?2.35:p.soft?1.25:p.jet?5.25:3.67
 function velocity(speed){
   d.speed=max(0,d.speed+clamp(speed-d.speed,-inertia*h,1.36*inertia*h))
 }
 if(p.phase==='join'){
   const turn=clamp(arc(atan2(-p.z,max(24,3*d.speed))-p.heading),-.35*h,.35*h)
   p.heading+=turn;curvature=turn/h/max(1,d.speed)
   velocity(cruise)
   p.x+=cos(p.heading)*d.speed*h;p.z+=sin(p.heading)*d.speed*h
   alt=max(53,p.height)
 }else if(p.phase==='rollout'){
   const wet=d.wet||0
   d.brake=mix(d.brake,p.hardBrake||up<0||p.hover?1:.66,damp(5))
   const reverse=p.heavy&&d.speed>7?1.45*ramp(p.clock/.94):0
   const decel=(p.heavy?4.1:p.jet?5.2:3.86)*d.brake*(1-.29*wet)+reverse
   d.speed=max(0,d.speed-decel*h)
   p.x+=p.dir*d.speed*h
   p.z=mix(p.z,p.line,damp(.61*clamp(d.speed/6)))
   p.pitch*=exp(-3*h);d.vtol*=exp(-2.8*h)
   alt=0
 }else if(finalPhases.has(p.phase)){
   p.side=clamp(p.side+(right*4.1-.46*p.side)*h,-10,10)
   p.bias=clamp(p.bias+(up*3.6-.45*p.bias)*h,-8,8)
   const s=p.remaining
   const capture=(p.capture||0)*ramp((s-.68*p.final)/(.32*p.final))
   const braking=p.soft?.63:p.fan?3.21:1.65
   desired=p.hover?min(approach,sqrt(2*braking*max(0,s))):approach*(1-.082*(1-ramp(s/80)))
   velocity(desired)
   const dist=min(d.speed*h,s)
   p.remaining=max(0,s-dist);p.x+=p.dir*dist
   p.z=p.line+p.dir*p.side
   p.heading=(p.dir>0?0:PI)+clamp(atan2((p.z-prevZ)*p.dir/h,max(3,d.speed)),-.13,.13)
   d.gear=1;flaps=1
   const check=p.hover?43:166
   if(power||(s<check&&(abs(p.side)>5.5||abs(p.bias)>3.8||p.gear<.952))){
     miss(d)
   }else if(p.hover){
     if(p.fan)d.vtol=mix(d.vtol,1-ramp((s-34)/115),damp(2.45))
     pitch=.098*(1-ramp(s/72))*clamp(d.speed/8)
     alt=6+p.slope*p.remaining+p.bias*ramp(s/40)+capture
     if(!p.remaining){
       d.speed=0
       if(p.phase==='approach')phase(p,'hover')
       if(p.phase==='hover'&&p.clock>p.approachProfile.flare)phase(p,'sink')
       if(p.phase==='sink')alt=max(0,p.height-h*clamp(.46+.24*p.height-up,.18,p.approachProfile.angle))
     }
   }else{
     const flare=p.approachProfile.flare,remaining=p.remaining
     if(remaining<flare)phase(p,'flare')
     // Height and derivative match the three-degree slope at flare entry.
     // Retain a small vertical rate until the wheels carry the load.
     const f=clamp(remaining/flare)
     alt=remaining*p.slope*(.31+.69*f*(2-f))+p.bias*ramp((remaining-5)/110)+capture
     pitch=.021+(p.approachProfile.angle-.021)*(1-ramp(f))
   }
   p.height=max(0,alt)
   if(p.height<=0){
     contact(d);p.height=0;phase(p,'rollout');p.offset=0;p.side=0
     p.heading=p.dir>0?0:PI
   }
 }else{
   d.vtol*=exp(-1.6*h)
   const s=sample(p,p.distance),left=p.length-p.distance
   phase(p,s.segment.label)
   if(p.phase==='slow')inertia=p.speedBrake
   if(p.phase==='descent'&&left<tau*p.inner)phase(p,'pattern')
   const nextTurn=s.segment.end-p.distance
   const cornerSpeed=sqrt(g*p.inner*(p.soft?.18:p.heavy?.57:.78))
   const bend=s.segment.k?0:nextTurn
   const speedLimit=sqrt(cornerSpeed**2+2*inertia*bend)
   const target=min(cruise*(p.phase==='missed'?1.11:1),speedLimit,sqrt(approach**2+1.47*inertia*left))
   velocity(target)
   p.distance=min(p.length,p.distance+d.speed*h)
   const loc=sample(p,p.distance)
   p.x=loc.x;p.z=loc.z;p.heading=loc.a;curvature=loc.segment.k
   p.remaining=p.length-p.distance+p.final
   const nextHeight=profileHeight(p,p.distance)
   const slope=(profileHeight(p,p.distance+1)-nextHeight)
   const rise=clamp((nextHeight-p.height)*1.19+slope*d.speed,-max(3,d.speed*.39),max(5,d.speed*.43))
   const rate=mix(prevY,rise,damp(p.soft?1.3:3.2))
   p.height=max(.15,p.height+rate*h)
   if(w)p.height=max(p.height,(ground?.(p.x,p.z)||0)+.32)
   pitch=clamp(atan2(rate,max(8,d.speed)),-.17,.27)
   if(p.distance>=p.length){
     p.remaining=p.final
     if(abs(p.height-p.gate)>4)miss(d)
     else{p.capture=p.height-p.gate;phase(p,'approach')}
   }
 }
 if(p.phase==='join')p.height=mix(p.height,alt,damp(.4))
 d.vertical=(p.height-prevH)/h
 const turn=clamp(atan(d.speed*d.speed*curvature/g),-.73,.73)
 const bank=turn*(p.soft?.12:p.hover?.64:1)+right*.064*clamp(d.speed*.12)
 d.bank=mix(d.bank,bank,damp(3.05))
 p.pitch=mix(p.pitch,pitch,damp(3.3))
 d.turn=mix(d.turn,clamp(d.bank*1.37,-1,1),damp(6));d.steer=d.helm=clamp(right+d.turn,-1,1)
 d.gForce=sin(d.bank);d.drift=(p.z-prevZ)/h
 d.climb=clamp(d.vertical/12,-1,1)
 d.speed=max(0,d.speed)
 d.accel=(d.speed-prevSpeed)/h
 const idle=p.phase==='rollout',target=idle?0:p.hover&&finalPhases.has(p.phase)?.61:
   clamp((p.glider?.08:.49)+.065*d.accel+.037*d.vertical-.10*flaps)
 d.throttle=mix(d.throttle,target,damp(3.7))
 d.rpm=mix(d.rpm,.13+.73*d.throttle,damp(7))
 p.gear=mix(p.gear,idle||finalPhases.has(p.phase)||p.remaining<p.final+max(95,5*d.speed)?1:0,damp(2))
 if(w){
   w.x=p.x;w.z=p.z;w.a=w.course=p.heading;w.ground=w.landed=idle
   w.y=p.height+(w.clearance||1.3)+.09
   d.alt=w.y-53;d.travel+=d.speed*h
 }else{
   d.lane=p.z;d.travel+=p.x-prevX;d.alt=p.height-53
 }
 const hit=idle&&!q.contacts
 q.ax=mix(q.ax,d.accel,damp(12));q.ay=mix(q.ay,clamp((d.vertical-prevY)/h,-60,60),damp(10))
 q.az=d.speed*d.speed*curvature;q.vx=d.speed;q.vy=d.vertical;q.vz=d.drift
 q.load=clamp(1/Math.cos(d.bank)+q.ay/g,-1,5)
 q.impact=hit?clamp((abs(prevY)+.1)/2.1):q.impact*exp(-h*6)
 q.impulse=hit?q.mass*abs(prevY):q.impulse*exp(-h*12)
 q.contacts=idle?3:0;q.pitch=p.pitch;q.roll=d.bank;q.heave=p.height
 q.compression.fill(idle?.014+.04*q.impact:0)
 if(idle&&d.speed<.025&&p.clock>(p.hover?1.52:.6))finish(d,p,cruise)
 if(p.phase==='join'&&abs(arc(p.heading))<.045&&abs(p.z)<22&&p.height>=31)abandon(d)
}
export function tickAirReturn(d,dt,drive,cruise,ground){
 const p=d.airReturn
 if(!p||!(dt>0))return
 const analog=drive.analog||{}
 const right=(+drive.has('right')-+drive.has('left'))||drive.wheel||analog.steer||0
 const up=(+drive.has('faster')-+drive.has('slower'))||drive.pull||analog.lift||0
 const power=drive.has('gas')||analog.thrust>.88||drive.lever>.9
 // Time compression stops well before touchdown. Keep physics substeps
 // bounded so braking distance and touchdown remain stable on slow phones.
 if(!p.path)plan(p,cruise,ground)
 const slowAt=max(p.hover?87:102,cruise*5.75)
 if(p.remaining<=slowAt)p.fast=false
 p.rate=p.fast?1+7*ramp((p.remaining-slowAt)/max(125,cruise*6)):1
 if(!Number.isFinite(p.rate))p.rate=1
 const span=dt*p.rate,n=Math.ceil(span*90),h=span/n
 d.dt=dt
 for(let i=0;i<n&&d.airReturn;i++){
   d.t+=h;step(d,h,cruise,ground,right,up,power)
 }
}
