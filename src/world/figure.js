import * as T from 'three'
import {readAsset} from '../asset.js'
import model from '../../textures/wata-figure.bin'
import {viewport} from '../viewport.js'
import {handheld} from '../handheld.js'
import {retirePreview} from '../panelRelease.js'

// Preserve the exact uploaded STL, down to the base. Weld identical positions
// only, leaving a much smaller normal buffer than a triangle soup.
async function sculpt(){
 const compressed=await readAsset(model)
 const bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const v=new DataView(bytes),count=v.getUint32(80,true)
 if(count*50+84!==bytes.byteLength)throw Error('STL data')
 // Weld with a compact chain of exact matches. Avoid a temporary string
 // of three decimal coordinates for every corner of the original STL.
 const indices=new Uint32Array(count*3),points=new Float32Array(count*9)
 const heads=new Uint32Array(65536),next=new Uint32Array(indices.length)
 let used=0
 for(let i=0;i<count;i++)for(let j=0;j<3;j++){
   const at=96+50*i+12*j
   const x=v.getFloat32(at,true),y=v.getFloat32(at+4,true),z=v.getFloat32(at+8,true)
   const key=(Math.imul(x*1e6,73856093)^Math.imul(y*1e6,19349663)^Math.imul(z*1e6,83492791))&65535
   let entry=heads[key]
   while(entry){
     const offset=3*(entry-1)
     if(points[offset]===x&&points[offset+1]===z&&points[offset+2]===-y)break
     entry=next[entry-1]
   }
   if(!entry){
     points[3*used]=x;points[3*used+1]=z;points[3*used+2]=-y
     next[used]=heads[key];heads[key]=entry=++used
   }
   indices[i*3+j]=entry-1
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(points.slice(0,3*used),3))
 geo.setIndex(new T.BufferAttribute(used<=65535?new Uint16Array(indices):indices,1))
 geo.center();geo.computeVertexNormals()
 return geo
}
let gallery,sculpture,viewers=0
async function exhibition(){
 const geo=handheld?(sculpture??=await sculpt()):await sculpt()
 let renderer,scene
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','原型手办 · 左右拖动旋转')
   renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
   scene=new T.Scene()
   const camera=new T.PerspectiveCamera(31,1,.01,15)
   camera.position.set(0,.28,2.55);camera.lookAt(0,0,0)
   const cast=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xffb936,roughness:.39,metalness:.23}))
   cast.rotation.y=-.54;scene.add(cast)
   scene.add(new T.HemisphereLight(0xfff0e9,0xae658b,1.26))
   for(const [x,y,z,c,k] of [[-3,4,4,0xffedd0,2],[1,4,-3,0xff78c8,3.7],[3,1,1,0x78fafe,1.25]]){
     const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l)
   }
   canvas.dataset.triangles=String(geo.index.count/3)
   return {canvas,renderer,camera,scene,cast}
}
async function display(){
 try{return await (gallery??=exhibition())}catch(err){gallery=null;throw err}
}
export async function warmFigure(){
 const {renderer,camera,scene}=await display()
 renderer.setDrawingBufferSize(192,192,handheld?.5:1);camera.aspect=1;camera.updateProjectionMatrix()
 renderer.render(scene,camera)
 const gl=renderer.getContext()
 if(gl.isContextLost())throw Error('Lost collectible context')
 gl.finish()
 if(handheld&&!renderer.domElement.isConnected){
   gallery=null
   retirePreview(renderer,scene)
 }
}
export function showcase(host){
 let alive=true,raf,active
 viewers++
 async function load(){
   const {canvas,renderer,scene,camera,cast}=await display()
   if(!alive){
     // A quick close can finish before STL decoding. Keep a concurrent reopen alive.
     if(handheld&&!viewers&&!canvas.isConnected&&gallery){
       gallery=null
       retirePreview(renderer,scene)
     }
     return
   }
   active={renderer,scene}
   let px=0,held=false,last=0,w=0,h=0
   canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);held=true;px=viewport.x(e)}
   canvas.onpointermove=e=>{if(held){const x=viewport.x(e);cast.rotation.y+=(x-px)*.024;px=x}}
   canvas.onlostpointercapture=()=>{held=false}
   host.replaceChildren(canvas)
   function draw(now){
     const x=host.clientWidth,y=host.clientHeight
     if(x&&y&&(w!==x||h!==y)){
       w=x;h=y;renderer.setDrawingBufferSize(w,h,Math.min(2,devicePixelRatio))
       camera.aspect=w/h;camera.updateProjectionMatrix()
     }
     if(!held)cast.rotation.y+=Math.min(50,now-last)*.00052
     last=now;renderer.render(scene,camera)
     raf=requestAnimationFrame(draw)
   }
   draw(performance.now())
 }
 load().catch(()=>{if(alive)host.textContent='模型暂时不可用，返回后可重试'})
 return ()=>{
   if(!alive)return
   viewers--;alive=false;cancelAnimationFrame(raf)
   if(handheld&&active?.renderer.domElement.parentNode===host){
     gallery=null
     retirePreview(active.renderer,active.scene)
   }
   host.replaceChildren()
 }
}
