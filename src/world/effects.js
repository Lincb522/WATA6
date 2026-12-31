import * as T from 'three'
import {stepShadows} from './contactEffects.js'
import {marineSpray} from '../marineSpray.js'
import {ParticleSystem,BatchedRenderer,ConstantValue,IntervalValue,SphereEmitter} from 'three.quarks'
import {stockGL} from '../photographic.js'
import {EffectPass,Effect,BlendFunction,HueSaturationEffect,BrightnessContrastEffect} from 'postprocessing'

// The legacy compositor already tone maps. Apply a small, weather-dependent
// grade in display space, without encoding the signal a second time.
export function grade(renderer,camera){
 if(!renderer.isWebGLRenderer)return
 let pass,target,hue,curve;const stock=new T.Vector2()
 const size=new T.Vector2()
 return (post,ortho,w)=>{
   if(!pass){
     target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
     hue=new HueSaturationEffect({saturation:.09})
     curve=new BrightnessContrastEffect({contrast:.04})
     const film=new Effect('PelicanNegative',stockGL,{blendFunction:BlendFunction.NORMAL,uniforms:new Map([['stock',new T.Uniform(stock)]])})
     pass=new EffectPass(camera,hue,curve,film)
     pass.initialize(renderer,false,T.UnsignedByteType)
     pass.renderToScreen=true;pass.fullscreenMaterial.encodeOutput=false
   }
   renderer.getDrawingBufferSize(size)
   if(target.width!==size.x||target.height!==size.y){
     target.setSize(size.x,size.y);pass.setSize(size.x,size.y)
   }
   stock.set(w.graphics.stock,Math.max(w.rain,w.night))
   hue.saturation=(.013-w.rain*.032-w.night*.034)*stock.x
   curve.contrast=(.012-.007*w.fog)*stock.x
   renderer.setRenderTarget(target);renderer.render(post,ortho)
   pass.render(renderer,target,null,0,false)
 }
}
// Quarks simulates particles in world space. Draw its live buffer with
// instanced billboards so the same plume works on WebGL2 and WebGPU.
export function trails(root){
 const waterFX=marineSpray(root)
 const batch=new BatchedRenderer(),rate=new ConstantValue(0)
 const ps=new ParticleSystem({
   shape:new SphereEmitter({radius:.145}),duration:10,worldSpace:true,
   startSpeed:new IntervalValue(.45,2.25),startLife:new IntervalValue(.43,1.18),
   startSize:new IntervalValue(.3,1.35),emissionOverTime:rate,
   material:new T.MeshBasicMaterial({transparent:true,depthWrite:false})
 })
 root.add(ps.emitter);batch.addSystem(ps)
 const c=document.createElement('canvas');c.width=c.height=64
 const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'#ffffffff');grad.addColorStop(.45,'#ffffff70');grad.addColorStop(1,'#ffffff00')
 g.fillStyle=grad;g.fillRect(0,0,64,64)
 const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.36})
 const cloud=new T.InstancedMesh(new T.PlaneGeometry(),m,190),obj=new T.Object3D()
 cloud.frustumCulled=false;cloud.renderOrder=9;cloud.count=0;root.add(cloud)
 let last=-1,id
 return (course,camera,hero,weather)=>{
   const {world:w,speed,t}=course
   waterFX(course,weather.heroSize,hero,camera,weather)
   if(course.region!=='alps'){
     if(id!==course.id)ps.restart()
     cloud.count=0;last=t;id=course.id;return
   }
   if(last===t&&id===course.id)return
   if(id!==course.id||t<last||t-last>1)ps.restart()
   last=t;id=course.id
   rate.value=Math.min(120,speed*6)*course.boost*weather.graphics.particles*.01
   m.color.set(0xe4faff)
   const back=weather.heroSize[0]*.41
   ps.emitter.position.copy(hero.position)
   ps.emitter.position.x-=back*Math.cos(w.a);ps.emitter.position.z-=back*Math.sin(w.a)
   ps.emitter.updateMatrixWorld();batch.update(Math.min(.08,course.dt||0))
   cloud.count=Math.min(190,ps.particleNum)
   for(let i=0;i<cloud.count;i++){
     const p=ps.particles[i],a=p.age/p.life
     obj.position.copy(p.position);obj.position.y+=p.age*.65
     obj.quaternion.copy(camera.quaternion)
     obj.scale.setScalar(p.size.x*(.1+Math.sin(a*Math.PI)))
     obj.updateMatrix();cloud.setMatrixAt(i,obj.matrix)
   }
   cloud.instanceMatrix.needsUpdate=true
 }
}

// Local occlusion under the chassis remains stable when a tyre is too
// narrow to occupy enough depth samples, particularly in 720p profiles.
export function chassisShade(root){
 const c=document.createElement('canvas');c.width=256;c.height=128
 const ctx=c.getContext('2d')
 ctx.translate(128,64);ctx.scale(2,1)
 const k=ctx.createRadialGradient(0,0,0,0,0,62)
 k.addColorStop(0,'#000000ff');k.addColorStop(.43,'#000000ad');k.addColorStop(.78,'#00000028');k.addColorStop(1,'#00000000')
 ctx.fillStyle=k;ctx.fillRect(-64,-64,128,128)
 const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),color:0x060911,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1})
 const shade=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat)
 shade.name='Chassis occlusion';root.add(shade)
 const groundContact=stepShadows(root,shade)
 return (course,w,rig)=>{
   groundContact(course.world,w,rig)
   const state=course.world.park||course.world
   shade.visible=w.graphics.ao>0&&(course.region==='mesa'||course.grounded)&&Math.abs(state.grade)<.105
   if(!shade.visible)return
   const [length,,width]=w.parkSize||w.heroSize
   shade.rotation.set(0,-state.a,state.grade,'YXZ')
   shade.scale.set(length*1.48,1,Math.max(1.45,width*1.73))
   shade.position.set(state.x,course.grounded?state.y-(state.clearance||1)+.046:state.floor+.036,state.z)
   mat.opacity=Math.min(.68,w.graphics.ao*.53)
 }
}
