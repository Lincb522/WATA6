import * as T from 'three'
import {viewport} from './viewport.js'
import {group,seedRandom,cos,sin,tau} from './model.js'
import {bindHeights,elevation,touchdown,coordinates,landings,radius} from './lunarTraverse.js'
import {scans} from './media.js'
import {missionEarth} from './flightHorizon.js'
import {solarPhotosphere} from './sun.js'

const names={sun:'太阳',mercury:'水星',venus:'金星',earth:'地球',mars:'火星',jupiter:'木星',saturn:'土星',uranus:'天王星',neptune:'海王星',pluto:'冥王星',moon:'月球',galaxy:'银河系'}
const planets=Object.keys(names)
const orbitalBodies=planets.filter(id=>id!=='sun')
const surfaces=['mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto','moon']
const tint=new T.Color(),temp=new T.Vector3()
const moonViews=new WeakMap()
function locate(g,longitude,latitude){
 const u=longitude*Math.PI/180,v=latitude*Math.PI/180
 g.position.set(cos(u)*cos(v),sin(v),-sin(u)*cos(v)).multiplyScalar(1.011)
 g.quaternion.setFromUnitVectors(temp.set(0,0,1),g.position.clone().normalize())
}
const maps={}
let decoded=false
function map(id){
 if(maps[id])return maps[id]
 const src=scans['orb_'+(id==='venus'?'venus_atmosphere':id)]
 if(!src)return null
 src.colorSpace=id==='lola'?T.NoColorSpace:T.SRGBColorSpace
 return maps[id]=src
}
export function decodeElevation(){
 if(decoded||!map('lola')?.image)return
 const img=map('lola').image,c=document.createElement('canvas')
 c.width=img.width;c.height=img.height
 const ctx=c.getContext('2d')
 ctx.drawImage(img,0,0)
 const data=ctx.getImageData(0,0,c.width,c.height).data
 const sample=new Uint8Array(c.width*c.height)
 for(let i=0;i<sample.length;i++)sample[i]=data[4*i]
 bindHeights(sample,c.width,c.height)
 c.width=c.height=0;decoded=true
}
function globe(id){
 const moon=id==='moon'
 const geo=new T.SphereGeometry(1,moon?256:84,moon?128:52)
 if(moon){
   const {position,uv}=geo.attributes
   for(let i=0;i<position.count;i++){
     const gain=1+elevation(uv.getX(i),1-uv.getY(i))/radius
     temp.fromBufferAttribute(position,i).multiplyScalar(gain)
     position.setXYZ(i,temp.x,temp.y,temp.z)
   }
   geo.computeVertexNormals()
 }
 const material=new T.MeshStandardMaterial({color:map(id)?0xffffff:0x686b72,map:map(id),roughness:1,fog:false,
   bumpMap:moon?map('lola'):null,bumpScale:.022,emissive:0x100e14,emissiveIntensity:.15})
 const planet=new T.Mesh(geo,material)
 planet.name=id==='moon'?'Moon / LROC + LOLA':id
 planet.receiveShadow=false
 return planet
}
function ringSystem(outer,inner,axis){
 const width=1024,px=new Uint8Array(width*4)
 const noise=seedRandom(8821)
 for(let i=0;i<width;i++){
   const f=i/width,cut=axis?.5:f>.642&&f<.695?.07:f>.906&&f<.924?.1:f<.245?.24:1
   const v=(.55+.23*cos(96*f)+.14*cos(250*f)+.09*noise())
   px.set([207*v,182*v,135*v,255*cut*(.62+.31*noise())],4*i)
 }
 const texture=new T.DataTexture(px,width,1)
 texture.needsUpdate=true;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter
 const geo=new T.RingGeometry(inner,outer,200,4)
 const {position,uv}=geo.attributes
 for(let i=0;i<position.count;i++){
   temp.fromBufferAttribute(position,i)
   uv.setXY(i,(temp.length()-inner)/(outer-inner),.5)
 }
 const ring=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture,transparent:true,side:T.DoubleSide,fog:false,depthWrite:false}))
 ring.rotation.x=-Math.PI*.5;ring.material.forceSinglePass=true
 return ring
}
// Tiny additive, vertex-coloured triangles render at the same sizes in
// WebGL 2 and WebGPU. The spiral is a real disc, with a diffuse bulge and
// different scale heights for dark lanes, nebulae and old disc stars.
function* spiral(){
 const r=seedRandom(9737),p=[],c=[],idx=[]
 for(let i=0;i<26000;i++){
   if(!(i%1500))yield
   const bulge=i<4800,d=bulge?.24*r()**1.6:r()**.72
   const h=(r()+r()+r()-1.5)*(bulge?.18:.036)
   const angle=i%4*tau/4+d*5.7+((r()+r()+r()-1.5)*(i%3===0?1.86:.38))
   const x=cos(angle)*d,z=sin(angle)*d
   const length=(i%13?.012:.039)*(.5+r()**2)*(1-.16*d),core=p.length/3
   tint.set(bulge?0xffca84:i%6===0?0xff82c0:i%4===2?0xc4edff:0x99b0ff)
   tint.multiplyScalar((i%13?.15+r()**8*1.14:.031)*(1-.71*d))
   p.push(x,h,z);c.push(tint.r,tint.g,tint.b)
   for(let j=0;j<4;j++){
     p.push(x+length*cos(j*tau/4),h,z+length*sin(j*tau/4))
     c.push(0,0,0);idx.push(core,core+1+j,core+1+(j+1)%4)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
 mesh.material.forceSinglePass=true;mesh.name='Milky Way / spiral disc'
 return mesh
}
export function* solarSystem(sky,lunar,earth,gpuSun){
 decodeElevation()
 const field=new T.Mesh(new T.SphereGeometry(556,104,48),new T.MeshBasicMaterial({
   side:T.BackSide,map:map('stars_milky_way'),color:0xdce7ff,depthWrite:false,fog:false
 }))
 field.visible=!!field.material.map
 field.renderOrder=-50;field.rotation.set(.39,-1.38,.44)
 sky.add(field)
 const sun=group(sky)
 sun.name='Survey / sun'
 const illuminate=yield* solarPhotosphere(sun,gpuSun)
 for(const o of sun.children)if(o.material?.transparent)o.renderOrder=-60
 const sunlight=(lunar?new T.Vector3(.524,.63,-.491):new T.Vector3(-.14,.207,.968)).normalize()
 const zero=new T.Vector3(),up=new T.Vector3(0,1,0),basis=new T.Matrix4()
 const objects={earth}
 for(const id of surfaces){
   const body=group(sky),planet=globe(id)
   body.add(planet);objects[id]=body
   body.name='Survey / '+id
   if(id==='saturn'||id==='uranus')body.add(id==='saturn'?ringSystem(2.32,1.16,false):ringSystem(1.92,1.77,true))
   if(id==='pluto'){
     // The New Horizons map has no southern coverage. Keep the actual
     // hemisphere visible instead of inventing missing terrain.
     planet.rotation.x=.58
   }
   yield
 }
 const pin=group(objects.moon.children[0])
 const label=new T.Mesh(new T.RingGeometry(.025,.033,32),new T.MeshBasicMaterial({color:0xffce61,fog:false}))
 pin.add(label)
 pin.add(new T.Mesh(new T.CircleGeometry(.011,12),label.material))
 pin.visible=false
 const disc=yield* spiral()
 sky.add(disc);objects.galaxy=disc
 const fallback=earth.position.clone()
 const attitude=new T.Quaternion(),front=new T.Vector3(),tilt=new T.Quaternion()
 return (eye,t,d)=>{
   const flight=d.launch||d.returnFlight
   const target=flight?'':d.survey||d.astrolabe?.target
   const atlas=!!(lunar&&target==='moon')
   field.material.color.setScalar(target==='galaxy'?.22:.69)
   pin.visible=!!atlas
   if(atlas){
     if(d.astrolabe)moonViews.set(d.astrolabe,{eye,planet:objects.moon.children[0]})
     const site=d.astrolabe?.choice||coordinates(d.lunar)
     locate(pin,site[0],site[1])
     label.scale.setScalar(1+.13*sin(t*4))
   }
   // Keep the star field, Sun and planets behind the 16.5 km flight shell.
   const mission=missionEarth(d)
   const maxRange=mission?42:Math.max(1,Math.min(19,eye.far/600))
   sky.scale.setScalar(lunar&&!atlas?Math.min(14,maxRange):maxRange)
   attitude.copy(sky.quaternion).invert().multiply(eye.quaternion)
   const f=Math.tan(eye.fov*Math.PI/360),fit=Math.min(1,eye.aspect)
   // The distant sun has a world-space direction. The survey camera
   // instead centres a magnified object beside the vehicle.
   const magnified=target==='sun'
   sun.visible=!target||magnified
   if(sun.visible){
     if(magnified){
       front.set(f*eye.aspect*(eye.aspect<1?.31:.368),f*.142,-1).multiplyScalar(273)
       sun.position.copy(front.applyQuaternion(attitude))
       sun.scale.setScalar(273*f*fit*.474)
     }else{
       sun.position.copy(sunlight).multiplyScalar(433).applyQuaternion(tilt.copy(sky.quaternion).invert())
       sun.scale.setScalar(lunar?5.8:8.1)
     }
     sun.quaternion.setFromRotationMatrix(basis.lookAt(zero,sun.position,up))
     illuminate(t,magnified)
   }
   for(const [i,id] of orbitalBodies.entries()){
     const obj=objects[id],isEarth=id==='earth',selected=target===id
     obj.visible=selected||(!target&&isEarth)||(!lunar&&!isEarth&&id!=='galaxy')
     if(!obj.visible)continue
     if(selected){
       // A tracking view near the top right, leaving the pilot and HUD
       // readable. Saturn's full ring diameter fits inside the viewport.
       const extent=id==='saturn'?2.37:id==='uranus'?1.9:1
       const k=atlas?.558:id==='galaxy'?.799:id==='saturn'?.68:.51
       const h=atlas?-.025*f:f*.155,v=atlas?0:f*eye.aspect*(eye.aspect<1?.31:.383)
       front.set(v,h,-1).multiplyScalar(273).applyQuaternion(attitude)
       obj.position.copy(front)
       const scale=273*f*fit*k/(extent*(isEarth?(lunar?37:214):1))
       obj.scale.setScalar(scale)
       if(!isEarth){
         const spin=id==='moon'?(d.astrolabe?.spin??0)-Math.PI*.5:t*.025
         tilt.setFromEuler(new T.Euler(id==='galaxy'?.73:id==='saturn'?.34:0,id==='galaxy'?t*.024:0,id==='saturn'?-.38:id==='uranus'?1.45:id==='galaxy'?-.3:0,'ZXY'))
         obj.quaternion.copy(attitude).multiply(tilt)
         if(id!=='galaxy'){
           obj.children[0].rotation.y=spin
           if(id==='moon')obj.children[0].rotation.x=d.astrolabe?.pitch||0
         }
       }
     }else if(isEarth){
       obj.scale.setScalar(1)
       if(lunar){
         const pos=d.lunar
         if(pos){
           // In the local chart, Earth's sub-point is close to 0° / 0°.
           obj.position.set(pos.ex,pos.nx,pos.sx).multiplyScalar(362)
           obj.visible=pos.nx>-.09
           obj.scale.setScalar(.51)
         }else obj.position.copy(fallback)
       }
     }else{
       const angle=[.16,1.02,0,1.97,2.81,3.51,4.68,5.42,5.95,-.24][i]+t*(.00046+.00011*(9-i))
       const y=[.21,.32,0,.14,.09,.318,.178,.122,.25,.14][i]
       obj.position.set(427*cos(angle),427*y,427*sin(angle))
       // Reserve enlarged planetary disks for survey mode. Flight sees a
       // distant Moon and point-like planets, even through the small ports.
       obj.scale.setScalar(mission?(id==='moon'?1.91:.14):[2.1,3.4,0,3.2,18.3,13.95,6.1,5.2,1.47,10.3][i])
       obj.rotation.set(.13,t*.019,id==='uranus'?1.44:id==='saturn'?.51:.17)
     }
   }
 }
}

export function skyControls(){
 let root,prior,course,lunar,button,panel,status,canvas,land
 const release=()=>{if(canvas)canvas.hidden=true}
 function pick(x,y){
   const q=course.astrolabe,view=moonViews.get(q)
   if(!view)return
   const {eye,planet}=view
   planet.updateWorldMatrix(true,false)
   const ray=new T.Raycaster()
   ray.setFromCamera({x:x/viewport.width*2-1,y:1-y/viewport.height*2},eye)
   const hit=ray.intersectObject(planet,false)[0]
   if(hit){
     const {uv}=hit
     q.choice=[uv.x*360-180,uv.y*180-90]
     updateLand()
   }
 }
 function updateLand(){
   const q=course.astrolabe,c=q.choice
   land.textContent=c?'在此着陆　'+c[0].toFixed(2)+'° / '+c[1].toFixed(2)+'°':'拖动旋转　·　点选着陆位置'
   land.disabled=!c
 }
 function go(site){
   Object.assign(course.lunar,site)
   const q=course.astrolabe
   q.target='';q.page=false;q.choice=null
   release();redraw()
 }
 function setup(host){
   root=document.createElement('section');root.id='astroControl'
   root.innerHTML='<button type="button" id="astroCycle"></button><div id="astroPanel" hidden></div><small id="astroStatus"></small>'
   host.append(root)
   canvas=document.createElement('div')
   canvas.id='lunaAim';canvas.hidden=true
   canvas.innerHTML='<button type="button"></button>'
   host.closest('.hud').append(canvas)
   land=canvas.firstElementChild
   land.onclick=()=>{
     const c=course.astrolabe.choice
     if(c)go(touchdown(-1,['自选着陆点',...c]))
   }
   let down
   canvas.onpointerdown=e=>{
     if(e.target!==canvas)return
     canvas.setPointerCapture(e.pointerId)
     const q=course.astrolabe
     down=[viewport.x(e),viewport.y(e),q.spin||0,q.pitch||0]
   }
   canvas.onpointermove=e=>{
     if(!down)return
     const q=course.astrolabe
     q.spin=down[2]+(viewport.x(e)-down[0])/viewport.height*4
     q.pitch=Math.max(-1.57,Math.min(1.57,down[3]+(viewport.y(e)-down[1])/viewport.height*4))
   }
   canvas.onpointerup=e=>{
     if(!down)return
     const x=viewport.x(e),y=viewport.y(e)
     if(Math.hypot(x-down[0],y-down[1])<6)pick(x,y)
     down=null
   }
   canvas.onlostpointercapture=()=>down=null
   button=root.firstElementChild;panel=button.nextElementSibling;status=root.lastElementChild
   button.onclick=()=>{course.astrolabe.page=!course.astrolabe.page;redraw()}
   panel.onclick=e=>{
     const b=e.target.closest('button')
     if(!b)return
     const q=course.astrolabe,index=b.dataset.loc,cmd=b.dataset.cmd
     if(index!=null){
       return go(touchdown(+index))
     }else if(cmd==='turn'){q.target='moon';q.spin=(q.spin||0)+(+b.value)}
     else if(cmd==='tilt'){q.target='moon';q.pitch=Math.max(-1.46,Math.min(1.46,(q.pitch||0)+(+b.value)))}
     else {
       q.target=cmd;q.page=lunar&&cmd==='moon'
       if(lunar&&cmd==='moon'){
         const [longitude,latitude]=coordinates(course.lunar)
         q.spin=-longitude*Math.PI/180
         q.pitch=latitude*Math.PI/180
         q.choice=null
       }
     }
     redraw()
   }
   window.addEventListener('keydown',e=>{
     if(root.hidden||!root.offsetWidth||e.metaKey||e.altKey||e.ctrlKey||e.repeat||!course||document.querySelector('dialog[open]'))return
     const q=course.astrolabe
     if(e.code==='BracketRight'||e.code==='BracketLeft'){
       if(lunar){
         q.target='moon';q.page=true;q.spin=(q.spin||0)+(e.code==='BracketRight'?.39:-.39)
       }else{
         const list=['',...planets]
         q.target=list[(list.indexOf(q.target)+(e.code==='BracketRight'?1:-1)+list.length)%list.length]
         q.page=false
       }
       e.preventDefault();redraw()
     }
   })
 }
 function redraw(){
   const q=course.astrolabe
   canvas.hidden=!(lunar&&q.target==='moon')
   if(!canvas.hidden)updateLand()
   panel.hidden=!q.page
   button.textContent=(q.target?names[q.target]:lunar?'月球全图':'星图')+(q.page?'　×':'　⌄')
   if(!q.page)return
   const btn=(cmd,label)=>'<button type="button" data-cmd="'+cmd+'" aria-pressed="'+(q.target===cmd)+'">'+label+'</button>'
   const turn=(axis,n,t)=>'<button type="button" data-cmd="'+axis+'" value="'+n+'">'+t+'</button>'
   panel.innerHTML=(lunar?
     btn('moon','全月视角')+btn('','继续驾驶')+
     landings.map(([name],i)=>'<button type="button" data-loc="'+i+'">'+name+'</button>').join('')+
     turn('turn',-.38,'↶ 西转')+turn('turn',.38,'东转 ↷')+turn('tilt',-.35,'北极')+turn('tilt',.35,'南极')
     :btn('','近地轨道')+planets.map(k=>btn(k,k==='pluto'?'冥王星 · 矮行星':names[k])).join(''))+
     '<small>NASA / GSFC / ASU · New Horizons<br><a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>'
 }
 return d=>{
   if(d?.contactsId<0)return
   const active=d?.astrolabe&&!d.launch&&!d.returnFlight&&!d.preview&&!d.job&&!d.challenge&&(d.lunar||d.region==='orbit')
   if(!active){if(root)root.hidden=true;release();prior=null;return}
   if(!root){const guide=document.getElementById('guide');if(!guide)return;setup(guide)}
   root.hidden=false;course=d;lunar=!!d.lunar
   const label=document.getElementById('siteName'),pin=document.getElementById('routeMark')
   const target=d.astrolabe.target
   root.dataset.tracking=lunar||target?'yes':'no'
   if(lunar||target){
     const name=lunar?'月面探索 · '+d.lunar.name:'轨道观测 · '+names[target]
     const code=lunar?(d.lunar.site<0?'◎':String(d.lunar.site+1).padStart(2,'0')):String(planets.indexOf(target)+1).padStart(2,'0')
     if(label.textContent!==name)label.textContent=name
     if(pin.textContent!==code)pin.textContent=code
   }else if(label.textContent.startsWith('轨道观测')){
     const zone=Math.floor((((d.start+d.travel)%1280)+1280)%1280/320)
     label.textContent='近地轨道 · '+['地球晨线','曙光空间站','卫星阵列','陨石带'][zone]
     pin.textContent=String(zone+1).padStart(2,'0')
   }
   if(lunar&&document.body.classList.contains('cockpit')&&d.astrolabe.target==='moon'){
     d.astrolabe.target='';d.astrolabe.page=false;prior=null
   }
   if(prior!==d.astrolabe){prior=d.astrolabe;redraw()}
   const txt=lunar?coordinates(d.lunar).map((v,i)=>Math.abs(v).toFixed(4)+'°'+(i?(v<0?'S':'N'):(v<0?'W':'E'))).join('  '):''
   if(status.textContent!==txt)status.textContent=txt
 }
}
