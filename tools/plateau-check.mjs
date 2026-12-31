import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {createAlpineCamp} from '../src/world/alpineCamp.js'
import {sampleDEM,origin,coordinates,regions,viewSite,foothold} from '../src/world/geoid.js'
import {decode,key,xAt,yAt,out,peaks} from './plateau-dem.mjs'
await R.init()
const ox=18000,oz=-18000,O=origin(86.865635,28.069708,ox,oz)
const tiles=new Map()
for(let z=6;z<=12;z++){
 const k=key(Math.floor(xAt(O.lon,z)),Math.floor(yAt(O.lat,z)),z)
 tiles.set(k,decode(await readFile(out+k+'.png')))
}
const ground=(x,z)=>{const pt=coordinates(O,x,z);return sampleDEM(tiles,pt.lon,pt.lat)}
const scene=new T.Scene(),world=new R.World({x:0,y:-9.8,z:0})
const camp=createAlpineCamp(scene,{world},ground)
const a=.992,u=Math.cos(a),v=Math.sin(a)
const at=(x,z)=>{const i=ox+x*u-z*v,j=oz+x*v+z*u;return {x:i,z:j,y:ground(i,j)+.97}}
const spot=(x,z)=>world.intersectionWithShape(at(x,z),{x:0,y:0,z:0,w:1},new R.Capsule(.523,.425))
const run=()=>camp.update(ox,oz,1,{wind:.5,night:.9})
let t=performance.now();run();console.log('Build ms',performance.now()-t)
world.step()
console.log(scene.children[0].children.map(o=>[o.name,o.geometry.index.count/3]),world.colliders.len())
for(const item of scene.children[0].children){
 for(const a of Object.values(item.geometry.attributes))assert(a.array.every(Number.isFinite))
}
for(let x=-3;x<=50;x+=.25){
 const truck=world.intersectionWithShape(at(x,0),{x:0,y:Math.sin(-a*.5),z:0,w:Math.cos(a*.5)},new R.Cuboid(2.65,1.06,1.22))
 assert(!truck,'path '+x)
}
for(const [x,z] of [[12.2,-6.16],[15.8,6.41],[26.4,-7.07],[33.1,7.84]]){
 const a=-Math.sign(z)*(x===12.2?.62:x===15.8?.61:x===26.4?.34:.47)
 const enter=(dx,dz)=>spot(x+Math.cos(a)*dx-Math.sin(a)*dz,z+Math.sin(a)*dx+Math.cos(a)*dz)
 for(let dz=-4;dz<.21;dz+=.12)
   assert(!enter(0,dz*Math.sign(z)), 'tent entrance at '+x+' dz '+dz)
 assert(enter(1.95,0),'tent wall at '+x)
 assert(enter(0,Math.sign(z)*2),'tent back at '+x)
 console.log('checked open door and perimeter',x,z)
}
const flags=scene.getObjectByName('Camp · wind flags').geometry.attributes.position
const old=flags.array.slice()
t=performance.now()
for(let i=0;i<100;i++)camp.update(ox,oz,i/60,{wind:.25})
console.log('Average update ms',(performance.now()-t)/100)
assert(old.some((v,i)=>v!==flags.array[i]))
camp.hide()
assert(!scene.children.length&&world.colliders.len()===0)
run();assert(scene.children.length)
camp.hide();world.free();console.log('PASS camp')

// Use runtime georeferencing and the shipped tiles, including the
// parent-level transition at tile boundaries, to check the flight starts.
const manifest=JSON.parse(await readFile(out+'manifest.json','utf8'))
const shipped=new Set(manifest.tiles)
for(const [id] of peaks){
 const target=regions.find(r=>r.id===id)
 assert(target,'Missing region '+id)
 const camera=viewSite(target)
 const p=origin(camera.lon,camera.lat),frame=new Map()
 const cos=Math.cos(camera.a),sin=Math.sin(camera.a)
 let clearance=Infinity
 for(let d=0;d<=target.distance;d+=20){
   const q=coordinates(p,d*cos,d*sin)
   for(let z=8;z<=12;z++){
     const k=key(Math.floor(xAt(q.lon,z)),Math.floor(yAt(q.lat,z)),z)
     assert(shipped.has(k),'Missing tile '+k)
     if(!frame.has(k))frame.set(k,decode(await readFile(out+k+'.png')))
   }
   const y=sampleDEM(frame,q.lon,q.lat)
   assert(Number.isFinite(y))
   if(d<=2000)clearance=Math.min(clearance,target.alt-y)
 }
 assert(clearance>400,id+' initial clearance '+clearance)
 const u=Math.floor(xAt(target.lon,12)),v=Math.floor(yAt(target.lat,12))
 for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
   const k=key(i,j,12)
   if(!frame.has(k))frame.set(k,decode(await readFile(out+k+'.png')))
 }
 const truck=foothold(target,(x,z)=>sampleDEM(frame,x,z))
 assert(truck&&truck.range<10000,id+' truck approach')
 console.log(id,'truck to summit',truck.range,'m')
 const y=sampleDEM(frame,target.lon,target.lat)
 assert(y>7400&&y<8900,id+' check summit DEM '+y)
 console.log(id,'clearance',Math.round(clearance),'m, summit sample',Math.round(y),'m')
}
console.log('PASS',peaks.length,'flight starts')
