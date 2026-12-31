import {handheld} from '../handheld.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {structureOf,structureHull,mask} from './buildingParts.js'
import {breakShell} from './brokenShell.js'
import {impactAt,bodyForce} from '../impactField.js'
import {hazardShapes} from '../hazardShapes.js'

const {abs,hypot,min,max,cos,sin}=Math
const clamp=(q,a,b)=>max(a,min(b,q))
const key=p=>Math.round(p.x*64)+','+Math.round(p.y*64)+','+Math.round(p.z*64)
function bindTown(town,world){
 const byCenter=new Map()
 for(const o of town.obstacles)if(structureOf(o))byCenter.set(key(o),o)
 world.forEachCollider(c=>{
   if(c.parent())return
   const o=byCenter.get(key(c.translation()))
   if(o)structureHull(o,c)
 })
}
function dice(x,z){
 let n=Math.round(7183*x+923*z)|0
 return ()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296
}
// Sample the exposed edge as well as the core. Short pulses through the
// facade are different from the cumulative loss of load-bearing capacity.
function loading(e,q){
 const edge=impactAt(e,clamp(e.x,q.x-q.w*.5,q.x+q.w*.5),q.y,clamp(e.z,q.z-q.d*.5,q.z+q.d*.5))
 const f=impactAt(e,q.x,q.y,q.z)
 const best=edge.structural>f.structural?edge:f
 if(best.kind==='burn'||best.kind==='blast'){
   // Radiated heat through an adjacent opening. Distance to the actual
   // footprint is important on wide streets where the flame misses a wall.
   const distance=hypot(max(0,abs(e.x-q.x)-q.w*.5),max(0,abs(e.z-q.z)-q.d*.5))
   const flux=e.power*(.32+.136*e.level)*clamp(1-(distance-(best.kind==='burn'?8:13))/21,0,1)
   best.heat=max(best.heat,flux)
   best.structural=max(best.structural,flux*flux*.85)
 }
 return best
}
function sample(o,area){
 const x=o.x+area.x,z=o.z+area.z,survey=!!o.vertices
 return {owner:structureOf(o),x,z,y:o.y+area.y-(survey?0:o.h*.5),
   w:o.w,d:o.d,h:o.towerHeight||o.h,survey,
   offsetX:area.x,offsetY:survey?0:area.y,offsetZ:area.z}
}

export function createBuildingDamage(scene,town,metro,drive,ground){
 const world=drive.world,small=handheld
 const island={site:town,x:0,y:0,z:0,obstacles:town.obstacles}
 const shell=new T.Group(),dust=new T.Group(),debris=[],pending=[]
 shell.name='结构破坏 · 屋面、承重墙与剥落物';shell.visible=false
 scene.add(shell);shell.add(dust)
 const lining=new T.MeshStandardMaterial({vertexColors:true,roughness:.97})
 const force={},aux={},wear=new Map(),rotation=new T.Quaternion()
 let effects,event,area,bound=false,clock=0,delay=0
 function restore(q){
   q.owner.broken=false
   for(const a of q.owner.surfaces)mask(a,false)
   for(const c of q.owner.hulls)if(c.isValid())c.setEnabled(true)
 }
 // A doorway may be occupied by a pedestrian or their parked vehicle as
 // the incident clears. Remove rubble now, defer solid walls until clear.
 function occupied(q,w){
   if(!w||q.site!==(w.highland?metro.buildings?.site:town))return false
   const near=(p,r)=>p&&abs(p.x-q.x)<q.w*.5+r&&abs(p.z-q.z)<q.d*.5+r&&(p.y??q.y)<q.y+q.h+r
   return near(w,w.foot?1.2:3.6)||near(w.park,3.6)
 }
 function reopen(w){
   for(let i=pending.length-1;i>=0;i--){
     const q=pending[i]
     if(occupied(q,w))continue
     restore(q)
     pending.splice(i,1)
   }
 }
 function destroy(q,w){
   if(occupied(q,w))pending.push({site:q.site,x:q.x,z:q.z,y:q.y,w:q.w,h:q.h,d:q.d,owner:q.owner})
   else restore(q)
   for(const p of q.pieces)if(p.body.isValid())world.removeRigidBody(p.body)
   for(const a of q.draws){a.mesh.removeFromParent();a.mesh.geometry.dispose()}
 }
 function reset(w){
   reopen(w)
   for(const q of debris)destroy(q,w)
   shell.visible=false;event=area=null
   wear.clear();debris.length=0;delay=clock=0
 }
 function fracture(q){
   const {owner,hit:f}=q
   const rng=dice(q.x,q.z)
   Object.assign(q,breakShell(q,lining,rng))
   if(!q.pieces.length)return
   q.age=0;q.site=area.site
   owner.broken=true
   for(const a of owner.surfaces)mask(a,true)
   for(const c of owner.hulls)if(c.isValid())c.setEnabled(false)
   for(const a of q.draws)shell.add(a.mesh)
   const wind=['vortex','cyclone','wind'].includes(f.kind)
   const roofLoss=wind&&f.structural<.72
   for(const p of q.pieces){
     const cap=p.wall>=4,base=p.level===0&&!cap
     const outdoor=(cap?1.42:1)*(.45+.79*rng())
     const blown=wind||f.shock>.28
     const push=(blown?1.45+f.shock*6.8:f.cut>.41?-2.2:.76+f.quake*2.15)*outdoor
     // Wind can peel off the roof, but the reinforced backing and the
     // full masonry panels have much less area per kg than loose tiles.
     const impulse=wind?.018:.112
     const vx=p.nx*push+f.ax*impulse+f.fx*.33
     const vz=p.nz*push+f.az*impulse+f.fz*.33
     const vy=(cap&&wind?min(.88,f.lift*.025):f.shock*4.11)+rng()*.8-f.cut*3.58
     p.release=(base?wind?.44:0:wind?0:.32)+rng()*.24
     p.fixed=roofLoss&&base
     p.velocity={x:vx,y:vy,z:vz}
     const spin=(.61+rng()*.9)*(rng()<.29?-1:1)
     p.spin={x:p.nz*spin+.61*(rng()-.5),y:.88*(rng()-.5),z:-p.nx*spin+.93*(rng()-.5)}
     const desc=R.RigidBodyDesc.fixed().setTranslation(p.x,p.y,p.z)
       .setLinearDamping(.2).setAngularDamping(.72).setCcdEnabled(f.shock>.4||wind)
     p.body=world.createRigidBody(desc)
     world.createCollider(R.ColliderDesc.cuboid(.49*p.sx,.49*p.sy,.49*p.sz)
       .setFriction(.87).setRestitution(.14).setDensity(cap?935:1680),p.body)
     p.last=null;p.dirty=true
   }
   q.clouds=Array.from({length:small?34:61},(_,i)=>{
     const a=rng()*6.283,s=.46+rng()*.76
     const spread=rng()*.7+.61,r=.45+.94*rng()
     return {x:q.x+cos(a)*q.w*s*.54,z:q.z+sin(a)*q.d*s*.54,
       y:q.y+(.15+rng()*.74)*q.h*+(i%4===0),dx:cos(a)*spread,dz:sin(a)*spread,
       seed:rng(),delay:rng()*(i%4===0?.44:1.25)+.04,r,a}
   })
   effects??=hazardShapes(dust)
   debris.push(q)
 }
 function walk(w,e,t){
   if(debris.length>=(small?4:7))return
   const lots=[],seen=new Set()
   for(const o of area.obstacles){
     const owner=structureOf(o)
     if(!owner||owner.broken||!owner.surfaces.length||seen.has(owner))continue
     const dx=o.x+area.x-w.x,dz=o.z+area.z-w.z
     if(abs(dx)>86||abs(dz)>86||o.w>125||o.d>125||min(o.w,o.d)<2.2||o.h<2.5)continue
     const q=sample(o,area)
     if(abs(q.y-w.y)>85)continue
     q.range=hypot(dx,dz)-.34*(dx*cos(w.a||0)+dz*sin(w.a||0))
     lots.push(q);seen.add(owner)
   }
   lots.sort((a,b)=>a.range-b.range)
   let pick
   for(const q of lots.slice(0,26)){
     const f=q.hit=loading(e,q)
     const weak=dice(q.x,q.z)(),limit=.34+.19*weak
     if(f.structural<limit*.48)continue
     const fatigue=(wear.get(q.owner)||0)+t*max(0,f.structural-limit*.5)*(f.kind==='burn'?.52:1)
     wear.set(q.owner,fatigue)
     if(f.shock>.51||fatigue>.4+weak*.92||f.structural>limit+.34){
       if(!pick||q.range<pick.range)pick=q
     }
   }
   if(!pick||delay>0)return
   fracture(pick)
   delay=.31+.17*dice(pick.z,pick.x)()
 }
 function move(q,dt,e){
   q.age+=dt
   for(const p of q.pieces){
     if(p.fixed)continue
     const b=p.body
     if(!p.loose){
       if(q.age<p.release)continue
       b.setBodyType(R.RigidBodyType.Dynamic,true);b.setLinvel(p.velocity,true);b.setAngvel(p.spin,true)
       p.loose=true
     }
     const pos=b.translation(),v=b.linvel()
     // A travelling ground patch can leave outlying lots. Stop a lost
     // fragment on the terrain even after its contact mesh is streamed out.
     if(pos.y<q.y-.3){
       const h=ground(pos.x,pos.z)
       if(pos.y<h-.14){
         b.setTranslation({x:pos.x,y:h+.27,z:pos.z},true)
         b.setLinvel({x:v.x*.31,y:0,z:v.z*.31},true)
       }
     }
     // A turning point in flight is not rest. Require sustained low
     // linear and angular velocities in contact, or Rapier sleep.
     const spin=b.angvel()
     if(q.age>3&&hypot(v.x,v.y,v.z)<.19&&hypot(spin.x,spin.y,spin.z)<.14){
       let contact=false
       world.contactPairsWith(b.collider(0),()=>{contact=true})
       p.still=contact?(p.still||0)+dt:0
     }else p.still=0
     if(b.isSleeping()||p.still>.71){
       p.fixed=true;b.setBodyType(R.RigidBodyType.Fixed,true)
       continue
     }
     const f=impactAt(e,pos.x,pos.y-p.sy*.5,pos.z,aux)
     const a=bodyForce(f,v.x,v.y,v.z,b.mass(),p.sy,force)
     const k=b.mass()*dt
     const wind=f.kind==='vortex'||f.kind==='cyclone'||f.kind==='wind'
     const kx=wind?min(.115,2.62/max(1,hypot(a.x,a.z))):1
     const up=wind?min(1.12,(a.y+9.81)*.066):a.y+9.81
     b.applyImpulse({x:k*a.x*kx,y:k*up,z:k*a.z*kx},true)
     if(!p.hit&&p.prevVy< -1.85&&v.y-p.prevVy>1.4){
       p.hit={...pos,age:q.age,power:min(-p.prevVy/9,1.32)}
     }
     p.prevVy=v.y
   }
 }
 function step(d,dt,e,active){
   const w=d.world
   if(pending.length)reopen(w)
   if(!e||!active||!w){if(event)reset(w);return}
   if(w.warm||w.inside)return
   if(!bound){bindTown(town,world);bound=true}
   const next=w.highland?metro.buildings:island
   if(!next){if(event)reset();return}
   if(area&&(area.site!==next.site||abs(next.x-area.x)>.02||abs(next.z-area.z)>.02)||event&&event!==e&&!e.chain)reset(w)
   area=next;event=e
   delay-=dt;clock+=dt
   if(clock>=.085){walk(w,e,clock);clock=0}
   for(const q of debris)move(q,dt,e)
 }
 function plume(q){
   const f=q.hit,t=q.age,fire=f.heat>.31,wet=f.scour>.43
   const c=fire?.118:wet?.86:.51
   for(const s of q.clouds){
     const a=t-s.delay
     if(a<0)continue
     const speed=min(4.2,a)*(.93+f.shock*2.27),x=s.x+s.dx*speed,z=s.z+s.dz*speed
     if(a<6){
       const u=1-a/6,k=s.r*(1.21+min(3,a)*2.14)
       effects.puff(s.seed<.5?0:1,x+a*f.wx*.086,s.y+a*.91+s.seed*.54,z+a*f.wz*.086,
         k*1.4,k,s.a+a*.4,c,c*(wet?1.08:.89),c*(wet?1.18:.75),.53*u*u)
     }
     // Only small spall and stripped tiles can follow the rising core.
     if(a<3&&s.seed>.69&&f.swirl>.14){
       const k=sin(a*1.048),r=(2.6+s.r*2.7)*k
       effects.block(x+cos(s.a+4*a)*r+a*f.wx*.094,s.y+f.swirl*k*(4+8*s.r),z+sin(s.a+4*a)*r+a*f.wz*.094,
         s.r*.22,a*8.15,.31,.19,.12,.18)
     }
     const v=a*(2.5+s.seed*5.1),h=max(q.y+.083,s.y+v-4.905*a*a),l=min(a,.93+s.seed)*3.6
     effects.block(s.x+s.dx*l,h,s.z+s.dz*l,s.r*(.14+.24*s.seed),s.a+min(1.28,a)*4.1,
       .22*s.r,.186*s.r,.145*s.r,.24+s.seed*.67)
   }
 }
 function render(d,camera,warming){
   shell.visible=!!d?.world&&!warming&&!d.world.inside&&debris.length>0
   if(!shell.visible)return
   effects.start(camera)
   for(const q of debris){
     plume(q)
     for(const p of q.pieces){
       const hit=p.hit
       if(hit&&q.age-hit.age<2.83){
         const t=q.age-hit.age,k=2.61+t*3.42
         effects.puff(0,hit.x,hit.y*.39+q.y*.61+t*.69,hit.z,k*1.42,k*.83,p.y,.58,.5,.42,hit.power*(1-t/2.83)*.81)
       }
       p.dirty=!p.fixed||!p.last
       if(!p.dirty)continue
       const pos=p.body.translation()
       p.matrix.makeRotationFromQuaternion(rotation.copy(p.body.rotation()));p.matrix.setPosition(pos.x,pos.y,pos.z)
       p.last=p.fixed
     }
     for(const draw of q.draws)draw.sync()
   }
   effects.commit()
 }
 function stats(){
   let bodies=0,moving=0
   for(const q of debris)for(const p of q.pieces){bodies++;if(!p.fixed&&p.loose)moving++}
   return {buildings:debris.length,bodies,moving}
 }
 return {step,stats,reset,render}
}
