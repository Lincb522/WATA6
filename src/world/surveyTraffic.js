import {seedRandom} from '../model.js'
import {streetPlan,lightState,trafficLane} from './surveyJunction.js'
import {apron,surveyRoads} from './surveyRoads.js'
const {min,max,hypot,abs,sin,cos,atan2}=Math
const arc=a=>atan2(sin(a),cos(a))
// Reuse the mainland's skinned residents, drivers, street cars and takeover
// state. Movement now follows connected map segments rather than lattice axes.
export function surveyTraffic(data,variant,mobile,ground){
 const network=surveyRoads(data),rand=seedRandom(102411+variant)
 const cars=[],people=[],radius=mobile?153:226
 let id=variant*100000+60000,clock=0
 function project(o){
   const {e,n,dir}=o
   const across=dir*o.lane
   o.x=e.x+e.u*n-e.v*across;o.z=e.z+e.v*n+e.u*across
   // Ease a lane's offset through the shared node; rotating the entire
   // perpendicular offset instantly at a corner makes cars jump sideways.
   if(o.bend){
     const f=min(1,(dir>0?n:e.length-n)/o.bend.distance)
     o.x+=o.bend.dx*(1-f)**2;o.z+=o.bend.dz*(1-f)**2
     if(f===1)o.bend=null
   }
   const a=atan2(e.v*dir,e.u*dir)
   o.a=o.a==null?a:o.a+arc(a-o.a)*.43
   if(!o.life)o.yaw=-o.a
   o.y=o.roadY=ground(o.x,o.z)
 }
 function spawn(e,p,person){
   const heading=rand()<.5?-1:1,n=rand()*e.length
   const plan=streetPlan(network,e)
   const pair=plan.pairs.find(q=>q.lo<=n&&q.hi>=n)
   const dir=pair?.dir??heading
   const o={e,dir,id:id++,n,lane:person?e.half+.94:trafficLane(e,pair),speed:0}
   project(o)
   const dist=hypot(o.x-p.x,o.z-p.z)
   if(dist<(person?4:12)||dist>radius*(person?.56:1)||apron(o.x,o.z)||network.contains(o.x,o.z,person?.36:1.68))return
   if(person){
     if(network.onRoad(o.x,o.z)||people.some(a=>hypot(o.x-a.x,o.z-a.z)<3.8))return
     Object.assign(o,{k:Math.floor(rand()*6),seed:rand()*17,phase:rand(),step:0,stun:0,look:0,fear:0,pace:1.02+rand()*.62,
       life:{working:true,left:'',right:'',leftBlend:0,rightBlend:0,sip:0}})
     people.push(o)
   }else{
     if(!plan.runs.some(([a,b])=>o.n>a+6&&o.n<b-6))return
     if(p.park&&hypot(o.x-p.park.x,o.z-p.park.z)<7||cars.some(a=>hypot(o.x-a.x,o.z-a.z)<9))return
     const style=rand(),park=e.k>2&&e.half>5&&rand()<.11
     Object.assign(o,{type:style<.16?'taxi':style<.29?'estate':style<.36?'service':'sedan',w:4.34,d:1.88,h:1.49,
       palette:Math.floor(rand()*11),park,brake:false,travel:rand()*58,pace:14.7-e.k+rand()*2.5,speed:park?0:4.8})
     if(park){
       o.lane=e.half-1.08;project(o)
       if(network.contains(o.x,o.z,1.2)||cars.some(a=>hypot(o.x-a.x,o.z-a.z)<8))return
     }
     cars.push(o)
   }
 }
 function steer(o,dt,person){
   o.n+=dt*o.speed*o.dir
   for(let i=0;i<5&&(o.n>o.e.length||o.n<0);i++){
     const {dir,e}=o
     const options=network.junction(dir>0?e.X:e.x,dir>0?e.Z:e.z)
     let chosen,score=-Infinity
     for(const q of options){
       if(q.e===e||person&&q.e.k<2)continue
       const n=q.dir>0?min(6,q.e.length*.5):max(q.e.length-6,q.e.length*.5)
       if(streetPlan(network,q.e).pairs.some(p=>p.dir!==q.dir&&p.lo<=n&&p.hi>=n))continue
       const f=(q.e.u*e.u+q.e.v*e.v)*q.dir*dir+rand()*.79
       if(f>score){score=f;chosen=q}
     }
     if(!chosen){
       if(!person){o.park=true;o.n=min(e.length,max(0,o.n));o.speed=0;break}
       o.dir=-dir;o.lane=-o.lane;o.n=min(e.length,max(0,o.n));break
     }
     const over=dir>0?o.n-e.length:-o.n
     const oldX=(dir>0?e.X:e.x)-e.v*dir*o.lane,oldZ=(dir>0?e.Z:e.z)+e.u*dir*o.lane
     o.e=chosen.e;o.dir=chosen.dir
     const s=o.dir>0?over:o.e.length-over
     const pair=streetPlan(network,o.e).pairs.find(p=>s>=p.lo&&s<=p.hi)
     o.lane=person?o.e.half+.94:trafficLane(o.e,pair)
     const x=(o.dir>0?o.e.x:o.e.X)-o.e.v*o.dir*o.lane
     const z=(o.dir>0?o.e.z:o.e.Z)+o.e.u*o.dir*o.lane
     o.bend={distance:min(o.e.length,person?6:10),dx:oldX-x,dz:oldZ-z}
     o.n=o.dir>0?over:o.e.length-over
   }
   project(o)
 }
 // Reserve a junction for a stream, then release it once the tail
 // clears. A driver held by the player never owns the whole intersection.
 const occupied=new Map()
 function approach(o){
   const p=streetPlan(network,o.e)
   const a=o.dir>0?p.last:p.first
   return a&&!a.omit?a:null
 }
 function step(dt,t,p,rain,remove){
   clock-=dt
   if(clock<=0){
     clock=.52
     for(const list of [cars,people])for(let i=list.length-1;i>=0;i--){
       const o=list[i]
       if(hypot(o.x-p.x,o.z-p.z)>radius*(o.w?1.22:.76)||apron(o.x,o.z)||network.contains(o.x,o.z,.18)){
         if(o.w)remove(o)
         list.splice(i,1)
       }
     }
     const near=[...network.nearby(p.x,p.z,radius)].filter(e=>e.length>=13)
     for(let i=0;i<172&&near.length;i++){
       const e=near[Math.floor(rand()*near.length)]
       if(cars.length<(mobile?18:38))spawn(e,p,false)
       if(e.k>1&&people.length<(mobile?16:34))spawn(e,p,true)
     }
   }
   for(const [key,c] of occupied){
     if(c.until<t||c.owner.park||c.owner.abandoned||c.owner.collider?.taken||!cars.includes(c.owner))occupied.delete(key)
   }
   for(const o of cars){
     if(o.park||o.abandoned)continue
     let pace=o.collider?.emergency>0||o.hold?0:min(o.limit??Infinity,o.pace*(rain?.7:1))
     if(o.collider?.emergency>0)o.collider.emergency-=dt
     const u=cos(o.a),v=sin(o.a)
     const a=approach(o)
     let hold=Infinity
     if(a){
       const space=(a.bar-o.n)*o.dir-2.67
       const dist=max(0,space)
       if(space>=-1e-5&&dist<42){
         const state=a.light?lightState(a,t):0
         const prior=occupied.get(a.key)
         const conflict=prior&&prior.owner!==o&&prior.axis!==a.axis
         if(conflict||state===2||state===1&&dist>o.speed*.73){
           hold=dist
           pace=min(pace,Math.sqrt(8.6*dist))
         }else if(dist<8&&!o.hold&&o.speed>.32){
           occupied.set(a.key,{axis:a.axis,owner:o,until:t+min(6,(dist+2*a.stop+6)/max(6,o.speed))})
         }
       }
     }
     function yieldTo(a,clearance){
       if(!a||a===o)return
       const x=a.x-o.x,z=a.z-o.z,along=u*x+v*z
       if(along>0&&along<23&&abs(v*x-u*z)<2.04){
         const gap=max(0,along-clearance)
         pace=min(pace,gap*1.5)
         hold=min(hold,gap)
       }
     }
     if(!p.air){yieldTo(p,(p.l??2)+3);yieldTo(p.park,5.7)}
     for(const a of cars)yieldTo(a,5.5)
     for(const a of people)yieldTo(a,3.5)
     o.brake=pace<o.speed-.1||pace===0
     o.speed+=min(dt*3,max(-dt*8,pace-o.speed))
     if(dt>0)o.speed=min(o.speed,hold/dt)
     o.travel+=dt*o.speed
     steer(o,dt,false)
   }
   for(const a of people){
     const life=a.life
     const stop=hypot(a.x-p.x,a.z-p.z)<1.45||!a.response&&!network.onRoad(a.x,a.z)&&sin(t*.23+a.seed)>.93
     let target=stop?0:a.response?.pace??a.pace
     if(a.response){
       for(const b of people){
         if(b===a||a.e!==b.e||a.dir!==b.dir||abs(a.lane-b.lane)>.82)continue
         const gap=(b.n-a.n)*a.dir
         if(gap>0&&gap<2.6)target=min(target,max(0,b.speed+(gap-1.08)*1.62))
       }
       const forward=a.dir*(a.e.u*cos(a.a)+a.e.v*sin(a.a))
       if(forward<.25)target=0
       a.speed+=min(5.9*dt,max(-8.1*dt,target-a.speed))
       // Project only the forward component while turning to flee.
       a.speed*=max(0,forward)
     }else a.speed+=min(1,dt*5)*(target-a.speed)
     steer(a,dt,true)
     a.vx=cos(a.a)*a.speed;a.vz=sin(a.a)*a.speed
     // advanceStride owns both feet and arms. A second phase clock here
     // used to cycle the legs several times per step at evacuation speed.
     a.gait=a.speed
     a.look=stop?.54*sin(t):.17*sin(t+a.seed)
     life.nod=stop?.07:.022;life.left=rain?'umbrella':a.id%4?'':'bag'
     life.right=stop?'phone':a.id%5?'':'cup'
     life.leftBlend+=((life.left?1:0)-life.leftBlend)*min(1,dt*8)
     life.rightBlend+=((life.right?1:0)-life.rightBlend)*min(1,dt*8)
   }
 }
 return {cars,people,step,network}
}
