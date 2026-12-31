import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.BASE||'http://127.0.0.1:48694/'
const dir=process.env.DIR||'/tmp/wata6-launcher'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
async function run(phone){
 const kind=phone?'portrait':'desktop'
 const viewport=phone?{width:390,height:844}:{width:1440,height:840}
 const context=await browser.newContext({viewport,hasTouch:phone,isMobile:phone,reducedMotion:'no-preference'})
 const p=await context.newPage()
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.log(kind,e.stack?.slice(0,510))})
 p.on('console',m=>{if(m.type()==='error')console.log(kind,m.text().slice(0,180))})
 p.setDefaultTimeout(14500)
 const tap=el=>(typeof el==='string'?p.locator(el):el)[phone?'tap':'click']()
 const shot=async id=>{
   await p.screenshot({path:dir+'/'+kind+'-'+id+'.jpg',quality:93,timeout:18000})
 }
 const show=sel=>p.waitForSelector(sel,{state:'visible'})
 const visibleImage=()=>p.waitForFunction(()=>{
   const img=document.querySelector('#reelArt img:last-child')
   return img?.complete&&img.naturalWidth>0&&img.naturalHeight>0
 })
 const check=async (i,key='')=>{
   await p.waitForFunction(i=>+document.querySelector('#artNo').textContent===i+1,i)
   await visibleImage()
   const card=p.locator('#artList button').nth(i)
   assert.equal(await card.getAttribute('aria-pressed'),'true')
   assert.equal(await p.innerText('#coverLabel h1'),await card.getAttribute('data-title'))
   if(key)console.log(kind,key,await p.innerText('#coverLabel h1'))
 }
 const seen=async sel=>{
   const b=await p.locator(sel).boundingBox()
   assert(b&&b.x>=-1&&b.y>=-1&&b.x+b.width<=viewport.width+1&&b.y+b.height<=viewport.height+1,
     sel+' outside '+kind+' '+JSON.stringify(b))
 }
 try{
   await p.addInitScript(phone=>{
     if(phone)Object.defineProperty(navigator,'gpu',{value:undefined})
     localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
   },phone)
   const url=new URL(base)
   for(const [k,v] of Object.entries({gallery:1,notes:1,visit:'meadow',sky:'clear'}))url.searchParams.set(k,v)
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:65000})
   await show('#releaseNotes[open]')
   await show('#loading')
   await seen('#exitNotes')
   const tabs=p.locator('.newsTabs button')
   const n=await tabs.count()
   assert(n>=3)
   assert.equal(await p.locator('.newsText section').count(),n)
   const selection=await p.innerText('#artNo')
   await shot('notes')
   await tap(tabs.nth(1))
   await p.waitForFunction(()=>document.querySelector('.newsText').scrollTop>5)
   await tap(tabs.last())
   await p.waitForFunction(()=>document.querySelector('.newsTabs button:last-child').getAttribute('aria-current')==='true')
   console.log(kind,'chapters',n,'last',await tabs.last().innerText())
   await shot('last')
   await p.waitForSelector('#enterWata:not([hidden])',{state:'attached',timeout:79000})
   assert.equal(await p.innerText('#artNo'),selection)
   await tap('#exitNotes');await show('#enterWata')
   await seen('#enterWata')
   await visibleImage();await shot('cover')
   const cards=p.locator('#artList button')
   const count=await cards.count()
   assert(count>=3)
   await tap('.playArt')
   assert.equal(await p.locator('.playArt').getAttribute('aria-label'),'继续轮播')
   for(let i=0;i<count;i++){
     await tap(cards.nth(i))
     await check(i)
   }
   console.log(kind,'selected all',count,'covers')
   await tap('.playArt')
   await check(0,'autoplay')
   await tap('#bootNotes')
   await show('#releaseNotes[open]')
   await tap('#exitNotes')
   await tap('#enterWata')
   await p.waitForSelector('#loading',{state:'detached',timeout:26000})
   await p.waitForFunction(()=>document.querySelector('#screen canvas')?.dataset.location)
   await shot('play')
   await tap('#brand');await show('#about[open]')
   await shot('about')
   await tap('#aboutNotes');await show('#releaseNotes[open]')
   assert.equal(await p.locator('.newsText').evaluate(e=>e.scrollTop),0)
   await tap('#exitNotes');await show('#about[open]')
   for(let j=0;j<2;j++){
     await tap('#aboutArt')
     await show('#coverGallery[open]')
     await visibleImage()
     await seen('#exitArt')
     await tap(cards.nth(j+1))
     await check(j+1,'reopened')
     if(j===0){await p.waitForTimeout(840);await shot('gallery')}
     await tap('#exitArt')
     await show('#about[open]')
   }
   await tap('#about form button')
   await p.waitForSelector('#about',{state:'hidden'})
   await p.waitForFunction(()=>!document.body.classList.contains('paused'))
   assert.deepEqual(errors,[])
   console.log('PASS launcher',kind)
 }catch(e){
   console.error('FAIL',kind,e.stack?.slice(0,560))
   console.log(await p.evaluate(()=>[document.body.className,document.querySelector('#bootHeading')?.textContent,Array.from(document.querySelectorAll('dialog[open]'),e=>e.id)]).catch(()=>null))
   await shot('failure').catch(()=>{})
   process.exitCode=1
 }finally{await context.close()}
}
try{
 if(!process.env.PHONE)await run(false)
 if(!process.env.DESKTOP)await run(true)
}finally{await browser.close()}
