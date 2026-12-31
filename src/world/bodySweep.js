// Vehicle axes in world space: forward=(cos(a),0,sin(a)), left=(-sin(a),0,cos(a)).
// Each query spans an entire simulation frame, including the vehicle's turn.
const {abs,cos,sin,hypot,min,max,atan2}=Math
const arc=a=>atan2(sin(a),cos(a))
const clamp=(x,l,h)=>max(l,min(h,x))
const empty=[]

export function createVehicleSweep(drive){
 const cache=new WeakMap(),player={},vehicles=[]
 let frame=0
 function add(source,kind,x,y,z,a,hx,hy,hz,collider,dt,pose,speed=0){
   let car=cache.get(source)
   if(!car){car={source};cache.set(source,car)}
   const continuous=car.frame===frame-1&&car.collider===collider&&dt>0
   let px=pose?.prevX??(continuous?car.x:x),py=pose?.prevY??(continuous?car.y:y)
   let pz=pose?.prevZ??(continuous?car.z:z),pa=pose?.prevYaw!=null?-pose.prevYaw:continuous?car.a:a
   const restart=dt<=0||!pose&&hypot(x-px,y-py,z-pz)>max(12,dt*130)
   if(restart){px=x;py=y;pz=z;pa=a}
   const da=arc(a-pa),inv=dt>0?1/dt:0,r=hypot(hx,hz),u=cos(a),v=sin(a)
   const fallback=!continuous&&!pose?speed:0
   Object.assign(car,{kind,frame,collider,x,y,z,a,hx,hy,hz,prevX:px,prevY:py,prevZ:pz,prevA:pa,
     u,v,da,omega:da*inv,inv,vx:restart?0:pose?.vx??((x-px)*inv+u*fallback),
     vy:restart?0:pose?.vy??((y-py)*inv),vz:restart?0:pose?.vz??((z-pz)*inv+v*fallback),
     minX:min(px,x)-r,maxX:max(px,x)+r,minY:min(py,y)-hy,maxY:max(py,y)+hy,minZ:min(pz,z)-r,maxZ:max(pz,z)+r})
   vehicles.push(car)
 }
 function fromPose(o,dt){
   if(o)add(o.source||o,o.kind,o.x,o.y,o.z,-o.yaw,o.w*.5,o.h*.5,o.d*.5,o.collider,dt,o)
 }
 function begin(dt,p={},police=empty){
   vehicles.length=0;frame++
   if(drive?.playerVehicle)fromPose(drive.playerVehicle(),dt)
   else if(drive?.shape?.halfExtents){
     const body=drive.shape,c=body.translation(),q=body.rotation(),e=body.halfExtents()
     add(player,'player',c.x,c.y,c.z,-2*atan2(q.y,q.w),e.x,e.y,e.z,body,dt,null,p.foot?0:p.speed)
   }else if(!p.foot&&p.length&&p.width){
     const h=p.height??1.55
     add(player,'player',p.x,p.y+h*.5,p.z,p.a||0,p.length*.5,h*.5,p.width*.5,null,dt,null,p.speed)
   }
   if(drive?.vehicles){
     for(const o of drive.vehicles())fromPose(o,dt)
   }else{
     for(const o of p.traffic||empty){
       add(o,'traffic',o.x,o.y,o.z,-(o.yaw||0),o.w*.5,o.h*.5,o.d*.5,drive?.trafficCollider?.(o),dt,
         o.prevX!=null?o:null)
     }
     for(const o of police)if(o.active){
       add(o,'police',o.x,o.y+.81,o.z,o.a,2.23,.69,.91,o.collider,dt,null,o.speed)
     }
   }
   return vehicles
 }
 return {begin,vehicles,reset(){frame+=2;vehicles.length=0}}
}

// Conservative advancement against the exact rounded box (not a larger
// rectangular proxy). Distance to the surface is Lipschitz bounded by
// relative translation plus the farthest corner's angular displacement.
function query(c,from,to,r,still){
 if(min(from.x,to.x)>c.maxX+r||max(from.x,to.x)<c.minX-r||
    min(from.z,to.z)>c.maxZ+r||max(from.z,to.z)<c.minZ-r||
    min(from.y,to.y)>c.maxY+r||max(from.y,to.y)<c.minY-r)return null
 const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
 const vx=c.x-c.prevX,vy=c.y-c.prevY,vz=c.z-c.prevZ
 const bound=still?0:hypot(dx-vx,dy-vy,dz-vz)+abs(c.da)*hypot(c.hx,c.hz)
 let time=still?1:0
 for(let i=0;i<36;i++){
   const a=c.prevA+c.da*time,u=cos(a),v=sin(a)
   const x=c.prevX+vx*time,y=c.prevY+vy*time,z=c.prevZ+vz*time
   const X=from.x+dx*time-x,Y=from.y+dy*time-y,Z=from.z+dz*time-z
   const s=X*u+Z*v,t=Z*u-X*v
   let sx=clamp(s,-c.hx,c.hx),sy=clamp(Y,-c.hy,c.hy),sz=clamp(t,-c.hz,c.hz)
   let nx=s-sx,ny=Y-sy,nz=t-sz
   const dist=hypot(nx,ny,nz)
   if(dist-r>.00008){
     if(bound<.000001)return null
     time+=(dist-r)/bound
     if(time>1.000001)return null
     time=min(1,time);continue
   }
   if(dist>.000001){nx/=dist;ny/=dist;nz/=dist}
   else{
     const l=c.hx-abs(s),h=c.hy-abs(Y),w=c.hz-abs(t)
     if(l<=h&&l<=w){nx=s<0?-1:1;sx=c.hx*nx}
     else if(h<=w){ny=Y<0?-1:1;sy=c.hy*ny}
     else{nz=t<0?-1:1;sz=c.hz*nz}
   }
   const ox=sx*u-sz*v,oz=sz*u+sx*v
   const ax=nx*u-nz*v,az=nz*u+nx*v
   const ux=c.vx-oz*c.omega,uz=c.vz+ox*c.omega
   const speed=max(0,ax*(ux-dx*c.inv)+ny*(c.vy-dy*c.inv)+az*(uz-dz*c.inv))
   // Project to the original entry side, even if the whole vehicle
   // crossed the sphere between two display frames.
   const edge=c.hx*abs(ax*c.u+az*c.v)+c.hy*abs(ny)+c.hz*abs(az*c.u-ax*c.v)
   const depth=max(0,edge+r-(to.x-c.x)*ax-(to.y-c.y)*ny-(to.z-c.z)*az)
   return {time,x:x+ox,y:y+sy,z:z+oz,nx:ax,ny,nz:az,vx:ux,vy:c.vy,vz:uz,speed,depth}
 }
 return null
}
export const sweepBall=(car,from,to,r)=>query(car,from,to,r,false)
export const separateBall=(car,point,r)=>query(car,point,point,r,true)
