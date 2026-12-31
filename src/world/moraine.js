import * as T from 'three'
import {seedRandom,smooth} from '../model.js'
const {cos,sin,floor,hypot}=Math
// Scatter angular moraine fragments with deterministic positions. The larger
// blocks get an exposed upper ice cap and an occluded, broken basalt base.
function specimen(detailed){
 const geo=new T.DodecahedronGeometry(1,detailed?1:0)
 const pos=geo.attributes.position,c=[],point=new T.Vector3()
 for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i)
   const {x,y,z}=point
   const weight=.95+.09*sin(x*5+z*11+y*7)+.093*cos(x*6-z*2)
   point.multiplyScalar(weight)
   point.x+=.32*point.y
   point.y=Math.min(point.y,.75+.12*z)
   pos.setXYZ(i,point.x,point.y,point.z)
   const snow=detailed?smooth(.47,.79,y+.17*x-.12*z):0
   const shade=.57+.23*y+.14*cos(y*11+x+z*.6)
   c.push(shade+snow*1.5,shade+snow*1.72,shade+snow*1.98)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals()
 return geo
}
export function moraine(scene,mobile){
 const root=new T.Group(),dummy=new T.Object3D(),tint=new T.Color()
 scene.add(root)
 let lastX=NaN,lastZ,anchor
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.94})
 const layers=[[false,4,52,mobile?920:1700],[true,17,211,mobile?450:960]]
 .map(([detail,grain,r,n])=>{
   const mesh=new T.InstancedMesh(specimen(detail),mat,n)
   mesh.name=detail?'Glacial outcrops':'Moraine · talus'
   mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(mesh)
   return {mesh,detail,grain,r,n}
 })
 function update(w,ground,ref){
   root.visible=!!w
   if(!w)return
   if(ref===anchor&&hypot(lastX-w.x,lastZ-w.z)<5)return
   lastX=w.x;lastZ=w.z;anchor=ref
   const cx=ref.x,cz=ref.z
   for(const {mesh,detail,grain,r,n} of layers){
     let count=0
     const ax=floor((w.x-cx)/grain),az=floor((w.z-cz)/grain)
     for(let m=0;m<=Math.ceil(r/grain);m++)for(let j=-m;j<=m;j++)for(let i=-m;i<=m;i++){
       if((Math.abs(j)!==m&&Math.abs(i)!==m)||count>=n)continue
       const x=(ax+i)*grain+cx,z=(az+j)*grain+cz
       const rand=seedRandom(Math.imul(ax+i+31,486187739)^Math.imul(az+j+711,1558511))
       const cluster=rand()
       const a=x+rand()*grain,b=z+rand()*grain
       const size=detail?.14+2.15*cluster**4:.036+.35*cluster**3
       for(let k=0;k<(detail?2:5)&&count<n;k++){
         const u=a+grain*(rand()-.5),v=b+grain*(rand()-.5)
         const distance=hypot(u-w.x,v-w.z)
         if(distance>r)continue
         const scale=(k===0?size:size*(.15+.45*rand()))*smooth(r,r*.68,distance)
         if(scale<.012||detail&&hypot(u-cx,v-cz)<35)continue
         const h=ground(u,v)
         if(h<0)continue
         const l=.51+rand()*.53
         dummy.position.set(u,h-.01,v);dummy.scale.set(scale*1.31,scale*l,scale*.93)
         dummy.rotation.set(rand()*.44,rand()*6.28,.24-rand()*.48)
         dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix)
         const k0=.102+rand()*.26
         mesh.setColorAt(count++,tint.setRGB(k0*1.05,k0,k0*.93))
       }
     }
     mesh.count=count;mesh.instanceMatrix.needsUpdate=true
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   }
 }
 return {update}
}
