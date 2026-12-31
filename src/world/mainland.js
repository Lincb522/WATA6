import {structureHull} from './buildingParts.js'
import {surveyed,surveyFor} from './citySurvey.js'
import {cityFlight} from './cityFlight.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {urbanSkyline} from './urbanForm.js'
import {intercity,intercityPreview} from './intercity.js'
import {cities,siteAt} from './continent.js'
import {buildMetropolis} from './metropolis.js'
import {suburbs} from './suburbs.js'
import {mainlandAir} from './mainlandAir.js'
import {airCorridor} from './airCorridor.js'
import {buildMesaPark} from './mesaPark.js'
import {flightClouds} from './flightClouds.js'
import {metroArt} from './metroArt.js'
import {metroLife} from './metroLife.js'
const {abs,hypot,max}=Math

export function sceneryPreview(key){
 if(key==='intercity')return intercityPreview()
 const mobile=matchMedia('(pointer: coarse)').matches
 const park=key==='mesaPark',city=key==='metro'
 const district=park?buildMesaPark({name:'赤岩公路'},mobile):city?buildMetropolis(cities[2],mobile):null
 const root=district?.root||new T.Group()
 const flight=district?null:flightClouds(root,mobile)
 return {root,frame(cam,weather,x,y,z){
   const a=park?1417:city?-315:0,b=park?-375:city?4:0
   root.position.set(x-a,y,z-b)
   cam.position.set(x,y+(district?2:3300),z)
   cam.lookAt(x+(park?0:30),cam.position.y-(district?0:6),z+(park?30:0))
   cam.updateMatrixWorld(true)
   district?.update(12,weather,a,b)
   if(flight){
     root.position.set(0,0,0)
     flight({x,z,time:12,y:3300,floor:0},weather,cam,{lon:86.92,lat:25.45})
   }
 },disposal(){
   root.removeFromParent();district?.dispose();flight?.dispose()
 }}
}
export function mainland(scene,drive,terrain,high,mobile){
 const root=new T.Group(),actors=new T.Group()
 root.add(actors);scene.add(root)
 const clouds=flightClouds(root,mobile)
 const corridor=airCorridor(root,high,mobile)
 const airspace=mainlandAir(root,high,mobile)
 const roads=intercity(root,high,drive,mobile)
 const fringe=suburbs(root,high,mobile)
 const survey=cityFlight(root,high,mobile)
 // City actors use local coordinates. Keep the player's actual paint,
 // windows and axles when those actors stream out beyond the ring road.
 const owned=new T.Group()
 scene.add(owned)
 let shell
 function showOwned(d,w,weather){
   const car=w?.park||w,paint=car?.streetCar
   owned.visible=!!paint&&!w.warm&&!weather.submerged&&!(d.cockpit&&!w.foot)&&
     (paint.metro?!life:high.remote)
   if(!owned.visible)return
   shell??=metroArt(owned,true)
   owned.position.set(car.x,car.y-.016,car.z)
   owned.rotation.set(0,-car.a,car.grade||0,'YXZ')
   shell.street(null,w.time,weather)
   shell.submit({x:0,z:0,a:0,roadY:0,finish:paint.finish,type:paint.type,close:true,
     steer:d.steer,brake:d.brake>.2,travel:d.travel||0},!w.boarding?.car?w.boarding:null)
   shell.end()
 }
 const proxies=new Map(),live=new Map()
 let district,life,chosen,lastX,lastZ,lastU,lastV,lastObstacles
 function clear(){
   for(const c of live.values())if(c.isValid())drive.world.removeCollider(c,true)
   live.clear();lastX=lastZ=lastU=lastV=undefined
 }
 function detach(){
   roads.clear();clear();life?.dispose();life=null
   district?.dispose();district=null;chosen=null
 }
 function collide(x,z,u,v,h,y){
   const obstacles=chosen===high.airSurvey&&high.airObstacles||district.obstacles
   if(u!==lastU||v!==lastV||obstacles!==lastObstacles)clear()
   lastObstacles=obstacles
   if(y>800){if(live.size)clear();return}
   if(hypot(x-lastX,z-lastZ)<27)return
   lastX=x;lastZ=z;lastU=u;lastV=v
   for(const a of obstacles){
     const c=live.get(a)
     if(abs(a.x-x)>134+.5*a.w||abs(a.z-z)>134+.5*a.d){
       if(c){drive.world.removeCollider(c,true);live.delete(a)}
     }else if(!c){
       live.set(a,drive.world.createCollider((a.vertices?R.ColliderDesc.trimesh(a.vertices,a.indices):a.hull?R.ColliderDesc.convexHull(a.hull):R.ColliderDesc.cuboid(a.w/2,a.h/2,a.d/2))
         .setTranslation(u+a.x,h+a.y,v+a.z).setFriction(.62)))
       structureHull(a,live.get(a))
     }
   }
   drive.world.propagateModifiedBodyPositionsToColliders()
 }
 function update(d,dt){
   const w=d.world
   roads.update(w.highland?w:null)
   const at=w.highland&&siteAt(high,w.x,w.z,chosen?7200:5700)
   const site=at?.site
   w.city=site?.city&&(surveyed(site)||max(abs(at.x),abs(at.z))<2270)?site.id:null
   if(chosen&&site!==chosen)detach()
   const car=w.park||w
   if(!site)return
   const {x,z}=at,u=w.x-x,v=w.z-z,y=w.y-site.level
   if(!district){
     chosen=site;district=surveyed(site)?{root:new T.Group(),obstacles:[],update(){},dispose(){this.root.removeFromParent()}}:site.park?buildMesaPark(site,mobile):buildMetropolis(site,mobile)
     root.add(district.root)
   }
   district.root.position.set(u,site.level,v)
   collide(x,z,u,v,site.level,y)
   if(site.park)return
   const data=surveyFor(site)
   const active=surveyed(site)?!!data&&abs(w.y-high.ground(w.x,w.z))<280:
    (y<350&&max(abs(x),abs(z))<2490||car.streetCar?.metro)&&high.airSurvey!==chosen
   if(active){
     life??=metroLife(actors,drive,terrain,site,mobile,data)
     life.update(d,dt,u,site.level,v)
   }else if(life){life.dispose();life=null}
 }
 function render(d,weather,cam){
   const w=d?.world
   showOwned(d,w,weather)
   root.visible=!!w&&!w.warm&&!weather.submerged&&(!!w.highland||w.surveyBlend>0||d.region==='alps')
   if(!root.visible){high.airSurvey=survey(null,weather);return}
   roads.render(w,weather)
   corridor(w,weather,cam)
   airspace(d.region==='alps'?w:null,weather,cam)
   clouds(d.region==='alps'?w:null,weather,cam,high.pos(w))
   const geo=high.airSurvey=survey(w,weather)
   district?.aerial?.(!!geo&&geo===chosen)
   fringe(d.region==='alps'?w:null,weather,cam,geo)
   for(const s of cities){
     const [u,v]=high.local(s),range=hypot(u-w.x,v-w.z)
     let m=proxies.get(s)
     if(s===chosen||s===geo||surveyed(s)||range>65000){
       if(m){
         m.removeFromParent();m.dispose();proxies.delete(s)
       }
     }else{
       if(!m){m=urbanSkyline(s,mobile);proxies.set(s,m);root.add(m)}
       m.position.set(u,s.level,v)
     }
   }
   if(!chosen)return
   const [u,v]=high.local(chosen)
   const x=w.x-u,z=w.z-v
   if(geo!==chosen)district.update(w.time,weather,x,z)
   life?.render(weather,cam)
 }
 return {update,render,detach,get obstacles(){return district?.obstacles||[]},
   get buildings(){
     if(!chosen||!Number.isFinite(lastU))return null
     return {site:chosen,obstacles:lastObstacles,x:lastU,z:lastV,y:chosen.level}
   }
 }
}
