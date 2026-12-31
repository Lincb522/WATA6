import {displacedPose} from './trafficForces.js'
import * as T from 'three'
import {finish as vehicleFinish} from '../finish.js'
import {sedanGeometry,roadMasks,streetKit} from './traffic.js'
import {streetPlan,lightState} from './surveyJunction.js'
import {signal,canWalk,boulevard} from './metroFlow.js'

const {cos,sin,PI,round,abs}=Math
const dark=0x202634,metal=0x767d86
// The two cut-outs share their front hinge and body cross-sections with
// the island saloon, so the door and passenger don't pass through glass.
function doorParts(){
 const paint=streetKit(),trim=streetKit(),glass=streetKit()
 paint.shell(0xffffff,[[-1.02,.342,.918,.027],[-.87,.304,.948,.039],[-.08,.312,.934,.041],[0,.357,.924,.035]])
 trim.box(0x241f27,-.505,.627,.046,.94,.492,.03)
 trim.box(0x41414a,-.505,.705,.066,.84,.13,.07)
 trim.box(0xcbced1,-.35,.73,.098,.227,.038,.021)
 trim.box(0xcfd6d9,-.832,.822,-.056,.162,.036,.038)
 trim.box(dark,-.51,.942,0,1.044,.043,.089)
 glass.face(0x274655,[-1,.96,0],[-.78,1.388,0],[-.288,1.37,0],[0,.96,0])
 trim.rod(dark,[-1,.941,0],[-1,1.39,0],.024)
 trim.rod(dark,[-1,1.39,0],[-.29,1.39,0],.021)
 trim.rod(dark,[-.29,1.39,0],[0,.947,0],.024)
 return {paint,trim,glass}
}
function mast(){
 const m=streetKit()
 m.rod(metal,[0,0,0],[0,5.96,0],.094,9)
 m.rod(0x374553,[0,.04,0],[0,.53,0],.21,10)
 m.rod(metal,[0,5.67,0],[0,5.67,-6.56],.078)
 m.rod(metal,[0,5.93,0],[0,5.68,-2.66],.046)
 m.box(0x737b82,-.03,5.28,-6,.24,.668,1.77)
 m.box(dark,-.11,5.28,-6,.23,.592,1.71)
 m.box(dark,-.063,2.26,0,.29,.8,.415)
 for(let i=-1;i<=1;i++){
   m.rod(0x111719,[-.23,5.28,-6+i*.519],[-.287,5.28,-6+i*.519],.219,14)
   m.box(dark,-.349,5.489,-6+i*.519,.241,.032,.443)
 }
 for(let j=0;j<3;j++)m.rod(0xffcb54,[0,.73+j*.195,0],[0,.81+j*.195,0],.102,9)
 return m
}
function accessories(){
 const cab=streetKit(),rail=streetKit(),rescue=streetKit()
 cab.box(dark,0,1.483,0,.432,.06,.768)
 cab.box(0xffdb6d,0,1.592,0,.315,.196,.681)
 const font=['111101101101','010101101010','010111010010','010101101010','010101101111']
 for(let i=0;i<font.length;i++)for(let j=0;j<12;j++)if(font[i][j]==='1')
   cab.box(dark,0,1.647-i*.027,(j-5.5)*.044,.323,.028,.043)
 for(const e of [-1,1]){
   for(let j=0;j<17;j++)cab.box(j%2?dark:0xffedb5,(j-8)*.093,.75,e*.906,.09,.063,.017)
   rail.rod(metal,[-.76,1.489,e*.491],[.346,1.489,e*.491],.026)
   for(const x of [-.753,.34])rail.rod(0x1b273c,[x,1.389,e*.491],[x,1.491,e*.491],.034)
   rescue.box(0xb52a34,0,.735,e*.911,1.758,.136,.012)
 }
 rescue.box(dark,0,1.49,0,.28,.089,1.039)
 rescue.box(0xff3f46,0,1.573,0,.25,.089,.96)
 return [cab,rail,rescue]
}
function farCar(){
 const d=streetKit()
 d.shell(0xffffff,[[-2.14,.27,.78,.77],[-1.82,.27,.98,.906],[.72,.24,.954,.898],[2.09,.25,.736,.843]])
 d.shell(0x35404f,[[-1.36,.79,1,.795],[-.77,.9,1.423,.69],[.42,.897,1.42,.68],[1.179,.824,.941,.747]])
 d.box(0xffffff,-.17,1.428,0,1.28,.056,1.27)
 for(const x of [-1.38,1.38])d.rod(0x12151b,[x,.329,-.945],[x,.329,.945],.332,9)
 return d
}
export function metroArt(parent,mobile,form){
 const pool=[],dummy=new T.Object3D(),color=new T.Color(),limit=mobile?68:106
 const trim=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.47,metalness:.12})
 const enamel=trim.clone();enamel.roughness=.26;enamel.metalness=.24
 const glass=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide})
 const bright=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const glow=bright.clone();glow.color.setScalar(2.69)
 function batch(name,model,n,material=trim,shadow=true){
   const m=new T.InstancedMesh(model.isBufferGeometry?model:model.mesh(),material,n)
   m.name='Metro · '+name;m.count=0;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   parent.add(m);pool.push(m);return m
 }
 function set(m,tint){
   if(m.count>=m.instanceMatrix.count)return
   if(tint!==undefined)m.setColorAt(m.count,color.setHex(tint))
   m.setMatrixAt(m.count++,dummy.matrix)
 }
 function pose(x,y,z,a,roll=0,scaleZ=1){
   dummy.position.set(x,y,z);dummy.rotation.set(0,-a,roll,'YXZ')
   dummy.scale.set(1,1,scaleZ);dummy.updateMatrix()
 }
 function carParts(open){
   const g=sedanGeometry(open),n=open?1:limit
   return {paint:batch('enamel',g.paint,n,enamel),trim:batch('trim',g.trim,n),panes:batch('window',g.panes,n,glass,false),g}
 }
 const car=carParts(false),open=carParts(true),door=doorParts()
 const close=[batch('door',door.paint,1,enamel),batch('lining',door.trim,1),batch('glass',door.glass,1,glass,false)]
 const axles=batch('rolling',car.g.wheel,limit*2),lamps=batch('DRL',car.g.lamp,460,bright,false)
 const stop=batch('brakes',car.g.brake,460,glow,false)
 const tires=trim.clone()
 tires.roughness=.71;tires.metalness=.03
 axles.material=tires
 for(const part of [car.paint,open.paint,close[0],axles])vehicleFinish(part)
 const [shade,beams]=roadMasks(batch,460)
 const [cab,rail,rescue]=accessories().map((a,i)=>batch('option'+i,a,limit))
 const distant=batch('commuters',farCar(),460,trim,false)
 const pole=batch('mast',mast(),160,trim,false)
 const disk=new T.CircleGeometry(.179,14).rotateY(-PI/2)
 const lights=batch('signal',disk,160,new T.MeshBasicMaterial({color:new T.Color(2.78,2.78,2.78),toneMapped:false}),false)
 const walk=batch('walk',new T.CircleGeometry(.129,9).rotateY(-PI/2),160,lights.material,false)
 const beacons=batch('beacon',new T.BoxGeometry(.256,.082,.435),limit,lights.material,false)
 let time=0
 function street(p,t,w,inView){
   for(const m of pool)m.count=0
   time=t
   const dusk=Math.max(w.night||0,(w.dusk||0)*.69,(w.storm||0)*.7,(w.rain||0)*.46)
   bright.color.setScalar(1.22+4.8*dusk)
   beams.material.opacity=dusk*.84
   shade.material.opacity=.92-.37*dusk
   if(!p)return
   const radius=mobile?160:242
   if(form?.network){
     for(const e of form.network.nearby(p.x,p.z,radius)){
       const plan=streetPlan(form.network,e)
       for(const a of [plan.first,plan.last]){
         if(!a?.light||Math.hypot(a.X-p.x,a.Z-p.z)>radius)continue
         const U=e.u*a.dir,V=e.v*a.dir,angle=Math.atan2(V,U)
         const mx=a.X-U*(a.stop+.6)-V*(e.half+.85),mz=a.Z-V*(a.stop+.6)+U*(e.half+.85)
         if(!inView({x:mx,z:mz},12))continue
         const y=form.ground(mx,mz)
         pose(mx,y,mz,angle);set(pole)
         const state=lightState(a,t),left=-6+(1-state)*.519
         pose(mx-.299*U-V*left,y+5.28,mz-.299*V+U*left,angle)
         set(lights,[0x04f164,0xff9100,0xff1913][state])
         const free=state===2
         pose(mx-.216*U,y+(free?2.108:2.434),mz-.216*V,angle)
         set(walk,free?0x10f693:0xeb2614)
       }
     }
     return
   }
   if(form)p=form.inverse(p.x,p.z)
   for(let x=round(p.x/100)*100-200;x<=p.x+radius;x+=100){
     if(abs(x)>1600||abs(x-p.x)>radius)continue
     for(let z=round(p.z/100)*100-200;z<=p.z+radius;z+=100){
       if(abs(z)>1600||abs(z-p.z)>radius||form&&!form.node(x,z))continue
       if(!inView(form?form.point(x,z):{x,z},25))continue
       for(let k=0;k<4;k++){
         const a=k*PI*.5,u=cos(a),v=sin(a),axis=k%2
         if(form&&!form.link(x-u*50,z-v*50,axis))continue
         const lead=boulevard(axis?x:z)?9.6:7.77
         const forward=boulevard(axis?z:x)?9.67:7.86
         const X=x+u*forward-v*lead,Z=z+v*forward+u*lead
         const {x:mx,z:mz}=form?form.point(X,Z):{x:X,z:Z}
         const angle=form?form.heading(X,Z,a):a,U=cos(angle),V=sin(angle)
         pose(mx,0,mz,angle);set(pole)
         const state=signal(t,x,z,axis),lateral=-6+(1-state)*.519
         pose(mx-.299*U-V*lateral,5.28,mz-.299*V+U*lateral,angle)
         set(lights,[0x04f164,0xff9100,0xff1913][state])
         const free=canWalk(t,x,z,axis)
         pose(mx-.216*U,free?2.108:2.434,mz-.216*V,angle)
         set(walk,free?0x10f693:0xeb2614)
       }
     }
   }
 }
 function submit(o,b){
   const {x,z,a,finish}=o,y=o.roadY??.033,u=cos(a),v=sin(a)
   const h=b&&T.MathUtils.smoothstep(b.progress,b.pulling?.025:.08,b.pulling?.174:.34)*
     (1-T.MathUtils.smoothstep(b.progress,b.pulling?.89:.72,b.pulling?.994:.96))
   const opened=h>.001,body=opened?open:car
   const j=o.displaced
   if(j)displacedPose(dummy,j,x,y+j.height*.5,z)
   else{
     pose(x,y,z,a)
     set(shade);if(beams.material.opacity>.014)set(beams)
   }
   set(lamps);if(o.brake)set(stop)
   if(!o.close||body.paint.count===limit){set(distant,finish);return}
   if(o.type==='taxi')set(cab)
   if(o.type==='estate')set(rail)
   if(o.type==='service')set(rescue)
   if(opened)pose(x,y,z,a,0,b.side)
   set(body.paint,finish);set(body.trim);set(body.panes)
   if(opened){
     pose(x+.842*u+.933*v*b.side,y,z+.842*v-.933*u*b.side,a+b.side*h*1.14,0,b.side)
     set(close[0],finish);set(close[1]);set(close[2])
   }
   for(const e of [-1,1]){
     if(j){
       displacedPose(dummy,j,x,y+j.height*.5,z)
       dummy.translateX(1.38*e);dummy.translateY(.333);dummy.rotateZ(-j.spin);dummy.updateMatrix()
     }else pose(x+1.38*u*e,y+.333,z+1.38*v*e,a-(e>0?(o.steer||0)*.31:0),-o.travel/.334)
     set(axles)
   }
   if(!j&&o.type==='service'&&o.speed>7){
     const s=Math.floor(time*5)%2===0?1:-1
     pose(x-v*.241*s,y+1.582,z+u*.241*s,a)
     set(beacons,s>0?0xfe1021:0x0043ff)
   }
 }
 function end(){
   for(const m of pool){
     m.visible=m.count>0
     if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
   }
 }
 return {street,submit,end}
}
