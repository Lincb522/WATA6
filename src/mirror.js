import * as T from 'three';
import {V} from './model.js';

// Oblique near plane keeps the submerged portions of the cliffs out of the reflection.
export function mirror(renderer,y){
 const target=new T.WebGLRenderTarget(32,32,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 const camera=new T.PerspectiveCamera(),plane=new T.Plane(),matrix=new T.Matrix4();
 const dir=V(),q=new T.Vector4(),p=new T.Vector4(),up=V(0,1,0);
 function size(w,h,cap=1640){
   const k=Math.min(.86,cap*(y<0?1:.72)/Math.max(w,h));
   target.setSize(Math.max(32,Math.ceil(w*k)),Math.max(32,Math.ceil(h*k)));
 }
 function render(scene,eye,level=y){
   camera.position.copy(eye.position);camera.position.y=2*level-eye.position.y;
   eye.getWorldDirection(dir);dir.y*=-1;
   camera.up.copy(up).applyQuaternion(eye.quaternion);camera.up.y*=-1;
   camera.lookAt(dir.add(camera.position));camera.updateMatrixWorld();
   const proj=camera.projectionMatrix.copy(eye.projectionMatrix),a=proj.elements;
   // Extend the reflected frustum slightly for the slopes of the waves at the frame edges.
   a[0]*=.89;a[5]*=.89;
   matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(proj).multiply(camera.matrixWorldInverse);
   plane.set(up,-level+.018).applyMatrix4(camera.matrixWorldInverse);
   p.set(...plane.normal.toArray(),plane.constant);
   q.set(Math.sign(p.x)/a[0],Math.sign(p.y)/a[5],-1,(1+a[10])/a[14]);
   p.multiplyScalar(2/p.dot(q));
   a[2]=p.x;a[6]=p.y;a[10]=p.z+1;a[14]=p.w;
   camera.projectionMatrixInverse.copy(proj).invert();
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);
 }
 return {map:target.texture,matrix,camera,size,render};
}

// Project permanent terrain onto a chart of the bay. A two-pass chamfer transform
// measures distance to actual shoreline, including coves, sea stacks and the light station.
export function survey(renderer,scene){
 const w=1792,h=1280,unit=2/7;
 const camera=new T.OrthographicCamera(-256,256,h*unit/2,-h*unit/2,1,230);
 camera.position.set(136,175,45);camera.up.set(0,0,-1);camera.lookAt(136,0,45);
 const mat=new T.ShaderMaterial({
   side:T.DoubleSide,
   vertexShader:`varying float level;void main(){
    vec4 p=vec4(position,1.);
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
    #endif
    p=modelMatrix*p;level=p.y+10.;
    gl_Position=projectionMatrix*viewMatrix*p;
   }`,
   fragmentShader:`varying float level;void main(){if(level<0.)discard;gl_FragColor=vec4(1.,min(1.,level/96.),0.,1.);}`});
 const buffer=new T.WebGLRenderTarget(w,h),pixels=new Uint8Array(w*h*4);
 const bg=scene.background;scene.background=new T.Color(0);scene.overrideMaterial=mat;
 renderer.setRenderTarget(buffer);renderer.render(scene,camera);
 renderer.readRenderTargetPixels(buffer,0,0,w,h,pixels);
 renderer.setRenderTarget(null);scene.overrideMaterial=null;scene.background=bg;
 buffer.dispose();mat.dispose();
 const d=new Float32Array(w*h);
 for(let i=0;i<d.length;i++)d[i]=pixels[i*4]===255?0:150;
 const diag=Math.SQRT2;
 for(let i=w+1;i<d.length-w-1;i++)d[i]=Math.min(d[i],d[i-1]+1,d[i-w]+1,d[i-w-1]+diag,d[i-w+1]+diag);
 for(let i=d.length-w-2;i>=w+1;i--)d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w-1]+diag,d[i+w+1]+diag);
 for(let i=0;i<d.length;i++){
   pixels[4*i]=Math.round(255*Math.min(1,d[i]*unit/40));pixels[4*i+3]=255;
 }
 const tex=new T.DataTexture(pixels,w,h);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}
