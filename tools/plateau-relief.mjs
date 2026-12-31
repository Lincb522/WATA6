// Offline shaded relief from a true DEM. Each pixel centre corresponds to
// an equally spaced longitude and latitude, independent of the XYZ projection.
import {deflateSync, crc32} from 'node:zlib'
import {readFile,writeFile} from 'node:fs/promises'
import {out,decode,key,xAt,yAt,bounds} from './plateau-dem.mjs'

const width=1700,height=850,z=8
const [west,south,east,north]=bounds
const x0=Math.floor(xAt(west,z)),y0=Math.floor(yAt(north,z))
const x1=Math.floor(xAt(east,z)),y1=Math.floor(yAt(south,z))
const nx=(x1-x0+1)*256,ny=(y1-y0+1)*256
const dem=new Float32Array(nx*ny)
for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const h=decode(await readFile(out+key(x,y,z)+'.png'))
  for(let j=0;j<256;j++){
    dem.set(h.subarray(j*256,(j+1)*256),((y-y0)*256+j)*nx+(x-x0)*256)
  }
}
// Reject isolated voids without altering the source tiles.
for(let j=nx;j<dem.length-nx;j++){
  if(dem[j]<-200 && Math.min(dem[j-1],dem[j+1],dem[j-nx],dem[j+nx])>dem[j]+300)
    dem[j]=.25*(dem[j-1]+dem[j+1]+dem[j-nx]+dem[j+nx])
}
const colors=[
  [0,22,19,45],[500,28,23,52],[1300,37,34,65],[2200,48,49,81],
  [3200,53,78,106],[3950,78,108,137],[4450,112,130,142],[4800,160,146,126],
  [5250,205,151,95],[5625,231,177,113],[6200,238,206,166],
  [7000,245,235,222],[8850,254,254,254]
]
const lut=new Float32Array(9000*3)
for(let h=0,i=0;h<9000;h++){
  while(i+2<colors.length&&h>=colors[i+1][0])i++
  const a=colors[i],b=colors[i+1],t=(h-a[0])/(b[0]-a[0])
  for(let j=0;j<3;j++)lut[h*3+j]=(1-t)*a[1+j]+t*b[1+j]
}
// Four illumination scales in source coordinates. Use the terrain's
// actual local spacing to keep slopes comparable over 16° of latitude.
const row=width*3+1,rgb=Buffer.alloc(height*row)
const accum=new Float32Array(width*3)
const clip=x=>Math.max(0,Math.min(255,Math.round(x)))
const scales=[1,4,12,28],blend=[.39,.31,.20,.10],samples=3
for(let y=0;y<height;y++)for(let sy=0;sy<samples;sy++){
  const lat=north-(y+(sy+.5)/samples)/height*(north-south)
  const v=(yAt(lat,z)-y0)*256,base=Math.floor(v)*nx
  const m=40075016.686*Math.cos(lat*Math.PI/180)/(256*(2**z))
  for(let x=0;x<width;x++){
    let r=0,g=0,b=0
    for(let sx=0;sx<samples;sx++){
      const lon=west+(x+(sx+.5)/samples)/width*(east-west)
      const u=(xAt(lon,z)-x0)*256,j=base+Math.floor(u),h=dem[j]
      let light=0
      for(let k=0;k<4;k++){
        const d=scales[k],w=nx*d
        const l=dem[j-d],r=dem[j+d],t=dem[j-w],b=dem[j+w]
        const dx=(r-l)*4.5/(d*m),dy=(b-t)*4.5/(d*m)
        const exposure=(.75*dx+.66*dy)/Math.sqrt(1+dx*dx+dy*dy)
        const profile=(4*h-l-r-t-b)/(m*d)
        light+=blend[k]*(.65*exposure+.16*Math.tanh(profile*1.35))
      }
      const i=Math.max(0,Math.min(8999,Math.round(h)))*3
      const shade=1+light
      r+=lut[i]*shade+15*light
      g+=lut[i+1]*shade+7*light
      b+=lut[i+2]*(1+.75*light)-9*light
    }
    // Accumulate all subpixel scans before quantizing.
    const o=x*3
    if(sy===0)accum.fill(0,o,o+3)
    accum[o]+=r;accum[o+1]+=g;accum[o+2]+=b
    if(sy===samples-1){
      const at=y*row+1+o
      for(let c=0;c<3;c++)rgb[at+c]=clip(accum[o+c]/(samples*samples))
    }
  }
}
// Encode a non-interlaced RGB map with PNG Sub predictors.
function chunk(name,data){
  const b=Buffer.alloc(12+data.length)
  b.writeUInt32BE(data.length)
  b.write(name,4,'ascii')
  data.copy(b,8)
  b.writeUInt32BE(crc32(b.subarray(4,-4)),8+data.length)
  return b
}
for(let y=0;y<height;y++){
  for(let i=row-1;i>3;i--)rgb[y*row+i]-=rgb[y*row+i-3]
  rgb[y*row]=1
}
const ihdr=Buffer.alloc(13)
ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=2
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rgb,{level:9})),chunk('IEND',Buffer.alloc(0))])
await writeFile(out+'relief.png',png)
console.log('Relief raster',width,height,png.length,'bytes')
