// node test/opticModes.mjs [--gpu|--gl] [--save=/tmp/pelican-optics]
// Small deterministic fixture, no film assets or app UI required.
import {chromium} from 'playwright-core';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const dir=mkdtempSync(join(tmpdir(),'pelican-optic-'));
const base=new URL('../',import.meta.url).href;
const save=process.argv.find(s=>s.startsWith('--save='))?.slice(7);
if(save)mkdirSync(save,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--allow-file-access-from-files'
]});
async function exercise(gpu){
 const name=gpu?'WebGPU':'WebGL',file=join(dir,name+'.html');
 const page=await browser.newPage({viewport:{width:720,height:405}}),errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 page.on('console',m=>{
   if(m.type()==='error'||/validation error|shader compilation|failed to create/i.test(m.text())){
     if(errors.length<3)console.error(name,m.text().slice(0,2200));
     errors.push(m.text());
   }
 });
 const three=base+'node_modules/three/build/three.';
 writeFileSync(file,`<!doctype html><canvas></canvas>
 <script type="importmap">{"imports":{"three":"${three}${gpu?'webgpu':'module'}.js","three/webgpu":"${three}webgpu.js"}}</script>
 <script type="module">
 import * as T from 'three';
 import {${gpu?'gpuCinema as cinema':'cinema'}} from '${base}src/${gpu?'gpuPost':'post'}.js';
 window.setup={T,cinema};
 </script>`);
 await page.goto(pathToFileURL(file).href);
 await page.waitForFunction(()=>window.setup!==undefined,null,{timeout:12000});
 const data=await page.evaluate(async ({gpu,save})=>{
   const {T,cinema}=window.setup;
   const canvas=document.querySelector('canvas');
   const r=new T[gpu?'WebGPURenderer':'WebGLRenderer']({canvas,antialias:false,alpha:false});
   const issues=[];
   if(gpu){
     await r.init();
     if(!r.backend.isWebGPUBackend)throw Error('Native WebGPU unavailable');
     r.backend.device.addEventListener('uncapturederror',e=>{if(issues.length<4)issues.push(e.error.message)});
   }
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,16/9,.065,18000);
   if(gpu)cam.coordinateSystem=T.WebGPUCoordinateSystem;
   scene.fog=new T.FogExp2(0x89bced,.00007);
   scene.background=new T.Color(0x6fa0c5);
   const hero=new T.Group();scene.add(hero);
   let passes=0;scene.onBeforeRender=()=>passes++;
   function box(x,y,z,w,h,d,c,lum=1){
     const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(lum)}));
     o.position.set(x,y,z);scene.add(o);return o;
   }
   box(0,-.1,-3,50,.2,42,0x394f60);
   box(-1.84,1.3,-.1,1.36,2.6,1.3,0xde5729);
   box(.83,1.,-.34,1.73,2.,1.3,0x297abb).rotation.y=.29;
   box(-1.82,2.44,.581,1.15,.21,.08,0xffdd99,8);
   box(2.22,.7,.7,.54,1.4,.64,0xffb557);
   for(let i=-16;i<=16;i++){
     box(i*.61,1.78,-3.68,.108,3.6,.14,i%2?0x233751:0xf5e4ce).rotation.z=.172;
   }
   const orb=new T.Mesh(new T.SphereGeometry(.7,40,20),new T.MeshBasicMaterial({color:0xfd584d}));
   orb.position.set(-.45,.71,.91);scene.add(orb);
   const sun=new T.Vector3(-.5,.78,.314).normalize();
   const map=(w,h,k)=>{
     const tex=new T.DataTexture(new Uint8Array(w*h*4).fill(k),w,h);
     tex.needsUpdate=true;return tex;
   };
   const terrain={depth:map(1536,768,255),project:new T.Matrix4()};
   const post=cinema(r,scene,cam,terrain,{value:map(256,256,122)},hero);
   const probe=document.createElement('canvas'),cx=probe.getContext('2d',{willReadFrequently:true});
   const frames={},shots={},counts={};
   function size(w,h,samples){
     probe.width=w;probe.height=h;cam.aspect=w/h;cam.updateProjectionMatrix();
     r.setSize(w,h,false);post.size(w,h,samples);
   }
   size(512,288,0);
   function draw(key,graphics,play=false,still=false,dx=0,t=3,extra={}){
     const w={graphics,dusk:0,rain:.22,wet:1,fog:.1,cover:.2,night:0,bow:0,...extra};
     cam.position.set(dx,2.47,6);cam.lookAt(dx,.68,0);cam.updateMatrixWorld();
     passes=0;post.draw(t,5.2,1.55,1,w,sun,null,play,still);
     if(key){
       counts[key]=passes;
       cx.drawImage(canvas,0,0);
       frames[key]=cx.getImageData(0,0,probe.width,probe.height).data;
       if(save)shots[key]=probe.toDataURL().split(',')[1];
     }
   }
   const fixed={aa:'off',ao:0,dof:0,motionBlur:0,grain:0};
   draw('raw',fixed);
   draw('noAAstill',fixed,false,true);
   draw('fxaa',{...fixed,aa:'fxaa'});
   draw('rt',{...fixed,rt:1});
   draw('rtHigh',{...fixed,rt:2});
   draw('rtAo',{...fixed,rt:2,ao:1.75});
   draw('ao',{...fixed,ao:1.75});
   draw('highlights',{...fixed,shoulder:0});
   draw('volumeOff',fixed,false,false,0,3,{volumeGain:0});
   for(const [name,k] of Object.entries({grain:2,exposure:.61,sharpness:0,bloom:0,dof:2,vignette:0,
     saturation:0,contrast:.7,temperature:-.9,vibrance:.66,lift:.5,highlight:-.85,
     threshold:.28,clarity:1.25,airSamples:8})){
     draw(name,{...fixed,[name]:k});
   }
   draw('lensSamples',{...fixed,dof:2,lensSamples:48});
   draw('contactLow',{...fixed,sunContacts:1,contactSamples:6});
   draw('contactHigh',{...fixed,sunContacts:1,contactSamples:24});
   for(const aa of ['off','fxaa','taa','taa+']){
     for(const motionBlur of [0,2]){
       const opt={...fixed,aa,motionBlur};
       draw('',opt,false,false,0,2.9);
       draw('',opt,true,false,-.188,2.98);
       draw(aa+'-'+motionBlur,opt,true,false,0,3);
     }
   }
   draw('photo',{aa:'taa+',rt:2},false,true);
   draw('space',{aa:'fxaa',rt:2},false,false,0,3,{vacuum:true,cockpit:true,heroSize:[10,5,6]});
   draw('deep',{aa:'taa',rt:2},true,false,0,3,{submerged:21});
   size(512,288,4);
   draw('msaa',{aa:'taa+',rt:2},true,false,0,3.02);
   size(517,291,0);
   draw('odd',{aa:'taa+',rt:2},true,false,0,3.04);
   size(512,288,0);
   draw('restored',fixed);
   // Translate the camera and the actor together. A strip of fine
   // detail attached to the actor must stay sharp. The same detail on
   // a wall must still respond to camera motion.
   const walking={heroSize:[1.1,2,.84],walker:{pace:1,holstered:true}};
   const maskChecks={};
   function stripeCheck(label,x,y,z,scale,config){
     scene.clear();scene.add(hero);hero.clear();
     for(let i=-5;i<=5;i++){
       const strip=box(x+.04*i*scale,y,z,.0401*scale,.28*scale,.03*scale,i%2?0x141414:0xf6f6f6);
       if(label!=='wall')hero.add(strip);
     }
     for(const motionBlur of [0,2]){
       const opt={...fixed,bloom:0,motionBlur};
       hero.position.x=-.184;
       draw('',opt,false,false,-.184,2.9,config);
       draw('',opt,true,false,-.184,2.98,config);
       hero.position.x=0;
       draw('stripe'+motionBlur,opt,true,false,0,3,config);
     }
     maskChecks[label]=difference(frames.stripe0,frames.stripe2).pixels;
     delete frames.stripe0;delete frames.stripe2;
   }
   stripeCheck('oldHead',0,1.72,.1,1,{heroSize:walking.heroSize});
   stripeCheck('head',0,1.72,.1,1,walking);
   stripeCheck('palm',.37,1.05,.56,1,walking);
   stripeCheck('wall',1.72,1.72,.1,1,walking);
   stripeCheck('nearHand',0,2.36,5.64,.065,{...walking,eyeView:true});
   stripeCheck('nearWall',0,2.17,5,.15,{...walking,eyeView:true});
   if(gpu){await r.backend.device.queue.onSubmittedWorkDone();await new Promise(f=>setTimeout(f,45))}
   else{const status=r.getContext().getError();if(status)issues.push('gl error '+status)}
   function difference(a,b){
     let diff=0,amount=0,max=0;
     for(let i=0;i<a.length;i++){
       if(i%4===3)continue;
       const v=Math.abs(a[i]-b[i]);diff+=v;max=Math.max(max,v);amount+=v>0;
     }
     return {pixels:amount,peak:max,avg:+(diff/(a.length*.75)).toFixed(5)};
   }
   const deltas={},peaks={};
   for(const [name,pixels] of Object.entries(frames)){
     let peak=0;
     for(let i=0;i<pixels.length;i+=4)peak=Math.max(peak,pixels[i],pixels[i+1],pixels[i+2]);
     peaks[name]=peak;
     if(name!=='raw'&&name!=='odd'){
       const against=name==='lensSamples'?'dof':name==='contactHigh'?'contactLow':name.endsWith('-2')?name.slice(0,-1)+'0':name==='rtAo'?'rtHigh':name==='rtHigh'?'rt':'raw';
       deltas[name]=difference(pixels,frames[against]);
     }
   }
   return {counts,deltas,peaks,issues,shots,maskChecks};
 },{gpu,save:!!save});
 if(save)for(const [key,image] of Object.entries(data.shots))writeFileSync(join(save,name+'-'+key+'.png'),Buffer.from(image,'base64'));
 await page.close();
 console.log(name,data.deltas,data.maskChecks);
 const {oldHead,head,palm,wall,nearHand,nearWall}=data.maskChecks;
 assert(oldHead>100&&wall>100&&nearWall>100,'background motion missing');
 assert(head<oldHead*.04&&palm<oldHead*.04&&nearHand<nearWall*.04,'character shutter smear');
 assert.deepEqual(data.issues,[]);
 assert.equal(errors.length,0,errors[0]);
 assert.equal(data.counts.noAAstill,1);
 assert.equal(data.counts.photo,4);
 for(const [name,peak] of Object.entries(data.peaks))assert.ok(peak>20,name+' empty');
 for(const [name,delta] of Object.entries(data.deltas)){
   if(['restored','noAAstill','off-0'].includes(name))assert.equal(delta.peak,0,name);
   else assert.ok(delta.pixels>24,name+' had no measurable effect');
 }
}
try{
 if(!process.argv.includes('--gpu'))await exercise(false);
 if(!process.argv.includes('--gl'))await exercise(true);
}finally{
 await browser.close();rmSync(dir,{recursive:true,force:true});
}
