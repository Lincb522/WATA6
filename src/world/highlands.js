import {requestSurvey,surveyed,snapSurveySpawn} from './citySurvey.js'
import * as T from 'three'
import {alpineMaterial} from './alpineMaterial.js'
import {slopeAtlas} from './slopeAtlas.js'
import {gridEdge,alpineAxis,alignSummits} from './alpineGrid.js'
import {moraine} from './moraine.js'
import {home,offset,mercator,coordinates,plateauRoute,sampleDEM,origin,viewSite,foothold} from './geoid.js'
import {createStore} from './dem.js'
import {smooth} from '../model.js'
const {min,max,abs,sqrt,hypot,floor}=Math
import {roadHeight,roadUse,roadAt,highways} from './roadGraph.js'
import {deck} from './causeway.js'
import {bank} from './riverBend.js'
import {pointHeight,districtAt} from './continent.js'
// Compile the real vertex layout, samplers and shadow path without bringing
// a whole DEM region into memory on the island loading screen.
export function reliefPreview(scene){
 const surface=alpineMaterial(scene,true)
 const geom=geometry(1),mat=surface.material
 for(let i=0;i<9;i++){
   geom.attributes.position.setXYZ(i,(i%3-1)*6,i===4?.8:0,(floor(i/3)-1)*6)
   geom.attributes.alpine.setXYZ(i,.5,.5,5000)
 }
 geom.computeVertexNormals()
 const root=new T.Mesh(geom,mat)
 root.receiveShadow=true
 return {root,disposal(){root.removeFromParent();geom.dispose();surface.dispose()}}
}
function geometry(edge){
 const n=edge*2+1,count=n*n,geom=new T.BufferGeometry()
 const faces=new Uint32Array((n-1)**2*6)
 for(let j=0,k=0;j<n-1;j++)for(let i=0;i<n-1;i++){
   const a=j*n+i,b=a+n
   faces[k++]=a;faces[k++]=b;faces[k++]=a+1
   faces[k++]=a+1;faces[k++]=b;faces[k++]=b+1
 }
 geom.setIndex(new T.BufferAttribute(faces,1))
 for(const [key,size] of [['position',3],['normal',3],['alpine',4],['uv',2]]){
   geom.setAttribute(key,new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage))
 }
 return geom
}
function lakeMask(row,u){
 if(!row?.length)return 0
 let low=0,high=row.length
 while(low<high){
   const mid=(low+high)>>1
   if(u<row[mid])high=mid
   else low=mid+1
 }
 return low&1
}
const turn=()=>new Promise(r=>requestAnimationFrame(r))
export function createHighlands(scene,local){
 const mobile=matchMedia('(pointer: coarse)').matches,route=plateauRoute()
 const store=createStore(mobile)
 const horizon=new T.Color(0x8dbee9),duskHorizon=new T.Color(0xbb96a5)
 let surface,mesh,field,job,debris,epoch=0,active=false,desired=null,lastScan=-1,lastBuild=-1
 const pos=w=>route.coords(w)
 let deckRef,dx=0,dz=0
 function bridgeAt(x,z){
   if(route.ref!==deckRef){
     deckRef=route.ref
     ;[dx,dz]=offset(deckRef,home.lon,home.lat)
   }
   return deck(x-dx,z-dz)
 }
 const level=pt=>store.level(pt.lon,pt.lat)
 let started=false,focus=null
 function init(){
   if(started)return
   started=true
   highways()
   store.init().then(()=>{if(!active&&focus)store.scan(focus.lon,focus.lat,false)})
 }
 // Nonuniform rectilinear grid, dense over the flight path, stretching into
 // a connected 240-km swath. A small synchronous first pass covers
 // cold starts and jumps before the full grid can be committed.
 function start(pt,close,preview=false){
   const edge=preview?44:gridEdge(mobile),n=2*edge+1
   highways()
   const tiles=new Map(store.tiles),ref=origin(pt.lon,pt.lat)
   const ax=preview?Float32Array.from({length:n},(_,i)=>{
     const r=(i-edge)/edge
     return r*(15400+104600*r*r)
   }):alpineAxis(close,mobile),az=ax.slice()
   if(!preview)alignSummits(ref,tiles,ax,az)
   const p=new Float32Array(n*n*3),c=new Float32Array(n*n*4),norm=new Float32Array(n*n*3),uv=new Float32Array(n*n*2)
   const atlas=slopeAtlas(preview?new Map():tiles,pt,field?.atlas)
   const x0=mercator(pt.lon,pt.lat,12)[0]-atlas.x,perMetre=4096/360/ref.east
   const east=97800/ref.east,u0=(pt.lon*97800)%32768,v0=32768*Math.trunc(-pt.lat*110900/32768)
   const patch={ref,version:store.version,pt,close,tiles,atlas,preview}
   let row=0
   function sampleRow(j){
     const z=az[j],lat=coordinates(ref,0,z).lat
     const v=-lat*110900,shoreline=store.lakes?.[floor((54-lat)*120)]
     const atlasV=(mercator(pt.lon,lat,12)[1]-atlas.y)/3
     const line=5110+min(280,max(-560,(29-lat)*90))
     for(let i=0;i<n;i++){
       const x=ax[i],k=j*n+i,lon=ref.lon+x/ref.east,h=roadHeight(lon,lat,pointHeight(tiles,lon,lat))
       p[3*k]=x;p[3*k+1]=h;p[3*k+2]=z
       uv[k*2]=u0+x*east;uv[k*2+1]=v-v0
       c[4*k]=(x0+x*perMetre)/3;c[4*k+1]=atlasV;c[4*k+2]=line
       c[4*k+3]=lakeMask(shoreline,(ref.lon+x/ref.east-67)*120)
     }
   }
   function lightRow(j){
     const north=max(0,j-1),south=min(n-1,j+1),invZ=1/(az[south]-az[north])
     for(let i=0;i<n;i++){
       const k=(j*n+i)*3
       const left=max(0,i-1),right=min(i+1,n-1)
       const gx=(p[(j*n+left)*3+1]-p[(j*n+right)*3+1])/(ax[right]-ax[left])
       const gz=(p[(north*n+i)*3+1]-p[(south*n+i)*3+1])*invZ
       const up=1/sqrt(1+gx*gx+gz*gz)
       norm[k]=gx*up;norm[k+1]=up;norm[k+2]=gz*up
     }
   }
   function commit(){
     if(!mesh){
       surface=alpineMaterial(scene)
       const mat=surface.material
       mesh=new T.Mesh(geometry(edge),mat);mesh.frustumCulled=false
       mesh.name='青藏高原 · Mapzen elevation';mesh.receiveShadow=true
       scene.add(mesh)
     }else if(mesh.geometry.attributes.position.count!==n*n){
       const previous=mesh.geometry
       mesh.geometry=geometry(edge)
       previous.dispose()
     }
     surface.bind(atlas)
     surface.climate.y=(pt.lon-home.lon)*97800-u0
     surface.climate.z=v0+home.lat*110900
     surface.climate.w=pt.lon
     const attrs=mesh.geometry.attributes
     for(const [name,array] of [['position',p],['normal',norm],['alpine',c],['uv',uv]]){
       attrs[name].array.set(array);attrs[name].needsUpdate=true
     }
     field=patch;lastBuild=performance.now()
   }
   return {patch,work(ms=4){
     const until=performance.now()+ms
     do{
       if(row<n)sampleRow(row)
       else if(row<2*n)lightRow(row-n)
       else if(atlas.work(12))return true
       row++
     }while(performance.now()<until)
     return false
   },commit}
 }
 function shift(w,road=false,air=false,speed=0){
   const moved=route.update(w)
   const span=max(abs(w.z),abs(w.x)*.79)
   w.surveyBlend=route.ref===home?max(smooth(1650,3370,span),air?smooth(36,490,w.y):0):1
   if(moved){
     if(w.foot&&w.bodyImpact)w.bodyImpact=null
     w.highland=route.ref!==home||abs(w.z)>4150||abs(w.x)>5100
   }
   if(air||span>1320||route.ref!==home)init()
   const pt=pos(w),time=performance.now()
   focus=pt
   if(started&&!active&&(time-lastScan>1200||lastScan<0)){
     lastScan=time
     if(air||route.ref!==home||span>2400)store.scan(pt.lon,pt.lat,!!w.highland&&!districtAt(pt.lon,pt.lat),
       air&&!w.ground?{a:w.a,distance:max(0,speed)*18}:null)
   }
   const on=air||route.ref!==home||span>1350
   if(!on)return moved
   if(active)return moved
   const close=road||!!w.ground||!!w.foot
   if(!field||hypot(...offset(field.ref,pt.lon,pt.lat))>36000){
     job=null
     const quick=start(pt,close,true)
     quick.work(Infinity);quick.commit()
   }
   if(!job){
     const drift=field?hypot(...offset(field.ref,pt.lon,pt.lat)):Infinity
     if(field.preview||drift>(close?125:1080)||field?.close!==close||field.version!==store.version&&time-lastBuild>600){
       const same=field&&close===field.close
       // Preserve the sampled inner grid between streaming updates. New
       // tiles may arrive mid-frame even when the pilot is motionless.
       let center=pt
       if(same&&drift<4200){
         const [u,v]=offset(field.ref,pt.lon,pt.lat),s=close?3:mobile?55:34
         center=drift<(close?125:1080)?field.pt:coordinates(field.ref,Math.round(u/s)*s,Math.round(v/s)*s)
       }
       job=start(center,close)
     }
   }
   if(job&&job.work(mobile?2.4:3.6)){
     job.commit();job=null
     // Updated elevations may change after a network refinement. Carry a
     // stopped truck with the surface rather than leaving its wheels buried.
     if(w.highland&&close){
       const car=w.park||w
       const floor=ground(car.x,car.z)
       if(car.floor!=null&&floor>0&&abs(floor-car.floor)>.02){
         if(car.ground)car.y=floor+(car.clearance||1.3)+.09
         else car.y=floor+.048
         car.floor=floor
         return true
       }
     }
   }
   return moved
 }
 async function prepare(site,exact=false,close=false){
   const ticket=++epoch
   active=true;started=true
   try{
     let pt=exact?site:viewSite(site)
     const town=surveyed(site)?site:districtAt(pt.lon,pt.lat,10500)
     const [data]=await Promise.all([requestSurvey(town),store.prime(pt,site.trail)])
     if(data&&surveyed(site)){
       pt=snapSurveySpawn(pt,data)
       // Adapt the initial camera offset to the on-road spawn that was
       // resolved only after the survey arrived.
       if(pt.landmark&&pt!==site)site.landmark=pt.landmark
     }
     if(ticket!==epoch)return
     if(site.trail){
       pt=foothold(site,(x,y)=>sampleDEM(store.tiles,x,y,12))
       if(!pt||level(pt)<12)throw Error('trail')
     }
     const draft=start(pt,close)
     while(!draft.work(7)){await turn();if(ticket!==epoch)return}
     return {pt,commit(){
       route.reset(pt);draft.commit();desired=site;lastScan=-1;job=null
       return [route.ref.x,route.ref.z]
     }}
   }finally{if(ticket===epoch)active=false}
 }
 function reset(){
   epoch++;active=false;desired=null;route.reset();job=null;lastScan=-1
 }
 function ground(x,z){
   const road=bridgeAt(x,z)
   if(road!=null)return road
   if(route.ref===home&&abs(z)<3940&&abs(x)<4980)return local(x,z)
   const p=coordinates(route.ref,x,z)
   const c=districtAt(p.lon,p.lat,1800)
   if(c?.city&&!surveyed(c)){
     const u=(p.lon-c.lon)*c.ref.east,v=(c.lat-p.lat)*c.ref.north
     if(abs(u)<12&&bank(c,u,v)<22)return c.level
   }
   return roadHeight(p.lon,p.lat,pointHeight(field?.tiles||store.tiles,p.lon,p.lat),true)
 }
 function render(c,weather){
   if(!mesh)return
   const w=c?.world
   const remote=w?.highland||w?.park?.highland
   mesh.visible=!!(w&&!w.warm&&!weather.submerged&&(remote||w.surveyBlend>0||c.region==='alps'))
   const pt=mesh.visible&&remote?pos(w):null
   const close=pt&&w.y>2750&&!roadAt(pt.lon,pt.lat,108)&&!districtAt(pt.lon,pt.lat,2280)&&(w.foot||w.ground||w.y-ground(w.x,w.z)<175)
   if(close)debris??=moraine(scene,mobile)
   debris?.update(close?w:null,ground,route.ref)
   if(!mesh.visible)return
   const [x,z]=offset(route.ref,field.pt.lon,field.pt.lat)
   mesh.position.set(x,0,z)
   mesh.scale.set(route.ref.east/field.ref.east,1,route.ref.north/field.ref.north)
   surface.climate.x=(1-weather.night*.89)*(1+weather.cover*.09)
   const amount=w.surveyBlend??+!!remote
   if(amount){
     // Humidity in the boundary layer should not turn a partly cloudy
     // cruise into a whiteout. Keep deliberate marine fog near the surface.
     const clear=weather.cruise||0
     const fog=(.0000188-.0000046*clear+weather.rain*.000089+
       weather.fog**2*.00048+weather.cover*.000004)*(weather.graphics.haze??1)
     scene.fog.density+=(fog-scene.fog.density)*amount
     horizon.set(0x8dbee9).lerp(duskHorizon,weather.dusk)
     scene.fog.color.lerp(horizon,(.21+.52*clear)*(1-weather.cover)*(1-weather.night)*amount)
   }
 }
 function levelAtField(){
   const p=focus||field.pt
   return Number.isFinite(sampleDEM(field.tiles,p.lon,p.lat))
 }
 return {prepare,reset,shift,ground,render,pos,store,level,bridgeAt,
   paved(x,z){return (route.ref!==home||abs(z)>7800||abs(x)>8500)&&roadUse(pos({x,z}))},
   get ref(){return route.ref},
   get mesh(){return mesh},get patch(){return field?.ref},
   local(site){return offset(route.ref,site.lon,site.lat)},
   get remote(){return route.ref!==home},get loading(){return active},
   get target(){return desired},set target(v){desired=v},
   get coverage(){return !field?'none':field.preview?'base':levelAtField()?'detail':'overview'},
   get version(){return field?.version||0}}
}
