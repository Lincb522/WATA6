import * as T from 'three'
import {propagate,sample} from './spacePhysics.js'
import {solidMotor} from './launchGuidance.js'

// Attachments are given in the payload frame, with the nozzle along -X.
// The orbiter rides beside its propellant tank. It keeps the three main
// engines when the feed lines disconnect. MECO is not a hardware release.
export const hardware={
 rocket:[
   {name:'CZ · 芯一级',role:'core',event:1,xyz:[-21.82,0,0],length:14.06,radius:1.04},
   {name:'CZ · 芯二级',role:'upper',event:2,xyz:[-8.74,0,0],length:12.1,radius:1.04},
   ...Array.from({length:4},(_,i)=>{
     const a=(i+.5)*Math.PI/2
     return {name:'助推器 '+(i+1),role:'pod',event:0,angle:a,xyz:[-23.86,1.777*Math.cos(a),1.777*Math.sin(a)],length:9.98,radius:.697}
   }),
   ...[-1,1].map(side=>({name:'整流罩 '+side,role:'fairing',event:4,side,xyz:[.545,0,0],length:6.47,radius:1.182})),
   {name:'逃逸塔',role:'tower',event:3,xyz:[5.565,0,0],length:3.77,radius:.34}
 ],
 starship:[
   {name:'Super Heavy',role:'heavy',event:1,xyz:[-16.94,0,0],length:19.88,radius:1.26}
 ],
 shuttle:[
   ...[-1,1].map(side=>({name:'Solid motor '+side,role:'solid',event:0,side,xyz:[-3.09,-2.65,side*2.11],length:15.42,radius:.583})),
   {name:'External tank',role:'tank',event:2,xyz:[-2.17,-2.65,0],length:15.01,radius:1.445}
 ]
}
// X east, Y up, Z south in the scene. Move each ejected body into ECI at
// the actual release pose. The camera continues following the live vehicle.
const euler=new T.Euler(),spin=new T.Quaternion(),local=new T.Quaternion()
const up=new T.Vector3(),east=new T.Vector3(),south=new T.Vector3(),axes=new T.Matrix4()
const vector=new T.Vector3()
function frame(r){
 up.fromArray(r).normalize()
 east.set(-up.y,up.x,0)
 if(east.lengthSq()<1e-20)east.set(0,1,0)
 else east.normalize()
 south.crossVectors(east,up)
 return local.setFromRotationMatrix(axes.makeBasis(east,up,south))
}
function release(part,cut,attitude){
 const {role,event,side=1}=part
 const tank=role==='tank',solid=role==='solid',pair=solid||role==='pod'
 const fraction=solid||role==='fairing'?.5:role==='pod'?.25:1
 const q=frame(cut.position).clone().multiply(spin.setFromEuler(euler.set(attitude[0],attitude[2],attitude[1],'YXZ')))
 const offset=new T.Vector3().fromArray(part.xyz).applyQuaternion(q)
 // Equivalent per-body ejector impulses in m/s. The tank clears ventrally,
 // the two boosters clear outboard and spent stages move aft.
 const kick=role==='pod'?new T.Vector3(-1.48,5*Math.cos(part.angle),5*Math.sin(part.angle)):
   role==='fairing'?new T.Vector3(-.58,.14,side*5.33):
   role==='tower'?new T.Vector3(34,8.7,.33):
   pair?new T.Vector3(-1.23,-.64,side*5):
   tank?new T.Vector3(-.84,-3.6,.15):new T.Vector3(-3.32,-.16,event===1?-.13:.13)
 kick.applyQuaternion(q)
 const body=sample({position:offset.add(vector.fromArray(cut.position)).toArray(),
   vector:kick.add(vector.fromArray(cut.vector)).toArray(),elapsed:cut.elapsed,
   mass:cut.mass*fraction,fuel:solid?cut.solidFuel*.5:0,j2:cut.j2,power:0})
 // Retain the angular impulse as a constant free spin about a body axis.
 // Radius/length are physical drag estimates, independent of display scale.
 const axis=new T.Vector3(pair?.26*side:.16,pair?-side*.24:.085,tank?-.16:pair?.11:event===1?.19:-.16)
 if(role==='fairing')axis.set(.04,-.37*side,.11)
 if(role==='heavy')axis.set(.03,.044,-.266)
 if(role==='pod')axis.set(.18,.21*Math.sin(part.angle),-.21*Math.cos(part.angle))
 const rate=axis.length()
 const radius=solid?1.86:tank?4.2:role==='heavy'?4.5:part.radius/.62
 const length=solid?45:tank?47:role==='heavy'?71:part.length/.62
 return {cut,q,axis:axis.normalize(),rate,front:Math.PI*radius*radius*.63,broad:2*radius*length,body}
}
function attitudeAt(track,t){
 spin.setFromAxisAngle(track.axis,track.rate*t).premultiply(track.q)
 return spin
}
function advance(track,s,dt){
 const q=attitudeAt(track,s.elapsed-track.cut.elapsed)
 vector.set(1,0,0).applyQuaternion(q).applyQuaternion(frame(s.position).invert())
 const heading=Math.atan2(-vector.z,vector.x)
 const pitch=Math.atan2(vector.y,Math.hypot(vector.x,vector.z))
 const along=vector.x*s.airEast+vector.y*s.vy-vector.z*s.airNorth
 const dragArea=track.front+track.broad*Math.sqrt(Math.max(0,1-(along/Math.max(.01,s.airSpeed))**2))
 const motor=s.fuel>0?solidMotor(s.fuel,s.pressure,dt):null
 s.power=motor?.power||0
 s.fuel=Math.max(0,s.fuel-(motor?.flow||0)*dt)
 propagate(s,dt,{dragArea,heading,pitch,thrust:motor?.thrust,flow:motor?.flow})
}
// Cache fixed substeps; integrate only a scratch copy for fractional frames.
// Changing frame rate, rewinding or revisiting a shot cannot change its path.
function trajectory(part,cut,attitude,time){
 let track=part.track
 if(track?.cut!==cut||time<track.body.elapsed)track=part.track=release(part,cut,attitude)
 const body=track.body
 while(body.elapsed+.1<=time)advance(track,body,.1)
 const end={...body}
 if(time-body.elapsed>1e-9)advance(track,end,time-body.elapsed)
 return end
}
export function placePart(part,L,hero){
 const {event,node}=part
 const age=L.time-(L.separations?.[event]?.elapsed??L.cuts[event]??1e8),p=node.position,q=node.quaternion
 part.residual=0
 if(age<0){
   q.copy(hero.quaternion)
   p.fromArray(part.xyz).applyQuaternion(q).add(hero.position)
   return age
 }
 const cut=L.separations?.[event]
 if(!cut||age>24){
   // Only near-field debris is rendered; do not integrate spent hardware
   // across a full mission just to discard it outside the visibility range.
   p.copy(hero.position).addScalar(-1000)
   return age
 }
 const body=trajectory(part,cut,L.attitudes?.[event]||cut.attitude,cut.elapsed+age)
 const worldToLocal=frame(L.position).invert()
 p.fromArray(body.position).sub(vector.fromArray(L.position)).applyQuaternion(worldToLocal).add(hero.position)
 q.copy(attitudeAt(part.track,age)).premultiply(worldToLocal)
 part.residual=body.power
 return age
}
export function motorPower(part,L){
 if(L.time<0||L.phase==='crashed')return 0
 const cut=L.separations?.[part.event]?.elapsed??L.cuts[part.event]??1e8
 if(L.time>=cut){
   if(part.role==='tower')return Math.max(0,1-(L.time-cut)/.88)
   return part.residual||0
 }
 if(part.role==='tower'||part.role==='fairing'||part.role==='tank')return 0
 if(part.role==='solid'||part.role==='heavy'||part.role==='pod')return L.boosterThrottle||0
 return part.role==='upper'&&L.stage!==2?0:L.mainThrottle||0
}
