import * as T from 'three'
import {handSurface} from './handSurface.js'
import {bindFingers,fingerRig} from './fingerRig.js'
import {V,clamp,mix,smooth,sin,cos,tau,PI} from './model.js'

// +X runs across the grip, +Y along the back of the fingers and +Z
// towards the elbow. Mirror a single right-hand sculpt for the other arm.
const skin=0x694323
const grips=new Map()
const cols=18,wristZ=.059,wide=.045,deep=.036
function sculpt(r,palm){
 const key=r+palm
 if(grips.has(key))return grips.get(key)
 const spread=.036,roll=.016+r,wristY=r+.013
 const digits=[]
 for(let i=-1;i<=1;i++){
   const x=i*spread,d=i===1?.0146:.0159
   const length=i===1?-.28:i===0?.102:0
   const path=[[x*.72,wristY,.063,d*1.37],[x*.91,roll-.004,.031,d*1.24]]
   // The index lies nearest the thumb. The outer toe is a little shorter,
   // and each finger tapers before widening at the terminal pad.
   for(let j=0;j<=6;j++){
     const t=j/6,a=t*(2.45+length)
     path.push([x*(1+.05*sin(t*PI))-.002*t,(r+d-.001)*cos(a),
       -(r+d-.001)*sin(a),d*(1-.12*sin(t*PI)+.08*t*t)])
   }
   digits.push(path)
 }
 if(palm==='bar')digits.push([[-.011,.012,.062,.029],[-.037,-.004,.054,.024],
   [-.052,-r*.68,.041,.0214],[-.054,-r-.013,.018,.018],
   [-.042,-r-.017,-.009,.017],[-.022,-r-.015,-.021,.019]])
 else if(palm==='wheel')digits.push([[-.014,.015,.051,.031],
   [-.035,.003,.049,.025],[-.053,-.013,r+.018,.020],[-.068,-.019,r+.011,.0185],
   [-.082,-.018,r+.003,.017],[-.092,-.013,r+.001,.0185]])
 else digits.push([[-.014,.015,.051,.031],[-.035,.003,.051,.025],
   [-.05,-.011,.05,.02],[-.055,-.026,.047,.018],[-.061,-.037,.045,.0185]])
 digits.push([[0,wristY,.057,.033],[0,wristY,.092,.033]])
 const g=handSurface({
   pads:[[0,wristY,wristZ,.049,.038,.029],
     [.001,wristY-.003,.042,.055,.026,.042,.018,0,.15],
     [-.023,.01,.049,.03,.031,.03]],
   // Choose grid sizes that keep the interdigital folds open and the
   // wrist loop manifold for each of these authored grips.
   digits,blend:.011,resolution:palm==='wheel'?47:49
 })
 const {position:p,normal:n}=g.attributes
 // Trim the proximal end and weld it to the same elliptic ring as the
 // moving wrist. Both ends have coincident vertices and tangent normals.
 const link=new Uint16Array(p.count),faces=[],points=[],normals=[],rgb=[],uv=[]
 const radial=V(),v=V(),pigment=new T.Color(skin)
 function vertex(x,y,z,tone){
   points.push(x,y,z);normals.push(v.x,v.y,v.z)
   rgb.push(pigment.r*tone,pigment.g*tone,pigment.b*tone)
   uv.push(x+.5,y+.5)
 }
 for(let j=0;j<cols;j++){
   const a=tau*j/cols
   v.set(cos(a)/wide,sin(a)/deep,0).normalize()
   vertex(wide*cos(a),wristY+deep*sin(a),wristZ,1)
 }
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const u=smooth(.044,.084,z),w=x/wide,h=(y-wristY)/deep
   if(z>=.089){
     link[i]=(Math.round(cols*Math.atan2(h,w)/tau)+cols)%cols
     continue
   }
   link[i]=points.length/3
   const f=1/(Math.hypot(w,h)||1)
   radial.set(w/wide,h/deep,0).normalize()
   v.fromBufferAttribute(n,i).lerp(radial,u).normalize()
   // Gentle contact occlusion inside the curl, fading into the wrist.
   const a=smooth(r-.001,r+.027,Math.hypot(y,z))
   const tone=1+(1-u)*(.105*smooth(-.02,.045,y)-.32*(1-a))
   vertex(mix(x,x*f,u),mix(y,wristY+(y-wristY)*f,u),z-Math.max(0,z-.037)*.632,tone)
 }
 for(let i=0;i<g.index.count;i+=3){
   const a=link[g.index.array[i]],b=link[g.index.array[i+1]],c=link[g.index.array[i+2]]
   if(a!==b&&b!==c&&a!==c&&(a>=cols||b>=cols||c>=cols))faces.push(a,b,c)
 }
 g.setIndex(faces)
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 bindFingers(g,digits,'drive',(v,i)=>i<cols||v.z>.04)
 // The cabin rack owns GPU lifetime. A released morph geometry cannot
 // be put back in a WebGPU binding with its old morph texture.
 function release(){
   g.removeEventListener('dispose',release)
   if(grips.get(key)===g)grips.delete(key)
 }
 g.addEventListener('dispose',release)
 grips.set(key,g)
 return g
}

export function grip(k,parent,side,anchor,style='rim',angle=0){
 const name=side<0?'Left':'Right'
 const hand=k.joint(name+' grasp',anchor,parent.node).node
 const bar=['bar','paddle','throttle','cord'].includes(style)
 const radius=style==='bar'||style==='throttle'?.035:
   style==='stick'||style==='yoke'?.03:style==='wood'?.017:bar?.024:.023
 const grip=new T.Mesh(sculpt(radius,bar?'bar':style==='yoke'||style==='stick'?'stick':'wheel'),k.materials.rubber)
 const fingers=fingerRig(side)
 grip.scale.x=side
 hand.add(grip)
 // A cylinder can rotate under the fingers along the grip axis. Keep
 // the rim tangent and the grip centre exact even at full steering lock.
 const wristY=radius+.013
 const bind=new T.Quaternion().setFromEuler(new T.Euler(0,angle,bar?0:-side*(style==='rim'||style==='wood'?1.42:1.55),'YZX'))
 const across=V(1,0,0),toElbow=V(),neutral=V(),inverse=new T.Quaternion()
 hand.userData.socket=[0,wristY,wristZ]
 const shoulder=V(side*.247,-.201,.459),elbow=V(),wrist=V(),mid=V()
 const axis=V(),normal=V(),binormal=V(),center=V(),A=V(),B=V(),C=V(),D=V()
 const p=V(),q=V(),s=V(),t=V(),z=V(),orientation=new T.Quaternion()
 const rows=36,geo=new T.BufferGeometry(),indices=[],colors=[],uv=[],directions=[]
 const position=new T.BufferAttribute(new Float32Array((rows+1)*cols*3),3).setUsage(T.DynamicDrawUsage)
 const pigment=new T.Color(0xffc64d).convertLinearToSRGB(),dark=new T.Color(skin).convertLinearToSRGB()
 for(let j=0;j<cols;j++)directions.push([cos(tau*j/cols),sin(tau*j/cols)])
 const radii=[]
 for(let i=0;i<=rows;i++){
   const v=i/rows
   const size=.081+.011*sin(PI*v*2)-.008*smooth(.35,.53,v)+.008*smooth(.53,.68,v)
   const w=smooth(.58,.952,v)
   radii.push([mix(size,wide,w),mix(size,deep,w)])
   const tint=pigment.clone().lerp(dark,smooth(.778,.982,v)).convertSRGBToLinear()
   for(let j=0;j<cols;j++){
     uv.push(j/cols,v);colors.push(tint.r,tint.g,tint.b)
     if(i){const a=i*cols+j,b=i*cols+(j+1)%cols;indices.push(a-cols,b-cols,a,a,b-cols,b)}
   }
 }
 geo.setIndex(indices);geo.setAttribute('position',position)
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const arm=new T.Mesh(geo,k.materials.rubber)
 k.joint(name+' forearm').node.add(arm)
 // Solve the forearm before bending the sleeve. Rotating a fixed palm
 // with a throttle used to force the last few centimetres into a hook.
 function deform(d={}){
   const force=Math.max(Math.abs(d.steer||0),d.brake||0,side>0?d.power||0:0,d.d?.physics?.impact||0)
   fingers(grip,.31+.69*clamp(force))
   center.copy(hand.position).applyQuaternion(parent.node.quaternion).add(parent.node.position)
   elbow.set(side*(.401+.085*Math.abs(center.x)),Math.min(-.398,center.y*.34-.354),.086)
   if(k.id==='kayak')elbow.set(side*.189,-.227,.066)
   orientation.multiplyQuaternions(parent.node.quaternion,bind)
   toElbow.subVectors(elbow,center).applyQuaternion(inverse.copy(orientation).invert())
   const roll=Math.atan2(wristY-toElbow.y,Math.max(.08,toElbow.z))
   hand.quaternion.setFromAxisAngle(across,roll).premultiply(bind)
   orientation.multiplyQuaternions(parent.node.quaternion,hand.quaternion)
   wrist.set(0,wristY,wristZ).applyQuaternion(orientation).add(center)
   // Allow a little radial deviation. Move the elbow with the controller
   // for the rest, preserving reach instead of folding the wrist sideways.
   neutral.set(0,0,1).applyQuaternion(orientation)
   toElbow.subVectors(elbow,wrist)
   const length=toElbow.length(),bend=neutral.angleTo(toElbow.normalize())
   const amount=bend>1e-6?.166*Math.tanh(bend/.166)/bend:1
   elbow.copy(wrist).addScaledVector(neutral.lerp(toElbow,amount).normalize(),length)
   A.copy(shoulder).lerp(elbow,.59)
   B.copy(wrist).lerp(elbow,.59)
   C.copy(B).lerp(wrist,.38)
   D.set(0,0,length*.197).applyQuaternion(orientation).add(wrist)
   normal.set(1,0,0).applyQuaternion(orientation)
   for(let i=rows;i>=0;i--){
     const v=i/rows
     if(v<.295){center.copy(shoulder).lerp(elbow,2*v);axis.subVectors(elbow,shoulder)}
     else if(v>.705){
       const u=(v-.705)/.295
       p.copy(B).lerp(C,u);q.copy(C).lerp(D,u);s.copy(D).lerp(wrist,u)
       t.copy(p).lerp(q,u);z.copy(q).lerp(s,u)
       center.copy(t).lerp(z,u);axis.subVectors(z,t)
     }else{
       const u=(v-.295)/.41
       p.copy(A).lerp(elbow,u);q.copy(elbow).lerp(B,u)
       center.copy(p).lerp(q,u);axis.subVectors(q,p)
     }
     axis.normalize()
     normal.addScaledVector(axis,-normal.dot(axis)).normalize()
     binormal.crossVectors(axis,normal)
     const [rx,ry]=radii[i]
     for(let j=0;j<cols;j++){
       const [x,y]=directions[j]
       mid.copy(center).addScaledVector(normal,x*rx).addScaledVector(binormal,y*ry)
       position.setXYZ(i*cols+j,mid.x,mid.y,mid.z)
     }
   }
   position.needsUpdate=true;geo.computeVertexNormals()
   for(let j=0;j<cols;j++){
     const [x,y]=directions[j]
     mid.set(x/wide,-y/deep,0).normalize().applyQuaternion(orientation)
     geo.attributes.normal.setXYZ(rows*cols+j,mid.x,mid.y,mid.z)
   }
 }
 deform();geo.attributes.normal.setUsage(T.DynamicDrawUsage)
 k.updates.push(deform)
}
