const {abs,hypot,min,max,sqrt,cos,sin}=Math
const heroRadius=.424
export const bodyRadius=a=>.376*(a.s||1)
export const personalSpace=a=>heroRadius+bodyRadius(a)
const bends=[0,.48,-.48,.94,-.94,1.31,-1.31].map(a=>[cos(a),sin(a)])
const sameLevel=(a,b)=>abs(a.y-b.y)<1.57

// Project overlaps in metres, before the individual gait and vehicle
// sweeps. Keep a short list of possible contacts for the solver passes.
export function residentContact(clear,drive){
 const pairs=[],close=[]
 let px,pz,wasWalking=false,limit=null
 function push(a,nx,nz,depth,side=1){
   if(depth<.00005||a.rising||a.room<.00005)return 0
   const step=min(depth,a.room)
   let best=0,bx=0,bz=0,by=0
   for(const [u,v] of bends){
     const vx=nx*u-nz*v*side,vz=nz*u+nx*v*side
     let length=step
     // Never spend more clearance than is available against a third
     // body. Otherwise a packed queue can be compressed into one point.
     for(const b of a.contacts){
       const x=b.x-a.x,z=b.z-a.z,front=x*vx+z*vz
       if(front<=0)continue
       const r=bodyRadius(a)+bodyRadius(b),across=x*vz-z*vx
       if(abs(across)<r)length=min(length,front-sqrt(r*r-across*across))
     }
     if(length*u<=best+.00001)continue
     const dx=vx*length,dz=vz*length
     // Sample the whole displacement, including the inside of a corner.
     const steps=Math.ceil(length/.095)
     let y=a.y
     for(let k=1;k<=steps;k++){
       y=clear(a.x+dx*k/steps,a.z+dz*k/steps,y)
       if(!Number.isFinite(y))break
     }
     if(!Number.isFinite(y))continue
     best=length*u;bx=dx;bz=dz;by=y
     if(best>=step*.98)break
   }
   if(best){
     a.x+=bx;a.z+=bz;a.y=by;a.room-=hypot(bx,bz)
     a.bumpX+=bx;a.bumpZ+=bz
   }
   return best
 }
 function separate(p,actors,dt){
   limit=null
   const dx=p.x-px,dz=p.z-pz,len=hypot(dx,dz)
   const advancing=p.foot&&wasWalking&&len>.00001&&len<max(.79,dt*11)
   const fx=advancing?dx/len:cos(p.a||0),fz=advancing?dz/len:sin(p.a||0)
   pairs.length=close.length=0
   for(let i=0;i<actors.length;i++){
     const a=actors[i]
     a.bumpX=a.bumpZ=0
     if(a.down||a.hidden)continue
     const contacts=a.contacts??=[]
     contacts.length=0
     a.room=dt*8.2
     if(p.foot&&sameLevel(a,p)&&(a.x-p.x)**2+(a.z-p.z)**2<4)close.push(a)
     for(let j=0;j<i;j++){
       const b=actors[j]
       if(!b.down&&!b.hidden&&sameLevel(a,b)&&(a.x-b.x)**2+(a.z-b.z)**2<6.25){
         contacts.push(b);b.contacts.push(a);pairs.push(a,b)
       }
     }
   }
   for(let pass=0;pass<5;pass++){
     let count=0
     for(const a of close){
       const x=a.x-p.x,z=a.z-p.z,r=hypot(x,z)
       const depth=personalSpace(a)-r
       if(depth<.0005)continue
       const lateral=fx*z-fz*x
       const side=abs(lateral)<.012?(a.id%2?1:-1):Math.sign(lateral)
       let nx=r>.001?x/r:-fz*side,nz=r>.001?z/r:fx*side
       if(advancing&&nx*fx+nz*fz>.31){
         // Step out of the path of a runner instead of being carried
         // forward indefinitely on the front of the player's capsule.
         nx-=fz*side*.67;nz+=fx*side*.67
         const norm=hypot(nx,nz);nx/=norm;nz/=norm
       }
       if(push(a,nx,nz,depth*1.04,side))count++
     }
     for(let i=0;i<pairs.length;i+=2){
       const a=pairs[i],b=pairs[i+1]
       const x=a.x-b.x,z=a.z-b.z,r=hypot(x,z)
       const depth=bodyRadius(a)+bodyRadius(b)-r
       if(depth<.0005)continue
       const nx=r>.001?x/r:a.id>b.id?1:-1,nz=r>.001?z/r:0
       const first=push(a,nx,nz,depth*.5)
       const second=push(b,-nx,-nz,depth-first)
       if(first+second<depth-.0005)push(a,nx,nz,depth-first-second)
       if(first+second>0)count++
     }
     if(!count)break
   }
   if(advancing){
     let travel=len
     for(const a of close){
       const r=personalSpace(a)-.005
       if((a.x-p.x)**2+(a.z-p.z)**2>=r*r)continue
       const x=a.x-px,z=a.z-pz,front=fx*x+fz*z
       // A blocked crowd yields along a wall if it can. If it cannot,
       // stop the player on the last valid part of this frame's motion.
       if(front<=0)continue
       const side=fx*z-fz*x
       const entry=front-sqrt(max(0,r*r-side*side))
       travel=min(travel,max(0,entry))
     }
     if(travel<len)limit={x:px+fx*travel,z:pz+fz*travel,k:travel/len,tx:p.x,tz:p.z,y:p.y,foot:true}
   }
   px=p.x;pz=p.z;wasWalking=!!p.foot
 }
 function limitWalker(w){
   if(!limit||!w.foot||w.bodyImpact||w.x!==limit.tx||w.z!==limit.tz)return false
   px=w.x=limit.x;pz=w.z=limit.z
   if(Number.isFinite(w.vx))w.vx*=limit.k
   if(Number.isFinite(w.vz))w.vz*=limit.k
   if(Number.isFinite(w.moveVX))w.moveVX*=limit.k
   if(Number.isFinite(w.moveVZ))w.moveVZ*=limit.k
   if(w.ground&&Number.isFinite(w.stridePitch)&&Number.isFinite(w.stride)){
     w.stride-=w.stridePitch*hypot(px-limit.tx,pz-limit.tz)
   }
   if(drive?.walker?.isValid()){
     const center=drive.walker.translation()
     drive.walker.setTranslation({x:px,y:center.y,z:pz})
   }
   limit=null
   return true
 }
 return {separate,limitWalker,position:p=>limit||p,reset(){wasWalking=false;limit=null}}
}
