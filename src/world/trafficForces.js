import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {impactAt,bodyForce} from '../impactField.js'
const {sin,cos,abs,max,min,atan2,hypot}=Math
const clamp=(n,a,b)=>max(a,min(b,n))
const sample={},force={},force2={},axis=new T.Vector3(),up=new T.Vector3(0,1,0)
const spin=new T.Vector3(),arm=new T.Vector3()
export function syncHull(o){
 const b=o.body,p=b.translation(),q=b.rotation(),v=b.linvel()
 o.prevX=o.x;o.prevY=o.y;o.prevZ=o.z;o.prevYaw=o.yaw
 o.x=p.x;o.y=p.y;o.z=p.z
 o.vx=v.x;o.vy=v.y;o.vz=v.z
 o.yaw=atan2(2*(q.y*q.w-q.x*q.z),1-2*(q.y*q.y+q.z*q.z))
 o.turn=atan2(sin(o.yaw-o.prevYaw),cos(o.yaw-o.prevYaw))
 o.reset=false
 return q
}
const massOf=o=>o.source.boat?3100:o.w>8?10500:o.w>5.8?4600:o.kind==='police'?1840:1420
function uproot(o,e,f){
 const {body,source,collider}=o
 const mass=massOf(o)
 const j=source.displaced={q:new T.Quaternion(),x:o.x,y:o.y,z:o.z,spin:0,height:o.h,
   boat:!!source.boat,mass,ground:e.ground||(()=>-10),age:0,phase:.32*o.x+.6*o.z,scorch:0,ice:f.ice}
 // Change ownership of the very same collision box. No second copy
 // remaining on the road, no lost takeover, no swept spawn segment.
 body.setBodyType(R.RigidBodyType.Dynamic,true)
 collider.setMass(mass)
 collider.setRestitution(.19)
 collider.setFriction(.63-.58*j.ice)
 if(j.ice>.23)collider.setFrictionCombineRule(R.CoefficientCombineRule.Min)
 body.recomputeMassPropertiesFromColliders()
 body.setLinearDamping(.052);body.setAngularDamping(.34)
 body.setLinvel({x:o.vx,y:clamp(o.vy,-2,2),z:o.vz},true)
 body.setAngvel({x:.34*cos(j.phase),y:0,z:.35*sin(j.phase)},true)
 j.q.copy(body.rotation())
 source.speed=0
 o.pending=false
}
export function vehicleForces(){
 const free=[]
 let event,focus
 function begin(player){
   free.length=0
   const w=focus=player.source?.world
   event=w?.hazard?.damageEnabled?w.hazard.event:null
   if(w?.hazard?.event)w.hazard.event.flyingCars=0
 }
 function enroll(o){
   const source=o.source
   if(o.kind==='flight'||source.taken||source.parkedId)return false
   if(!source.displaced){
     if(!event||focus.boarding?.car===o)return false
     if(o.kind==='traffic'&&focus.highland||hypot(o.x-focus.x,o.z-focus.z)>132)return false
     const f=impactAt(event,o.x,o.y-o.h*.5,o.z,sample)
     const cohesion=clamp(massOf(o)/1450,.8,2.7)
     const skid=f.ice>.53&&hypot(o.vx,o.vz)>4.1&&!source.boat
     const disable=f.heat>.52||f.systems>.79&&f.shock>.18
     if(!(skid||disable||f.lift>7.9*cohesion||f.shock>.35||f.quake>.57||f.depth>.36&&f.drag>.12&&(!source.boat||abs(f.water+10)>.24||hypot(f.fx,f.fz)>1.26)||
       f.drag>.9&&hypot(f.fx,f.fz)>2.3||hypot(f.ax,f.az)>7.9*cohesion||f.cut>.4))return false
     uproot(o,event,f)
   }
   free.push(o)
   return true
 }
 function apply(dt){
   for(const o of free){
     const {source:s,body:b}=o,j=s.displaced
     const p=b.translation(),v=b.linvel()
     const near=!(o.kind==='traffic'&&focus.highland)&&abs(p.x-focus.x)<185&&abs(p.z-focus.z)<185
     if((!event||!near)&&b.isSleeping())continue
     const f=event&&near?impactAt(event,p.x,p.y-o.h*.5,p.z,sample):null
     const a=f?bodyForce(f,v.x,v.y,v.z,j.mass,o.h,force):{x:0,y:-9.81,z:0}
     if(f?.heat>.18)j.scorch=min(1,j.scorch+f.heat*dt*.193)
     if(abs(j.ice-(f?.ice||0))>.035){
       j.ice=f?.ice||0;o.collider.setFriction(.63-j.ice*.58)
     }
     const q=b.rotation()
     // Project the pressure centre upwind and on to the upper half of the
     // body. Its eccentricity produces an actual overturning moment.
     const k=f?max(f.swirl,f.shock,f.quake,f.force):0
     if(j.boat){
       const wave=f?.wash?max(-10,f.water):-10
       const draft=wave+.38-p.y
       if(draft>-.42){
         a.y=max(a.y,clamp(21*draft-5.5*v.y,-9.81,40))
         up.set(0,1,0).applyQuaternion(q)
         b.applyTorqueImpulse({x:-up.z*j.mass*dt*4,y:0,z:up.x*j.mass*dt*4},true)
       }
     }
     const m=j.mass*dt
     axis.set(a.x,a.y+9.81,a.z).clampLength(0,106).multiplyScalar(m)
     if(axis.lengthSq()>.0001){
       arm.set(.19*o.w*sin(j.phase+.73*j.age),.24*o.h,.22*o.d*cos(j.phase)).applyQuaternion(q)
       arm.multiplyScalar(min(1,k*1.7+(f?.drag||0)*.38)).add(p)
       b.applyImpulseAtPoint(axis,arm,true)
     }
     const w=b.angvel()
     if(w.x*w.x+w.y*w.y+w.z*w.z>32)b.setAngvel(spin.copy(w).setLength(5.65),true)
     if(f?.swirl>.04||j.boat){
       const lift=f?.swirl||0
       spin.set(1.47*sin(j.phase),2.4*(event?.southern?-1:1),1.27*cos(j.phase+.71*j.age)).multiplyScalar(lift)
       spin.x-=.42*w.x;spin.y-=.28*w.y;spin.z-=.38*w.z
       b.applyTorqueImpulse(spin.multiplyScalar(m*1.55),true)
     }
     // The local trimesh follows the player. Outside its radius retain
     // contacts with the surveyed terrain instead of falling into the void.
     if(p.y< -13||abs(p.x-focus.x)>39||abs(p.z-focus.z)>39){
       const h=j.ground(p.x,p.z)
       if(Number.isFinite(h)){
         up.set(0,1,0).applyQuaternion(axisQuaternion.copy(q).invert())
         const r=(abs(up.x)*o.w+abs(up.y)*o.h+abs(up.z)*o.d)*.5
         if(p.y<h+r-.085){
           p.y=h+r-.04;b.setTranslation(p,true)
           b.setLinvel({x:v.x*.85,y:max(0,-.16*v.y),z:v.z*.85},true)
           b.setAngvel({x:w.x*.86,y:w.y*.89,z:w.z*.86},true)
         }
       }
     }
     j.washed=f?.drag>.16&&hypot(v.x,v.z)>1.3
     j.age+=dt
   }
 }
 function finish(){
   for(const o of free){
     const s=o.source,j=s.displaced
     const q=syncHull(o)
     j.x=o.x;j.y=o.y;j.z=o.z;j.q.copy(q)
     if(event&&!(o.kind==='traffic'&&focus.highland)&&(j.washed||o.y-o.h*.5>(j.boat?-10:j.ground(o.x,o.z))+.8))event.flyingCars++
     j.spin+=hypot(o.x-o.prevX,o.z-o.prevZ)/.334
     s.x=o.x;s.z=o.z;s.yaw=o.yaw;s.a=-o.yaw
     s.y=o.kind==='traffic'?o.y:o.y-o.h*.5
     if(o.kind==='police'){s.speed=0;s.disabled=true}
   }
 }
 return {begin,enroll,apply,finish,get active(){return free.length}}
}
const axisQuaternion=new T.Quaternion()
export function displacedPose(object,j,x=j.x,y=j.y,z=j.z,offset=j.height*.5){
 object.position.set(x,y,z)
 object.quaternion.copy(j.q)
 object.scale.setScalar(1)
 object.translateY(-offset);object.updateMatrix()
 return object.matrix
}
// A shared force sample per skeleton. Accelerate each segment according
// to the actual velocity of that segment, including submerged limbs.
export function loadSkeleton(a,f,dt,seed){
 let mass=0
 for(const o of a.parts)mass+=o.mass*a.s
 for(const o of a.parts){
   const b=o.body,p=b.translation(),v=b.linvel()
   if(f.wash)f.depth=max(0,f.water-p.y+o.radius)
   const g=bodyForce(f,v.x,v.y,v.z,mass,1.69*a.s,force2)
   const m=dt*o.mass*a.s
   axis.set(g.x,g.y+9.81,g.z)
   if(f.wash&&f.depth>.06){
     axis.y=max(axis.y,(11.5-v.y*3.41)*min(1,f.depth/.29))
   }
   const torque=(o===a.parts[1]?1:o===a.parts[0]?-1:0)*f.swirl
   if(f.swirl>.02){
     // Body area and exposure vary. Small-scale crosswinds keep a
     // whole group from converging on precisely the same orbit.
     const gust=f.swirl*(11+3*sin(seed*1.3))
     axis.x+=gust*cos(seed*.68+a.seed);axis.z+=gust*sin(seed*.68+a.seed)
     axis.y+=gust*.65*sin(a.seed*3.41)
   }
   axis.x+=torque*(3.4+4*sin(seed));axis.z+=torque*(5.8+2*cos(seed))
   if(axis.lengthSq()>.001)b.applyImpulse(axis.clampLength(0,105).multiplyScalar(m),true)
 }
}

export function shouldFall(a,f){
 const strength=.95+.12*sin(a.seed)
 return f.ice>.77*strength&&a.speed>2.85||f.depth>.84*strength||f.swirl>.32*strength||f.shock>.37*strength||
   f.quake>.7*strength||f.cut>.52||f.lift>9.6*strength||
   (f.drag>1.26&&hypot(f.fx,f.fz)>2.9*strength)||hypot(f.ax,f.az)>14.7*strength
}
export function throwResident(a,f,dt){
 a.hazardFlight=true
 const x=f.ax+f.fx,z=f.az+f.fz,k=min(1,f.force),d=max(1,hypot(x,z))
 const vx=(a.vx||0)*.54+x/d*3.14*k,vz=(a.vz||0)*.54+z/d*3.14*k
 for(const o of a.parts)o.body.setLinvel({x:vx,y:.22+.47*k,z:vz},true)
 a.parts[1].body.applyTorqueImpulse({x:z/d*2.4*k,y:.86*k,z:-x/d*2.4*k},true)
 loadSkeleton(a,f,dt,a.seed)
}
export function catchTerrain(a,floor){
 const u=a.parts[0].body.translation(),ground=floor(u.x,u.z)
 if(!Number.isFinite(ground)||u.y>ground-.08)return
 for(const o of a.parts){
   const b=o.body,p=b.translation(),v=b.linvel()
   p.y+=ground+.31-u.y
   b.setTranslation(p,true)
   b.setLinvel({x:v.x*.7,y:max(0,-v.y*.12),z:v.z*.7},true)
 }
}
