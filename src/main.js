import './coastCharts.js'
import {handheld} from './handheld.js'
import {trackResidency} from './residency.js'
import {readProfile} from './playerProfile.js';
import {viewport} from './viewport.js';
import {walkInput} from './walkInput.js';
import {followSeat} from './follow.js';
let footInput;
import {closet} from './closet.js';
import {cycleContacts} from './contacts.js';
import {operations} from './operation.js';
import {displayPanel,gfx,modeName,qualityPreset,isAuto,setAutoProfile,presets} from './graphics.js';
import {calibrate,ceiling,plan,prepare} from './prepare.js';
import {buildId,forRenderer,clearPreheat} from './preheatStore.js';
import {openShaderSources,saveShaderSources,shaderSourceStats,shaderSourcesReady,clearShaderSources} from './shaderSources.js';
import {transit} from './transit.js';
import {prepareSounds,hintSounds} from './soundBank.js';
import {clearLibrary} from './shaderLibrary.js'
let warmCloset,localProfile,stream,dirty=false,lastProfile,viewCount,worldScenes,lastRevision;
let adaptive,budget;
function advice(){
 if(!adaptive)return '正在测量渲染性能'
 return (isAuto()?'自动调节':'自动档建议')+' · '+adaptive.name+'　'+adaptive.edge+' px 长边　·　目标 '+adaptive.goal+' FPS'
}
let ops,graphics,returnPaused=false,warming=false,cancelled=false,report='主场景已就绪';
let statTime=0,frames=0;
const qualityIndex=()=>gfx.resolution===0?1:gfx.resolution===1280?0:2;
import {cycleStep,snapshot} from './dynamics.js';
import {expedition} from './journey.js';
import {engines} from './engines.js';
import {departure,travelFrame,isSpace,isAir} from './routes.js';
import {climate} from './climate.js';
let journey,motors;
import {director} from './director.js';
import {takeRecorder} from './review.js';
const recorder=takeRecorder();
import {stage,ready} from './stage.js';
import {loadTextures} from './media.js';
import {gpuStage} from './gpuEntry.js';
import {filmCamera,rideCamera,views} from './camera.js';
import {PI,tau,clamp,cos,sin,smooth,mix} from './model.js';
import {createFoley} from './foley.js';
import {weatherControls} from './weatherControls.js';
import {createWeatherAudio} from './weatherAudio.js';
import {readAsset,decodeClip} from './asset.js';
import cinemaAudio from '../sound/film51.mp4';
import score from '../sound/score.m4a';
import {scorebook} from './scorebook.js';

const $=id=>document.getElementById(id),body=document.body;
let canvas=document.querySelector('canvas');
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const text=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
let weather,weatherFX,toastTimer,hideTimer,studio,resumeOnExit;
function toast(label,duration=1460){
  text('toast',label);$('toast').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),duration);
}
function flash(strength=.54,ms=345){
  $('flash').animate([{opacity:strength},{opacity:0}],{duration:ms,easing:'ease-out'});
}
function tools(){
  body.classList.remove('quiet');clearTimeout(hideTimer);
  if(movie&&!paused&&!seeking&&$('skyMenu').hidden)hideTimer=setTimeout(()=>body.classList.add('quiet'),1550);
}

let movie=false,paused=false,seeking=false,time=0,epoch=0,frame,scene,aspect=1,grade=qualityIndex(),bufferW,bufferH;
const q={id:'bike',crank:0,wheel:0,air:false,route:0,stroke:0,power:false,height:.54,vertical:0,lane:0,direct:1,pass:null,t:0,x:24,travel:0,z:0,velocity:5.35,vz:0,lean:0,yaw:0,wingCamera:0,watch:false,portrait:0,notice:-10,cursorX:0,cursorY:0,lookX:0,lookY:0,ocean:0,surf:0,manual:false,view:0,spread:0,wings:false,ring:0,bell:-3,angle:views[0][0],tilt:views[0][1],dist:views[0][2],fov:views[0][3]};
let orbit=[...views[0]],ctx,foley,track,bus,filmMusic,sixTrack,soundtrack,enabled=false;
const audioGate=window.pelicanAudio;
const drive=new Set(),pointers=new Map();

let cockpit=false;
const screens=new Map(),touches=new Map();
function consoleState(){
 const id=journey?.state?.id||'bike';
 if(!screens.has(id))screens.set(id,{light:true,unit:id==='airliner'||journey?.state?.region==='reef'?1:0,mode:0,pan:0,tilt:0});
 return screens.get(id);
}
function seat(on=!cockpit){
 if(on&&journey?.state?.passenger)return toast('请用航班栏切换左右舷窗和外景')
 if(on&&journey?.inRecovery)return
 if(movie||journey?.browsing)return;
 if(journey?.state?.world?.foot&&on)return journey.worldKey('Digit1')
 cockpit=on;body.classList.toggle('cockpit',on);
 pressed('seatCam',on);$('seatCam').querySelector('span').textContent=on?'外景':'座舱';
 $('seatCam').title=on?'回到外部视角 (1)':'第一人称驾驶舱 (1)';
 const s=consoleState();s.pan=s.tilt=s.lookDelay=0;s.centering=false;s.pressed='';
 touches.clear();drive.wheel=drive.pull=drive.pedal=drive.lever=0;canvas.style.cursor='';
 if(on){
   gesture();weather.close();
   toast(journey?.state?.returnFlight?.type==='chute'?'左表换单位 · 中屏切页 · 下排执行指令':journey?.state?.id==='bike'?'左表换单位 · 中屏切页 · 右表踩踏':journey?.state?.id==='airliner'?'左屏切单位 · 导航屏切页 · 拖动油门与操纵器':'左表换单位 · 中屏切页 · 右表推油门',2100);
 }
 stream?.hint(journey.state?.id||'bike');
 dirty=true;
}
function controlPanel(key,value){
 const s=consoleState(),d=journey.state;
 s.pressed=key;
 switch(key){
   case 'airDevice':journey.flightCommand('device');break;
   case 'airGear':journey.flightCommand('toggleGear');break;
   case 'airBrake':journey.flightCommand('brake');break;
   case 'airPanel':journey.flightCommand('expand');break;
   case 'airHold':journey.flightCommand('hold');break;
   case 'lamp':journey.lamp();break;
   case 'level':journey.setDepth(d.depth);break;
   case 'ascend':journey.setDepth(0);break;
   case 'glass':s.quiet=!s.quiet;toast(s.quiet?'关闭平视数据':'开启平视数据',850);break;
   case 'light':s.light=!s.light;break;
   case 'mode':s.mode=(s.mode+1)%3;toast(['主仪表','航向与距离','惯性与载荷'][s.mode],960);break;
   case 'unit':s.unit=(s.unit+1)%3;toast(['公里 / 时','节','英里 / 时'][s.unit],960);break;
   case 'lever':
      if(d?.aircraft&&!d.airReturn){journey.flightCommand('throttle',value);break}
      drive.lever=value;
      if(journey.flying)journey.spaceControl('throttle',value);
      if(!d&&q.air)q.power=value>.36;
      if(paused)pause(false);
      break;
   case 'hold':if(d)journey.gearbox(true);else {q.coasting=!q.coasting;toast(q.coasting?'手动踏频':'保持当前车速',930)}break;
   case 'gear':journey.gearbox(false);break;
   case 'skill':wings();break;
   case 'horn':bell();break;
   case 'fly':fly(!q.air);break;
   case 'bridge':journey.navalKey();break;
   case 'land':case 'hook':journey.deckControl(key);break;
   case 'pause':toggle();break;
   case 'outside':seat(false);break;
 }
 if(paused)paint();
}
function grip(key,e){
 if(!['stick','steer','bars','power','brake'].includes(key))return false;
 const axis=key==='power'?'lever':key==='brake'?'pedal':'wheel';
 const ref={x:viewport.x(e),y:viewport.y(e),axis,control:key};
 touches.set(e.pointerId,ref);
 if(axis==='wheel')drive.wheel=0;
 else drive[axis]=axis==='pedal'?1:.58;
 if(paused)pause(false);
 return true;
}
function dragGrip(ref,e){
 const dx=(viewport.x(e)-ref.x)/Math.min(viewport.width*.122,135),dy=(ref.y-viewport.y(e))/Math.min(viewport.height*.145,106);
 if(ref.axis==='wheel'){
   drive.wheel=bound(dx,-1,1);
   if(ref.control==='stick'||ref.control==='bars')drive.pull=bound(dy,-1,1);
 }else drive[ref.axis]=clamp((ref.axis==='pedal'?1:.58)+dy);
}
function releasePanel(e){
 const key=touches.get(e.pointerId);if(!key)return;
 touches.delete(e.pointerId);consoleState().pressed='';
 if(key==='lever')drive.lever=0;
 if(key.axis){drive[key.axis]=0;if(key.axis==='wheel')drive.pull=0}
 if(paused)paint();
}
let songVolume=78,lastVolume=78,atlasOpening=false;
try{
 const value=localStorage.getItem('tailwind.music.volume');
 if(value!==null&&Number.isFinite(+value))songVolume=bound(+value,0,100);
 if(songVolume>0)lastVolume=songVolume;
}catch{}
function musicID(){
 if(journey?.browsing)return journey.state?.id??'bike';
 return journey?.state?.id??(q.air?'glide':'bike');
}
function nowPlaying(id){
 const button=$('sound');
 if(id)button.dataset.bgm=id;else delete button.dataset.bgm;
 const title=id==='movie'?'WATA6 · 电影原声':scorebook[id]?.[0];
 const mode=bus?.six?'5.1 环绕声':'立体声';
 button.title=enabled?(title?title+' · ':'')+mode+' · 静音 (M)':'开启声音 (M)';
 $('songToggle').classList.toggle('playing',!!id&&id!=='movie'&&songVolume>0);
}
function musicControls(){
 const on=enabled&&songVolume>0;
 $('songVolume').value=String(songVolume);
 $('songVolume').setAttribute('aria-valuetext',songVolume+'%');
 $('songVolume').style.setProperty('--volume',songVolume+'%');
 $('songLevel').textContent=songVolume+'%';
 pressed('songToggle',on);
 $('songToggle').title=on?'关闭背景音乐 (N)':'开启背景音乐 (N)';
 $('songToggle').setAttribute('aria-label',$('songToggle').title);
 soundtrack?.volume(songVolume/100);
}
function syncGameMusic(){
 if(!soundtrack)return;
 const browsing=journey?.browsing;
 if(!enabled||document.hidden||seeking||!songVolume||paused&&!browsing){
   soundtrack.silence();return;
 }
 if(!movie)soundtrack.play(musicID(),browsing);
}
function changeVolume(value){
 songVolume=bound(Math.round(value),0,100);
 if(songVolume>0){
   lastVolume=songVolume;
   if(!enabled)audioSwitch(true);
 }
 try{localStorage.setItem('tailwind.music.volume',String(songVolume))}catch{}
 musicControls();syncGameMusic();
}
function toggleMusic(){
 if(movie)return toast('电影模式使用原声混音 · M 静音');
 changeVolume(enabled&&songVolume?0:lastVolume);
 if(!journey.browsing)toast(songVolume?'♫  '+scorebook[musicID()][0]:'背景音乐已关闭',1300);
}
// Keep the 48-second film locked to the transport, including scrubbing and replay.
function stopSceneAudio(){
 foley?.stop();weatherFX?.stop();motors?.stop();
 if(track){
   const g=track.level.gain,t=ctx.currentTime;
   g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.014);
   track.node.stop(t+.086);track=null;
   nowPlaying(null);
 }
}
function scoreOn(){
 const encoded=bus?.six&&sixTrack;
 if(!movie||!(encoded||filmMusic)||!enabled||paused||seeking||track||document.hidden)return;
 if(time>=47.999)return;
 const node=ctx.createBufferSource(),level=ctx.createGain();
 node.buffer=encoded||filmMusic;node.connect(level).connect(encoded?ctx.destination:bus.score);
 track={level,node};const now=ctx.currentTime;
 level.gain.setValueAtTime(0,now);
 level.gain.linearRampToValueAtTime(encoded?1:1.12,now+Math.min(.072,(48-time)*.55));
 if(!encoded){
    if(time<46.5)level.gain.setValueAtTime(1.12,now+46.5-time);
    level.gain.linearRampToValueAtTime(0,now+48-time);
 }
 node.start(now,time);nowPlaying('movie');
}
// A phone should never decode the film print just to hear a vehicle.
// Keep the gesture-created mixer live, then start the film at its current
// transport position as soon as the selected print is available.
let filmLoad;
function requestFilm(){
 if(filmLoad||filmMusic||sixTrack)return;
 const owner=ctx;
 const active=()=>owner===ctx&&movie;
 async function read(file){
   const bytes=await readAsset(file);
   return active()?decodeClip(owner,bytes):null;
 }
 const task=(async()=>{
   if(bus.six){
     try{
       const full=await read(cinemaAudio);
       if(!active())return;
       if(full?.numberOfChannels===6&&Math.abs(full.duration-48)<.2){
         sixTrack=full;soundSync();return;
       }
     }catch{} // A device may offer six speakers but only stereo AAC.
   }
   if(!active())return;
   const stereo=await read(score);
   if(active()&&stereo){filmMusic=stereo;scoreOn()}
 })().catch(()=>{if(active())toast('电影配乐解码失败，已保留环境声')})
    .finally(()=>{if(filmLoad===task)filmLoad=null});
 filmLoad=task;
}
function soundSync(){
 stopSceneAudio();
 if(handheld&&!movie)filmMusic=sixTrack=null;
 if(atlasOpening)return;
 if(movie)soundtrack?.silence(.09,true);else syncGameMusic();
 if(!enabled||paused||seeking||document.hidden)return;
 if(movie){if(!sixTrack)foley.start(time);if(handheld)requestFilm();scoreOn()}
 else if(!journey?.active)foley.ride(q.velocity);
}
function audioState(context,on){
 const button=$('sound');
 if(on&&$('toast').textContent==='轻触画面开启声音')$('toast').classList.remove('show');
 button.toggleAttribute('data-waiting',!on&&!audioGate.muted);
 if(enabled===on&&(!on||context===ctx))return;
 try{
  if(on&&ctx!==context){
   ctx=context;
   const graph=audioGate.graph;
   bus=graph.bus;soundtrack=graph.soundtrack;
   graph.onTrack=nowPlaying;
   motors=engines(ctx,bus);
   graph.onError=(id,error)=>{
     console.warn('Music decode failed',id,error);
     toast('「'+scorebook[id][0]+'」解码失败，已保留环境声');
   };
   foley=createFoley(ctx,bus.fx,bus);weatherFX=createWeatherAudio(ctx,bus);
   if(handheld){
     filmLoad=filmMusic=sixTrack=null;
     if(bus.six)toast('5.1 环绕声');
   }else if(bus.six){
     // A discrete live mix is ready immediately. Use the encoded print on six-channel decoders.
     readAsset(cinemaAudio).then(bytes=>decodeClip(context,bytes)).then(buffer=>{
       if(buffer.numberOfChannels!==6||Math.abs(buffer.duration-48)>.2)return;
       sixTrack=buffer;
       if(movie&&enabled&&!paused&&!seeking)soundSync();
     }).catch(()=>{});
     toast('5.1 环绕声');
   }
   if(!handheld)readAsset(score).then(bytes=>decodeClip(context,bytes)).then(buf=>{filmMusic=buf;scoreOn()}).catch(()=>{if(movie&&!sixTrack)toast('电影配乐解码失败，已保留环境声')});
  }
  enabled=on;
 }catch(error){console.warn('音频初始化失败',error);ctx=null;enabled=false;toast('音频启动失败，请点喇叭重试')}
 pressed('sound',enabled);musicControls();nowPlaying(enabled?audioGate.track:null);$('sound').setAttribute('aria-label',enabled?'静音':'开启声音');
 soundSync();
}
function audioSwitch(on){audioGate.set(on||audioGate.stalled)}
function gesture(){audioGate.gesture()}
function clearDrive(){footInput?.reset();ops?.reset();drive.wheel=drive.pull=drive.pedal=drive.lever=0;touches.clear();if(cockpit)consoleState().pressed='';drive.analog={};drive.clear();document.querySelectorAll('.drive button,#backward').forEach(b=>b.classList.remove('down'))}
function pause(val){
 if(val){ops?.reset();footInput?.reset()}
 paused=val;body.classList.toggle('paused',paused);
 if(!movie)text('units',paused?'继续':q.air?'高度 M':'KM/H');
 if(!paused)epoch=performance.now()-time*1000;
 soundSync();tools();dirty=true;
}
function leaveJourney(){
 ops?.stop();
 if(!journey?.active)return;
 journey.leave();q.air=false;q.route=0;q.waiting=false;q.pass=null;
 clearDrive();attention(false);resetPreset(0);modeLabels();refreshDial();
}
function switchMode(on){
 if(cockpit)seat(false);
 leaveJourney();
 if(on===movie){if(on)playFrom(0);else resetPreset(0);return}
 body.classList.remove('clean');body.classList.toggle('movie',on);
 movie=on;clearDrive();pointers.clear();seeking=false;time=0;
 modeLabels();
 $('toast').classList.remove('show');pause(false);
}
function playFrom(t){
 time=bound(t,0,48);pause(time>=48);
}
function toggle(){if(journey?.state?.challenge?.done)return;if(movie&&time>=48)return playFrom(0);pause(!paused)}
function modeLabels(){
 const air=!movie&&q.air;
 body.classList.toggle('air',air);
 pressed('movie',movie);pressed('ride',!movie&&!air);pressed('glide',air);
 text('units',air?'高度 M':'KM/H');
 const on=air?q.power:q.wings;
 pressed('wings',on);
 $('wings').querySelector('span').textContent=air?(on?'滑行':'加速'):(on?'落地':'滑翔');
 $('wings').title=air?'加速或滑行 (空格)':'进入或退出滑翔 (空格)';
 $('glide').title=air?'返回桥面 (G)':'越过护栏，飞向海湾 (G)';
 $('glide').querySelector('span').textContent='海上滑翔';
 $('ride').querySelector('span').textContent=air?'回到骑行':'自由骑行';
 for(const [id,label] of [['faster',air?'爬升':'加速'],['slower',air?'降低高度':'刹车']]){
    $(id).setAttribute('aria-label',label);$(id).title=label+(id==='faster'?' (W / ↑)':' (S / ↓)');
 }
 $('seaView').querySelector('span').textContent=air?'贴浪飞行':q.view===5?'回到骑行':'贴水看海';
}
function fly(on){
 stream?.hint('bike');
 const fromTrip=journey.active;
 if(fromTrip)leaveJourney();
 if(movie)switchMode(false);
 if(q.air===on){if(paused||fromTrip)pause(false);resetPreset(0);return}
 clearDrive();weather.close();resetPreset(0);q.air=on;
 if(paused||fromTrip)pause(false);else syncGameMusic();
 q.pass=null;q.waiting=on;q.power=false;
 if(on){
   if(q.route===0){q.lane=0;q.vertical=0;q.height=.54;q.cruise=q.velocity}
   q.bell=-3;q.vz=0;
   toast('↑ 爬升 · ↓ 贴浪 · 左右转向',2500);
   if(enabled)foley.flap();
 }else{
   q.wings=false;toast('正在返回海岸公路',1650);
 }
 modeLabels();
}
function spot(){
 if(!q.air)return;
 if(paused)pause(false);
 resetPreset(0);q.direct=1;
 if(q.route<.86){q.waiting=true;toast('飞过护栏后自动跟随鲸跃');return}
 if(q.pass&&q.t-q.pass.start<5.6){toast('已锁定观鲸镜头',750);return}
 const x=q.x+q.velocity*2.8-2.1;
 // Keep the breach in open water, inshore of the light station.
 const nearIsland=smooth(181,195,x)*(1-smooth(223,236,x));
 q.pass={start:q.t,centerX:x,centerZ:30.7-8.67*nearIsland};
 q.waiting=false;
}
function attention(on){
 q.watch=on;pressed('gaze',on);
 $('gaze').querySelector('span').textContent=on?'拉远':'对视';
 $('gaze').title=on?'回到骑行镜头 (L)':'近距离对视 (L)';
 canvas.style.cursor='';
}
function gaze(){
 if(cockpit)seat(false);
 if(journey.active)return journey.gaze();
 if(movie)return;
 if(q.watch){attention(false);return}
 if(paused)pause(false);
 if(q.view===5||q.view===6||q.dist>6.6||q.tilt>.73)resetPreset(0);
 attention(true);q.notice=q.t;
 q.cursorX=q.cursorY=q.lookX=q.lookY=0;
}
function resetPreset(i){
 attention(false);
 orbit=[...views[i]];
 orbit[0]+=Math.round((q.angle-orbit[0])/tau)*tau;
 q.view=i;q.manual=false;
 $('seaView').querySelector('span').textContent=q.air?'贴浪飞行':i===5?'回到骑行':'贴水看海';
}
function wings(){
 ops?.pulse('skill');
 if(journey.active)return journey.skill();
 if(movie)return;
 if(paused)pause(false);
 if(q.air){q.power=!q.power;modeLabels();if(enabled&&q.power)foley.flap();return}
 if(!q.wings&&q.watch)attention(false);
 q.wings=!q.wings;
 pressed('wings',q.wings);$('wings').querySelector('span').textContent=q.wings?'落地':'滑翔';
 if(enabled)foley.flap();
}
function bell(){
 ops?.pulse('horn');
 if(journey.active&&journey.state?.id!=='bike')return journey.horn();
 if(movie)return;
 if(paused)pause(false);
 q.bell=q.t;const b=$('ring');b.classList.add('down');setTimeout(()=>b.classList.remove('down'),515);
 b.querySelector('svg').animate([{transform:'rotate(0)'},{transform:'rotate(-20deg)'},{transform:'rotate(20deg)'},{transform:'rotate(-12deg)'},{transform:'rotate(0)'}],{duration:350,iterations:2});
 if(enabled)foley.ring(scene.birdPan());
}
function camera(i){
 if(journey?.state?.world?.foot&&!journey.browsing)return journey.worldKey('KeyC')
 if(cockpit){seat(false);if(i==null)return}
 if(journey.active)return journey.setView(i===5?2:i===6?3:i);
 if(i==null)i=(q.view+1)%views.length;
 if(q.air){
   if(i===5){q.height=.37;q.vertical=0;i=0;toast('贴浪飞行',910)}
   else if(i===6)i=1;
   q.pass=null;q.waiting=false;
   resetPreset(i);return;
 }
 resetPreset(i);
 toast(['海岸跟拍','后方追拍','小镇侧拍','空中俯瞰','骑手特写','贴水看海 · 拖动转向','桥下跟拍'][q.view],900);
}
function refreshDial(){
 let v=q.air?Math.round(Math.max(.1,10+(frame?.y??0))*10)/10:Math.round(q.velocity*3.6);
 text('speed',q.air?v.toFixed(1):String(v).padStart(2,'0'));$('arc').setAttribute('stroke-dasharray',String(v/(q.air?18:36)*100)+' 100');
}
function setDrive(key,on){
 if(movie||on&&journey?.state?.challenge?.done)return;
 if(on){
   if(paused)pause(false);
   if(!journey?.active&&!drive.has(key)){
    if(q.air&&key==='faster')q.height=Math.min(72,q.height+.54);
    if(q.air&&key==='slower')q.height=Math.max(.27,q.height-.54);
    if(!q.air&&(key==='faster'||key==='slower'))q.coasting=true;
   }
   drive.add(key);
 }else drive.delete(key);
 $(key).classList.toggle('down',on);
}
function simulate(dt){
 const damp=r=>1-Math.exp(-dt*r);
 if(!paused){
  q.t+=dt;
  q.route=clamp(q.route+dt*(q.air?.242:-.234));
  const lift=smooth(0,.28,q.route);
  const steer=(Number(drive.has('right'))-Number(drive.has('left')))||drive.wheel||(drive.analog?.steer||0);
  q.steer=steer;
  const throttle=(Number(drive.has('faster'))-Number(drive.has('slower')))||drive.pull||(drive.analog?.lift||0);
  if(q.route>0){
    const up=q.air?throttle:0;
    q.velocity=mix(q.velocity,mix(q.cruise??5.35,6.67+.73*q.stroke,lift),damp(3.4));
    q.vertical=mix(q.vertical,up*(4.92+4.6*smooth(6,27,q.height)),damp(4.04));
    q.height=bound(q.height+q.vertical*dt,.27,72);
    if(q.height===.27||q.height===72)q.vertical=0;
    q.stroke=mix(q.stroke,Math.max(q.power?1:.092,Math.max(0,up)),damp(3.6));
    q.vz=mix(q.vz,steer*3.79,damp(3.83));
    q.lane=bound(q.lane+q.vz*dt,-4.16,3.18);
    const bank=q.vz*lift*clamp((q.vz<0?4.16+q.lane:3.18-q.lane)/.82);
    q.lean=mix(q.lean,.116*bank,damp(4.51));
    q.yaw=mix(q.yaw,-.121*bank,damp(4.14));
    if(q.waiting&&q.route>=.86)spot();
    if(q.pass&&q.t-q.pass.start>9)q.pass=null;
  }else{
    const wet=frame?.weather?.wet||0;
    const gas=Math.max(throttle,drive.analog?.thrust||0,drive.lever||0),stop=Math.max(-throttle,drive.analog?.brake||0,drive.pedal||0);
    if(gas||stop)q.coasting=true;
    q.strokeForce=mix(q.strokeForce||0,gas,damp(6.1));
    q.shoe=mix(q.shoe||0,stop,damp(14));
    const pedal=q.strokeForce*(3.28+.27*sin(2*q.crank/.96))/(1+.115*q.velocity);
    const effort=q.coasting?pedal-q.shoe*5.42*(1-wet*.32)-.062-.0053*q.velocity*q.velocity:0;
    const maxZ=1.81-.61*q.spread;
    const side=steer*(1.4+.65*clamp(q.velocity/7))*(1-.2*wet)*clamp(q.velocity/2);
    cycleStep(q,dt,effort,side,maxZ);
    let turn=q.vz*clamp(q.velocity*.75)*clamp((maxZ-q.z*Math.sign(q.vz))/.44);
    q.lean=mix(q.lean,turn*.135+.015*sin(q.travel/.96)*clamp(q.velocity),damp(7.5));
    q.yaw=mix(q.yaw,-turn*.17,damp(9.35));
  }
  q.wheel+=q.velocity*dt*(1.-.47*smooth(.23,1,q.route));
  q.crank+=q.velocity*dt*(1.-.926*lift);
  q.travel+=q.velocity*dt;q.x+=q.velocity*dt;cycleContacts(q,dt);
  if(q.x>278){q.x-=278;if(q.pass)q.pass.centerX-=278;flash(.72,530)}
  q.ring=windowImpulse(q.t-q.bell);
  q.spread=clamp(q.spread+dt*(q.wings?1.11:-1.38));
  if(enabled)foley.setSpeed(q.velocity,lift);
  refreshDial();
 }
 if(!paused&&!q.watch&&q.manual&&q.view<5&&q.velocity>.32){
   if(pointers.size)q.lookDelay=.56
   else if((q.lookDelay-=dt)<=0){
     const range=orbit[2]
     resetPreset(q.view);orbit[2]=range
   }
 }
 q.direct=mix(q.direct,Number(!q.manual),damp(4.98));
 q.portrait=clamp(q.portrait+dt*(q.watch?1.095:-1.30));
 q.cursorX=mix(q.cursorX,q.lookX,damp(6));q.cursorY=mix(q.cursorY,q.lookY,damp(6));
 const inertia=damp(q.manual?14:4.15);
 q.ocean=mix(q.ocean,Number(q.view===6&&!q.manual||q.view===5),damp(2.53));
 q.surf=mix(q.surf,Number(q.view===5),damp(2.92));
 q.wingCamera=mix(q.wingCamera,(q.view===0&&!q.manual)?smooth(0,1,q.spread):0,damp(6));
 q.angle=mix(q.angle,orbit[0],inertia);q.tilt=mix(q.tilt,orbit[1],inertia);q.dist=mix(q.dist,orbit[2],inertia);q.fov=mix(q.fov,orbit[3],inertia);
}
function windowImpulse(t){return smooth(0,.15,t)*(1-smooth(.36,1.43,t))}
let detailTimer;
function refine(still,inStudio){
 clearTimeout(detailTimer);
 if(journey?.browsing||grade!==2||(!paused&&!inStudio)||seeking||document.hidden)return;
 // Once a paused view settles, integrate four subpixel phases on the
 // same surface. Orbiting and playback never wait for idle refinement.
 detailTimer=setTimeout(()=>{
   if(!document.hidden && paused && !seeking && grade===2 && studio.active===inStudio){
     scene.show({...still,still:true});
   }
 },320);
}
function presentView(temporal){
 const d=journey.state
 const id=movie?'film':d?.id||'bike'
 const mode=journey.browsing?'atlas':cockpit?'seat':d?.world?.foot?(frame.eyeView?'first':frame.hello>=0?'pose':'walk'):d?.deck?'deck':d?.launch?'launch':d?.returnFlight?'reentry':d?.airReturn?'airReturn':d?.runway?'runway':'drive'
 const key=id+'/'+mode+'/'+(d?.contactsId??0)+(frame.course?.arrivalCut?'/'+frame.course.arrivalCut+(d?.windowSide||''):frame.course?.airCut?'/'+frame.course.airCut:'')
 scene.show({...frame,temporal,liveView:temporal?key:undefined});
 if(canvas.dataset.view!==key)canvas.dataset.view=key
 if(!d?.world&&canvas.hasAttribute('data-location')){delete canvas.dataset.location;delete canvas.dataset.grounded;delete canvas.dataset.district}
 dirty=false
}
function paint(){
 if(!scene||warming||scene.contextGap)return;
 const objective=ops?.sync();
 if(journey?.active){
   const d=journey.state;
   let w=weather.sample(d?.t??0,false,false,d?.region==='alps',!!d?.arrivalShot);
   if(d&&isSpace(d.region))w={...w};
   else if(d?.world&&!journey.browsing)scene.world?.hazardWeather?.(w,d);
   frame=journey.frame(aspect,w);frame.objective=objective;
   if(cockpit&&!journey.browsing&&!frame.film)frame.seatView=consoleState();
   if(enabled&&!paused&&!document.hidden&&frame.course&&!journey.browsing){
     if(!d.world?.foot)motors?.update(frame.course);
     if(d.depth>1)weatherFX.stop();else if(!isSpace(d.region))weatherFX.update(frame.t,w);
   }
   presentView(!paused||journey.browsing);
   refine(frame,false);
   return;
 }
 const pose=movie?null:{...q,physics:snapshot(q.physics),spread:smooth(0,1,q.spread)};
 frame=movie?filmCamera(time,aspect):rideCamera(pose,aspect);
 frame.weather=weather.sample(frame.t,movie);frame.objective=objective;
 if(pose){
   frame.rider={...pose,speed:pose.velocity,rpm:pose.velocity/12.25,throttle:pose.strokeForce||0,brake:pose.shoe||0,wet:frame.weather.wet,night:frame.weather.night};
   if(cockpit)frame.seatView=consoleState();
 }
 if(pose)recorder.record(pose,frame.weather,paused);
 if(enabled&&!paused&&!seeking&&!document.hidden){
   weatherFX.update(frame.t,frame.weather);
   if(!movie)foley.ocean?.(frame);
 }
 if(!movie)pressed('whale',!!q.pass&&(q.t-q.pass.start)<5.6);
 presentView(!paused&&!seeking);
 refine(frame,false);
 body.classList.toggle('ended',movie&&time>=48);
 $('veil').style.opacity=movie?String(.97*smooth(46.95,48,time)):'0';
 if(movie){
   let t=Math.floor(time);
   text('time','00:'+String(t).padStart(2,'0'));
   if(!seeking)$('progress').value=time;
   $('progress').style.setProperty('--played',(time/48*100)+'%');
 }
}
function updateDisplay(){
 grade=qualityIndex();resetSample();
 for(const b of $('grade').children)if(b.dataset.grade)b.setAttribute('aria-pressed',String(['流畅','自适应','原生 4K'][+b.dataset.grade]===modeName()));
 $('perf').hidden=!gfx.meter;
 resize()
}
function setGrade(next){
 qualityPreset(['low','auto','uhd'][next]);weather.close();updateDisplay();
 toast((isAuto()?'自动 · '+adaptive.name:modeName())+'  ·  '+bufferW+' × '+bufferH,1450);
}
function resolution(){
 const edge=(gfx.resolution||adaptive?.edge||1280)*gfx.scale*.01
 const s=edge/Math.max(viewport.width,viewport.height)
 return [Math.max(2,Math.round(s*viewport.width)),Math.max(2,Math.round(s*viewport.height))]
}
function multisamples([width,height]=[bufferW,bufferH]){
 return gfx.msaa===4?4:gfx.msaa===2&&width*height<5000000?2:0
}
function resetSample(){
 count=perfStart=statTime=frames=0;adaptive?.reset()
}
function resize(){
 if(warming||!scene||scene.contextGap)return
 if(adaptive?.limit(ceiling(budget)))setAutoProfile(adaptive.settings)
 aspect=viewport.width/viewport.height;
 [bufferW,bufferH]=resolution()
 scene.size(bufferW,bufferH,multisamples(),aspect);
 canvas.dataset.quality=modeName()
 canvas.dataset.autoTier=adaptive?.name||''
 canvas.dataset.targetFps=adaptive?.goal||''
 text('deviceInfo',scene.backend+'  ·  '+canvas.width+' × '+canvas.height);
 if($('displayPanel').open)graphics?.label()
 if(studio?.active)studio.show();else paint();
}
let last=0,perfStart=0,count=0,wasRunning=false,still=false,lastDrive='',coolUntil=0;
let padIndex=null;
addEventListener('gamepadconnected',e=>{if(e.gamepad.mapping==='standard')padIndex=e.gamepad.index});
addEventListener('gamepaddisconnected',e=>{if(padIndex===e.gamepad.index){padIndex=null;drive.analog={};footInput?.gamepad?.(null,0)}});
function padInput(dt){
 if(padIndex==null||paused||movie||journey.browsing)return;
 const pad=navigator.getGamepads?.()[padIndex];if(!pad)return;
 if(footInput?.gamepad?.(pad,dt))return
 const dead=x=>Math.sign(x)*clamp((Math.abs(x)-.135)/.865);
 drive.analog={steer:dead(pad.axes[0]||0),lift:-dead(pad.axes[1]||0),
   thrust:pad.buttons[7]?.value||0,brake:pad.buttons[6]?.value||0};
}
function animate(now){
 requestAnimationFrame(animate);
 if(document.hidden||studio?.active||warming||scene.contextGap)return;
 if(gfx.fps&&now-last<1000/gfx.fps-1)return;
 if(scene.residency&&!scene.residency.available())return;
 if(gfx.meter){
   if(!statTime)statTime=now;
   frames++;
   if(now-statTime>560){
     const fps=frames*1000/(now-statTime);
     text('perf',scene.backend+'   '+bufferW+'×'+bufferH+'   '+(paused?'PAUSE':Math.round(fps)+' FPS   '+(1000/fps).toFixed(1)+' ms'));
     frames=0;statTime=now;
   }
 }else statTime=frames=0;
 if(now-last>530){resetSample();coolUntil=now+650}
 const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
 if(!stream.ready(journey.state)){
   dirty=true;perfStart=count=0;coolUntil=now+1300;return
 }
 if(movie&&!paused&&!seeking){
  time=bound((now-epoch)/1000,0,48);
  if(time>=48)pause(true);
 }
 padInput(dt);
 drive.freeLook=!!(pointers.size||footInput?.locked())
 if(cockpit&&!paused&&!movie&&!journey.browsing)followSeat(consoleState(),journey.state||q,dt,!!pointers.size)
 if(journey?.active)journey.tick(dt);else if(!movie)simulate(dt);
 if(!movie&&!paused&&!journey?.state?.arrivalShot)ops.tick(dt);
 if(!dirty&&paused&&!seeking&&still&&!journey?.live()&&!weather.changing()&&(movie||(!pointers.size&&Math.abs(q.portrait-Number(q.watch))+Math.abs(q.surf-Number(q.view===5))+Math.abs(q.ocean-Number(q.view===6&&!q.manual||q.view===5))+Math.abs(orbit[0]-q.angle)+Math.abs(orbit[1]-q.tilt)+Math.abs(orbit[2]-q.dist)+Math.abs(orbit[3]-q.fov)<.0001))){
  perfStart=now;count=0;return;
 }
 still=paused;paint();
 scene.residency?.frame()
 // Menu previews, camera transitions and loading time are not gameplay.
 const d=journey.state
 const route=[movie?'film':d?.id||'bike',cockpit,!!d?.deck,!!d?.runway,!!d?.launch,!!d?.airReturn,!!d?.returnFlight,d?.depth>1].join('/')
 if(route!==lastDrive){
   lastDrive=route;coolUntil=now+1300;resetSample()
 }
 if(grade!==1||paused||seeking||journey.browsing||now<coolUntil){perfStart=count=0;return}
 if(!perfStart){perfStart=now;return}
 count++
 if(now-perfStart>2200){
   const rate=count*1000/(now-perfStart)
   count=0;perfStart=now
   if(adaptive.sample(rate,gfx.fps)){
     setAutoProfile(adaptive.settings)
     resize()
   }
 }
}
function photo(still=frame,ratio=aspect){
 const w=ratio>=1?3840:Math.round(3840*ratio),h=ratio>=1?Math.round(3840/ratio):3840;
 try{
   scene.size(w,h,2);scene.show({...still,still:true});
   canvas.toBlob(blob=>{
    if(!blob)return toast('无法保存剧照');
    let anchor=document.createElement('a');anchor.href=URL.createObjectURL(blob);anchor.download='WATA6-'+Date.now()+'.png';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),4000);
    toast('已拍摄  ·  '+w+' × '+h);
   },'image/png');flash(.68);
 }finally{resize();last=performance.now()}
}
async function fullscreen(){
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen||document.webkitExitFullscreen).call(document)}
  else if(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen){const el=document.documentElement;await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)}
  else{body.classList.toggle('clean');}
 }catch{toast('当前窗口不支持全屏')}
}
const controls={ArrowUp:'faster',ArrowDown:'slower',ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',KeyW:'faster',KeyS:'slower'};
function setup(){
 stream=transit(scene,gfx,budget,canvas,()=>warming||scene.contextGap||studio?.active||seeking);
 $('seatCam').onclick=e=>{e.currentTarget.blur();seat()};
 weather=weatherControls({tools,gesture,toast});
 let resumeAtlas=false,wasMovie=false;
 musicControls();
 $('songVolume').oninput=e=>changeVolume(+e.target.value);
 $('songToggle').onclick=e=>{toggleMusic();e.currentTarget.blur()};
 journey=expedition({
  toast,flash,drive,gesture,outside:()=>{if(cockpit)seat(false)},echoes:()=>scene.sightings,craft:(id,aircraft)=>scene.craft(id,aircraft),engine:()=>enabled?motors:null,
  hint(id,context){
    hintSounds(id);stream.hint(id);
    if(context)stream.world(context,11);
  },
  preview(id){
    hintSounds(id);stream.hint(id,true);
    ops?.preview(id);
    const [title,style]=scorebook[id];
    text('songTitle',title);text('songStyle',style);
    musicControls();syncGameMusic();
  },
  paused:()=>paused,unpause:()=>{if(paused)pause(false)},
  open(){
    gesture();weather.close();clearDrive();pointers.clear();resumeAtlas=!paused;wasMovie=movie;
    atlasOpening=true;pause(true);atlasOpening=false;movie=false;body.classList.remove('clean','quiet');
    $('veil').style.opacity=0;
  },
  cancel(){movie=wasMovie;modeLabels();last=performance.now();pause(!resumeAtlas)},
  launch(active){
    ops?.stop();
    movie=false;seeking=false;clearDrive();pointers.clear();weather.close();time=0;
    body.classList.remove('clean','ended','quiet','movie');$('veil').style.opacity=0;last=performance.now();
    if(!active){q.air=false;q.route=0;q.pass=null;q.waiting=false;resetPreset(0);modeLabels();refreshDial()}
    hintSounds(journey.state?.id);stream?.hint(journey.state?.id||'bike');
    pause(false);
  },
  finish(){clearDrive();pause(true)}
 });
 ops=operations({journey,gesture,toast,drive,bell,wings,pause,clear:clearDrive,refresh:paint,
   movie:()=>movie,paused:()=>paused,state:()=>journey.state||q,weather:()=>frame?.weather,
   audio:()=>enabled&&bus?{ctx,out:bus.fx}:null,
   chase(){weather.close();body.classList.remove('clean');if(!cockpit)camera(1)}
 });
 graphics=displayPanel({
   enter(){returnPaused=paused;clearDrive();weather.close();pause(true)},
   leave(){last=performance.now();pause(returnPaused)},
   report:cacheReport,advice,update:updateDisplay,warm:preheat,clear:clearWarm,cancel(){cancelled=true}
 });
 const about=$('about'),brand=$('brand');
 let aboutPaused=false;
 const actorKey='wata6.actor';
 function cast(female,remember=true,changed=false){
   const role=female?'rose':'jet';
   scene.setFemale(female);
   canvas.dataset.actor=role;
   pressed('chooseRose',female);pressed('chooseJet',!female);
   $('swapStar').title='切换为'+(female?'男':'女')+'奶蛙 (Y)';
   $('swapStar').setAttribute('aria-label',$('swapStar').title);
   dirty=true;
   if(remember){
     if(about.open)about.close();
     toast((female?'女奶蛙':'男奶蛙')+(changed?'　·　已换装':''),1200);
     try{localStorage.setItem(actorKey,role)}catch{}
   }
 }
 let chosen=new URLSearchParams(location.search).get('actor');
 if(!chosen)try{chosen=readProfile(actorKey)}catch{}
 let wasPaused=false;
 const openCloset=closet({scene,actor:()=>canvas.dataset.actor,cast,
   enter(){wasPaused=paused;weather.close();clearDrive();pointers.clear();pause(true)},
   leave(){last=performance.now();dirty=true;pause(wasPaused);$('wardrobe').blur()}
 });
 warmCloset=openCloset.warm
 cast(chosen==='rose',false);
 $('chooseRose').onclick=()=>cast(true);
 $('chooseJet').onclick=()=>cast(false);
 $('swapStar').onclick=e=>{e.currentTarget.blur();cast(canvas.dataset.actor!=='rose')};
 brand.onclick=()=>{
   aboutPaused=paused;
   clearDrive();pointers.clear();weather.close();pause(true);
   about.showModal();
 };
 about.onclick=e=>{if(e.target===about)about.close()};
 $('aboutCloset').onclick=()=>about.close('wardrobe');
 about.onclose=()=>{
   last=performance.now();pause(aboutPaused);brand.blur();
   if(about.returnValue==='wardrobe'){about.returnValue='';openCloset()}
 };
 journey.sync();
 $('grade').onclick=e=>{
   const val=e.target.closest('button')?.dataset.grade;
   if(val!==undefined){e.target.blur();setGrade(+val)}
 };
 studio=director(canvas,()=>{
   weather.close();clearDrive();pointers.clear();
   resumeOnExit=!paused;pause(true);
   return journey.active?journey.review():recorder.view(movie,frame,weather.sample);
 },()=>{last=performance.now();perfStart=0;scene.size(bufferW,bufferH,multisamples(),aspect);pause(!resumeOnExit)},(still,w,h)=>{
    const density=grade===2?3840/Math.max(w*viewport.width,h*viewport.height):Math.min(2.1,devicePixelRatio||1,Math.sqrt(6500000/(viewport.width*viewport.height*w*h)));
    const a=Math.round(w*viewport.width*density),b=Math.round(h*viewport.height*density);
    if(canvas.width!==a||canvas.height!==b)scene.size(a,b,grade===2?0:2);
    scene.show(still);refine(still,true);
 },photo);
 $('studio').onclick=e=>{e.currentTarget.blur();studio.start()};
 $('seaView').onclick=()=>{weather.close();gesture();camera(q.view===5?0:5)};
 const handlers={ride:()=>fly(false),glide:()=>fly(movie||!q.air),whale:spot,movie:()=>switchMode(true),wings,ring:bell,gaze,view:camera,sound:()=>audioSwitch(!enabled),capture:photo,full:fullscreen,play:toggle,replay:()=>playFrom(0),restart:()=>playFrom(0),dial:toggle};
 for(let [id,fn] of Object.entries(handlers))$(id).onclick=e=>{if(!['capture','full','sound'].includes(id))gesture();fn();e.currentTarget.blur()};
 let ticks='';
 for(let j=0;j<=32;j++){
   const a=PI*1.125-j/32*PI*1.25;
   function point(r){return (68+r*cos(a)).toFixed(2)+','+(66-r*sin(a)).toFixed(2)}
   ticks+='M'+point(56)+'L'+point(j%4===0?48:52);
 }
 $('ticks').setAttribute('d',ticks);
 document.querySelectorAll('.drive button,#backward').forEach(b=>{
   b.onpointerdown=e=>{gesture();b.setPointerCapture(e.pointerId);setDrive(b.id,true)};
   b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{setDrive(b.id,false);b.blur()};
 });
 const slider=$('progress');
 slider.oninput=()=>{
  if(!seeking){seeking=true;tools();stopSceneAudio()}
  time=+slider.value;paint();
 };
 function seekDone(){
  if(!seeking)return;seeking=false;pause(paused||time>=48);slider.blur();
 }
 slider.onchange=slider.onblur=slider.onpointercancel=seekDone;
 footInput=walkInput(canvas,journey,drive,toast)
 const gap=()=>{const [a,b]=pointers.values();return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
 canvas.onpointerdown=e=>{
   if(footInput.locked())return
   const aiming=e.button===2&&journey.state?.world?.foot&&!journey.browsing
   if(e.button!==0&&!aiming)return;gesture();canvas.setPointerCapture(e.pointerId);
   if(cockpit&&!journey.browsing){
     const hit=scene.instrument(viewport.x(e)/viewport.width,viewport.y(e)/viewport.height);
     if(hit?.key){if(grip(hit.key,e))return;touches.set(e.pointerId,hit.key);controlPanel(hit.key,hit.value);return}
   }
   pointers.set(e.pointerId,{x:viewport.x(e),y:viewport.y(e),startX:viewport.x(e),startY:viewport.y(e),moved:aiming,when:performance.now()});
   if(pointers.size>1)for(const a of pointers.values())a.moved=true;
 };
 canvas.onpointerleave=()=>{q.lookX=0;q.lookY=0};
 canvas.onpointermove=e=>{
   if(footInput.locked())return
   if(touches.has(e.pointerId)){
     const ref=touches.get(e.pointerId);if(ref.axis)return dragGrip(ref,e);
     if(ref==='lever'){
       const hit=scene.instrument(viewport.x(e)/viewport.width,viewport.y(e)/viewport.height);
       drive.lever=hit?.value??clamp(drive.lever-viewport.dy(e)/Math.max(50,viewport.height*.14));
       if(journey.flying)journey.spaceControl('throttle',drive.lever);
     }
     return;
   }
   if(!movie&&!pointers.size&&e.pointerType==='mouse'){
     const u=viewport.x(e)/viewport.width,v=viewport.y(e)/viewport.height;
     if(q.watch){q.lookX=2*u-1;q.lookY=1-2*v}
     const key=cockpit&&scene.instrument(u,v)?.key;
     canvas.style.cursor=cockpit?(['lever','power','brake'].includes(key)?'ns-resize':key?'pointer':'grab'):q.view!==5&&scene.target(u,v)?'pointer':'';
   }
   let a=pointers.get(e.pointerId);if(!a||movie)return;
   const dx=viewport.x(e)-a.x,dy=viewport.y(e)-a.y;
   const d=pointers.size===2?gap():0;
   a.x=viewport.x(e);a.y=viewport.y(e);
   if(!a.moved&&Math.abs(a.x-a.startX)+Math.abs(a.y-a.startY)<3)return;
   a.moved=true;
   if(cockpit&&!journey.browsing){
     const s=consoleState();s.centering=false;s.lookDelay=.42;s.pan=bound(s.pan-dx/viewport.width*2.16,-1.75,1.75);s.tilt=bound(s.tilt+dy/viewport.height*1.53,-.96,.84);return;
   }
   if(journey.active){journey.orbit(d?0:dx,d?0:dy,d>0?d/gap():1);return}
   if(!q.manual&&q.view===0){q.angle+=q.wingCamera*.786;orbit[0]+=q.wingCamera*.786;q.wingCamera=0}
   if(q.view===5){
     if(d>0)orbit[2]=bound(orbit[2]*d/gap(),2.73,8.17);
     else {orbit[0]-=dx/Math.min(viewport.width,1200)*3.56;orbit[1]=bound(orbit[1]+dy/viewport.height*1.75,-.76,1.23)}
     return;
   }
   q.manual=true;q.lookDelay=.56;
   if(d>0)orbit[2]=bound(orbit[2]*d/gap(),2.63,9.75);
   else{orbit[0]-=dx/Math.min(viewport.width,1200)*4.6;orbit[1]=bound(orbit[1]+dy/viewport.height*2.25,-.226,1.245)}
 };
 canvas.onpointerup=e=>{
   if(touches.has(e.pointerId))return releasePanel(e);
   const a=pointers.get(e.pointerId);pointers.delete(e.pointerId);
   if(e.pointerType==='mouse'&&footInput.firing?.())return;
   if(!a||a.moved||performance.now()-a.when>440)return;
   if(body.classList.contains('clean'))return body.classList.remove('clean');
   if(journey.browsing)return;
   if(journey.state?.world?.foot){
     const w=journey.state.world
     if(w.aimHeld||w.firstPerson)return journey.worldKey('Attack')
     return journey.worldKey('Attack',viewport.x(e)/viewport.width,viewport.y(e)/viewport.height)
   }
   if(cockpit){consoleState().pan=consoleState().tilt=0;if(paused)paint();return}
   if(movie)toggle();
   else if(!journey.active&&q.view===5)camera(0);
   else if(scene.target(viewport.x(e)/viewport.width,viewport.y(e)/viewport.height))gaze();
   else if(viewport.x(e)>viewport.width*.29&&viewport.x(e)<viewport.width*.71&&viewport.y(e)>viewport.height*.19&&viewport.y(e)<viewport.height*.81)wings();
   else toast('拖动环绕 · 滚轮或双指缩放 · 双击复位',2200);
 };
 canvas.onlostpointercapture=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);releasePanel(e)};
 canvas.ondblclick=()=>{if(cockpit||journey.state?.world?.foot)return;if(journey.active)journey.setView(0);else if(!movie)resetPreset(0)};
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();if(movie||cockpit)return;
   if(journey.active)return journey.orbit(0,0,Math.exp(e.deltaY*(e.ctrlKey?.012:.0013)));
   if(!q.manual&&q.view===0){q.angle+=q.wingCamera*.786;orbit[0]+=q.wingCamera*.786;q.wingCamera=0}
   q.manual=q.view!==5;q.lookDelay=.56;orbit[2]=bound(orbit[2]*Math.exp(e.deltaY*(e.ctrlKey?.012:.0013)),2.63,9.75)
 },{passive:false});
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if($('loading')||$('displayPanel').open||about.open||warming||$('islandMap').open||$('closet').open)return;
  if(journey?.inRecovery&&k==='Space'){e.preventDefault();if(!e.repeat)journey.skipFilm();return}
  if(k==='Digit8'&&!studio.active&&!journey.browsing){e.preventDefault();if(!e.repeat)openCloset();return}
  const island=!studio.active&&!journey.browsing&&journey.state?.world;
  if(island&&(k==='Digit0'||k==='Numpad0')){if(!e.repeat)scene.world.phone('valet');e.preventDefault();return}
  if(island&&(k==='Digit9'||k==='Numpad9')){if(!e.repeat)scene.world.phone();e.preventDefault();return}
  if(island?.foot&&k==='KeyG'){e.preventDefault();if(!e.repeat)footInput.toggle();return}
  if(island?.foot&&k==='Escape'&&footInput.locked()){footInput.reset();e.preventDefault();return}
  if(island?.foot&&k==='KeyH'){if(!e.repeat)journey.worldKey(k);e.preventDefault();return}
  if(island&&(k==='KeyQ'||island.foot&&['Space','KeyJ','Digit2','KeyR','Digit5','Digit6','Digit7','Digit1','Numpad1','KeyX','KeyE','KeyU','KeyL','KeyI','KeyO','KeyC','KeyB','KeyG','KeyF'].includes(k))){
    if(!e.repeat)journey.worldKey(k==='KeyJ'?'StartFire':k);e.preventDefault();return
  }
  if(island&&(k==='Digit4'||k==='Enter')){
    if(!e.repeat)journey.worldKey(k);e.preventDefault();return
  }
  if(e.target===brand&&(k==='Space'||k==='Enter'))return;
  if(studio.active){
    if((k==='ArrowLeft'||k==='ArrowRight')&&e.target.type!=='range'){
      e.preventDefault();studio.step(k==='ArrowLeft'?-1:1);return;
    }
    if(k==='KeyZ'||k==='Escape'||k==='KeyP'){
      e.preventDefault();if(!e.repeat){if(k==='KeyP')studio.shoot();else studio.close()}
    }
    return;
  }
  if(k==='KeyN'||k==='KeyM'){
    e.preventDefault();
    if(!e.repeat){if(k==='KeyN')toggleMusic();else audioSwitch(!enabled)}
    return;
  }
  if(journey.browsing){
    if(e.target===$('songVolume')&&k.startsWith('Arrow'))return;
    if(e.target===$('songToggle')&&(k==='Space'||k==='Enter'))return;
    if(k!=='Tab'){e.preventDefault();if(!e.repeat)journey.keys(k)}
    return;
  }
  if(k==='Digit3'||k==='Numpad3'){e.preventDefault();if(!e.repeat)graphics.open();return}
  if(!movie&&ops.key(e)){e.preventDefault();return}
  if(k==='KeyY'){e.preventDefault();if(!e.repeat)cast(canvas.dataset.actor!=='rose');return}
  if(journey.state?.id==='sub'&&!journey.state.challenge){
   if(e.target===$('ballast')&&k.startsWith('Arrow'))return;
   if(k==='KeyI'||k==='KeyO'){
     e.preventDefault();if(!e.repeat){
       gesture();if(paused)pause(false);
       const sign=k==='KeyO'?1:-1;
       journey.setDepth(journey.state.depth+sign*2);
       drive.add(sign>0?'dive':'surface');
     }return
   }
   if(k==='KeyJ'){e.preventDefault();if(!e.repeat)journey.lamp();return}
  }
  if(k==='Digit1'||k==='Numpad1'){e.preventDefault();if(!e.repeat)seat();return}
  if(journey.active&&k==='KeyU'){e.preventDefault();if(!e.repeat)journey.navalKey();return}
  if(journey.state?.deck&&k==='KeyJ'){e.preventDefault();if(!e.repeat)journey.deckControl('hook');return}
  if(k==='KeyV'){e.preventDefault();if(!e.repeat)journey.open();return}
  if(journey.active){
    if(journey.flightKey?.(e)){e.preventDefault();return}
    if(journey.flying){
      const cmd={BracketRight:'rate',KeyF:'manual',Digit0:'throttle',Numpad0:'throttle',KeyO:'return'}[k]
      if(cmd){e.preventDefault();e.stopPropagation();if(!e.repeat)journey.spaceControl(cmd,0);return}
      const hold={KeyX:'cutThrottle',KeyQ:'rollLeft',KeyE:'rollRight'}[k]
      if(hold){e.preventDefault();drive.add(hold);return}
    }
    if(k==='KeyI'||k==='KeyO'){e.preventDefault();if(!e.repeat)journey.mission(k==='KeyO');return}
    if(k==='KeyX'||k==='KeyE'){e.preventDefault();if(!e.repeat)journey.gearbox(k==='KeyE');return}
    if(journey.state.challenge?.done&&k==='Enter'){e.preventDefault();if(!e.repeat)$('retry').click();return}
    if(k==='KeyR'){e.preventDefault();if(!e.repeat){gesture();journey.race()}return}
    if(k==='ShiftLeft'||k==='ShiftRight'){drive.add('gas');return}
    if(k==='Escape'&&$('skyMenu').hidden){
      if(journey.state.watch)journey.gaze();
      else if(journey.state.challenge)journey.race();
      else if(body.classList.contains('clean'))body.classList.remove('clean');
      else journey.open();
      return;
    }
  }
  if(k==='KeyZ'){e.preventDefault();if(!e.repeat)studio.start();return}
  if(k==='KeyQ'){e.preventDefault();if(!e.repeat)setGrade((grade+1)%3);return}
  if(e.target===slider&&k.startsWith('Arrow'))return;
  if(e.target.tagName==='BUTTON'&&(k==='Enter'||k==='Space')&&e.target.matches(':focus-visible'))return;
  if(!controls[k]&&!['Space','KeyG','KeyJ','KeyL','KeyK','KeyH','KeyP','KeyB','KeyC','KeyF','KeyT','Digit6','Digit7','Escape','Enter','KeyR'].includes(k))return;
  e.preventDefault();
  if(e.repeat)return;
  if(k!=='Escape')gesture();
  if(k==='KeyT')return body.classList.contains('vacuum')?toast('太空航段无天气变化',1000):weather.next();
  if(k==='Digit6'&&!movie){weather.close();return camera(q.view===5?0:5)}
  if(k==='Digit7'&&!movie)return camera(6);
  if(k==='Escape'){if(!$('skyMenu').hidden)return weather.close();if(movie)switchMode(false);else if(q.watch)attention(false);else if(q.air)fly(false);body.classList.remove('clean');return}
  if(k==='KeyG')return fly(movie||!q.air);
  if(k==='KeyJ'){if(!q.air||movie)fly(true);return spot()}
  if(k==='KeyF')return fullscreen();
  if(k==='KeyP')return photo();
  if(k==='KeyH'&&!movie){weather.close();return body.classList.toggle('clean')}
  if(k==='KeyK')return toggle();
  if(k==='KeyL')return gaze();
  if(k==='KeyR')return movie?playFrom(0):resetPreset(0);
  if(k==='Enter')return switchMode(!movie);
  if(movie){
    if(k==='Space')toggle();else if(k==='ArrowLeft'||k==='ArrowRight'){time=bound(time+(k==='ArrowLeft'?-5:5),0,48);pause(paused||time>=48)}
  }else if(controls[k])setDrive(controls[k],true);
  else if(k==='Space')wings();else if(k==='KeyB')bell();else if(k==='KeyC')camera();
 });
 addEventListener('blur',clearDrive);
 document.addEventListener('keyup',e=>{if(e.code==='KeyJ'&&journey.state?.world?.foot)journey.worldKey('StopFire');ops.up(e.code);if(e.code==='Comma')drive.delete('yawLeft');if(e.code==='Period')drive.delete('yawRight');if(e.code==='KeyX')drive.delete('cutThrottle');if(e.code==='KeyQ')drive.delete('rollLeft');if(e.code==='KeyE')drive.delete('rollRight');if(e.code==='KeyO'||e.code==='KeyI')drive.delete(e.code==='KeyO'?'dive':'surface');if(e.code.startsWith('Shift'))drive.delete('gas');if(controls[e.code])setDrive(controls[e.code],false)});
 document.addEventListener('pointermove',()=>{if(movie)tools()});
 document.addEventListener('pointerdown',()=>{if(movie)tools()});
 addEventListener('blur',clearDrive);
 document.addEventListener('visibilitychange',()=>{
   if(journey.browsing){syncGameMusic();last=performance.now();return}
   if(document.hidden){wasRunning=!paused;if(wasRunning)pause(true);clearDrive()}
   else{last=performance.now();if(wasRunning&&!journey.browsing)pause(false)}
 });
 // Edge can deliver many intermediate heights as browser controls move.
 // Keep the previous framebuffer until the viewport finishes changing.
 let pendingSize
 addEventListener('resize',()=>{
   if(!handheld)return resize()
   clearTimeout(pendingSize)
   pendingSize=setTimeout(()=>{
     if(!scene||warming||scene.contextGap||!adaptive||!bufferW)return
     const [w,h]=resolution()
     if(w!==bufferW||h!==bufferH||canvas.width!==w||canvas.height!==h||aspect!==viewport.width/viewport.height)resize()
   },180)
 })

}
async function waitForFrame(){
 if(scene.flush)await scene.flush()
 else scene.renderer.getContext().finish()
}
// The existing canvas and input listeners survive GL restoration. Keep
// checkpoints in memory as well as on disk for private in-app browsers.
let resumeWarm,lossCount=0
function guardGL(){
 let finish,play=false
 const gl=scene.renderer.getContext()
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   if(scene.contextGap)return
   canvas.dataset.contextLosses=++lossCount
   scene.contextGap=new Promise(resolve=>finish=resolve)
   if($('loading')){
     text('bootHeading','正在恢复图形连接')
     text('shaderStatus','保留已完成的场景，恢复后继续')
   }else{
     play=!paused;pause(true);toast('显卡连接中断，正在恢复',4000)
   }
 })
 canvas.addEventListener('webglcontextrestored',async()=>{
   if(!scene.contextGap)return
   try{
     await scene.shaders.rebind()
     scene.renderer.shadowMap.needsUpdate=true
     stream?.invalidate()
   }catch(error){console.warn('重新绑定图形资源',error)}
   if(gl.isContextLost())return
   scene.contextGap=null
   finish()
   if(!$('loading')){
     updateDisplay();if(play)pause(false);toast('图形连接已恢复',1500)
   }
 })
}
async function withContext(task){
 if(scene.flush)return task()
 const gl=scene.renderer.getContext()
 // The loss event is dispatched after the GL call that detected the loss.
 for(;;){
   while(gl.isContextLost()&&!scene.contextGap)await new Promise(r=>setTimeout(r,16))
   if(scene.contextGap)await scene.contextGap
   const before=lossCount
   try{
     const result=await task()
     if(!gl.isContextLost()&&before===lossCount)return result
   }catch(err){
     if(!gl.isContextLost()&&before===lossCount)throw err
   }
 }
}
function cacheReport(){
 if(!localProfile||!lastProfile)return report
 const samples=multisamples(resolution())
 const current=localProfile.profile(gfx,samples,viewCount,lastRevision)
 if(current.id===lastProfile)return report
 const done=shaderSourcesReady(scene.backend,samples,gfx.rt,true)?current.load().size:0
 return done?'本档已缓存 '+done+' / '+viewCount:'此设置尚未预热'
}
function sourceCount(){
 const {hits,saved,bytes}=shaderSourceStats()
 Object.assign(canvas.dataset,{shaderHits:hits,shaderWrites:saved,shaderBytes:bytes,shaderUnits:scene.shaders.count,shaderRestored:scene.shaders.restored})
}
async function clearWarm(){
 const removed=clearPreheat(),files=await clearShaderSources(),library=await clearLibrary()
 lastProfile=null;canvas.dataset.cache='cleared';sourceCount()
 report=removed&&files&&library?'已清除 · 下次可重新预热':'未能完全清除缓存'
 return report
}
function warmState(status,kind){
 const {done,total,failed,reused,rendered}=status
 Object.assign(canvas.dataset,{preheated:done+'/'+total,preheatFailures:failed,cache:kind,reused,preparedNow:rendered})
 sourceCount()
}
async function preheat(notify,startup=false){
 if(warming)return
 const {all,revision,classic,islands,looks,panels}=plan(worldScenes)
 const samples=multisamples(resolution()),totalViews=all.length
 const local=localProfile.profile(gfx,samples,totalViews,revision)
 lastProfile=local.id;viewCount=totalViews;lastRevision=revision
 Object.assign(canvas.dataset,{classicViews:classic,worldViews:islands,lookViews:looks,panelViews:panels})
 const library=scene.shaders,key=buildId+'/'+local.id
 const ready=shaderSourcesReady(scene.backend,samples,gfx.rt)
 const checkpoint=async checked=>{
   if(!islands||!checked.size||!startup&&checked.size<totalViews)return false
   if(scene.flush)await scene.flush()
   await saveShaderSources(scene.backend)
   if(!shaderSourcesReady(scene.backend,samples,gfx.rt,true))return false
   const ok=await library.save(key,checked)
   return ok&&local.save(checked)
 }
 warming=true;cancelled=false;clearTimeout(detailTimer)
 library.record(true)
 if(!startup)body.classList.add('warming')
 const start=performance.now()
 try{
   const completed=startup&&resumeWarm?.key===key?resumeWarm.completed:startup&&ready?await library.restore(key,local.load(),(i,n)=>{
     boot('恢复本地着色器　'+i+' / '+n,.15,'校验全量缓存')
   },()=>cancelled):new Set()
   if(startup)resumeWarm={key,completed}
   // Desktop keeps three independent preview canvases. Phones allocate
   // those contexts only for uncached passes and when a panel is opened.
   const rebound=new Set()
   for(let i=0;i<all.length&&!cancelled;i++){
     const p=all[i]
     if(handheld||!p.aux||!completed.has(i)||rebound.has(p.aux))continue
     try{await scene.world.preparePanel(p);rebound.add(p.aux)}
     catch(error){for(let n=i;n<all.length;n++)if(all[n].aux===p.aux)completed.delete(n)}
   }
   canvas.dataset.panelRebinds=rebound.size
   if(completed.size===totalViews){
     const status={done:totalViews,total:totalViews,failed:0,reused:totalViews,rendered:0}
     report='已复用 '+totalViews+' / '+totalViews+' · '+library.restored+' 个着色器'
     warmState(status,'hit')
     return status
   }
   const status=await prepare(scene,samples,({group,label,done,total,failed})=>{
     const progress=done/total
     const msg=group+' · '+label+(failed?' · 失败 '+failed:'')
     notify(startup?msg:library.count+' 个着色器 · '+msg,progress,done,total,library.count)
   },()=>cancelled,{all,completed,checkpoint})
   await library.verify()
   const stored=await checkpoint(completed)
   canvas.dataset.materialLayouts=status.materials
   warmState(status,!startup?'manual':status.reused?'resume':'miss')
   const {done,total,failed,interrupted}=status
   report=(interrupted?'已停止 ':'已预热 ')+done+' / '+total+' · '+library.count+' 个着色器'
   if(!islands)report+=' · 群岛未载入'
   if(failed)report+=' · 失败 '+failed
   if(done)report+=stored?' · 已缓存':' · 仅本次有效'
   canvas.dataset.warmMs=Math.round(performance.now()-start)
   notify(report,done/total,done,total,library.count)
   return status
 }catch(err){
   report='预热未完成 · 可在画质设置中重试'
   throw err
 }finally{
   library.record(false)
   if(handheld){
     scene.world?.releasePreviews()
     scene.renderer.renderLists.dispose()
   }
   stream.invalidate()
   warming=false;last=performance.now();resetSample()
   if(!startup){body.classList.remove('warming');updateDisplay()}
 }
}
function boot(label,fraction,heading='正在准备航程',number=''){
 text('shaderStatus',label);$('bootProgress').value=fraction
 text('bootHeading',heading);text('bootNumber',number||Math.round(fraction*100)+'%')
}
async function retryDownload(){
 const button=$('skipWarm'),label=button.textContent
 button.textContent='重试下载';button.hidden=false
 await new Promise(resolve=>button.onclick=resolve)
 button.onclick=null;button.hidden=true;button.textContent=label
}
// Browsers remember failed imports by their URL. Only retry the failed chunk,
// without replacing the current document or re-running device calibration.
function loadIslands(){
 const src=$('wataWorld')?.href
 let seq=0
 async function attempt(){
   for(let i=0;i<3;i++){
     if(i)await new Promise(resolve=>setTimeout(resolve,i===1?500:1500))
     try{
       const index=seq++
       if(index===0)return await import('./world/index.js')
       const url=new URL(src)
       url.searchParams.set('retry',index)
       return await import(url.href)
     }catch(error){
       if(!src||i===2){
         console.warn('群岛模块载入失败',error)
         return null
       }
     }
   }
 }
 let pending=attempt()
 return async()=>{
   for(;;){
     const bundle=await pending
     if(bundle||!src)return bundle
     boot('保留已下载的贴图和设备设置',.135,'群岛地图下载中断')
     await retryDownload()
     boot('正在恢复群岛地图',.135,'装载蔚蓝群岛')
     pending=attempt()
   }
 }
}
async function waitForTextures(){
 let current=ready
 for(;;){
  try{return await current}
  catch(err){
   if(!err?.missingTextures)throw err
   boot('请检查网络，已下载的贴图会保留',.025,'还有 '+err.missingTextures.length+' 张贴图未加载')
   await retryDownload()
   boot('正在补载缺失的贴图',.025,'恢复下载')
   current=loadTextures()
  }
 }
}
async function go(){
 try{
  const audioReady=prepareSounds()
  const islands=loadIslands()
  boot('读取本地着色器与场景资源',.025)
  await Promise.all([waitForTextures(),openShaderSources(buildId)]);
  const phase=shaderSourceStats().loaded?'恢复本地着色器':'编译着色器'
  boot('建立渲染管线',.045);
  const loading=$('bootBackend')
  const recovering=history.state?.recoverWithGL===true;
  if(recovering)history.replaceState(null,'');
  const measure=async()=>{
    loading.textContent=scene.backend
    if(!scene.residency)trackResidency(scene)
    localProfile=forRenderer(scene)
    if(localProfile.timings())boot('已读取设备测试结果 · 检查首帧',.12,'恢复驾驶环境')
    const result=await calibrate(scene,(w,h)=>boot('渲染测试　'+w+' × '+h,w===960?.08:.12,'检测设备性能'),localProfile)
    canvas.dataset.calibrationMode=result.cached?'cached':'measured'
    adaptive=result.adaptive;budget=result.budget
    canvas.dataset.calibration=result.timings.map(n=>n.toFixed(2)).join(',')
  }
  if(!handheld&&!recovering&&navigator.gpu&&window.isSecureContext){
    boot('WebGPU · 光照与后期',.06,phase)
    try{
     scene=await gpuStage(canvas)
     await measure()
    }catch(failure){
     console.warn('WebGPU 初次绘制未完成，切换到 WebGL 2',failure);
     scene?.renderer.dispose();
     const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;
     scene=null;
    }
  }
  if(!scene){
    boot('WebGL 2 · 光照与后期',.075,phase)
    await new Promise(requestAnimationFrame);
    scene=stage(canvas);guardGL();await withContext(measure)
  }
  if(scene.backend==='WebGPU'){
    scene.renderer.onDeviceLost=info=>{
      if(info.reason==='destroyed')return;
      history.replaceState({recoverWithGL:true},'');
      location.reload();
    };
  }
  canvas.dataset.renderer=scene.backend;
  text('bootProfile',isAuto()?advice():modeName()+' · '+resolution().join(' × '))
  await audioReady;setup()
  boot('连接公路、码头和机场',.135,'装载蔚蓝群岛')
  try{
    const bundle=await islands()
    if(bundle)await bundle.createWorld(scene,journey,{pause,warmCloset,clear:clearDrive,gesture,paused:()=>paused,toast,gate:()=>motors?.gate(true),
      dismiss:()=>{weather.close();pointers.clear();body.classList.remove('clean');last=performance.now()},
      pilotView:()=>seat(true),sound:()=>enabled&&ctx&&bus?.fx?{ctx,bus:bus.fx}:null,hush:()=>motors?.stop(),outside:()=>{if(cockpit)seat(false)}})
    if(scene.world)worldScenes=bundle.worldScenes
  }catch(error){console.error('群岛装载失败',error);$('archipelago').hidden=true}
  if(gfx.preload){
    const skip=$('skipWarm');skip.hidden=false
    skip.onclick=()=>{cancelled=true;skip.disabled=true;skip.textContent='正在返回驾驶'}
    try{
      await withContext(()=>preheat((label,p,done,total,units)=>{
        boot(label,.15+.81*p,'全量预热',done+' / '+total+' 组场景')
        text('bootProfile',units+' 个着色器　·　'+Math.floor(p*100)+'%')
      },true))
    }catch(error){
      console.warn('预热未完成',error)
      if(scene.flush&&!recovering){
        history.replaceState({recoverWithGL:true},'')
        location.reload();return
      }
    }
    skip.hidden=true
    resumeWarm=null
  }else report='启动预热已关闭'
  text('bootProfile',isAuto()?advice():modeName())
  boot(report,.975,'启动驾驶');await new Promise(requestAnimationFrame)
  scene.shaders.record(false)
  await withContext(async()=>{updateDisplay();await waitForFrame()})
  stream.seed()
  await saveShaderSources(scene.backend);sourceCount()
  boot(report,1,'准备就绪')
  await window.wataLaunch?.ready()
  audioGate.attach(audioState)
  last=performance.now();requestAnimationFrame(animate)
  requestAnimationFrame(()=>{
    window.wataLaunch?.finish()
    $('loading').classList.add('hide');
    setTimeout(()=>{
      $('loading').remove();
      const practice=new URLSearchParams(location.search).get('recovery')
      if(practice)journey.previewReturn(practice)
      if(!enabled&&!audioGate.muted&&!document.hidden&&!journey.browsing&&!paused)
        toast('轻触画面开启声音',3600);
    },600)
  })
 }catch(err){
  console.error(err);text('bootHeading','无法建立 3D 场景')
  text('shaderStatus','请启用硬件加速并使用支持 WebGPU 或 WebGL 2 的浏览器。')
 }
}
requestAnimationFrame(go);
