// Precompute static charts for the native renderer. No WebGL context is
// required by WebGPU at runtime. Re-run when permanent geography changes.
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {writeFileSync} from 'node:fs';
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three';
 import {createCoast} from './src/coast.js';
 import {createIsles} from './src/isles.js';
 import {createBeacon} from './src/beacon.js';
 import {createRoad} from './src/road.js';
 import {createSky} from './src/sky.js';
 import {survey} from './src/mirror.js';
 import {horizonMap} from './src/air.js';
 import {scans,ready} from './src/media.js';
 window.compute=async()=>{
   await ready;
   const r=new T.WebGLRenderer({canvas:document.querySelector('canvas')});
   const scene=new T.Scene();Object.assign(scene.userData,scans);
   createCoast(scene);createIsles(scene);createBeacon(scene);
   const chart=survey(r,scene).image.data;
   const hero=new T.Group();scene.add(hero);createRoad(scene,hero);
   const sun=new T.Vector3(-.091,.246,.946).normalize();
   const map=horizonMap(r,scene,sun,hero);
   const sky=createSky(r,scene,sun);
   const slice=(tex,w,h,depth=false)=>{
     const out=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),pixels=new Uint8Array(w*h*4);
     const s=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,.1,3);
     const m=new T.ShaderMaterial({uniforms:{tex:{value:tex}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D tex;void main(){vec4 p=texture2D(tex,v);'+(depth?'float k=floor(p.r*65535.);gl_FragColor=vec4(floor(k/256.),mod(k,256.),0.,255.)/255.;':'gl_FragColor=floor(p*63.+.5)/63.;')+'}'});
     const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);quad.frustumCulled=false;s.add(quad);
     r.setRenderTarget(out);r.render(s,c);r.readRenderTargetPixels(out,0,0,w,h,pixels);r.setRenderTarget(null);return pixels;
   };
   const horizon=slice(map.depth,1536,768,true);
   const cloud=slice(sky.uniforms.cloud.value,2048,512);
   const pack=(array,n)=>{
     const output=new Uint8Array(array.length*n/4);
     for(let i=0;i<array.length/4;i++)for(let j=0;j<n;j++)output[i+j*array.length/4]=array[4*i+j];
     let str='';for(let i=0;i<output.length;i+=16384)str+=String.fromCharCode(...output.subarray(i,i+16384));return btoa(str);
   };
   return [pack(chart,2),pack(horizon,2),pack(cloud,4),map.project.toArray()];
 };
`},bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
try{
 const p=await browser.newPage();p.on('console',m=>console.log(m.text().slice(-450)));
 await p.setContent('<canvas></canvas>');await p.addScriptTag({content:outputFiles[0].text});
 const [land,hills,cloud,matrix]=await p.evaluate(()=>compute());
 const plain=Buffer.concat([land,hills,cloud].map(x=>Buffer.from(x,'base64')));
 const file=gzipSync(plain,{level:9});
 console.log(plain.length,file.length,matrix);
 writeFileSync('textures/bay.bin',file);
 writeFileSync('textures/horizon.json',JSON.stringify(matrix));
}finally{await browser.close()}
