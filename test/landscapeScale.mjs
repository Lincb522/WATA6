// node test/landscapeScale.mjs [URL]   ENGINE=webkit|chrome for one browser.
// The test demands CSS lens precision even when buffer dimensions are unchanged.
// Uses real game shaders and touch events, no test mode in the game itself.
// Browser emulation cannot reproduce iOS safe areas or browser bar animations.
import {chromium,webkit,devices} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const base=process.argv[2]||'http://127.0.0.1:48694/'
const url=new URL('?visit=swim&entry=water&sky=clear',base)
const out=process.env.SHOTS||'/tmp/wata6-mobile'
await mkdir(out,{recursive:true})
const profiles={
 webkit:{device:'iPhone 13',views:[[844,390],[390,844],[667,375],[932,430],[844,320],[844,390],[845,390]]},
 chrome:{device:'Pixel 7',views:[[915,412],[412,915],[800,360],[1024,768],[915,412],[916,412]]}
}
// A perspective matrix has m[11] = -1, m[15] = 0. Measure the most
// frequently submitted lens on the main canvas, excluding orthographic UI.
function track(){
 localStorage.setItem('tailwind.display.11',JSON.stringify({mode:'auto',allScenes:false}))
 const proto=WebGL2RenderingContext.prototype,upload=proto.uniformMatrix4fv
 window.lenses={}
 proto.uniformMatrix4fv=function(location,transpose,m,...rest){
   if(m.length===16&&m[11]===-1&&m[15]===0&&m[0]>0&&m[5]>0&&this.canvas.parentElement?.id==='screen'){
     const k=(m[5]/m[0]).toFixed(6)
     lenses[k]=(lenses[k]||0)+1
   }
   return upload.call(this,location,transpose,m,...rest)
 }
}
function measure(){
 const c=document.querySelector('#screen canvas'),gl=c.getContext('webgl2')
 const pad=document.querySelector('#walkPad')
 const rect=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}
 return {
  inner:[innerWidth,innerHeight],visible:[visualViewport.width,visualViewport.height],dpr:devicePixelRatio,
  sideways:document.documentElement.hasAttribute('data-sideways'),css:[c.clientWidth,c.clientHeight],
  displayed:rect(c),surface:[c.width,c.height],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
  camera:+Object.entries(lenses).sort((a,b)=>b[1]-a[1])[0]?.[0],
  pad:rect(pad),mode:c.dataset.view,quality:c.dataset.autoTier
 }
}
function near(a,b,delta,label){
 assert(Number.isFinite(a)&&Math.abs(a-b)<=delta,label+' '+a+' vs '+b)
}
async function checkTouches(page,sample){
 // Observe the game's actual knob translation after its native pointerdown
 // handler has run and before pointerup resets the knob.
 await page.evaluate(()=>{
  const pad=document.querySelector('#walkPad')
  if(pad.tracked)return
  pad.tracked=true
  pad.addEventListener('pointerdown',e=>{
   const m=new DOMMatrix(pad.querySelector('i').style.transform)
   window.lastStick={type:e.pointerType,xy:[m.e,m.f]}
  })
 })
 const {pad:[x,y,w,h],sideways}=sample
 near(w,h,.3,'circular pad')
 assert(w>=56)
 for(const [dx,dy] of [[0,-.24],[.19,.13]]){
   await page.evaluate(()=>{window.lastStick=null})
   const [u,v]=sideways?[-dy,dx]:[dx,dy]
   await page.touchscreen.tap(x+w*(.5+u),y+h*(.5+v))
   const stick=await page.evaluate(()=>window.lastStick)
   assert.equal(stick?.type,'touch','pad hit')
   near(stick.xy[0],dx*w,1.25,'lateral touch')
   near(stick.xy[1],dy*h,1.25,'vertical touch')
 }
 const button=page.locator('#footView')
 const before=await page.locator('#onFoot').getAttribute('data-view')
 const b=await button.boundingBox()
 await page.touchscreen.tap(b.x+b.width*.5,b.y+b.height*.5)
 await page.waitForFunction(last=>document.querySelector('#onFoot').dataset.view!==last,before,{timeout:5000})
}
async function run(name,{device,views}){
 const wk=name==='webkit'
 const browser=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--enable-gpu']})
 const [width,height]=views[0]
 const page=await browser.newPage({...devices[device],viewport:{width,height},screen:{width,height}})
 const samples=[],errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 try{
   await page.addInitScript(track)
   await page.goto(url.href,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>!document.querySelector('#loading')&&document.querySelector('#screen canvas')?.dataset.posture==='swimming',null,{timeout:120000})
   for(const [i,[width,height]] of views.entries()){
     await page.setViewportSize({width,height})
     // Wait for the game's debounced mobile surface resize and a fresh draw.
     await page.waitForTimeout(520)
     await page.evaluate(()=>{window.lenses={}})
     await page.waitForFunction(()=>Object.keys(lenses).length>0,null,{timeout:8000})
     const r=await page.evaluate(measure),[w,h]=r.css,[bw,bh]=r.buffer
     samples.push(r)
     console.log(name,width+'×'+height,JSON.stringify(r))
     await page.screenshot({path:out+'/'+name+'-'+i+'-'+width+'x'+height+'.jpg',quality:91,scale:'css'})
     assert.equal(r.sideways,height>width)
     assert.deepEqual(r.inner,[width,height])
     assert.deepEqual(r.css,[Math.max(width,height),Math.min(width,height)])
     for(const [j,n] of [0,0,width,height].entries())near(r.displayed[j],n,.3,'canvas bounds')
     assert.deepEqual(r.buffer,r.surface)
     near(bh,bw*h/w,.501,'buffer aspect after pixel rounding')
     near(r.camera,w/h,.000003,'projected aspect')
     await checkTouches(page,r)
   }
   assert.deepEqual(errors,[])
   console.log('PASS',name,device,samples.length,'layouts, two joystick axes and camera switch')
 }finally{
   await writeFile(out+'/'+name+'.json',JSON.stringify({device,samples,errors},null,2))
   await browser.close()
 }
}
for(const name of process.env.ENGINE?[process.env.ENGINE]:Object.keys(profiles))await run(name,profiles[name])
