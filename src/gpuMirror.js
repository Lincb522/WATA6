import * as T from 'three/webgpu';
import {V} from './model.js';
// Reflections have their own camera with a WebGPU [0,w] clip volume.
export function gpuMirror(renderer,y){
 const target=new T.RenderTarget(64,64,{type:T.HalfFloatType,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const camera=new T.PerspectiveCamera(),plane=new T.Plane(),matrix=new T.Matrix4();
 camera.coordinateSystem=T.WebGPUCoordinateSystem;
 const dir=V(),q=new T.Vector4(),p=new T.Vector4(),up=V(0,1,0);
 // A dry road still samples the previous wet reflection with zero weight.
 // Defer resizing until the off-screen pass can immediately rebind it.
 let width=64,height=64;
 target.texture.name=y<0?'Sea reflection':'Road reflection';
 function size(w,h,cap=1640){
   const k=Math.min(.86,cap*(y<0?1:.72)/Math.max(w,h));
   width=Math.max(32,Math.ceil(w*k));height=Math.max(32,Math.ceil(h*k));
 }
 function render(scene,eye,level=y){
   target.setSize(width,height);
   camera.position.copy(eye.position);camera.position.y=2*level-eye.position.y;
   eye.getWorldDirection(dir);dir.y*=-1;
   camera.up.copy(up).applyQuaternion(eye.quaternion);camera.up.y*=-1;
   camera.lookAt(dir.add(camera.position));camera.updateMatrixWorld();
   const proj=camera.projectionMatrix.copy(eye.projectionMatrix),a=proj.elements;
   a[0]*=.89;a[5]*=.89;
   matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1).multiply(proj).multiply(camera.matrixWorldInverse);
   plane.set(up,-level+.018).applyMatrix4(camera.matrixWorldInverse);
   p.set(...plane.normal.toArray(),plane.constant);
   q.set(Math.sign(p.x),Math.sign(p.y),1,1).applyMatrix4(camera.projectionMatrixInverse.copy(proj).invert());
   p.multiplyScalar(1/p.dot(q));
   a[2]=p.x;a[6]=p.y;a[10]=p.z;a[14]=p.w;
   camera.projectionMatrixInverse.copy(proj).invert();
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);
 }
 return {target,map:target.texture,matrix,camera,size,render};
}
