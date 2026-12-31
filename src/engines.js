import {missions as recoveryScripts} from './recoveryScript.js'
import {registerBank} from './soundBank.js';
// Diegetic effects only. The vehicle mix goes to the same front bus as
// the coastal Foley. No external samples or worklet / network dependency.
import {fleet} from './routes.js';

const {abs,min,max,sin,exp}=Math;
const limit=(x,lo=0,hi=1)=>max(lo,min(x,hi));

// Texture, pulses per second at cruise, firings per cycle, exhaust irregularity,
// body level, horn resonator and duration, horn character.
const voices={
 chopper:   ['piston',37,2,.156,.441,321,.39,'reed'],
 roadster:  ['piston',192,8,.036,.392,427,.38,'pair'],
 rally:     ['piston',105,4,.092,.415,348,.46,'pair'],
 formula:   ['piston',493,10,.019,.325,618,.22,'radio'],
 vespa:     ['piston',134,1,.061,.328,537,.25,'reed'],
 speedboat: ['piston',163,6,.037,.361,302,.43,'pair'],
 jetski:    ['piston',191,3,.075,.361,477,.28,'reed'],
 liner:     ['diesel',39,8,.051,.376,76,1.49,'foghorn'],
 sail:      ['canvas',0,0,0,.252,941,.69,'bell'],
 catamaran: ['diesel',92,6,.079,.327,232,.62,'reed'],
 sub:       ['electric',63,5,.021,.271,1217,.85,'sonar'],
 tug:       ['steam',4.83,2,.21,.388,267,.83,'steam'],
 destroyer: ['turbine',96,5,.091,.351,135,1.09,'foghorn'],
 carrier:   ['diesel',56,9,.112,.378,53,1.68,'foghorn'],
 plane:     ['prop',76,2,.146,.436,378,.36,'pair'],
 jet:       ['turbine',141,8,.043,.397,764,.36,'radio'],
 heli:      ['prop',23.8,4,.25,.453,558,.41,'radio'],
 balloon:   ['burner',0,0,0,.229,1290,.78,'bell'],
 blimp:     ['prop',48,3,.088,.327,169,.93,'steam'],
 glider:    ['foil',0,0,0,.207,1743,.42,'whistle'],
 shuttle:   ['electric',118,4,.014,.263,905,.37,'radio'],
 rocket:    ['turbine',64,8,.194,.436,374,.36,'radio'],
 rover:     ['electric',161,6,.058,.264,671,.28,'radio']
};

// Event offsets follow the motion of the mechanism, then the secondary
// sounds (a foil clearing the sea, a suspension landing, or latches engaging).
// Each row holds [source, start, level, playback speed, stereo pan].
const moves={
 chopper:[['rev',0,.165,.72],['clack',.44,.132,.74],['hiss',.5,.072,1.42]],
 roadster:[['rev',0,.161,1.17],['hiss',.11,.124,.98],['clack',.71,.136,1.2]],
 rally:[['clack',0,.124,.82],['rush',.16,.181,1.13],['thump',1.04,.198,.91],['grit',1.07,.162,1.23]],
 formula:[['clack',0,.132,1.49],['rev',.05,.116,1.72],['hiss',.13,.112,1.43]],
 vespa:[['paper',0,.21,1.23,-.3],['paper',.17,.142,.83,.28],['zip',.22,.089,1.34]],
 speedboat:[['servo',0,.135,.92],['splash',.154,.224,1.27,-.4],['splash',.41,.146,1.59,.52]],
 jetski:[['splash',0,.148,1.44],['rev',.05,.124,1.52],['thump',.908,.148,1.18],['splash',.945,.229,.97]],
 liner:[['hiss',.06,.125,.56],['puff',.53,.123,.53]],
 sail:[['rope',0,.157,.84],['paper',.123,.206,.56,-.39],['paper',.513,.187,.62,.49]],
 catamaran:[['clack',0,.18,.72],['servo',.15,.154,.69],['clack',1.37,.149,.83]],
 sub:[['servo',.005,.157,.84],['ping',.71,.112,.83],['ping',1.27,.065,.773]],
 tug:[['rope',0,.167,.77],['servo',.06,.141,.693],['clack',1.32,.187,.641]],
 destroyer:[['clack',.04,.158,.71],['rotors',.195,.199,.826,-.34],['rush',1.83,.148,.716,.48]],
 carrier:[['clack',0,.137,.67],['hiss',.155,.18,.557,-.3],['jet',.42,.252,.686,.55]],
 plane:[['rush',.057,.213,1.08,-.67],['rush',.517,.188,1.153,.67]],
 jet:[['thump',0,.202,1.28],['jet',.037,.25,.859],['rush',.426,.151,.989,.32]],
 heli:[['clack',0,.122,1.367],['servo',.06,.14,1.57],['click',.281,.09,1.17]],
 balloon:[['click',0,.152,.57],['puff',.027,.219,.81],['rope',.648,.089,.849]],
 blimp:[['clack',0,.132,.692],['puff',.04,.169,.993],['rev',.11,.163,.486]],
 glider:[['clack',0,.133,1.23],['servo',.021,.112,1.27],['rush',.153,.19,.732]],
 shuttle:[['clack',0,.168,.59],['servo',.131,.136,.557,-.25],['servo',.253,.098,.574,.3],['click',1.74,.126,.82]],
 rocket:[['thump',0,.222,.778],['puff',.07,.194,.659,-.5],['puff',.12,.20,.636,.49],['jet',.154,.13,.521]],
 rover:[['clack',0,.142,.83],['zip',.195,.116,.831],['thump',2.21,.169,.822],['grit',2.232,.142,.69]]
};
// Mechanical siblings use the same resonator model with different firing intervals,
// cylinder counts, hull formants, horn tuning and actuator timing.
const machines={
 superbike:['formula',315,4,650,'rev'],sidecar:['chopper',42,2,422,'paper'],quad:['rally',86,2,368,'servo'],
 buggy:['rally',161,4,518,'click'],muscle:['roadster',136,8,362,'rev'],pickup:['rally',124,6,335,'clack'],
 van:['vespa',74,4,314,'servo'],semi:['liner',48,6,113,'hiss'],kart:['vespa',226,1,682,'zip'],
 vintage:['chopper',81,6,512,'clack'],trawler:['tug',6.6,3,188,'rope'],lifeboat:['speedboat',177,4,421,'splash'],
 ferry:['liner',54,8,114,'servo'],paddle:['tug',6.01,2,262,'splash'],clipper:['sail',0,0,778,'rope'],
 hover:['heli',54,6,218,'rush'],kayak:['sail',0,0,998,'splash'],trimaran:['sail',0,0,813,'splash'],
 cargo:['carrier',28,7,48,'servo'],icebreaker:['liner',68,12,119,'click'],biplane:['plane',61,2,294,'rush'],
 j35:['jet',159,10,718,'servo'],f35:['jet',176,7,591,'jet'],
 floatplane:['plane',83,3,298,'servo'],airliner:['jet',112,9,433,'clack'],cargojet:['jet',89,12,495,'servo'],
 tiltrotor:['heli',35.8,3,737,'rotors'],autogyro:['heli',18.7,2,621,'rush'],canard:['plane',112,4,731,'rush'],
 flyingwing:['jet',206,9,864,'servo'],rescue:['heli',28.1,6,986,'rope'],solar:['glider',0,0,1416,'servo'],
 starship:['rocket',58,12,572,'jet'],capsule:['shuttle',86,3,920,'paper'],starliner:['shuttle',142,7,833,'jet'],probe:['shuttle',186,3,1363,'ping'],
 sailship:['glider',0,0,1447,'paper'],interceptor:['jet',166,8,779,'jet'],saucer:['shuttle',213,4,883,'ping'],
 moonbuggy:['rover',195,7,971,'puff'],crawler:['rover',98,9,563,'servo'],hopper:['rocket',86,5,1002,'jet'],drill:['rover',119,8,912,'grit']
};
for(const [id,[base,hz,n,horn,act]] of Object.entries(machines)){
 const p=voices[base].slice();p[1]=hz;p[2]=n;p[5]=horn;
 if(id==='trawler')p[0]='diesel',p[1]=63;
 voices[id]=p;
 moves[id]=[[act,0,.149,.73+horn%83/126],['clack',.43,.061,.81+horn%31/37]];
 if(id==='kayak'||id==='paddle')moves[id].push(['splash',.55,.144,1.32]);
}
const seconds={sonic:1.86,rev:1.12,thump:.674,clack:.246,click:.153,puff:1.47,rush:1.31,
 hiss:.931,splash:1.37,grit:.584,servo:.926,paper:.625,rope:.68,jet:1.811,
 rotors:2.795,ping:1.31,zip:.501,pass:.598,miss:.41,arrestor:1.251};

// Bake short deterministic PCM textures ahead of first use. A 42 ms crossfade
// replaces the head with the exact continuation of the tail for loop beds.
const ids=Object.keys(voices);
const keys=[...new Set(ids.map(id=>'@'+fleet[id].region)),'@hydraulic-drum','@lift-fan',
  ...Object.keys(seconds).map(name=>'#'+name),...ids,...ids.map(id=>'!'+id)];
function priority(id){
 if(!Object.hasOwn(voices,id))return [];
 const keys=[id,'@'+fleet[id].region];
 if(['alps','orbit'].includes(fleet[id].region))keys.push('#sonic');
 if(id==='j35')keys.push('@hydraulic-drum','#hiss');
 if(id==='f35')keys.push('@lift-fan','#servo','#puff');
 return [...keys,'!'+id,...moves[id].map(([key])=>'#'+key)];
}
const motorSamples=registerBank('engine',24000,function motorPCM({voices,seconds},key){
 const {PI,abs,min,max,sin,cos,exp,sqrt,floor,tanh}=Math,TAU=2*PI,SR=24000;
 const limit=(x,lo=0,hi=1)=>max(lo,min(x,hi));
 const fract=x=>x-floor(x);
 const wave=x=>sin(TAU*x);
 const hill=(t,at,fall)=>exp(-fall*abs(t-at));
 function make(key,duration,loop,signal){
   let seed=271541;
   for(const c of key)seed=Math.imul(seed^c.charCodeAt(0),16777619);
   function random(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed/2147483648}
   function band(lo,hi){
     let low=0,high=0;
     const a=1-exp(-TAU*lo/SR),b=1-exp(-TAU*hi/SR);
     return ()=>{
       const x=random();
       low+=(x-low)*a;high+=(x-high)*b;
       return high-low;
     };
   }
   const fn=signal(band,random);
   const frames=Math.ceil(SR*duration),data=new Float32Array(frames);
   let peak=0,square=0,dc=0;
   function sample(i){
     const x=fn(i/SR,i/frames);
     dc+=(x-dc)*.006;
     return x-dc;
   }
   for(let i=0;i<frames;i++)data[i]=sample(i);
   if(loop)for(let i=0;i<1024;i++){
     const u=i/1024;
     data[i]=sample(frames+i)*(1-u)+u*data[i];
   }
   for(let i=0;i<frames;i++){
     if(!loop)data[i]*=min(1,i/51,(frames-i)/625);
     peak=max(peak,abs(data[i]));square+=data[i]*data[i];
   }
   const norm=loop?min(.79/max(.001,peak),.108*sqrt(frames/max(.001,square))):.941/max(.001,peak);
   for(let i=0;i<frames;i++)data[i]*=norm;
   return {data};
 }
 function body(id){
   const [kind,hz,count,irregular]=voices[id];
   return make(id,2.863,true,(band,random)=>{
     const low=band(33,122),mid=band(93,662),air=band(769,4510),jitter=band(5,38);
     let cycle=0,throat=0;
     return t=>{
       cycle+=hz/SR*(1+.0027*sin(8*t)+.0037*cos(4.76*t)+.227*jitter());
       const engine=cycle/max(1,count),k=cycle+irregular*wave(engine+.113);
       const pulse=exp(-8*fract(k));
       if(kind==='piston'||kind==='diesel'){
         // A firing impulse excites a short exhaust resonance. Uneven timing
         // gives the V-twin its alternating short and long pressure strokes.
         const combustion=(pulse-.125)*(.821+.228*wave(engine+.1));
         const block=.318*wave(k)+.192*wave(k*2+.131)+.14*wave(engine*2);
         const charge=.511*mid()+.107*air();
         const grit=tanh(2.5*combustion+block+charge*(.36+pulse));
         throat+=(grit-throat)*(kind==='diesel'?.042:id==='vespa'?.239:.147);
         return throat+.19*grit+low()*(kind==='diesel'?2.38:.94)+.081*wave(engine*3+.076);
       }
       if(kind==='prop'){
         const blade=exp(-11*fract(k+.013));
         return .18*wave(k)+.086*wave(k*3)+(.47+1.15*blade)*mid()+.91*low()
          +blade*(.476+air()*.163)+.062*wave(4.131*k+.086*wave(engine))+
          (id==='heli'?.453*blade*wave(2.96*k):.119*wave(k*1.487));
       }
       if(kind==='steam')return low()+.27*wave(11.27*cycle)+pulse*(mid()*1.15+air()*.216+.72)+.073*air();
       if(kind==='turbine'){
         const rumble=id==='starship'?2.85:id==='rocket'?2.5:1.31;
         const bearing=id==='jet'?.066:id==='j35'?.059:id==='f35'?.047:id==='destroyer'?.041:.008;
         return (rumble*low()+.49*mid()+.107*air())*(.94+.103*wave(1.19*t)+.154*wave(engine))+
           .037*wave(k)+bearing*(wave(cycle*5.6+.051*wave(6*t))+.37*wave(8.16*cycle));
       }
       if(kind==='electric')return (.154*wave(cycle)+.084*wave(2.01*cycle)+.043*wave(cycle*6.013))
         *(.91+.129*wave(engine))+.357*mid()+low()+.041*air();
       if(kind==='foil')return .932*mid()+.207*air()+low()+.087*wave(347*t+.383*sin(t*6))*(.43+.4*cos(3.2*t));
       if(kind==='burner')return (.28+hill(t,.81,6)+.46*hill(t,2.226,7))*(low()*2+mid()*.66+air()*.142);
       const flap=hill(t,.31,36)+hill(t,1.22,29)+hill(t,1.379,41)+hill(t,2.47,32);
       return .45*mid()+.12*air()+low()+flap*(.87*wave(117*t)+.44*air()+2.9*low())+.021*random();
     };
   });
 }
 function surface(region){
   return make('@'+region,4.681,true,(band,random)=>{
     const bass=band(38,161),hiss=band(1291,6812),roll=band(138,783);
     return t=>{
       const wavelet=.56+.28*sin(3.27*t)+.135*sin(11.98*t+.515*sin(5.19*t));
       if(region==='reef')return bass()*.71+roll()*(.479+wavelet)+.37*hiss()*wavelet;
       if(region==='mesa'||region==='moon')return bass()+roll()*.44+hiss()*.127+
         (random()>.997?random()*.536:0)+hill(fract(t*2.11),.033,71)*bass()*1.25;
       if(region==='orbit')return bass()*2.3+roll()*.267+hiss()*.026;
       return (1+.25*wavelet)*(bass()*1.41+roll()*.61+hiss()*.128);
     };
   });
 }
 // Both mechanisms follow the deck solver continuously. The drum runs
 // while the cable pays out, the lift fan follows the actual nozzle blend.
 function deckMotor(jet){
   return make(jet?'@hydraulic-drum':'@lift-fan',2.411,true,(band)=>{
     const bearing=band(39,134),air=band(658,4191),duct=band(127,873),variation=band(8,52);
     let spin=0;
     return t=>{
       spin+=(jet?37.2:28.6)/SR*(1+.124*variation()+.007*sin(9*t));
       const blade=exp(-7.4*fract(spin));
       if(jet){
         const chatter=hill(fract(spin*3.91),.12,11);
         return 1.73*bearing()+(.62+.49*blade)*duct()+.29*air()*chatter+
           .124*wave(5.811*spin+.28*wave(spin))+.036*wave(16.22*spin);
       }
       const rush=1.63*bearing()+.69*duct()+.182*air();
       return rush*(.76+.39*blade+.149*wave(2.038*spin))+.101*wave(6.61*spin)
         +.049*wave(11*spin+.13*sin(21*t))+.018*wave(27.71*spin);
     };
   });
 }
 function signal(id){
   const [,,,,,hz,duration,kind]=voices[id];
   return make('!'+id,duration,false,(band)=>{
     const air=band(260,2630),chuff=band(31,342);
     let phase=0;
     return (t,u)=>{
       const x=phase;
       phase+=hz/SR*(1-.039*exp(-41*t)+.0039*sin(36*t)-.012*u*u);
       const bell=kind==='bell',sonar=kind==='sonar';
       if(bell||sonar)return exp(-4*u)*(wave(x)+.52*wave(x*1.008)+
         (bell?.31*wave(x*2.64)+.178*wave(x*3.36):.16*wave(x*1.98)))+.291*air()*exp(-119*t);
       const deep=kind==='foghorn',soft=kind==='whistle'||kind==='steam';
       const ramp=limit(u*(deep?8:17))*limit((1-u)*(deep?3.27:5.1));
       if(kind==='radio')return ramp*(wave(x*1.213+.17*sin(44*t))+.243*air())*(.061+.939*limit(abs(.539-u)*18));
       if(soft)return ramp*((.756+.141*wave(6.3*t))*wave(x)+.258*wave(x*2.028)+.269*air()+.591*chuff());
       const carrier=wave(x)+.524*wave(2*x+.1)+.218*wave(3*x)+.091*wave(5*x+.092);
       const beating=kind==='pair'||deep?.495*wave(x*1.157)+.19*wave(x*2.31):.106*wave(4*x);
       return ramp*tanh(carrier+beating+.187*chuff()+.051*air());
     };
   });
 }
 function hit(name){
   return make('#'+name,seconds[name],false,(band,random)=>{
     const low=band(29,133),mid=band(121,738),air=band(719,5900);
     return (t,u)=>{
       const arc=sin(PI*u),edge=exp(-27*t),tap=exp(-68*t);
       switch(name){
         case 'clack': return (edge+hill(t,.065,69)*.749)*(mid()*1.81+air()*.71+wave(142*t)+.34*wave(484*t));
         case 'click': return (tap+hill(t,.046,141)*.67)*(random()+.43*wave(1251*t));
         case 'arrestor': {
           const scrape=hill(t,.074,13.8)+.39*hill(t,.183,26);
           const cable=wave(184*t+.69*wave(9*t))+.5*wave(398*t)+.27*wave(879*t);
           return edge*(mid()*1.63+air()*.721+1.07*wave(103*t))+
             scrape*(mid()+.343*air())+exp(-5.4*t)*(.424*cable+low()*.98);
         }
         case 'sonic': {
           // N-wave: a steep compression, pressure ramp and a second shock.
           // Short reflections and band-limited turbulence follow the fronts.
           const dt=t-.008,tail=dt-.116
           const n=dt>=0&&tail<0?1-2*dt/.116:0
           const shock=hill(dt,0,94)+.8*hill(tail,0,88)
           const bass=(dt<0?0:exp(-9*dt)*wave(dt*(73-36*dt)))+
             (tail<0?0:.8*exp(-7*tail)*wave(tail*(53-14*tail)))
           return n*.69+bass*.62+shock*(1.7*mid()+.55*air())+
             (hill(dt,.03,3.5)+.25*hill(tail,.21,12))*(low()*2.17+mid()*.49)
         }
         case 'thump': return exp(-6*u)*(wave(t*(109-148*t))+.746*mid()+.79*low())+tap*air();
         case 'rev': return arc*tanh(wave(t*(76+56*u))+.54*wave(t*(154+109*u))+mid()*.92+low()*2.44);
         case 'zip': return arc*(.72*wave(t*(543+753*u))+.847*mid()+.216*air());
         case 'paper': return (hill(t,.11,32)+hill(t,.174,23)+hill(t,.283,20)+hill(t,.501,32))*(mid()+.42*air());
         case 'puff': return limit(19*u)*exp(-2.1*u)*(low()*2.78+mid()+air()*.131);
         case 'grit': return exp(-4*u)*(.51*air()+mid()+(random()>.993?.56*random():0));
         case 'splash': return limit(18*u)*exp(-2.8*u)*(low()*1.276+mid()+air()*(.374+.261*sin(28*t)));
         case 'rush': return (low()*1.97+mid()+.161*air())*hill(u,.51,6.2);
         case 'hiss': return (mid()*.71+air()*.946)*exp(-3*u)*limit(16*u);
         case 'servo': return arc*(.31*wave(231*t+2*arc)+.146*wave(713*t+6*arc)+mid()*.72)*(.819+.181*wave(22*t));
         case 'rope': return (wave(288*t+.36*wave(14*t))*.277+.69*mid()+.31*air())*(hill(u,.23,12)+hill(u,.67,17));
         case 'jet': return (low()*1.782+mid()+air()*.23+.106*wave((1261-269*u)*t))*hill(u,.41,4.6);
         case 'rotors': return arc*(low()+mid()*.6+exp(-8*fract(24.5*t))*(.634+mid()*1.11));
         case 'ping': return exp(-4*u)*(wave(1093*t+.17*sin(12*t))+.751*wave(1099*t));
         case 'pass': return exp(-5*u)*(.79*wave(1318*t)+.64*wave(1325*t)+.236*wave(2917*t))+.47*air()*tap;
         case 'miss': return exp(-5*u)*(wave(t*(184-98*u))+.47*wave(t*(353-116*u))+mid());
       }
     };
   });
 }
 if(key==='@hydraulic-drum'||key==='@lift-fan')return deckMotor(key==='@hydraulic-drum');
 if(key[0]==='@')return surface(key.slice(1));
 if(key[0]==='!')return signal(key.slice(1));
 if(key[0]==='#')return hit(key.slice(1));
 return body(key);
},{voices,seconds},keys,priority);

function samples(ctx){
 const read=key=>motorSamples(ctx,key).data;
 return {body:read,surface:r=>read('@'+r),signal:id=>read('!'+id),hit:key=>read('#'+key),
   deckMotor:jet=>read(jet?'@hydraulic-drum':'@lift-fan')};
}

export function engines(ctx,bus){
 const sound=samples(ctx);
 let active=null;
 function open(id,deck){
   const region=fleet[id].region,sources=new Set(),master=ctx.createGain();
   master.gain.value=0;
   const filter=id==='sub'?ctx.createBiquadFilter():null;
   if(filter){filter.type='lowpass';filter.frequency.value=16000;master.connect(filter);filter.connect(bus.fx)}
   else master.connect(bus.fx);
   const t=ctx.currentTime;
   function play(buffer,level,rate,pan,delay=0,loop=false,offset=0){
     const src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
     src.loop=loop;src.buffer=buffer;src.playbackRate.value=rate;
     gain.gain.value=level;stereo.pan.value=pan;
     src.connect(gain);gain.connect(stereo);stereo.connect(master);
     sources.add(src);
     src.onended=()=>{
       sources.delete(src);src.disconnect();gain.disconnect();stereo.disconnect();
       if(!sources.size){master.disconnect();filter?.disconnect()}
     };
     src.start(ctx.currentTime+delay,offset);
     return {rate:src.playbackRate,level:gain.gain,pan:stereo.pan};
   }
   const ambience=sound.surface(region),core=play(sound.body(id),0,1,0,0,true);
   const left=play(ambience,0,.944,-.83,0,true),right=play(ambience,0,1.051,.83,0,true,1.732);
   const auxiliary=deck?play(sound.deckMotor(id==='j35'),0,.63,0,0,true):null;
   return {id,master,filter,sources,core,left,right,play,auxiliary,previous:1,load:0,stamp:t,horn:-20,act:-20,gate:-20};
 }
 function stop(){
   if(!active)return;
   const {master,sources}=active,now=ctx.currentTime;active=null;
   master.gain.cancelScheduledValues(now);
   master.gain.setTargetAtTime(0,now,.01);
   // Includes delayed action cues. No old landings or echoes after a restart.
   for(const s of sources)s.stop(now+.071);
 }
 function carrierMix(a,course,target){
   const p=course.deck,jet=course.id==='j35',phase=p.phase,fan=limit(p.fan||0);
   const {t=0,speed=0,steer=0,throttle=0}=course;
   const rig=a.auxiliary;
   const fire=(key,gain,rate,pan=0,delay=0)=>a.play(sound.hit(key),gain,rate,pan,delay);
   // Reopening the audio graph partway through a manoeuvre must not
   // replay the original impact. Read event edges, not the rendered frames.
   const entering=phase!==a.deckPhase&&(a.deckPhase!==undefined||(p.clock??0)<.13);
   if(entering){
     switch(phase){
       case 'spool':
         fire('clack',.152,.674,-.166);
         fire('servo',.096,.948,.201,.063);
         fire('hiss',.083,.93,-.22,.287);
         break;
       case 'catapult':
         fire('thump',.253,.731);
         fire('clack',.147,.787,.132,.028);
         fire('hiss',.166,.638,-.48,.043);
         fire('puff',.195,.654,.39,.088);
         fire('rush',.186,.598,.19,.166);
         break;
       case 'arrest':
         fire('arrestor',.289,.947+.004*((p.wire??38)-38),-.171);
         fire('thump',.224,.727,.061,.035);
         fire('rope',.117,.942,.661,.095);
         fire('hiss',.09,.581,-.52,.155);
         break;
       case 'rise':
         fire('clack',.101,1.033,-.22);
         fire('servo',.116,.75,.27,.049);
         fire('puff',.133,1.16,.05,.386);
         break;
       case 'parked':
         if(jet)fire('clack',.123,.663,.33,.058);
         else{
           fire('thump',.184,.916);
           fire('grit',.069,.893,.26,.027);
         }
         break;
       case 'missed':
         fire('jet',.191,.862,.081);
         break;
       case 'climb':
         if(jet){
           fire('servo',.104,.833,.31,.5);
           fire('clack',.101,.91,-.194);
           fire('hiss',.115,.61,.325,.039);
         }else fire('servo',.107,.521,.205);
         break;
     }
   }
   if(jet){
     if(phase==='approach'&&a.deckPhase==='approach'&&a.armed!==p.armed)
       fire('servo',.104,p.armed?1.21:1.489,-.28);
     if(phase==='approach'&&p.contact>.5&&a.contact<.5){
       fire('thump',.198,.912);fire('grit',.139,1.232,.16,.036);
     }
     if(phase==='parked'&&p.wire==null&&a.wire!=null)fire('rope',.097,.721,-.48);
     const v=limit(speed/34),pull=phase==='arrest'?limit(p.tension||0):0;
     target(rig.rate,.42+.83*v+.194*pull,.063);
     target(rig.level,phase==='arrest'?(.19+.212*pull)*Math.sqrt(v):0,.063);
     target(rig.pan,.21*sin(t*5.76));
   }else{
     const ground=limit(1-(p.lift||0)/18);
     target(rig.rate,.391+fan*.624+.113*throttle,.139);
     target(rig.level,fan*(.264+.084*ground+.043*throttle),.098);
     target(rig.pan,limit(.157*steer+.024*sin(t*4.17),-.19,.19));
     if(phase==='parked'&&fan<.13&&a.fan>=.13)fire('clack',.082,1.017,.16);
   }
   a.deckPhase=phase;a.armed=p.armed;a.contact=p.contact;a.wire=p.wire;a.fan=fan;
 }
 function update(course){
   const id=course?.id;
   if(!voices[id]){stop();return}
   const deck=!!course.deck&&!course.preview;
   if(active?.id!==id||!!active.auxiliary!==deck){stop();active=open(id,deck)}
   const a=active,profile=voices[id],now=ctx.currentTime;
   const {speed=0,steer=0,boost=0,action=0,climb=0,wet=0,night=0,preview=false,t=0}=course;
   const flight=course.launch||course.returnFlight||course.orbital||course.sonic
   const re=course.returnFlight
   const mach=flight?.mach
   if(!preview&&mach!=null&&a.mach!=null&&(mach>=1)!==(a.mach>=1)&&now-(a.lastBoom??-10)>1.4){
     // Two pressure impulses, followed by the receding low-frequency tail.
     a.play(sound.hit('sonic'),.67,mach>=1?1:.93,-.09)
     a.play(sound.hit('thump'),.29,.52,.14,.119)
     a.play(sound.hit('rush'),.23,.61,.21,.074)
     a.lastBoom=now
   }
   a.mach=mach
   if(!preview&&re&&re.phase!==a.phase){
     if(re.phase==='burn')a.play(sound.hit('jet'),.29,.48,0)
     if(re.phase==='heat')a.play(sound.hit('hiss'),.23,.36,.16)
     if(re.phase==='main'||re.phase==='drogue'){
       a.play(sound.hit('clack'),.27,.72,-.25)
       a.play(sound.hit('rope'),.32,.62,.18,.12)
       a.play(sound.hit('puff'),.39,.71,0,.29)
     }
     if(re.phase==='landed'&&re.type!=='wing'){
       a.play(sound.hit('thump'),.39,.58,0)
       if(re.type==='chute'&&id!=='rocket'){
         a.play(sound.hit('splash'),.48,.69,-.27)
         a.play(sound.hit('splash'),.35,.48,.32,.12)
       }
     }
   }
   if(!preview&&re?.filmTime<24){
     const t=re.filmTime
     const cue=(start,sample,gain,pitch,pan=0)=>{
       if((a.recoveryTime??-1)<start&&t>=start)a.play(sound.hit(sample),gain,pitch,pan)
     }
     const story=recoveryScripts[id]
     if(story){
       for(let i=0;i<story.cuts.length;i++){
         cue(story.cuts[i]+.12,story.sound[i],i===6?.088:.146,i===6?1.34:.68+.057*i,i%2?.23:-.15)
       }
       if(story.transfer!=='beam'){
         cue(story.cuts[1]*.56+story.cuts[2]*.44,'clack',.193,.83,.16)
       }
       if(id==='starship')cue(6.47,'thump',.147,.64,-.41)
       if(id==='probe')cue(15.58,'servo',.116,.88,.34)
     }
     a.recoveryTime=t
   }else a.recoveryTime=-1
   if(course.launch){
     const L=course.launch;
     if(L.armed&&L.time<0&&a.count!==Math.ceil(-L.time)){
       a.count=Math.ceil(-L.time);a.play(sound.hit('ping'),.097,1.01+(5-a.count)*.091,0);
     }
     if(L.time>=0&&L.stage!==a.stage){
       if(id==='starship'?L.stage===2:L.stage>0&&!(id==='shuttle'&&L.stage===2)){a.play(sound.hit('clack'),.179,.702,.49);a.play(sound.hit('puff'),.2,.66,-.44,.07)}
       a.play(sound.hit('thump'),.282,.735,0);
       if(L.stage<3&&!(id==='shuttle'&&L.stage===2)&&!(id==='starship'&&L.stage===2))a.play(sound.hit('jet'),.34,.543+.067*L.stage,0,.09);
       a.stage=L.stage;
     }
     if(!L.armed||L.time<0)a.stage=-1;
   }else a.stage=-1;
   if(!deck&&course.phase!==a.phase){
     if(course.phase==='rollout'){a.play(sound.hit('thump'),.19,.91,0);a.play(sound.hit('grit'),.118,1.43,.15)}
     if(course.phase==='climb'||course.phase==='missed')a.play(sound.hit('servo'),.104,.833,.31,.5);
     a.phase=course.phase;
   }
   const v=limit(abs(speed)/fleet[id].cruise,0,2.79),drive=min(1.65,v);
   const dt=limit(now-a.stamp,.007,.16);
   a.stamp=now;
   const acceleration=limit((v-a.previous)/dt,-1,1);a.previous=v;
   a.load+=(acceleration-a.load)*(1-exp(-9.3*dt));
   if(course.gear!==undefined&&a.gear!==undefined&&a.gear!==course.gear&&!preview&&fleet[id].region==='mesa'){
     a.play(sound.hit('clack'),.046,1.14,0);
   }
   a.gear=course.gear;
   const load=limit(.62*boost+.4*action+.26*a.load+.19*abs(climb)+.32*(course.throttle||0),-.29,1);
   const road=fleet[id].region==='mesa',space=fleet[id].region==='orbit';
   const kind=profile[0],windOnly=kind==='canvas'||kind==='foil'||kind==='burner';
   const fluctuation=.004*sin(t*7.61)+.007*sin(2.21*t);
   let rate=.494+.488*drive+.202*load+fluctuation;
   if(road&&id!=='vespa'){
     // Staggered shifts prevent the pitch climbing indefinitely on a boost.
     const rpm=course.rpm??limit(v*.6);
     rate=.41+1.22*rpm+.17*load+fluctuation;
   }else if(kind==='prop'){
     rate=(id==='heli'?.891+.079*drive:.654+.312*drive)+.137*load+fluctuation;
   }else if(windOnly){
     rate=.764+.234*drive+.093*load;
   }
   if(deck)rate+=.301*limit(course.throttle||0)*(1-.607*min(1,drive));
   const burner=kind==='burner';
   const running=burner?.537+.95*action+.27*abs(climb):.45+.43*min(1.29,drive)+.318*load;
   const power=flight?.thrust||flight?.oms||0
   const structure=power?max(.08,power):flight?.phase==='landed'?0:flight?.zero>.85?.024:.095
   const level=profile[4]*running*(1-.076*night)*(space?structure:1);
   const side=limit(steer*.179+.031*sin(1.662*t),-.24,.24);
   const motion=limit(v,0,1.62);
   const rumble=re?.phase==='landed'&&re.type==='chute'?.033:(re?.thermal||0)*.13
   const wash=space?rumble+.29*Math.sqrt(limit((flight?.q||0)/38000)):(.047+.18*(course.slip||0)+.138*motion+.057*abs(steer)+.059*boost+.043*wet);
   const target=(p,value,slew=.086)=>p.setTargetAtTime(value,now,slew);
   if(deck)carrierMix(a,course,target);
   if(a.filter){
     const depth=course.depth||0,immersion=limit(depth/4);
     target(a.filter.frequency,16000*(1-immersion)+immersion*(1690+670*exp(-depth*.03)),.095);
     if(immersion>.65&&(!a.under||a.beat==null||t-a.beat>11)){
       a.beat=t;
       a.play(sound.hit('ping'),.092,.78,-.24);
       a.play(sound.hit('ping'),.038,.75,.52,.47);
     }
     a.under=immersion>.65;
     rate*=1-.24*immersion;
   }
   target(a.master.gain,preview?.314:.896,.032);
   target(a.core.rate,rate,kind==='turbine'?.174:road?.058:.102);
   target(a.core.level,level);target(a.core.pan,side);
   target(a.left.rate,course.depth>1?.392:.753+.238*drive+.083*load,.139);
   target(a.right.rate,course.depth>1?.427:.846+.211*drive+.071*load,.114);
   target(a.left.level,wash*(1-side));target(a.right.level,wash*(1+side));
 }
 function cue(type,id,interval){
   if(!active||active.id!==id||ctx.currentTime-active[type]<interval)return false;
   active[type]=ctx.currentTime;return true;
 }
 function horn(id){
   if(!cue('horn',id,.21))return;
   const {play}=active,buf=sound.signal(id),ship=voices[id][7]==='foghorn';
   const level=ship?.143:.113;
   play(buf,level,1,.07);
   if(['chopper','vespa','roadster','plane'].includes(id))play(buf,.085,1.011,-.16,buf.duration+.031);
   play(buf,level*.167,.991,-.64,ship?.246:.093);
   play(buf,level*.119,1.003,.63,ship?.392:.163);
 }
 function act(id){
   if(!cue('act',id,.274))return;
   if(id==='liner')horn(id);
   for(const [name,delay,gain,rate,pan=0] of moves[id]){
     active.play(sound.hit(name),gain,rate,pan,delay);
   }
 }
 function gate(ok){
   if(!cue('gate',active?.id,.113))return;
   active.play(sound.hit(ok?'pass':'miss'),ok?.112:.137,1,0);
 }
 return {update,stop,horn,act,gate};
}
