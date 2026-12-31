const {abs,cos,sin,atan2,hypot,min,max,PI}=Math
const clamp=(x,l,h)=>min(h,max(l,x))

// Each faction keeps its own observed track. A radio report supplies a
// point, not a velocity, and updates stop at the first hidden frame.
export function sightTrack(){
 const m={time:-Infinity,dx:0,dz:0,speed:0,course:0,foot:false}
 function reset(){m.time=-Infinity;m.dx=m.dz=m.speed=0}
 function observe(p,now){
   const dt=now-m.time
   const valid=dt>0&&dt<.35&&m.foot===p.foot
   const vx=valid?(p.x-m.x)/dt:0,vz=valid?(p.z-m.z)/dt:0
   const rate=valid?1-Math.exp(-dt*11):1
   if(hypot(vx,vz)>(p.foot?11:95))reset()
   else{
     m.dx+=(vx-m.dx)*rate;m.dz+=(vz-m.dz)*rate
     m.speed=hypot(m.dx,m.dz)
   }
   if(m.speed>.45)m.course=atan2(m.dz,m.dx)
   else if(!valid)m.course=(p.a||0)+((p.direction||p.speed)<0?PI:0)
   m.x=p.x;m.z=p.z;m.time=now;m.foot=p.foot
 }
 return {m,observe,reset}
}

export function streetTactics(ground,blocked,ray){
 const police=sightTrack(),gang=sightTrack()
 const metrics={predictions:0,repositions:0,withdrawals:0}
 let budget=0
 function begin(){budget=2}
 function free(x,z,base){
   const y=ground(x,z)
   return y>=-.27&&abs(y-base)<2.8&&!blocked(x,z,y)
 }
 // Predict only up to the first impassable corner. A second officer
 // checks the point of loss while others cover distinct exit sectors.
 function search(focus,index,total,age,rival){
   const track=rival?gang.m:police.m
   const course=track.speed>.5?track.course:focus.a||0
   const round=Math.floor(age/3.2)
   const distance=min(focus.foot?8:17,track.speed*(1.35+min(.8,age*.22)))
   const led=distance>1.2
   let x=focus.x,z=focus.z
   if(led&&index!==1){
     let h=focus.y
     const u=cos(course),v=sin(course)
     for(let d=.55;d<=distance;d+=.55){
       const tx=focus.x+d*u,tz=focus.z+d*v,y=ground(tx,tz)
       if(y<-.27||abs(h-y)>.42||blocked(tx,tz,y))break
       x=tx;z=tz;h=y
     }
     metrics.predictions++
   }
   const lead=index===0&&!round
   const witness=led&&index===1&&!round
   const scan=course+index*2*PI/max(2,total)+round*.93
   if(!lead&&!witness){
     const length=5+min(13,round*3)+index%3*2.1
     for(const turn of [0,.48,-.48,1.03,-1.03,1.6,-1.6,PI]){
       const tx=x+cos(scan+turn)*length,tz=z+sin(scan+turn)*length
       if(free(tx,tz,focus.y)){x=tx;z=tz;break}
     }
   }
   return {x,z,scan,mode:lead||witness?'investigate':'search',stop:.62,round}
 }
 // The firing lane is blocked by a friendly, a bystander or low cover.
 // Choose a reachable lateral step with a safe lane before trying again.
 function clearLane(a,p,actors,now,clearShot){
   if(!budget||a.retryLane>now||a.lane?.until>now)return
   budget--;a.retryLane=now+.62
   const angle=atan2(p.z-a.z,p.x-a.x),u=cos(angle),v=sin(angle)
   const first=a.id%2?1:-1
   for(const offset of [1.28,-1.28,2.41,-2.41,3.23,-3.23]){
     const side=first*offset,x=a.x-v*side,z=a.z+u*side
     if(!free(x,z,a.y)||!free((a.x+x)*.5,(a.z+z)*.5,a.y))continue
     if(actors.some(b=>b!==a&&!b.hidden&&!b.down&&!b.offDuty&&(x-b.x)**2+(z-b.z)**2<1.02))continue
     const eye={x,z,y:ground(x,z)+1.28}
     if(!ray({x:a.x,y:a.y+1.13,z:a.z},eye,a,p.foot)||!clearShot(eye))continue
     a.lane={x,z,stop:.24,mode:'reposition',until:now+1.7}
     metrics.repositions++
     return
   }
 }
 // Wounded gang members break contact. Prefer an occluded endpoint and
 // keep it for a while instead of jumping between cover points each tick.
 function withdraw(a,focus,now){
   if(a.retreat?.until>now)return a.retreat
   const away=atan2(a.z-focus.z,a.x-focus.x),eye={x:focus.x,z:focus.z,y:focus.y+1.4}
   let best=-Infinity,spot
   for(const turn of [0,.78,-.78,1.33,-1.33]){
     const angle=away+turn
     let x=a.x,z=a.z,h=a.y
     for(let i=0;i<12;i++){
       const tx=x+cos(angle)*.68,tz=z+sin(angle)*.68,y=ground(tx,tz)
       if(y<-.27||abs(h-y)>.34||blocked(tx,tz,y))break
       x=tx;z=tz;h=y
     }
     const hidden=!ray({x,y:h+.97,z},eye,a,focus.foot)
     const score=hypot(x-focus.x,z-focus.z)+(hidden?6:0)
     if(score>best){best=score;spot={x,z,mode:'withdraw',stop:.58,until:now+3.3}}
   }
   metrics.withdrawals++
   return a.retreat=spot
 }
 function flank(focus,rival){
   const m=rival?gang.m:police.m
   const moving=m.speed>.64
   return {course:moving?m.course:focus.a||0,lead:moving?clamp(m.speed*.74,0,6):0}
 }
 return {begin,search,clearLane,withdraw,flank,police,gang,metrics,
   reset(){police.reset();gang.reset()}}
}
