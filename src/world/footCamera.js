import * as R from '@dimforge/rapier3d-compat'
import {Vector3} from 'three'
import {sampleSwim} from '../swimStroke.js'
import {viewport} from '../viewport.js'

const {sin,cos,min,max,exp}=Math
const clamp=(x,a,b)=>max(a,min(b,x))
const modes=['shoulder','first','follow']
export const cameraLabel={shoulder:'过肩',first:'第一人称',follow:'远跟随'}
export const eyeDrop=.333
const mix=(a,b,u)=>a+(b-a)*u
const id={x:0,y:0,z:0,w:1}
const lens=new R.Ball(.134)

// The boom is collision constrained immediately when moving into cover,
// and released with a spring when walking back into the open.
export function footCamera(drive,ground,heads){
 const origin=new Vector3(),ray=new Vector3(),water={}
 let preferred='shoulder',handed=1,previous='shoulder'
 function init(w){
   Object.assign(w,{viewYaw:w.a,lastFacing:w.a,lastLens:w.a,turnRate:0,faceGap:0,adsRate:0,viewMode:preferred,firstPerson:preferred==='first',shoulder:handed,shoulderSide:handed,
     sway:0,pitchLag:0,ads:0,aimHeld:false,kickYaw:0,kickPitch:0,land:0,viewSpeed:0,farView:+(preferred==='follow'),
     moveVX:0,moveVZ:0,closeEye:false,eyeDip:0,waterBlend:0,leadSide:0,leadBack:0,crouch:0,crouching:false,sprint:0,lookVX:0,lookVY:0,boom:1})
 }
 function portrait(w,on=!w.portrait){
   w.portrait=on;w.closeEye=false
   w.viewMuzzle=w.viewEject=null
   w.boom=1;w.photoUntil=on?w.time+2.9:0
   if(on){
     w.holdAim=w.toggleAim=w.aimHeld=false
     w.portraitAz=-.065;w.portraitEl=.08;w.portraitRadius=3.05
   }
 }
 function mode(w,shortcut){
   if(w.portrait){
     portrait(w,false)
     if(shortcut==='KeyC'||(w.firstPerson&&['Digit1','Numpad1'].includes(shortcut)))return cameraLabel[w.viewMode]
   }
   if(shortcut==='KeyX'){
     handed=-handed;w.shoulder=handed
     preferred='shoulder'
   }else if(shortcut==='KeyC')preferred=modes[(modes.indexOf(w.viewMode)+1)%modes.length]
   else preferred=w.viewMode==='first'?previous:'first'
   if(preferred!=='first')previous=preferred
   w.viewMode=preferred;w.firstPerson=preferred==='first';w.closeEye=false;w.photoUntil=0
   w.viewMuzzle=w.viewEject=null
   if(w.firstPerson){w.boom=1;w.a=w.viewYaw??w.a;w.faceGap=w.turnRate=0}
   return preferred==='shoulder'?(handed<0?'左肩':'右肩')+'视角':cameraLabel[preferred]
 }
 function orbit(w,dx,dy,factor=1){
   if(w.portrait){
     w.portraitAz+=dx/min(viewport.width,1200)*4.64
     w.portraitEl=clamp(w.portraitEl+dy/viewport.height*2.16,-.42,1.24)
     w.portraitRadius=clamp(w.portraitRadius*factor,1.37,6.9)
     return
   }
   w.photoUntil=0
   const zoom=1-.47*w.ads
   const x=dx/min(viewport.width,1200)*4.55*zoom,y=dy/viewport.height*1.89*zoom
   if(x||y)w.lookUntil=w.time+.86
   w.viewYaw=(w.viewYaw??w.a)+x
   if(w.firstPerson)w.a=w.viewYaw
   const gap=w.viewYaw-w.a
   w.faceGap=Math.atan2(sin(gap),cos(gap))
   w.aim=clamp(w.aim+y,-1.13,1.23)
   w.lookVX=clamp(w.lookVX+x,-.26,.26);w.lookVY=clamp(w.lookVY+y,-.19,.19)
   if(!w.firstPerson)w.distance=clamp(w.distance*factor,2.15,6.9)
 }
 function advance(w,dt){
   const follow=(a,b,r)=>mix(a,b,1-exp(-dt*r))
   const ready=w.aimHeld&&w.weapon>0&&!w.stun&&!w.swimming&&!w.boarding&&!(w.photoUntil>w.time)
   const loading=clamp(((w.loading||0)-.04)/.17,0,1)
   // Accelerate into the shoulder instead of changing most of the FOV in
   // a single frame. Keep velocity when raising and releasing in quick taps.
   const goal=ready?1-loading*loading*(3-2*loading):0
   const hz=ready?25:22,falloff=exp(-hz*dt)
   const error=w.ads-goal,velocity=w.adsRate||0,slope=velocity+hz*error
   w.ads=clamp(goal+(error+slope*dt)*falloff,0,1)
   w.adsRate=(velocity-slope*dt*hz)*falloff
   const loose=(1-w.ads)*(w.firstPerson||w.aimHeld?0:1)
   w.leadSide=follow(w.leadSide||0,loose*clamp((w.sideLean||0)*.065,-.09,.09),9)
   w.leadBack=follow(w.leadBack||0,loose*(.121*(w.driveLean||0)+.184*w.sprint),8)
   w.waterBlend=follow(w.waterBlend||0,w.swimming?1:0,10)
   // A prone swimmer has a longer silhouette than a walker. Frame the
   // arm entry above the back, easing out before the lens submerges.
   const surface=w.swimming&&!w.boarding?(1-(w.aqua?.dip||0))*(.44+.56*(w.swimEffort||0)):0
   w.surfaceFrame=follow(w.surfaceFrame||0,surface,5.6)
   w.eyeDip=follow(w.eyeDip||0,w.swimming?0:w.land,24)
   w.farView=follow(w.farView,Number(w.viewMode==='follow'),12)
   w.shoulderSide=follow(w.shoulderSide,w.shoulder,15)
   w.lookVX*=exp(-dt*11);w.lookVY*=exp(-dt*11)
   w.sway=follow(w.sway,w.lookVX,18)
   w.pitchLag=follow(w.pitchLag,w.lookVY,16)
   w.land*=exp(-dt*13)
   w.viewSpeed=follow(w.viewSpeed,w.airborne||w.swimming?0:w.pace,11)
 }
 function camera(frame){
   const w=frame.course.world
   if(!w.foot)return drive.camera(frame)
   const fall=w.bodyImpact
   const a=w.a,posing=w.photoUntil>w.time,portrait=w.portrait||posing
   // The camera and swimmer share the same moving waterline. Keep the
   // lens above it when the boom dips, including a fall into deep water.
   const depth=Number.isFinite(w.seaY)?w.seaY-w.y:w.swimDepth??(w.swimming?max(0,-w.y):-Infinity)
   const dip=w.swimming?w.aqua?.dip||0:0
   // Once submerged, track the diver instead of pinning the camera to
   // a fixed distance below the waves. Surface clearance is unchanged.
   const waterline=depth+.244-dip*max(2.36,depth+.88)
   const swim=w.waterBlend||0,stroke=w.swimPhase||0
   const cycle=w.swimming?sampleSwim(w,water):null
   const heave=swim*(.019*sin(stroke-.39)-.067*(cycle?.effort||0)+.059*(cycle?.breath||0))
   const h=max(waterline,fall?mix(1.55,fall.centerY+.18,fall.blend):1.55-eyeDrop*(w.crouch||0)+.53*heave-.39*dip)
   const side=w.shoulderSide??1,run=(w.sprint||0)*clamp((w.viewSpeed||0)*1.3,0,1),aim=w.ads||0,far=(w.farView||0)*(1-aim)
   const steps=w.stride,move=(w.viewSpeed||0)*(1-.82*aim),landingDip=w.eyeDip||0
   const yaw=(w.viewYaw??a)+(w.kickYaw||0)
   let pitch=w.aim-(w.kickPitch||0)+.094*(w.stun||0)
   let ca=cos(yaw),sa=sin(yaw)
   let cam,at,fov,roll=0,hello=-1
   if(portrait||fall||w.boarding)w.closeEye=false
   // All offsets are relative to the same world origin as the shooter.
   origin.set(w.x,w.y+h,w.z)
   function safeBoom(x,y,z){
     ray.set(x,y,z)
     const hit=drive.world.castShape(origin,id,ray,lens,0,1,true,
       R.QueryFilterFlags.EXCLUDE_DYNAMIC|R.QueryFilterFlags.EXCLUDE_SENSORS,undefined,drive.walker)
     const limit=hit?clamp(hit.time_of_impact-.012,0,1):1
     let k=limit
     if(!posing&&!w.warm){
       const dt=clamp(w.time-(w.lastBoom??w.time),0,.1)
       w.lastBoom=w.time
       k=w.boom=min(limit,mix(w.boom??1,limit,1-exp(-12*dt)))
     }
     const xx=x*k,zz=z*k
     // A diver may look down without hoisting the camera back through
     // the water. Ease the boom down through the meniscus on the first
     // metre, and keep it on the swimmer's side of the seabed.
     const high=h+y*k
     const top=dip?mix(high,min(high,depth-.53),dip):high
     const floor=ground(w.x+xx,w.z+zz)+.24-w.y
     return [xx,max(waterline,top,floor),zz]
   }
   if(fall){
     // Do not roll the player's horizon with the ragdoll. Pull out from
     // either eye mode and retain the requested camera for recovery.
     const distance=3.65+.28*fall.spin,side=.86*fall.side
     const x=-cos(a)*distance-sin(a)*side,z=-sin(a)*distance+cos(a)*side
     // When hit from behind, the previous boom runs through the hood.
     // Hold the camera to the outside of the impact instead.
     const outward=fall.blend*clamp(-(x*fall.nx+z*fall.nz)*.57,0,1)
     cam=safeBoom(mix(x,.82*fall.nx-distance*fall.nz*fall.side,outward),1.3+.26*fall.spin,
       mix(z,.82*fall.nz+distance*fall.nx*fall.side,outward))
     at=[0,h-.17,0];fov=52+4*fall.spin
     roll=.026*fall.side*Math.cos(17*fall.age)*exp(-5*fall.age)
   }else if(portrait){
     const angle=a+(w.portraitAz??-.065)
     const distance=w.portraitRadius??3.05,el=w.portraitEl??.08
     const focus=max(waterline-.112,1.22+clamp((3-distance)/1.5,0,1)*.386-eyeDrop*(w.crouch||0))
     const radius=distance*cos(el),dy=distance*sin(el)
     cam=safeBoom(cos(angle)*radius,focus+dy-h,sin(angle)*radius)
     at=[0,focus,0];fov=42
     if(posing)hello=(2.9-(w.photoUntil-w.time))*.535
   }else{
     if(!w.firstPerson||w.boarding){
       const prone=(w.surfaceFrame||0)*(1-dip)*(1-aim)
       const room=clamp((1.2-pitch)*1.19,0,1)*clamp((pitch+.82)*1.42,0,1)
       pitch+=prone*.356*room
       const distance=mix(w.distance+2.28*far+(w.leadBack||0),1.87,aim)*(1-.121*prone)
       const radius=side*mix(.65-.48*far,.69,aim)*(1-.56*prone)+(w.leadSide||0)*(1-aim)
       // The moving head colliders are not part of the static boom cast.
       // Lift the chase lens above pedestrians crossing behind the player.
       // Keep the player at the same screen height and leave ADS untouched.
       if(heads&&!w.warm){
         let rise=0
         const locked=w.aimHeld||w.pointing>.1||w.time<w.lookUntil
         if(!locked&&pitch<.54){
           for(const p of heads()){
             if(p.index!==2||p.down)continue
             const dx=p.x-w.x,dz=p.z-w.z,behind=-ca*dx-sa*dz
             if(behind<.22||behind>distance+1.15)continue
             const sideGap=Math.abs(-sa*dx+ca*dz-radius*min(1,behind/distance))
             if(sideGap>1.12)continue
             const margin=clamp((1.12-sideGap)/.68,0,1)*clamp((distance+1.15-behind)/.82,0,1)
             const over=Math.atan2(p.y+p.r+.27-origin.y,max(1,behind))
             rise=max(rise,margin*min(.36,over-pitch))
           }
         }
         const dt=clamp(w.time-(w.lastLift??(w.time-.1)),0,.1)
         w.lastLift=w.time
         w.crowdLift=mix(w.crowdLift||0,rise,1-exp(-dt*(rise>(w.crowdLift||0)?22:5)))
         pitch+=w.crowdLift*(1-aim)
       }
       const back=distance*cos(pitch)
       cam=safeBoom(-ca*back-sa*radius,distance*sin(pitch)+.36*far+.013*move*sin(2*steps)-landingDip*.048,-sa*back+ca*radius)
       fov=mix(54+4*run+5*far+4*dip+3*swim*(w.sprint||0),39,aim)
       // A wall can push a shoulder camera inside the avatar. Temporarily
       // use the eye rig, but preserve the selected view for the step out.
       const reach=Math.hypot(cam[0],cam[1]-h,cam[2])
       w.closeEye=!w.warm&&!w.boarding&&reach<(w.closeEye?.91:.69)
     }
     if(!w.boarding&&(w.firstPerson||w.closeEye)){
       let lateral=.014*sin(steps)*move,reach=.056
       const bounce=-(.012+.009*run)*move*cos(2*steps-.78)
       let eye=1.635-eyeDrop*(w.crouch||0)+bounce-.059*landingDip+.003*sin(w.time*2.6)+heave
       fov=68+3.9*run-aim*(w.weapon===2?18:23)
       roll=-.0044*move*sin(steps)-.017*(w.sway||0)-.005*(w.sideLean||0)*(1-aim)
       if(cycle){
         // Visual offsets only. Keep the swimming direction independent
         // of the small head turn toward the recovering arm.
         const {bank,breath,climb,effort,crawl}=cycle
         const inhale=swim*breath
         const heading=yaw+.068*inhale*crawl
         ca=cos(heading);sa=sin(heading)
         lateral+=swim*(.011*sin(2*stroke)+.064*bank)
         reach+=swim*.14*effort
         eye-=swim*(.103*effort+.29*dip)
         pitch=clamp(pitch+swim*(.061*effort-.165*climb)-.073*inhale,-1.26,1.31)
         roll+=swim*(.079*bank+.004*sin(2*stroke-.46))
         fov+=swim*(3.8*crawl+1.36*dip)
       }
       cam=[reach*ca-sa*lateral,max(waterline,eye),reach*sa+ca*lateral]
     }
     at=[cam[0]+5*ca*cos(pitch),cam[1]-5*sin(pitch),cam[2]+5*sa*cos(pitch)]
     if(dip&&!w.firstPerson&&!w.closeEye){
       const focus=1.11-.18*(w.aqua?.effort||0)
       const fit=(focus-cam[1])*5/Math.max(1.7,Math.hypot(cam[0],cam[2]))
       at[1]=mix(at[1],cam[1]+fit,dip*.83)
     }
   }
   if(w.boarding?.pulling&&!fall){
     // Move to a three-quarter view from the latch side. The same
     // obstruction sweep protects the boom as it arcs over the shoulder.
     const b=w.boarding,t=b.progress
     const ease=(a,b)=>{const r=clamp((t-a)/(b-a),0,1);return r*r*(3-2*r)}
     const k=ease(0,.226)*(1-ease(.781,1))
     if(k>0){
       const c=cos(b.heading),v=sin(b.heading),side=b.side
       const along=-.36+1.63*ease(.16,.43)-2.12*ease(.535,.78),away=3.98
       const dx=b.centerX-w.x,dz=b.centerZ-w.z
       const x=dx+along*c+(1.22+away)*v*side,z=dz+along*v-(1.22+away)*c*side
       const targetX=dx-.244*c+1.198*v*side,targetZ=dz-.244*v-1.198*c*side
       cam=safeBoom(mix(cam[0],x,k),mix(cam[1],2.475,k)-h,mix(cam[2],z,k))
       at=[mix(at[0],targetX,k),mix(at[1],.982,k),mix(at[2],targetZ,k)]
       fov=mix(fov,46,k)
     }
   }
   Object.assign(frame,{x:w.x,y:w.y,z:w.z,cam,at,fov:fov+(w.recoil||0)*(.72-.49*aim),
     aperture:posing?.28:.035,yaw:-a,pitch:0,lean:0,roll,phase:w.stride,
     speed:posing?0:w.pace*4,look:0,watch:0,hello,flight:0,skim:0,eyeView:!portrait&&!fall&&!w.boarding&&!!(w.firstPerson||w.closeEye)})
   Object.assign(frame.course,{region:'mesa',depth:0,grounded:false,speed:0,steer:0,slip:0})
 }
 return {init,mode,portrait,advance,camera,orbit}
}
