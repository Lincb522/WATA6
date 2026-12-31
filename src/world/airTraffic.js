import * as T from 'three'

const {PI,sin,cos}=Math
const flights=['WA203','WA512','WA607','WA985']
const curve=PI*38/9,taxi=100+curve,enter=taxi+1937/9,roll=enter+curve,lift=roll+31
const ramp=v=>{const a=Math.min(1,Math.max(0,v));return a*a*(3-2*a)}

// World metres and seconds. One circuit per aircraft, staggered so arrivals
// and departures share the runway. Heading is measured from +X toward +Z.
// y is wheel clearance. The same state feeds the map and the rendered rig.
export function airportFlights(time){
 return flights.map((id,i)=>{
   const t=((time+48+113*i)%452+452)%452
   let x,z=-1270,y=0,a=0,speed=9,pitch=0,gear=1,phase
   if(t<54){
     const u=54-t
     phase=u>5?'进近':'拉平'
     x=-1170-70*u;speed=70;y=3.64*u*u/(u+1.18)
     pitch=.035+.085*ramp(1-u/5)
   }else if(t<100){
     const u=t-54
     phase='着陆滑跑';speed=70-61*u/46;x=-1170+u*(70+speed)*.5
     pitch=.12*(1-ramp(u/3.2))
   }else if(t<taxi||t>=enter&&t<roll){
     const exit=t<taxi
     phase=exit?'脱离跑道':'进入跑道'
     a=exit?9*(t-100)/38:PI+9*(t-enter)/38
     x=(exit?647:-1290)+38*sin(a);z=-1232-38*cos(a)
   }else if(t<enter){
     phase='滑行';x=647-9*(t-taxi);z=-1194;a=PI
   }else if(t<lift){
     const u=t-roll
     phase='起飞滑跑';speed=9+67*u/31;x=-1290+(speed+9)*u*.5
     pitch=.15*ramp((u-28)/3)
   }else{
     const u=t-lift
     phase='爬升';speed=76;x=27.5+76*u;y=11*u*u/(u+2.4)
     pitch=.15;gear=1-ramp((u-2)/4)
   }
   return {id,x,z,y,a,speed,pitch,gear,phase}
 })
}

// Traffic uses Three.js yaw, clockwise when viewed along -Y. The
// manoeuvring hull excludes the tail fins and overhanging wings.
export function flightObstacle({x,y,z,a,pitch=0}){
 return {x,y:y+3.56+2.8*sin(pitch),z,w:35.8,h:3.88,d:3.86,yaw:-a}
}

function airline({root,mat,lit,anim,Stonework,Shade,block}){
 const body=new Stonework(),gear=new Stonework(),lights=new Stonework()
 const navy=0x123758,cyan=0x16aec4,white=0xf5f2e9,steel=0xa4afb4,rubber=0x141c25
 const hub=new T.Group()
 // Cylindrical cabin, tail cone, nose and radome. Vary the vertical
 // centre as the belly curves up to meet the empennage and cockpit.
 const profile=[[-20,.07,1.12],[-17,.83,.74],[-12,1.81,.08],[-10,1.95,0],[12,1.95,0],[14.9,1.76,-.03],[16.8,1.19,-.26],[18,.74,-.54],[18.62,.25,-.68],[18.7,.02,-.68]]
 for(let i=1;i<profile.length;i++){
   const at=([x,r,h],j)=>[x,h+r*cos(j*PI/12),r*sin(j*PI/12)]
   for(let j=0;j<24;j++){
     const c=i===6&&(j===2||j===3||j===20||j===21)?navy:j>=8&&j<16?navy:j===7||j===16?cyan:white
     body.face(c,at(profile[i-1],j),at(profile[i-1],j+1),at(profile[i],j+1),at(profile[i],j))
   }
 }
 const skinCount=body.p.length/3
 for(const s of [-1,1]){
   // The cockpit wraps across the crown of the forward cone.
   body.face(navy,[14.85,1.32,1.16*s],[14.85,1.73,.04*s],[16.78,.95,.04*s],[16.78,.67,.69*s])
   for(let i=0;i<32;i++){
     const x=-9.4+.67*i
     if(i===4||i===27)body.box(steel,x,.1,1.91*s,.54,1.86,.11)
     body.box(navy,x,.43,1.91*s,.34,.48,.08)
   }
   const p=(x,y,z)=>[x,y,z*s]
   body.face(0xd6e0e1,p(4,-.67,1.4),p(-5.2,.36,17.7),p(-7.2,.36,17.7),p(-5,-.67,1.4))
   body.face(steel,p(4,-.67,1.4),p(-5.2,.36,17.7),p(-7.2,.24,17.7),p(-5,-1.13,1.4))
   body.face(0x88959a,p(-5,-1.13,1.4),p(-7.2,.24,17.7),p(-7.2,.36,17.7),p(-5,-.67,1.4))
   body.face(cyan,p(-5.2,.36,17.7),p(-6.56,2.6,18.3),p(-7.31,2.67,18.3),p(-7.2,.36,17.7))
   body.face(steel,p(-12,.84,.7),p(-17,1.54,7),p(-19,1.54,7),p(-16,.84,.7))
   body.face(navy,p(-10,1.4,.1),p(-16,7.9,.05),p(-18.6,7.9,.05),p(-17,1.5,.1))
   body.face(cyan,p(-15,4,.14),p(-18,6.5,.12),p(-18,5,.12),p(-12.7,2.7,.14))
   body.box(steel,2,-.92,6.22*s,2.88,1.25,.24)
   const engine=(c,x,u,r,v)=>body.rod(c,p(x,-1.86,6.22),p(u,-1.86,6.22),r,v,18)
   engine(navy,.25,4.1,.82,1.18);engine(steel,4.1,4.29,1.18,1.14)
   engine(rubber,4.29,4.31,1.01,1.01);engine(steel,4.31,4.57,.21,.04)
   engine(rubber,-.76,.23,.51,.77)
   for(let k=0;k<16;k++){
     const radial=(delta,r)=>p(4.34,-1.86+r*sin(k*PI/8+delta),6.22+r*cos(k*PI/8+delta))
     body.face(0x364450,radial(0,.18),radial(.14,.95),radial(.31,.92),radial(.34,.18))
   }
   for(const [x,z] of [[-2.8,3.2],[11.6,.19]]){
     gear.column(steel,x,-2.96,s*z,1.94,.13,.09)
     gear.rod(rubber,p(x,-2.97,z-.17),p(x,-2.97,z+.17),.48,.48,12)
     gear.rod(steel,p(x,-2.97,z+.17),p(x,-2.97,z+.19),.23,.23)
   }
   lights.box(s<0?0xff3043:0x00ffa8,-5.4,.45,s*17.76,.42,.31,.28)
   lights.box(white,3.35,-.65,s*2.83,.44,.31,.39)
 }
 const shell=body.finish(hub,mat,'WA • cabin').geometry
 // Keep the livery seams sharp while smoothly shading the ring seams.
 const {position,normal}=shell.attributes
 const n=new T.Vector3(),sums=new Map()
 for(let i=0;i<skinCount;i++){
   const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
   const key=[x,y,z].map(k=>k.toFixed(3)).join('/')
   if(!sums.has(key))sums.set(key,{sum:new T.Vector3(),vertices:[]})
   const {sum,vertices}=sums.get(key)
   sum.add(n.fromBufferAttribute(normal,i));vertices.push(i)
 }
 for(const {sum,vertices} of sums.values()){
   sum.normalize()
   for(const i of vertices)normal.setXYZ(i,sum.x,sum.y,sum.z)
 }
 gear.finish(hub,mat,'WA • undercarriage')
 lights.finish(hub,lit,'WA • navigation',false)
 // Gate aircraft reuse both airframe meshes in two instanced batches.
 const gates=[-172,-26,193,412],stamp=new T.Object3D()
 const parkedShade=new Shade()
 const batches=hub.children.slice(0,2).map(src=>{
   const group=new T.InstancedMesh(src.geometry,src.material,gates.length)
   group.name='Concourse B • '+src.name
   group.castShadow=group.receiveShadow=true
   root.add(group)
   return group
 })
 for(const [slot,x] of gates.entries()){
   block(x,3.54,-1156,3.86,3.88,35.8)
   parkedShade.spot(x,-1156,5.7,21,.102,.65)
   parkedShade.spot(x,-1157,19,4.84,.102,.57)
   stamp.position.set(x,3.54,-1156)
   stamp.rotation.y=-PI/2
   stamp.updateMatrix()
   for(const group of batches)group.setMatrixAt(slot,stamp.matrix)
 }
 parkedShade.finish(root,'Concourse B • apron contact')
 const marks=new Shade()
 marks.spot(0,0,20,5.5,.15,.58)
 marks.spot(-1,0,5.4,18,.15,.52)
 for(const z of [-3.2,3.2])marks.spot(-2.8,z,1.4,.81,.152,.93)
 marks.spot(11.6,0,1.4,.75,.152,.83)
 const source=new T.Group()
 const contact=marks.finish(source,'Air liner • contact')
 contact.polygonOffsetFactor=-1.76;contact.polygonOffsetUnits=-6
 const shadow=source.children[0]
 const fleet=flights.map(id=>{
   const rig=hub.clone(),shade=shadow.clone()
   rig.name=id;shade.material=shadow.material.clone()
   root.add(rig,shade)
   return {rig,shade}
 })
 anim.push((t,w,wet,night,cloud,dusk,X,Y,Z)=>{
   const states=airportFlights(t)
   for(let i=0;i<states.length;i++){
     const {x,y,z,a,pitch,gear}=states[i],{rig,shade}=fleet[i]
     rig.visible=Math.hypot(X-x,Z-z,Y-y)<3950&&x>-4500&&x<5300
     shade.visible=rig.visible&&y<52
     if(!rig.visible)continue
     rig.position.set(x,3.56+y+2.8*sin(pitch),z)
     rig.rotation.set(0,-a,pitch,'YXZ')
     const wheels=rig.children[1]
     wheels.visible=gear>.02
     wheels.scale.y=.15+.85*gear
     wheels.position.y=-.6*(1-gear)
     if(shade.visible){
       shade.position.set(x+y*.2,0,z+y*.4)
       shade.rotation.y=-a;shade.scale.set(1+y*.016,1,1+y*.028)
       shade.material.opacity=.92*(1-.77*night)*(1-.6*cloud)*(1-y/52)
     }
   }
 })
}

// Northern civil terminal. Surface heights and clearance envelope in geo.js.
export function northTerminal(ctx){
 const {m,l,g,lines,block,asphalt}=ctx
 const white=0xf2f3e4,yellow=0xf9c343,steel=0xaababc,glass=0x24485e,blue=0x159dad
 const z=-1270
 g.floor(asphalt,35,.09,z,2970,54)
 g.floor(0x696968,-321.5,.069,-1194,2045,26)
 g.floor(0x9d9c98,120,.064,-1133,750,106)
 lines.floor(yellow,-321.5,.095,-1194,1937,.29)
 for(let i=0;i<62;i++)lines.floor(white,-1360+i*46,.107,z,24,.92)
 for(const s of [-1,1]){
   const threshold=s>0?-1450:1520
   const mark=(x,u)=>[threshold+s*x,.109,z+s*u]
   lines.face(white,mark(40,-5),mark(40,5),mark(60,5),mark(60,-5),s>0?14:15)
   for(let i=-6;i<6;i++)lines.floor(white,threshold+s*18,.108,z+3.7*(i+.5),28,1.82)
   for(const j of [-1,1]){
     lines.floor(white,threshold+s*292,.108,z+j*10,42,6)
     for(let i=0;i<3;i++)lines.floor(white,threshold+s*151,.108,z+j*(8+3*i),26,1.63)
   }
   lines.floor(white,35,.108,z+s*25,2960,.52)
   for(let i=0;i<=99;i++)l.box(i<10||i>89?yellow:white,-1450+i*30,.23,z+s*26.8,.45,.24,.27)
   for(const direction of [-1,1]){
     // Recessed approach lighting clears the landing wheels.
     for(let k=1;k<10;k++)l.box(k<4?0xff8b4c:white,threshold-s*k*23,.15,z+direction*2,.95,.16,.62)
   }
   const x=s>0?647:-1290
   g.floor(0x696968,x+27*s,.071,-1225,54,36)
   const p=(i,r)=>[x+s*r*sin(i*PI/32),.11,-1232-r*cos(i*PI/32)]
   for(let j=0;j<32;j++){
     lines.face(yellow,p(j,37.84),p(j,38.16),p(j+1,38.16),p(j+1,37.84))
     if(j%2===0)l.box(0x27dbab,...p(j,38),.28,.08,.28)
   }
 }
 for(let j=-4;j<=4;j++){
   const x=120+73*j,h=12+(4-Math.abs(j))*.96
   block(x,h*.5,-1108,73,h,34)
   const mast=x+31
   m.column(steel,mast,.06,-1137,22,.24,.12,8)
   m.box(steel,mast,22,-1137,3.4,.63,1.6)
   l.box(white,mast,21.73,-1137,3.16,.32,1.48)
   block(mast,11,-1137,.46,22,.46)
   for(let k=0;k<3;k++){
     const u=x+16.3,z=-1138-3.4*k
     m.box(0x516371,u,.63,z,1.62,.37,3)
     m.box(k===1?yellow:0xcedbe0,u,1.21,z,1.47,.96,2.54)
     for(const s of [-1,1])m.rod(0x1c272d,[u-.88,.36,z+1.08*s],[u+.88,.36,z+1.08*s],.31,.31,7)
   }
   block(x+16.3,.88,-1141.4,1.71,1.66,9.84)
 }
 airline(ctx)
}
