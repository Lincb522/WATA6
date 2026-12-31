import * as T from 'three'
import {observeIncident} from './evacuation.js'
import {terminalOperations} from './terminalOperations.js'
import {Stonework} from './settlements.js'
import {cityById} from './continent.js'
import {residentSkeleton,poseResident} from './crowd.js'
import {crowdArt,residents} from './crowdArt.js'
const {abs,min,max,sin,cos,hypot,PI,atan2}=Math
const write=(e,str)=>{if(e.textContent!==str)e.textContent=str}
const ground=()=>0

// One instanced crowd serves whichever hall the player actually occupies.
// Keep all poses local to the room, including an oppositely oriented T2.
export function terminalCrowd(){
 const group=new T.Group(),art=crowdArt(group,20)
 let hall
 group.name='Terminal · passengers'
 let people=[],last,origin
 function add(x,z,facing,radius=0,staff=false){
   const i=people.length,k=(i*5+origin)%6
   const left=!staff&&(i+origin)%3===0?'bag':''
   const right=staff?'speak':(i+origin)%5===1?'phone':(i+origin)%3===1?'cup':''
   const a={id:5003+i+origin*23,k,s:residents[k][6],x,y:0,z,a:facing,seed:i*.717+origin,phase:.153*i,
     staff,speed:0,step:0,stun:0,look:0,rest:0,fear:0,pace:1.1,timer:2,anchor:x,facing,radius,
     yaw:new T.Quaternion(),life:{working:true,left,right,leftBlend:left?1:0,rightBlend:right?1:0,sip:0}}
   a.parts=residentSkeleton(a);people.push(a)
 }
 function bind(room){
   hall=room
   const {lane,gateZ,securityZ}=room.hallPlan
   const z=room.counterZ
   origin=(room.hallPlan.design.seed+Math.round(room.D*7))%43
   people=[];last=null
   for(const x of [-4.7,8.1,-11.35])add(lane+x,z-.97,PI/2,0,true)
   add(lane-2.35,gateZ-.95,PI/2,0,true)
   add(lane-3.92,securityZ+.98,.41,0,true)
   for(const s of [-1,1]){
     add(lane+s*6.54,z+1.55,-PI/2)
     add(lane+s*7.33,z+3.22,-PI/2)
     add(lane+s*2.65,z+4.9,-PI/2,.89)
     add(lane+s*13.13,z+6.18,0,2.96)
     add(lane+s*9.19,-5.42,0,5.45)
     add(lane+s*12.52,-9.17,PI,7.26)
     add(lane+s*3.22,-6.61,-PI/2)
   }
   room.root.add(group)
 }
 function render(t,w,entry){
   const dt=min(.08,max(0,t-(last??t)))
   last=t
   art.begin()
   for(const a of people){
     const theta=t*(1.56/max(1.8,a.radius))+a.seed
     a.look=sin(t*.83+a.seed)*.19
     if(a.life.right==='cup')a.life.sip=max(0,sin(t*.81+a.seed)*4.8-3.8)
     if(a.life.right==='speak')a.life.rightBlend=max(0,sin(t*1.36+a.seed))*.69
     const s=a.response=entry&&observeIncident(a,w.hazard,dt,entry.o.x+a.x*entry.s,hall.root.position.y,
       entry.o.z+a.z*entry.s,true)
     a.duck=(a.duck||0)+((s?.crouch?1:0)-(a.duck||0))*min(1,dt*6.5)
     if(s){
       // Each row leads towards the marked central aisle. Respect queues,
       // counters and passengers, and keep the security boundary closed.
       const lane=hall.hallPlan.lane,side=Math.sign(a.anchor-lane)||1
       const target=lane+side*(1.32+.17*(a.id%4))
       const yaw=a.staff?a.facing:target<a.x?PI:0
       a.a+=max(-dt*5.66,min(dt*5.66,atan2(sin(yaw-a.a),cos(yaw-a.a))))
       const dx=target-a.x
       const speed=a.staff||!s.run?0:s.pace*max(0,cos(yaw-a.a))
       const x=a.x+Math.sign(dx)*min(abs(dx),dt*speed)
       const clear=!people.some(b=>b!==a&&hypot(b.x-x,b.z-a.z)<.91)&&
         !hall.solids.some(([u,y,v,l,h,d])=>y-h/2<1.77&&y+h/2>.19&&abs(x-u)<l/2+.35&&abs(v-a.z)<d/2+.35)
       const next=clear?x:a.x
       a.vx=(next-a.x)/max(.001,dt);a.speed=abs(a.vx);a.x=next
       if((!clear||abs(dx)<.25)&&s.cover)s.reached=true
       a.returning=true
     }else if(a.radius||a.returning){
       const x=a.anchor+a.radius*sin(theta),dx=x-a.x
       const yaw=abs(dx)<.012&&!a.radius?a.facing:dx<0?PI:0
       a.a+=max(-dt*5.66,min(dt*5.66,atan2(sin(yaw-a.a),cos(yaw-a.a))))
       const step=Math.sign(dx)*min(abs(dx),dt*1.62*max(0,cos(yaw-a.a)))
       a.x+=step;a.vx=step/max(.001,dt);a.speed=abs(a.vx)
       if(abs(dx)<.01)a.returning=false
     }else{a.speed=a.vx=0;a.a=a.facing+sin(t*.64+a.seed)*.102}
     poseResident(a,t,dt,ground)
     art.submit(a,false)
   }
   art.end()
 }
 return {bind,render,release(){group.removeFromParent();people=[]}}
}

export function terminalVisit({room,gate,w,entry,passengers,action,guide,airline,screen,api,depart}){
 const {lane,securityZ,gateZ,door,signs}=room.hallPlan
 const id=entry.airportId||'island'
 const [route,headline,detail]=guide.children
 let ref='',scanEnd=0,lastPhase='',prompt='',ticket
 const operations=globalThis.document&&terminalOperations(room,entry)
 passengers.bind(room)
 guide.hidden=false
 function tick(){
   ticket=airline.ticket()
   if(ticket?.origin!==id)ticket=null
   const next=ticket?.ref||ticket?.code||''
   if(ref!==next){
     ref=next;scanEnd=0;lastPhase=''
     gate.barrier.setEnabled(true)
     door.position.y=0
   }
   const x=(w.x-entry.o.x)*entry.s-lane,z=(w.z-entry.o.z)*entry.s
   const cleared=scanEnd&&w.time>=scanEnd,waiting=cleared&&w.time<scanEnd+3
   const phase=!ticket?'checkin':!scanEnd?'security':!cleared?'scan':waiting?'wait':'gate'
   const states={checkin:'办理值机',security:'通过安检',scan:'安全检查',wait:'候机',gate:'登机'}
   if(lastPhase!==phase){
     lastPhase=phase
     if(screen)screen.dataset.terminalPhase=phase
     write(route,ticket?ticket.code+'  /  '+ticket.destination+'  ·  '+ticket.departure:'出发    /    DEPARTURES')
     if(cleared)gate.barrier.setEnabled(false)
     for(const sign of signs)sign(ticket,states[phase])
   }
   if(scanEnd)door.position.y=-1.38*min(1,max(0,(w.time-scanEnd+.53)/.53))
   const target=!ticket?room.counterZ:!cleared?securityZ:gateZ
   const dz=z-target,near=abs(x)<3.42
   let counter=0,dx=x
   for(let i=0;i<room.hallPlan.clerks.length;i++){
     const d=x+lane-room.hallPlan.clerks[i]
     if(abs(d)<abs(dx)){counter=i;dx=d}
   }
   const desk=abs(dx)<3.95&&abs(z-room.counterZ)<3.93
   if(ticket)dx=x
   const distance=hypot(dx,dz)
   const name=cleared?ticket.gate+' 登机口':ticket?'安检通道':'0'+(counter+1)+' 值机柜台'
   const facing=w.viewYaw??w.a
   const angle=atan2(-dz*entry.s,-dx*entry.s)-facing
   const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/PI)+16)%8]
   const elapsed=scanEnd-w.time
   write(headline,phase==='scan'?'安检中    '+max(0,elapsed).toFixed(1)+' s':arrow+'  '+name+'   ·   '+Math.ceil(distance)+' m')
   write(detail,!ticket?'沿蓝色引导线前往柜台':phase==='wait'?'候机中   ·   '+Math.ceil(3+elapsed)+' 秒后登机':ticket.model+'   ·   '+ticket.passengers+' 名旅客')
   prompt=''
   if(!ticket&&desk)prompt='talk'
   else if(ticket&&!scanEnd&&near&&dz<3.55&&dz>=0)prompt='security'
   else if(ticket&&!scanEnd&&desk)prompt='change'
   else if(phase==='gate'&&near&&dz<4.15)prompt='board'
   else if(hypot(x,z-room.D)<2.02)prompt='leave'
   action.hidden=!prompt
   if(prompt){
     action.dataset.act=prompt
     write(action.firstElementChild,{talk:'值机 · 选择航班',change:'更改航班',security:'出示登机牌 · 安检',board:ticket?.gate+' · 登机',leave:'走出航站楼'}[prompt])
   }
 }
 function interact(){
   tick()
   if(prompt==='talk'||prompt==='change'){
     globalThis.document?.exitPointerLock?.();api.clear()
     w.moveVX=w.moveVZ=w.vx=w.vz=0
     airline.open(id)
   }else if(prompt==='security'){
     scanEnd=w.time+1.28;api.clear();tick()
   }else if(prompt==='board'){
     depart();airline.board()
   }else if(prompt==='leave')depart()
   else api.toast(headline.textContent)
 }
 function close(){
   operations?.dispose();passengers.release();guide.hidden=true
   if(screen)delete screen.dataset.terminalPhase
 }
 tick()
 return {tick,interact,close,render(t){passengers.render(t,w,entry);operations?.update(t,lastPhase,ticket)}}
}

// Share the illuminated entrance fascia, positioning it at the nearest
// normal door even when the airport is streamed far from the island.
export function departureGuidance(venue,list,high,arrow){
 let fascia
 const terminals=list.filter(a=>a.type==='terminal')
 function sign(){
   const c=document.createElement('canvas')
   c.width=768;c.height=136
   const g=c.getContext('2d')
   g.fillStyle='#08233f';g.fillRect(0,0,768,136)
   g.fillStyle='#ffbd58';g.fillRect(0,127,768,9)
   g.font='bold 66px system-ui';g.textBaseline='middle';g.fillText('↑  出发',40,60)
   g.fillStyle='#eaf9ff';g.font='bold 52px system-ui';g.fillText('DEPARTURES',326,64,396)
   const map=new T.CanvasTexture(c)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const dark=0x1f3448,alloy=0xc1cfd5
   const portal=new T.Group(),metal=new Stonework(),lit=new Stonework()
   // Inset insulated glazing. The door keeps its existing frame and
   // handles; this layer models the sky tint and specular coatings.
   const glazing=document.createElement('canvas')
   glazing.width=512;glazing.height=256
   const ctx=glazing.getContext('2d')
   const sky=ctx.createLinearGradient(0,0,0,256)
   for(const [v,c] of [[0,'#29495d'],[.37,'#6f9fb6'],[.53,'#88acb7'],[.55,'#517386'],[.72,'#356279'],[1,'#1f4458']])sky.addColorStop(v,c)
   ctx.fillStyle=sky;ctx.fillRect(0,0,512,256)
   for(let i=-2;i<6;i++){
     ctx.fillStyle='#08283d7e';ctx.fillRect(i*129+77,0,7,256)
     ctx.fillStyle='#d4e7ea82';ctx.fillRect(i*129+77,0,1,256)
   }
   ctx.fillStyle='#fcffff20';ctx.transform(1,0,-.57,1,0,0)
   for(const x of [81,362,566]){
     ctx.fillRect(x,0,52,256);ctx.fillRect(x+56,0,11,256)
   }
   const glassMap=new T.CanvasTexture(glazing);glassMap.colorSpace=T.SRGBColorSpace
   const pane=new T.Mesh(new T.PlaneGeometry(6.68,3.38),new T.MeshBasicMaterial({map:glassMap}))
   pane.position.set(0,1.89,.349);portal.add(pane)
   metal.box(dark,0,1.85,.364,.054,3.52,.025)
   for(const s of [-1,1]){
     metal.box(0x94b5be,s*1.59,1.093,.379,3.13,.059,.018)
     metal.box(dark,s*1.49,1.788,.375,.053,2.98,.022)
     metal.box(0xd4dede,s*.198,1.254,.465,.064,.863,.074)
     metal.box(0xd4dede,s*.198,1.654,.426,.063,.065,.107)
     metal.box(0xd4dede,s*.198,.862,.426,.063,.065,.107)
   }
   const mesh=new T.Mesh(new T.PlaneGeometry(5.19,.919),new T.MeshBasicMaterial({map,toneMapped:false}))
   mesh.position.set(0,2.87,.672)
   metal.box(dark,0,2.87,.51,5.38,1.014,.28)
   for(const s of [-1,1]){
     metal.box(dark,s*2.74,1.659,.5,.167,3.32,.26)
     metal.box(alloy,s*2.739,1.659,.64,.084,3.32,.062)
     metal.box(alloy,s*1.344,.188,.401,2.64,.161,.082)
     for(let j=0;j<20;j++)metal.front(alloy,s*(.143+j*.122),.925,.401,.049,.044)
     lit.front(0x67ffd3,s*2.719,1.654,.682,.059,.661)
     metal.box(dark,s*2.43,1.42,.411,.227,.416,.14)
     metal.box(alloy,s*2.43,1.42,.499,.213,.337,.024)
     lit.front(0x2eebdc,s*2.43,1.529,.517,.157,.024)
     metal.box(dark,s*2.43,1.386,.523,.157,.168,.018)
     metal.rod(alloy,[s*2.58,3.36,.411],[s*2.58,3.718,1.056],.045,.045,7,false)
     metal.box(dark,s*3.787,1.023,.69,.594,2.044,.326)
     metal.box(alloy,s*3.787,.991,.855,.504,1.92,.03)
     metal.box(0x103650,s*3.787,1.087,.882,.415,1.677,.045)
     for(let j=0;j<8;j++)lit.front(j%3?0xcdeaf6:0xffc347,s*3.787,1.655-.121*j,.909,.281,.035)
   }
   metal.box(dark,0,3.618,.759,6.98,.183,1.014)
   lit.box(0xffdf91,0,3.519,1.23,6.83,.047,.098)
   metal.finish(portal,new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.42}),'Terminal · door assembly')
   lit.finish(portal,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'Terminal · curb lights',false)
   portal.name='Terminal · departures entrance';portal.add(mesh)
   venue.add(portal)
   return portal
 }
 return w=>{
   if(fascia)fascia.visible=false
   if(!w||!w.foot||w.swimming||w.warm||w.inside){arrow.hidden=true;return}
   let dist=235,x,z,y=0,s=1
   if(w.highland){
     const site=cityById(w.city)
     if(site){
       const [u,v]=high.local(site)
       const dx=w.x-u
       x=u+(dx<0?-1:1)*(88+94*max(0,min(4,Math.round((abs(dx)-88)/94))))
       z=v-1724
       y=site.level
       dist=hypot(x-w.x,z-w.z)
     }
   }else for(const a of terminals){
     const r=hypot(w.x-a.entry.x,w.z-a.entry.z)
     if(r<dist){dist=r;x=a.entry.x;z=a.entry.z;s=a.s}
   }
   if(dist>=235){arrow.hidden=true;return}
   fascia??=sign()
   fascia.visible=true
   fascia.position.set(x,y,z)
   fascia.rotation.y=s===1?0:PI
   arrow.hidden=dist<5.76&&s*(w.z-z)>.1&&abs(w.x-x)<4
   if(!arrow.hidden){
     const angle=atan2(z-w.z,x-w.x)-(w.viewYaw??w.a)
     const bearing=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/PI)+16)%8]
     const name=w.highland?'航站楼':s===1?'T1 南侧':'T2 北侧'
     write(arrow,bearing+'   '+name+'出发入口   ·   '+Math.ceil(dist)+' m')
   }
 }
}
