import {canFly,flightControls,advanceFoil,attitude,trimAircraft} from './airControl.js'
import {atmosphere} from './orbitalFlight.js';
import {wander} from './lunarTraverse.js';
import {getMotor} from './dynamics.js';
import {worldFor,stepContacts} from './contactsWorld.js';
import {clamp,mix,sin,smooth} from './model.js';
// Longitudinal acceleration, service brake / reverse thrust, time to steer,
// grip / lateral authority, coast drag, maximum speed, ratios, redline.
// Outputs use metres, seconds and radians in the guided simulation.
const settings={
 bike:[2.46,5.65,.178,.89,.102,12.25,1,150],
 j35:[23.1,17.31,.115,1.21,.096,117],f35:[21.7,18.7,.124,1.24,.103,111],
 chopper:[5.6,8,.158,.84,.066,48,6,6200],
 roadster:[9.1,11.5,.115,1.04,.055,77,7,8500],
 rally:[6.3,8,.19,.78,.087,51,6,7100],
 formula:[12.4,15.8,.084,1.19,.09,89,8,14500],
 vespa:[2.93,5.7,.13,.77,.097,23,1,7600],
 superbike:[10.2,11,.091,1.1,.052,81,6,13900],
 sidecar:[3.2,5.6,.216,.71,.094,30,4,5700],
 quad:[4.5,6.2,.157,.83,.135,33,5,7600],
 buggy:[6.7,7.5,.17,.89,.13,54,5,7900],
 muscle:[7.7,8.8,.184,.8,.07,68,5,6600],
 pickup:[4.8,7.3,.226,.74,.083,49,6,5600],
 van:[2.9,6.3,.265,.68,.091,37,4,5200],
 semi:[1.65,4.38,.38,.61,.052,32,12,2300],
 kart:[7.2,9.63,.069,1.13,.148,39,1,11700],
 vintage:[3.8,5.34,.183,.75,.092,46,4,4800],
 speedboat:[4.4,3.96,.23,.99,.152,39],jetski:[6.65,5.83,.136,1.23,.201,41],
 liner:[.86,1.18,.53,.66,.044,15],sail:[1.55,1.95,.33,.81,.113,15],
 catamaran:[2.78,2.93,.27,.9,.095,26],sub:[1.37,1.91,.41,.72,.087,16],
 tug:[1.15,2.03,.29,.82,.09,13],destroyer:[2.01,2.34,.36,.74,.051,24],
 carrier:[.74,1.05,.58,.61,.04,18],trawler:[1.42,1.78,.347,.72,.074,16],
 lifeboat:[4.75,4.44,.158,1.07,.16,34],ferry:[1.13,1.33,.434,.68,.057,19],
 paddle:[1.41,1.64,.38,.73,.081,14],clipper:[1.64,1.75,.445,.68,.101,20],
 hover:[4.17,3.22,.309,.83,.117,39],kayak:[2,2.2,.16,.98,.24,9],
 trimaran:[3.74,3.11,.26,1.05,.118,35],cargo:[.58,.87,.64,.56,.031,15],
 icebreaker:[1.08,1.45,.51,.64,.048,17],
 plane:[8,6,.19,.95,.17,48],jet:[25,17,.104,1.3,.1,118],heli:[7,8,.224,.95,.21,38],
 balloon:[1.7,1.76,.46,.58,.19,12],blimp:[3.3,3.9,.38,.68,.142,24],
 glider:[4.1,5.2,.238,.87,.166,38],biplane:[6.7,5.7,.137,1.12,.186,43],
 floatplane:[7.2,5.9,.211,.95,.178,46],airliner:[7.03,6.21,.345,.72,.081,79],
 cargojet:[6.1,5.4,.391,.7,.101,69],tiltrotor:[10.1,8.7,.185,1.03,.142,61],
 autogyro:[6.34,6.71,.213,.89,.211,33],canard:[16,13,.088,1.29,.145,84],
 flyingwing:[18,14,.166,1.09,.109,94],rescue:[6.8,7.73,.311,.85,.227,41],
 solar:[3.82,4.358,.353,.712,.151,31],
 shuttle:[12,9,.279,.82,.015,72],starship:[17,10,.31,.8,.014,100],rocket:[22,12,.317,.79,.016,106],
 capsule:[6.6,8,.276,.86,.022,50],starliner:[9.6,6.7,.385,.74,.008,86],
 probe:[7.7,7.2,.231,.85,.011,53],sailship:[5.45,4.91,.398,.72,.009,54],
 interceptor:[26,19,.138,1.25,.01,119],saucer:[17,16,.111,1.27,.018,82],
 rover:[2.9,3.6,.235,.79,.09,23,1,6100],moonbuggy:[4.7,3.81,.167,.96,.088,33,1,9400],
 crawler:[1.71,2.48,.345,.66,.166,12,1,3600],hopper:[3.74,3.1,.282,.81,.068,28,1,5100],
 drill:[1.96,2.45,.303,.69,.136,15,1,3800]
};
const durations={j35:3.75,f35:5.35,shuttle:5,carrier:4.8,heli:4.6,destroyer:4.4,balloon:3,sub:4,blimp:3,jet:2.9,plane:1.6,rover:2.3,rally:1.14,jetski:1.03,van:4,pickup:3.6,quad:3,sidecar:3.2,trawler:4.3,lifeboat:3.7,ferry:4,clipper:4.1,cargo:4.4,icebreaker:4,biplane:3.8,floatplane:3,airliner:4,cargojet:4.9,tiltrotor:3.7,autogyro:3,canard:2.13,flyingwing:3.2,rescue:4.95,solar:4,capsule:4.1,starship:4.6,starliner:3.8,probe:4,sailship:4.2,interceptor:3,saucer:4,moonbuggy:2.6,hopper:3.7,crawler:4.1,drill:4.2};
const boosts=new Set('chopper roadster formula speedboat jetski jet rocket starship blimp superbike muscle kart paddle hover trimaran kayak tiltrotor starliner interceptor sailship'.split(' '));
export function controlsFor(id){
 const [power,braking,response,grip,drag,top,ratios=1,redline=3200]=settings[id];
 return {power,braking,response,grip,drag,top,ratios,redline,duration:durations[id]||2.25};
}
export function initHandling(id,cruise){
 const p=controlsFor(id);
 return {p,...(id==='bike'?{crank:.54,cadence:0,strokeForce:0}:{}),throttle:0,brake:0,accel:0,traction:1,slip:0,gear:Math.max(1,Math.round(cruise/p.top*p.ratios*1.21)),rpm:.41,shift:0,
  speedHold:cruise,reverse:false,desiredReverse:false,hold:true,helm:0,bank:0,gForce:0,heave:0,spring:0,bodyPitch:0,pulse:1,wind:.22,wet:0,trim:1};
}
export function changeDrive(d,air){
 if(air){if(d.foil)d.foil.power=null;d.trim=d.trim<.9?1:d.trim<1.1?1.43:.67;return}
 d.desiredReverse=!d.desiredReverse;d.hold=false;
 d.reverseWait=0;d.autoReverse=false;d.manualReverse=d.desiredReverse;
}
export function toggleHold(d,air){
 if(air){trimAircraft(d);d.trim=1;return}
 d.hold=!d.hold;
 if(d.hold)d.speedHold=Math.max(2,d.speed);
}
// Game-scale dry cruise remains available. Sustained full power engages
// reheat in unrestricted alpine flight, with a transonic drag rise.
const reheat={jet:1.38,j35:1.33,f35:1.23,canard:1.13}
export function advance(d,dt,drive,spec,free=null){
 const {id,region:r,p}=d,{bound,cruise}=spec;
 const sea=r==='reef',road=r==='mesa',moon=r==='moon',space=r==='orbit',air=space||r==='alps';
 const cycle=id==='bike',bike=cycle||id==='superbike'||id==='chopper'||id==='vespa';
 const windOnly=id==='sail'||id==='clipper'||id==='trimaran',rotor=['heli','autogyro','tiltrotor','rescue','balloon','blimp'].includes(id);
 const limitMach=r==='alps'&&(!free&&!d.world||d.world?.highland&&!d.world.ground)&&!d.job&&!d.challenge&&!d.preview&&!d.deck&&!d.runway&&!d.airReturn&&reheat[id]
 const foil=canFly(d)?flightControls(d):null
 const sound=limitMach?1/atmosphere(53+d.alt,1).mach:0
 const gas=drive.has('gas'),lift=+drive.has('faster')-+drive.has('slower');
 const analog=drive.analog||{};
 const steer=Math.max(-1,Math.min(1,(+drive.has('right')-+drive.has('left'))||drive.wheel||analog.steer||0));
 const up=Math.max(-1,Math.min(1,lift||drive.pull||analog.lift||0));
 const thrust=gas?1:Math.max(analog.thrust||0,drive.lever||0);
 let pedal=air?0:Math.max(0,up,thrust),service=air?0:Math.max(0,-up,analog.brake||0,drive.pedal||0);
 if(!(dt>0))return;
 // The dashboard brake is always a brake. Directional controls can
 // request reverse once the gearbox is unloaded, even with Shift held.
 if(!air&&!d.jobDrive?.park){
   const dedicated=drive.has('backward')
   const backwards=dedicated||(!drive.has('faster')&&
     (drive.has('slower')||up<-.22||(analog.brake||0)>.28&&!(analog.thrust>.1)))
   const pressure=dedicated?1:Math.max(-up,analog.brake||0,drive.has('slower')?1:0)
   if(backwards){
     d.hold=false
     if(d.speed<.17||dedicated||d.autoReverse)d.reverseWait=(d.reverseWait||0)+dt
     else d.reverseWait=0
     if(dedicated||d.reverseWait>=.095||d.speed<.025&&d.brake<.15){
       d.manualReverse=false;d.autoReverse=true
     }
     pedal=0;service=Math.max(pressure,drive.pedal||0)
   }else d.reverseWait=0
   if(d.autoReverse){
     d.hold=false
     d.desiredReverse=backwards
     if(backwards){
       pedal=.9*pressure;service=drive.pedal||0
     }else if(!d.reverse)d.autoReverse=false
   }
 }
 const dynamics=free?.motor??getMotor(d,r,bound),body=dynamics.body;
 const rover=moon&&!d.job&&!d.challenge&&!d.preview?d.lunar:null
 if(rover&&d.astrolabe?.target==='moon')return
 const traffic=free||rover?null:worldFor(d);
 // A job may engage a gearbox, brake or auxiliary motor for the next
 // physics tick. Never change the vehicle's base tuning or solver mass.
 // Extra kilograms resist longitudinal and lateral acceleration; empty
 // suspension and collision envelopes retain their original calibration.
 const work=d.job&&d.jobDrive?.until>=d.t?d.jobDrive:null;
 const inertial=1+(work?.payload||0)/dynamics.mass;
 const gripFactor=work?.grip??1;
 const manual=!!work?.manual&&!d.reverse&&!d.desiredReverse;
 const braking=p.braking*(work?.braking??1);
 const serviceDemand=Math.max(service,work?.park?1:manual&&work.retard ? .58 : work?.regen||0);
 const powerCap=p.power*(work?.power??1);
 const inertiaGrip=gripFactor/Math.sqrt(inertial);

 const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
 const damp=rate=>1-Math.exp(-h*rate);
 // Keep the starting cruise until either pedal takes over. Reversing requires stopping.
 if(pedal||service)d.hold=false;
 for(let step=0;step<n;step++){
   d.t+=h;
   if(id==='sub'&&!d.challenge){
     const dir=+drive.has('dive')-+drive.has('surface');
     if(dir)d.targetDepth=Math.max(0,Math.min(260,d.targetDepth+dir*h*12));
   }
   const age=d.t-d.trigger;
   d.action=1-smooth(p.duration*.68,p.duration,age);d.pulse=clamp(age/p.duration);
   if(limitMach){
     const demand=smooth(.86,1,Math.max(thrust,foil?.power||0))*(id==='f35'?1-Math.max(d.action,foil?.hover||0):1)
     d.burner=mix(d.burner||0,demand,damp(demand?1.75:4))
   }
   const sprint=cycle&&!d.reverse&&!d.desiredReverse&&!service?d.action:0
   d.boost=mix(d.boost,Math.max(boosts.has(id)?d.action:sprint,limitMach?d.burner:0),damp(6));
   if(d.desiredReverse!==d.reverse&&d.speed<.08){
     d.speed=0;d.reverse=d.desiredReverse;d.shift=.14;d.gear=1;
     d.throttle=0;d.brake=0;
   }
   const changing=d.desiredReverse!==d.reverse;
   d.shift=Math.max(0,d.shift-h);
   const v=d.speed,wet=road?d.wet:0;
   const speedRatio=foil?.type.cruise?clamp(v/(foil.type.cruise*1.12)):limitMach?clamp(v/p.top):v/p.top;
   const grip=p.grip*inertiaGrip*(1-wet*(id==='rally'||id==='buggy'?.13:.34));
   const wind=d.wind;
   const seaDrag=sea?1+.29*wind+.29*Math.abs(d.turn):1;
   const traction=clamp((1-wet*.34-.19*Math.abs(d.steer)*speedRatio)*inertiaGrip);
   d.traction=traction;
   const reverseMax=cycle?1.76:Math.min(6,p.top*.25);
   const damage=d.damage||0;
   const top=(foil?.type.cruise?foil.type.cruise*1.12:limitMach?sound*limitMach:d.reverse?reverseMax:p.top*(1+.17*d.boost))*(1-.32*damage);
   let net,ay=0,climbRate=0;
   const resistance=p.drag*(.37*v+.66*v*speedRatio)*seaDrag;
   if(foil){
     advanceFoil(d,foil,h,drive,steer,up,thrust,Math.max(analog.brake||0,drive.pedal||0),cruise,top,powerCap,braking)
     net=foil.net;ay=foil.ay;climbRate=foil.type.climb
     if(limitMach){
       const mach=v/sound
       const waveDrag=.195*Math.exp(-(((mach-.99)/.115)**2))
       net=Math.min(net,powerCap*(1-.22*(v/top)**2-waveDrag))
     }
   }else if(air){
     if(up)d.targetAlt=undefined;
     const hover=id==="f35"?d.action:0;
     const goal=cruise*(work?.cruise??1)*(1-.998*hover)*Math.max(.36,d.trim+.6*thrust-.4*(analog.brake||0))*(1+d.boost*.49);
     const airbrake=['flyingwing','airliner','capsule'].includes(id)?d.action:0;
     const climbLoss=space||rotor?0:d.climb*.11;
     const target=limitMach?mix(goal,top,d.burner):goal
     const deficit=target*(1-climbLoss-.23*airbrake)-v;
     d.throttle=mix(d.throttle,clamp(.39+deficit*.048+thrust*.23),damp(3.2));
     d.brake=airbrake;
     let thrustLimit=powerCap
     if(limitMach){
       const mach=v/sound
       const waveDrag=.195*Math.exp(-(((mach-.99)/.115)**2))
       thrustLimit*=1-.22*(v/top)**2-waveDrag
     }
     net=Math.min(thrustLimit,Math.max(-braking,deficit*(space?.94:1.24)));
     const free=d.wide&&!space;
     const liftRate=(work?.lift??1)*(free?(id==='balloon'?13:rotor?21:Math.min(58,17+cruise*.69)):id==='balloon'?6.7:rotor?10.3:Math.min(21,7+cruise*.21));
     const stall=rotor||space||hover?1:smooth(.25,.85,v/cruise);
     const control=d.targetAlt==null?up:Math.max(-1,Math.min(1,(d.targetAlt-d.alt)/liftRate));
     const rate=liftRate*(control*stall-(1-stall)*.38);
     climbRate=liftRate;ay=(rate-body.velocity.y)*damp(1/(p.response*(space?1.48:1.03)+.05))/h;
   }else{
     const cruiseOn=d.hold&&!manual&&!work?.park&&!work?.regen;
     const assist=manual?(work.retard?0:.71):0;
     const targetThrottle=cruiseOn?clamp((resistance+1.8*(d.speedHold-v))/powerCap):Math.max(pedal,assist);
     d.brake=mix(d.brake,changing?1:serviceDemand,damp(sea?5.4:14));
     d.throttle=mix(d.throttle,changing||serviceDemand?0:targetThrottle,damp(sea?3.7:8.7));
     const driveRatio=p.ratios===1?speedRatio:clamp(speedRatio*p.ratios*.79/(d.gear+.02));
     if(!manual&&!d.reverse&&!d.shift&&p.ratios>1){
       if(driveRatio>.79&&d.gear<p.ratios){d.gear++;d.shift=.081+p.response*.43}
       else if(d.gear>1&&speedRatio*p.ratios<d.gear-1.28){d.gear--;d.shift=.118}
     }
     const power=(windOnly?.64+wind*.76:1)*(cycle?1+.146*sin(2*d.crank-.36):id==='kayak'?1+.31*sin(d.t*6):1);
     const torque=1-.54*speedRatio*speedRatio;
     const ratioTorque=manual?1.18-.31*d.gear/p.ratios:1;
     const force=powerCap*power*torque*ratioTorque*(d.throttle*(d.shift?.17:1)+(changing||serviceDemand||d.reverse?0:d.boost*.66));
     net=(cruiseOn&&!d.boost&&!changing?Math.min(powerCap,Math.max(-braking,resistance+(d.speedHold-v)*2.1)):force*traction)-resistance-d.brake*braking*traction;
     if(!cruiseOn)net-=sea?.07:moon?.11:.185;
     if(work&&!changing&&!d.reverse&&!service&&!work.park)net+=(work.assist||0)*traction;
     if(work?.park&&v<.3)net=-v*inertial/Math.max(h,.000001);
     if(d.brake>.54&&v<.1)net=-v/Math.max(h,.000001);
   }
   if(work?.rendezvous&&!changing&&!d.reverse){
     // Relative-thrust mode uses the same solver and actuator limits.
     // Releasing a thruster coasts in the reference frame of the target.
     const {lead,rate,command}=work.rendezvous;
     const axis=Math.max(-1,Math.min(1,command+thrust-(analog.brake||0)));
     const demand=Math.max(.18,Math.min(rate*2.5,v-lead+h*rate*.67*axis));
     net=Math.max(-braking,Math.min(powerCap,(lead+demand-v)/h));
     d.throttle=Math.max(0,net/powerCap);d.brake=Math.max(0,-net/braking);
   }
   net/=inertial;
   if(net>0)net*=1-.61*damage;
   if(d.disabledAt)net=-Math.min(v/h,p.braking+6);
   const targetSpeed=Math.max(0,Math.min(v+net*h,Math.max(top,v-p.braking*h*.76)));
   const signed=(d.reverse?-1:1);

   d.rpm=mix(d.rpm,clamp(.13+.74*speedRatio*(d.reverse?3:p.ratios/d.gear)+d.throttle*.096-d.shift*.46),damp(10));
   const old=d.drift;
   const authority=air?(rotor||space?1:.56+.44*clamp(v/cruise)):clamp(v/(cruise*(sea?.55:.47)));
   d.helm=mix(d.helm,steer,damp((steer?1:1.35)/p.response));
   if(free){
     const start=d.travel
     free.integrate(d,h,targetSpeed,up,thrust,ay,grip,foil)
     if(foil)attitude(d,foil,h)
     if(cycle){
       // Engage the chain from actual wheel travel. While coasting, the
       // freewheel turns independently of the rider's feet and crankset.
       const distance=d.travel-start
       const drive=changing||d.brake>.05?0:clamp(d.throttle*4+d.boost+(d.hold?.91:0))
       d.strokeForce=mix(d.strokeForce,drive,damp(drive>0?18:10))
       const delta=distance/.96*d.strokeForce
       d.crank+=delta
       d.cadence=Math.abs(delta/h)*60/(2*Math.PI)
       d.rpm=d.cadence/p.redline
     }
     body.velocity.y=d.vertical
     continue
   }
   const curve=sea?.65:moon?.72:road?1.18:.73;
   const feedback=1-speedRatio*(road?.26:sea?.12:.08);
   const freedom=d.wide&&r==='alps'?smooth(52,190,d.alt):0;
   const limitZ=bound+freedom*327;
   const recenter=Math.max(-62,Math.min(62,-d.lane*2))*(1-smooth(72,182,d.alt));
   const steering=(work?.steer??1)*(1+(work?.bias||0)*d.helm);
   const stick=foil?(foil.type.gas||foil.type.rotor?d.helm:foil.bank/foil.type.bank)+foil.yaw*.33:d.helm
   const target=rover?0:stick*authority*bound*curve*grip*feedback*steering*signed*(1+freedom*1.33)+(d.wide&&r==='alps'&&Math.abs(d.lane)>bound?recenter:0);
   const lateralTime=p.response*(sea?1.18:moon?1.21:space?1.43:.78)*inertial/Math.max(.08,traction);
   const cap=(road?12:moon?6.9:sea?19:60)*grip;
   const lateralAccel=Math.max(-cap,Math.min(cap,(target-d.drift)*damp(1/lateralTime)/h));
   d.recoil=Math.max(0,(d.recoil||0)-h);
   const before=traffic?[d.start+body.position.x,body.position.y-dynamics.height,body.position.z]:null;
   // Negative rebound velocity must survive the following drivetrain tick.
   const rebound=d.recoil>0&&body.velocity.x*signed<0;
   const requested=rebound?-body.velocity.x*4.5:(signed*targetSpeed-body.velocity.x)/h;
   const ph=d.physics=dynamics.integrate(d,h,requested,lateralAccel,ay,limitZ);
   if(work){ph.payload=work.payload||0;ph.grossMass=dynamics.mass+ph.payload}
   else if(ph.payload!=null){delete ph.payload;delete ph.grossMass}
   const contact=traffic&&stepContacts(d,h,dynamics,before,limitZ);
   d.speed=Math.max(0,Math.min(signed*body.velocity.x,top));
   if(d.speed<1e-6||(!contact&&targetSpeed===0&&ph.contacts>0))d.speed=0;
   if(!(d.recoil>0&&signed*body.velocity.x<0))body.velocity.x=signed*d.speed;
   d.accel=ph.ax;d.drift=body.velocity.z;d.lane=body.position.z;
   if(air){const ceiling=d.wide&&!space?1647:32;d.alt=ph.heave>ceiling-.000001?ceiling:ph.heave< -22.999999?-23:ph.heave;d.vertical=ph.vy;d.climb=Math.max(-1,Math.min(1,d.vertical/climbRate))}
   const lateral=(d.drift-old)/Math.max(.00001,h);
   d.gForce=mix(d.gForce,Math.max(-1,Math.min(1,lateral/9.81)),damp(6));
   d.slip=mix(d.slip,clamp(Math.abs(d.drift-target)/bound*.5+wet*speedRatio*.26),damp(4.4));
   d.turn=mix(d.turn,Math.max(-1,Math.min(1,d.drift/bound)),damp(8));
   d.steer=d.helm*(road?1-.41*speedRatio:1);
   d.bank=mix(d.bank,((bike?.51:air?(rotor?.21:.68):sea?.21:moon?.11:.058)*d.turn+.023*d.gForce),damp(road?7:4));
   d.heave=ph.heave;d.bodyPitch=ph.pitch;
   if(foil)attitude(d,foil,h)
   if(rover){
     const ds=body.position.x-d.travel
     const steerRate=d.helm*1.08/(3.4+.56*d.speed)
     wander(rover,ds,ds*steerRate*(d.heave>.19?.04:1))
     d.turn=d.helm*authority
   }
   if(d.speed||v||contact||rebound)d.travel=body.position.x;
 }
 d.dt=dt;
}
