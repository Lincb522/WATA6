import {airLandingArt} from './airLandingArt.js'
import * as T from 'three'
import {profiles} from './returnSignature.js'
import {entrySheath} from './entrySheath.js'
import {group,sin,cos,smooth,clamp,seedRandom,tau} from './model.js'
const {abs,max,min,sqrt,exp}=Math

// Soft-edged, vertex-coloured shock front. The lip accumulates most of
// the light, with a much longer fading wake on the leeward side.
function shell(parent,hot,offset){
 const n=80,segments=28,points=[],tint=[],tri=[]
 for(let j=0;j<=segments;j++){
   const v=j/segments
   const r=hot?(1-exp(-v*24))**.54*(.77+v*.69):.14+v*.96
   for(let i=0;i<=n;i++){
     const a=tau*i/n,k=points.length/3
     const curl=1+v*(.055*sin(a*8+offset+v*5)+.032*cos(23*a-4*v))
     const lobe=.72+.17*sin(13*a+v*5)+.11*cos(31*a+offset-v*7)
     const fade=hot?(.25+.75*exp(-v*5))*(1-smooth(.13,1,v)):smooth(.02,.25,v)*(1-smooth(.37,1,v))
     points.push(-v,r*cos(a)*curl,r*sin(a)*curl)
     if(hot)tint.push(2.4-1.1*v,.11+.98*exp(-v*9),.014+.25*exp(-v*16),fade*lobe)
     else tint.push(.83,.947,1,fade*lobe)
     if(i<n&&j<segments)tri.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(tri)
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(tint,4))
 geo.computeVertexNormals()
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,blending:hot?T.AdditiveBlending:T.NormalBlending,transparent:true,depthWrite:false,fog:false})
 const g=new T.Mesh(geo,mat)
 g.renderOrder=8;parent.add(g)
 return g
}
function floaters(scene){
 const idle=group(scene),pen=group(idle)
 function barrel(x,h,r,c){
   const o=new T.Mesh(new T.CylinderGeometry(r,r,h,14),new T.MeshStandardMaterial({color:c,metalness:.47,roughness:.29}))
   o.position.y=x;pen.add(o)
 }
 barrel(0,.091,.0049,0xc79b3a);barrel(.044,.011,.0054,0x223249);barrel(-.05,.009,.0042,0x91a3ad);barrel(.033,.003,.005,0xf8edce)
 const ring=new T.Mesh(new T.TorusGeometry(.011,.002,8,32),new T.MeshStandardMaterial({metalness:.51,color:0xe3edf4}))
 idle.add(ring)
 return (d,camera,zero,on)=>{
   idle.visible=!!on&&zero>.007
   if(!idle.visible)return
   const t=d.t
   const drift=sin(t*.55)*.026
   idle.quaternion.copy(camera.quaternion)
   idle.position.set(0,-.68*(1-zero),-.56).applyQuaternion(idle.quaternion).add(camera.position)
   ring.position.set(.245+drift,.105+.03*cos(.81*t),.037)
   ring.rotation.set(t*1.8,.63*t,.62)
   pen.position.set(-.268+drift,.042+.042*sin(.75*t),0)
   pen.rotation.set(.24+.64*sin(t*.44),.46*t,.86*t)
 }
}
export function flightEffects(scene){
 const plasma=group(scene),collar=group(scene),sheath=entrySheath(scene)
 const veil=[shell(collar,false,1),shell(collar,false,2)]
 const shield=[shell(plasma,true,1),shell(plasma,true,3)]
 const sparks=68,tmp=new T.Object3D(),rand=seedRandom(5667)
 const tails=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
   new T.MeshBasicMaterial({fog:false,color:0xff7a20,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),sparks)
 tails.frustumCulled=false;plasma.add(tails)
 const trail=Array.from({length:sparks},()=>[rand()*tau,rand(),rand(),rand()])
 // Reflected ram glow on the window. Use a view-space plane with a clear
 // centre so the flight instruments remain legible even at peak heating.
 const glass=new T.PlaneGeometry(2,2,24,16)
 const c=glass.attributes.position,colors=[]
 for(let i=0;i<c.count;i++){
   const x=c.getX(i),y=c.getY(i),edge=smooth(.16,1.05,x*x+y*y*.84)
   colors.push(1.55,.28+.19*(1-edge),.053,edge*(.79+.21*cos(x*18+y*5)))
 }
 glass.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 const reflection=new T.Mesh(glass,new T.MeshBasicMaterial({vertexColors:true,fog:false,depthTest:false,
   depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
 reflection.renderOrder=992;reflection.frustumCulled=false;scene.add(reflection)
 const objects=floaters(scene),landing=airLandingArt(scene)
 return (d,hero,cam,w)=>{
   landing(d,hero,cam,w)
   const f=d?.launch||d?.returnFlight||d?.orbital||d?.sonic
   const orbit=d?.region==='orbit'&&!d.preview
   const mach=f?.mach
   const shock=mach==null?0:smooth(.865,.996,mach)*(1-smooth(1.012,1.185,mach))
   const heat=f?.thermal||0,t=d?.t||0
   const weightless=f?.zero??(orbit?1:0)
   const seat=w.cockpit,trip=d?.launch||d?.returnFlight
   const capsule=seat&&d?.returnFlight?.type==='chute'
   sheath(capsule?d.returnFlight:null,hero)
   objects(d,cam,weightless,orbit&&seat&&!capsule)
   collar.visible=shock>.008&&!seat
   plasma.visible=heat>.012&&!seat
   const size=w.heroSize
   if(collar.visible){
     collar.quaternion.copy(hero.quaternion);collar.position.copy(hero.position)
     const width=d.launch?.stage===0?(d.id==='shuttle'?6.1:4.25):min(7,size[2]*.66)
     for(let i=0;i<2;i++){
       const o=veil[i],r=width*(1+i*.17+.045*sin(t*23))
       o.scale.set(width*1.98,r,r)
       o.position.x=(d.launch?-1:1.45)-i*.8+.1*sin(14*t)
       o.rotation.x=t*(i?-.45:.37)
       o.material.opacity=shock*(i?.44:.83)*(.91+.09*cos(42*t))
     }
   }
   if(plasma.visible){
     const wing=f.type==='wing',hull=d.id==='rocket'&&f.moduleCut!=null?1.64:size[0]
     const [,,,diameter,wake,flatten]=profiles[d.id]??profiles.shuttle
     const width=max(1.27,(wing?size[2]:hull)*diameter),front=hull*(wing?.46:f.type==='chute'?.56:.45)
     plasma.position.copy(hero.position)
     // The hot stagnation region faces relative wind, not the raised nose.
     plasma.rotation.z=Math.atan2(f.vy,f.vx)
     for(let i=0;i<2;i++){
       const o=shield[i],r=width*(1.06+i*.24)
       o.position.set(front+i*.26,(f.type==='chute'?-.29:-.055)*width,0)
       o.rotation.x=.03*sin(t*16+i)
       o.scale.set(hull*wake*(i?2.43:1.91),r*flatten,r)
       o.material.opacity=heat*(i?.42:.89)*(.94+.06*cos(51*t))
     }
     tails.count=min(sparks,Math.round(sparks*w.graphics.particles*.01))
     tails.material.opacity=heat*.81
     for(let i=0;i<tails.count;i++){
       const [a,offset,vel,k]=trail[i],u=(offset+t*(1.29+vel*.56))%1
       const r=width*(.82+.44*u+k*.235),v=.012+.081*vel
       tmp.position.set(front-hull*(.05+2.85*u*wake),r*cos(a)*flatten-.15*width,r*sin(a))
       tmp.scale.set(hull*(.03+.19*k)*sin(u*Math.PI),v*(1-u),v*(1-u))
       tmp.rotation.set(0,.061*sin(a),-.061*cos(a))
       tmp.updateMatrix();tails.setMatrixAt(i,tmp.matrix)
     }
     tails.instanceMatrix.needsUpdate=true
   }
   reflection.visible=seat&&!capsule&&heat>.013
   if(reflection.visible){
     reflection.position.set(0,0,-.31).applyQuaternion(cam.quaternion).add(cam.position)
     reflection.quaternion.copy(cam.quaternion)
     const scale=.328*Math.tan(cam.fov*Math.PI/360)
     reflection.scale.set(scale*cam.aspect,scale,1)
     reflection.material.opacity=heat*(.48+.037*sin(27*t))
   }
   if((!f&&!orbit)||!w.graphics.shake||d.preview)return
   const impulse=f?.impulse||0
   const pressure=sqrt(clamp((f?.q||0)/33500))
   const force=clamp(((f?.load||1)-1)/2.5)
   const jolt=(impulse*.019+.0074*shock+.0034*pressure+.0028*heat+.0016*force)*w.graphics.shake*(seat?.57:1)
   const float=capsule?0:weightless*w.graphics.shake
   cam.rotateX(jolt*(.57*sin(t*53)+.4*sin(t*71))+.005*sin(1.08*t)*float)
   cam.rotateZ(jolt*.55*cos(t*48)+float*.019*sin(t*.65))
   if(!capsule)cam.fov+=min(1,w.graphics.shake)*((seat?.52:1)*(6.25*shock+force*1.44+heat*3.32+float*1.84+impulse*2.44))
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
}
