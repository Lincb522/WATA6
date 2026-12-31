// PREVIEW=1 node render.mjs   renders the four-second storm and bell test.
// node render.mjs             renders the complete 48-second film (FPS=24 or 30).
import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {appendFileSync,copyFileSync,mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const dir=dirname(fileURLToPath(import.meta.url));
const preview=process.env.PREVIEW==='1',fps=Number(process.env.FPS||24);
assert([24,30].includes(fps),'FPS must be 24 or 30');
const uhd=process.env.UHD==='1';
const params={fps,width:uhd?3840:1920,height:uhd?2160:1080,start:preview?16:0,duration:preview?4:48};
const destination=join(dir,preview?'test/export/storm-'+fps+'fps.mp4':'WATA6-'+(uhd?'4K':'1080p')+'.mp4');
const score=readdirSync(join(dir,'sound')).find(n=>n.endsWith('.wav'));
assert(score,'Original score WAV not found in sound/');
const temp=mkdtempSync(join(tmpdir(),'pelican-film-'));
const video=join(temp,'film.h264'),audio=join(temp,'mix.f32'),movie=join(temp,'film.mp4');
const pagePath=join(temp,'index.html');
const started=Date.now();
let browser;

try {
  // A local secure context is required for VideoEncoder. Only stage assets
  // and the dummy controls used by the shared weather cue sheet are loaded.
  writeFileSync(pagePath,`<!doctype html><meta charset="utf-8"><canvas></canvas>
    <div hidden id="skyMenu"><button id="weather"></button>
    <button id="weatherAuto"></button><div id="weatherGrid"></div></div>
    <script src="scene.js"></script>`);
  await build({stdin:{resolveDir:dir,contents:`
      import {stage,ready} from './src/stage.js';
      import {filmCamera} from './src/camera.js';
      import {weatherControls} from './src/weatherControls.js';
      import {speakerBus} from './src/surround.js';
      import {createFoley} from './src/foley.js';
      import {createWeatherAudio} from './src/weatherAudio.js';
      import score from ${JSON.stringify('./sound/'+score)};
      const weather=weatherControls({tools(){},toast(){},gesture(){}});
      Object.assign(window,{stage,ready,filmCamera,weather,speakerBus,createFoley,createWeatherAudio,score});
    `},loader:{'.wav':'binary'},bundle:true,format:'iife',outfile:join(temp,'scene.js')});

  browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--allow-file-access-from-files'
  ]});
  const page=await browser.newPage({viewport:{width:params.width,height:params.height},reducedMotion:'no-preference'});
  const messages=[];
  page.on('pageerror',e=>messages.push(String(e)));
  page.on('console',m=>{
    if(m.type()==='error')messages.push(m.text());
    else if(m.type()==='log')console.log(m.text());
  });
  await page.exposeFunction('saveBytes',(track,encoded)=>{
    appendFileSync(track==='video'?video:audio,Buffer.from(encoded,'base64'));
  });
  await page.goto(pathToFileURL(pagePath).href);
  await page.evaluate(async ({fps,width,height,start,duration})=>{
    if(!window.isSecureContext||!window.VideoEncoder)throw Error('Local Chrome lacks WebCodecs VideoEncoder');
    const config={codec:width>2000?'avc1.640033':'avc1.640029',width,height,framerate:fps,latencyMode:'realtime',
      bitrate:width>2000?84_000_000:30_000_000,bitrateMode:'variable',avc:{format:'annexb'}};
    if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('H.264 configuration unavailable');
    await window.ready;
    const canvas=document.querySelector('canvas'),scene=window.stage(canvas);
    scene.size(width,height,4);
    const gl=scene.renderer.getContext();
    const total=duration*fps,stamp=n=>Math.round(n*1e6/fps);
    const frames=Array.from({length:(start+duration)*fps},(_,i)=>window.weather.sample(i/fps,true));
    function send(track,bytes) {
      let b='';
      for(let i=0;i<bytes.length;i+=16384)b+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return window.saveBytes(track,btoa(b));
    }

    // Schedule the entire cue sheet against the same times used below for
    // every visual frame. Pre-roll gives a mid-film preview the correct tails.
    const sr=48000,ac=new OfflineAudioContext(6,sr*(start+duration),sr);
    const bus=window.speakerBus(ac,ac.destination,true);
    const source=ac.createBufferSource(),level=ac.createGain();
    source.buffer=await ac.decodeAudioData(window.score.slice().buffer);
    source.connect(level).connect(bus.score);
    level.gain.setValueAtTime(0,0);
    level.gain.linearRampToValueAtTime(1.12,.072);
    level.gain.setValueAtTime(1.12,46.5);
    level.gain.linearRampToValueAtTime(0,48);
    source.start(0);
    window.createFoley(ac,bus.fx,bus).start(0);
    let t=0;
    const clock=new Proxy(ac,{get(target,key){
      if(key==='currentTime')return t;
      const prop=target[key];
      return typeof prop==='function'?prop.bind(target):prop;
    }});
    const weatherFX=window.createWeatherAudio(clock,bus);
    for(let i=0;i<frames.length;i++){
      t=i/fps;
      weatherFX.update(t,frames[i]);
    }
    const mix=await ac.startRendering(),channels=Array.from({length:6},(_,i)=>mix.getChannelData(i));
    const block=new Float32Array(sr*6),peak=new Float32Array(6);
    for(let sec=0;sec<duration;sec++){
      for(let i=0;i<sr;i++){
        const pos=sec*sr+i;
        const trim=start?Math.min(1,pos/(sr*.025),(duration*sr-pos)/(sr*.32)):1;
        for(let k=0;k<6;k++){
          const x=channels[k][start*sr+pos]*trim;
          peak[k]=Math.max(peak[k],Math.abs(x));
          block[6*i+k]=x;
        }
      }
      await send('audio',new Uint8Array(block.buffer));
    }
    if(peak.some(x=>!Number.isFinite(x)||x<.0001))throw Error('Invalid audio channel');
    console.log('5.1 peaks '+Array.from(peak,x=>x.toFixed(3)).join(' '));

    // The encoder receives the rendered canvas in the same task as stage.show,
    // before the compositor can discard the WebGL drawing buffer.
    let fault,encoded=0,queue=Promise.resolve();
    const encoder=new VideoEncoder({
      error:e=>{fault=e},
      output:chunk=>{
        if(!chunk.byteLength||chunk.timestamp!==stamp(encoded)) {
          fault=Error('Missing or reordered AVC frame at '+encoded);return;
        }
        const bytes=new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);encoded++;
        queue=queue.then(()=>send('video',bytes));
      }
    });
    encoder.configure(config);
    const fade=new OffscreenCanvas(width,height),paint=fade.getContext('2d',{alpha:false});
    for(let i=0;i<total;i++){
      if(fault)throw fault;
      const index=i+start*fps;
      const shot=window.filmCamera(index/fps,width/height);
      scene.show({...shot,weather:frames[index],temporal:true});
      if(gl.isContextLost())throw Error('WebGL context lost at '+i);
      let image=canvas;
      if(i>=total-fps) {
        paint.drawImage(canvas,0,0);
        const opacity=(i-total+fps+1)/fps;
        paint.fillStyle='rgba(0,0,0,'+opacity+')';paint.fillRect(0,0,width,height);
        image=fade;
      }
      const f=new VideoFrame(image,{timestamp:stamp(i),duration:stamp(i+1)-stamp(i),alpha:'discard'});
      try {encoder.encode(f,{keyFrame:i%(fps*2)===0})} finally {f.close()}
      if((i+1)%8===0||i+1===total) {
        await encoder.flush();
        await queue;
        if(fault)throw fault;
        if(encoded!==i+1)throw Error('Encoder dropped frame '+i);
      }
      if((i+1)%(2*fps)===0)console.log('Rendered '+(i+1)+' / '+total);
    }
    encoder.close();
  },params);
  assert.equal(messages.length,0,messages.join('\n'));
  await browser.close(); browser=null;

  // All WebCodecs frames are already in presentation order. Attach exact CFR
  // timestamps, preserve the AVC stream, and derive both tracks from one print.
  const pan='pan=stereo|FL=0.78*FL+0.55*FC+0.55*BL+0.16*LFE|FR=0.78*FR+0.55*FC+0.55*BR+0.16*LFE';
  execFileSync('ffmpeg',['-v','error','-f','h264','-framerate',String(fps),'-i',video,
    '-f','f32le','-ar','48000','-channel_layout','5.1','-i',audio,
    '-map','0:v:0','-map','1:a:0','-map','1:a:0',
    '-c:v','copy','-bsf:v','setts=ts=N/('+fps+'*TB):duration=1/('+fps+'*TB)',
    '-video_track_timescale','90000',
    '-c:a:0','eac3','-b:a:0','640k','-disposition:a:0','default',
    '-metadata:s:a:0','handler_name=Surround 5.1',
    '-c:a:1','aac','-b:a:1','320k','-disposition:a:1','0',
    '-filter:a:1',pan+',alimiter=limit=0.94:level=false:latency=true',
    '-metadata:s:a:1','handler_name=Stereo','-metadata','title=WATA6',
    '-movflags','+faststart',movie],{stdio:'inherit'});
  const {streams:[v,six,stereo]}=JSON.parse(execFileSync('ffprobe',[
    '-v','error','-show_streams','-of','json',movie],{encoding:'utf8'}));
  assert.deepEqual([v.codec_name,v.width,v.height,v.avg_frame_rate],['h264',params.width,params.height,fps+'/1']);
  assert.deepEqual([six.codec_name,six.channels,stereo.codec_name,stereo.channels],['eac3',6,'aac',2]);
  for(const stream of [v,six,stereo]) {
    assert(Math.abs(Number(stream.duration)-params.duration)<.035,'Track duration mismatch');
    assert(Math.abs(Number(stream.start_time))<.035,'Track start offset');
  }

  // Check every decoded frame, not just the WebGL source or encoded chunk count.
  const stride=128*72,frames=fps*params.duration;
  const raw=execFileSync('ffmpeg',['-v','error','-xerror','-i',movie,'-an',
    '-vf','scale=128:72:flags=area,format=gray','-fps_mode','passthrough',
    '-f','rawvideo','pipe:1'],{maxBuffer:(frames+2)*stride});
  assert.equal(raw.length,frames*stride);
  for(let i=0;i<frames;i++){
    const frame=raw.subarray(stride*i,stride*(i+1));
    const range=Math.max(...frame)-Math.min(...frame);
    if(i<frames-1)assert(range>1,'Blank frame '+i);
    else assert(Math.max(...frame)<8,'Missing black fade');
  }
  mkdirSync(dirname(destination),{recursive:true});
  copyFileSync(movie,destination);
  console.log('Verified '+frames+' frames, 5.1 E-AC-3 and stereo AAC in '+((Date.now()-started)/1000).toFixed(1)+' s');
  console.log(destination);
} finally {
  await browser?.close();
  rmSync(temp,{recursive:true,force:true});
}
