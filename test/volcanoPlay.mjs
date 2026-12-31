import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {BASE='http://127.0.0.1:48694/',DIR='/tmp/volcano',PHONE,REST,FAST,MENU}=process.env
await mkdir(DIR,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await b.newPage({isMobile:!!PHONE,hasTouch:!!PHONE,viewport:PHONE?{width:844,height:390}:{width:1440,height:840}})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,420))})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
p.setDefaultTimeout(130000)
try{
 await p.addInitScript(m=>{
   if(m)Object.defineProperty(navigator,'gpu',{value:undefined})
   localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
   localStorage.setItem('wata6.emergencies.1',JSON.stringify({chain:false,damage:true}))
 },!!PHONE)
 await p.goto(BASE+'?visit='+(MENU?'harbor':'caldera')+'&sky=clear&level=5'+(REST||MENU?'':'&hazard=volcano'),{waitUntil:'domcontentloaded'})
 if(MENU){
   await p.waitForFunction(()=>!document.querySelector('#loading'))
   await p.locator('#fastDisaster').click()
   await p.locator('[data-strength="5"]').click()
   await p.locator('[data-play="volcano"]').click()
 }
 for(const phase of REST?[0]:FAST?[.17,.33]:[.045,.19,.36,.57]){
   await p.waitForFunction(k=>{
     const c=document.querySelector('#screen canvas')?.dataset
     return !document.querySelector('#loading')&&c?.location&&(!k||c.hazard==='volcano'&&Number(c.hazardPhase)>=k)
   },phase)
   if(!phase)await p.waitForTimeout(1000)
   const data=await p.evaluate(()=>{const c=document.querySelector('#screen canvas').dataset;return [c.location,c.hazard,c.hazardPhase]})
   console.log(data,errors.slice(0,2))
   assert(Math.abs(parseFloat(data[0])-1044)<16)
   await p.screenshot({path:DIR+'/vent-'+Math.round(phase*1000)+'.jpg',quality:94})
   assert.deepEqual(errors,[])
 }
 if(!REST){
   await p.locator('#reportIncident').click()
   await p.locator('#clearIncident').click()
   await p.waitForFunction(()=>!document.querySelector('#screen canvas').dataset.hazard)
   await p.waitForTimeout(560)
   await p.screenshot({path:DIR+'/after.jpg',quality:94})
 }
 console.log('PASS',REST?'dormant':'eruption',PHONE?'GL touch':'desktop')
}finally{console.log(errors.slice(0,2));await b.close()}
