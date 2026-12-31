import * as T from 'three'
import {highwayFinish} from '../surfaceDetail.js'
import R from '@dimforge/rapier3d-compat'
import {origin,offset} from './geoid.js'
import {Stonework} from './settlements.js'
import {cityById} from './continent.js'
import {forNearby,nextStop,stopAt,roadAt,highways} from './roadGraph.js'
import {roadside,sign,makeRoadTrees} from './roadStops.js'
import {roadTraffic} from './roadTraffic.js'
import {asphalt} from './causeway.js'
import {seedRandom} from '../model.js'
const {sin,cos,atan2,abs,hypot,PI,round,floor,min,max}=Math
const cement=0xa9aba7,steel=0x768789,paint=0xede8dc
function post(p,u,h=0,v=0){return [p.x-p.nz*u+p.nx*v,p.y+h,p.z+p.nx*u+p.nz*v]}
function junction(road,k){
 const s=road.s[k]
 if(road.gaps.has(k))return true
 if(min(s,road.length-s)<3930)return true
 if(stopAt({road,s}))return true
 return false
}
function routeSign(group,b,p,r,k,dir){
 const s=r.s[k],next=nextStop(r,s,dir)
 const name=next?.name||cityById(dir===1?r.to:r.from).name
 const metres=abs(s-(next?.s??(dir>0?r.length:0)))
 const h=dir*r.half*.5,dx=r.half*dir,w=min(8.4,r.half*.95)
 const angle=atan2(-p.nx*dir,-p.nz*dir)
 const pos=post(p,h,7.02,-.14*dir)
 sign(group,name,r.code+'     '+(metres<1000?round(metres)+' m':(metres/1000).toFixed(1)+' km')+'    ↑',...pos,angle,w,r.fast?'#0b6547':'#185582')
 b.rod(steel,post(p,dx,-.4),post(p,dx,8.2),.16,.12,7)
 for(const height of [6.1,7.9])b.rod(steel,post(p,dx,height),post(p,dir*.1,height),.105,.105,6)
 b.face(steel,post(p,h-w/2,7-w/6),post(p,h+w/2,7-w/6),post(p,h+w/2,7+w/6),post(p,h-w/2,7+w/6))
}
function bore(rim,light,p,q,half,len){
 const profile=[[half+1.8,-.4],[half+1.8,1.15],[half+1.8,1.46],[half+1.8,5.8]]
 for(let k=1;k<9;k++)profile.push([(half+1.8)*cos(PI*k/8),5.8+5.4*sin(PI*k/8)])
 profile.push([-half-1.8,1.46],[-half-1.8,1.15],[-half-1.8,-.4])
 for(let i=1;i<profile.length;i++){
   const a=profile[i-1],b=profile[i]
   const c=i===2||i===13?0x108573:i<=3||i>=12?0xb8b6ab:0x414450
   rim.face(c,post(p,...a),post(p,...b),post(q,...b),post(q,...a))
   rim.rod(0x283844,post(p,...a),post(p,...b),.13,.13,5,false)
 }
 for(const side of [-1,1]){
   const u=half*side*.79
   rim.rod(0x3a4652,post(p,u,9.02),post(q,u,9.02),.16,.16,5)
   for(let j=0;j+4<len;j+=11){
     const on=f=>post(p,u,8.89+(q.y-p.y)*f/len,f)
     light.rod(0xffeac2,on(j),on(j+4),.136,.136,6)
   }
 }
}
function terrainDetail(m,p,r,edge,high,ref,rng,trees){
 const alpine=r.y[p.i]>2400
 const scrub=r.y[p.i]>4320||r.lon[p.i]<99&&r.lat[p.i]>35
 for(let i=0;i<6;i++){
   const s=(i%2?1:-1)*(r.half+7+49*rng())
   const advance=rng()*92
   if(stopAt({road:r,s:p.s+advance}))continue
   const [x,,z]=post(p,s,0,advance)
   const y=high.ground(x+edge[0],z+edge[1])-ref.y
   if(!Number.isFinite(y)||abs(p.y-y)>16)continue
   const other=roadAt(ref.lon+x/ref.east,ref.lat-z/ref.north,16)
   if(other&&other.d<other.road.half+4)continue
   const h=(scrub?1.1:4)*(1+rng()*1.62)
   if(scrub){
     m.oval(0x82756b,x,y-.38,z,h,h*.59,h*.72,5,3)
     continue
   }
   trees.add(x,y,z,h,alpine,rng)
 }
}
function build(chunk,kit,high,detail){
 const {road:r,i,end,stops}=chunk,root=new T.Group(),ref=origin(chunk.lon,chunk.lat),obstacles=[]
 ref.y=chunk.y
 const trees=makeRoadTrees(),light=new Stonework()
 const rim=new Stonework(),tarmac=new Stonework(),model=new Stonework(),edge=high.local(chunk)
 const random=seedRandom(r.id*8951+i)
 root.name=r.name+' · '+round(r.s[i]/1000)+' km'
 const vertex=j=>{
   const [x,z]=offset(ref,r.lon[j],r.lat[j])
   const l=max(0,j-1),h=min(j+1,r.n-1)
   const u=(r.lon[h]-r.lon[l])*ref.east,v=(r.lat[l]-r.lat[h])*ref.north,len=hypot(u,v)
   return {x,y:r.y[j]-ref.y+.034,z,s:r.s[j],nx:u/len,nz:v/len,i:j}
 }
 let p=vertex(i)
 for(let k=i;k<end;k++){
   const q=vertex(k+1),half=r.half
   if(q.s<1699||p.s>r.length-1699){p=q;continue}
   const uv=tarmac.uv.length
   const A=post(p,-half),B=post(p,half),C=post(q,half),D=post(q,-half)
   tarmac.face(0xffffff,A,B,C,D)
   const cut=floor(p.s/12)
   tarmac.uv.splice(uv,8,0,p.s/12-cut,1,p.s/12-cut,1,q.s/12-cut,0,q.s/12-cut)
   if(!detail){p=q;continue}
   const fork=junction(r,k)||junction(r,k+1)
   const len=hypot(q.x-p.x,q.z-p.z)
   const rise=q.y-p.y
   const steps=max(1,round(len/11))
   for(const d of [-1,1]){
     const outer=half*d
     rim.face(cement,post(p,outer),post(q,outer),post(q,outer,-1.6),post(p,outer,-1.6))
     rim.face(steel,post(p,outer,-1.6),post(q,outer,-1.6),post(q,outer*.76,-2.14),post(p,outer*.76,-2.14))
     if(fork)continue
     const h=r.fast?.85:.71
     for(const y of [h-.33,h])rim.rod(0xb1bec4,post(p,outer,y),post(q,outer,y),.081,.081,5,false)
     const ax=post(p,outer),bx=post(q,outer)
     const a=atan2(bx[2]-ax[2],bx[0]-ax[0])
     for(let f=0;f<steps;f++){
       const t=f/steps,x=ax[0]+(bx[0]-ax[0])*t,y=p.y+rise*t,z=ax[2]+(bx[2]-ax[2])*t
       rim.box(steel,x,y+h*.5,z,.13,h,.14)
       rim.box(d>0?0xf3aa3b:paint,x,y+h+.096,z,.18,.21,.18)
       obstacles.push({x:x+(bx[0]-ax[0])/(steps*2),y:y+rise/(steps*2)+.48,z:z+(bx[2]-ax[2])/(steps*2),w:len/steps,d:.24,h:1.62,a})
     }
   }
   const tunnel=!fork&&(r.tunnels.has(k)||r.tunnels.has(k+1))
   if(tunnel)bore(rim,light,p,q,half,len)
   if(!fork&&!tunnel){
     const count=Math.ceil(len/53)
     for(let n=0;n<count;n++){
       const t=n/count
       const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t,y=p.y+rise*t
       rim.box(cement,x,y-2.51,z,half*1.08,2.4,half*1.08)
       rim.column(0x8b948f,x,y-2100,z,2097.2,3.41,2.06,8)
     }
     terrainDetail(model,p,r,edge,high,ref,random,trees)
     if(r.fast&&k%2===1){
       for(const d of [-1,1]){
         rim.rod(steel,post(p,half*d),post(p,half*d,10.6),.136,.074,7)
         rim.rod(steel,post(p,half*d,10.6),post(p,(half-2.43)*d,11.31),.074,.053,5)
         rim.rod(0xffefc5,post(p,(half-2.33)*d,11.26),post(p,(half-3.61)*d,11.26),.19,.12,6)
       }
     }
   }
   if(!tunnel&&!r.gaps.has(k)&&p.s>3250&&p.s<r.length-3250)for(const dir of [1,-1]){
     const stop=nextStop(r,p.s,dir)
     if(k%17===(dir>0?1:8)||stop?.i===k+dir*2)routeSign(root,rim,p,r,k,dir)
   }
   p=q
 }
 trees.finish(root)
 light.finish(root,kit.light,'隧道 · 灯带',false)
 for(const stop of stops){
   if(detail){roadside(stop,ref,root,kit.solid,obstacles);continue}
   const [x,z]=offset(ref,stop.lon,stop.lat),y=stop.y-ref.y
   const rng=seedRandom(r.id*83+stop.i)
   const angle=atan2((r.lat[stop.i-1]-r.lat[stop.i+1])*ref.north,(r.lon[stop.i+1]-r.lon[stop.i-1])*ref.east)
   const village=new T.Group(),homes=new Stonework()
   root.add(village);village.position.set(x,y,z);village.rotation.y=-angle
   for(const side of [-1,1]){
     homes.floor(0x888578,0,-.07,side*39,190,57)
     if(stop.kind===2&&side>0){
       homes.box(0xc54132,0,6,30,41,1.3,21)
       homes.box(0xc6c5a8,0,3,61,62,7.4,14)
     }else for(const v of [39,64])for(let j=-4;j<=4;j++){
       if(j===0||stop.kind===0&&rng()<.28)continue
       const h=5+rng()*(stop.kind===1?10:4)
       homes.box(0xd8c7ac,j*21,h*.5,v*side,15,h,12)
       homes.box(stop.y>2600?0x7b3724:0x715850,j*21,h,v*side,16.3,2.3,13.6)
     }
   }
   homes.finish(village,kit.solid,stop.name+' · 远景',false)
 }
 tarmac.finish(root,r.fast?kit.freeway:kit.country,r.code,false)
 rim.finish(root,kit.solid,'路肩 · 护栏 · 高架桥',false)
 model.finish(root,kit.solid,'林带',true)
 return {root,obstacles,detail,ref}
}
function materials(){
 const road=two=>highwayFinish(new T.MeshStandardMaterial({map:asphalt(two),vertexColors:true,roughness:.88}),two)
 return {light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),freeway:road(false),country:road(true),
   solid:new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide})}
}
function disposeChunk(root){
 root.removeFromParent()
 root.traverse(n=>{
   n.geometry?.dispose()
   if(n.userData.own){n.material.map.dispose();n.material.dispose()}
 })
}
export function intercityPreview(){
 const r=highways()[0],stop=r.stops.find(p=>p.kind===2)
 const a=stop.i,kit=materials()
 const block={...stop,i:a-1,end:a+1,stops:[stop]}
 const {root}=build(block,kit,{local:()=>[0,0],ground:()=>stop.y},true)
 const pos=origin(stop.lon,stop.lat)
 const [x,z]=offset(pos,r.lon[a+1],r.lat[a+1])
 const q=atan2(z,x)
 return {root,frame(cam,weather,u,y,v){
   root.position.set(u,y,v)
   cam.position.set(u-75*cos(q),y+5,v-75*sin(q))
   cam.lookAt(u-28*sin(q),y+3,v+28*cos(q));cam.updateMatrixWorld(true)
 },disposal(){
   disposeChunk(root)
   for(const mat of Object.values(kit)){mat.map?.dispose();mat.dispose()}
 }}
}
export function intercity(root,high,drive,mobile){
 const traffic=roadTraffic(root,high,drive,mobile)
 const scene=new T.Group(),visible=new Map(),bodies=new Map()
 root.add(scene)
 let kit,last,anchor
 function clear(keepCars=false){
   if(!keepCars)traffic.clear()
   for(const collider of bodies.values())if(collider.isValid())drive.world.removeCollider(collider,true)
   bodies.clear();last=null
 }
 function release(o){
   disposeChunk(o.root)
   for(const b of o.obstacles)if(bodies.has(b)){
     drive.world.removeCollider(bodies.get(b),true);bodies.delete(b)
   }
   visible.delete(o.key)
   last=null
 }
 function update(w){
   traffic.update(w)
   if(!w||w.y-(w.aglBase??0)>280){
     if(bodies.size)clear()
     return
   }
   if(anchor!==high.ref){clear(true);anchor=high.ref}
   if(last&&hypot(w.x-last.x,w.z-last.z)<22)return
   last={x:w.x,z:w.z}
   for(const [chunk,o] of visible)if(o.detail){
     const [x,z]=high.local(chunk)
     const sx=(anchor?.east??o.ref.east)/o.ref.east,sz=(anchor?.north??o.ref.north)/o.ref.north
     for(const b of o.obstacles){
       const u=x+b.x*sx,v=z+b.z*sz,live=bodies.get(b)
       if(abs(u-w.x)>143||abs(v-w.z)>143){
         if(live){drive.world.removeCollider(live,true);bodies.delete(b)}
       }else if(!live){
         const hd=-b.a*.5
         const col=R.ColliderDesc.cuboid(b.w/2,b.h/2,b.d/2)
          .setTranslation(u,chunk.y+b.y,v).setRotation({x:0,y:sin(hd),z:0,w:cos(hd)}).setFriction(.61)
         bodies.set(b,drive.world.createCollider(col))
       }
     }
   }
 }
 function render(w,weather){
   traffic.render(w,weather)
   scene.visible=!!w.highland
   if(!scene.visible){if(visible.size)for(const o of visible.values())release(o);return}
   const p=high.pos(w),low=w.y-w.aglBase<800
   const far=low?(mobile?4350:7700):(mobile?10000:15600)
   const near=low?(mobile?1660:2400):0,seen=new Set(),tasks=[]
   forNearby(p,far,b=>{
     const [x,z]=high.local(b),range=hypot(w.x-x,w.z-z)
     if(range>far)return
     seen.add(b)
     const item=visible.get(b),detail=near>0&&range<near+(item?.detail?540:0)
     if(!item||item.detail!==detail)tasks.push({b,range,detail})
   })
   for(const [k,v] of visible)if(!seen.has(k))release(v)
   if(tasks.length){
     kit??=materials()
     tasks.sort((a,b)=>a.range-b.range)
     const until=performance.now()+(mobile?2.5:4)
     for(const {b,range,detail} of tasks){
       if(range>1080&&performance.now()>until)break
       if(visible.has(b))release(visible.get(b))
       const o=build(b,kit,high,detail)
       o.key=b;scene.add(o.root);visible.set(b,o)
       last=null
     }
   }
   for(const [k,o] of visible){
     const [x,z]=high.local(k)
     o.root.position.set(x,k.y,z)
     o.root.scale.x=(high.ref?.east??o.ref.east)/o.ref.east
     o.root.scale.z=(high.ref?.north??o.ref.north)/o.ref.north
   }
 }
 return {render,update,clear}
}
