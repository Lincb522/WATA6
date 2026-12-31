import {registerBank} from './soundBank.js';
// Coastal weather for the live speaker bus. All grains and impulses are local.
const weatherSounds=registerBank('weather',18000,function weatherPCM(){
  const sr=18000, tau=2*Math.PI;
  const {max,min,sin,exp,pow,abs}=Math;
  let seed=129413;
  function noise() {
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
    return seed/2147483648;
  }
  function band(lo,hi) {
    const a=1-exp(-tau*lo/sr), b=1-exp(-tau*hi/sr);
    let low=0,high=0;
    return () => {
      const n=noise();
      low+=a*(n-low); high+=b*(n-high);
      return high-low;
    };
  }

  function texture(length, signal, loop=true) {
    const n=Math.round(sr*length);
    const data=new Float32Array(n);
    for(let i=0;i<n;i++) data[i]=signal(i/sr);
    if(loop) {
      // Overlap the continuation with the beginning to remove wrap clicks.
      for(let i=0;i<960;i++) data[i]+= (1-i/960)*(signal((n+i)/sr)-data[i]);
    }
    let sum=0,peak=0;
    for(let i=0;i<n;i++) {const x=data[i]; sum+=x*x; peak=max(peak,abs(x));}
    const scale=loop ? min(.93/peak,.1*Math.sqrt(n/sum)) : .96/peak;
    for(let i=0;i<n;i++) data[i]*=scale;
    return data;
  }

  function build() {
    const spray=band(680,5900), haze=band(170,1370), rush=band(48,228);
    const whistle=band(385,670), cloud=band(26,94);
    let air=0, bass=0;
    const rain=texture(4.81,()=>.48*spray()+haze()*.77);
    const gale=texture(5.31,t=>{
      air+=.123*(rush()-air);
      return air+whistle()*(.13+.12*sin(2.61*t));
    });
    const rumble=texture(4.19,t=>{
      bass+=.024*(cloud()-bass);
      return bass*(.74+.22*sin(2.32*t)+.11*sin(5.71*t));
    });

    // Distinct nearby splats over the diffuse shower. The little trapped air
    // bubbles ring upwards, much more briefly than the spray on the road.
    const d=new Float32Array(Math.round(sr*6.41));
    for(let start=0;start<d.length;start+=Math.round(33+375*(noise()+1))) {
      const hz=1250+780*noise(), amp=.06+.25*pow(.5+.5*noise(),3);
      const wet=.47+.33*noise(), decay=172+76*noise();
      for(let i=0;i<720;i++) {
        const t=i/sr;
        d[(start+i)%d.length]+=amp*exp(-decay*t)*
          (noise()*(.33+1.21*exp(-880*t))+wet*sin(tau*hz*t*(1+6*t)));
      }
    }

    // A branching discharge followed by increasingly diffuse cliff returns.
    const sub=band(27,102), mid=band(84,428), snap=band(350,2700);
    let body=0,roll=0,clock=0,crack=0,tail=0;
    const thunder=texture(6.3,t=>{
      roll+=.035*(sub()-roll);
      body+=.25*(mid()-body);
      // Compute the slow envelope at 1 kHz instead of at audio frequency.
      if(t>=clock){
        clock+=.001;
        const smack=exp(-26*t)+.73*exp(-67*abs(t-.093))+.52*exp(-29*abs(t-.263));
        const pulse=.63+.26*sin(8.3*t)+.19*sin(19*t)+.11*sin(34.6*t);
        const attack=min(1,t*179);
        crack=attack*smack;
        tail=attack*min(1,6.3-t)*exp(-.69*t)*pulse*(1+1.03*exp(-3*abs(t-1.68)));
      }
      return (roll*4.7+body*1.13)*tail+(body*1.4+snap()*.19+roll*.45)*crack;
    },false);
    return {rain,drops:d,gale,rumble,thunder,seed};
  }

  return build();
});

export function createWeatherAudio(ctx, bus) {
  const {max,sin,abs}=Math;
  let scene,sounds,seed;
  function noise() {
    seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
    return seed/2147483648;
  }
  function open(t) {
    if(!sounds){sounds=weatherSounds(ctx);seed=sounds.seed}
    const sources=new Set(), outputs=[];
    function feed(target) {
      const node=ctx.createGain();
      node.connect(target);
      outputs.push(node);
      return node;
    }
    const front=feed(bus.fx), back=bus.six&&feed(bus.surround), sub=bus.six&&feed(bus.sub);
    function source(buffer,out,side,rate,offset,at,loop) {
      const src=ctx.createBufferSource(), pan=ctx.createStereoPanner();
      src.buffer=buffer; src.playbackRate.value=rate; src.loop=loop;
      pan.pan.value=side;
      src.connect(pan).connect(out);
      sources.add(src);
      if(!loop) src.onended=()=>sources.delete(src);
      src.start(at,offset);
      return pan;
    }
    function layer(buffer,spread,tuning,rear=false,low=false) {
      const level=ctx.createGain();
      level.gain.value=0;
      const now=ctx.currentTime;
      const pair=(out,shift)=>{
        for(const side of [-1,1]) {
          const rate=(1+side*tuning)*(1+shift*.037);
          const pos=((t+shift+1.4*side+3)*rate)%buffer.duration;
          source(buffer,out,side*spread,rate,pos,now,true);
        }
      };
      level.connect(front);
      if(low && sub) level.connect(sub);
      pair(level,0);
      let behind;
      if(back && rear) {
        behind=ctx.createGain();
        behind.gain.value=0;
        behind.connect(back);
        pair(behind,1.88);
      }
      let previous=0;
      return (amp,now)=>{
        if(abs(previous-amp)<.002 && (amp!==0||previous===0)) return;
        previous=amp;
        level.gain.setTargetAtTime(amp,now,.095);
        if(behind) behind.gain.setTargetAtTime(.91*amp,now,.13);
      };
    }
    function strike(now,strength) {
      const side=noise()*.73, rate=.94+.13*noise();
      const at=now+.73+.37*(1+noise());
      function part(out,delay,pitch,pan,vol,bass) {
        const gain=ctx.createGain();
        gain.gain.value=vol*strength;
        gain.connect(out);
        if(bass && sub) gain.connect(sub);
        source(sounds.thunder,gain,pan,pitch*rate,0,at+delay,false);
      }
      part(front,0,1,side,.432,true);
      part(front,.283,.85,-side,.226,true);
      if(back) part(back,.491,.77,-side,.307,false);
    }
    return {
      sources,outputs,strike,last:-Infinity,flash:0,
      shower:layer(sounds.rain,.91,.062,true),
      drops:layer(sounds.drops,.76,.133,true),
      wind:layer(sounds.gale,.74,.079,true),
      low:layer(sounds.rumble,.46,.046,false,true)
    };
  }

  function stop() {
    if(!scene) return;
    const {sources,outputs}=scene, now=ctx.currentTime;
    scene=null;
    for(const out of outputs) out.gain.setTargetAtTime(0,now,.006);
    for(const src of sources) src.stop(now+.041);
    sources.values().next().value.onended=()=>{
      for(const out of outputs) out.disconnect();
    };
  }

  function update(t,{rain=0,storm=0,wind=0,wet=0,flash=0}) {
    const now=ctx.currentTime;
    const gale=max(0,(wind-.275)/.725);
    if(max(gale,rain,storm,flash)<.003) {
      if(!scene) return;
      if(now-scene.last>8) {stop();return;}
    }
    const s=scene??=open(t);
    const gust=.79+.19*sin(1.54*t+.8*sin(.41*t))+.12*sin(3.78*t)+.08*sin(.83*t);
    s.shower(.273*rain*(.74+.26*gust),now);
    s.drops(.274*Math.sqrt(rain)*(.72+.28*wet),now);
    s.wind((.297*gale+.065*storm)*gust,now);
    s.low(.14*storm*(.65+.35*gust),now);
    // Let the sound travel from cloud to coast. Several strokes close together
    // share one roll, even when the flash dies away between them.
    if(flash>.035 && s.flash<=.035 && now-s.last>1.2) {
      s.last=now;
      s.strike(now,.61+.39*storm);
    }
    s.flash=flash;
  }
  return {update,stop};
}
