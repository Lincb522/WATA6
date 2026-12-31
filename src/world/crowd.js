import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {crowdArt,residents} from './crowdArt.js'
import {createLaw} from './law.js'
import {streetMotion} from './streetMotion.js'
import {createResidentImpact,transferImpact} from './residentImpact.js'
import {dailyArm,advanceStride,settlePelvis,solveLeg,poseFreeArm,alignElbow,beginRise,risePose,blendRise} from './residentMotion.js'
import {impacts} from './crowdBlood.js'
import {impactAt} from '../impactField.js'
import {loadSkeleton,shouldFall,throwResident,catchTerrain} from './trafficForces.js'
import {observeIncident,exposureLoss} from './evacuation.js'
import {residentLife} from './residentLife.js'
import {driverPose,leaveSeat,settleDriver} from './driver.js'
import {seedRandom} from '../model.js'

const {sin,cos,abs,hypot,atan2,min,max,PI}=Math
const V=(...v)=>new T.Vector3(...v)
const limit=(v,l,h)=>max(l,min(h,v))
const xAxis=V(1,0,0),yAxis=V(0,1,0),zAxis=V(0,0,1)
const aux=V(),offset=V(),turn=new T.Quaternion()
const delta=(a,b)=>atan2(sin(b-a),cos(b-a))

// Joint anchors are local to the connected links. Animation, hit testing
// and Rapier all use the same centres and axes, even in a running pose.
function skeleton(actor){
 const parts=[]
 function link(name,parent,socket,anchor,radius,half,mass,range){
   const i=parts.length,p=V(),q=new T.Quaternion()
   const target={x:0,y:0,z:0,r:radius*actor.s,part:name,name:actor.faction==='police'?'警察':actor.faction==='gang'?'帮派成员':'路人',
     index:i,actorId:actor.id,down:false}
   parts.push({p,q,parent,anchor:V(...anchor),socket:V(...socket),radius,half,mass,target,range,body:null,joint:null,cut:false,damage:0})
 }
 link('pelvis',-1,[],[],.193,.15,12)
 link('chest',0,[0,.104,0],[0,-.216,0],.241,.225,19,[-.72,.55])
 link('head',1,[0,.268,0],[0,-.158,0],.192,.166,5.8,[-.68,.69])
 for(const e of [-1,1]){
   const name=e<0?'L':'R'
   link('arm-'+name,1,[-.027,.053,e*.297],[0,.16,0],.11,.16,2.43)
   link('forearm-'+name,parts.length-1,[0,-.16,0],[0,.156,0],.098,.174,1.86,[-.04,2.45])
 }
 for(const e of [-1,1]){
   const name=e<0?'L':'R'
   link('thigh-'+name,0,[0,-.056,e*.171],[0,.197,0],.137,.202,6.42)
   link('shin-'+name,parts.length-1,[0,-.197,0],[0,.205,0],.107,.213,4.1,[-2.24,.02])
   parts.at(-1).ankle=new T.Quaternion()
 }
 return parts
}

function animate(a,t,dt,floor){
 const {parts:b,s}=a,brace=risePose(a,dt)
 const g=advanceStride(a,t,dt,floor)
 const {drive,run,breath,shift}=g,c=cos(a.a),v=sin(a.a)
 const stun=a.rising?0:a.stun,shock=stun*sin(PI*stun)
 const react=shock*((a.shoveX||0)*c+(a.shoveZ||0)*v)
 const flank=shock*((a.shoveZ||0)*c-(a.shoveX||0)*v)
 a.yaw.setFromAxisAngle(yAxis,-a.a)
 const armed=!!(a.faction&&a.pursuing&&!a.down&&!a.rising),support=a.faction==='police'
 const ready=armed?(a.readyWeapon===false?.24:1):0
 const prior=a.gripLift??ready
 const liftArm=a.gripLift=prior+limit(ready-prior,-dt*4.6,dt*5.7)
 const aim=liftArm*liftArm*(3-2*liftArm)
 // Passing directly behind the actor changes the bearing from +π to -π.
 // Limit the head, chest and grip separately across that discontinuity.
 const aimTarget=armed&&a.goal?limit(delta(a.a,atan2(a.goal.z-a.z,a.goal.x-a.x)),-.7,.7):0
 const aimTurn=g.aimTurn=dt&&g.aimTurn!=null?g.aimTurn+limit(aimTarget-g.aimTurn,-5.8*dt,5.8*dt):aimTarget
 const sidearm=armed||liftArm>0?(a.sidearm??={
   p:V(),q:new T.Quaternion(),muzzle:V(),shoulder:V(),palm:V(),elbow:V(),
   direction:V(),bend:V(),down:V(0,-1,0),rotation:new T.Quaternion()
 }):null
 a.muzzle=null
 if(armed)sidearm.flash=a.recoil>.065
 a.recoil=armed?max(0,(a.recoil||0)-dt):0
 function place(i){
   const o=b[i],p=b[o.parent]
   o.p.copy(o.socket).multiplyScalar(s).applyQuaternion(p.q).add(p.p)
   o.p.sub(offset.copy(o.anchor).multiplyScalar(s).applyQuaternion(o.q))
 }
 function orient(i,z,x=0,y=0){
   const o=b[i]
   o.q.copy(a.yaw).multiply(turn.setFromAxisAngle(zAxis,z))
   if(x)o.q.multiply(turn.setFromAxisAngle(xAxis,x))
   if(y)o.q.multiply(turn.setFromAxisAngle(yAxis,y))
   if(i)place(i)
   o.angle=z
 }
 const duck=a.duck||0
 const hip=.924-.026*drive-.042*run+g.bob-.0028*breath-.078*shock-.45*brace-.216*duck
 const weight=(.031*shift+.015*g.side+.007*sin(t*1.48+a.seed)+.031*flank)*s
 const advance=(.022*drive*g.forward+.031*react-.071*brace)*s
 b[0].p.set(a.x+c*advance-v*weight,g.ground+hip*s,a.z+v*advance+c*weight)
 orient(0,0,-.036*shift-.018*g.side,-.112*g.swing+.72*g.twist-.093*g.side)
 settlePelvis(a)
 const bank=.072*g.turn+.099*g.side-.036*shift+.288*flank
 const lean=-.023-.036*drive-(a.response?.run?.225:.147)*run*g.forward-g.lean-.43*react-.61*brace-.264*duck-.49*run*g.bob
 const twist=.143*g.shoulder+.27*g.twist-.115*g.side
 orient(1,lean*(1-.62*aim)-.016*breath,bank*(1-.69*aim),twist*(1-.82*aim)-aim*aimTurn)
 const watch=a.response?.pose==='look'?.44*a.response.blink:0
 const nod=watch+(a.life?.nod||0)*sin(4.43*t+a.seed)-.22*duck+.24*g.bob
 orient(2,.014+.026*breath+.19*lean+nod,.41*bank,(a.look-.082*g.turn)*(1-aim)-aimTurn*aim)
 if(sidearm){
   const {p,q}=sidearm,kick=(a.recoil/.12)**2
   p.set((support?.472:.527)-kick*.026,.127+.006*breath+.014*kick,support?.005:.185)
   p.multiplyScalar(s).applyQuaternion(b[1].q).add(b[1].p)
   const dx=a.goal?a.goal.x-p.x:cos(a.a)*10,dz=a.goal?a.goal.z-p.z:sin(a.a)*10
   const pitch=limit(atan2((a.goal?.y??a.y)+1.08-.51*(a.goal?.crouch||0)-p.y-.111*s,hypot(dx,dz)),-.24,.23)
   const goal=limit(delta(a.a,atan2(dz,dx)),-.79,.79)
   const yaw=g.weaponYaw=dt&&g.weaponYaw!=null?g.weaponYaw+limit(goal-g.weaponYaw,-7.3*dt,7.3*dt):goal
   q.setFromAxisAngle(yAxis,-a.a-yaw)
   q.multiply(turn.setFromAxisAngle(zAxis,pitch+.17*kick-.68*(1-aim)))
   if(!support)q.multiply(turn.setFromAxisAngle(xAxis,-.136))
 }
 for(let side=0;side<2;side++){
   const e=side?1:-1,j=3+2*side
   solveLeg(a,side,place)
   poseFreeArm(a,side,aim,shock,brace,orient)
   if(a.life||a.response)dailyArm(a,side,place,t)
   if(sidearm&&(support||side)){
     // Bend away from the belly and solve both links from the common grip.
     const {p,q,shoulder,palm,elbow,direction,bend,rotation,down}=sidearm
     shoulder.copy(b[j].socket).multiplyScalar(s).applyQuaternion(b[1].q).add(b[1].p)
     palm.set(side?-.014:.011,side?.001:-.028,side?.05:-.052).multiplyScalar(s).applyQuaternion(q).add(p)
     direction.subVectors(palm,shoulder)
     const length=limit(direction.length()/s,.1,.614)
     direction.normalize()
     const along=(.32**2-.296**2+length*length)/(2*length)
     bend.set(0,support?-.55:-.89,e).applyQuaternion(b[1].q)
     bend.addScaledVector(direction,-bend.dot(direction)).normalize()
     elbow.copy(shoulder).addScaledVector(direction,along*s).addScaledVector(bend,Math.sqrt(max(0,.32**2-along*along))*s)
     rotation.setFromUnitVectors(down,aux.subVectors(elbow,shoulder).normalize()).multiply(a.yaw)
     b[j].q.slerp(rotation,aim);place(j)
     rotation.setFromUnitVectors(down,aux.subVectors(palm,elbow).normalize()).multiply(a.yaw)
     b[j+1].q.slerp(rotation,aim);place(j+1)
     if(side){
       // Lock the prop to the wrist during the raising animation as well.
       p.set(0,-.14*s,0).applyQuaternion(b[j+1].q).add(b[j+1].p)
       p.sub(aux.set(-.014,.001,.05).multiplyScalar(s).applyQuaternion(q))
       if(armed&&a.readyWeapon!==false&&aim>.95)a.muzzle=sidearm.muzzle.set(.252,.111,0).multiplyScalar(s).applyQuaternion(q).add(p)
     }
   }
   alignElbow(b[j],b[j+1])
 }
 if(a.handoff)settleDriver(a,t)
 if(a.rising)blendRise(a,place)
}

// Only a downed actor needs dynamic rigid bodies. Neighbouring links share
// a joint, while non-neighbours can contact each other, scenery and vehicles.
function ragdoll(world,a){
 const {parts,s}=a
 for(let j=0;j<parts.length;j++){
   const o=parts[j],p=o.p
   const body=o.body=world.createRigidBody(R.RigidBodyDesc.dynamic()
     .setTranslation(p.x,p.y,p.z).setRotation(o.q).setLinearDamping(.42).setAngularDamping(1.7)
     .setLinvel(a.vx??cos(a.a)*a.speed,.21,a.vz??sin(a.a)*a.speed)
     .setAdditionalSolverIterations(2).setCcdEnabled(true))
   const r=o.radius*s
   const shape=j===0?R.ColliderDesc.cuboid(.127*s,.129*s,.17*s):
     j===1?R.ColliderDesc.cuboid(.138*s,.222*s,.211*s):
     j===2?R.ColliderDesc.ball(.17*s):
     R.ColliderDesc.capsule((o.half-o.radius*.77)*s,r*.77)
   const footMass=o.ankle?.42:0
   world.createCollider(shape.setMass((o.mass-footMass)*s).setFriction(.79).setRestitution(.085),body)
   if(o.ankle){
     world.createCollider(R.ColliderDesc.cuboid(.136*s,.041*s,.084*s)
       .setTranslation(.075*s,-.236*s,0).setMass(footMass*s).setFriction(.89),body)
   }
   if(j){
     const p=parts[o.parent],top=o.socket.clone().multiplyScalar(s),end=o.anchor.clone().multiplyScalar(s)
     const desc=o.range?R.JointData.revolute(top,end,zAxis):R.JointData.spherical(top,end)
     o.joint=world.createImpulseJoint(desc,p.body,body,true)
     o.joint.setContactsEnabled(false)
     if(o.range)o.joint.setLimits(...o.range)
   }
   o.target.down=true
 }
 a.down=true;a.rising=null;a.elapsed=a.rest=0;a.muzzle=null;a.stride=null
 a.shoveX=a.shoveZ=a.pushX=a.pushZ=0
}

export function createCrowd(root,world,groundAt,obstacles=[],context={}){
 const group=new T.Group();group.name='Residents';root.add(group)
 const field={}
 const maxStormBodies=globalThis.matchMedia?.('(pointer: coarse)')?.matches?7:11
 const residentsAt=[],spheres=[],targetOwner=new WeakMap(),fallen=[]
 const rand=seedRandom(12094),cells=new Map()
 const key=(x,z)=>Math.floor(x/8)*8192+Math.floor(z/8)
 for(const b of obstacles){
   const x0=Math.floor((b.x-b.w/2-.45)/8),x1=Math.floor((b.x+b.w/2+.45)/8)
   const z0=Math.floor((b.z-b.d/2-.45)/8),z1=Math.floor((b.z+b.d/2+.45)/8)
   for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
     const k=i*8192+j
     if(!cells.has(k))cells.set(k,[])
     cells.get(k).push(b)
   }
 }
 function floor(x,z){
   const y=groundAt(x,z)
   if(x>-734&&x<-87&&z<-7.23&&z>-13)return max(y,.148)
   if(x>-244&&x<-83&&z>7.1&&z<14.8)return max(y,.137)
   if(x>220&&x<700&&z>-1000&&z<-904)return max(y,.069)
   return y+.039
 }
 function blocked(x,z,y){
   const list=cells.get(key(x,z))
   if(list)for(const b of list){
     if(b.removed)continue
     if(abs(b.x-x)<b.w*.5+.349&&abs(b.z-z)<b.d*.5+.349&&
        b.y+b.h*.5>y+.18&&b.y-b.h*.5<y+1.85)return true
   }
   return false
 }
 function place(x,z,k,dir=1,radius=8,faction=null){
   let y=floor(x,z)
   if(y<-.4||blocked(x,z,y)){
     let ok=false
     for(let j=1;j<24;j++){
       const u=x+cos(j*2.34)*j*.41,v=z+sin(j*2.34)*j*.39,h=floor(u,v)
       if(h>-.35&&!blocked(u,v,h)){x=u;y=h;z=v;ok=true;break}
     }
     if(!ok)return
   }
   const a={id:faction?1000+2*residentsAt.length:residentsAt.length+1,faction,x,y,z,a:dir<0?PI:0,k,s:residents[k][6]*(.97+rand()*.057),
     x0:x,z0:z,dir,radius,seed:rand()*19,phase:rand(),yaw:new T.Quaternion(),speed:.74+rand()*.45,
     hp:100,stun:0,look:0,fear:0,down:false,hidden:false,wait:0,cool:0,clock:0,fx:x,fz:z}
   a.parts=skeleton(a)
   animate(a,0,0)
   for(const p of a.parts){
     targetOwner.set(p.target,a)
     if(p.target.index>=3){
       // Endpoint samples fill the gaps at the wrists, elbows and knees.
       p.ends=[{...p.target},{...p.target}]
       for(const end of p.ends)targetOwner.set(end,a)
     }
   }
   residentsAt.push(a);return a
 }
 // Quayside shoulders, café terraces, the terminal forecourt and the
 // observation points. Leave the actual runway and the garage exits clear.
 for(const p of [
   [-633,5.37,0,-1,5.4],[-625,5.24,1,1],[-617,-6.47,2,-1],[-648,-6.47,4,1],
   [-639,-6.47,3,1],[-604,5.35,4,-1],[-595,-6.38,5,1],[-587,-10,2,1],
   [-579,5.53,1,1],[-552,-6.57,0,-1],[-539,5.45,3,1],[-663,5.46,5,1],
   [-685,-6.24,1,-1],[-712,5.13,0,1],[-482,5.41,0,-1],[-451,-6.4,2,1],
   [-385,5.6,1,1],[-311,-6.55,4,-1],[-233,8.51,1,-1],[-196,-6.37,0,1],
   [-179,8.8,4,1],[-165,10.83,1,-1],[-151,-6.47,5,1],[-137,8.23,2,1],
   [-124,5.54,1,-1],[-88,-6.43,4,1],[427,-884,3,1],[441,-883,5,-1],
   [459,-884,1,1],[473,-885,0,-1],[410,-908,5,1],[319,-903,3,-1],
   [492,-901,5,1],[533,-904,3,-1],[-548,-979,5,-1],[-571,-977,3,1],
   [243,-974,5,1,6],[262,-963,3,-1,5],[303,-975,4,1,6],[327,-979,5,-1,6],
   [613,-982,5,1,6],[-484,-963,4,-1,7],[896,-973,5,-1,7],
   [773,977,1,1],[782,964,4,-1],[-1242,-718,2,1],[-1263,-737,3,-1],
   [1421,-619,5,1],[1439,-635,0,-1],[-1171,5.42,4,1],[-1192,-6.16,3,-1]
 ])place(...p)
 // Stagger the foot traffic, especially at the boardwalk and arrivals hall.
 for(const [start,end,z,gap] of [[-729,-96,-8.65,10.4],[-730,-93,5.7,14.5],[-235,-100,9.6,9.7],
     [211,606,-963,13.4],[312,502,-905,12.7],[-570,-379,-979,16],
     [-1267,-1195,-725,8],[731,802,973,9],[1376,1473,-627,9],[-1230,-1140,5,12]]){
   for(let x=start;x<end;x+=gap*(.66+rand()*.68)){
     place(x,z+(rand()-.5)*1.25,Math.floor(rand()*6),rand()>.5?1:-1,4+rand()*11)
   }
 }
 for(const [x,z] of [[-619,-7.6],[-543,5.6],[-381,-8],[-208,10],[-113,-7],[278,-976],[457,-905],[566,-965],[772,972],[-1200,6]]){
   place(x,z,0,1,11,'police')
 }
 for(const [x,z] of [[-655,-8.9],[-573,5.7],[-315,-8],[-163,8.7],[1416,-630],[-1251,-724]]){
   for(let i=0;i<3;i++)place(x+2.7*i,z+.38*(i%2),1,i%2?1:-1,2.6,'gang')
 }
 const reserves=[],drivers=[]
 for(let i=0;i<10;i++){
   const officer=place(-628,-8,0,1,5,'police')
   if(officer){officer.offDuty=officer.reserve=true;officer.slot=reserves.length;reserves.push(officer)}
 }
 // Occupants own real resident rigs. While seated the chassis handles
 // their broad-phase contacts. After leaving the sill, the same person
 // enters the normal walker list with the same clothes and identity.
 for(const car of context.drive?.vehicles?.()||[]){
   if(!car.source?.occupied)continue
   const a=place(-628,-8,car.source.streetCar.slot%6)
   if(a){
     a.driver=a.offDuty=true;a.stature=a.s
     drivers.push({actor:a,car})
   }
 }
 const law=createLaw(group,world,floor,blocked,context)
 const impact=createResidentImpact(context.drive,floor,hit)
 const motion=streetMotion(floor,(x,z,y)=>blocked(x,z,y)||impact.occupied(x,z,y),law.cars,rand,context.drive)
 const routine=residentLife(residentsAt,context.fronts,motion.clear)
 motion.life(routine)
 let activity=''
 const maxOnScreen=44,nearby=[],seated=[],maxDrivers=8
 const art=crowdArt(group,maxOnScreen+maxDrivers),blood=impacts(group,floor)
 function safeSpot(x,z,y){
   if(y<-.26||blocked(x,z,y))return false
   for(const car of context.drive?.vehicles?.()||[]){
     const dx=x-car.x,dz=z-car.z,u=cos(car.yaw),v=sin(car.yaw)
     if(abs(car.y-y)<2.6&&abs(dx*u-dz*v)<car.w*.5+.71&&abs(dx*v+dz*u)<car.d*.5+.71)return false
   }
   return !residentsAt.some(b=>!b.hidden&&!b.down&&!b.offDuty&&(x-b.x)**2+(z-b.z)**2<1.44)
 }
 function carjack(w,car){
   if(car.source?.reported)return
   if(car.source)car.source.reported=true
   const x=car.x,z=car.z,angle=car.a??-(car.yaw||0)
   const side=(car.width||car.d||2)*.5,half=(car.length||car.w||4)*.5
   law.report('theft',null,{x,z,a:angle,y:w.y,foot:false,speed:0,width:side*2,length:half*2})
   panic(x,z)
 }
 function occupants(p){
   seated.length=0
   for(const slot of drivers){
     const {actor:a,car}=slot
     if(!car.source.occupied||car.source.taken)continue
     const b=p.boarding?.car===car&&p.boarding.pulling?p.boarding:null
     // Reserve one slot for the current interaction, even in a pile-up.
     const r=(p.x-car.x)**2+(p.z-car.z)**2
     if(!b&&(r>72**2||seated.length>=maxDrivers-1))continue
     if(b||!(slot.last?.progress>.438))driverPose(a,car,b,time)
     if(!b&&car.source.displaced?.scorch>.06){
       for(const side of [-1,1]){
         const u=sin(car.yaw)*side,v=cos(car.yaw)*side
         const x=car.x+1.97*u,z=car.z+1.97*v
         if(!safeSpot(x,z,floor(x,z)))continue
         car.source.occupied=false;car.source.abandoned=true
         a.x=x;a.z=z;a.y=floor(x,z)
         leaveSeat(a,{centerX:car.x,centerZ:car.z},time)
         a.handoff=null;a.a=atan2(v,u);slot.last=null
         animate(a,time,0,floor)
         break
       }
       if(!car.source.occupied)continue
     }
     if(b?.progress>.225&&!b.reported){b.reported=true;carjack(p,car)}
     if(b?.progress>=.651||!b&&slot.last?.progress>.438){
       car.source.occupied=false;car.source.abandoned=true
       leaveSeat(a,b||slot.last,time)
       slot.last=null
       continue
     }
     slot.last=b
     seated.push(a)
   }
 }
 function dispatch(n,goal){
   let want=[0,2,4,6,8,10][n]
   for(const a of reserves)if(!a.down&&!a.hidden&&!a.offDuty){
     const d=hypot(a.x-goal.x,a.z-goal.z)
     if(d>114||want<=0&&d>55)a.offDuty=true
     else want--
   }
   // Reinforcements arrive in pairs, on the flanks or behind the player,
   // never in the lane immediately ahead of a speeding vehicle.
   want=min(2,want)
   const view=goal.a+(goal.direction<0?PI:0)
   for(const a of reserves){
     if(want<=0)break
     if(a.down||a.hidden||!a.offDuty)continue
     for(let j=0;j<16;j++){
       const flank=(a.slot+j)%2?-1:1
       const angle=view+flank*(1.36+rand()*1.67),r=22+rand()*12,x=goal.x+r*cos(angle),z=goal.z+r*sin(angle),y=floor(x,z)
       if(abs(y-floor(goal.x,goal.z))>4||!safeSpot(x,z,y))continue
       release(a,false)
       a.x=a.x0=x;a.z=a.z0=z;a.y=y;a.heading=a.a=angle+PI;a.offDuty=false
       a.path=a.order=null;a.planAt=0;a.sees=false;a.turnRate=0
       a.pursuing=true;a.readyWeapon=false;a.goal=goal;a.wait=0;a.speed=2.4;a.check=-1;want--
       animate(a,time,0);break
     }
   }
 }
 let time=0,gore=true,responding=false
 function detach(a){
   for(const o of a.parts){
     if(o.body?.isValid())world.removeRigidBody(o.body)
     o.body=o.joint=null;o.cut=false;o.target.down=false
     if(o.ends)for(const end of o.ends)end.down=false
   }
   const i=fallen.indexOf(a)
   if(i>=0)fallen.splice(i,1)
   a.down=false
 }
 function release(a,hide){
   if(a.down)detach(a)
   a.evac=a.response=null;a.washed=a.hazardDown=a.hazardFlight=false
   a.stride=a.rising=a.handoff=null;a.dropped=false
   if(a.driver)a.s=a.stature
   a.shoveX=a.shoveZ=a.pushX=a.pushZ=a.rest=0
   for(const o of a.parts)o.damage=0
   a.x=a.x0;a.z=a.z0;a.y=floor(a.x,a.z0);a.down=false;a.hidden=hide
   if(a.reserve||a.driver)a.offDuty=true
   a.pursuing=a.sees=a.canHit=false;a.path=a.order=a.goal=a.escape=null
   a.activeRig=a.readyWeapon=false;a.lane=a.retreat=null;a.duck=a.retryLane=a.yieldUntil=0
   a.gait=a.turnRate=a.vx=a.vz=a.planAt=0;a.heading=a.a
   a.look=a.stuck=a.nextShot=a.recheck=a.penalty=a.gripLift=0;a.lastHit=null
   a.revive=time+34;a.hp=100;a.stun=a.fear=a.wait=a.cool=a.elapsed=0;a.speed=.9
   animate(a,time,0)
 }
 function panic(x,z){
   for(const a of residentsAt){
     if(a.down||a.hidden||a.offDuty||a.faction)continue
     const d=hypot(a.x-x,a.z-z)
     if(d>29)continue
     a.fear=max(a.fear,3.26+rand()*3.1-d*.048)
     if((a.fx-x)**2+(a.fz-z)**2>5.76)a.escape=null
     a.fx=x;a.fz=z;a.wait=0
   }
 }
 function hit(target,point,impulse,damage,weapon,ambient=false,contact=null){
   const actor=targetOwner.get(target)
   if(!actor||actor.hidden)return {down:false,severed:false}
   const a=actor,j=target.index,o=a.parts[j],vehicle=weapon==='vehicle'
   const strength=limit(damage,0,150)
   if(!strength)return {down:a.down,severed:false}
   o.damage+=strength
   a.hp-=strength*(j===2?1.85:j===1?1.13:j===0?.96:j>=7?.78:.67)
   const sever=gore&&!o.cut&&j>=2&&(strength>=112||o.damage>=(j===2?157:139))&&
     (weapon==='shotgun'||vehicle||o.damage>=159)
   const knock=a.hp<=0||sever||vehicle||!!a.rising&&strength>=10||
     j>=7&&strength>=68||weapon==='bat'&&j===2&&strength>46
   const wasDown=a.down
   // Keep the knockdown physical, but don't count a slow brush caused
   // by a pedestrian running into the side of a creeping car as assault.
   const closing=vehicle&&contact?contact.vx*contact.nx+contact.vz*contact.nz:Infinity
   if(!ambient&&!wasDown&&closing>3.2)law.report(a.faction||(vehicle?'reckless':'assault'),a)
   if(!a.down&&knock){
     if(fallen.length>=8)release(fallen[0],true)
     if(!a.dropped){context.fallen?.(a);a.dropped=true}
     ragdoll(world,a);fallen.push(a)
   }
   const shove=impulse.clone()
   if(shove.lengthSq()<.01)shove.set(cos(a.a),.12,sin(a.a))
   shove.setLength(limit(shove.length(),strength*.19,vehicle?74:48))
   if(a.down){
     if(sever&&o.joint?.isValid()){
       world.removeImpulseJoint(o.joint,true)
       o.joint=null;o.cut=true
     }
     // Split the momentum between a local strike and whole-body movement.
     const power=min(1,strength/94),force=shove.clone().normalize()
     if(vehicle&&contact&&!wasDown)transferImpact(a,o,point,contact)
     else if(!wasDown){
       const velocity=force.clone().multiplyScalar(power*(vehicle?6.2:2.46))
       velocity.x+=.52*(a.vx||0);velocity.z+=.52*(a.vz||0)
       velocity.y=max(velocity.y,vehicle?1.97:.84)
       for(const b of a.parts)b.body.setLinvel(velocity,true)
       a.parts[1].body.applyTorqueImpulse({x:force.z*3.2,y:1.41,z:-force.x*3.2},true)
     }
     const p=aux.copy(point).sub(o.p).clampLength(0,o.radius*.87).add(o.p)
     if(!contact)o.body.applyImpulseAtPoint(shove.clampLength(0,o.mass*(sever?6:4)),p,true)
     if(sever)o.body.applyTorqueImpulse({x:.24,y:.13,z:.32},true)
     a.elapsed=a.rest=0
   }else if(!a.rising){
     const scale=min(1,.35+strength/55)/max(.1,hypot(shove.x,shove.z))
     a.shoveX=scale*shove.x;a.shoveZ=scale*shove.z
     a.pushX=a.shoveX*2.83;a.pushZ=a.shoveZ*2.83
     a.stun=1;a.speed*=.47
   }
   if(gore)blood.burst(point,shove,sever?150:strength)
   panic(a.x,a.z)
   if(!a.down){a.fx=a.x-shove.x;a.fz=a.z-shove.z;a.fear=4.3}
   return {down:a.down,severed:o.cut&&sever}
 }
 function stroll(a,p,dt){
   if(a.rising){
     a.duck=0
     a.behavior='recover';a.pursuing=false
     animate(a,time,dt,floor)
     return
   }
   a.fear=max(0,a.fear-dt);a.stun=max(0,a.stun-2.8*dt);a.wait=max(0,a.wait-dt)
   motion.move(a,p,nearby,dt,time,law.level())
   routine.animate(a,dt)
   animate(a,time,dt,floor)
 }
 function limp(a,dt){
   a.elapsed+=dt
   const s=a.response
   if(a.distance>36)catchTerrain(a,floor)
   if(s?.event&&s.damageEnabled){
     const p=a.parts[0].body.translation()
     const f=impactAt(s.event,p.x,p.y-.27,p.z,field)
     a.washed=f.drag>.16
     loadSkeleton(a,f,dt,a.seed+s.age)
   }
   for(const o of a.parts){
     o.p.copy(o.body.translation());o.q.copy(o.body.rotation())
   }
   const pelvis=a.parts[0].p
   a.x=pelvis.x;a.z=pelvis.z;a.y=floor(a.x,a.z)
   if(gore&&!a.hazardDown&&a.hp<=5&&a.elapsed>.62&&a.elapsed-dt<=.62&&pelvis.y<a.y+.82)blood.pool(a.x,a.z,.98)
 }
 function recover(a,p,dt){
   if(a.hp<=5||a.response?.wet&&a.response.water>.54||a.elapsed<1.73||a.parts.some(o=>o.cut))return
   const pelvis=a.parts[0],velocity=pelvis.body.linvel(),spin=pelvis.body.angvel()
   const floorGap=pelvis.p.y-a.y
   if(floorGap<-.075||floorGap>.58||hypot(velocity.x,velocity.y,velocity.z)>.98||
      hypot(spin.x,spin.y,spin.z)>3.5){
     a.rest=0;return
   }
   a.rest+=dt
   if(a.rest<.32||blocked(a.x,a.z,a.y)||!impact.roomToRise(a))return
   if(p.foot&&hypot(a.x-p.x,a.z-p.z)<.84&&abs(p.y-a.y)<1.72)return
   if(residentsAt.some(b=>b!==a&&!b.offDuty&&!b.hidden&&!b.down&&abs(b.y-a.y)<1.65&&
     (a.x-b.x)**2+(a.z-b.z)**2<.84**2))return
   beginRise(a);detach(a)
   if(!a.faction){
     a.fx=p.x;a.fz=p.z;a.fear=5.8;a.escape=null
   }
 }
 function exposed(a,dt,p){
   const s=a.response,e=s?.event
   if(!e||a.distance>116||!p.hazard?.damageEnabled)return
   if(s.risk>.11&&(!s.screenAt||time>=s.screenAt)){
     s.screenAt=time+.25+a.id%7*.017
     s.screened=false
     const dx=e.x-a.x,dz=e.z-a.z,r=hypot(dx,dz)
     for(let i=.5;i<min(r-.1,8);i+=.53){
       if(blocked(a.x+dx*i/r,a.z+dz*i/r,a.y)){s.screened=true;break}
     }
   }
   const submerged=a.down&&a.parts[2].p.y+.11<a.y+s.water
   if(a.hp>5&&!a.rising){
     const hp=a.hp-exposureLoss(s,dt,submerged)
     // Respect the existing mobile ragdoll pool. No disabled actor can
     // remain upright if the last physical slot is already occupied.
     a.hp=max(a.down||fallen.length<maxStormBodies?0:6,hp)
     if(a.hp<=5)a.hazardDown=true
   }
   if(a.down||a.rising)return
   const f=impactAt(e,a.x,a.y,a.z,field)
   const danger=shouldFall(a,f)
   if(fallen.length<maxStormBodies&&(a.hazardDown||danger&&(!s.fell||s.age>s.stoodAt+1))){
     s.fell=true;s.wet=f.depth>.1;s.stoodAt=s.age
     ragdoll(world,a);fallen.push(a)
     throwResident(a,f,dt)
   }else if(f.force>.048){
     const k=s.screened&&!f.wash?.32:1
     a.pushX=(a.pushX||0)+dt*limit(f.ax+f.fx*f.drag,-34,34)*k
     a.pushZ=(a.pushZ||0)+dt*limit(f.az+f.fz*f.drag,-34,34)*k
   }
 }
 function update(dt,player){
   const p=player
   if(p.highland){
     if(group.visible){clear();group.visible=false;nearby.length=0}
     return
   }
   if(!group.visible){
     // Rebase all street elevations after returning from another survey.
     group.visible=true
     for(const a of residentsAt)a.y=floor(a.x,a.z)
   }
   dt=limit(dt,0,.1);time+=dt
   if(gore&&p.gore===false){
     blood.clear()
     for(const a of [...fallen])if(a.parts.some(o=>o.cut))release(a,true)
   }
   gore=p.gore!==false
   if(p.hazard?.event||responding){
     responding=false
     for(const a of residentsAt){
       if(a.offDuty||a.hidden||abs(a.x-p.x)>181||abs(a.z-p.z)>181)continue
       const prior=a.response
       a.response=observeIncident(a,p.hazard,dt)
       if(a.response)a.response.damageEnabled=!!p.hazard?.damageEnabled
       if(a.evac)responding=true
       if(!a.response&&prior){a.path=a.escape=null;a.duck=0}
     }
   }
   law.update(dt,p,residentsAt,dispatch)
   impact.begin(dt,p,law.cars)
   motion.begin(p);routine.begin(time)
   art.begin();spheres.length=0;nearby.length=0
   occupants(p)
   for(const a of residentsAt){
     let d=hypot(a.x-p.x,a.z-p.z)
     if(a.hidden){
       if(time<a.revive||d<35&&!a.reserve)continue
       a.hidden=false
     }
     if(a.down){
       impact.prepare(a);limp(a,dt);impact.resolve(a)
       exposed(a,dt,p)
       if(a.elapsed>46||d>(a.hazardFlight?149:55)){release(a,true);continue}
       recover(a,p,dt)
     }
     if(a.offDuty)continue
     if(a.driver&&!a.down&&(d>92||time>a.retire&&d>26)){release(a,false);continue}
     if(a.reserve&&!law.level()&&!a.down&&d>39){a.offDuty=true;continue}
     if(d>175)continue
     a.distance=d;a.priority=d*(a.down&&a.hazardFlight?.11:a.pursuing?.35:1);nearby.push(a)
   }
   nearby.sort((a,b)=>a.priority-b.priority)
   for(let i=0;i<nearby.length;i++)nearby[i].activeRig=i<maxOnScreen
   // The rendering budget never disables contact in the local physics
   // area, even in a group larger than the number of visible rigs.
   for(let i=maxOnScreen;i<nearby.length;i++){
     const a=nearby[i]
     if(!a.down&&a.distance<55){impact.prepare(a);impact.resolve(a)}
   }
   if(nearby.length>maxOnScreen)nearby.length=maxOnScreen
   nearby.sort((a,b)=>a.id-b.id)
   motion.contact.separate(p,nearby,dt)
   let closest=Infinity;activity=''
   for(const a of nearby){
     const d=a.distance
     if(a.hidden)continue
     if(!a.down){impact.prepare(a);stroll(a,p,dt);impact.resolve(a);exposed(a,dt,p)}
     art.submit(a,gore)
     if(d<closest&&a.response){activity=a.response.stage;closest=d}
     if(d<closest&&a.life?.working){activity=a.life.action||'';closest=d}
     if(d>135)continue
     for(const o of a.parts){
       const b=o.target
       b.x=o.p.x;b.y=o.p.y;b.z=o.p.z
       spheres.push(b)
     }
     for(const o of a.parts)if(o.ends){
       offset.set(0,o.half*.65*a.s,0).applyQuaternion(o.q)
       for(let j=0;j<2;j++){
         const e=o.ends[j],sign=j?1:-1
         e.x=o.p.x+sign*offset.x;e.y=o.p.y+sign*offset.y;e.z=o.p.z+sign*offset.z
         e.down=a.down;spheres.push(e)
       }
     }
   }
   for(const a of seated)art.submit(a,false)
   art.end()
   if(gore)blood.update(dt)
   if(p.hazard?.event)p.hazard.event.flyingPeople=fallen.filter(a=>a.down&&(a.parts[0].p.y>a.y+.8||a.washed&&a.response?.damageEnabled)).length
 }
 function clear(){
   routine.reset();activity=''
   for(const a of residentsAt)release(a,false)
   spheres.length=seated.length=0;time=0;blood.clear();law.clear();impact.clear();motion.contact.reset()
   art.begin();art.end()
 }
 // Fill the actual renderer with transient poses only. These actors never
 // enter the resident roster, target lists, physics or dispatch systems.
 function warm(w,stage){
   stage.restore(()=>{
     art.begin()
     for(const a of nearby)art.submit(a,gore)
     for(const a of seated)art.submit(a,false)
     art.end()
   })
   art.begin()
   // IDs 8140–8175 exercise every male/female hat and trouser mesh.
   for(let i=0;i<38;i++){
     const faction=i===36?'police':i===37?'gang':null
     const x=w.x+(faction?7:5+i*.96),z=faction?(i===36?1:-3):(i%2?5.46:-6.13)
     const k=faction?i-36:Math.floor(i/2)%6
     const a={id:faction?8200+i*2:8140+i,x,z,y:floor(x,z),k,s:residents[k][6],
       a:PI,yaw:new T.Quaternion(),seed:i,phase:(i*.21)%1,speed:.9,stun:0,look:0,
       faction,pursuing:!!faction,recoil:.11,goal:w}
     if(i<4)a.life={working:true,left:i===0?'umbrella':i===1?'bag':'',
       right:i===2?'cup':i===3?'phone':'',leftBlend:1,rightBlend:1,sip:0}
     a.parts=skeleton(a);animate(a,w.time,0)
     if(i===27)a.parts[4].cut=true
     art.submit(a,true)
   }
   art.end()
   law.warm(w,stage);blood.warm(w,stage)
 }
 return {update,weather:routine.weather,get activity(){return activity},targets:()=>spheres,hit,clear,law,panic,carjack,warm,limitWalker:motion.contact.limitWalker,
   navigation:motion.metrics,impacts:impact.metrics,
   snapshot:()=>nearby.concat(seated).map(a=>({id:a.id,x:a.x,z:a.z,a:a.a,speed:a.speed,faction:a.faction,
     y:a.parts[0].p.y,ground:a.y,flight:a.hazardFlight,health:a.hp,response:a.response?.stage,pose:a.response?.pose,risk:a.response?.risk,activity:a.life?.action,destination:a.life?.action==='shop'?a.life.shop?.name:undefined,umbrella:a.life?.left==='umbrella',stops:a.life?.stops,
     down:a.down,rising:!!a.rising,driver:!!a.driver,behavior:a.behavior,visible:a.sees,task:a.order?.mode})),
   get emergency(){
     if(!responding||!group.visible)return ''
     let running=0,alert=0,fallen=0,guide=0
     for(const a of nearby)if(a.response){
       alert++;if(a.down)fallen++
       else if(a.speed>2.3)running++
       else if(a.response.guide)guide++
     }
     return alert?[alert,running,guide,fallen].join(','):''
   },
   get active(){return nearby.length},get total(){return residentsAt.length-reserves.length-drivers.length}}
}

export {skeleton as residentSkeleton,animate as poseResident,ragdoll as fallResident}
