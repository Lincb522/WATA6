import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {BASE='http://127.0.0.1:48694/',DIR='/tmp/wata-impact',PHONE,CASES='townWave,tornado,earthquake,foot',VISIT='harbor',END}=process.env
await mkdir(DIR,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await b.newPage({isMobile:!!PHONE,hasTouch:!!PHONE,viewport:PHONE?{width:844,height:390}:{width:1400,height:800}})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.stack?.slice(0,520))})
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,325));if(errors.length<5)console.log(errors.at(-1))}})
p.setDefaultTimeout(98000)
const read=()=>p.evaluate(()=>{
 const c=document.querySelector('#screen canvas')?.dataset
 return [Number(c?.hazardPhase),c?.location,c?.posture,JSON.parse(c?.impacts||'{}')]
})
try{
 await p.addInitScript(m=>{
   if(m)Object.defineProperty(navigator,'gpu',{value:undefined})
   localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
   localStorage.setItem('wata6.emergencies.1',JSON.stringify({chain:false,damage:true}))
 },!!PHONE)
 for(const scene of CASES.split(',')){
   const h=scene==='foot'?'tornado':scene==='townWave'?'tsunami':scene
   await p.goto(BASE+'?visit='+VISIT+'&sky=clear&level=5&hazard='+h,{waitUntil:'domcontentloaded'})
   await p.waitForFunction(h=>document.querySelector('#screen canvas')?.dataset.hazard===h,h)
   if(scene==='foot'){
     await p.keyboard.press('q')
     await p.waitForFunction(()=>document.body.classList.contains('walking'))
   }
   const peak={}
   const stages=h==='earthquake'?[.12,.186,.28]:h==='tsunami'?[.158,.186,.218,.251]:[.195,.244,.28,.317,.35,.399]
   for(const phase of stages){
     await p.waitForFunction(k=>Number(document.querySelector('#screen canvas')?.dataset.hazardPhase)>=k,phase)
     const data=await read()
     console.log(scene,JSON.stringify(data))
     for(const [key,value] of Object.entries(data[3]))peak[key]=Math.max(peak[key]||0,value)
     await p.screenshot({path:DIR+'/'+scene+'-'+Math.round(phase*1000)+'.jpg',quality:94})
     assert.deepEqual(errors,[])
   }
   if(scene==='foot')assert(peak.bodyPeak>1.35,'player on foot lifts')
   if(scene==='tornado')assert(peak.carPeak>1.5&&peak.traffic&&peak.people,'vehicle and crowd lift')
   if(h==='tsunami')assert(peak.drift>3&&peak.traffic,'coastal inundation')
   if(h==='earthquake')assert(peak.buildings>0&&peak.bodies>0,'collapsing structures')
   if(END){
     await p.locator('#reportIncident').click()
     await p.locator('#clearIncident').click()
     await p.waitForFunction(()=>!document.querySelector('#screen canvas')?.dataset.hazard)
     await p.waitForTimeout(2300)
     assert.deepEqual(errors,[])
   }
   console.log('PASS',scene,PHONE?'GL touch':'desktop')
 }
} catch(e){console.log(await read());throw e}
finally{await b.close()}
