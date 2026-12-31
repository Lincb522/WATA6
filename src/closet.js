import {readProfile} from './playerProfile.js'
import * as T from 'three'
import {createFrog} from './frog.js'
import {viewport} from './viewport.js'
import {handheld} from './handheld.js'
import {retirePreview} from './panelRelease.js'

const categories={top:'上装',bottom:'下装',hat:'帽子',accessory:'配饰'}
const choices={
 top:{classic:['黑皮马甲','粉色短夹克'],palm:'海岛花衫',court:'球场背心',zip:'运动外套',stripe:'条纹短袖',hood:'连帽卫衣',bare:'不穿上装'},
 bottom:{denim:'牛仔短裤',cargo:'工装裤',sport:'训练短裤',beach:'沙滩裤',bare:'不穿下装'},
 hat:{none:'不戴帽子',cap:'棒球帽',beanie:'毛线帽',sun:'宽檐帽',bandana:'头巾',bucket:'渔夫帽'},
 accessory:{signature:['金项链','粉框太阳镜'],none:'不戴配饰',shades:'墨镜',phones:'耳机',neck:'颈巾',hoops:'金耳环'}
}
const paints={
 top:['#352a43','#34cabc','#e65c42','#30579f','#dde1f1','#8348b7','#ffc945'],
 bottom:['#445783','#a09158','#242434','#ff8856','#ffc945'],
 hat:['','#f7555e','#38bbb1','#fbbe70','#8d439a','#85b7e3'],
 accessory:['#f8cc70','','#221f2a','#5264b3','#dd4455','#ffd082']
}
const defaults=()=>({top:'classic',bottom:'denim',hat:'none',accessory:'signature'})
const $=id=>document.getElementById(id)
const key='wata6.clothes.v1'
function load(){
 let input
 try{input=JSON.parse(readProfile(key))}catch{}
 return [false,true].map((_,i)=>{
   const outfit=defaults()
   for(const k in categories){
     const id=input?.[i]?.[k]
     if(typeof id==='string'&&Object.hasOwn(choices[k],id))outfit[k]=id
   }
   return outfit
 })
}
// Keep a single preview context, allocated only on the first visit. No game
// or photo camera is moved. Both use the same mesh, materials and animations.
function fittingRoom(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 const ratio=Math.min(devicePixelRatio||1,2)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,18)
 const spin=new T.Group();scene.add(spin)
 const model=createFrog(spin)
 const light=(c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l)}
 scene.add(new T.HemisphereLight(0xfffaff,0x83547d,1.08))
 light(0xffecc4,2.3,4,6,3);light(0x77edff,2.25,-2,2,-4);light(0xff709d,1.95,-5,2,3)
 let angle=.29,from=0,px=0,held=false,hello=-10,id,prevWidth,prevHeight
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);px=viewport.x(e);from=angle;held=true}
 canvas.onpointermove=e=>{if(held)angle=from+(viewport.x(e)-px)*.016}
 canvas.onlostpointercapture=()=>held=false
 $('turnFrog').onclick=()=>angle+=Math.PI*.5
 $('poseFrog').onclick=()=>{angle=.04;hello=performance.now()*.001}
 function draw(warming=false){
   const width=warming?192:canvas.clientWidth,height=warming?240:canvas.clientHeight,t=performance.now()*.001
   if(!width||!height)return
   const scale=handheld&&warming?.5:ratio
   if(prevWidth!==width||prevHeight!==height||renderer.getPixelRatio()!==scale){
     prevWidth=width;prevHeight=height
     renderer.setDrawingBufferSize(width,height,scale)
     camera.aspect=width/height;camera.position.set(Math.max(4.1,2.9/camera.aspect),1.32,0)
     camera.lookAt(0,.95,0);camera.updateProjectionMatrix()
   }
   spin.rotation.y=angle
   model(t,0,0,0,0,0,-1,{wet:0},{cam:[4,1,0],hello:(t-hello)*.72,course:{world:{foot:true,weapon:-1,pace:0}}})
   renderer.render(scene,camera)
   if(warming){
     const gl=renderer.getContext()
     if(gl.isContextLost())throw Error('Lost closet context')
     gl.finish()
   }else id=requestAnimationFrame(()=>draw())
 }
 function stop(){
   cancelAnimationFrame(id)
   if(handheld){renderer.setDrawingBufferSize(1,1,1);prevWidth=prevHeight=0}
 }
 function dispose(){
   stop()
   $('turnFrog').onclick=$('poseFrog').onclick=null
   canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null
   retirePreview(renderer,scene)
   canvas.replaceWith(canvas.cloneNode(false))
 }
 return {dispose,prepare(){draw(true)},apply(female,suit){model.setFemale(female);model.setOutfit(suit,female)},start(){angle=.29;cancelAnimationFrame(id);draw()},stop}
}
export function closet({scene,actor,cast,enter,leave}){
 const dlg=$('closet'),items=$('garments'),tabs=$('garmentTabs')
 let saved=load(),draft,index,category='top',preview
 let started=false
 for(const i of [0,1])scene.setOutfit(saved[i],!!i)
 const button=(key,title)=>'<button type="button" data-id="'+key+'">'+title+'</button>'
 tabs.innerHTML=Object.entries(categories).map(([k,name])=>button(k,name)).join('')
 const label=(name)=>typeof name==='string'?name:name[index]
 function dress(list=false){
   for(const b of $('models').children)b.setAttribute('aria-pressed',+b.dataset.frog===index)
   for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.id===category)
   if(list){
     items.innerHTML=Object.entries(choices[category]).map(([k,title],i)=>{
       const paint=category==='top'&&!i&&index?'#e73b80':paints[category][i]
       return button(k,'<i style="--dye:'+(paint||'transparent')+'"></i>'+label(title))
     }).join('')
     items.scrollTop=0
   }
   for(const b of items.children)b.setAttribute('aria-pressed',b.dataset.id===draft[index][category])
   preview?.apply(!!index,draft[index])
 }
 $('models').onclick=e=>{const b=e.target.closest('[data-frog]');if(b){index=+b.dataset.frog;dress(true)}}
 tabs.onclick=e=>{const b=e.target.closest('[data-id]');if(b){category=b.dataset.id;dress(true)}}
 items.onclick=e=>{const b=e.target.closest('[data-id]');if(b){draft[index][category]=b.dataset.id;dress()}}
 $('shuffleLook').onclick=()=>{
   for(const k in categories){
     const ids=Object.keys(choices[k]).filter(v=>v!=='bare'&&v!==draft[index][k])
     draft[index][k]=ids[Math.floor(Math.random()*ids.length)]
   }
   dress()
 }
 $('resetLook').onclick=()=>{draft[index]=defaults();dress()}
 $('wearLook').onclick=()=>{
   saved=draft
   for(const i of [0,1])scene.setOutfit(saved[i],!!i)
   try{localStorage.setItem(key,JSON.stringify(saved))}catch{}
   cast(!!index,true,true)
   dlg.close()
 }
 $('closeCloset').onclick=()=>dlg.close()
 function release(){
   if(!handheld||dlg.open||!preview)return
   preview.dispose();preview=null;started=false
 }
 dlg.onclose=()=>{preview?.stop();release();leave()}
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
 function open(){
   if(dlg.open)return
   index=+(actor()==='rose');draft=saved.map(o=>({...o}))
   enter();dlg.showModal()
   if(!started){
     started=true
     try{preview=fittingRoom($('fitting'))}catch(err){
       $('fittingNotice').textContent='预览不可用，仍可选择服装'
       console.warn('Wardrobe preview unavailable',err)
     }
   }
   dress(true);preview?.start()
 }
 open.warm=({female,outfit})=>{
   preview??=fittingRoom($('fitting'));started=true
   preview.apply(female,outfit);preview.prepare()
 }
 open.warm.release=release
 $('wardrobe').onclick=open
 return open
}
