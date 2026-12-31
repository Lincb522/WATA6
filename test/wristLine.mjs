// Inspect the deformed sleeves and actual finger joints in the delivered
// coordinate frames. A wrist can be welded cleanly and still bend backwards.
import assert from 'node:assert/strict'
import * as T from 'three'
import {viewHands} from '../src/world/viewHands.js'
import {cabin} from '../src/cabins.js'
import {returnCabin} from '../src/returnCabin.js'
import {fleet} from '../src/routes.js'

const point=new T.Vector3(),knuckle=new T.Vector3(),near=new T.Vector3(),far=new T.Vector3()
const slices=new WeakMap(),results={}
function center(mesh,level,half,out){
 const g=mesh.geometry,{position,uv}=g.attributes
 if(!slices.has(g))slices.set(g,new Map())
 const sets=slices.get(g)
 if(!sets.has(level)){
   const ids=[]
   for(let i=0;i<uv.count;i++)if(Math.abs(uv.getY(i)-level)<half)ids.push(i)
   assert(ids.length>=12)
   sets.set(level,ids)
 }
 const ids=sets.get(level)
 out.setScalar(0)
 for(const i of ids)out.add(point.fromBufferAttribute(position,i))
 out.divideScalar(ids.length).applyMatrix4(mesh.matrixWorld)
}
function measure(group,side,mesh,sleeve,caseName){
 const suffix=side==='Left'?'.L':'.R'
 mesh.getObjectByName('Middle.01'+suffix).getWorldPosition(knuckle)
 if(mesh===sleeve){
   // The contiguous close-view skin stretches only along its UV tail.
   center(mesh,.13,.068,near)
   center(mesh,.81,.068,far)
 }else{
   center(sleeve,1,.001,near)
   center(sleeve,.70,.001+1/72,far)
 }
 const angle=knuckle.sub(near).angleTo(near.sub(far))*180/Math.PI
 assert(Number.isFinite(angle)&&angle<(group==='cab'?14:21),[group,caseName,side,angle].join(' '))
 const stats=results[group]??={samples:0,worst:0}
 stats.samples++
 stats.worst=Math.max(stats.worst,angle)
}
const kit=viewHands(new T.Scene()),lens=new T.PerspectiveCamera(68,16/9,.02,150)
let t=1
function frame(group,state){
 t+=1/60
 kit.present({time:t,weapon:-1,...state},lens,{top:'zip'},true)
 for(const [i,side] of ['Right','Left'].entries()){
   const active=kit.rig.children[i+1].children.find(o=>o.visible)
   measure(group,side,active,active,JSON.stringify(state))
 }
}
for(let i=0;i<=48;i++){
 const p=i/48,phase=2*Math.PI*p
 frame('free',{stride:phase,viewSpeed:1,sprint:p,aim:p-.4,sideLean:Math.cos(phase)})
 frame('free',{collectAt:t-p*.49,aim:.54})
 for(const [swimEffort,swimFast,swimVertical] of [[0,0,0],[1,0,0],[1,1,0],[1,p,-1],[0,0,1]]){
   frame('swim',{swimming:true,swimPhase:phase,swimEffort,swimFast,swimVertical,swimPitch:swimVertical})
 }
 for(const armKey of ['bat','kukri','qiang','odachi'])frame('melee',{weapon:0,armKey,swing:p})
 for(const [weapon,armKey] of [[1,'pistol'],[2,'shotgun'],[2,'M4']]){
   frame('grip',{weapon,armKey,ads:p,recoil:Math.sin(p*Math.PI)})
   frame('grip',{weapon,armKey,reloadProgress:p,loading:Math.sin(p*Math.PI)})
   frame('grip',{weapon,armKey,draw:p,sprint:1-p,stride:phase})
 }
}
const models=['bike',...Object.keys(fleet),'civil/A320','civil/A388','civil/B77W','civil/E190','civil/DHC6','entry/rocket','entry/capsule']
for(const id of models){
 const rig=id.startsWith('entry/')?returnCabin(id.slice(6)):cabin(id)
 for(const steer of [-1,-.5,0,.5,1]){
   const power=(1+steer)*.5
   rig.update({t:3+steer,steer,throttle:power,climb:-steer,speed:4,brake:1-power,foil:{stick:-steer,power}},{light:true,unit:1},0,0,0)
   rig.group.updateMatrixWorld(true)
   for(const side of ['Left','Right']){
     const hand=rig.group.getObjectByName(side+' grasp').children[0]
     const arm=rig.group.getObjectByName(side+' forearm').children[0]
     measure('cab',side,hand,arm,id+' '+steer)
   }
 }
}
console.log('PASS · rendered forearm to middle knuckle, degrees',results)
