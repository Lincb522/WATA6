import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(...args)=>new T.Vector3(...args)
const {max,min,sin,cos,sqrt,random,PI}=Math
const up=V(0,1,0),axis=V(0,0,1)
function plume(){
 const n=64,pixels=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
   const x=(2*(i%n)+1)/n-1,y=(2*Math.floor(i/n)+1)/n-1
   const r2=x*x+y*y
   const noise=sin(x*11+2*sin(y*4))*cos(y*19+x*4)+.42*sin(y*21+x*25)+.28*cos(x*59+y*7)
   pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=255
   pixels[4*i+3]=min(255,244*max(0,1-r2)**2*(.86+.32*noise))
 }
 const map=new T.DataTexture(pixels,n,n)
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}
function casing(heavy){
 const pieces=[]
 function ring(x,r,h,c){
   const g=new T.CylinderGeometry(r,r,h,12).translate(0,x,0)
   const col=new T.Color(c),rgb=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<rgb.length;i+=3)col.toArray(rgb,i)
   g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g)
 }
 ring(0,.5,1,heavy?0xc03a23:0xd89641)
 ring(.51,.42,.024,0x1e1006)
 ring(-.39,.522,.23,0xdba243)
 ring(-.54,.564,.066,0xffcf70)
 ring(-.586,.19,.033,0x5c4132)
 return mergeGeometries(pieces)
}

// Each effect has a bounded pool. No lights, material variants or particles
// are allocated when an already-active shot is advanced.
export function combatEffects(root,sound){
 const batches=[],mat=new T.Matrix4(),q=new T.Quaternion(),spin=new T.Quaternion(),scale=V(),tmp=V()
 const cameraQ=new T.Quaternion()
 function batch(name,g,m,limit,tint=false){
   const mesh=new T.InstancedMesh(g,m,limit)
   mesh.name='Impact · '+name;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   if(tint){
     for(let i=0;i<limit;i++)mesh.setColorAt(i,new T.Color())
     mesh.instanceColor.setUsage(T.DynamicDrawUsage)
   }
   mesh.count=0;mesh.visible=false;root.add(mesh)
   const pool=[]
   function emit(p,v,life,diameter,color){
     let a=pool.find(obj=>obj.life<=obj.age)
     if(!a&&pool.length<limit){a={p:V(),v:V(),q:new T.Quaternion(),color:new T.Color()};pool.push(a)}
     if(!a)a=pool.reduce((x,y)=>x.age/x.life>y.age/y.life?x:y)
     a.p.copy(p);a.v.copy(v);a.life=life;a.age=0;a.size=diameter
     a.color.set(color??0xffffff);a.spin=10+21*random();a.roll=6.28*random()
     return a
   }
   batches.push({mesh,pool})
   return {mesh,emit}
 }
 const brass=new T.MeshStandardMaterial({roughness:.31,metalness:.44,vertexColors:true})
 const shells=batch('brass',casing(false),brass,18)
 const hulls=batch('hulls',casing(true),brass,8)
 const haze=batch('smoke',new T.PlaneGeometry(),new T.MeshBasicMaterial({
   map:plume(),transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 }),64,true)
 const glint=batch('embers',new T.OctahedronGeometry(.5),new T.MeshBasicMaterial({
   color:0xffc052,toneMapped:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false
 }),52)
 const chips=batch('chips',new T.TetrahedronGeometry(.67),new T.MeshStandardMaterial({roughness:.78}),60,true)
 const marks=batch('pits',new T.CircleGeometry(.5,9),new T.MeshBasicMaterial({
   color:0x322a23,transparent:true,opacity:.83,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
 }),40)
 // A faint travelling glint covers only the last small fraction of a bullet's
 // path. It never persists as a straight beam between the player and target.
 const trail=batch('traces',new T.OctahedronGeometry(.5),new T.MeshBasicMaterial({
   color:0xffdfa3,transparent:true,opacity:.45,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending
 }),20)
 const rand=()=>random()*2-1
 let camera
 function launch(p,dir,heavy,cam){
   camera=cam
   for(let j=0;j<(heavy?7:4);j++){
     const speed=.39+random()*(heavy?2.42:1.55)
     const v=tmp.set(rand()*.36,.21+random()*.41,rand()*.36).addScaledVector(dir,speed)
     const a=haze.emit(p,v,.21+random()*.34,heavy?.58:.34,0xced2d2)
     a.p.addScaledVector(dir,.08*random())
   }
 }
 function eject(p,a,heavy,floor){
   const forward=.19+rand()*.63,right=1.37+random()*1.42
   const v=tmp.set(cos(a)*forward-sin(a)*right,1.83+random()*1.4,sin(a)*forward+cos(a)*right)
   const o=(heavy?hulls:shells).emit(p,v,heavy?5.4:4.1,heavy?.037:.024)
   o.floor=floor+o.size*.5;o.bounce=0
 }
 function tracer(p,v,heavy){
   const o=trail.emit(p,up,.036,heavy?.007:.005)
   o.q.setFromUnitVectors(axis,tmp.copy(v).normalize())
   o.v.set(0,0,0)
   o.length=heavy?.27:.54
 }
 function impact(p,n,kind,force,engrave){
   const wood=kind==='wood',glass=kind==='glass',metal=kind==='metal'
   if(engrave){
     const o=marks.emit(p,up,11,.054+min(.06,force*.0006))
     o.p.addScaledVector(n,.006);o.q.setFromUnitVectors(axis,n)
   }
   const factor=min(1.7,.46+force/45)
   if(!glass)for(let i=0;i<(metal?1:3);i++){
     const v=tmp.set(rand()*.46,random()*.57,rand()*.46).addScaledVector(n,.46+random()*.64)
     haze.emit(p,v,.32+random()*.35,.45*factor,wood?0xce9863:0xbeb4a1)
   }
   for(let i=0;i<min(14,3+Math.ceil(force/7));i++){
     const hot=metal||!wood&&!glass&&random()<.27
     const v=tmp.set(rand()*1.83,random()*2.4,rand()*1.83).addScaledVector(n,.72+random()*2.06)
     if(v.dot(n)<.13)v.addScaledVector(n,.13-v.dot(n))
     if(hot)glint.emit(p,v.multiplyScalar(1.86),.126+.14*random(),.009)
     else chips.emit(p,v,.25+random()*.32,.019+.023*random(),wood?0xb6834f:glass?0xc5f1fc:0xb5aba0)
   }
 }
 function clear(){
   for(const {mesh,pool} of batches){mesh.visible=false;mesh.count=0;pool.length=0}
   camera=null
 }
 function warm(w,stage){
   let i=0
   for(const {mesh} of batches){
     const d=mesh===haze.mesh?.17:.034
     stage.instance(mesh,w.x+.63+i*.049,w.y+1.39,w.z+.21,d,d,d)
     i++
   }
 }
 function step(dt){
   if(camera)cameraQ.copy(camera.quaternion)
   for(const {mesh,pool} of batches){
     let count=0
     const vapor=mesh===haze.mesh,mark=mesh===marks.mesh,trace=mesh===trail.mesh
     const shell=mesh===hulls.mesh||mesh===shells.mesh,spark=mesh===glint.mesh
     for(const a of pool){
       if(a.age>=a.life)continue
       const {p,v,size:s}=a
       a.age+=dt
       const t=min(1,a.age/a.life)
       if(vapor){
         p.addScaledVector(v,dt);v.multiplyScalar(Math.exp(-5.4*dt));v.y+=.82*dt
         q.copy(cameraQ).multiply(spin.setFromAxisAngle(axis,a.roll+.84*t))
         scale.setScalar(s*(.18+.98*sqrt(t))*(1-T.MathUtils.smoothstep(t,.51,1)))
       }else if(mark||trace){
         q.copy(a.q)
         if(mark)scale.setScalar(s*min(1,7*(1-t)))
         else scale.set(s*(1-t),s*(1-t),a.length*(1-t))
       }else{
         if(!shell||a.bounce<3){
           p.addScaledVector(v,dt);p.y-=4.905*dt*dt;v.y-=9.81*dt
           a.roll+=dt*a.spin
         }
         if(shell&&p.y<=a.floor&&v.y<0){
           if(!a.bounce)sound(mesh===hulls.mesh?'hull':'case',.39)
           a.bounce++;p.y=a.floor;v.y*=-.31;v.x*=.68;v.z*=.68;a.spin*=.46
           if(a.bounce===3)a.roll=PI*.5
         }
         if(spark){
           q.setFromUnitVectors(axis,tmp.copy(v).normalize());scale.set(s,s,v.length()*.027*(1-t))
         }else{
           q.setFromAxisAngle(axis,a.roll).premultiply(spin.setFromAxisAngle(up,a.spin))
           scale.set(s,s*(shell?2.31:.59),s*(shell?1:1.47)).multiplyScalar(min(1,9*(1-t)))
         }
       }
       mesh.setMatrixAt(count,mat.compose(p,q,scale))
       if(mesh.instanceColor)mesh.setColorAt(count,a.color)
       count++
     }
     mesh.count=count;mesh.visible=count>0
     if(count){
       mesh.instanceMatrix.needsUpdate=true
       if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
     }
   }
 }
 return {launch,eject,tracer,impact,step,warm,clear}
}
