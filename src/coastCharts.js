// Reuse the native renderer's survey for WebGL handsets. Loading this module
// is optional: standalone diagnostics can still bake the maps from the terrain.
import * as T from 'three'
import {handheld} from './handheld.js'
import {coastData} from './coast.js'
import source from '../textures/bay.bin'
import projection from '../textures/horizon.json'

async function readCharts(signal){
 const packed=typeof source==='string'?await fetch(source,{signal}):null
 if(packed&&!packed.ok)throw Error('Coast chart HTTP '+packed.status)
 const stream=packed?packed.body:new Blob([source]).stream()
 const raw=new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const n=1792*1280,m=1536*768,offset=2*n
 if(raw.length!==offset+2*m+4*2048*512)throw Error('Incomplete coast atlas')
 // The water shader reads only RG. The atmosphere reads an unfiltered
 // scalar, so preserve all sixteen baked depth bits in a red float texture.
 const rg=new Uint8Array(offset),depth=new Float32Array(m)
 for(let i=0;i<n;i++){rg[i*2]=raw[i];rg[i*2+1]=raw[n+i]}
 for(let i=0;i<m;i++)depth[i]=(256*raw[offset+i]+raw[offset+m+i])/65535
 const chart=new T.DataTexture(rg,1792,1280,T.RGFormat)
 chart.magFilter=T.LinearFilter;chart.needsUpdate=true
 const mask=new T.DataTexture(depth,1536,768,T.RedFormat,T.FloatType)
 mask.needsUpdate=true
 return {chart,terrain:{depth:mask,project:new T.Matrix4().fromArray(projection)}}
}
if(handheld&&typeof DecompressionStream==='function'){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),9000)
 coastData.ready=readCharts(controller.signal).then(result=>{coastData.maps=result})
   .catch(()=>{ /* Generate from local geometry if the optional survey is unavailable. */ })
   .finally(()=>clearTimeout(timeout))
}
