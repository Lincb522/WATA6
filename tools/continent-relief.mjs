// Render the mainland game chart. Pixels are equirectangular, top-left
// [67 E, 54 N] and lower-right [136 E, 18 N]. The source DEM is Web Mercator.
// Usage: node tools/continent-relief.mjs [local Natural Earth GeoJSON folder]
// Without that folder, fetch Natural Earth 1:10m physical vectors v5.1.2.
import {deflateSync,crc32} from 'node:zlib'
import {readFile,writeFile,rename} from 'node:fs/promises'
import {join} from 'node:path'
import {out,decode,key,xAt,yAt,continent} from './plateau-dem.mjs'

const width=2760,height=1440,z=8,samples=3
const [west,south,east,north]=continent
const W=width*samples,H=height*samples
const screenX=x=>(x-west)*W/(east-west),screenY=y=>(north-y)*H/(north-south)
const mask=new Uint8Array(W*H)
const NE='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
async function draw(layer,paint){
  const filename='ne_10m_'+layer+'.geojson'
  let json
  if(process.argv[2])json=JSON.parse(await readFile(join(process.argv[2],filename),'utf8'))
  else{
    const response=await fetch(NE+filename,{signal:AbortSignal.timeout(60000)})
    if(!response.ok)throw Error(filename+' '+response.status)
    json=await response.json()
  }
  for(const {bbox,geometry,properties} of json.features){
    if(!geometry)continue
    if(bbox&&(bbox[2]<west||bbox[3]<south||bbox[0]>east||bbox[1]>north))continue
    const many=geometry.type.startsWith('Multi')
    for(const shape of many?geometry.coordinates:[geometry.coordinates])paint(shape,properties)
  }
}
// Scanline parity preserves the holes in islands and lakes. Work on an
// oversampled grid so fine inlets and branching streams survive reduction.
function fill(rings,value){
  const rows=new Map()
  for(const ring of rings){
    let x=screenX(ring[0][0]),y=screenY(ring[0][1])
    for(let i=1;i<ring.length;i++){
      const u=screenX(ring[i][0]),v=screenY(ring[i][1])
      const first=Math.max(0,Math.ceil(Math.min(y,v)-.5)),end=Math.min(H,Math.ceil(Math.max(y,v)-.5))
      for(let row=first;row<end;row++){
        if(!rows.has(row))rows.set(row,[])
        const at=Math.ceil(x+(row+.5-y)*(u-x)/(v-y)-.5)
        rows.get(row).push(Math.min(W,Math.max(0,at)))
      }
      x=u;y=v
    }
  }
  for(const [y,spans] of rows){
    spans.sort((a,b)=>a-b)
    for(let i=0;i+1<spans.length;i+=2)mask.fill(value,y*W+spans[i],y*W+spans[i+1])
  }
}
// Channels range from 1/3 to 4/3 display pixels. Width conveys hierarchy
// on this chart only, not a measurement used for navigation or physics.
function river(points,{scalerank,featurecla}){
  if(scalerank>7||!['River','River (Intermittent)'].includes(featurecla))return
  const width=scalerank<=2?4:scalerank<=4?3:scalerank<=5?2:1
  const value=width>=3?4:3
  let x=screenX(points[0][0]),y=screenY(points[0][1])
  for(let i=1;i<points.length;i++){
    const u=screenX(points[i][0]),v=screenY(points[i][1])
    if(Math.min(x,u)<W&&Math.max(x,u)>=0&&Math.min(y,v)<H&&Math.max(y,v)>=0){
      const dx=u-x,dy=v-y,count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))))
      for(let j=0;j<=count;j++){
        const a=Math.floor(x+j/count*dx-(width-1)*.5),b=Math.floor(y+j/count*dy-(width-1)*.5)
        if(a>=0&&a+width<=W&&b>=0&&b+width<=H){
          for(let py=b;py<b+width;py++)for(let px=a;px<a+width;px++){
            const p=py*W+px
            if(mask[p]===1||mask[p]===3)mask[p]=value
          }
        }
      }
    }
    x=u;y=v
  }
}
await draw('land',rings=>fill(rings,1))
await draw('lakes',rings=>fill(rings,2))
// Compact shoreline scanlines for the 3D material. River strokes in the
// overview are deliberately exaggerated, so capture only lake polygons.
const shorelines=[]
for(let y=0;y<H;y++){
  const row=[]
  let water=false
  for(let x=0;x<=W;x++){
    const now=x<W&&mask[y*W+x]===2
    if(now!==water){row.push(x);water=now}
  }
  shorelines.push(row)
}
await writeFile(out+'lakes.json',JSON.stringify(shorelines))
if(process.argv.includes('--lakes-only'))process.exit(0)
await draw('rivers_lake_centerlines',river)
const surface=(lon,lat)=>mask[Math.floor(screenY(lat))*W+Math.floor(screenX(lon))]
if(surface(110,35)===0||surface(130,22)!==0||surface(100.2,36.9)!==2)
  throw Error('Bad hydrography mask')
console.log('Physical layers ready')
const x0=Math.floor(xAt(west,z)),y0=Math.floor(yAt(north,z))
const x1=Math.floor(xAt(east,z)),y1=Math.floor(yAt(south,z))
const nx=(x1-x0+1)*256,ny=(y1-y0+1)*256
const dem=new Float32Array(nx*ny)
for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const h=decode(await readFile(out+key(x,y,z)+'.png'))
  for(let j=0;j<256;j++)
    dem.set(h.subarray(j*256,(j+1)*256),((y-y0)*256+j)*nx+(x-x0)*256)
}
console.log('Elevation mosaic',nx,ny)
// Distinguish sea and lowland with the vector mask, not a threshold. The
// Turpan depression is land even though it is below mean sea level.
const ramp=[
  [0,32,56,67],[160,39,71,78],[550,49,84,89],[1000,64,91,101],
  [1600,73,95,117],[2400,88,101,125],[3400,100,121,145],[4050,124,141,153],
  [4540,151,149,143],[4900,184,147,114],[5290,208,153,98],[5650,229,176,117],
  [6300,242,212,179],[7000,244,237,226],[9000,255,255,255]
]
const lut=new Float32Array(9000*3)
for(let h=0,i=0;h<9000;h++){
  while(i+2<ramp.length&&h>=ramp[i+1][0])i++
  const a=ramp[i],b=ramp[i+1],t=(h-a[0])/(b[0]-a[0])
  for(let j=0;j<3;j++)lut[h*3+j]=(1-t)*a[1+j]+t*b[1+j]
}
const row=width*3+1,rgb=Buffer.alloc(height*row)
const accum=new Float32Array(width*3)
const clip=x=>Math.max(0,Math.min(255,Math.round(x)))
const scales=[1,4,12,28],blend=[.35,.31,.22,.12]
const srcX=Int32Array.from({length:W},(_,x)=>Math.floor((xAt(west+(x+.5)/W*(east-west),z)-x0)*256))
for(let y=0;y<H;y++){
  if(y%samples===0)accum.fill(0)
  const lat=north-(y+.5)/H*(north-south)
  const iy=Math.floor((yAt(lat,z)-y0)*256),base=iy*nx
  const spacing=40075016.686*Math.cos(lat*Math.PI/180)/(256*2**z)
  for(let x=0;x<W;x++){
    const ix=srcX[x],j=base+ix,h=dem[j],p=y*W+x,surface=mask[p]
    const o=Math.floor(x/samples)*3
    if(surface===0||surface===2){
      const lake=surface===2
      const edge=(x>=3&&mask[p-3]!==surface)||(x<W-3&&mask[p+3]!==surface)
        ||(y>=3&&mask[p-3*W]!==surface)||(y<H-3&&mask[p+3*W]!==surface)
      const shelf=lake?1.55:1/(1+Math.max(0,-h)/580)
      accum[o]+=10+7*shelf+(edge?51:0)
      accum[o+1]+=17+22*shelf+(edge?99:0)
      accum[o+2]+=40+27*shelf+(edge?85:0)
      continue
    }
    if(surface===4){
      accum[o]+=67;accum[o+1]+=155;accum[o+2]+=180
      continue
    }
    let light=0
    for(let k=0;k<4;k++){
      const d=Math.min(scales[k],ix,nx-1-ix,iy,ny-1-iy),w=nx*d
      if(!d)continue
      const l=dem[j-d],r=dem[j+d],t=dem[j-w],b=dem[j+w]
      const dx=(r-l)*6/(d*spacing),dy=(b-t)*6/(d*spacing)
      const exposure=(.75*dx+.66*dy)/Math.sqrt(1+dx*dx+dy*dy)
      const profile=(4*h-l-r-t-b)/(spacing*d)
      light+=blend[k]*(.70*exposure+.17*Math.tanh(profile*1.35))
    }
    const i=Math.max(0,Math.min(8999,Math.round(h)))*3
    const a=surface===3?.4:1
    accum[o]+=a*(lut[i]*(1+light)+16*light)+(1-a)*48
    accum[o+1]+=a*(lut[i+1]*(1+light)+8*light)+(1-a)*140
    accum[o+2]+=a*(lut[i+2]*(1+.75*light)-8*light)+(1-a)*168
  }
  if(y%samples===samples-1){
    const at=Math.floor(y/samples)*row+1
    for(let i=0;i<accum.length;i++)rgb[at+i]=clip(accum[i]/(samples*samples))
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
await writeFile(out+'continent.png.part',png)
await rename(out+'continent.png.part',out+'continent.png')
console.log('Relief raster',width,height,png.length,'bytes')
