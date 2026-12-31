// A private theatre. The street, its police AI, the player rig and the
// wardrobe in the active game never advance when this timeline is running.
import * as T from 'three'
import {V,mix,smooth,cos,sin} from '../model.js'
import {custodySets} from './custodySets.js'
import {custodyCast} from './custodyCast.js'
import {custodyAudio} from './custodyAudio.js'
import {handheld} from '../handheld.js'
import {retirePreview} from '../panelRelease.js'
const PI=Math.PI
export const custodyDuration=15.6
const captions=[
 [.24,2.33,'海湾警局','请停下，举起双手。'],
 [2.65,4.37,'海湾警局','双手放在身前。'],
 [4.75,6.65,'车载电台','六号巡逻车，正在返回分局。'],
 [7.15,9.89,'押送警员','往前走，到里面登记。'],
 [10.29,12.49,'登记台','身份已核实，准备拍照。'],
 [12.87,14.43,'登记台','看镜头。']
]
export function createCustody(host){
 const film=document.createElement('div');film.className='custodyFilm';film.hidden=true
 film.innerHTML='<div class="custodyShade"></div><div class="custodyFlash"></div><div class="custodySubtitle"><b></b><span></span></div>'
 const sub=film.querySelector('.custodySubtitle'),flash=film.querySelector('.custodyFlash')
 host.append(film)
 let renderer,camera,scene,key,sky,rim,sets,cast,releaseTimer
 let warming=false,width=0,height=0,startTime=0,elapsed=0,request=0,done,pausedAt=0
 const aim=V(),clock=()=>performance.now(),audio=custodyAudio()
 function setup(){
   if(renderer)return
   renderer=new T.WebGLRenderer({antialias:!handheld,alpha:false,powerPreference:handheld?'low-power':'high-performance'})
   renderer.domElement.setAttribute('aria-hidden','true')
   film.prepend(renderer.domElement)
   renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1
   renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
   scene=new T.Scene();scene.background=new T.Color(0x2a3356)
   scene.fog=new T.FogExp2(0x805681,.013)
   camera=new T.PerspectiveCamera(42,16/9,.053,200)
   sky=new T.HemisphereLight(0xdcefff,0xb59198,1.59)
   key=new T.DirectionalLight(0xffd8a8,2.18)
   key.castShadow=true
   key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.016;key.shadow.bias=-.00028
   Object.assign(key.shadow.camera,{near:.1,far:28,left:-4,right:4,top:4,bottom:-4})
   key.shadow.camera.updateProjectionMatrix()
   rim=new T.DirectionalLight(0x68dafa,2.56);rim.position.set(3,2,-3)
   scene.add(sky,key,key.target,rim)
   sets=custodySets(scene)
   cast=custodyCast(scene,sets.map)
 }
 function size(){
   const w=warming?384:Math.max(1,film.clientWidth||window.innerWidth),h=warming?216:Math.max(1,film.clientHeight||window.innerHeight)
   if(w===width&&h===height)return
   width=w;height=h
   const scale=handheld&&warming?.5:Math.min(devicePixelRatio||1,1.75,(handheld?1536:2048)/Math.max(w,h))
   const shadow=handheld?(warming?384:768):1024
   if(key.shadow.mapSize.x!==shadow){
     key.shadow.map?.dispose();key.shadow.map=null
     key.shadow.mapSize.set(shadow,shadow)
   }
   renderer.setSize(Math.floor(w*scale),Math.floor(h*scale),false)
   camera.aspect=w/h
 }
 function frame(t){
   size()
   const ratio=width/height,vertical=ratio<.87
   const shot=t<2.44?0:t<4.51?1:t<6.95?2:t<10.09?3:t<12.71?4:5
   film.dataset.shot=['stop','cuffs','transport','escort','booking','record'][shot]
   cast.begin();camera.clearViewOffset()
   const indoor=shot>3
   sky.intensity=indoor?1.79:1.23
   sky.color.setHex(indoor?0xe6f7ff:0xe7d1ff)
   key.color.setHex(indoor?0xffedd0:0xffc196)
   key.intensity=indoor?2.53:2.44
   rim.color.setHex(indoor?0x91ddff:0x69dbff)
   rim.intensity=indoor?1.49:2.26
   scene.fog.density=indoor?0:.0095
   key.target.position.set(0,1,0)
   function view(eye,target,lens,wide=1.25){
     aim.set(...target);camera.position.set(...eye)
     const factor=Math.max(1,Math.pow(wide/ratio,.76))
     camera.position.sub(aim).multiplyScalar(factor).add(aim)
     camera.fov=lens;camera.lookAt(aim)
   }
   if(shot<2){
     sets.show(0,t)
     cast.patrol(t,.23,-2.06,-.08)
     const lift=smooth(.39,1.52,t)*(1-smooth(2.47,3.27,t)),cuffs=smooth(2.67,3.61,t)
     cast.actor(t,-.08,.29,PI*.5,{hands:lift,bind:cuffs,look:-.21+.31*sin(t*1.56),nod:-.133*smooth(2.09,3.72,t)})
     const k=smooth(.64,3.45,t),reach=smooth(2.66,3.49,t)
     const x=mix(2.49,.77,k),z=mix(1.13,.63,k)
     cast.cop(0,t,x,z,PI+.055,1.27*sin(PI*k),.44+k*1.76,{left:V(.08,.91,.78),blend:reach,nod:-.23*reach})
     cast.cop(1,t,-1.46,-.16,.23,0,0,{look:-.26,right:V(-.87,1.34,.29),blend:.52})
     if(!shot)view([2.43-t*.49,1.39+.075*sin(t),5.83-t*.74],[0,1.22,0],40,1.04)
     else view([-.84+.38*(t-2.44),1.36,3.04],[.219,mix(1.36,1.13,cuffs),.5],35,.94)
   }else if(shot===2){
     const u=(t-4.51)/2.44,x=u*24.7
     sets.show(0,t);cast.patrol(t,x,0,0,x/.37)
     key.target.position.x=x
     view([x+4.87-u*5.94,.71+u*.85,4.52+1.54*u],[x,.83,0],37,1.56)
   }else if(shot===3){
     const u=(t-6.95)/3.14,z=3.94-7.47*u
     sets.show(1,t,smooth(.37,.77,u))
     cast.patrol(t,-3.71,2.73,-.28)
     cast.actor(t,0,z,-PI*.5,{walk:2.38,phase:u*30.18,look:.087*sin(u*8)})
     for(const s of [-1,1])cast.cop(s<0?0:1,t,1.025*s,z+.21,-PI*.5,2.38,u*5.96+s*.21,
       s>0?{left:V(.46,1.155,z-.08),blend:.96}:{look:.27})
     view([2.03-u*1.98,1.27+u*.5,10.6-u*8.39],[0,2.47-.73*u,-1.54-1.79*u],39,1.11)
   }else if(shot===4){
     const u=(t-10.09)/2.62,y=.22*(1-smooth(.48,.62,u))+.087*smooth(.68,.78,u)
     sets.show(2,t,y)
     cast.actor(t,-.72,.897,-1.27,{look:.19,nod:-.12+.067*sin(u*7)})
     cast.cop(1,t,-1.87,.98,-1.22,0,.15,{look:-.15})
     cast.cop(2,t,.049,-.883,PI*.46,0,0,{left:V(.16,1.28+y,-.27),right:V(-.244,1.151,-.347),nod:-.2+.14*smooth(.66,.97,u)})
     view([3.17-.58*u,1.79+.26*u,1.95+.63*u],[-.36,1.33,.023],38,1.15)
   }else{
     const u=smooth(14.25,custodyDuration,t)
     sets.show(3,t)
     cast.actor(t,0,0,PI*.5,{photo:1,look:.26*(1-smooth(12.84,13.83,t)),nod:-.08+.079*smooth(12.89,13.77,t)})
     view([.42*(1-u),1.4,3.18+u*(vertical?3.66:1.084)],[0,1.276,0],37,.58)
     const left=vertical?0:.184*u,top=vertical?.204*u:0
     camera.setViewOffset(width,height,width*left,height*top,width,height)
   }
   key.position.copy(key.target.position).add(V(-3.66,4.561,3.91))
   cast.end();camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   const line=captions.find(([a,b])=>t>=a&&t<b)
   sub.hidden=!line
   if(line&&line[3]!==sub.lastChild.textContent){sub.firstChild.textContent=line[2];sub.lastChild.textContent=line[3]}
   flash.style.opacity=String(t>=14.38?.93*Math.exp(-9.4*(t-14.38)):0)
 }
 function finish(){
   audio.stop();cancelAnimationFrame(request);request=0
   const cb=done;done=undefined
   if(!film.hidden){
     elapsed=custodyDuration;frame(elapsed);film.classList.add('settled')
     cb?.()
   }
 }
 function step(now){
   if(film.hidden)return
   if(pausedAt||document.hidden){request=requestAnimationFrame(step);return}
   elapsed=Math.max(0,(now-startTime)*.001)
   if(elapsed>=custodyDuration)return finish()
   audio.update(elapsed);frame(elapsed);request=requestAnimationFrame(step)
 }
  function idle(){
   if(!handheld||!film.hidden||!renderer)return
   width=height=0
   key.shadow.dispose()
   sets.release()
   renderer.domElement.remove()
   retirePreview(renderer,scene)
   renderer=camera=scene=key=sky=rim=sets=cast=null
 }
 function close(){
   clearTimeout(releaseTimer)
   const playing=!film.hidden
   audio.stop();cancelAnimationFrame(request);request=0;done=undefined;film.hidden=true;pausedAt=0
   if(playing)idle()
 }
 function start(options={}){
   close();setup();film.hidden=false;film.classList.remove('settled')
   cast.dress(options);elapsed=0;done=options.onDone
   frame(0);audio.start(options.sound);startTime=clock()
   if(document.hidden)pausedAt=startTime
   else audio.update(0)
   request=requestAnimationFrame(step)
 }
 function skip(){if(request&&!film.hidden)finish()}
 const observer=new ResizeObserver(()=>{if(!film.hidden&&renderer)frame(elapsed)})
 observer.observe(film)
 document.addEventListener('visibilitychange',()=>{
   if(!request)return
   if(document.hidden){pausedAt=clock();audio.pause()}
   else if(pausedAt){startTime+=clock()-pausedAt;pausedAt=0}
 })
 function warm({female,t,outfit}){
   if(!film.hidden)return
   clearTimeout(releaseTimer)
   warming=true
   try{
     setup();cast.dress({actor:female?'rose':'jet',outfit,vehicle:'roadster',stars:2})
     frame(t)
     const gl=renderer.getContext()
     if(gl.isContextLost())throw Error('Lost custody context')
     gl.finish()
   }finally{
     warming=false
     if(handheld)releaseTimer=setTimeout(idle,1800)
   }
 }
 return {start,skip,close,warm,idle}
}
