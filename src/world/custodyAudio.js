// The picture clock owns the effects, including the camera shutter. Only
// currently audible sounds are created; no timers survive a skipped scene.
const cues=[
 [0,'street',4.62],[.94,'boot'],[1.73,'boot'],[2.51,'boot'],
 [3.2,'chain'],[3.57,'lock'],[3.81,'chain'],
 [4.51,'wheels',6.97],[4.51,'motor',5.79],[5.68,'coast',7.08],
 [4.83,'radio'],[6.62,'brake'],[6.95,'arrival',9.8],
 ...Array.from({length:9},(_,i)=>[7.09+i*.327,'stride',0,i]),
 [8.11,'sliding',9.36],[9.34,'doorstop'],[9.47,'office',15.55],
 [10.41,'paper'],[11.70,'stamp'],[11.95,'release'],[12.74,'paper'],
 [14.38,'shutter']
]

export function custodyAudio(){
 let provider,ctx,bus,out,noise,last=-1
 const active=new Set()
 function pause(){
   out?.disconnect()
   for(const source of active){
     source.onended=null;source.stop();source.disconnect()
   }
   active.clear()
   out=bus=null
 }
 function stop(){pause();provider=null;last=-1}
 function start(sound){stop();provider=sound}
 function connect(graph){
   if(graph.ctx!==ctx){
     ctx=graph.ctx
     noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.713),ctx.sampleRate)
     const samples=noise.getChannelData(0)
     for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
   }
   bus=graph.bus
   out=ctx.createGain();out.gain.value=.72;out.connect(bus)
 }
 function play(name,duration,progress,index){
   const now=ctx.currentTime
   // Non-pitched layers sweep a band of filtered air. Pitched layers
   // model short resonances of metal, rubber, wood and the car's motor.
   function layer(type,hz,end,volume,length,delay=0,pan=0,attack=.002,hold=0){
     const tone=type==='sine'||type==='triangle'
     const src=tone?ctx.createOscillator():ctx.createBufferSource()
     const t=now+delay,gain=ctx.createGain(),filter=tone?null:ctx.createBiquadFilter()
     if(tone)src.type=type
     else{
       src.buffer=noise;src.loop=true;src.connect(filter)
       filter.type=type;filter.Q.value=type==='bandpass'?1.8:.62
     }
     const freq=(filter||src).frequency
     freq.setValueAtTime(hz,t);freq.exponentialRampToValueAtTime(end,t+length*.89)
     gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(volume,t+attack)
     if(hold)gain.gain.setValueAtTime(volume,t+hold)
     gain.gain.exponentialRampToValueAtTime(.00001,t+length)
     ;(filter||src).connect(gain)
     if(pan&&ctx.createStereoPanner){
       const p=ctx.createStereoPanner();p.pan.value=pan;gain.connect(p);p.connect(out)
     }else gain.connect(out)
     active.add(src)
     src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect()}
     if(tone)src.start(t)
     else src.start(t,Math.random()*noise.duration)
     src.stop(t+length+.002)
   }
   const hit=(hz,end,v,l,d=0,p=0)=>layer('sine',hz,end,v,l,d,p)
   const knock=(v,hz=170,d=0,p=0)=>{
     hit(hz,hz*.42,v,.183,d,p)
     layer('lowpass',hz*12,218,v*1.52,.106,d,p)
   }
   const tick=(v,d=0,hz=2400,p=0)=>{
     layer('highpass',1810,6840,v,.041,d,p,.0007)
     hit(hz,hz*.916,v*.66,.071,d,p)
   }
   const bed=(type,hz,end,volume,pan=0)=>layer(type,hz+(end-hz)*progress,end,volume,
     duration,0,pan,Math.min(.092,duration*.16),duration*.83)
   switch(name){
     case 'street':
       bed('lowpass',357,532,.081);bed('bandpass',1060,480,.027,-.44)
       break
     case 'chain':
       for(let i=0;i<3;i++)hit(3377+i*581,3252+i*625,.027-i*.004,.12,.036*i,.15)
       layer('highpass',4900,1547,.029,.108)
       break
     case 'lock':
       for(let i=0;i<3;i++)tick(.08+i*.035,.025*i,1450+i*297,.18)
       hit(1143,1127,.075,.24,.054);tick(.112,.139,3644,.12)
       break
     case 'wheels':
       bed('lowpass',1460,2520,.104);bed('bandpass',478,1290,.053,.45)
       break
     case 'motor':
     case 'coast':{
       const drive=name==='motor',from=drive?79:106,to=drive?137:61
       bed('triangle',from,to,.085)
       bed('triangle',from*2.03,to*2.03,.032)
       bed('bandpass',from*3,to*3,.126)
       break
     }
     case 'radio':
       layer('bandpass',4280,2410,.105,.197,0,-.31)
       tick(.049,.081,870,-.31)
       break
     case 'brake':
       layer('bandpass',873,3061,.148,.43,0,.21,.117)
       layer('sine',1973,1023,.022,.38,0,.21,.149)
       break
     case 'arrival':
       bed('lowpass',691,236,.092);bed('triangle',51,43,.032,-.46)
       break
     case 'boot':
       knock(.052,162,0,.34)
       break
     case 'stride':{
       const side=index%2?-1:1
       knock(.067,156+side*11,0,side*.105)
       knock(.04,191-side*7,.071,side*.45)
       layer('bandpass',2024,643,.056,.164,.045,-side*.37,.013)
       break
     }
     case 'sliding':
       bed('bandpass',660,1590,.089,-.44);bed('bandpass',1032,472,.093,.44)
       bed('triangle',211,262,.017)
       break
     case 'doorstop':knock(.082,128);tick(.047,.045,1434);break
     case 'office':
       bed('bandpass',300,248,.069);bed('lowpass',854,834,.035)
       bed('sine',102,101,.007,.34)
       break
     case 'paper':
       layer('bandpass',2840,1051,.079,.32,0,-.16,.074)
       layer('highpass',2740,6400,.025,.18,.095,.14,.034)
       break
     case 'stamp':knock(.201,221);tick(.094,.011,724);knock(.043,189,.04,-.4);break
     case 'release':tick(.088,0,1247);hit(408,653,.047,.079);break
     case 'shutter':
       tick(.16,0,1742);knock(.074,592,.008);tick(.11,.071,2798)
       layer('bandpass',8173,880,.15,.21,.058)
       layer('triangle',447,241,.029,.227,.08,0,.026)
       break
   }
 }
 function update(t){
   if(!provider)return
   const previous=last;last=t
   try{
     const graph=provider()
     if(!graph?.ctx||!graph.bus||(graph.ctx.state&&graph.ctx.state!=='running')){
       if(out)pause()
       return
     }
     const resume=!out||ctx!==graph.ctx||bus!==graph.bus
     if(resume){pause();connect(graph)}
     for(const [at,name,end,index] of cues){
       if(at>t)continue
       if(end){
         if((resume||previous<at)&&end-t>.03)play(name,end-t,(t-at)/(end-at))
       }else if(previous<at&&t-at<.2)play(name,0,0,index)
     }
   }catch(error){
     stop()
     console.warn('过场音效已关闭',error)
   }
 }
 return {start,update,pause,stop}
}
