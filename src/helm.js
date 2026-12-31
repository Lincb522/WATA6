import {viewport} from './viewport.js';
import * as T from 'three';
import {modelCache} from './fleetCache.js';
import {cockpitMaterials} from './cabControls.js';
import {civilKey} from './civilCabProfile.js';
import {cabin} from './cabins.js';
import {returnCabin} from './returnCabin.js';
import {returnEye} from './returnEye.js';
import {group,V,clamp} from './model.js';
import {panel,combiner} from './instruments.js';

export function helm(scene,camera){
 const root=group(scene),mount=group(root),ray=new T.Raycaster();
 root.name='Pilot eye';root.visible=false;
 let selected,selectedId,materials,tablet,hud,controls=[];
 const mappings={'Brake lever':'brake','Bell hammer':'horn','Gear selector':'gear',
   'Flight stick':'stick','Throttle quadrant':'power','Driver control rim':'steer',
   'Steering index':'steer','Steering stem':'bars','Touring paddle':'bars','Burner pull':'power'};
 // Resolve hit targets once when preparing a cockpit. The display and HUD
 // remain attached to the mount and continue to reflect live pilot inputs.
 const rack=modelCache(id=>{
   materials??=cockpitMaterials();
   const kit=id.startsWith('entry/')?returnCabin(id.slice(6),materials):id.startsWith('armor/')?cabin(id.slice(6),materials,true):cabin(id,materials);
   kit.controls=[];
   kit.group.traverse(o=>{
     if(!o.isMesh)return;
     const hand=o.name==='Left grasp'||o.name==='Right grasp';
     const key=o.userData.control||o.parent.userData.control||mappings[hand?o.parent.parent.name:o.name];
     if(key){o.userData.control=key;kit.controls.push(o)}
   });
   return kit;
 },2.65,{ownMaterials:false});
 function begin(hero,seat,d,s,pitch,roll,yaw){
   if(!tablet){tablet=panel();hud=combiner();mount.add(tablet.screen,hud.glass)}
   const capsule=d.returnFlight?.type==='chute';
   const key=capsule?'entry/'+d.id:d.unit?.region==='mesa'?'armor/'+d.id:d.id==='airliner'?civilKey(d.aircraft):d.id;
   if(selectedId!==key){
     selected=rack.get(key);
     selectedId=key;
     rack.select(selected);
     mount.add(selected.group);
     controls=selected.controls;
   }
   const [x,y,z,k]=seat||[.13,1.15,0,.91],aspect=camera.aspect;
   tablet.screen.visible=!selected.civil
   if(selected.civil)hud.glass.visible=false
   if(capsule){
     returnEye(camera,hero,root,mount,d,s);
     selected.update(d);hud.draw(d,s);tablet.update(d,s,pitch,roll,yaw);
     return;
   }
   const air=d.region==='alps'||d.region==='orbit';
   // Seat and hand coordinates use the exterior vehicle's rider scale.
   // The cabin remains fixed to the chassis when the driver looks around.
   const narrow=Math.min(1,aspect*1.19);
   const open=selected.group.userData.station==='saddle';
   camera.fov=selected.civil?72:open?74:71;
   camera.position.copy(V(x+(d.id==='superbike'?.349:.283)*k,y+1.117*k,z).applyQuaternion(hero.quaternion)).add(hero.position);
   camera.quaternion.copy(hero.quaternion);camera.rotateY(-Math.PI/2);
   root.quaternion.copy(camera.quaternion);root.position.copy(camera.position);
   root.scale.setScalar(.963*k);
   mount.scale.set(narrow,narrow,1);
   if(selected.civil)camera.rotateY(-.093)
   camera.rotateX(selected.civil?-.214:air?-.122:open?-.157:-.135);
   const center=aspect<.8?.193:aspect<1.4?.25:viewport.height<745?.251:.286;
   mount.position.y=selected.civil?0:.286*narrow-center-(air?.112:open?.121:.103);
   const effort=clamp(Math.abs(d.speed??0)/14);
   camera.translateX(.015*k*(d.steer||0)*effort);
   camera.translateY(k*(.004*Math.sin((d.t||0)*4.6)*effort-.012*(d.brake||0)));
   camera.translateZ(-.017*k*(d.brake||0));
   const jolt=clamp(d.physics?.impact||0);
   camera.rotateY(s.pan||0);camera.rotateX((s.tilt||0)+.012*jolt*Math.sin(39*d.t));
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   if(selected.civil){selected.update(d,s,pitch,roll,yaw);return}
   selected.update(d);hud.draw(d,s);tablet.update(d,s,pitch,roll,yaw);
 }
 function hit(u,v){
   if(!root.visible||!tablet)return;
   ray.setFromCamera({x:u*2-1,y:1-v*2},camera);
   const point=!selected?.civil&&ray.intersectObject(tablet.screen,false)[0];
   if(!point){
     if(hud.glass.visible&&ray.intersectObject(hud.glass,false).length)return {key:'glass'};
     const grip=ray.intersectObjects(controls,false)[0];
     if(!grip)return;
     return {key:grip.object.userData.control,value:1};
   }
   return {key:tablet.hit(point.uv.x,1-point.uv.y),value:clamp((point.uv.y-.24)/.74)};
 }
 return {root,begin,hit,limit:rack.limit,prepare:rack.prepare,peek:rack.peek,peekEntry:id=>rack.peek("entry/"+id),stats:rack.stats};
}
