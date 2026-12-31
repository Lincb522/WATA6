import {chromium} from 'playwright-core';
import {build} from 'esbuild';
import {createWriteStream,readFileSync,readdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
const {outputFiles}=await build({stdin:{contents:"import {speakerBus} from './src/surround.js';import {createFoley} from './src/foley.js';Object.assign(window,{speakerBus,createFoley});",resolveDir:process.cwd()},write:false,bundle:true,format:'iife'});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage();await page.addScriptTag({content:outputFiles[0].text});
const codec=spawn('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar','48000','-ac','6','-channel_layout','5.1','-i','-','-c:a','eac3','-b:a','640k','-movflags','+faststart','sound/film51.mp4'],{stdio:['pipe','inherit','inherit']});
const done=new Promise((ok,fail)=>codec.on('exit',c=>c?fail(c):ok()));
await page.exposeFunction('appendMix',async str=>{if(!codec.stdin.write(Buffer.from(str,'base64')))await new Promise(resolve=>codec.stdin.once('drain',resolve))});
const stats=await page.evaluate(async input=>{
 const ac=new OfflineAudioContext(6,48000*48,48000),bus=window.speakerBus(ac,ac.destination,true);
 const song=ac.createBufferSource();
 song.buffer=await ac.decodeAudioData(Uint8Array.from(atob(input),c=>c.charCodeAt(0)).buffer);
 const level=ac.createGain();song.connect(level).connect(bus.score);
 level.gain.setValueAtTime(0,0);level.gain.linearRampToValueAtTime(1.12,.07);level.gain.setValueAtTime(1.12,46.5);level.gain.linearRampToValueAtTime(0,48);
 song.start(0);window.createFoley(ac,bus.fx,bus).start();
 const mix=await ac.startRendering(),channels=[0,1,2,3,4,5].map(i=>mix.getChannelData(i));
 for(let i=0;i<48;i++){
    const frame=new Float32Array(48000*6);
    for(let p=0;p<48000;p++)for(let l=0;l<6;l++)frame[p*6+l]=channels[l][i*48000+p];
    let u8=new Uint8Array(frame.buffer),s='';
    for(let j=0;j<u8.length;j+=16384)s+=String.fromCharCode(...u8.subarray(j,j+16384));
    await window.appendMix(btoa(s))
 }
 return channels.map(c=>({peak:c.reduce((a,b)=>Math.max(a,Math.abs(b)),0),rms:Math.sqrt(c.reduce((a,b)=>a+b*b,0)/c.length)}));
},readFileSync('sound/'+readdirSync('sound').find(f=>f.endsWith('.wav'))).toString('base64'));
codec.stdin.end();await done;console.table(stats);await browser.close();
