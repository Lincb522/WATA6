import * as T from 'three'
const V=(...p)=>new T.Vector3(...p)
const ink=0x101b29,rubber=0x24283a,steel=0x8999ac,navy=0x1d3354
const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,16)
const sphere=new T.SphereGeometry(1,12,9),up=V(0,1,0)
const both=[-1,1]
// One opaque, indexed vertex-colour batch per articulated rigid assembly.
export function assembly(parent,name){
 const pos=[],norm=[],color=[],index=[]
 const obj=new T.Object3D(),nm=new T.Matrix3(),v=V(),rgb=new T.Color()
 function part(g,col,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,q=null){
   obj.position.set(x,y,z);obj.scale.set(sx,sy,sz)
   if(q)obj.quaternion.copy(q);else obj.rotation.set(rx,ry,rz)
   obj.updateMatrix();nm.getNormalMatrix(obj.matrix);rgb.setHex(col)
   const base=pos.length/3,{position,normal}=g.attributes
   for(let i=0;i<position.count;i++){
     v.fromBufferAttribute(position,i).applyMatrix4(obj.matrix);pos.push(v.x,v.y,v.z)
     v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);norm.push(v.x,v.y,v.z)
     color.push(rgb.r,rgb.g,rgb.b)
   }
   for(const i of g.index.array)index.push(base+i)
 }
 const box=(...p)=>part(cube,...p)
 const oval=(...p)=>part(sphere,...p)
 function rod(c,a,b,r,rect){
   const mid=V(...a).lerp(V(...b),.5),vec=V(...b).sub(V(...a))
   const l=vec.length()
   part(rect?cube:cyl,c,mid.x,mid.y,mid.z,r,l,rect||r,0,0,0,new T.Quaternion().setFromUnitVectors(up,vec.normalize()))
 }
 function finish(label=name){
   const g=new T.BufferGeometry()
   g.setIndex(index)
   for(const [k,data] of [['position',pos],['normal',norm],['color',color]])g.setAttribute(k,new T.Float32BufferAttribute(data,3))
   const item=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.12}))
   item.name=label;item.castShadow=item.receiveShadow=true
   parent.add(item);return item
 }
 function axle(x,r,z){
   rod(ink,[-x,r,z],[x,r,z],r*.23)
   for(const sign of both){
     rod(rubber,[(x-.107)*sign,r,z],[(x+.102)*sign,r,z],r)
     rod(steel,[(x+.104)*sign,r,z],[(x+.117)*sign,r,z],r*.62)
     rod(navy,[(x+.119)*sign,r,z],[(x+.132)*sign,r,z],r*.36)
   }
 }
 return {box,oval,rod,finish,axle}
}
