// Each operation uses the live chassis, its actuator, and the same clock as driving.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const fmt=x=>x.toFixed(1)
const run=(title,brief,...stages)=>({title,brief,stages})
// Values in the bag survive a phase boundary. The actuator request is
// rebuilt every tick so retry and cancellation cannot latch a brake or boost.
function step(name,a,b,hint,art,tick,time=55){
 return {name,a,b,hint,art,time,tick(c){
   const {d,bag}=c
   if(d.id!=='bike'){
     const work=d.jobDrive={until:d.t+.18,payload:bag.payload||0,grip:bag.grip??1,
       power:bag.power??1,braking:bag.braking??1,bias:bag.bias||0,cruise:bag.cruise??1}
     if(d.id==='semi')work.payload=3200
     if(bag.camp||bag.anchored||bag.hook)work.park=true
   }
   tick(c)
 }}
}
const speed=d=>d.id==='bike'?d.velocity:d.speed
const lane=d=>d.id==='bike'?d.z:d.lane
const focus=(c,z=0,y=0,x=20)=>c.target={dx:x,lane:z,dy:y}
// Calibration changes the live drivetrain, not just a score multiplier.
function tune(c,x,lo,hi,save){
 const {d,bag}=c,k=clamp(1-Math.abs(x-(lo+hi)/2)/(hi-lo)*.74)
 const w=d.jobDrive
 switch(d.id){
   case 'chopper':w.power=.76+.39*k;break
   case 'rally':w.grip=.79+.43*k;w.steer=.88+.24*k;break
   case 'formula':w.grip=.68+.48*k;break
   case 'superbike':w.power=.78+.38*k;w.grip=.93+.16*k;break
   case 'sidecar':w.bias=clamp((x-50)*.006,-.31,.31);w.grip=.79+.34*k;break
   case 'muscle':w.power=.79+.48*k;break
   case 'semi':w.braking=.42+.92*clamp(x/8);break
   case 'vintage':w.power=.73+.44*k;w.braking=.95+.13*k;break
   case 'moonbuggy':w.grip=.59+.62*k;break
   case 'starship':case 'rocket':w.power=.71+.46*k;w.cruise=.86+.22*k;break
   case 'capsule':w.cruise=1-.27*clamp(x/1200);w.lift=c.a?1.19:.9;break
   case 'starliner':w.power=.85+.19*k;break
   case 'sailship':w.cruise=.76+.46*k;break
   case 'saucer':w.grip=.85+.31*k;w.lift=.89+.24*k;break
   case 'hopper':w.power=.84+.29*k;break
 }
 if(save)for(const f of ['power','braking','grip','bias','cruise'])bag[f]=w[f]
}
// Bidirectional control of a physical quantity with inertia. Releasing either
// actuator lets it settle. The needle and the highlighted interval share units.
function balance(name,a,b,label,unit,lo,hi,start,rate,loss,art,hold=2.4){
 return {...step(name,a,b,`把${label}稳定在 ${lo}–${hi} ${unit}，保持 ${hold} 秒`,art,c=>{
  const {dt,s,d}=c
  s.v??=start;s.sec??=0
  s.v=clamp(s.v+dt*((+c.a- +c.b)*rate-loss*(1+.08*Math.sin(c.t*2.4))),0,Math.max(hi*1.5,start))
  if(d.id==='formula')s.v+=dt*(.9*Math.abs(d.turn)+1.2*d.slip-(d.wet||0)*1.9)
  if(d.id==='capsule')s.v+=dt*22*clamp(speed(d)/25)
  if(s.v>=lo&&s.v<=hi)s.sec+=dt
  else s.sec=Math.max(0,s.sec-dt*.85)
  c.read=`${label} ${fmt(s.v)} ${unit} · ${fmt(s.sec)} s`
  c.progress=s.sec/hold
  c.meter=[s.v,lo,hi,Math.max(hi*1.5,start)]
  focus(c,lane(d),0,14+8*(1-c.progress))
  tune(c,s.v,lo,hi,s.sec>=hold)
  if(s.sec>=hold){c.bag[label]=s.v;c.pass(label+'稳定')}
 }),kind:'balance'}
}
// Traverse the route and interact with a spatial target. The next station
// is generated ahead if the first was missed, with at most three approaches.
function station(name,a,label,side,x,art,range=1.55){
 return {...step(name,a,'测距',`驶向${side<0?'左':side>0?'右':'中'}侧${label}，横向对齐后在 24 米内操作`,art,c=>{
   const {s,d}=c
   s.at??=x;s.n??=0
   const z=lane(d)-side,dx=s.at-c.travel
   if(c.B)s.scan=4
   s.scan=Math.max(0,(s.scan||0)-c.dt)
   const pass=dx<=(s.scan?33:24)&&dx>=-7&&Math.abs(z)<=range
   c.read=`${label} ${Math.max(0,Math.ceil(dx))} m · ${Math.abs(z)<=range?'已对齐':z<0?'向右 '+fmt(-z)+' m':'向左 '+fmt(z)+' m'}${pass?' · 现在':''}`
   focus(c,side,0,dx);c.progress=1-dx/x
   if(d.jobDrive?.payload)c.read+=' · '+Math.round(d.jobDrive.payload)+' kg'
   if(speed(d)<.2&&!pass)c.hint='↑ 轻点油门，先驶入目标范围。'
   else c.hint=c.stage.hint
   if(c.A&&pass){
     if(d.id==='sidecar')c.bag.payload=78
     if(d.id==='drill')c.bag.anchored=true
     if(d.id==='quad')c.bag.hook=true
     if(d.id==='van')c.bag.camp=true
     if(['pickup','semi','vespa','crawler'].includes(d.id))c.bag.payload=0
     c.act(d.id==='bike'?'bell':undefined)
     return c.pass(label+'作业完成')
   }
   if(dx< -7){
     s.at=c.travel+Math.max(42,speed(d)*6)
     if(++s.n>=3)c.fail('连续错过三处作业点')
   }
 },85),kind:'station',side}
}
// Interlocking switches with persistent payload state.
function sequence(name,a,b,order,art,help='按指示依次操作'){
 return {...step(name,a,b,help,art,c=>{
   const s=c.s;s.n??=0;s.bad??=0
   const bike=c.d.id==='bike'
   const left=c.A||bike&&c.horn,right=c.B||bike&&c.skill
   if(left||right){
     if(bike&&(c.A||c.B))c.act(c.A?'bell':'wing')
     else if(c.d.id==='buggy'&&c.B&&!c.d.action)c.act()
     if(order[s.n]===(left?'F':'Y'))s.n++
     else {s.n=0;if(++s.bad===3)return c.fail('联锁顺序错误三次')}
   }
   c.read=order.split('').map((k,i)=>i<s.n?'✓':k==='F'?a:b).join(' › ')
   c.progress=s.n/order.length
   focus(c,0,0,18-c.progress*9)
   if(s.n===order.length){
     if(c.d.id==='vespa')c.bag.payload=11
     if(!bike)c.act()
     c.pass(bike?'信使暗号已发出':'联锁确认')
   }
 }),kind:'seq',order}
}
function timing(name,a,b,art,speedHz=.26,count=3,hint='指针进入金色区时操作，按住辅助键可减速'){
 return {...step(name,a,b,hint,art,c=>{
   let {s,d}=c;s.n??=0;s.bad??=0
   const bike=d.id==='bike'
   // A crank revolution covers 2π × 0.96 m. Each on-beat pedal stroke
   // adds a short impulse to the same speed that drives the wheels and IK.
   const cadence=bike?speed(d)/(.96*2*Math.PI):0
   const pace=bike?clamp(cadence*.62,.28,.86):speedHz
   s.clock=(s.clock||0)+c.dt*pace*(c.b?.42:1)
   const v=50-50*Math.cos(s.clock*Math.PI*2)
   const lo=36+(s.n%3)*10,hi=lo+28
   if(c.A){
     if(v>=lo&&v<=hi){
       s.n++;s.clock+=.41
       if(bike&&(d.shoe||0)<.12)d.velocity=clamp(d.velocity+.28*(1-d.velocity/12.25),0,12.25)
       if(d.id==='kart')s.thrust=.48
     }
     else if(++s.bad>=5)return c.fail('错过了操作窗口')
   }
   c.meter=[v,lo,hi,100];c.progress=s.n/count;c.read=`${a} ${s.n} / ${count} · 容错 ${5-s.bad}`
   if(bike)c.read=(s.n%2?'左脚':'右脚')+' · '+Math.round(cadence*60)+' RPM · '+s.n+' / '+count
   if(s.thrust>0){d.jobDrive.assist=2.62;s.thrust-=c.dt}
   focus(c,lane(d),0,16+v*.14)
   if(s.n>=count){if(!bike)c.act();c.pass(name+'完成')}
 }),kind:'timing'}
}
function driveBand(name,lo,hi,metres,art='flag',speedLabel='车速'){
 return {...step(name,'巡航','解除',`用 ↑ ↓ 控速到 ${lo}–${hi} km/h，累计行驶 ${metres} 米`,art,c=>{
   const {d,s}=c;s.run??=0;const v=speed(d)*3.6
   if(c.A){d.speedHold=speed(d);d.hold=true}
   if(c.B)d.hold=false
   const inBand=v>=lo&&v<=hi&&!d.reverse
   if(inBand)s.run+=c.dt*speed(d)
   if(d.id==='semi'&&!d.hold&&v>hi)d.jobDrive.regen=.27
   if(d.id==='kart'&&Math.abs(d.lane)<1.5&&d.brake<.12)d.jobDrive.power=1.23
   c.progress=s.run/metres;c.read=`${speedLabel} ${fmt(v)} km/h · ${Math.floor(s.run)} m`
   c.meter=[v,lo,hi,Math.max(hi*1.4,v)];focus(c,0,0,Math.max(4,metres-s.run))
   if(d.jobDrive.payload)c.read+=' · '+Math.round(d.jobDrive.payload)+' kg'
   if(s.run>=metres){
     if(['superbike','moonbuggy'].includes(d.id))c.act()
     c.pass('车速考核通过')
   }
 },90),kind:'speed',lo,hi}
}
function load(name,a,b,art,amount,rate,heat,label,unit,help){
 return {...step(name,a,b,help||'按住作业键，接近红线前松开并用第二键冷却',art,c=>{
   const {s,d,dt}=c;s.load??=0;s.hot??=0
   const work=c.a&&!c.b
   const op=d.jobDrive
   if(d.id==='pickup')op.park=true
   if(work&&!s.engaged&&['quad','drill','van','saucer','probe'].includes(d.id)){
     s.engaged=true;c.act()
   }
   if(work){s.load+=rate*dt*(1-.23*s.hot);s.hot+=heat*dt}
   else s.hot=Math.max(0,s.hot-dt*(c.b?.61:.068))
   c.progress=clamp(s.load/amount)
   if(d.id==='pickup')op.payload=amount*c.progress
   if(d.id==='crawler')op.payload=1280*c.progress
   if(d.id==='formula'){
     op.assist=work?3.65:0
     if(c.b)op.regen=.34
   }
   if(d.id==='starliner')op.cruise=1+.19*c.progress
   if(d.id==='saucer')op.cruise=1-.38*c.progress
   if(d.id==='probe'&&work)op.cruise=.81
   c.meter=[s.hot,0,.78,1,'hot']
   c.read=`${label} ${fmt(s.load)} / ${amount} ${unit} · 负荷 ${Math.round(s.hot*100)}%`
   focus(c,lane(d),0,Math.max(9,32-c.progress*22))
   if(s.hot>=1)return c.fail('机构过载，需间歇作业')
   if(s.load>=amount){
     c.bag[label]=amount
     c.bag.payload=op.payload
     if(!s.engaged||d.action<.01)c.act()
     c.pass(label+'已完成')
   }
 }),kind:'load'}
}
function engine(name,verb,art,marks,help){
 return {...step(name,verb,'稳转',help,art,c=>{
   const {d,s,dt}=c
   if(s.i==null){
     s.i=0;s.over=0;s.missed=0
     // Leave enough physical ratios to complete every shift, even on a
     // rolling start or retry. Holding Y applies the auxiliary retarder.
     d.gear=clamp(Math.round(d.speed/d.p.top*d.p.ratios*1.58),1,d.p.ratios-marks.length)
   }
   d.jobDrive.manual=true;d.jobDrive.retard=c.b
   const [lo,hi]=marks[s.i]
   const rev=d.rpm
   const redline=d.p.redline
   const upshift=rev>=lo&&rev<=hi&&!d.shift&&!d.reverse
   s.over=rev>.98?s.over+dt:Math.max(0,s.over-2*dt)
   if(s.over>1.5)return c.fail('转速持续过高，保护断油')
   if(c.A&&!d.shift){
     if(upshift){
       const prev=d.gear
       d.gear=Math.min(d.p.ratios,d.gear+1)
       d.shift=d.id==='formula'?.114:.19
       d.rpm=.13+(d.rpm-.13)*prev/d.gear
       s.i++
     }else if(++s.missed>=4)return c.fail('连续错过升挡转速带')
   }
   c.hint=d.reverse?'切换至前进挡。':rev>hi?'按住 Y 降转，回到金色区时按 F。':help
   c.progress=s.i/marks.length
   c.read='D'+d.gear+' · '+Math.round(d.rpm*redline/10)*10+' RPM · '+s.i+' / '+marks.length
   const band=marks[s.i]||[lo,hi]
   c.meter=[d.rpm,...band,1]
   focus(c,lane(d),0,23+33*c.progress)
   if(s.i===marks.length){if(d.hold)d.speedHold=d.speed;c.act();c.pass('动力衔接完成')}
 }),kind:'gear'}
}
function slalom(name,art,sides,bound,drift=false){
 return {...step(name,drift?'压弯':'锁线','加宽',drift?'向目标方向转向，保持侧向速度并压弯':'左右转向至指定位置，进入范围时锁线。辅助键可加宽判定',art,c=>{
   const {d,s}=c;s.i??=0
   const z=sides[s.i]*bound,diff=z-lane(d),aim=Math.abs(diff)<(c.b?1.34:.93)
   if(c.b)d.jobDrive.steer=.73
   if(d.id==='buggy'&&s.i===0&&c.t<.15&&d.action<.01)c.act()
   const slip=Math.abs(d.drift||d.vz||0)
   if(c.A&&aim&&(!drift||slip>.26||Math.abs(d.steer)>.4))s.i++
   c.read=`${diff<0?'←':'→'} ${fmt(Math.abs(diff))} m · ${s.i} / ${sides.length}${aim?' · 到位':''}`
   c.progress=s.i/sides.length;focus(c,z,0,9)
   if(s.i===sides.length){
     if(d.id==='superbike'||d.id==='sidecar')c.act()
     c.pass(name+'完成')
   }
 },80),kind:'lane',sides,bound,drift}
}
const L=load,S=sequence,B=balance,P=station,T=timing,V=driveBand,Z=slalom,G=engine
export const roadJobs={
 bike:run('沿海信使','摇铃回应驿站，控制踏频把明信片送到灯塔。',
  S('出发暗号','摇铃','举翼','FYFF','flag','按指示摇铃、展翼。B 和空格也可操作。'),
  T('双脚交替踏频','蹬踏','缓拍','flag',.48,6),
  P('投递明信片','投递','邮筒',0,35,'mail',1.9)),
 chopper:run('落日巡游','调混合气，手动进挡，再与公路车队会合。',
  B('双缸怠速','加浓','减淡','混合气', '%',46,65,19,27,2,'beacon',1.7),
  G('顺序进挡','升挡','flag',[[.48,.83],[.57,.86],[.62,.88]],'在金色转速带升挡，按住稳转可回落'),
  P('集结点','打灯','车队',1.8,96,'flag')),
 roadster:run('海风敞篷派对','用合适速度开合顶篷，在移动机位抓拍并沿红毯入场。',
  V('降速开篷',24,51,28,'flag'),T('滚动追焦','快门','防抖','drone',.32,3),
  P('红毯迎宾','开篷','红毯',-1.8,85,'flag')),
 rally:run('沙砾听写赛','读路书压弯，调整避震，在沙丘冲坡前蓄力。',
  Z('连续反打','flag',[-1,1,-1],1.9,true),B('调校悬挂','增压','泄压','阻尼','%',58,79,30,32,3.5,'beacon'),
  T('沙丘起跳','起跳','稳姿','ramp',.32,2)),
 formula:run('围场冲刺','给轮胎升温，手动升挡，管理直道动能回收。',
  B('轮胎暖胎','升温','通风','胎温','℃',82,103,41,27,3.7,'wheel'),
  G('出弯序列','拨片','flag',[[.55,.88],[.62,.9],[.6,.87],[.68,.92]],'金色窗口拉动拨片，避免触发断油'),
  L('储能释放','放电','回收','beacon',100,19,.235,'动能','kJ')),
 vespa:run('小镇速递','分拣信件，找准路边邮筒并完成签收。',
  S('分类装袋','平信','挂号','FYYF','mail'),P('投递到站','递信','邮筒',2.55,54,'mail'),
  T('核对邮戳','盖章','摆正','mail',.41,4)),
 superbike:run('极限膝滑','先调链条张力，完成左右压弯与出弯冲刺。',
  B('传动校准','张紧','放松','张力','N',57,81,92,31,1,'wheel'),
  Z('膝滑变向','flag',[1,-1,1,-1],2.22,true),V('直道破百',100,157,145)),
 sidecar:run('边斗搭档','乘员装车后调配重心，协同完成绕桩。',
  P('车站接伴','接人','候车点',-2,62,'flag'),B('边斗配平','右移','左移','右载','%',38,60,80,34,1.3,'crate'),
  Z('协同过弯','flag',[-1,1,1,-1],1.7)),
 quad:run('绞盘脱困','驶近故障车，扣紧拖钩，防止绞盘过热。',
  P('救援定位','停车锁定','求援点',1.63,64,'beacon'),S('固定锚点','穿绳','锁扣','FYFY','cable'),
  L('回收钢索','收绳','松闸','cable',24,3.7,.22,'回收','m')),
 buggy:run('沙丘寻迹','开启沙漠射灯，锁定反光带并穿越跳台。',
  S('测试灯组','近光','远光','YFFY','beacon'),Z('光标追踪','beacon',[1,-1,1],1.94),
  P('起伏跳台','腾跃','跳台',0,99,'ramp')),
 muscle:run('四百米热身','稳定增压，抓住发车灯时机，完成四百米加速。',
  B('机械增压','增压','旁通','歧管','kPa',119,154,61,43,4.8,'wheel'),
  T('发车灯','弹射','预热','flag',.31,1),V('四百米计时',79,163,400)),
 pickup:run('牧场收货','校准货斗，装运木料，驶到仓库卸载。',
  S('解锁尾门','插销','翻板','FFY','crate'),L('装车称重','装料','歇机','crate',420,85,.24,'货物','kg'),
  P('仓库卸货','卸载','仓库',2.2,123,'dock')),
 van:run('追风露营','确定背风停车位、调平支撑腿、给帐篷充气。',
  P('寻找营地','扎营','营地',-2.47,68,'flag'),B('底架支撑','顶起','回落','调平','%',41,58,68,24,.5,'crate'),
  L('弹顶帐篷','充气','散热','camp',100,18,.198,'帐篷','%')),
 semi:run('重载下坡','核对气路，控制下坡车速，靠边摘挂。',
  B('气刹校验','泵气','排气','气压','bar',7,9,4,3,.25,'wheel'),
  V('发动机制动',21,42,49),P('货站摘挂','落架','货站',2.02,76,'crate')),
 kart:run('内线争夺','沿弯心切线，抓出弯时机，利用尾流冲过终点。',
  Z('连续弯心','flag',[1,-1,-1,1],1.61,true),T('出弯油门','全油','预判','flag',.49,3),
  V('尾流超越',64,99,94)),
 vintage:run('古董拉力钟','调校点火时机、校准机械时钟、按古典规则匀速到站。',
  B('分电器','提前','延后','点火角','°',9,15,3,9,.41,'wheel'),
  T('机械时钟','对时','慢摆','wheel',.19,2),V('定速赛段',28,43,87))
}
// A two-axis optical lock uses the actual altitude and lateral motion.
function lock(name,a,art,x,y,seconds){
 return {...step(name,a,'扩束','方向键对齐两个轴，按住主键锁定。按住扩束可加宽准星',art,c=>{
   const {s,d,dt}=c;s.sec??=0
   const dx=x-d.lane,dy=y-d.alt
   const ok=Math.abs(dx)<(c.b?9:5)&&Math.abs(dy)<(c.b?8:4)
   if(c.b){d.jobDrive.steer=.68;d.jobDrive.lift=.71}
   if(c.a&&ok)d.jobDrive.cruise*=.84
   s.sec=clamp(s.sec+(ok&&c.a?1:-.27)*dt,0,seconds)
   c.progress=s.sec/seconds
   focus(c,x,dy,42-21*c.progress)
   c.read=(ok?'锁定范围':(dx<0?'← ':'→ ')+fmt(Math.abs(dx))+' m  '+(dy<0?'↓ ':'↑ ')+fmt(Math.abs(dy))+' m')+' · '+fmt(s.sec)+' s'
   if(s.sec>=seconds){c.act();c.pass(name+'完成')}
 },90),kind:'lock',x,y}
}
function approach(name,art,dist,rate,target,units){
 return {...step(name,'推进','反推',`控制相对速度，到达时不超过 ${target} ${units}/s`,art,c=>{
   const {s,d}=c
   if(s.x==null){
     s.x=dist;s.last=c.travel;s.lead=Math.max(0,d.speed-rate)
   }
   // Close on a moving target. Relative distance comes from the solver's
   // actual travel, so thrust, normal throttle and collisions all count.
   s.v=d.speed-s.lead
   s.x-=c.travel-s.last-c.dt*s.lead
   s.last=c.travel
   d.jobDrive.rendezvous={lead:s.lead,rate,command:+c.a- +c.b}
   c.progress=1-s.x/dist;c.meter=[s.v,0,target,rate*2.5]
   c.read=`剩余 ${fmt(Math.max(0,s.x))} ${units} · ${fmt(s.v)} ${units}/s`
   focus(c,c.d.lane,0,12+44*s.x/dist)
   if(s.x<=0){if(s.v>target)return c.fail('相对速度过高');c.act();c.pass(name+'完成')}
 },85),kind:'approach',rate,target}
}
const D=approach,K=lock
export const spaceJobs={
 shuttle:run('晨线对接','定位空间站，反推消速，完成气密联锁。',
  K('捕获对接灯','锁定','station',-10,9,1.8),
  D('对接口接近','station',34,6,2.1,'m'),
  S('加压通道','闭锁','均压','FFYFY','station')),
 starship:run('在轨补给','识别补给端口，稳定管线压力，依序断开输送臂。',
  K('定位补给船','跟踪','station',12,-7,2.05),
  B('管路调压','加压','排气','压力','kPa',200,242,65,97,7,'radar'),
  S('收回输送臂','关阀','断开','FFYYFY','satellite')),
 rocket:run('神舟入轨','调节混合比，在窗口点火并修正远地点。',
  B('推进剂配比','供氧','供燃','氧占比','%',61,76,40,18,1.3,'radar'),
  T('转移轨道点火','点火','对时','flare',.25,2),
  D('远地点修正','satellite',64,12,4.4,'km')),
 capsule:run('返回走廊','对齐再入窗口，控制热盾温度，按顺序开伞。',
  K('再入窗口','定位','ring',7,-10,2.4),B('烧蚀管理','抬头','减热','热盾','℃',740,995,1140,367,31,'flare'),
  S('伞降回收','引导伞','主伞','FYY','chute')),
 starliner:run('星际接驳','给乘客均压，分段充能并与转运环同步。',
  B('客舱增压','进气','排气','舱压','kPa',91,105,53,23,.9,'station'),
  L('曲率线圈','储能','冷却','ring',120,21,.259,'储能','MJ'),
  K('跃迁环合相','同步','ring',-14,15,2.55)),
 probe:run('脉冲星测绘','定位远端信标，滤除噪声，回传数据。',
  K('窄束测距','扫描','radar',13,14,3),
  T('频谱采样','采样','滤波','radar',.38,5),
  L('遥测回传','上传','降温','satellite',64,11,.255,'数据','MB')),
 sailship:run('逐日远征','解开帆桁，设定光帆角，通过光压汇聚区。',
  S('展开桁架','左帆','右帆','FYYFFY','sail'),B('调光帆角','迎光','背光','帆角','°',21,35,3,14,1.7,'sail',3.4),
  K('太阳风标','捕光','flare',-9,12,3)),
 interceptor:run('轨道清障','追踪失效卫星，以低相对速度接近并回收碎片。',
  K('雷达截获','追踪','satellite',16,-9,1.85),D('同步伴飞','satellite',78,13,4,'m'),
  T('捕获网','收网','稳像','debris',.39,4)),
 saucer:run('异常引力场','配平重力环，锁定陨石样本，激活牵引光束。',
  B('反重力配平','正相','反相','磁通','%',41,56,84,31,1.5,'ring'),
  K('锁定陨石','锁定','debris',-11,-12,1.5),L('牵引光束','牵引','散热','debris',18,3.6,.24,'牵引','m')),
 rover:run('月岩样本箱','探查月坑边缘，夹取岩芯，分仓密封。',
  P('标本定位','标记','玄武岩',5.7,54,'rock',3.4),T('机械爪取样','夹取','减振','rock',.31,3),
  S('样本封存','封口','编号','FYFYFY','crate')),
 moonbuggy:run('月尘越野','适应低重力抓地力，绕过陨石，定速飞越坑缘。',
  B('调整胎压','充气','放气','胎压','kPa',41,64,93,32,.79,'wheel'),
  Z('陨石绕行','rock',[1,-1,1],5.3),V('坑缘冲刺',56,91,105,'ramp')),
 crawler:run('月基铺桥','吊运桥板，稳速驶向沟壑并布置货桥。',
  L('吊装桥板','卷扬','制冷','crate',17,3,.23,'卷扬','m'),
  V('重载通过',10,19,39,'beacon'),P('跨沟接驳','架桥','桥台',-4.3,38,'bridge',3.8)),
 hopper:run('月坑跳跃','预充推进剂，踩准离地节拍，缓降着陆。',
  B('气瓶稳压','增压','卸压','罐压','bar',35,49,10,17,1.4,'beacon'),
  T('低重力腾跃','喷射','预燃','ramp',.25,2),
  D('末段缓降','beacon',31,5.5,1.9,'m')),
 drill:run('极地冰芯','雷达筛查矿点，控制钻头负荷，低温封存冰芯。',
  P('冰脉定位','锚定','矿点',4.2,39,'rock',3.35),
  L('钻臂下探','钻进','冷却','drill',8,1.1,.25,'进尺','m'),
  B('样芯冷藏','升温','降温','箱温','K',82,113,168,37,2.6,'crate'))
}
