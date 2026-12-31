import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.env.DIR||'/tmp/wata6-city'
const root=process.env.BASE||'http://127.0.0.1:48694/'
const phone=!!process.env.PHONE
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
await mkdir(dir,{recursive:true})
const p=await b.newPage({viewport:phone?{width:844,height:390}:{width:1440,height:840},isMobile:phone,hasTouch:phone})
const errors=[]
p.on('pageerror',e=>{console.log(e.stack.slice(0,640));errors.push(e)})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))})
await p.addInitScript(phone=>{
 if(phone)Object.defineProperty(navigator,'gpu',{value:undefined})
 localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
},phone)
const read=()=>p.evaluate(()=>{const c=document.querySelector('#screen canvas');if(!c)return null; const {survey,location,footprints,geoCity,view}=c.dataset;return{survey,location,footprints,geoCity,view}})
try{
 for(const h of (process.env.CITIES||'beijing,shanghai,chengdu&mode=street&mark=0').split(',')){
   await p.goto(root+'?visit='+h+'&sky=clear',{waitUntil:'domcontentloaded'})
   await p.waitForFunction(id=>{const c=document.querySelector('#screen canvas');return !document.getElementById('loading')&&c?.dataset.geoCity===id&&+c.dataset.footprints>0},h.split('&')[0],{timeout:45500})
   await p.waitForTimeout(1900)
   const old=await read()
   console.log(h,old)
   await p.screenshot({path:dir+'/'+h+'.jpg',quality:92})
   if(process.env.MAP){
     await p.locator('#dockAction').click()
     await p.waitForSelector('#reliefMap[data-layer=street]',{timeout:8000})
     const box=await p.locator('#reliefMap').boundingBox()
     await p.mouse.click(box.x+box.width*.54,box.y+box.height*.53)
     await p.waitForTimeout(550)
     await p.screenshot({path:dir+'/'+h+'-map.jpg',quality:93})
     await p.keyboard.press('Escape')
     await p.waitForSelector('#islandMap',{state:'hidden'})
   }
   if(!h.includes('mode=')){
     await p.keyboard.down('w')
     await p.waitForTimeout(Number(process.env.DRIVE||3000))
     await p.keyboard.up('w')
     if(process.env.MAP){
       console.log('guidance',await p.locator('#dest').textContent(),await p.locator('#navRange').textContent())
       await p.screenshot({path:dir+'/'+h+'-nav.jpg',quality:92})
     }
     const next=await read()
     console.log('moving',next)
     assert.notEqual(next.location,old.location)
   }
   assert.equal(errors.length,0)
 }
 console.log('PASS survey and streets')
}catch(e){console.log(e.message,(await read()));await p.screenshot({path:dir+'/fail.jpg'});process.exitCode=1}finally{await b.close()}
