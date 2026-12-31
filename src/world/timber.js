import {impactAt,bodyForce} from '../impactField.js'
import R from '@dimforge/rapier3d-compat'
import * as T from 'three'

const {min,max,abs,floor,hypot}=Math
const V=(...v)=>new T.Vector3(...v)
const tile=(x,z)=>floor(x/48)*10000+floor(z/48)

// Static trunks are queried in a 5 x 5 neighbourhood. The visual streaming
// cone doesn't affect contacts behind the camera or limit the length of a shot.
export function timber(root,world,terrain){
 const grid=new Map(),live=new Map(),falling=[]
 for(const t of terrain.trunks){
   const {x,z}=t.p,key=tile(x,z)
   if(!grid.has(key))grid.set(key,[])
   grid.get(key).push(t)
 }
 const base=new T.CylinderGeometry(.84,1,1,10)
 const stumps=new T.InstancedMesh(base,new T.MeshStandardMaterial({color:0x895839,roughness:.96}),128)
 const cut=new T.InstancedMesh(new T.CircleGeometry(.84,10).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0xe6bf86}),128)
 for(const mesh of [stumps,cut]){
   mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;root.add(mesh)
 }
 let last,slot=0
 function stream(x,z){
   const key=tile(x,z)
   if(last===key)return
   last=key
   const cx=floor(x/48),cz=floor(z/48)
   for(const [handle,t] of live){
     if(abs(floor(t.p.x/48)-cx)>2||abs(floor(t.p.z/48)-cz)>2){
       world.removeCollider(t.shape,false);live.delete(handle);t.shape=null
     }
   }
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     const row=grid.get(key+i*10000+j)
     if(!row)continue
     for(const t of row){
       const {p}=t
       if(t.shape||p.felled)continue
       const h=(t.k===1?5.56:6.42)*p.s,r=(t.k===1?.274:.174)*p.s
       t.r=r;t.h=h;t.hp??=82+216*r
       t.shape=world.createCollider(R.ColliderDesc.cylinder(h*.5,r).setTranslation(p.x,p.y+h*.5,p.z))
       live.set(t.shape.handle,t)
     }
   }
 }
 function remove(i){
   const tree=falling[i]
   root.remove(tree.mesh)
   world.removeRigidBody(tree.body)
   falling.splice(i,1)
 }
 const owns=collider=>!!collider&&live.has(collider.handle)
 function damage(collider,point,impulse,amount,weapon){
   const t=live.get(collider?.handle)
   if(!t)return null
   t.hp-=amount*(weapon==='vehicle'?1.1:weapon==='bat'?.54:.72)
   if(t.hp>0)return {material:'树干',broken:false}
   const {p,h,r,src,transforms}=t
   p.felled=true;live.delete(collider.handle);world.removeCollider(collider,false)
   terrain.invalidateTrees()
   const m=new T.Matrix4().makeScale(r*1.25,.29,r*1.25)
   const index=slot++%128
   stumps.setMatrixAt(index,m.setPosition(p.x,p.y+.145,p.z))
   cut.setMatrixAt(index,m.setPosition(p.x,p.y+.293,p.z))
   stumps.count=cut.count=min(128,slot)
   stumps.instanceMatrix.needsUpdate=cut.instanceMatrix.needsUpdate=true
   while(falling.length>=8)remove(0)
   const mesh=new T.Mesh(src.geometry,src.material)
   mesh.castShadow=mesh.receiveShadow=true
   m.fromArray(transforms,p.offset).decompose(mesh.position,mesh.quaternion,mesh.scale)
   // Position the body at its actual centre, not at the buried root.
   const offset=V(0,-h*.5,0),baseY=p.y+.19
   const c=V(p.x,baseY,p.z).sub(offset.clone().applyQuaternion(mesh.quaternion))
   const force=V(impulse.x,0,impulse.z).normalize()
   const spin=min(2.6,.65+impulse.length()*.024)
   const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x,c.y,c.z)
     .setRotation(mesh.quaternion).setLinvel(force.x*spin*h*.44,.26,force.z*spin*h*.44)
     .setAngvel({x:force.z*spin,y:.12,z:-force.x*spin}).setAngularDamping(.41).setCcdEnabled(true))
   world.createCollider(R.ColliderDesc.cylinder(h*.5,r).setDensity(360).setFriction(1.08),body)
   world.createCollider(R.ColliderDesc.ball((t.k===1?1.49:.68)*p.s).setTranslation(0,h*.56,0).setDensity(3.5).setFriction(.76),body)
   falling.push({body,mesh,offset});root.add(mesh)
   return {material:'树干',broken:true}
 }
 const field={},load={},blow=V()
 function update(x,z,dt,hazard){
   stream(x,z)
   const e=hazard?.damageEnabled&&hazard.event
   if(e){
     let count=0
     for(const t of live.values()){
       const p=t.p
       if((p.x-x)**2+(p.z-z)**2>2116)continue
       const f=impactAt(e,p.x,p.y,p.z,field)
       const bend=hypot(f.wx,f.wz)/55
       // Crown leverage, root scour and heat weaken a trunk cumulatively.
       const stress=max(bend*bend,f.heat,f.quake*.69,f.scour,f.shock*2,f.cut,f.structural)
       const threshold=.28+t.r*.84
       if(stress<=threshold)continue
       t.hp-=dt*(stress-threshold)*(f.heat>.35?88:265)
       if(t.hp>0)continue
       blow.set(f.wx+f.ax+f.fx,.32,f.wz+f.az+f.fz).clampLength(2,39)
       if(abs(blow.x)+abs(blow.z)<.01)blow.x=1
       damage(t.shape,blow,blow,200,'vehicle')
       e.felled=(e.felled||0)+1
       if(++count>=2)break
     }
   }
   for(let i=falling.length-1;i>=0;i--){
     const {body,mesh,offset}=falling[i],p=body.translation()
     if(hypot(p.x-x,p.z-z)>54||p.y< -14){remove(i);continue}
     if(e){
       const h=-2*offset.y,v=body.linvel()
       const f=impactAt(e,p.x,p.y-h*.31,p.z,field)
       const g=bodyForce(f,v.x,v.y,v.z,body.mass(),h*.56,load)
       blow.set(g.x,g.y+9.81,g.z).clampLength(0,95).multiplyScalar(body.mass()*min(dt,.075))
       if(blow.lengthSq()>.001)body.applyImpulse(blow,true)
     }
     mesh.quaternion.copy(body.rotation())
     mesh.position.copy(offset).applyQuaternion(mesh.quaternion).add(p)
   }
 }
 function warm(w,stage){
   const x=w.x+15,z=7
   stage.instance(stumps,x,.15,z,.21,.32,.21)
   stage.instance(cut,x,.315,z,.18,1,.18)
 }
 function disaster(x,z,r,impulse){
   for(const t of live.values())if(Math.hypot(x-t.p.x,z-t.p.z)<r){
     damage(t.shape,V(t.p.x,t.p.y+1,t.p.z),impulse,500,'vehicle');break
   }
 }
 return {owns,damage,update,stream,warm,disaster}
}
