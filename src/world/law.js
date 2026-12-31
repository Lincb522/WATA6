import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {createPursuitCars} from './pursuitCars.js'
import {streetTactics} from './streetTactics.js'

const {min,max,hypot,ceil,cos,sin,abs,atan2,PI}=Math
const severity={gun:[6,'街头鸣枪'],smash:[9,'破坏财物'],theft:[16,'抢夺车辆'],reckless:[24,'撞伤路人'],assault:[18,'攻击路人'],gang:[14,'帮派冲突'],police:[36,'袭警'],patrol:[15,'袭击警车']}
const range=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const crouch=p=>p.foot?min(1,max(0,p.crouch||0)):0
const chest=p=>p.y+1.1-.51*crouch(p)
function withinReach(a,p,d){
 if(p.foot)return d<2.1
 const dx=a.x-p.x,dz=a.z-p.z,u=cos(p.a||0),v=sin(p.a||0)
 // A bumper, particularly the end of a long bus, isn't a door.
 const side=abs(u*dz-v*dx),half=(p.width||2)*.5
 return abs(u*dx+v*dz)<min(1.3,(p.length||4)*.46)&&side>half-.16&&side<half+1.18
}
const living=a=>!a.down&&!a.rising&&!a.hidden&&!a.offDuty
const facing=(a,b,d)=>!Number.isFinite(a.a)||d<.01?1:((b.x-a.x)*cos(a.a)+(b.z-a.z)*sin(a.a))/d
function remember(goal,p){
 Object.assign(goal,{x:p.x,z:p.z,y:p.y||0,a:p.a||0,foot:!!p.foot,speed:abs(p.speed||0),
   direction:p.speed<0?-1:1,length:p.length||4,width:p.width||2,crouch:crouch(p)})
}
export function createLaw(root,world,ground,blocked,{drive,sound=()=>{},notify=()=>{},onHit=()=>{}}={}){
 const hud=typeof document==='undefined'?null:document.getElementById('heat')
 const stars=hud?.querySelector('#stars'),message=hud?.querySelector('#pursuit')
 if(stars)stars.innerHTML='<i></i>'.repeat(5)
 const integrity=hud?.querySelector('#patrolHealth')
 const units=createPursuitCars(root,ground,blocked)
 const beam=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(6),3)),new T.LineBasicMaterial({color:0xff7b86,transparent:true,opacity:.84}))
 beam.visible=beam.frustumCulled=false;root.add(beam)
 let heat=0,now=0,lastCrime=-99,lastSeen=-99,lastAlert=-99,quiet=0,arrest=0,lastShot=-99,lastSound=-99
 let lastText='',lastLabel='',arrested=false,lastGroup=-99,nextCall=0,incident=null,crew=null
 let arresting=null,arrestMode=0,damagedUntil=-1
 const goal={x:0,z:0},marks=[],police=[],gang=[]
 const status={state:'',stars:0,arrestStars:0,tracked:false,lastSeen:-99,officers:0,cars:0,gang:0,arrest:0,search:0}
 const metrics={sightChecks:0,blocked:0,shots:0,misses:0,unsafe:0,arrests:0,searches:0,dispatches:0,disabled:0}
 const tactics=streetTactics(ground,blocked,clearRay)
 metrics.tactics=tactics.metrics
 const level=()=>ceil(heat/20)
 function report(event,person,location){
   if(!severity[event])return
   if(person){
     if(person.lastHit!=null&&now-person.lastHit<.24)return
     person.lastHit=now
   }
   if(event==='smash'&&now-lastGroup<.14)return
   if(event==='smash')lastGroup=now
   const prior=level(),[amount,label]=severity[event]
   // Take a single location sample on the next simulation tick. A crime
   // gives dispatch an incident address, never a live position feed.
   incident={gang:event==='gang'||!!incident?.gang,person:event==='gang'?person:incident?.person,
    location:location?{...location}:undefined}
   lastLabel=label;lastCrime=now;quiet=0
   heat=min(100,heat+amount)
   if(level()>prior||event==='theft'){sound('radio',.52);lastAlert=now;nextCall=now}
 }
 function hitPatrol(collider,damage,weapon){
   const car=collider&&units.cars.find(o=>o.active&&o.collider===collider)
   if(!car||!Number.isFinite(damage)||damage<=0)return null
   if(!car.disabled){
     report('patrol',car)
     car.hp=max(0,car.hp-damage*(weapon==='bat'?.16:.31))
     if(!car.hp){
       car.disabled=true;car.sees=false;car.plan=0;car.reverse=0
       metrics.disabled++;sound('metal',.44)
     }
   }
   const hp=ceil(car.hp)
   damagedUntil=now+2.8
   if(integrity){
     integrity.hidden=false
     integrity.textContent=car.disabled?'警车瘫痪':'警车耐久　'+hp+'%'
     integrity.style.setProperty('--health',hp+'%')
   }
   return {hp,disabled:car.disabled}
 }
 function clearRay(from,to,a,foot){
   const dir={x:to.x-from.x,y:to.y-from.y,z:to.z-from.z}
   if(dir.x**2+dir.y**2+dir.z**2<.0001)return true
   const ray=new R.Ray(from,dir)
   // A loose shipping crate is still solid cover. Ignore sensors rather
   // than excluding every moving rigid body from vision and ballistics.
   const hit=world.castRay(ray,.99999,true,R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,drive?.walker,undefined,
     c=>c!==a.collider&&(foot||c!==drive?.shape))
   if(hit)metrics.blocked++
   return !hit
 }
 function sight(a,p,d,limit){
   // Crouching lowers the target behind low cover. Merely changing pose
   // in open view cannot shake a witness who already has contact.
   const subtle=!a.sees&&now-lastCrime>1.3&&!p.aimHeld?crouch(p):0
   if(abs(a.y-p.y)>8||d>limit*(1-.37*subtle)||a.stun>.6)return false
   const audible=(abs(p.speed||0)>3?5.4:3.1)*(1-.6*subtle)
   if(d>audible&&facing(a,p,d)<(a.pursuing||a.active?-.08:.2))return false
   metrics.sightChecks++
   const eye={x:a.x,y:a.y+1.49,z:a.z}
   return clearRay(eye,{x:p.x,y:chest(p),z:p.z},a,p.foot)
 }
 // The crowd consists of animated skeletons, not static colliders. Test
 // these separately so a friendly or a civilian can stop a shot too.
 function safeCorridor(a,start,target,actors,foot){
   if(!clearRay(start,target,a,foot))return false
   const dx=target.x-start.x,dz=target.z-start.z,dd=max(.0001,dx*dx+dz*dz)
   for(const o of actors){
     if(a===o||o.down||o.hidden||o.offDuty)continue
     const x=o.x-start.x,z=o.z-start.z,t=(x*dx+z*dz)/dd
     if(t<-.035||t>1.02||abs(o.y+1.07-(start.y+(target.y-start.y)*t))>1.07)continue
     if((x-t*dx)**2+(z-t*dz)**2<.52**2)return false
   }
   return true
 }
 function engage(a,p,actors,n,dt){
   const d=range(a,p),isGang=a.faction==='gang'
   a.canHit=false
   // Track through the current sight picture. Fast strafing can outrun
   // the aim, and reacquisition starts a fresh reaction delay.
   if(a.sees){
     const gain=now===a.acquired||!Number.isFinite(a.aimX)?1:1-Math.exp(-dt*(isGang?5:6.5))
     a.aimX=gain===1?p.x:a.aimX+(p.x-a.aimX)*gain
     a.aimZ=gain===1?p.z:a.aimZ+(p.z-a.aimZ)*gain
   }
   if(!a.sees||a.stun||a.order?.mode==='withdraw'||a.activeRig===false||
     d<2.2||d>(isGang?14:18)||(!isGang&&n<3)||facing(a,p,d)<.85||
     a.parts&&!a.muzzle||now-a.acquired<.47||now<a.nextShot||now-lastShot<.64)return
   const muzzle=a.muzzle||{x:a.x,y:a.y+1.23,z:a.z},target={x:a.aimX,y:chest(p),z:a.aimZ}
   if(abs(target.y-muzzle.y)>.34*d+.13)return
   const start={x:a.x,y:a.y+1.3,z:a.z}
   if(!clearRay(start,muzzle,a,p.foot)||!safeCorridor(a,muzzle,target,actors,p.foot)){
     metrics.unsafe++;a.nextShot=now+.16
     tactics.clearLane(a,p,actors,now,eye=>safeCorridor(a,eye,target,actors,p.foot))
     return
   }
   a.lane=null
   a.canHit=true;a.nextShot=now+1.86+((a.id||0)%5)*.134
   lastShot=now;a.recoil=.12;metrics.shots++
   const line=beam.geometry.attributes.position
   line.setXYZ(0,muzzle.x,muzzle.y,muzzle.z);line.setXYZ(1,target.x,target.y,target.z);line.needsUpdate=true
   beam.visible=true
   const dx=p.x-muzzle.x,dz=p.z-muzzle.z,u=target.x-muzzle.x,v=target.z-muzzle.z
   const miss=abs(dx*v-dz*u)/max(.01,hypot(u,v))
   sound('pistol',.26)
   if(miss<(p.foot?.4:(p.width||1.8)*.5))onHit(isGang?12:8+n*2,a.faction)
   else metrics.misses++
 }
 function collider(car,dt=0){
   if(drive?.patrol){car.collider=drive.patrol(car,dt);return}
   if(!car.active){
     if(car.collider)world.removeCollider(car.collider,true)
     car.collider=null
     return
   }
   if(!car.collider)car.collider=world.createCollider(R.ColliderDesc.cuboid(2.23,.69,.91))
   car.collider.setTranslation({x:car.x,y:car.y+.81,z:car.z})
   car.collider.setRotation({x:0,y:-sin(.5*car.a),z:0,w:cos(.5*car.a)})
 }
 function mark(a,type){marks.push({x:a.x,z:a.z,type})}
 function hudUpdate(state,label,amount){
   status.state=state;status.stars=level();status.arrest=arrest/2.6
   if(!hud)return
   if(integrity&&(!state||now>damagedUntil)&&!integrity.hidden)integrity.hidden=true
   hud.hidden=!state
   if(!state){hud.dataset.stars=0;hud.dataset.state='';lastText='';return}
   const text=state+'/'+level()+'/'+label
   if(text!==lastText){
     lastText=text;hud.dataset.stars=level();hud.dataset.state=state
     ;[...stars.children].forEach((el,i)=>el.classList.toggle('lit',i<level()))
     stars.setAttribute('aria-label','通缉 '+level()+' 星')
     message.textContent=label
   }
   hud.style.setProperty('--time',Math.round(min(1,amount)*100)+'%')
 }
 function passable(x,z,base){
   const y=ground(x,z)
   return y>=-.27&&abs(y-base)<4&&!blocked(x,z,y)
 }
 function cover(x,z,focus){
   // Test the near edge of a physical obstacle, and a shoulder-width peek
   // on either side. A wall with no firing lane is not a usable position.
   const angle=atan2(focus.z-z,focus.x-x),u=cos(angle),v=sin(angle)
   for(const d of [0,1.8,-1.8,3.5,-3.5]){
     const cx=x-d*v,cz=z+d*u,y=ground(cx,cz)
     if(!passable(cx,cz,focus.y)||!blocked(cx+u*1.3,cz+v*1.3,y))continue
     for(const side of [-1.52,1.52]){
       const tx=cx-side*v,tz=cz+side*u
       if(passable(tx,tz,focus.y)&&passable(tx+u*1.3,tz+v*1.3,focus.y))
         return {x:tx,z:tz,hideX:cx,hideZ:cz}
     }
   }
 }
 function order(a,focus,index,total,seen,age){
   const rival=a.faction==='gang'
   a.pursuing=true;a.goal=focus
   a.readyWeapon=!!a.sees&&(rival||level()>=3)
   if(rival&&a.hp<33){
     a.readyWeapon=false;a.order=tactics.withdraw(a,focus,now)
     return
   }
   if(!seen){
     a.lane=null
     if(a.planAt>now&&a.order?.seen===false&&a.order?.index===index&&
       a.order.round===Math.floor(age/3.2))return
     a.planAt=now+.66+((a.id||0)%7)*.046
     a.order={...tactics.search(focus,index,total,age,rival),index,seen}
     return
   }
   if(a.lane?.until>now&&a.sees&&range(a,focus)>3.2&&range(a,a.lane)>.36){
     a.order=a.lane
     return
   }
   a.lane=null
   const rolling=!focus.foot&&focus.speed>2.3
   if(seen&&!rival&&rolling){
     // Foot units move alongside a moving car. Don't order an officer
     // into the path of its front bumper (or the rear when reversing).
     const u=cos(focus.a),v=sin(focus.a),left=(a.z-focus.z)*u-(a.x-focus.x)*v
     const side=(left<0?-1:1)*(focus.width*.5+1.9+(index%3)*.7)
     const advance=focus.direction*min(7,focus.speed*.37)
     a.order={mode:'shadow',x:focus.x+u*advance-side*v,z:focus.z+v*advance+side*u,stop:1.04}
     return
   }
   const direct=seen&&!rival&&!index
   if(direct){
     // Approach the nearest vehicle door, never the middle of its hull.
     const u=cos(focus.a),v=sin(focus.a)
     const side=focus.foot?0:((a.z-focus.z)*u-(a.x-focus.x)*v>0?1:-1)*(focus.width*.5+.6)
     a.order={mode:'arrest',x:focus.x-side*v,z:focus.z+side*u,stop:focus.foot?1.29:.36}
     return
   }
   if(a.planAt>now&&a.order?.seen===seen&&a.order?.index===index)return
   a.planAt=now+.4+((a.id||0)%7)*.034
   const side=index%2?1:-1
   const {course,lead}=tactics.flank(focus,rival)
   const arc=course+PI+(rival?.3:0)
   const angle=arc+side*(1+Math.floor((index-1)*.5)*.97)
   const r=rival?6.2+index%3:4.35+(index%3)*1.35+Math.floor(index/6)*3.4
   let mode=index<=2?'flank':'contain'
   let x=focus.x,z=focus.z
   for(const turn of [0,.43,-.43,.95,-.95,1.65,-1.65,PI]){
     const u=focus.x+cos(angle+turn)*r+lead*cos(course)
     const v=focus.z+sin(angle+turn)*r+lead*sin(course)
     if(passable(u,v,focus.y)){x=u;z=v;break}
   }
   const spot=seen&&(rival||index>=3)&&cover(x,z,focus)
   if(spot){
     const hide=a.nextShot>now+.67
     x=hide?spot.hideX:spot.x;z=hide?spot.hideZ:spot.z;mode=hide?'cover':'peek'
   }
   a.order={x,z,mode,index,seen,stop:.43,scan:angle}
 }
 // Seeing over a railing is not enough to cross it. Prefer the officer
 // with a walkable approach, especially along the divided waterfront.
 function approachCost(a,focus,d){
   if(d>18)return 0
   // Do not reuse a passable route while a newly arrived obstacle sits
   // between a handcuffing officer and the player.
   if(d>3&&a.recheck>now&&a.checkFoot===focus.foot)return a.penalty
   a.checkFoot=focus.foot
   a.recheck=now+.29
   const steps=ceil(d/.58)
   let y=a.y
   a.penalty=0
   for(let i=1;i<steps;i++){
     const x=a.x+(focus.x-a.x)*i/steps,z=a.z+(focus.z-a.z)*i/steps,h=ground(x,z)
     if(h<-.3||abs(h-y)>.35||blocked(x,z,h)){a.penalty=15;break}
     y=h
   }
   return a.penalty
 }
 function deploy(team,focus,seen,age){
   // Keep the nearest arresting officer until somebody else is substantially
   // closer. All other slots are stable so partners don't exchange sides.
   if(!team.length)return
   team.sort((a,b)=>(a.id||0)-(b.id||0))
   if(team===police){
     let lead=0,best=Infinity
     for(let i=0;i<team.length;i++){
       const a=team[i],d=range(a,focus)
       const score=d+approachCost(a,focus,d)+(a.sees?0:4)-(a.order?.mode==='arrest'?2:0)
       if(score<best){lead=i;best=score}
     }
     if(lead)team.unshift(team.splice(lead,1)[0])
   }
   team.forEach((a,i)=>order(a,focus,i,team.length,seen,age))
 }
 function update(dt,p,actors,dispatch){
   tactics.begin()
   now+=dt;marks.length=police.length=gang.length=0;beam.visible=now-lastShot<.09
   const n=level()
   let sighted=false,near=null,crewSight=false
   if(incident){
     remember(goal,incident.location||p);goal.travel=undefined
     if(now-lastSeen>.38)tactics.police.reset()
     // Only the local group can witness an incident or receive its own
     // distress call. Gangs never inherit the police radio position.
     const witness=incident.person||incident.gang&&actors.find(a=>a.faction==='gang'&&living(a)&&
       sight(a,p,range(a,p),44))
     if(witness){
       if(!crew)tactics.gang.reset()
       crew={x:witness.x,z:witness.z,until:now+18,last:now,focus:{}}
       remember(crew.focus,p)
     }
   }
   if(crew&&(now>crew.until||now-crew.last>7.5))crew=null
   for(const a of actors){
     if(!a.faction)continue
     if(!living(a)||a.response?.run||a.response?.guide){
       a.canHit=a.sees=a.pursuing=false;a.goal=a.order=a.lane=a.retreat=null
       continue
     }
     const d=range(a,p),rival=a.faction==='gang'
     if(d<(rival?65:114))mark(a,a.faction)
     const local=!rival&&n&&(a.reserve||range(a,goal)<110)
     const discovered=!local&&!rival&&n&&d<46&&sight(a,p,d,26+4*n)
     const engaged=rival?crew&&range(a,crew)<52&&range(a,crew.focus)<63:local||discovered
     if(!engaged){
       a.canHit=a.sees=a.pursuing=false;a.goal=a.order=a.lane=a.retreat=null
       continue
     }
     const sees=discovered||sight(a,p,d,rival?26:26+4*n)
     if(sees&&!a.sees)a.acquired=now
     a.sees=sees
     if(rival){
       gang.push(a)
       if(sees)crewSight=true
     }else{
       police.push(a)
       if(sees){
         sighted=true
         if(a.activeRig!==false&&(!near||a===arresting)&&withinReach(a,p,d)&&abs(p.y-a.y)<.95&&!a.stun&&facing(a,p,d)>.05&&
           !approachCost(a,p,d)&&clearRay({x:a.x,y:a.y+.83,z:a.z},{x:p.x,y:p.y+.83-.3*crouch(p),z:p.z},a,p.foot))near=a
       }
     }
   }
   if(crew){
     if(crewSight){remember(crew.focus,p);crew.last=now;tactics.gang.observe(p,now)}
     deploy(gang,crew.focus,crewSight,now-crew.last)
   }
   // Cars observe before moving. Pass only the radio contact to steering,
   // including during the grace interval after breaking line of sight.
   for(const car of units.cars){
     car.sees=!!(n&&car.active&&!car.disabled&&sight(car,p,range(car,p),40+n*3))
     if(!car.sees)continue
     sighted=true
     if(now-lastSound>2.4){sound('siren',.24);lastSound=now}
   }
   if(sighted){
     remember(goal,p);lastSeen=now;quiet=0
     tactics.police.observe(p,now)
     goal.travel=tactics.police.m.speed>.6?tactics.police.m.course:undefined
   }
   const age=now-max(lastCrime,lastSeen),tracked=sighted||age<.75
   units.update(dt,goal,n,tracked,{actors,traffic:p.traffic,player:drive?.playerVehicle?.()})
   let cars=0
   for(const car of units.cars){
     collider(car,dt)
     if(car.active&&!car.disabled){mark(car,'car');cars++}
   }
   if(n&&now>=nextCall&&(tracked||incident)){
     dispatch?.(n,goal,now-lastCrime<3);metrics.dispatches++
     nextCall=now+max(.82,2.15-n*.21)
   }
   incident=null
   deploy(police,goal,sighted,age)
   for(const team of [police,gang])for(const a of team)engage(a,p,actors,n,dt)
   Object.assign(status,{tracked:sighted,lastSeen,officers:police.length,cars,gang:gang.length,search:n&&!tracked?age:0})
   if(!n){
     hudUpdate(gang.length?'gang':'',gang.length?'帮派追击':'',crew?max(0,crew.until-now)/18:0)
     return
   }
   const period=5+1.2*n
   if(!tracked){
     if(!quiet)metrics.searches++
     quiet+=dt
     if(quiet>=period){
       heat=max(0,20*(n-1));quiet=0
       if(!heat){
         notify('已摆脱追捕');arrest=0;arresting=null
         for(const a of police){
           a.pursuing=a.sees=a.canHit=false;a.path=a.goal=a.order=null
         }
         status.officers=status.search=0
         hudUpdate(gang.length?'gang':'',gang.length?'帮派追击':'',0)
         return
       }
     }
   }
   // Reaching a pedestrian, the driver's door and the passenger's door
   // are different physical actions. Progress cannot transfer between them.
   const mode=p.foot?1:near&&((near.z-p.z)*cos(p.a||0)-(near.x-p.x)*sin(p.a||0)>0)?2:3
   if(!near||near!==arresting||arrestMode!==mode||abs(p.speed)>(p.foot?1.95:1.18))arrest=0
   if(near&&abs(p.speed)<=(p.foot?1.95:1.18))arrest+=dt
   arresting=near;arrestMode=mode
   if(arrest>=2.6){
     status.arrestStars=n;metrics.arrests++;clear();arrested=true;return
   }
   const state=arrest>.1?'arrest':tracked?'chase':'search'
   const label=arrest>.1?(p.foot?'正在逮捕 · 跑开':'正在逮捕 · 驶离'):!tracked?'分区搜索 · '+ceil(max(0,period-quiet))+' 秒':
     now-lastAlert<2.6?lastLabel:!sighted?'警方赶往现场':n>=3?'警方包抄':'警方追捕'
   hudUpdate(state,label+(gang.length?'　/　帮派追击':''),arrest>.1?arrest/2.6:tracked?heat/100:1-quiet/period)
 }
 function clear(){
   arrested=false;heat=quiet=arrest=nextCall=0;lastCrime=lastSeen=lastShot=lastGroup=-99;incident=crew=null
   lastAlert=lastSound=-99;arresting=null;arrestMode=0;damagedUntil=-1;tactics.reset()
   units.update(0,goal,0,false);units.cars.forEach(car=>collider(car))
   for(const a of [...police,...gang]){
     a.order=a.goal=a.retreat=a.lane=null;a.pursuing=a.sees=a.canHit=false;a.planAt=a.nextShot=a.retryLane=0
   }
   Object.assign(status,{tracked:false,lastSeen,officers:0,cars:0,gang:0,search:0})
   marks.length=0;beam.visible=false;hudUpdate('','',0)
 }
 function warm(w,stage){
   units.warm(w,stage)
   stage.trace(beam,[w.x+6,1.34,1],[w.x+.9,1.1,w.z])
 }
 return {report,hitPatrol,update,level,clear,marks,goal,warm,status,metrics,cars:units.cars,
   get arrestStars(){return status.arrestStars},
   consumeArrest(){const v=arrested;arrested=false;return v}}
}
