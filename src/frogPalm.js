// Character-local contact poses. +X is forward, +Y is up. Coordinates are
// relative to the prop socket, not the forearm. The last sleeve ring ends
// inside the heel of the palm, even if the held object rotates independently.
import * as T from 'three'
import {handSurface} from './handSurface.js'
import {bindFingers,fingerRig} from './fingerRig.js'
import {V,group,mesh,mat,smooth} from './model.js'

const skin=mat(0xffffff,.57,0,{vertexColors:true})
const shapes=new Map()
const rows=[-1,0,1]
const sweep=(wrist,pads,digits)=>({wrist,pads:[[...wrist,.054,.054,.054],...pads],digits})
const poses={
 // Spread the outer digits for the catch. The web extends farther between
 // them than it does in a loose walking hand.
 swim:s=>sweep([.001,.001,0],[[.032,0,-s*.069,.042,.086,.092,0,-s*.29]],[
   ...rows.map(j=>{
     const y=.063*j-.004,k=j*j
     return [[.029,y*.55,-s*.068,.032],[.051,y*.86,-s*.124,.024],
       [.062,y,-s*(.175-k*.016),.017],[.061,y*1.1,-s*(.206-k*.02),.02]]
   }),
   [[.024,.038,-s*.019,.031],[.031,.077,-s*.031,.025],[.046,.102,-s*.064,.02],[.057,.106,-s*.083,.021]]
 ]),
 // The palm is centred on the forearm. A shallow cup in the last
 // joint keeps the pads separated with the thumb on the leading edge.
 rest:s=>sweep([0,0,0],[[.003,-.003,-s*.058,.042,.073,.072,0,-s*.056]],[
   ...rows.map(j=>{
     const y=.046*j-.006,short=j===-1?.021:j===1?.009:0
     return [[.005,y*.72,-s*.054,.031],[.008,y*.96,-s*.103,.024],
       [.006,y*1.035,-s*(.147-short*.55),.0185],[-.001-.002*j,y*1.05,-s*(.182-short),.0195]]
   }),
   [[-.008,.035,-s*.022,.029],[-.015,.062,-s*.047,.025],[-.022,.077,-s*.076,.021],[-.023,.081,-s*.099,.02]]
 ]),
 // Palm flat, fingers together. The thumb tucks beside the index finger.
 // The same straight fingers can lift into an open wave at the elbow.
 salute:s=>sweep([0,0,0],[[.001,-.003,-s*.061,.039,.072,.078]],[
   ...rows.map(j=>{
     const y=.0398*j-.004,k=.006*j*j-.003*j
     return [[.001,y*.678,-s*.051,.03],[.002,y*.96,-s*.103,.025],
       [.001,y,-s*(.152-k*.5),.021],[0,y,-s*(.189-k),.0198]]
   }),
   [[-.006,.038,-s*.024,.031],[-.014,.062,-s*.055,.026],[-.019,.066,-s*.094,.021],[-.021,.064,-s*.122,.019]]
 ]),
 sign:s=>sweep([0,-.011,s*.013],[[.003,.028,-s*.009,.05,.076,.081]],[
   [[.003,.045,-s*.019,.032],[.01,.084,-s*.069,.026],[.014,.15,-s*.14,.02],[.01,.165,-s*.157,.022]],
   [[.009,.011,-s*.025,.032],[.014,.01,-s*.084,.026],[.012,-.006,-s*.156,.02],[.008,-.01,-s*.181,.022]],
   [[-.001,.055,s*.042,.029],[.033,.086,s*.053,.023],[.063,.066,s*.052,.021],[.057,.035,s*.04,.021]],
   [[.025,-.012,-s*.026,.031],[.058,.003,-s*.014,.026],[.068,.024,s*.011,.021],[.063,.043,s*.026,.02]]
 ]),
 // Axis of the control is Z. The fleshy web bears on the near side of
 // the grip. The opposing thumb passes under it inside the index finger.
 bars:s=>sweep([-.07,.021,s*.01],[[-.015,.051,0,.075,.038,.076,-.045]],[
   ...rows.map(j=>{
     const z=.049*j*s,d=.004*j
     return [[-.012,.054,z*.66,.032],[.033,.045,z*.92,.025],[.052-d,.009,z,.023],
       [.044-d,-.022,z,.02],[.014+d,-.042,z*.98,.02]]
   }),
   [[-.065,.02,-s*.007,.034],[-.054,-.006,-s*.047,.028],[-.036,-.038,-s*.066,.023],[-.011,-.047,-s*.067,.022]]
 ]),
 // The bicycle hand socket is the rear ferrule. The leather section
 // runs almost parallel to the frame, with a slight sweep towards it.
 bicycle:s=>sweep([.005,.024,.036*s],[[.054,.044,.016*s,.075,.037,.054,-.048]],[
   ...rows.map(j=>{
     const x=.064+j*.047,z=s*(.005+.006*j)
     return [[x*.82,.044,.018*s,.032],[x,.043,-.017*s-z,.025],[x,.018,-.043*s-z,.022],
       [x,-.017,-.042*s-z,.02],[x,-.042,-.017*s-z,.02]]
   }),
   [[.051,.016,.041*s,.033],[.077,-.015,.039*s,.027],[.101,-.034,.016*s,.022],[.119,-.042,-.009*s,.02]]
 ]),
 // Bat and pump axes are X. The support palm cups the pump from below
 // rather than leaning across the top of the barrel.
 bat:()=>sweep([-.032,-.06,.056],[[0,-.014,.052,.073,.076,.04]],[
   ...rows.map(j=>[[j*.033,-.012,.055,.032],[j*.046,.031,.046,.025],
     [j*.047,.053,.011,.021],[j*.046,.046,-.021,.02],[j*.047,.023,-.043,.02]]),
   [[.001,-.049,.046,.03],[.049,-.053,.024,.027],[.067,-.039,-.018,.023],[.059,-.016,-.043,.022]]
 ]),
 pump:()=>sweep([-.066,-.055,-.023],[[.005,-.061,.016,.079,.041,.077,.035]],[
   ...rows.map(j=>[[j*.033,-.063,.033,.031],[j*.045,-.045,.089,.025],
     [j*.048,.003,.122,.022],[j*.048,.054,.118,.02],[j*.047,.076,.106,.021]]),
   [[-.04,-.048,-.016,.034],[-.008,-.017,-.041,.027],[.041,.025,-.05,.024],[.069,.046,-.04,.022]]
 ]),
 // A firing grip supports the heel below the web of the thumb. The
 // forearm approaches the grip obliquely from behind the trigger guard.
 trigger:()=>sweep([-.052,-.086,.113],[[-.026,-.015,.061,.069,.079,.042,-.17],
   [-.039,-.053,.092,.051,.068,.04,-.19]],[
   [[-.02,.036,.065,.028],[.027,.043,.061,.022],[.073,.044,.048,.018],[.097,.044,.019,.016],[.099,.044,-.005,.017]],
   ...[0,1].map(j=>{const y=-.026-.046*j,x=.066-j*.012
     return [[-.029,y*.81,.062,.034],[x-.045,y,.056,.026],[x,y,.034,.022],
       [x+.004,y,-.012,.02],[x-.011,y,-.041,.021]]}),
   [[-.071,.008,.042,.035],[-.077,.032,-.011,.028],[-.053,.043,-.052,.023],[-.012,.046,-.062,.022]]
 ]),
 support:()=>sweep([-.061,-.03,-.052],[[-.009,-.007,-.036,.073,.061,.037]],[
   ...rows.map(j=>{
     const y=.044*j
     return [[-.022,y*.58,-.036,.032],[.033,y*.87,-.033,.024],
       [.052,y,-.002,.021],[.046,y,.042,.019],[.031,y,.064,.02]]
   }),
   [[-.054,.009,-.043,.032],[-.049,.053,-.042,.026],[-.017,.08,-.034,.024],[.009,.087,-.022,.022]]
 ])
}

// Keep a closed two-manifold even where two fingertips come within a
// voxel of each other. Confirm both handed versions in test/frogPalm.mjs.
const grid={rest:38,swim:36,salute:34,sign:35,bars:32,bicycle:31,bat:34,pump:34,trigger:35,support:34}
function sculpt(name,s){
 const key=name+s
 if(shapes.has(key))return shapes.get(key)
 const {wrist,pads,digits}=poses[name](s)
 const g=handSurface({pads,digits,blend:.012,resolution:grid[name]})
 const p=g.attributes.position,base=new T.Color(0x694323),distal=new T.Color(0x54321d),tint=new T.Color()
 const color=new T.BufferAttribute(new Float32Array(p.count*3),3)
 const heel=V(...wrist),point=V()
 for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i)
   tint.copy(base).lerp(distal,smooth(.068,.21,point.distanceTo(heel)))
   color.setXYZ(i,tint.r,tint.g,tint.b)
 }
 g.setAttribute('color',color)
 bindFingers(g,digits,name,v=>v.distanceToSquared(heel)<.054*.054)
 // Use the middle metacarpal to measure alignment on a curled grip.
 // For an extended hand use the actual line from heel to fingertip.
 const open=['rest','swim','sign','salute'].includes(name)
 const line=V().fromArray(digits[1].at(open?-1:1))
 if(name==='sign')line.lerp(V().fromArray(digits[0].at(-1)),.5)
 line.sub(heel).normalize()
 const result={g,heel,line,open}
 shapes.set(key,result)
 return result
}

export function palm(parent,s){
 const grip=group(parent),wrist=V(),axis=V(),objects={},fingers=fingerRig(s)
 for(const name of ['rest','sign','salute','swim','bars','bicycle',...(s===1?['bat','trigger']:['pump','support'])]){
   const shape=sculpt(name,s)
   const part=objects[name]=mesh(name==='rest'||name==='sign'?parent:grip,shape.g,skin)
   part.visible=name==='bars'
   part.name='Palm · '+name
   part.userData.heel=shape.heel
   part.userData.line=shape.line;part.userData.open=shape.open
 }
 const {rest,sign,trigger,bars}=objects
 const pose=(mode,pull=0,rotation,flex=0)=>{
   const active=objects[mode]||rest
   for(const name in objects)objects[name].visible=objects[name]===active
   grip.visible=active.parent===grip
   fingers(active,flex,pull)
   if(rotation)active.quaternion.copy(rotation)
   else active.quaternion.identity()
   wrist.copy(active.userData.heel).applyQuaternion(active.quaternion)
   axis.copy(active.userData.line).applyQuaternion(active.quaternion)
   grip.userData.mode=mode
   grip.userData.open=active.userData.open
 }
 grip.userData={sign,rest,hand:bars,trigger,wrist,axis,pose}
 pose('bars')
 return grip
}
