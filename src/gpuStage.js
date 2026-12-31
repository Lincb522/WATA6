import * as T from 'three/webgpu';
import {readAsset} from './asset.js';
import data from '../textures/bay.bin';
import horizon from '../textures/horizon.json';
import {stage} from './stage.js';
import {gpuMirror} from './gpuMirror.js';
import {skyFactory} from './gpuSky.js';
import {gpuClouds} from './gpuFlightClouds.js';
import {gpuEarth} from './gpuEarth.js';
import {gpuOcean} from './gpuOcean.js';
import {alpineGPU} from './gpuAlpine.js';
import {gpuTerrain} from './gpuTerrain.js';
import {gpuEffects} from './gpuEffects.js';
import {gpuCinema} from './gpuPost.js';
import {dress} from './gpuRider.js';

async function atlases(){
 const stream=new Blob([typeof data==='string'?await readAsset(data):data]).stream().pipeThrough(new DecompressionStream('gzip'));
 const a=new Uint8Array(await new Response(stream).arrayBuffer());
 let base=0;
 function expand(w,h,n){
   const count=w*h,rgba=new Uint8Array(count*4);
   for(let i=0;i<count;i++){
     rgba[4*i]=a[base+i];rgba[4*i+1]=a[base+count+i];
     if(n===4){rgba[4*i+2]=a[base+2*count+i];rgba[4*i+3]=a[base+3*count+i]}
     else rgba[4*i+3]=255;
   }
   base+=count*n;
   const tex=new T.DataTexture(rgba,w,h);
   tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
 }
 const chart=expand(1792,1280,2),depth=expand(1536,768,2),cloud=expand(2048,512,4);
 cloud.wrapS=T.RepeatWrapping;
 return {chart,terrain:{depth,project:new T.Matrix4().fromArray(horizon)},sky:skyFactory(cloud)};
}
export async function gpuStage(canvas){
 const renderer=new T.WebGPURenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false});
 try{
   await renderer.init();
   if(!renderer.backend.isWebGPUBackend)throw Error('No native WebGPU device');
   const gpu=renderer.backend.device;
   const failures=[];
   renderer.onDeviceLost=info=>{failures.push(info.message)};
   gpu.addEventListener('uncapturederror',e=>{if(failures.length<4){failures.push(e.error.message);console.error('WebGPU',e.error.message)}});
   const charts=await atlases();
   const flush=async()=>{
     await gpu.queue.onSubmittedWorkDone();
     await new Promise(resolve=>setTimeout(resolve,12));
     if(failures.length)throw Error(failures.join('\n'));
   };
   return stage(canvas,{renderer,...charts,mirror:gpuMirror,alpineGPU,land:gpuTerrain,effects:gpuEffects,cinema:gpuCinema,ocean:gpuOcean,gpuEarth,gpuClouds,dress,flush});
 }catch(err){
   renderer.dispose();
   throw err;
 }
}
