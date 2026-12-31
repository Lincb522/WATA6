// Only the inland section of the airport corridor, in the floodplain.
// A handful of SRTM/ETOPO seams have ringing, including a -1894m pixel
// next to +96m. Never infer validity from the height of a coastal tile.
import {deflateSync,crc32} from 'node:zlib'
function chunk(name,data){
  const b=Buffer.alloc(12+data.length)
  b.writeUInt32BE(data.length);b.write(name,4,'ascii');data.copy(b,8)
  b.writeUInt32BE(crc32(b.subarray(4,-4)),8+data.length)
  return b
}
export function fixPits(key,h){
  const [z,tx,ty]=key.split('/').map(Number)
  if(z<8)return
  const n=256*2**z
  const x0=(86.7953+180)/360*n-tx*256-.5,x1=(87.0553+180)/360*n-tx*256-.5
  const at=lat=>(.5-Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI))*n-ty*256-.5
  const y0=at(26.65),y1=at(24.84)
  if(x0>255||x1<0||y0>255||y1<0)return
  const candidates=new Set()
  for(let j=Math.max(0,Math.ceil(y0));j<=Math.min(255,y1);j++){
    for(let i=Math.max(0,Math.ceil(x0));i<=Math.min(255,x1);i++){
      if(h[j*256+i]>0)continue
      for(let a=Math.max(0,j-3);a<=Math.min(255,j+3);a++)
        for(let b=Math.max(0,i-3);b<=Math.min(255,i+3);b++)candidates.add(a*256+b)
    }
  }
  if(!candidates.size)return
  const data=h.slice()
  let count=0
  for(const k of candidates){
    const x=k%256,y=Math.floor(k/256),good=[]
    for(let a=Math.max(0,y-5);a<=Math.min(255,y+5);a++)
      for(let b=Math.max(0,x-5);b<=Math.min(255,x+5);b++){
        const v=h[a*256+b]
        if(v>0)good.push(v)
      }
    if(good.length<8)throw Error('No local support for '+key)
    good.sort((a,b)=>a-b)
    const median=good[Math.floor(good.length*.5)]
    // Retain valid neighbours, replace the void and its extreme ringing.
    if(h[k]<=0||Math.abs(h[k]-median)>Math.max(25,median*.55)){
      data[k]=median;count++
    }
  }
  const raw=Buffer.alloc(769*256)
  for(let y=0;y<256;y++){
    for(let x=0;x<256;x++)
      raw.writeUIntBE(Math.round((data[y*256+x]+32768)*256),y*769+1+x*3,3)
    for(let j=768;j>3;j--)raw[y*769+j]-=raw[y*769+j-3]
    raw[y*769]=1
  }
  const head=Buffer.alloc(13)
  head.writeUInt32BE(256);head.writeUInt32BE(256,4);head[8]=8;head[9]=2
  const note=Buffer.from('Source\0Terrain Tiles - WATA6 corridor void fill 1 - '+count+' posts - see credits.txt')
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),
    chunk('tEXt',note),chunk('IDAT',deflateSync(raw,{level:8})),chunk('IEND',Buffer.alloc(0))])
}
