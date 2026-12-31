// Rebuild the local continent and plateau elevation cache with Node 22+.
// Usage: node tools/plateau-dem.mjs [--base|--verify]
// --verify is network-free. Incomplete jobs can be resumed. Nothing is published.
import { fixPits } from './continent-pits.mjs'
import { needsRepair, repaired, repair } from './plateau-repair.mjs'
import { inflateSync, crc32 } from 'node:zlib'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as pause } from 'node:timers/promises'

export const out=fileURLToPath(new URL('../plateau-data/',import.meta.url))
// The two atlas images are equirectangular, using different extents.
// Keep the existing plateau chart independent of the larger survey.
export const bounds=[67,25,105,41]
export const continent=[67,18,136,54]
export const corridor=[86.7953,24.84,87.0553,28.17]
// Centre coordinates used by the game's destinations. The populated
// area and the airport are authored by the game, not part of the DEM.
export const cities=[
  ['北京',116.39,39.9],['上海',121.49,31.24],['广州',113.32,23.12],
  ['成都',104.07,30.66],['深圳',114.06,22.54],['拉萨',91.13,29.65],
  ['重庆',106.55,29.56],['西安',108.94,34.26],['武汉',114.3,30.59],
  ['乌鲁木齐',87.62,43.82],['昆明',102.72,25.04],['杭州',120.15,30.27],
  ['哈尔滨',126.64,45.76],['青岛',120.38,36.07]
]
export const host='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
// The conventional fourteen 8,000-metre summits. Entries denote the
// summit coordinates, not the highest pixel of a smoothed DEM tile.
export const peaks=[
  ['everest','珠穆朗玛峰',86.92521,27.98806],['k2','乔戈里峰',76.51333,35.88168],
  ['kangchenjunga','干城章嘉峰',88.14748,27.70301],['lhotse','洛子峰',86.9325,27.96199],
  ['makalu','马卡鲁峰',87.08844,27.89144],['chooyu','卓奥友峰',86.65963,28.09675],
  ['dhaulagiri','道拉吉里峰',83.48949,28.69761],['manaslu','马纳斯鲁峰',84.55973,28.54998],
  ['nanga','南迦帕尔巴特峰',74.58954,35.23846],['annapurna','安纳普尔纳Ⅰ峰',83.81992,28.59581],
  ['gasherbrum1','加舒尔布鲁木Ⅰ峰',76.69762,35.72468],['broad','布洛阿特峰',76.56556,35.81369],
  ['gasherbrum2','加舒尔布鲁木Ⅱ峰',76.65327,35.75773],['shishapangma','希夏邦马峰',85.78207,28.35176]
]
export const sites=[
  ['珠穆朗玛峰',86.925,27.988],['珠峰北坡',86.925,28.11],['乔戈里峰',76.51,35.88],
  ['冈仁波齐',81.31,31.067],['南迦巴瓦峰',95.055,29.63],['贡嘎山',101.88,29.60],
  ['纳木错',90.60,30.72],['拉萨',91.13,29.65],
  ...peaks.slice(2).map(site=>site.slice(1))
]
export const xAt=(lon,z)=>(lon+180)/360*2**z
export const yAt=(lat,z)=>(.5-Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI))*2**z
export const key=(x,y,z)=>z+'/'+x+'/'+y
export function coverage(base){
  const bag=new Set()
  function area(z,left,top,right,bottom){
    for(let y=Math.floor(top); y<=bottom; y++)
      for(let x=Math.floor(left); x<=right; x++)bag.add(key(x,y,z))
  }
  function rectangle(z,[w,s,e,n]){
    area(z,xAt(w,z),yAt(n,z),xAt(e,z),yAt(s,z))
  }
  for(const z of [6,7])rectangle(z,continent)
  // 0.13 degrees longitude per side is at least 12.7 km at these latitudes.
  if(!base)for(const z of [9,10,11,12])rectangle(z,corridor)
  rectangle(8,continent)
  if(!base)for(const [i,[,lon,lat]] of sites.entries()){
    for(const z of [9,10,11,12]){
      const x=Math.floor(xAt(lon,z)),y=Math.floor(yAt(lat,z)),r=i<2?3:2
      area(z,x-r,y-r,x+r,y+r)
    }
  }
  // Three-by-three grids keep local terrain available on both sides
  // of a city even when the destination is right beside a tile edge.
  if(!base)for(const [,lon,lat] of cities){
    for(const z of [9,10]){
      const x=Math.floor(xAt(lon,z)),y=Math.floor(yAt(lat,z))
      area(z,x-1,y-1,x+1,y+1)
    }
  }
  return [...bag]
}

// A PNG decoder for the exact Terrarium format. Do not colour-convert
// RGB or interpolate the compressed channels. See plateau-data/credits.txt.
function predictor(a,b,c){
  const x=Math.abs(b-c),y=Math.abs(a-c),z=Math.abs(a+b-2*c)
  return x<=y&&x<=z?a:y<=z?b:c
}
export function decode(png){
  if(png.toString('hex',0,8)!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==256||
     png.readUInt32BE(20)!==256||png[24]!==8||png[25]!==2||png[28]!==0)throw Error('not RGB 256x256')
  const blocks=[]
  for(let i=8;i<png.length;){
    const size=png.readUInt32BE(i),name=png.toString('ascii',i+4,i+8),end=i+size+8
    if(crc32(png.subarray(i+4,end))!==png.readUInt32BE(end))throw Error('bad PNG CRC')
    if(name==='IDAT')blocks.push(png.subarray(i+8,end))
    i=end+4
  }
  const raw=inflateSync(Buffer.concat(blocks),{maxOutputLength:769*256})
  if(raw.length!==769*256)throw Error('wrong scanline length')
  const h=new Float32Array(65536)
  for(let y=0;y<256;y++){
    const offset=y*769,filter=raw[offset]
    if(filter>4)throw Error('bad PNG filter')
    for(let i=offset+1;i<offset+769;i++){
      const left=i>=offset+4?raw[i-3]:0,above=y?raw[i-769]:0,diag=y&&i>=offset+4?raw[i-772]:0
      raw[i]+=filter===1?left:filter===2?above:filter===3?(left+above)>>1:filter===4?predictor(left,above,diag):0
    }
    for(let x=0;x<256;x++){
      const i=offset+1+x*3
      h[y*256+x]=raw[i]*256+raw[i+1]+raw[i+2]/256-32768
    }
  }
  return h
}
async function save(path,data){
  await writeFile(path+'.part',data)
  await rename(path+'.part',path)
}
async function run(){
  const offline=process.argv.includes('--verify'),base=process.argv.includes('--base')
  const keys=coverage(base)
  let index=0,done=0,bytes=0,low=Infinity,high=-Infinity,downloads=0
  const failures=[],reused=new Map(),sourceNames=new Set(['srtm','gmted','etopo1'])
  await mkdir(out,{recursive:true})
  try{
    const m=JSON.parse(await readFile(out+'manifest.json','utf8'))
    for(const source of m.sources||[])sourceNames.add(source)
  }catch{}
  console.log('DEM plan',keys.length,'tiles')
  async function tile(k){
    const path=out+k+'.png'
    let h,png
    try{
      png=await readFile(path)
      h=decode(png)
    }catch(err){
      if(offline)throw err
      for(let retry=0;!h;retry++){
        try{
          const r=await fetch(host+k+'.png',{signal:AbortSignal.timeout(30000)})
          if(!r.ok){await r.body?.cancel();throw Error('status '+r.status)}
          for(const src of (r.headers.get('x-amz-meta-x-imagery-sources')||'').split(', ')){
            if(src)sourceNames.add(src.split('/')[0])
          }
          png=Buffer.from(await r.arrayBuffer())
          const checked=decode(png)
          await mkdir(path.substring(0,path.lastIndexOf('/')),{recursive:true})
          await save(path,png)
          downloads++;h=checked
        }catch(err){
          if(retry>=3)throw err
          await pause(1000*2**retry+Math.random()*660)
        }
      }
    }
    if(needsRepair(k)){
      if(!repaired(png)){
        if(offline)throw Error('Missing GLO-30 correction')
        png=await repair(k,h)
        h=decode(png)
        await save(path,png)
      }
      sourceNames.add('copernicus-glo-30')
    }
    const fixed=fixPits(k,h)
    if(fixed){
      if(offline)throw Error('Unfilled inland corridor void')
      png=fixed
      h=decode(png)
      await save(path,png)
    }
    bytes+=png.length
    let min=Infinity,max=-Infinity
    for(let i=0;i<h.length;i++) {min=Math.min(min,h[i]);max=Math.max(max,h[i])}
    if(min< -11000||max>8900)throw Error('suspect elevation '+min+'…'+max)
    low=Math.min(low,min);high=Math.max(high,max)
    if(k.startsWith('12/'))for(const [site,lon,lat] of sites){
      const u=xAt(lon,12),v=yAt(lat,12)
      if(key(Math.floor(u),Math.floor(v),12)===k){
        const m=h[256*Math.floor(v%1*256)+Math.floor(u%1*256)]
        if(site==='马纳斯鲁峰'&&m<7950)throw Error('Manaslu correction missing')
        reused.set(site,{site,k,sample:m,peak:max})
      }
    }
  }
  async function worker(){
    while(index<keys.length){
      const k=keys[index++]
      try{await tile(k)}catch(e){console.error(k,e.message);failures.push(k)}
      if(++done%64===0)console.log(done+'/'+keys.length,downloads,'downloads',Math.round(bytes/1e6)+' MB')
    }
  }
  await Promise.all(Array.from({length:6},worker))
  if(failures.length)throw Error(failures.length+' failed tiles')
  const manifest={tiles:keys,bounds:continent,plateau:bounds,corridor,cities,format:'terrarium',projection:'xyz',baseMax:8,baseMin:6,maxZoom:base?8:12,
    sources:[...sourceNames].sort(),bytes,minimum:low,maximum:high,focus:sites}
  if(!offline){
    if(base){
      try{if(JSON.parse(await readFile(out+'manifest.json')).maxZoom>8)return}catch{}
    }
    await save(out+'manifest.json',JSON.stringify(manifest)+'\n')
  } else if(!base){
    const old=JSON.parse(await readFile(out+'manifest.json'))
    if(old.bytes!==bytes||old.tiles.join()!==keys.join())throw Error('manifest out of date')
  }
  console.log({done,bytes,downloads,low,high,sources:manifest.sources})
  if(!base)console.table([...reused.values()])
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await run()
