import {touchdown,rideHeight,surface} from './lunarTraverse.js';
import {viewport} from './viewport.js';
import {chaseElevation} from './follow.js';
import {trackSite} from './landmarks.js';
import {airLandingFrame} from './airLandings.js'
import {deckStep,deckFrame} from './deckOps.js';
import {contactId} from './contactsWorld.js';
import {directRecovery} from './recoveryFilm.js'
import {reentryFrame} from './reentry.js';
import {tickAirReturn} from './airReturn.js';
import {atmosphere,missionState,missionTick} from './orbitalFlight.js';
import {flightTick,launchView} from './flightOps.js';
import {advance,initHandling} from './handling.js';
import {expansion} from './expansion.js';
import {sin,cos,mix,clamp,PI,tau,smooth} from './model.js';
import {wavePoint} from './water.js';

export const worlds={
 mesa:['赤岩公路','MESA RUN','双峰驿站','落日拱门','仙人掌谷','风车坡'],
 reef:['珊瑚群岛','CORAL KEYS','棕榈湾','白沙港','海峡大桥','远海风场'],
 alps:['云顶雪岭','ALPINE SKY','晨光雪峰','风之谷','气球节','冰川垭口'],
 orbit:['近地轨道','LOW ORBIT','地球晨线','曙光空间站','卫星阵列','陨石带'],
 moon:['月海基地','LUNAR SEA','静海前哨','星尘坑','观测站','采矿营地']
};
// Key, region, vehicle, wardrobe, special action, cruise velocity in m/s, lateral range.
export const manifest=[
 ['chopper','mesa','哈雷风巡航摩托','朋克皮衣','轰油加速',13,4.1],
 ['roadster','mesa','敞篷超跑','度假花衫 · 金链','超频冲刺',22,3.6],
 ['rally','mesa','荒漠越野车','拉力车手','探照飞跃',15,3.8],
 ['formula','mesa','方程式赛车','赛道车手','尾翼减阻',27,3.7],
 ['vespa','mesa','意式踏板车','街头骑手','邮差飞信',8,4.1],
 ['speedboat','reef','水翼快艇','竞速船手','升起水翼',14,22],
 ['jetski','reef','摩托艇','冲浪骑手','跳浪',17,22],
 ['liner','reef','远洋游轮','游轮船长','汽笛喷烟',8,18],
 ['sail','reef','单桅帆船','远航水手','扬帆换舷',7,19],
 ['catamaran','reef','双体游艇','巡游船长','伸展甲板',11,20],
 ['sub','reef','科考潜艇','深潜服','潜航声呐',7,20],
 ['tug','reef','蒸汽拖船','港口船长','收放吊臂',6,18],
 ['destroyer','reef','驱逐舰','海军军官','放飞救援机',12,19],
 ['carrier','reef','航空母舰','舰队指挥官','舰载机弹射',10,18],
 ['plane','alps','螺旋桨飞机','飞行员','特技翻滚',24,36],
 ['jet','alps','战斗机','战斗机飞行员','后掠加力',45,40],
 ['heli','alps','直升机','搜救飞行员','搜救探灯',16,33],
 ['balloon','alps','热气球','复古飞行员','点火升空',7,30],
 ['blimp','alps','飞艇','远征飞行员','涡轮增压',12,36],
 ['glider','alps','滑翔机','滑翔飞行员','展翼滑翔',21,34],
 ['shuttle','orbit','航天器','太空舱外服','展开星帆',28,38],
 ['rocket','orbit','神舟 · 长征二号F','航天员','轨道点火',42,42],
 ['starship','orbit','星舰','深空舱外服','猛禽点火',37,40],
 ['rover','moon','月球车','月面探索服','低重力跳跃',9,12],
 ...expansion
];
export const fleet=Object.fromEntries(manifest.map(([id,region,name,suit,skill,cruise,bound])=>[id,{id,region,name,suit,skill,cruise,bound}]));
// The original coast ride owns the bicycle's catalogue entry. Provide the
// archipelago a normal road profile without registering a second tour stop.
Object.defineProperty(fleet,'bike',{value:{id:'bike',region:'mesa',name:'经典自行车',
 suit:'骑行装',skill:'站姿冲刺',cruise:5.4,bound:4.1}})
export const loop=1280;
export const excursion=32000;
export function freeRoute(d,part=0){
 if(d.region==='moon'){
   d.lunar=touchdown(part%4)
   d.el=d.target[1]=.146;d.az=d.target[0]=-.94
 }
 if(d.region==='alps'||d.region==='reef'){
   d.wide=true;d.start=8000*part+19;
   if(d.region==='alps'){
     d.alt=[197,467,817,1207][part]??197;
     d.el=d.target[1]=.092;
     d.az=d.target[0]=-.89;
   }
 }
 return d;
}
export function progressOf(d,travel=d.travel){
 const size=d.wide?excursion:loop;
 return ((d.start+travel)%size+size)%size/size;
}
export const sectorOf=(d,travel)=>Math.floor(progressOf(d,travel)*4);
export const mod=x=>((x%loop)+loop)%loop;
export const roadZ=x=>10*sin(tau*x/320)-4*sin(tau*x/160+.97)+6*sin(tau*x/640);
export const roadSlope=x=>(roadZ(x+.15)-roadZ(x-.15))/.3;
export const isAir=r=>r==='alps'||r==='orbit';
export const isSpace=r=>r==='orbit'||r==='moon';
export const baseY=r=>r==='alps'?53:r==='reef'?-10:0;
export const baseZ=(r,x)=>r==='mesa'?roadZ(x):r==='reef'?342:0;
export const localX=x=>mod(x+640)-640;
export function departure(id,part=0){
 const {region,cruise}=fleet[id],land=region==='mesa',elevation=isAir(region)?.075:region==='moon'?.067:.12;
 return {...initHandling(id,cruise),contactsId:contactId(),damage:0,depth:0,targetDepth:0,searchlight:true,id,region,speed:cruise,lane:land?2.12:0,alt:0,travel:0,start:part*320+(land&&part===0?51:19),t:0,drift:0,vertical:0,
  steer:0,boost:0,action:0,trigger:-20,horn:-20,turn:0,climb:0,view:0,az:.45,el:elevation,zoom:1,
  target:[.45,elevation,1],approach:0,manual:false,watch:false,challenge:null,preview:false,dt:0};
}
export function relay(id,part,selected={}){
 const stops=Object.keys(worlds),start=stops.indexOf(fleet[id].region);
 const defaults={mesa:['roadster',1],reef:['jetski',2],alps:['plane',2],orbit:['shuttle',1],moon:['rover',0]};
 const legs=stops.map((_,i)=>{
   const r=stops[(start+i)%stops.length];
   if(!i)return {id,part};
   const [fallback,port]=defaults[r];
   return {id:fleet[selected[r]]?.region===r?selected[r]:fallback,part:port};
 });
 return {legs,index:0,hit:0,seconds:0};
}
export function challenge(d){
 const {bound,cruise,region}=fleet[d.id],air=isAir(region);
 d.lane=0;
 const radius=region==='mesa'?1.72:region==='reef'?6.8:region==='moon'?4.3:10;
 const gap=Math.max(cruise*(3.36+Math.max(0,d.p.response-.27)*3.64),radius*5.7);
 const part=Math.floor(mod(d.start)/320);
 const lanes=[[0,-.51,.46,.13,-.58,.55,0],[0,.51,.04,-.56,.29,-.51,.46],
              [0,.35,-.46,.55,-.38,-.58,.25],[0,-.55,-.08,.53,.19,-.5,.34]][part];
 const points=lanes.map((n,i)=>({
   dist:gap*(i+1.23),lane:n*bound,alt:air?(part%2?-1:1)*[0,9,1,-11,-2,10,1][i]:0,rad:radius
 }));
 d.challenge={points,hit:0,at:0,seconds:0,done:false,combo:0,bestCombo:0};
 d.view=1;d.az=d.target[0]=-1.57;d.el=d.target[1]=region==='mesa'?.27:.245;
}
export function pilot(d,dt,drive,paused,signal){
 const {region,id}=d,air=isAir(region);
 const damp=v=>1-Math.exp(-dt*v);
 if(!paused){
   if(missionState(d))missionTick(d,dt,drive);
   else if(d.airReturn)tickAirReturn(d,dt,drive,fleet[id].cruise);
   else if(d.deck)deckStep(d,dt,drive);
   else if(d.runway)flightTick(d,dt,drive,fleet[id].cruise);
   else advance(d,dt,drive,fleet[d.id]);
   const race=d.challenge;
   if(race&&!race.done){
     race.seconds+=dt;
     const gate=race.points[race.at];
     if(d.travel>=gate.dist){
       const ok=Math.hypot(d.lane-gate.lane,air?d.alt-gate.alt:0)<gate.rad;
       if(ok){race.hit++;race.combo++;race.bestCombo=Math.max(race.combo,race.bestCombo)}
       else race.combo=0;
       race.last=ok;race.when=d.t;race.at++;
       race.done=race.at===race.points.length;
       signal(ok,race);
     }
   }
 }
 if(d.site)trackSite(d);
 d.approach=mix(d.approach,+d.watch,damp(4.5));
 d.az=mix(d.az,d.target[0],damp(9));d.el=mix(d.el,d.target[1],damp(9));d.zoom=mix(d.zoom,d.target[2],damp(9));
}
export function travelFrame(d,ratio,weather,craft){
 const {region:r,id,t,speed,travel,steer,turn,boost,action,pulse=1,view,preview}=d;
 const [length,height,width]=craft.size,[sx,sy,sz,scale]=craft.seat;
 const land=r==='mesa',sea=r==='reef',air=isAir(r),lunar=r==='moon',space=isSpace(r);
 const rover=lunar&&!d.job&&!d.challenge&&!d.preview?d.lunar:null
 const world=d.world,x=rover?.x??world?.x??d.airReturn?.x??localX(d.start+travel),z=rover?.z??world?.z??baseZ(r,x)+d.lane;
 let y=baseY(r)+d.alt;
 const tangent=rover?-rover.yaw:world?-world.a:d.airReturn?-d.airReturn.heading:land?-Math.atan(roadSlope(x)):0;
 const bank=d.bank??0,ph=d.physics,foil=r==='alps'&&!d.deck&&!d.runway&&!d.airReturn&&!d.job&&!d.challenge?d.foil:null;
 const rate=clamp(speed/d.p.top);
 let yaw=tangent-Math.atan2((d.reverse?-1:1)*d.drift,Math.max(speed,6))*(land?.7:air?.56:.52),pitch=0,lean=0;
 if(land){
   const bike=['bike','chopper','vespa','superbike'].includes(id);
   const curve=world?0:(roadSlope(x+1)-roadSlope(x-1))*.5*speed**2/(1+roadSlope(x)**2)**1.5;
   const lateral=Math.atan(curve/9.81);
   lean=bike?Math.max(-.57,Math.min(.57,bank+.43*lateral)):-bank-.042*lateral;
   pitch=d.bodyPitch;
   y+=d.heave+Math.abs(pitch)*length*.27+Math.abs(lean)*width*.15;
   if(ph&&!bike)lean=.71*ph.roll-.024*lateral;
   if(id==='rally'){if(!ph)y+=1.24*sin(PI*pulse);pitch+=.185*sin(tau*pulse)}
   if(id==='chopper'||id==='superbike'){pitch+=.067*sin(PI*pulse);y+=Math.max(0,pitch)*.83}
 }else if(lunar){
   const jump=id==='hopper'?6.3:id==='moonbuggy'?2.65:id==='rover'?3.69:0;
   y+=(ph?0:jump*4*pulse*(1-pulse))+d.heave;
   pitch=(jump?.22*sin(tau*pulse):0)+d.bodyPitch+.01*sin(travel*3);lean=ph?.roll??-bank;
   if(rover){
     const [floor,forward,right]=rideHeight(rover,length,width)
     y+=floor;pitch+=forward;lean+=right
   }
 }else if(sea){
   const a=wavePoint(x,z,t,weather.wind),b=wavePoint(x+length*.32,z,t,weather.wind),c=wavePoint(x-length*.32,z,t,weather.wind);
   y=(a.y*2+b.y+c.y)/4; pitch=Math.atan((b.y-c.y)/(.64*length))+.027*boost;
   lean=-a.dz*Math.min(.58,3/length)-bank;
   if(ph){y=-10+ph.heave;pitch=ph.pitch+.024*boost;lean=ph.roll-bank*.75}
   else pitch+=d.bodyPitch*.68;
   if(id==='trimaran'){y+=.24*action;lean+=.14*action}
   if(id==='hover')y+=.056*sin(t*6.14);
   if(id==='kayak')lean+=.041*sin(t*6.8);
   if(id==='jetski'){lean+=2*bank;y+=1.3*sin(PI*pulse);pitch+=.24*sin(tau*pulse)}
   if(id==='sub'){
     const depth=d.depth||0;
     if(!ph)y-=depth;
     pitch+=.24*Math.tanh((d.vertical||0)/6);lean*=.45;
   }
   if(id==='speedboat')y+=.15*boost;
   if(id==='sail')lean-=.12*sin(t*.7)+.12*action;
 }else{
   lean=foil?foil.bank:(ph?.roll??bank)+.015*sin(t*1.53)+.035*weather.wind*sin(t*2.37+x*.085);
   pitch=foil?foil.pitch:(id==='balloon'?0:(ph?.pitch??.195*d.climb))+(r==='alps'?0:.022*sin(2.2*t));
   y+=.28*sin(t*.97);
   if((id==='plane'||id==='canard')&&pulse<1)lean+=tau*smooth(.02,.96,pulse);
   if(id==='canard')pitch+=.18*sin(PI*pulse);
   if(id==='biplane'&&pulse<1){
     const arc=tau*smooth(.03,.97,pulse);pitch+=arc;
     y+=10.5*(1-cos(arc));
   }
   if(id==='autogyro')y+=3.2*sin(PI*pulse);
   if(!foil&&(id==='heli'||id==='rescue'))pitch=-d.bodyPitch*2.5+.08*d.climb;
   if(id==='rocket')pitch+=.34*sin(PI*pulse)+.12;
   if(id==='balloon'||id==='glider')y+=4.1*sin(PI*pulse);
 }
 if(d.orbital&&missionState(d)){
   const s=d.orbital
   yaw=s.heading;pitch=s.pitch;lean=s.bank;y=0
 }
 if(d.runway||d.airReturn){
   const p=d.airReturn||d.runway,h=craft.groundHeight||1.5;
   yaw=tangent;
   y=p.height+h*(1-smooth(34,53,p.height));
   pitch=p.pitch*smooth(0,1.6,p.height)+(craft.groundPitch||0)*(1-smooth(.2,5,p.height));
   lean=bank;
   if(p.phase==='rollout')y-=.015*sin(p.clock*19)*Math.exp(-4*p.clock);
 }
 if(world){
   yaw=tangent
   if(land){ y+=world.y; pitch+=world.grade }
   if(sea){
     // The regular submarine pose already includes its depth.
     pitch=Math.atan((wavePoint(x+cos(world.a),z+sin(world.a),t,weather.wind).y-wavePoint(x-cos(world.a),z-sin(world.a),t,weather.wind).y)*.5)+.024*boost+(id==='jetski'?.24*sin(tau*pulse):0)
   }
   if(sea&&world.hazard?.water){
     const force=world.hazard
     y+=force.surface+10
     pitch+=force.water.pitch*force.float
     lean+=force.water.roll*force.float
   }
   if(air){
     y=world.y
     pitch=world.ground?(craft.groundPitch||0)+(foil?.pitch||0):pitch
     if(world.ground)lean=0
   }
 }
 // Frame the pilot and hull as one subject, with extra space for tall rigs and wings.
 const playerTop=sy+1.62*scale;
 const midY=craft.center?.[1]??(air?Math.max(0,(playerTop-height*.5)*.32):Math.max(height,playerTop)*.47);
 const extent=air?Math.max(height,playerTop+height*.5-midY):Math.max(height,playerTop);
 let az=d.az+(preview?.14*sin(t*.46):0),tilt=d.el+(sea?.121:air?.012:0);
 if(d.wide&&r==='reef'&&id!=='sub')tilt-=.064;
 if(!d.manual&&view===0&&id!=='chopper'&&!preview)az+=.065*sin(.61*t);
 if(view===1){
   if(!d.manual){az=-PI/2;tilt=chaseElevation(d)}
   else if(d.lookHome)tilt=d.el
   az+=d.reverseView||0
 }
 const tall=['balloon','blimp'].includes(id);
 const span=Math.abs(cos(az))*length+Math.abs(sin(az))*width;
 const vspan=Math.max(extent*.89,height)+Math.max(width,length)*Math.sin(Math.abs(tilt))*.52;
 const k=preview?(ratio<1.18?1.64:1.51):1;
 const hfit=Math.max(span*.8,Math.max(length,width)*.59,1.98*scale);
 const vista=!!(d.wide||d.deck)&&!preview;
 const fov=(view===1?(vista?67:56):vista?(r==='alps'?57:51):42)+boost*5+smooth(.4,.97,rate)*(view===1?6:2);
 let dist=Math.max(vspan*.945+(tall?.21:.18)*Math.max(width,length),hfit/(ratio*1.08)+.235*length,Math.max(length,width)*.63)*1.77*d.zoom*k;
 if(!tall&&air)dist=Math.max(dist,Math.max(width,length)*1.22*d.zoom*k);
 if(sea&&length>14)dist=Math.max(dist,1.22*length*d.zoom*k);
 if(view===1)dist=Math.max(dist,(length*1.5+2.4)*d.zoom,extent*2.1*d.zoom);
 if(id==='capsule'&&view===0)dist*=1+.46*action;
 if(d.wide&&r==='alps'&&view===3)dist*=4.3;
 if(d.wide&&id==='sub'&&view===0)dist*=1.15+.18*smooth(0,18,d.depth);
 if(d.wide&&r==='reef'&&view===3)dist*=1.92;
 const face=d.approach;
 let at=[mix(0,sx+.41*scale,face),mix(midY,sy+1.02*scale,face),sz*face];
 if(id==='capsule'&&view===0)at[0]-=length*.28*action*(1-face);
 if(world){
   const intro=world.intro*(1-face)
   az=mix(az,-1.135+.062*sin(t*.32),intro)
   tilt=mix(tilt,land?.142:.219,intro)
   dist*=mix(1,ratio<.9?.96:.92,intro)
   const a=at[0],b=at[2]
   at[0]=a*cos(tangent)+b*sin(tangent);at[2]=-a*sin(tangent)+b*cos(tangent)
 }
 const angle=mix(az,PI*.5+(d.faceAngle||0),face)-tangent+(view===1?.082*turn*(1-face):0);
 if(world?.hazard?.funnel&&!d.manual&&view===1)tilt=mix(tilt,.035,world.hazard.funnel)
 if(world?.wreck&&!world.foot){
   y=world.y
   const moving=world.wreck.shot
   if(!d.manual&&view===1){
     tilt=mix(tilt,.19+.22*clamp(world.wreck.height/13),moving)
     dist*=1+1.32*moving
   }
 }
 tilt=mix(tilt,.118,face);dist=mix(dist,Math.max(2.55,2.32/ratio)*scale,face);
 if(view===1){
   const lead=length*.092*(1-face)*cos(d.reverseView||0)
   at[0]+=lead*cos(tangent);at[2]-=lead*sin(tangent)
 }
 const tracking=r==='orbit'&&!!(d.survey||d.astrolabe?.target)&&!d.job&&!d.challenge&&!d.launch&&!d.returnFlight&&!preview
 if(tracking){
   const blend=1-face
   dist*=1+.59*blend
   const h=dist*Math.tan(fov*PI/360)*blend
   const side=h*ratio*.341,raise=h*.161
   at[0]-=cos(angle)*side+sin(angle)*sin(tilt)*raise
   at[1]+=cos(tilt)*raise
   at[2]+=-sin(angle)*side+cos(angle)*sin(tilt)*raise
 }
 const cam=[at[0]+sin(angle)*cos(tilt)*dist,at[1]+sin(tilt)*dist,at[2]-cos(angle)*cos(tilt)*dist];
 // Leave space for alpine skylines without lowering the collision boom.
 if(world?.highland&&!world.city&&land&&view===1&&face<1)at[1]+=dist*.137*(1-face)*cos(tilt)
 const minCam=world&&air?world.y+.18:d.id==='sub'&&d.depth>.1?-276:d.deck?-200:(d.runway||d.airReturn)?.24:sea?-9.28:land||lunar?.22:air&&r==='alps'?12:-400;
 cam[1]=Math.max(cam[1],(rover?surface(rover,x+cam[0],z+cam[2])+.247:minCam)-y);
 if(id==='sub'&&d.depth>2&&d.targetDepth>0){
    cam[1]=Math.min(cam[1],Math.max(1.94,d.depth-.15));
 }
 if(preview){
   const amount=ratio>=1.18?Math.min(.38,410/viewport.width):0;
   const off=dist*Math.tan(fov*PI/360)*ratio*amount;
   at[0]+=cos(angle)*off;cam[0]+=cos(angle)*off;at[2]+=sin(angle)*off;cam[2]+=sin(angle)*off;
   if(ratio<1.18){at[1]-=dist*.142;cam[1]-=dist*.142}
 }
 const course={id,region:r,t,depth:d.depth,targetDepth:d.targetDepth,searchlight:d.searchlight,wide:d.wide,vtol:d.vtol??0,alt:d.alt,vertical:d.runway?ph?.vy:d.vertical,lane:d.lane,p:d.p,hold:d.hold,trim:d.trim,desiredReverse:d.desiredReverse,runway:d.runway&&{...d.runway},physics:ph,gearDown:d.runway?.gear??0,grounded:d.runway?.height===0,phase:d.runway?.phase,dt:d.dt,brake:d.brake,throttle:d.throttle,rpm:d.rpm,gear:d.reverse?-1:d.gear,slip:d.slip,accel:d.accel,reverse:d.reverse,wind:weather.wind,speed,travel,steer,boost,action,pulse,climb:d.climb,night:weather.night,wet:weather.wet,challenge:d.challenge,start:d.start,horn:t-d.horn,preview};
 if(space){
   course.survey=d.survey
   course.lunar=rover
   course.orbitTime=d.orbitTime;
   if(d.orbital&&missionState(d))Object.assign(course,{orbital:{...d.orbital},phase:'orbit'});
   if(!d.returnFlight&&!d.launch&&!preview&&d.contactsId>0)course.astrolabe=d.astrolabe??={target:'',page:false}
   if(rover&&(course.astrolabe?.target==='moon'||d.survey==='moon')){
     cam[1]+=1200;at[1]+=1200
   }
 }
 if(world){
   course.world={...world};course.gearDown=world.ground?1:1-smooth(8,43,world.y)
   course.grounded=world.ground
 }
 if(d.unit){course.unit=d.unit;course.unitPose=d.unitPose}
 if(d.aircraft){
   course.aircraft=d.aircraft;course.windowSide=d.windowSide
   course.arrivalShot=d.arrivalShot;course.arrival=d.arrival;course.landingState=d.landingState
 }
 if(id==='airliner'){
   course.foil=foil
   course.civilLeg=d.civilLeg
   course.civilBearing=d.civilBearing
 }
 if(foil){
   Object.assign(course,{gearDown:foil.gear,gearManual:foil.gearMode!==-1,flaps:foil.flaps,flightMode:foil.device,
     rotationSpeed:foil.rotation,flapSetting:foil.setting,crew:!!d.crew,engineSpeed:foil.spool,
     speedBrake:foil.drag,rudder:foil.yaw,bank:foil.bank,attitude:foil.pitch,stall:foil.stall})
 }
 if(d.airReturn){
   const p=d.airReturn
   Object.assign(course,{gearDown:p.gear,grounded:p.height===0,phase:p.phase,airReturn:{...p}})
 }
 if(r==='alps'&&!d.deck&&!preview){
   const h=Math.max(0,d.airReturn?.height??d.runway?.height??(world?world.y:53+d.alt))
   course.sonic=atmosphere(h,d.speed)
 }
 Object.assign(course,{faceAngle:d.faceAngle,faceLift:d.faceLift,faceScale:d.faceScale,contactsId:d.contactsId,damage:d.damage,collision:d.collision,obstacles:d.obstacles,job:!!d.job});
 if(id==='bike'){
   Object.assign(course,{crank:d.crank??0,velocity:speed,coasting:!d.hold,
     cadence:d.cadence||0,strokeForce:d.strokeForce||0,shoe:d.brake})
 }
 const frame={x,y,z,cam,at,t,course,weather,travel,speed,phase:id==='bike'?course.crank:t*.54,yaw,pitch,lean,roll:view===1?-.091*bank-.01*d.gForce:air?-.05*steer:0,
  look:.11*steer+.053*sin(t*1.18),watch:face,hello:t-(d.notice??-10),joy:.82*smooth(.0,.14,t-d.horn)*(1-smooth(.21,.71,t-d.horn)),
  fov,aperture:vista&&!d.watch?.067:space?.034:view===1?.11:face>.5?1.38:land?.52:.234,exposure:space?1.13:1.01};
 if(r==='alps')return airLandingFrame(d,d.deck?deckFrame(d,craft,frame):frame,craft,ratio)
 return d.returnFlight?directRecovery(reentryFrame(d,frame,craft),ratio):d.launch?launchView(d,ratio,frame):frame;
}
