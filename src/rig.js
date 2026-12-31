import * as T from 'three'
import {V,smooth} from './model.js'

// The rider frame is in metres with the forward axis along X. Each renderer
// receives a compact skinning palette from the same connected armature.
export function bone(parent,name,x=0,y=0,z=0){
  const b=new T.Bone()
  b.name=name
  b.position.set(x,y,z)
  parent?.add(b)
  return b
}
export const limit=(v,a,b)=>Math.max(a,Math.min(b,v))
// The fork, front wheel, grips and IK targets use the same inclined bearing.
export const bearing=V(.482,.854,0),forkAxis=V(-.058,.191,0).normalize()
export const forkAngle=steer=>-.163*limit(steer,-1,1)
export const sideName=s=>s<0?'.L':'.R'

export function weights(g,evaluate){
  const p=g.attributes.position,count=p.count
  const indices=new Uint16Array(count*4),values=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    const [a,b,w]=evaluate(p.getY(i),i,p)
    const j=4*i
    indices[j]=a;indices[j+1]=b
    values[j]=1-w;values[j+1]=w
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(values,4))
}

// Replace only the drawable. UVs, authored feather normals and morph targets
// keep their original buffers. Garments can bind at any point in an animation.
export function skin(o,palette,rest){
  const mesh=new T.SkinnedMesh(o.geometry,o.material)
  mesh.position.copy(o.position);mesh.quaternion.copy(o.quaternion);mesh.scale.copy(o.scale)
  mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow
  mesh.frustumCulled=false;mesh.visible=o.visible;mesh.renderOrder=o.renderOrder
  mesh.name=o.name;mesh.userData=o.userData
  const parent=o.parent
  o.removeFromParent()
  parent.add(mesh)
  for(const child of [...o.children])mesh.add(child)
  mesh.updateWorldMatrix(true,false)
  mesh.bind(palette,rest||mesh.matrixWorld)
  return mesh
}

// Intersect two spheres about start and end. Project the pole on the
// solution circle so the elbow or hock cannot flip as the limb extends.
const direction=V(),radial=V()
export function solve(start,end,pole,a,b,out){
  direction.subVectors(end,start)
  const d=Math.max(1e-7,direction.length())
  direction.multiplyScalar(1/d)
  radial.copy(pole).addScaledVector(direction,-pole.dot(direction))
  if(radial.lengthSq()<1e-9)radial.set(-direction.y,direction.x,0)
  radial.normalize()
  const along=limit((a*a-b*b+d*d)/(2*d),-a,a)
  return out.copy(start).addScaledVector(direction,along).addScaledVector(radial,Math.sqrt(Math.max(0,a*a-along*along)))
}

// Mirror-safe anatomical frames. In a neutral chain the next joint lies
// on local -Y. Twist is referenced to the hinge plane, not the world axes.
const X=V(),Y=V(),Z=V(),basis=new T.Matrix4()
export function align(q,from,to){
  Y.subVectors(from,to).normalize()
  X.set(Y.y,-Y.x,0)
  if(X.lengthSq()<1e-10)X.set(1,0,0)
  X.normalize()
  Z.crossVectors(X,Y)
  return q.setFromRotationMatrix(basis.makeBasis(X,Y,Z))
}

export function bodyRig(root,body,torso,h,head,tail,collar){
  const pelvis=bone(root,'Pelvis',-.218,1.156)
  const back=bone(pelvis,'Synsacrum',-.047,.148)
  const chest=bone(back,'Thorax',.103,.209)
  const base=bone(chest,'Cervical.01',.154,.271)
  const mid=bone(base,'Cervical.02',-.048,.172)
  const atlas=bone(mid,'Atlas',-.014,.189)
  atlas.add(h);h.position.set(.173,.189,0)
  back.add(tail);tail.position.set(-.383,0,0)
  base.add(collar);collar.position.set(0,0,0)
  root.updateWorldMatrix(true,true)
  const palette=new T.Skeleton([pelvis,back,chest,base,mid,atlas,h])
  const rest=body.matrixWorld.clone()
  const trunk=y=>y<1.304?[0,1,smooth(1.045,1.304,y)]
    :y<1.513?[1,2,smooth(1.304,1.513,y)]:[2,3,smooth(1.513,1.784,y)]
  const neck=y=>y<-.393?[3,4,smooth(-.55,-.393,y)]
    :y<-.278?[4,5,smooth(-.393,-.278,y)]:[5,6,smooth(-.278,-.16,y)]
  function bind(node,evaluate,bindMatrix){
    const list=[]
    node.traverse(o=>{if(o.isMesh)list.push(o)})
    for(const o of list){
      weights(o.geometry,evaluate)
      skin(o,palette,bindMatrix)
    }
  }
  torso.name='Thoracic plumage';head.name='Neck and cranium'
  bind(torso,trunk,rest)
  bind(head,neck)
  const dress=g=>bind(g,trunk,rest)
  const qMid=new T.Quaternion(),qAtlas=new T.Quaternion(),q=new T.Quaternion()
  const displacement=V(),p1=V(),p2=V()
  // The nape makes an S, so yaw is shared around the head pivot instead
  // of rotating the entire neck as one rod. The collar remains on the chest.
  function pose(bob,motion){
    const {pitch,roll,yaw,sink,lag,nod,sway}=motion
    pelvis.position.y=1.156+.15*bob-.074*sink
    back.position.y=.148+.513*bob-.438*sink
    chest.position.y=.209+.337*bob-.488*sink
    back.rotation.set(.42*roll,.353*yaw,.428*pitch)
    chest.rotation.set(.58*roll,.647*yaw,.572*pitch)
    h.rotation.set(limit(h.rotation.x-.38*roll+.36*sway,-.54,.54),
      limit(h.rotation.y+.225*yaw,-1.21,1.21),limit(h.rotation.z-.34*pitch+nod,-.536,.529),'YXZ')
    q.copy(h.quaternion)
    qMid.identity().slerp(q,.234)
    qAtlas.identity().slerp(q,.614)
    displacement.set(limit(h.position.x-.103+lag,-.165,.236),limit(h.position.y-2.334-.26*sink,-.16,.104),sway*.547)
    p1.set(-.159,-.378,0).applyQuaternion(qMid).addScaledVector(displacement,.227)
    p2.set(-.173,-.189,0).applyQuaternion(qAtlas).addScaledVector(displacement,.592)
    mid.position.set(.111,.55,0).add(p1)
    mid.quaternion.copy(qMid)
    atlas.position.subVectors(p2,p1).applyQuaternion(qMid.invert())
    atlas.quaternion.multiplyQuaternions(qMid,qAtlas)
    h.position.subVectors(displacement,p2).applyQuaternion(qAtlas.invert())
    h.quaternion.multiplyQuaternions(qAtlas,q)
  }
  return {pelvis,chest,back,base,mid,atlas,pose,dress,palette}
}

// Mass-spring channels run on the simulation clock, once for each unique
// time. Render passes, pauses and photo previews must not add kinetic energy.
export function dynamics(){
  const state={},springs={}
  let previous=null,vehicle,lastImpact=0
  return (t,acting)=>{
    const d=acting.course||acting,w=d.physics||acting.physics||{}
    const step=t-previous
    const reset=previous===null||vehicle!==(acting.id??null)||step<0||step>.275
    previous=t;vehicle=acting.id??null
    if(!reset&&step===0)return state
    const n=Math.max(1,Math.ceil(step*120)),h=reset?0:step/n
    const ax=limit(w.ax||0,-28,28),ay=limit(w.ay||0,-35,35),az=limit(w.az||0,-26,26)
    const roll=limit(w.roll||0,-.7,.7),pitch=limit(w.pitch||0,-.6,.6)
    const steer=limit(d.steer??acting.steer??0,-1,1),brake=limit(d.brake||0,0,1)
    const impact=limit(w.impact||0,0,1),kick=Math.max(0,impact-lastImpact)
    lastImpact=impact
    function damp(key,target,omega,zeta,max,impulse=0){
      const s=springs[key]??={x:0,v:0}
      const equilibrium=limit(target,-max,max)
      if(reset){s.x=equilibrium;s.v=0}
      else{
        s.v+=impulse*kick
        for(let i=0;i<n;i++){
          s.v+=(omega*omega*(equilibrium-s.x)-2*zeta*omega*s.v)*h
          s.x+=h*s.v
          if(Math.abs(s.x)>max){s.x=Math.sign(s.x)*max;s.v=0}
        }
      }
      return state[key]=s.x
    }
    const lean=damp('pitch',.0089*ax-.032*brake-.25*pitch-.046*impact,13.2,.7,.142,-1.26)
    const bank=damp('roll',-.0074*az+.056*steer-.29*roll,11.1,.76,.153)
    damp('yaw',-.089*steer+.0024*az,9,.85,.111)
    damp('sink',.00126*ay+.032*impact+.007*brake,17.8,.625,.056,1.08)
    damp('nod',-.254*lean+.0034*ax-.002*ay-.062*impact,17,.522,.129,-2.23)
    damp('lag',-.0028*ax+.142*lean,13.9,.586,.042,.385)
    damp('sway',-.0058*az-.184*bank,12.2,.612,.091)
    damp('flightFlex',-.0048*ay-.081*impact,12.2,.531,.158,-1.59)
    damp('crest',.0027*ay+.317*lean,22,.422,.125,2.67)
    damp('flutter',.706*bank-.0042*az,7.871,.492,.23)
    damp('fan',-.0045*ay-.45*lean-.087*impact,11.527,.439,.14,-1.41)
    state.steer=steer
    state.brake=brake
    return state
  }
}
