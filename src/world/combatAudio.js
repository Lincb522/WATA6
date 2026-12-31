// Short non-musical Foley, all routed through the game's existing FX bus.
// Layer timings are in seconds. Random buffer offsets keep bursts decorrelated.
export function combatAudio(api){
 let audio,noise
 return (type,volume=1,pan=0)=>{
   const graph=api.sound()
   if(!graph)return
   const {ctx,bus}=graph
   if(audio!==ctx){
     audio=ctx;noise=ctx.createBuffer(1,ctx.sampleRate*1.13,ctx.sampleRate)
     const samples=noise.getChannelData(0)
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   }
   const now=ctx.currentTime,tune=.967+.066*Math.random()
   let destination=bus
   if(pan&&ctx.createStereoPanner){
     destination=ctx.createStereoPanner();destination.pan.value=Math.max(-1,Math.min(1,pan));destination.connect(bus)
   }
   function layer(duration,level,hz,end,delay=0,tone=false,mode='lowpass',attack=.0014){
     const t=now+delay,g=ctx.createGain(),s=tone?ctx.createOscillator():ctx.createBufferSource()
     g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level*volume,t+attack)
     g.gain.exponentialRampToValueAtTime(.0001,t+duration)
     g.connect(destination)
     if(tone){
       s.frequency.setValueAtTime(hz*tune,t);s.frequency.exponentialRampToValueAtTime(end*tune,t+duration*.61);s.connect(g)
       s.start(t)
     }else{
       s.buffer=noise
       const f=ctx.createBiquadFilter();f.type=mode;f.frequency.setValueAtTime(hz*tune,t)
       f.frequency.exponentialRampToValueAtTime(end*tune,t+duration*.62)
       s.connect(f).connect(g)
       s.start(t,.29*Math.random())
     }
     s.stop(t+duration+.001)
   }
   const ring=(hz,delay=0,gain=.058,duration=.112)=>layer(duration,gain,hz,hz*.94,delay,true)
   const click=(d,v=.19)=>{layer(.063,v,7300,640,d);ring(2320,d,.05,.029)}
   if(type==='arrow'){
     layer(.11,.16,3400,810);ring(435,.014,.066,.185);ring(642,.015,.036,.15)
   }else if(type==='siren'){
     layer(.64,.33,550,1180,0,true);layer(.61,.34,1190,555,.6,true)
   }else if(type==='radio'){
     layer(.09,.22,4700,1700);ring(860,.06,.32,.09);ring(1240,.17,.3,.16)
   }else if(type==='shotgun'||type==='pistol'){
     const heavy=type==='shotgun'
     // Short mechanical crack, chamber resonance and separate outdoor returns.
     layer(.041,.49,13500,2160,0,false,'highpass',.0006)
     layer(heavy?.37:.207,.58,heavy?7800:10600,heavy?158:387,.001)
     layer(heavy?.36:.22,.265,heavy?136:236,heavy?35:62,.002,true)
     layer(heavy?.385:.192,.24,heavy?921:1860,186,.008,false,'bandpass')
     layer(.17,.135,3840,678,.058)
     layer(heavy?.61:.38,heavy?.185:.119,1470,85,.118,false,'lowpass',.016)
     if(heavy)layer(.48,.062,2240,131,.266)
     else click(.069,.081)
   }else if(type==='case'||type==='hull'){
     const brass=type==='case'
     click(0,.127);ring(brass?3820:1130,0,.093,.183);ring(brass?5260:1750,.102,.068)
   }else if(type==='load'||type==='pump'){
     click(0);layer(.124,.208,1170,5220,.029,false,'bandpass')
     if(type==='pump')layer(.17,.129,258,88,.031,true)
   }else if(type==='lock'){
     click(0,.26);layer(.086,.122,579,203,.016,true);click(.044,.112)
   }else if(type==='shell'){click(0);ring(1090,.022,.084,.092)}
   else if(type==='dry'){
     click(0,.091);layer(.038,.063,680,306,.012,true)
   }else if(type==='contact'||type==='precision'){
     const high=type==='precision'
     layer(.093,.18,2680,338,0,false,'bandpass')
     ring(high?2810:1470,0,.091,.046)
     if(high)ring(3610,.025,.078,.075)
   }else if(type==='confirm'){
     layer(.128,.17,2160,230);layer(.092,.135,193,63,0,true)
     ring(2120,.024,.042,.058)
   }
   else if(type==='bat'){
     layer(.212,.138,287,3140,.006,false,'bandpass',.108)
     layer(.197,.103,881,148,.072,false,'lowpass',.051)
   }else if(type==='glass'){
     for(let i=0;i<4;i++)ring(2840+675*i,.009*i,.054,.177)
     layer(.17,.16,9800,1710)
   }else if(type==='metal'){
     layer(.108,.214,7490,1330);ring(1160,.006,.081,.178);ring(3720,.018,.076,.147)
   }else if(type==='wood'){
     layer(.127,.271,3380,144);layer(.157,.148,297,96,.003,true);click(.049,.073)
   }else if(type==='stone')layer(.163,.28,4620,257)
   else if(type==='step')layer(.132,.178,1050,85)
   else if(type==='bubbles'){
     layer(.56,.14,380,108,.04,false,'lowpass',.081)
     for(let i=0;i<6;i++){
       const pitch=332+Math.random()*613
       layer(.064,.028,pitch,pitch*1.38,i*.061+Math.random()*.024,true)
     }
   }
   else if(type==='inhale'){
     layer(.36,.23,380,1280,0,false,'bandpass',.086)
     layer(.46,.157,1250,330,.14,false,'bandpass',.12)
     layer(.32,.072,520,130,.1,false,'lowpass',.089)
   }
   else if(type==='splash'){
     layer(.21,.16,420,108,.009,false,'lowpass',.032)
     layer(.39,.14,7900,590,0,false,'bandpass',.054)
     layer(.336,.084,5200,1300,.071,false,'bandpass',.073)
   }
   else{layer(.134,.15,1630,90);layer(.103,.09,178,64,0,true)}
 }
}
