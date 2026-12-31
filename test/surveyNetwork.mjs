import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {cities,cityStart,groundUse} from '../src/world/continent.js'
import {offset,coordinates} from '../src/world/geoid.js'
import {geoMarks,surveyed,snapSurveySpawn} from '../src/world/citySurvey.js'
import {surveyRoads} from '../src/world/surveyRoads.js'
import {landmarkVisit} from '../src/world/landmarkTour.js'
import {surveyTraffic} from '../src/world/surveyTraffic.js'
import {surveyVolume} from '../src/world/surveyVolume.js'
import * as T from 'three'
const stats={visits:0,geographic:0,footprints:0,triangles:0,paths:0}
for(const site of cities.filter(surveyed)){
 const data=JSON.parse(read(new URL('../plateau-data/cities/'+site.id+'.json',import.meta.url)))
 const network=surveyRoads(data)
 const marks=geoMarks(site)
 const starts=[cityStart(site,null),...marks.map((_,idx)=>landmarkVisit(site,idx,false))]
 const traffic=surveyTraffic(data,site.variant,true,()=>0)
 const group=new T.Group(),material=new T.MeshBasicMaterial()
 const ctx={group,site,marks,material,obstacles:[]}
 const volume=surveyVolume(ctx,network,true,()=>site.level)
 for(const a of starts){
   const p=snapSurveySpawn(a,data)
   const [x,z]=offset(site.ref,p.lon,p.lat)
   assert(network.onRoad(x,z),site.name+' missing street')
   assert(!network.contains(x,z,1.45),site.name+' building overlap')
   assert.equal(network.nearest(x,z,20).edge.k>=0,true)
   if(p.landmark){
     const m=coordinates(site.ref,x+p.landmark.dx,z+p.landmark.dz)
     assert(Math.abs(m.lon-p.landmark.lon)<1e-7&&Math.abs(m.lat-p.landmark.lat)<1e-7)
     stats.geographic++
   }
   volume(x,z,0)
   assert(group.userData.footprints>0)
   for(const o of ctx.obstacles){
     assert(o.vertices.every(Number.isFinite))
     assert(o.indices.every(n=>n<o.vertices.length/3))
     stats.triangles+=o.indices.length/3
   }
   const player={x,z,a:p.a,air:false,l:2,speed:0,b:1}
   for(let i=0;i<30;i++)traffic.step(.09,i*.09,player,false,()=>{})
   for(const actor of [...traffic.cars,...traffic.people]){
     assert([actor.x,actor.y,actor.z,actor.a,actor.speed].every(Number.isFinite))
   }
   const linked=[...network.nearby(x,z,70)].find(e=>e.length>20&&network.junction(e.x,e.z).length>1)
   if(linked){
     const q=network.junction(linked.x,linked.z).find(a=>a.e!==linked)
     if(q){
       const route=network.path((linked.x+linked.X)/2,(linked.z+linked.Z)/2,{x:(q.e.x+q.e.X)/2,z:(q.e.z+q.e.Z)/2})
       assert(route.length>1)
       stats.paths++
     }
   }
   stats.visits++
 }
 stats.footprints+=data.buildings.length
 group.traverse(o=>o.geometry?.dispose());material.dispose()
}
assert.equal(stats.visits,35)
assert.equal(stats.geographic,21)
assert(stats.paths>=25)
console.log('PASS street projection, mesh, collider geometry, traffic, connected roads and landmark coordinates',stats)
