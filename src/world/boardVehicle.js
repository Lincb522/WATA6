import {tenderReach} from './swim.js'
const {hypot,cos,sin,abs,min,max,atan2}=Math
function ease(x,y,t){const p=min(1,max(0,(t-x)/(y-x)));return p*p*(3-2*p)}
export const doorReach=1.26
export const saddleVehicle=id=>['chopper','superbike','vespa','sidecar','quad','jetski','bike'].includes(id)
function makeDoor(w,p,a,width,along){
 const u=cos(a),v=sin(a)
 const side=(p.z-w.z)*u-(p.x-w.x)*v>0?1:-1
 const x=p.x+v*side*width+u*along,z=p.z-u*side*width+v*along
 return {x,z,a,side,distance:hypot(w.x-x,w.z-z),centerX:p.x,centerZ:p.z}
}
export function streetDoor(w,drive){
 if(!w.foot||w.stun||w.swimming||w.airborne||w.bodyImpact||w.boarding||w.dispatching)return null
 let nearest=null,range=doorReach
 for(const car of drive.vehicles()){
   if(w.highland&&!car.source?.metro&&!car.source?.parkedId)continue
   if(!car.source?.roadCar||car.source.taken||car.source.displaced||abs(car.y-w.y)>.98||hypot(car.vx,car.vz)>3.4)continue
   const target=makeDoor(w,car,-car.yaw,car.d*.5+.558,car.source.occupied?-.29:.18)
   if(target.distance<range){
     nearest={...target,car,seat:car.source.park?.seat,saddle:saddleVehicle(car.source.parkedId)}
     range=target.distance
   }
 }
 return nearest
}
export function vehicleDoor(w){
 if(w.tender)return tenderReach(w)
 const p=w.park,a=p.a
 // For a ship or a large aircraft the marked access point is the
 // gangway. Never mirror it onto the sea or through a wing.
 if(w.gangway)return {x:w.doorX,z:w.doorZ,a,side:1,distance:hypot(w.x-w.doorX,w.z-w.doorZ)}
 const u=cos(a),v=sin(a),x=w.doorX-p.x,z=w.doorZ-p.z
 const width=w.doorRadius??max(.52,abs(z*u-x*v)-.158)
 const along=w.doorOffset??(x*u+z*v)
 return makeDoor(w,p,a,width,along)
}
export function beginBoard(w,target,out=false){
 const distance=hypot(target.x-w.x,target.z-w.z)
 if(!out&&distance>doorReach)return false
 const car=target.car
 const pulling=!!car?.source.occupied
 if(car)car.source.emergency=pulling?5.6:3.5
 w.aimHeld=w.holdAim=w.toggleAim=w.crouching=w.portrait=false
 w.photoUntil=w.windup=w.jumpBuffer=w.jumpPrep=w.recall=0
 const approach=!out&&distance>.17
 w.boarding={...target,out,heading:target.a,approach,
   a:approach?atan2(target.z-w.z,target.x-w.x):target.a,
   pulling,progress:out?1:0,elapsed:0,timeout:0,duration:target.water?(out?.91:1.27):out?.72:pulling?2.78:car?1.18:target.saddle?.86:.96}
 return true
}
export function stepBoard(w,dt){
 const b=w.boarding
 if(!b)return
 const car=b.car
 if(w.bodyImpact||w.knocked||w.swimming&&!b.water||w.dispatching||car?.source.taken||car?.source.displaced||
   car&&hypot(car.x-b.centerX,car.z-b.centerZ)>.84){
   w.boarding=null
   return 'cancel'
 }
 b.timeout+=dt
 if(car&&!b.progress){
   // Keep the door fixed to the vehicle while it finishes braking.
   b.x+=car.x-b.centerX;b.z+=car.z-b.centerZ
   b.centerX=car.x;b.centerZ=car.z
 }
 const distance=hypot(w.x-b.x,w.z-b.z)
 if(!b.out&&distance>.17&&!b.progress){
   if(b.timeout>2.15||distance>doorReach+.35){w.boarding=null;return 'blocked'}
   b.a=atan2(b.z-w.z,b.x-w.x)
   return
 }
 b.a=b.heading;b.approach=false
 if(!b.out&&!b.progress&&cos(w.a-b.a)<.78){
   if(b.timeout>2.35){w.boarding=null;return 'blocked'}
   return
 }
 b.elapsed+=dt
 const t=min(1,max(0,b.elapsed/b.duration))
 b.progress=b.out?1-t:t
 if(b.pulling){
   // The walker backs up to clear the moving panel, pulls the driver to
   // the rear quarter, then returns to the open door. Foot contact and
   // world collisions continue to constrain these targets.
   const reach=ease(.035,.24,t),draw=ease(.28,.485,t),recover=ease(.535,.78,t)
   const open=sin(Math.PI*ease(0,.27,t)),brace=sin(Math.PI*ease(.12,.66,t))
   const along=-.29-.127*open-.211*reach-.565*draw+1.07*recover
   const side=b.side*(car.d*.5+.558+.084*open-.063*reach+.14*draw-.072*recover)
   const u=cos(b.heading),v=sin(b.heading)
   b.x=b.centerX+u*along+v*side;b.z=b.centerZ+v*along-u*side
   b.a=b.heading+b.side*(.968*reach-.545*draw-.423*ease(.55,.824,t)+.085*brace)
   b.phase=t<.19?'opening':t<.49?'pulling':t<.678?'stumble':'seating'
 }
 if(t===1){
   w.boarding=null
   return b.out?'stepOff':car?'take':'seat'
 }
}
