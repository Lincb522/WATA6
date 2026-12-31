import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const base=process.env.BASE||'http://127.0.0.1:48694/'
const phone=!!process.env.PHONE
const dir=process.env.DIR||'/tmp/wata6-personal-range'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
const p=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1440,height:860},isMobile:phone,hasTouch:phone})
p.setDefaultTimeout(15000)
const errors=[]
p.on('pageerror',e=>{errors.push(e);console.log(e.stack?.slice(0,600))})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240))})
const tap=s=>p.locator(s)[phone?'tap':'click']()
const state=()=>p.evaluate(()=>[
 {...document.querySelector('#practiceHud')?.dataset},
 document.querySelector('#screen canvas')?.dataset.location,
 document.getElementById('onFoot')?.dataset.weapon,
 document.getElementById('carry')?.innerText,
 document.body.className,
 document.getElementById('bootHeading')?.innerText])
const shot=async id=>{
 console.log(id,...await state())
 await p.screenshot({path:dir+'/'+id+(phone?'-touch':'')+'.jpg',quality:94})
}
const untilHit=()=>p.waitForFunction(()=>Number(document.getElementById('practiceHud').dataset.hits)>0,null,{timeout:4200})
const next=async url=>{
 await p.goto(base+'?visit='+url+'&sky=clear',{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>document.getElementById('enterWata')?.hidden===false||!document.getElementById('loading'),null,{timeout:71000})
 if(await p.isVisible('#enterWata'))await tap('#enterWata')
 await p.waitForSelector('body.roaming:not(:has(#loading))')
}
try{
 await p.addInitScript(phone=>{
   if(phone)Object.defineProperty(navigator,'gpu',{value:undefined})
   localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
 },phone)
 if(process.env.ARSENAL){
   await next('meadow')
   await tap('#dismount')
   await p.waitForSelector('body.walking')
   await p.waitForTimeout(1650)
   const inventory=await p.innerText('#carry')
   for(const [index,model] of ['jian','M82','Bren','longbow','M4'].entries()){
     await tap('#footArmoryOpen')
     await p.waitForSelector('#footArmory[open]')
     await p.fill('#armFind',model)
     await tap('#footArmory [data-key="'+model+'"]')
     await p.waitForTimeout(250)
     if(index===0||model==='Bren')await shot('armory-'+model)
     await tap(index?'#armEquip':'#armPractice')
     await p.waitForSelector('#practiceHud:not([hidden])')
     await p.waitForFunction(key=>document.getElementById('onFoot').dataset.model===key,model)
     await p.waitForTimeout(640)
     await shot('weapon-'+model)
     await tap('#attack')
     await untilHit()
     console.log('hit',model)
   }
   await tap('#trialLeave')
   await p.waitForSelector('#practiceHud[hidden]',{state:'attached'})
   await p.waitForTimeout(360)
   assert.equal(await p.innerText('#carry'),inventory)
   console.log('PASS armory')
 }else{
 await next('practice&weapon='+(phone?'jian':'M4'))
 await p.waitForSelector('#practiceHud:not([hidden])')
 await p.waitForTimeout(1550);await shot('range')
 await tap('#attack')
 await p.waitForTimeout(440);await shot('shot')
 await untilHit()
 await tap('[data-trial="1"]')
 await p.waitForTimeout(530);await shot('moving')
 await tap('[data-trial="2"]')
 await tap('#attack')
 await p.waitForTimeout(640);await shot('challenge')
 await tap('#trialAgain')
 assert.equal((await state())[0].shots,'0')
 await tap('#trialLeave')
 await p.waitForSelector('#practiceHud[hidden]',{state:'attached'})
 await shot('exit')
 if(!phone){
   await p.keyboard.press('q');await p.waitForTimeout(1700)
   await shot('before')
   const prior=await state(),ammo=await p.innerText('#refill')
   await p.keyboard.press('F6')
   await p.waitForSelector('#practiceHud:not([hidden])')
   await p.waitForTimeout(500)
   await p.keyboard.press('j');await untilHit()
   await p.keyboard.press('5')
   await p.waitForTimeout(840);await shot('melee')
   await p.keyboard.press('j');await untilHit()
   await p.keyboard.press('q')
   await p.waitForTimeout(350);await shot('after')
   assert.equal((await state())[2],prior[2])
   assert.equal(await p.innerText('#refill'),ammo)
 }
 }
 assert(!errors.length)
 console.log('PASS',phone?'touch':'desktop')
}catch(e){
 console.error(e.message.slice(-390))
 await shot('failure').catch(()=>{})
 process.exitCode=1
}finally{await browser.close()}
