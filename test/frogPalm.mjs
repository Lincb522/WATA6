import assert from 'node:assert/strict'
import * as T from 'three'
import {createFrog} from '../src/frog.js'
import {roadFleet} from '../src/roadFleet.js'

const scene=new T.Group(),frog=createFrog(scene),car=roadFleet('roadster')
scene.add(car.group)
const point=new T.Vector3(),seen=new Set()
let checks=0,time=0

// Every pose should be a single connected skin without a separate thumb,
// loose fingertips, open tubes or any detached triangles.
function connected(g){
 if(seen.has(g))return
 seen.add(g)
 const n=g.attributes.position.count,neighbors=Array.from({length:n},()=>[])
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
 const edges=new Map()
 for(let i=0;i<g.index.count;i+=3){
   for(let j=0;j<3;j++){
     const a=g.index.getX(i+j),b=g.index.getX(i+(j+1)%3)
     const key=Math.min(a,b)*n+Math.max(a,b)
     edges.set(key,(edges.get(key)||0)+1)
     neighbors[a].push(b)
   }
 }
 assert.ok([...edges.values()].every(c=>c===2),'non-manifold skin')
 const surface=new Set([0])
 for(const i of surface)for(const j of neighbors[i])surface.add(j)
 assert.equal(surface.size,n)
}
function check(args){
 time+=1/60
 frog(time,0,0,0,0,0,-1,{},args)
 scene.updateMatrixWorld(true)
 for(const arm of frog.rig.arms){
    const palms=[]
    arm.pad.traverseVisible(o=>{if(o.isMesh)palms.push(o)})
    assert.equal(palms.length,1)
    const palm=palms[0]
    connected(palm.geometry)
    const heel=palm.localToWorld(palm.userData.heel.clone())
    // The full last ring must be inside the hand in every orientation.
    const {position,uv}=arm.web.geometry.attributes
    for(let i=position.count-1;i>=0&&uv.getY(i)===1;i--){
      point.fromBufferAttribute(position,i).applyMatrix4(arm.web.matrixWorld)
      assert.ok(point.distanceTo(heel)<.053*frog.root.scale.x)
      checks++
    }
 }
}
for(const steer of [-1,-.46,0,.58,1]){
 check({course:{steer}})
 car.update({steer})
 check({id:'roadster',seat:car.seat,course:{steer}})
 const wheel=car.group.children.find(o=>o.rotation.z===-.449).children[0]
 for(const [i,arm] of frog.rig.arms.entries()){
   const contact=wheel.localToWorld(new T.Vector3(0,0,i?.164:-.164))
   assert.ok(contact.distanceTo(arm.pad.getWorldPosition(point))<.001)
 }
}
for(const weapon of [-1,0,1,2]){
 for(const u of [0,.25,.5,1]){
   const world={foot:true,weapon,ads:1,pull:u,loading:Math.sin(u*Math.PI),reloadProgress:u}
   check({course:{world}})
   if(weapon>0)assert.equal(frog.rig.arms[1].hand.userData.trigger.morphTargetInfluences[0],u)
 }
 check({course:{world:{foot:true,weapon}},hello:.8})
}
assert.equal(seen.size,12)
console.log({skins:seen.size,wristChecks:checks})
