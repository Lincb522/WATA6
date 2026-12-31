import {civilFleet} from './civilFleet.js'
import {recoveryDuration,recoveryTitles} from './recoveryFilm.js'
import {flightPanel} from './flightPanel.js'
import {missionPanel} from './missionPanel.js';
import {beginReentry,recoveryPractice,finishRecovery,startOrbit,missionState,missionCommand} from './orbitalFlight.js';
import {skipAirFilm} from './airLandings.js'
import {beginAirReturn,airReturnCommand} from './airReturn.js';
import {metres,changeTime,orbitHeight,orbitSpeed,atmosphere} from './orbitalFlight.js';
import {viewport} from './viewport.js';
import {beginOrbit,followVehicle} from './follow.js';
import {chooseSite,labels} from './landmarks.js';
import {naval,deckStart,deckCommand,deckReadout} from './deckOps.js';
import {snapshot} from './dynamics.js';
import {prepare,canLaunch,phaseInfo,command} from './flightOps.js';
import {toggleHold,changeDrive} from './handling.js';
import {freeRoute,sectorOf,progressOf,departure,challenge,relay,fleet,manifest,worlds,pilot,travelFrame,isSpace,isAir,mod} from './routes.js';
import {seedRandom,PI,clamp} from './model.js';

const $=id=>document.getElementById(id);
const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
const on=(el,val)=>el.setAttribute('aria-pressed',String(val));
const coord={mesa:[51,127],reef:[281,140],alps:[137,72],orbit:[199,21],moon:[326,24],bay:[150,157]};
const zones={...worlds,bay:['海岸骑行','RIVIERA','海岸公路']};
const archive='tailwind.trials.7';
function chart(){
 const rnd=seedRandom(809);
 const draw=(where,str)=>$(where).insertAdjacentHTML('beforeend',str);
 for(let i=0;i<82;i++)draw('dust','<circle cx="'+rnd()*400+'" cy="'+rnd()*52+'" r="'+(rnd()*.9+.14)+'" fill="#eee" opacity=".68"/>');
 for(let i=1;i<=5;i++)draw('lines','<use href="#landline" transform="translate(0 '+(3*i)+') scale('+(1-i*.06)+' '+(1-i*.04)+')" stroke="#eac985" opacity=".34" stroke-width=".9" fill="none"/>');
 for(let i=0;i<23;i++){
   const x=rnd()*192+208,y=rnd()*105+110;
   draw('islets','<path d="M-8 2Q-11-6 -4-4L1-8Q12-1 5 4L-4 7Z" fill="#658260" stroke="#d4c78f" transform="translate('+x+' '+y+') rotate('+rnd()*360+') scale('+(rnd()+.35)+')"/>');
 }
 Object.entries(coord).forEach(([id,[x,y]])=>draw('chart','<button data-region="'+id+'" style="left:'+x/4+'%;top:'+y/2.06+'%"><i></i><b>'+zones[id][0]+'</b></button>'));
}
export function expedition(api){
 chart();
 const {toast,flash,drive,craft,engine,launch,cancel,gesture,paused,unpause}=api;
 let openWorld;
 let d=departure('chopper'),cache,part=0,history=[],chosen='chopper',region='mesa',lastSite='';
 const saved=Object.create(null);
 let scores={};
 try{scores=JSON.parse(localStorage.getItem(archive))||{}}catch{}
 const group=r=>r==='bay'?[['bike',r,'经典自行车','飞行镜 · 红围巾','自由骑行']]:manifest.filter(v=>v[1]===r);
 const visible=() => !$('atlas').hidden;
 const panel=missionPanel(spaceControl),airPanel=flightPanel(()=>d,api)
 const inRecovery=()=>!visible()&&d?.returnFlight?.phase==='landed'&&d.returnFlight.filmTime<recoveryDuration
 const titles=recoveryTitles(skipFilm)
 function skipFilm(){
   if(!inRecovery())return
   finishRecovery(d)
   unpause();hud()
 }
 function spaceControl(key,value){
   const s=missionState(d)
   if(!s||visible())return
   gesture();unpause()
   if(inRecovery())return key==='action'?skipFilm():undefined
   if(key==='action'&&s.phase==='landed')return open()
   if(key==='action'&&s.phase==='crashed'){
     chosen=d.id;part=0;return start(false,null,s.base?'launch':'return')
   }
   if(key==='rate')return flightRate()
   const msg=missionCommand(d,key,value)
   if(key==='return')sync()
   if(msg)toast(msg,1200)
   hud()
 }
 let scrollTask;
 function pick(id){
   panel(null);titles(null)
   chosen=id; saved[region]=id;
   const list=group(region),[,r,name,suit,skill]=list.find(v=>v[0]===id);
   d=id==='bike'?null:departure(id,part);if(d){freeRoute(d,part);d.preview=true;d.speed=0;d.az=d.target[0]=.36;d.el=d.target[1]=.18;}
   $('guide').hidden=!d;
   $('worldLaunch').hidden=!openWorld
   text('worldLaunch','大世界 · '+zones[r][2+part])
   $('navalOps').hidden=!naval(id)&&id!=='carrier';
   text('launchDeck',id==='carrier'?'歼-35 · 弹射起飞':id==='j35'?'舰上弹射起飞':'舰上垂直起飞');
   text('recoverDeck',id==='carrier'?'F-35B · 垂直起飞':id==='j35'?'拦阻着舰':'垂直着舰');
   api.preview(id);text('modelName',name);text('costume',suit+'    /    '+skill);
   text('regionCode',zones[region][1]+'   •   '+String(list.findIndex(x=>x[0]===id)+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0'));
   text('bestScore',scores[id]?'最佳  '+scores[id].hit+' / 7   ·   '+scores[id].seconds.toFixed(2)+' s':'');
   for(const b of $('options').children)on(b,b.dataset.craft===id);
   cancelAnimationFrame(scrollTask);
   scrollTask=requestAnimationFrame(()=>{
     if(!visible())return;
     const el=$('options'),b=el.querySelector('[aria-pressed="true"]');
     if(!b)return;
     const rect=viewport.rect(b),parent=viewport.rect(el);
     if(rect.bottom>parent.bottom+.5)el.scrollTop+=Math.ceil(rect.bottom-parent.bottom);
     else if(rect.top<parent.top-.5)el.scrollTop+=Math.floor(rect.top-parent.top);
   });
   $('relay').hidden=$('race').hidden=id==='bike';const strip=r==='alps',pad=canLaunch(id);
   $('missions').hidden=!strip&&r!=='orbit';$('onFinal').hidden=!strip&&r!=='orbit';
   $('fromField').hidden=!strip&&!pad;
   $('terminal').hidden=r!=='orbit'
   $('terminal').disabled=false
   text('terminal','末段回收')
   text('onFinal',strip?'进近降落  ·  O':'离轨返航  ·  O');
   text('fromField',pad?'发射场点火  ·  I':'机场起飞  ·  I');
   text('departLabel',id==='sub'?'开始潜航':id==='bike'?'回到骑行':pad?'轨道出发':strip?'空中出发':'出发');
   lastSite='';
 }
 function area(r,n=0,id){
   region=r;part=n;const list=group(r);
   for(const b of $('chart').querySelectorAll('button'))on(b,b.dataset.region===r);
   text('regionName',zones[r][0]);text('fleetCount','本区 '+list.length+' · 基础 '+(manifest.length+1)+(openWorld?.civilModels?' · 客机 '+openWorld.civilModels.length:''));
   $('departures').innerHTML=zones[r].slice(2).map((place,j)=>'<button aria-pressed="'+(part===j)+'" data-port="'+j+'">'+place+'</button>').join('');
   $('options').innerHTML=list.map(([key,,name],i)=>'<button data-craft="'+key+'" class="'+(scores[key]?.hit===7?'won':'')+'"><span>'+String(i+1).padStart(2,'0')+'</span>'+name+'</button>').join('');
   pick(id||saved[r]||list[0][0]);

 }
 function open(id){
   if(visible())return;
   cache=d;api.open();$('atlas').hidden=false;document.body.classList.add('mapOpen');
   $('result').hidden=true;
   const r=d?.id==='bike'?'bay':d?.region??'bay',i=d?.world?(d.world.park||d.world).port??0:d?sectorOf(d):0;
   if(typeof id==='string'&&fleet[id])area(id==='bike'?'bay':fleet[id].region,0,id)
   else area(r,i,d?.id);
 }
 let previousPreview
 const civil=civilFleet({panel:$('civilFleet'),state:()=>d,
   choose(m){
     if(!civil.active||!d?.preview||!d.aircraft){
       d=freeRoute(departure('airliner'))
       d.preview=true;d.speed=0;d.throttle=.34;d.alt=568
       api.preview('airliner')
     }
     d.aircraft=m
   },
   back(){
     civil.hide()
     d=previousPreview;previousPreview=null
     api.preview(chosen)
     if($('civilAtlas').offsetWidth)$('civilAtlas').focus({preventScroll:true})
     else $('civilAtlasCompact').focus({preventScroll:true})
   },
   close,
   fly(code){gesture();openWorld.launchCivil(code,true)},
   service(code){close();openWorld.quickFlight({aircraft:code,role:'pilot'})}
 })
 function openCivil(code){
   if(!openWorld?.civilModels?.length)return toast('正在准备机型数据，请稍后再试')
   if(!visible())open()
   if(!civil.active)previousPreview=d
   const w=cache?.world
   const service=!!(w&&(w.foot||Math.abs(cache.speed)<=1.5&&(w.ground||cache.region==='mesa'))&&
     !w.practice&&!w.inside&&!w.swimming&&!w.boarding&&!cache.serviceGoal&&openWorld.quickFlight)
   civil.open(openWorld.civilModels,code||cache?.aircraft?.code||'C919',service)
 }
 for(const btn of [$('civilAtlas'),$('civilAtlasCompact')]){
   btn.onclick=()=>openCivil()
   btn.onpointerenter=btn.onfocus=()=>api.hint?.('airliner')
 }
 function hide(){
   if(civil.active)civil.hide()
   previousPreview=null
   $('atlas').hidden=true;document.body.classList.remove('mapOpen');$('result').hidden=true;
 }
 function close(){
   if(!visible())return;
   d=cache;hide();cache=null;cancel();sync();
 }
 function start(timed=false,tour=null,operation='',prepared=null){
   if(tour)({id:chosen,part}=tour.legs[tour.index]);
   hide();gesture();cache=null;history=[];lastSite='';
   d=prepared||(chosen==='bike'?null:departure(chosen,part));
   if(timed&&d){challenge(d);d.relay=tour}
   else if(d&&['deck','recover'].includes(operation))deckStart(d,operation==='recover');
   else if(d&&operation==='return'){if(!prepared)beginReentry(d)}
   else if(d&&operation==='island'){ /* prepared above, preserve its integrator */ }
   else if(d&&operation)prepare(d,operation,fleet[d.id].cruise);
   else if(d){
     freeRoute(d,part);
     if(d.region==='orbit')startOrbit(d);
     if(d.region!=='orbit'){
       d.view=1;d.az=d.target[0]=-PI/2;d.el=d.target[1]=.244
     }
   }
   launch(!!d);
   sync();
   if(operation)return;
   if(d?.id==='sub'&&!timed){toast('空格潜入珊瑚海　·　按住 O 下潜，I 上浮',2650);return}
   if(tour?.legs[tour.index+1])api.hint?.(tour.legs[tour.index+1].id)
   if(tour)toast('环球接力  '+(tour.index+1)+' / 5   ·   '+fleet[d.id].name,1850);
   else if(timed&&d)toast(isAir(d.region)?'穿过 7 道光环 · 左右转向，上下升降':'穿过 7 道光环 · 左右转向，上下控速',2450);
   else if(d?.orbital)toast(matchMedia('(pointer: coarse)').matches?'轻触方向选择变轨 · 拖动油门接管':'F 手动操纵 · 空格点火 · O 离轨返航 · ] 加速',2400);
   else if(d)toast((isAir(d.region)?'↑ ↓ 升降':'↑ ↓ 控速')+'   ·   空格 '+fleet[d.id].skill+'   ·   C 切镜头',2200);
 }
 function board(id,land=false){
   if(!naval(id)&&id!=='carrier')return;
   chosen=id;region=fleet[id].region;part=0;saved[region]=id;
   start(false,null,id==='carrier'?'':land?'recover':'deck');
 }
 function deckControl(cmd='action'){
   if(!d?.deck)return;
   gesture();unpause();
   const note=deckCommand(d,cmd);
   if(note)toast(note,990);
   hud();
 }
 function navalKey(){
   if(!d||d.challenge)return;
   board(d.deck&&!visible()?'carrier':d.id==='carrier'?'j35':d.id);
 }
 $('launchDeck').onclick=()=>board(chosen==='carrier'?'j35':chosen);
 $('recoverDeck').onclick=()=>chosen==='carrier'?board('f35'):board(chosen,true);
 $('cat').onclick=()=>board('j35');$('fan').onclick=()=>board('f35');
 $('bridge').onclick=()=>board('carrier');$('hook').onclick=()=>deckControl('hook');
 $('vertical').onclick=()=>deckControl('land');
 function mission(land=false){
   if(d?.deck&&land)return deckControl('land');
   if(!d||d.challenge||d.job||d.returnFlight||d.world?.foot||d.launch)return;
   if(land&&d.region==='orbit'){
     if(visible())return start(false,null,'return')
     return spaceControl('return')
   }
   if(land&&!visible()&&d.region==='alps'&&!d.runway){
     gesture();unpause()
     toast(d.world?.highland||d.navigator?openWorld.guideHome():beginAirReturn(d),1700);sync();return
   }
   if(d.airReturn||d.world||land&&d.region!=='alps')return;
   const pad=canLaunch(d.id);
   if(!pad&&d.region!=='alps')return;
   if(!visible()){chosen=d.id;part=sectorOf(d)}
   start(false,null,pad?'launch':land?'landing':'takeoff');
 }
 function flightRate(){
   const state=missionState(d)
   if(!state||visible()||state.phase==='landed'||state.phase==='rollout')return
   gesture();unpause();toast(changeTime(state),970);hud()
 }
 $('taskRate').onclick=e=>{e.currentTarget.blur();flightRate()}
 $('homeFlight').onclick=e=>{e.currentTarget.blur();mission(true)}
 $('fromField').onclick=()=>mission();
 $('onFinal').onclick=()=>mission(true);
 $('terminal').onclick=()=>terminal(false)
 function terminal(shortFinal){
   if(!visible()||region!=='orbit')return
   gesture()
   const menu=d,approach=departure(chosen,part),steps=recoveryPractice(approach,shortFinal)
   $('terminal').disabled=true;text('terminal','推算中…')
   function advance(){
     if(menu!==d||!visible())return
     const until=performance.now()+8
     do{
       const result=steps.next()
       if(result.done){
         if(result.value)return start(false,null,'return',approach)
         $('terminal').disabled=false;text('terminal','末段回收')
         return toast('未能进入进近区 · 请从轨道出发',2000)
       }
     }while(performance.now()<until)
     requestAnimationFrame(advance)
   }
   requestAnimationFrame(advance)
 }
 $('transfer').onclick=e=>{e.currentTarget.blur();mission(d.region==='alps')};
 let observed=0;
 function setDepth(depth){
   if(d?.id!=='sub'||d.challenge)return;
   if(d.site)setView(0);
   gesture();unpause();d.targetDepth=Math.max(0,Math.min(260,depth));
   observed=0;hud();
 }
 function lamp(){
   if(d?.id!=='sub')return;
   d.searchlight=!d.searchlight;unpause();hud();
 }
 function sonar(){
   if(d?.id!=='sub')return;
   gesture();unpause();
   d.trigger=d.t;d.action=1;d.pulse=0;
   engine()?.act('sub');observed=0;
   const fish=api.echoes();
   toast(fish?.length?'声呐回波　'+fish.slice(0,3).map(f=>f.name+' '+Math.round(f.dist)+'m').join(' · '):'正在探测周围海域',1650);
 }
 function depthHud(){
   const m=d.depth,v=-(d.vertical||0),goal=d.targetDepth;
   text('depthName',m<.5?'海面':m<62?'珊瑚浅滩':m<162?'蓝洞峡谷':m<220?'暮光水域':'深海秘境');
   text('diveDepth',m.toFixed(1));text('diveGoal',(Math.abs(goal-m)<.4?'定深 ':'目标 ')+Math.round(goal)+' m');
   text('diveV',(Math.abs(v)<.1?'• ':v>0?'↓ ':'↑ ')+Math.abs(v).toFixed(1)+' m/s');
   $('depthFill').style.width=m/2.6+'%';
   if(+$('ballast').value!==Math.round(goal))$('ballast').value=Math.round(goal);
   for(const btn of document.querySelectorAll('[data-dive]'))on(btn,Math.abs(goal-Number(btn.dataset.dive))<.4);
   for(const b of $('diveSites').querySelectorAll('button'))on(b,b.dataset.site===d.site?.key);
   if(d.site){
     const x=d.site.x-d.start-d.travel,delta=Math.hypot(x,d.site.z-d.lane,d.site.depth-m);
     text('diveV',labels[d.site.key]+' '+Math.round(delta)+' m');
     if(x*(d.reverse?-1:1)<-110)setView(0);
   }
   on($('diveLamp'),d.searchlight);on($('ping'),d.action>.04);
   const signals=api.echoes()||[],fish=signals[observed%signals.length];
   text('aquatic',m<1?'O 下潜　I 上浮':fish?fish.name+'  ·  '+Math.round(fish.dist)+' m':'搜寻生物信号');
   text('flightAction',m<1&&goal<1?'快速下潜':'声呐探测');
 }
 $('airLevels').onclick=e=>{
   const goal=e.target.dataset.alt;
   if(!goal||!d)return;
   gesture();unpause();if(d.foil)d.foil.altHold=null;d.targetAlt=Number(goal)-53;
   toast('高度保持　'+goal+' m　·　↑ ↓ 接管',1650);e.target.blur();
 };
 $('diveSites').onclick=e=>{
   const key=e.target.dataset.site;
   if(!key||d?.id!=='sub')return;
   e.target.blur();
   if(d.site?.key===key){setView(0);return}
   const site=chooseSite(d,key);
   setDepth(site.depth);d.site=site;d.view=0;d.watch=false;d.manual=true;
   api.outside();hud();
   toast('镜头跟随'+labels[key]+'　·　自动定深 '+site.depth+' m　·　拖动画面退出',2100);
 };
 $('ballast').oninput=e=>setDepth(+e.target.value);
 $('ballast').onchange=e=>e.target.blur();
 for(const b of document.querySelectorAll('[data-dive]'))b.onclick=()=>{b.blur();setDepth(+b.dataset.dive)};
 $('stopDive').onclick=e=>{e.currentTarget.blur();setDepth(d.depth)};
 $('diveLamp').onclick=e=>{e.currentTarget.blur();lamp()};
 $('ping').onclick=e=>{e.currentTarget.blur();sonar()};
 $('echo').onclick=e=>{e.currentTarget.blur();observed++;depthHud()};
 function setView(n){
   if(!d)return;
   skipAirFilm(d)
   d.site=null;d.watch=false;d.manual=false;d.lookHome=null;d.lookReturning=false;
   d.rearArc=d.reverseView=d.backingFor=0;d.rearward=false;
   d.view=(n+4)%4;
   d.target=[...[[.45,departure(d.id).el,1],[-1.57,.244,1],[-.34,.18,1.05],[-1.24,.98,1.09]][d.view]];
   d.az+=Math.round((d.target[0]-d.az)/(2*PI))*2*PI;
   sync();toast(['侧前跟拍','追尾视角','斜后跟拍','航拍视角'][d.view],850);
 }
 function sync(){
   airPanel.update(visible())
   const show=!!d;
   document.body.classList.toggle('roaming',!!d?.world)
   $('slower').classList.remove('backing')
   on($('archipelago'),!!(d?.world||d?.fromIsland))
   const seq=!!(d?.runway||d?.deck||d?.airReturn||missionState(d));
   if(!missionState(d)){panel(null);titles(null)}
   $('telemetry').hidden=$('homeFlight').hidden=true;
   $('atSea').hidden=d?.id!=='carrier'||!!d?.challenge;
   $('bridge').hidden=!d?.deck;
   $('hook').hidden=$('vertical').hidden=true;
   $('flightHud').hidden=!seq;
   $('airLevels').hidden=d?.region!=='alps'||seq||!!d?.challenge;
   $('depthGauge').hidden=d?.id!=='sub'||!!d?.challenge;
   document.body.classList.toggle('diving',!$('depthGauge').hidden);
   $('transfer').hidden=!show||!!d.challenge||seq||!canLaunch(d.id);
   text('transfer',d?.region==='alps'?'进近降落  O':'返回发射场  I');
   document.body.classList.toggle('launchSeq',seq);
   document.body.classList.toggle('pad-flight',!!d?.launch);
   document.body.classList.toggle('vacuum',show&&isSpace(d.region));
   $('weather').title=show&&isSpace(d.region)?'太空 · 画质':'切换天气 (T)';
   document.body.classList.toggle('tour',show);on($('tour'),show&&!d?.world);
   $('guide').hidden=!show;$('raceHud').hidden=!d?.challenge||d.challenge.done;
   $('result').hidden=!d?.challenge?.done;
   $('wings').querySelector('svg').innerHTML=show?'<path d="m14 2-10 12h7l-1 8 10-12h-7z"/>':'<use href="#feather"/>';
   $('ring').querySelector('span').textContent=d?.id==='bike'?'车铃':show?'鸣笛':'鸣铃';
   $('ring').title=d?.id==='bike'?'车铃 (B)':show?'鸣笛 (B)':'鸣铃 (B)';
   if(!show)return;
   $('gaze').title=d.watch?'返回全景 (L)':'看正脸 (L)';
   const air=isAir(d.region),race=!!d.challenge;
   on($('ride'),false);on($('glide'),false);on($('movie'),false);on($('gaze'),d.watch);
   document.body.classList.remove('air','movie','ended','quiet');
   $('gaze').querySelector('span').textContent=d.watch?'全景':'正脸';
   $('backward').hidden=!d.world||air
   $('holdSpeed').title=air?'恢复正常推力 (E)':'开关定速巡航 (E)';
   $('selectGear').title=air?'切换推力，按住 Shift 加力 (X)':'前进与倒车，自动刹停换向 (X)';
   const skill=fleet[d.id].skill;
   $('wings').querySelector('span').textContent=skill;$('wings').title=skill+' (空格)';
   $('raceButton').querySelector('span').textContent=race?'退出挑战':'航标挑战';
   for(const [id,n] of [['faster',air?'爬升':'加速'],['slower',air?'下降':'刹车 · 停稳后按住倒车']]){
     $(id).title=n;$(id).setAttribute('aria-label',n);
   }
   const path=Array.from({length:81},(_,i)=>[6+176*i/80,12+Math.sin((i+4)*.138)*5.5+Math.sin(i*.31)*2.96]);
   $('trackLine').setAttribute('d','M'+path.map(a=>a.join(',')).join('L'));
   $('marks').innerHTML=path.filter((_,i)=>i%20===0).map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.76"/>').join('');
   lastSite='';hud();
 }
 function hud(){
   airPanel.update(visible())
   if(!d||visible())return;
   const {id,region:r,challenge:c}=d;
   const progress=progressOf(d),zone=Math.floor(progress*4);
   if(lastSite!==id+zone){
     lastSite=id+zone;
     text('siteName',worlds[r][0]+' · '+worlds[r][2+zone]);text('who',(d.relay?'接力 '+(d.relay.index+1)+'/5  ·  ':'')+fleet[id].name);text('routeMark',String(zone+1).padStart(2,'0'));
   }
   if(d.wide){
     text('who',fleet[id].name+'  ·  '+(progress*32).toFixed(1)+' / 32 km'+(r==='alps'&&!d.world?'  ·  '+Math.floor(progress*100)+'%':''));
     if(id==='sub')depthHud();
     if(r==='alps')for(const b of $('airLevels').children)on(b,Math.abs(d.targetAlt+53-Number(b.dataset.alt))<1);
   }
   const phase=d.deck?deckReadout(d):phaseInfo(d);
   const flight=missionState(d)
   document.body.classList.toggle('pad-flight',!!d.launch||!!d.returnFlight?.entered&&flight?.height<3000)
   titles(visible()?null:flight)
   panel(inRecovery()?null:flight,phase?.[2])
   if(d.orbital){
     $('flightHud').hidden=!flight
     document.body.classList.toggle('launchSeq',!!flight)
   }
   if(d.deck){
     $('hook').hidden=!d.deck.jet||d.deck.phase!=='approach';
     text('hook',d.deck.armed?'收起尾钩  J':'放下尾钩  J');
     $('vertical').hidden=d.deck.phase!=='hover';
   }
   if(phase){
     text('flightEvent',phase[0]);text('flightHint',phase[1]);
     text('flightAction',phase[2]);$('wings').title=phase[2]+' (空格)';
     text('siteName',d.deck?'航母飞行甲板':d.launch?'航天发射场':d.orbital?'地球轨道':d.returnFlight?id==='rocket'?'东风着陆场':id==='starship'?'星舰回收塔':({chute:'海上回收区',powered:'垂直着陆场',wing:'回收跑道 · 09'})[d.returnFlight.type]:d.world?'海风机场 · 27':'云岭机场 · 09');
     text('routeMark',d.deck?'35':d.orbital?'LEO':d.returnFlight?'↓':d.airReturn?.runway|| (d.launch?String(Math.min(d.launch.stage+1,3)).padStart(2,'0'):'09'));
   }
   const i=progress*80;
   $('here').setAttribute('cx',6+176*progress);$('here').setAttribute('cy',12+Math.sin((i+4)*.138)*5.5+Math.sin(i*.31)*2.96);
   const air=isAir(r);
   const freeSpace=r==='orbit'&&!c&&!d.job
   const alps=r==='alps'&&!c&&!d.job&&!d.deck&&!d.runway&&!d.world?.foot
   const abort=d.airReturn
   $('homeFlight').hidden=!!flight||!freeSpace&&(!alps||!!d.world?.ground);
   if(!$('homeFlight').hidden)text('homeFlight',freeSpace?'离轨返航   O':d.navigator?'取消引导   O':abort?abort.phase==='rollout'?'加强制动   O':['approach','flare','final','hover','sink'].includes(abort.phase)?'复飞   O':'取消返航   O':'返航降落   O')
   const altitude=orbitHeight+d.alt
   const telemetry=!flight&&(freeSpace&&!d.astrolabe?.target?{...atmosphere(altitude,orbitSpeed(altitude)),zero:1,load:0}:alps&&d.speed>177&&atmosphere(d.world?.y??53+d.alt,d.speed))
   $('telemetry').hidden=!telemetry
   if(telemetry){
     const m=telemetry,heat=m.thermal||0,weight=m.load??d.physics?.load??1
     text('altLabel',metres(m.height))
     text('layerLabel',!flight&&freeSpace?'近地轨道':m.layer+(m.height>=100000?'  /  太空':''))
     text('speedLabel',m.mach==null?(m.velocity/1000).toFixed(2)+' km/s':'M '+m.mach.toFixed(2))
     text('pressureLabel',!flight&&freeSpace?'轨道速度':heat>.075?'热流 '+Math.round(heat*100)+'%':
       m.mach==null?'垂速 '+Math.round(m.vy)+' m/s':'动压 '+(m.q*.001).toFixed(m.q>100?1:2)+' kPa')
     text('loadLabel',(m.zero>.84?'失重  ':'')+weight.toFixed(2)+' G')
     $('taskRate').hidden=!flight||['landed','rollout'].includes(m.phase)
     if(flight){
       const current=Math.round(m.rateNow)
       text('taskRate','×'+m.rate+(m.rate!==current?' · 当前 '+current+'×':''))
     }
     $('telemetry').dataset.level=heat>.24?'hot':m.shock>.1||m.mach>1?'fast':m.zero>.84?'free':''
     $('flightRange').style.transform='scaleX('+clamp(heat>.075?heat:m.height/200000)+')'
   }
   const v=Math.round((flight?.velocity??d.speed)*3.6);
   const revs=Math.round(d.p.redline*d.rpm/10)*10;
   text('rpmValue',d.id==='bike'?'踏频 '+Math.round(d.cadence||0)+' RPM':air?'推力 '+Math.round(d.throttle*100)+'%':d.brake>.2?'制动 '+Math.ceil(d.brake*100)+'%':revs+' RPM');
   $('rpmFill').style.transform='scaleX('+clamp(air?d.throttle:d.rpm)+')';
   $('rpmFill').style.background=d.brake>.23?'#ff7746':d.slip>.31?'#ef997a':'var(--gold)';
   text('holdSpeed',air?'平飞':'巡航');on($('holdSpeed'),air?d.trim===1:d.hold);
   text('selectGear',d.id==='bike'?(d.reverse?'倒推':'骑行'):air?(d.trim>1?'高速':d.trim<1?'低速':'标准'):d.desiredReverse!==d.reverse?'制动':d.reverse?'R':r==='reef'?'前进':'D'+d.gear);
   on($('selectGear'),air?d.trim!==1:d.desiredReverse);
   if(d.world&&!air){
     const backing=d.reverse||d.desiredReverse
     $('backward').classList.toggle('engaged',!!backing)
     $('slower').classList.toggle('backing',!!d.reverse)
     const state=d.reverse?'倒车中':d.desiredReverse?'刹停换挡':'按住倒车'
     if($('backward').dataset.state!==state)$('backward').dataset.state=state
   }
   text('speed',String(v));text('units',paused()?'继续':air?'KM/H   '+(r==='orbit'&&d.alt>=0?'+':'')+Math.round(d.alt+(r==='alps'?53:0))+' M':'KM/H');
   $('arc').setAttribute('stroke-dasharray',String(100*clamp(d.speed/(fleet[id].cruise*2.14)))+' 100');
   if(d.wide&&d.id==='sub'&&!paused())text('units','KM/H   '+Math.round(d.depth)+' M ↓');
   if(d.deck)text('units',paused()?'继续':'KM/H   '+Math.round(d.deck.lift)+' M');
   if(d.runway)text('units',paused()?'继续':'KM/H   '+Math.round(d.runway.height)+' M');
   if(flight){const v=flight.displaySpeed;text('speed',v>=1000?(v/1000).toFixed(2):String(Math.round(v)));text('units',paused()?'继续':v>=1000?'KM/S':'M/S')}
   else if(freeSpace&&!paused())text('units','相对 KM/H');
   else if(d.airReturn&&!paused())text('units','KM/H   '+Math.round(d.airReturn.height)+' M');
   on($('wings'),d.action>0||!!d.launch?.armed);
   if(!c||c.done)return;
   text('gateCount',d.relay?(c.hit+d.relay.hit)+'/35':c.hit+' / 7');text('clockFace',c.seconds.toFixed(1)+'s');
   if($('gateDots').dataset.stage!==id+c.at){
     $('gateDots').dataset.stage=id+c.at;
     $('gateDots').innerHTML=c.points.map(p=>'<i class="'+(p.ok==null?'':p.ok?'hit':'miss')+'"></i>').join('');
   }
   const p=c.points[c.at],a=p.lane-d.lane,b=p.alt-d.alt;
   const aim=(Math.abs(a)>p.rad*.47?(a<0?'← ':'→ '):'')+(air&&Math.abs(b)>p.rad*.47?(b<0?'↓':'↑'):'');
   text('routeHint',(d.t-c.when<.72?(c.last?'命中 × '+c.combo:'错过航标'):(aim||'◎ 对准')+'   '+Math.ceil(p.dist-d.travel)+' m'));
 }
 function pass(ok,c){
   c.points[c.at-1].ok=ok;engine()?.gate(ok);
   if(ok)flash(.15,196);
   if(c.done){
     const old=scores[d.id];
     const best=!old||c.hit>old.hit||c.hit===old.hit&&c.seconds<old.seconds;
     if(best){
       scores[d.id]={hit:c.hit,seconds:c.seconds};
       try{localStorage.setItem(archive,JSON.stringify(scores))}catch{}
     }
     text('resultName',(c.hit===7?'完美通过':'抵达终点')+'  '+c.hit+' / 7');
     text('recordLine',(best?'新纪录  ·  ':'')+c.seconds.toFixed(2)+' 秒  ·  最高连击 '+c.bestCombo);
     const tour=d.relay;
     $('nextStage').hidden=!tour;
     text('eventName','CHECKPOINT RUN');text('retry','再跑一次');
     if(tour){
       const hits=tour.hit+c.hit,elapsed=tour.seconds+c.seconds,next=tour.legs[tour.index+1];
       text('eventName','环球接力   /   '+(tour.index+1)+' · 5');
       text('resultName',(next?'本段  '+c.hit+' / 7':hits===35?'完美环球':'环球完成'));
       text('recordLine','累计  '+hits+' / 35    ·    '+elapsed.toFixed(2)+' 秒');
       if(next){
         const ship=fleet[next.id];
         text('nextStage','下一站   '+worlds[ship.region][0]+'    /    '+ship.name);
         text('retry','换乘出发  →');
       }else{
         const prev=scores.relay;
         if(!prev||hits>prev.hit||hits===prev.hit&&elapsed<prev.seconds){
           scores.relay={hit:hits,seconds:elapsed};
           try{localStorage.setItem(archive,JSON.stringify(scores))}catch{}
         }
         text('nextStage','环球最佳   '+scores.relay.hit+' / 35    ·    '+scores.relay.seconds.toFixed(2)+' 秒');
         text('retry','重新接力');
       }
     }
     sync();api.finish();
   }
 }
 function explore(){
   d.challenge=null;d.relay=null;lastSite='';
   if(d.region==='orbit')startOrbit(d)
   if(d.region==='reef'||d.region==='alps')d.wide=true;
   sync();unpause();
 }
 function race(){
   if(!d||d.deck||d.launch||d.runway||d.returnFlight||d.airReturn)return;
   if(d.challenge){explore();toast('自由探索');return}
   chosen=d.id;part=sectorOf(d);start(true);
 }
 function orbit(dx,dy,factor=1){
   if(!d)return;
   if(dx||dy||factor!==1)skipAirFilm(d)
   if(civil.active&&(dx||dy))civil.orbit()
   if(d.world?.foot)return openWorld.orbit(dx,dy,factor)
   if(d.watch){
     d.faceAngle=(d.faceAngle||0)-dx/Math.min(viewport.width,1200)*4.4
     d.faceLift=Math.max(-.34,Math.min(.88,(d.faceLift||0)+dy/viewport.height*1.7))
     d.faceScale=Math.max(.62,Math.min(3,(d.faceScale||1)*factor))
     return
   }
   if(dx||dy){
     if(!d.preview)beginOrbit(d)
     d.site=null;d.manual=true;d.watch=false
   }
   d.target[0]-=dx/Math.min(viewport.width,1200)*4.6;d.target[1]=Math.max(-.24,Math.min(1.36,d.target[1]+dy/viewport.height*2.06));
   d.target[2]=Math.max(.34,Math.min(2.8,d.target[2]*factor));
   on($('gaze'),false);$('gaze').querySelector('span').textContent='正脸';
 }
 function frame(aspect,w){
   if(visible()&&!d){
     const stacked=aspect<1.18,dist=Math.max(5.1,3.6/aspect),off=stacked?0:dist*.4*aspect*Math.min(.38,410/viewport.width);
     const cy=1.22-(stacked?dist*.142:0);
     return {x:26,t:2.5,z:0,phase:.5,cam:[1.6+off,cy+.79,-dist+.28*off],at:[.16+off,cy,.28*off],weather:w,fov:43};
   }
   d.wind=isSpace(d.region)?0:w.wind;d.wet=isSpace(d.region)?0:w.wet;
   const f=travelFrame(d,aspect,w,craft(d.id,d.unit||d.aircraft));
   if(civil.active)civil.frame(f,d,aspect)
   // The live rig writes spring state and first-person muzzle sockets back
   // to the simulation. Previews, warm draws and history keep their copies.
   if(d.world?.foot&&!visible())f.course.world=d.world
   if(d.world&&!f.course.airCut)openWorld.camera(f)
   if(!visible()){
     if(history.at(-1)?.t===d.t)history.pop();
     history.push({...d,foil:d.foil&&{...d.foil},world:d.world&&{...d.world},physics:snapshot(d.physics),deck:d.deck&&{...d.deck},airReturn:d.airReturn&&{...d.airReturn},returnFlight:d.returnFlight&&{...d.returnFlight},runway:d.runway&&{...d.runway},orbital:d.orbital&&{...d.orbital},launch:d.launch&&{...d.launch,cuts:d.launch.cuts.slice(),attitudes:d.launch.attitudes.slice(),separations:d.launch.separations.slice()},target:d.target.slice(),challenge:d.challenge&&{...d.challenge},weather:w});
     while(history.length>1&&history[0].t<d.t-10)history.shift();
   }
   return f;
 }
 // Pointer intent works before a click. Keyboard focus and touch use the
 // same keys; a switch is still possible without any preceding hover.
 function intent(e){
   const b=e.target.closest?.('button')
   if(!b||b.contains(e.relatedTarget))return
   const {craft,region:r,port}=b.dataset
   let id=craft,context
   if(r&&zones[r])id=saved[r]||group(r)[0][0]
   else if(port!=null||['depart','race','relay'].includes(b.id))id=chosen
   else if(b.id==='seatCam')id=d?.id||'bike'
   else if(['ride','glide','movie'].includes(b.id))id='bike'
   else if(['cat','fan','launchDeck','recoverDeck'].includes(b.id)){
     id=b.id==='cat'?'j35':b.id==='fan'?'f35':chosen==='carrier'?(b.id==='launchDeck'?'j35':'f35'):chosen
     context='deck'
   }else if(b.id==='bridge')id='carrier'
   else if(b.id==='fromField'||b.id==='onFinal'||b.id==='terminal'){id=chosen;context=region==='orbit'?b.id==='fromField'?'launch':'recovery/'+id:'runway'}
   else if(b.id==='retry'&&d?.relay)id=d.relay.legs[d.relay.index+1]?.id
   if(id)api.hint?.(id,context)
 }
 for(const type of ['pointerover','focusin','pointerdown'])document.addEventListener(type,intent,{passive:true})
 $('chart').onclick=e=>{const b=e.target.closest('button');if(b)area(b.dataset.region)};
 $('departures').onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   part=+b.dataset.port
   for(const el of $('departures').children)on(el,el===b)
   pick(chosen)
 };
 $('options').onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.craft)};
 $('closeAtlas').onclick=$('closeMapMobile').onclick=close;
 $('tour').onclick=$('openRoute').onclick=open;
 $('worldLaunch').onclick=()=>{gesture();openWorld?.choose(chosen,part)}
 $('depart').onclick=()=>start(false);$('race').onclick=()=>start(true);
 $('relay').onclick=()=>start(true,relay(chosen,part,saved));
 $('retry').onclick=()=>{
   const t=d.relay;
   if(t){
     const next=t.index+1<t.legs.length;
     return start(true,{legs:t.legs,index:next?t.index+1:0,hit:next?t.hit+d.challenge.hit:0,seconds:next?t.seconds+d.challenge.seconds:0});
   }
   chosen=d.id;part=sectorOf(d,0);start(true);
 };
 function gearbox(hold){
   if(!d||visible()||d.challenge?.done||missionState(d)||d.runway||d.deck||d.returnFlight||d.airReturn)return;
   if(d.crew)return toast('请先接管飞机，再手动操作飞控',1000)
   gesture();unpause();const air=isAir(d.region);
   if(hold)toggleHold(d,air);else changeDrive(d,air);
   toast(air?(d.trim===1?'标准推力':d.trim>1?'高速推力':'低速推力'):hold?(d.hold?'定速巡航  '+Math.round(d.speedHold*3.6)+' km/h':'手动油门'):d.desiredReverse?'倒车 · ↑ 给油':'前进 · ↑ 给油',1200);
   hud();
 }
 $('selectGear').onclick=e=>{gearbox(false);e.currentTarget.blur()};
 $('holdSpeed').onclick=e=>{gearbox(true);e.currentTarget.blur()};
 $('raceButton').onclick=()=>{gesture();race()};
 $('keepGoing').onclick=explore;
 return {
   openCivil,
   flightKey:airPanel.key,flightCommand:airPanel.issue,
   get inRecovery(){return inRecovery()},skipFilm,
   get flying(){return !!missionState(d)&&!visible()},spaceControl,
   get state(){return d},get active(){return !!d||visible()},get browsing(){return visible()},
   openCraft(id){open(id)},
   previewReturn(id){
     if(!Object.hasOwn(fleet,id)||fleet[id].region!=='orbit'||visible())return
     open(id);terminal(true)
   },
   installWorld(controller){openWorld=controller},
   travelFromIsland(id,resume,sector=0,original=false){
     chosen=id;region=fleet[id].region;part=sector;saved[region]=id
     const next=resume||departure(id,part)
     if(!resume){
       if(!original&&canLaunch(id))prepare(next,'launch',fleet[id].cruise)
       else if(region==='orbit')startOrbit(next)
       else freeRoute(next,part)
       next.tripKey=id+(original?'/'+part:'')
     }
     next.fromIsland=true
     start(false,null,'island',next)
   },
   hintRide(id){api.hint?.(id,canLaunch(id)?'launch':undefined)},
   roam(state){
     hide();cache=null;chosen=state.id;d=state;history=[];part=0;lastSite=''
     launch(true);sync()
   },
   worldKey(k,...args){return d?.world&&openWorld.key(k,...args)},
   rescue(){openWorld?.rescue()},
   startJob(){if(d?.world){chosen=d.id;part=0}start(false)},open,close,sync,race,frame,orbit,gearbox,mission,flightRate,deckControl,navalKey,setDepth,lamp,sonar,
   leave(){hide();d=null;history=[];sync()},
   tick(dt){
     if(!d)return;
     if(visible()){d.t+=dt;d.dt=dt;if(!d.manual){d.az+=.19*dt;d.target[0]+=.19*dt}}
     const active=!!(d.runway||d.launch),wasReturning=!!d.airReturn,priorMode=missionState(d)?.mode;
     if(d.world)openWorld.tick(d,dt,drive,paused())
     if(!visible()&&!paused())followVehicle(d,dt,drive.freeLook)
     pilot(d,dt,drive,paused()||visible()||!!d.world,pass);
     if(inRecovery()){d.watch=false;api.outside()}
     if(priorMode==='return'&&d.orbital){sync();toast('已飞离再入界面 · 重新规划离轨',2000)}
     if(wasReturning&&!d.airReturn){sync();if(!d.runway)toast(d.world?.ground?'已在机场停稳':'已交还操纵',1400)}
     if(active&&!d.runway&&!d.launch&&!d.returnFlight){d.wide=d.region==='alps';lastSite='';sync();toast(d.region==='alps'?'起飞完成 · O 进近降落':'已进入轨道 · 自由驾驶',1900)}
     hud();
   },
   live(){return visible()||d&&Math.abs(d.az-d.target[0])+Math.abs(d.el-d.target[1])+Math.abs(d.zoom-d.target[2])+Math.abs(d.approach-Number(d.watch))>.0005},
   setView(i){if(d)setView(i??d.view+1)},
   gaze(){if(!d)return;skipAirFilm(d);if(d.site)setView(0);d.watch=!d.watch;d.faceAngle=d.faceLift=0;d.faceScale=1;d.notice=d.t;sync()},
   horn(){if(!d||d.challenge?.done)return;unpause();d.horn=d.t;engine()?.horn(d.id)},
   skill(){
     if(!d||d.challenge?.done)return;
     unpause();
     if(d.id==='sub'&&!d.challenge){
       if(d.depth<.5&&d.targetDepth<.5)setDepth(32);
       return sonar();
     }
     if(d.deck)return deckControl();
     if(d.airReturn){toast(airReturnCommand(d),1250);sync();return}
     if(missionState(d))return spaceControl('action')
     if(d.runway){
       const note=command(d);if(note)toast(note,1160);
       hud();return;
     }
     if(d.id==='airliner'&&d.foil&&!d.challenge&&!d.job)return airPanel.issue('gear')
     if(d.action>.01)return;
     d.trigger=d.t;d.pulse=0;d.action=1;engine()?.act(d.id);toast(fleet[d.id].skill,760);
   },
   review(){
     const a=history.slice(),start=a.length-1;
     return {limit:start,start,peak:-1,label:i=>i===start?'当前':(a[i].t-a[start].t).toFixed(2)+'s',
       get(i,ratio){
         const p=a[i],frame=travelFrame(p,ratio,{...p.weather},craft(p.id,p.unit||p.aircraft))
         if(p.world?.foot)openWorld.camera(frame)
         return frame
       }};
   },
   keys(k){
     if(civil.active)return civil.keys(k)
     if(k==='Escape'||k==='KeyV'){close();return}
     if(k==='KeyU')return navalKey();
     if(k==='Enter'){start(false);return}
     if(k==='KeyI'||k==='KeyO'){mission(k==='KeyO');return}
     if(k==='KeyR'&&d){start(true);return}
     if(k==='KeyY'&&d){$('relay').click();return}
     if(k==='ArrowRight'||k==='ArrowLeft'){
       const list=group(region);pick(list[(list.findIndex(c=>c[0]===chosen)+(k==='ArrowRight'?1:-1)+list.length)%list.length][0]);
     }
   }
 };
}
