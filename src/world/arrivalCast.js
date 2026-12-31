// Airport turnaround, drawn in the live plane's local frame (+X nose, -Z port).
import * as T from 'three'
import {airProfile} from '../airLandings.js'
import {assembly} from '../airHardware.js'
import {civilDoor} from '../airliner.js'
import {residentSkeleton,poseResident} from './crowd.js'
import {crowdArt} from './crowdArt.js'
import {settlePelvis,solveLeg} from './residentMotion.js'
const {PI,sin,cos,min,max,ceil,hypot,atan2}=Math
const V=(...p)=>new T.Vector3(...p)
const clamp=v=>min(1,max(0,v))
const smooth=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
const byFrame=new WeakMap()
function plan(m){
 if(byFrame.has(m))return byFrame.get(m)
 const door=civilDoor(m),h=door.y+m.clearance,n=ceil(h/.196)
 const tread=.325,rise=h/n,len=tread*n,z=-m.radius-1.18
 const area={spec:airProfile({aircraft:m}),...door,z,len,n,rise,tread,h,ground:-m.clearance,edge:z-len,r:m.radius,
   cartX:door.x-5.6,cartZ:min(z-len-.9,-m.radius-6.55),
   scale:min(.906,door.height/2.085,door.w/1.04)}
 byFrame.set(m,area);return area
}
const order=(role,i)=>role==='pilot'?[2,0,1][i]:[0,1,2][i]
function path(a,t,index,role){
 const j=order(role,index),lead=index===0
 const begin=3.78+j*1.17,down=begin+1.16,duration=3.15+(a.n-7)*.109,land=down+duration
 const u=clamp((t-down)/duration),p=t-land
 const edge=a.edge
 // The first flat section travels from inside the aircraft to the top step.
 // After the final tread, passengers clear the line for the next person.
 const dir=lead?1:-1
 const run=lead?min(2.94,max(0,p)*1.41):max(0,p)*1.26
 // Uniform walking speed, then constant deceleration to a stationary
 // greeting. Reach and foot velocity agree at the transition.
 const w=lead?run-max(0,run-1.64)**2/2.6:run
 const bend=lead?.2*smooth(1.1,2.29,w):smooth(.32,2.1,run)*min(3.19,(run-.29)*.71)
 const x=a.x+dir*bend
 const z=t<down?a.z+1.63*clamp((down-t)/1.16):edge+a.len*(1-u)-w
 const y=a.y-a.h*u
 const angle=lead?-PI*.5+.84*smooth(.97,1.96,p):-PI*.5+dir*.66*smooth(.26,.91,p)*(1-smooth(3.59,4.07,p))
 return {x,y,z,angle,begin,down,land,u,visible:t>=begin}
}
function setupPose(a,t,role){
 const {x,y,z,edge,ground,r}=a
 const lead=path(a,t,0,role)
 const {stand,stagger}=a.spec
 const approach=(stand==='arrival'?4.91:3.1)*(1-smooth(-.35+stagger*.42,2.54,t))
 const roll=(stand==='bags'?9.61:6.34)*(1-smooth(stand==='bags'?-.36:1.25+stagger,9.85-stagger,t))
 const meet=smooth(lead.land-.85,lead.land+1.78,t)
 return {door:[x,y,-r],stairs:[x,y,z-approach],foot:[x,ground,edge-approach],
   lead:[lead.x,lead.y,lead.z],greeter:[x-2.73+(stand==='escort'||stand==='crew'?.93*meet:0),ground,edge-1.91-stagger*.74],
   cart:[a.cartX,ground,a.cartZ-roll],approach,land:lead.land}
}
export function arrivalPose(model,t,role='passenger'){return setupPose(plan(model),t,role)}
export function createArrivalCast(scene){return makeCast(scene)}

const enamel=0xdde7ec,snow=0xfffdf1,navy=0x1d3354,sky=0x36b7d3,steel=0x8999ac,
  gold=0xfebb3e,ink=0x101b29,red=0xe24b42,lime=0xdedd48,rubber=0x24283a
const both=[-1,1]
function stairTruck(parent,a){
 const {n,len,h,rise,tread}=a
 const {box,rod,finish,axle}=assembly(parent,'WATA AIR / passenger boarding stairs')
 // Origin at the top tread, longitudinal axis outboard. The deck closes
 // the overhang beneath the curved sill, independently of fuselage radius.
 const top=len,span=min(5.62,top+.55-(ceil(.56/rise)+.55)*tread),center=top-.5*span+.55
 box(navy,0,.34,center,1.64,.22,span)
 box(enamel,0,.495,center,1.68,.125,span-.15)
 box(steel,0,h-.094,top+.71,1.55,.18,1.556)
 box(ink,0,h-.063,top+1.476,1.47,.109,.115)
 for(const end of both)axle(.786,min(.319,h*.181),center+end*span*.361)
 for(const side of both){
   const x=side*.711
   box(enamel,x,h+.128,top+.47,.101,.396,.99)
   box(navy,x,h+.114,top+.468,.106,.134,.93)
   box(red,.842*side,.471,center,.035,.073,span*.89)
   // Cantilever beam, two lift rams and rail supports with a reflective band.
   rod(steel,[x,h-.15,top+.065],[x,.082,tread*.75],.14,.22)
   rod(navy,[x+.071*side,h-.14,top+.05],[x+.071*side,.09,tread*.81],.028,.163)
   rod(steel,[x*.8,.52,top+.365],[x*.8,h-.118,top+.365],.067)
   rod(ink,[x*.74,.54,top-span*.69],[x*.74,h-.118,top+.45],.068)
   rod(gold,[x*.74,.54,top-span*.69],[x*.74,h*.47+.21,top-span*.36+.23],.098)
   rod(steel,[x,h+.935,top+.947],[x,h+.935,top],.033)
   rod(steel,[x,h+.936,top],[x,1.033,.165],.033)
   rod(gold,[x,h+.492,top],[x,.596,.165],.021)
   for(let i=0;i<=ceil(len);i++){
     const u=i/ceil(len)
     rod(steel,[x,h*(1-u)+.087*u,top*(1-u)+.165*u],[x,h*(1-u)+.935+.097*u,top*(1-u)+.165*u],.025)
   }
   rod(steel,[x,h+.18,top+.916],[x,h+.956,top+.916],.027)
   for(let i=0;i<4;i++)box(i%2?gold:ink,x+.056*side,h+.123,top+.106+i*.082,.018,.137,.08)
 }
 for(let i=0;i<n;i++){
   const z=top-(i+.5)*tread,y=h-(i+1)*rise
   box(enamel,0,y+.5*rise,z+.5*tread,1.46,rise,.04)
   if(i<n-1){
     box(steel,0,y-.04,z,1.453,.078,tread)
     box(0x34475a,0,y+.002,z+.022,1.35,.012,tread-.055)
     box(gold,0,y-.007,z-.5*tread+.018,1.445,.031,.038)
   }
 }
 return finish()
}
function baggage(parent){
 const {box,oval,rod,finish,axle}=assembly(parent,'WATA AIR / electric baggage tractor and trailers')
 box(navy,0,.332,0,1.42,.24,2.38)
 box(gold,0,.674,.786,1.414,.591,.956)
 box(gold,0,.616,-.856,1.407,.472,.617)
 box(ink,0,.495,1.264,1.51,.136,.12)
 for(let i=0;i<5;i++)box(ink,0,.614+.055*i,1.267,.62,.031,.027)
 for(const s of both){
   axle(.668,.275,.775*s)
   box(snow,s*.486,.808,1.269,.264,.134,.037)
   box(red,s*.518,.684,-1.169,.156,.085,.042)
   for(const z of [-.638,.494])rod(navy,[s*.618,.738,z],[s*.618,1.94,z-.095],.043)
 }
 box(enamel,0,1.95,-.138,1.435,.12,1.587)
 box(0x50748c,0,1.421,.427,1.21,.873,.043,-.078)
 box(0x34516b,0,1.355,-.692,1.198,1.02,.042,-.078)
 rod(gold,[0,2,0],[0,2.21,0],.09)
 // Small driver in the open-sided cab, wearing hearing protection.
 box(ink,0,.741,-.243,.583,.641,.39)
 box(lime,0,1.11,-.116,.54,.61,.438)
 const skin=0xffc44c
 box(ink,0,1.147,.383,.319,.069,.101)
 rod(ink,[0,.66,.49],[0,1.14,.382],.043)
 for(const s of both){
   rod(skin,[s*.239,1.25,-.119],[s*.302,1.046,.043],.08)
   rod(skin,[s*.302,1.046,.043],[s*.178,1.139,.298],.067)
   oval(0x73402f,s*.169,1.14,.326,.051,.057,.066)
   rod(ink,[s*.22,1.569,-.08],[s*.277,1.569,-.08],.101)
   oval(0x79973e,s*.137,1.579,.151,.05,.056,.042)
   oval(ink,s*.142,1.577,.181,.031,.039,.028)
   box(enamel,s*.278,1.053,-.114,.02,.068,.409)
 }
 oval(skin,0,1.53,-.04,.241,.256,.24)
 oval(ink,0,1.46,.193,.081,.009,.028)
 oval(navy,0,1.719,-.023,.265,.111,.254)
 oval(navy,0,1.698,.157,.248,.034,.217)
 for(let i=0;i<2;i++){
   const z=-3.112-i*2.832
   rod(steel,[0,.288,z+1],[0,.298,z+2.064],.048)
   axle(.699,.196,z+.675);axle(.699,.196,z-.675)
   box(enamel,0,.423,z,1.551,.172,2.278)
   for(const s of both){
     box(sky,s*.773,.633,z,.062,.355,2.216)
     box(navy,0,.806,z+1.084*s,1.551,.713,.063)
     for(let j=-1;j<=1;j++)rod(steel,[s*.773,.424,z+j*1.031],[s*.773,1.318,z+j*1.031],.036)
     box(steel,s*.773,1.316,z,.049,.053,2.124)
   }
   const bags=[0xb14742,0x965b49,0xf0a145,0x286e91,0x2a364e,0x408e84]
   for(let j=0;j<6;j++){
     const x=(j%2-.5)*.615,Z=z+(Math.floor(j/2)-1)*.636,h=.468+((j+i)%3)*.123
     box(bags[(j+3*i)%6],x,.714+.5*h,Z,.556,h,.532)
     box(ink,x,.732+h,Z,.24,.046,.072)
     box(ink,x,.722+.5*h,Z-.157,.561,h+.018,.037)
     box(snow,x+.113,.752+h,Z,.09,.026,.132)
   }
 }
 return finish()
}


function drop(mesh){
 mesh.removeFromParent()
 mesh.geometry.dispose();mesh.material.dispose()
}
function makeCast(scene){
 const root=new T.Group()
 root.name='WATA AIR / passengers at destination';root.visible=false;scene.add(root)
 let stairs,cart,actors,prior,shade
 function update(data,hero,vessel,female=false){
   const m=vessel?.airframe
   if(!data||!m||!Number.isFinite(data.t)){
     root.visible=false
     if(stairs){drop(stairs);stairs=prior=null}
     return
   }
   const a=plan(m),{t,role}=data,p=setupPose(a,t,role)
   if(prior!==a){
     if(stairs)drop(stairs)
     stairs=stairTruck(root,a);prior=a
   }
   cart??=baggage(root)
   root.visible=true
   root.position.copy(hero.position);root.quaternion.copy(hero.quaternion)
   stairs.position.fromArray(p.foot)
   cart.position.fromArray(p.cart)
   shade??=undercarriage(root)
   shade(a,p)
   actors??=makeActors(root)
   actors.update(a,t,role,female,p)
   return p
 }
 return {root,update}
}


// Keep the base game's body sculpt, joint weights, hand/foot shapes and
// trouser UVs. Only the three uniform panels differ on this compact atlas.
function staffFabric(parent){
 const mat=parent.getObjectByName('WATA6 · residents').material
 if(!mat.map||typeof document==='undefined')return
 const canvas=document.createElement('canvas')
 canvas.width=6*168;canvas.height=7*102
 const c=canvas.getContext('2d')
 c.drawImage(mat.map.image,0,0,canvas.width,canvas.height)
 c.scale(.375,.375)
 for(const [col,row,staff] of [[1,0,false],[1,3,false],[5,1,true]]){
   c.save();c.translate(224+448*col,88+272*row)
   const rect=(color,...dims)=>{c.fillStyle=color;c.fillRect(...dims)}
   const path=(color,coords)=>{
     c.fillStyle=color;c.beginPath()
     for(const [x,y] of coords)c.lineTo(x,y)
     c.closePath();c.fill()
   }
   const dark='#162542',light='#fcf3d8',yellow='#ffc94f',reflect='#f1ffda'
   rect(staff?'#f89228':dark,-224,0,448,97)
   if(staff){
     for(const y of [58,79])rect(reflect,-224,y,448,8)
     for(const x of [-174,-48,48,174])rect(reflect,x-6,0,12,62)
     rect(dark,-3,0,6,97);rect(light,18,32,23,14)
   }else{
     path(light,[[-37,0],[0,63],[37,0]])
     path('#7d253d',[[-10,0],[10,0],[4,11],[9,45],[0,55],[-9,45],[-4,11]])
     for(const side of both){
       c.save();c.scale(side,1)
       path('#304563',[[31,0],[70,17],[52,21],[61,25],[0,67]])
       rect('#0c1423',66,0,47,26)
       for(let i=0;i<4;i++)rect(yellow,69+i*10,2,5,20)
       rect('#0e1826',33,51,34,3)
       c.restore()
     }
     rect(yellow,-56,36,24,5);rect(yellow,-52,33,16,10)
     for(let i=0;i<3;i++)rect(yellow,-2,64+i*11,5,5)
   }
   c.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name='WATA AIR / captain and ramp team'
 mat.map=map
}
function headgear(parent,ramp){
 const {rod,box,oval,finish}=assembly(parent,'')
 if(ramp){
   oval(gold,.062,.181,0,.236,.156,.215)
   oval(ink,.067,.122,0,.252,.032,.251)
   oval(gold,.152,.129,0,.257,.031,.248)
   for(const s of both){
     rod(ink,[.068,.14,.197*s],[.068,.011,.228*s],.024)
     oval(ink,.073,.001,.214*s,.084,.12,.056)
     oval(lime,.073,.001,.251*s,.074,.091,.031)
   }
   rod(ink,[.09,-.02,-.255],[.295,-.086,-.128],.009)
   oval(ink,.286,-.081,-.135,.034,.021,.022)
   return finish('Ramp hearing protection')
 }
 rod(ink,[.061,.11,0],[.061,.225,0],.198)
 rod(gold,[.061,.128,0],[.061,.149,0],.2)
 oval(navy,.071,.222,0,.261,.073,.244,0,0,.095)
 oval(ink,.251,.114,0,.161,.02,.197,0,0,-.102)
 oval(gold,.317,.223,0,.02,.05,.044)
 for(const s of both){
   box(gold,.313,.227,s*.075,.018,.013,.109,s*.22)
   box(gold,.31,.21,s*.059,.018,.01,.072,s*.22)
 }
 return finish('Captain visor and wing badge')
}
const aux=V(),down=V(0,-1,0),handQ=new T.Quaternion()
function wave(a,t,amount,staff){
 if(amount<.001)return
 const first=staff?5:3,s=staff?1:-1
 for(let i=first;i<first+2;i++){
   const o=a.parts[i],parent=a.parts[o.parent]
   if(i===first)aux.set(.325,.18,s*.915)
   else aux.set(.218,.987,s*(.23+.5*sin(6.7*t)))
   handQ.setFromUnitVectors(down,aux.normalize()).premultiply(a.yaw)
   o.q.slerp(handQ,amount)
   o.p.copy(o.socket).multiplyScalar(a.s).applyQuaternion(parent.q).add(parent.p)
   o.p.sub(aux.copy(o.anchor).multiplyScalar(a.s).applyQuaternion(o.q))
 }
}
function person(seed){
 const a={id:0,k:0,x:0,y:0,z:0,s:1,a:0,seed,phase:.13*seed,
   yaw:new T.Quaternion(),speed:0,stun:0,look:0}
 a.parts=residentSkeleton(a)
 return a
}
function makeActors(root){
 const group=new T.Group();root.add(group)
 const ensemble=crowdArt(group,4)
 staffFabric(group)
 const visor=headgear(group,false),headset=headgear(group,true)
 const cast=[1,2,3,4].map(person)
 let previous=-1,model,lastRole
 function update(a,t,role,female,p){
   const dt=model===a&&lastRole===role&&t>=previous&&t-previous<.3?t-previous:0
   model=a;previous=t;lastRole=role
   const floor=(_,z)=>a.y-a.rise*min(a.n,max(0,ceil((a.z-z)/a.tread)))
   ensemble.begin()
   visor.visible=false
   for(let index=0;index<cast.length;index++){
     const actor=cast[index],staff=index===3,pilot=index===(role==='pilot'?0:2)
     const q=staff?null:path(a,t,index,role)
     if(q&&!q.visible)continue
     const [x,y,z]=staff?p.greeter:[q.x,q.y,q.z]
     const moving=q&&path(a,max(0,t-.025),index,role)
     const angle=staff?atan2(p.lead[2]-z,p.lead[0]-x):q.angle
     const woman=!index?!!female:index===1
     // These wardrobe seeds select uncovered heads, two dark uniforms
     // and separate street outfits. Cap and headset ride the head bones.
     actor.id=staff?8214:pilot?(woman?8271:9248):[8294+Number(woman),8259,8378][index]
     actor.k=staff?5:pilot?1:index===1?0:index===2?4:2
     actor.s=staff?.89:a.scale*(index===1?.947:1)
     actor.a=angle;actor.x=x;actor.y=y;actor.z=z
     const marshal=staff&&setupPose(a,t-.025,role).greeter
     actor.speed=staff?hypot(x-marshal[0],z-marshal[2])/.025:hypot(x-moving.x,z-moving.z)/.025
     actor.look=staff?.049*sin(3*t):.063*sin(1.88*t+actor.seed)
     if(!dt)actor.stride=null
     actor.life=!staff&&!pilot?{working:true,left:'bag',leftBlend:1,right:'',rightBlend:0,sip:0}:null
     poseResident(actor,t,dt,floor)
     if(!staff)steppedGait(actor,a)
     const end=p.land
     if(staff)wave(actor,t,smooth(.7,1.41,t)*(1-smooth(2.34,3,t))+
       smooth(end-.54,end+.21,t)*(1-smooth(end+2.32,end+3.26,t)),true)
     else if(index===0){
       const hand=a.spec.side<0?!pilot:pilot
       wave(actor,t,smooth(end+.87+a.spec.stagger*.31,end+1.57,t)*(1-smooth(14,14.88,t)),hand)
     }
     ensemble.submit(actor,false)
     if(staff||pilot){
       const wear=staff?headset:visor
       wear.visible=true;wear.matrixAutoUpdate=false
       wear.matrix.copy(actor.rig.bones[2].matrixWorld)
       wear.matrixWorldNeedsUpdate=true
     }
   }
   ensemble.end()
 }
 return {update}
}


// Pin the supporting web to the centre of a particular tread. The free foot
// clears its riser before descending to the next contact. Bake neither actor
// height nor step count into the motion, both depend on the door sill.
const target=V()
function steppedGait(body,a){
 const phase=(a.z-body.z)/a.tread
 const weight=smooth(-.72,.2,phase)*(1-smooth(a.n-.06,a.n+.75,phase))
 if(!weight)return
 const {parts,s,stride}=body,hip=parts[0].p,before=hip.y
 function place(i){
   const o=parts[i],p=parts[o.parent]
   o.p.copy(o.socket).multiplyScalar(s).applyQuaternion(p.q).add(p.p)
   o.p.sub(aux.copy(o.anchor).multiplyScalar(s).applyQuaternion(o.q))
 }
 for(let j=0;j<2;j++){
   const k=j+2*Math.floor((phase-j)/2),e=j?1:-1
   const u=clamp(phase-k-1),swing=sin(PI*u)
   const y0=min(a.n,max(0,k+1)),y1=min(a.n,max(0,k+3))
   const loss=(y0+(y1-y0)*smooth(.22,1,u))*a.rise
   const z=a.z-(k+.5+2*smooth(0,1,u))*a.tread
   const foot=stride.feet[j]
   target.set(body.x+e*.195*s,a.y-loss+(.074+.136*swing)*s,z+.044*s)
   foot.goal.lerp(target,weight)
   foot.angle+=weight*(-PI*.5+e*.093-foot.angle)
   foot.pitch+=weight*(-.103*swing-foot.pitch)
   foot.roll*=1-weight
 }
 hip.y=body.y+s*(.882-.011*cos(2*PI*(phase-.16)))
 settlePelvis(body)
 const shift=(hip.y-before)*weight
 hip.y=before+shift
 for(let j=1;j<7;j++)parts[j].p.y+=shift
 for(let j=0;j<2;j++)solveLeg(body,j,place)
}
// The contact patches keep unlit wheel wells anchored even with the mobile
// directional shadow map switched off. All four units share one draw.
function undercarriage(root){
 const bytes=new Uint8Array(32*32*4)
 for(let i=0;i<1024;i++){
   const u=(i%32-15.5)/16,v=(Math.floor(i/32)-15.5)/16
   bytes.fill(255,4*i,4*i+3);bytes[i*4+3]=Math.round(119*(1-smooth(.06,.96,u**4+v**4)))
 }
 const map=new T.DataTexture(bytes,32,32);map.magFilter=T.LinearFilter;map.needsUpdate=true
 const plane=new T.PlaneGeometry(1,1).rotateX(-PI/2)
 const mesh=new T.InstancedMesh(plane,new T.MeshBasicMaterial({map,color:0x15243c,transparent:true,depthWrite:false}),4)
 mesh.name='Apron / contact shadows';mesh.frustumCulled=false
 const matrix=new T.Matrix4()
 root.add(mesh)
 return (a,p)=>{
   matrix.makeScale(2.36,1,a.len+1.68)
   mesh.setMatrixAt(0,matrix.setPosition(a.x,a.ground+.019,p.foot[2]+a.len*.5+.19))
   matrix.makeScale(2.18,1,3.17)
   for(let i=1;i<4;i++)mesh.setMatrixAt(i,matrix.setPosition(p.cart[0],a.ground+.018,p.cart[2]-(i>1?3.1+(i-2)*2.83:0)))
   mesh.instanceMatrix.needsUpdate=true
 }
}
