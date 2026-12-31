// A missing upper face on Manaslu drops the summit to ~5,729 m on SRTM.
// Reproject the two GLO-30 source blocks covering this face. The correction
// uses measured values only. A smooth outer ring rejoins adjacent tiles.
import {deflateSync,inflateSync,crc32} from 'node:zlib'
const lon=84.55973,lat=28.54998
const id='Copernicus_DSM_COG_10_N28_00_E084_00_DEM'
const url='https://copernicus-dem-30m.s3.amazonaws.com/'+id+'/'+id+'.tif'
const marker='WATA6 GLO-30 Manaslu 1'
const {floor,round,min,max,PI}=Math
const toLat=v=>Math.atan(Math.sinh(PI*(1-2*v)))*180/PI
const toLon=u=>u*360-180
const smooth=t=>t*t*(3-2*t)
const distance=(x,y)=>Math.hypot((x-lon)*97800,(y-lat)*110820)
const fadeIn=4400,fadeOut=7600
const limit=(v,a,b)=>max(a,min(b,v))
let loaded
export function repaired(png){return png.includes(marker)}
export function needsRepair(key){
  const [z,x,y]=key.split('/').map(Number)
  if(z<9)return false
  const n=2**z
  return distance(limit(lon,toLon(x/n),toLon((x+1)/n)),
    limit(lat,toLat((y+1)/n),toLat(y/n)))<fadeOut
}

async function range(start,count){
  const end=start+count-1
  const r=await fetch(url,{headers:{Range:'bytes='+start+'-'+end},signal:AbortSignal.timeout(30000)})
  if(r.status!==206||!r.headers.get('content-range')?.startsWith('bytes '+start+'-'+end+'/')){
    await r.body?.cancel()
    throw Error('Cannot get GLO-30 block '+r.status)
  }
  const b=Buffer.from(await r.arrayBuffer())
  if(b.length!==count)throw Error('Short GLO-30 block')
  return b
}
async function source(){
  // This is deliberately a narrow reader for one identified COG, not a
  // general TIFF decoder. Validate all assumptions before indexing pixels.
  const head=await range(0,4096),u16=i=>head.readUInt16LE(i),u32=i=>head.readUInt32LE(i)
  if(u32(0)!==0x002a4949)throw Error('Expected little-endian classic TIFF')
  const tags={},off=u32(4)
  for(let i=0;i<u16(off);i++){
    const p=off+2+i*12
    tags[u16(p)]=u16(p+2)===3&&u32(p+4)===1?u16(p+8):u32(p+8)
  }
  const w=tags[256],n=tags[322]
  if(w!==3600||tags[257]!==3600||tags[259]!==8||tags[317]!==3||
     tags[258]!==32||tags[339]!==3||n!==1024||tags[323]!==1024||
     head.readDoubleLE(tags[33922]+24)!==84||head.readDoubleLE(tags[33922]+32)!==29)
    throw Error('Unexpected GLO-30 layout')
  const mosaic=new Float32Array(n*n*2)
  for(const k of [5,6]){
    const start=u32(tags[324]+k*4),length=u32(tags[325]+k*4)
    const raw=inflateSync(await range(start,length),{maxOutputLength:4*n*n})
    if(raw.length!==4*n*n)throw Error('Unexpected GLO-30 block size')
    const f=Buffer.alloc(4)
    for(let y=0;y<n;y++){
      const row=y*n*4
      // TIFF predictor 3 uses horizontal byte deltas and MSB-first planes.
      for(let j=1;j<4*n;j++)raw[row+j]+=raw[row+j-1]
      for(let x=0;x<n;x++){
        for(let b=0;b<4;b++)f[b]=raw[row+b*n+x]
        mosaic[y*2*n+(k-5)*n+x]=f.readFloatBE(0)
      }
    }
  }
  // EPSG:4326, raster type PixelIsPoint. Sample at the grid post itself.
  function sample(lon,lat){
    const x=(lon-84)*w-n,y=(29-lat)*w-n
    if(x<0||x>=2*n-1||y<0||y>=n-1)throw Error('Block overrun')
    const i=floor(x),j=floor(y),p=j*2*n+i,dx=x-i,dy=y-j
    const h=(mosaic[p]*(1-dx)+mosaic[p+1]*dx)*(1-dy)+
      (mosaic[p+2*n]*(1-dx)+mosaic[p+2*n+1]*dx)*dy
    if(!(h>1000&&h<8400))throw Error('No valid replacement')
    return h
  }
  if(sample(lon,lat)<7950)throw Error('Unexpected summit elevation')
  return sample
}

function chunk(name,data){
  const b=Buffer.alloc(12+data.length)
  b.writeUInt32BE(data.length);b.write(name,4,'ascii');data.copy(b,8)
  b.writeUInt32BE(crc32(b.subarray(4,-4)),8+data.length)
  return b
}
function encode(h){
  const raw=Buffer.alloc(769*256)
  for(let y=0;y<256;y++){
    for(let x=0;x<256;x++){
      const v=round((h[y*256+x]+32768)*256)
      raw.writeUIntBE(v,y*769+1+x*3,3)
    }
    for(let j=768;j>3;j--)raw[y*769+j]-=raw[y*769+j-3]
    raw[y*769]=1
  }
  const head=Buffer.alloc(13)
  head.writeUInt32BE(256);head.writeUInt32BE(256,4);head[8]=8;head[9]=2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),
    chunk('tEXt',Buffer.from('Source\0'+marker+' - see credits.txt')),
    chunk('IDAT',deflateSync(raw,{level:8})),chunk('IEND',Buffer.alloc(0))])
}
export async function repair(key,h){
  const [z,tx,ty]=key.split('/').map(Number),n=2**z
  const sample=await (loaded??=source())
  // Supersample lower resolutions so ridgelines do not fold into valleys.
  const count=2**(12-z)
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const u=(tx+(x+.5)/256)/n,v=(ty+(y+.5)/256)/n
    const d=distance(toLon(u),toLat(v))
    if(d>=fadeOut)continue
    const mix=smooth(min(1,(fadeOut-d)/(fadeOut-fadeIn)))
    let sum=0
    for(let i=0;i<count;i++)for(let j=0;j<count;j++)
      sum+=sample(toLon(u+((i+.5)/count-.5)/256/n),toLat(v+((j+.5)/count-.5)/256/n))
    h[y*256+x]+=mix*(sum/(count*count)-h[y*256+x])
  }
  return encode(h)
}
