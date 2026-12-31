import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {project} from './navigation.js'
import {airPavement} from './geo.js'
import {departure,fleet} from '../routes.js'

const {sin,cos,atan2,hypot,min,max,abs}=Math
// Each approach stays on one surveyed segment. Test the full volume,
// including the walker's capsule, before committing the replacement.
export function findBay(w,size,ground,blocked){
 const {point:[x,z],edge:[a,b],best}=project(w.x,w.z)
 if(best>85)return {error:'请先走到公路附近　·　距公路 '+Math.ceil(best)+' m'}
 const ang=atan2(b[1]-a[1],b[0]-a[0]),[len,h,width]=size
 const side=(-(w.x-x)*sin(ang)+(w.z-z)*cos(ang))<0?-1:1
 for(const run of [18,11,6])for(const direction of [side,-side]){
   const angle=ang+(direction===1?0:Math.PI),dx=cos(angle),dz=sin(angle)
   const lane=2.72
   const start=direction===1?a:b,end=direction===1?b:a
   const before=hypot(x-start[0],z-start[1]),after=hypot(x-end[0],z-end[1])
   for(const delta of [0,3.4,-3.4,6.8,-6.8,12,19]){
     if(delta+len*.5>after||delta+before-run<len*.5)continue
     const tx=x+dx*delta-dz*lane,tz=z+dz*delta+dx*lane
     const doorSide=(w.z-tz)*dx-(w.x-tx)*dz>=0?1:-1
     const doorX=tx-dz*doorSide*(width*.5+.73),doorZ=tz+dx*doorSide*(width*.5+.73)
     let safe=true
     for(let n=0;n<=run;n+=1){
       const u=tx-dx*n,v=tz-dz*n,y=ground(u,v)
       if(y<-.25||blocked(u,y,v,angle,len,h,width)){safe=false;break}
     }
     if(safe)return {x:tx,z:tz,dx,dz,a:angle,run,doorX,doorZ}
   }
 }
 return {error:'附近车道被占用，请向前走几米再呼叫'}
}
export function valet(root,drive,ground,scene,notify){
 const marker=new T.Group(),mat=new T.MeshBasicMaterial({color:0x79fadc,toneMapped:false})
 for(const s of [-1,1]){
   const line=new T.Mesh(new T.BoxGeometry(.07,.4,.065),mat)
   line.position.set(.12*s,.12,0);line.rotation.z=-s*.78;marker.add(line)
 }
 root.add(marker);marker.visible=false
 let shape,orientation,owner
 function blocked(x,y,z,a,len,h,width){
   shape??=new R.Cuboid(len*.5+.13,h*.45,width*.5+.12)
   orientation={x:0,y:sin(-a*.5),z:0,w:cos(-a*.5)}
   return drive.world.intersectionWithShape({x,y:y+.54*h+.05,z},orientation,shape,
     undefined,undefined,drive.shape,undefined,drive.solid)
 }
 function request(d,id){
   const w=d.world
   if(!w.foot)return {error:'请先停稳下车'}
   if(w.dispatching)return {error:'已派车，请等待车辆停稳'}
   if(w.swimming||w.boarding&&!w.boarding.out||w.airborne||w.bodyImpact||w.stun>0)return {error:'请先站稳再呼叫'}
   if(fleet[id]?.region!=='mesa')return {error:'仅支持公路载具'}
   shape=null
   const size=scene.craft(id).size,spot=findBay(w,size,ground,blocked)
   if(spot.error)return spot
   const {x,z,dx,dz,a,run,doorX,doorZ}=spot
   const next=departure(id),u=x-run*dx,v=z-run*dz
   Object.assign(next,{world:w,speed:0,throttle:0,rpm:.12,hold:false,gear:1,view:1,manual:true,az:-Math.PI/2,el:.24})
   next.target=[next.az,next.el,1]
   const floor=ground(u,v)
   w.park={x:u,z:v,a,course:a,grade:0,floor,y:floor+.048,offroad:false,started:true,intro:0,time:w.time}
   Object.assign(w,{dispatching:true,doorX,doorZ,gangway:false,doorRadius:size[2]*.5+.57,doorOffset:0,dispatch:{...spot,size,remaining:run,travel:0,speed:0,wait:0}})
   // Turn toward the arriving car once. Subsequent view control is free.
   if(!w.aimHeld){w.a=atan2(v-w.z,u-w.x);w.course=w.a;w.aim=.093}
   owner=next
   return {next}
 }
 function tick(d,dt){
   const w=d.world,p=w.dispatch,b=w.park
   if(!p||!w.dispatching||d!==owner)return
   const [len,h,width]=p.size
   const speed=min(7,1.45+p.travel*1.6,Math.sqrt(p.remaining*7))
   const n=min(p.remaining, speed*dt),u=b.x+n*p.dx,v=b.z+n*p.dz,y=ground(u,v)
   if(blocked(u,y,v,p.a,len,h,width)){
     p.speed=0;p.wait+=dt
     if(p.wait<1.65)return
     // Occupied curb. Stop short instead of pushing the blocker aside.
     w.doorX+=b.x-p.x;w.doorZ+=b.z-p.z
     p.remaining=0
   }else{
     p.speed=speed;p.remaining-=n;p.travel+=n;p.wait=0
     b.x=u;b.z=v;b.floor=y;b.y=y+(airPavement(u,v)||.048)
     b.grade=Math.atan((ground(u+p.dx,v+p.dz)-ground(u-p.dx,v-p.dz))*.5)
   }
   if(p.remaining<.012){
     p.speed=0;w.dispatching=false
     const side=(w.z-b.z)*p.dx-(w.x-b.x)*p.dz>=0?1:-1
     w.doorX=b.x-p.dz*side*(width*.5+.73);w.doorZ=b.z+p.dx*side*(width*.5+.73)
     notify(fleet[d.id].name+' 已停稳　·　靠近后按 Q 上车',2600)
   }
 }
 function render(w,camera){
   const p=w.dispatch,b=w.park
   marker.visible=!!(w.foot&&p&&b)
   if(!marker.visible)return
   marker.position.set(b.x,b.y+p.size[1]+.7+.094*sin(4*w.time),b.z)
   marker.quaternion.copy(camera.quaternion)
   marker.scale.setScalar(max(.7,min(2.5,camera.position.distanceTo(marker.position)*.048)))
 }
 return {request,tick,render}
}
