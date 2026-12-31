import * as T from 'three';
import bundle from './embedded.js';
import {handheld} from './handheld.js';
const {compact,...original}=bundle
const data=handheld?{...original,...compact}:original
export const scans={};
// Large orbital maps are optional. Keep the existing 2K Earth as a local
// fallback while the selected day map, cloud field and city lights stream in.
const orbital=new Set(['earthSurface','earthMobile','earthCloud','earthNight']);
// Reuse successful decodes and keep the texture identities even if a stream
// fails. Only a failed request gets a fresh URL, bypassing a broken preload.
const required=Object.keys(data).filter(id=>!orbital.has(id))
const images=new T.ImageLoader()
const attempts=new Map()
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
// Detach a timed-out request before retrying it. Otherwise a slow connection
// can end up decoding three separate copies of the same bitmap.
function requestImage(url){
  return new Promise((resolve,reject)=>{
    const img=new Image()
    img.crossOrigin='anonymous'
    const timer=setTimeout(()=>finish(false),handheld?26000:45000)
    function finish(ok){
      clearTimeout(timer)
      img.onload=img.onerror=null
      if(ok)return resolve(img)
      img.removeAttribute('src')
      reject(new Error('Texture unavailable: '+url))
    }
    img.onload=()=>finish(true)
    img.onerror=()=>finish(false)
    img.src=url
  })
}
async function download(id){
  const src=data[id]
  if(src.startsWith('data:'))return images.loadAsync(src)
  for(let n=0;n<3;n++){
    if(n)await delay(n===1?500:1500)
    const seq=attempts.get(id)||0
    attempts.set(id,seq+1)
    const url=seq?src+(src.includes('?')?'&':'?')+'retry='+seq:src
    try{return await requestImage(url)}
    catch(err){if(n===2)throw err}
  }
}
export async function loadTextures(){
  const failed=[]
  async function load(id){
    if(scans[id]?.image)return
    const t=scans[id]??=new T.Texture()
    t.wrapS=T.RepeatWrapping
    t.wrapT=id==='paving'||id==='limestone'?T.RepeatWrapping:T.ClampToEdgeWrapping
    t.anisotropy=id==='paving'?8:4
    try{t.image=await download(id);t.needsUpdate=true}
    catch{failed.push(id)}
  }
  if(handheld){
    const queue=required.values()
    const worker=async()=>{for(const id of queue)await load(id)}
    await Promise.all(Array.from({length:4},worker))
  }else await Promise.all(required.map(load))
  if(failed.length)throw Object.assign(new Error('Texture load failed: '+failed.join(', ')),{missingTextures:failed})
  return required.map(id=>scans[id])
}
export const ready=loadTextures()

let orbitMaps;
export function requestOrbitalMaps(renderer){
  if(orbitMaps)return orbitMaps;
  const cap=renderer?.backend?.device?.limits?.maxTextureDimension2D
    ?? renderer?.capabilities?.maxTextureSize ?? 4096;
  const ram=navigator.deviceMemory||8;
  // Select the image *before* decoding. A downscaled 8192 image would still
  // require the original 128 MiB pixel allocation on a constrained device.
  // Handhelds reuse scans.earth (2048x1024) which is already bound to both
  // the orbital globe and the continuous horizon. Do not decode it twice.
  const surface=handheld||cap<4096||ram<=2?null:cap<8192||ram<=4?'earthMobile':'earthSurface';
  async function read(id){
    if(!id||!data[id])return null;
    try{
      const map=new T.Texture(await download(id));map.needsUpdate=true;
      map.name=id;map.wrapS=T.RepeatWrapping;map.anisotropy=handheld?2:4;
      map.colorSpace=id==='earthCloud'?T.NoColorSpace:T.SRGBColorSpace;
      return map;
    }catch{
      if(id==='earthSurface')return read('earthMobile');
      return null;
    }
  }
  orbitMaps=[read(surface),read('earthCloud'),read(cap>=(handheld?1024:3600)&&ram>2?'earthNight':null)];
  return orbitMaps;
}
