// node prepare-bgm.mjs [id ...]
// WAV masters stay untouched. Each M4A is replaced only after decoding it
// and verifying its sample count, EBU R128 loudness and true peak.
import {spawnSync} from 'node:child_process';
import {mkdirSync,readdirSync,renameSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=dirname(fileURLToPath(import.meta.url));
const masters=join(root,'bgm-masters'),destination=join(root,'sound','bgm');
const SR=48000,HOP=480,AAC=1024,TAU=Math.PI*2;
const {sin,cos,sqrt,min,max,abs,ceil,floor,round,log2,log10}=Math;
const clamp=(v,a,b)=>max(a,min(b,v));
const db=x=>20*log10(max(x,1e-10));
const fmt=x=>x.toFixed(2);
// Reference sound/score.m4a measures about -15.7 LUFS and -4.2 dBTP.
// Use constant gain, with a safety limiter only for high-crest masters.
const TARGET=-15.8,MAX_PEAK=-1.5;
const raw=['-f','f32le','-ar',String(SR),'-ac','2','-i','pipe:0'];
function ffmpeg(args,input,level='error'){
 const result=spawnSync('ffmpeg',['-hide_banner','-nostats','-nostdin','-loglevel',level,...args],{
   input,maxBuffer:192*1024*1024
 });
 if(result.error)throw result.error;
 if(result.status!==0)throw new Error(result.stderr.toString().trim().slice(-1600));
 return result;
}
function readPCM(file){
 const {stdout}=ffmpeg(['-i',file,'-map','0:a:0','-ar',String(SR),'-ac','2','-f','f32le','pipe:1']);
 if(stdout.byteLength<SR*8*8)throw new Error('The WAV must contain at least eight seconds of sound.');
 return new Float32Array(stdout.buffer,stdout.byteOffset,stdout.byteLength/4);
}
function meter(input,file){
 const params=file?['-i',file]:raw;
 const result=ffmpeg([...params,'-map','0:a:0','-af','ebur128=peak=true:framelog=verbose',
   ...(file?['-f','f32le','pipe:1']:['-f','null','-'])],input,'info');
 const log=result.stderr.toString().split('Summary:').at(-1);
 const loudness=Number(log.match(/\bI:\s*([-\d.]+) LUFS/)?.[1]);
 const peak=Number(log.match(/\bPeak:\s*([-\d.]+) dB/)?.[1]);
 if(!Number.isFinite(loudness+peak)||loudness<=-70)throw new Error('No measurable audio in track.');
 return {loudness,peak,length:result.stdout.byteLength/8};
}

// A mono analysis copy at 12 kHz, 85 ms Hann windows spread 10 ms apart.
// Keep the production audio stereo and at its original 48 kHz throughout.
const N=1024;
const reverse=Uint16Array.from({length:N},(_,i)=>{
 let n=0;for(let k=0;k<10;k++,i>>=1)n=(n<<1)|(i&1);return n;
});
const win=Float32Array.from({length:N},(_,i)=>.5-.5*cos(TAU*i/N));
const reCos=Float32Array.from({length:N/2},(_,i)=>cos(TAU*i/N));
const imSin=Float32Array.from({length:N/2},(_,i)=>-sin(TAU*i/N));
const bands=20;
const bin=Int8Array.from({length:N/2},(_,i)=>clamp(floor(3*log2(max(1,i)/4)),0,bands-1));
const note=Int8Array.from({length:N/2},(_,i)=>(120+round(12*log2(max(i,1)*12000/N/440)))%12);
function fft(r,im){
 for(let half=1;half<N;half*=2){
   const stride=N/(2*half);
   for(let block=0;block<N;block+=half*2)for(let j=0;j<half;j++){
     const a=block+j,b=a+half,k=stride*j;
     const x=reCos[k]*r[b]-imSin[k]*im[b],y=imSin[k]*r[b]+reCos[k]*im[b];
     r[b]=r[a]-x;im[b]=im[a]-y;
     r[a]+=x;im[a]+=y;
   }
 }
}
function analyse(pcm){
 const n=floor(pcm.length/2/HOP),mono=new Float32Array(floor(pcm.length/8)+N);
 const energy=new Float32Array(n),flux=new Float32Array(n);
 const spec=new Float32Array(n*bands),key=new Float32Array(n*12);
 const r=new Float32Array(N),im=new Float32Array(N),prev=new Float32Array(N/2);
 const downsamp=pcm.length-7;
 for(let i=0;i<downsamp;i+=8){
   let a=0,b=0;
   for(let j=i;j<i+8;j+=2){a+=pcm[j];b+=pcm[j+1]}
   mono[(i>>3)+(N>>1)]=.125*(a+b);
 }
 for(let i=0;i<n;i++){
   const offset=i*HOP*2;
   let e=0;
   for(let j=offset;j<offset+HOP*2;j++)e+=pcm[j]*pcm[j];
   energy[i]=db(sqrt(e/(HOP*2)));
   for(let j=0;j<N;j++)r[reverse[j]]=win[j]*mono[i*(HOP>>2)+j];
   im.fill(0);fft(r,im);
   const s=i*bands,c=i*12;
   let f=0;
   for(let j=3;j<N/2;j++){
     const mag=sqrt(r[j]*r[j]+im[j]*im[j]);
     const comp=Math.log1p(mag*2);
     f+=max(0,comp-prev[j]);
     prev[j]=comp;
     spec[s+bin[j]]+=mag*mag;
     if(j>=12&&j<228)key[c+note[j]]+=mag;
   }
   flux[i]=f;
   for(const [a,o,length] of [[spec,s,bands],[key,c,12]]){
     let sum=1e-9;
     for(let j=o;j<o+length;j++){a[j]=sqrt(a[j]);sum+=a[j]*a[j]}
     const scale=1/sqrt(sum);
     for(let j=o;j<o+length;j++)a[j]*=scale;
   }
 }
 // Local onset contrast rejects slow score builds and sustained chords.
 const pulse=new Float32Array(n);
 for(let i=1;i<n-2;i++){
   const a=max(0,i-11),b=min(n,i+12);
   let mean=0;
   for(let j=a;j<b;j++)mean+=flux[j];
   pulse[i]=max(0,flux[i]-mean/(b-a));
 }
 const bed=energy.slice().sort()[floor(n*.65)];
 let first=0,last=n-1;
 while(first<last&&energy[first]<bed-26)first++;
 while(last>first&&energy[last]<bed-26)last--;
 first+=4;last-=4;
 if(last-first<700||bed < -82)throw new Error('Insufficient active music to form a loop.');
 return {spec,key,energy,pulse,bed,first,last};
}

function beatPeriod({pulse,first,last}){
 const corr=new Float32Array(850);
 let mean=0;
 for(let i=first;i<last;i++)mean+=pulse[i]/(last-first);
 for(let lag=28;lag<corr.length;lag++){
   let dot=0,a=0,b=0;
   for(let i=first;i<last-lag;i++){
     const x=pulse[i]-mean,y=pulse[i+lag]-mean;
     dot+=x*y;a+=x*x;b+=y*y;
   }
   corr[lag]=dot/sqrt(1e-15+a*b);
 }
 const at=x=>corr[floor(x)]*(1-(x%1))+corr[ceil(x)]*(x%1);
 let period=50,confidence=0;
 for(let n=310;n<=965;n++){
   const q=n*.1;
   const score=(at(q)*.34+at(q*2)*.23+at(q*3)*.1+at(q*4)*.2+at(q*8)*.13)
     *(1-.246*abs(log2(q/51)));
   if(score>confidence){confidence=score;period=q}
 }
 // Extend the baseline to reduce cumulative timing error over 40+ seconds.
 let acc=0,mass=0;
 for(let i=1;i*period<min(808,(last-first)*.4);i++){
   const guess=i*period;
   let best=round(guess);
   for(let j=best-3;j<guess+3;j++)if(corr[j]>corr[best])best=j;
   const weight=max(0,corr[best]-.034)*i;
   acc+=best*weight;mass+=i*weight;
 }
 return {beat:mass?acc/mass:period,confidence};
}

// Search the outer ends of the active recording only. Compare whole phrases
// instead of just matching two zero crossings. Strong rhythmic evidence
// favours a whole-bar loop. Free-tempo material uses a longer tonal overlap.
function splicePoints(analysis){
 const {spec,key,energy,pulse,bed,first,last}=analysis;
 const {beat,confidence}=beatPeriod(analysis),rhythm=clamp((confidence-.064)*3.61,0,1);
 const length=last-first,range=min(855,floor(.211*length));
 const fades=[...new Set([2,3,4].map(n=>round(clamp(beat*(n+.56*(1-rhythm)),68,min(195,range*.52)))))];
 function loss(a,b,f){
   let level=0,shape=0,dot=0,x2=0,y2=0,quiet=0,samples=0;
   for(let j=1;j<f;j+=4){
     const x=a+j,y=b+j;
     let same=0,pitch=0;
     for(let k=0;k<bands;k++)same+=spec[x*bands+k]*spec[y*bands+k];
     for(let k=0;k<12;k++)pitch+=key[x*12+k]*key[y*12+k];
     level+=min(abs(energy[x]-energy[y]),22);
     quiet+=max(0,bed-11-min(energy[x],energy[y]));
     shape+=(1-same)*1.57+(1-pitch)*.931;
     dot+=pulse[x]*pulse[y];x2+=pulse[x]**2;y2+=pulse[y]**2;
     samples++;
   }
   const near=q=>abs(q-round(q));
   const match=dot/sqrt(1e-9+x2*y2);
   const beats=(b-a)/beat;
   const phrase=.172*near(beats* .25)+.553*near(beats);
   const trim=length-b+a;
   return (shape+.024*level+.047*quiet)/samples+
      (.103+.171*rhythm)*(1-match)+rhythm*phrase+
      .198*(trim/range)**2+.04*abs(f-(177-67*rhythm))/109;
 }
 // Keep the strongest entrance for each candidate duration, then refine
 // both ends independently at 10 ms resolution.
 const byLength=new Map();
 for(const f of fades)for(let cut=f+4;cut<=range;cut+=2){
   const d=length-cut;
   for(let a=first;a<=first+cut-f;a+=4){
     const b=a+d,value=loss(a,b,f);
     if(value<(byLength.get(d)?.value??Infinity))byLength.set(d,{a,b,f,value});
   }
 }
 let best={value:Infinity};
 for(const q of [...byLength.values()].sort((a,b)=>a.value-b.value).slice(0,24)){
   for(let i=-4;i<=4;i++)for(let j=-5;j<=5;j++){
     const a=q.a+i,b=q.b+j,f=q.f;
     if(a<first||b+f>last||length-b+a>range)continue;
     const value=loss(a,b,f);
     if(value<best.value)best={a,b,f,value};
   }
 }
 return {...best,beat,confidence};
}

// Refine within a single onset. A weighted stereo correlation avoids
// cancelling the kick or bass at the middle of the equal-power dissolve.
function align(pcm,q){
 const a=q.a*HOP,b=q.b*HOP,n=q.f*HOP;
 let delta=0,correlation=0,top=-Infinity;
 function test(shift,step){
   let dot=0,aa=0,bb=0;
   for(let j=0;j<n;j+=step){
     const x=(j+a)*2,y=(j+b+shift)*2;
     const weight=1-abs(2*j/n-1);
     const l=pcm[x],r=pcm[x+1],m=pcm[y],s=pcm[y+1];
     dot+=(l*m+r*s)*weight;
     aa+=(l*l+r*r)*weight;bb+=(m*m+s*s)*weight;
   }
   const rho=dot/sqrt(1e-18+aa*bb);
   const value=rho-.103*(shift/595)**2;
   if(value>top){top=value;delta=shift;correlation=rho}
 }
 for(let d=-624;d<=624;d+=6)test(d,11);
 const center=delta;
 top=-Infinity;
 for(let d=center-6;d<=center+6;d++)test(d,1);
 return {a,b:b+delta,n,correlation};
}
function crossfade(pcm,{a,b,n,correlation}){
 const length=b-a,out=new Float32Array(2*length);
 out.set(pcm.subarray(2*(a+n),2*b));
 for(let j=0;j<n;j++){
   const u=j/(n-1),x=.25*TAU*u*u*(3-2*u);
   const back=cos(x),front=sin(x),balance=1/sqrt(1+2*back*front*clamp(correlation,0,1));
   for(let ch=0;ch<2;ch++){
     out[(length-n+j)*2+ch]=balance*(pcm[2*(b+j)+ch]*back+pcm[2*(a+j)+ch]*front);
   }
 }
 return out;
}

// Move the packet boundary into a quiet, stable interval, away from the
// actual musical edit. Minimize the sum of both channels at the cut.
function boundary(pcm){
 let best=Infinity,frame=0;
 const count=min(29000,pcm.length/12|0);
 let power=0;
 for(let i=0;i<1536;i++)power+=pcm[i]**2;
 for(let i=768;i<count*2;i+=2){
   for(let j=i-768;j<i-766;j++)power+=pcm[j+1536]**2-pcm[j]**2;
   const edge=pcm[i]**2+pcm[i+1]**2;
   const slope=(pcm[i+2]-pcm[i-2])**2+(pcm[i+3]-pcm[i-1])**2;
   const value=power/1536+2.4*edge+.41*slope;
   if(value<best){best=value;frame=i/2}
 }
 return frame;
}

// The AAC encoder works in 1024-frame packets. Retime the entire loop by
// at most half a packet rather than dropping part of a beat or padding it
// with silence. A 32-tap circular sinc kernel preserves the wrap samples.
const taps=32,phases=1024;
const kernels=Array.from({length:phases},(_,p)=>{
 const coeff=Float32Array.from({length:taps},(_,k)=>{
   const x=k-(taps/2-1)-p/phases;
   const window=.42+.5*cos(TAU*x/taps)+.08*cos(2*TAU*x/taps);
   return window*(x===0?1:sin(Math.PI*x)/(Math.PI*x));
 });
 const sum=coeff.reduce((a,b)=>a+b,0);
 return coeff.map(x=>x/sum);
});
function packetize(pcm){
 const n=pcm.length/2,total=round(n/AAC)*AAC,ratio=n/total,cut=boundary(pcm);
 const samples=new Float32Array((n+taps)*2),offset=(taps/2-1)*2;
 samples.set(pcm.subarray(n*2-offset));
 samples.set(pcm,offset);samples.set(pcm.subarray(0,2*taps-offset),n*2+offset);
 const out=new Float32Array(total*2);
 for(let j=0;j<total;j++){
   let x=cut+j*ratio;
   if(x>=n)x-=n;
   const k=floor(x),window=kernels[floor((x-k)*phases)];
   let left=0,right=0;
   for(let i=0;i<taps;i++){
     left+=window[i]*samples[(k+i)*2];right+=window[i]*samples[(k+i)*2+1];
   }
   // A sub-millisecond taper protects against MDCT pre-echo at the cut.
   const ramp=min(j,total-1-j,45)/45;
   out[2*j]=left*ramp;out[2*j+1]=right*ramp;
 }
 return Buffer.from(out.buffer);
}

const spaceTracks=new Set('shuttle rocket rover capsule starliner probe sailship interceptor saucer moonbuggy crawler hopper drill starship'.split(' '))
function encode(samples,file,target=TARGET){
 const before=meter(samples);
 const frames=samples.byteLength/8;
 let gain=target-before.loudness,ceiling=-2.32;
 for(let attempt=0;attempt<3;attempt++){
   const filters=['volume='+gain.toFixed(4)+'dB:precision=double'];
   if(before.peak+gain>ceiling){
     filters.push('aresample=96000',
       'alimiter=limit='+(10**(ceiling/20)).toFixed(6)+':attack=5:release=101:level=false:latency=1',
       'aresample=48000','apad=whole_len='+frames,'atrim=end_sample='+frames);
   }
   ffmpeg([...raw,'-map','0:a:0','-map_metadata','-1','-af',filters.join(','),
     '-c:a','aac','-profile:a','aac_low','-b:a','128k','-ar',String(SR),'-ac','2',
     '-movie_timescale',String(SR),'-use_editlist','1','-movflags','+faststart','-y',file],samples);
   const out=meter(undefined,file);
   if(out.length!==frames)throw new Error('Unexpected decoded length '+out.length+', expected '+frames);
   const error=target-out.loudness;
   if(out.peak<=MAX_PEAK&&abs(error)<=.4)return out;
   if(out.peak>MAX_PEAK)ceiling+=MAX_PEAK-out.peak-.34;
   gain+=clamp(error,-1.2,1.2);
 }
 throw new Error('Loudness or true peak outside tolerance after three passes.');
}

function prepare(id,filename){
 const pcm=readPCM(join(masters,filename));
 const q=splicePoints(analyse(pcm));
 const splice=align(pcm,q),loop=packetize(crossfade(pcm,splice));
 const temp=join(destination,'.'+id+'.'+process.pid+'.m4a');
 try{
   const level=encode(loop,temp,spaceTracks.has(id)?-24.3:TARGET);
   renameSync(temp,join(destination,id+'.m4a'));
   const bpm=q.confidence>.109?(6000/q.beat).toFixed(1)+' BPM est.':'free timing';
   console.log(id+'  '+fmt(level.length/SR)+' s  '+bpm+
     '  blend '+fmt(splice.n/SR)+' s at '+fmt(splice.b/SR)+' → '+fmt(splice.a/SR)+
     '  '+level.loudness.toFixed(1)+' LUFS  '+level.peak.toFixed(1)+' dBTP');
 }finally{rmSync(temp,{force:true})}
}

function main(){
 let files;
 try{files=readdirSync(masters,{withFileTypes:true})}
 catch(err){if(err.code!=='ENOENT')throw err;files=[]}
 const available=new Map(files.filter(e=>e.isFile()&&/^[a-z0-9_-]+\.wav$/i.test(e.name))
   .map(e=>[e.name.slice(0,-4),e.name]));
 const ids=[...new Set(process.argv.slice(2))];
 if(!ids.length)ids.push(...[...available.keys()].sort());
 if(!ids.length)throw new Error('No WAV files found in '+masters);
 const missing=ids.filter(id=>!available.has(id));
 if(missing.length)throw new Error('Missing master WAV for '+missing.join(', '));
 mkdirSync(destination,{recursive:true});
 for(const id of ids){
   try{prepare(id,available.get(id))}
   catch(err){console.error(id+'  '+err.message);process.exitCode=1}
 }
}
try{main()}catch(err){console.error(err.message);process.exitCode=1}
