import {sampleSwim,swimHand,swimFoot} from './swimStroke.js'
import {clamp,cos,sin,mix,smooth,tau} from './model.js'
import {limit} from './rig.js'
import {swingArc,supportWave} from './strideArc.js'
import {walkSpeed,runSpeed} from './world/footMotor.js'

// The street simulation supplies metres and radians. The IK solver operates
// in the unscaled model, with X along the street and Z to the player's right.
export const walkScale=.855,walkOrigin=.015,solePlane=.237
const angle=d=>Math.atan2(sin(d),cos(d))
const newFoot=()=>({locked:false,dx:0,dz:0,da:0})

export function createGait(){
 const g={feet:[newFoot(),newFoot()],swayOffset:[0,0,0]}
 let last=null,oldA=0,oldX,oldZ,oldVy=0,oldSpeed=0,oldWeapon,airborne=false
 let landing=-10,strength=0,pivot=0,dt=0,idleSince=0
 function follow(key,target,rate){
   return g[key]=dt<0?target:mix(g[key],target,1-Math.exp(-rate*dt))
 }
 return (w,t,phase)=>{
   if(!w){last=null;return null}
   const a=w.a||0,c=cos(a),s=sin(a),x=w.x??0,z=w.z??0
   const clock=w.time??t,elapsed=clock-last
   const reset=last===null||elapsed<0||elapsed>.24||Math.hypot(x-oldX,z-oldZ)>2.5
   dt=reset?-1:elapsed
   const da=reset?0:angle(a-oldA)
   if(reset){
     pivot=0;landing=clock-10;airborne=!!w.airborne
     for(const foot of g.feet){foot.locked=false;foot.dx=foot.dz=foot.da=0;foot.recover=-1;foot.settle=null;foot.released=-1;foot.vx=foot.vz=0}
   }
   // Use resolved velocity, so pushing against a wall does not run in place.
   // Preview poses may only have the original pace/phase pair.
   const previewSpeed=(w.pace||0)*mix(walkSpeed,runSpeed,w.sprint||0)
   const vx=w.moveVX??w.vx??previewSpeed*c,vz=w.moveVZ??w.vz??previewSpeed*s
   const speed=Math.hypot(vx,vz),inv=1/Math.max(.144,speed)
   const forward=follow('forward',(c*vx+s*vz)*inv,18)
   const side=follow('side',(c*vz-s*vx)*inv,18)
   const moving=follow('moving',smooth(.019,.281,speed),speed>.5?19:13)
   const run=follow('run',smooth(1.87,4.86,speed),13)
   const turn=follow('turn',dt>0?limit(da/(3.7*dt),-1,1):0,13)
   // The eyes lead a corner. Thorax, pelvis and finally the rear foot
   // catch up at different rates, keeping the gun socket on the sightline.
   const focus=Math.max(w.ads||0,w.pointing||0)
   const lead=follow('lead',(w.turnLead||0)*(1-focus),21)
   const inertialYaw=dt>0?angle((g.inertialYaw||0)+da)*Math.exp(-(9+6*focus)*dt):0
   if(dt!==0)g.inertialYaw=limit(inertialYaw,-.51,.51)
   g.gaze=-.191*lead-.099*turn
   const brake=w.driveLean||0,corner=w.sideLean||0
   const pivoting=Math.abs(turn)*(1-moving)
   pivot+=Math.abs(da)*4.8*(1-moving)
   const crouch=g.crouch=clamp(w.crouch||0)
   const aim=follow('aim',w.ads??+!!w.aimHeld,17)
   const stun=follow('stun',clamp((w.stun||0)*2),20)
   const point=follow('point',!w.holstered&&w.weapon>0?Math.max(aim,w.pointing||0,w.loading||0):0,18)
   const recoil=w.recoil||0,load=w.loading||0
   // Keep the pistol low until it is raised. A two-handed long gun is
   // supported throughout. Start and end the second grip on an eased arc.
   const support=w.holstered?0:w.weapon===2?1:w.weapon===1?clamp(3*Math.max(aim,w.pointing||0,recoil,load)):0
   if(oldWeapon!==w.weapon)g.support=support
   follow('support',support,support>g.support?26:14)
   const vy=w.vy||0
   if(airborne&&!w.airborne&&!w.swimming){landing=clock;strength=clamp(Math.max(w.land||0,-oldVy*.178))}
   const elapsedLanding=(clock-landing)/.064
   const land=g.land=strength*elapsedLanding*Math.exp(1-elapsedLanding)
   const height=(w.y??1)-(w.floor??0)
   follow('swim',w.swimming&&!w.bodyImpact?1-smooth(.05,.56,w.boarding?.progress||0):0,12)
   if(g.swim<.001)g.swim=0
   const swim=g.swim
   const prep=follow('prep',clamp(w.jumpPrep||0),w.airborne?24:32)
   const air=follow('air',w.airborne?1:0,w.airborne?21:30)
   const tuck=g.tuck=w.airborne?air*(vy<0?smooth(.014,.36,height):1)*(.74+.26*(1-clamp(Math.abs(vy)/5))):0
   const rise=limit(vy*.23,-1,1)*air
   const slowing=(speed<.42&&oldSpeed>=.42)||(speed<.122&&oldSpeed>=.122)
   const stopping=!reset&&slowing&&!airborne&&!w.airborne&&(!w.footMotor?.command||w.footMotor.blocked)&&!g.feet[0].settle
   const push=clock-(w.pushOff??-100)
   const recovering=w.bodyImpact||swim||w.boarding&&(w.boarding.out||w.boarding.progress)||w.airborne
   const swingFirst=g.feet[0].y>=g.feet[1].y?0:1

   // After the player lets go of the controls, transfer the weight
   // to one hip and bring the palms in, with the second hand following.
   if(reset||!w.holstered||speed>.06||Math.abs(turn)>.06||w.crouching||crouch>.04||stun>.03||
      recovering||w.aimHeld||w.jumpPrep||w.photoUntil>clock||w.portrait||clock-(w.collectAt??-10)<.56)idleSince=clock
   const idle=clock-idleSince
   // Each palm eases this parameter in its own window. Limit its speed
   // on release so the first frame cannot drop both arms in one jump.
   const ease=g.rest=reset?0:idle<2.06?Math.max(0,g.rest-dt/.372):
     follow('rest',smooth(2.06,2.71,idle),11)
   const lookLeft=smooth(3.31,3.98,idle%10.33)*(1-smooth(4.65,5.26,idle%10.33))
   const lookRight=smooth(6.85,7.61,idle%10.33)*(1-smooth(8.44,8.99,idle%10.33))
   const glance=follow('glance',.432*lookLeft-.35*lookRight,9)
   g.gaze+=glance
   const p=w.stride??phase??0
   const lateral=Math.abs(side),weight=moving*(1-air)
   const amplitude=follow('vit',.49+.51*smooth(0,1.95,speed),13)*(1-.28*crouch)
   const drive=weight*amplitude*(1-swim)
   // Derive weight transfer from the actual stride clock used by footContact.
   const pitchPerMeter=w.stridePitch??(3.96-.95*(w.sprint??run)+.89*crouch)
   const stepLength=Math.PI/(pitchPerMeter*walkScale)
   const sideRatio=1-.32*lateral
   const stance=Math.min(.548-.102*run,(.43-.067*run)/stepLength)*sideRatio
   const reach=stepLength*stance
   const stride=drive*cos(p-.12+.43*run)
   const shift=-sin(p+.15+run*.614)*drive
   const pivotSway=sin(pivot+.21)*pivoting
   // Carry the shoulder forward while the opposite heel is still arriving.
   // The elbow and wrist then finish the swing progressively later.
   g.shoulderBeat=cos(p+.127+.413*run)
   g.forearmBeat=cos(p-.182+.276*run)
   g.lagBeat=sin(p-.214+.21*run)
   g.armDrive=drive*cos(p+.13)+(1-moving)*.21*sin(pivot)*Math.abs(turn)
   g.armLift=drive*(.5+.5*cos(2*p+.24))
   g.shoulderDelay=follow('shoulderDelay',stride,19)
   const breath=g.breath=(sin(t*2.29)+.23*sin(t*4.58-.81)+.16*sin(t*1.27))*(1-.56*drive)
   // A passing leg brings the hips up; the next contact absorbs weight.
   const loadWave=supportWave(p,stance)
   const bounce=(.024+.021*run)*drive*loadWave
   const compress=.046*run*drive+.019*drive*Math.abs(brake)+.017*pivoting
   const dip=.329*crouch+.127*land+.036*stun+.022*tuck+.173*prep
   const swing=w.weapon===0?w.swing||0:0
   g.drive=drive
   g.stride=stride
   g.rise=rise
   g.hipX=.012-.118*crouch-.04*land+(.015+.023*run)*drive*forward+.046*swing+.02*brake
   g.hipY=.977+.005*breath+bounce-dip-compress+.009*pivoting*Math.abs(sin(pivot))
   g.hipZ=(.039-.016*lateral-.006*run)*shift+.017*side*drive+.009*turn+.006*sin(1.18*t)+.027*corner+.038*pivotSway
   g.hipYaw=-.144*stride*forward+.76*g.inertialYaw-.136*drive*side-.16*swing
   g.hipRoll=-.052*shift-.039*side*drive+.026*turn-.026*pivotSway-.038*corner
   g.twist=(.109+.038*run)*g.shoulderDelay*forward*(1-.72*point)-.099*side*drive+.33*swing-.118*point+.08*load
      +.22*g.inertialYaw-.069*lead
   g.bank=.099*drive*side+.069*turn-.025*shift+.041*stun+.099*corner
   g.bend=-.027*drive-(.036+.132*run)*drive*forward-.277*crouch-.161*land
     -.078*tuck+.042*rise+.058*recoil-.078*load-.055*point-.094*swing+.146*stun-.009*breath-.113*brake-.126*(w.slopeX||0)*drive-.154*prep
   g.bend-=.029*drive*run*loadWave
   g.hipZ+=ease*(.024+.013*sin(.81*t))
   g.hipRoll-=ease*.034
   g.hipYaw+=.083*glance
   g.twist+=.243*glance
   g.bend+=ease*(.041-.007*breath)
   // Small inertial displacement of the entire weapon, including both grip
   // targets. The aim direction itself remains under the combat controller.
   const steady=1-.62*aim
   const carry=w.weapon===0||w.weapon===1?
     drive*g.forearmBeat*forward*(1-clamp(Math.max(aim,point,swing,load,recoil,w.draw||0)*3)):0
   g.swayOffset[0]=.014*breath+.032*crouch+.026*drive*forward+.039*land+.087*carry
   g.swayOffset[1]=steady*(.011*breath+.81*bounce)-.36*crouch-.13*land-.174*prep-.72*compress+.034*rise-.051*load+.04*carry
   g.swayOffset[2]=steady*(.037*shift+.028*turn+.017*side*drive)

   // The heel strikes at each half-turn of street.stride, on the same frame
   // as the step sound. Strafe steps are shorter to keep the ankles apart.
   for(let i=0;i<2;i++){
     const foot=g.feet[i],sign=i?1:-1
     const phase=p/tau+.5*i,u=phase-Math.floor(phase)
     swingArc(foot,u,stance,run)
     const {travel,clearance:arc,liftOff:toeOff,strike:heelStrike}=foot
     const pivotLift=Math.max(0,-sign*sin(pivot))*pivoting
     const pitch=(-(.383+.398*run)*toeOff+.137*heelStrike)*forward*drive-.22*tuck+.128*rise*tuck
     // Roll around the ball of the webbed foot. Bring the feet inward as
     // they pass below the centre of mass, leaving extra room to sidestep.
     const roll=.194*(1-cos(pitch))+.042*run*drive
     const advance=reach*travel*moving*(1-tuck)
     let fx=.034+roll+advance*forward-.086*sign*side*drive+.036*sign*crouch*moving
     const track=.205-(.028+.027*run)*drive*(1-lateral)
     let fz=sign*(track+.166*lateral*moving+.072*crouch*moving+.027*arc*drive)+advance*side
     const yaw=-sign*(.113+.098*crouch*moving)-.28*side*drive-.135*turn
        -.176*lead*arc+.19*g.inertialYaw
     // A stop takes two short settling steps. Keep weight on the
     // planted foot as the free leg comes down, then bring the other
     // foot underneath the body. Retain their original world positions.
     const resuming=!!foot.settle&&speed>.48&&!recovering
     if(recovering||resuming||Math.abs(turn)>.21)foot.settle=null
     else if(stopping){
       const px=walkOrigin+walkScale*foot.x,pz=walkScale*foot.z
       foot.settle={at:clock+(i===swingFirst?0:.119),
         x:oldX+cos(oldA)*px-sin(oldA)*pz,z:oldZ+sin(oldA)*px+cos(oldA)*pz,
         height:foot.y-solePlane-foot.ground,pitch:foot.pitch-foot.gradePitch,yaw:foot.yaw-oldA}
     }
     // Keep a world-space anchor for each planted sole. Rather than
     // clamping the foot and dragging it during a sharp reversal,
     // release early if the leg can no longer support weight.
     const pivotPlant=speed<.3&&pivoting>.04&&pivotLift===0
     const launching=push>=0&&push<.11
     let plant=!recovering&&!foot.settle&&w.x!=null&&w.z!=null&&clock>=foot.recover+.111&&
       (pivotPlant||u<stance&&((speed>.081&&moving>.31)||launching||foot.locked&&moving>.19))
     if(resuming){
       const px=walkOrigin+walkScale*foot.x,pz=walkScale*foot.z
       const dx=oldX+cos(oldA)*px-sin(oldA)*pz-x
       const dz=oldZ+sin(oldA)*px+cos(oldA)*pz-z
       const carryX=(c*dx+s*dz-walkOrigin)/walkScale
       const carryZ=(c*dz-s*dx)/walkScale
       if(plant){fx=carryX;fz=carryZ}
       else{
         foot.dx=carryX-fx;foot.dz=carryZ-fz
         foot.da=angle(foot.yaw+da-yaw)
       }
     }
     if(plant&&foot.locked){
       const dx=foot.anchorX-x,dz=foot.anchorZ-z
       const localX=(c*dx+s*dz-walkOrigin)/walkScale,localZ=(c*dz-s*dx)/walkScale
       const twist=angle(foot.anchorYaw+a-yaw)
       // On a pivot, release the planted foot before its fixed contact
       // could drag the ankle sideways faster than a free recovery step.
       const overreach=dt>0&&Math.hypot(localX-foot.x,localZ-foot.z)>(4.51+5.4*run)*dt
       if(overreach||localX<-.54||localX>.56||sign*localZ<.091||sign*localZ>.682||Math.abs(twist)>.962){
         foot.recover=clock;plant=false
       }else{
         foot.dx=localX-fx;foot.dz=localZ-fz;foot.da=twist
       }
     }
     if(foot.locked&&!plant||resuming)foot.released=clock
     if(plant&&!foot.locked)foot.dx=foot.dz=foot.da=0
     if(!plant&&!resuming&&dt>0){
       // A reversal can leave the toe almost a full stride away from
       // the new arc. Release that offset with a zero initial velocity.
       const age=Math.max(0,clock-foot.released-dt)
       const release=Math.exp(-22*dt)*(1+22*dt/(1+22*age))
       foot.dx*=release;foot.dz*=release;foot.da*=release
     }
     const footLead=sign*(.106+.068*forward)
     fx=mix(fx+foot.dx,footLead-.083*rise,tuck)
     fz=mix(fz+foot.dz,sign*.247,tuck)
     if(dt>0&&!recovering&&!foot.settle&&!(plant&&foot.locked)){
       // A rapid direction change must not teleport the free foot to
       // the opposite side. Bound its acceleration and speed even on
       // the final sample before a new world-space contact is recorded.
       let vx=(fx-foot.x)/dt,vz=(fz-foot.z)/dt
       const dx=vx-foot.vx,dz=vz-foot.vz
       const accel=Math.min(1,(62+158*run)*dt/Math.max(.001,Math.hypot(dx,dz)))
       vx=foot.vx+dx*accel;vz=foot.vz+dz*accel
       const step=dt*Math.min(1,(4.44+4.4*run)/Math.max(.001,Math.hypot(vx,vz)))
       fx=foot.x+vx*step;fz=foot.z+vz*step
     }
     fx=limit(fx,-.54,.56);fz=sign*limit(sign*fz,.091,.682)
     if(plant&&!foot.locked){
       foot.anchorX=x+c*(walkOrigin+walkScale*fx)-s*walkScale*fz
       foot.anchorZ=z+s*(walkOrigin+walkScale*fx)+c*walkScale*fz
       foot.anchorYaw=yaw-a
     }
     foot.locked=plant;foot.pivot=pivotPlant
     const previousX=foot.x,previousZ=foot.z
     foot.x=fx;foot.z=fz
     const soleLift=.218*Math.max(0,-sin(pitch))+.132*Math.max(0,sin(pitch))
     foot.y=solePlane+soleLift+arc*drive*(.062+.188*run)+.083*heelStrike*run*drive+.091*pivotLift+(.175-.067*sign)*tuck
     foot.yaw=yaw+foot.da
     let tilt=pitch
     if(plant){foot.y=solePlane;tilt=0}
     if(foot.settle){
       const stop=foot.settle,phase=clamp((clock-stop.at)/.139),k=smooth(0,1,phase)
       const dx=stop.x-x,dz=stop.z-z
       const tx=limit((c*dx+s*dz-walkOrigin)/walkScale,-.54,.56)
       const tz=sign*limit(sign*(c*dz-s*dx)/walkScale,.091,.682)
       const lift=sin(Math.PI*phase)*Math.min(.084,.25*Math.hypot(tx-.034,tz-sign*.205))
       foot.x=mix(tx,.034,k);foot.z=mix(tz,sign*.205,k)
       foot.y=solePlane+Math.max(0,stop.height)*(1-k)+lift
       foot.yaw=mix(angle(stop.yaw+a),-.113*sign,k)
       tilt=stop.pitch*(1-k)-.56*lift
       if(phase>=1&&moving<.015)foot.settle=null
     }else if(clock>=foot.recover&&clock-foot.recover<.111){
       foot.y+=.073*sin(Math.PI*(clock-foot.recover)/.111)
     }
     if(dt>0){
       foot.vx=recovering?0:(foot.x-previousX)/dt
       foot.vz=recovering?0:(foot.z-previousZ)/dt
     }
     const slopeX=w.slopeX||0,slopeZ=w.slopeZ||0
     let grade=1,lift=limit(slopeX*foot.x+slopeZ*foot.z,-.166,.166)
     const sample=w.footMotor?.support
     if(sample&&!recovering){
       // Resolve each sole against its own tread. A plane fitted through
       // the edge of a stair would float one foot and bury the other.
       const px=walkOrigin+walkScale*foot.x,pz=walkScale*foot.z
       const top=sample(x+c*px-s*pz,z+s*px+c*pz)
       const step=(top-(w.y??0))/walkScale
       if(step>-.353&&step<.358){
         grade=1-smooth(.028,.094,Math.abs(step-lift))
         lift=step
       }else if(step<-.353)lift=Math.max(-.08,lift)
     }
     foot.ground=lift
     foot.y+=lift
     foot.gradePitch=grade*Math.atan(slopeX)
     foot.pitch=tilt+foot.gradePitch
     foot.roll=-grade*Math.atan(slopeZ)
   }
   // On a tight corner the inside ankle may need to release before
   // the other heel has landed. Transfer the missing support relative
   // to each tread, including toe rotation. Running can go airborne.
   if(!recovering&&run<.5){
     const [l,r]=g.feet
     const gap=Math.min(l.y-l.ground,r.y-r.ground)-solePlane
     if(gap>1e-6){
       const shift=gap*(1-smooth(.05,.5,run))
       for(const foot of g.feet){
         const h=foot.y-foot.ground-solePlane
         foot.pitch=mix(foot.pitch,foot.gradePitch,shift/h)
         foot.y-=shift
       }
     }
   }
   const low=Math.min(g.feet[0].ground,g.feet[1].ground)
   g.hipY-=.076*smooth(.086,.31,-low)*(1-tuck)
   // Share overreach between both hips. Ankle offsets are the sole
   // sockets in frogFoot, rotated with the toe before measuring reach.
   // Let the entire pelvis yield before the rear knee straightens.
   let lower=0
   if(!recovering){
     for(let j=0;j<2;j++){
       const f=g.feet[j],edge=j?.221:-.221
       const front=.041*cos(f.pitch)+.079*sin(f.pitch)
       const dx=f.x-front*cos(f.yaw)-g.hipX-edge*sin(g.hipYaw)
       const dz=f.z+front*sin(f.yaw)-g.hipZ-edge*cos(g.hipYaw)
       const dy=g.hipY+.012-edge*sin(g.hipRoll)-f.y-.079*cos(f.pitch)+.041*sin(f.pitch)
       const over=dy-Math.sqrt(Math.max(.25,.759**2-dx*dx-dz*dz))
       if(over>-.024)lower=Math.max(lower,over>.024?over:(over+.024)**2/.096)
     }
   }
   const drop=follow('drop',Math.min(.112,lower),lower>g.drop?49:21)
   g.hipY-=drop;g.swayOffset[1]-=.7*drop
   // A free palm trails down into a pickup as the knees absorb the
   // weight. The gun and its supporting hand continue to share sockets.
   const pick=clock-(w.collectAt??-100)
   g.pickup=smooth(0,.195,pick)*(1-smooth(.23,.49,pick))*(1-focus)
   g.bend-=.231*g.pickup
   g.twist-=.171*g.pickup
   g.hipY-=.065*g.pickup
   if(swim>.001){
     const a=sampleSwim(w,g.water??={})
     g.hands??=[{},{}]
     g.flippers??=[{},{}]
     g.pull=a.pull;g.crawl=a.crawl;g.effort=a.effort;g.out=a.out
     g.dive=a.dive;g.climb=a.climb;g.phi=a.phi;g.tread=a.tread
     g.hipX=mix(g.hipX,a.x,swim);g.hipY=mix(g.hipY,a.y,swim);g.hipZ=mix(g.hipZ,a.z,swim)
     g.hipYaw=mix(g.hipYaw,a.hipYaw,swim);g.hipRoll=mix(g.hipRoll,a.hipRoll,swim)
     g.twist=mix(g.twist,-.11*turn+.083*a.crawl*sin(a.phi+.6),swim)
     g.bend=mix(g.bend,a.arch,swim)
     g.gaze=mix(g.gaze,a.look-.184*turn,swim)
     g.bank=mix(g.bank,a.bank,swim)
     for(let i=0;i<2;i++){
       const foot=g.feet[i],sign=i?1:-1
       swimHand(a,sign,g.hands[i])
       const fin=swimFoot(a,sign,g.flippers[i])
       foot.locked=false
       foot.x=mix(foot.x,fin.x,swim);foot.y=mix(foot.y,fin.y,swim)
       foot.z=mix(foot.z,fin.z,swim)
       foot.pitch=mix(foot.pitch,fin.pitch,swim)
       foot.yaw=mix(foot.yaw,fin.yaw,swim)
       foot.roll=mix(foot.roll||0,fin.roll,swim)
     }
   }
   // The hand reaches before the leading leg comes up. The rear foot
   // supports the weight until the hips have crossed the door sill.
   const b=w.boarding,sideSign=b?.side<0?-1:1,raw=clamp(b?.progress||0)
   // Hold the hips outside until the driver has cleared both the seat
   // and the sill. During the pull the leading foot plants for leverage.
   const progress=b?.pulling?.281*smooth(0,.168,raw)+.719*smooth(.683,1,raw):raw
   g.board=b&&!w.bodyImpact?progress:0
   if(g.board){
     const hit=smooth(.03,.36,progress),enter=smooth(.42,.94,progress)
     const drag=b.pulling?smooth(.07,.245,raw)*(1-smooth(.505,.734,raw)):0
     const pull=hit*(1-smooth(.37,.64,progress))*(1-drag)
     const reach=hit*(1-smooth(.68,1,progress))*(1-drag)
     const heave=drag*smooth(.296,.47,raw)
     g.bend-=.381*drag-.568*heave
     g.hipY-=.137*drag-.097*heave
     g.hipX+=.084*drag-.189*heave
     g.twist+=sideSign*(.28*heave-.13*drag)
     g.gaze+=sideSign*.22*drag
     g.bend-=.101*pull+.24*enter
     g.twist-=sideSign*(.47*pull+.18*reach)
     g.gaze-=sideSign*.29*reach
     g.hipYaw-=sideSign*.18*reach
     g.hipZ+=sideSign*(.055*pull+.13*enter)
     g.hipX-=.12*enter
     g.hipY-=.10*pull+.23*enter
     g.bank+=sideSign*(.138*pull+.083*enter)
     for(let i=0;i<2;i++){
       const foot=g.feet[i],leading=(i?1:-1)===sideSign
       const step=smooth(leading?.34:.69,leading?.83:1,progress),knee=sin(Math.PI*step)
       foot.locked=false
       foot.x+=.222*step+.109*knee+(leading?.142:-.119)*drag
       foot.y+=.078*sin(Math.PI*drag)*(leading?1:.31)
       foot.y+=.194*knee+.165*step
       foot.z+=sideSign*(leading?.121:.069)*step
       foot.pitch-=.24*knee
     }
   }
   const fall=w.bodyImpact
   if(fall){
     // Endpoints are measured from the simulated shoulders and hips in
     // character space. Blend into braced feet while the torso sits up.
     const k=fall.blend,brace=4*k*(1-k)
     g.hipX=mix(g.hipX,.012,k)-.089*brace
     g.hipY=mix(g.hipY,.977,k)-.224*brace
     g.hipRoll=mix(g.hipRoll,fall.side*.061*fall.spin,k)
     g.hipYaw=mix(g.hipYaw,.096*fall.side,k)
     g.bend=mix(g.bend,-.085-.107*fall.spin,k)-.314*brace
     g.bank=mix(g.bank,.098*fall.side*fall.spin,k)
     g.twist=mix(g.twist,-.141*fall.side*fall.spin,k)
     for(let i=0;i<2;i++){
       const foot=g.feet[i],end=fall.ends[i+2]
       foot.locked=false;foot.dx=foot.dz=foot.da=0
       foot.x=mix(.034,end.x,k)+brace*(i?.137:-.091)
       foot.y=mix(solePlane,end.y,k)+.093*brace
       foot.z=mix((i?1:-1)*.205,end.z,k)
       foot.pitch=mix(foot.pitch,-.247,k)
       foot.yaw=mix(foot.yaw,i?-.224:.224,k)
     }
   }
   last=clock;oldX=x;oldZ=z;oldA=a;oldVy=vy;oldWeapon=w.weapon;airborne=!!w.airborne;oldSpeed=speed
   return g
 }
}
