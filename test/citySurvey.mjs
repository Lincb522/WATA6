import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {MeshLambertMaterial} from 'three'
import {cities} from '../src/world/continent.js'
import {surveyed,geoMarks} from '../src/world/citySurvey.js'
import {landmarkVisit} from '../src/world/landmarkTour.js'
import {geographicLandmark} from '../src/world/metropolis.js'
import {coordinates} from '../src/world/geoid.js'

const file=name=>readFile(new URL('../plateau-data/cities/'+name,import.meta.url))
const sites=cities.filter(surveyed),stats={cities:sites.length,roads:0,footprints:0,landmarks:0}
assert.equal(sites.length,14)
const snapshots=JSON.parse(await file('landmarks.txt'))
const credits=String(await file('credits.html'))
const glass=new MeshLambertMaterial()
for(const site of sites){
 const {id,lon,lat}=site
 assert(credits.includes(id+'.json')&&credits.includes(id+'.webp'))
 const data=JSON.parse(await file(id+'.json'))
 assert.deepEqual(data.center,[lon,lat])
 assert(data.source.includes('ODbL'))
 assert(data.roads.length>500&&data.buildings.length>200)
 assert(data.roads.every(a=>a.length>=5&&a.length%2===1&&a.every(Number.isFinite)))
 assert(data.buildings.every(a=>a.length>=7&&a.length%2===1&&a.every(Number.isFinite)))
 stats.roads+=data.roads.length
 stats.footprints+=data.buildings.length
 assert.equal((await file(id+'.webp')).subarray(8,12).toString(),'WEBP')
 const pins=geoMarks(site)
 assert(pins.length>0)
 for(const m of pins){
   const at=coordinates(site.ref,m.x,m.z)
   assert(Math.abs(at.lon-m.lon)<1e-6&&Math.abs(at.lat-m.lat)<1e-6)
   assert.deepEqual(snapshots[id][m.idx],[m.name,m.lon,m.lat,m.h])
   const air=landmarkVisit(site,m.idx,true).landmark
   assert.equal(air.x,m.x);assert.equal(air.z,m.z)
   const obstacles=[]
   const obj=geographicLandmark(m,glass,obstacles)
   assert(obj.children.length>0)
   for(const child of obj.children){
     assert(Number.isFinite(child.geometry.boundingSphere?.radius))
     child.geometry.dispose()
     if(child.material!==glass)child.material.dispose()
   }
   for(const o of obstacles)assert(o.w>0&&o.d>0&&o.h>0)
   stats.landmarks++
 }
}
glass.dispose()
console.log('PASS geographic city data, pin projections, detailed landmark geometry and hulls',stats)
