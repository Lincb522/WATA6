// Four digits, two rotating phalanges and a terminal pad per digit. Bake their
// two end poses once into shared skins. Each rider keeps independent live
// bones and weights, without a bone texture per pose per parked vehicle.
import * as T from 'three'

const V=(...a)=>new T.Vector3(...a)
const {smoothstep,clamp}=T.MathUtils
const worldUp=V(0,1,0)
const descriptions=new WeakMap()
function joint(path,j,kind){
 const points=path.map(p=>V().fromArray(p))
 const last=points.length-1,base=last>6?2:1,hinge=Math.round((base+last)*.5)
 const knuckle=points[base],end=points[last],second=points[hinge]
 const proximal=second.clone().sub(knuckle),distal=end.clone().sub(second)
 const axis=V().crossVectors(proximal,distal).normalize()
 if(axis.lengthSq()<.5)axis.copy(worldUp)
 const thumb=j===3,trigger=j===0&&kind==='trigger'
 // A free hand cups towards the palm. A closed grip can relax only a few
 // degrees out from its authored contact, never through the prop.
 const arc=kind==='free'?(thumb?.22:.64+.05*j):
   kind==='rest'?(thumb?.12:.24-.043*j):
   kind==='swim'?(thumb?.09:.236):kind==='sign'?-.037:kind==='salute'?.045:trigger?.292:thumb?-.075:-.133
 if(kind==='rest'){
   const side=path[0][2]>0?-1:1
   if(thumb)axis.set(-side,0,0)
   else axis.set(0,side,0)
 }
 if(trigger)axis.copy(worldUp)
 const delta=proximal.clone(),tip=distal.clone(),baseQ=new T.Quaternion(),tipQ=new T.Quaternion()
 baseQ.setFromAxisAngle(axis,arc*.54)
 tipQ.setFromAxisAngle(axis,arc*.46).multiply(baseQ)
 const pivot=delta.clone().applyQuaternion(baseQ).add(knuckle)
 const segments=[]
 for(let i=1;i<points.length;i++){
   const a=points[i-1],ab=V().subVectors(points[i],a)
   segments.push({a,ab,inv:1/Math.max(ab.lengthSq(),1e-9),r:path[i-1][3],dr:path[i][3]-path[i-1][3]})
 }
 return {axis,arc,trigger,knuckle,second,baseQ,tipQ,pivot,delta,tip,segments,base,hinge}
}

// Vertex weights follow distance along each digit, not a world axis. In
// particular the fingertips on a steering wheel fold back below the wrist.
export function bindFingers(g,digits,kind,locked){
 const fingers=digits.slice(0,4).map((path,j)=>joint(path,j,kind))
 const count=kind==='trigger'?2:1
 const {position:p,normal:n}=g.attributes
 const channels=Array.from({length:count},()=>({
   position:new T.BufferAttribute(new Float32Array(p.count*3),3),
   normal:new T.BufferAttribute(new Float32Array(p.count*3),3)
 }))
 const v=V(),a=V(),u=V(),q=V(),r=V()
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i)
   if(locked?.(v,i))continue
   let best=.014,bone,along=0
   for(const digit of fingers){
     for(let j=0;j<digit.segments.length;j++){
       const {a,ab,inv,r,dr}=digit.segments[j]
       u.subVectors(v,a)
       const t=clamp(u.dot(ab)*inv,0,1)
       const distance=u.addScaledVector(ab,-t).length()-r-dr*t
       if(distance<best){best=distance;bone=digit;along=j+t}
     }
   }
   if(!bone)continue
   const {base,hinge,knuckle,second,baseQ,tipQ,pivot,trigger}=bone
   const amount=smoothstep(along,base-.52,base+.74)
   if(amount<.001)continue
   const tip=smoothstep(along,hinge-.46,hinge+.52)
   const target=channels[+(!trigger&&count===2)]
   q.subVectors(v,knuckle).applyQuaternion(baseQ).add(knuckle)
   r.subVectors(v,second).applyQuaternion(tipQ).add(pivot)
   q.lerp(r,tip).sub(v).multiplyScalar(amount)
   target.position.setXYZ(i,q.x,q.y,q.z)
   a.fromBufferAttribute(n,i)
   q.copy(a).applyQuaternion(baseQ);r.copy(a).applyQuaternion(tipQ)
   q.lerp(r,tip).sub(a).multiplyScalar(amount)
   target.normal.setXYZ(i,q.x,q.y,q.z)
 }
 g.morphTargetsRelative=true
 g.morphAttributes.position=channels.map(c=>c.position)
 g.morphAttributes.normal=channels.map(c=>c.normal)
 descriptions.set(g,{fingers,open:kind==='rest'||kind==='free'||kind==='swim'||kind==='sign'||kind==='salute'})
}

export function fingerRig(side){
 const suffix=side<0?'.L':'.R'
 const bones=['Index','Middle','Outer','Thumb'].map(name=>{
   const a=new T.Bone(),b=new T.Bone(),tip=new T.Bone()
   a.name=name+'.01'+suffix;b.name=name+'.02'+suffix;tip.name=name+'.Pad'+suffix
   a.add(b);b.add(tip)
   return {a,b,tip}
 })
 let last,pose,grasp,fire
 return (mesh,pressure=0,pull=0)=>{
   if(mesh!==last){
     last=mesh;pose=descriptions.get(mesh.geometry);grasp=fire=undefined
     for(let i=0;i<4;i++){
       const {a,b,tip}=bones[i],f=pose.fingers[i]
       mesh.add(a)
       a.position.copy(f.knuckle);b.position.copy(f.delta);tip.position.copy(f.tip)
     }
   }
   const value=clamp(pose.open?pressure:1-pressure,0,1),trigger=clamp(pull,0,1)
   if(value===grasp&&trigger===fire)return
   grasp=value;fire=trigger
   const weights=mesh.morphTargetInfluences
   weights[weights.length-1]=grasp
   if(weights.length===2)weights[0]=trigger
   for(let i=0;i<4;i++){
     const {a,b}=bones[i],f=pose.fingers[i],angle=f.arc*(f.trigger?fire:grasp)
     a.quaternion.setFromAxisAngle(f.axis,angle*.54)
     b.quaternion.setFromAxisAngle(f.axis,angle*.46)
   }
 }
}
