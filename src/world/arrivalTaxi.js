import {coordinates,offset} from './geoid.js'
import {flightControls} from '../airControl.js'

const {abs,sin,cos,atan2,min,max,PI,hypot,sqrt}=Math
const arc=a=>atan2(sin(a),cos(a))
const halfPi=PI*.5
// Metres in the airport's survey. These east apron stands are kept out
// of the occupied narrowbody rows. The mark is for the NOSE WHEEL, not
// the centre of the fuselage. All dimensions match the civil rig.
export const islandApron={gate:'A11',x:753,bar:-920,lane:-1001,strip:-1040,
  exits:[855,1220,1440],left:-650,right:1500,out:19.5,join:19.5,in:34}
export const mainlandApron={gate:'E06',x:574,bar:-1738,lane:-1862,strip:-1970,
  exits:[1040,1534],left:-1570,right:1570,out:37,join:31,in:39}

// Arclength samples use the analytic tangent on each straight and bend.
// A forward/backward speed pass brakes BEFORE each turn and before the
// stop bar. Time-based interpolation is independent of the crew time scale.
function route(field,from,stand,span,initial){
 const {lane,strip,exits,out,join}=field
 const small=field===islandApron
 const straight=span>55?9.5:10.5
 const points=[]
 let phase='脱离跑道',x=from.x,z=from.z,a=from.a,reverse=false
 const add=(X,Z,A,limit,turn=false)=>{
   const p=points.at(-1),ds=hypot(x-X,z-Z)
   if(p&&ds<1e-6)return
   a+=arc(A-a);x=X;z=Z
   points.push({x,z,a,limit,turn,phase,reverse,s:(p?.s||0)+ds})
 }
 add(x,z,a,initial)
 function line(X,Z,limit){
   const x0=x,z0=z,dx=X-x,dz=Z-z
   const n=Math.ceil(hypot(dx,dz)/2),yaw=atan2(dz,dx)
   for(let i=1;i<=n;i++)add(x0+dx*i/n,z0+dz*i/n,yaw,limit)
 }
 function bend(angle,r){
   const dir=Math.sign(angle),A=a
   const X=x-sin(A)*r*dir,Z=z+cos(A)*r*dir
   const n=Math.ceil(r*abs(angle)/.72)
   const v=min(5.9,sqrt(r*(span>55?.64:.83)))
   points.at(-1).limit=min(v,points.at(-1).limit)
   for(let i=1;i<=n;i++){
     const h=A+angle*i/n
     add(X+dir*r*sin(h),Z-dir*r*cos(h),h,v,true)
   }
 }
 // The crew hands over on centreline. Manual flight may be stopped on
 // either heading, displaced to the side, or too far down the runway.
 // Join the selected exit from the true touchdown roll, never by warping.
 function merge(X,Z,dir,back=false){
   const x0=x,z0=z,yaw=dir>0?0:PI
   const n=Math.ceil(hypot(x0-X,z0-Z)),h=min(32,n*.34)*(back?-1:1)
   const u=x0+cos(a)*h,v=z0+sin(a)*h,b=X-dir*h
   reverse=back
   for(let i=1;i<=n;i++){
     const t=i/n,k=1-t
     const px=k*k*k*x0+3*k*k*t*u+3*k*t*t*b+t*t*t*X
     const pz=k*k*k*z0+3*k*k*t*v+3*k*t*t*Z+t*t*t*Z
     const dx=(u-x0)*k*k+2*k*t*(b-u)+t*t*(X-b)
     const dz=(v-z0)*k*k+2*k*t*(Z-v)
     add(px,pz,atan2(dz,dx)+(back?PI:0),back?1.9:4.45,true)
   }
   if(back)points.at(-1).limit=0
   reverse=false
 }
 let dir=cos(a)>=0?1:-1
 const exitsAhead=margin=>exits.filter(e=>(e-x)*dir>out+margin).sort((u,v)=>(u-v)*dir)[0]
 const off=abs(z-strip)>.03||abs(sin(a))>.001
 let exit=exitsAhead(off?90:6)
 if(!exit){
   // Backtrack on the runway rather than bringing the wing through
   // occupied stands on the opposite end of the apron. At a threshold,
   // clear the end first with a slow, straight tug manoeuvre.
   const r=small?15:22
   const distance=dir>0?field.right-x:x-field.left
   const back=distance<141
   let X=x+dir*(back?-103:90)
   // T2 sits immediately north of the island runway. A widebody's
   // outside wing would sweep into the roof if it turned beside T2.
   if(small&&dir<0&&X> -284&&X<530){
     if(x> -140){merge(x-68,strip,dir);line(-221,strip,straight)}
     X=-315
   }
   merge(X,strip-dir*r,dir,back)
   bend(PI,r)
   dir=-dir
   merge(x+dir*80,strip,dir)
   exit=exitsAhead(4)
   if(!exit){
     // The reversal was between the previous and next paved link.
     // Align for a forward exit on the far side of the same turning pad.
     merge(x+dir*68,strip-dir*r,dir)
     bend(PI,r)
     dir=-dir
     merge(x+dir*68,strip,dir)
     exit=exitsAhead(4)
   }
 }else if(off)merge(x+dir*80,strip,dir)
 line(exit-dir*out,strip,straight)
 bend(halfPi*dir,out)
 line(exit,lane-join,6.7)
 bend(halfPi,join)
 phase='机坪滑行'
 line(stand.x+field.in,lane,straight)
 phase='引导入位'
 bend(-halfPi,field.in)
 line(stand.x,stand.z,4.6)
 const last=points.at(-1)
 last.limit=0
 for(const p of points){
   if(last.s-p.s<19)p.limit=min(p.limit,2.65)
   if(last.s-p.s<6)p.limit=min(p.limit,1.42)
 }
 const decel=span>55?.88:1.03,accel=span>55?.56:.69
 points[0].v=initial;points[0].t=0
 for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i]
   q.v=min(q.limit,sqrt(p.v*p.v+2*(q.s-p.s)*accel))
 }
 for(let i=points.length-2;i>=0;i--){
   const p=points[i],q=points[i+1]
   p.v=min(p.v,sqrt(q.v*q.v+2*(q.s-p.s)*decel))
 }
 for(let i=1;i<points.length;i++){
   const p=points[i-1],q=points[i]
   q.t=p.t+2*(q.s-p.s)/max(.01,q.v+p.v)
 }
 return {points,exit,last}
}

export function createTaxi(d,high,port){
 const field=port.id==='island'?islandApron:mainlandApron
 const w=d.world,craft=d.aircraft||{},geo=high.pos(w)
 const [x,z]=offset(port.ref,geo.lon,geo.lat)
 const stand={x:field.x,z:field.bar-.316*(craft.length||38),a:halfPi,gate:field.gate}
 const {points,last,exit}=route(field,{x,z,a:w.a},stand,craft.span||36,abs(d.speed||0))
 const f=d.foil||flightControls(d),state=d.landingState
 const main=state?.mainSquat||0,nose=state?.noseSquat||0
 const clearance=w.clearance??craft.clearance??3.66
 const startHeight=w.y-(w.floor??port.level)-clearance
 let i=0,t=0,s=0,phase='脱离跑道',turn=false
 function step(dt){
   if(t>=last.t)return true
   if(!Number.isFinite(dt)||dt<=0)return false
   const prev=t
   t=min(last.t,t+dt)
   while(i+2<points.length&&t>=points[i+1].t)i++
   const p=points[i],q=points[i+1],elapsed=t-p.t
   const ratio=elapsed/(q.t-p.t)
   const speed=p.v+(q.v-p.v)*ratio
   const metres=(speed+p.v)*.5*elapsed
   const r=min(1,metres/(q.s-p.s))
   const X=p.x+(q.x-p.x)*r,Z=p.z+(q.z-p.z)*r
   const [u,v]=high.local(coordinates(port.ref,X,Z))
   const floor=high.ground(u,v),heading=p.a+(q.a-p.a)*r
   const done=t===last.t
   const travel=(done?last.s:p.s+metres)-s
   s+=travel
   const lag=max(0,1-t/2.25)**2
   const height=field===islandApron?(Z< -1016?.095:Z< -988?.079:.072):.05
   const y=floor+clearance+height+lag*(startHeight-height)
   const rate=(heading-w.a)/(t-prev)
   const accel=(q.v-p.v)/(q.t-p.t)
   const power=done||q.reverse||accel<-.15?0:accel>.05?.14:.064
   phase=done?'停稳靠位':q.phase
   turn=q.turn&&!done
   d.travel=(d.travel||0)+travel
   Object.assign(w,{x:u,z:v,y,a:heading,course:heading,ground:true,landed:true,floor,
     aglBase:floor,started:true,yawKick:0})
   Object.assign(d,{alt:y-53,speed:done?0:speed,accel:done?0:accel,throttle:power,
     brake:done?1:min(1,max(0,-accel)),vertical:0,bank:0,climb:0,reverse:q.reverse&&!done,
     steer:done?0:atan2(rate*.369*(craft.length||38),max(.2,speed))/.46,
     helm:min(1,max(-1,rate*4.5)),rpm:done?0:.13+power*.83})
   if(f)Object.assign(f,{gearMode:1,gear:1,setting:0,device:0,
     flaps:max(0,(f.flaps||0)-(t-prev)*.073),pitch:0,bank:0,flightPath:0,brake:done,
     yawRate:done?0:rate,spool:power,power,taxi:power,drag:0,stall:false,warning:null})
   if(state)Object.assign(state,{mainSquat:main*lag,noseSquat:nose*lag})
   return done
 }
 return {step,gate:stand.gate,stand,exit,duration:last.t,length:last.s,
   get done(){return t===last.t},get turning(){return turn},get phase(){return phase},
   get remaining(){return last.s-s},get progress(){return s/last.s}}
}
