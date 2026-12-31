// Metre coordinates in the district's frame. Only physics and the parent
// scene node see the shifting geographic origin. +X has its right lane at +Z.
const {sqrt,hypot,round,floor,abs,max,min,cos,sin,atan2,PI}=Math
const limit=(v,lo,hi)=>max(lo,min(hi,v))
const grid=v=>round(v/100)*100
export const boulevard=x=>x%400===0
const horizontal=[0,PI],vertical=[PI/2,-PI/2]
export function signal(t,x,z,axis){
 // Offset successive lights for a ~38 km/h progression. 21s green,
 // 3s amber and 3s clearance in each direction, including a pedestrian head start.
 const phase=(t-(x+z)*.094+27*axis+5400)%54
 return phase<21?0:phase<24?1:2
}
export function canWalk(t,x,z,axis){
 return (t-(x+z)*.094+27*axis+5400)%54<7.5
}
function random(seed){
 let x=seed|0
 return ()=>{x=Math.imul(1664525,x)+1013904223|0;return (x>>>0)/4294967296}
}
const setPoint=(o,n)=>{
 o.n=n
 if(!o.axis){o.x=n;o.z=o.line+o.side}
 else{o.x=o.line-o.side;o.z=n}
}
const within=(o,p,r)=>abs(o.x-p.x)<r&&abs(o.z-p.z)<r
const here=(axis,line,n)=>axis?{x:line,z:n}:{x:n,z:line}
const along=(o,b)=>o.axis?b.z:b.x
const across=(o,b)=>o.axis?b.x:b.z

export function metroFlow(variant=0,mobile=false,form){
 const rand=random(36523+variant*9137)
 const radius=mobile?133:191
 const open=(axis,line,n)=>!form||form.link(axis?line:n,axis?n:line,axis)
 const sidewalk=(axis,line,n,side)=>!form||form.block(axis?line-Math.sign(side)*50:n,axis?n:line+Math.sign(side)*50)
 const rightOfWay=(route,n)=>open(route.axis,route.line,n)&&abs(n)<1692
 const head=(axis,dir)=>axis?dir*PI/2:dir>0?0:PI
 const p0={},p1={}
 function metric(x,z,axis){
   if(!form)return 1
   form.point(x+(axis?0:1),z+(axis?1:0),p0)
   form.point(x-(axis?0:1),z-(axis?1:0),p1)
   return hypot(p0.x-p1.x,p0.z-p1.z)*.5
 }
 const cars=[],people=[],routes=new Map(),pavements=new Set()
 let next=10000+variant*1000
 function spawnCar(route,n,p,park=false){
   if(!rightOfWay(route,n))return
   const {axis,line,side,dir}=route
   const a=(axis?vertical:horizontal)[dir<0?1:0]
   const o={axis,line,side,dir,a,yaw:-a,route,park,travel:rand()*80,brake:false,
     id:next++,pace:(boulevard(line)?10.5:8.4)+rand()*3.3,speed:park?0:rand()*6+2}
   setPoint(o,n)
   if((p.park&&within(o,p.park,6))||(p.prev&&within(o,p.prev,6))||within(o,p,6.2)||cars.some(b=>within(o,b,6.5)&&abs(across(o,o)-across(o,b))<2.2))return
   const style=rand()
   o.type=style<.1&&!park?'taxi':style<.21?'estate':style<.27?'service':'sedan'
   o.h=o.type==='estate'?1.59:1.47
   o.palette=floor(rand()*11)
   o.w=4.34;o.d=1.88
   cars.push(o)
 }
 function walkGroup(axis,line,start,side){
   for(let i=0;i<5;i++){
     const n=start+14+16.65*i+rand()*4,dir=rand()<.5?-1:1
     const id=++next,k=floor(rand()*6)
     if(!sidewalk(axis,line,n,side))continue
     const actor={id,k,axis,line,side:side*11.81+dir*.48,dir,
       a:(axis?vertical:horizontal)[dir<0?1:0],seed:rand()*17,phase:rand(),speed:0,
       rest:0,step:0,stun:0,look:0,fear:0,pace:1.08+.54*rand(),timer:rand()*19,
       crossing:null,life:{working:true,left:'',right:'',leftBlend:0,rightBlend:0,sip:0}}
     setPoint(actor,n)
     if(people.some(b=>within(actor,b,1.3)))continue
     people.push(actor)
   }
 }
 function stream(p){
   for(const [key,r] of routes)if(abs(r.line-across(r,p))>radius+22)routes.delete(key)
   const keep=new Set()
   for(const axis of [0,1]){
     const ortho=axis?p.x:p.z,focus=axis?p.z:p.x
     for(let line=grid(ortho)-300;line<=grid(ortho)+300;line+=100){
       if(abs(line)>1600||abs(ortho-line)>radius+10)continue
       const major=boulevard(line),lo=max(-1688,focus-radius),hi=min(1688,focus+radius)
       if(lo>hi)continue
       for(const dir of [-1,1]){
         for(const lane of (major?[2.3,6.8]:[3.34])){
           const side=dir*lane,key=axis+'_'+line+'_'+side
           let route=routes.get(key)
           if(!route){
             routes.set(key,route={axis,line,dir,side})
             for(let n=grid(lo)-100;n<hi;n+=100){
               const first=n+18+rand()*8
               for(let m=first;m<min(n+86,hi);m+=26+rand()*30){
                 if(m>lo)spawnCar(route,m,p)
               }
             }
           }
           if((dir>0?lo>-1680:hi<1680)&&!cars.some(b=>b.route===route&&(dir>0?b.n-lo:hi-b.n)<27)){
             const n=dir>0?lo:hi
             const entry=abs(grid(n)-n)<16?grid(n)-dir*18:n
             spawnCar(route,entry,p)
           }
         }
         if(abs(ortho-line)>100)continue
         for(let start=grid(focus)-200;start<=grid(focus)+100;start+=100){
           if(abs(start+50)>1650||abs(start+50-focus)>126||!sidewalk(axis,line,start+50,dir))continue
           const key=axis+':'+line+':'+dir+':'+start
           keep.add(key)
           // Replenish only outside the walking draw radius, so a long
           // stationary visit doesn't empty the district or spawn at your feet.
           if(pavements.has(key)&&abs(start+50-focus)>111&&
             !people.some(a=>a.axis===axis&&a.line===line&&a.side*dir>0&&a.n>start&&a.n<start+100))
             walkGroup(axis,line,start,dir)
           if(!pavements.has(key)){
             walkGroup(axis,line,start,dir)
             if(!major){
               for(let i=0;i<2;i++)spawnCar({axis,line,dir,side:dir*5.97},start+26+37*i+rand()*11,p,true)
             }
           }
         }
       }
     }
   }
   pavements.clear()
   for(const key of keep)pavements.add(key)
 }
 // Sorted lane leaders avoid a quadratic vehicle scan. Cross-traffic and
 // walkers are indexed at the junction they currently occupy.
 const intersections=new Map(),walkers=new Map(),lanes=new Map()
 const junction=(x,z)=>round(x/100)*100+round(z/100)
 const empty=[]
 function push(map,key,obj){
   let list=map.get(key)
   if(!list)map.set(key,list=[])
   list.push(obj)
 }
 function index(){
   for(const list of intersections.values())list.length=0
   for(const list of walkers.values())list.length=0
   for(const list of lanes.values())list.length=0
   for(const a of people){
     push(walkers,(a.axis*2+Number(a.side>0))*10000+a.line,a)
     if(a.crossing||a.fear)push(intersections,junction(a.x,a.z),a)
   }
   for(const b of cars){
     if(b.park&&!b.abandoned)continue
     if(!b.turn)push(lanes,b.axis*10000+b.line+(b.axis?-b.side:b.side),b)
     if(abs(grid(b.n)-b.n)<14)push(intersections,junction(b.x,b.z),b)
   }
   for(const list of lanes.values()){
     list.sort((a,b)=>a.n-b.n)
     for(let i=0;i<list.length;i++)list[i].leader=list[i+list[i].dir]
   }
 }
 // Where a street meets the district boundary, take the outer lane
 // around the corner instead of driving through a removed block.
 function corner(o,junction){
   const {axis,line,dir}=o
   const exit=axis?-dir:dir
   const next=1-axis
   for(const sign of [exit,-exit]){
     if(!open(next,junction,line+sign*50))continue
     const side=sign*(boulevard(junction)?(sign===exit?6.8:2.3):3.34)
     const X=axis?line:junction,Z=axis?junction:line
     const start=here(axis,line,junction-dir*12.8),end=here(next,junction,line+sign*12.8)
     if(axis){start.x-=o.side;end.z+=side}
     else{start.z+=o.side;end.x-=side}
     const mid={x:axis?start.x:end.x,z:axis?end.z:start.z}
     const key=next+'_'+junction+'_'+side
     return {start,mid,end,t:0,X,Z,route:routes.get(key)||{axis:next,line:junction,dir:sign,side},
       length:1.56*hypot(start.x-mid.x,start.z-mid.z)}
   }
 }
 function steer(o,dt,p){
   const arc=o.turn,{start,mid,end,route}=arc
   let stop=o.collider?.emergency>0||!p.air&&within(o,p,3.65)
   if(o.collider?.emergency>0)o.collider.emergency-=dt
   for(const b of intersections.get(junction(arc.X,arc.Z))||empty){
     if(b===o||!within(o,b,b.w?5.3:3.4))continue
     if(!b.w||!b.turn||b.id<o.id)stop=true
   }
   o.brake=stop
   o.speed=stop?0:min(5.9,o.speed+dt*2.4,max(o.limit??Infinity,o.speed-8*dt))
   const stride=dt*o.speed
   arc.t=min(1,arc.t+stride/max(6,arc.length))
   const t=arc.t,s=1-t
   o.x=s*s*start.x+2*t*s*mid.x+t*t*end.x
   o.z=s*s*start.z+2*t*s*mid.z+t*t*end.z
   o.n=along(o,o)
   o.a=atan2(s*(mid.z-start.z)+t*(end.z-mid.z),s*(mid.x-start.x)+t*(end.x-mid.x))
   o.travel+=stride
   if(t===1){
     Object.assign(o,route)
     o.route=route;o.turn=null;o.leader=null
     o.a=head(o.axis,o.dir)
     setPoint(o,along(o,end))
   }
 }
 function drive(o,dt,t,p){
   if(o.park)return
   if(o.turn){steer(o,dt,p);return}
   const {axis,dir,line,n}=o
   const next=grid(n+50*dir),distance=(next-n)*dir
   const bend=form&&abs(next)<1700&&!open(axis,line,next+dir*50)
   if(bend&&distance<=12.8){
     o.turn=corner(o,next)
     if(o.turn){steer(o,dt,p);return}
   }
   const lamp=signal(t,axis?line:next,axis?next:line,axis)
   let gap=Infinity
   const stop=distance-16.9
   if(stop>=-.04&&(lamp===2||lamp===1&&stop>o.speed*o.speed/10))gap=max(0,stop)
   if(o.leader)gap=min(gap,(o.leader.n-n)*dir-5.38)
   if(distance<35||distance>86){
     const crossing=junction(o.x,o.z)
     for(const b of intersections.get(crossing)||empty){
       if(b.axis===axis)continue
       const ahead=(along(o,b)-n)*dir
       if(ahead<=0)continue
       const diff=abs(across(o,b)-across(o,o))
       if(b.w&&diff<3.2&&ahead<15)gap=min(gap,ahead-4.06)
       if(!b.w&&diff<2.31)gap=min(gap,ahead-3.55)
     }
   }
   // Use the projection of the player's actual vehicle, not a single sphere.
   if(!p.air){
     const u=abs(cos(p.a-o.a)),v=abs(sin(p.a-o.a))
     const ahead=(along(o,p)-n)*dir
     if(ahead>0&&abs(across(o,p)-across(o,o))<1.19+p.l*v+p.b*u)
       gap=min(gap,ahead-2.82-p.l*u-p.b*v)
   }
   for(const b of [p.park,p.prev])if(b&&abs(across(o,b)-across(o,o))<2.1){
     const ahead=(along(o,b)-n)*dir
     if(ahead>0)gap=min(gap,ahead-5.4)
   }
   const target=o.collider?.emergency>0?0:min(o.limit??Infinity,bend&&distance<25?5.8:o.pace,sqrt(max(0,8.33*gap)))
   if(o.collider?.emergency>0)o.collider.emergency-=dt
   const speed=o.speed+limit(target-o.speed,-dt*7.8,dt*2.62)
   const scale=metric(o.x,o.z,axis)
   const movement=max(0,min(gap*scale,speed*dt))
   o.brake=target<o.speed-.045||target<.5
   o.speed=dt>0?movement/dt:o.speed
   o.travel+=movement
   setPoint(o,n+dir*movement/scale)
 }
 function walk(a,dt,t,p,rain){
   const {axis,line,dir,n,id,life}=a
   const cross=grid(n+dir*50),dist=(cross-n)*dir
   const next=here(axis,line,cross)
   const stop=dist<=12.2&&!a.crossing
   let speed=a.pace,turn=0
   a.timer-=dt;a.rest-=dt;a.fear=max(0,a.fear-dt);a.stun=max(0,a.stun-dt*1.45)
   if(!a.crossing&&dist<16)a.rest=0
   if(stop&&(abs(cross)>=1700||!sidewalk(axis,line,cross+dir*50,a.side))){a.dir=-dir;speed=0}
   else if(stop){
     if(canWalk(t,next.x,next.z,axis)&&!(intersections.get(junction(next.x,next.z))||empty).some(b=>b.w&&b.speed>.5&&b.axis!==axis&&within(b,a,10))){
       a.crossing=next
     }else speed=0
   }
   if(a.crossing){
     speed=1.77+a.seed*.013
     if((n-along(a,a.crossing))*dir>12.1)a.crossing=null
   }
   if(a.timer<0&&!a.crossing&&dist>19&&dist<80){
     a.timer=19+rand()*16;a.rest=2.4+rand()*5.6;a.step++
   }
   const idle=!a.response&&a.rest>0&&!a.crossing
   if(idle){speed=0;turn=1.43*(a.side*dir<0?-1:1)}
   const near=!p.air&&within(a,p,10)
   if(near){
     const u=cos(p.a),v=sin(p.a),x=a.x-p.x,z=a.z-p.z
     const front=x*u+z*v,off=z*u-x*v
     if(abs(off)<p.b+.65&&abs(front)<p.l+1.7+min(6,p.speed*.4)){
       a.fear=2
       if(abs(off)<p.b+.27&&abs(front)<p.l+.33&&p.speed>3.3&&!a.stun){
         a.stun=1
         p.hit?.(a,u,v)
       }
       if(!a.crossing&&((along(a,p)-a.n)*a.dir>0))a.dir=-a.dir
     }
   }
   if(a.fear>0&&!stop){speed=3.22;turn=0}
   if(a.response&&speed>0)speed=a.crossing?max(1.77,a.response.pace):a.response.pace
   if(!a.crossing&&speed>0){
     for(const b of walkers.get((a.axis*2+Number(a.side>0))*10000+a.line)||empty){
       if(a===b||a.axis!==b.axis||!within(a,b,1.25))continue
       if((b.n-n)*dir>0&&a.dir===b.dir)speed=min(speed,b.speed*.86)
     }
   }
   const heading=(axis?vertical:horizontal)[a.dir<0?1:0]+turn
   a.a+=limit(Math.atan2(sin(heading-a.a),cos(heading-a.a)),-dt*5.4,dt*5.4)
   a.speed+=limit(speed-a.speed,-dt*6.7,dt*(a.response?.run?6.2:3.8))
   const movement=a.speed*max(0,cos(a.a-(axis?vertical:horizontal)[a.dir<0?1:0]))
   a.vx=axis?0:a.dir*movement;a.vz=axis?a.dir*movement:0
   let side=Math.sign(a.side)*11.81+a.dir*.48
   if(near){
     const lateral=axis?line-p.x:p.z-line
     const lon=abs(along(a,p)-n)
     if(lon<2.15&&abs(lateral-a.side)<1.2){
       const outward=lateral>a.side?-1:1
       side=limit(lateral+outward*1.14,-12.57,12.57)
       if(abs(side)<10.89)side=Math.sign(a.side)*10.89
     }
   }
   a.side+=limit(side-a.side,-dt*1.85,dt*1.85)
   setPoint(a,n+dt*movement*a.dir/metric(a.x,a.z,axis))
   a.y=pavement(a.x,a.z)
   const mode=(id+a.step)%6
   a.look=near?.38*sin(t*2.6+a.seed):.19*sin(t*1.06+a.seed)
   life.nod=idle?.085:.01
   life.sip=max(0,sin(t*1.57+a.seed))**4
   life.left=rain&&id%5?'umbrella':mode===0?'bag':''
   life.right=mode===1?'cup':mode===2?'phone':idle?(mode===3&&!rain?'photo':'browse'):stop?'phone':''
   life.leftBlend+=((life.left?1:0)-life.leftBlend)*min(1,dt*7)
   life.rightBlend+=((life.right?1:0)-life.rightBlend)*min(1,dt*7)
 }
 let lastX=Infinity,lastZ=Infinity,budget=0
 // Lane arithmetic remains in chart coordinates. External callers keep
 // the same actor objects and always see physical positions and yaw.
 function restore(o){
   if(!o.chart)return
   o.x=o.chart.x;o.z=o.chart.z;o.a=o.chart.a
   if(!o.w){o.vx=o.chart.vx;o.vz=o.chart.vz}
 }
 function publish(o){
   const p=o.chart??={}
   p.x=o.x;p.z=o.z;p.a=o.a
   form.point(p.x,p.z,o)
   o.a=form.heading(p.x,p.z,p.a)
   if(o.w)o.yaw=-o.a
   else{
     p.vx=o.vx;p.vz=o.vz
     const a=form.heading(p.x,p.z,head(o.axis,o.dir)),v=hypot(p.vx,p.vz)
     o.vx=cos(a)*v;o.vz=sin(a)*v
   }
 }
 function step(dt,t,p,rain,onRemove){
   if(form){
     for(const o of cars)restore(o)
     for(const a of people)restore(a)
     const view=p
     p={...view,...form.inverse(view.x,view.z),a:form.unheading(view.x,view.z,view.a)}
     if(view.park)p.park=form.inverse(view.park.x,view.park.z)
     if(view.prev)p.prev=form.inverse(view.prev.x,view.prev.z)
     if(view.hit)p.hit=a=>view.hit(form.point(a.x,a.z),cos(view.a),sin(view.a))
   }
   for(let i=cars.length-1;i>=0;i--){
     const o=cars[i]
     if(abs(o.n)>1692||!within(o,p,radius+24)){
       onRemove?.(o);cars.splice(i,1)
     }
   }
   for(let i=people.length-1;i>=0;i--)if(!within(people[i],p,218))people.splice(i,1)
   budget-=dt
   if(budget<=0||hypot(p.x-lastX,p.z-lastZ)>12){stream(p);budget=.64;lastX=p.x;lastZ=p.z}
   index()
   for(const a of people)walk(a,dt,t,p,rain)
   for(const o of cars)drive(o,dt,t,p)
   if(form){
     for(const o of cars)publish(o)
     for(const a of people)publish(a)
   }
 }
 return {step,cars,people}
}
export function pavement(x,z){
 const dx=abs(x-grid(x))-(boulevard(grid(x))?9:7)
 const dz=abs(z-grid(z))-(boulevard(grid(z))?9:7)
 return .031+.13*limit(min(dx,dz)+.5,0,1)
}
