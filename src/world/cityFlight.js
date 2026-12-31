// The continental survey keeps its own WGS84 anchor, including across floating
// origin changes. Only the airport remains a gameplay insert in the air layer.
import * as T from 'three'
import {cities} from './continent.js'
import {surveyFor,requestSurvey,retainSurvey,geoMarks,surveyed,cityVectors} from './citySurvey.js'
import {buildMetropolis,geographicLandmark} from './metropolis.js'
import {surveyRoads} from './surveyRoads.js'
import {surveyVolume} from './surveyVolume.js'
import {streetBank} from './streetBank.js'
import {surveyDetail} from './surveyDetail.js'
import {seedRandom} from '../model.js'
const {hypot,trunc}=Math
const sites=cities.filter(surveyed)
// Fine central inset. Reuse the exact path coordinates from the atlas, so
// shorelines and bridge decks don't smear at the 12 m outer-map texel size.
function central(data,cx,cz){
 const n=2048,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const g=canvas.getContext('2d'),{roads,parks,water,blocks}=cityVectors(data)
 const seed=seedRandom(19491)
 const texture=document.createElement('canvas')
 texture.width=texture.height=256
 const t2=texture.getContext('2d')
 function grain(base,tone,foliage=false){
   t2.fillStyle=base;t2.fillRect(0,0,256,256)
   for(let i=0;i<(foliage?1400:6200);i++){
     const x=seed()*256,z=seed()*256,r=.7+seed()*(foliage?6:1.9)
     t2.fillStyle=tone[i%tone.length]
     if(!foliage)t2.fillRect(x,z,r,r)
     else{
       t2.beginPath();t2.arc(x,z,r,0,Math.PI*2);t2.fill()
       t2.fillStyle='#95ae674d';t2.beginPath();t2.arc(x-1,z-r*.3,r*.67,0,Math.PI*2);t2.fill()
     }
   }
   return g.createPattern(texture,'repeat')
 }
 const soil=grain('#908f83',['#857c6f','#ac9d83','#817e75'])
 const grove=grain('#456339',['#355c38','#335c46','#547245','#436c3f'],true)
 g.translate(1024,1024);g.scale(.5,.5)
 g.fillStyle=soil;g.fillRect(-2048,-2048,4096,4096)
 g.save();g.translate(-cx,-cz)
 g.strokeStyle='#858779';g.lineWidth=92
 for(const line of roads)g.stroke(line)
 g.fillStyle=grove;g.fill(parks)
 const river=g.createLinearGradient(cx-1440,cz-860,cx+1620,cz+1370)
 river.addColorStop(0,'#194c67');river.addColorStop(.4,'#28677a');river.addColorStop(1,'#193d57')
 g.fillStyle=river;g.fill(water,'evenodd')
 g.strokeStyle='#558994';g.lineWidth=6;g.stroke(water)
 g.lineJoin='round';g.lineCap='round'
 for(let i=5;i>=0;i--){
   const width=[18.8,17.4,15.2,13.2,10.6,7.6][i]
   g.strokeStyle=grove;g.lineWidth=width+16;g.stroke(roads[i])
   g.strokeStyle='#c4b8a0';g.lineWidth=width+5;g.stroke(roads[i])
   g.strokeStyle='#565e62';g.lineWidth=width;g.stroke(roads[i])
   if(i<=3){g.strokeStyle='#b7b2a0';g.lineWidth=1.3;g.stroke(roads[i])}
 }
 g.save();g.translate(13,11)
 g.fillStyle='#2529308a';g.fill(blocks);g.restore()
 g.fillStyle='#897e74';g.fill(blocks);g.restore()
 const mask=g.createRadialGradient(0,0,1460,0,0,2046)
 mask.addColorStop(0,'#ffffffed');mask.addColorStop(1,'#ffffff00')
 g.globalCompositeOperation='destination-in';g.fillStyle=mask;g.fillRect(-2048,-2048,4096,4096)
 const t=new T.CanvasTexture(canvas);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
// The transparent cartographic overlays are intentionally depth-biased
// above the DEM. At grazing angles that bias can cover even an opaque
// runway. Cut the airport out of both overlays using the survey UVs.
// A small independent alpha texture survives street-detail recentering.
function airportMask(){
 const n=512,c=document.createElement('canvas')
 c.width=c.height=n
 const g=c.getContext('2d')
 g.fillStyle='white';g.fillRect(0,0,n,n)
 g.translate(n/2,n/2);g.scale(n/24576,n/24576)
 g.fillStyle='black'
 g.fillRect(-1660,-2310,3320,680)
 g.fillRect(-2230,-2159,4460,378)
 const t=new T.CanvasTexture(c)
 t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter
 return t
}
function create(site,data,high,parent,mobile){
 const marks=geoMarks(site)
 const group=new T.Group()
 group.name=site.name+' · 地理航览'
 parent.add(group)
 const district=buildMetropolis(site,mobile,true)
 district.root.position.y=site.level
 group.add(district.root)
 const material=district.mats.facade
 material.side=T.DoubleSide
 const ctx={site,data,marks,group,material,obstacles:district.obstacles.slice()}
 const [u,v]=high.local(site);ctx.u=u;ctx.v=v
 for(const m of marks){
   const parts=[]
   const landmark=geographicLandmark(m,material,parts);landmark.name=m.name
   landmark.position.y=high.ground(u+m.x,v+m.z)
   for(const part of parts)ctx.obstacles.push({...part,y:part.y+landmark.position.y-site.level})
   group.add(landmark)
 }
 // The overlay references the same terrain vertices and UVs as the DEM.
 // Do not dispose the shared geometry, which is owned by createHighlands.
 const atlas=new T.TextureLoader().load('./plateau-data/cities/'+site.id+'.webp',()=>{ctx.ready=true},undefined,()=>{ctx.failed=true})
 atlas.colorSpace=T.SRGBColorSpace;atlas.flipY=false;atlas.anisotropy=4
 const mask=airportMask()
 const paint=new T.MeshBasicMaterial({map:atlas,alphaMap:mask,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const streets=new T.Mesh(high.mesh.geometry,paint)
 streets.frustumCulled=false;streets.visible=false;streets.renderOrder=-50
 streets.name=site.name+' · 道路水系'
 high.mesh.add(streets)
 // A city landmark can lie many kilometres from the nominal centre (e.g.
 // Chengdu Financial City). Follow the selected geographic pin, not the CBD.
 const ref=high.target?.landmark
 const cx=ref?.lon&&high.target.id===site.id?ref.x:0
 const cz=ref?.lon&&high.target.id===site.id?ref.z:0
 let detail
 const network=surveyRoads(data)
 const ground=(x,z)=>high.ground(ctx.u+x,ctx.v+z)
 const volume=surveyVolume(ctx,network,mobile,ground)
 const street=surveyDetail(group,network,district.mats,ground,mobile)
 const bank=streetBank(group,data,ground,mobile)
 ctx.tick=(w,weather)=>{
   ;[ctx.u,ctx.v]=high.local(site)
   group.position.set(ctx.u,0,ctx.v)
   group.scale.set(high.ref.east/site.ref.east,1,high.ref.north/site.ref.north)
   const x=w.x-ctx.u,z=w.z-ctx.v,alt=w.y-high.ground(w.x,w.z)
   district.update(w.time,weather)
   volume(x,z,alt)
   street.update(x,z,alt>410)
   bank?.update(x,z,alt,w.time,weather)
   group.visible=true
   streets.visible=!!ctx.ready
   streets.geometry=high.mesh.geometry
   const {lon,lat}=high.patch
   const tx=32768*trunc(lon*97800/32768)
   const ty=32768*trunc(-lat*110900/32768)
   const sx=site.ref.east/(97800*24576),sz=site.ref.north/(110900*24576)
   atlas.repeat.set(sx,sz);atlas.offset.set(.5+(tx-site.lon*97800)*sx,.5+(ty+site.lat*110900)*sz)
   mask.repeat.copy(atlas.repeat);mask.offset.copy(atlas.offset)
   paint.color.setScalar(1-.84*weather.night)
   const range=hypot(w.x-ctx.u-cx,w.z-ctx.v-cz)
   if(!detail&&!mobile&&range<6000){
     const mat=paint.clone();mat.map=central(data,cx,cz)
     detail=new T.Mesh(streets.geometry,mat)
     detail.frustumCulled=false;detail.renderOrder=-49
     streets.add(detail)
   }
   if(detail){
     detail.geometry=high.mesh.geometry
     detail.material.color.copy(paint.color)
     const fine=detail.material.map
     fine.repeat.copy(atlas.repeat).multiplyScalar(6)
     fine.offset.set(6*atlas.offset.x-2.5-cx/4096,6*atlas.offset.y-2.5-cz/4096)
   }
   return true
 }
 ctx.dispose=()=>{
   if(detail){detail.material.map.dispose();detail.material.dispose()}
   streets.removeFromParent();paint.dispose();atlas.dispose();mask.dispose()
   bank?.dispose();street.dispose();district.dispose()
   group.removeFromParent()
   group.traverse(o=>{
     o.geometry?.dispose()
     if(o.material&&o.material!==material)o.material.dispose()
   })

 }
 return ctx
}
export function cityFlight(parent,high,mobile){
 let ctx
 return (w,weather)=>{
   let nearest,best=mobile?22500:31000
   if(w&&high.mesh&&high.remote)for(const site of sites){
     const [u,v]=high.local(site),r=hypot(w.x-u,w.z-v)
     if(r<best){best=r;nearest=site}
   }
   if(ctx&&ctx.site!==nearest){ctx.dispose();ctx=null;high.airObstacles=null;retainSurvey()}
   if(!nearest)return
   if(!ctx){
     const data=surveyFor(nearest)
     if(data){retainSurvey(nearest.id,data);ctx=create(nearest,data,high,parent,mobile)}
     else requestSurvey(nearest)
   }
   if(!ctx)return
   ctx.tick(w,weather)
   high.airObstacles=ctx.obstacles
   high.surveyCount=ctx.group.userData.footprints
   return nearest
 }
}
