import assert from 'node:assert/strict'
import {Group} from 'three'
import {armsCatalog,gunFor} from '../src/world/armoryData.js'
import {createWeaponModel} from '../src/world/equipment.js'
import {createLoadout} from '../src/world/loadout.js'
const storage=new Map()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}})
const kit=createLoadout({legacyLoadout:false}),model=createWeaponModel(new Group())
assert.equal(kit.carried[2],false)
const geometry=new Set()
for(const a of armsCatalog.slice(1)){
 const i=a.slot
 assert.equal(gunFor(i,a.key),a)
 assert.equal(kit.equip(a),undefined)
 assert.equal(kit.reserve[i]+kit.rounds[i],i===1?48:i===2?18:0)
 assert.ok(kit.rounds[i]<=a.clip)
 kit.changed(i);await Promise.resolve()
 const next=createLoadout()
 assert.equal(next.arms[i],a)
 assert.deepEqual(next.reserve,kit.reserve)
 assert.deepEqual(next.rounds,kit.rounds)
 model.update({weapon:i,armKey:a.key,reloadProgress:.42})
 assert.ok(model.muzzle.x>0&&model.support.toArray().every(Number.isFinite))
 const active=model.root.children.find(m=>m.visible&&m.name!=='Equipment · trigger'&&m.name!=='Equipment · flash')
 assert.ok(active?.geometry?.attributes?.position.count,a.key)
 assert(!geometry.has(active.geometry),a.key+' should have its own profile')
 geometry.add(active.geometry)
 if(a.form&&!a.design){
   const y=model.root.getObjectByName('Equipment · loader').position.y
   assert.ok(a.key==='P90'?y>.32:y<-.2)
 }
}
kit.carried[2]=false
assert.ok(kit.equip(armsCatalog[2]))
assert.equal(armsCatalog.length,174)
const training=createLoadout({isolated:true})
for(const a of armsCatalog){
 assert.equal(training.equip(a,true),undefined)
 assert.equal(training.rounds[a.slot],a.clip||0)
 for(const phase of [0,.42,.79,1]){
   model.update({weapon:a.slot,armKey:a.key,reloadProgress:phase,shotNumber:3,recoil:.39})
   model.root.updateMatrixWorld()
   model.root.traverseVisible(m=>{
     if(!m.isMesh)return
     assert(m.matrixWorld.elements.every(Number.isFinite),a.key)
     if(phase===0)for(const attr of Object.values(m.geometry.attributes))
       assert(attr.array.every(Number.isFinite),a.key)
   })
 }
}
console.log('PASS',armsCatalog.length,'weapon variants, transforms, training ammo, reload poses, save and magazine integrity')
