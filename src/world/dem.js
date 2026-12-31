import {mercator,decodeHeight,sampleDEM,inSurvey} from './geoid.js'
const base='./plateau-data/'
const remote='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'
export const relief=base+'relief.png'
export const credits=base+'credits.txt'
const {max,min,abs,floor}=Math
export function decodeTile(pixels){
 const data=new Float32Array(65536)
 for(let i=0;i<data.length;i++){
   const j=i*4
   data[i]=decodeHeight(pixels[j],pixels[j+1],pixels[j+2])
 }
 // Only repair isolated SRTM voids, keeping legitimate depressions.
 for(let i=257;i<65279;i++)if(data[i]<-200&&(i&255)>0&&(i&255)<255){
   const a=data[i-1],b=data[i+1],c=data[i-256],d=data[i+256]
   if(min(a,b,c,d)>data[i]+300)data[i]=(a+b+c+d)*.25
 }
 return data
}
export function createStore(mobile=false){
 const tiles=new Map(),pending=new Map(),failed=new Map(),delays=new Map()
 const limit=mobile?100:154
 let ctx,version=0,manifest,index,lakes,retryAt=0,tasks=[],busy=0,goal=new Set()
 async function localJSON(file,empty){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5500)
   try{
     const response=await fetch(base+file,{signal:controller.signal})
     if(!response.ok)return empty
     return await response.json()
   }catch{return empty}
   finally{clearTimeout(timer)}
 }
 async function init(){
   if(!manifest)manifest=Promise.all([
     localJSON('manifest.json',{}).then(m=>new Set(m.tiles)),
     localJSON('lakes.json',[])
   ]).then(([data,rows])=>{
     lakes=rows;retryAt=performance.now()+12000
     return data
   })
   index=await manifest
 }
 async function read(key){
   const local=index.has(key),url=(local?base:remote)+key+'.png'
   const controller=new AbortController()
   const timer=setTimeout(()=>controller.abort(),local?8000:6500)
   try{
     const cache=!local&&window.caches?await caches.open('wata6-tp-dem-2').catch(()=>null):null
     const cached=await cache?.match(url).catch(()=>null)
     const res=cached||await fetch(url,{signal:controller.signal,cache:'force-cache'})
     if(!res.ok)throw Error('DEM '+res.status)
     if(cache&&!cached)cache.put(url,res.clone()).catch(()=>{})
     const bitmap=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none'})
     if(bitmap.width!==256||bitmap.height!==256){bitmap.close();throw Error('DEM size')}
     if(!ctx){
       const canvas=document.createElement('canvas')
       canvas.width=canvas.height=256
       ctx=canvas.getContext('2d',{willReadFrequently:true})
     }
     ctx.drawImage(bitmap,0,0);bitmap.close()
     const data=decodeTile(ctx.getImageData(0,0,256,256).data)
     failed.delete(key);delays.delete(key)
     tiles.set(key,data);version++
     if(tiles.size>limit)for(const k of tiles.keys()){
       if(!goal.has(k))tiles.delete(k)
       if(tiles.size<=limit)break
     }
   }catch{
     const wait=local?min(30000,2*(delays.get(key)||2400)):30000
     failed.set(key,performance.now()+wait)
     if(local)delays.set(key,wait)
   }
   finally{clearTimeout(timer)}
 }
 function pump(){
   while(tasks.length&&busy<(mobile?3:5)){
     const key=tasks.shift()
     if(pending.has(key)||tiles.has(key)||failed.get(key)>performance.now())continue
     busy++
     const p=read(key).finally(()=>{pending.delete(key);busy--;pump()})
     pending.set(key,p)
   }
 }
 function scan(lon,lat,allowOnline=true,heading=null){
   if(!index)return
   if(!index.size){
     if(performance.now()>retryAt){
       retryAt=Infinity;manifest=null
       void init()
     }
     return
   }
   const todo=[]
   for(const z of [6,8,7,10,12,11,9]){
     const [x,y]=mercator(lon,lat,z)
     // The 1.5-tile apron at each active level fetches the next tile well
     // before the aircraft crosses a boundary, including diagonal flight.
     const radius=z===6?.45:z===7?.81:z===8?1.58:z===9?.98:z===12?1.95:1.42
     // Bias the high-resolution apron in the direction of flight. Keep
     // coverage behind the aircraft when turning, also along tile corners.
     const ahead=heading==null||z<9?0:Math.min(1.15,heading.distance/(40075016*Math.cos(lat*Math.PI/180))*2**z)
     const dx=ahead*Math.cos(heading?.a||0),dy=ahead*Math.sin(heading?.a||0)
     for(let j=floor(y-radius+min(0,dy));j<=floor(y+radius+max(0,dy));j++)for(let i=floor(x-radius+min(0,dx));i<=floor(x+radius+max(0,dx));i++){
       const key=z+'/'+i+'/'+j
       if(!index.has(key)&&(!allowOnline||z<=8||!inSurvey(lon,lat)))continue
       const r=max(abs(x+dx*.32-i-.5),abs(y+dy*.32-j-.5))
       todo.push({key,score:(index.has(key)?0:5)+r+(z===6?-.9:z===8?-.7:z===12?-.24:0)})
     }
   }
   goal=new Set(todo.map(t=>t.key))
   tasks=todo.sort((a,b)=>a.score-b.score).map(t=>t.key)
   pump()
 }
 async function prime(pt,groundTrip=false){
   await init()
   scan(pt.lon,pt.lat,false)
   while(tasks.length||busy){
     const active=[...pending.values()]
     if(!active.length)break
     await Promise.race(active)
   }
   if((groundTrip||!inSurvey(pt.lon,pt.lat))&&!Number.isFinite(sampleDEM(tiles,pt.lon,pt.lat)))throw Error('地形数据暂时不可用')
   if(groundTrip){
     // Until the local footprint is stable, do not place a truck on a
     // coarse sample that could later become a cliff. Bound online requests.
     const [x,y]=mercator(pt.lon,pt.lat,12)
     const need=[]
     for(let j=floor(y)-1;j<=floor(y)+1;j++)for(let i=floor(x)-1;i<=floor(x)+1;i++){
       const k='12/'+i+'/'+j
       if(!tiles.has(k)&&!(failed.get(k)>performance.now()))need.push(k)
     }
     for(const k of need)goal.add(k)
     tasks=need;pump()
     while(pending.size)await Promise.race(pending.values())
   }
 }
 return {init,scan,prime,tiles,get lakes(){return lakes},get version(){return version},get busy(){return busy+tasks.length},level(lon,lat){
   for(let z=12;z>=6;z--){
     const [u,v]=mercator(lon,lat,z)
     if(tiles.has(z+'/'+floor(u)+'/'+floor(v)))return z
   }
   return 0
 }}
}
