import assert from 'node:assert/strict'
import {origin,offset,coordinates,mercator,readGrid,decodeHeight,sampleDEM,plateauRoute,regions} from '../src/world/geoid.js'
for(const pt of regions){
 const ref=origin(pt.lon,pt.lat,20000,-20000)
 const p=coordinates(ref,22472,-24562)
 const [u,v]=offset(ref,p.lon,p.lat)
 assert(Math.abs(u-22472)<.01&&Math.abs(v+24562)<.01)
 const [x,y]=mercator(pt.lon,pt.lat,12)
 assert(x>2500&&x<3300&&y>1480&&y<1780)
}
assert.equal(decodeHeight(162,144,128),8848.5)
const grid=new Float32Array(65536)
for(let i=0;i<grid.length;i++)grid[i]=i%256+2*(i>>8)
assert.equal(readGrid(grid,4.25,5.5),15.25)
const [u,v]=mercator(86.925,27.988,8)
const key='8/'+Math.floor(u)+'/'+Math.floor(v)
const fields=new Map([[key,new Float32Array(65536).fill(6038)]])
assert.equal(sampleDEM(fields,86.925,27.988),6038)
// Matching tiles share a bilinear seam. Neither side may drop into
// the lower resolution parent when both neighbours are present.
const edge=new Map()
for(let a=2047;a<=2048;a++)for(let b=2047;b<=2048;b++){
 edge.set('12/'+a+'/'+b,new Float32Array(65536).fill(4800+32*(a-2047)+48*(b-2047)))
 edge.set('8/'+(a>>4)+'/'+(b>>4),new Float32Array(65536).fill(1550))
}
assert.equal(sampleDEM(edge,0,0),4840)
assert(Math.abs(sampleDEM(edge,-1e-9,0)-sampleDEM(edge,1e-9,0))<.001)
const loc=plateauRoute()
const w={x:0,z:-4200,a:-1.57,y:4300,course:-1.57}
loc.update(w)
let previous=loc.coords(w)
for(let i=0;i<2800;i++){
 w.z-=124
 const before=w.z
 loc.update(w)
 const next=loc.coords(w)
 assert(Math.abs((next.lat-previous.lat)*110800-124)<.27)
 assert.equal(w.a,-1.57)
 assert(Math.abs(w.z)<31000)
 previous=next
}
assert(w.highland&&previous.lat>28)
for(let i=0;i<2800;i++){w.z+=124;loc.update(w)}
assert(Math.abs(w.z+4200)<2)
assert(Math.abs(w.x)<.1)
console.log('PASS geodetic distances, highland origin shifts, DEM and return corridor')
