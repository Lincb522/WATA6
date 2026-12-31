import * as T from 'three'
import {viewport} from '../viewport.js'
import {createWeaponModel} from './equipment.js'

// Rotate the actual character mesh. Orthographic CPU depth buffer, no second
// GPU context or offscreen animation loop on a memory-constrained phone.
export function createInspector(canvas){
 const ctx=canvas.getContext('2d',{alpha:true})
 const model=createWeaponModel(new T.Group()),p=new T.Vector3(),n=new T.Vector3()
 const orientation=new T.Matrix4(),matrix=new T.Matrix4()
 const extent=new T.Box3(),center=new T.Vector3(),size=new T.Vector3()
 let pitch,yaw,zoom,drag,frame=0,data,zTest,active=false
 let span=1
 const {max,min,floor,pow,sqrt}=Math
 function project(){
   frame=0
   if(!active)return
   const {clientHeight:wY,clientWidth:wX}=canvas
   if(!wX||!wY)return
   const density=drag?.82:min(2.25,1440/wX,735/wY)
   const width=Math.round(wX*density),height=Math.round(wY*density)
   if(width!==canvas.width||height!==canvas.height||!data){
     canvas.width=width;canvas.height=height
     data=ctx.createImageData(width,height)
     zTest=new Float32Array(width*height)
   }else data.data.fill(0)
   zTest.fill(-Infinity)
   const px=data.data,projected=new T.Box3()
   orientation.makeRotationFromEuler(new T.Euler(pitch,yaw,0,'XYZ'))
   const meshes=[]
   model.root.traverseVisible(m=>{
     if(!m.isMesh)return
     const {position:v}=m.geometry.attributes
     matrix.multiplyMatrices(orientation,m.matrixWorld)
     const verts=new Float32Array(v.count*3)
     for(let j=0;j<v.count;j++){
       p.fromBufferAttribute(v,j).applyMatrix4(matrix)
       projected.expandByPoint(p);p.toArray(verts,j*3)
     }
     meshes.push({m,verts,normal:new T.Matrix3().getNormalMatrix(matrix)})
   })
   projected.getCenter(center);projected.getSize(size)
   const scale=zoom*min(width*.865/max(span*.46,size.x),height*.77/max(.01,size.y))
   const ox=width*.5-center.x*scale,oy=height*.5+center.y*scale
   for(const {m,verts,normal} of meshes){
     const {color:C,normal:N}=m.geometry.attributes
     for(let i=0;i<verts.length;i+=3){verts[i]=verts[i]*scale+ox;verts[i+1]=oy-verts[i+1]*scale}
     for(let j=0;j<verts.length;j+=9){
       const x=verts[j],y=verts[j+1],z=verts[j+2]
       const x1=verts[j+3],y1=verts[j+4],x2=verts[j+6],y2=verts[j+7]
       const ax=x1-x,ay=y1-y,bx=x2-x,by=y2-y
       const det=ax*by-ay*bx
       if(det>=-.0001)continue
       const left=max(0,Math.ceil(min(x,x1,x2))),right=min(width-1,floor(max(x,x1,x2)))
       const top=max(0,Math.ceil(min(y,y1,y2))),bottom=min(height-1,floor(max(y,y1,y2)))
       const index=j/3
       n.fromBufferAttribute(N,index).applyNormalMatrix(normal)
       const lambert=.71+1.12*max(0,-.37*n.x+.59*n.y+.73*n.z)
       const shine=.17*pow(max(0,-.181*n.x+.341*n.y+.922*n.z),29)+.071*(1-max(n.z,0))**2
       const R=255*sqrt(C.getX(index)*lambert+shine),G=255*sqrt(C.getY(index)*lambert+shine),B=255*sqrt(C.getZ(index)*lambert+shine*1.13)
       const timber=R>B*1.35&&R>80&&G<B*2.3
       const da=verts[j+5]-z,db=verts[j+8]-z
       for(let py=top;py<=bottom;py++){
         let dst=py*width+left
         for(let xx=left;xx<=right;xx++,dst++){
           const a=((xx-x)*by-(py-y)*bx)/det
           const b=((py-y)*ax-(xx-x)*ay)/det
           if(a<-.00001||b<-.00001||a+b>1.00001)continue
           const depth=z+a*da+b*db
           if(depth<=zTest[dst])continue
           zTest[dst]=depth
           const i=dst*4
           const grain=timber?1+.063*Math.sin(py*2.97+Math.sin((xx+py)*.058)+Math.sin(xx*.0113)*2):1
           const shade=grain*(1.067-.138*py/height)
           px[i]=R*shade;px[i+1]=G*shade;px[i+2]=B*shade;px[i+3]=255
         }
       }
     }
   }
   ctx.putImageData(data,0,0)
 }
 function request(){
   if(active&&!frame)frame=requestAnimationFrame(project)
 }
 function reset(){pitch=.215;yaw=-.192;zoom=1;request()}
 function change(delta){zoom=max(.63,min(2.9,zoom*delta));request()}
 const observer=new ResizeObserver(request)
 canvas.onpointerdown=e=>{
   if(drag)return
   canvas.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:viewport.x(e),y:viewport.y(e),yaw,pitch}
 }
 canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return
   yaw=drag.yaw+(viewport.x(e)-drag.x)*.014
   pitch=drag.pitch+(viewport.y(e)-drag.y)*.014;request()
 }
 canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id){drag=null;request()}}
 canvas.onwheel=e=>{e.preventDefault();change(e.deltaY>0?.88:1.12)}
 canvas.ondblclick=reset
 function show(a){
   active=true
   model.update({weapon:a.slot,armKey:a.key,ammo:a.clip})
   model.root.updateMatrixWorld(true)
   extent.makeEmpty()
   model.root.traverseVisible(m=>{
     if(m.isMesh)extent.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld))
   })
   extent.getSize(size)
   span=max(.01,size.x)
   observer.observe(canvas);reset()
 }
 function close(){
   observer.disconnect();cancelAnimationFrame(frame)
   active=false;frame=0;drag=null
   data=zTest=null;canvas.width=canvas.height=1
 }
 return {show,reset,change,close}
}
