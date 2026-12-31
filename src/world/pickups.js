import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {weaponPiece} from './weaponArt.js'
import {createWeaponModel} from './equipment.js'
import {gunByKey} from './armoryData.js'
const displayName=item=>gunByKey.get(item.armKey)?.name||labels[item.kind]
import {hubs} from './geo.js'

const {sin,cos,PI,abs,min,max,hypot}=Math
const colors={bat:0xffc471,pistol:0xffbb71,shotgun:0xff9661,ammo:0x6fcdff,aid:0xff7d91,cash:0x62fbbd}
const labels={bat:'球棒',pistol:'手枪',shotgun:'霰弹枪',ammo:'弹药箱',aid:'急救包',cash:'现金'}
const reach=2.06,types=Object.keys(colors)
const toolParts={bat:['bat'],pistol:['pistol','slide','mag'],shotgun:['shotgun','pump']}
const vector=(...a)=>new T.Vector3(...a)

// A compact kit, ammunition tin and strapped bundle of banknotes. Merge
// the coloured parts so a roadside cache adds only one draw per prop.
function supply(kind){
 const parts=[]
 function box(x,y,z,w,h,d,c,r=.003){
   const g=new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z)
   const rgb=new T.Color(c),attribute=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
   for(let i=0;i<attribute.count;i++)attribute.setXYZ(i,rgb.r,rgb.g,rgb.b)
   g.setAttribute('color',attribute);parts.push(g)
 }
 if(kind==='cash'){
   for(let i=0;i<5;i++){
     box(0,.009+i*.009,i*.002,.29,.009,.147,i===4?0x70b08a:0xb4d1b9)
     parts.at(-1).rotateY(.057*i)
   }
   box(0,.029,.004,.064,.058,.186,0xffdd89)
   box(0,.061,.004,.024,.004,.17,0xc56735)
 }else if(kind==='aid'){
   box(0,.109,0,.42,.204,.244,0xcc243b,.048)
   box(0,.115,0,.426,.025,.25,0x672233)
   for(const s of [-1,1]){
     box(0,.11,s*.123,.092,.03,.01,0xfff4db)
     box(0,.11,s*.123,.03,.092,.01,0xfff4db)
   }
   box(0,.209,0,.143,.012,.049,0xffffff)
   box(0,.209,0,.049,.012,.143,0xffffff)
 }else{
   box(0,.132,0,.44,.26,.24,0x334b49,.02)
   box(0,.241,0,.46,.05,.26,0x53625b)
   box(0,.296,0,.194,.015,.04,0x756b49)
   for(const s of [-1,1]){
     box(s*.09,.28,0,.015,.038,.04,0x867b55)
     box(s*.165,.19,.13,.035,.093,.027,0xc79352)
     box(s*.165,.19,-.13,.035,.093,.027,0xc79352)
   }
   for(let i=-2;i<=2;i++)box(i*.023,.118,.12,.012,.067,.005,0xf2cb6a)
 }
 const geometry=mergeGeometries(parts)
 for(const p of parts)p.dispose()
 return new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.14}))
}
function template(kind){
 const group=new T.Group(),model=new T.Group()
 group.name='Ground · '+kind;group.add(model)
 if(toolParts[kind]){
   for(const part of toolParts[kind])weaponPiece(model,part)
   model.position.set(kind==='pistol'?-.129:kind==='bat'?-.307:-.252,.069,0)
   model.rotation.x=PI*.5;model.scale.setScalar(kind==='pistol'?.86:.733)
 }else model.add(supply(kind))
 model.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 const mat=new T.MeshBasicMaterial({color:colors[kind],toneMapped:false,depthWrite:false,
   transparent:true,opacity:.84})
 const halo=new T.Mesh(new T.RingGeometry(.35,.365,46).rotateX(-PI*.5),mat)
 const pip=new T.Mesh(new T.OctahedronGeometry(.068),mat)
 pip.scale.set(1,1.46,1)
 halo.position.y=.018
 if(kind==='shotgun'||kind==='bat')halo.scale.setScalar(1.74)
 group.add(halo,pip)
 return group
}
export function createPickups(root,drive,surface,combat,api){
 const group=new T.Group();group.name='Street pickups';root.add(group)
 const models=new Map(types.map(kind=>[kind,template(kind)]))
 const {loadout}=combat
 const items=[],pool=new Map(types.map(k=>[k,[]]))
 let nearby=null,serial=0,clock=0
 const hud=document.getElementById('onFoot')
 const take=document.createElement('button'),toss=document.createElement('button')
 take.id='takeItem';take.hidden=true
 take.innerHTML='<kbd>F</kbd><svg viewBox="0 0 24 24"><path d="m3 7 9-5 9 5-9 5zM3 7v10l9 5 9-5V7M12 12v10M8 4l9 5v4"/></svg><span></span>'
 const label=take.lastChild
 toss.id='dropItem';toss.title='丢下手中武器 (U)';toss.setAttribute('aria-label','丢下武器')
 toss.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 2v13m-5-5 5 5 5-5M3 14v6h18v-6"/></svg><small>丢弃</small><kbd>U</kbd>'
 hud.append(take);document.getElementById('kit').append(toss)
 function setNearby(item){
   if(item===nearby)return
   nearby=item
   take.hidden=!item;hud.dataset.pickup=item?.kind||''
   if(!item)return
   label.textContent='拾取 '+displayName(item)+(item.amount?' $'+item.amount:'')
   take.style.setProperty('--loot','#'+colors[item.kind].toString(16))
 }
 function hide(item){
   if(!item.model)return
   group.remove(item.model)
   if(!item.armKey)pool.get(item.kind).push(item.model)
   item.model=null
 }
 function remove(item){
   if(nearby===item)setNearby(null)
   hide(item);items.splice(items.indexOf(item),1)
   const index=loadout.drops.indexOf(item)
   if(index>=0){loadout.drops.splice(index,1);loadout.changed()}
 }
 function show(item){
   if(item.model)return item.model
   const a=gunByKey.get(item.armKey)
   const m=(!a&&pool.get(item.kind).pop())||models.get(item.kind).clone()
   if(a){
     const body=m.children[0]
     body.clear();body.position.set(0,0,0)
     const profile=createWeaponModel(body)
     profile.update({weapon:a.slot,armKey:a.key,ammo:1})
     const bounds=new T.Box3()
     profile.root.updateMatrixWorld(true)
     profile.root.traverseVisible(o=>{
       if(o.isMesh)bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
     })
     // Centre the actual mesh inside the ring and keep it above the pavement.
     const ext=bounds.getSize(vector())
     body.scale.setScalar(min(.83,(a.slot===1?.638:1.17)/max(ext.x,ext.y,ext.z)))
     profile.root.position.copy(bounds.getCenter(vector())).multiplyScalar(-1)
     body.position.y=.015+ext.z*body.scale.x*.5
   }
   group.add(m);item.model=m
   return m
 }
 function floor(x,z){
   let y=surface(x,z)
   if(x>-734&&x<-87&&z<-7.23&&z>-13)y=max(.15,y)
   if(x>-244&&x<-83&&z>7.1&&z<14.8)y=max(.144,y)
   return y+.011
 }
 function place(kind,x,z,amount,id){
   if(id&&api.takenCash?.(id))return
   const y=floor(x,z)
   if(y>-.39){
     const key=kind+'/'+x+'/'+z
     const cooldown=loadout.collected.get(key)
     items.push({kind,x,y,z,angle:1.12+serial++*2.21,amount,id,key,cooldown})
   }
 }
 for(const item of loadout.drops){
   item.y=floor(item.x,item.z);item.personal=true;items.push(item)
 }
 place('shotgun',-639.68,4.84)
 place('cash',-635.5,4.9,75,'street-0')
 place('ammo',-632.32,4.66)
 place('pistol',-627.36,4.81)
 place('aid',-623.77,4.78)
 for(const [i,h] of hubs.entries()){
   place(i%2?'shotgun':'pistol',h.x-2,h.z+4.4)
   place('cash',h.x+1,h.z+4.7,75+i*10,'street-'+(i+1))
   place('ammo',h.x+4,h.z+4.55)
   place('aid',h.x-3,h.z-4.6)
 }
 // Keep personally dropped weapons until collected. Unclaimed street loot
 // is bounded independently, so a crowd impact cannot evict the player's gun.
 function scatter(pack,x,y,z,a,personal=false){
   if(!personal){
     const loose=items.filter(i=>i.expires)
     if(loose.length>=28)remove(loose[0])
   }
   const item={...pack,x,y,z,angle:a,air:true,vy:1.74,vx:cos(a)*1.83,vz:sin(a)*1.83,
     expires:personal?0:clock+150,personal}
   if(personal){
     if(loadout.drops.length>=18)remove(loadout.drops[0])
     loadout.drops.push(item);loadout.changed()
   }
   items.push(item)
 }
 function fallen(a){
   if(!a.faction)return
   const angle=a.a+1.25
   scatter({kind:'pistol',ammo:6},a.x,a.y+1.38,a.z,angle)
   if(a.faction==='gang')scatter({kind:'cash',amount:35},a.x,a.y+.97,a.z,a.a-1.01)
 }
 function crate(point){
   const i=serial++%3
   scatter(i===0?{kind:'cash',amount:45}:{kind:i===1?'aid':'ammo'},point.x,point.y+.27,point.z,serial*2.1)
 }
 const delta=vector(),origin=vector()
 function ray(x,y,z,dx,dy,dz){
   delta.set(dx,dy,dz)
   const span=delta.length()
   if(span<.001)return
   return drive.world.castRayAndGetNormal(new R.Ray(origin.set(x,y,z),delta.normalize()),span,true,
     R.QueryFilterFlags.EXCLUDE_DYNAMIC,undefined,drive.walker,undefined,drive.solid)
 }
 function fly(i,dt){
   i.vy-=9.81*dt
   const hit=ray(i.x,i.y,i.z,i.vx*dt,i.vy*dt,i.vz*dt)
   if(hit){
     const {x,y,z}=hit.normal,v=min(0,x*i.vx+y*i.vy+z*i.vz)*1.26
     i.vx-=x*v;i.vy-=y*v;i.vz-=z*v
   }
   const x=i.x+i.vx*dt,z=i.z+i.vz*dt,y=i.y+i.vy*dt
   const level=floor(x,z)
   if(level<-.39||level>i.y+.3)i.vx=i.vz=0
   else {i.x=x;i.z=z}
   const low=floor(i.x,i.z)
   i.y=max(y,low);i.angle+=dt*3.2
   if(i.y<=low+.001){
     i.vy*=-.19;i.vx*=.48;i.vz*=.48
     if(i.vy<.65){i.air=false;if(i.personal)loadout.changed()}
   }
 }
 function clear(){setNearby(null)}
 function nearest(w){
   if(!w.foot||w.bodyImpact||w.aimHeld||w.portrait||w.airborne||w.knocked)return null
   let best=null,r=reach
   for(const item of items){
     if(item.air||item.cooldown||abs(item.y-w.y)>.82)continue
     const dx=item.x-w.x,dz=item.z-w.z,d=hypot(dx,dz)
     if(d>=r||ray(w.x,w.y+1.07,w.z,dx,item.y-w.y-.89,dz))continue
     best=item;r=d
   }
   return best
 }
 function collect(w){
   const item=nearest(w)
   if(!item){api.toast('靠近标记后拾取',1100);return}
   let msg='获得 '+displayName(item)
   if(item.kind==='cash'){
     const money=api.pickCash(item.amount,item.id)
     if(!money){if(item.id&&api.takenCash?.(item.id))remove(item);return}
     msg='现金 +$'+money
   }else if(item.kind==='aid'){
     if(w.health>=100)return api.toast('体力已满',950)
     w.health=min(100,w.health+60);msg='恢复体力 · '+Math.round(w.health)+'%'
   }else{
     if(!combat.recover(item))return api.toast(w.loading?'请先完成装弹':'当前无法收取或备弹已满',1050)
     combat.tick(w,0)
     if(item.kind==='ammo')msg='获得手枪弹和霰弹'
   }
   if(item.key&&item.kind!=='cash'){
     item.cooldown=Date.now()+180000
     loadout.collected.set(item.key,item.cooldown);loadout.changed()
     hide(item);clear()
   }else remove(item)
   combat.sound(item.kind==='cash'?'case':'shell',.85)
   w.collectAt=w.time;api.toast(msg,1230)
 }
 function drop(w){
   if(w.knocked||w.airborne||w.bodyImpact)return
   const pack=combat.drop()
   if(!pack)return
   scatter(pack,w.x,w.y+1.09,w.z,w.a+.625,true)
   w.holdAim=w.toggleAim=w.aimHeld=false
   combat.tick(w,0);clear()
   api.toast('丢下 '+displayName(pack)+' · 靠近可拾取',1050)
 }
 function update(w,dt){
   clock+=dt
   const now=Date.now()
   for(let j=items.length-1;j>=0;j--){
     const i=items[j]
     if(i.cooldown){
       if(i.cooldown>now)continue
       i.cooldown=0;loadout.collected.delete(i.key)
     }
     if(i.expires&&clock>i.expires){remove(i);continue}
     if(i.air)fly(i,min(dt,.08))
     if(abs(i.x-w.x)>32||abs(i.z-w.z)>32||abs(i.y-w.y)>14){hide(i);continue}
     const m=show(i),[body,ring,pip]=m.children
     m.position.set(i.x,i.y,i.z);m.rotation.y=-i.angle
     body.rotation.z=i.air?.47*sin(5*i.vy):0
     ring.visible=pip.visible=!i.air&&w.foot
     pip.position.y=.52+.067*sin(clock*3+i.angle)
     pip.rotation.y=1.54*clock
   }
   setNearby(nearest(w))
 }
 function warm(w,stage){
   // Separate transient meshes leave the actual inventory and pool untouched.
   const preview=new T.Group();group.add(preview)
   for(const [i,kind] of types.entries()){
     const m=models.get(kind).clone()
     m.position.set(w.x+1.92+.3*(i%2),w.y+.19,w.z+(i-2.5)*.68)
     m.children[2].position.y=.53;preview.add(m)
   }
   stage.restore(()=>group.remove(preview))
 }
 function reset(){
   clear()
   for(const i of items.slice())if(i.expires)remove(i)
 }
 return {take,toss,collect,drop,fallen,crate,update,warm,clear,reset}
}
