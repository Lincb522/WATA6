import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {BASE='http://127.0.0.1:48694/',DIR='/tmp/wata-light',GL,PHONE,QUICK,VISIT='harbor',SKY='clear',RES=1120}=process.env
const mobile=!!PHONE
const viewport=mobile?{width:844,height:390}:{width:+RES,height:Math.round(RES*.57)}
await mkdir(DIR,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const page=await b.newPage({viewport,hasTouch:mobile,isMobile:mobile})
const errors=[]
page.on('console',m=>{
 const msg=m.text()
 if(m.type()==='error'||/WebGPU|fail|validation/i.test(msg)){
   if(errors.length<4)console.log(m.type(),msg.slice(0,625))
   if(m.type()==='error')errors.push(msg.slice(0,164))
 }
})
page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack?.slice(0,420))})
const snap=async name=>{
 await page.screenshot({path:DIR+'/'+name+'.jpg',quality:94})
 const d=await page.locator('#screen canvas').evaluate(c=>({...c.dataset}))
 const sky=await page.locator('#weatherGrid [aria-pressed="true"]').getAttribute('data-sky',{timeout:3000})
 console.log(name,d.renderer,d.location,sky,d.hazard||'no event')
 assert.equal(sky,name)
 assert(!d.hazard)
 return d
}
const tap=s=>page.locator(s)[mobile?'tap':'click']({timeout:5500})
try{
 await page.addInitScript(gl=>{
   if(gl)Object.defineProperty(navigator,'gpu',{value:undefined})
   localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
 },!!GL||mobile)
 await page.goto(BASE+'?visit='+VISIT+'&sky='+SKY,{waitUntil:'domcontentloaded'})
 await page.waitForSelector('body.roaming:not(:has(#loading))',{timeout:84000})
 await page.waitForTimeout(1070)
 const d=await snap(SKY)
 assert.equal(d.renderer,GL||mobile?'WebGL 2':'WebGPU')
 if(!QUICK){
   for(const k of ['clearing','shower','sunset','blue'].filter(k=>k!==SKY)){
     await tap('#weather');await tap('[data-sky="'+k+'"]')
     await page.waitForTimeout(2350);await snap(k)
   }
 }
 assert.deepEqual(errors,[])
 console.log('PASS')
} catch(e){await snap('error').catch(()=>{});throw e}finally{await b.close()}
