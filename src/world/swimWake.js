import * as T from 'three'
import {wavePoint} from '../water.js'
import {impactTexture} from '../impactTexture.js'
import {sampleSwim} from '../swimStroke.js'
import {handheld} from '../handheld.js'
import {clamp,smooth,seedRandom,tau} from '../model.js'

const {abs,cos,sin,min,max,hypot,sqrt,floor,ceil}=Math

// One pool for the entire island. Split spray follows gravity, while air
// entrained by the limbs rises out of the wake. Neither follows a teleport.
function droplets(root){
 const size=handheld?76:146
 const sphere=new T.SphereGeometry(1,7,5),normal=sphere.attributes.normal
 const tint=new T.Float32BufferAttribute(new Float32Array(normal.count*3),3)
 for(let i=0;i<tint.count;i++){
   const y=normal.getY(i),shine=smooth(.31,.94,y)+.49*smooth(-.46,-.97,y)
   tint.setXYZ(i,.41+shine,.75+.72*shine,.93+.61*shine)
 }
 sphere.setAttribute('color',tint)
 const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.76,depthWrite:false})
 const mesh=new T.InstancedMesh(sphere,material,size),o=new T.Object3D()
 mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=9
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.name='Swimming · ballistic spray and trapped air';root.add(mesh)
 const pool=Array.from({length:size},()=>({born:-20,life:0}))
 const rnd=seedRandom(83677)
 let head=0
 function burst(t,p,n,energy,vx,vz,air=false){
   for(let i=0;i<n;i++){
     const b=pool[head];head=(head+1)%size
     const a=rnd()*tau,spread=(.26+rnd())*energy
     b.born=t;b.x=p.x+cos(a)*.025;b.z=p.z+sin(a)*.025;b.y=p.y
     b.vx=vx*.37+cos(a)*spread;b.vz=vz*.37+sin(a)*spread
     b.air=air;b.a=a
     b.vy=air?.39+1.14*rnd():.28+(1.1+1.42*rnd())*energy
     b.radius=(air?.006+.019*rnd()**2:.008+.016*rnd())*(.69+.47*energy)
     b.life=air?1.6+1.36*rnd():.68
   }
 }
 function draw(w,wind){
   let used=0
   for(const b of pool){
     const t=w.time-b.born
     if(t<0||t>=b.life)continue
     const u=b.air?min(.46,t/(1+2*t)):t
     const x=b.x+u*b.vx+(b.air?.058*t*sin(b.a+4.63*t):0)
     const z=b.z+u*b.vz+(b.air?.044*t*cos(b.a+5.91*t):0)
     const y=b.y+t*(b.vy-(b.air?0:4.905*t))
     const sea=wavePoint(x,z,w.time,wind).y
     if(b.air?y>sea-.018:y<sea-.016){b.born=-20;continue}
     const r=b.radius*(b.air?(.84+.37*t)*smooth(1,.64,t/b.life):smooth(0,.061,y-sea+.016))
     if(r<.001)continue
     const vy=b.vy-9.81*t
     o.position.set(x,y,z)
     o.scale.set(r,r*(b.air?.91+.093*cos(13*t):1+.92*abs(vy)),r)
     if(b.air)o.quaternion.identity()
     else o.rotation.set(Math.atan2(b.vz,abs(vy)+.15),0,-Math.atan2(b.vx,abs(vy)+.15))
     o.updateMatrix();mesh.setMatrixAt(used++,o.matrix)
   }
   mesh.count=used;mesh.visible=used>0
   if(used)mesh.instanceMatrix.needsUpdate=true
 }
 return {draw,burst,clear(){mesh.count=0;mesh.visible=false;for(const b of pool)b.born=-20}}
}

// Short broken fronts emitted at the actual IK endpoints. Rings expand in
// world space and sample the six ocean swells at their moving centreline.
export function swimWake(root){
 const rings=handheld?9:14,n=handheld?21:30,count=rings*(n+1)*3
 const geometry=new T.BufferGeometry()
 const attr=(name,n)=>{
   const a=new T.BufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute(name,a);return a
 }
 const xyz=attr('position',3),tint=attr('color',4),uv=attr('uv',2),normal=attr('normal',3)
 const index=[],rng=seedRandom(9205)
 for(let i=0;i<count;i++)if(i%3&&floor(i/3)%(n+1))index.push(i-4,i-1,i,i-4,i,i-3)
 geometry.setIndex(index)
 const m=new T.MeshBasicMaterial({map:impactTexture('froth'),vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false})
 m.forceSinglePass=true
 const draw=new T.Mesh(geometry,m)
 draw.name='Swimming · hand and foot ripples';draw.frustumCulled=false;draw.renderOrder=8;draw.visible=false;root.add(draw)
 const spray=droplets(root),spot=new T.Vector3(),mouth=new T.Vector3(),stroke={}
 const sites=Array.from({length:rings},()=>({t:-10}))
 const limbs=Array.from({length:4},()=>({p:new T.Vector3(),pulse:-10}))
 let next=0,last=-1,owner,exhale=-10,held=false
 function reset(){
   for(const s of sites)s.t=-10
   for(const b of limbs){b.pulse=-10;b.prev=null}
   spray.clear();owner=null;held=false;exhale=-10
 }
 function touch(w,energy,vx,vz,waterY,quality,entry=false){
   const s=sites[next];next=(next+1)%rings
   s.t=w.time;s.x=spot.x;s.z=spot.z;s.a=Math.atan2(vz,vx)
   s.energy=energy;s.vx=vx*.089;s.vz=vz*.089;s.seed=rng()*tau
   if(energy>.28||entry){
     const y=spot.y;spot.y=waterY+.017
     spray.burst(s.t,spot,ceil((entry?24:16)*quality*energy),energy,vx,vz)
     spot.y=y
   }
 }
 return (w,weather,rig)=>{
   const particles=weather.graphics.particles
   const show=w.foot&&w.swimDepth>.04&&particles>0&&!w.bodyImpact
   if(!show){if(owner)reset();draw.visible=false;return}
   const t=w.time,dt=t-last,wind=weather.wind??.2
   const freshOwner=owner!==w||dt<0||dt>.45
   if(freshOwner){reset();owner=w}
   last=t
   const swimming=w.swimming,under=swimming&&w.aqua?.breathHeld
   const quality=min(1,particles*.01)*(handheld?.72:1)
   const effort=swimming?sampleSwim(w,stroke).effort:0
   const board=w.boarding
   if(board?.water&&board.out&&!freshOwner&&board.progress<.32&&board.progress>=.32-dt/board.duration&&dt>0){
     spot.set(w.x,w.seaY,w.z)
     touch(w,.91,0,0,w.seaY,quality,true)
   }
   if(!under||!held)for(let i=swimming?0:2;i<4;i++){
     const hand=i<2,b=limbs[i],side=i%2?1:-1
     const node=hand?rig?.arms?.[i]?.pad:rig?.legs?.[i-2]?.sole
     if(!node)continue
     node.getWorldPosition(spot)
     const level=wavePoint(spot.x,spot.z,t,wind).y,d=spot.y-level
     // A limb that just entered the water displaces spray. A submerged
     // stroke pushes a broader surface ripple attenuated by immersion.
     const fresh=b.prev==null
     if(!fresh&&dt>0){
       const vx=(spot.x-b.p.x)/dt,vz=(spot.z-b.p.z)/dt,vy=(d-b.prev)/dt
       const speed=hypot(vx,vz)
       const enter=d<=.035&&b.prev>.035&&vy<-.17
       const lift=hand&&d>.03&&b.prev<=.03&&vy>.38
       const kick=hand||!swimming?0:stroke.drive*((1-stroke.crawl)*stroke.kick+
         stroke.crawl*max(0,side*sin(3*stroke.phi-.416)))
       const coupling=smooth(hand?-.53:-.57,-.09,d)*smooth(.16,.034,d)
       const reach=speed+.59*abs(vy)+1.47*kick
       const sweep=coupling>.07&&reach>.3&&t-b.pulse>(effort>.46?.244:.37)
       if(t-b.pulse>.094&&(enter||lift||sweep)){
         const strength=enter||lift?(.28+clamp(.18*abs(vy)+.051*speed)*.64)*(lift?.74:1):
           (.14+clamp(reach*.25)*.79)*coupling
         const energy=swimming?min(.97,strength*(.49+.68*effort)):strength
         if(energy>.07){
           const k=min(1,3.2/max(.01,speed))
           touch(w,energy,vx*k,vz*k,level,quality);b.pulse=t
         }
       }
     }else if(fresh&&swimming&&hand&&abs(d)<.56){
       touch(w,.33,0,side*.67,level,quality);b.pulse=t
     }
     b.prev=d;b.p.copy(spot)
   }
   if(swimming&&!!under!==held&&!freshOwner&&Number.isFinite(w.seaY)){
     spot.set(w.x,w.seaY,w.z)
     touch(w,.65+.15*effort,w.vx||0,w.vz||0,w.seaY,quality,true)
     for(const b of limbs)b.prev=null
   }
   if(under&&rig?.atlas&&t>=exhale){
     // Lip centre in the same head frame used for the mouth sculpture.
     rig.atlas.localToWorld(mouth.set(.331,-.072,0))
     if(mouth.y<w.seaY-.033){
       spray.burst(t,mouth,ceil(quality*12),.39,w.vx||0,w.vz||0,true)
       exhale=t+1.63-.57*effort
     }
   }
   held=!!under
   spray.draw(w,wind)
   let used=0
   for(const s of sites){
     const age=t-s.t
     if(age<0||age>=1.18)continue
     const strength=(1-age/1.18)**1.8*s.energy*(weather.eyeView?.74:1.42)
     const x0=s.x+age*s.vx,z0=s.z+age*s.vz
     for(let i=0;i<=n;i++){
       const a=tau*i/n,r=.078+.56*age+.017*sin(7*a+5*age+s.seed)+.012*sin(11*a+s.seed)
       const c=cos(a+s.a),v=sin(a+s.a),width=.061+.076*s.energy+.039*age
       const X=x0+c*r,Z=z0+v*r,wave=wavePoint(X,Z,t,wind)
       const inv=1/sqrt(1+wave.dx*wave.dx+wave.dz*wave.dz)
       const fall=.59+.33*cos(a)+.18*sin(4*a+s.seed)
       for(let k=-1;k<=1;k++){
         const dx=k*width*c,dz=k*width*v
         const x=X+dx,z=Z+dz,y=wave.y+.017+dx*wave.dx+dz*wave.dz
         normal.setXYZ(used,-wave.dx*inv,inv,-wave.dz*inv)
         uv.setXY(used,(x-s.x)*1.64+s.seed,(z-s.z)*1.64-s.seed)
         tint.setXYZW(used,.73,.89,.96,k===0?clamp(strength*fall):0)
         xyz.setXYZ(used++,x,y,z)
       }
     }
   }
   draw.visible=used>0
   geometry.setDrawRange(0,used/((n+1)*3)*n*12)
   if(used)uv.needsUpdate=normal.needsUpdate=tint.needsUpdate=xyz.needsUpdate=true
 }
}
