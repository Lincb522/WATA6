import * as T from 'three'
import {clamp,smooth,seedRandom} from './model.js'

// Local coordinates in the vehicle model, not in camera space.
const twin=(x,y,z)=>[[x,y,z],[x,y,-z]]
const outlets={
 chopper:[[-.91,.197,.217],[-.91,.295,.245]],vespa:[[-.79,.16,.18]],
 superbike:twin(-.876,.424,.23),sidecar:[[-.9,.237,-.203]],quad:[[-.918,.58,.21]],
 kart:[[-.92,.354,-.28]],formula:[[-1.96,.535,0]],roadster:twin(-2.23,.29,.69),
 buggy:twin(-1.63,.63,.21),muscle:twin(-2.34,.24,.65),rally:[[-2.06,.304,.698]],
 pickup:[[-2.4,.371,.83]],van:[[-2.27,.287,-.715]],vintage:[[-2.135,.298,.57]],
 semi:twin(-.829,3.11,1.122)
}
const {cos,sin,max,min,exp,hypot}=Math
let vapour
function volume(){
 if(vapour)return vapour
 // Six octaves of advected density. Back-lit edges catch more light than
 // the core. Rotate, distort and overlap independent layers in the world.
 const random=seedRandom(791),grid=Float32Array.from({length:65536},()=>random())
 const s=128,rgba=new Uint8Array(4*s*s),at=(x,y)=>grid[(x&255)+(y&255)*256]
 function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),a=smooth(0,1,x-i),b=smooth(0,1,y-j)
   return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
 }
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){
   const u=x/s-.5,v=y/s-.5,r=hypot(u,v)*2
   let n=0,k=.46
   for(let j=0,f=6;j<6;j++,f*=2.04,k*=.58)n+=k*noise(u*f+130,v*f+37)
   const i=4*(y*s+x),l=210+43*clamp(.63-n+.83*r)
   rgba[i]=rgba[i+1]=rgba[i+2]=l
   rgba[i+3]=255*(1-smooth(.1,.99,r))*smooth(.14,.8,n+.05-r*.14)
 }
 vapour=new T.DataTexture(rgba,s,s);vapour.generateMipmaps=true
 vapour.minFilter=T.LinearMipmapLinearFilter;vapour.magFilter=T.LinearFilter;vapour.needsUpdate=true
 return vapour
}
export function roadPlume(scene){
 const capacity=280,random=seedRandom(46174),pool=[],particles=[]
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
 const col=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
 const uv=[],idx=[]
 for(let i=0;i<capacity;i++){
   const n=i*4;uv.push(0,0,1,0,1,1,0,1);idx.push(n,n+1,n+2,n,n+2,n+3)
   pool.push({p:new T.Vector3(),v:new T.Vector3(),tint:new T.Color()})
 }
 const normals=new Float32Array(capacity*12)
 for(let i=2;i<normals.length;i+=3)normals[i]=1
 geo.setAttribute('normal',new T.BufferAttribute(normals,3))
 geo.setAttribute('position',pos);geo.setAttribute('color',col)
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,map:volume(),transparent:true,depthWrite:false}))
 mesh.name='World exhaust, tyre smoke and road spray';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=8;scene.add(mesh)
 const previous=new T.Vector3(),origin=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),axis=new T.Vector3()
 const accum=[0,0,0]
 let last=-1,owner,side=0
 function reset(){
   pool.push(...particles);particles.length=0;accum.fill(0);mesh.visible=false;last=-1
 }
 return (d,size,hero,cam,w)=>{
   if(d?.region!=='mesa'||d.preview||!w.graphics.particles){if(last!==-1)reset();return}
   const {t,id,world}=d,park=world?.park,valet=world?.dispatch
   const speed=park?valet?.speed||0:d.speed,wet=w.wet,off=world?.offroad&&!park
   const yaw=park?-park.a:hero.rotation.y,dir=d.reverse?-1:1,fx=cos(yaw),fz=-sin(yaw)
   if(park)origin.set(park.x,park.y,park.z);else origin.copy(hero.position)
   const warm=world?.warm||d.contactsId===-1,key=id+'-'+!!park+'-'+warm
   if(key!==owner||t<last||t-last>.3||origin.distanceToSquared(previous)>144){
     reset();owner=key;previous.copy(origin)
   }
   const dt=last<0?(warm?.075:.017):min(.115,t-last)
   if(dt>0){
     const airX=.21+.49*(w.wind||0),airZ=.22+.75*(w.wind||0)+.18*sin(t*.82)
     for(let i=particles.length-1;i>=0;i--){
       const q=particles[i],a=q.age+=dt
       if(a>q.life){particles.splice(i,1);pool.push(q);continue}
       const damp=1-exp(-dt*q.drag)
       q.v.x+=(airX+.29*sin(5*a+q.spin)-q.v.x)*damp
       q.v.z+=(airZ+.51*cos(4*a+q.spin)-q.v.z)*damp
       q.v.y+=(q.lift-q.v.y)*damp
       q.p.addScaledVector(q.v,dt)
     }
     const pipes=outlets[id],stack=id==='semi',running=!park||speed>0
     const load=park?0:clamp(d.throttle*.54+.38*d.boost+.24*d.rpm)
     const skid=clamp((d.slip||0)*1.9+.77*d.brake+Math.abs(d.steer)*speed*.018-.18)
     const tyre=smooth(.7,12,speed)*(off?.92:wet>.1?max(wet*.92,skid*.6):skid)
     const engine=id==='bike'?0:clamp(((d.damage||0)-.41)*2.3)
     const budget=clamp(w.graphics.particles*.01)
     function emit(type,rate){
       const count=Math.floor(accum[type]+=rate*budget*dt)
       accum[type]-=count
       for(let j=0;j<count&&pool.length;j++){
         const q=pool.pop(),s=++side%2?1:-1,gas=type===0,hood=type===2,mist=!gas&&!hood&&wet>.1
         const narrow=['bike','chopper','vespa','superbike'].includes(id)
         const [x,y,z]=gas?pipes[side%pipes.length]:hood?[size[0]*(id==='roadster'||id==='formula'?-.24:.27),size[1]*.67,s*.16]:[-dir*size[0]*.306,.078,narrow?0:s*size[2]*.386]
         const r=random(),k=.72+.58*r
         q.p.lerpVectors(previous,origin,(j+random())/count)
         q.p.x+=fx*x-fz*z;q.p.z+=fz*x+fx*z
         q.p.y+=y+x*(park?park.grade||0:hero.rotation.z)
         const eject=gas&&!stack?1.85+load*2.8:gas||hood?.1:dir*speed*.22
         const lateral=(random()-.5)*(gas?.32:1.2)+(type===1?s*.64:0)
         const trail=dir*speed*(type===1?.09:.36)-eject
         q.v.set(fx*trail-fz*lateral,gas?(stack?1.86:.16+r*.21):hood?1.13+r:mist?.53+r*1.2:.29+r*.65,fz*trail+fx*lateral)
         q.drag=gas?4.9:2.79;q.lift=hood?1.22:gas?stack?.92:.45:mist?-.51:off?.28:.52
         q.age=random()*.012;q.life=k*(gas?stack?1.61:.64+wet*.35:hood?2.3:mist?.56:off?1.52:1.94)
         q.radius=gas?stack?.139:.067:hood?.19:.143
         q.grow=k*(gas?stack?.88:.52:hood?1.49:mist?.91:off?1.64:1.49)
         q.alpha=gas?(stack?.29:.135+wet*.17+load*.064):hood?.48*engine:mist?.42:off?.41:.51
         q.spin=random()*6.28;q.rotate=2.1*(random()-.5)
         q.tint.set(gas?stack&&load>.32?0x605d59:0xcfd8e4:hood?0x524f52:mist?0xe9f7ff:off?0xc69a71:0xdad7d1)
         q.tint.multiplyScalar((1-.67*w.night)*(.76+.42*random()))
         if(w.dusk>.1)q.tint.b*=1-.26*w.dusk
         particles.push(q)
       }
     }
     if(pipes&&running)emit(0,(stack?32:19)+load*17+wet*5)
     if(tyre>.008)emit(1,tyre*118)
     if(engine>0)emit(2,18+25*engine)
     previous.copy(origin);last=t
   }
   mesh.visible=particles.length>0
   if(!mesh.visible)return
   cam.getWorldDirection(axis);right.setFromMatrixColumn(cam.matrixWorld,0);up.setFromMatrixColumn(cam.matrixWorld,1)
   for(const q of particles)q.depth=q.p.dot(axis)
   particles.sort((a,b)=>b.depth-a.depth)
   for(let i=0;i<particles.length;i++){
     const q=particles[i],a=q.age/q.life,r=q.radius+q.grow*(1-(1-a)**1.63)
     const angle=q.spin+q.rotate*q.age,cs=cos(angle)*r,sn=sin(angle)*r
     const alpha=q.alpha*smooth(0,.14,a)*(1-smooth(.18,1,a))*smooth(.12,.62,cam.position.distanceTo(q.p))
     for(let j=0;j<4;j++){
       const u=j===1||j===2?1:-1,v=j>1?1:-1,k=i*4+j,X=u*cs-v*sn,Y=u*sn+v*cs
       pos.setXYZ(k,q.p.x+right.x*X+up.x*Y,q.p.y+right.y*X+up.y*Y,q.p.z+right.z*X+up.z*Y)
       col.setXYZW(k,q.tint.r,q.tint.g,q.tint.b,alpha)
     }
   }
   pos.needsUpdate=col.needsUpdate=true;geo.setDrawRange(0,6*particles.length)
 }
}
