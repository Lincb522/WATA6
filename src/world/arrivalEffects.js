import * as T from 'three'
const {PI,sin,cos,exp,max,min,abs}=Math
// Two short, world-fixed tyre plumes: the contact patch stays on the runway
// as the aircraft leaves it behind. Use the ground velocity at impact.
export function makeLandingDust(scene){
 let bank,cloud,hit
 function prepare(){
   const dim=96,c=document.createElement('canvas')
   c.width=c.height=dim
   const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48)
   r.addColorStop(0,'#fff');r.addColorStop(.38,'#ffffffa0');r.addColorStop(1,'#ffffff00')
   g.fillStyle=r;g.fillRect(0,0,dim,dim)
   bank=new T.Group();bank.name='Main gear contact vapour';scene.add(bank)
   const map=new T.CanvasTexture(c)
   cloud=Array.from({length:22},(_,i)=>{
     const s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,color:i%3?0xe8edf4:0xc3cad6}))
     bank.add(s)
     return s
   })
 }
 return (c,w)=>{
   const a=c?.landingState,m=c?.aircraft,v=a?.rollTime
   if(!m||!a?.main||v>=3.6||v<0||w.graphics.particles===0){
     if(bank)bank.visible=false
     hit=null;return
   }
   if(!bank)prepare()
   bank.visible=true
   const p=c.world
   if(!hit||v<hit.time){
     const back=.053*m.length+v*c.speed
     hit={x:p.x-cos(p.a)*back,z:p.z-sin(p.a)*back,y:p.floor+.1,u:cos(p.a),k:sin(p.a)}
   }
   hit.time=v
   const radius=min(m.radius*1.62,m.span*.097)
   cloud.forEach((sprite,i)=>{
     const j=i>>1,t=v-.024*j
     sprite.visible=t>0
     if(t<=0)return
     const x=1.45*j+2.7*t+sin(j*1.82)*1.35*t
     const z=(i%2?-1:1)*(radius+cos(j*2.48)*t*.77)+w.wind*t*.81
     sprite.position.set(hit.x+hit.u*x-hit.k*z,hit.y+.18+t*(.51+.4*sin(j)),hit.z+hit.k*x+hit.u*z)
     const size=.9+t*2.85+.31*cos(1.3*j)
     sprite.scale.set(1.6*size,.68*size,1)
     sprite.material.opacity=(.41+.04*min(3,a.sinkRate||0))*(1-j*.064)*exp(-1.21*t)*min(1,t*18)
   })
 }
}
// Mechanical foley only. Respect the live effects channel and user mute.
export function arrivalSounds(api){
 let current,buffer,bed,main=false,nose=false,gate=false
 function stop(){
   if(bed){bed.src.stop();bed=null}
   main=nose=gate=false
 }
 function update(d,scene){
   const sound=api.sound()
   if(!sound||document.hidden){
     if(bed){bed.src.stop();bed=null}
     return
   }
   const {ctx,bus}=sound,t=ctx.currentTime
   if(current!==ctx){
     stop();current=ctx
     buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
     const noise=buffer.getChannelData(0)
     for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1
   }
   function layer(frequency,level,duration,Q=.8){
     const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
     src.buffer=buffer;src.loop=true
     filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=Q
     src.connect(filter).connect(gain).connect(bus)
     gain.gain.value=0;src.start()
     src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()}
     if(duration){
       gain.gain.linearRampToValueAtTime(level,t+.015)
       gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
       src.stop(t+duration+.03)
     }
     return {src,gain,filter}
   }
   const a=d.landingState
   if(!bed)bed=layer(100,0,0)
   const reverse=a?.reverse||0
   bed.gain.gain.setTargetAtTime(.126*reverse+(a?.main?.064*min(1,d.speed/48):.004),t,.094)
   bed.filter.frequency.setTargetAtTime(90+420*reverse,t,.11)
   if(!main&&a?.main){main=true;layer(74,.58,.92);layer(1670,.092,.49,2.4);layer(290,.206,.25)}
   if(!nose&&a?.nose){nose=true;layer(117,.32,.56);layer(760,.079,.28)}
   if(!gate&&scene?.part==='gate'&&scene.t>2.7){gate=true;layer(2270,.051,1.43);layer(168,.21,.28)}
 }
 return {update,stop}
}
