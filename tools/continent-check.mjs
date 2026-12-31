// Offline geographical checks. Pair with "node tools/plateau-dem.mjs --verify"
// to validate the CRC, dimensions, physical ranges and inventory of all tiles.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {cities,continent,corridor,decode,key,out,xAt,yAt} from './plateau-dem.mjs'
import {sampleDEM} from '../src/world/geoid.js'

const manifest=JSON.parse(await readFile(out+'manifest.json','utf8'))
const tiles=new Set(manifest.tiles)
assert.equal(tiles.size,manifest.tiles.length,'duplicate manifest entries')
assert.deepEqual(manifest.bounds,[67,18,136,54])
assert.deepEqual(manifest.corridor,corridor)
assert.deepEqual(manifest.cities,cities)
assert.equal(cities.length,14)
assert(corridor[0]<=86.8053&&corridor[1]<=24.955&&corridor[2]>=87.0453&&corridor[3]>=28.11)
const chart=await readFile(out+'continent.png')
assert.equal(chart.readUInt32BE(16),2760)
assert.equal(chart.readUInt32BE(20),1440)
const cache=new Map()
async function load(tile){
  assert(tiles.has(tile),'missing manifest tile '+tile)
  if(!cache.has(tile))cache.set(tile,decode(await readFile(out+tile+'.png')))
  return cache.get(tile)
}
const count=[]
for(let z=6;z<=12;z++){
  const base=z<=8,[w,s,e,n]=base?continent:corridor
  const x0=Math.floor(xAt(w,z)),y0=Math.floor(yAt(n,z))
  const x1=Math.floor(xAt(e,z)),y1=Math.floor(yAt(s,z))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const k=key(x,y,z)
    assert(tiles.has(k),'missing '+k)
    if(z===12)await load(k)
  }
  const rect=(x1-x0+1)*(y1-y0+1)
  const all=manifest.tiles.filter(k=>k.startsWith(z+'/')).length
  if(base)assert.equal(rect,all)
  count.push({z,all,continent:base?rect:0,corridor:base?0:rect})
}
console.table(count)
// Inspect every z12 grid centre within the flight corridor and sample
// the in-game interpolation independently on five cross-track lines.
let low=Infinity,high=-Infinity,n=0,missing=0,zero=0
const left=xAt(corridor[0],12)*256,right=xAt(corridor[2],12)*256
const top=yAt(corridor[3],12)*256,bottom=yAt(corridor[1],12)*256
for(const [k,grid] of cache){
  const [,x,y]=k.split('/').map(Number)
  for(let j=0;j<grid.length;j++){
    const u=x*256+(j%256)+.5,v=y*256+Math.floor(j/256)+.5
    if(u<left||u>right||v<top||v>bottom)continue
    const m=grid[j]
    n++
    if(!Number.isFinite(m)||m<0||m>8900)missing++
    if(m===0)zero++
    low=Math.min(low,m);high=Math.max(high,m)
  }
}
console.log('Flight strip z12', {n,missing,zero,low,high})
assert.equal(missing,0)
let readings=0
for(let i=0;i<=1800;i++)for(const delta of [-.125,-.06,0,.06,.125]){
  const lon=86.9253+delta,lat=24.955+(28.11-24.955)*i/1800
  const h=sampleDEM(cache,lon,lat,12)
  assert(Number.isFinite(h)&&h>=0&&h<8900,'bad reading at '+lon+', '+lat)
  readings++
}
console.log('Valid flight samples',readings)
const heights=[]
for(const [name,lon,lat] of [...cities,['海风新城',86.939,25.066],
     ...[24.955,25,25.35,25.55,25.88,26.18,26.47,26.84,27.1].map(lat=>['航线',86.9253,lat])]){
  for(const z of [9,10]){
    const x=Math.floor(xAt(lon,z)),y=Math.floor(yAt(lat,z))
    const r=cities.some(s=>s[0]===name)?1:0
    for(let i=x-r;i<=x+r;i++)for(let j=y-r;j<=y+r;j++)await load(key(i,j,z))
  }
  const h=sampleDEM(cache,lon,lat,10)
  assert(Number.isFinite(h)&&h>=-10&&h<5000,name+' elevation '+h)
  heights.push({name,lon,lat,z10:h.toFixed(3)})
}
console.table(heights)
