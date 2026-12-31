import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {catalog,catalogueStop} from '../src/world/worldDestinations.js'
import {cities,cityStart,groundUse,siteAt,pointHeight,cityStrip} from '../src/world/continent.js'
import {inSurvey,home,origin,offset,plateauRoute,mercator} from '../src/world/geoid.js'
import {manifest,fleet} from '../src/routes.js'
import {out,decode} from '../tools/plateau-dem.mjs'
import {cityPath,snapStreet} from '../src/world/streetAtlas.js'
const inventory=JSON.parse(await readFile(out+'manifest.json'))
const keys=new Set(inventory.tiles)
const [west,south,east,north]=inventory.bounds
const area=6371.0088**2*(east-west)*Math.PI/180*(Math.sin(north*Math.PI/180)-Math.sin(south*Math.PI/180))
assert(area>9600000)
assert.equal(catalog.length,21)
assert.equal(new Set(catalog.map(s=>s.id)).size,catalog.length)
for(const id of ['bike',...manifest.map(row=>row[0])]){
 const region=fleet[id].region
 for(let part=0;part<(id==='bike'?1:4);part++){
   const site=catalogueStop(id,region,part)
   assert.equal(site.craft,id)
   assert.equal(site.part,part)
   if(!site.space)assert(inSurvey(site.lon,site.lat))
 }
}
const cache=new Map()
for(const c of cities){
 const ref=origin(c.lon,c.lat,18000,-18000)
 const high={local:s=>offset(ref,s.lon,s.lat),pos:w=>({lon:ref.lon+(w.x-ref.x)/ref.east,lat:ref.lat-(w.z-ref.z)/ref.north})}
 for(const mode of ['runway','drive','air']){
   const pt=cityStart(c,mode)
   const [x,z]=high.local(pt)
   const [u,v]=mercator(pt.lon,pt.lat,8)
   const key='8/'+Math.floor(u)+'/'+Math.floor(v)
   assert(keys.has(key))
   if(!cache.has(key))cache.set(key,decode(await readFile(out+key+'.png')))
   assert(Number.isFinite(pointHeight(cache,pt.lon,pt.lat)))
   if(mode==='air')continue
   assert.equal(siteAt(high,x,z).site.id,c.id)
   assert.equal(pointHeight(cache,pt.lon,pt.lat),c.level)
   assert.equal(groundUse(high,x,z),mode==='runway'?2:1)
 }
}
const route=plateauRoute(),w={x:0,z:0,a:0}
let shifts=0
for(const [lon,lat] of [[home.lon,21],[114,22.5],[126,45],[87,43],[home.lon,home.lat]]){
 let arrived=false
 for(let j=0;j<29000;j++){
   const [x,z]=offset(route.ref,lon,lat),gap=Math.hypot(x-w.x,z-w.z)
   if(gap<1){arrived=true;break}
   const t=Math.min(1,600/gap)
   w.x+=(x-w.x)*t;w.z+=(z-w.z)*t
   const a=route.coords(w)
   if(route.update(w))shifts++
   const b=route.coords(w)
   assert(inSurvey(b.lon,b.lat))
   assert(Math.hypot(...offset(origin(a.lon,a.lat),b.lon,b.lat))<.03)
 }
 assert(arrived)
}
assert(!w.highland&&shifts>1500)
const path=cityPath({x:-315,z:4},snapStreet(0,cityStrip))
assert.deepEqual(path.at(-1),[0,-1740])
console.log('PASS',cities.length,'city anchors,',catalog.length,'ports,',manifest.length+1,'vehicle entries,',shifts,'origin shifts,',Math.round(area),'km² survey envelope including water and neighbouring regions')
