import {strict as assert} from 'node:assert'
import * as T from 'three'
import {civilProfile,civilKey} from '../src/civilCabProfile.js'
import {civilReadout} from '../src/civilCabDisplay.js'
import {models} from '../src/world/airlinePlan.js'
import {departure,travelFrame} from '../src/routes.js'
import {flightControls} from '../src/airControl.js'
import {helm} from '../src/helm.js'
import {buildCivil} from '../src/airliner.js'
globalThis.innerHeight=810
const fake=new Proxy({},{get:(o,k)=>o[k]??(()=>fake)})
globalThis.document={createElement:()=>({getContext:()=>fake}),createElementNS:()=>({addEventListener(){},removeEventListener(){}})}
const scene=new T.Scene(),hero=new T.Group(),camera=new T.PerspectiveCamera(72,16/9,.045,9600),bridge=helm(scene,camera)
const decks=new Set(),screenMap=new Set()
bridge.limit(2)
bridge.root.visible=true
for(const m of models){
 const p=civilProfile(m.code)
 const a=buildCivil(m),d=Object.assign(departure('airliner'),{aircraft:m,t:1,throttle:.6,world:{x:1,y:3048,z:1,a:0},speed:120,vertical:1})
 const foil=flightControls(d)
 foil.spool=.6
 const s={unit:1,light:true,mode:0}
 const key=civilKey(m)
 decks.add(key)
 bridge.begin(hero,a.seat,d,s,.1,0,0)
 scene.updateMatrixWorld(true)
 const group=bridge.peek(key)
 assert(group?.visible,m.code)
 assert.equal(group.userData.family,p.family)
 assert.equal(group.userData.code,m.code)
 assert.equal(group.userData.control,p.control)
 assert.equal(group.userData.engines,m.engines)
 const screen=group.getObjectByName('Navigation')
 if(p.layout!=='round')assert(screen,m.code)
 for(const side of ['Left','Right']){
   const hand=group.getObjectByName(side+' grasp')
   const v=hand.getWorldPosition(new T.Vector3()).project(camera)
   assert(v.toArray().every(Number.isFinite)&&Math.max(Math.abs(v.x),Math.abs(v.y))<=1.001,m.code+' '+side+' '+v.toArray())
 }
 group.traverse(o=>{if(o.userData.face)screenMap.add(o.material.map)})
 const t=civilReadout(d,s,p)
 assert.equal(t.speed,233)
 assert.equal(t.heading,90)
 assert.equal(t.altitude,10000)
 assert.equal(t.engines,m.engines)
 assert.equal(t.vs,200)
 assert.equal(t.power,.6)
 assert.equal(group.userData.telemetry.code,m.code)
 assert.equal(group.userData.telemetry.speed,233)
 d.speed=195;s.unit=0
 bridge.begin(hero,a.seat,d,s,.1,0,0)
 assert.equal(group.userData.telemetry.speed,702)
 if(m.code==='C919'){
   d.civilLeg={destination:{name:'TEST'},remaining:18520,flown:1852,progress:1/11}
   d.civilBearing=137
   const course=travelFrame(d,16/9,{wind:.3,rain:0,night:0,wet:0},a).course
   const read=civilReadout(course,s,p)
   assert.equal(read.bearing,137)
   assert.equal(read.remain,10)
   assert.equal(read.vr,Math.round(foil.rotation*3.6))
   assert.equal(read.power,.6)
   for(const [label,key] of [['PFD','unit'],['Navigation','mode'],['FLAP control','airDevice'],['BRAKE control','airBrake'],['HOLD control','airHold'],['Gear selector','airGear'],['Flight stick','stick'],['Throttle quadrant','power']]){
     const o=group.getObjectByName(label)
     assert(o,label)
     const pos=o.localToWorld(new T.Vector3(0,label==='Throttle quadrant'?.134:0,0)).project(camera)
     const action=bridge.hit((1+pos.x)*.5,(1-pos.y)*.5)
     assert.equal(action?.key,key,label)
   }
 }
}
assert.equal(screenMap.size,1)
assert.equal(civilProfile('C919').layout,'wide5')
assert.equal(civilProfile('B38M').layout,'wide4')
assert.equal(civilProfile('A320').control,'side')
assert.equal(civilProfile('B738').control,'yoke')
assert.equal(civilProfile('A388').engines,4)
assert.notEqual(civilKey(models[1]),'airliner')
console.log('PASS',models.length,'aircraft',decks.size,'decks',bridge.stats())
