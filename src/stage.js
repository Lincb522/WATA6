import {airColumn,shadowFocus} from './lightClimate.js'
import {surfaceBackend,updateSurfaceLight} from './surfaceLight.js'
import {militaryCraft} from './defenseFleet.js'
import {buildCivil} from './airliner.js'
import {swimReef} from './world/swimReef.js'
import {roadPlume} from './roadPlume.js'
import {gfx} from './graphics.js';
import {shaderLibrary} from './shaderLibrary.js';
import {viewHands} from './world/viewHands.js';
import {contactScene} from './contacts.js';
import {objectiveArt} from './jobArt.js';
import {abyss} from './abyss.js';
import {marineLife} from './marineLife.js';
import {subsea} from './subsea.js';
import {vistas} from './vistas.js';
import {helm} from './helm.js';
import {deckArt} from './deckArt.js';
import {flightEffects} from './flightEffects.js';
import {flightClouds} from './flightClouds.js';
import {flightHorizon,missionEarth} from './flightHorizon.js';
import {recoveryType} from './orbitalFlight.js'
import {recoveryFilm} from './recoveryFilm.js'
import {recoverySite} from './recoverySite.js';
import {chutes} from './chutes.js';
import {launchpad} from './launchpad.js';
import {ascent} from './ascent.js';
import {finish} from './finish.js';
import {moonMachine} from './moonGarage.js';
import {riviera} from './riviera.js';
import {roadFleet} from './roadFleet.js';
import {airFleet} from './airFleet.js';
import {seaFleet} from './seaFleet.js';
import {expeditionArt,moonRover} from './expeditionArt.js';
import {fleet,isSpace} from './routes.js';
import {horizonMap} from './air.js';
import {createWhale} from './breach.js';
import {scans} from './media.js';
import {ready as texturesReady} from './media.js';
export const ready=texturesReady.then(async textures=>{
 if(coastData.ready)await coastData.ready
 return textures
});
import * as T from 'three';
import {createIsles} from './isles.js';
import {createBike,createStreetBike} from './bike.js';
import {createCoast,coastData} from './coast.js';
import {coastalRide} from './coastalRide.js';
import {handheld} from './handheld.js';
import {fleetCache} from './fleetCache.js';
import {regionPrep} from './regionPrep.js';
import {createPelican} from './pelican.js';
import {createSky} from './sky.js';
import {createWater,wavePoint} from './water.js';
import {createRoad} from './road.js';
import {createBeacon} from './beacon.js';
import {createRain} from './rain.js';
import {climate} from './climate.js';
import {life} from './life.js';
import {cinema} from './post.js';
import {mirror,survey} from './mirror.js';
import {V,group,mat,mesh,sin,cos,mix,smooth} from './model.js';

function lighting(scene,sunDir,hero,scatter,native){
 const sky=new T.HemisphereLight(0xb9dbff,0xffe4dc,.92);scene.add(sky);
 const sun=new T.DirectionalLight(0xffddab,4.4);sun.castShadow=true;scene.add(sun,sun.target);
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:76});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.0062;sun.shadow.bias=-.000084;
 const fill=new T.DirectionalLight(0xfff9ef,.72);fill.position.set(7.6,6.3,-3.79);scene.add(fill);
 const kick=new T.DirectionalLight(0xffd4a0,1.24);kick.position.set(-6,4.9,3.26);scene.add(kick);
 // Warm spill from alternating windows as the rider passes the town.
 const windowLight=new T.PointLight(0xffb965,0,8.5,1.93);scene.add(windowLight);scene.userData.incidentLight=windowLight;
 const bounce=new T.PointLight(0xff9d4f,0,4.2,1.81);
 bounce.position.set(.79,1.18,-.17);hero.add(bounce);
 const lamp=new T.SpotLight(0xffda89,0,8,.431,.84,1.21);
 lamp.position.set(.712,1.007,0);lamp.target.position.set(3.19,.09,0);hero.add(lamp,lamp.target);
 // Forward scattering through the down, fabric and translucent edges of the bill.
 const direction={value:sunDir},seen=new Set();
 if(!native)hero.children[1].traverse(o=>{
   const m=o.material;
   if(!m?.isMeshStandardMaterial||m.userData.edge||m.metalness>.1||m.roughness<.32||seen.has(m))return;
   seen.add(m);
   const tissue={value:m.userData.transmission??0};
   const decorate=m.onBeforeCompile.bind(m);
   m.onBeforeCompile=shader=>{
     decorate(shader,undefined);
     shader.uniforms.membrane=tissue;
     shader.uniforms.featherLight=scatter;shader.uniforms.sunDirection=direction;
     shader.fragmentShader='uniform float membrane; uniform vec3 featherLight,sunDirection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 L=mat3(viewMatrix)*sunDirection,eye=normalize(vViewPosition);
       float contour=pow(1.-clamp(dot(normal,eye),0.,1.),2.58);
       float scatter=contour*(.324+.75*max(dot(normal,L),0.))*(.2+max(-dot(L,eye),0.));
       vec3 fibers=diffuseColor.rgb;
       float thin=smoothstep(.09,.85,dot(-eye,L)*.73-.31*dot(normal,L));
       float glow=membrane*(.109+thin*.77+contour*.38);
       outgoingLight+=featherLight*(scatter*(.19+.72*fibers)+glow*sqrt(max(vec3(.0),fibers))*vec3(1.1,.79,.405));
       #include <opaque_fragment>`);
   };
 });
 const colors=new Map();
 function rgb(hex){if(!colors.has(hex))colors.set(hex,new T.Color(hex));return colors.get(hex)}
 return (x,z,w,t,sun,remote,land)=>{
   const {cover,dusk,rain,storm,fog,flash,night=0,bow=0}=w;
   const lamps=Math.max(night,dusk,storm,.51*rain,.31*fog);
   const brightness=(1.-.934*cover)*(1.-.74*fog);
   const clouds=smooth(.2,.9,cover)*(.4+.6*sin(t*.36+x*.04)**2);
   sunDir.set(-.091+.019*dusk+.041*night,.246-.076*dusk+.31*rain+.131*cover-.078*night,.946).normalize();
   sun.target.position.set(x,hero.position.y+.55,z);sun.position.copy(sun.target.position).addScaledVector(sunDir,36);
   sun.color.set(0xffe4ba).lerp(rgb(0xffae69),dusk).lerp(rgb(0xcce3ff),cover);
   sun.color.lerp(rgb(0x94caff),night);
   sun.intensity=mix(7.63*brightness*(1.-.2*clouds),1.93,night)+flash*1.11;
   sun.shadow.intensity=1.-.46*cover;
   scatter.value.set(1.06,.84-.415*dusk,.51-.398*dusk).multiplyScalar((2.49+.17*dusk)*brightness+.52*flash);
   scatter.value.lerp(V(.27,.54,1.10),night);
   sky.color.set(0x8dc7ff).lerp(rgb(0xb9acff),dusk).lerp(rgb(0xb5d2ed),cover);
   sky.groundColor.set(0x988d80).lerp(rgb(0xb06877),dusk).lerp(rgb(0x96aebc),rain);
   sky.intensity=.618+.916*cover-.115*rain-.54*storm-.176*dusk+flash*.82;
   sky.color.lerp(rgb(0x719fff),night);sky.groundColor.lerp(rgb(0x525890),night);sky.intensity=mix(sky.intensity,.36,night);
   fill.intensity=mix(1.45-.794*cover-.249*dusk+.2*fog+.44*bow,.486,night)+flash*1.72;
   fill.color.set(0xfff5e5).lerp(rgb(0xffdec2),dusk).lerp(rgb(0xc9e3ff),rain);
   fill.color.lerp(rgb(0xffe1b8),bow).lerp(rgb(0xaccbff),night);
   kick.intensity=mix((.78+.45*dusk)*(1.-cover),.39,night)+flash*.94;
   kick.color.set(0xffddb0).lerp(rgb(0xff8c45),dusk);
   kick.color.lerp(rgb(0xff9c5b),night);
   const bouncePower=w.graphics?.fillPower??1;
   // Reserve contrast for sky radiance and the grazing highlights instead
   // of washing all faces with the same fixed studio fill.
   sky.intensity*=bouncePower*.92;fill.intensity*=bouncePower*.77;kick.intensity*=Math.sqrt(bouncePower)*.82;
   scene.environmentIntensity=(mix(.337-.071*dusk-.081*rain-.081*storm,.231,night)+flash*.23)*(w.graphics?.skyReflections??1);
   const row=Math.round((x-4.)/12)*12+4.;
   const street=1.-smooth(68,76,x)+smooth(184,194,x);
   windowLight.color.setHex(0xffb965);windowLight.distance=8.5;windowLight.decay=1.93;
   windowLight.position.set(row,2.96,-4.09);
   windowLight.intensity=(1.-smooth(3.75,6.,Math.abs(x-row)))*street*(night*8.9+.86*dusk+.91*storm);
   bounce.intensity=remote?0:.13*dusk+night*.805+.126*storm;
   const streetLamp=w.openRoad&&remote
   lamp.intensity=streetLamp?lamps*(16+night*72+storm*40):remote?0:lamps*7.14+night*5.2
   lamp.distance=streetLamp?36:8
   if(streetLamp){
     const nose=w.heroSize[0]*.48
     lamp.position.set(nose,1.03,0);lamp.target.position.set(nose+12,.08,0)
   }else{
     lamp.position.set(.712,1.007,0);lamp.target.position.set(3.19,.09,0)
   }
   land?.userData.setLight?.(lamps,w);
   scene.fog.density=.00304+.0048*cover+.00423*rain+.0176*fog+.00123*dusk;
   scene.fog.color.set(0x79b4d5).lerp(rgb(0xde8464),dusk).lerp(rgb(0x90b3cb),cover).lerp(rgb(0x476482),storm).lerp(rgb(0xe2e9ee),fog).multiplyScalar(1.+flash*.85).lerp(rgb(0x2a466e),night);
 };
}
export function stage(canvas,gpu=null){
 surfaceBackend(gpu?.alpineGPU?.leafMaterial);
 const renderer=gpu?.renderer??new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});
 const shaders=shaderLibrary(renderer);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=gpu?T.PCFShadowMap:T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.045,760);
 const sunDir=V(-.091,.246,.946).normalize();
 scene.background=new T.Color(0xb1dbf9);
 scene.fog=new T.FogExp2(0xb0d4ed,.0071);
 Object.assign(scene.userData,scans);
 if(gpu)scene.userData.alpineGPU=gpu.alpineGPU;
 const lazy=handheld&&!gpu;
 const land=lazy?null:createCoast(scene);
 if(!lazy)createIsles(scene);
 const beacon=lazy?null:createBeacon(scene);
 const surveyMap=gpu?.chart??(lazy?null:survey(renderer,scene));
 const bike=lazy?null:createBike(),hero=group(scene),cycle=bike?.group??new T.Group();
 hero.add(cycle);const pelican=createPelican(hero);
 const shore=lazy?coastalRide(scene,renderer,sunDir,cycle):null;
 const chart=shore?.chart??surveyMap;
 const road=lazy?null:createRoad(scene,hero),asphalt=scene.getObjectByName('Asphalt'),fauna=lazy?null:life(scene);
 const terrain=gpu?.terrain??shore?.terrain??horizonMap(renderer,scene,sunDir,hero);
 const sky=gpu?gpu.sky(scene,sunDir,renderer):createSky(renderer,scene,sunDir);
 const reflect=gpu?.mirror??mirror;
 const gulf=reflect(renderer,-10),pavement=reflect(renderer,0);
 const {water,vessels,spindrift}=(gpu?.ocean??createWater)(scene,chart,gulf,sky.uniforms);
 const scatter={value:V()},light=lighting(scene,sunDir,hero,scatter,!!gpu);
 const drops=createRain(scene);
 const whale=lazy?null:createWhale(scene);
 const nativeLand=gpu?.land(scene,land,asphalt,pavement);
 const nativeFX=gpu?.effects(scene);
 const nativeHero=gpu?.dress(renderer,hero,sunDir,scatter.value);
 const post=(gpu?.cinema??cinema)(renderer,scene,camera,terrain,sky.uniforms.field,hero);
 if(gpu)camera.coordinateSystem=T.WebGPUCoordinateSystem;
 const fixed=lazy?null:{bike,land,asphalt,road,beacon,fauna,whale,harbor:riviera(scene)};
 const local=scene.children.filter(o=>o!==hero&&o!==water&&o!==drops.group&&!o.isLight&&!o.userData.skyDome);
 const skies=scene.children.filter(o=>o.userData.skyDome);
 const background=scene.background,spaceBlack=new T.Color(0x010315);
 const bridge=helm(scene,camera),hands=viewHands(scene);
 const contacts=contactScene(scene),waypoint=objectiveArt(scene);
 const lagoon=swimReef(scene)
 const ranges=vistas(scene),seafloor=abyss(scene),faunaBelow=marineLife(scene),oceanLight=subsea(scene);
 let sightings=[];
 const plume=roadPlume(scene),horizon=flightHorizon(scene,gpu?.gpuEarth),clouds=flightClouds(scene,renderer,gpu?.gpuClouds),celebrate=recoveryFilm(scene),recovery=recoverySite(scene),canopy=chutes(scene),aero=flightEffects(scene)
 const maps=expeditionArt(scene,gpu?.gpuEarth),mount=group(hero),garage=fleetCache(mount,makeCraft),pad=launchpad(scene),stages=ascent(scene),ship=deckArt(scene);
 let previous,visible,active,openWorld;
 let sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
 // TSL bakes the light's texel step into the shadow filter. Keep a bounded
 // pool of lights so recorded bind groups keep valid depth and color views.
 const daylight=new Map([[sun.shadow.mapSize.x,sun]]);
 function setSun(n){
   if(daylight.get(n)===sun)return;
   const last=sun;
   if(!daylight.has(n)){
     const item=new T.DirectionalLight(0xffddab,4.4);
     item.target=last.target;item.castShadow=n>0;
     item.shadow.mapSize.set(n||512,n||512);
     item.shadow.normalBias=last.shadow.normalBias;item.shadow.bias=last.shadow.bias;
     item.shadow.autoUpdate=last.shadow.autoUpdate;
     item.shadow.filterNode=last.shadow.filterNode;
     daylight.set(n,item);
   }
   scene.remove(last);sun=daylight.get(n);
   sun.shadow.camera.copy(last.shadow.camera);
   sun.shadow.camera.updateProjectionMatrix();
   scene.add(sun);sun.shadow.needsUpdate=true;
 }
 let airlineKit,defenseKit
 function craft(id,m){
   if(m?.guns){
     if(defenseKit?.unitCode!==m.code){
       defenseKit?.dispose()
       defenseKit=militaryCraft(m)
       defenseKit.unitCode=m.code
       finish(defenseKit.group)
     }
     return defenseKit
   }
   if(id!=='airliner'||!m)return garage.craft(id)
   if(airlineKit?.code!==m.code){
     airlineKit?.dispose()
     airlineKit=buildCivil(m)
     finish(airlineKit.group)
   }
   return airlineKit
 }
 function makeCraft(id){
     if(id==='bike')return createStreetBike()
     const region=fleet[id].region;
     const result=(region==='mesa'?roadFleet:region==='reef'?seaFleet:region==='moon'?(id==='rover'?moonRover:moonMachine):airFleet)(id);
     finish(result.group);
     return result;
 }
 // One backdrop and one post pipeline throughout a space mission. The
 // flight shader owns atmospheric scattering, including on the pad.
 const vacuum=d=>d&&isSpace(d.region);
 function equip(course){
   const remote=!!course,space=vacuum(course);
   if(previous!==remote){
     if(remote){visible=local.map(o=>o.visible);local.forEach(o=>o.visible=false)}
     else if(visible)local.forEach((o,i)=>o.visible=visible[i]);
     previous=remote;
   }
   skies.forEach(o=>o.visible=!space);
   scene.background=space?spaceBlack:background;
   const vessel=remote?craft(course.id,course.unit||course.aircraft):null;
   if(active!==vessel){
     garage.select(vessel);
     active=vessel;
     cycle.visible=!remote;
   }
   // Keep a stable light layout on the two rigs. The bicycle headlight and
   // bounce use zero power outside the coast, preserving the other scenes.
   return vessel;
 }
 let lastAniso=-1,changed=true,lastView='';
 // The display and the rounded render target can have slightly different aspect ratios.
 function size(w,h,samples=2,displayAspect=w/h){
   if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);post.size(w,h,samples);camera.aspect=displayAspect;camera.updateProjectionMatrix();
   gulf.size(w,h,gfx.reflections);pavement.size(w,h,gfx.reflections);
   setSun(gfx.shadows);
   if(lastAniso!==gfx.texture){changed=true;lastAniso=gfx.texture}
 }
 function filtering(id){
   if(changed||id!==lastView){
     changed=false;lastView=id;
     const seen=new Set();
     scene.traverseVisible(o=>{
       const mats=o.material;if(!mats)return
       for(const material of Array.isArray(mats)?mats:[mats]){
         for(const map of [material.map,material.normalMap,material.bumpMap,material.roughnessMap]){
           if(!map||seen.has(map)||map.isRenderTargetTexture||map.isCanvasTexture||!map.generateMipmaps||map.isVideoTexture)continue
           seen.add(map)
           if(map.anisotropy!==gfx.texture){map.anisotropy=gfx.texture;map.needsUpdate=true}
         }
       }
     });
   }
 }
 function show({liveView,eyeView=false,objective=null,course=null,seatView=null,rider=null,temporal=false,still=false,pick,y=0,flight=0,pass=null,pitch=0,beat=0,offset=0,skim=0,t=0,watch=0,hello=-1,cursorX=0,cursorY=0,x=0,z=0,travel=0,phase=travel/.96,open=0,film=false,ring=0,speed=4.8,tap=-1,look=0,joy=0,yaw=0,lean=0,cam=[2,1.65,-3.32],at=[.07,1.32,0],fov=47,focus,aperture=.85,roll=0,exposure=1,weather='clear'}={}){
   const coast=fixed??shore.select(!course);
   const vehicle=equip(course),space=vacuum(course),trip=course?.launch||course?.returnFlight;
   bridge.root.visible=hands.rig.visible=false;
   const parked=course?.world?.park;
   // Compensate for the hero transform. Keep the original vehicle and all
   // of its materials in the scene, without cloning or reloading the craft.
   if(parked){
     mount.position.set(parked.x-x,parked.y-y,parked.z-z).applyAxisAngle(mount.up,-yaw);
     mount.rotation.set(0,-parked.a-yaw,parked.grade||0,'YXZ');
   }else{mount.position.set(0,0,0);mount.rotation.set(0,0,0)}
   if(vehicle)vehicle.group.visible=!seatView&&!(parked||course.world)?.streetCar;
   cycle.visible=!vehicle&&!seatView;
   pelican.setVisible(!course?.arrival&&!seatView&&!eyeView&&!(course?.region==='orbit'&&!watch));
   if(!eyeView&&course?.world?.foot)course.world.viewMuzzle=course.world.viewEject=null;
   const w={...(trip?climate('clear',t):typeof weather==='string'?climate(weather,t):weather),liveView,hardCut:!!course?.arrivalShot,graphics:gfx,heroSize:vehicle?.size,cockpit:!!seatView};
   if(course?.world?.inside)w.rain=0;
   if(course?.region==='alps'&&!course.world?.foot&&!trip){
     const agl=Math.max(0,y-Math.max(0,course.world?.aglBase??0));
     w.cruise=smooth(120,3200,agl);
     const above=smooth(1550,5100+2800*w.storm,agl);
     w.fog*=1-.974*smooth(120,1770,agl);
     w.cover*=1-.81*above;
     w.rain*=1-.98*above;w.storm*=1-.82*above;
     w.flash*=1-.86*above;
   }
   if(parked){w.parkSize=w.heroSize;w.heroSize=[1.1,2,.84]}
   if(course?.world?.foot){w.walker=course.world;w.eyeView=eyeView}
   if(course){course.particles=gfx.particles;course.cockpit=!!seatView}
   if(spindrift.geometry?.isInstancedBufferGeometry){
     const geom=spindrift.geometry;
     geom.userData.full??=geom.instanceCount;
     if(Number.isFinite(geom.userData.full))geom.instanceCount=Math.floor(geom.userData.full*gfx.particles*.01);
   }else if(spindrift.geometry?.attributes?.position){
     spindrift.geometry.setDrawRange(0,Math.floor(spindrift.geometry.attributes.position.count*gfx.particles*.01));
   }
   const globe=missionEarth(course);
   const orbitLight=globe?smooth(5500,55000,globe.height):1;
   if(space)Object.assign(w,{vacuum:true,night:.36*orbitLight,cover:0,wind:0,rain:0,fog:0,storm:0,wet:0,bow:0,flash:0,dusk:0});
   if(skim>0){
     const contact=wavePoint(x,z,t,w.wind);
     y+=skim*(contact.y+10)*.85;pitch+=skim*contact.dx*.54;
   }
   hero.position.set(x,y,z);hero.rotation.order='YXZ';hero.rotation.set(lean,yaw,pitch);
   // Rotate around the Rapier box centre. The rendered rig is authored
   // about its wheel contact, and the parked vehicle lives under the hero.
   const wreck=(parked||course?.world)?.wreck
   if(wreck){
     const {pivot,rotation}=wreck
     const offset=V(0,-pivot,0).applyQuaternion(rotation)
     offset.y+=pivot
     if(parked){
       mount.position.add(offset.applyAxisAngle(mount.up,-yaw))
       mount.quaternion.setFromAxisAngle(mount.up,-yaw).multiply(rotation)
     }else{
       hero.position.add(offset)
       hero.quaternion.copy(rotation)
     }
   }
   pelican(t,phase,open,look,joy,speed,tap,w,{watch,hello,cursorX,cursorY,cam,lean:course?sin(lean)*.48:lean,yaw:course?course.steer*.19:yaw,film,flight,beat,offset,pitch:course?pitch*.42:pitch,id:course?.id,seat:course?.world?.streetCar?[.045,.47,-.33,.69]:vehicle?.seat,course:course||rider});
   if(vehicle){if(!parked){
       if(course.id==='bike')vehicle.update(course,w,pelican.rig.motion.steer)
       else vehicle.update(course)
     }
     else if(course.world.dispatch){
       const {travel,speed}=course.world.dispatch
       vehicle.update({...course,travel,speed,steer:0,brake:speed<2?1:0,rpm:.13+speed*.041,gear:1,reverse:false})
     }}else coast.bike.update(t,travel,phase,w,pelican.rig.motion.steer);
   celebrate(course,hero,vehicle,pelican.female)
   const bay=!course&&!film&&flight>0;
   const wide=!!course&&(!!course.world||course.region==='alps'||course.region==='reef');
   camera.far=course?.world?.surveyBlend?mix(gfx.range,148000,course.world.surveyBlend):course?.world?.highland?148000:globe?Math.max(28000,gfx.range):wide||space||bay?gfx.range:760;
   if(!film&&!seatView&&!course?.preview)fov=Math.min(114,Math.max(20,fov*gfx.fov));
   camera.near=eyeView?.025:course?.world&&!seatView?Math.max(.085,Math.min(1.2,y*.002,Math.hypot(cam[0]-at[0],cam[1]-at[1],cam[2]-at[2])*.065)):wide&&!seatView?Math.max(.085,Math.min(1.48,Math.abs(cam[2])*.007)): .045;
   if(course?.world?.highland||course?.world?.surveyBlend>.4)aperture=.008;
   if(course?.world?.highland&&!seatView&&!eyeView&&!course.world.foot)camera.near=Math.max(camera.near,Math.min(6,Math.hypot(...cam)*.12))
   if(trip&&!seatView&&!eyeView)
     camera.near=Math.max(camera.near,Math.min(3,trip.height*.006,Math.hypot(...cam)*.12))
   const aim=V(...at).add(V(x,y,z))
   camera.position.set(...cam).add(V(x,y,z))
   if(course?.world?.hazard?.water&&!seatView&&!eyeView&&!course.windowSide&&!course.depth){
     const lift=Math.max(0,(openWorld?.hazardLevel?.(camera.position.x,camera.position.z)??-10)+.78-camera.position.y)
     camera.position.y+=lift
     aim.y+=lift*.67
   }
   if(course?.arrivalShot){
     camera.near=course.arrival?.t>2.8?.055:.17
     aperture=.008
   }
   if(vehicle&&watch>.001&&!seatView&&!course.world?.foot){
     // Follow the animated skull instead of aiming at a fixed hull centre.
     const a=(course.faceAngle||0)-yaw,b=.10+(course.faceLift||0),scale=vehicle.seat[3]
     const weight=smooth(.15,.97,watch)
     const dist=Math.max(1.88,1.62/camera.aspect)*scale*(course.faceScale||1)
     const head=pelican.head.getWorldPosition(V());head.y-=.125*scale
     aim.lerp(head,weight)
     camera.position.lerp(V(cos(a)*cos(b),sin(b),sin(a)*cos(b)).multiplyScalar(dist).add(head),weight)
     camera.near=Math.min(camera.near,Math.max(.005,scale*.038))
     fov+=(37-fov)*weight;roll*=1-weight
   }
   camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(aim);camera.rotateZ(roll);camera.updateMatrixWorld(true);
   if(course?.id==='sub')course.sightings=sightings;
   if(seatView){
     bridge.begin(hero,vehicle?.seat,course||rider||{id:'bike',t,travel,speed},seatView,pitch,lean,yaw);
     camera.getWorldDirection(aim).multiplyScalar(10).add(camera.position);
     aperture=.001;focus=3;
   }
   if(vehicle?.windowView&&course.windowSide&&!seatView&&!parked){
     vehicle.windowView(camera,hero,course.windowSide)
     camera.getWorldDirection(aim).multiplyScalar(60).add(camera.position)
     aperture=.001;focus=65
   }
   aero(course,hero,camera,w);
   const shake=course?.world?.hazard?.amp
   if(shake&&gfx.shake>0&&!film){
     camera.rotateZ(.028*shake*gfx.shake*cos(t*27))
     camera.rotateX(.014*shake*gfx.shake*sin(t*39))
     camera.updateMatrixWorld(true)
   }
   const crash=(course||rider)?.collision;
   if(crash&&crash.kind!=='rescue'&&gfx.shake>0&&!film){
     const age=t-crash.t;
     if(age>=0&&age<.68){
       const a=gfx.shake*crash.strength*Math.exp(-6.4*age)*(seatView?.51:1);
       camera.rotateZ(a*.058*Math.cos(age*47));camera.rotateX(a*.042*Math.sin(age*64));camera.updateMatrixWorld(true)
     }
   }
   w.openRoad=!!course?.world&&course.region==='mesa'
   light(x,z,w,t,sun,!!course,coast?.land);
   if(!gfx.shadows)sun.shadow.intensity=0;
   if(course){
     if(space){
       scene.fog.density=globe?mix(.00034,.000012,smooth(20,3700,globe.height)):.00036;
       scene.fog.color.lerp(new T.Color(0x030716),orbitLight);
       if(globe||course.region==='orbit'&&!course.survey&&!course.astrolabe?.target)
         sunDir.set(mix(-.091,-.14,orbitLight),mix(.246,.207,orbitLight),mix(.946,.968,orbitLight)).normalize();
       else sunDir.set(.524,.63,-.491).normalize();
       sun.position.copy(sun.target.position).addScaledVector(sunDir,36);
       sun.color.lerp(new T.Color(0xd8edff),orbitLight);sun.intensity=mix(sun.intensity,4.1,orbitLight);
     }else if(course.region==='mesa'){
       scene.fog.color.lerp(new T.Color(0xf3b589),.413*(1-w.night)*(1-w.cover));
       scene.fog.density+=.00087;
     }
   }
   if(bay){
     const k=smooth(0,.92,flight);
     scene.fog.density=scene.fog.density*(1-k)+k*(.00028+.00011*w.cover+.0006*w.rain+.0026*w.fog);
   }
   if(wide){
     const height=smooth(160,1400,camera.position.y);
     scene.fog.density=.000145+.00008*w.cover+.0004*w.rain+.00036*w.storm+.0026*w.fog;
     scene.fog.density*=1-.37*height;
     scene.fog.color.lerp(new T.Color(0xa8cee0),(.38+.23*height)*(1-w.night)*(1-w.dusk));
   }
   scene.fog.density*=gfx.haze;
   sun.intensity*=gfx.sunPower??1;
   // Outside the atmosphere, keep the key from the mission ephemeris and
   // fade sky fill, without projecting a daylight sky onto an orbital craft.
   if(space)scene.environmentIntensity*=1-.93*orbitLight
   const submerged=oceanLight(course,hero,camera,w,sun);
   shadowFocus(sun,sunDir,camera,hero,w,course)
   updateSurfaceLight(sunDir,sun,w);
   if(submerged){exposure*=1.19+.45*smooth(69,248,course.depth);skies.forEach(o=>o.visible=false);aperture=Math.min(aperture,.055)}
   const under=submerged?course:null;
   const immersion=lagoon(course?.world,camera,w);
   if(immersion){skies.forEach(o=>o.visible=false);aperture=Math.min(aperture,.035)}
   plume(course,vehicle?.size,hero,camera,w)
   openWorld?.render(course,camera,w,y,hero,pelican.rig,vehicle,pelican.female)
   // Keep the current island, the real parked boat and the same land
   // contacts. Only the optical post pass switches to the underwater lens.
   if(immersion)w.submerged=immersion;
   w.continentHaze=course?.world?.surveyBlend||0
   airColumn(w,course,y);
   sky.update(t,w);
   maps(course?.world||course?.deck||submerged?null:course,vehicle,hero,camera,w);
   ranges(course?.world||submerged?null:bay?{region:'reef',bay:true,travel:x,t}:course,hero,camera,w);
   ship(course,hero,w);seafloor(under,hero,camera,w);faunaBelow(under,hero,camera,w);
   sightings=submerged?(faunaBelow.sightings||[]):[];
   if(under)course.sightings=sightings;
   pad(course,hero,w);stages(course,hero,camera);
   const altitude=globe?Math.max(0,globe.height+(course.launch?globe.base||0:course.returnFlight?globe.clearance||0:0)+camera.position.y-hero.position.y):0;
   horizon(course,camera,sunDir,altitude,gfx.clouds);
   clouds(course,camera,w,sunDir,altitude);
   recovery(course,hero,camera,w);canopy(course,hero,camera,w);
   contacts(film||course?.world||course?.preview?null:course||rider,hero,camera,w,vehicle);
   waypoint(objective,hero,camera,t);
   filtering((course?.id||'bike')+Number(submerged)+Number(!!seatView)+Number(bay));
   if(course){
     const sea=!!course.world&&!course.world.inland||course.region==='reef'||!!course.deck;
     nativeLand?.(t,w,x,z,sun);nativeHero?.(w);
     renderer.shadowMap.needsUpdate=true;
     if(gpu)drops.update(t,camera,w,x,z,speed,flight);
     nativeFX?.(t,w,null,camera);drops.group.visible=false;
     water.visible=false;
     spindrift.visible=false;
     water.userData.basin=w.seaWindow
     if(w.puddleGain&&camera.position.y>w.puddleLevel+.155&&(!course.world?.warm||course.id==='bike'&&course.reverse)){
       // Exclude the road surface from its own reflection, retaining wheels
       // and people immediately above the pavement. Reuse the coastal mirror.
       pavement.render(scene,camera,w.puddleLevel+.098)
       w.puddle=pavement
     }
     if(sea&&!submerged&&!immersion){
       water.userData.effects?.(hero.position,course.world?.swimming?.176*(course.world.swimEffort||0):course.deck||course.world&&course.region!=='reef'?0:Math.min(1,speed*.12),null,speed,(course.world?.a??0)+(course.reverse?Math.PI:0),!!course.world,camera.far,
         course.region==='reef'&&!course.deck&&!course.world?.foot?w.heroSize:null);
       gulf.render(scene,camera);
       water.visible=true;spindrift.visible=gfx.particles>0&&w.wind>.28;
     }
     if(!gpu)drops.update(t,camera,w,x,z,speed,flight);
     drops.group.visible=gfx.rain&&!space&&!submerged&&!immersion&&!course.world?.inside;
     bridge.root.visible=!!seatView;
     if(eyeView&&course.world?.foot)hands.present(course.world,camera,pelican.getOutfit(),pelican.female);
   post.draw(t,focus||camera.position.distanceTo(aim),aperture*.715,exposure,w,sunDir,pick,temporal,still);
     return;
   }
   const {harbor,road,beacon,fauna,whale,asphalt}=coast;
   harbor(x,t,w);
   const reflectRoad=gfx.road&&w.wet>.012&&camera.position.y>.1;
   road(x,cam[1]>5,w,t,reflectRoad?pavement:null);beacon(t,w);fauna(t,x,film,open,ring,w,vessels,z,y,flight);
   whale({t,x,z,cam,weather:w,pass});
   water.userData.basin=null
   water.userData.effects?.(hero.position,skim,pass,speed);
   nativeLand?.(t,w,x,z,sun);nativeHero?.(w);
   if(gpu) drops.update(t,camera,w,x,z,speed,flight);
   nativeFX?.(t,w,pass,camera);
   renderer.shadowMap.needsUpdate=true;
   // Both reflection cameras and the main pass share one shadow map for this frame.
   drops.group.visible=false;water.visible=false;asphalt.visible=false;
   gulf.render(scene,camera);
   if(reflectRoad)pavement.render(scene,camera);
   water.visible=true;asphalt.visible=true;spindrift.visible=gfx.particles>0&&w.wind>.28&&camera.position.y<2.8;
   if(!gpu)drops.update(t,camera,w,x,z,speed,flight);else drops.group.visible=true;
   if(!gfx.rain)drops.group.visible=false;
   bridge.root.visible=!!seatView;
   post.draw(t,focus||camera.position.distanceTo(aim),aperture*.715,exposure,w,sunDir,pick,temporal,still);
 }
 // Pick the head or the bill in screen space, even while banking.
 function target(u,v){
  const proj=(x,y,z=0)=>V(x,y,z).applyMatrix4(pelican.head.matrixWorld).project(camera);
  const a=proj(.04,0),b=proj(1.28,-.303);
  if(Math.abs(a.z)>1||Math.abs(b.z)>1)return false;
  const dx=(b.x-a.x)*camera.aspect,dy=b.y-a.y;
  const x=(2*u-1-a.x)*camera.aspect,y=1-2*v-a.y;
  const k=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy+.0001)));
  return Math.hypot(x-k*dx,y-k*dy)<Math.max(.043,(.249-.108*k)*camera.projectionMatrix.elements[5]/camera.position.distanceTo(V().setFromMatrixPosition(pelican.head.matrixWorld)));
 }
 function birdPan(){
   const p=V(hero.position.x+1.14,hero.position.y+2.7,hero.position.z+2.72).project(camera);
   return Math.max(-.87,Math.min(.87,Number.isFinite(p.x)?p.x:0));
 }
 const prepareRegion=regionPrep(shore||{},maps,ranges,seafloor,faunaBelow,ship,pad,stages,clouds,oceanLight,{
   prepare:key=>!key.startsWith('recovery/')||!!celebrate.prepare(key.slice(9)),
   peek:key=>{
     if(!key.startsWith('recovery/'))return []
     const id=key.slice(9)
     return [recovery.prepare(recoveryType(id),id),celebrate.prepare(id)]
   },
   evict(keep,trees){recovery.evict(keep,trees);celebrate.evict(keep,trees)}
 })
 function evictRegions(keep){
   changed=true
   return prepareRegion.evict(scene,keep)
 }
 return {scene,renderer,shaders,size,show,craft,camera,target,
   get female(){return pelican.female},getOutfit:pelican.getOutfit,get world(){return openWorld},
   setFemale:pelican.setFemale,setOutfit:pelican.setOutfit,installWorld(controller){openWorld=controller},limitCabins(n){garage.limit(n);bridge.limit(n);pelican.limitWardrobe(n)},
   colorTarget:()=>post.target,
   mirror:gulf,lights:()=>[...scene.children.filter(o=>o.isLight),...hero.children.filter(o=>o.isLight)],
   coastal:[cycle,hero.children[1],water,...local],
   ocean:[water,spindrift],
   prepareRegion,evictRegions,
   prepareCraft:id=>id==='bike'||garage.prepare(id),prepareOutfit:pelican.prepareOutfit,prepareSeat:bridge.prepare,
   peek:(kind,id)=>kind==='craft'?[garage.peek(id)]:kind==='seat'?[bridge.peek(id),bridge.peekEntry(id)].filter(Boolean):pelican.peekOutfit(id),
   cacheStats:()=>({vehicles:garage.stats(),seats:bridge.stats(),outfits:pelican.wardrobeStats()}),
   get sightings(){return sightings},instrument:bridge.hit,birdPan,backend:gpu?'WebGPU':'WebGL 2',flush:gpu?.flush}
}
