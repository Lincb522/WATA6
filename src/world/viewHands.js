import * as T from 'three'
import {sampleSwim,swimHand} from '../swimStroke.js'
import {gunFor} from './armoryData.js'
import {handSurface} from '../handSurface.js'
import {bindFingers,fingerRig} from '../fingerRig.js'
import {materialCut} from '../frogCloset.js'
import {createWeaponModel} from './equipment.js'

const {sin,cos,PI,max,min}=Math
const V=(...v)=>new T.Vector3(...v)
const {smoothstep:smooth,lerp:mix}=T.MathUtils
const brown=0x765236,gold=0xffc54b

// A longitudinal fabric strip keeps the cuff edge straight while the elbow
// stretches a coarse, diagonally sampled section of the surface. The first
// texel is white and is used by the entire hand and all short sleeves.
function fabric(){
 const rows=256,data=new Uint8Array(rows*4).fill(255)
 const map=new T.DataTexture(data,1,rows),base=new T.Color(),trim=new T.Color(),thread=new T.Color(),tint=new T.Color()
 map.minFilter=map.magFilter=T.LinearFilter
 function update([cloth,rib,seam,cover]){
   data.fill(255)
   if(cover>.74){
     base.set(cloth);trim.set(rib);thread.set(seam)
     for(let i=1;i<rows;i++){
       const u=i/rows-.213
       if(u<=0)continue
       const edge=1-smooth(u,.056,.064)
       tint.copy(base).lerp(trim,.83*edge)
       if(u>.081&&u<.092)tint.lerp(thread,.61)
       tint.multiplyScalar(1-.26*(1-smooth(u,0,.021))-.27*expFold(u,.108))
       data[4*i]=min(255,Math.round(255*tint.r))
       data[4*i+1]=min(255,Math.round(255*tint.g))
       data[4*i+2]=min(255,Math.round(255*tint.b))
     }
   }
   map.needsUpdate=true
 }
 return {map,update}
}
const expFold=(u,center)=>Math.exp(-((u-center)**2)*2500)

// Local +X is forwards along the bore, +Z is right. The relaxed palm faces
// inwards, with a shorter outside digit and a thumb on the upper edge.
function relaxedPalm(){
 return {
   relaxed:true,wrist:[-.043,-.010,-.012],
   pads:[[.019,-.004,-.011,.088,.073,.039,.20,.07],[-.012,.011,.004,.054,.051,.034,.53],
     [.043,-.023,.006,.062,.042,.029,-.32]],
   digits:[
     [[.022,.036,-.013,.031],[.083,.044,-.012,.025],[.126,.049,-.006,.021],[.157,.048,.004,.019],[.175,.046,.013,.021]],
     [[.038,-.004,-.014,.032],[.093,-.004,-.009,.026],[.136,-.005,.001,.021],[.168,-.007,.013,.020],[.187,-.009,.024,.022]],
     [[.023,-.042,-.013,.030],[.076,-.049,-.006,.024],[.109,-.057,.005,.020],[.136,-.060,.018,.018],[.151,-.061,.029,.020]],
     [[-.015,.013,.007,.035],[.012,.039,.031,.030],[.051,.064,.047,.023],[.085,.075,.054,.022]]
   ]
 }
}
function swimPalm(){
 return {
   swim:true,relaxed:true,wrist:[-.045,-.010,-.012],
   pads:[[.019,-.004,-.011,.088,.073,.039,.24,.09],[-.012,.011,.004,.054,.051,.034,.60],
     [.043,-.023,.012,.062,.042,.029,-.32]],
   digits:[
   ...[1,0,-1].map(j=>{
     const y=j*.059-.003,d=.013*j*j+(j<0?.017:0)
     return [[.026,y*.61,-.012,.03],[.081,y*.84,-.011,.025],[.144-d,y,.001,.019],[.179-d,y*1.09,.014,.02]]
   }),
   [[-.015,.013,.007,.034],[.021,.063,.027,.028],[.048,.097,.046,.022],[.071,.119,.064,.022]]
   ]
 }
}
function triggerPalm(heavy){
 const x=heavy?.095:.089,y=heavy?.039:.046
 return {
   wrist:[-.069,-.059,.099],trigger:true,
   pads:[[-.023,-.022,.071,.082,.080,.038,.18,-.02],[-.056,.005,.048,.043,.057,.040,.04],
     [-.053,-.042,.059,.049,.044,.044,-.34]],
   digits:[
     [[.011,.022,.072,.032],[.047,y-.002,.074,.023],[x-.005,y+.003,.055,.019],[x+.012,y,.025,.018],[x+.013,y-.006,-.009,.017]],
     [[-.021,-.014,.075,.035],[.028,-.015,.069,.03],[.059,-.018,.042,.027],[.067,-.019,.001,.025],[.058,-.019,-.029,.024],[.036,-.018,-.049,.024]],
     [[-.033,-.061,.07,.03],[.014,-.069,.066,.026],[.046,-.07,.042,.024],[.054,-.068,.004,.022],[.047,-.064,-.031,.022],[.026,-.06,-.05,.021]],
     heavy?
       [[-.044,-.021,.058,.037],[-.084,-.039,.037,.031],[-.108,-.037,-.017,.026],[-.093,-.025,-.061,.023],[-.045,.002,-.074,.023]]:
       [[-.05,.009,.054,.039],[-.073,.024,.019,.034],[-.074,.033,-.022,.03],[-.054,.041,-.053,.026],[-.008,.051,-.065,.023],[.024,.053,-.064,.023]]
   ]
 }
}
// The left pump hand cups a thick wooden fore-end. The bat is thinner and
// is held in the opposite hand, so both the arc and the thumb are different.
function handlePalm(pump){
 const s=pump?-1:1,r=pump?.066:.031
 const digits=[-1,0,1].map(j=>{
   const x=j*.05,t=.022+.001*j
   return [[x*.8,-r+.006,s*.046,t+.01],[x,-r-.019,s*.012,t+.004],
     [x+.002,-r-.013,-s*(r*.67),t+.001],[x+.001,-r*.47,-s*(r+.015),t],
     [x-.003,r*.29,-s*(r+.017),t-.002],[x-.008,r*.72,-s*(r+.004),t]]
 })
 digits.push(pump?
   [[-.044,-.042,-.071,.036],[-.025,-.009,-.089,.028],[.02,.02,-.089,.024],[.08,.025,-.082,.022],[.111,.02,-.08,.023]]:
   [[-.021,-.013,.06,.038],[.023,.026,.058,.031],[.056,.049,.031,.025],[.067,.05,-.008,.022],[.065,.033,-.041,.023]])
 return {
   wrist:pump?[-.068,-.106,-.065]:[-.063,-.035,.079],
   handle:true,pump,
   pads:[[0,-r*.86,s*.053,.087,.041,.049,0,0,s*.29],[-.008,-r*.52,s*(r+.022),.076,.05,.032]],
   digits
 }
}

// Bake the wrist and a short, straight section of the forearm into the SAME
// surface as the digits. Stretch only this tail along a curved elbow path.
// The two sides of the wrist share vertices, tangents and colour at all poses.
function sculpt(parent,skin,pose,name){
 const {pads,digits,wrist,trigger,relaxed}=pose
 // The line from the middle knuckle to the heel defines the neutral
 // wrist. Measure it on this sculpt before mirroring or posing the fingers.
 const base=V(...wrist),axis=base.clone().sub(V().fromArray(digits[1][1])).normalize()
 const hub=base.clone().addScaledVector(axis,.064)
 const span=.124,end=hub.clone().addScaledVector(axis,span),r=.057
 const g=handSurface({pads,digits:[...digits,[[...wrist,r],[...end.toArray(),r]]],resolution:trigger?65:relaxed?62:pose.pump?60:58,blend:.014})
 const mesh=new T.Mesh(g,skin)
 mesh.name=name
 parent.add(mesh)
 const {position:p,normal:n,uv}=g.attributes
 p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage)
 const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3)
 g.setAttribute('color',rgb)
 const tail=[],dark=new T.Color(brown),butter=new T.Color(gold)
 const mode=trigger?'trigger':pose.swim?'swim':relaxed?'free':'grip'
 const lockAt=hub.dot(axis)-.011
 bindFingers(g,digits,mode,v=>v.dot(axis)>lockAt)
 mesh.updateMorphTargets()
 const radial=V(),normal=V(),tangent=V(),reach=V(),delta=V(),q=new T.Quaternion(),colour=new T.Color()
 const across=V().crossVectors(axis,V(0,1,0)).normalize(),vertical=V().crossVectors(across,axis)
 const padColour=new T.Color(0xa36638),clothShade=new T.Color()
 for(let i=0;i<p.count;i++){
   radial.fromBufferAttribute(p,i).sub(hub)
   const a=radial.dot(axis)
   radial.addScaledVector(axis,-a)
   uv.setXY(i,.5,0)
   if(a>0&&radial.length()<r+.008){
     const u=min(1,a/span)
     const angle=Math.atan2(vertical.dot(radial),across.dot(radial))
     // Broad, slightly flattened wrist, tapered flexors and a soft elbow.
     // Keep the cross section continuous with the palm at u=0.
     const muscle=smooth(u,.04,.55)*(1-smooth(u,.64,.99))
     const contour=1+.46*smooth(u,0,.48)+.31*smooth(u,.26,.74)+muscle*(.14+.084*cos(2*angle+.7*u))
     const offset=radial.clone().multiplyScalar(contour).addScaledVector(axis,max(0,a-span))
     uv.setY(i,u)
     tail.push({i,u,offset,angle,normal:V().fromBufferAttribute(n,i)})
   }
   // A soft boundary from yellow wrist to umber digits. Shading under the
   // fingertip pads makes the grasp readable without another material pass.
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const pad=relaxed?smooth(z,.022,.085):trigger?smooth(-z,.013,.067):smooth(y,0,.055)
   const crease=relaxed?smooth(x,.066,.095)*(1-smooth(x,.12,.16)):0
   colour.copy(dark).lerp(padColour,pad*.73).lerp(butter,smooth(a,-.075,.047)*.27)
   colour.multiplyScalar(.97+.12*n.getY(i)-.12*crease+.016*cos(436*x+71*y)*sin(238*z))
   rgb.setXYZ(i,colour.r,colour.g,colour.b)
 }
 let covered
 function deform(target,clothes,female){
   const long=materialCut(clothes,female)[3]>.74
   if(covered!==long){
     covered=long
     for(const v of tail){
       const {u,i,angle}=v
       const start=long?.213:1.1
       const arm=smooth(u,start-.048,start+.026)
       const cuff=arm*(1-smooth(u,start+.09,start+.16))
       const rib=.5+.5*sin(18*angle+.7)
       v.size=1+.14*arm+cuff*(.055+.035*rib)+.041*arm*sin(28*u+.9*cos(3*angle))
       colour.copy(dark).lerp(butter,.185+.815*smooth(u,0,.184))
       if(arm){
         const shade=.97+cuff*(.11*rib-.06)
         colour.lerp(clothShade.setScalar(shade),arm)
       }
       colour.multiplyScalar(1-.14*arm+.064*cos(angle-.91)-.19*arm*sin(28*u+.9*cos(3*angle)))
       rgb.setXYZ(i,colour.r,colour.g,colour.b)
     }
     rgb.needsUpdate=true
   }
   reach.subVectors(target,hub)
   const len=reach.length()
   // The wrist correction has already put the elbow within a small
   // cone. Carry this tangent through the heel and blend down the forearm.
   delta.copy(axis).multiplyScalar(len).sub(reach)
   for(const v of tail){
     const {u,i}=v
     tangent.copy(reach).addScaledVector(delta,(1-u)*(1-3*u)).normalize()
     q.setFromUnitVectors(axis,tangent)
     radial.copy(v.offset).multiplyScalar(v.size).applyQuaternion(q)
       .add(hub).addScaledVector(reach,u).addScaledVector(delta,u*(1-u)*(1-u))
     normal.copy(v.normal).applyQuaternion(q)
     p.setXYZ(i,radial.x,radial.y,radial.z);n.setXYZ(i,normal.x,normal.y,normal.z)
   }
   p.needsUpdate=n.needsUpdate=true
 }
 return {mesh,deform,axis,base,handle:pose.handle,relaxed}
}
function hand(parent,left,map){
 const root=new T.Group(),skin=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.66})
 root.name=left?'Support hand':'Primary hand'
 parent.add(root)
 const poses=left?[sculpt(root,skin,relaxedPalm(),'Relaxed palm'),null,sculpt(root,skin,handlePalm(true),'Pump grasp')]:
   [sculpt(root,skin,handlePalm(false),'Bat grasp'),sculpt(root,skin,triggerPalm(false),'Pistol grasp'),sculpt(root,skin,triggerPalm(true),'Shotgun grasp')]
 const swim=sculpt(root,skin,swimPalm(),'Swim palm')
 const free=left?poses[0]:sculpt(root,skin,relaxedPalm(),'Relaxed palm')
 if(!left)poses.push(free)
 poses.push(swim)
 const fingers=fingerRig(left?-1:1)
 const target=V(),inverse=new T.Quaternion(),swing=new T.Quaternion()
 const neutral=V(),toElbow=V(),heel=V(),offset=V()
 function solve(active,elbow,w){
   // A rigid grip can roll on the shaft but must not detach from it.
   // Find the nearest roll in its transverse plane before solving the elbow.
   const {axis,base,handle,relaxed}=active
   const {position,quaternion,scale}=root
   toElbow.subVectors(elbow,position)
   if(handle){
     offset.copy(toElbow).applyQuaternion(inverse.copy(quaternion).invert())
     const cross=axis.y*offset.z-axis.z*offset.y
     const dot=axis.y*offset.y+axis.z*offset.z
     root.rotateX(1.28*Math.tanh(Math.atan2(cross,max(.04,dot))*.76))
   }
   // Preserve pronation. The unconstrained hand and elbow share the
   // correction so a recovering arm still leads with the elbow. Mirrored
   // left/right hands use a signed local scale, never a mirrored quaternion.
   neutral.copy(axis).multiply(scale).normalize().applyQuaternion(quaternion)
   if(relaxed){
     const share=w.swimming?.63:.59
     offset.copy(neutral).lerp(toElbow.normalize(),share).normalize()
     swing.setFromUnitVectors(neutral,offset)
     quaternion.premultiply(swing)
     neutral.copy(offset)
   }
   heel.copy(base).multiply(scale).applyQuaternion(quaternion).add(position)
   toElbow.subVectors(elbow,heel)
   const length=max(.268,toElbow.length())
   toElbow.normalize()
   const bend=neutral.angleTo(toElbow),limit=w.swimming?.18:relaxed?.115:.236
   // Soft limit avoids a kink in angular velocity at catch or maximum ADS.
   const fraction=bend>1e-6?limit*Math.tanh(bend/limit)/bend:1
   offset.copy(neutral).lerp(toElbow,fraction).normalize()
   target.copy(heel).addScaledVector(offset,length)
   inverse.copy(quaternion).invert()
   target.sub(position).applyQuaternion(inverse).divide(scale)
 }
 function animate(w,elbow,clothes,female,curl){
   const active=w.swimming?swim:w.weapon<0||w.holstered?free:poses[w.weapon]||poses[0]
   for(const pose of poses)if(pose)pose.mesh.visible=active===pose
   solve(active,elbow,w)
   active.deform(target,clothes,female)
   const loose=w.swimming||w.holstered||w.weapon<0||left&&w.weapon!==2
   fingers(active.mesh,loose?curl:.54+.42*max(w.recoil||0,w.swing||0),w.pull??w.recoil??0)
 }
 return {root,animate}
}
export function viewHands(scene){
 const rig=new T.Group();rig.name='First-person arms';rig.visible=false;scene.add(rig)
 const cuff=fabric(),weapon=createWeaponModel(rig),gun=weapon.root,hands=[hand(rig,false,cuff.map),hand(rig,true,cuff.map)]
 let dress
 // Keep some diffuse sky response on the close metalwork at sunset.
 const palette=new Map()
 gun.traverse(o=>{
   if(!o.isMesh||!o.material.isMeshStandardMaterial)return
   const m=o.material
   if(!palette.has(m)){
     const finish=m.clone()
     finish.color.multiplyScalar(1.34)
     finish.metalness*=.72
     finish.emissive.set(0x101620)
     palette.set(m,finish)
   }
   o.material=palette.get(m)
 })
 const start=V(),muzzle=V(),eject=V(),relaxed=V(),looseRotation=new T.Quaternion(),pose=new T.Euler()
 rig.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false}})
 // Resolve arm swing from actual travel. A short critically damped response
 // lets the wrist finish a step through a stop, reversal or new stride phase.
 const elbow=V(),motion={wave:0,wrist:0,run:0,shift:0,rise:0}
 const rate={wave:0,wrist:0,run:0,shift:0,rise:0}
 let previous,clock,dt
 function follow(name,target,hz){
   if(!dt){rate[name]=0;motion[name]=target;return}
   const delta=motion[name]-target,slope=rate[name]+hz*delta,attenuation=Math.exp(-hz*dt)
   motion[name]=target+(delta+dt*slope)*attenuation
   rate[name]=(rate[name]-dt*hz*slope)*attenuation
 }
 function stridePose(w){
   const time=w.time||0,step=w.stride||0,a=w.a||0
   const vx=w.moveVX||0,vz=w.moveVZ||0,speed=Math.hypot(vx,vz)
   const pace=min(1,w.viewSpeed??w.pace??speed/3.2)
   const forward=speed>.02?(cos(a)*vx+sin(a)*vz)/speed:1
   const side=speed>.02?(cos(a)*vz-sin(a)*vx)/speed:0
   const direction=forward+.24*Math.abs(side)
   const amplitude=pace*(1-.34*(w.crouch||0))*direction
   const elapsed=time-clock
   if(w===previous&&elapsed===0)return
   dt=w===previous&&elapsed>0&&elapsed<.18?elapsed:0
   previous=w;clock=time
   follow('wave',cos(step+.86)*amplitude,34)
   follow('wrist',cos(step+.63)*amplitude,29)
   follow('run',pace*(w.sprint||0),20)
   follow('shift',pace*side+.62*(w.sideLean||0)+1.24*(w.sway||0),19)
   follow('rise',.037*(w.land||0)+(w.airborne?.024*max(-1,min(1,-(w.vy||0)*.19)):0),29)
 }
 // Hands hang below the chest. A bent elbow lifts the returning hand,
 // followed by the wrist. Looking down reveals more of the resting arms.
 function naturalHand(w,camera,s,carrying){
   const t=w.time||0,wave=s*motion.wave,wrist=s*motion.wrist,run=motion.run
   const reach=smooth(t-(w.collectAt??-2),0,.49),grab=s<0?sin(PI*reach):0
   const breath=sin(t*2.48+s*.31),draw=carrying?0:w.draw||0
   const view=max(-.42,min(.65,(w.aim??.1)-.1))*(carrying?.26:.61)
   const c=cos(view),v=sin(view),span=min(1,1.24*camera.aspect)
   const advance=.41+(.091+.019*run)*wave+.144*grab-.024*draw
   const lift=.026*wave+.028*wave*wave+.036*run+.034*wrist*run
   const swing=carrying?w.swing||0:0
   const y=(carrying?-.249:-.274)+lift+motion.rise+.004*breath-.095*draw-.15*swing-.018*grab
   const x=advance-.039*swing
   relaxed.set(x*c-y*v,x*v+y*c,
     (s*(.299-.025*wave-.022*run+.028*swing-.174*grab)-.031*motion.shift)*span)
   const tilt=-.82+.14*wrist+.33*run+.081*wave+.23*grab+view
   looseRotation.setFromEuler(pose.set(-s*(.54-.046*wave-.19*run+.38*grab),
     s*(-.19+.063*wrist+.116*run)+.066*motion.shift-.43*grab,tilt,'YXZ'))
   // Constrain the forearm length as the elbow follows the hand through
   // the arc. Keep the two elbows clear of the body on the backswing.
   const ey=-.399+.047*run+.021*wave+.019*motion.rise
   const ez=s*(.371-.022*wave)-.018*motion.shift
   const dy=ey-y,dz=ez-relaxed.z,ex=x-Math.sqrt(max(.062,.395*.395-dy*dy-dz*dz))
   elbow.set(ex*c-ey*v,ex*v+ey*c,ez)
   const pickup=s<0?.73*smooth(reach,.31,.57)*(1-smooth(reach,.7,1)):0
   return .055+.017*breath+.034*wrist+.094*run+pickup
 }
 function freeHands(w,camera,outfit,female){
   w.viewMuzzle=w.viewEject=null;w.viewWeapon=-1
   for(let i=0;i<2;i++){
     const h=hands[i],s=i?-1:1
     const curl=naturalHand(w,camera,s,false)
     h.root.position.copy(relaxed)
     h.root.quaternion.copy(looseRotation)
     h.root.scale.set(.603,.603,-s*.603)
     h.animate(w,elbow,outfit,female,curl)
   }
 }
 const swimState={},palmState={}
 function swim(w,camera,outfit,female){
   // Keep the same catches, propulsion and recovery as the external IK.
   // Project into a shorter eye-space volume so that the wrist cannot
   // hit the near plane when the palm passes the chest or the goggles.
   const state=sampleSwim(w,swimState)
   const {phi,out,pull,drive,crawl,breath,climb,dive}=state
   const span=min(1,.97*camera.aspect)
   const glance=max(-.23,min(.48,(w.aim??.16)-.16))*.49
   const c=cos(glance),v=sin(glance)
   w.viewMuzzle=w.viewEject=null;w.viewWeapon=-1
   for(let i=0;i<2;i++){
     const h=hands[i],s=i?-1:1
     const palm=swimHand(state,s,palmState)
     // Resolve the wrist in the swimmer's tilted frame. Ascent rotates
     // the whole stroke rather than applying a second vertical offset.
     const dx=palm.x-state.x,dy=palm.y-state.y
     const reach=dx*state.cos+dy*state.sin
     const lift=dy*state.cos-dx*state.sin
     const spread=s*(palm.z-state.z)
     const {phase,recovery,sweep,cup}=palm
     const returnArm=crawl*recovery
     const wide=out*drive*(1-crawl)
     const beat=sin(2*phi+s*.372),pivot=cos(2*phi+s*.372)
     const x=mix(.301+.346*reach,.107+.36*reach,drive)+.036*drive*pull*(1-crawl)
     let y=mix(-.279+.345*lift,-.155+.276*lift,drive)-.009*breath
     let z=mix(.042+.302*spread,.054+.386*spread,drive)
     // On the catch the palm faces back and scoops, then the elbow
     // clears the surface before the fingers lead into the next glide.
     const enter=smooth(phase,.76,.89)*(1-smooth(phase,.899,1))*crawl
     const roll=mix(1.18+.32*beat,1.43,drive)-.57*wide-.23*sweep-.63*returnArm
     const pan=mix(.24*pivot,.081*crawl,drive)-.32*wide+(.24-.49*crawl)*sweep+.23*returnArm
     const tilt=mix(-.15+.19*pivot,-.053,drive)-(.41+.41*crawl)*sweep-.13*wide-.44*returnArm-.24*enter+.24*climb-.06*dive
     const ey=mix(-.274,-.305,drive)+.064*wide-.041*sweep+.303*returnArm+.082*climb
     const ez=(mix(.313,.289,drive)+.186*wide+.066*sweep+.19*returnArm)*span
     y+=climb*(.097-.161*pull)-.007*dive-.051*returnArm+.031*wide
     z=(z+.068*returnArm)*span
     const ex=x-Math.sqrt(max(.067,.426**2-(y-ey)**2-(z-ez)**2))
     h.root.position.set(x*c-y*v,x*v+y*c,s*z)
     h.root.rotation.set(-s*roll,s*pan,tilt+glance,'YZX')
     h.root.scale.set(.639,.639,-s*.639)
     elbow.set(ex*c-ey*v,ex*v+ey*c,s*ez)
     h.animate(w,elbow,outfit,female,cup+.11*wide)
   }
 }
 function present(w,camera,outfit,female){
   const stow=w.boarding||w.bodyImpact||w.portrait
   const unarmed=w.holstered||w.weapon===-1
   weapon.update(stow||w.swimming||unarmed?null:w)
   if(stow||!gun.visible&&!w.swimming&&!unarmed){
     w.viewMuzzle=w.viewEject=null;w.viewWeapon=-1
     rig.visible=false;return
   }
   rig.visible=true
   const cloth=materialCut(outfit,female)
   if(cloth!==dress){dress=cloth;cuff.update(cloth)}
   rig.position.copy(camera.position)
   rig.quaternion.copy(camera.quaternion);rig.rotateY(PI/2)
   // Scale the whole view assembly about the eye so it cannot stick through
   // ordinary wall cover. Projectile traces still test the eye-to-muzzle span.
   rig.scale.setScalar(.52)
   if(!w.swimming)stridePose(w)
   else previous=null
   if(w.swimming||unarmed){
     if(w.swimming)swim(w,camera,outfit,female)
     else freeHands(w,camera,outfit,female)
     rig.updateMatrixWorld(true)
     return
   }
   const bat=w.weapon===0,heavy=w.weapon===2
   const arm=gunFor(w.weapon,w.armKey),thrust=arm.action==='thrust',chop=arm.action==='chop'
   const loading=w.loading||0,ads=(w.ads||0)*(1-loading)
   const free=1-ads,pace=(w.viewSpeed||0)*free,run=(w.sprint||0)*free
   const kick=w.recoil||0,swing=w.swing||0,phaseWalk=w.stride||0,t=w.time||0
   const draw=w.draw||0,lean=free*(w.sideLean||0),crouch=(w.crouch||0)*free
   const fall=w.airborne?min(1,max(-1,-(w.vy||0)*.185))*free:0
   const reach=smooth(t-(w.collectAt??-2),0,.49)
   const grab=sin(PI*reach)*free
   const stride=sin(phaseWalk+.26)*pace
   const slash=swing*(w.combo===2?-.067:w.combo===3?.054:0)
   const scale=bat?(arm.two?.482:.60):heavy?.50:.575
   const bob=.012*sin(2*phaseWalk-.4)*pace+.0038*sin(t*3.1)*free-.019*stride
   const x=mix(bat?.40:heavy?.36:.41,heavy?.33:.42,ads)
   const y=mix(bat?-.184:heavy?-.179:-.171,-weapon.sight.y*scale-.005,ads)
   const z=mix(bat?.226:heavy?.19:.166,0,ads)
   const drift=(.014*stride-.09*(w.sway||0)-.026*lean)*free
   gun.scale.setScalar(scale)
   gun.position.set(x-kick*.04-run*.035+(thrust?.229:.056)*swing+.153*loading-.028*stride-.041*draw,
     y+bob-run*.056+(heavy?.109:.08)*loading+.021*(w.land||0)+.035*swing+.058*free*(w.pitchLag||0)
       -.226*draw+.018*crouch+.032*fall+slash-.046*grab,
     (z+drift-.034*loading-.207*swing+.042*draw)*min(1,1.26*camera.aspect))
   gun.rotation.set((bat?.32:.071)*free+loading*(heavy?.57:.39)+run*.37-.079*lean+.031*stride,
     bat?thrust?-.023+.177*swing:chop?-.165+.297*swing:-.16+swing*1.18:.092*free+loading*(heavy?.24:.10)+run*.34,
     (bat?(thrust?.475-.5*swing:chop?1.29-1.52*swing:1.06-1.12*swing)+.07*stride+slash*3:.023*free+kick*(heavy?.164:.108)+loading*.13-.11*run)
     -.46*draw+.048*fall+.024*stride,'YXZ')
   gun.updateMatrix()
   for(let i=0;i<2;i++){
     const h=hands[i]
     let curl=0
     h.root.position.set(0,0,0)
     h.root.quaternion.copy(gun.quaternion)
     h.root.scale.setScalar(scale)
     if(i){
       const phase=w.reloadProgress||0,p=w.shellProgress??phase
       const feed=smooth(p,.09,.21)*(1-smooth(p,.78,.95))
       h.root.position.copy(weapon.support)
       if(heavy){
         h.root.position.x+=.038
         h.root.position.y+=.018
         h.root.position.z+=.038-.055*feed
         h.root.rotateX(-.68*feed)
       }else if(!arm.two){
         h.root.position.x-=.073
         h.root.position.z-=.023
       }
     }
     h.root.position.applyMatrix4(gun.matrix)
     const side=i?-1:1
     start.set(.059+.071*loading-side*.029*stride,-.408-(i?.076*loading:0)+.031*crouch-.026*draw,
       side*(.355-.022*ads+(i?.138*loading:0))-.036*lean)
     if(i&&!heavy&&!arm.two){
       const phase=w.reloadProgress||0
       const support=smooth(ads,.02,.9)*(1-loading)
       const load=smooth(phase,.013,.16)*(1-smooth(phase,.86,.999))
       const loose=bat?1:(1-support)*(1-load)
       curl=mix(.82,naturalHand(w,camera,-1,true),loose)
       h.root.position.x-=.012*support
       h.root.position.y-=.019*support
       h.root.position.z-=.008*support
       h.root.rotateX(-.18*support)
       h.root.position.lerp(relaxed,loose)
       h.root.quaternion.slerp(looseRotation,loose)
       start.lerp(elbow,loose)
     }
     h.animate(w,start,outfit,female,curl)
   }
   rig.updateMatrixWorld(true)
   w.viewMuzzle=muzzle.copy(weapon.muzzle).applyMatrix4(gun.matrixWorld)
   w.viewEject=eject.copy(weapon.eject).applyMatrix4(gun.matrixWorld)
   w.viewWeapon=w.weapon
 }
 return {rig,present}
}
