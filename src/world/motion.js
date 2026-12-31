import R from '@dimforge/rapier3d-compat'
import {ground as baseGround, heightAt, roadDistance, runway, airPavement} from './geo.js'
import {contact,parked} from '../airLandings.js'
import {tickAirReturn} from '../airReturn.js'
import {advance} from '../handling.js'
import {physicalProfile} from '../dynamics.js'
import {vehicleImpact} from './vehicleImpact.js'
import {vehicleBodies} from './vehicleBodies.js'
import {fleet} from '../routes.js'
import {clamp,mix} from '../model.js'
export const initialize = () => R.init()
const {min,max,sin,cos,abs}=Math
const bound=(n,a,b)=>max(a,min(n,b))
const rotors=new Set(['heli','blimp','balloon','rescue','tiltrotor','autogyro','f35'])
const crossCountry=new Set(['quad','buggy','rally','pickup'])
// The legacy longitudinal gearbox drives a 120 Hz steering/suspension model.
// Cast the actual oriented hull through the static and moving collider set.
export function simulator(obstacles,traffic,notify,ground=baseGround,groundUse=()=>0){
 const world=new R.World({x:0,y:-9.81,z:0})
 world.maxCcdSubsteps=4
 let floor,originX,originZ,contact
 // A moving, sampled patch keeps dynamic debris and ragdolls on the survey.
 // The vehicle suspension uses the same ground() directly at each axle.
 function patch(x,z){
   if(floor&&Math.max(abs(x-originX),abs(z-originZ))<22)return
   originX=Math.round(x/8)*8;originZ=Math.round(z/8)*8
   const n=64,p=new Float32Array((n+1)**2*3),idx=new Uint32Array(n*n*6)
   for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++){
     const u=originX+2*i-n,v=originZ+2*j-n,a=i+j*(n+1),b=a+n+1
     p[a*3]=u;p[a*3+1]=ground(u,v)+(airPavement(u,v)||.01);p[a*3+2]=v
     if(i<n&&j<n){idx[k++]=a;idx[k++]=b;idx[k++]=a+1;idx[k++]=b;idx[k++]=b+1;idx[k++]=a+1}
   }
   if(floor)world.removeCollider(floor,false)
   floor=world.createCollider(R.ColliderDesc.trimesh(p,idx,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.82))
 }
 const solid=c=>c!==floor
 const controller=world.createCharacterController(.035)
 controller.setSlideEnabled(true)
 const make=o=>world.createCollider(R.ColliderDesc.cuboid(o.w*.5,o.h*.5,o.d*.5).setTranslation(o.x,o.y,o.z))
 for(const o of obstacles)make(o)
 const hulls=vehicleBodies(world,traffic)
 let owner,airModel,shape,length,height,width,altOffset,clock=0,serial=0
 function reset(d,craft){
   storm.reset()
   owner=d;airModel=d.aircraft?.code;[length,height,width]=(d.world.park||d.world).streetCar?[4.34,1.465,1.873]:craft.size
   motor.mass=d.unit&&d.region==='mesa'?1400+d.unit.armor*135:physicalProfile(d.id)?.[0]||1200
   altOffset=craft.groundHeight||1.3
   const boat=d.region==='reef',plane=d.region==='alps'
   const w=d.world.park||d.world
   shape=hulls.create(d,length*((boat||plane)?.89:.99),max(.7,height*(boat?.54:plane?.72:.95)),
     width*(plane?.76:boat?.86:.98),w.x,centerY(w),w.z,-w.a)
 }
 function centerY(w){
   return w.y+(owner.region==='alps'?0:owner.region==='reef'?.15:height*.49)
 }
 function impact(d,v,name){
   if(d.t-(d.collision?.t??-5)<.65||v<1.1)return
   const k=clamp(v/23)*(d.unit?100/(100+d.unit.armor):1)
   d.damage=min(.94,(d.damage||0)+k*.23)
   d.collision={seq:++serial,t:d.t,speed:v,strength:k,name,kind:v<4?'scrape':'hit',material:'stone'}
 }
 // Equal and opposite impulse at the bumper. A glancing contact changes
 // heading, while a direct strike transfers mostly longitudinal momentum.
 function onPersonHit(speed,point,normal,mass=55){
   const d=owner,w=d?.world
   if(!w||w.foot||d.region!=='mesa'||!d.speed||speed<=0)return
   const ux=cos(w.course)*(d.reverse?-1:1),uz=sin(w.course)*(d.reverse?-1:1)
   const closing=min(speed,d.speed*max(0,normal.x*ux+normal.z*uz))
   if(closing<.1)return
   const m=motor.mass,impulse=closing*m*mass/(m+mass),dv=impulse/m
   const lever=(point.x-w.x)*normal.z-(point.z-w.z)*normal.x
   const inertia=m*(length*length+width*width)/12
   w.yawKick=bound((w.yawKick||0)-lever*impulse/inertia,-1.12,1.12)
   d.speed=max(0,d.speed-dv*closing/max(d.speed,.01));d.hold=false
   d.collision={seq:++serial,t:d.t,kind:'hit',name:'行人',material:'soft',
     point:{x:point.x,y:point.y,z:point.z},normal,impulse,speed:closing,strength:clamp(.055*dv+.007*closing)}
 }
 function integrate(d,h,v,up,thrust,vy,grip,foil){
   const w=d.world,p=d.p,air=d.region==='alps',sea=d.region==='reef',land=!air&&!sea
   const hazard=w.hazard
   if(hazard){
     grip*=1-.78*hazard.ice
     if(land||sea)v*=Math.exp(-hazard.drag*h)
   }
   const rotor=air&&(foil?foil.rotation===0:rotors.has(d.id)),s=d.reverse?-1:1
   const offroad=land&&!groundUse(w.x,w.z)&&roadDistance(w.x,w.z,12)>6&&!airPavement(w.x,w.z)
   const drag=offroad?(d.unit?.variant>=5 ? .046 : (crossCountry.has(d.id)||d.unit) ? .09 : .4):0
   const cruise=fleet[d.id].cruise
   const damp=k=>1-Math.exp(-k*h)
   if(air){
     if(w.ground){
       const brake=up<0||d.brake>.55||(!thrust&&!up&&!foil?.taxi&&w.landed)
       const taxi=foil?foil.taxi:+!!(up>0||thrust)
       const limit=foil?.type.cruise||cruise
       const push=foil?.type.thrust?foil.type.thrust*.76*Math.min(1,foil.spool/Math.max(.1,taxi)):p.power*.83
       v=brake?max(0,d.speed-h*p.braking):taxi?min(limit*1.12,d.speed+h*push*taxi):max(0,d.speed-h*p.braking*.14)
       d.throttle=brake?0:taxi; d.brake=+brake
       if(up>0&&!brake&&(rotor||v>=(foil?foil.rotation:.71*cruise))){
         d.touchdown=null;w.ground=false;w.landed=false;d.vertical=rotor?4:2.2;notify('离地　·　左右转向，上下升降')
       }
     }
     if(!w.ground){
       d.vertical=bound(d.vertical+vy*h,-max(48,foil?.type.sink||0),max(54,foil?.type.climb||0))
       d.climb=bound(d.vertical/(foil?.type.climb||18),-1,1)
     }else d.vertical=d.climb=0
   }
   v=max(0,v-h*(drag*v+(land?9.81*sin(w.grade)*s:0)))
   if(land&&d.speed<.12&&d.brake>.52)v=0
   const authority=clamp(v/(land?5:sea?4:9)+(rotor?.83:0))
   const turn=air?(rotor?.85:min(.68,21/max(16,v))):sea?min(.64,4.3/Math.sqrt(length)):min(1.32,13*grip/max(v,6))
   const tracked=land&&d.unit?.variant>=5
   const rotation=tracked?d.helm*(.65+.004*d.unit.mobility)/(1+v*.059)*(d.reverse&&v>.28?-1:1):s*d.helm*turn*authority
   if(tracked)d.unitPose.pivot=(d.unitPose.pivot||0)+rotation*h
   w.a+=(foil?foil.yawRate:rotation)*h
   if(w.yawKick){w.a+=w.yawKick*h;w.yawKick*=Math.exp(-h*9);if(abs(w.yawKick)<1e-4)w.yawKick=0}
   const slip=sea?2.75:air?5.2:max(2.5,11*grip*(1-d.wet*.53))
   w.course=mix(w.course,w.a,damp(slip*(1-.81*(hazard?.ice||0))))
   const dx=(cos(w.course)*s*v+(hazard?.x||0))*h,dz=(sin(w.course)*s*v+(hazard?.z||0))*h
   let x=w.x+dx,z=w.z+dz,y=w.y,blocked=false
   if(land){
     const g=ground(x,z)
     blocked=g<-.44||abs(g-w.floor)>max(.45,v*h*.68)
     if(!blocked){
       const span=min(length*.43,1.6),u=cos(w.a)*span,b=sin(w.a)*span
       w.grade=mix(w.grade,bound(Math.atan((ground(x+u,z+b)-ground(x-u,z-b))/(span*2)),-.54,.54),damp(10))
       w.floor=g;y=g+(airPavement(x,z)||.048)
     }
   }else if(sea){
     if(d.id==='sub'){
       d.vertical=mix(d.vertical,bound((d.depth-d.targetDepth)*.69,-13,13),damp(2.8))
       d.depth=bound(d.depth-h*d.vertical,0,260)
     }
     y=(hazard?.surface??-10)-d.depth
     const f=length*.4
     const bed=w.highland?ground:heightAt
     blocked=bed(x+cos(w.a)*f*s,z+sin(w.a)*f*s)>-10.6||bed(x,z)>-10
   }else{
     const floor=max(-9.8,ground(x,z))+.09+altOffset
     y=min(16200,y+h*(d.vertical+(hazard?.turbulence||0)))
     if(!w.ground&&y<=floor){
       if(runway(x,z)||w.highland&&groundUse(x,z)===2||rotor&&floor>0){
         d.touchdown=null
         if(foil?.type.retract&&foil.gear<.88)impact(d,max(10,v*.5),'起落架未放下')
         else if(d.vertical< -8)impact(d,-d.vertical,'硬着陆')
         else if(!d.serviceGoal&&!d.crew)contact(d,!runway(x,z)&&!(w.highland&&groundUse(x,z)===2))
         w.ground=w.landed=true;notify('已接地　·　按 ↓ 刹车，↑ 再次起飞')
       }else{
         impact(d,max(6,-d.vertical,v*.24),'地形');d.vertical=max(5,v*.25);v*=.89
       }
     }
     if(w.ground){d.vertical=0;y=floor;blocked=floor<0}
     y=max(floor,y)
   }
   if(max(abs(x),abs(z))>6200&&!w.highland&&!(air&&z< -3900)){
     if(!w.returning){w.a+=Math.PI;w.course=w.a;notify('已抵达外海边界　·　返航中')}
     w.returning=true;blocked=true
   }else w.returning=false
   if(!blocked){
     hulls.probe(w.x,centerY(w),w.z,-w.a)
     controller.computeColliderMovement(shape,{x:dx,y:y-w.y,z:dz},R.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,solid)
     const m=controller.computedMovement()
     if(controller.numComputedCollisions()){
       const lost=Math.hypot(dx-m.x,dz-m.z)/h
       if(lost>.28){
         const collision=contact&&controller.computedCollision(0)
         const broken=collision&&contact(collision.collider,collision.witness1,dx/h,dz/h,lost,d)
         impact(d,broken?lost*.28:lost,broken?'碎片':'障碍物')
         v=max(0,v-lost*(broken?.18:.92));d.hold=false
       }
       x=w.x+m.x;z=w.z+m.z;y=w.y+m.y
     }
     w.x=x;w.z=z;w.y=y
   }else{
     impact(d,v,sea?'浅滩':'岸边');d.hold=false;v=0
   }
   d.accel=(v-d.speed)/h;d.speed=v
   d.travel+=s*v*h
   d.steer=d.helm;d.turn=mix(d.turn,d.steer*authority,damp(5))
   d.gForce=d.turn*clamp(v*.1)
   d.drift=v*sin(w.course-w.a)
   d.slip=clamp(abs(w.a-w.course)*1.7+drag*.64)
   d.bank=mix(d.bank,(land?(['superbike','chopper','vespa','bike'].includes(d.id)?.54:.065):sea?.16:rotor?.21:.78)*d.turn*(w.ground?.1:1),damp(6))
   d.bodyPitch=mix(d.bodyPitch,land?bound(d.accel*.004,-.075,.068):air?d.climb*.24:0,damp(7))
   d.heave=offroad?.023*sin(d.travel*1.89)*clamp(v*.1):0
   d.alt=air?w.y-53:0
   w.offroad=offroad
 }
 const storm=vehicleImpact(ground,impact)
 const motor={mass:1200,body:{velocity:{y:0}}}
 return {world,solid,traffic,get shape(){return shape},get floor(){return floor},
 onVehicleContact(source){if(source)source.emergency=2.9},
 onPersonHit,get parked(){return hulls.parked},clearBay:hulls.clearBay,takeCar:hulls.takeCar,vehicles:hulls.vehicles,playerVehicle:hulls.playerVehicle,trafficCollider:hulls.trafficCollider,patrol:hulls.patrol,
 rebase(w){
   originX=Infinity;originZ=Infinity
   if(w.foot&&this.walker){
     const p=this.walker.translation()
     this.walker.setTranslation({x:w.x,y:p.y,z:w.z})
   }
   if(shape){
     const car=w.park||w
     hulls.probe(car.x,centerY(car),car.z,-car.a)
   }
 },
 onImpact(handler){contact=handler},
 step(d,dt,drive,craft,paused){
   if(d!==owner||airModel!==d.aircraft?.code)reset(d,craft)
   const w=d.world
   if(paused)return
   if(!w.started&&(drive.size||drive.wheel||drive.pull||drive.lever||drive.analog?.thrust||drive.analog?.lift||d.trigger>=0||d.hold))w.started=true
   clock+=dt;hulls.flights?.(clock);traffic.update(clock,hulls.playerVehicle(),hulls.vehicles(),w.highland?null:w.hazard?.event)
   if(w.foot||d.region==='mesa'||w.ground)patch(w.x,w.z)
   w.time=clock
   const moving=storm.prepare(d,hulls.playerVehicle(),height*.49,motor.mass)
   if(w.foot||d.crew||moving){d.dt=dt;d.t+=dt}
   else{
     motor.body.velocity.y=d.vertical
     if(d.airReturn)tickAirReturn(d,dt,drive,fleet[d.id].cruise,ground)
     else advance(d,dt,drive,fleet[d.id],{integrate,motor})
     w.intro=mix(w.intro,w.started||d.manual||d.view!==1?0:1,1-Math.exp(-dt*1.68))
   }
   const car=w.park||w
   hulls.step(min(.1,dt),car.x,centerY(car),car.z,-car.a)
   if(moving)storm.finish(d,min(dt,.1))
   if(d.touchdown&&!d.airReturn){
     if(moving||w.foot||!w.ground||w.wreck||d.serviceGoal||d.touchdown.park!=null&&d.speed>.31)d.touchdown=null
     else if(d.speed<.12&&d.t-d.touchdown.at>.44)parked(d)
   }
 },
 camera(frame){
   const {x,y,z,cam,at,course}=frame
   if(!shape||!course.world||course.world.foot||course.depth>0)return
   const start={x:x+at[0],y:y+at[1],z:z+at[2]}
   const ray=new R.Ray(start,{x:cam[0]-at[0],y:cam[1]-at[1],z:cam[2]-at[2]})
   const hit=world.castRay(ray,1,true,undefined,undefined,shape)
   if(hit&&hit.timeOfImpact>.05){
      const fraction=max(.16,hit.timeOfImpact-.064)
      for(let i=0;i<3;i++)cam[i]=mix(at[i],cam[i],fraction)
   }
   if(course.region!=='reef')cam[1]=max(cam[1],ground(x+cam[0],z+cam[2])+.31-y)
 },
 dispose(){world.free()}}
}
