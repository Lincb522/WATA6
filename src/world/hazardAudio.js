// These are mechanical/environmental effects. Use the player's existing
// effects bus, and never create or resume an AudioContext from a world tick.
const {sin,cos,hypot,min,max,abs}=Math
const clamp=v=>min(1,max(0,v))
const wind=new Set(['typhoon','hurricane','cyclone','tornado','waterspout','dustdevil','wind','sandstorm','squall','blizzard'])
const debris=new Set(['earthquake','volcano','meteor','mudslide','rockfall','landslide','avalanche','sinkhole','rubble','crash','aircrash','rail'])
const flames=new Set(['fire','wildfire','industrial'])
export function acoustics(e,listener,right){
 const r=max(1,e.radius)
 const x=e.x-listener.x,z=e.z-listener.z,h=e.y-listener.y
 const distance=hypot(x,h,z)
 const pan=.87*clamp(distance/11)*(x*right[0]+z*right[2])/max(1,distance)
 const near=clamp(1-distance/(r*1.75+46)),hit=e.contact||0
 const local=min(1,e.power*near*(.3+.135*e.level)+hit*.56)
 const gust=clamp(hypot(e.windX,e.windZ)/47)
 const air=wind.has(e.id)?max(gust,local*.35):0
 const breakage=debris.has(e.id)?local:0
 const flame=flames.has(e.id)?local:0
 const surge=e.wash?min(1,.4*local+hit*.66):0
 const pellets=e.id==='hail'||e.id==='icestorm'?local:0
 const bump=.77+.139*sin(e.t*3.9)+.085*sin(e.t*8.18)
 return {pan,bass:(.48*breakage+.24*surge+.21*air+.079*flame)*bump,
   rush:(.19*surge+.118*air+.071*flame+.046*breakage)*bump,
   fizz:(.086*flame+.038*air+.043*surge+.034*pellets)*bump,
   low:58+39*air+23*surge+87*flame+19*bump,mid:310+480*air+335*surge+702*flame,
   rate:pellets*13+flame*16+breakage*5,clack:pellets>.1?2250:flame>.01?3180:198,
   loudness:flame*.158+pellets*.19+breakage*.31}
}
export function sceneSound(api){
 let active,buffer,device,chain,timer
 function shutdown(){
   clearTimeout(timer)
   if(chain){
     const {ctx,master,channels,voices}=chain
     const end=ctx.currentTime+.085
     master.gain.setTargetAtTime(0,ctx.currentTime,.013)
     for(const {src} of channels)src.stop(end)
     for(const src of voices)src.stop(end)
     const last=channels[0].src,lastNode=chain.stereo
     last.onended=()=>{master.disconnect();lastNode.disconnect()}
     active=chain=null
   }
 }
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)shutdown()})
 function make({ctx,bus},e){
   if(device!==ctx){
     device=ctx
     buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
     const a=buffer.getChannelData(0)
     for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
   }
   const stereo=ctx.createStereoPanner(),master=ctx.createGain()
   master.gain.value=0;master.connect(stereo).connect(bus)
   const voices=new Set()
   function layer(i,f=120,delay=0,length=0,level=0){
     const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),src=ctx.createBufferSource()
     src.buffer=buffer;src.loop=true
     filter.type=i===0?'lowpass':'bandpass'
     filter.frequency.value=f;filter.Q.value=i===0?.79:i===1?1.32:.74
     src.connect(filter).connect(gain).connect(master)
     const t=ctx.currentTime+delay
     gain.gain.value=0;src.start(t,i*.63+Math.random()*.6)
     if(length){
       gain.gain.setValueAtTime(0,t)
       gain.gain.linearRampToValueAtTime(level,t+min(.04,length*.15))
       gain.gain.exponentialRampToValueAtTime(.0001,t+length)
       src.stop(t+length+.01);voices.add(src)
       src.onended=()=>{voices.delete(src);src.disconnect();gain.disconnect();filter.disconnect()}
     }
     return {gain:gain.gain,hz:filter.frequency,src}
   }
   active=e
   return {ctx,stereo,master,channels:[layer(0),layer(1),layer(2,2880)],voices,layer,
     next:e.t,last:-1,stroke:e.flash>.01?-1:e.stroke}
 }
 return (e,cam,closed)=>{
   const audio=e&&!api.paused()&&!document.hidden&&api.sound?.()
   if(!audio||audio.ctx.state!=='running'||!audio.ctx.createStereoPanner){if(chain)shutdown();return}
   if(active!==e||device!==audio.ctx)shutdown()
   if(!chain)chain=make(audio,e)
   if(e.t-chain.last<.035&&e.t>=chain.last)return
   chain.last=e.t
   const {stereo,master,channels,layer,ctx}=chain,t=ctx.currentTime
   const m=acoustics(e,cam.position,cam.matrixWorld.elements)
   const slide=(param,v)=>param.setTargetAtTime(v,t,.085)
   slide(master.gain,closed?.29:1);slide(stereo.pan,m.pan)
   slide(channels[0].gain,m.bass);slide(channels[0].hz,m.low)
   slide(channels[1].gain,m.rush);slide(channels[1].hz,m.mid)
   slide(channels[2].gain,m.fizz)
   if(e.t>=chain.next&&m.rate>.12&&chain.voices.size<7){
     chain.next=e.t+(.18+1.62*Math.random())/m.rate
     layer(2,m.clack*(.54+Math.random()),0,m.clack>1000?.047:.33,m.loudness*(.34+Math.random()*.64))
   }
   if(e.stroke!=null&&e.stroke!==chain.stroke){
     chain.stroke=e.stroke
     const p=cam.position,range=hypot(e.boltX-p.x,e.boltY-p.y,e.boltZ-p.z)
     const delay=range/343,level=e.power/(1+range*.009)
     if(delay<4&&level>.005){
       layer(1,727,delay,.53,level*.37)
       layer(0,167,delay+.074,2.84,level*1.27)
       layer(0,100,delay+.437,2.03,level*.64)
     }
   }
   // Modes that stop rendering altogether cannot leave a looping source.
   clearTimeout(timer);timer=setTimeout(shutdown,620)
 }
}
