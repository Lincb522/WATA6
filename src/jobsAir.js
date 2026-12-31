// All distances are in the guided flight frame, y is relative to the pilot.
// Approach gates stand still in the world. A missed approach gets another
// approach at the same altitude, never a moving goalpost or a forced teleport.
const {round,abs,min,max,cos,sin,hypot}=Math
const clamp=(v,a=0,b=1)=>max(a,min(v,b))
const pct=v=>round(clamp(v)*100)+'%'
const job=(title,brief,...stages)=>({title,brief,stages})
const step=(name,art,hint,a,b,tick,time=60)=>({name,art,hint,a,b,tick,time})
const finish=(c,note)=>{c.act();return c.pass(note)}
const target=(c,lane,dy=0,dx=72)=>{c.target={dx,dy,lane}}
const speed=d=>round(3.6*d.speed)+' km/h'
const tickle=(t,rate)=>50-50*cos(t*rate)
function feedback(c,v,lo,hi,scale=100){
  c.meter=[v,lo,hi,scale]
  return v>=lo&&v<=hi
}
function fill(c,ok,seconds,loss=0){
  c.s.fill=clamp((c.s.fill||0)+c.dt*(ok?1:-loss)/seconds)
  c.progress=c.s.fill
  return c.progress>=1
}
function miss(c,reason,limit=3){
  c.s.bad=(c.s.bad||0)+1
  c.s.warn=c.t+1.06
  if(c.s.bad>=limit)return c.fail(reason)
}
function servo(c,start,rate,lo=0,hi=100){
  const diff=(c.A?max(.054,c.dt):c.a?c.dt:0)-(c.B?max(.054,c.dt):c.b?c.dt:0)
  return c.s.v=clamp((c.s.v??start)+rate*diff,lo,hi)
}
function vector(c,z,rise,dx=80,rz=13,ry=10){
  const d=c.d,s=c.s
  s.goal??=clamp(d.alt+rise,-17,d.wide?1632:28)
  const lateral=z-d.lane,dy=s.goal-d.alt
  target(c,z,dy,dx)
  c.read=(abs(lateral)<rz?'对正':(lateral>0?'右移':'左移')+round(abs(lateral))+'m')+' · '+
    (abs(dy)<ry?'等高':(dy>0?'升':'降')+round(abs(dy))+'m')
  return abs(lateral)<rz&&abs(dy)<ry
}
function gate(name,art,lane,up,button,hint,note,act=false,require=null){
  return step(name,art,hint,button,'',c=>{
    const {s,d}=c
    const distance=max(100,d.speed*7.7)
    s.range??=distance
    s.at??=s.range
    const x=s.at-c.travel
    const line=vector(c,lane,up,x)
    const ready=line&&x<max(45,d.speed*1.95)&&x>=-12&&(!require||require(c))
    c.read+=' · '+(ready?button?'按 F':'通过':round(max(0,x))+'m')
    c.progress=clamp(1-max(0,x)/s.range)
    if(ready&&(!button||c.A))return act?finish(c,note):c.pass(note)
    if(x< -12){
      s.at=c.travel+distance
      if((s.bad||0)<2)c.hint='下一座标志已亮起。'+hint
      return miss(c,'错过三次进场窗口')
    }
  },92)
}
function order(c,keys,first,second,note,fail,act=false){
  const s=c.s;s.i??=0
  c.read=[...keys].map((k,i)=>i<s.i?'✓':k==='F'?first:second).join(' › ')
  if(s.warn>c.t)c.read='顺序不符 · 错误 '+s.bad+'/3'
  c.progress=s.i/keys.length
  if(!c.A&&!c.B)return
  if((c.A?'F':'Y')!==keys[s.i])return miss(c,fail)
  if(++s.i===keys.length)return act?finish(c,note):c.pass(note)
}
function stable(c){return abs(c.d.bank)<.13&&abs(c.d.vertical)<3.4}
function hold(c,band,time,note){
  const ok=vector(c,...band)
  c.read+=' · '+(stable(c)?pct(c.s.fill||0):'松杆回稳')
  if(fill(c,ok&&stable(c),time,.32))return c.pass(note)
}

export const airJobs={
  plane:job('穿环横滚','对准表演线，做整周横滚，在观众席前恢复平飞。',
    gate('进入表演线','ring',-22,22,'','向左上方飞，穿过第一枚空中环。','已进表演区'),
    step('横滚时机','ring','进度进入 58–86% 时按 F 横滚。按住 Y 放慢节拍。','横滚','慢拍',c=>{
      const s=c.s
      const p=tickle(s.clock=(s.clock||0)+c.dt*(c.b?.45:1),1.75)
      const on=feedback(c,p,58,86)
      c.progress=p/100;c.read='入滚窗口 '+round(p)+'% · '+(on?'横滚！':'等候')
      if(c.A){if(!on)return miss(c,'滚转错过表演节拍');c.bag.roll=c.d.t;return finish(c,'整周横滚开始')}
    }),
    step('改出横滚','flag','驶向右下方标旗。横滚结束后松开摇杆平飞两秒。','','',c=>{
      if(c.d.t-c.bag.roll<1.6){c.read='横滚中 · 保持航向';return}
      return hold(c,[21,-21],2,'水平改出')
    })),
  jet:job('峰顶截线','开启加力追上高速靶机，限制热负荷，再脱离尾流。',
    step('雷达锁定','drone','向右上方追踪无人机，按住 F 锁定 1.5 秒。','锁定','',c=>{
      const on=vector(c,24+7*sin(.6*c.t),28,126)
      if(fill(c,on&&c.a,1.5,.5)){c.bag.lead=98;return c.pass('锁定航向')}
    }),
    step('高速追平','drone','按 F 加力并按住油门追赶。温度高于 80% 时按住 Y 冷却。','加力','冷却',c=>{
      const {d,s}=c
      if(c.A&&d.action<.01)c.act()
      s.heat=max(0,(s.heat||0)+c.dt*(c.b?-.37:.239*d.boost+.063*d.throttle-.038))
      c.bag.lead=max(0,c.bag.lead+c.dt*(46-d.speed))
      target(c,d.lane+8,1,12+c.bag.lead)
      c.progress=clamp(1-c.bag.lead/98)
      c.read='落后 '+round(c.bag.lead)+' m · 热负荷 '+pct(s.heat)
      feedback(c,s.heat*100,0,80)
      if(s.heat>=1)return c.fail('加力喷口过热')
      if(!c.bag.lead)return c.pass('并飞取样完成')
    }),
    gate('侧向脱离','ring',-27,-22,'','松开加力，向左下方穿环脱离尾流。','脱离完成')),
  heli:job('雪夜搜救','扫过雪坡锁定反光点，引导救援小组抵达。',
    step('探灯扫坡','flare','F 打开探灯，反光强度超过 75% 时按 Y 标记。','探灯','标记',c=>{
      if(c.A){c.s.lit=c.t;c.act()}
      const q=c.t-c.s.lit<4.6?tickle(c.t,1.7):0
      c.read='反光强度 '+round(q)+'%';c.progress=q*.01
      if(feedback(c,q,75,100)&&c.B){c.bag.slope=q>88?23:-23;return c.pass('反光点已标记')}
    }),
    step('下探雪坡','rescue','指向标记，下降至同一高度，松杆稳定 2 秒。','','',c=>
      hold(c,[c.bag.slope,-27,52,11,7],2,'救生筏在正前方')),
    step('灯光指路','beacon','按搜救队给出的短、长光码发信，引导地面队。','短亮','长亮',c=>
      order(c,'FFYFY','短','长','搜救队已到达','误导了地面队',true))),
  balloon:job('峡谷热气流','预热气囊，攀升越过山脊，再用排气阀调整浮力。',
    step('预热气囊','cloud','按住 F 预热。温度进入 78–94°C 时松手按 Y。','燃烧','封阀',c=>{
      const h=c.s.temp=max(15,(c.s.temp??26)+c.dt*(c.a?17:-2.6))
      c.read='气囊温度 '+round(h)+'°C';c.progress=clamp(h/90)
      if(h>=105)return c.fail('气囊过热')
      if(feedback(c,h,78,94,110)&&c.B&&!c.a){c.bag.hot=h;return finish(c,'气囊充足')}
    }),
    step('越过山脊','cloud','按 ↑ 升入上方气流。低于 42°C 时按住 F 补热。','补热','',c=>{
      const on=vector(c,0,37,50,22,7)
      c.bag.hot=clamp(c.bag.hot+c.dt*(c.a?13:-4.8),0,99)
      c.read+=' · '+round(c.bag.hot)+'°C'
      if(fill(c,on&&c.bag.hot>=42,1))return c.pass('越过分水岭')
    }),
    step('中性浮力','flag','按住 Y 排气，F 补热。将气囊稳定在 35–46°C。','补热','排气',c=>{
      const v=servo(c,c.bag.hot,17)
      c.read='气囊温度 '+round(v)+'°C'
      if(fill(c,feedback(c,v,35,46),1.85,.46))return c.pass('浮力平衡')
    })),
  blimp:job('山谷巡播','校准吊舱俯仰，驶入播音线，定向播出赛事通告。',
    step('吊舱调平','beacon','F 压低头部，Y 抬升。把俯仰误差调回 ±2°。','压头','抬头',c=>{
      const v=servo(c,11,-7,-19,19)+.71*sin(c.t)
      c.read='吊舱俯仰 '+v.toFixed(1)+'°'
      if(fill(c,abs(v)<2,1.65,.4))return c.pass('吊舱已配平')
    }),
    gate('抢占播音位','beacon',21,17,'增压','向右上方飞，接近信标后按 F 增压进场。','进入播音线',true),
    step('双区广播','flag','先按住 F 覆盖西区，再按住 Y 覆盖东区，各 45 m。','西区','东区',c=>{
      const s=c.s
      s.west=min(45,(s.west||0)+(c.a?c.d.speed*c.dt:0))
      s.east=min(45,(s.east||0)+(s.west>=45&&c.b?c.d.speed*c.dt:0))
      c.read='西 '+round(s.west)+' m · 东 '+round(s.east)+' m'
      c.progress=(s.west+s.east)/90
      if(c.progress>=1)return c.pass('两区播音完成')
    })),
  glider:job('无动力越岭','寻升力、展翼蓄能，再松油滑过背风坡。',
    step('找热柱','cloud','向左进入上升热柱，按住 F 感测核心气流。','测升力','',c=>{
      const on=vector(c,-23,23,60,10,9)
      const lift=max(0,1-hypot(c.target.lane-c.d.lane,c.target.dy)/23)
      c.read+=' · 升力 '+pct(lift)
      if(fill(c,on&&c.a,1.7,.31)){c.bag.lift=.35+.24*lift;return c.pass('定位热柱核心')}
    }),
    step('抬翼储能','cloud','按 F 展翼，再按 ↑ 爬升。储能达到 85% 后松杆。','展翼','',c=>{
      if(c.A&&!c.s.open){c.s.open=true;c.act()}
      if(c.s.open)c.bag.lift=clamp(c.bag.lift+c.dt*(.41*c.d.climb-.007))
      c.read='势能 '+pct(c.bag.lift)+(c.bag.lift>=.85?' · 松杆':'')
      c.progress=c.bag.lift
      if(c.progress>=.85&&abs(c.d.vertical)<4)return c.pass('达到滑翔高度')
    }),
    step('静默滑翔','flag','不加油，向右飞，平稳滑翔 95 m。大幅转弯会损耗储能。','','',c=>{
      const on=vector(c,18,0,79,16,23)
      c.bag.lift-=c.dt*(.022+.072*abs(c.d.turn))
      const gas=c.drive.has('gas')||c.d.throttle>.64
      c.read+=' · 储能 '+pct(c.bag.lift)+(gas?' · 松油':'')
      if(c.bag.lift<=0)return c.fail('滑翔储能耗尽')
      c.s.glide=(c.s.glide||0)+(on&&!gas?c.dt*c.d.speed:0)
      c.progress=clamp(c.s.glide/95)
      if(c.progress>=1)return c.pass('无动力跨越山脊')
    })),
  j35:job('海军蓝编队','校验机翼联锁，跟随领机换位，精确保持编队间隔。',
    step('外翼联锁','drone','按检查单依次验证左右翼锁定传感器。','左翼锁','右翼锁',c=>
      order(c,'FYYF','左','右','外翼联锁自检完成','翼锁反馈异常',true)),
    gate('换位切入','drone',-25,24,'报位','领机在左上方。接近后按 F 报告编队位置。','加入编队'),
    step('伴飞间隔','drone','靠近右侧僚机。F 调近、Y 拉开，保持间隔 32–44 m。','调近','拉开',c=>{
      const gap=servo(c,68,-15,9,99)
      const on=vector(c,18,0,gap,13,14)
      c.read+=' · 间隔 '+round(gap)+' m'
      if(gap<13)return c.fail('间隔过小，编队解散')
      if(fill(c,feedback(c,gap,32,44)&&on,2.3,.43))return c.pass('编队交接完成')
    })),
  f35:job('定点悬停','锁定空中坐标，启动升力风扇，低速稳定后转平飞。',
    step('标定悬停点','beacon','向右下方机位靠拢，回正机翼并松杆。','','',c=>
      hold(c,[22,-24,80],1.3,'悬停点已标定')),
    step('升力风扇','runway','按 F 转换喷口。速度低于 32 km/h 时按住 Y 记录。','悬停','记速',c=>{
      if(c.A&&c.d.action<.01){c.s.fan=true;c.act()}
      const v=c.d.speed*3.6
      c.read=speed(c.d)+' · 风扇 '+pct(c.d.action);feedback(c,v,0,32,164)
      if(fill(c,c.s.fan&&c.b&&v<32&&stable(c),.89,.12))return c.pass('低速悬停合格')
    }),
    step('转换平飞','cloud','等待风扇停转，按 ↑ 上升离开悬停点，恢复 108 km/h。','','',c=>{
      const on=vector(c,18,27,81,28,11)
      c.read+=' · '+speed(c.d)
      if(fill(c,on&&c.d.speed>=30&&c.d.action<.05,.9))return c.pass('转换完成')
    })),
  biplane:job('双色烟环','接通烟路，进入拉环区，按上升和下降半圈切换烟色。',
    step('通烟测试','flare','按提示依次接通烟路和烟油泵。','烟路','油泵',c=>
      order(c,'FYF','烟路','泵','双色烟路畅通','烟路接错')),
    gate('入环点','ring',22,-22,'拉环','从右下方靠近表演环，按 F 释放彩烟并拉环。','拉环开始',true),
    step('双色接力','flare','上半圈按 F，后半圈按 Y。错过时按 F 重新拉环。','上半圈','下半圈',c=>{
      const u=c.d.pulse
      if(u>=.99&&c.A){c.act();c.s.first=false;return}
      c.progress=u;c.read=u>=.99?'按 F 再拉一环':u<.5?(c.s.first?'红烟已接通':'按 F 放红烟'):'按 Y 放蓝烟'
      if(c.A&&u<.5)c.s.first=true
      if(c.B&&u>=.5&&u<.99&&c.s.first)return c.pass('双色烟环闭合')
    })),
  floatplane:job('高山湖接驳','沿浮标下滑，校准水舵，抬舵后重新爬升。',
    gate('浮标进近','buoy',-19,-36,'','向左下方飞，对准湖口浮标线。','到达水上滑行线'),
    step('水舵对中','buoy','F 左舵，Y 右舵。将水舵偏角减至 ±3° 后稳住。','左舵','右舵',c=>{
      const v=servo(c,16,-12,-25,25)+2*sin(c.t*1.25)
      c.read='水舵偏角 '+v.toFixed(1)+'°';target(c,c.d.lane+v,-3,42)
      if(fill(c,abs(v)<3,1.7,.76))return c.pass('水舵已回中')
    }),
    step('抬舵复飞','cloud','按 F 抬起水舵，向右上方复飞并提升空速到 90 km/h。','抬水舵','',c=>{
      if(c.A&&!c.s.up){c.s.up=true;c.act()}
      const on=vector(c,20,35)
      c.read+=' · '+speed(c.d)
      if(fill(c,on&&c.s.up&&c.d.speed>=25,.63))return c.pass('飞离湖面')
    })),
  airliner:job('进近检查单','确认客舱，下降至下滑道，以放轮减速完成进近检查。',
    step('客舱确认','beacon','依次收妥餐桌、检查安全带并向机长报告。','客舱','驾驶舱',c=>
      order(c,'FFY','客舱','机长','客舱就绪','未完成客舱联锁')),
    gate('截获下滑道','runway',-22,-32,'放轮','从左下方对准跑道灯带，接近时按 F 放轮。','起落架放下',true),
    step('进近稳定','runway','松杆保持平飞。减至 124 km/h 后按 Y 确认，F 可重放轮。','再放轮','确认',c=>{
      if(c.A&&c.d.action<.01)c.act()
      const ok=stable(c)&&c.d.action>.35&&c.d.speed<34.45
      c.read=speed(c.d)+' · '+(ok?'三绿灯，按 Y':'等待减速与回稳')
      c.progress=clamp((39-c.d.speed)/5)
      if(ok&&c.B)return c.pass('稳定进近，移交塔台')
    })),
  cargojet:job('雪线空投','核验货盘，修正提前量，再确认物资落点。',
    step('货盘解锁','crate','先解尾锁，再依次解除前锁和余下的两道尾锁。','尾锁','前锁',c=>
      order(c,'FYFF','尾','前','货盘待投','货盘未解除固定')),
    step('计算投放点','crate','向右对准物资区，在提前量误差 ±30 m 内按 F 投放。','开舱空投','',c=>{
      const s=c.s,d=c.d
      s.at??=d.speed*10
      const x=s.at-c.travel,lead=d.speed*2.8
      const on=vector(c,23,0,x,13,15)
      const err=x-lead
      c.read+=' · '+(err>30?'再飞 '+round(err)+' m':err< -30?'已飞过':'按 F 投放')
      c.progress=clamp(1-abs(err)/180)
      if(c.A&&on&&abs(err)<=30){c.bag.error=err;return finish(c,'货盘离舱')}
      if(err< -31){s.at=c.travel+d.speed*9;return miss(c,'错过三次空投窗口')}
    },90),
    step('落点引导','flag','F 收短，Y 放长。调整伞绳使落点偏差保持在 ±4 m。','收伞','放伞',c=>{
      const v=servo(c,12+.24*c.bag.error,-8,-30,30)+1.5*sin(c.t)
      c.read='落点偏差 '+v.toFixed(1)+' m'
      if(fill(c,abs(v)<4,1.44,.48))return c.pass('补给落在接收区')
    })),
  tiltrotor:job('转换走廊','同步双短舱，完成旋翼倾转，增速离开转换走廊。',
    step('短舱同步','drone','交替按 F 和 Y，各转到 90°，角差不能超过 30°。','左短舱','右短舱',c=>{
      const s=c.s
      s.left=min(90,(s.left||0)+(c.A?15:0));s.right=min(90,(s.right||0)+(c.B?15:0))
      c.read='左 '+s.left+'° · 右 '+s.right+'°';c.progress=(s.left+s.right)/180
      if(abs(s.left-s.right)>30)return c.fail('短舱不同步')
      if(c.progress===1)return c.pass('双短舱同步')
    }),
    gate('倾转窗口','cloud',-20,22,'倾转','进入左上方转换区，按 F 倾转旋翼。','短舱转入前飞',true),
    step('固定翼接管','ring','加油至 116 km/h 以上，飞入右侧走廊并按住 Y。','','锁定前飞',c=>{
      const on=vector(c,22,0,81,13,16)
      c.read+=' · '+speed(c.d)
      if(fill(c,on&&c.d.speed>32.2&&c.b,1.25,.33))return c.pass('固定翼接管升力')
    })),
  autogyro:job('自转旋翼课','建立转速，从下沉气流中拉起，再稳定转子。',
    step('旋翼预转','flag','按住 F 加速转子，转速 290–340 转时松开并按 Y 脱开。','预转','离合',c=>{
      const q=c.s.rpm=max(84,(c.s.rpm||84)+(c.a?77:-8)*c.dt)
      c.read='转子 '+round(q)+' rpm';c.progress=clamp(q/340)
      if(q>390)return c.fail('旋翼超速')
      if(feedback(c,q,290,340,390)&&c.B&&!c.a){c.bag.rpm=q;return c.pass('进入自转')}
    }),
    step('下沉区拉起','cloud','先按 ↓ 建立 4 m/s 以上下降率，再按 F 增升。','拉起','',c=>{
      c.read='下降率 '+(-c.d.vertical).toFixed(1)+' m/s'
      c.progress=clamp(-c.d.vertical/4)
      if(c.A&&-c.d.vertical>=4)return finish(c,'旋翼增升')
    }),
    step('转速修整','beacon','按 ↑ 恢复高度，用 F 加速、Y 降速，稳住 235–270 转。','增转','降转',c=>{
      const v=servo(c,c.bag.rpm,45,100,400),on=vector(c,0,21,50,22,11)
      c.read+=' · '+round(v)+' rpm'
      if(fill(c,feedback(c,v,235,270,400)&&on,1,.45))return c.pass('自转平稳')
    })),
  canard:job('交叉翻飞','先向左滚入，再反向穿越高门。以连续翻飞为表演收尾。',
    gate('左低门','ring',-26,-23,'翻飞','向左下方接近，进环前按 F 翻飞。','低门通过',true),
    gate('右高门','ring',27,42,'反向翻飞','立刻向右爬升，进环前按 F 再翻飞。','高门通过',true),
    step('节拍收尾','flag','等上一圈结束，指针每次到达 60–90% 按 Y，共两圈。','','滚转',c=>{
      const s=c.s
      const p=tickle(c.t,1.591)
      s.n??=0
      const ok=feedback(c,p,60,90)&&c.d.action<.01
      c.read='滚转 '+s.n+'/2 · '+(ok?'按 Y':c.d.action>.01?'等待改出':'等待节拍')
      c.progress=s.n/2
      if(c.B&&ok){c.act();if(++s.n>=2)return c.pass('连续翻飞完成')}
    })),
  flyingwing:job('无尾测绘','收束测绘波束，展开扰流板限速，补齐相邻条带。',
    step('校准波束','radar','F 收窄，Y 展宽。把波束角校准到 18–24°。','收窄','展宽',c=>{
      const q=servo(c,47,-17,0,60)
      c.read='波束角 '+round(q)+'°'
      if(fill(c,feedback(c,q,18,24,60),1.33,.52)){c.bag.width=q;return c.pass('测绘波束就绪')}
    }),
    step('减速采样','radar','左移对准扫描带。按 F 开扰流板，限速 128 km/h 以下采样。','扰流板','',c=>{
      const on=vector(c,-22,0,100,14,15)
      if(c.A&&c.d.action<.01)c.act()
      c.read+=' · '+speed(c.d)
      if(fill(c,on&&c.d.speed<35.56&&c.d.action>.23,1.41))return c.pass('首条测线完成')
    }),
    step('补测相邻带','radar','转入右测线，回正机翼，按住 Y 采样 100 m。','','测绘',c=>{
      const on=vector(c,c.bag.width,0,100,14,15)
      const m=c.s.scan=(c.s.scan||0)+(on&&stable(c)&&c.b?c.d.speed*c.dt:0)
      c.read+=' · '+round(m)+' / 100 m';c.progress=clamp(m/100)
      if(m>=100)return c.pass('条带拼接完成')
    })),
  rescue:job('双桨山地吊救','下降至接驳点，放索锁扣，再控速收绞车。',
    gate('接近伤员','rescue',-24,-26,'放救生索','左下方接近救援点，在收索区按 F 放索。','救生索已放出',true),
    step('垂索入扣','rescue','F 加长绳索，Y 收回。将吊钩和救生篮的距离缩到 1 m 内。','放索','收索',c=>{
      const l=servo(c,3,4,0,24),h=15+.77*sin(1.92*c.t)
      target(c,c.d.lane,-h,26)
      c.read='索长 '+l.toFixed(1)+' m · 目标 '+h.toFixed(1)+' m'
      if(fill(c,abs(l-h)<1,1.25,.34)){c.bag.length=l;return c.pass('救生篮已锁扣')}
    }),
    step('收回救生篮','rescue','按住 F 绞升。张力接近 90% 时松开，按 Y 卸力。','绞升','卸力',c=>{
      const s=c.s
      s.load=max(0,(s.load||0)+c.dt*(c.b?-.89:c.a?.52:-.26))
      if(c.a&&!c.b)c.bag.length=max(0,c.bag.length-3.74*c.dt)
      c.read='余绳 '+c.bag.length.toFixed(1)+' m · 张力 '+pct(s.load)
      feedback(c,s.load*100,0,89);c.progress=clamp(1-c.bag.length/16)
      if(s.load>=1)return c.fail('绞车过载')
      if(!c.bag.length)return c.pass('救援完成')
    })),
  solar:job('追光续航','攀出云层，校准跟踪器，将日照转换为续航里程。',
    gate('云上展翼','cloud',21,39,'展开电池翼','向右上方飞出云层，按 F 展开太阳能翼。','光伏翼展开',true),
    step('采光充电','beacon','F 增角、Y 减角，使光伏翼对准太阳 ±8° 并充电。','增角','减角',c=>{
      const v=servo(c,9,21,0,90),sun=43+11*sin(c.t*.4)
      c.read='翼角 '+round(v)+'° · 太阳 '+round(sun)+'°'
      if(fill(c,feedback(c,v,sun-8,sun+8,90),3.42,.05)){c.bag.energy=1;return c.pass('电池组已充满')}
    }),
    step('节能航段','flag','松开油门，平飞 140 m。大幅爬升和转弯会消耗额外电量。','','',c=>{
      const d=c.d
      c.bag.energy-=c.dt*(.051+.199*abs(d.climb)+.085*abs(d.turn)+(c.drive.has('gas')?.164:0))
      c.read='电量 '+pct(c.bag.energy)+' · 剩余 '+round(max(0,140-c.travel))+' m'
      c.progress=clamp(c.travel/140)
      target(c,d.lane,0,140-c.travel)
      if(c.bag.energy<.1)return c.fail('电量不足以继续巡航')
      if(c.travel>=140)return c.pass('日照续航达标')
    }))
}
