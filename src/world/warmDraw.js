import * as T from 'three'

// Short-lived edits to the render buffers. Leave gameplay arrays, random
// generators, timers and Rapier bodies untouched, even on a cancelled pass.
export function stageProps(undo){
 return {
   instance(mesh,x,y,z,w,h,d){
     const {visible,count}=mesh,original=new T.Matrix4()
     mesh.getMatrixAt(0,original)
     undo.push(()=>{
       mesh.visible=visible;mesh.count=count
       mesh.setMatrixAt(0,original);mesh.instanceMatrix.needsUpdate=true
     })
     mesh.setMatrixAt(0,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
     mesh.visible=true;mesh.count=1;mesh.instanceMatrix.needsUpdate=true
   },
   trace(mesh,a,b){
     const {visible,geometry:g,material:m}=mesh,{opacity}=m
     const {start,count}=g.drawRange,pos=g.attributes.position,old=pos.array.slice(0,6)
     undo.push(()=>{
       mesh.visible=visible;m.opacity=opacity;g.setDrawRange(start,count)
       pos.array.set(old);pos.needsUpdate=true
     })
     pos.setXYZ(0,...a);pos.setXYZ(1,...b);pos.needsUpdate=true
     mesh.visible=true;m.opacity=.77;g.setDrawRange(0,2)
   },
   restore(fn){undo.push(fn)}
 }
}
