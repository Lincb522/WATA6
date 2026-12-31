// Exercise the actual gameplay ramp at many different points in a stroke.
// Positions are measured in world metres with player translation removed.
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createFrog,bodyPoint} from '../src/frog.js'
import {footMotor,footContact} from '../src/world/footMotor.js'
import {sampleSwim,swimHand,swimFoot} from '../src/swimStroke.js'
import {floating} from '../src/world/swim.js'
const period=2*Math.PI,dt=1/60
const hero=new Group(),actor=createFrog(hero),rig=actor.rig
const pose=sprint=>({x:0,y:-10-floating,z:0,a:0,foot:true,swimming:true,
 swimDepth:floating,seaY:-10,pace:1,stride:0,crouch:0,ads:0,weapon:-1,holstered:true,
 aqua:{dip:0,effort:0},swimEffort:1,vx:sprint?2.71:1.55,vy:0,vz:0,
 floor:-48,swimFast:sprint,sprint})
let time=0,worst=0,closest=1
function draw(w){
 w.time=time+=dt
 actor(time,0,0,0,0,3,-1,{},{id:'chopper',course:{world:w,dt,id:'chopper'}})
 hero.updateMatrixWorld(true)
}
for(const female of [false,true]){
 actor.setFemale(female)
 const [mx,my]=bodyPoint(10.97,0,.003,female)
 for(const sprint of [0,1]){
   const w=pose(sprint)
   let wet=0,dry=0
   for(let i=0;i<120;i++){
     w.swimPhase=i/120*period
     draw(w)
     const h=new Vector3(mx-.069,my-2.214,0).applyMatrix4(actor.head.matrixWorld).y-floating
     if(h<-.06)wet++
     if(h>.04)dry++
     const a=sampleSwim(w)
     for(const side of [-1,1]){
       const wrist=swimHand(a,side),foot=swimFoot(a,side)
       assert(side*wrist.z>.13&&side*foot.z>.10)
     }
   }
   assert(dry>10&&wet>22,'inhalation and face immersion')
   for(let j=0;j<48;j++){
     const m=pose(sprint)
     m.swimPhase=period*j/48
     const last=[null,null]
     for(let i=0;i<40;i++){
       m.sprint+=((i<=3?sprint:1-sprint)-m.sprint)*(1-Math.exp(-9.5*dt))
       const move=footMotor(m,dt,1,0,false)
       m.x+=move.dx;m.z+=move.dz
       footContact(m,dt,move.dx,move.dz,()=>-48)
       draw(m)
       for(const [k,arm] of rig.arms.entries()){
         const [shoulder,elbow,wrist]=arm.joints.map(o=>o.getWorldPosition(new Vector3()))
         const length=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist)
         assert(length>.63&&length<.72)
         closest=Math.min(closest,shoulder.distanceTo(wrist))
         if(last[k])worst=Math.max(worst,last[k].distanceTo(elbow))
         last[k]=elbow
       }
     }
   }
 }
}
assert(worst<.133&&closest>.156,'no elbow flip or wrist crossing through shoulder')
console.log('PASS 192 stroke transfers and breath cycles',{worst,closest})
