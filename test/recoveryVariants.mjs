import assert from 'node:assert/strict'
import {Scene,Group} from 'three'
import {airFleet} from '../src/airFleet.js'
import {recoveryPractice,missionTick,finishRecovery,settledHeight} from '../src/orbitalFlight.js'
import {reentryFrame} from '../src/reentry.js'
import {missions} from '../src/recoveryScript.js'
import {profiles,suspension} from '../src/returnSignature.js'
import {chutes} from '../src/chutes.js'
import {recoveryFilm} from '../src/recoveryFilm.js'
const scene=new Scene(),hero=new Group(),film=recoveryFilm(scene),update=chutes(scene)
const neutral=new Set(),names=new Set(),directions=new Set()
const count=name=>{
 let n=0
 scene.traverseVisible(o=>{if(o.name===name)n++})
 return n
}
for(const [id,m] of Object.entries(missions)){
 const d={id,region:'orbit',t:0,zoom:1,view:0}
 for(const tick of recoveryPractice(d,true)){}
 const s=d.returnFlight,craft=airFleet(id)
 const frame=()=>reentryFrame(d,{x:0,y:0,z:0,pitch:0,lean:0,yaw:0,fov:42,cam:[12,4,10],at:[0,0,0],roll:0,course:{...d}},craft)
 assert.ok(s.height>0&&s.entered&&s.contactAge<0,id)
 assert.ok(profiles[id]&&m.cuts.every((n,i,a)=>i===0||n>a[i-1]))
 assert.equal(m.sound.length,m.cuts.length)
 assert.equal(m.radio.length,m.cuts.length-1)
 const f=frame()
 directions.add(f.cam.map(k=>k.toFixed(2)).join())
 hero.position.set(f.x,f.y,f.z)
 hero.rotation.set(f.lean,f.yaw,f.pitch,'YXZ')
 update(d,hero)
 assert.equal(count('Main parachute'),suspension[id]?.[0]||0,id)
 assert.equal(count('Shuttle drag canopy'),0)
 const stage=film.prepare(id)
 assert.ok(!stage.visible)
 let maxDrag=0
 for(let i=0;i<3200&&s.phase!=='landed';i++){
   missionTick(d,.041,neutral)
   if((s.dragChute||0)>maxDrag){
     maxDrag=s.dragChute;update(d,hero);assert.equal(count('Shuttle drag canopy'),1)
   }
 }
 assert.equal(s.phase,'landed',id)
 if(id==='shuttle')assert.ok(maxDrag>.99&&s.chuteReleased>0&&s.dragChute===0)
 const atRest=frame()
 film(atRest.course,hero,craft)
 assert.ok(stage.visible)
 finishRecovery(d)
 assert.equal(s.filmTime,24,id)
 const end=frame()
 assert.ok(Math.abs(end.y-settledHeight(id))<.017,id)
 hero.position.set(end.x,end.y,end.z)
 craft.update(end.course);update(end.course,hero);film(end.course,hero,craft)
 assert.ok(stage.getObjectByName('Flight crew · EVA').visible)
 assert.equal(count('Main parachute'),0)
 assert.equal(count('Shuttle drag canopy'),0)
 const target='Recovery set · '+m.transfer
 names.add(target)
 assert.equal(count(target),1)
 const next=Object.keys(missions).find(k=>k!==id)
 film.prepare(next)
 assert.equal(count(target),1)
 assert.equal(count('Recovery set · '+missions[next].transfer),0)
 film(null,hero,craft)
}
assert.equal(names.size,9)
assert.equal(directions.size,9)
const trees=new Set()
film.evict(new Set(),trees)
assert.equal(trees.size,1)
console.log('PASS 9 short finals, parachute groups, braking, landing, preloading, skip and eviction')
