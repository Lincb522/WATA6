// WATA6 — animated retopology of 烟小科.stl. Local +X points along the vehicle, +Y up.
import * as T from 'three'
import {V,PI,tau,sin,cos,mix,group,ball,line,mat,mesh,windowAt,clamp,smooth} from './model.js'
import {bone,dynamics,bearing,forkAxis,forkAngle,sideName,limit,align,solve} from './rig.js'
import {footTargets,gripTargets} from './wardrobe.js'
import {equipment} from './world/equipment.js'
import {materialCut} from './frogCloset.js'
import {frogStyle} from './frogStyle.js'
import {smoothRings,torsoWeights,iris} from './frogSurface.js'
import {freeArm} from './armSwing.js'
import {palm} from './frogPalm.js'
import {wristPose} from './wristPose.js'
import {elbowPlane} from './swimStroke.js'
import {createGait,walkOrigin,walkScale,solePlane} from './frogMotion.js'
import {sculptPoint,sculptSection,sculptLevels,sculptFoot,sculptRadius,sculptSource} from './frogSculpt.js'
const butter=0xffc745,tip=0x694323
const lip=mat(0x291619,.68)
const sides=[-1,1]
const eyeSurface=iris(),eyeWhite=mat(0xffffff,.44,0,{vertexColors:true}),black=mat(0x040b0c,.225)
const tongue=mat(0xe67672,.47)
const light=new T.MeshBasicMaterial({color:0xf8f9fa})
function shaping(y){
 const waist=Math.exp(-(((y-1.482)/.174)**2)),hip=Math.exp(-(((y-1.175)/.161)**2))
 return [.063*waist-.018*hip,-.064*waist+.009*hip,.022*hip-.085*waist]
}
// Public landmarks retained for the wardrobe and lower-detail NPC mesh.
export function section(v,female=false){
 const out=sculptSection(v)
 if(female){
   const [rear,front,width]=shaping(out[0])
   out[1]+=rear;out[2]+=front;out[3]+=width
 }
 return out
}
export function bodyPoint(row,a,delta=0,female=false){
 const [y,center,radius]=sculptPoint(row,a)
 const c=cos(a),s=sin(a)
 let x=center+(radius+delta)*c,z=(radius+delta)*s
 if(female){
   const [rear,front,width]=shaping(y)
   x+=rear*(1-c)*.5+front*(1+c)*.5
   z+=width*s
 }
 // The torso, jacket and underlayer use the same continuous surface.
 // This also gives the NPC rig an identical cut at a lower mesh resolution.
 if(female&&y>1.36&&y<2.048&&cos(a)>.012){
   const t=Math.atan2(sin(a),cos(a))
   const h=(y-1.692)/(y>1.692?.181:.151)
   const left=((t-.411)/.319)**2,right=((t+.411)/.319)**2
   x+=Math.exp(-(Math.abs(h)**2.31))*(.152*(Math.exp(-left)+Math.exp(-right))+.041*Math.exp(-((t/.78)**4)))
 }
 return [x,y,z]
}
function milkBody(root,palette,female){
 const g=new T.BufferGeometry(),points=[],colors=[],uv=[],index=[]
 const n=96,m=sculptLevels,c=new T.Color(),golden=new T.Color(butter),ivory=new T.Color(0xffe3a6),top=new T.Color(0xffdc56)
 for(let j=0;j<=m;j++){
   const row=16*j/m
   for(let i=0;i<=n;i++){
   const a=(i/n-.5)*tau,pt=bodyPoint(row,a,0,female),y=pt[1]
     points.push(...pt)
     c.copy(golden).lerp(top,smooth(1.66,2.425,y)*.82)
     const belly=((y-1.347)/.281)**2+(a/1.045)**2
     c.lerp(ivory,1-smooth(.86,1.13,belly))
     const eyeRim=(((Math.abs(a)-.63)/.32)**2+((y-2.228)/.079)**2)
     const shoulder=(((Math.abs(a)-1.47)/.45)**2+((y-1.632)/.242)**2)
     const occlusion=.132*Math.exp(-eyeRim)+.12*Math.exp(-shoulder)+.115*(1-smooth(.995,1.27,y))
     c.g*=1-.71*occlusion;c.b*=1-.95*occlusion;c.r*=1-.34*occlusion
     colors.push(c.r,c.g,c.b);uv.push(i/n,j/m)
     if(i&&j){
       const d=j*(n+1)+i
       index.push(d-n-2,d-1,d,d-n-2,d,d-n-1)
     }
   }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals()
 smoothRings(g,n,m,true)
 const surface=mat(0xffffff,.61,0,{vertexColors:true})
 const body=bindBody(root,g,surface,palette)
 g.userData.source=sculptSource
 body.name='Milk frog · continuous silhouette'
 return body
}
function bindBody(parent,g,m,palette){
 const p=g.attributes.position,weights=[],ids=[]
 for(let i=0;i<p.count;i++){
   const y=p.getY(i)
   torsoWeights(y,ids,weights)
 }
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 const o=new T.SkinnedMesh(g,m)
 o.castShadow=o.receiveShadow=true;o.frustumCulled=false
 parent.add(o);o.bind(palette,new T.Matrix4())
 return o
}
function expression(head){
 const eyes=[]
 for(const s of sides){
   const pos=bodyPoint(12.22,s*.631)
   const socket=group(head,pos[0]-.069,pos[1]-2.21,pos[2])
   socket.rotation.set(0,-s*.64,.263,'YXZ')
   const eye=mesh(socket,eyeSurface,eyeWhite)
   eye.position.x=.005;eye.scale.set(.019,.078,.075)
   const gaze=group(socket,.015)
   ball(gaze,black,.004,-.005,0,.013,.0425,.0415)
   ball(gaze,light,.015,.012,-.014,.003,.0052,.0052,true)
   const slit=line(head,lip,[[pos[0]-.043,pos[1]-2.21,pos[2]-.041],[pos[0]-.036,pos[1]-2.217,pos[2]],[pos[0]-.043,pos[1]-2.21,pos[2]+.041]],.004,8,5)
   const liner=line(socket,lip,[[.008,.011,-s*.067],[.009,.056,-s*.043],[.01,.071,0],[.007,.052,s*.047],[.007,.038,s*.088]],.005,15,6)
   socket.userData.y=socket.position.y;eyes.push({socket,gaze,slit,s,liner})
 }
 const pts=Array.from({length:21},(_,i)=>{
    const a=(i-10)*.042,[x,y,z]=bodyPoint(10.97,a,.002)
    return [x-.069,y-2.21+.004*(a/.42)**2,z]
 })
 const mouth=line(head,lip,pts,.0042,32,7)
 const [mx,my]=bodyPoint(10.97,0,.003)
 const happy=group(head,mx-.069,my-2.214)
 ball(happy,lip,0,0,0,.018,.046,.111)
 ball(happy,tongue,.015,-.04,0,.024,.067,.068)
 line(happy,mat(0xce6267,.45),[[.039,-.025,0],[.04,-.047,0],[.036,-.069,0]],.0017,7,4)
 return (blink,look,elevation,joy,female,t,w)=>{
   const focus=1-(w?.ads||0),strain=Math.min(1,(w?.sprint||0)*.35+(w?.land||0)*.73+(w?.recoil||0)*.59)
   const squint=Math.min(.96,blink+.128*strain)
   const scan=focus*.135*Math.tanh(4*sin(1.42*t+.26*sin(3.33*t)))
   const aperture=smooth(.04,.39,joy)
   const smile=Math.max(aperture,.21*strain)
   mouth.scale.y=1-.08*aperture
   mouth.scale.z=1-.111*strain
   mouth.position.y=-.006*aperture
   happy.scale.z=.864+.136*smile
   for(const {socket,gaze,slit,s,liner} of eyes){
     liner.visible=female
     socket.scale.set(1-.45*blink,1-.997*squint,1-.052*blink)
     socket.position.y=socket.userData.y-.009*squint
     slit.visible=blink>.76
     gaze.position.z=limit(-(look+scan)*.019-s*.004,-.021,.021)
     gaze.position.y=limit(elevation*.014+.0017*cos(2.22*t)*focus,-.012,.014)
   }
   mouth.visible=smile<.36
   happy.visible=smile>.035
   happy.scale.y=Math.max(.047,smile*(.3+.7*joy))
 }
}
const helm=[.482,1.236,.282],stick=[.38,1.236,.424]
const controls={...gripTargets,chopper:[.5,1.426,.429],roadster:[.455,1.572,.231],rally:[.44,1.463,.215],
 formula:[.565,1.604,.225],vespa:[.497,1.414,.371],speedboat:helm,catamaran:helm,tug:helm,sub:helm,
 sail:helm,carrier:helm,liner:helm,destroyer:helm,jetski:[.434,1.245,.301],
 glider:stick,heli:stick,blimp:stick,plane:stick,starship:stick,rocket:stick,shuttle:stick,jet:stick,rover:[.42,1.382,.302]}
const feet={...footTargets,chopper:[.291,.636,.277],roadster:[.785,.673,.174],formula:[.91,.882,.16],vespa:[.193,.46,.166],rally:[.699,.692,.158],rover:[.43,.68,.24]}
// Column pitch and steering ratio match the respective exterior rigs.
const steering={roadster:[.449,.84],formula:[0,.666],rally:[.33,0]}
for(const id of ['buggy','muscle','pickup','van','semi','kart','vintage'])steering[id]=[.423,.85]
// Rounded, tapered rings track the actual two-link chain. The quadratic
// fillet over the joint keeps the inside of a flexed arm free of hard seams.
function sleeve(root,leg){
 const n=24,m=40,vertices=(m+1)*n
 const g=new T.BufferGeometry(),colors=[],uv=[],idx=[]
 const attr=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage)
 const a=new T.Color(butter),b=new T.Color(tip),c=new T.Color()
 const widths=[],cs=[],sn=[]
 for(let i=0;i<n;i++){cs.push(cos(tau*i/n));sn.push(sin(tau*i/n))}
 for(let j=0;j<=m;j++){
   const t=j/m
   const w=sculptRadius(leg,t)*(leg?1.087:1.048)*(1+.058*smooth(.04,.24,t)*(1-smooth(.24,.42,t)))
   widths.push(w*Math.sqrt(1-Math.max(0,1-t/.134)**2)*(leg?1:1-.15*smooth(.84,.985,t)))
   c.copy(a).lerp(b,smooth(leg?.804:.762,leg?.986:.941,t))
   for(let i=0;i<n;i++){
     colors.push(c.r,c.g,c.b);uv.push(i/n,t)
     if(j){const p=(j-1)*n+i,q=(j-1)*n+(i+1)%n;idx.push(p,q,p+n,p+n,q,q+n)}
   }
 }
 g.setAttribute('position',attr);g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
 const o=mesh(root,g,mat(0xffffff,.548,0,{vertexColors:true}))
 o.frustumCulled=false
 const A=V(),B=V(),C=V(),N=V(),U=V(),tangent=V(),p=V(),d=V(),first=V()
 const above=V(),below=V(),inside=V()
 let coverage=0
 function deform(from,hinge,to){
   first.copy(from).lerp(hinge,leg?-.21:-.27)
   above.subVectors(hinge,from).normalize();below.subVectors(to,hinge).normalize()
   const flex=.5*(1-above.dot(below))
   inside.subVectors(below,above).normalize()
   A.copy(first).lerp(hinge,.55);B.copy(hinge).lerp(to,.45)
   N.set(0,0,1)
   for(let j=0;j<=m;j++){
     const t=j/m
     if(t<.275){p.copy(first).lerp(hinge,t*2);tangent.subVectors(hinge,first)}
     else if(t>.725){p.copy(hinge).lerp(to,t*2-1);tangent.subVectors(to,hinge)}
     else{
       const v=(t-.275)/.45
       C.copy(A).lerp(hinge,v);d.copy(hinge).lerp(B,v)
       tangent.subVectors(d,C);p.copy(C).lerp(d,v)
     }
     tangent.normalize()
     if(Math.abs(N.dot(tangent))>.995)N.set(1,0,0)
     N.addScaledVector(tangent,-tangent.dot(N)).normalize()
     U.crossVectors(tangent,N)
     const jacket=!leg&&t<coverage
     const shorts=leg&&t<coverage
     // Compress the flexor side of a bent joint and keep volume across it.
     // The fabric gathers on the inside and stretches over the outer elbow.
     const across=inside.dot(N),along=inside.dot(U)
     const joint=flex*Math.exp(-(((t-.5)/.163)**2))
     const cuff=Math.exp(-(((t-coverage+.036)/.03)**2))
     const cloth=jacket||shorts
     const width=widths[j]*(cloth?1.106+.052*cuff:1)
     const fold=cloth?.018*sin(t*47+1.5*flex)+.014*cos(t*21):0
     for(let i=0;i<n;i++){
       const inner=cs[i]*across+sn[i]*along
       const compression=joint*(.083-.246*Math.max(0,inner)**2)
       const wrinkle=cloth?joint*.09*inner*sin(71*t+2*inner):0
       const radius=width*(1+compression+fold+wrinkle)
       const x=cs[i]*radius,z=sn[i]*radius
       attr.setXYZ(j*n+i,p.x+N.x*x+U.x*z,p.y+N.y*x+U.y*z,p.z+N.z*x+U.z*z)
     }
   }
   g.computeVertexNormals()
   if(!leg){
     // At the buried terminal ring, ease to the palm heel's radial normal
     // to remove the otherwise visible hard circle on a bent wrist.
     const normals=g.attributes.normal
     for(let i=(m-3)*n;i<vertices;i++){
       p.fromBufferAttribute(attr,i).sub(to)
       const weight=1-smooth(.053,.078,p.length())
       if(weight>0){
         d.fromBufferAttribute(normals,i).lerp(p.normalize(),weight).normalize()
         normals.setXYZ(i,d.x,d.y,d.z)
       }
     }
   }
   attr.needsUpdate=true
 }
 function dress(female,fit){
   const style=leg?fit.bottom:fit.top
   const [primary,edge,third,length]=materialCut(fit,female,leg)
   coverage=length
   const color=g.attributes.color,main=new T.Color(primary),border=new T.Color(edge),detail=new T.Color(third)
   for(let j=0;j<=m;j++){
     const t=j/m,base=a.clone().lerp(b,smooth(leg?.804:.762,leg?.986:.941,t))
     for(let i=0;i<n;i++){
       let c=base
       if(t<coverage){
         c=t>coverage-.055?border:main
         const side=i===0||i===2||i===12||i===14
         if(style==='classic')c=t>.848?detail:side?border:main
         if(style==='stripe'&&j%6<3)c=border
         if(style==='zip'&&side)c=border
         if(style==='palm'&&sin(i*3+j)*cos(i+j*3)>.42)c=border
         if(style==='cargo'&&j>8&&j<18&&(i%12<6))c=j===10?detail:border
         if(style==='sport'&&side)c=border
         if(style==='beach'&&cos(i*2+j*2.13)>.5)c=j%3?border:detail
       }
       const seam=coverage>0?Math.exp(-(((t-coverage)/.029)**2)):0
       const k=(1-.102*seam)*(c===base?1-.071*(1-smooth(.045,.273,t)):.962+.034*cos(j*2.4+sin(i*.77)))
       color.setXYZ(j*n+i,c.r*k,c.g*k,c.b*k)
     }
   }
   color.needsUpdate=true
 }
 return {deform,o,dress}
}
// Rider spine at rest relative to the vehicle's seat frame. The same
// profile drives the final boarding samples and the first riding sample.
function ridingPitch(id,effort,pedal,sprint){
 switch(id){
   case undefined:case null:case 'bike':return -.077-.106*pedal-.129*sprint
   case 'superbike':return -.197-.208*effort
   case 'jetski':return -.127-.134*effort
   case 'quad':return -.123-.082*effort
   case 'sidecar':case 'chopper':return .053-.114*effort
   case 'vespa':return -.039-.052*effort
   case 'formula':case 'kart':return .147
   case 'roadster':case 'muscle':return .066
   default:return 0
 }
}
function frogFoot(parent,s){
 const o=bone(parent,'Sole'+sideName(s),.041,-.079,0)
 mesh(o,sculptFoot(s),mat(0xffffff,.68,0,{vertexColors:true}))
 return o
}
// Two-link chains, solved in rider coordinates. The end effector is never
// positioned from the camera or copied after the draw, even for a parked bike.
function limb(root,parent,s,leg){
 const suffix=sideName(s),a=leg?.517:.409,b=leg?.481:.382
 const upper=bone(parent,(leg?'Thigh':'Humerus')+suffix),joint=bone(upper,(leg?'Knee':'Elbow')+suffix)
 const end=bone(joint,(leg?'Ankle':'Wrist')+suffix)
 const sleeveMesh=sleeve(root,leg),swing=leg?null:freeArm(s)
 const distal=leg?frogFoot(end,s):palm(end,s)
 const wrist=leg?null:wristPose(s,distal)
 const start=V(),contact=V(),target=V(),hinge=V(),seatHinge=V(),pole=V(),qa=new T.Quaternion(),qb=new T.Quaternion(),q=new T.Quaternion()
 const up=new T.Quaternion(),rot=new T.Euler(),P=new T.Matrix4(),v=V(),unit=V()
 function set(x,y,z,tilt=0,yaw=0,roll=0,gait=null,free=0){
   q.setFromEuler(rot.set(roll,yaw,tilt,'YXZ'))
   target.copy(contact.set(x,y,z))
   if(gait?.groundNormal){
     const n=gait.groundNormal
     const margin=leg?.162*(1-Math.max(0,n.y)):.115
     const lift=Math.max(0,gait.groundMin+margin-n.dot(contact))
     contact.addScaledVector(n,lift);target.copy(contact)
   }
   if(leg)target.sub(v.copy(distal.position).applyQuaternion(q))
   P.copy(root.matrixWorld).invert().multiply(parent.matrixWorld)
   P.decompose(start,up,unit)
   // Slide the shoulder root towards a reaching palm while keeping the
   // upper arm embedded in the chest. The hand remains on its IK target.
   const reach=leg?0:limit((target.x-.12)*.118,-.026,.067)
   const shrug=leg?0:smooth(1.49,2.32,target.y)
   upper.position.set(leg?0:reach-.021,leg?.012:.023+.057*shrug,s*(leg?.221:.333-.021*shrug))
   if(free){
     upper.position.x=mix(upper.position.x,-.029+.013*s*gait.shoulderBeat*gait.drive,free)
     upper.position.z=mix(upper.position.z,s*(.364+.4*gait.sleeveGap),free)
     upper.position.y=mix(upper.position.y,.012+.011*s*gait.drive*gait.lagBeat,free)
   }
   start.copy(upper.position).applyMatrix4(P)
   pole.set(leg?1:-.54,leg?.11:-.78,s*(leg?.296:1.13))
   if(gait){
     // A soft reach limit keeps the knees bent through compression and the
     // elbows unlocked when the long gun or a tucked jump extends the reach.
     let d=start.distanceTo(target)
     const length=leg?.73:.784
     if(gait.swim>.001){
       // At the catch the shoulder leads the hand. Limit the wrist at
       // anatomical reach rather than scaling the forearm to meet a spline.
       const maxReach=leg?.789:.788
       if(d>maxReach-.041){
         const next=d<maxReach+.041?d-(d-maxReach+.041)**2/.164:maxReach
         target.lerp(start,(d-next)*gait.swim/d);d=start.distanceTo(target)
         if(leg)contact.copy(target).add(v.copy(distal.position).applyQuaternion(q))
         else contact.copy(target)
       }
     }
     const across=leg||s>0?0:smooth(-.4,.11,z)*(1-gait.swim)
     if(leg)pole.set(1,.11,s*(.125+.43*gait.crouch+.2*Math.abs(gait.side)))
     else pole.set(-.79+1.65*across,-.81,s*(.71+.68*across))
     if(gait.swim>.001){
       const a=gait.water,h=gait.hands[s>0?1:0]
       // An elbow leads recovery above the surface. Knees follow the
       // anterior side of the body as the pelvis rotates into the dive.
       if(leg){
         const px=mix(.92,.17,a.drive),py=mix(-.17,-.99,a.drive)
         pole.lerp(v.set(px*a.cos-py*a.sin,py*a.cos+px*a.sin,s*(.42+.29*a.kick*(1-a.crawl))),gait.swim)
       }else pole.lerp(elbowPlane(a,h,s,v.subVectors(target,start).normalize()),gait.swim)
     }
     const slack=length*length-d*d
     const bend=Math.sqrt(.0035+.125*(slack+Math.hypot(slack,.045))+.027*across)
     solve(start,target,pole,Math.hypot(d*.517,bend),Math.hypot(d*.483,bend),hinge)
     if(gait.seated){
       pole.set(leg?1:-.54,leg?.11:-.78,s*(leg?.296:1.13))
       solve(start,target,pole,a,b,seatHinge)
       hinge.lerp(seatHinge,gait.seated)
     }
     if(free){
       swing(gait,start,hinge,target,q,free)
       contact.copy(target)
     }
     const hit=gait.impact
     if(hit?.hinges){
       const index=(leg?2:0)+(s>0?1:0)
       hinge.lerp(hit.hinges[index],hit.blend)
     }
     if(leg&&!gait.groundNormal&&!gait.swim)hinge.y=Math.max(solePlane+.121,hinge.y)
     if(gait.groundNormal){
       const n=gait.groundNormal
       hinge.addScaledVector(n,Math.max(0,gait.groundMin+.118-n.dot(hinge)))
     }
   }else solve(start,target,pole,a,b,hinge)
   if(wrist)wrist.align(start,hinge,target,q,gait)
   commit()
 }
 if(wrist)set.gesture=(kind,strength,swing,frame)=>{
   wrist.gesture(kind,strength,swing,frame,start,hinge,target,q)
   contact.copy(target)
   commit()
 }
 function commit(){
   // Keep the socket exactly on the control while the sleeve meets
   // the selected palm heel instead of tunneling through the fingers.
   const heel=leg?target:v.copy(distal.userData.wrist).applyQuaternion(q).add(target)
   sleeveMesh.deform(start,hinge,heel)
   const upperLen=start.distanceTo(hinge),lowerLen=hinge.distanceTo(target)
   align(qa,start,hinge);align(qb,hinge,target)
   upper.quaternion.copy(up).invert().multiply(qa)
   joint.position.set(0,-upperLen,0)
   joint.quaternion.copy(qa).invert().multiply(qb)
   end.position.set(0,-lowerLen,0)
   end.quaternion.copy(qb).invert().multiply(q)
 }
 set.target=contact;set.pad=end;set.hand=distal;set.web=sleeveMesh.o;set.sole=distal;set.joints=[upper,joint,end]
 set.dress=sleeveMesh.dress
 return set
}
export function createFrog(parent,options={}){
 const root=group()
 root.name='WATA6 · 奶蛙'
 const pelvis=bone(root,'Pelvis',-.121,1.115)
 const back=bone(pelvis,'Spine',.032,.275)
 const chest=bone(back,'Thorax',.026,.32)
 const neck=bone(chest,'Cervical.01',.062,.242)
 const head=bone(neck,'Head',.070,.258)
 root.updateMatrixWorld(true)
 const palette=new T.Skeleton([pelvis,back,chest,neck,head])
 let female=options===true||!!options?.female
 const bodies=[],express=expression(head)
 let body=bodies[+female]=milkBody(root,palette,female)
 const change=frogStyle(root,head,bodyPoint,palette,bindBody,()=>female)
 const react=dynamics(),locomotion=createGait(),tool=group(root),equip=equipment(tool)
 tool.name='Hand equipment'
 const arms=sides.map(s=>limb(root,chest,s,false))
 const legs=sides.map(s=>limb(root,pelvis,s,true))
 const appendages=[...arms,...legs]
 for(const part of appendages)part.dress(female,change.current())
 const bones={}
 root.traverse(o=>{if(o.isBone)bones[o.name]=o})
 const rig={pelvis,chest,back,base:neck,mid:neck,atlas:head,bones,palette,wings:arms,arms,legs,motion:{}}
 const hand=V(),point=V(),seatGrip=V(),handOrigin=V(),barFrame=new T.Matrix4(),headSpace=new T.Matrix4(),handle=new T.Quaternion(),wheelEuler=new T.Euler()
 const swimRotation=new T.Quaternion(),lateral=V(0,0,1)
 const tumblePivot=V(0,solePlane+1/walkScale,0),normal=V(),inverse=new T.Quaternion()
 parent.add(root)
 function update(t=0,p=0,open=0,look=0,joy=0,speed=4.8,tap=-1,weather={},acting={}){
   const {seat,id,watch=0,hello=-1,lean=0,yaw=0,cam=[0,2,-3],cursorX=0,cursorY=0,beat=0}=acting
   const walk=acting.course?.world?.foot?acting.course.world:null
   const fall=walk?.bodyImpact
   const gait=rig.gait=locomotion(walk,t,p)
   const motion=react(t,acting)
   change(id,!!walk)
   const shirt=change.current().top
   const clothGap=shirt==='hood'?.076:shirt==='bare'?0:shirt==='classic'||shirt==='palm'?.01:.038
   root.quaternion.identity()
   if(gait){gait.groundNormal=null;gait.impact=fall;gait.sleeveGap=.68*clothGap}
   if(fall){
     root.scale.setScalar(walkScale)
     root.quaternion.copy(fall.tilt)
     root.position.set(walkOrigin*(1-fall.blend),fall.centerY,0)
       .addScaledVector(point.copy(tumblePivot).applyQuaternion(root.quaternion),-walkScale)
     // The round torso and sleeves are wider than the impact capsule at
     // the shoulders. Account for the extra width when rolling on one side.
     normal.set(0,1,0).applyQuaternion(inverse.copy(fall.tilt).invert())
     const onGround=1-smooth(.035,.2,walk.y-walk.floor)
     root.position.y+=.071*(1-normal.y*normal.y)*onGround*fall.blend
     gait.groundNormal=normal
     gait.groundMin=(walk.floor-walk.y-root.position.y)/walkScale
   }else if(walk){root.position.set(walkOrigin,-solePlane*walkScale,0);root.scale.setScalar(walkScale)}
   else if(seat){root.position.set(seat[0],seat[1]-seat[3],seat[2]);root.scale.setScalar(seat[3])}
   else {root.position.set(0,0,0);root.scale.setScalar(1)}
   // Translate the rig across the sill only. Rapier retains the street
   // capsule at the door until the animation commits the seat handoff.
   const boarding=walk?.boarding
   const mount=boarding?.car?.source?.parkedId||(boarding?.car?'muscle':id)
   const seated=boarding&&gait.board&&boarding.centerX!=null&&!fall?smooth(.606,.974,gait.board):0
   if(gait)gait.seated=seated
   const saddleReach=!!(boarding?.saddle&&gait.board&&boarding.centerX!=null&&!fall)
   let barX=0,barY=0,barZ=0,barScale=1,barYaw=0
   if(boarding&&gait.board&&boarding.centerX!=null&&!fall){
     const {heading,centerX,centerZ,saddle,car}=boarding
     const k=smooth(saddle?.25:.33,.95,gait.board),lift=sin(PI*k)
     const [sx,sy,sz,scale]=(car?car.source.streetCar:walk.park?.streetCar)?[.045,.47,-.33,.69]:boarding.seat||seat||[0,.56,0,.8]
     const x=centerX+cos(heading)*sx-sin(heading)*sz-walk.x
     const z=centerZ+sin(heading)*sx+cos(heading)*sz-walk.z
     const size=mix(walkScale,scale,k)
     root.scale.setScalar(size)
     root.position.set(mix(walkOrigin,x*cos(walk.a)+z*sin(walk.a)-size*gait.hipX,k),
       mix(-solePlane*walkScale,sy+(boarding.water?walk.park.y-walk.y:0)-gait.hipY*size,k)
         +lift*(boarding.water?.45:saddle?.13:-.093),
       (z*cos(walk.a)-x*sin(walk.a)-size*gait.hipZ)*k)
     // Move from a pelvis-relative transfer to the exact seated frame.
     // Keep this reversible so the first dismount frame is continuous.
     root.position.x=mix(root.position.x,x*cos(walk.a)+z*sin(walk.a),seated)
     root.position.y=mix(root.position.y,sy-size+(boarding.water?walk.park.y-walk.y:0),seated)
     root.position.z=mix(root.position.z,z*cos(walk.a)-x*sin(walk.a),seated)
     gait.hipX=mix(gait.hipX,-.121,seated)
     gait.hipY=mix(gait.hipY,1.115,seated)
     gait.hipZ*=1-seated;gait.hipYaw*=1-seated;gait.hipRoll*=1-seated
     gait.bank*=1-seated;gait.twist*=1-seated;gait.gaze*=1-seated
     gait.bend=mix(gait.bend-(saddle?.23:.31)*lift,ridingPitch(mount,0,0,0),seated)
     // Step over a high saddle with the outside foot. On a step-through
     // scooter send the leading foot through the front opening instead.
     if(saddle){
       // Convert both actual handlebar sockets, including the vertical
       // seat offset, to the moving model. The nearer hand takes weight
       // before the other leg leaves the street.
       barX=(x*cos(walk.a)+z*sin(walk.a)-root.position.x)/size
       barZ=(z*cos(walk.a)-x*sin(walk.a)-root.position.z)/size
       barY=(sy-scale-root.position.y)/size
       barScale=scale/size;barYaw=heading-walk.a
       const foot=gait.feet[boarding.side<0?0:1],stepThrough=mount==='vespa'
       const arc=sin(PI*smooth(.248,.79,gait.board))
       foot.x+=arc*(stepThrough?.197:-.537)
       foot.y+=arc*(stepThrough?.12:.532)
       foot.z+=arc*boarding.side*.127
       foot.pitch-=arc*.446
       gait.bank+=arc*boarding.side*.106
     }
   }
   rig.motion=motion
   motion.swayOffset=gait?.swayOffset
   const armed=walk&&!fall&&!walk.boarding&&!walk.swimming&&!walk.holstered&&Number.isInteger(walk.weapon)&&walk.weapon>=0&&walk.weapon<=2
   equip(armed?walk:null,motion)
   const salute=windowAt(.012,.38,1.11,1.56,hello)
   tool.visible=!!armed&&salute<.028
   const cycle=!id||id==='bike',region=acting.course?.region
   const saddle=cycle||id==='chopper'||id==='superbike'||id==='vespa'||id==='sidecar'||id==='quad'||id==='jetski'
   const effort=smooth(.18,cycle?5:12,Math.abs(speed))
   const drive=acting.course
   const pedal=cycle?effort*(1-open)*(id==='bike'&&drive?.world?drive.strokeForce??1:1):0
   const sprint=id==='bike'&&drive?.world&&!walk?pedal*(drive.boost||0):0
   const power=pedal*sin(p-.44)
   const bob=.016*sin(2*p-.39)*pedal+.007*sin(t*2.67)+.014*open+sprint*(.049+.013*sin(2*p))
   const bend=gait?gait.bend:ridingPitch(id,effort,pedal,sprint)
   const shoulderCheck=gait?0:clamp((acting.course?.reverseView||0)/PI)
   if(gait){
     const {hipX,hipY,hipZ,hipRoll,hipYaw,breath,twist,bank}=gait
     pelvis.position.set(hipX,hipY,hipZ)
     // Carry the hip mass in the water. Only the small extension of the
     // spine belongs in the two vertebrae, never the whole dive angle.
     if(gait.swim>.001){
       const a=gait.water
       pelvis.rotation.set(hipRoll,hipYaw,a.tilt*gait.swim,'XYZ')
       pelvis.quaternion.premultiply(swimRotation.setFromAxisAngle(lateral,a.pitch*gait.swim))
     }else pelvis.rotation.set(hipRoll,hipYaw,0,'YXZ')
     back.position.y=.275+.005*breath
     chest.position.y=.32+.007*breath
     // As the body becomes horizontal the spine's local Y axis becomes
     // the longitudinal roll axis. Drive shoulder roll along that axis.
     const prone=gait.swim>.001?gait.water.drive*gait.swim:0
     const axial=mix(twist-hipYaw,bank-hipRoll,prone)
     back.rotation.set(mix(.47*bank-.56*hipRoll,.5*(hipYaw-twist),prone),.5*axial,.61*bend)
     chest.rotation.set(mix(.53*bank-.44*hipRoll,.5*(hipYaw-twist),prone),.5*axial,.39*bend)
   }else{
     // The saddle moves weight to the power stroke. The shoulder girdle
     // counters that roll so the wrists stay on the bars. A seated driver
     // is restrained at the hip and braces against braking and heave.
     const hipRoll=-.047*power+(saddle?.19:.039)*motion.roll
     const hipYaw=-.056*pedal*cos(p)-.055*shoulderCheck
     const bank=motion.roll+(saddle?.52:-.13)*lean+.043*power
     const twist=motion.yaw+.077*pedal*cos(p-.24)-.193*shoulderCheck
     const tuck=(id==='superbike'?.047*effort:cycle?.017*pedal+.034*sprint:0)
     const braceBack=saddle?.031*motion.brake:0
     const brace=limit(-.45*motion.pitch+.22*motion.sink,0,.063)
     const heave=region==='reef'?motion.crest:region==='alps'||region==='orbit'?-motion.flightFlex:0
     const pitch=bend+motion.pitch-.35*heave
     pelvis.position.set(-.121+.38*motion.lag+tuck-braceBack,1.115+.38*bob-.46*motion.sink-.3*tuck,
       .027*power+(saddle?.5:.13)*motion.sway+(saddle?.044*lean:0))
     pelvis.rotation.set(hipRoll,hipYaw,0,'YXZ')
     back.position.y=.275+.27*bob-.22*motion.sink-.23*brace
     chest.position.y=.32+.3*bob-.27*motion.sink-.17*brace-.082*heave
     back.rotation.set(.38*(bank-hipRoll),.38*(twist-hipYaw),.53*pitch)
     chest.rotation.set(.62*(bank-hipRoll),.62*(twist-hipYaw),.47*pitch)
   }
   const glance=Math.max(salute,watch)
   const turn=look+.032*sin(1.81*t)+yaw*.32+glance*(-(1-salute*.75)*.56*Math.tanh(cam[2])+.24*cursorX)
     -(gait?.twist||0)*.76+(gait?.gaze||0)
     +(gait?0:1.96*motion.yaw*effort-.541*shoulderCheck-.039*pedal*cos(p-.24))
   const pitch=-.049+.029*sin(2.1*t)+motion.nod-(gait?.76:.48)*bend+.092*joy-.41*(acting.pitch||0)
     -(gait?.4+.38*gait.aim:0)*(walk?.aim||0)-.072*(walk?.loading||0)
   const bank=gait?-.69*gait.bank:-.5*lean-.52*motion.roll-.027*power
   const wet=gait?.swim||0
   const lift=wet>.001?mix(pitch,gait.water.nod+.021*sin(gait.water.phi-.28),wet):pitch
   const headBank=bank*(1-(wet>.001?wet*gait.water.drive:0))
   neck.rotation.set(headBank*.44,limit(turn*.44,-.322,.322),lift*.47,'YXZ')
   head.rotation.set(headBank*.56+.25*motion.sway,limit(turn*.56,-.438,.438),lift*.53,'YXZ')
   if(fall){
     const inertia=fall.spin*fall.blend
     neck.rotation.x+=.095*inertia*fall.side
     neck.rotation.z-=.137*fall.blend
     head.rotation.y+=.183*fall.side*inertia
   }
   const blinkTime=(t+.694)%11.2
   let blink=0
   for(const at of [2.41,6.55,6.92,10.49])blink=Math.max(blink,windowAt(at,at+.065,at+.1,at+.194,blinkTime))
   express(blink,turn+.71*cursorX*glance,cursorY*glance,clamp(joy*.77+salute),female,t,walk)
   body.material.roughness=.61-.239*Math.max(weather?.wet||0,walk?.soaked||0)
   head.updateWorldMatrix(true,false)
   if(saddleReach)barFrame.copy(root.matrixWorld).invert().multiply(chest.matrixWorld)
   if(salute>0)headSpace.copy(root.matrixWorld).invert().multiply(head.matrixWorld)
   else if(gait?.rest>.001)headSpace.copy(root.matrixWorld).invert().multiply(back.matrixWorld).multiply(palette.boneInverses[1])
   for(let i=0;i<2;i++){
     const s=sides[i],arm=arms[i],leg=legs[i]
     const [x,y,z]=controls[mount]||[.39,1.23,.305]
     const wheel=steering[mount],slope=wheel?.[0]||0
     const angle=wheel?-wheel[1]*motion.steer:0,rise=-s*z*sin(angle)
     hand.set(x+rise*sin(slope),y+rise*cos(slope),s*z*cos(angle))
     if(cycle)hand.sub(bearing).applyAxisAngle(forkAxis,forkAngle(motion.steer)).add(bearing)
     if(seated||saddleReach)seatGrip.copy(hand)
     let tilt=0,pan=0,twist=0,free=0,gripClosed=false
     const support=s<0&&motion.support?clamp(gait.support/.965):0
     const resting=walk&&(!armed||s<0&&support<.57)
     if(gait){
       const {breath,drive,stride,forward,side,turn,run,hipY,hipZ,crouch,tuck,rise}=gait
       free=(s>0?(motion.hand?0:1):1-support)*
         (1-salute)*(1-gait.swim)*(1-(fall?.blend||0))
       const wave=s*(gait.armDrive*(forward+.3*Math.abs(side))+.102*turn+.41*rise)
       // Give each elbow its own recovery arc. Arms cross slightly in
       // front of the chest at speed, but never travel through the hips.
       const flex=run*(.88+.6*wave)+.31*gait.armLift
       hand.set(.16+.337*wave+.038*drive+.15*crouch+.033*breath+.079*tuck+.071*flex+.13*s*gait.twist,
         hipY+.034+.115*drive+.125*flex+.105*wave+.091*wave*wave+.233*tuck+.12*crouch+.009*breath,
         hipZ+s*((female?.466:.494)+clothGap+.066*drive+.065*crouch+.197*tuck-.073*flex)+.084*stride*side)
       tilt=-.26+.335*wave+.184*flex
       pan=.093*s+.24*turn
       twist=-s*(1.11-.35*run+.1*wave)
       if(s>0&&motion.hand){
         hand.fromArray(motion.hand)
         ;[twist,pan,tilt]=motion.handRotation
       }else if(support>0){
         // freeArm already blends from the moving wrist to this socket.
         // A second blend here squeezed the lift into a few frames and
         // folded the wrist as the fingers closed around the grip.
         hand.fromArray(motion.support)
         hand.x+=.564*(1-support)
         ;[twist,pan,tilt]=motion.supportRotation
       }
       if(gait.rest>.001&&resting&&!armed&&!salute){
         // Follow a point on the actual sculpt. The palms first move
         // outside the jacket, then settle on the belly as it breathes.
         const rest=smooth(s<0?0:.12,s<0?.86:1,gait.rest)
         const gap=female?(shirt==='hood'?.031:clothGap*.32):shirt==='palm'?.026:shirt==='classic'?0:clothGap
         point.fromArray(bodyPoint(female?3.87:4,s*.537,.05+gap,female)).applyMatrix4(headSpace)
         free*=1-rest
         // freeArm already blends toward the relaxed FK chain. Applying
         // a second ease here would double the initial release velocity.
         hand.copy(point)
         hand.x+=.143*(1-rest)
         hand.z+=s*.284*(1-rest)
         tilt=.117
         pan=-s*.38
         twist=-s*.091
       }
       if(gait.pickup&&s<0&&support<.01){
         free*=1-gait.pickup
         hand.lerp(point.set(.568,.486,-.321),gait.pickup)
         tilt=mix(tilt,-1,gait.pickup)
       }
       if(gait.swim>.001&&!armed){
         const target=gait.hands[i],water=gait.swim
         hand.lerp(point.set(target.x,target.y,target.z),water)
         tilt=mix(tilt,target.tilt,water)
         pan=mix(pan,target.yaw,water)
         twist=mix(twist,target.roll,water)
       }
       if(gait.board){
         const progress=gait.board,door=walk.boarding.side<0?-1:1
         const brace=s===door
         const grip=saddleReach?smooth(brace?.286:.018,brace?.702:.294,progress):smooth(brace?.03:.33,brace?.35:.75,progress)
         const tug=smooth(.36,.6,progress)*(1-smooth(.72,1,progress))
         const target=walk.boarding.saddle?point.set(.50,1.35,s*.409):brace?point.set(.38-.296*tug,1.33+.094*tug,s*(.818-.13*tug)):
           point.set(.513,1.48,s*.235)
         if(saddleReach){
           const ca=cos(barYaw),sa=sin(barYaw)
           target.set(barX+barScale*(seatGrip.x*ca-seatGrip.z*sa),barY+barScale*seatGrip.y,
             barZ+barScale*(seatGrip.x*sa+seatGrip.z*ca))
           const origin=handOrigin.set(.009,.022,s*.333).applyMatrix4(barFrame)
           const distance=origin.distanceTo(target)
           if(distance>.797)target.lerp(origin,1-.797/distance)
           gripClosed=grip>.91&&distance<.802
         }
         free*=1-grip
         hand.lerp(target,grip)
         tilt=mix(tilt,saddleReach?0:-.22,grip)
         pan=mix(pan,saddleReach?-barYaw:-s*.84,grip)
         twist=mix(twist,saddleReach?0:-s*.39,grip)
         // The live driver bones define the grip. Transform them into
         // model space before the existing two-link elbow solve.
         const b=walk.boarding
         if(b.pulling&&b.grip){
           const k=smooth(brace?.096:.161,brace?.238:.298,b.progress)*
             (1-smooth(brace?.498:.473,brace?.611:.567,b.progress))
           if(k>0){
             const palm=b.grip.hands[brace?0:1]
             const dx=palm.x-walk.x,dz=palm.z-walk.z,c=cos(walk.a),v=sin(walk.a)
             point.set((dx*c+dz*v-root.position.x)/root.scale.x,(palm.y-walk.y-root.position.y)/root.scale.y,
               (dz*c-dx*v-root.position.z)/root.scale.z)
             const ox=point.x-gait.hipX-.13,oy=point.y-gait.hipY-.41,oz=point.z-gait.hipZ-s*.33
             const excess=1-.928/Math.max(.928,Math.hypot(ox,oy,oz))
             point.x-=ox*excess;point.y-=oy*excess;point.z-=oz*excess
             hand.lerp(point,k)
             free*=1-k;tilt=mix(tilt,.32,k);pan=mix(pan,-s*.31,k);twist=mix(twist,s*.21,k)
           }
         }
       }
       if(fall){
         hand.lerp(fall.ends[i],fall.blend)
         twist=mix(twist,-s*.58,fall.blend)
         tilt=mix(tilt,-.38+.24*fall.spin,fall.blend)
       }
     }else{
       if(open>0)hand.lerp(point.set(.043,1.805+.31*beat,s*1.079),open)
       if(s>0)hand.y+=.025*windowAt(-.094,.069,.12,.224,tap)
     }
     if(salute>0){
       hand.lerp(point.set(.26,.007,s*.421).applyMatrix4(headSpace),salute)
       pan=pan*(1-salute)+turn*salute;tilt*=1-salute;twist*=1-salute
     }
     if(seated){
       hand.lerp(seatGrip,seated)
       pan*=1-seated;tilt*=1-seated;twist*=1-seated;free*=1-seated
     }
     const grasp=walk?.swimming?'swim':salute>=.52?'sign':resting&&seated<.58&&!gripClosed?'rest':!armed?(!mount||mount==='bike'?'bicycle':'bars'):
       s>0?(walk.weapon===0?'bat':'trigger'):(walk.weapon===2?'pump':'support')
     handle.identity()
     if(grasp==='bicycle')handle.setFromAxisAngle(forkAxis,forkAngle(motion.steer))
     if(grasp==='bars'&&wheel){
       // Column tilt is applied after the rim turns around its own axle.
       const u=(1-open)*(1-salute)
       handle.setFromEuler(wheelEuler.set((s*PI*.5+angle)*u,0,-slope*u,'ZXY'))
     }
     const grip=grasp==='rest'?.075+.047*gait.drive+.023*Math.abs(gait.armDrive)+.32*gait.drive*gait.run:grasp==='swim'?gait.hands?.[i].cup??.12:
       grasp==='bars'||grasp==='bicycle'?.36+.55*Math.abs(motion.steer):.5+.46*(walk?.recoil||0)
     arm.hand.userData.pose(grasp,Math.max(walk?.pull||0,walk?.recoil||0),handle,grip)
     arm(hand.x,hand.y,hand.z,tilt,pan,twist,gait,free)
     if(gait){
       const foot=gait.feet[i]
       if(seated){
         const [fx,fy,fz]=feet[mount]||[.31,.67,.219],bike=mount==='bike'
         foot.x=mix(foot.x,bike?-.07+s*.189*cos(p):fx,seated)
         foot.y=mix(foot.y,bike?.323-s*.189*sin(p):fy,seated)
         foot.z=mix(foot.z,bike?s*.181:fz*s,seated)
         foot.pitch=mix(foot.pitch,bike?.061*sin(p)*s:-.05,seated)
         foot.yaw=mix(foot.yaw,bike?0:-s*.078,seated)
         foot.roll*=1-seated
       }
       leg(foot.x,foot.y,foot.z,foot.pitch,foot.yaw,foot.roll||0,gait)
     }else if(id&&id!=='bike'){
       const [x,y,z]=feet[id]||[.31,.67,.219]
       leg(x,y,z*s,-.05,-s*.078)
     }else leg(-.07+s*.189*cos(p),.323-s*.189*sin(p),s*.181,.061*sin(p)*s)
   }
 }
 // Overlay a single-arm greeting after the base locomotion and head nod.
 // Photo mode's two-handed V remains a separate animation.
 update.gesture=(kind,strength,swing=0,side=1)=>{
   if(!(strength>0))return
   head.updateWorldMatrix(true,false)
   headSpace.copy(root.matrixWorld).invert().multiply(head.matrixWorld)
   arms[side>0?1:0].gesture(kind,clamp(strength),limit(swing,-1,1),headSpace)
 }
 update.head=head;update.root=root;update.rig=rig
 update.setFemale=value=>{
   if(female===!!value)return
   female=!!value
   body.visible=false
   body=bodies[+female]??=milkBody(root,palette,female)
   body.visible=true
   for(const part of appendages)part.dress(female,change.current())
   change.refresh()
 }
 Object.defineProperty(update,'female',{get:()=>female})
 update.getOutfit=change.get
 update.setOutfit=(patch,role=female)=>{
   const result=change.set(patch,role)
   if(!!role===female)for(const part of appendages)part.dress(female,result)
   return result
 }
 update.prepareOutfit=change.prepare;update.peekOutfit=change.peek;update.limitWardrobe=change.limit
 update.wardrobeStats=change.stats;update.setVisible=visible=>{root.visible=!!visible}
 return update
}
