import * as T from 'three'
import {smooth} from './model.js'

// The STL slices close at the spine. Retain both UVs but use a single
// tangent plane there, including when the material is mirrored by a turn.
export function smoothRings(g,n,m,soften=false){
 const normal=g.attributes.normal,p=g.attributes.position
 const v=new T.Vector3(),u=new T.Vector3()
 for(let j=0;j<=m;j++){
   const i=j*(n+1)
   if(Math.hypot(p.getX(i)-p.getX(i+n),p.getY(i)-p.getY(i+n),p.getZ(i)-p.getZ(i+n))>.0001)continue
   v.fromBufferAttribute(normal,i).add(u.fromBufferAttribute(normal,i+n)).normalize()
   for(const k of [i,i+n])normal.setXYZ(k,v.x,v.y,v.z)
 }
 if(!soften)return
 const orig=normal.clone()
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const k=j*(n+1)+i
   v.fromBufferAttribute(orig,k).multiplyScalar(4)
   for(const off of [-1,1]){
     const column=(i+off+n)%n
     v.add(u.fromBufferAttribute(orig,j*(n+1)+column))
     if(j+off>=0&&j+off<=m)v.add(u.fromBufferAttribute(orig,k+off*(n+1)))
   }
   if(!j||j===m)v.set(0,j?1:-1,0)
   v.normalize();normal.setXYZ(k,v.x,v.y,v.z)
 }
}

// Cubic segments overlap the previous and next joints. The skin, chain,
// jacket and shorts sample the very same bind-space weight field.
export function torsoWeights(y,ids,weights){
 const smoothBand=(lo,hi)=>smooth(lo,hi,y)
 const a=smoothBand(1.086,1.497),b=smoothBand(1.292,1.813)
 const c=smoothBand(1.601,2.016),d=smoothBand(1.861,2.111)
 if(y<1.813){
   ids.push(0,1,2,3);weights.push(1-a,a-b,b-c,c)
 }else{
   ids.push(2,3,4,0);weights.push(1-c,c-d,d,0)
 }
}

// Vertex-coloured limbal ring, upper-lid occlusion and lower iris bounce.
// One indexed draw replaces the two opaque shells on each eye.
export function iris(){
 const g=new T.SphereGeometry(1,36,22),p=g.attributes.position
 const rim=new T.Color(0x648443),green=new T.Color(0xa8ce70)
 const honey=new T.Color(0xd3d875),c=new T.Color(),color=[]
 for(let i=0;i<p.count;i++){
   const y=p.getY(i),z=p.getZ(i),r=Math.hypot(y,z)
   const spoke=Math.sin(33*Math.atan2(y,z)+1.75*r)
   c.copy(green).lerp(honey,.26+.095*spoke-.13*y)
    .lerp(rim,.84*smooth(.76,.97,r)).multiplyScalar(1-.21*smooth(.05,.95,y))
   color.push(c.r,c.g,c.b)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 return g
}
