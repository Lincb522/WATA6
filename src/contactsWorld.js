// Route-relative metres, s, kg. Rendering and collision evaluation read the
// same immutable traffic schedules, including phase wrapping and deflections.
// There are no Three.js or solver objects in the recorded travel frames.
import {clamp,cos,mix,sin,smooth} from './model.js'

const {abs,min,max,exp,sqrt,hypot,sign,round}=Math
const limit=(x,a,b)=>min(b,max(a,x))
const sides=[-1,1]
let sessions=new Map()
// A manual preheat can visit more than the 32 retained collision worlds.
// Isolate those transient traffic schedules from the paused player's journey.
export function temporaryContacts(){
 const active=sessions
 sessions=new Map()
 return ()=>{sessions=active}
}
let serial=0
export function contactId(){return ++serial}
export const worldFor=d=>sessions.get(d?.contactsId)
const surfaces={
 // restitution, coefficient of friction, damage multiplier
 steel:[.23,.33,1],stone:[.14,.56,1.17],wood:[.38,.42,.62],rubber:[.57,.61,.31],
 ice:[.41,.14,.85],fabric:[.12,.29,.34],alloy:[.35,.28,.83],rope:[.057,.21,.3]
}
const catalogue={
 van:['配送车','steel',1610,4.49,1.88,1.86],
 pickup:['巡检车','steel',1990,4.78,1.72,1.94],
 cone:['反光锥','rubber',6,.526,.82,.526],
 crate:['木箱','wood',63,1.09,1.12,1.14],
 rail:['防撞护栏','steel',Infinity,2250,.79,.18],
 curb:['海堤护栏','stone',Infinity,750,.85,.26],
 barrier:['防撞墩','stone',Infinity,2.62,.92,.81],
 buoy:['航道浮标','rubber',652,2.21,4.34,2.21],
 cutter:['领航艇','steel',4100,9.73,3.46,3.21],
 pier:['系船桩','steel',Infinity,3.32,8,3.32],
 reef:['礁岩','stone',Infinity,12,14,8.6],
 rov:['深海探测器','alloy',1870,5.4,2.48,3.1],
 cable:['潜标锚索','rope',Infinity,.21,266,.21],
 pod:['水文潜标','alloy',Infinity,2.65,3.9,2.65],
 drone:['巡检无人机','alloy',228,5.8,1.52,5.8],
 aerostat:['观测气球','fabric',451,10,13,10],
 gondola:['观测吊篮','wood',252,3.21,3.2,3.21],
 rock:['月岩','stone',Infinity,2.76,2.32,2.41],
 rover:['勘探车','alloy',1590,4.2,2.59,2.33],
 satellite:['中继卫星','alloy',3660,5.4,3.53,3.53],
 panel:['太阳帆板','alloy',640,4.34,.38,13.6],
 meteor:['小行星','stone',27600,7.8,7.3,7.7],
 ice:['冰晶碎块','ice',933,3.74,3.31,3.6],
}
export const dimensions=type=>catalogue[type].slice(3)

// Compound proxies keep clearance under wingtips and beside tapered bows.
function envelope(region,id,[l,h,w]){
  const box=(x,y,z,L,H,W)=>({c:[x,y,z],r:[L/2,H/2,W/2]})
  if(id==='bike')return [box(0,1.08,0,2.16,2.16,1.28)]
  if(region==='alps'||region==='orbit'){
    const rotor=['heli','rescue','tiltrotor','autogyro'].includes(id)
    const winged=!['blimp','balloon','capsule','rocket','starship','saucer','probe'].includes(id)
    if(!winged)return [box(0,id==='balloon'?h*.37:0,0,l*.78,h*.84,w*.78)]
    return [
      box(0,0,0,l*.94,h*.56,min(w*.56,max(.95,h*.55))),
      box(-l*.073,rotor?h*.29:0,0,l*(rotor?.44:.24),max(.29,h*.17),w*.962),
      box(-l*.361,h*.137,0,l*.192,.59*h,.39*w)
    ]
  }
  if(region==='reef'){
    const submerged=id==='sub'
    const freeboard=min(h*.72,w*.68)
    return [box(-.071*l,0,0,l*.78,freeboard,w*.921),
      box(.33*l,0,0,l*.294,freeboard*.76,w*.562),
      box(-.044*l,h*.329,0,l*.377,h*(submerged?.67:.63),w*.558)]
  }
  return [box(0,.381*h,0,.958*l,max(.91,.76*h),w*.953),
    box(-.077*l,.747*h,0,.46*l,max(.56,.42*h),w*.73)]
}

export function setupContacts(d,size){
  d.contactsId??=contactId()
  const old=worldFor(d)
  if(old&&old.vehicle===d.id)return old
  const bike=d.id==='bike',region=bike?'bike':d.region
  if(!region)return null
  size=size||[2.1,2.26,1.26]
  const session={vehicle:d.id,region,size,period:bike?278:1280,
    bounds:envelope(region,d.id,size),objects:[],seq:0}
  const objects=session.objects
  function add(type,x,y,z,v=0,dy=0,dz=0,rate=.42,attachment=null){
    const [name,material,mass,l,h,w]=catalogue[type]
    if(type==='van'||type==='pickup'||type==='rover')y+=.5*h
    const id=objects.length
    const o={id,type,name,material,mass,x,y,z,r:[l*.5,h*.5,w*.5],v,dy,dz,rate,phase:id*2.394,
      key:attachment?.key??id}
    if(attachment){o.phase=attachment.phase;o.mass=attachment.mass;o.attached=true}
    objects.push(o)
    return o
  }
  if(region==='bike'){
    for(const s of sides)add('curb',0,.4,2.491*s)
    for(const [x,z] of [[74,-1.87],[81,-1.87],[132,1.77],[173,1.85],[248,-1.87]])add('cone',x,.41,z)
    add('crate',212,.56,-1.98)
    add('buoy',99,1.16,3.36,0,.14,.21).sea=true
    add('buoy',224,1.16,-3.92,0,.17,.26).sea=true
    add('drone',173,16,-2.45,-1.36,2.47,1.22).sea=true
  }
  if(region==='mesa'){
    for(const s of sides)add('rail',0,.46,s*4.518)
    const modes=['pickup','van','pickup','van']
    for(let k=0;k<4;k++){
      const x=k*320,a=k%2?1:-1
      add(modes[k],x+178,0,-2.17,-9.61,0,.18,.293)
      add('barrier',x+229,.46,4.04*a)
      add('crate',x+136,.56,3.753*a)
      for(let i=0;i<3;i++)add('cone',x+70+4.7*i,.41,(-4.06+.218*i)*a)
    }
    add('van',288,0,2.21,13.3,0,.178,.31)
    add('pickup',904,0,2.23,13.3,0,.133,.34)
  }
  if(region==='reef'){
    for(let k=0;k<4;k++){
      const x=k*320
      for(const s of sides){
        add('buoy',x+82,1.1,8.32*s,0,.18,.34)
        add('pier',x+166,0,17.7*s)
      }
      add('reef',x+253,-3.82,(k%2?1:-1)*19.65)
      add('cutter',x+247,.69,-8.3,-6.29,.26,3.89,.132)
      if(d.id==='sub'){
        const z=(k%2?-1:1)*11.8
        add('cable',x+123,-133,z)
        for(let j=0;j<6;j++)add('pod',x+123,-14-46*j,z)
        for(let j=0;j<5;j++)add('rov',x+241+9*j,-28-48*j,-.41*z,-2.75,7.3,5.46,.28)
      }
    }
  }
  if(region==='moon'){
    for(let k=0;k<4;k++){
      const x=320*k
      add('rover',x+148,0,-4.63,-2.76,0,1.31,.24)
      add('rock',x+96,.53,6.19)
      add('rock',x+201,.37,-6.38)
      add('crate',x+249,.56,3.42)
    }
  }
  if(region==='orbit'||region==='alps'){
    for(let k=0;k<4;k++){
      const x=320*k,s=k%2?-1:1
      if(region==='alps'){
        for(const high of d.wide?[0,197,467,817,1207,1571]:[0]){
          if(!high&&k===1){
            const y=d.wide?184:26,lateral=(d.wide?286:24)*s
            const balloon=add('aerostat',x+189,y,lateral,1.14,3.9,3.32,.191)
            add('gondola',x+189,y-9.3,lateral,1.14,3.9,3.32,.191,balloon)
          }
          add('drone',x+243,high+3.41,(high?-154:-19)*s,-13.75,4.69,5.12,.372)
          if(high>0)add('drone',x+108,high+18,116*s,-22,14,22,.22)
        }
      }else{
        const satellite=add('satellite',x+128,-2.35,18*s,-2.33,4.22,2.7,.17)
        add('panel',x+128,-2.35,18*s,-2.33,4.22,2.7,.17,satellite)
        add('meteor',x+204,5.42,-13.44*s,-12.3,6.44,3.13,.142)
        add('ice',x+293,16.13,3.82*s,4.9,2.62,6.12)
      }
    }
  }
  // Delivery traffic travels closer to the verge. Keep the objective lane
  // clear while retaining the same contact model on both shoulders.
  const service=(...args)=>{const o=add(...args);o.service=true;return o}
  for(let k=0;k<4;k++){
    const x=k*320,s=k%2?1:-1
    if(region==='mesa'){
      if(k%2===0)service('van',x+227,0,-3.27,-7.52,0,.115,.24)
      service('cone',x+109,.41,3.91*s,0,0,0)
      service('cone',x+121,.41,3.94*s,0,0,0)
    }
    if(region==='moon'){
      service('rover',x+182,0,-10.6,-1.97,0,.86,.22)
      service('rock',x+57,.42,10.96)
    }
    if(region==='reef'){
      service('cutter',x+198,.69,-17.6,-5.36,.25,1.3,.24)
      service('buoy',x+91,1.16,15.76*s,0,.17,.34)
      if(d.id==='sub'){
        service('cable',x+126,-133,17.45*s)
        for(let j=0;j<5;j++)service('rov',x+244,-26-49*j,-16.37*s,-2.38,7,1.63,.26)
      }
    }
    if(region==='orbit'){
      service('meteor',x+83,11.48,32.14*s,-7.74,5.12,2.18,.28)
      service('ice',x+269,-16.3,-30.11*s,2.85,4.3,2.03,.24)
    }
    if(region==='alps')for(const level of d.wide?[0,197,467,817,1207,1571]:[0]){
      service('drone',x+155,level+8.7*s,(level?62:32.7)*s,-11.6,5.12,2.46,.31)
    }
  }
  // Only frame ids are retained, never a reference to the recorder's states.
  if(sessions.size>=32)sessions.delete(sessions.keys().next().value)
  sessions.set(d.contactsId,session)
  return session
}
export function allowed(d,o){
  if(d.preview||d.launch||d.orbital&&!d.job||d.airReturn||d.returnFlight||d.runway||d.deck)return false
  if(d.id==='bike'){
    if((d.route||0)>0)return !!o.sea&&d.route>.93
    return !o.sea
  }
  if(d.challenge)return o.type==='rail'
  if(o.type==='rail')return true
  if(d.job){
    if(!o.service&&o.type!=='pier'&&o.type!=='reef')return false
  }else if(o.service)return false
  if(d.region==='reef'){
    if(d.depth>.4)return o.type==='cable'||o.type==='pod'||o.type==='rov'||o.type==='pier'||o.type==='reef'
    return o.type!=='cable'&&o.type!=='pod'&&o.type!=='rov'
  }
  return true
}

export function positionAt(o,t,record,period,x){
  const a=t*o.rate+o.phase
  let X=o.x+o.v*t,Y=o.y+o.dy*cos(a),Z=o.z+o.dz*sin(a)
  let vx=o.v,vy=-o.rate*o.dy*sin(a),vz=o.rate*o.dz*cos(a),turn=0,tip=0
  if(record){
    const u=max(0,t-record.t),d=exp(-u/record.tau),f=(1-d)*record.tau
    X+=record.x+record.vx*f;vx+=record.vx*d
    const rest=exp(-u*.38)
    Y+=(record.y+record.vy*f)*rest;vy+=(record.vy*d-.38*(record.y+record.vy*f))*rest
    Z+=(record.z+record.vz*f)*rest;vz+=(record.vz*d-.38*(record.z+record.vz*f))*rest
    turn=record.turn*f*rest
    tip=record.tip*min(1,f*8)*exp(-u*.7)
  }
  X+=period*round((x-X)/period)
  return {x:X,y:Y,z:Z,vx,vy,vz,turn,tip}
}

// Swept Minkowski boxes. Test relative motion over the entire integration
// step rather than overlap at the endpoint. Resolve the earliest contact and
// sweep the remaining interval again for corners and compound hulls.
export function sweep(from,delta,radii,ground=false){
  let first=-Infinity,last=Infinity,axis=-1,normal=0
  let depth=Infinity,escape=-1
  for(let j=0;j<3;j++){
    const p=from[j],u=delta[j],r=radii[j]
    const gap=r-abs(p)
    if(gap<depth&&!(ground&&j===1)){depth=gap;escape=j}
    if(abs(u)<1e-10){
      if(gap<0)return null
      continue
    }
    const t1=(-r-p)/u,t2=(r-p)/u,near=min(t1,t2)
    if(near>first){first=near;axis=j;normal=-sign(u)}
    last=min(last,max(t1,t2))
    if(first>last)return null
  }
  if(last<0||first>1)return null
  if(first<0){
    if(depth<0)return null
    axis=escape;normal=sign(from[axis])||-sign(delta[axis])||1
    return {time:0,axis,normal,depth}
  }
  return {time:first,axis,normal,depth:0}
}

function report(d,world,name,material,speed,impulse,strength,kind,point,normal,other){
  const seq=world?++world.seq:(d.collision?.seq||0)+1
  d.collision={seq,t:d.t,kind,name,material,speed,impulse,strength,damage:d.damage,point,normal,other}
}
function strike(d,world,other,at,point,n,closing,tangent,impulse,dv){
  if(closing<.47&&tangent<2.8)return
  const prev=d.collision
  const scrape=closing<.22*tangent&&tangent>2.6
  const strength=clamp((sqrt(max(0,dv))*.73+min(closing,30)*.061)/3.94)
  if(prev&&prev.kind!=='rescue'&&d.t-prev.t<(prev.other===other.id?.38:.089)
    &&prev.strength>=strength*.73)return
  const hardness=surfaces[other.material][2]
  const bike=d.id==='bike',speedScale=bike?8.1:max(12,min(49,(d.p?.top||40)*.61))
  const stress=clamp((dv-.29)/speedScale)
  const damage=hardness*min(.89,.62*stress**1.42+.028*strength+(scrape?.012*clamp(tangent/18):0))
  d.damage=clamp((d.damage||0)+damage)
  d.hitUntil=d.t+.38
  if(d.damage>.99&&!d.disabledAt)d.disabledAt=d.t
  report(d,world,other.name,other.material,closing,impulse,strength,
    scrape?'scrape':'impact',point,n,other.id)
}

function kick(d,o,state,hitTime,velocity,angle,tip){
  if(!isFinite(o.mass))return
  const native=positionAt(o,hitTime,null,1280,state.x)
  // Rebase on the instantaneous transform, not the first collision. Copy on
  // write is required because history frames share their old traffic state.
  const tau=o.mass<150?.43:o.mass<900?.73:1.3
  const y=state.y-native.y,z=state.z-native.z
  const speedCap=o.mass<150?12:62
  const dv=limit(velocity[0],-speedCap,speedCap)
  const push=limit(velocity[2],-speedCap,speedCap)
  d.obstacles={...d.obstacles,[o.key]:{
    t:hitTime,tau,x:state.x-native.x,y,z,
    vx:state.vx-native.vx+dv,
    vy:state.vy-native.vy+.38*y+limit(velocity[1],-12,12),
    vz:state.vz-native.vz+.38*z+push,
    turn:angle,tip
  }}
}

function freePlace(d,world,x,y,z,extra){
  if(!world)return true
  for(const o of world.objects){
    if(!allowed(d,o))continue
    const q=positionAt(o,d.t,d.obstacles?.[o.key],world.period,x)
    for(const {c,r} of world.bounds){
      if(abs(x+c[0]-q.x)<r[0]+o.r[0]+extra&&abs(y+c[1]-q.y)<r[1]+o.r[1]+.13
        &&abs(z+c[2]-q.z)<r[2]+o.r[2]+.12)return false
    }
  }
  return true
}

export function restore(d,body,base=0){
  if(!d)return '当前没有驾驶中的载具'
  if(d.deck||d.launch||d.orbital&&!d.job||d.airReturn||d.returnFlight||d.runway)return '起降期间由引导系统保护'
  const world=worldFor(d),cycle=d.id==='bike',flying=cycle&&d.route>0
  const road=d.region==='mesa',sea=d.region==='reef',air=d.region==='alps'||d.region==='orbit'
  const center=road?2.12:0
  const x0=cycle?d.x:d.start+d.travel
  const y=flying?max(1.55,d.height):air?d.alt:sea?-(d.depth||0):0
  let x=x0,z=center
  // Try a safe neighbouring lane first, then retreat without awarding
  // progress. Do not move forward through a race gate or a delivery point.
  const choices=road?[2.12,0,-2.12]:cycle?[0,-.73,.73]:[0,3.01,-3.01]
  search:for(let i=0;i<=12;i++){
    for(const lane of choices){
      if(freePlace(d,world,x0-i*3,y,lane,3.4)){x=x0-i*3;z=lane;break search}
    }
  }
  d.travel+=x-x0
  d.damage=d.recoil=d.disabledAt=d.stuck=0
  d.hitUntil=d.blockedUntil=-1;d.recoveredAt=d.t
  if(cycle){
    d.x=(x+278)%278;d.velocity=3.16;d.vz=0
    d.coasting=false;d.cruise=5.35
    if(flying){d.lane=z;d.height=y;d.vertical=0}
    else d.z=z
  }else{
    d.lane=z;d.reverse=d.desiredReverse=false
    d.speed=air?min(21,d.p.top*.41):min(3,d.p.top*.21)
    d.heave=sea?y:0
    d.drift=d.helm=d.steer=d.gForce=d.bank=d.turn=d.vertical=d.bodyPitch=0
    d.brake=d.throttle=d.slip=0;d.hold=!air
  }
  if(body){
    body.position.set(d.travel,base+y,z)
    body.velocity.set(cycle?d.velocity:d.speed,0,0)
    body.quaternion.set(0,0,0,1)
    body.angularVelocity.setZero();body.force.setZero();body.torque.setZero()
    body.aabbNeedsUpdate=true;body.wakeUp()
  }
  if(d.physics){
    const p=d.physics
    p.ax=p.ay=p.az=p.impact=p.roll=p.pitch=p.vz=p.vy=0
    p.heave=y;p.vx=cycle?d.velocity:d.speed
  }
  report(d,world,'救援完成','service',0,0,0,'rescue',[x,y,z],[0,1,0],-1)
  return '已移至安全位置 · 载具修复完成'
}

// All contact impulses are resolved in the moving road/water frame. Returns
// a corrected centre and velocity; invMass=0 represents fixed scenery.
export function resolve(d,w,p0,p1,v,h,mass,ground){
  const period=w.period
  const q=w.bounds
  const used=new Set()
  const t=d.t
  let start=p0,end=p1,remaining=h,hit=false,shock=0,blocked=false
  for(let step=0;step<4;step++){
    let first=null
    const fromTime=t-remaining
    for(const o of w.objects){
      if(!allowed(d,o)||used.has(o.key))continue
      const offset=d.obstacles?.[o.key]
      const dx=o.x+o.v*t-end[0]
      if(!offset&&abs(dx-period*round(dx/period))>o.r[0]+w.size[0]*.58+abs(end[0]-start[0])+abs(o.v)*h+.5)continue
      const a=positionAt(o,fromTime,offset,period,start[0])
      const b=positionAt(o,t,offset,period,a.x)
      for(const {c,r} of q){
        const sum=[o.r[0]+r[0],o.r[1]+r[1],o.r[2]+r[2]]
        const delta=[end[0]-start[0]-(b.x-a.x),end[1]-start[1]-(b.y-a.y),end[2]-start[2]-(b.z-a.z)]
        const begin=[start[0]+c[0]-a.x,start[1]+c[1]-a.y,start[2]+c[2]-a.z]
        const row=sweep(begin,delta,sum,ground)
        if(row&&(!first||row.time<first.time||row.time===first.time&&row.depth>first.depth)){
          first={...row,o,r,c,a}
        }
      }
    }
    if(!first)break
    const {o,time,depth,axis:j,normal:n,c,r}=first
    hit=true;used.add(o.key)
    const hitTime=fromTime+time*remaining
    const target=positionAt(o,hitTime,d.obstacles?.[o.key],period,first.a.x)
    const at=[mix(start[0],end[0],time),mix(start[1],end[1],time),mix(start[2],end[2],time)]
    const tv=[target.vx,target.vy,target.vz],tc=[target.x,target.y,target.z]
    const rel=v.map((value,i)=>value-tv[i])
    const closing=max(0,-rel[j]*n)
    rel[j]=0
    if(ground)rel[1]=0
    const tangent=hypot(...rel)
    const [bounce,friction]=surfaces[o.material]
    const inv1=1/mass,inv2=1/o.mass,total=inv1+inv2
    const impulse=(1+bounce*smooth(.35,2.89,closing))*closing/total
    const drag=min(tangent/total,impulse*friction*(1-.52*(d.wet||0)))
    const force=rel.map(u=>-drag*u/(tangent||1))
    force[j]=impulse*n
    const normal=[0,0,0];normal[j]=n
    const point=at.map((v,i)=>limit(v+c[i],tc[i]-o.r[i],tc[i]+o.r[i]))
    point[j]=tc[j]+n*o.r[j]
    const offset=point[2]-target.z
    const torque=limit((force[0]*offset-force[2]*(point[0]-target.x))*inv2/(.94+o.r[0]**2),-2.3,2.3)
    const deflect=force.map(u=>-u*inv2)
    if(inv2&&(impulse>.1||depth>.005)){
      const light=o.mass<155
      if(light){
        deflect[1]+=min(4.94,.24*abs(deflect[0]))
        deflect[2]+=sign(offset||target.z||1)*min(5,.28*abs(deflect[0]))
      }
      const tipped=light?sign(deflect[0]||1)*-1.36:limit(deflect[2]*.024,-.33,.33)
      kick(d,o,target,hitTime,deflect,torque,tipped)
    }
    if(j===0&&impulse*inv1>1.2)d.recoil=.34
    if(closing>.05){
      const dv=impulse*inv1
      strike(d,w,o,at,point,normal,closing,tangent,impulse,dv)
      shock=max(shock,clamp((dv+.043*min(25,tangent))/5.74))
    }
    if(j===0&&o.mass>160)blocked=true
    for(let k=0;k<3;k++)v[k]+=force[k]*inv1
    remaining*=1-time
    at[j]+=n*(depth+.012)
    start=at;end=at.map((x,i)=>x+v[i]*remaining)
  }
  // A car pushing against a wall alternates between a tiny separation and
  // re-contact. Count the stalled interval, not just the impact substeps.
  if(blocked)d.blockedUntil=t+.43
  if(d.blockedUntil>t&&v[0]*(d.reverse?-1:1)<1.11&&abs(v[2])<1.6){
    d.stuck=(d.stuck||0)+h
  }else d.stuck=max(0,(d.stuck||0)-h*1.62)
  return {p:end,v,hit,shock}
}

export function stepContacts(d,h,sim,from,bound){
  const session=worldFor(d)
  if(!session)return false
  const b=sim.body,pos=b.position,velocity=b.velocity,p=sim.report
  if((d.disabledAt&&d.t-d.disabledAt>1.46)||(d.stuck||0)>.87){
    restore(d,b,sim.height)
    return true
  }
  const center=d.start+pos.x
  const out=resolve(d,session,from,[center,pos.y-sim.height,pos.z],
    [velocity.x,velocity.y,velocity.z],h,sim.mass,d.region==='mesa'||d.region==='moon'||d.region==='reef'&&d.id!=='sub')
  if(!out.hit)return false
  const [x,y,z]=out.p,v=out.v
  const hmin=d.region==='reef'?-260:-23,hmax=d.region==='alps'&&d.wide?1647:32
  pos.set(x-d.start,sim.height+limit(y,hmin,hmax),limit(z,-bound,bound))
  const cap=d.region==='alps'||d.region==='orbit'?57:16
  velocity.set(limit(v[0],-d.p.top,d.p.top),limit(v[1],-cap,cap),limit(v[2],-cap,cap))
  if(d.id==='sub'&&(d.depth||d.targetDepth)){
    d.depth=limit(sim.height-pos.y,0,260)
    d.vertical=velocity.y
  }
  if(out.shock>.01){
    b.angularVelocity.x+=limit((velocity.z-p.vz)*.084,-1.1,1.1)
    b.angularVelocity.z+=limit((velocity.x-p.vx)*.046,-.77,.77)
    p.impact=max(p.impact,out.shock)
  }
  const gain=(1-exp(-12*h))/h
  p.ax+=(velocity.x-p.vx)*gain;p.ay+=(velocity.y-p.vy)*gain;p.az+=(velocity.z-p.vz)*gain
  p.vx=velocity.x;p.vy=velocity.y;p.vz=velocity.z;p.heave=pos.y-sim.height
  b.aabbNeedsUpdate=true
  return true
}
