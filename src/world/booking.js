import {createCustody} from './custody.js'
import {price} from './phone.js'
import * as T from 'three'

export function booking(api,restart){
 const root=document.createElement('section')
 root.id='wtBooking';root.hidden=true
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','海湾警局')
 root.innerHTML='<button type="button" id="wtSkip">跳过动画 <kbd>Esc</kbd></button>'+
   '<article id="wtBill" hidden><small>海湾警局　/　受理大厅</small><h1>已被逮捕</h1><div id="wtStars"></div>'+
   '<div>罚款<b id="wtFine"></b></div><div>剩余余额<b id="wtLeft"></b></div>'+
   '<p>从海岸公路重新出发。未完成的订单与委托结束，余额、装备、收藏和探索进度保留。</p>'+
   '<button id="wtRestart">重新开始　↗</button></article>'
 document.body.append(root)
 const bill=root.querySelector('article'),skip=root.querySelector('#wtSkip'),again=root.querySelector('#wtRestart')
 let scene,running=false
 function settle(){
   if(!running)return
   skip.hidden=true;bill.hidden=false
   again.focus({preventScroll:true})
 }
 function end(){
   if(!running||bill.hidden)return
   running=false;scene?.close();root.hidden=true;document.body.classList.remove('inCustody')
   for(const el of document.querySelectorAll('#screen,.hud'))el.inert=false
   api.clear();restart()
 }
 function pass(){if(!bill.hidden)return;scene?.skip();settle()}
 skip.onclick=pass;again.onclick=end
 return {get active(){return running},
   warm(p){scene??=createCustody(root);scene.warm(p)},
   releasePreview(){if(!running)scene?.idle()},
   key(k){if(k==='Escape')pass();if(k==='Enter'||k==='Space')bill.hidden?pass():end()},
   start(data,restore){
     if(running)return
     running=true;api.dismiss();api.clear();api.pause(true);api.hush();api.outside()
     for(const el of document.querySelectorAll('#screen,.hud'))el.inert=true
     document.body.classList.add('inCustody')
     root.hidden=false;bill.hidden=true;skip.hidden=false
     root.querySelector('#wtStars').textContent='★'.repeat(data.stars)
     root.querySelector('#wtFine').textContent=(data.fee?'−':'')+price(data.fee)
     root.querySelector('#wtLeft').textContent=price(data.balance)
     try{
       scene??=createCustody(root)
       scene.start({...data,sound:api.sound,onDone:settle})
       if(restore)pass()
       else skip.focus({preventScroll:true})
     }catch(error){console.warn('警局场景加载失败',error);settle()}
   }
 }
}

// Shared projected light for the owned car accessory. A radial falloff
// avoids one real-time shadow/light permutation per vehicle.
export function makeUnderglow(root){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),glow=ctx.createRadialGradient(64,64,2,64,64,62)
 glow.addColorStop(0,'#f944ff');glow.addColorStop(.48,'#e531ffbd');glow.addColorStop(.76,'#7126ff54');glow.addColorStop(1,'#371aff00')
 ctx.fillStyle=glow;ctx.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const glowMesh=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
   map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2
 }))
 glowMesh.name='Underglow';glowMesh.renderOrder=2;root.add(glowMesh)
 return (d,on,size)=>{
   const v=d.world.park||d.world
   glowMesh.visible=!!on&&d.region==='mesa'&&Number.isFinite(v.floor)
   if(!glowMesh.visible)return
   glowMesh.rotation.set(0,-v.a,v.grade||0,'YXZ')
   glowMesh.position.set(v.x,v.y+.018,v.z)
   glowMesh.scale.set(size[0]*1.65,1,Math.max(2.5,size[2]*2.26))
 }
}
