import {streetNavigation} from './streetNavigation.js'
import {residentContact,personalSpace,bodyRadius} from './residentContact.js'

const {hypot,min,max,cos,sin,atan2,abs,PI}=Math
const clamp=(x,l,h)=>max(l,min(h,x))
const arc=a=>atan2(sin(a),cos(a))
const angles=[0,.42,-.42,.88,-.88,1.36,-1.36,1.88,-1.88]
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
function carSpace(x,z,car,pad){
 const X=x-car.x,Z=z-car.z
 if(abs(X)+abs(Z)>5.8)return false
 const u=cos(car.a),v=sin(car.a)
 return abs(u*X+v*Z)<2.32+pad&&abs(u*Z-v*X)<.99+pad
}

export function streetMotion(floor,blocked,cars,rand,drive){
 let schedule
 let parked
 // A compact list of moving road vehicles is shared by all residents.
 // Use actual velocity rather than chassis heading, also when reversing.
 const moving=[]
 let count=0
 function observe(car){
   if(!car||car.reset)return
   const speed=hypot(car.vx,car.vz)
   if(!(speed>2.1&&speed<65))return
   const lane=moving[count]??={}
   count++
   lane.x=car.x;lane.z=car.z;lane.y=car.y;lane.h=car.h
   lane.u=car.vx/speed;lane.v=car.vz/speed;lane.speed=speed
   lane.half=car.w*.5;lane.side=car.d*.5+.58
 }
 function crossing(a,dx,dz,run){
   const speed=max(a.speed,run?3.3:1.25)
   for(let i=0;i<count;i++){
     const c=moving[i],x=a.x-c.x,z=a.z-c.z
     if(abs(x)+abs(z)>54||c.y-c.h*.5>a.y+1.6||c.y+c.h*.5<a.y+.05)continue
     const lateral=c.u*z-c.v*x,lane=abs(lateral)
     if(lane<c.side-.19||lane>c.side+speed*1.5)continue
     const toward=(dx*c.v-dz*c.u)*Math.sign(lateral)*speed
     if(toward<.32)continue
     const closing=c.speed-speed*(dx*c.u+dz*c.v)
     if(closing<=.1)continue
     const along=x*c.u+z*c.v,entry=(along-c.half-.42)/closing
     const exit=(along+c.half+.42)/closing
     if(entry>1.46||exit<0||lane-toward*exit>c.side||lane-toward*entry< -c.side)continue
     return c
   }
 }
 function begin(p){
   nav.begin()
   count=0
   if(drive?.vehicles)for(const car of drive.vehicles())observe(car)
   if(p&&!p.foot)observe(drive?.playerVehicle?.())
   parked=null
   const body=drive?.shape
   if(!body||!p||!p.foot&&abs(p.speed)>1.8)return
   const ext=body.halfExtents(),q=body.rotation(),center=body.translation()
   parked={...center,w:ext.x+.29,h:ext.y,d:ext.z+.29,u:1-2*q.y*q.y,v:-2*q.y*q.w}
 }
 function occupied(x,z,y){
   if(parked){
     const {u,v,w,h,d}=parked,X=x-parked.x,Z=z-parked.z
     if(parked.y-h<y+1.7&&parked.y+h>y+.08&&abs(X*u+Z*v)<w&&abs(Z*u-X*v)<d)return true
   }
   return blocked(x,z,y)||cars.some(c=>c.active&&carSpace(x,z,c,.3))
 }
 const nav=streetNavigation(floor,occupied)
 const contact=residentContact(nav.clear,drive)
 function destination(a,time){
   const s=a.response
   if(s){
     if(s.stationary||s.guide)return {x:a.x,z:a.z,mode:s.stage,facing:atan2(s.oz-a.z,s.ox-a.x)}
     if(s.steer){
       const reached=s.goal&&distance(a,s.goal)<.82
       if(reached&&s.goal.cover&&s.risk<.53){
         s.reached=true
         return {x:a.x,z:a.z,mode:'shelter'}
       }
       if(!s.goal||reached||a.stuck>.24||time>s.planAt){
         const goal=nav.evacuation(a,s,s.event)
         if(goal){s.goal=goal;s.planAt=time+2.1+.12*(a.id%5)}
       }
       if(s.goal)return s.goal
       return {x:a.x,z:a.z,mode:'notice'}
     }
   }
   if(a.pursuing&&a.order)return a.order
   if(a.fear>0){
     const sheltered=a.escape?.cover&&distance(a,a.escape)<.93
     if(!a.escape||!sheltered&&a.escapeUntil<time||hypot(a.escapeX-a.fx,a.escapeZ-a.fz)>2.5){
       a.escape=nav.shelter(a,a.fx,a.fz)
       if(!a.escape)return {x:a.x,z:a.z,mode:'escape'}
       a.escapeUntil=time+(a.escape.cover?4.6:2.7)+a.id%6*.071;a.escapeX=a.fx;a.escapeZ=a.fz
     }
     return a.escape
   }
   a.escape=null
   const activity=schedule?.choose(a)
   if(activity)return activity
   const patrol=a.faction==='police'
   const dest={x:a.x0+a.radius*a.dir,z:a.z0,mode:patrol?'patrol':'walk'}
   if(distance(a,dest)<.62||a.stuck>2.2){
     a.stuck=0;a.dir*=-1;a.wait=patrol?1.45+rand()*2.7:.5+rand()*1.86
     dest.x=a.x0+a.radius*a.dir
   }
   return dest
 }
 function move(a,p,nearby,dt,time,stars){
   p=contact.position(p)
   const dest=destination(a,time),d=distance(a,dest)
   const alert=!!a.pursuing,run=alert||a.fear>0||a.response?.run
   const stop=dest.stop??.36,hold=d<=stop||!run&&a.wait>0
   const waypoint=hold?dest:nav.next(a,dest,time)
   let angle=atan2(waypoint.z-a.z,waypoint.x-a.x)
   let dx=hold?0:cos(angle),dz=hold?0:sin(angle)
   const close=distance(a,p),walking=p.foot&&abs(p.y-a.y)<1.57
   let pressure=0
   if(walking&&close<1.22&&close>.001){
     const s=(1.22-close)*2.68/close
     dx+=(a.x-p.x)*s;dz+=(a.z-p.z)*s
     pressure=max(0,1.11-close)
   }
   // Reciprocal separation plus a short look-ahead: a pair approaching
   // head-on choose their own right, not the same side of a narrow gap.
   const stepX=dx*a.speed*.39,stepZ=dz*a.speed*.39
   const peers=a.peers??=[]
   peers.length=0
   for(const b of nearby){
     if(b===a||b.hidden||b.down)continue
     const x=a.x-b.x,z=a.z-b.z,r2=x*x+z*z
     if(r2>12.96||abs(a.y-b.y)>1.3)continue
     if(r2<3.24)peers.push(b)
     if(r2<1.96){
       const r=Math.sqrt(r2),push=(1.4-r)*1.41/max(.05,r)
       dx+=push*x;dz+=push*z;pressure=max(pressure,1.08-r)
       if(r<.05){dx+=a.id>b.id?1:-1;dz+=a.id>b.id?-.45:.45}
     }
     if(!hold&&(x*stepX+z*stepZ)<0){
       const x1=x+stepX-(b.vx||0)*.39,z1=z+stepZ-(b.vz||0)*.39
       if(x1*x1+z1*z1<1.15){
         const side=x*stepZ-z*stepX>.16?-1:1
         dx-=side*stepZ*.81;dz+=side*stepX*.81
       }
     }
   }
   // Yield to an approaching patrol car before it reaches the crossing.
   for(const car of cars){
     if(!car.active||distance(a,car)>10)continue
     const u=cos(car.a),v=sin(car.a),x=a.x-car.x,z=a.z-car.z
     const f=x*u+z*v,side=z*u-x*v
     if(f> -2.7&&f<3+max(0,car.speed)*.45&&abs(side)<1.68){
       const s=side>=0?1:-1
       dx-=v*s*2.21;dz+=u*s*2.21;pressure=1
     }
   }
   if(hypot(dx,dz)>.02)angle=atan2(dz,dx)
   const crossingCar=!hold&&pressure<.04&&crossing(a,cos(angle),sin(angle),run)
   if(crossingCar){
     a.yieldTo=atan2(crossingCar.z-a.z,crossingCar.x-a.x)
     a.yieldUntil=time+.18
   }
   const yielding=!hold&&pressure<.04&&a.yieldUntil>time
   const halted=hold&&pressure<.04||yielding
   const current=a.heading??a.a
   const maxTurn=(run?6.1:3.25)*dt
   a.heading=current+clamp(arc(angle-current),-maxTurn,maxTurn)
   const angleError=arc(a.heading-angle)
   const turn=clamp(.07+cos(angleError),.12,1)
   // Slow for a deliberate sweep of the last sighting, then accelerate
   // again on visual contact. A wounded actor runs for cover first.
   const searching=dest.mode==='investigate'||dest.mode==='search'
   const pace=a.response?a.response.pace:searching&&d<6?1.71:dest.mode==='withdraw'?3.22:alert?(a.faction==='gang'?3.77:3.77+.35*stars):a.fear>0?3.85:
     a.faction==='police'?1.42:(dest.pace??1.06)+.18*sin(a.seed)+.047*sin(.88*time+a.seed)
   const brake=yielding?11.4:run?8.8:3.42
   const speed=halted?0:min(pace,Math.sqrt(2*brake*max(pressure,d-stop)))*turn*(1-.81*a.stun)
   a.speed+=clamp(speed-a.speed,-brake*dt,(run?5.66:1.84)*dt)
   const step=dt*a.speed,oldX=a.x,oldZ=a.z
   // Integrate an impact independently from steering. Never spin the whole
   // body instantly into the direction of the impulse or push it through a wall.
   if(a.pushX||a.pushZ){
     const damp=Math.exp(-9*dt),span=(1-damp)/9
     const x=a.x+a.pushX*span,z=a.z+a.pushZ*span,y=nav.clear(x,z,a.y)
     if(Number.isFinite(y)&&!peers.some(b=>(x-b.x)**2+(z-b.z)**2<(bodyRadius(a)+bodyRadius(b))**2)&&
       (!walking||(x-p.x)**2+(z-p.z)**2>=min(close*close,personalSpace(a)**2))){
       a.x=x;a.z=z;a.y=y
     }
     a.pushX*=damp;a.pushZ*=damp
     if(abs(a.pushX)+abs(a.pushZ)<.015)a.pushX=a.pushZ=0
   }
   if(step>.00001)for(const offset of angles){
     const direction=a.heading+offset
     const x=a.x+step*cos(direction),z=a.z+step*sin(direction),y=nav.clear(x,z,a.y)
     if(!Number.isFinite(y))continue
     if(peers.some(b=>(x-b.x)**2+(z-b.z)**2<min((bodyRadius(a)+bodyRadius(b))**2,(oldX-b.x)**2+(oldZ-b.z)**2)))continue
     if(walking&&(x-p.x)**2+(z-p.z)**2<min(close*close,personalSpace(a)**2))continue
     a.x=x;a.z=z;a.y=y;break
   }
   const movedX=a.x-oldX+(a.bumpX||0),movedZ=a.z-oldZ+(a.bumpZ||0)
   const moved=hypot(movedX,movedZ)
   if(moved<.45*step&&!halted){
     a.speed*=.79;a.stuck=(a.stuck||0)+dt
     if(a.stuck>.34){a.path=null;a.escape=null}
   }else a.stuck=0
   if(dt>0){a.vx=movedX/dt;a.vz=movedZ/dt}
   // Face a visible suspect while sidestepping. At a search point scan
   // the assigned sector instead of tracking an unseen player.
   let facing=a.heading
   if(yielding)facing=a.yieldTo
   else if(alert&&a.sees&&distance(a,a.goal)<19&&dest.mode!=='withdraw')facing=atan2(a.goal.z-a.z,a.goal.x-a.x)
   else if(halted&&alert)facing=(dest.scan??angle)+1.56*sin(time*1.53+a.id)
   else if(halted&&a.fear>0)facing=atan2(a.fz-a.z,a.fx-a.x)
   else if(halted&&Number.isFinite(dest.facing))facing=dest.facing
   else if(halted&&a.faction)facing+=1.54*sin(time*1.72+a.id*.52)
   const yaw=arc(facing-a.a)
   a.turnRate=(a.turnRate||0)+(clamp(6*yaw,run?-6:-3.4,run?6:3.4)-(a.turnRate||0))*(1-Math.exp(-10*dt))
   a.a=arc(a.a+a.turnRate*dt)
   const glance=a.fear>0&&sin(time*2.93+a.seed)>.61
   const aim=alert&&a.sees?atan2(a.goal.z-a.z,a.goal.x-a.x):glance?atan2(a.fz-a.z,a.fx-a.x):facing
   const look=clamp(arc(aim-a.a),-.61,.61)+(searching?.33:.164)*sin(time*1.7+a.seed)
   a.look+=(-look-a.look)*(1-Math.exp(-7*dt))
   a.gait=dt>0?moved/dt:a.speed
   a.backpedal=(a.vx||0)*cos(a.a)+(a.vz||0)*sin(a.a)<-.42*a.gait
   a.behavior=a.response?.stage||(yielding?'yield':halted?alert?dest.mode:a.fear>0?'shelter':'pause':dest.mode)
   const lower=a.response?a.response.crouch:halted&&!yielding&&(dest.mode==='cover'||dest.mode==='withdraw'||!alert&&a.fear>0)
   a.duck=(a.duck||0)+(+lower-(a.duck||0))*(1-Math.exp(-7.8*dt))
 }
 return {move,begin,contact,clear:nav.clear,life:routines=>{schedule=routines},metrics:nav.metrics}
}
