// Residents face along +X. Each part is a small vertex-colour mesh shared
// by the walkers and the dynamic skeletons. Dimensions are in metres.
import * as T from 'three'
import {handSurface} from '../handSurface.js'
import {section,bodyPoint} from '../frog.js'
import {sculptFoot,sculptRadius,sculptSource} from '../frogSculpt.js'
import {shorts,uniforms,coatColor,hemlines} from './seasideUniforms.js'
import {createResidentRig,bindResident,skinResident} from './residentRig.js'
const size=.89,profileOffset=.029
const pi=Math.PI,ink=0x18212b,white=0xfff5df,brass=0xfac466,tan=0x9d5737,slate=0x343f4d
const mango=0xffc64d,milk=0xffe3a6,olive=0x694323
export const residents=[
 // outfit, skin, belly, uniform, trim, headwear, stature
 ['街头 01',mango,milk,0x0a958f,0xff8755,0x125e68,1.005],
 ['街头 02',mango,milk,0x253c5e,0xffefd4,white,1.055],
 ['街头 03',mango,milk,0xf0778f,0x397861,0xff9986,.955],
 ['街头 04',mango,milk,0x78463e,0xffcc83,0x63342d,1.092],
 ['街头 05',mango,milk,0x285f8b,0xf7ede0,0xf25b51,1.016],
 ['街头 06',mango,milk,0xeb7925,0xf5ec61,0xffcc44,1.04]
]
const alternate=[
 [0x136ab0,0xff5381],[0x196164,0x82404f],[0x8763be,0x409a78],
 [0x36534c,0x273451],[0x972c45,0x29766b],[0xebb71b,0xf44f42]
]
const eyeShell=new T.SphereGeometry(1,16,12)
const sphere=new T.SphereGeometry(1,11,8),small=new T.SphereGeometry(1,7,5)
const cube=new T.BoxGeometry(),pole=new T.CylinderGeometry(1,1,1,14)
function kit(){
 const p=[],n=[],c=[],i=[]
 const obj=new T.Object3D(),normal=new T.Matrix3(),v=new T.Vector3(),color=new T.Color()
 function part(g,t,x,y,z,w,h,d,a=0,b=0,r=0){
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(a,b,r);obj.updateMatrix()
   normal.getNormalMatrix(obj.matrix);color.setHex(t)
   const base=p.length/3,attr=g.attributes
   for(let j=0;j<attr.position.count;j++){
     v.fromBufferAttribute(attr.position,j).applyMatrix4(obj.matrix)
     p.push(v.x,v.y,v.z);c.push(color.r,color.g,color.b)
     v.fromBufferAttribute(attr.normal,j).applyNormalMatrix(normal)
     n.push(v.x,v.y,v.z)
   }
   for(const k of g.index.array)i.push(base+k)
 }
 const oval=(t,x,y,z,w,h,d,...rot)=>part(w>.061?sphere:small,t,x,y,z,w,h,d,...rot)
 const box=(...a)=>part(cube,...a)
 const band=(...a)=>part(pole,...a)
 function mesh(){
   const g=new T.BufferGeometry()
   for(const [name,array] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(array,3))
   g.setIndex(i);return g
 }
 function curve(t,pts,r,steps=12){
   const path=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)))
   const geometry=new T.TubeGeometry(path,steps,r,5,false)
   part(geometry,t,0,0,0,1,1,1);geometry.dispose()
 }
 // Elliptical sections [height, fore-aft radius, width, centre, tint].
 // Shared vertices give the ankle, wrist and ribbed hems a soft transition.
 function loft(t,rows,hinge){
   const steps=16,base=p.length/3
   for(let j=0;j<rows.length;j++){
     const [y,w,d,x,shade=t]=rows[j]
     const a=rows[Math.max(0,j-1)],b=rows[Math.min(j+1,rows.length-1)]
     color.setHex(shade)
     for(let h=0;h<steps;h++){
       const cs=Math.cos(2*pi*h/steps),sn=Math.sin(2*pi*h/steps)
       p.push(x+w*cs,y,d*sn)
       const vx=cs/w,vz=sn/d
       const vy=-((b[3]-a[3]+(b[1]-a[1])*cs)*vx+(b[2]-a[2])*sn*vz)/(b[0]-a[0])
       if(!j||j===rows.length-1)v.set(0,j?1:-1,0)
       else{
         // The two links overlap around their pivot. Blend their normals
         // toward the same radial direction across the elbow or knee.
         const blend=hinge===undefined?1:smooth((Math.abs(y-hinge)-.013)/.052)
         v.set(vx,vy*blend,vz).normalize()
       }
       n.push(v.x,v.y,v.z);c.push(color.r,color.g,color.b)
       if(j){
         const k=base+(j-1)*steps+h,l=base+(j-1)*steps+(h+1)%steps
         i.push(k,k+steps,l,l,k+steps,l+steps)
       }
     }
   }
 }
 return {part,oval,box,band,curve,mesh,loft}
}
// The same rounded silhouette, inset eyes and warm palette for every
// resident. The straps and outerwear follow the body rings during a stride.
function face(tongue){
 const m=kit()
 for(const e of [-1,1]){
   const [x,y,z]=bodyPoint(12.22,e*.631)
   const lens=(t,u,v,w,h,d)=>m.part(eyeShell,t,
     profileOffset+size*(x+u*.8),size*(y-2.21+v),size*(z+e*u*.59),w,h,d,0,-.64*e,.23)
   lens(0x7d994e,.001,0,.02,.065,.063)
   lens(0x9dcb6b,.006,0,.022,.062,.06)
   lens(0x060d14,.027,-.006,.015,.039,.037)
   lens(0xe5eace,.043,.012,.002,.004,.004)
 }
 if(tongue){
   const [x,y]=bodyPoint(10.97,0,.003),u=profileOffset+size*x,v=size*(y-2.21)
   m.oval(0x381521,u,v,0,.016,.041,.099)
   m.oval(0xe67672,u+.014,v-.037,0,.021,.059,.061)
   m.curve(0xbe6668,[[u+.035,v-.015,0],[u+.035,v-.025,0],[u+.034,v-.042,0]],.0025,3)
 }else{
   const mouth=Array.from({length:17},(_,i)=>{
     const a=(i-8)*.0525,[x,y,z]=bodyPoint(10.97,a,.002)
     return [profileOffset+size*x,size*(y-2.21+.004*(a/.42)**2),size*z]
   })
   m.curve(0x291619,mouth,.0044,16)
 }
 return m.mesh()
}
function blossom(m,x,y,z,s){
 for(let j=0;j<5;j++){
   const a=j*2*pi/5
   m.oval(j%2?0xffe7c9:0xfff6db,x,y+.039*s*Math.cos(a),z+.039*s*Math.sin(a),.015*s,.041*s,.024*s,a)
 }
 m.oval(0xf8ac3d,x+.012*s,y,z,.019*s,.021*s,.021*s)
}
function head(k,woman){
 const m=kit(),{part,oval,band,curve}=m
 if(k===0&&!woman){
   // Plain two-tone baseball cap.
   part(eyeShell,0x254382,.067,.137,0,.203,.143,.198)
   band(0x173360,.069,.132,0,.2,.038,.201)
   part(eyeShell,0xf79b45,.258,.127,0,.161,.018,.183,0,0,-.086)
   part(eyeShell,0x194778,.257,.135,0,.157,.016,.18,0,0,-.086)
   for(const e of [-1,1])curve(0x5399c9,[[.067,.279,0],[.128,.258,e*.087],[.163,.215,e*.139],[.179,.152,e*.161]],.003)
   oval(0xee7535,.067,.281,0,.022,.011,.022)
 }else if(k===0){
   // Open crown tennis visor.
   band(0xed5070,.074,.124,0,.186,.05,.19)
   band(0xffe2b8,.074,.137,0,.185,.008,.191)
   part(eyeShell,0xffe9be,.26,.115,0,.142,.016,.193,0,0,-.09)
   part(eyeShell,0xf55c75,.257,.121,0,.141,.017,.19,0,0,-.09)
 }else if(k===1){
   // Knit caps differ in crown, folded edge and pom-pom.
   const color=woman?0xbc5f83:0x252739,rib=woman?0xffb3c5:0x59627d
   part(eyeShell,color,.056,.151,0,.216,woman?.159:.143,.21)
   band(color,.07,.146,0,.208,woman?.077:.086,.211)
   for(let i=0;i<32;i++){
     const a=i*2*pi/32
     oval(rib,.07+.205*Math.cos(a),.146,.208*Math.sin(a),.009,woman?.038:.044,.009)
   }
   band(woman?white:0x49566d,.07,.187,0,.212,.009,.214)
   if(woman)oval(white,.049,.327,0,.062,.061,.064)
 }else if(k===2&&!woman){
   // Rolled straw brim and a green grosgrain ribbon.
   m.loft(0xe4b15f,[
     [.132,.001,.001,.063],[.134,.285,.297,.063],[.142,.326,.34,.063,0xad712d],
     [.155,.331,.344,.063,0xe9bb6e],[.163,.326,.34,.063,0xffdc8e],
     [.166,.212,.214,.063],[.184,.195,.193,.063],[.251,.179,.178,.063],
     [.28,.165,.165,.063],[.293,.147,.148,.063],[.298,.001,.001,.063,0xc48943]
   ])
   band(0x2c5c45,.063,.189,0,.207,.054,.206)
   band(0x7eab71,.063,.212,0,.202,.009,.201)
   for(let i=0;i<4;i++)band(i%2?0xffce7d:0xd59d48,.063,.229+.012*i,0,.188-i*.003,.004,.188-i*.003)
   for(const e of [-1,1])oval(0x1d4935,.185+.032*e,.19,.162-.024*e,.04,.025,.017,0,.6,e*.31)
   oval(brass,.187,.192,.165,.02,.019,.019)
 }else if(k===2){
   curve(0xf59088,[[.033,.082,-.206],[-.039,.151,-.099],[-.053,.164,.02],[.017,.12,.189]],.019)
   oval(0x368758,.049,.181,.179,.025,.067,.031,.64)
   oval(0x54a169,.051,.092,.221,.027,.027,.048)
   blossom(m,.105,.156,.215,1.12)
   blossom(m,.071,.069,.241,.53)
 }else if(k===3){
   // Wraparound tinted shades with metal temples and a reflected horizon.
   const rim=woman?0xffc7b3:brass,lensTint=woman?0x541d44:0x122331
   for(const e of [-1,1]){
     const lens=(t,x,y,z,w,h,d)=>part(eyeShell,t,x,y,e*z,w,h,d,0,-e*.54,.08)
     lens(rim,.297,.01,.145,.016,woman?.098:.084,.108)
     lens(lensTint,.303,.011,.149,.017,woman?.086:.076,.1)
     lens(woman?0xce557d:0x235169,.307,.035,.15,.016,woman?.05:.045,.092)
     lens(woman?0xffc6dc:0x98dfed,.323,.05,.156,.006,.007,.034)
     curve(rim,[[.25,.039,e*.225],[.175,.042,e*.244],[.063,.043,e*.224]],.006,6)
   }
   curve(rim,[[.34,.026,-.068],[.341,.049,0],[.34,.026,.068]],.006,7)
   if(!woman)m.box(brass,.338,.063,0,.011,.009,.168)
 }else if(k===4){
   // Folded headscarf, knotted behind the head or tied in a bow.
   const fabric=woman?0x229886:0x155782,edge=woman?0x76debf:0x4da5c2
   m.loft(fabric,[
     [.076,.001,.001,.077],[.08,.194,.19,.077],[.089,.2,.197,.077,edge],
     [.102,.197,.192,.077],[.144,.169,.161,.077],[.151,.155,.154,.077,edge],
     [.153,.001,.001,.077]
   ])
   for(let j=-5;j<=5;j++){
     const a=.4*j
     m.box(white,.077+.188*Math.cos(a),.114,.182*Math.sin(a),.007,.019,.019,.785,-a,.52)
   }
   if(woman){
     for(const e of [-1,1])oval(fabric,.128,.205,.106+e*.076,.043,.05,.102,-e*.36)
     oval(edge,.154,.182,.106,.04,.045,.042)
   }else{
     oval(fabric,-.034,.092,.171,.061,.05,.057)
     oval(0x186ca3,-.125,.054,.224,.13,.035,.035,-.37,.42,.42)
     oval(0x164674,-.085,.012,.234,.091,.031,.028,.12,.74,.81)
   }
 }else{
   // Padded over-ear music headphones.
   const body=woman?0xb482cd:0x282330,accent=woman?0xfbcca7:0xf58442
   curve(body,[[.035,.025,-.256],[.034,.18,-.17],[.031,.222,0],[.034,.18,.17],[.035,.025,.256]],.022)
   for(const e of [-1,1]){
     oval(woman?white:ink,.032,.014,e*.238,.084,.109,.044)
     oval(body,.032,.014,e*.271,.078,.095,.035)
     oval(accent,.032,.014,e*.299,.055,.061,.012)
     oval(body,.032,.014,e*.309,.039,.045,.007)
   }
 }
 return m.mesh()
}
// Keep the same adult's outfit and proportions as the view or pose changes.
const isWoman=a=>a.id%2===1
function earrings(){
 const m=kit(),ring=new T.TorusGeometry(.026,.0055,6,16)
 for(const e of [-1,1]){
   m.oval(white,.087,-.072,e*.22,.014,.013,.014)
   m.part(ring,brass,.087,-.099,e*.23,1,1.13,1,0,-e*.71)
 }
 return m.mesh()
}
const clamp=v=>Math.max(0,Math.min(1,v))
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
// Concentrate samples at the fitted front and waist. Both silhouettes share
// the same index buffer, skin weights and the player character's bodyPoint.
const segments=48,steps=segments+1,levels=[]
for(let row=0;row<=16;row+=row<2||row>=8?.5:row<4?.25:.125)levels.push(row)
// Coincident rings at the waist keep atlas interpolation within a single tile.
const waist=levels.indexOf(4)
levels.splice(waist,0,4)
const bell=(x,r)=>Math.exp(-((x/r)**2))
function contour(woman,k){
 const hem=hemlines[+woman][k]
 const rings=levels.map(row=>{
   const h=.746+size*(section(row)[0]-2.21)
   const offset=profileOffset+.051*smooth((.64-h)/.46)
   const points=[]
   for(let i=0;i<steps;i++){
     const u=2*pi*(i/segments-.5),a=u-.47*Math.sin(u),c=Math.cos(a),sn=Math.sin(a)
     let [x,,z]=bodyPoint(row,a)
     x=offset+size*x;z*=size
     const waist=bell(h-.111,.157),hips=bell(h+.16,.154)
     const y=100-200*h,wear=smooth((y-8)/5)*smooth((hem+4-y)/7)
     const belt=bell(y-hem,4),trousers=smooth((y-93)/12)
     const side=sn*sn,front=Math.max(0,c)
     // Round the nape into the back. Keep the lower belly uninterrupted.
     const shoulder=bell(h-.418,.113)
     z+=sn*(.024*shoulder+.014*hips-.014*waist)
     x-=.024*shoulder*(1-c)*.5
     if(woman){
       // A broad convex envelope for the cloth with a shallow centre seam.
       // Preserve the ribcage in side view rather than adding a pointed cone.
       const mound=bell(h-.298,.174),bust=bell(h-.273,.137)
       const lift=.089*mound+.052*bust
       const valley=.047*bell(a,.206)*bust,peak=.025*bell(Math.abs(a)-.43,.265)*bust
       x+=front*front*(lift+peak-valley)-.032*waist*c
       z+=sn*(.019*hips-.034*waist+.014*mound)
     }
     else{
       const stomach=bell(h-.018,.225)
       x+=.036*stomach*front
       z+=sn*(.021*waist+.014*shoulder)
     }
     const rib=wear*(.010+.0026*Math.cos(a*17+12*h)*side)+.007*belt+.008*trousers
     x+=rib*c;z+=rib*sn
     const shade=1-.18*bell(h-.065,.048)*front-.086*bell(h+.32,.084)-.11*side*bell(h-.35,.12)
     points.push({x,z,u:(1+(a+.47*sn)/pi)*.5,v:(88+y)/272,shade})
   }
   return {h,points}
 })
 const up=new T.Vector3(),tangent=new T.Vector3()
 for(let j=0;j<rings.length;j++){
   const prev=rings[Math.max(0,j-1)],next=rings[Math.min(j+1,rings.length-1)],row=rings[j].points
   for(let i=0;i<steps;i++){
     const a=prev.points[i],b=next.points[i],l=row[(i+segments-1)%segments],r=row[(i+1)%segments]
     up.set(b.x-a.x,next.h-prev.h,b.z-a.z)
     tangent.set(r.x-l.x,0,r.z-l.z)
     row[i].normal=new T.Vector3().crossVectors(up,tangent).normalize()
   }
 }
 // The material variants share the bind surface. A soft band on each side
 // follows the corresponding humerus or thigh where it enters the torso.
 const points=rings.flatMap(row=>row.points),split=levels.indexOf(9)
 const position=new T.Float32BufferAttribute(new Float32Array(points.length*3),3)
 const normals=new T.Float32BufferAttribute(new Float32Array(points.length*3),3)
 const skin=bindResident(position,normals,i=>{
   const row=Math.floor(i/steps),h=rings[row].h,{x,z,normal}=points[i]
   position.setXYZ(i,x,h,z);normals.setXYZ(i,normal.x,normal.y,normal.z)
   const lower=h<.32,base=lower?0:1
   const t=lower?smooth((h+.07)/.39):smooth((h-.38)/.293)
   const shoulder=h>.16
   const side=smooth((Math.abs(z)-.205)/.141)
   const seam=shoulder?.148*bell(h-.355,.111):.107*bell(h+.135,.11)
   const edge=Math.round(64*side*seam)/64
   const branch=row>=split?2:h>.103?1:0
   return [branch,base,(1-t)*(1-edge),base+1,t*(1-edge),(shoulder?3:7)+(z>0?2:0),edge]
 })
 return {rings,skin}
}
const forms=[false,true].map(w=>residents.map((_,k)=>contour(w,k)))
function wardrobe(k,variant,woman,faction){
 const {rings,skin}=forms[+woman][k],coat=new T.Color(coatColor(k,woman,variant,residents,alternate))
 const uvs=[],colors=[]
 if(faction)coat.setHex(faction==='police'?0x19223c:0x201828)
 for(const {points} of rings)for(const {u,v,shade} of points){
   uvs.push((k+.004+.992*u)/6,1-((faction?6:variant+3*Number(woman))+v)/7)
   colors.push(shade,shade,shade)
 }
 return {coat,skin,uvs:new Float32Array(uvs),colors:new Float32Array(colors)}
}

function bodies(parent,count,material){
 const variants=[false,true].map(w=>residents.map((r,k)=>[0,1,2].map(j=>wardrobe(k,j,w))))
 const special={police:wardrobe(0,0,false,'police'),gang:wardrobe(1,0,false,'gang')}
 const lower=(waist+1)*steps*2
 const stride=levels.length*steps,size=count*stride
 const attr=()=>new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
 const indexStride=(levels.length-1)*segments*6
 const IndexArray=size>65535?Uint32Array:Uint16Array
 const pos=attr(),normals=attr(),colors=attr(),index=new IndexArray(indexStride*count)
 const geometry=new T.BufferGeometry()
 const uv=new T.BufferAttribute(new Float32Array(size*2),2).setUsage(T.DynamicDrawUsage)
 geometry.userData.source=sculptSource
 geometry.setAttribute('uv',uv)
 geometry.setAttribute('position',pos);geometry.setAttribute('normal',normals);geometry.setAttribute('color',colors)
 const split=levels.indexOf(9)
 let cursor=0
 for(let n=0;n<count;n++)for(let j=1;j<levels.length;j++)for(let i=0;i<segments;i++){
   const k=n*stride+(j-1)*steps+i,l=k+1
   index[cursor++]=k;index[cursor++]=k+steps;index[cursor++]=l
   index[cursor++]=l;index[cursor++]=k+steps;index[cursor++]=l+steps
 }
 geometry.setIndex(new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage))
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,map:uniforms(residents,alternate),roughness:.69}))
 mesh.name='WATA6 · residents';mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
 const order=new Int32Array(count).fill(-1),cuts=new Uint8Array(count)
 let n=0,reindex=false,recolor=false
 function add(a){
   const variant=special[a.faction]||variants[+isWoman(a)][a.k][styleIndex(a.id,0x89ac64)%3],headCut=Number(!!a.parts[2].cut)
   const outfit=a.id*8+(a.faction==='police'?6:a.faction==='gang'?7:a.k)
   if(order[n]!==outfit){
     colors.array.set(variant.colors,n*stride*3)
     const pants=variants[+isWoman(a)][pantsId(a)][0]
     uv.array.set(pants.uvs.subarray(0,lower),n*stride*2)
     uv.array.set(variant.uvs.subarray(lower),n*stride*2+lower)
     order[n]=outfit;recolor=true
   }
   // Walkers can reorder as the view changes. Only an actual change of
   // seam state requires new triangles; the normal walking pose never does.
   if(cuts[n]!==headCut){
     const start=n*indexStride+(split-1)*segments*6
     for(let i=0;i<segments;i++){
       const k=n*stride+(split-1)*steps+i,l=k+1
       index.set(headCut?[k,k,k,l,l,l]:[k,k+steps,l,l,k+steps,l+steps],start+i*6)
     }
     cuts[n]=headCut;reindex=true
   }
   skinResident(a.rig,variant.skin,a.rig.bind.positions[0],pos.array,normals.array,n*stride)
   n++
   return variant.coat
 }
 return {add,begin(){n=0;reindex=recolor=false},end(){
   mesh.visible=n>0;geometry.setDrawRange(0,n*indexStride)
   if(n)for(const attr of [pos,normals]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,n*stride*3);attr.needsUpdate=true
   }
   if(recolor){
     colors.clearUpdateRanges();colors.addUpdateRange(0,n*stride*3);colors.needsUpdate=true
     uv.clearUpdateRanges();uv.addUpdateRange(0,n*stride*2);uv.needsUpdate=true
   }
   if(reindex){
     geometry.index.clearUpdateRanges();geometry.index.addUpdateRange(0,n*indexStride);geometry.index.needsUpdate=true
   }
 }}
}
// Stable, independent choices. Reordering the draw list or changing a top
// must never replace a walker's trousers or accessories.
function styleIndex(id,salt){
 let x=Math.imul(id^salt,0x45d9f3b)
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 return (x^(x>>>16))>>>0
}
function pantsId(a){
 if(a.faction==='police')return 1
 if(a.faction==='gang')return 3
 return styleIndex(a.id,0x927416a3)%6
}
function hatId(a){
 const choice=styleIndex(a.id,0x8ea97d1f)%15
 return choice<3?-1:(choice-3)%6
}
function appendage(k){
 const m=kit(),{loft}=m
 if(k===1){
   // One low-density version is instanced on the resident wrist bones.
   // The dorsal pad overlaps the end of the weighted forearm.
   const digits=[-1,0,1].map(j=>[
     [.004,-.029,.032*j,.029],[.011,-.074,.046*j,.024],
     [.012,-.111+.01*j*j,.051*j,.0195],[.001,-.132+.015*j*j,.053*j,.021]
   ])
   digits.push([ [.033,.006,0,.031],[.058,-.014,.006,.027],[.081,-.049,.013,.022],[.078,-.067,.014,.021] ])
   const hand=handSurface({pads:[[0,-.019,0,.049,.064,.072]],digits,blend:.012,resolution:17})
   m.part(hand,olive,0,0,0,1,1,1);hand.dispose()
 }else{
   // A shallow sleeve cap nests into the shoulder, widening down to a
   // double stitched cuff. Its upper edge never rises above the collar.
   loft(0xffffff,[
     [-.049,.001,.001,.001],[-.048,.104,.101,.001,0xababab],
     [-.043,.115,.11,.001,0xc5c5c5],[-.036,.12,.114,.001],
     [-.021,.122,.116,.001],[-.017,.12,.115,.001,0xd2d2d2],
     [-.012,.122,.117,.001,0xe8e8e8],[.019,.126,.12,0],
     [.073,.127,.12,-.003],[.117,.121,.111,-.004],
     [.146,.107,.095,-.004],[.165,.079,.07,-.003],
     [.179,.043,.034,-.001],[.185,.001,.001,0]
   ])
 }
 return m.mesh()
}

// One continuous skin per limb. Rings are parameterised by signed distance
// to the bend, so the two physical links can separate at a coincident seam.
function trouserRows(k){
 // Vary the calf break and cuff height without changing the split seam
 // or the shared triangle indices of the men's and women's patterns.
 const hem=[-.233,-.342,-.185,-.33,-.127,-.275][k]
 const r=.148-.095*smooth(-hem/.375),d=.156-.054*smooth(-hem/.36)
 const h=.034+hem
 return [
   [-.445,.001,.001,.003,0x96582b],[-.4,.054,.05,.003,0xb4722a],
   [-.372,.052,.049,.002,0xc5832c],[(hem-.372)/2,(r+.052)/2,(r+.048)/2,0,0xf2b23c],
   [hem-.006,r,r-.005,-.002],[hem,d-.018,d-.021,-.002],
   [hem+.008,d+.004,d,-.002],[h,d+.007,d+.003,-.004],
   [h*.93,d-.002,d-.006,-.004],[h*.63,d*.72+.046,d*.7+.043,-.006],
   [h*.28,d*.32+.108,d*.32+.102,-.005],[0,.159,.151,.001],
   [.026,.161,.153,.004],[.05,.16,.152,.004],[.077,.159,.152,.005],
   [.097,.16,.155,.005],[.11,.163,.156,.003],[.135,.164,.157,.003],
   [.15,.165,.16,0],[.175,.167,.162,0],[.194,.169,.164,-.001],
   [.22,.174,.166,-.002],[.262,.177,.169,-.003],[.33,.168,.161,-.003],
   [.387,.133,.13,-.002],[.438,.001,.001,0]
 ]
}
function jointSurface(leg,style=-1){
 const woman=style<0
 const rows=leg&&!woman?trouserRows(style):leg?[
   [-.445,.001,.001,.003,0x96582b],[-.423,.052,.05,.003,0xa1652a],
   [-.397,.054,.05,.003,0xb4722a],[-.377,.052,.049,.002,0xc5832c],
   [-.354,.056,.053,.001,0xe79d35],[-.319,.068,.064,-.002,0xf5b13f],
   [-.27,.084,.079,-.005],[-.209,.105,.099,-.01],[-.146,.124,.117,-.014],
   [-.089,.138,.13,-.013],[-.048,.145,.138,-.006],[0,.148,.142,.001],
   [.049,.15,.146,.004],[.077,.154,.149,.003],[.081,.156,.15,.002],
   [.085,.165,.159,.001,0xd9c9b2],[.091,.171,.166,0,0xfff0d3],
   [.107,.17,.165,0,0xfff0d3],[.114,.166,.161,0,white],
   [.118,.165,.16,0,white],[.138,.166,.161,0,white],
   [.196,.171,.165,-.002,white],[.262,.177,.169,-.003,white],
   [.33,.168,.161,-.003,white],[.387,.133,.13,-.002,white],[.438,.001,.001,0,white]
 ]:[
   [-.367,.001,.001,.008,olive],[-.354,.053,.052,.008,olive],
   [-.326,.075,.074,.004,olive],[-.293,.079,.075,.001,olive],
   [-.269,.076,.072,0,0x804923],[-.25,.077,.073,.001,0x965326],
   [-.228,.08,.076,.001,0xd18b30],[-.2,.085,.081,.001,0xf1ad39],
   [-.151,.096,.093,.001],[-.1,.105,.102,0],[-.051,.108,.106,0],
   [0,.107,.105,0],[.043,.108,.105,.001],[.079,.11,.106,.002],
   [.124,.109,.104,.001],[.178,.102,.098,0],[.234,.082,.079,0],[.293,.001,.001,0]
 ]
 // Keep cloth volume at the hip; fit the exposed calves/forearms to
 // the same measured taper as the hero's dynamic sleeves.
 for(const row of rows){
   const h=row[0],t=.5-h/(leg?.8:.636),radius=sculptRadius(leg,t)
   const weight=leg?.85*smooth((.257-h)/.34)*(woman?1:.24):.62
   const k=1+weight*(Math.min(1.24,Math.max(.68,radius/row[1]))-1)
   row[1]*=k;row[2]*=k
 }
 const split=rows.findIndex(r=>r[0]===0)
 rows.splice(split,0,rows[split])
 const m=kit()
 m.loft(mango,rows,0)
 const g=m.mesh(),{position,normal,color}=g.attributes
 const n=position.count/rows.length,indices=[]
 for(let i=0;i<g.index.count;i++)if(Math.floor(i/(6*n))!==split)indices.push(g.index.array[i])
 const rings=rows.map(([h],i)=>({
   h,upper:i>split,t:smooth(.5+h/(leg?.36:.272)),base:i*n
 }))
 const palettes=residents.map((r,k)=>{
   if(!leg||(!woman&&k!==style))return color.array
   const c=new Float32Array(color.array),tint=new T.Color(shorts(k,woman))
   const accent=new T.Color([0xffe4b7,0xa7b6c9,0xe5be93,0x525666,0x9bb2db,0x75b8ae][k])
   const cuff=tint.clone().lerp(accent,k===3?.24:.47)
   for(let j=woman?19:5;j<rings.length;j++)for(let i=0;i<n;i++){
     const at=(rings[j].base+i)*3
     const shade=woman?(j===20?.81:1):(j===5?.59:j===8?.71:1)
     const cloth=!woman&&(j===6||j===7)?cuff:tint
     c[at]=cloth.r*shade;c[at+1]=cloth.g*shade;c[at+2]=cloth.b*shade
   }
   return c
 })
 // The two coincident rings at the hinge have identical bind weights.
 // Only a detached physical joint assigns them to different islands.
 const skins=[0,1].map(side=>{
   const upper=(leg?7:3)+2*side,lower=upper+1,tip=(leg?13:11)+side
   return bindResident(position,normal,i=>{
     const row=rings[Math.floor(i/n)],{h,t}=row
     const shoulder=leg?.41*smooth((h-.22)/.19):.38*smooth((h-.175)/.141)
     const end=leg?.71*smooth((-.258-h)/.16):.42*smooth((-.222-h)/.12)
     return [row.upper?upper:lower,upper,t*(1-shoulder),lower,(1-t)*(1-end),leg?0:1,shoulder,tip,end]
   })
 })
 return {skins,indices,palettes,count:position.count}
}
function shirtSleeves(){
 const g=appendage(5),{position,normal,color}=g.attributes
 const skins=[3,5].map(upper=>bindResident(position,normal,i=>{
   const t=.42*smooth((position.getY(i)-.027)/.168)
   return [upper,upper,1-t,1,t]
 }))
 return {skins,indices:g.index.array,count:position.count,tint:color.array}
}
function limbSkin(parent,max,material){
 const arm=jointSurface(false),leg=jointSurface(true),shirt=shirtSleeves()
 const layout=[arm,arm,leg,leg,shirt,shirt]
 const long=residents.map((_,k)=>{const pants=jointSurface(true,k);return [arm,arm,pants,pants,shirt,shirt]})
 const stride=2*(arm.count+leg.count+shirt.count),indices=2*(arm.indices.length+leg.indices.length+shirt.indices.length)
 const Index=stride*max>65535?Uint32Array:Uint16Array
 const index=new Index(indices*max),geometry=new T.BufferGeometry()
 const make=()=>new T.BufferAttribute(new Float32Array(max*stride*3),3).setUsage(T.DynamicDrawUsage)
 const position=make(),normal=make(),color=make()
 geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);geometry.setAttribute('color',color)
 let cursor=0,base=0
 for(let i=0;i<max;i++)for(const pattern of layout){
   for(const idx of pattern.indices)index[cursor++]=base+idx
   base+=pattern.count
 }
 geometry.setIndex(new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage))
 const mesh=new T.Mesh(geometry,material)
 mesh.name='WATA6 · limbs';mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
 parent.add(mesh)
 const styles=new Int8Array(max).fill(-1)
 const tints=new Int32Array(max).fill(-1)
 let count=0,changed=false,reindex=false
 function submit(a,coat){
   let at=count*stride
   const woman=isWoman(a),pants=pantsId(a),key=pants+(woman?6:0)
   const recolor=styles[count]!==key,patterns=woman?layout:long[pants]
   const {rig}=a
   for(let j=0;j<4;j++){
     const pattern=patterns[j]
     if(recolor)color.array.set(pattern.palettes[pants],at*3)
     at=skinResident(rig,pattern.skins[j%2],rig.bind.joints[4+2*j],position.array,normal.array,at)
   }
   // Use the same shoulder weights for the outer sleeve and the arm.
   // Sleeveless tops collapse only the two sleeve index ranges.
   const tint=a.faction||a.k!==3?coat.getHex():-2
   if((tints[count]===-2)!==(tint===-2)){
     let k=(count+1)*indices-2*shirt.indices.length
     for(let j=0;j<2;j++)for(const idx of shirt.indices)
       index[k++]=tint===-2?at-1:at+j*shirt.count+idx
     reindex=true
   }
   if(tint!==-2)for(let j=0;j<2;j++){
     if(tints[count]!==tint){
       for(let v=0;v<shirt.count;v++){
         const k=3*v
         color.setXYZ(at+v,coat.r*shirt.tint[k],coat.g*shirt.tint[k+1],coat.b*shirt.tint[k+2])
       }
       changed=true
     }
     at=skinResident(rig,shirt.skins[j],rig.bind.positions[3+2*j],position.array,normal.array,at)
   }
   tints[count]=tint
   if(recolor)changed=true
   styles[count++]=key
 }
 return {submit,begin(){count=0;changed=reindex=false},end(){
   mesh.visible=count>0;geometry.setDrawRange(0,count*indices)
   if(count)for(const attr of changed?[position,normal,color]:[position,normal]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,count*stride*3);attr.needsUpdate=true
   }
   if(reindex){
     geometry.index.clearUpdateRanges();geometry.index.addUpdateRange(0,count*indices);geometry.index.needsUpdate=true
   }
 }}
}

function patrolCap(){
 const m=kit(),navy=0x111d3b
 m.loft(navy,[
   [.106,.001,.001,.065],[.11,.181,.177,.065],[.121,.194,.191,.065],
   [.173,.2,.201,.065],[.185,.203,.204,.065,0x425374],[.217,.242,.235,.07,0x20365b],
   [.241,.236,.224,.07,0x243957],[.262,.192,.186,.07],[.269,.001,.001,.07]
 ])
 m.part(eyeShell,0x0a101d,.247,.119,0,.151,.019,.176,0,0,-.093)
 m.curve(brass,[[.1,.14,-.196],[.219,.142,-.144],[.264,.143,0],[.219,.142,.144],[.1,.14,.196]],.007)
 for(const e of [-1,1])m.oval(brass,.104,.141,e*.193,.014,.015,.009)
 m.oval(brass,.302,.211,0,.019,.052,.049)
 m.oval(navy,.317,.211,0,.008,.039,.036)
 for(let j=0;j<3;j++)m.box(0xffce67,.325,.211,0,.007,.057,.009,j*pi/3)
 m.oval(white,.33,.211,0,.006,.011,.011)
 return m.mesh()
}
function patrolVest(){
 const m=kit()
 for(const e of [-1,1]){
   const strap=[[.061,.168,.282*e],[.176,.098,.247*e],[.247,.027,.216*e],[.303,-.05,.216*e],[.344,-.12,.218*e]]
   m.curve(ink,strap,.028)
   m.curve(0xe9fc7c,strap.map(([x,y,z])=>[x+.019,y+.012,z]),.014)
 }
 // Angled speaker mic and antenna clipped to the shoulder strap.
 m.box(0x10192a,.226,.085,.22,.049,.099,.079,0,-.51,-.59)
 m.box(slate,.248,.091,.23,.021,.071,.063,0,-.51,-.59)
 m.curve(ink,[[.22,.119,.231],[.208,.183,.243],[.196,.205,.249]],.007)
 for(let j=0;j<3;j++)m.box(0x161d25,.26-.009*j,.09+.013*j,.237,.009,.005,.045,0,-.51,-.59)
 m.oval(0xff4f29,.253,.114,.236,.005,.006,.006)
 return m.mesh()
}
function dutyBelt(){
 const m=kit()
 m.loft(0x141a26,[
   [-.049,.465,.459,.011],[-.044,.482,.476,.011],[-.038,.483,.477,.011,0x3c4554],
   [-.03,.484,.478,.011],[.021,.485,.478,.011],[.026,.483,.477,.011,0x3c4554],
   [.032,.481,.475,.011],[.034,.463,.457,.011]
 ])
 m.box(0x728391,.503,-.006,0,.029,.061,.105)
 m.box(ink,.521,-.006,0,.009,.037,.067)
 for(const e of [-1,1]){
   m.box(ink,.451,-.008,.197*e,.062,.099,.106,0,-e*.45)
   m.box(slate,.482,.018,.211*e,.016,.05,.113,0,-e*.45)
   m.oval(0xc4ccd3,.49,.005,.216*e,.005,.007,.007)
   m.box(ink,-.385,-.002,.251*e,.086,.119,.123,0,e*.56)
 }
 return m.mesh()
}
function gangMask(){
 const m=kit()
 m.loft(0x15131d,[
   [-.163,.222,.213,.033],[-.159,.264,.254,.03,0x322c3d],
   [-.151,.283,.258,.046],[-.126,.296,.255,.071],[-.099,.298,.252,.086,0x2c2430],
   [-.078,.297,.25,.092],[-.051,.284,.245,.094,0x302936],
   [-.036,.277,.241,.099],[-.027,.269,.237,.097,0x504159],[-.025,.237,.192,.1]
 ])
 for(const e of [-1,1]){
   m.part(eyeShell,0x100f18,.296,.018,e*.148,.025,.079,.119,0,-e*.53,.08)
   m.part(eyeShell,0x251629,.308,.022,e*.155,.022,.069,.109,0,-e*.53,.08)
   m.part(eyeShell,0x8d5770,.323,.052,e*.166,.006,.009,.072,0,-e*.53,.08)
   m.curve(0x100f18,[[.263,.026,e*.23],[.16,.038,e*.249],[.05,.042,e*.22]],.013)
   m.curve(0x5e2e43,[[.338,-.112,e*.133],[.368,-.099,e*.083],[.385,-.078,e*.043]],.005)
 }
 m.box(0x0c0911,.338,.047,0,.019,.03,.196)
 return m.mesh()
}
function goldChain(){
 const m=kit(),v=new T.Vector3(),next=new T.Vector3(),euler=new T.Euler()
 const path=new T.CatmullRomCurve3([
   [-.019,.17,-.263],[.19,.111,-.227],[.308,.006,-.141],[.367,-.053,0],
   [.308,.006,.141],[.19,.111,.227],[-.019,.17,.263]
 ].map(p=>new T.Vector3(...p)))
 const link=new T.TorusGeometry(.019,.0065,5,9),axis=new T.Vector3(1,0,0),q=new T.Quaternion(),twist=new T.Quaternion()
 for(let i=0;i<=26;i++){
   path.getPointAt(i/26,v)
   path.getTangentAt(i/26,next)
   q.setFromUnitVectors(axis,next).multiply(twist.setFromAxisAngle(axis,i%2?.52:1.56))
   euler.setFromQuaternion(q)
   m.part(link,i%2?0xffcf53:0xe9a33e,v.x,v.y,v.z,1.37,.89,1,euler.x,euler.y,euler.z)
 }
 link.dispose()
 m.oval(0xffce58,.402,-.096,0,.019,.051,.048,0,0,.54)
 m.oval(0x712e46,.416,-.087,0,.012,.034,.035,0,0,.54)
 m.box(0xffe49a,.429,-.08,0,.008,.03,.03,pi/4,0,.54)
 return m.mesh()
}
function sidearmModel(){
 const m=kit(),steel=0x4b5668,black=0x12151f
 m.box(black,.005,-.012,0,.086,.198,.066,0,0,-.14)
 m.box(0x35364a,-.01,-.112,0,.099,.023,.074)
 m.box(black,.096,.074,0,.253,.047,.066)
 m.box(steel,.082,.11,0,.308,.067,.079)
 m.box(0x222938,.082,.145,0,.302,.012,.053)
 m.box(black,.215,.158,0,.025,.019,.012)
 m.box(0xff9a3b,.218,.164,0,.018,.009,.015)
 m.box(black,-.049,.159,0,.028,.019,.052)
 for(const e of [-1,1]){
   for(let i=0;i<5;i++)m.box(black,-.051+.014*i,.111,.041*e,.006,.051,.005,0,0,-.19)
   m.box(0x748296,.104,.124,.04*e,.15,.007,.004)
 }
 m.curve(black,[[.108,.067,0],[.113,.025,0],[.102,.001,0],[.03,.001,0]],.009,6)
 m.band(0x202635,.24,.111,0,.025,.022,.025,0,0,pi/2)
 m.band(0x07070a,.251,.111,0,.018,.002,.018,0,0,pi/2)
 // Curled fingers are rigid with the prop. The continuous arm surfaces
 // terminate inside the palms, so there is no gap when the torso bobs.
 const grip=handSurface({
   pads:[[-.014,-.012,.052,.062,.063,.032]],
   digits:[
     [[.002,.024,.054,.022],[.053,.031,.054,.018],[.093,.031,.036,.016],[.095,.026,.002,.016]],
     ...[-.012,-.053].map(y=>[[.003,y,.05,.024],[.046,y,.049,.021],[.065,y,.019,.019],[.061,y,-.018,.018],[.042,y,-.042,.019]]),
     [[-.034,.014,.048,.029],[-.052,.028,.009,.026],[-.044,.039,-.035,.021],[.003,.041,-.05,.02]]
   ],blend:.011,resolution:22
 })
 m.part(grip,olive,0,0,0,1,1,1);grip.dispose()
 return m.mesh()
}
function supportingHand(){
 const m=kit()
 const support=handSurface({
   pads:[[.011,-.036,-.058,.064,.049,.034]],
   digits:[
     ...[-.015,-.049,-.081].map(y=>[[.022,y,-.061,.022],[.066,y,-.049,.019],[.092,y,-.018,.0165],[.092,y,.024,.017],[.077,y,.044,.017]]),
     [[-.022,-.026,-.071,.024],[.009,.009,-.078,.021],[.048,.032,-.063,.019],[.075,.038,-.05,.018]]
   ],blend:.011,resolution:21
 })
 m.part(support,olive,0,0,0,1,1,1);support.dispose()
 return m.mesh()
}
function muzzleSpark(){
 const m=kit(),spike=new T.ConeGeometry(1,1,6)
 m.part(spike,0xffb542,.095,0,0,.038,.19,.038,0,0,-pi/2)
 for(let j=0;j<5;j++){
   const theta=j*2*pi/5
   m.part(spike,0xff922f,.06,.036*Math.cos(theta),.036*Math.sin(theta),.018,.105,.018,theta,0,-.61)
 }
 m.oval(0xfff7c3,.046,0,0,.069,.041,.041)
 spike.dispose()
 return m.mesh()
}

// Preserve the common joint interface and stream just one continuous
// silhouette per resident. Apparel and hands follow the same transforms.
// Reusable palm attachments. Four extra instance batches over the entire
// island; even the patterned parasols do not allocate per-resident materials.
function errands(batch,add){
 const phone=kit(),cup=kit(),bag=kit(),rain=kit()
 phone.box(0x202331,.022,.023,0,.024,.215,.115)
 phone.box(0x48ccd6,.008,.023,0,.007,.184,.103)
 phone.box(0x303948,.036,.084,-.022,.012,.073,.047)
 for(const y of [.067,.096])phone.oval(0x080e19,.044,y,-.022,.008,.012,.012)
 cup.band(0xf5dcba,.047,.027,-.024,.069,.184,.069)
 cup.band(0x543125,.047,.016,-.024,.071,.078,.071)
 cup.band(0xed7448,.047,.032,-.024,.073,.044,.073)
 cup.band(0xefe9d9,.047,.121,-.024,.077,.022,.077)
 cup.band(0x8e5c3b,.047,.133,-.024,.065,.007,.065)
 bag.box(0xffba57,0,-.272,0,.323,.32,.146)
 bag.box(0xffd08c,0,-.111,0,.328,.035,.151)
 bag.box(0x694837,0,-.091,0,.308,.007,.123)
 bag.box(0xca374f,0,-.316,0,.324,.016,.15)
 for(const s of [-1,1]){
   bag.curve(0x815334,[[-.104,-.109,.059*s],[-.046,.016,.018*s],[.044,.016,.018*s],[.091,-.109,.059*s]],.008,9)
   bag.oval(0xfff4c3,0,-.242,.073*s,.067,.066,.004)
 }
 const ribs=10,N=4
 const p=(v,r)=>[-.17+.887*r*Math.cos(v),1.082-.336*r*r,-.015+.886*r*Math.sin(v)]
 const skin=new T.BufferGeometry(),verts=[],indices=[]
 for(let i=0;i<ribs;i++){
   const a=i*pi*2/ribs,b=(i+1)*pi*2/ribs
   const arm=[]
   for(let k=0;k<=N;k++){
     const r=k/N
     arm.push(p(a,r))
     if(!k)continue
     const j=verts.length/3
     verts.push(...p(a,r),...p(a,r-1/N),...p(b,r-1/N),...p(b,r))
     indices.push(j,j+1,j+2,j,j+2,j+3)
   }
   rain.curve(0xbebbc8,arm,.006,6)
   rain.curve(0xf4e8e5,[p(a,1),p((a+b)/2,.972),p(b,1)],.014,7)
 }
 skin.setAttribute('position',new T.Float32BufferAttribute(verts,3));skin.setIndex(indices);skin.computeVertexNormals()
 rain.part(skin,0xffffff,0,0,0,1,1,1);skin.dispose()
 rain.band(0xffffff,-.17,1.103,0,.023,.074,.023)
 rain.curve(0xa9b4bc,[[0,-.084,0],[0,.05,0],[-.17,1.073,0]],.011,10)
 rain.curve(0x513e3f,[[.069,-.123,0],[.06,-.163,0],[.001,-.151,0],[0,-.04,0]],.02,10)
 const phoneMesh=batch('Resident · phone',phone.mesh()),cupMesh=batch('Resident · takeaway coffee',cup.mesh())
 const bagMesh=batch('Resident · market bag',bag.mesh()),umbrella=batch('Resident · rain canopy',rain.mesh(),undefined,
   new T.MeshStandardMaterial({vertexColors:true,roughness:.58,side:T.DoubleSide}))
 const colors=[0x28344a,0xd83257,0x138b98,0xf3b452,0x3767ae,0xa04ec0,0xcf5747].map(c=>new T.Color(c))
 umbrella.setColorAt(0,colors[0])
 const turn=new T.Quaternion(),q=new T.Quaternion(),palm=new T.Vector3()
 const x=new T.Vector3(1,0,0),y=new T.Vector3(0,1,0),z=new T.Vector3(0,0,1)
 return a=>{
   const l=a.life
   if(!l||a.response||!l.working||a.down||a.rising||a.fear>0)return
   for(let i=0;i<2;i++){
     const prop=i?l.right:l.left,k=i?l.rightBlend:l.leftBlend
     if(!prop||k<.13)continue
     palm.setFromMatrixPosition(a.rig.bones[11+i].matrixWorld)
     turn.copy(a.yaw)
     const s=a.s*Math.min(1,(k-.13)*2)
     if(prop==='phone'||prop==='photo'){
       if(prop==='phone')turn.multiply(q.setFromAxisAngle(y,-1.41))
       else turn.multiply(q.setFromAxisAngle(x,pi*.5))
       add(phoneMesh,palm,turn,s)
     }else if(prop==='cup'){
       turn.multiply(q.setFromAxisAngle(z,.47*l.sip));add(cupMesh,palm,turn,s)
     }else if(prop==='bag'){
       turn.multiply(q.setFromAxisAngle(z,.169*(a.stride?.swing||0)));add(bagMesh,palm,turn,s)
     }else if(prop==='umbrella'){
       add(umbrella,palm,turn,s,s,s,colors[a.id%colors.length])
     }
   }
 }
}


export function crowdArt(parent,max){
 const meshes=[],material=new T.MeshStandardMaterial({vertexColors:true,roughness:.66})
 const body=bodies(parent,max,material)
 function batch(label,g,n=max,mat=material){
   const m=new T.InstancedMesh(g,mat,n)
   m.name=label;m.count=0;m.castShadow=m.receiveShadow=true
   m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   parent.add(m);meshes.push(m)
   return m
 }
 const looks=[false,true].map(woman=>Array.from({length:6},(_,k)=>
   batch('WATA6 · street '+(woman?'F':'M')+(k+1),head(k,woman))))
 const carry=errands(batch,add)
 const policeHat=batch('Police · cap',patrolCap()),vest=batch('Police · straps',patrolVest())
 const belt=batch('Police · belt',dutyBelt()),mask=batch('Crew · mask',gangMask()),chain=batch('Crew · chain',goldChain())
 const pistols=batch('Pursuit · sidearm',sidearmModel()),support=batch('Police · support hand',supportingHand())
 const flash=batch('Pursuit · flash',muzzleSpark(),max,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
 flash.castShadow=flash.receiveShadow=false
 const hoops=batch('WATA6 · earrings',earrings())
 const expressions=[false,true].map(t=>batch('WATA6 · face',face(t)))
 const skin=limbSkin(parent,max,material)
 const hands=batch('Pedestrian · 1',appendage(1),max*2)
 const feet=[-1,1].map(side=>batch('Pedestrian · web '+side,sculptFoot(side,true)))
 const wound=batch('Torn seams',sphere,max*18,new T.MeshStandardMaterial({color:0x8c100c,roughness:.48}))
 const mat=new T.Matrix4(),scale=new T.Vector3(),pos=new T.Vector3()
 const patch=new T.PlaneGeometry(1,1).rotateX(-pi/2)
 const data=new Uint8Array(32*32*4)
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
   const q=4*(j*32+i),d=((i-15.5)**2+(j-15.5)**2)/250
   data[q]=data[q+1]=data[q+2]=255;data[q+3]=194*Math.max(0,1-d)**2
 }
 const map=new T.DataTexture(data,32,32);map.magFilter=T.LinearFilter;map.needsUpdate=true
 const shade=batch('Pedestrians · foot contact',patch,max,new T.MeshBasicMaterial({map,color:0x16212b,transparent:true,depthWrite:false}))
 shade.castShadow=shade.receiveShadow=false
 function add(m,p,q,w,h=w,d=w,tint){
   const i=m.count++
   m.setMatrixAt(i,mat.compose(p,q,scale.set(w,h,d)))
   if(tint)m.setColorAt(i,tint)
 }
 function cap(part,anchor,r,s,neck){
   pos.copy(anchor)
   if(neck)pos.x+=.013
   pos.multiplyScalar(s).applyQuaternion(part.q).add(part.p)
   add(wound,pos,part.q,r*s,.053*s,r*s*(neck?1.22:1))
 }
 function submit(a,gore){
   const rig=(a.rig??=createResidentRig(a)).update(a)
   const {parts,s}=a,coat=body.add(a),woman=isWoman(a)
   const attach=(m,j)=>m.setMatrixAt(m.count++,rig.bones[j].matrixWorld)
   if(a.faction==='police'){
     attach(policeHat,2);attach(vest,1);attach(belt,0)
   }else if(a.faction==='gang'){
     attach(mask,2);attach(chain,1)
   }else{
     const hat=hatId(a)
     if(woman&&hat!==5&&styleIndex(a.id,0x284da4f)%4)attach(hoops,2)
     if(hat>=0)attach(looks[+woman][hat],2)
   }
   if(a.faction!=='gang')attach(expressions[+(!a.faction&&a.id%3===1&&!a.down)],2)
   const armed=a.faction&&a.pursuing&&!a.down&&a.sidearm
   if(armed){
     add(pistols,armed.p,armed.q,s)
     if(a.faction==='police'&&a.gripLift>.76)add(support,armed.p,armed.q,s)
     if(a.muzzle&&armed.flash)add(flash,a.muzzle,armed.q,s*(.72+2.5*a.recoil))
   }
   carry(a)
   skin.submit(a,coat)
   for(let j=2;j<parts.length;j++){
     const o=parts[j]
     if(j===4||j===6){
       if(!armed||(j===4&&(a.faction!=='police'||a.gripLift<=.76)))attach(hands,j===4?11:12)
     }else if(j===8||j===10)attach(feet[j===8?0:1],j===8?13:14)
     if(gore&&o.cut){
       cap(o,o.anchor,o.radius,s,j===2)
       cap(parts[o.parent],o.socket,o.radius,s,j===2)
     }
   }
   if(a.driver&&a.offDuty)return
   pos.set(a.x,a.y+.012,a.z)
   add(shade,pos,a.yaw,a.down?1.62*s:1.19*s,1,a.down?.86*s:.68*s)
 }
 return {
   begin(){body.begin();skin.begin();for(const m of meshes)m.count=0},
   submit,
   end(){
     body.end();skin.end()
     for(const m of meshes){
       m.visible=m.count>0
       if(m.visible){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
     }
   }
 }
}
