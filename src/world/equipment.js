import * as T from 'three'
import {gunFor} from './armoryData.js'
import {weaponPiece,weaponShape} from './weaponArt.js'

const V=(...args)=>new T.Vector3(...args)
const {sin,PI,max,min}=Math
const smooth=T.MathUtils.smoothstep
// Both views drive these same moving parts. All sockets are local to root:
// right palm at the origin, barrel along +X, up +Y, ejection to +Z.
export function createWeaponModel(parent){
 const root=new T.Group()
 root.name='Handheld'
 parent.add(root)
 const bat=weaponPiece(root,'bat'),pistol=weaponPiece(root,'pistol')
 const shotgun=weaponPiece(root,'shotgun'),fire=weaponPiece(root,'flash')
 const slide=weaponPiece(pistol,'slide'),mag=weaponPiece(pistol,'mag')
 const pump=weaponPiece(shotgun,'pump'),shell=weaponPiece(shotgun,'shell')
 const carbine=weaponPiece(root,'rifle'),loader=weaponPiece(carbine,'loader')
 carbine.visible=false
 const triggerMesh=weaponPiece(root,'trigger')
 const muzzle=V(),sight=V(),support=V(),eject=V(),trigger=V(),grip=V()
 function update(w){
   const {weapon,loading=0,recoil=0,reloadProgress=0}=w
   const sidearm=weapon===1,heavy=weapon===2,gun=sidearm||heavy
   const phase=reloadProgress||loading*.49
   const a=gunFor(weapon,w.armKey),len=a.len
   bat.visible=weapon===0;pistol.visible=sidearm;shotgun.visible=heavy&&!a.form
   carbine.visible=!!a.form
   if(weapon===0){
     bat.geometry=weaponShape(a.key)
   }else if(a.form){
     carbine.geometry=weaponShape(a.key)
     loader.geometry=weaponShape(a.key+'-mag')
     carbine.scale.x=len
   }else if(heavy){
     shotgun.scale.x=len;shotgun.geometry=weaponShape(a.key)
     pump.geometry=weaponShape(a.key==='M3'?'M3-fore':'pump')
   }else if(sidearm){
     pistol.scale.x=len;pistol.geometry=weaponShape(a.key)
     slide.geometry=weaponShape(a.key==='pistol'?'slide':a.key+'-top')
   }
   triggerMesh.visible=gun&&!a.arch
   muzzle.set(sidearm?.407*len:heavy?(a.form?1:1.25)*len:a.L||1.06,sidearm?a.design==='low'?.102:.162:heavy?a.arch?.126:a.bore==='low'?.113:.156:0,0)
   const magnified=['scope','large','auga','dot'].includes(a.optic)
   sight.set(sidearm?-.062:.033,sidearm?.226:magnified?.349:a.optic==='holo'?.28:a.form==='bull'?.295:a.form?.266:.219,0)
   trigger.set(sidearm?.083:.09,sidearm?.047:.041,0)
   triggerMesh.position.copy(trigger);triggerMesh.rotation.z=-.39*max(recoil,w.pull||0)
   eject.set(sidearm?.121:.152,sidearm?.184:.15,sidearm?.048:.06)
   if(sidearm){
     mag.visible=!a.revolver&&a.design!=='broom'
     slide.rotation.x=a.revolver?(w.shotNumber||0)*Math.PI*2/a.clip:0
     slide.position.set(a.revolver?0:-.091*(w.slide??recoil),a.revolver?.138*(1-Math.cos(slide.rotation.x)):0,a.revolver?-.138*Math.sin(slide.rotation.x)-.141*Math.sin(phase*Math.PI):0)
     eject.x+=.58*slide.position.x
     const out=smooth(phase,.1,.39)*(1-smooth(phase,.49,.78))
     mag.position.set(-.077*out,-.283*out,-.068*out*out)
     mag.rotation.z=-.2*out
     const reach=smooth(phase,0,.18)*(1-smooth(phase,.78,.94))
     const rack=smooth(phase,.73,.82)*(1-smooth(phase,.85,.99))
     support.set(.049,-.035,-.061).lerp(grip.set(-.021,-.12,-.036).add(mag.position),reach)
       .lerp(grip.set(.033+slide.position.x,.169,-.054),rack)
   }else if(a.form){
     const out=smooth(phase,.09,.34)*(1-smooth(phase,.47,.79))
     const reach=smooth(phase,.01,.2)*(1-smooth(phase,.76,.96))
     const top=a.key==='P90'
     const boom=a.stock==='bow'
     loader.visible=!a.arch||w.ammo!==0&&!(w.pull>.64)||phase>.38
     loader.rotation.set(0,0,0)
     loader.position.set(top?.047:a.key==='UZI'?-.017:a.form==='bull'?-.176:.194,top?.199+.204*out:-.053-.272*out,-.095*out)
     if(a.design==='long'){
       const shape=a.mag
       if(shape==='arrow')loader.position.set(.002+.62*recoil-.27*out,.152+.061*out,-.038-.176*out)
       else if(shape==='pan')loader.position.set(.215,.249+.247*out,0)
       else if(shape==='top'){loader.position.set(.188,.301+.265*out,0);loader.rotation.z=Math.PI}
       else if(shape==='side'||shape==='sideCurve'){loader.position.set(.229,.131,-.149-.244*out);loader.rotation.x=PI*.5}
       else if(shape==='helix')loader.position.set(.398,.012-.237*out,0)
       else if(shape==='grip'||shape==='offset')loader.position.x=shape==='grip'?-.008:.091
       else if(shape==='internal'||shape==='inner')loader.position.set(.168,.013-.232*out,-.109*out)
     }
     support.set((boom?.526:a.fore==='vert'?.439:.471)*len,boom?.074:a.fore==='vert'?-.024:.061,boom?-.01:-.041).lerp(grip.set(loader.position.x*len,loader.position.y-.038,loader.position.z-.045),boom?0:reach)
   }else if(heavy){
     pump.position.x=-.174*(w.pump||0)
     const p=w.shellProgress??phase
     const hold=smooth(p,.09,.21)*(1-smooth(p,.78,.95))
     const seat=smooth(p,.34,.71)
     shell.visible=phase>0&&p>.19&&p<.71
     shell.position.set(.05+.186*seat,-.124+.211*seat,-.113*(1-seat))
     shell.rotation.z=(1-seat)*.31
     support.set(.442+pump.position.x,.048,-.038)
       .lerp(grip.set(-.041,-.028,-.019).add(shell.position),hold)
   }else support.set(a.two?a.style==='长兵'?.417:-.206:.144,0,0)
   const flash=w.flash??smooth(recoil,.54,.75)
   fire.visible=gun&&!a.arch&&flash>.02
   fire.position.copy(muzzle);fire.rotation.x=(w.shotNumber||0)*2.72+flash
   const scale=(heavy?1.29:.88)*Math.sqrt(max(0,flash))
   fire.scale.set(scale,scale*.9,scale*.9)
 }
 root.visible=false
 return {root,update(w){root.visible=Number.isInteger(w?.weapon)&&w.weapon>=0&&w.weapon<3;if(root.visible)update(w)},
    support,muzzle,sight,eject,trigger}
}

export function equipment(parent){
 const model=createWeaponModel(parent),holder=model.root,off=V()
 const hand=[],support=[],right=[],left=[],muzzle=V(),eject=V()
 return (w,motion)=>{
   model.update(w?.foot&&!w.swimming&&!w.boarding&&!w.bodyImpact&&!w.holstered?w:null)
   if(!holder.visible){
     motion.hand=motion.support=motion.handRotation=motion.supportRotation=null
     return
   }
   const {weapon,recoil=0,swing=0,aim=0,loading=0,ads=0,pointing=0,pace=0,draw=0}=w
   const gun=weapon>0,heavy=weapon===2,arm=gunFor(weapon,w.armKey)
   const thrust=arm?.action==='thrust',chop=arm?.action==='chop',both=gun||arm?.two
   const ready=max(pointing,ads)*(1-loading)
   const x=gun?(heavy?.35:.48)+ready*.119-recoil*(heavy?.149:.077)-loading*.06:thrust?.373+.413*swing:.42+.29*swing
   const y=gun?1.474+ready*.226-.261*loading-.194*aim-.058*pace*(1-ready):1.28+.158*swing
   const z=gun?(heavy?.372:.482)-ready*(heavy?.109:.233)+loading*.112:arm?.two?.32-.19*swing:.54-.31*swing
   holder.position.set(x-.161*draw,y-.301*draw,z+.092*draw)
   if(motion.swayOffset)holder.position.add(off.fromArray(motion.swayOffset))
   const followAim=min(.67,max(-.67,w.faceGap||0))*ready
   const yaw=gun?.072*(1-ready)-followAim-(w.pan||0)*pointing+.38*loading:thrust?-.146+.16*swing:chop?-.418+.619*swing:swing*2.45-1.06
   const tilt=gun?-.094*(1-ready)-aim+((w.elevation||0)+aim)*pointing+
     (heavy?.152:.235)*recoil-.39*loading:thrust?.429-.46*swing:chop?1.26-1.46*swing:1.08-1.14*swing
   const roll=gun?(heavy?-.8:-.56)*loading-.034*recoil:0
   holder.rotation.set(roll-.13*draw,yaw-.149*draw,tilt-.516*draw,'YXZ')
   motion.hand=holder.position.toArray(hand)
   motion.support=both?off.copy(model.support).applyQuaternion(holder.quaternion).add(holder.position).toArray(support):null
   right[0]=left[0]=holder.rotation.x
   right[1]=left[1]=holder.rotation.y
   right[2]=left[2]=holder.rotation.z
   motion.handRotation=right;motion.supportRotation=both?left:null
   // Use the actual rendered transformation (body lean, crouch and gait)
   // for the next pointer event. The first-person rig has separate sockets.
   holder.updateWorldMatrix(true,false)
   w.toolMuzzle=muzzle.copy(model.muzzle).applyMatrix4(holder.matrixWorld)
   w.toolEject=eject.copy(model.eject).applyMatrix4(holder.matrixWorld)
   w.toolWeapon=weapon
 }
}
