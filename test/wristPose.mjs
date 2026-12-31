// Compare the rendered skin at the sleeve with the moving finger bones.
// A mathematically exact prop socket can still conceal a folded palm.
import assert from 'node:assert/strict'
import {Group,Vector3,Quaternion} from 'three'
import {createFrog} from '../src/frog.js'
import {manifest} from '../src/routes.js'
import {cockpit} from '../src/roadCustom.js'
import {residentSkeleton,poseResident} from '../src/world/crowd.js'
import {createResidentRig} from '../src/world/residentRig.js'

const root=new Group(),actor=createFrog(root),stats={}
const point=new Vector3(),heel=new Vector3(),back=new Vector3()
const along=new Vector3(),ahead=new Vector3(),other=new Vector3()
const degrees=180/Math.PI
function ring(mesh,index,result){
 const attr=mesh.geometry.attributes.position
 result.setScalar(0)
 for(let i=index*24;i<(index+1)*24;i++)result.add(point.fromBufferAttribute(attr,i))
 return result.divideScalar(24).applyMatrix4(mesh.matrixWorld)
}
function sample(name,arm,side,limit){
 const suffix=side>0?'.R':'.L'
 let mesh
 arm.pad.traverseVisible(o=>{if(o.isMesh)mesh=o})
 ring(arm.web,40,heel);ring(arm.web,32,back)
 assert(heel.distanceTo(point.copy(mesh.userData.heel).applyMatrix4(mesh.matrixWorld))<.00001)
 const mode=arm.hand.userData.mode
 const open=['rest','salute','swim','sign'].includes(mode)
 mesh.getObjectByName('Middle.'+(open?'Pad':'01')+suffix).getWorldPosition(ahead)
 if(mode==='sign')ahead.lerp(mesh.getObjectByName('Index.Pad'+suffix).getWorldPosition(other),.5)
 const angle=along.subVectors(heel,back).angleTo(ahead.sub(heel))*degrees
 const stat=stats[name]??={samples:0,peak:0}
 stat.samples++;stat.peak=Math.max(stat.peak,angle)
 assert(angle<limit,[name,mode,angle,limit].join(' '))
 return mesh
}
let t=0,triggerGap=0
for(const female of [false,true]){
 actor.setFemale(female)
 for(const mode of ['salute','wave','sign','tread','breast','crawl','transfer','dive','walk','rest',
   'bike','chopper','roadster','rally','plane','bat','trigger','pump']){
   const ride=['bike','chopper','roadster','rally','plane'].includes(mode)
   const swim=['tread','breast','crawl','transfer','dive'].includes(mode)
   const gesture=['salute','wave'].includes(mode)
   const weapon=['bat','trigger','pump'].indexOf(mode)
   const prev=[null,null]
   t+=1
   for(let i=0;i<=82;i++){
     const u=i/82,phi=u*2*Math.PI,weight=.5-.5*Math.cos(phi)
     const move=mode==='walk'?1.38:0
     const w={foot:true,x:move*u,y:0,z:0,a:0,moveVX:move,moveVZ:0,stride:phi,weapon,time:t+=1/60,
       ads:weight,swing:mode==='bat'?weight:0,swimming:swim,swimPhase:phi,
       swimEffort:mode==='tread'?0:1,swimFast:mode==='crawl'?1:mode==='transfer'?weight:0,
       swimPitch:mode==='dive'?Math.sin(phi)*1.07:0,aqua:{dip:+(mode==='dive')}}
     actor(t,phi,0,0,0,move,-1,{},{id:ride?mode:'chopper',seat:[0,0,0,1],
       course:{world:ride?{}:w,steer:Math.cos(phi)},hello:mode==='sign'?.62:-1})
     if(gesture){
       actor.rig.atlas.rotation.z+=.075*Math.cos(phi)
       for(const s of [-1,1])actor.gesture(mode,weight,Math.sin(2*phi),s)
     }
     root.updateMatrixWorld(true)
     for(const [n,arm] of actor.rig.arms.entries()){
       const side=n?1:-1
       const mesh=sample(mode,arm,side,ride||weapon>=0?26:12)
       if(weapon>0&&side>0){
         const tool=actor.root.getObjectByName('Handheld')
         const tip=mesh.getObjectByName('Index.Pad.R').getWorldPosition(point)
         const socket=other.set(weapon===1?.083:.09,weapon===1?.047:.041,0).applyMatrix4(tool.matrixWorld)
         triggerGap=Math.max(triggerGap,tip.distanceTo(socket))
       }
       const q=mesh.getWorldQuaternion(new Quaternion())
       if(prev[n]&&(gesture||swim)){
         const angle=prev[n].angleTo(q)*degrees
         assert(angle<(gesture?13:26),mode+' abrupt twist '+angle)
       }
       prev[n]=q
       if(i===41&&gesture){
         assert.equal(mesh.name,'Palm · salute')
         if(mode==='salute'){
           const actual=mesh.getObjectByName('Middle.Pad'+(n?'.R':'.L')).getWorldPosition(point)
           const temple=actor.head.localToWorld(other.set(.167,.129,.348*side))
           assert(actual.distanceTo(temple)<.008)
         }
       }
     }
   }
 }
}
// Use the actual exterior rider frames. The camera-only control grips have
// an independent fixture in wristLine.mjs.
for(const female of [false,true]){
 actor.setFemale(female)
 for(const [id,region] of manifest){
   for(const steer of [-1,0,1]){
     actor(t+=1/60,t,0,0,0,6,-1,{},{id,seat:cockpit[id]?.[1]||[.318,.739,-.031,.825],course:{region,steer}})
     root.updateMatrixWorld(true)
     for(const [n,arm] of actor.rig.arms.entries()){
       sample('seated',arm,n?1:-1,26)
       const socket=actor.root.worldToLocal(arm.pad.getWorldPosition(point))
       assert(socket.distanceTo(arm.target)<1e-6,id+' prop socket moved')
     }
   }
 }
}
// The open support hand remains visible until the police two-handed
// grip takes over. It must track the forearm, not the moving firearm.
const cop={id:7,x:0,y:0,z:0,s:1,a:.21,speed:0,faction:'police',yaw:new Quaternion(),
 goal:{x:8,y:0,z:2},phase:.2,look:0,seed:1,stun:0,recoil:0,pursuing:true,readyWeapon:false}
cop.parts=residentSkeleton(cop)
const rig=createResidentRig(cop),rot=new Quaternion()
for(let j=0;j<90;j++){
 cop.readyWeapon=j>5&&j<35
 poseResident(cop,j/60,1/60)
 rig.update(cop)
 if(cop.gripLift>.76)continue
 along.set(0,-1,0).applyQuaternion(cop.parts[4].q)
 ahead.set(0,-1,0).applyQuaternion(rig.bones[11].getWorldQuaternion(rot))
 assert(along.angleTo(ahead)*degrees<7)
}
console.table(stats)
console.log({triggerGap})
assert(triggerGap<.034,'index finger left the guard while aiming')
console.log('PASS sleeve, grip, gesture and resident support hand')
