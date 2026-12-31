import * as T from 'three'

// The first eleven palette entries have exactly the same order as the
// Rapier links. Wrists and ankles are the four end effectors.
const ends=[4,6,8,10],labels=['wrist-L','wrist-R','ankle-L','ankle-R']
const palms=[-1,1].map(s=>new T.Quaternion().setFromEuler(new T.Euler(s*.036,-s*.34,-.041)))
let shared
function bindPose(parts){
 const positions=[],joints=[],parents=[],names=[]
 for(const {parent,target,socket,anchor} of parts){
   parents.push(parent);names.push(target.part)
   const pivot=parent<0?new T.Vector3():positions[parent].clone().add(socket)
   joints.push(pivot);positions.push(pivot.clone().sub(anchor))
 }
 for(let i=0;i<4;i++){
   const p=ends[i]
   parents.push(p);names.push(labels[i])
   positions.push(positions[p].clone().add(new T.Vector3(0,i<2?-.132:-.205,0)))
 }
 const inverse=positions.map(v=>new T.Matrix4().makeTranslation(-v.x,-v.y,-v.z))
 return {positions,joints,parents,names,inverse}
}

export function createResidentRig(actor){
 const bind=shared??=bindPose(actor.parts)
 const bones=bind.names.map(name=>{const b=new T.Bone();b.name=name;return b})
 const root=bones[0],count=bones.length
 for(let i=1;i<count;i++){
   const p=bind.parents[i]
   bones[p].add(bones[i])
   bones[i].position.subVectors(bind.positions[i],bind.positions[p])
 }
 const skeleton=new T.Skeleton(bones,bind.inverse)
 const inverse=new T.Quaternion(),rotation=new T.Quaternion()
 const island=new Uint8Array(count),palette=new Float64Array(count*8)
 const origin=new T.Vector3()
 const rig={root,bones,skeleton,bind,island,palette,origin,update,scale:1}
 function update(a){
   const {parts,s}=a
   rig.scale=s
   origin.copy(parts[0].p)
   root.position.copy(origin);root.quaternion.copy(parts[0].q);root.scale.setScalar(s)
   // Preserve translations from the physics solver, including movement of
   // disconnected branches. FK now reproduces the collider frames exactly.
   for(let i=1;i<11;i++){
     const link=parts[i],parent=parts[link.parent],bone=bones[i]
     inverse.copy(parent.q).invert()
     bone.position.subVectors(link.p,parent.p).applyQuaternion(inverse).multiplyScalar(1/s)
     bone.quaternion.multiplyQuaternions(inverse,link.q)
     island[i]=link.cut?i:island[link.parent]
   }
   for(let j=0;j<4;j++){
     const i=11+j,p=ends[j],bone=bones[i],link=parts[p]
     island[i]=island[p]
     if(j>=2){
       if(a.down||!link.ankle)bone.quaternion.identity()
       else bone.quaternion.copy(link.q).invert().multiply(link.ankle)
     }else{
       const sign=j?1:-1
       bone.quaternion.copy(palms[j])
       if(a.stride&&!a.down){
         // The long axis of the fingers follows the forearm. Only add a
         // small, delayed deviation at the ends of the arm's pendulum.
         const curl=sign*(.052*a.stride.wrist+.008*a.stride.breath)
         rotation.set(0,0,Math.sin(curl*.5),Math.cos(curl*.5))
         bone.quaternion.multiply(rotation)
       }
       // A visible open hand always points along local -Y. The closed
       // grips are separate meshes in the sidearm's +X frame. Applying
       // that frame here folded the open support palm while raising a
       // pistol and twisted the weighted end of the sleeve through it.
     }
   }
   root.updateMatrixWorld(true)
   skeleton.update()
   // Dual quaternions preserve volume through tight elbow and hip bends.
   // Keep translations relative to the pelvis for precision in distant towns.
   for(let i=0;i<count;i++){
     const k=i*8,m=skeleton.boneMatrices,n=i*16
     if(i<11)rotation.copy(parts[i].q)
     else rotation.multiplyQuaternions(parts[ends[i-11]].q,bones[i].quaternion)
     const {x,y,z,w}=rotation
     const u=(m[n+12]-origin.x)*.5,v=(m[n+13]-origin.y)*.5,r=(m[n+14]-origin.z)*.5
     palette[k]=x;palette[k+1]=y;palette[k+2]=z;palette[k+3]=w
     palette[k+4]=u*w+v*z-r*y;palette[k+5]=v*w+r*x-u*z
     palette[k+6]=r*w+u*y-v*x;palette[k+7]=-u*x-v*y-r*z
   }
   return rig
 }
 return rig
}

// Bake a standard four-weight bind mesh once per cut of clothing. Identical
// consecutive weights reuse a single transform on both rendering backends.
export function bindResident(position,normal,sample){
 const count=position.count,indices=new Uint16Array(count*4),weights=new Float32Array(count*4)
 const owner=new Uint8Array(count),runs=[]
 for(let i=0;i<count;i++){
   const [branch,...pairs]=sample(i)
   owner[i]=branch
   let offset=i*4
   for(let j=0;j<pairs.length;j+=2)if(pairs[j+1]>0){
     indices[offset]=pairs[j];weights[offset++]=pairs[j+1]
   }
   let same=i>0&&owner[i]===owner[i-1]
   for(let j=i*4;same&&j<i*4+4;j++)same=indices[j]===indices[j-4]&&weights[j]===weights[j-4]
   if(!same)runs.push(i)
 }
 runs.push(count)
 const g=new T.BufferGeometry()
 g.setAttribute('position',position);g.setAttribute('normal',normal)
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 return {geometry:g,owner,runs:new Uint32Array(runs)}
}

// The destination is one contiguous world-space draw range for the crowd.
// No shader patching, per-person material instances or GPU bone textures.
export function skinResident(rig,skin,offset,out,normal,start){
 const {origin,palette:q,island,scale}=rig
 const {owner,runs,geometry:{attributes:g}}=skin
 const ids=g.skinIndex.array,weights=g.skinWeight.array
 const p=g.position.array,n=g.normal.array
 let at=start*3
 for(let k=1;k<runs.length;k++){
   const i=runs[k-1],root=owner[i],base=root*8,mask=island[root]
   let x=0,y=0,z=0,w=0,u=0,v=0,r=0,h=0
   for(let j=i*4;j<i*4+4&&weights[j];j++){
     const b=ids[j],a=b*8
     if(island[b]!==mask)continue
     // Antipodal quaternions describe the same rotation. Blend in the
     // hemisphere of the controlling link to avoid inversions on impact.
     const dot=q[a]*q[base]+q[a+1]*q[base+1]+q[a+2]*q[base+2]+q[a+3]*q[base+3]
     const t=dot<0?-weights[j]:weights[j]
     x+=t*q[a];y+=t*q[a+1];z+=t*q[a+2];w+=t*q[a+3]
     u+=t*q[a+4];v+=t*q[a+5];r+=t*q[a+6];h+=t*q[a+7]
   }
   const inv=2/Math.max(1e-12,x*x+y*y+z*z+w*w)
   const dx=origin.x+inv*(u*w-x*h+r*y-v*z)
   const dy=origin.y+inv*(v*w-y*h+u*z-r*x)
   const dz=origin.z+inv*(r*w-z*h+v*x-u*y)
   const xx=1-inv*(y*y+z*z),xy=inv*(x*y-z*w),xz=inv*(x*z+y*w)
   const yx=inv*(x*y+z*w),yy=1-inv*(x*x+z*z),yz=inv*(y*z-x*w)
   const zx=inv*(x*z-y*w),zy=inv*(y*z+x*w),zz=1-inv*(x*x+y*y)
   for(let j=i*3;j<runs[k]*3;j+=3){
     const a=p[j]+offset.x,b=p[j+1]+offset.y,c=p[j+2]+offset.z
     const A=n[j],B=n[j+1],C=n[j+2]
     out[at]=dx+scale*(xx*a+xy*b+xz*c)
     out[at+1]=dy+scale*(yx*a+yy*b+yz*c)
     out[at+2]=dz+scale*(zx*a+zy*b+zz*c)
     normal[at]=xx*A+xy*B+xz*C
     normal[at+1]=yx*A+yy*B+yz*C
     normal[at+2]=zx*A+zy*B+zz*C
     at+=3
   }
 }
 return start+g.position.count
}
