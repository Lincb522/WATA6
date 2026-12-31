import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const root=process.env.BASE||'http://127.0.0.1:48694/'
const dir=process.env.DIR||'/tmp/wata6-disaster'
const phone=!!process.env.PHONE
const errors=[]
await mkdir(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await b.newPage({viewport:phone?{width:844,height:390}:{width:1440,height:840},isMobile:phone,hasTouch:phone})
p.setDefaultTimeout(38000)
p.on('pageerror',err=>{errors.push(err);console.log(err.stack?.slice(0,360))})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))})
const shot=async name=>{
 const state=await p.evaluate(()=>[document.querySelector('#screen canvas')?.dataset.hazardPhase,document.getElementById('warningLine')?.innerText])
 console.log(name,state)
 await p.screenshot({path:dir+'/'+name+(phone?'-touch':'')+'.jpg',quality:92})
}
const click=s=>p.locator(s)[phone?'tap':'click']()
const phase=(id,f)=>p.waitForFunction(([id,f])=>{
  const c=document.querySelector('#screen canvas')
  return c?.dataset.hazard===id&&Number(c.dataset.hazardPhase)>=f
},[id,f])
const visit=async url=>{
 await p.goto(root+'?visit='+url+'&sky=clear',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>!document.getElementById('loading')&&document.body.classList.contains('roaming'),null,{timeout:72000})
}
try{
 await p.addInitScript(phone=>{
   if(phone)Object.defineProperty(navigator,'gpu',{value:undefined})
   localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
 },phone)
 if(process.env.CASCADE){
   await visit('harbor&hazard=earthquake&level=4')
   await phase('earthquake',.137)
   await p.keyboard.press('F2')
   await p.waitForSelector('#incident[open]')
   const held=await p.getAttribute('#screen canvas','data-hazard-phase')
   await p.waitForTimeout(900)
   assert.equal(await p.getAttribute('#screen canvas','data-hazard-phase'),held)
   await p.keyboard.press('F2')
   await p.waitForFunction(()=>document.querySelector('#screen canvas').dataset.hazard==='tsunami',null,{timeout:92000})
   await phase('tsunami',.146)
   await shot('chain')
 }else if(process.env.CASES){
   for(const id of process.env.CASES.split(',')){
     const water=['tsunami','rogue','surge','hurricane','waterspout'].includes(id)
     await visit((water?'lagoon':'meadow')+'&hazard='+id+'&level=5')
     await phase(id,id==='tsunami'?.158:id==='meteor'?.206:.143)
     await shot(id)
   }
 }else{
   await visit('meadow')
   await click('#weather');await shot('weather')
   await click('#disasterMenu');await p.waitForSelector('#incident[open]')
   const header=await p.locator('#incident header').boundingBox(),tabs=await p.locator('#incidentTabs').boundingBox()
   assert(tabs.y>=header.y+header.height-1,'category tabs overlap the heading')
   await shot('catalog')
   await click('[data-family=all]')
   assert.equal(await p.locator('[data-risk]').count(),285)
   await p.fill('#riskSearch','无匹配内容')
   await click('[data-intensity="2"]')
   assert(await p.isDisabled('#startIncident'))
   await p.fill('#riskSearch','龙卷风')
   await click('[data-risk=tornado]');await click('[data-intensity="4"]')
   await shot('center')
   await click('#startIncident')
   await phase('tornado',.148);await shot('tornado')
   await click('#callRelief')
   await click('#reportIncident')
   await click('[data-family=GH]');await click('[data-risk=earthquake]')
   await click('#startIncident')
   await phase('earthquake',.143);await shot('earthquake')
   await click('#reportIncident');await p.fill('#riskSearch','BI0205')
   await click('[data-risk=BI0205]');await click('#startIncident')
   await phase('BI0205',.073);await click('#callRelief')
   await shot('medical')
   await click('#reportIncident');await click('#clearIncident')
   await p.waitForSelector('#warningLine[hidden]',{state:'attached'})
   assert.equal(await p.getAttribute('#screen canvas','data-hazard'),null)
   await shot('clear')
 }
 assert.deepEqual(errors,[])
 console.log('PASS',phone?'touch':'desktop')
}catch(e){console.log(e.message.slice(-530));await shot('fail').catch(()=>{});process.exitCode=1}
finally{await b.close()}
