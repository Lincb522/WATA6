import {swingArc,supportWave} from '../strideArc.js'
import {Matrix4,Quaternion,Vector3} from 'three'

const {sin,cos,atan2,abs,hypot,min,max,sqrt,exp,PI}=Math
const limit=(x,l,h)=>max(l,min(x,h))
const arc=x=>atan2(sin(x),cos(x))
const ease=t=>t*t*(3-2*t)
const smooth=(lo,hi,x)=>ease(limit((x-lo)/(hi-lo),0,1))
const follow=(v,target,r,dt)=>v==null||dt===0?target:v+(target-v)*(1-exp(-r*dt))
const foot=()=>({goal:new Vector3(),anchor:new Vector3(),dx:0,dy:0,dz:0,da:0})
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1),down=new Vector3(0,-1,0)
const direction=new Vector3(),bend=new Vector3(),segment=new Vector3(),joint=new Vector3()
const q=new Quaternion()
const frame=new Matrix4(),axisX=new Vector3(),axisY=new Vector3(),axisZ=new Vector3()

// Keep the travel direction separate from the direction of the chest.
// A side-step, a retreat and a turn on the spot all use the same two feet.
export function advanceStride(a,t,dt,floor){
 const {x,y,z,s,a:yaw}=a,c=cos(yaw),v=sin(yaw)
 const g=a.stride??={feet:[foot(),foot()]}
 const speed=a.gait??a.speed,sign=a.backpedal?-1:1
 const vx=a.vx??c*speed*sign,vz=a.vz??v*speed*sign
 const reset=g.x==null||hypot(x-g.x,z-g.z)>.95*s||t-g.t>.3||t<g.t
 const da=reset?0:arc(yaw-g.yaw)
 g.ground=reset?y:follow(g.ground,y,19,dt)
 const inv=1/max(.1,speed),turn=dt>0?limit(da/dt,-6,6):0
 const forward=g.forward=follow(g.forward,limit((vx*c+vz*v)*inv,-1,1),19,dt)
 const side=g.side=follow(g.side,limit((vz*c-vx*v)*inv,-1,1),19,dt)
 const drive=g.drive=follow(g.drive,smooth(.055,.79,speed),13,dt)
 const walk=g.walk=follow(g.walk,smooth(.32,1.62,speed/s),10,dt)
 const run=g.run=follow(g.run,smooth(1.53,3.73,speed/s),10,dt)
 g.turn=follow(g.turn,turn/4,12,dt)
 g.twist=reset?0:limit((g.twist+da)*exp(-10*dt),-.44,.44)
 const acceleration=reset||dt<=0?0:((vx-g.vx)*c+(vz-g.vz)*v)/dt
 g.lean=follow(g.lean,limit(acceleration*.016,-.124,.097),11,dt)
 const pivot=abs(g.turn)*(1-drive)
 // Lengthen the step before speeding up the cadence. Shorten the contact
 // interval as the walker breaks into a run, without overextending a knee.
 // Shorter steps for a cautious walk. A resident's build determines
 // cadence, without drifting the planted foot away from its anchor.
 const style=g.style??=sin((a.seed||0)*7.36)
 const length=(.826+.398*walk+1.026*run+.275*max(0,speed/s-4.29))*s*(1-.143*abs(side))*(1+.046*style)
 const stance=min(.591-.336*run,(.583-.061*sin(PI*run))*s/length)*(1-.221*abs(side))
 const cycles=dt*speed/length+abs(da)*(.48-.43*drive)
 a.phase=(a.phase+min(cycles,2.31*dt))%1
 const wave=a.phase*2*PI
 g.shift=-sin(wave+.11+.464*run)*drive-.57*pivot*sin(wave)
 g.swing=cos(wave-.025+.338*run)*drive*forward
 g.shoulder=follow(g.shoulder,cos(wave+.295+.451*run)*drive*forward,21,dt)
 g.wrist=follow(g.wrist,g.shoulder,23,dt)
 g.pivot=pivot*sin(wave+.11)
 g.breath=(sin(t*2.43+a.seed)+.22*sin(t*3.9+a.seed))*(1-.47*drive)
 // The centre of mass rises over the loaded foot at a walk and reaches
 // its apex *in flight* while running. Feet follow the same stride clock.
 g.bob=drive*(.022+.017*run)*supportWave(wave,stance)
 // The free leg catches up along a cubic arc. Matching velocity at both
 // ends removes the hard reversal at toe-off and heel contact.
 const canPin=!reset&&dt>0&&(speed<.07||hypot(x-g.x,z-g.z)>1e-7)
 for(let j=0;j<2;j++){
   const f=g.feet[j],e=j?1:-1
   const phase=(a.phase+.5*j)%1
   const u=limit((phase-stance)/(1-stance),0,1)
   swingArc(f,phase,stance,run)
   const swing=f.clearance
   const reach=.5*stance*f.travel*length*drive
   // The shorter shin on the resident rig reaches full flex sooner.
   // Carry some clearance into late swing to avoid a knee snap at toe-off.
   const pickup=swing+run*.62*(sin(PI*u)**2-swing)
   const lift=pickup*((.071+(a.response?.run?.174:.145)*run)*drive+.077*pivot)+.051*f.strike*drive*run
   const pitch=(-(.281+.191*run)*f.liftOff+.127*f.strike)*drive*forward
   const front=.018*s+(.022*run*s+reach)*forward-e*.052*s*side
   const track=.201-(.022+.019*run)*drive*(1-abs(side))
   const lateral=e*(track+.111*abs(side)+.019*swing*drive)*s+reach*side
   const fx=x+c*front-v*lateral,fz=z+v*front+c*lateral
   const raw=floor?.(fx,fz),fy=Number.isFinite(raw)?limit(raw,y-.22,y+.22):y
   const aim=yaw+e*.187+side*.24+g.turn*.12
   const plant=phase<stance&&(drive>.23||pivot>.055)&&canPin
   // Sample the supporting plane on contact. The sole keeps its angle
   // until the foot comes free, just like its position and heading.
   if(reset||plant&&(!f.planted||phase<f.phase)){
     const dx=cos(aim),dz=sin(aim)
     const front=floor?.(fx+.21*s*dx,fz+.21*s*dz)
     const edge=floor?.(fx-.128*s*dz,fz+.128*s*dx)
     f.slope=Number.isFinite(front)?limit(atan2(front-fy,.21*s),-.245,.245):0
     f.bank=Number.isFinite(edge)?limit(atan2(fy-edge,.128*s),-.2,.2):0
   }
   if(plant&&f.planted&&phase>=f.phase){
     f.dx=limit(f.anchor.x-fx,-.266*s,.266*s)
     f.dz=limit(f.anchor.z-fz,-.266*s,.266*s)
     f.dy=limit(f.anchor.y-fy,-.22,.22)
     f.da=limit(arc(f.yaw-aim),-.71,.71)
   }else if(plant||reset){
     f.anchor.set(fx,fy,fz);f.yaw=aim
     f.dx=f.dz=f.dy=f.da=0
   }else{
     const release=exp(-13*dt)*(1-smooth(0,.72,u))
     f.dx*=release;f.dz*=release;f.dy*=release;f.da*=release
   }
   f.phase=phase;f.planted=plant
   const roll=max(.205*-sin(pitch),.106*sin(pitch))*(1-.71*swing)
   f.goal.set(fx+f.dx,fy+f.dy+(.072+roll+lift)*s,fz+f.dz)
   f.angle=aim+f.da;f.pitch=pitch+f.slope*(1-swing);f.roll=f.bank*(1-swing)
 }
 g.x=x;g.z=z;g.yaw=yaw;g.vx=vx;g.vz=vz;g.t=t
 return g
}

// Lower the hips on steps and uneven ground before solving either leg.
// The physical lengths are fixed by the same hip, knee and ankle sockets
// used by Rapier and the skinned mesh.
export function settlePelvis(a){
 const b=a.parts,p=b[0].p,s=a.s
 for(let i=0;i<2;i++){
   const f=a.stride.feet[i].goal
   joint.copy(b[7+2*i].socket).multiplyScalar(s).applyQuaternion(b[0].q).add(p)
   const r2=((joint.x-f.x)**2+(joint.z-f.z)**2)/(s*s)
   const reach=s*sqrt(max(.39,.798**2-r2))
   const over=joint.y-f.y-reach,soft=(.006+.013*a.stride.drive)*s
   // Ease into the reach limit. A hard clamp would straighten both links
   // instantly, then snap them back into flexion on the following frame.
   if(over>-soft)p.y-=over>=soft?min(over,.132*s):(over+soft)**2/(4*soft)
 }
}

export function solveLeg(a,side,place){
 const {parts:b,s}=a,k=7+2*side,f=a.stride.feet[side]
 const hip=b[0],thigh=b[k],shin=b[k+1]
 joint.copy(thigh.socket).multiplyScalar(s).applyQuaternion(hip.q).add(hip.p)
 direction.subVectors(f.goal,joint)
 const u=thigh.anchor.y-shin.socket.y,v=shin.anchor.y+.205
 const d=limit(direction.length()/s,.19,u+v-.0001)
 direction.normalize()
 const along=(u*u-v*v+d*d)/(2*d),out=sqrt(max(0,u*u-along*along))
 // Project the knee pole into the actual swing plane. This lets the knee
 // bend forward even if the ankle is behind or beside the character.
 bend.set(1,0,side?.141:-.141).applyQuaternion(a.yaw)
 bend.addScaledVector(direction,-direction.dot(bend)).normalize()
 axisZ.crossVectors(direction,bend).normalize()
 segment.copy(direction).multiplyScalar(along).addScaledVector(bend,out)
 hingeFrame(thigh.q,segment)
 segment.copy(direction).multiplyScalar(d-along).addScaledVector(bend,-out)
 hingeFrame(shin.q,segment)
 shin.ankle.setFromAxisAngle(Y,-f.angle).multiply(q.setFromAxisAngle(Z,f.pitch)).multiply(q.setFromAxisAngle(X,f.roll))
 place(k);place(k+1)
}

// Both sides of a Rapier hinge must share one Z axis at hand-off. Fix the
// twist without moving either endpoint, including the two-handed grip.
function hingeFrame(rotation,link){
 axisY.copy(link).normalize().negate()
 axisX.crossVectors(axisY,axisZ)
 rotation.setFromRotationMatrix(frame.makeBasis(axisX,axisY,axisZ))
}
export function alignElbow(upper,lower){
 direction.copy(down).applyQuaternion(upper.q)
 segment.copy(down).applyQuaternion(lower.q)
 axisZ.crossVectors(direction,segment)
 if(axisZ.lengthSq()<.0001)return
 axisZ.normalize()
 hingeFrame(upper.q,direction)
 hingeFrame(lower.q,segment)
}

// The open hand hangs alongside the thigh. Keep the upper arm outboard
// of the sculpted abdomen and let the elbow trail its shoulder. Running
// increases elbow flexion while the lead hand swings towards the chest.
export function poseFreeArm(a,side,aim,shock,brace,orient){
 const g=a.stride,e=side?1:-1,j=3+2*side
 const {drive,run,breath,turn}=g
 const loose=a.faction==='gang'&&!side?aim:0
 const pace=(.31+(a.response?.run?.478:.371)*run)*(1+.058*g.style)
 const swing=e*(g.shoulder*.64+g.swing*.36)*pace
 const trailing=e*(g.wrist*.65+g.shoulder*.35)*pace
 const counter=e*(.066*g.pivot+.093*turn-.084*g.side)
 const idle=.021*sin(g.t*1.54+a.seed+e)*(1-drive)
 const duck=a.duck||0
 const upper=-.136-.347*run+swing+counter+idle-.015*breath-.17*loose+.55*brace+.58*duck
 const bend=.266+.106*drive+.96*run+(.145+.225*run)*trailing+.029*breath+.453*shock+.196*brace+.96*duck
 const lower=upper+bend+.215*(trailing-swing)
 const spread=.393+.029*run+.236*shock+.021*sin(g.t*1.8+a.seed+e)
 orient(j,upper,-e*spread)
 orient(j+1,lower,-e*(.102-.092*swing-.252*run-.119*brace+.143*loose))
}

// Keep the contact pose as the source for the get-up. Interpolate bone
// rotations, then rebuild child positions from their shared sockets.
export function beginRise(a){
 const b=a.parts
 a.rising={time:0,root:b[0].p.clone(),rotation:b.map(link=>link.q.clone())}
 const heading=direction.set(0,1,0).applyQuaternion(b[1].q)
 if(hypot(heading.x,heading.z)>.42){
   const face=segment.set(1,0,0).applyQuaternion(b[1].q)
   a.a=atan2(heading.z,heading.x)+(face.y>0?PI:0)
 }
 a.heading=a.a;a.stride=null;a.gait=a.vx=a.vz=a.speed=a.turnRate=0
 a.gripLift=a.look=a.recoil=0;a.stun=1;a.path=null
}

export function risePose(a,dt){
 const r=a.rising
 if(!r)return 0
 r.time+=dt
 if(r.time>=1.32){a.rising=null;a.stun=0;return 0}
 return 1-smooth(.45,1.32,r.time)
}
export function blendRise(a,place){
 const {parts:b,rising:r}=a
 b[0].p.lerp(r.root,1-smooth(.05,.63,r.time))
 let lift=0
 for(let i=0;i<b.length;i++){
   const part=b[i]
   const progress=i>6?smooth(0,.57,r.time):i>2?smooth(0,.48,r.time):smooth(.04,.64,r.time)
   part.q.slerp(r.rotation[i],1-progress)
   if(part.ankle)part.ankle.slerp(r.rotation[i],1-progress)
   if(i)place(i)
   // A straight quaternion blend can swing a bent limb under the street.
   // Use the lowest support point to bring the body up as a single chain.
   if(i>=3){
     const localY=direction.set(0,1,0).applyQuaternion(part.q).y
     const height=part.radius*.77+(part.half-part.radius*.77)*abs(localY)
     lift=max(lift,a.y+height*a.s-part.p.y)
     if(part.ankle){
       const ankleY=part.p.y-localY*.205*a.s
       const slope=direction.set(1,0,0).applyQuaternion(part.ankle).y
       lift=max(lift,a.y+(.072+max(-.219*slope,.121*slope))*a.s-ankleY)
     }
   }
 }
 if(lift>0)for(const part of b)part.p.y+=lift*smooth(0,.14,r.time)
}

// Props are carried by the resident's existing wrist bones. Both palms
// share a target frame during a photograph, while an umbrella, a cup or
// a shopping bag only replaces the swing of the hand actually in use.
const wrist=new Vector3(),shoulder=new Vector3(),elbow=new Vector3(),ik=new Quaternion()
export function dailyArm(a,side,place,t){
 const l=a.life
 const r=a.response
 if((!l&&!r)||a.down||a.rising||a.stun||a.fear>0&&!r)return
 const photo=!r&&!side&&l.right==='photo'&&!l.left
 const type=r?r.pose:photo?'photo':side?l.right:l.left,k=r?r.blink:(side||photo)?l.rightBlend:l.leftBlend
 if(!type||!(k>.001))return
 const e=side?1:-1,j=3+side*2,parts=a.parts,s=a.s,chest=parts[1]
 const wave=sin(5.63*t+a.seed)
 switch(type){
   case 'startle':wrist.set(.38,.19+.03*wave,e*.38);break
   case 'guide':
     if(!side)return
     wrist.set(.19+.18*wave,.35+.14*wave,.66-.06*wave);break
   case 'brace':wrist.set(.09,.53+.014*wave,e*.22);break
   case 'shield':
     if(!side)return
     wrist.set(.28,.467+.021*wave,.129);break
   case 'mask':
     if(!side)return
     wrist.set(.243,.336+.012*wave,.054);break
   case 'look':
     if(side)return
     wrist.set(.152,.526,-.159);break
   case 'phone':wrist.set(.186,.344,.277);break
   case 'photo':wrist.set(.51,.263,e*.109);break
   case 'cup':wrist.set(.452-.056*l.sip,-.097+.321*l.sip,.337-.247*l.sip);break
   case 'speak':wrist.set(.406+.062*wave,.084+.13*wave,.486+.051*wave);break
   case 'browse':wrist.set(.516+.029*wave,.046+.067*wave,.173);break
   case 'umbrella':wrist.set(.28,.031,-.421);break
   case 'bag':wrist.set(.04+a.stride.shoulder*.093,-.512,-.53);break
   default:return
 }
 wrist.multiplyScalar(s).applyQuaternion(chest.q).add(chest.p)
 shoulder.copy(parts[j].socket).multiplyScalar(s).applyQuaternion(chest.q).add(chest.p)
 direction.subVectors(wrist,shoulder)
 const length=limit(direction.length()/s,.123,.606)
 direction.normalize()
 const along=(.32**2-.289**2+length*length)/(2*length)
 bend.set(-.296,-.72,e*.85).applyQuaternion(chest.q)
 bend.addScaledVector(direction,-direction.dot(bend)).normalize()
 elbow.copy(shoulder).addScaledVector(direction,along*s).addScaledVector(bend,s*sqrt(max(0,.32*.32-along*along)))
 ik.setFromUnitVectors(down,segment.subVectors(elbow,shoulder).normalize()).multiply(a.yaw)
 parts[j].q.slerp(ik,k);place(j)
 ik.setFromUnitVectors(down,segment.subVectors(wrist,elbow).normalize()).multiply(a.yaw)
 parts[j+1].q.slerp(ik,k);place(j+1)
}
