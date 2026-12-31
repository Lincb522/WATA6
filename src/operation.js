import {beginJob,stepJob,jobs,scoreKey,retryStage} from './jobs.js'
import {rescue} from './contacts.js'

const $=id=>document.getElementById(id)
const text=(el,s)=>{if(typeof el==='string')el=$(el);if(el.textContent!==s)el.textContent=s}
const pct=n=>Math.max(0,Math.min(100,n*100)).toFixed(2)+'%'
const records=()=>{try{return JSON.parse(localStorage.getItem(scoreKey))||{}}catch{return {}}}
const best=records()
function impactSound({ctx,out},event){
 if(!ctx||!out||event.kind==='rescue'||event.strength<.015)return
 const t=ctx.currentTime,g=ctx.createGain(),scrape=event.kind==='scrape'
 const duration=scrape?.32:.19+event.strength*.32
 const p=.035+.22*Math.sqrt(event.strength),filter=ctx.createBiquadFilter()
 const noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*duration),ctx.sampleRate)
 const wave=noise.getChannelData(0)
 for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1
 const source=ctx.createBufferSource();source.buffer=noise
 const tone=ctx.createOscillator()
 tone.type=scrape?'triangle':'sine'
 tone.frequency.setValueAtTime(['steel','alloy'].includes(event.material)?205:121,t)
 tone.frequency.exponentialRampToValueAtTime(37,t+duration*.64)
 filter.type='lowpass';filter.frequency.setValueAtTime(scrape?2680:['steel','alloy'].includes(event.material)?4200:1470,t)
 filter.frequency.exponentialRampToValueAtTime(158,t+duration)
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(p,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 source.connect(filter).connect(g);tone.connect(g);g.connect(out)
 source.start(t);tone.start(t);tone.stop(t+duration)
}
export function operations(api){
 let j,owner,last,seq,cool=-10,held={},next={},frozen=false
 const panel=$('jobCard'),meter=$('jobMeter'),eligible=d=>!api.movie()&&!d.deck&&!d.runway&&!d.launch&&!d.airReturn&&!d.returnFlight&&!d.challenge&&!(d.id==='bike'&&d.air)
 const act=kind=>{const d=api.state()
   if(kind==='wing')return api.wings()
   if(kind==='bell')return api.bell()
   if(d.id==='bike')api.bell()
   else if(d.id==='sub')api.journey.sonar()
   else api.journey.skill()
 }
 function reset(){held={};next={};if($('jobPower').classList.contains('down')){api.drive.delete('gas');$('jobPower').classList.remove('down')}for(const id of ['opA','opB'])$(id).classList.remove('down')}
 function stop(resume=false){
   if(owner){owner.job=false;delete owner.jobDrive}
   j=owner=null;reset()
   panel.hidden=true;document.body.classList.remove('working')
   if(frozen&&resume)api.pause(false)
   frozen=false
 }
 function paint(){
   if(!j)return
   const live=j.status==='playing',win=j.status==='won',c=j.c,st=j.job.stages[Math.min(j.i,2)]
   text('jobSeries',j.job.title)
   text('jobClock',live?Math.ceil(c.limit-c.t)+' s':j.elapsed.toFixed(1)+' s')
   text('jobSum',j.points+' 分')
   text('jobName',win?'任务完成':live?(j.i+1)+' / 3　'+st.name:'未完成　'+st.name)
   text('jobHint',win?'最佳 '+best[j.id].score+' 分　·　碰撞 '+j.faults+' 次　·　重试 '+j.attempts+' 次':live?c.hint:j.note)
   $('jobTelemetry').hidden=$('jobInputs').hidden=!live
   $('jobNext').hidden=live
   $('jobProgress').style.width=pct(win?1:(j.i+c.progress)/3)
   if(!live){text('jobNext',win?'返回驾驶　↵':'重试本阶段　↵');return}
   $('opA').hidden=!st.a;$('opB').hidden=!st.b
   $('jobPower').hidden=!['alps','orbit'].includes(owner.region)
   $('jobInputs').hidden=!st.a&&!st.b&&$('jobPower').hidden
   text('jobRead',c.read)
   text($('opA').lastElementChild,st.a);text($('opB').lastElementChild,st.b)
   meter.hidden=!c.meter
   if(c.meter){
     const [v,lo,hi,max,mode]=c.meter
     meter.firstChild.style.left=pct(lo/max);meter.firstChild.style.width=pct((hi-lo)/max)
     meter.lastChild.style.left=pct(v/max)
     meter.classList.toggle('over',mode==='hot'&&v>hi)
   }
 }
 function tick(dt){
   const d=api.state()
   if(api.journey.browsing||api.movie())return
   if(d!==last){seq=null;last=d;cool=-10}
   const hit=d.collision
   if(hit&&hit.seq!==seq){
     seq=hit.seq
     if(api.audio()&&d.t>cool&&d.t-hit.t<.25){impactSound(api.audio(),hit);cool=d.t+.12}
   }
   if(!j||owner!==d||!eligible(d)||j.status!=='playing')return
   const i=j.i
   stepJob(j,d,dt,{...held,...next,drive:api.drive,act},api.weather())
   next={}
   if(j.status!=='playing'){
     if(j.status==='won'&&(!best[d.id]||best[d.id].score<j.points)){
       best[d.id]={score:j.points,time:j.elapsed}
       try{localStorage.setItem(scoreKey,JSON.stringify(best))}catch{}
     }
     frozen=true;api.clear();api.pause(true)
   }else if(j.i!==i){
     reset();api.toast('✓　'+j.note,1200)
     stepJob(j,d,0,{drive:api.drive,act},api.weather())
   }
   paint()
 }
 function sync(){
   if(api.journey.browsing)return null
   const d=api.state()
   if(j&&(d!==owner||!eligible(d)))stop()
   $('jobOpen').hidden=!!j||!eligible(d)
   const h=d.collision,damage=Math.round(100*(d.damage||0))
   const flash=h&&d.t-h.t<2.8
   $('impact').hidden=api.movie()||!(flash||damage)||!!(d.runway||d.launch||d.airReturn||d.returnFlight||d.deck)
   if(!$('impact').hidden){
     const label=flash?(h.kind==='rescue'?'已复位':(h.kind==='scrape'?'擦碰 ':'撞击 ')+h.name+' · '+Math.round(h.speed*3.6)+' km/h'):''
     text($('impact').firstChild,label+(damage?(label?'　':'')+'损伤 '+damage+'%':''))
     $('repair').hidden=!damage
   }
   if(j?.status==='playing'&&j.c?.target)return {...j.c.target,art:j.c.stage.art,progress:j.c.progress,id:j.id,region:d.region||'bike'}
   return null
 }
 function start(){
   if(api.state()?.world)api.journey.startJob()
   const d=api.state()
   if(!eligible(d)){api.toast('请在自由驾驶时开始专属任务');return}
   api.gesture();api.clear();api.chase()
   owner=d;j=beginJob(d);document.body.classList.add('working');panel.hidden=false
   tick(0);api.pause(false);api.toast(j.job.brief,2150)
 }
 function repair(){if(api.state()?.world)return api.journey.rescue();api.toast(rescue(api.state()));api.refresh()}
 function resume(){
   if(j.status==='won'){stop(true);return}
   if(j.status==='failed'){
     if(owner.damage>=1)repair()
     delete owner.jobDrive;retryStage(j,owner);reset();frozen=false;tick(0);api.pause(false)
   }
 }
 function input(k,on){
   if(!j||j.status!=='playing'||api.paused())return
   if(on&&!held[k])next[k.toUpperCase()]=true
   held[k]=on;$('op'+k.toUpperCase()).classList.toggle('down',on)
 }
 function key(e){
   const k=e.code
   if(k==='Backspace'){if(!e.repeat)repair();return true}
   if(k==='Digit2'||j&&k==='Escape'){if(!e.repeat)j?stop(true):start();return true}
   if(!j)return false
   if(j.status!=='playing'){if(!e.repeat&&k==='Enter')resume();return true}
   if(k==='KeyF'||k==='KeyY'){if(!e.repeat)input(k==='KeyF'?'a':'b',true);return true}
   return false
 }
 for(const k of ['a','b']){
   const b=$('op'+k.toUpperCase())
   b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);input(k,true)}
   b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>input(k,false)
   b.onclick=e=>{if(e.detail===0){input(k,true);input(k,false)}}
 }
 const power=$('jobPower')
 power.onpointerdown=e=>{
   if(api.paused())return
   e.preventDefault();power.setPointerCapture(e.pointerId);api.drive.add('gas');power.classList.add('down')
 }
 power.onlostpointercapture=power.onpointercancel=power.onpointerup=()=>{api.drive.delete('gas');power.classList.remove('down')}
 $('jobQuit').onclick=()=>{stop(true);api.refresh()}
 $('jobNext').onclick=resume;$('jobOpen').onclick=start;$('repair').onclick=repair
 $('jobLaunch').onclick=()=>{api.journey.startJob();start()}
 return {tick,sync,key,reset,stop,up(k){if(k==='KeyF'||k==='KeyY')input(k==='KeyF'?'a':'b',false)},
   pulse(k){if(j)next[k]=true},
   preview(id){
     text('jobLaunch','专属任务　·　'+jobs[id].title+(best[id]?'　'+best[id].score+' 分':'')+'　›')
     $('jobLaunch').title=jobs[id].brief
   }}
}
