import {registerBank} from './soundBank.js';
// All distances and cuts are keyed to film seconds. No timers or live microphone.
const coastalSounds=registerBank('coast',32000,function coastalPCM(){
  const sr = 32000, tau = 2 * Math.PI, {sin, exp, abs, min, max} = Math;
  let seed = 583396;
  function random() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return seed / 2147483648;
  }
  // Difference of two low passes, excited by the same turbulent source.
  function noise(lo, hi) {
    let a = 0, b = 0;
    const k = 1-exp(-tau*lo/sr), j = 1-exp(-tau*hi/sr);
    return () => {
      const x = random();
      a += k*(x-a); b += j*(x-b);
      return b-a;
    };
  }
  function sample(duration, signal, loop = false) {
    const n = Math.round(sr*duration);
    const data = new Float32Array(n);
    let peak = 0, sum = 0;
    for (let i=0; i<n; i++) data[i] = signal(i/sr);
    // Overlap the continuation into the first 40 ms for seamless beds.
    if (loop) for (let i=0; i<1280; i++) {
      const q = i/1280;
      data[i] = q*data[i]+(1-q)*signal((n+i)/sr);
    }
    for (let i=0; i<n; i++) {
      if (!loop) data[i] *= min(1,i/42,(n-1-i)/900);
      peak = max(peak,abs(data[i]));
      sum += data[i]*data[i];
    }
    const gain = loop ? .1/Math.sqrt(sum/n) : .98/peak;
    for (let i=0; i<n; i++) data[i] *= gain;
    return data;
  }

  // The coastal sound field has independent L/R pressure and foam layers.
  function mellow(hz) {
    const k=1-exp(-tau*hz/sr);
    let low=0;
    return x => (low+=k*(x-low));
  }
  const distant=mellow(320), breaker=mellow(980), road=mellow(1130);
  const wind = noise(34,180), spray = noise(560,5800), wash = noise(90,1100);
  const air = sample(8.3,t => distant(wind()*(1+.29*sin(2.4*t)) + wash()*.155), true);
  const surf = sample(7.7,t => {
    const wave = sin(.816*t+.4*sin(1.632*t));
    return breaker(wash()*(1+.43*wave)) + spray()*(.082+.067*wave);
  },true);
  const tire = noise(67,380), rubber = noise(530,2700);
  const gravel = sample(4.4,t => road(tire()*(1+.12*sin(12.8*t)))+rubber()*.104 +
    (random()>.997 ? random()*.26 : 0),true);
  // Free-running roller chain. Slightly irregular link strikes under each power stroke.
  let next = 0, tooth = 0, hit = 0, pitch = 0;
  const chain = sample(10/1.35,t => {
    if(t>=next) {
      tooth = t;
      next += (.98+.1*random())/(1.35*44);
      hit = (.7+.58*random())*(1+.45*sin(tau*2.7*t));
      pitch = 2550+690*random();
    }
    const dt = t-tooth;
    return Math.tanh(hit*exp(-dt*390)*(.62*random()+.61*sin(tau*pitch*dt)+.32*sin(tau*1320*dt)));
  },true);
  const deep=mellow(91), rumble=noise(31,114);
  const swell=sample(4.8,t=>deep(rumble())*min(1,t*.73)*exp(-1.27*max(0,t-1.4)));
  const thud = noise(50,710);
  const joint = sample(.23,t => exp(-31*t)*(sin(tau*87*t)+thud()*2.5)+
    exp(-58*abs(t-.023))*(.35*random()+.25*sin(tau*526*t)));
  // Two close resonances beat against each other as the bell decays.
  const bell = sample(2.55,t => {
    const partial = (hz,decay) => sin(tau*hz*t)*exp(-decay*t);
    return .8*partial(1531,2.5)+.38*partial(1534.6,3)+.41*partial(2834,4.3)+
      .15*partial(4325,7)+.11*partial(6470,11)+exp(-143*t)*(1.4*random()+partial(483,52));
  });
  function cry(quick) {
    let phase=0;
    const rasp=noise(1300,5600), jitter=noise(11,116);
    return sample(.99,t => {
      const body = min(1,t*14)*exp(-1.5*t)*min(1,(.99-t)*4.5);
      const freq = (540+545*(1-exp(-24*t))-370*t-154*Math.tanh(9*t-4.7))*
        (1+.022*sin(67*t)+.028*sin(21*t)+.25*jitter());
      phase += tau*freq/sr;
      const voice = sin(phase)+.52*sin(2*phase+.21)+.24*sin(3*phase+.5)+.14*sin(4*phase);
      const broken = quick ? .78+.22*sin(115*t) : .91+.09*sin(87*t);
      return body*(broken*voice+rasp()*(.12+.65*t)+.15*t*sin(phase*.5));
    });
  }
  const gull=cry(false), chirp=cry(true);
  const feather=noise(450,4200), push=noise(45,390);
  const wing=sample(.58,t => push()*(exp(-17*abs(t-.128))+.4*exp(-19*abs(t-.37)))+
    .23*feather()*(exp(-18*abs(t-.17))+.19*exp(-13*abs(t-.416))));
  const pressure=noise(34,130);
  const swoop=sample(2.15,t => {
    const d=t-.86;
    return pressure()*exp(-2.8*abs(d))+.21*wash()*exp(-4.6*abs(d-.08))+
      .068*spray()*exp(-6*abs(d-.13));
  });
  let phase=0;
  const breath=noise(53,370);
  const horn=sample(3.9,t => {
    phase += tau/sr*(119-4*exp(-23*t)-1.55*Math.tanh(2.8*t-3.2)+.11*sin(21*t));
    const level = min(1,t*5)*exp(-3.1*max(0,t-2.3))*(.96+.035*sin(9*t));
    return level*(sin(phase)+.52*sin(2*phase+.4)+.23*sin(3*phase)+.14*sin(4*phase)+
      .11*sin(5*phase)+.08*sin(8*phase)+.14*breath());
  });

  // A pressure impulse precedes the breaking sheet and the slower return of foam.
  const shock=noise(28,123),crash=noise(115,1560),fizz=noise(900,7250),bass=mellow(88);
  const impact=sample(4.26,t=>{
    const surge=(1.-exp(-t*57))*exp(-t*1.37),a=max(t-.058,0);
    const wave=sin(6.1*a+.5*sin(11*a)),spray=(1.-exp(-a*8.7))*exp(-a*1.26);
    return bass(shock())*surge*5.17+crash()*surge*(.97+.17*wave)
      +fizz()*.18*spray*(.86+.27*sin(16*t))+sin(tau*(44*t+1.8*(1.-exp(-7*t))))*.13*exp(-6.*t);
  });
  const chuff=noise(88,486),blowhole=noise(630,2535);
  const exhale=sample(2.33,t=>{
     const air=.24+.76*exp(-3.4*t);
     return (1.-exp(-23*t))*exp(-1.65*t)*(chuff()*(1.+.17*sin(33*t))+air*.26*blowhole());
  });
  return {air,surf,gravel,chain,swell,joint,bell,gull,chirp,wing,swoop,horn,impact,exhale,seed};
});

export function createFoley(context, output, buses) {
  const {min,max,abs}=Math;
  let {air,surf,gravel,chain,swell,joint,bell,gull,chirp,wing,swoop,horn,impact,exhale,seed}=coastalSounds(context),active;
  function random() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return seed / 2147483648;
  }
  // Each region has absolute start time and automation. Replaying from a seek
  // evaluates each ramp at that instant, including source playback rate.
  const cues=[];
  function cue(b, at, gain, pan=0, rate=1, loop=false, wet=0) {
    cues.push({b,at,gain,pan,rate,loop,wet});
  }
  const breeze=[[0,.36],[5,.39],[7,.53],[11,.39],[11.7,.23],[15.5,.29],[19,.34],
    [22,.51],[27,.48],[29.2,.76],[30.9,.55],[35,.39],[37,.48],[41,.34],[43,.32],[48,.61]];
  const shore=[[0,.28],[5.8,.29],[7,.56],[10,.62],[11.8,.15],[19.8,.21],[23,.45],
    [27,.46],[29,.22],[34,.4],[36,.61],[40,.53],[42,.27],[47,.5]];
  for (const s of [-1,1]) {
    cue(air, -3.1+s*2,breeze,s*.81,1+s*.07,true);
    cue(surf,-2.2+s,shore,s*.9,1+s*.12,true);
  }
  const side=[[0,.11],[5,-.12],[7,-.35],[11,-.03],[12,.22],[15,.05],[17,-.12],
    [21,0],[27,.16],[31,-.06],[38,.5],[42,.08],[47,-.35]];
  cue(gravel,0,[[0,.55],[6.3,.53],[6.8,.075],[11.32,.07],[11.65,.95],[15.45,.84],
    [15.8,.48],[20.6,.43],[21.4,.24],[27,.32],[29,.25],[30.22,0],[35.4,0],
    [40.48,0],[41.78,.55],[44,.47],[47,.09]],side,1,true);
  cue(chain,0,[[0,.15],[6.3,.175],[6.7,0],[11.35,0],[11.65,.37],[15.45,.31],
    [15.7,.12],[20.85,.11],[21.4,.045],[27.4,.09],[29.1,.035],[30.64,.011],
    [35.2,0],[41.3,0],[41.7,.18],[44,.125],[47,.01]],side,1,true);
  for(const at of [2.83,5.37,12.18,14.42,16.66,18.9,21.14,23.38,25.62,27.86,42.36]) {
    const level = at>11.5 && at<15.5 ? .24 : at>21&&at<35 ? .051 : .112;
    cue(joint,at,level,.1,1+.08*random());
    cue(joint,at+.237,level*.83,-.1,.92+.06*random());
  }
  cue(bell,17,.38,-.17,1,false,.26);
  cue(bell,17.36,.334,-.17,1.006,false,.23);
  cue(swell,4.94,.175,-.31,.92);
  cue(swell,7.44,.143,.58,1.14);
  cue(swell,27.56,.229,-.2,.797);
  cue(swell,34.42,.172,.17,1.15);
  cue(swell,44.58,.133,-.4,1.13);
  cue(gull,1.23,.069,[[1.23,.7],[2.55,.15]],.82,false,.43);
  cue(gull,7.68,.061,[[7.68,-.26],[9.1,.44]],.82,false,.47);
  cue(chirp,8.58,.042,.43,1.45,false,.42);
  cue(chirp,17.32,.099,[[17.30,-.17],[17.95,.32]],1.164,false,.31);
  cue(wing,17.54,.064,.22,1.28,false,.221);
  cue(gull,20.7,.078,[[20.7,.76],[22,.18]],.91,false,.31);
  cue(gull,22.26,.154,[[22.26,-.77],[23.4,.41]],1,false,.3);
  cue(chirp,23.13,.093,.53,1.32,false,.32);
  cue(gull,24.85,.115,[[24.85,.45],[26,-.64]],.78,false,.34);
  cue(chirp,26.21,.079,-.44,1.29,false,.35);
  cue(chirp,26.75,.064,-.65,1.36,false,.38);
  cue(gull,43.79,.057,.6,.88,false,.48);
  for (const [at,s] of [[21.54,1],[23.73,-1],[26.71,1]]) {
    cue(swoop,at-.6,.177,[[at-.37,-s],[at+.88,s]],1.27);
    for(let i=0;i<4;i++) cue(wing,at-.33+i*.321,[.09,.19,.158,.073][i],s*(i*.51-.73),1+.14*random());
  }
  cue(wing,28.83,.24,-.48,.54);
  cue(wing,28.87,.21,.51,.59);
  cue(swoop,28.17,.36,[[28.17,.52],[29.5,-.15],[31,-.83]],.703);
  cue(swoop,28.45,.256,.77,.79);
  cue(swoop,34.42,.149,[[34.42,-.91],[36,.73]],1.22);
  cue(horn,36.95,.184,[[36.95,.6],[38,.2],[40.3,-.52]],1,false,.61);

  for(const at of [30.0,31.11,37.89,39.02,40.16]){
    cue(wing,at,.198,-.62,.749,false,.16);
    cue(wing,at+.034,.173,.62,.777,false,.17);
  }
  const splash=[[.83,impact,.172,1.12,-.42],[1.42,exhale,.149,.84,-.32],
    [4.71,impact,.475,.91,-.44],[4.98,impact,.256,1.18,.059],[5.42,surf,.074,1.22,.64]];
  for(const [at,b,gain,rate,pan] of splash)cue(b,31.35+at,gain,pan,rate,false,.24);
  cue(joint,40.66,.19,-.1,.83);
  cue(joint,40.84,.138,.12,.74);
  function stop() {
    if (!active) return;
    const {master, sources}=active, t=context.currentTime;
    if (master.gain.cancelAndHoldAtTime) master.gain.cancelAndHoldAtTime(t);
    else master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(0,t,.004);
    for(const g of active.feeds.values()){
       if(g.gain.cancelAndHoldAtTime)g.gain.cancelAndHoldAtTime(t);
       else g.gain.cancelScheduledValues(t);
       g.gain.setTargetAtTime(0,t,.004);
    }
    for (const source of sources) source.stop(t+.026);
    sources.values().next().value.onended=()=>master.disconnect();
    active=null;
  }
  function mix(offset,live) {
    stop();
    if (offset>=48) return;
    const master=context.createGain(), sources=new Set(), now=context.currentTime;
    const session={master,sources,live,play,now};
    active=session;
    master.connect(output);
    function automate(param, points) {
      if (typeof points==='number') {param.value=points;return;}
      let i=0;
      while(i<points.length && points[i][0]<=offset) i++;
      const [a,x] = points[max(0,i-1)], [b,y] = points[min(i,points.length-1)];
      param.setValueAtTime(a===b?x:x+(offset-a)*(y-x)/(b-a),now);
      for(;i<points.length;i++) param.linearRampToValueAtTime(points[i][1],now+(points[i][0]-offset));
    }
    const attack=min(.012,(48-offset)/2);
    function automateSession(gain){
    gain.setValueAtTime(0,now);
    gain.linearRampToValueAtTime(1.09*min(1,(48-offset-attack)/1.43),now+attack);
    if (!live) {
      if (offset+attack<46.57) gain.linearRampToValueAtTime(1.09,now+(46.57-offset));
      gain.linearRampToValueAtTime(0,now+(48-offset));
    }
    }
    automateSession(master.gain);
    // Cliff echoes. Reflections darken before reaching the opposite ear.
    const send=context.createBiquadFilter();
    send.frequency.value=2900;
    for(const [time,p,vol] of [[.103,.74,.48],[.163,-.84,.42],[.313,.31,.3],[.512,-.3,.17],[.808,.22,.095]]) {
      const d=context.createDelay(), g=context.createGain(), pan=context.createStereoPanner();
      d.delayTime.value=time; g.gain.value=vol; pan.pan.value=p;
      send.connect(d).connect(g).connect(pan).connect(master);
    }
    const feeds=new Map();
    if(buses?.six)for(let key of ['surround','center','sub']){
       const g=context.createGain();automateSession(g.gain);
       g.connect(buses[key]);feeds.set(key,g);
    }
    session.feeds=feeds;
    function play({b,at=0,gain,pan=0,rate=1,loop=false,wet=0},when=now) {
      const pos=max(0,(offset-at)*rate);
      if (!loop && pos>=b.duration) return;
      const src=context.createBufferSource(), g=context.createGain(), p=context.createStereoPanner();
      src.buffer=b; src.loop=loop; src.playbackRate.value=rate;
      automate(g.gain,gain); automate(p.pan,pan);
      src.connect(g).connect(p).connect(master);
      if(feeds.size){
         if([bell,chain,joint,gravel].includes(b))p.connect(feeds.get('center'));
         if([horn,swoop,swell,wing,impact].includes(b))p.connect(feeds.get('sub'));
         if([air,surf,gull,chirp,swoop,wing,horn,impact,exhale].includes(b))p.connect(feeds.get('surround'));
      }
      if (wet) {
        const aux=context.createGain();
        aux.gain.value=wet;
        g.connect(aux).connect(send);
      }
      src.start(when+max(0,at-offset),pos%b.duration);
      if(loop && !live) src.stop(now+(48-offset));
      sources.add(src);
      if (live && !loop) src.onended=()=>sources.delete(src);
      return {src,level:g.gain,rate:src.playbackRate};
    }
    return session;
  }
  function start(offset=0) {
    const session=mix(offset,false);
    if (session) for (const c of cues) session.play(c);
  }

  // Free ride has no film clock. Keep the six beds running and interpolate
  // only control values, leaving waveforms continuous through speed changes.
  function ride(speed=0) {
    const session=mix(0,true);
    const {play}=session;
    session.wind=[];
    for (const s of [-1,1]) {
      session.wind.push(play({b:air,at:-3.1+s*2,gain:0,pan:s*.81,rate:1+s*.07,loop:true}));
      play({b:surf,at:-2.2+s,gain:.39,pan:s*.9,rate:1+s*.12,loop:true});
    }
    session.road=play({b:gravel,gain:0,pan:-.07,loop:true});
    session.chain=play({b:chain,gain:0,pan:.19,loop:true});
    setSpeed(speed);
    // Re-schedule from the previous call's end. No timers remain after stop.
    function distantBird(delay) {
      const {src}=play({b:gull,at:delay,gain:.063,pan:random()*.77,
        rate:.92+.12*random(),wet:.41},context.currentTime);
      src.addEventListener('ended',()=>{
        if (active===session) distantBird(11+5*random());
      });
    }
    distantBird(3.28);
  }
  function setSpeed(speed,flight=0) {
    const s=active;
    if (!s?.live) return;
    const v=min(10,max(0,Number(speed)||0));
    if ((v===s.speed || (v>0 && abs(v-s.speed)<.025)) && s.flight===flight) return;
    const now=context.currentTime, x=v/10, moving=Math.sqrt(x);
    function glide(param,value) {
      if (s.speed===undefined) param.value=value;
      else param.setTargetAtTime(value,now,.065);
    }
    for (const layer of s.wind) glide(layer.level,.17+.47*x);
    glide(s.road.level,.72*moving*(1.-flight));
    glide(s.road.rate,.52+.88*x);
    glide(s.chain.level,.222*moving*(1.-.914*flight));
    glide(s.chain.rate,max(.32,v/5.375));
    s.speed=v;s.flight=flight;
  }
  function ring(pan=-.42) {
    const s=active,t=context.currentTime;
    if (!s?.live || t<s.nextRing) return;
    s.nextRing=t+.45;
    s.play({b:bell,gain:.38,pan:-.17,wet:.26},t);
    s.play({b:bell,at:.235,gain:.318,pan:-.17,rate:1.006,wet:.23},t);
    if(!s.nextCall||t>=s.nextCall){
      s.nextCall=t+1.97;
      s.play({b:chirp,at:.33,gain:.111,pan,rate:1.09+.183*random(),wet:.33},t);
      s.play({b:wing,at:.52,gain:.058,pan:pan*.73,rate:1.27,wet:.21},t);
    }
  }
  function flap() {
    const s=active,t=context.currentTime;
    if (!s?.live || t<s.nextFlap) return;
    s.nextFlap=t+.32;
    s.play({b:wing,gain:.24,pan:-.55,rate:.71},t);
    s.play({b:wing,at:.025,gain:.22,pan:.55,rate:.76},t);
    s.play({b:swoop,gain:.198,pan:.08,rate:1.63},t);
  }
  function ocean(frame){
    const session=active;
    if(!session?.live)return;
    const now=context.currentTime,beat=frame.beat||0;
    if(frame.flight>.17&&beat<.063&&(session.beat||0)>=.063&&frame.offset<-.32){
      session.play({b:wing,pan:-.57,gain:.16,rate:.75},now);
      session.play({b:wing,pan:.51,at:.033,gain:.142,rate:.77},now);
    }
    session.beat=beat;
    const pass=frame.pass;
    if(!pass){session.pass=null;return}
    // No delayed events survive a stop, cut or pause. Resume at the current age.
    if(session.pass!==pass.start){
       session.pass=pass.start;session.lastAge=pass.age-.087;
    }
    for(const [at,b,gain,rate,pan] of splash){
      if(pass.age>=at&&session.lastAge<at)session.play({b,gain,pan,rate,wet:.29},now);
    }
    session.lastAge=pass.age;
  }
  return {start,stop,ride,setSpeed,ring,flap,ocean};
}
