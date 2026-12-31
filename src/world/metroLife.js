import * as T from 'three'
import {impactAt} from '../impactField.js'
import {shouldFall,loadSkeleton,throwResident,catchTerrain} from './trafficForces.js'
import {beginRise} from './residentMotion.js'
import {residentSkeleton,poseResident,fallResident} from './crowd.js'
import {crowdArt,residents} from './crowdArt.js'
import {driverPose,leaveSeat} from './driver.js'
import {streetDoor} from './boardVehicle.js'
import {metroFlow,pavement} from './metroFlow.js'
import {surveyTraffic} from './surveyTraffic.js'
import {metroArt} from './metroArt.js'
import {carLimit,observeIncident} from './evacuation.js'
import {urbanForm} from './urbanForm.js'

const {min,max,abs,hypot,sin,cos,atan2,PI}=Math
const paint=[0xc12d26,0x006c77,0x364357,0x383846,0x798181,0xc2cbd1,0xf3e4d3,0x1c456e,0x67384a,0x577765,0xe65c2c]
const arc=a=>atan2(sin(a),cos(a))
const asPerson=a=>{
 if(a.parts)return a
 a.k??=a.id%6
 a.s=a.stature=residents[a.k][6]
 a.yaw=new T.Quaternion();a.parts=residentSkeleton(a)
 return a
}
export function metroLife(scene,drive,terrain,site,mobile=false,data=null){
 const group=new T.Group()
 group.name='WATA6 · '+site.name+' · street life'
 scene.add(group)
 const form=data?null:urbanForm(site)
 const projected=(x,z)=>terrain.groundAt(x+group.position.x,z+group.position.z)-group.position.y+.05
 const flow=data?surveyTraffic(data,site.variant,mobile,projected):metroFlow(site.variant||0,mobile,form)
 const roads=metroArt(group,mobile,data?{network:flow.network,ground:projected}:form)
 const logical={}
 function surface(x,z){
   if(data)return projected(x,z)
   form.inverse(x,z,logical)
   return pavement(logical.x,logical.z)
 }
 const maxPeople=mobile?7:13,maxDrivers=mobile?3:5
 const art=crowdArt(group,maxPeople+maxDrivers)
 const view=new T.Frustum(),pv=new T.Matrix4(),probe=new T.Sphere()
 const field={}
 function release(a){
   if(!a.down)return
   for(const o of a.parts){
     drive.world.removeRigidBody(o.body)
     o.body=o.joint=null;o.target.down=false
   }
   a.down=false
 }
 function carry(a,e,dt,w){
   const floor=(x,z)=>terrain.groundAt(x,z)
   const h=a.parts[0].body
   catchTerrain(a,floor)
   for(const o of a.parts){
     o.p.copy(o.body.translation()).sub(group.position)
     o.q.copy(o.body.rotation())
   }
   const root=a.parts[0].p,u=h.translation(),v=h.linvel()
   a.x=root.x;a.z=root.z;a.y=surface(a.x,a.z);a.elapsed+=dt
   const f=e&&w.hazard.damageEnabled?impactAt(e,u.x,u.y-.23,u.z,field):null
   if(f)loadSkeleton(a,f,dt,a.seed+t)
   if(e&&(root.y>a.y+.8||f?.drag>.2))e.flyingPeople++
   if(root.y-a.y<.48&&hypot(v.x,v.y,v.z)<.81&&!(f&&shouldFall(a,f)))a.rest+=dt
   else a.rest=0
   if(a.rest>.66){
     beginRise(a);release(a)
     a.response=a.evac=null
   }
 }
 function displace(e,dt,w){
   if(!e||!drive.world||!w.hazard.damageEnabled)return
   let slots=(mobile?5:9)-survivors.filter(a=>a.down).length
   if(slots<=0)return
   const g=group.position
   const near=flow.people.filter(a=>hypot(a.x-p.x,a.z-p.z)<64)
   near.sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))
   for(const a of near){
     const f=impactAt(e,a.x+g.x,a.y+g.y,a.z+g.z,field)
     if(!shouldFall(a,f))continue
     asPerson(a);poseResident(a,t,dt,surface)
     for(const o of a.parts)o.p.add(g)
     fallResident(drive.world,a)
     for(const o of a.parts)o.p.sub(g)
     throwResident(a,f,dt)
     a.cast=true;a.escaped=t
     flow.people.splice(flow.people.indexOf(a),1)
     survivors.push(a)
     if(--slots===0)break
   }
 }
 const passengers=[],visible=[],riders=[],survivors=[]
 const p={x:0,z:0,a:0,l:1,b:.5,speed:0,air:false}
 const atmosphere={rain:0}
 let frame,t=0,elapsed=0,removed=false
 p.hit=(a,u,v)=>{
   if(!floorNear()||frame.world.foot)return
   const sign=frame.reverse?-1:1
   drive.onPersonHit?.(p.speed,{x:a.x+group.position.x,y:a.y+group.position.y+.8,z:a.z+group.position.z},{x:sign*u,z:sign*v})
 }
 const floorNear=()=>abs(frame.world.y-group.position.y-(data?projected(p.x,p.z):0))<3
 function unlink(o){
   if(!o.collider)return
   o.collider.active=false
   if(!o.collider.taken)drive.patrol?.(o.collider,0)
   o.collider=null
 }
 function localCar(o,dt,wx,wy,wz){
   if(!o.collider){
     o.collider={metro:true,active:true,roadCar:true,occupied:!o.park&&!o.abandoned,
       streetCar:{metro:site.id,slot:o.slot,type:o.type,finish:o.finish},h:o.h,w:o.w,d:o.d}
   }
   const c=o.collider
   c.x=o.x+wx;c.y=wy+(o.roadY??.033);c.z=o.z+wz;c.a=o.a
   drive.patrol?.(c,dt)
 }
 function extract(o,b){
   const a=o.driver
   if(!a)return
   // Leave the same driver behind, including the last pose, garment and
   // individual scale. Their next stride starts from the opened door.
   const stub={centerX:o.x,centerZ:o.z}
   leaveSeat(a,stub,t)
   a.road=o;a.side=b.side
   a.escaped=t;a.look=a.stun=0;a.phase=.12
   a.dir=(a.id%2)*2-1
   survivors.push(a)
   o.driver=null;o.abandoned=true;o.park=true;o.speed=0
   if(o.collider)o.collider.occupied=false
 }
 function update(d,dt,wx,wy,wz){
   if(removed)return
   frame=d
   const w=d.world,car=w.park||w,previous=drive.parked?.source?.park
   group.position.set(wx,wy,wz)
   p.x=w.x-wx;p.z=w.z-wz;p.a=w.a||0;p.air=!floorNear()
   p.park=w.park?{x:w.park.x-wx,z:w.park.z-wz}:null
   p.prev=previous?{x:previous.x-wx,z:previous.z-wz}:null
   p.speed=abs(d.speed||0)
   const shape=drive.playerVehicle?.()
   p.l=w.foot?.32:shape?.w*.5||2.2;p.b=w.foot?.32:shape?.d*.5||.95
   dt=min(.12,max(0,dt||0));elapsed+=dt;t=w.time??t+dt
   const occupants=[car.streetCar?.slot,previous?.streetCar?.slot]
   for(let i=flow.cars.length-1;i>=0;i--){
     const o=flow.cars[i]
     const j=o.collider?.displaced
     if(j&&hypot(j.x-w.x,j.z-w.z)>156||o.collider?.taken||!o.slot&&occupants.includes(10000+o.id)){
       unlink(o);flow.cars.splice(i,1)
     }
   }
   // Query the same world-space front as the island before converting to
   // chart or survey lanes. Do not reverse a pedestrian halfway across.
   const e=w.hazard?.event
   if(e)e.flyingPeople=0
   for(const a of flow.people){
     if(!e&&!a.evac)continue
     const s=a.response=observeIncident(a,w.hazard,dt,wx+a.x,wy+a.y,wz+a.z)
     a.duck=(a.duck||0)+((s?.crouch?1:0)-(a.duck||0))*min(1,dt*6.5)
     if(!s?.steer||a.crossing||s.stationary||a.bend)continue
     const road=a.e?atan2(a.e.v,a.e.u):form.heading(a.chart.x,a.chart.z,a.axis?PI/2:0)
     const dot=cos(road)*s.dx+sin(road)*s.dz
     if(dot*a.dir<-.15&&s.age>(s.reverseAt||0)){
       a.dir*=-1
       if(a.e)a.lane*=-1 // reversing must not teleport across the road
       a.rest=0;s.reverseAt=s.age+1.38
     }
   }
   for(const o of flow.cars){
     if(o.collider?.displaced){o.park=true;o.speed=0;o.limit=0;continue}
     o.limit=e?carLimit(e,wx+o.x,wz+o.z,wy+(o.roadY||0),o.a,o.speed):Infinity
   }
   flow.step(dt,t,p,atmosphere.rain>.17,unlink)
   displace(e,dt,w)
   passengers.length=0
   for(const o of flow.cars){
     o.slot??=10000+o.id
     if(occupants.includes(o.slot)){unlink(o);o.hidden=true;continue}
     const j=o.collider?.displaced
     o.distance=j?(j.x-w.x)**2+(j.z-w.z)**2:(o.x-p.x)**2+(o.z-p.z)**2
     o.close=o.distance<(mobile?63:96)**2
     o.finish??=o.type==='taxi'?0xf5b121:o.type==='service'?0xe5edf2:paint[o.palette]
     if(!j){
       if(!p.air&&o.distance<52**2)localCar(o,dt,wx,wy,wz)
       else unlink(o)
     }
     const b=w.boarding?.car?.source===o.collider?w.boarding:null
     if(o.collider?.occupied&&o.distance<43**2){
       if(b&&b.progress>.663||!b&&o.hold?.progress>.432)extract(o,b||o.hold)
       else{
         o.hold=b
         if(b)passengers.unshift(o)
         else passengers.push(o)
       }
     }
   }
   for(let i=survivors.length-1;i>=0;i--){
     const a=survivors[i],o=a.road
     if(t-a.escaped>40||hypot(a.x-p.x,a.z-p.z)>(a.cast?144:82)){
       release(a);survivors.splice(i,1);continue
     }
     if(a.cast&&a.down){if(a.escaped<t)carry(a,e,dt,w);continue}
     if(a.cast){
       if(a.rising)continue
       a.speed=min(2.55,a.speed+dt*3.2)
       a.gait=a.speed;a.vx=cos(a.a)*a.speed;a.vz=sin(a.a)*a.speed
       a.x+=a.vx*dt;a.z+=a.vz*dt;a.y=surface(a.x,a.z)
       continue
     }
     if(data){
       a.speed=min(3.1,a.speed+dt*5)
       const normal=o.a+a.side*PI*.5
       a.a+=arc(normal-a.a)*min(1,dt*6)
       a.gait=a.speed;a.vx=cos(a.a)*a.speed;a.vz=sin(a.a)*a.speed
       a.x+=a.vx*dt;a.z+=a.vz*dt;a.y=surface(a.x,a.z)
       continue
     }
     const acrossX=o.axis?1:0
     const pos=form.inverse(a.x,a.z)
     const side=(o.axis?pos.x:pos.z)<o.line?-1:1
     const goal=o.line+11.55*side
     const off=goal-(o.axis?pos.x:pos.z)
     const x=acrossX?off:a.dir*max(0,3.4-abs(off)),z=acrossX?a.dir*max(0,3.4-abs(off)):off
     a.a+=T.MathUtils.clamp(arc(form.heading(pos.x,pos.z,atan2(z,x))-a.a),-dt*5.8,dt*5.8)
     a.speed=min(t-a.escaped>10?1.6:3.6,a.speed+dt*6.5)
     a.gait=a.speed;a.vx=cos(a.a)*a.speed;a.vz=sin(a.a)*a.speed
     a.x+=a.vx*dt;a.z+=a.vz*dt;a.y=surface(a.x,a.z)
   }
 }
 function nearest(w){return streetDoor(w,drive)}
 function render(weather={},cam){
   if(removed||!frame)return
   atmosphere.rain=weather.rain||0
   const dt=min(.19,elapsed);elapsed=0
   const w=frame.world
   if(cam?.isCamera)view.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem)
   function inView(o,r){
     if(!cam?.isCamera||o.distance<9**2)return true
     probe.center.set(o.x,o.down?o.parts[0].p.y:o.displaced?o.roadY+.85:.97,o.z).add(group.position);probe.radius=r
     return view.intersectsSphere(probe)
   }
   roads.street(p,t,weather,inView)
   const claim=(park,player)=>{
     const car=park?.streetCar
     if(!car?.metro||player&&frame.cockpit&&!w.foot)return
     const {x,y,z}=group.position
     roads.submit({x:park.x-x,z:park.z-z,roadY:park.y-y-.016,a:park.a,finish:car.finish,type:car.type,
       displaced:park.wreck?{q:park.wreck.rotation,height:2*park.wreck.pivot,spin:(frame.travel||0)/.334}:null,
       close:true,steer:player?frame.steer:0,brake:player&&frame.brake>.2,travel:player?frame.travel||0:0},
       w.boarding?.car?.source?.streetCar===car||player&&!w.boarding?.car?w.boarding:null)
   }
   claim(w.park||w,true)
   claim(drive.parked?.source?.park,false)
   const visual=o=>{
     const j=o.collider?.displaced
     if(!j)return o
     const y=j.y-group.position.y
     return {...o,x:j.x-group.position.x,z:j.z-group.position.z,y,roadY:y-j.height*.5,displaced:j}
   }
   for(const o of flow.cars){
     const v=visual(o)
     if(o.hidden||o.collider?.taken||!inView(v,6.3))continue
     roads.submit(v,o.collider&&w.boarding?.car?.source===o.collider?w.boarding:null)
   }
   roads.end()
   const selection=a=>{
     a.distance=(a.x-p.x)**2+(a.z-p.z)**2
     if(a.down)a.distance*=.17
     if(a.distance<(mobile?50:81)**2&&inView(a,2))visible.push(a)
   }
   visible.length=0
   for(const a of survivors)selection(a)
   for(const a of flow.people)selection(a)
   visible.sort((a,b)=>a.distance-b.distance)
   art.begin()
   if(abs(w.y-group.position.y-(data?projected(p.x,p.z):0))<80){
     for(let i=0;i<min(maxPeople,visible.length);i++){
       const a=asPerson(visible[i])
       if(!a.down)poseResident(a,t,dt,surface)
       art.submit(a,false)
     }
     passengers.sort((a,b)=>Number(!!b.hold)-Number(!!a.hold)||a.distance-b.distance)
     riders.length=0
     for(const o of passengers){
       if(!o.hold&&!inView(visual(o),3))continue
       if(riders.length>=maxDrivers)break
       const a=o.driver??=asPerson({id:o.id,seed:o.id*.24,driver:true,offDuty:true})
       o.y=(o.roadY??.033)+o.h/2
       driverPose(a,visual(o),o.hold,t)
       if(o.hold?.grip){
         // IK in frogMotion is evaluated in simulation coordinates.
         for(const p of o.hold.grip.hands)p.add(group.position)
       }
       art.submit(a,false);riders.push(a)
     }
   }
   art.end()
 }
 function dispose(){
   if(removed)return
   removed=true
   for(const a of survivors)release(a)
   for(const o of flow.cars)unlink(o)
   group.removeFromParent()
   const free=new Set()
   group.traverse(m=>{
     if(!m.isMesh)return
     if(m.isInstancedMesh)free.add(m)
     if(m.name!=='Torn seams')free.add(m.geometry)
     if(m.material.map)free.add(m.material.map)
     free.add(m.material)
   })
   for(const item of free)item.dispose()
   group.clear()
 }
 return {update,render,nearest,dispose,snapshot:()=>flow.people.concat(survivors).map(a=>({id:a.id,x:a.x,z:a.z,y:a.down?a.parts[0].p.y:a.y,down:a.down,
   speed:a.speed,response:a.response?.stage,pose:a.response?.pose}))}
}
