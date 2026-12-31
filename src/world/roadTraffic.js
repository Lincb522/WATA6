import * as T from 'three'
import {finish as vehicleFinish} from '../finish.js'
import {seedRandom} from '../model.js'
import {streetKit} from './traffic.js'
import {roadAt,pointOn} from './roadGraph.js'

const {abs,hypot,sin,cos,atan2,min,max,PI}=Math
const specs=[
 // length, height and beam in metres, including overhangs
 [4.42,1.49,1.85],[4.86,1.76,1.92],[6.83,3.13,2.23],[12.18,3.86,2.51]
]
const liveries=[0xf4f7f9,0xa4b4c3,0x2d4057,0x843d2f,0xb7aaa1,0x31616a,0x343843,0x8597a7]
const carbon=0x19212a,glass=0x27414d,steel=0xa5acb3,white=0xf8f8f8
function vehicle(type){
 const [length,height,beam]=specs[type],nose=length*.5,r=beam*.5
 const cab=streetKit(),chassis=streetKit()
 const truck=type>1,long=type===3,wheel=truck?.47:.34
 const axles=truck?(long?[nose-1.21,nose-3.82,1.04-nose,2.45-nose,3.86-nose]:[1.97,-1.94]):[-nose+.82,nose-.87]
 for(const x of axles)for(const s of [-1,1]){
   const z=(r-.07)*s
   chassis.rod(carbon,[x,wheel,z-s*.25],[x,wheel,z+s*.065],wheel,12)
   chassis.rod(steel,[x,wheel,z+s*.067],[x,wheel,z+s*.078],wheel*.53,10)
   chassis.rod(carbon,[x,wheel,z+s*.078],[x,wheel,z+s*.086],wheel*.24,8)
 }
 if(truck){
   const w=long?2.51:2.11,c=nose-.5*w,d=length-w-.38
   chassis.box(carbon,0,.73,0,length-.22,.32,beam*.77)
   cab.box(white,c,1.48,0,w,1.31,beam*.9)
   chassis.box(glass,c+.01,2.17,0,w-.12,.88,beam*.881)
   cab.box(white,c,2.74,0,w-.12,.31,beam*.92)
   cab.box(white,c,2.94,0,w-.27,.13,beam*.8)
   chassis.box(carbon,nose+.01,1.27,0,.043,.63,beam*.5)
   chassis.box(steel,nose-.07,.67,0,.16,.32,beam*.94)
   chassis.box(0xc5cace,-nose+.07+d*.5,(height+1.02)*.5,0,d,height-1.02,beam*.969)
   for(const s of [-1,1]){
     const z=.49*beam*s
     cab.box(0xc5cacf,-nose+.07+d*.5,height-.39,z,d,.38,.041)
     cab.box(0x879bad,-nose+.07+d*.5,1.09,z,d,.115,.051)
     for(let i=0;i<=d;i+=1.1)chassis.box(0x949ca4,-nose+.18+i,2,z,.047,1.72,.021)
     chassis.box(steel,-nose+.036,height*.62,s*.66,.056,height-1.37,.053)
     chassis.box(carbon,nose-.36,2.13,s*r,.12,.45,.13)
     cab.box(white,c-.48,2.28,.447*beam*s,.1,.73,.08)
   }
 }else{
   const wagon=type===1
   cab.shell(white,[[-nose,.36,.87,r*.88],[-nose+.32,.29,1.03,r],
     [.71,.29,.91,r],[nose-.18,.32,.776,r*.96],[nose,.39,.72,r*.84]])
   const back=wagon?-nose+.21:-1.59,top=wagon?-1.94:-.91
   chassis.shell(glass,[[back,.87,1,r*.934],[top,.94,height-.056,r*.92],
     [.43,.9,height-.054,r*.906],[1.32,.84,.946,r*.88]])
   cab.box(white,(top+.43)*.5,height-.044,0,.43-top,.085,beam*.76)
   for(const s of [-1,1]){
     chassis.box(carbon,-.18,(height+1)*.5,r*.851*s,.097,height-.958,.092)
     cab.box(white,.79,1.04,r*s,.215,.138,.21)
   }
   chassis.box(carbon,nose,.552,0,.048,.23,beam*.53)
 }
 return [cab.mesh(),chassis.mesh()]
}

// The moving window is indexed by road distance, never local scene X/Z.
// Lane offsets are measured to the right of the forward tangent.
import {displacedPose} from './trafficForces.js'
import {carLimit} from './evacuation.js'
export function roadTraffic(parent,high,drive,mobile=false){
 const root=new T.Group(),matrix=new T.Object3D(),colour=new T.Color()
 root.name='城际公路 · 双向车流';root.visible=false;parent.add(root)
 const reach=mobile?780:1190,maxCars=mobile?64:106
 const cars=[],batches=[],types=[]
 const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.18})
 const trim=new T.MeshLambertMaterial({vertexColors:true})
 const emit=new T.MeshBasicMaterial({toneMapped:false})
 let frame,current,clock=0,focus=0,lanes,random,lamps,taillights
 function batch(geometry,material,n=maxCars){
   const mesh=new T.InstancedMesh(geometry,material,n)
   mesh.count=0;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(mesh);batches.push(mesh)
   return mesh
 }
 function init(){
   for(let i=0;i<specs.length;i++){
     const [cab,body]=vehicle(i)
     types.push([vehicleFinish(batch(cab,enamel)),batch(body,trim)])
   }
   const marker=new T.BoxGeometry(.058,.128,.27)
   lamps=batch(marker,emit,maxCars*2)
   taillights=batch(marker,emit,maxCars*2)
 }
 function release(o){
   if(!o.active)return
   o.active=false
   drive.patrol?.(o,0)
 }
 function clear(){
   for(const o of cars)release(o)
   cars.length=0;current=null;lanes=null;root.visible=false
 }
 function spawn(lane,s){
   if(cars.length>=maxCars||s<=4500||s>=current.length-4500)return
   const q=random(),type=lane.express?(q>.65?1:0):q<.21?3:q<.43?2:q<.74?1:0
   const [w,h,d]=specs[type]
   const pace=(current.fast?(lane.express?29.5:20.2):14.3)+random()*4.2-(type>1?2:0)
   const paint=liveries[Math.floor(random()*liveries.length)]
   const o={metro:true,intercity:true,roadCar:false,active:false,occupied:true,
     s,pace,speed:pace,type,w,h,d,paint,lane,brake:false}
   cars.push(o);lane.list.push(o)
 }
 function gap(){return 68+random()*(mobile?116:88)}
 function start(near,t){
   clear()
   current=near.road;focus=near.s;clock=t
   random=seedRandom(9838+current.id*1327)
   lanes=[]
   for(const sign of [-1,1])for(const side of current.fast?[2.15,6.2]:[2.7]){
     const lane={sign,side:side*sign,express:side===2.15,list:[]}
     lanes.push(lane)
     // The initial exclusion band also covers a direct fast-travel spawn.
     for(let n=-reach+random()*58;n<reach;n+=gap()){
       if(abs(n)>112)spawn(lane,focus+n)
     }
   }
 }
 function update(w){
   if(!w||w.warm){clear();return}
   if(frame!==high.ref){
     // Recreate only the physics handles. The same vehicles keep their
     // absolute chainage, colours and speeds on either side of a rebase.
     for(const o of cars)release(o)
     frame=high.ref
   }
   const pt=high.pos(w),near=roadAt(pt.lon,pt.lat,185,current)||roadAt(pt.lon,pt.lat,185)
   if(!near||near.edge<4500-reach||abs(w.y-near.y)>425){
     if(current)clear()
     return
   }
   const time=w.time||0
   if(current!==near.road||time<clock||abs(focus-near.s)>reach*.65)start(near,time)
   const dt=min(.15,max(0,time-clock))
   clock=time;focus=near.s
   for(let i=cars.length-1;i>=0;i--){
     const o=cars[i]
     if(o.s<4500||o.s>current.length-4500||abs(o.s-focus)>reach+112){
       release(o);cars.splice(i,1)
       const list=o.lane.list;list.splice(list.indexOf(o),1)
     }
   }
   for(const lane of lanes){
     const {sign,side,list}=lane
     // Replenish only at the far ends. A vehicle entering the player's
     // forward hemisphere has already been travelling since the horizon.
     list.sort((a,b)=>sign*(b.s-a.s))
     if(!list.length||(list.at(-1).s-focus)*sign> -reach+157)spawn(lane,focus-sign*reach)
     if(!list.length||(list[0].s-focus)*sign<reach-157){
       spawn(lane,focus+sign*reach)
       list.sort((a,b)=>sign*(b.s-a.s))
     }
     let ahead
     for(const o of list){
       if(o.displaced)continue
       let open=ahead?(ahead.s-o.s)*sign-(ahead.w+o.w)*.5-3.4:Infinity
       const dist=(focus-o.s)*sign
       if(dist>0&&abs(w.y-near.y)<4&&abs(near.side-side)<o.d*.5+(w.foot?.55:1.25)){
         open=min(open,dist-o.w*.5-(w.foot?2:5.75))
       }
       const desired=min(o.pace,Math.sqrt(max(0,open)*8.9),carLimit(w.hazard?.event,o.x,o.z,o.y,o.a,o.speed))
       o.brake=o.speed>desired+.42||desired<.32
       o.speed+=max(-dt*8.2,min(dt*1.9,desired-o.speed))
       o.s+=sign*max(0,min(open,o.speed*dt));ahead=o
       const p=pointOn(current,o.s,side)
       const [x,z]=high.local(p)
       const back=pointOn(current,o.s-3,side),front=pointOn(current,o.s+3,side)
       const [u,v]=high.local(back),[X,Z]=high.local(front)
       o.a=atan2(Z-v,X-u)+(sign<0?PI:0)
       o.pitch=sign*atan2(front.y-back.y,max(.001,hypot(X-u,Z-v)))
       o.x=x;o.z=z;o.y=p.y+.04
       if(abs(o.s-focus)<(o.active?148:122)&&abs(w.y-o.y)<24){
         o.active=true;drive.patrol?.(o,dt)
       }else release(o)
     }
   }
 }
 function put(m,tint){
   const n=m.count++
   matrix.updateMatrix();m.setMatrixAt(n,matrix.matrix)
   if(tint!==undefined)m.setColorAt(n,colour.setHex(tint))
 }
 function render(w,weather={}){
   root.visible=!!w&&!!current&&!weather.submerged&&cars.length>0
   if(!root.visible)return
   if(!types.length)init()
   for(const m of batches)m.count=0
   const dark=max(weather.night||0,.75*(weather.dusk||0),weather.rain||0)
   emit.color.setScalar(1.3+dark*4.1)
   for(const o of cars){
     if(o.s<=4500||o.s>=current.length-4500)continue
     const [cab,body]=types[o.type]
     if(o.displaced){
       displacedPose(matrix,o.displaced)
       put(cab,o.paint);put(body)
       continue
     }
     matrix.position.set(o.x,o.y,o.z);matrix.rotation.set(0,-o.a,o.pitch,'YXZ')
     put(cab,o.paint);put(body)
     if(abs(o.s-focus)>470&&dark<.2)continue
     const c=cos(o.a),s=sin(o.a),l=o.w*.5
     for(const side of [-1,1]){
       const z=side*o.d*.38,h=o.y+(o.type>1?.788:.704)
       matrix.position.set(o.x+c*l-z*s,h+l*sin(o.pitch),o.z+s*l+z*c)
       put(lamps,0xffefcf)
       matrix.position.set(o.x-c*l-z*s,h-l*sin(o.pitch),o.z-s*l+z*c)
       put(taillights,o.brake?0xff240e:0x921411)
     }
   }
   for(const m of batches){
     m.visible=m.count>0
     if(m.count){
       m.instanceMatrix.needsUpdate=true
       if(m.instanceColor)m.instanceColor.needsUpdate=true
     }
   }
 }
 return {update,render,clear}
}
