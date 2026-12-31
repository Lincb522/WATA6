import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {createTrial,lane,points,goal,stageY} from '../src/world/practiceGame.js'
import {createCombat} from '../src/world/combat.js'
import {armsCatalog} from '../src/world/armoryData.js'

const assertLabels=[]
const saved=new Map()
const store={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}
const game=createTrial(store)
for(let i=0;i<3;i++)for(const near of [true,false]){
 const plate=lane(i,near,0,0,1.2)
 assert.equal(points(plate,{y:stageY+plate.y,z:plate.z}),10)
 assert.equal(points(plate,{y:stageY+plate.y,z:plate.z+.345*plate.radius}),7)
 assert.equal(points(plate,{y:stageY+plate.y,z:plate.z+plate.radius*1.02}),0)
 assert.notEqual(lane(i,near,1,.5,1.2).z,plate.z)
}
game.reset(2,false)
game.step(14)
assert.equal(game.state.clock,45)
game.shot();assert.equal(game.hit(0,9).value,0)
assert.equal(game.hit(1,10),null)
for(let i=0;i<goal;i++){
 game.shot();assert.equal(game.hit(game.state.active,10).value,10+Math.min(i,5))
 game.step(.31)
}
assert(game.state.done)
assert.equal(game.state.score,135)
assert.equal(game.state.shots,11)
assert.equal(game.state.tens,10)
assert.equal(game.state.top,10)
assert.equal(game.reset(2,false).best,135)
assert.equal(game.reset(2,true).best,0)
game.shot();game.step(45)
assert(game.state.done)
game.reset(0,true)
game.shot();game.step(90)
assert(!game.state.done)

const elements=new Map()
function el(id){
 if(!elements.has(id))elements.set(id,{dataset:{},classList:{add(){},remove(){}},
   querySelector:key=>el(id+key),querySelectorAll:()=>[],setAttribute(){}})
 return elements.get(id)
}
globalThis.document={getElementById:el}
globalThis.localStorage={getItem:()=>null,setItem(){throw Error('touched world inventory')}}
await R.init()
const world=new R.World({x:0,y:-9.81,z:0})
const walker=world.createCollider(R.ColliderDesc.capsule(.523,.424).setTranslation(0,stageY+.974,0))
const c=world.createCollider(R.ColliderDesc.cylinder(.05,.61).setRotation({x:0,y:0,z:-Math.SQRT1_2,w:Math.SQRT1_2}))
const lens=new T.PerspectiveCamera(68,1.67,.03,140)
const w={foot:true,x:0,y:stageY,z:0,a:0,aim:0,firstPerson:true,ads:1,practice:{shot:game.shot}}
const crowd={targets:()=>[],panic(){},law:{report(){}}}
let p
const combat=createCombat(new T.Group(),{world,walker},crowd,{owns:()=>true,damage(collider,hit){
 assert.equal(collider.handle,c.handle)
 const score=game.hit(1,points(p,hit))
 if(score)assertLabels.push(score.label)
 return {material:'钢',label:score?.label}
}}, {sound:()=>null,isolated:true,legacyLoadout:true},lens)
for(const arm of armsCatalog){
 const near=arm.slot===0
 game.reset(0,near)
 p=lane(1,near,0,0,arm.range)
 c.setTranslation({x:p.x,y:stageY+p.y,z:0});c.setRadius(p.radius);world.step()
 lens.position.set(.05,stageY+1.635,0);lens.lookAt(p.x,stageY+p.y,0);lens.updateMatrixWorld()
 combat.clear();assert.equal(combat.equip(arm.key,w),undefined)
 combat.tick(w,0)
 assert.equal(w.weapon,arm.slot)
 assert(combat.attack(w,lens),arm.name)
 for(let i=0;i<40;i++)combat.tick(w,1/60)
 assert.equal(game.state.shots,1,arm.name)
 assert.equal(game.state.hits,1,arm.name)
}
assert.equal(assertLabels.length,armsCatalog.length)
world.free()
console.log('PASS',assertLabels.length,'practice weapons hit a Rapier target, no law events, challenge, reset and records')
