// Earth-centred inertial (ECI), x/y equator, +z north. SI throughout.
const {abs,min,max,sin,cos,atan2,sqrt,hypot,acos,PI,exp}=Math
const tau=2*PI
export const omega=7.292115e-5
const upper=[[86,6.958e-6],[90,3.416e-6],[100,5.604e-7],[110,9.708e-8],[120,2.222e-8],
 [130,8.152e-9],[140,3.831e-9],[150,2.076e-9],[160,1.233e-9],[180,5.194e-10],[200,2.541e-10],
 [250,6.073e-11],[300,1.916e-11],[400,2.803e-12],[500,5.215e-13],[600,1.137e-13],[800,1.136e-14],[1000,3.561e-15]]
export const radius=6371000,mu=3.986004418e14
export const orbitHeight=200000
export const orbitSpeed=h=>sqrt(mu/(radius+h))
const g=9.80665
const edges=[0,11000,20000,32000,47000,51000,71000,84852]
const lapse=[-.0065,0,.001,.0028,0,-.0028,-.002,0]
const gas=287.05287
const temp=[288.15],pressure=[101325]
const ratio=(dz,k,t)=>k?(1+k*dz/t)**(-g/(k*gas)):exp(-g*dz/(gas*t))
for(let i=1;i<edges.length;i++){
 const dh=edges[i]-edges[i-1]
 temp[i]=temp[i-1]+dh*lapse[i-1]
 pressure[i]=pressure[i-1]*ratio(dh,lapse[i-1],temp[i-1])
}
export function atmosphere(height,speed){
 const h=max(0,height),z=h*radius/(h+radius)
 let i=0
 while(i<7&&edges[i+1]<=z)i++
 const T=temp[i]+lapse[i]*(z-edges[i])
 let P=pressure[i]*ratio(z-edges[i],lapse[i],temp[i])
 let density=P/(gas*T)
 // USSA76 upper atmosphere, log-density interpolation, mean solar flux.
 if(h>86000){
   const km=h/1000
   let j=1
   while(j<upper.length-1&&upper[j][0]<km)j++
   const a=upper[j-1],b=upper[j]
   density=a[1]*Math.exp(Math.log(b[1]/a[1])*(km-a[0])/(b[0]-a[0]))
   P=density*gas*(186.87+813*(1-Math.exp(-Math.max(0,km-95)/59)))
 }
 const layer=h>=600000?'外逸层':h>=85000?'热层':h>=50000?'中间层':h>=11000?'平流层':'对流层'
 return {height:h,layer,pressure:P,velocity:speed,density,atmos:density/1.225,q:.5*density*speed*speed,
   mach:h<86000?speed/sqrt(1.4*gas*T):null,gravity:mu/(radius+h)**2}
}
function basis(r){
 const R=hypot(...r),x=r[0]/R,y=r[1]/R,z=r[2]/R,l=hypot(x,y)
 const ex=l>1e-12?-y/l:0,ey=l>1e-12?x/l:1
 return {R,up:[x,y,z],east:[ex,ey,0],north:[-z*ey,z*ex,l]}
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const scale=(v,k)=>[v[0]*k,v[1]*k,v[2]*k]
const add=(v,w,k=1)=>[v[0]+k*w[0],v[1]+k*w[1],v[2]+k*w[2]]
const unit=v=>scale(v,1/max(1e-20,hypot(...v)))
const air=(r,v)=>[v[0]+omega*r[1],v[1]-omega*r[0],v[2]]
export function initialState(id,h=orbitHeight,vx=h?orbitSpeed(h):omega*radius){
 const s={id,position:[radius+h,0,0],vector:[0,vx,0],mass:10000,fuel:0,capacity:0,elapsed:0,
   load:h?0:1,manual:false,pitch:h?0:PI/2,heading:0,bank:0,throttle:0,j2:true}
 return sample(s)
}
export function sample(s){
 const r=s.position,v=s.vector,{R,up,east,north}=basis(r)
 const w=air(r,v),av=hypot(...w),a=atmosphere(R-radius,av)
 const vr=dot(v,up),ve=dot(v,east),vn=dot(v,north),vt=hypot(ve,vn)
 const H=cross(r,v),angular=hypot(...H)
 const speed=hypot(...v),energy=.5*speed*speed-mu/R
 const p=angular*angular/mu,ex=p/R-1,ey=vr*angular/mu
 const e=hypot(ex,ey),semi=-.5*mu/energy
 const period=energy<0?tau*sqrt(semi**3/mu):Infinity
 const E=atan2(vr*R/sqrt(mu*abs(semi)),1-R/semi)
 const mean=E-e*sin(E),omegaT=period/tau
 const ae=dot(w,east),an=dot(w,north)
 Object.assign(s,a,{height:R-radius,airSpeed:av,airHorizontal:hypot(ae,an),airEast:ae,airNorth:an,
   groundHeading:atan2(an,ae),velocity:speed,vy:vr,vx:vt,eastSpeed:ve,northSpeed:vn,courseAngle:atan2(vn,ve),
   longitude:atan2(sin(atan2(r[1],r[0])-s.elapsed*omega),cos(atan2(r[1],r[0])-s.elapsed*omega)),
   latitude:atan2(r[2],hypot(r[0],r[1])),inclination:atan2(hypot(H[0],H[1]),H[2]),
   anomaly:e>1e-11?atan2(ey,ex):0,eccentricity:e,semi,energy,angular,period,
   periapsis:p/(1+e)-radius,apoapsis:e<1?p/(1-e)-radius:Infinity,
   timeToApo:e<1?((PI-mean+tau)%tau)*omegaT:Infinity,
   timeToPeri:e<1?((tau-mean)%tau)*omegaT:Infinity})
 return s
}
export function vectorAngles(s,axis){
 const {up,east,north}=basis(s.position),v=s.vector
 let pitch=s.pitch,heading=s.heading
 if(axis==='radial'||axis==='inward')pitch=axis==='radial'?PI/2:-PI/2
 else if(axis&&axis!=='free'){
   const normal=axis==='normal'||axis==='antinormal'
   const dir=normal?cross(s.position,v):v,sign=axis==='retrograde'||axis==='antinormal'?-1:1
   pitch=Math.asin(max(-1,min(1,sign*dot(up,dir)/max(1e-9,hypot(...dir)))))
   heading=atan2(sign*dot(north,dir),sign*dot(east,dir))
 }
 return {pitch,heading}
}
// Force evaluation at each RK stage. Aerodynamics use velocity with respect
// to co-rotating air, not inertial speed. Lift is perpendicular to that wind.
function accel(r,v,m,c,j2,record){
 const {R,up,east,north}=basis(r),gravity=mu/(R*R)
 const f=j2?1.5*.00108262668*(6378137/R)**2:0
 const gravityVec=scale(up,-gravity*(1+f*(1-5*up[2]**2)))
 gravityVec[2]-=gravity*2*f*up[2]
 const pitch=c.pitch||0,yaw=c.heading||0,bank=c.bank||0
 const dir=c.axis||add(scale(up,sin(pitch)),add(scale(east,cos(yaw)),north,sin(yaw)),cos(pitch))
 let nongrav=scale(dir,(c.thrust||0)/m)
 if(c.dragArea||c.liftArea){
   const flow=air(r,v),speed=hypot(...flow),w=unit(flow)
   const q=atmosphere(R-radius,speed).q
   nongrav=add(nongrav,w,-q*(c.dragArea||0)/m)
   if(c.liftArea&&speed>.001){
     const side=unit(cross(w,up)),lift=cross(side,w)
     nongrav=add(nongrav,add(scale(lift,cos(bank)),side,sin(bank)),q*c.liftArea/m)
   }
 }
 if(record){
   record.load=hypot(...nongrav)/g
   record.ax=dot(nongrav,east);record.ay=dot(nongrav,up)-gravity;record.az=dot(nongrav,north)
 }
 return add(gravityVec,nongrav)
}
export function propagate(s,h,c={}){
 if(!(h>0))return s
 const r=s.position,v=s.vector,m=s.mass,dm=(c.flow||0)*h
 if(!Number.isFinite(dm)||dm<0||m<=dm||!Number.isFinite(m))throw Error('Invalid propulsion mass')
 const a=accel(r,v,m,c,s.j2,s)
 const v2=add(v,a,h/2),b=accel(add(r,v,h/2),v2,m-dm/2,c,s.j2)
 const v3=add(v,b,h/2),d=accel(add(r,v2,h/2),v3,m-dm/2,c,s.j2)
 const v4=add(v,d,h),e=accel(add(r,v3,h),v4,m-dm,c,s.j2)
 const step=(x,k1,k2,k3,k4)=>x.map((n,i)=>n+h*(k1[i]+2*(k2[i]+k3[i])+k4[i])/6)
 s.position=step(r,v,v2,v3,v4)
 s.vector=step(v,a,b,d,e)
 s.mass=m-dm;s.elapsed+=h
 return sample(s)
}
