import * as T from 'three'
import {Stonework} from './settlements.js'
import {buildCivil} from '../airliner.js'
import {plane} from './airlinePlan.js'
const steel=0x8698ac,white=0xe0e7e9,dark=0x203349,ink=0x111f2a,amber=0xffb858
const both=[-1,1]

// All moving pieces use metre-scale coordinates local to the active bay.
// They are torn down with the room, independent of the streamed district.
export function terminalOperations(room,a){
 const {root,D,counterZ}=room,{lane,securityZ,clerks,design,gateZ}=room.hallPlan
 const attr={vertexColors:true,side:T.DoubleSide}
 const animated=[],cases=[]
 const layer=(geo,name,exterior=false)=>{
   const mat=exterior?new T.MeshStandardMaterial({...attr,roughness:.56}):new T.MeshBasicMaterial(attr)
   const obj=geo.finish(root,mat,'Terminal · '+name,exterior)
   animated.push(obj)
   return obj
 }
 function suitcase(i){
   const g=new Stonework(),tone=[0xe08554,0x3e699b,0x398a84,0xaa5676][i%4]
   g.box(tone,0,.395,0,.54,.688,.36)
   g.box(dark,0,.405,0,.557,.692,.023)
   for(const x of [-.211,.211])for(const z of [-.135,.135])g.box(ink,x,.046,z,.05,.091,.073)
   for(const x of [-.106,.106])g.box(steel,x,.81,-.129,.025,.204,.032)
   for(let j=-2;j<=2;j++)g.box(dark,.093*j,.393,.18,.011,.51,.014)
   g.box(ink,0,.906,-.129,.25,.044,.034)
   g.box(white,.095,.785,.059,.082,.25,.025)
   return g
 }
 for(let i=0;i<clerks.length;i++){
   const mesh=layer(suitcase(i),'tagged bag')
   mesh.position.set(clerks[i]+1.97,.386,counterZ+1)
   cases.push(mesh)
 }
 const scanner=new Stonework()
 for(const s of both){
   scanner.front(white,lane+s*1.136,1.54,securityZ+.601,.087,2.38)
   scanner.box(white,lane+s*2.47,2.34,securityZ+1.132,1.12,.056,.024)
 }
 scanner.box(white,lane,2.906,securityZ+.589,.583,.15,.037)
 const scan=layer(scanner,'clearance')
 const roller=new Stonework()
 for(const s of both){
   const x=lane+s*2.37
   roller.box(steel,x,.91,0,1.12,.123,.719)
   roller.box(0x274455,x,.98,0,1.03,.042,.646)
   roller.box(s>0?0xb05b4b:0x669b92,x,1.151,.015,.439,.318,.457)
   roller.box(dark,x,1.33,.015,.071,.041,.302)
 }
 const tray=layer(roller,'X-ray trays')
 const ground=new Stonework()
 const bar=(...args)=>ground.box(...args)
 // Electric tractor, mirrored wheel hubs and two loaded luggage dollies.
 bar(amber,.33,.57,0,2.9,.55,1.47)
 bar(steel,.38,.296,0,2.94,.216,1.48)
 bar(dark,.29,1.31,0,1.42,1.21,1.36)
 bar(0x43778b,.31,1.447,0,1.4,.762,1.38)
 bar(white,.27,1.99,0,1.62,.117,1.55)
 bar(amber,.32,2.121,.3,.13,.208,.139)
 for(const s of both){
   bar(white,1.81,.684,s*.483,.09,.169,.317)
   for(const x of [-.32,.91])bar(white,x,1.46,.69*s,.081,1.08,.04)
   for(const x of [-.64,1.33]){
     ground.rod(ink,[x,.301,s*.63],[x,.301,s*.822],.307,.307,12)
     ground.rod(steel,[x,.301,s*.84],[x,.301,s*.85],.16,.16,10)
   }
 }
 for(let j=0;j<2;j++){
   const x=-3.16-j*3.43
   bar(steel,x+1.65,.325,0,.924,.094,.086)
   bar(dark,x,.457,0,2.58,.166,1.44)
   bar(white,x,1.791,0,2.58,.145,1.45)
   for(const s of both){
     bar(white,x+s*1.24,1.088,0,.13,1.25,1.46)
     bar(amber,x,.61,s*.713,2.62,.16,.043)
     for(const q of both)ground.rod(ink,[x+.945*q,.212,s*.57],[x+.945*q,.212,s*.774],.213,.213,9)
   }
   for(let i=-2;i<=2;i++)bar([0x945252,0x185786,0xad7347,0x35404e,0x723a57][i+2],x+.455*i,1.001,0,.43,.736+.17*Math.cos(j+i),1.16)
 }
 const tug=layer(ground,'ramp baggage tractor',true)
 tug.position.set(0,-.17,-D-8.75)
 let airframe,ref,accepted=-10
 function load(ticket,t){
   if(!ticket||ref===ticket.ref)return
   accepted=t;ref=ticket.ref
   // The narrow-body stands here have a clearance envelope. Wide-body
   // flights are served at more distant positions via the apron.
   if(a.s<0)return
   const type=plane(ticket.variant)
   if(airframe){airframe.group.removeFromParent();airframe.dispose();airframe=null}
   if(!type||type.length>39||type.span>36.7)return
   airframe=buildCivil(type)
   const frame=airframe.group
   frame.name='Terminal · '+ticket.code+' / '+type.code
   frame.position.set(a.city?23:a.o.x===294?34:-24,type.clearance-.17,a.city?-64:-35)
   frame.rotation.y=-Math.PI/2
   root.add(frame)
   airframe.update({t:0,throttle:0,gearDown:1,flaps:0})
 }
 function update(t,phase,ticket){
   load(ticket,t)
   const r=phase==='checkin'?0:phase==='security'?1:phase==='scan'?2:3
   scan.material.color.setHex([0xf15646,0xffc051,0x4db6ed,0x45ffaf][r])
   if(r===2)scan.material.color.multiplyScalar(1.25+.65*Math.sin(t*17))
   for(let i=0;i<cases.length;i++){
     const v=i?((t*.153+i*.309)%1):Math.max(0,Math.min(1,(t-accepted)/2.86))
     cases[i].visible=!!i||!ticket||v<.97
     cases[i].position.z=counterZ+1.15-2.73*(i?v:ticket?v:0)
     cases[i].scale.y=i?Math.max(.002,Math.min(1,v*21,(1-v)*21)):1
   }
   tray.position.z=securityZ+1.79-3.58*(t*.192%1)
   tray.visible=tray.position.z>=securityZ-.884||t*.192%1<.925
   // Continuous wrapping happens outside the side walls of the occupied bay.
   const u=t*3.4%(2*room.W+38)
   tug.position.x=-room.W-13+u
   tug.visible=a.s>0
 }
 function dispose(){
   if(airframe){airframe.group.removeFromParent();airframe.dispose()}
   for(const o of animated){o.removeFromParent();o.geometry.dispose();o.material.dispose()}
 }
 return {update,dispose}
}
