import * as T from 'three'
import {V,group,mesh,mat,mix,sin,cos,smooth} from '../model.js'
import {createFrog} from '../frog.js'
import {defaults} from '../frogCloset.js'
import {residentSkeleton,poseResident} from './crowd.js'
import {crowdArt} from './crowdArt.js'
import {patrolArt} from './pursuitCars.js'
import {halo,canvasMap,plaque} from './custodySets.js'

const PI=Math.PI
function officer(id){
 const a={id:2000+id*2,k:0,s:[1.03,1.071,1.019][id],yaw:new T.Quaternion(),faction:'police',
   down:false,phase:0,speed:0,stun:0,look:0,seed:id+6,x:0,y:0,z:0,a:0}
 a.parts=residentSkeleton(a)
 return a
}
// Match a two-bone officer gesture to the cuff, escort or desk prop. The
// wrist remains the same end effector used by the open-world character.
function reach(actor,index,point,amount){
 const {parts,s}=actor,up=parts[index],lo=parts[index+1],chest=parts[1]
 const start=up.socket.clone().multiplyScalar(s).applyQuaternion(chest.q).add(chest.p)
 const end=V(0,-.132*s,0).applyQuaternion(lo.q).add(lo.p).lerp(point,amount)
 const axis=end.clone().sub(start),r=Math.min(.608*s,Math.max(.074,axis.length()))
 axis.normalize()
 const pole=V(-.43,-1,index===3?-.66:.66).applyQuaternion(actor.yaw)
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 const u=(.32**2*s*s-.288**2*s*s+r*r)/2/r
 const elbow=start.clone().addScaledVector(axis,u).addScaledVector(pole,Math.sqrt(Math.max(0,.32**2*s*s-u*u)))
 const direction=V(0,-1,0)
 up.q.setFromUnitVectors(direction,elbow.clone().sub(start).normalize())
 lo.q.setFromUnitVectors(direction,end.clone().sub(elbow).normalize())
 up.p.copy(up.anchor).multiplyScalar(-s).applyQuaternion(up.q).add(start)
 lo.p.copy(lo.anchor).multiplyScalar(-s).applyQuaternion(lo.q).add(elbow)
}
function cuffs(parent){
 const rings=group(parent),steel=mat(0xd3e8ef,.21,.53,{emissive:0x26343f})
 for(const s of [-1,1]){
   const rim=mesh(rings,new T.TorusGeometry(.099,.019,9,32),steel,0,0,s*.177)
   rim.rotation.y=PI*.5
   mesh(rings,new T.BoxGeometry(.063,.068,.065),steel,0,-.01,s*.069)
 }
 for(let i=-1;i<=1;i++){
   const link=mesh(rings,new T.TorusGeometry(.026,.008,7,14),steel,0,-.02+.006*i*i,i*.032)
   link.rotation.y=PI*.5;link.rotation.z=i*.65
 }
 return rings
}
function bookingCard(parent){
 const plate=group(parent)
 mesh(plate,new T.BoxGeometry(.94,.347,.042),mat(0x0c1825,.46,.23))
 const map=canvasMap(960,336,()=>{})
 plaque(plate,map,0,0,.022,.93,.332)
 return {plate,update(stars,actor,vehicle){
   const g=map.image.getContext('2d'),w=960
   g.fillStyle='#122532';g.fillRect(0,0,w,336)
   g.lineWidth=5;g.strokeStyle='#ccd9cb';g.strokeRect(15,15,930,306)
   g.fillStyle='#c7e5df';g.font='bold 43px Arial';g.textAlign='center'
   g.fillText('O C E A N   B A Y     /     B O O K I N G',w/2,75)
   g.fillStyle='#fff4d8';g.font='900 126px monospace'
   let code=51
   for(const n of String(vehicle?.id||vehicle||''))code=(31*code+n.charCodeAt(0))%10000
   g.fillText('06–'+String(code).padStart(4,'0'),w/2,209)
   g.font='bold 48px monospace';g.fillStyle='#ffcb87'
   g.fillText((actor?'ROSE':'JET')+'   /   '+'★'.repeat(stars),w/2,285);map.needsUpdate=true
 }}
}
export function custodyCast(scene,map){
 const rider=group(scene),frog=createFrog(rider),cuff=cuffs(frog.root),card=bookingCard(rider)
 const art=crowdArt(scene,3),officers=[0,1,2].map(officer)
 const drawCar=patrolArt(scene),car={id:0,x:0,y:.018,z:-2,a:0,roll:0,pitch:0,spin:0,active:true}
 const lightbar=group(scene)
 const spots=[-1,1].map(side=>{
   const c=side<0?0xff134f:0x1978ff
   const light=new T.PointLight(c,17,7,1.7);light.position.set(-.08,1.914,side*.52)
   lightbar.add(light)
   const s=halo(lightbar,map,-.08,1.82,.53*side,2.05,c)
   s.material.depthTest=false
   return {light,s}
 })
 const contact=canvasMap(128,128,g=>{
   const d=g.createRadialGradient(64,64,0,64,64,64);d.addColorStop(0,'#07091cf4');d.addColorStop(1,'#06071000')
   g.fillStyle=d;g.fillRect(0,0,128,128)
 })
 const shade=mesh(rider,new T.PlaneGeometry(1.45,1.15).rotateX(-PI*.5),
   new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}),0,.018,0,false)
 function dress({actor,outfit,vehicle,stars=1}){
   const female=actor===true||actor==='rose'||!!actor?.female
   frog.setFemale(female);frog.setOutfit({...defaults,...outfit})
   card.update(Math.min(5,Math.max(1,stars|0)),female,vehicle)
 }
 function patrol(t,x,z,a,spin=0){
   car.active=true
   Object.assign(car,{x,z,a,spin})
   lightbar.visible=true;lightbar.position.set(x,0,z);lightbar.rotation.y=-a
   spots.forEach(({s,light},i)=>{
     const wave=(t*2.36+i*.5)%1
     const on=wave<.159||wave>.208&&wave<.369
     light.intensity=on?25:3.24;s.material.opacity=on?.78:.18
   })
   drawCar([car],t)
 }
 function cop(i,t,x,z,a,pace=0,phase=0,options={}){
   const b=officers[i]
   Object.assign(b,{x,z,a,phase:phase%1,speed:pace,look:options.look||0})
   poseResident(b,t,0)
   if(options.nod)b.parts[2].q.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),options.nod))
   if(options.left)reach(b,3,options.left,options.blend??1)
   if(options.right)reach(b,5,options.right,options.blend??1)
   art.submit(b,false)
 }
 function actor(t,x,z,a,{walk=0,phase=0,hands=0,bind=1,photo=0,look=0,nod=0}={}){
   rider.visible=true;rider.position.set(x,0,z);rider.rotation.y=-a
   const w={x,y:0,z,a,foot:true,weapon:-1,pace:walk*.32,stride:phase,time:t,moveVX:cos(a)*walk,moveVZ:sin(a)*walk}
   frog(t,phase,0,look,0,walk,-1,{wet:.04},{course:{world:w},watch:0})
   const {arms,atlas,gait}=frog.rig
   atlas.rotation.z+=nod
   frog.root.updateWorldMatrix(true,true)
   const bob=.007*sin(2.9*t)+.017*walk*cos(phase*2)
   const u=mix(mix(.25,.59,bind),.69,photo),h=mix(mix(1.17,1.255,bind),1.454,photo)+bob
   const out=mix(mix(.485,.177,bind),.476,photo)
   for(let i=0;i<2;i++){
     const s=i?1:-1
     arms[i](mix(u,.137,hands),mix(h,2.22+.024*s,hands),s*mix(out,.804,hands),mix(.021,1.64,hands),s*mix(.16,-.14,hands),-s*.32,gait)
   }
   cuff.position.set(u-.021,h-.003,0);cuff.visible=bind>.95&&photo<.05
   cuff.scale.setScalar(smooth(.95,1,bind))
   card.plate.visible=photo>.15
   card.plate.position.set(.59,(h-.237)*.855,0)
   card.plate.rotation.y=PI*.5
   shade.visible=true
 }
 return {dress,actor,cop,patrol,begin(){
   rider.visible=false;art.begin();lightbar.visible=false;drawCar([],0)
 },end:art.end}
}
