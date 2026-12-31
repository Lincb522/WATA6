import * as T from 'three'
import {createVehicleSweep,sweepBall,separateBall} from './bodySweep.js'

const {max,min,abs,hypot,cos,sin}=Math
const V=(...p)=>new T.Vector3(...p)
const clamp=(x,l,h)=>max(l,min(h,x))
const centre=V(),angular=V(),velocity=V(),offset=V(),force=V()
const axis=V()

// Initialize the articulated bodies with the runner's inertia, the motion
// of the striking face, and the moment about the skeleton's centre of mass.
// The actual contact link receives the remaining local impulse.
export function transferImpact(a,link,point,h){
 const n=V(h.nx,h.ny,h.nz),car=V(h.vx,h.vy,h.vz)
 const incoming=clamp(car.dot(n),0,33),speed=min(35,h.speed)
 let mass=0
 centre.set(0,0,0)
 for(const o of a.parts){centre.addScaledVector(o.p,o.mass);mass+=o.mass}
 centre.divideScalar(mass)
 velocity.set(a.vx??cos(a.a)*a.speed,0,a.vz??sin(a.a)*a.speed)
 velocity.multiplyScalar(.48).addScaledVector(n,incoming*.77)
 velocity.addScaledVector(car.addScaledVector(n,-car.dot(n)),.18)
 velocity.y=max(velocity.y,.74+min(4.2,speed*.172))
 angular.subVectors(point,centre).cross(n).multiplyScalar(min(16,speed*1.28)).clampLength(0,8)
 for(const o of a.parts){
   offset.subVectors(o.p,centre)
   force.crossVectors(angular,offset).add(velocity)
   o.body.setLinvel(force,true);o.body.setAngvel(angular,true)
 }
 force.copy(n).multiplyScalar(min(46,speed*2.32,link.mass*3.6))
 offset.subVectors(point,link.p).clampLength(0,link.radius*.9).add(link.p)
 link.body.applyImpulseAtPoint(force,offset,true)
}

function samples(){
 return Array.from({length:33},()=>({p:V(),r:0,j:0,group:0}))
}
// Capsule tips matter as much as their centres: a wheel can catch an ankle
// without ever overlapping the hips. Keep disconnected links independent.
function capture(a,out){
 let n=0
 for(let j=0;j<a.parts.length;j++){
   const o=a.parts[j]
   const r=(j===0?.225:j===1?.251:j===2?.225:o.radius*.91)*a.s
   const h=j===1?.113*a.s:j<3?0:max(.035,o.half*a.s-r*.81)
   let group=j
   while(group&&!a.parts[group].cut)group=a.parts[group].parent
   axis.set(0,h,0).applyQuaternion(o.q)
   const count=h?3:1
   for(let k=0;k<count;k++){
     const sample=out[n++]
     sample.p.copy(o.p)
     if(k)sample.p.addScaledVector(axis,k===1?1:-1)
     sample.r=r;sample.j=j;sample.group=group
   }
   if(o.ankle){
     // Toe and heel use the same orientation as the rendered foot.
     axis.set(0,-.205*a.s,0).applyQuaternion(o.q).add(o.p)
     for(let tip=0;tip<2;tip++){
       const sample=out[n++]
       sample.p.set(tip?.182:-.055,0,0).multiplyScalar(a.s)
         .applyQuaternion(a.down?o.q:o.ankle).add(axis)
       sample.r=.071*a.s;sample.j=j;sample.group=group
     }
   }
 }
 return n
}

export function createResidentImpact(drive,floor,hit){
 const sweep=createVehicleSweep(drive)
 const before=samples(),after=samples(),near=[],vehicles=[],parked=[]
 const metrics={contacts:0,knockdowns:0,corrections:0,last:null}
 let driving=false
 function begin(dt,player,police){
   driving=!player.foot;vehicles.length=parked.length=0
   for(const car of sweep.begin(dt,player,police)){
     if(car.kind==='traffic'&&car.vx*car.vx+car.vz*car.vz<2.25)parked.push(car)
     const gap=car.y-car.hy-floor(car.x,car.z)
     // Include the low wheel/axle band under a road chassis. Do not turn a
     // flying aircraft, a bridge span or a boat into a ground-level wall.
     if(gap>.025&&gap<.52){
       const drop=(gap-.02)*.5
       vehicles.push({...car,y:car.y-drop,prevY:car.prevY-drop,hy:car.hy+drop,minY:car.minY-2*drop})
       continue
     }
     vehicles.push(car)
   }
 }
 function occupied(x,z,y){
   for(const c of parked){
     if(y+1.66<c.minY||y+.05>c.maxY)continue
     const dx=x-c.x,dz=z-c.z
     if(abs(dx*c.u+dz*c.v)<c.hx+.42&&abs(dz*c.u-dx*c.v)<c.hz+.42)return true
   }
   return false
 }
 function roomToRise(a){
   for(const c of vehicles){
     if(a.y+1.94*a.s<c.minY||a.y+.03>c.maxY)continue
     const dx=a.x-c.x,dz=a.z-c.z
     if(abs(dx*c.u+dz*c.v)<c.hx+.68*a.s&&abs(dz*c.u-dx*c.v)<c.hz+.68*a.s)return false
   }
   return true
 }
 function prepare(a){
   near.length=0
   const margin=a.down?3.35:1.52
   for(const c of vehicles){
     if(a.y-margin>c.maxY||a.y+2.36<c.minY)continue
     const x=a.x-c.x,z=a.z-c.z
     if(!a.down&&abs(x)+abs(z)<21){
       const along=x*c.u+z*c.v,side=z*c.u-x*c.v,v=c.vx*c.u+c.vz*c.v
       if(abs(v)>1.1&&along*Math.sign(v)>0&&abs(along)<c.hx+min(13,abs(v)*.78)&&abs(side)<c.hz+1.28){
         const sign=side<0?-1:1
         a.fear=max(a.fear,.86);a.wait=0
         a.fx=a.x+c.v*sign*3-c.u*.67;a.fz=a.z-c.u*sign*3-c.v*.67
       }
     }
     if(a.x-margin>c.maxX||a.x+margin<c.minX||a.z-margin>c.maxZ||a.z+margin<c.minZ)continue
     near.push(c)
   }
   if(near.length)capture(a,before)
 }
 function shift(a,group,n,step,h){
   let mass=0
   const delta=offset.copy(n).multiplyScalar(step)
   const normalSpeed=max(0,n.x*h.vx+n.y*h.vy+n.z*h.vz)
   for(let i=0;i<a.parts.length;i++){
     let k=i
     while(k&&!a.parts[k].cut)k=a.parts[k].parent
     if(k!==group)continue
     const o=a.parts[i]
     o.p.add(delta);mass+=o.mass*a.s
     if(!o.body)continue
     // Translate connected links together so the solver never has to
     // stretch or snap a joint to recover from a tunneled contact.
     o.body.setTranslation(o.p,true)
     const v=velocity.copy(o.body.linvel())
     const inward=normalSpeed-v.dot(n)
     if(inward>0)o.body.setLinvel(v.addScaledVector(n,min(inward,30)),true)
   }
   if(!group){
     a.x+=delta.x;a.z+=delta.z;a.y=floor(a.x,a.z)
     if(a.rising)a.rising.root.add(delta)
     if(a.stride){
       a.stride.x+=delta.x;a.stride.z+=delta.z
       for(const f of a.stride.feet)f.anchor.add(delta)
     }
     if(a.muzzle)a.muzzle.add(delta)
     if(a.sidearm)a.sidearm.p.add(delta)
     if(!a.down&&normalSpeed<2.3){a.speed*=.44;a.path=null}
   }
   return mass
 }
 function correct(a,c,count,h,s,impact){
   const group=s.group,n=V(h.nx,h.ny,h.nz)
   // A low chassis may have the ground as its nearest face. Never push
   // a person underneath that face. Resolve to a horizontal edge instead.
   if(n.y<-.28||!a.down&&n.y>.54){
     const x=s.p.x-c.x,z=s.p.z-c.z,u=x*c.u+z*c.v,v=z*c.u-x*c.v
     if(c.hx-abs(u)<c.hz-abs(v))n.set(c.u,0,c.v).multiplyScalar(u<0?-1:1)
     else n.set(-c.v,0,c.u).multiplyScalar(v<0?-1:1)
   }
   const edge=c.hx*abs(n.x*c.u+n.z*c.v)+c.hy*abs(n.y)+c.hz*abs(n.z*c.u-n.x*c.v)
   let step=0
   for(let i=0;i<count;i++){
     const b=after[i]
     if(b.group!==group)continue
     const p=b.p
     // Ignore extremities already clear of the roof or beyond a corner.
     if(b!==s&&!separateBall(c,p,b.r))continue
     step=max(step,edge+b.r-(p.x-c.x)*n.x-(p.y-c.y)*n.y-(p.z-c.z)*n.z)
   }
   if(step<.0001&&!impact)return
   const delta=step>0?step+.012:0
   const mass=shift(a,group,n,delta,h)
   metrics.corrections++
   if(!impact||a.down)return
   const player=c.kind==='player'&&driving
   const o=a.parts[s.j],point=V(h.x,h.y,h.z).addScaledVector(n,delta)
   const impulse=V(h.vx,h.vy,h.vz).addScaledVector(n,h.speed).clampLength(0,55)
   hit(o.target,point,impulse,min(150,20+h.speed*4.15),'vehicle',!player,h)
   metrics.knockdowns++
   metrics.last={kind:c.kind,id:a.id,part:o.target.part,speed:h.speed,time:h.time,point:[h.x,h.y,h.z]}
   if(player)drive?.onPersonHit?.(h.speed,h,{x:h.nx,y:h.ny,z:h.nz},mass)
   else drive?.onVehicleContact?.(c.source)
 }
 function resolve(a){
   if(!near.length)return
   let count=capture(a,after)
   for(const c of near){
     let first=null,sample=null,deep=null,inside=null
     for(let i=0;i<count;i++){
       const b=after[i],start=before[i].p
       const h=sweepBall(c,start,b.p,b.r)
       if(h&&h.speed>2.32&&h.vx*h.nx+h.vy*h.ny+h.vz*h.nz>1.8&&
          (!first||h.time<first.time-.0001||abs(h.time-first.time)<.0001&&h.speed>first.speed)){
         first=h;sample=b
       }
       const contact=separateBall(c,b.p,b.r)
       if(contact&&contact.depth>.0001&&(!deep||contact.depth>deep.depth)){
         deep=contact;inside=b
       }
     }
     if(!first&&!deep)continue
     metrics.contacts++
     correct(a,c,count,first||deep,sample||inside,!!first)
     count=capture(a,after)
     // Recheck the other side of the skeleton and any detached limbs.
     for(let pass=0;pass<3;pass++){
       let contact=null,s
       for(let j=0;j<count;j++){
         const cur=after[j],h=separateBall(c,cur.p,cur.r)
         if(h&&h.depth>.002&&(!contact||h.depth>contact.depth)){contact=h;s=cur}
       }
       if(!contact)break
       correct(a,c,count,contact,s,false);capture(a,after)
     }
   }
 }
 return {begin,prepare,resolve,occupied,roomToRise,metrics,clear(){sweep.reset();vehicles.length=near.length=parked.length=0}}
}
