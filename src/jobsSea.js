// Each job uses the live helm, speed and depth. Sensor values and machinery are
// local to one phase; the manifest, catches and calibration travel in the bag.
const {abs,min,max,round,sin}=Math
const clip=x=>max(0,min(1,x))
const pct=x=>round(clip(x)*100)+'%'
const speed=c=>round(c.d.speed*3.6)+' km/h'
const job=(title,brief,...stages)=>({title,brief,stages})
const phase=(name,art,hint,a,b,tick,time=60)=>({
  name,art,hint,a,b,time,
  tick(c){
    if(c.bag.dockX!=null)c.target={dx:c.bag.dockX-c.d.travel,lane:c.bag.dockLane,dy:0}
    return tick(c)
  }
})
function mark(c,lane,r=4,dx=25,dy=0){
  const e=lane-c.d.lane
  c.target={dx,lane,dy}
  c.read=abs(e)<=r?'航线内':(e>0?'右移 ':'左移 ')+round(abs(e))+' m'
  return abs(e)<=r
}
function fill(c,ok,time,decay=0){
  c.s.fill=clip((c.s.fill||0)+c.dt*(ok?1:-decay)/time)
  c.progress=c.s.fill
  return c.progress>=1
}
function done(c,note){c.act();return c.pass(note)}
function warning(c,message,n=3){
  c.s.err=(c.s.err||0)+1
  if(c.s.err>=n)return c.fail(message)
  c.s.until=c.t+1.05
}
function sequence(c,code,left,right,note,fail,act=false){
  const s=c.s
  s.n??=0
  const label=k=>k==='F'?left:right
  c.progress=s.n/code.length
  c.read=Array.from(code).map((k,i)=>i<s.n?'✓':i===s.n?'〔'+label(k)+'〕':label(k)).join(' ')
  if(s.until>c.t)c.read='顺序不符 · 还可错 '+(2-s.err)+' 次'
  if(c.A||c.B){
    if((c.A?'F':'Y')!==code[s.n])return warning(c,fail)
    if(++s.n===code.length)return act?done(c,note):c.pass(note)
  }
}
// Two-way servos have inertia-free limit stops. Taps on touch screens
// still move them by a small detent; key hold gives continuous movement.
function adjust(c,initial,rate,minVal=0,maxVal=100){
  const s=c.s
  const h=(c.A?max(c.dt,.066):c.a?c.dt:0)-(c.B?max(c.dt,.066):c.b?c.dt:0)
  return s.val=min(maxVal,max(minVal,(s.val??initial)+rate*h))
}
function watch(c,rate,offset=0){
  return (1-Math.cos(c.t*rate+offset))*.5
}
// The apron spans a real interval of the route. Encourage coasting into
// the berth, including the delayed brake response of the larger hulls.
function berth(c,lane,top,hold,note){
  const {s,d}=c
  const stop=d.speed*d.speed/(2*d.p.braking)+d.speed*.31
  s.station??=max(45,stop+22)
  const dx=s.station-c.travel
  const on=mark(c,lane,5,dx)
  const alongside=dx<=30&&dx>=-20
  const slow=d.speed<=top
  c.read+=' · '+round(max(0,dx))+'m · '+speed(c)
  c.hint=dx< -20?'驶向下一个泊位':!on?'先向码头侧移，再减速。停太早可轻点油门。':
     dx>stop+15&&!alongside?'继续靠近码头，预计刹停 '+round(stop)+' m':
     slow&&alongside?'保持停稳，等待系泊。':'按住 ↓ 减速至 '+round(3.6*top)+' km/h 以下。'
  c.meter=[d.speed,0,top,max(9,d.speed)]
  if(dx< -20){
    s.station=c.travel+max(46,stop+23)
    s.fill=0
    return warning(c,'连续错过三个泊位')
  }
  if(fill(c,alongside&&slow&&on,hold,.91)){
    c.bag.dockLane=lane;c.bag.dockX=s.station+d.travel-c.travel
    return c.pass(note)
  }
}
function steer(c,lane,width,lo,hi,seconds,note,condition=true){
  const lined=mark(c,lane,width)
  const cap=max(c.d.speed,hi>=99?lo*1.7:hi*1.4)
  c.meter=[c.d.speed,lo,min(hi,cap),cap]
  const valid=lined&&!c.d.reverse&&c.d.speed>=lo&&c.d.speed<=hi&&condition
  c.read+=' · '+speed(c)+' · '+(c.d.reverse?'切前进':c.d.speed<lo?'加速':c.d.speed>hi?'减速':pct(c.s.fill||0))
  if(fill(c,valid,seconds,.22))return c.pass(note)
}

export const seaJobs={
  speedboat:job('离水试航','调准翼角，起飞越浪，再让艇底轻触水面。',
    phase('翼面预调','buoy','用 F 加角、Y 减角，保持在绿色范围。','加角','减角',c=>{
      const v=adjust(c,0,4,0,14),target=6+round(2*(c.w?.wind||0))
      c.meter=[v,target-1,target+1,14];c.read='前翼 '+v.toFixed(1)+'° · 目标 '+(target-1)+'–'+(target+1)+'°'
      if(fill(c,abs(v-target)<=1,.83,1)){c.bag.foil=v;return c.pass('锁定前翼')}
    }),
    phase('水翼起航','buoy','向右对准浮标，加速至 58 km/h 以上再按 F。','升翼','',c=>{
      const on=mark(c,8,4)
      c.read+=' · '+speed(c)
      if(c.A&&on&&c.d.speed>=16&&!c.d.reverse)return done(c,'艇底离水')
    }),
    phase('越浪回收','dock','驶向左侧水道，减至 40 km/h 以下，按住 Y 收翼。','稳翼','收翼',c=>{
      const on=mark(c,-7,5)
      const k=clip((c.d.speed-9)/16+(c.bag.foil-6)*.03)
      c.read+=' · '+speed(c)+' · 翼载 '+pct(k)
      if(c.A)c.s.fill=0
      if(c.b&&c.d.speed>19)return c.fail('高速收翼，艇底拍浪')
      if(fill(c,on&&c.b&&c.d.speed<=11.11,1,.35))return c.pass('平稳落水')
    })),
  jetski:job('浪脊飞跃','选浪压艇，踩准浪尖起跳，再调正艇艏。',
    phase('找浪','buoy','从左侧接近浪线，以 46 km/h 以上按住 F 压艇。','压艇','',c=>
      steer(c,-8,4,12.75,99,1.05,'蓄力完成',c.a)),
    phase('浪尖脱离','flag','浪高超过 75% 时按 Y 起跳，过早会泄力。','','起跳',c=>{
      const wave=watch(c,2.07)
      c.meter=[wave,.75,1,1];c.progress=wave;c.read='浪高 '+pct(wave)+(wave>.75?' · 跳！':' · 等浪')
      if(c.B){
        if(wave<.75)return warning(c,'三次错过浪峰')
        c.bag.jump=wave;return done(c,'越过浪峰')
      }
    }),
    phase('复位出弯','buoy','F 压低艇艏，Y 抬头，调回 ±3° 并驶入右航道。','压低','抬头',c=>{
      const on=mark(c,8,5),angle=adjust(c,-14*c.bag.jump,13,-24,24)
      c.meter=[angle+24,21,27,48];c.read+=' · 艇艏 '+(-angle).toFixed(1)+'°'
      if(fill(c,on&&abs(angle)<3.1,.65,.7))return c.pass('浪后航向恢复')
    })),
  liner:job('白沙港靠泊','回复港口笛号，留足刹停距离，再绞紧双缆。',
    phase('港口答笛','beacon','按图示顺序回复短、长笛号。','短笛','长笛',c=>
      sequence(c,'FYF','短','长','港口许可','未取得入港许可',true)),
    phase('右舷靠泊','dock','先右移对准码头，再持续减速至 6 km/h 以下。','','',c=>
      berth(c,9,1.67,1.1,'已贴靠护舷')),
    phase('首尾系泊','dock','轮流拉紧首尾缆。差值超过 45% 会扯断缆绳。','首缆','尾缆',c=>{
      const s=c.s
      s.bow=clip((s.bow||0)+(c.a?c.dt*.38:0))
      s.aft=clip((s.aft||0)+(c.b?c.dt*.38:0))
      c.read='船首 '+pct(s.bow)+' · 船尾 '+pct(s.aft)
      c.progress=(s.bow+s.aft)*.5
      if(abs(s.aft-s.bow)>.45)return c.fail('缆绳受力失衡')
      if(c.progress>=1)return c.pass('首尾缆绳已固定')
    })),
  sail:job('迎风换舷','按风向调帆。穿过上风舷后收紧另一侧帆脚索。',
    phase('找风角','flag','F 收帆，Y 松帆，使帆角进入目标 ±5°。','收索','松索',c=>{
      const wind=31+round(18*(c.w?.wind||0))
      const angle=adjust(c,10,27,0,80)
      c.meter=[angle,wind-5,wind+5,80];c.read='帆角 '+round(angle)+'° · 迎风 '+wind+'°'
      if(fill(c,abs(angle-wind)<5,1.1,.7)){c.bag.angle=angle;return c.pass('风帆吃满')}
    }),
    phase('迎风转向','flag','向左打舵，进入左侧标旗时按 F 换舷。','换舷','',c=>{
      const on=mark(c,-9,5)
      c.read+=' · 左转舵量 '+pct(-c.d.steer)
      if(on&&c.d.steer<-.16&&c.A)return done(c,'横桁越过中线')
    }),
    phase('背风收索','flag','右转回到右舷航道，按住 Y 收另一侧帆脚索。','松索','收索',c=>{
      const on=mark(c,7,5)
      const v=adjust(c,0,-22,0,72)
      c.read+=' · 收索 '+round(v)+'° / '+round(c.bag.angle)+'°'
      if(v>c.bag.angle+18)return c.fail('迎角过大，风帆失速')
      if(fill(c,v>=c.bag.angle-4&&on,.45,.25))return c.pass('新舷航速稳定')
    })),
  catamaran:job('海上观景台','平衡双体载荷，在避风处展开侧甲板，完成一张全景照。',
    phase('旅客分流','dock','依指示将六批旅客依次分配到左右船体。','左船体','右船体',c=>
      sequence(c,'FYYFYF','左','右','两侧均载','船体偏载，暂停登船')),
    phase('双轨伸展','buoy','减速至 20 km/h 以下，按住 F 推轨，再按 Y 锁定。','推轨','锁定',c=>{
      c.s.rail=clip((c.s.rail||0)+(c.a&&c.d.speed<5.56?c.dt*.46:0))
      c.progress=c.s.rail;c.read=speed(c)+' · 滑轨 '+pct(c.s.rail)
      if(c.B&&c.progress===1)return done(c,'观景台展开')
    }),
    phase('全景快门','beacon','船体回稳后按 F 依次拍摄三幅，等取景框切换。','快门','重拍',c=>{
      const s=c.s;s.n??=0
      if(c.B)s.n=0
      const stable=abs(c.d.turn)<.1&&abs(c.d.physics?.roll||0)<.22
      const ok=stable&&(c.t>(s.ready||0))
      c.progress=s.n/3;c.read=['左景','中景','右景'][s.n]+' · '+(ok?'可拍摄':'稳定中')
      if(ok&&c.A){s.ready=c.t+1.22;if(++s.n===3)return c.pass('全景合成完成')}
    })),
  sub:job('暮光带声谱','分层下潜，采集浅海回波，再比对深水生物信号并上浮。',
    phase('浅滩校准','fish','F 设定 32 m。稳定后按 Y 记录浅海声纹。','潜至32米','声呐',c=>{
      if(c.A)c.d.targetDepth=32
      const m=c.d.depth
      mark(c,0,20,20,m-32)
      c.meter=[m,28,36,45];c.progress=clip(m/32);c.read='水深 '+m.toFixed(1)+' m · 目标 32 m'
      if(c.B&&abs(m-32)<4){c.bag.ref=m;return done(c,'浅海基线已记录')}
    }),
    phase('深层回声','wreck','F 设定 172 m。到达后按 Y 发射两次声呐，间隔 3 秒。','潜入暮光带','发出声呐',c=>{
      const s=c.s,m=c.d.depth
      mark(c,0,20,25,m-172)
      if(c.A)c.d.targetDepth=172
      const wait=max(0,(s.next||0)-c.t)
      c.meter=[m,165,179,210];c.progress=.68*clip(m/172)+(s.next?.16:0)
      c.read=round(m)+' m / 172 m · '+(wait?'等待 '+wait.toFixed(1)+' s':s.next?'二次复测':'首次探测')
      if(c.B&&abs(m-172)<7&&!wait){
        if(s.next){c.bag.gap=m-c.bag.ref;return done(c,'声谱比对完成')}
        s.next=c.t+3;c.act()
      }
    }),
    phase('浮标上传','buoy','F 上浮，靠近右侧浮标，在水面按住 Y 上传声谱。','回水面','上传',c=>{
      const on=mark(c,7,5,20,c.d.depth)
      if(c.A)c.d.targetDepth=0
      c.read+=' · 水深 '+round(c.d.depth)+' m · 采样跨度 '+round(c.bag.gap)+' m'
      if(fill(c,c.d.depth<1&&on&&c.b,1.4))return c.pass('两层声谱已上传')
    },72)),
  tug:job('拖带失航艇','抛缆接驳，随拖力放缆，送入外港解列。',
    phase('接驳抛缆','rescue','靠近左侧待援艇，在 26 km/h 以下按 F 抛缆。','抛缆','',c=>{
      const on=mark(c,-7,4,12)
      c.read+=' · '+speed(c)
      if(c.A&&on&&c.d.speed<=7.22)return done(c,'拖缆已扣紧')
    }),
    phase('带缆横移','buoy','右移拖行，F 放缆可降低张力。保持 30% 至 80%。','放缆','绞缆',c=>{
      const on=mark(c,8,4)
      const load=adjust(c,0,-.34,-.7,.7)+.079*c.d.speed+.47*abs(c.d.turn)+.16
      c.meter=[clip(load),.30,.8,1];c.read+=' · 拖力 '+pct(load)
      if(load>1.06)return c.fail('拖缆绷断')
      if(fill(c,on&&load>.3&&load<.8&&c.d.speed>1,1.4,.25)){c.bag.load=load;return c.pass('已拖入港池')}
    }),
    phase('解列','dock','减速至 8 km/h 以下，按住 F 卸力至 10% 以下再按 Y。','卸力','脱钩',c=>{
      const load=adjust(c,c.bag.load,-.36,0,1)
      c.read=speed(c)+' · 缆张力 '+pct(load);c.progress=1-load
      if(c.B&&load>.12)return c.fail('带载脱钩')
      if(c.B&&c.d.speed<=2.22)return done(c,'安全脱离')
    })),
  destroyer:job('搜救机出动','截获求救电码，稳住飞行甲板，再从舰桥遥控搜救机。',
    phase('破译呼号','radar','比照闪灯组，逐位回复近海呼号。','短','长',c=>
      sequence(c,'FFYYF','·','━','位置已确认','错失求救信道')),
    phase('放飞救援机','drone','驶入左侧航道，回正舵轮，按 F 放飞。','起飞','',c=>{
      const on=mark(c,-9,4)
      c.read+=' · 横移 '+abs(c.d.drift).toFixed(1)+' m/s'
      if(c.A&&on&&abs(c.d.drift)<1.5)return done(c,'救援机已离舰')
    }),
    phase('空中引导','rescue','F 向左、Y 向右，引导机组对准移动救生筏。','左修正','右修正',c=>{
      const y=adjust(c,-11,-9,-18,18),x=6+4*sin(c.t*.49)
      mark(c,x)
      c.read='机组 '+round(y)+' m · 救生筏 '+round(x)+' m'
      if(fill(c,abs(x-y)<3,2,.27))return c.pass('机组已接到落水者')
    })),
  carrier:job('甲板放飞窗口','按序完成甲板调度，进入迎风航向，在压力窗口内放飞。',
    phase('甲板净空','drone','按灯号调度，先清牵引车，再升起挡焰板。','牵引车','挡焰板',c=>
      sequence(c,'FY','清车','挡板','滑轨净空','甲板信号冲突')),
    phase('迎风航行','flag','对准右侧风标，保持 33 km/h 以上并回正舵轮。','','',c=>
      steer(c,7,5,9.15,99,2.7,'进入放飞窗口',abs(c.d.steer)<.16)),
    phase('弹射蓄压','drone','按住 F 蓄能至 72–93%，放开后按 Y 弹射。','蓄压','弹射',c=>{
      const q=c.s.q=max(0,(c.s.q||0)+c.dt*(c.a?.311:-.036))
      c.meter=[q,.72,.93,1];c.progress=clip(q);c.read='弹射压力 '+pct(q)+(q>=.72&&q<=.93?' · 可放飞':'')
      if(q>1)return c.fail('储压超限，弹射中止')
      if(c.B&&!c.a&&q>=.72&&q<=.93)return done(c,'舰载机安全升空')
    })),
  trawler:job('洄游季','跟踪移动鱼群，控制拖网捕获量，分段收网。',
    phase('跟群','fish','左右掌舵跟住鱼群，按住 F 累计跟踪 3 秒。','测鱼','',c=>{
      const lane=7*sin(.38*c.t)
      const on=mark(c,lane,5)
      if(fill(c,on&&c.a,3,.16)){c.bag.bank=lane;return c.pass('探明鱼群走向')}
    }),
    phase('限额拖网','fish','保持前进，按住 F 放网。捕获 60–90 kg 时按 Y 闭网。','放网','闭网',c=>{
      const kg=c.s.kg=(c.s.kg||0)+(c.a?c.dt*c.d.speed*(2+.63*sin(c.t)):0)
      c.meter=[kg,60,90,100];c.read=round(kg)+' kg · '+speed(c);c.progress=clip(kg/90)
      if(kg>92)return c.fail('超过捕捞限额')
      if(c.B&&kg>=60&&kg<=90){c.bag.kg=kg;return c.pass('网口锁闭')}
    }),
    phase('吊网起鱼','crate','按住 F 绞网，温度接近上限时改按 Y 冷却。','绞盘','水冷',c=>{
      const hot=c.s.hot=max(0,(c.s.hot||0)+c.dt*(c.b?-.75:c.a?.48:-.17))
      c.meter=[hot,0,.8,1,'hot'];c.read=round(c.bag.kg)+' kg · 绞盘温度 '+pct(hot)
      if(hot>=1)return c.fail('绞盘过热停机')
      if(fill(c,c.a&&!c.b,c.bag.kg/19))return done(c,'渔获安全入舱')
    })),
  lifeboat:job('落水者急援','从上风侧减速接近，瞄准漂移目标抛圈，再回收救生索。',
    phase('侧向接近','rescue','向右接近救生筏，减至 12–32 km/h，勿停船。','','',c=>
      steer(c,10,5,3.33,8.89,1.1,'已到达抛投距离')),
    phase('救生圈瞄准','rescue','准星进入 40–60% 时按 F 抛圈，有三次机会。','抛救生圈','',c=>{
      const a=watch(c,1.06);c.meter=[a,.4,.6,1];c.progress=a;c.read='准星 '+pct(a)+(abs(a-.5)<=.1?' · 投！':'')
      if(c.A){
        if(abs(a-.5)>.1)return warning(c,'救生圈漂出范围')
        return done(c,'落水者抓住救生圈')
      }
    }),
    phase('牵引回收','rescue','慢速保持在 22 km/h 以下，左右手轮替拉索。','左手','右手',c=>{
      if(c.d.speed>6.11){c.read=speed(c)+' · 先减速';return}
      return sequence(c,'FYFYFY','左','右','全员获救','拉索滑脱')
    })),
  ferry:job('岛际短驳','核验车辆，带载横渡，减速靠岸放下跳板。',
    phase('车道放行','dock','按候车顺序让大小车辆交替上船。','小车','货车',c=>
      sequence(c,'FYFFY','小','货','旅客与车辆到齐','装载超出配平计划')),
    phase('到岸减速','dock','左转对准栈桥，减速至 4 km/h 以下并停稳。','','',c=>
      berth(c,-10,1.11,1.24,'栈桥对正')),
    phase('接岸跳板','dock','按住 F 调低跳板，岸高差在 ±10 cm 时按 Y 接岸。','放板','搭接',c=>{
      const s=c.s
      s.ramp=clip((s.ramp||0)+c.dt*(c.a?.34:-.065))
      const gap=78-100*s.ramp+5*sin(1.45*c.t)
      c.meter=[gap+30,20,40,115];c.read='跳板高差 '+round(gap)+' cm';c.progress=clip(1-abs(gap)/78)
      if(c.B&&abs(gap)<10&&c.d.speed<1.12)return done(c,'车辆开始离船')
      if(gap< -20)return c.fail('跳板低于栈桥')
    })),
  paddle:job('汽轮班次','配水升汽，开明轮赶潮，再泄压滑行。',
    phase('锅炉配水','beacon','F 加水、Y 排水，将水位调到 55–72%。','进水','排水',c=>{
      const v=adjust(c,15,31);c.meter=[v,55,72,100];c.read='锅炉水位 '+round(v)+'%'
      if(fill(c,v>55&&v<72,.85,.55)){c.bag.water=v;return c.pass('蒸汽已备妥')}
    }),
    phase('明轮赶潮','flag','进入右水道后按 F 开明轮，累计推进 30 m。','开轮','',c=>{
      const s=c.s,on=mark(c,7,5)
      if(c.A&&on&&!s.open){s.open=true;s.fuel=c.bag.water;c.act()}
      if(!s.open)return
      s.fuel-=c.dt*4
      s.run=(s.run||0)+(on&&!c.d.reverse?c.d.speed*c.dt:0)
      c.read+=' · '+round(s.run)+' / 30 m · 水位 '+round(s.fuel)+'%'
      c.progress=clip(s.run/30)
      if(s.fuel<10)return c.fail('锅炉缺水，明轮停转')
      if(s.run>=30)return c.pass('驶过潮头')
    }),
    phase('轮机泄压','buoy','按住 Y 降压，指针回到 12–26% 时按 F 封阀。','封阀','排汽',c=>{
      const s=c.s
      const v=s.pressure=clip((s.pressure??.91)+c.dt*(c.b?-.26:.058))
      c.meter=[v,.12,.26,1];c.read='余压 '+pct(v);c.progress=1-v
      if(c.A&&v>=.12&&v<=.26)return c.pass('轮机转入滑行')
      if(!v)return c.fail('汽压耗尽')
    })),
  clipper:job('三桅借风','依次升起前帆和主帆，待阵风转弱后张开顶帆。',
    phase('双桅升帆','flag','各拉一组升帆索，前帆不得落后主帆超过两档。','前帆','主帆',c=>{
      const s=c.s
      s.fore=min(4,(s.fore||0)+Number(!!c.A));s.main=min(4,(s.main||0)+Number(!!c.B))
      c.read='前帆 '+s.fore+'/4 · 主帆 '+s.main+'/4';c.progress=(s.fore+s.main)/8
      if(s.main-s.fore>2)return c.fail('前索缠绕，升帆中断')
      if(c.progress>=1)return c.pass('双桅吃风')
    }),
    phase('阵风顶帆','flag','阵风降到 30% 以下时按 Y 展开顶帆。','','展顶帆',c=>{
      const v=watch(c,1.15,3)
      c.meter=[v,0,.3,1];c.progress=1-v;c.read='阵风 '+pct(v)
      if(c.B){if(v>.3)return warning(c,'帆角破裂');return done(c,'顶帆展开')}
    }),
    phase('顺风驶离','buoy','沿左侧航线航行 35 m，保持 28 km/h 以上。','','',c=>{
      const on=mark(c,-10,5)
      const run=c.s.run=(c.s.run||0)+(on&&!c.d.reverse&&c.d.speed>7.77?c.d.speed*c.dt:0)
      c.read+=' · '+speed(c)+' · '+round(run)+' m'
      c.progress=clip(run/35)
      if(run>=35)return c.pass('顺风穿过海峡')
    })),
  hover:job('浅滩越障','充起围裙气垫，以增压冲过沙洲，再减速放气驻停。',
    phase('充起气垫','buoy','按住 F 充气，75–94% 时按 Y 关阀。','充气','关阀',c=>{
      const q=c.s.air=clip((c.s.air||0)+c.dt*(c.a?.292:-.037))
      c.meter=[q,.75,.94,1];c.read='气垫压力 '+pct(q);c.progress=q
      if(q>=1)return c.fail('围裙压力过高')
      if(c.B&&q>=.75&&q<=.94){c.bag.air=q;return c.pass('气垫成形')}
    }),
    phase('沙洲突进','flag','向右对准标旗，按 F 增压。以 56 km/h 以上穿越 34 m。','风扇增压','',c=>{
      const on=mark(c,9,5)
      if(c.A&&!c.s.go){c.s.go=true;c.act()}
      if(c.s.go){
        c.bag.air-=.056*c.dt
        c.s.run=(c.s.run||0)+(on&&!c.d.reverse&&c.d.speed>15.55?c.d.speed*c.dt:0)
        c.progress=clip(c.s.run/34)
        if(c.bag.air<.18)return c.fail('气垫失压，搁浅在沙洲')
        if(c.progress>=1)return c.pass('越过沙洲')
      }
      c.read+=' · '+speed(c)+' · 余压 '+pct(c.bag.air)
    }),
    phase('滩头驻停','dock','先减至 16 km/h 以下，再按住 Y 释放剩余气压。','','放气',c=>{
      if(c.b&&c.d.speed>7)return c.fail('高速落裙损坏')
      if(c.b&&c.d.speed<4.45)c.bag.air=max(0,c.bag.air-.24*c.dt)
      c.read=speed(c)+' · 余压 '+pct(c.bag.air);c.progress=1-c.bag.air
      if(!c.bag.air)return c.pass('平稳驻停')
    })),
  kayak:job('涡流节拍','交替入桨，压弯绕浮标，借双桨冲出回流区。',
    phase('交替桨频','buoy','左桨起步，两次入桨相隔 0.35–1.5 秒，连续六桨。','左桨','右桨',c=>{
      const s=c.s
      s.n??=0
      if(c.t-s.last>1.5)s.n=0
      c.read=(s.n%2?'右':'左')+'桨 · '+s.n+'/6'
      c.progress=s.n/6
      if(!c.A&&!c.B)return
      if((s.n%2?!c.B:!c.A)||c.t-s.last<.35){s.n=0;s.last=undefined;return}
      s.last=c.t
      if(++s.n===6)return c.pass('进入巡航桨频')
    }),
    phase('绕标压弯','buoy','向左绕标。到达左航道后按住右桨支撑 1 秒。','','右桨支撑',c=>{
      const on=mark(c,-10,5)
      if(fill(c,on&&c.b,1,.5))return c.pass('通过涡流外缘')
    }),
    phase('双桨脱流','flag','驶回中线，按 F 发起双桨冲刺，保持 18 km/h 以上。','双桨冲刺','',c=>{
      if(c.A&&c.d.action<.02)c.act()
      return steer(c,0,5,5,99,.9,'冲出回流带',c.d.boost>.2)
    })),
  trimaran:job('单翼掠海','压低迎风舷，抬起侧翼，再从另一舷接管。',
    phase('移舷压载','flag','F 或 Y 横移乘员，把横倾修到右倾 8–14°。','向左','向右',c=>{
      const heel=adjust(c,-4,-11,-22,22)+sin(c.t)*1.4
      c.meter=[heel+24,32,38,48];c.read='右倾 '+heel.toFixed(1)+'°'
      if(fill(c,heel>8&&heel<14,1,.4)){c.bag.heel=heel;return c.pass('迎风舷变轻')}
    }),
    phase('抬翼加速','flag','驶入左侧航线，以 50 km/h 以上按 F 抬翼。','抬侧翼','',c=>{
      const on=mark(c,-8,5)
      c.read+=' · '+speed(c)
      if(on&&c.A&&c.d.speed>13.89)return done(c,'单侧浮体离水')
    }),
    phase('换舷落翼','buoy','右转换舷并按 F 向左压载，横倾回到 ±4°。','向左','向右',c=>{
      const on=mark(c,9,5)
      const a=adjust(c,c.bag.heel,-9,-20,20)+9*c.d.turn
      c.meter=[a+30,26,34,60];c.read+=' · 右倾 '+a.toFixed(1)+'°'
      if(abs(a)>23)return c.fail('转向过猛，侧翼触水')
      if(fill(c,on&&abs(a)<4,1.4,.25))return c.pass('三体恢复平衡')
    })),
  cargo:job('货柜转运','重载船慢速靠泊，定位吊具，避开吊摆完成装卸。',
    phase('重载减速','dock','靠近右舷码头，先调整航向再减速到 5 km/h 以下。','','',c=>
      berth(c,9,1.4,1.3,'装卸位已对正')),
    phase('横移吊具','crate','F 左移，Y 右移。让吊钩停在货柜中心 ±0.5 m。','吊具左移','吊具右移',c=>{
      const off=adjust(c,-4.2,-2,-6,6)
      c.meter=[off+6,5.5,6.5,12];c.read='吊钩偏差 '+off.toFixed(1)+' m'
      if(fill(c,abs(off)<.5,.83,.9)){c.bag.error=off;return done(c,'吊具锁定货柜')}
    }),
    phase('抑摆落箱','crate','按住 F 放低货柜。到底后等摆幅小于 0.3 m 再按 Y。','下放','解锁',c=>{
      const swing=.84*sin(1.66*c.t)*Math.exp(-.114*c.t)+c.bag.error*.2
      const low=fill(c,c.a,2.7)
      c.meter=[swing+1,.7,1.3,2];c.read='高度 '+(6*(1-c.progress)).toFixed(1)+' m · 吊摆 '+abs(swing).toFixed(2)+' m'
      if(c.B&&low){if(abs(swing)>.3)return c.fail('货柜碰撞舱口');return c.pass('货柜落位')}
    })),
  icebreaker:job('极夜开道','探照冰层薄弱处，蓄速破冰，再拓宽安全水道。',
    phase('照明探冰','ice','F 开探灯。在束光覆盖率超过 70% 时按 Y 标记裂口。','探照','标记',c=>{
      if(c.A){c.act();c.s.lit=c.t}
      const beam=c.t-c.s.lit<4?watch(c,1.76):0
      c.meter=[beam,.7,1,1];c.progress=beam;c.read='照明覆盖 '+pct(beam)
      if(c.B&&beam>.7){c.bag.slit=beam>.88?9:-9;return c.pass('已标记薄冰')}
    }),
    phase('破冰冲程','ice','对准标记，加速至 34 km/h 以上，按住 F 破冰。','破冰','',c=>
      steer(c,c.bag.slit,5,9.44,99,1.7,'已打开裂口',c.a)),
    phase('扫清浮冰','buoy','转向另一侧拓宽航道，依次按提示向两岸发出通航信号。','左岸','右岸',c=>{
      if(!mark(c,-c.bag.slit,5))return
      return sequence(c,c.bag.slit>0?'YFF':'FYY','左','右','航道恢复通行','撤回通航许可',true)
    }))
}
