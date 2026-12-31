import * as T from 'three'
import {impactTexture} from './impactTexture.js'
import {reliefMap} from './surfaceDetail.js'
import {handheld} from './handheld.js'
import {clamp,smooth,seedRandom} from './model.js'

const {floor,abs,min,sin,cos,exp,hypot}=Math
// A small atlas with linear-light density and temperature. All elements
// share a draw call, including illuminated dust, cinders and backlit snow.
const size=handheld?112:192,width=size*4,height=size*3
let atlasBytes
function buildDensity(){
 const rgba=new Uint8Array(width*height*4)
 const rnd=seedRandom(90219),grid=Float32Array.from({length:4096},()=>rnd())
 const sample=(x,y)=>grid[(y&63)*64+(x&63)]
 const noise=(x,y)=>{
   const a=floor(x),b=floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b)
   return (sample(a,b)*(1-u)+sample(a+1,b)*u)*(1-v)+(sample(a,b+1)*(1-u)+sample(a+1,b+1)*u)*v
 }
 function fbm(x,y){
   let n=0
   for(let i=0,k=.464;i<6;i++,k*=.564){
     n+=noise(x,y)*k
     const f=x*1.74+y*1.19
     y=y*1.74-x*1.19;x=f
   }
   return n
 }
 for(let cell=0;cell<12;cell++)for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=(i+.5)/size*2-1,y=(j+.5)/size*2-1,r=hypot(x,y),t=y*.5+.5
   const offset=((j+(cell>>2)*size)*width+(cell%4)*size+i)*4
   let R=1,G=1,B=1,a=0
   if(cell<3){
     if(r>.968)continue
     const n=fbm(x*2.42+5+cell*17,y*2.7+15),f=fbm(x*3+n*3,y*4+n*1.4+cell*32)
     const a0=9*x+4*n,b0=9*y+6*f,crest=fbm(a0,b0)
     const mass=1.07-r*1.21+(n-.5)*1.16+(f-.5)*.74+.28*(crest-.5)
     if(mass<0)continue
     const diffuse=fbm(a0+.22,b0+.15)-crest
     const d=cell===2?.68:.84
     R=G=B=clamp(d-.37*mass+.36*(f-.5)+.17*y-.99*diffuse+.27*(crest-.5))
     a=smooth(.01,.648,mass)*(1-smooth(.66,.962,r))*(.83+.17*crest)
   }else if(cell===3){
     a=exp(-5.2*r*r)*(1-smooth(.68,.949,r))
   }else if(cell<6||cell>=8){
     // A hot fuel core stretches upward. Fine shear rolls the boundaries
     // into detached wisps instead of a row of identical solid spikes.
     if(t>.978||abs(x)>.959)continue
     const w=fbm(2.9*x+3+cell*14,3.6*t+7),twist=fbm(2*x+2*w+cell,4.3*t)
     const u=x+.392*(twist-.5)*(1+t)+.38*(w-.5)+.117*t*sin(11*t+cell*11)
     const p=fbm(7*u-21,3*t+cell*11),s=fbm(19*u+12*w,6*t+13*p)
     const base=1.37-abs(u)*1.58-t*1.04+1.41*(p-.53)+.84*(s-.51)
     if(base<-.09)continue
     const strand=fbm(37*u+15*s,12*t+7*w),temp=base+.44*(strand-.5)
     a=smooth(.166,.84,temp)*smooth(0,.201,t)*(1-smooth(.654,.97,t))*(1-smooth(.61,.951,abs(x)))
     R=.81+.19*clamp(temp);G=.049+.907*smooth(.39,1.29,temp);B=.018+.62*smooth(.85,1.51,temp)
   }else if(cell===6)a=exp(-5*r*r)*(1-smooth(.66,.984,r))
   else a=smooth(.93,.17,r+.137*noise(6*x,4*y))
   rgba[offset]=R*255;rgba[offset+1]=G*255;rgba[offset+2]=B*255;rgba[offset+3]=a*255
 }
 return rgba
}
function atmosphereAtlas(){
 atlasBytes??=buildDensity()
 const map=new T.DataTexture(atlasBytes,width,height)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
function layer(root,name,budget,material,order){
 const geometry=new T.BufferGeometry(),mesh=new T.Mesh(geometry,material)
 mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=order
 root.add(mesh)
 const attribute=(name,n)=>{
   const a=new T.BufferAttribute(new Float32Array(n*budget),n).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute(name,a)
   return a
 }
 const pos=attribute('position',3),color=attribute('color',4)
 const normal=new Float32Array(budget*3)
 for(let i=1;i<normal.length;i+=3)normal[i]=1
 geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
 let count=0
 function emit(x,y,z,r,g,b,a=1){
   if(count>=budget)throw Error(name+' overflow')
   pos.setXYZ(count,x,y,z)
   color.setXYZW(count,r,g,b,a)
   return count++
 }
 function commit(){
   mesh.visible=count>0
   if(count===0)return
   geometry.setDrawRange(0,geometry.index?1.5*count:count)
   for(const attr of [pos,color,geometry.attributes.uv]){
     if(!attr)continue
     attr.clearUpdateRanges()
     attr.addUpdateRange(0,count*attr.itemSize)
     attr.needsUpdate=true
   }
 }
 return {mesh,emit,attribute,commit,start:()=>{count=0}}
}

// A single depth-sorted pool for all particles. Axis vectors and centres
// are in the event's moving reference frame; no screen-space overlays.
function billows(root){
 const cap=1200,extra=handheld?480:902,map=atmosphereAtlas()
 const material=new T.MeshBasicMaterial({map,transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide})
 material.forceSinglePass=true
 const pool=layer(root,'Suspension · ash / vapour / sparks',(cap+extra)*4,material,10)
 const uv=pool.attribute('uv',2),index=[]
 for(let i=0;i<cap+extra;i++){const k=i*4;index.push(k,k+1,k+2,k,k+2,k+3)}
 pool.mesh.geometry.setIndex(index)
 const puffs=Array.from({length:cap},()=>({})),ordered=[]
 const eye=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),ahead=new T.Vector3()
 const q=new T.Quaternion(),local=new T.Quaternion()
 function start(camera){
   ordered.length=0;pool.start()
   local.copy(root.quaternion).invert()
   eye.copy(camera.position).sub(root.position).applyQuaternion(local)
   q.copy(local).multiply(camera.quaternion)
   right.set(1,0,0).applyQuaternion(q)
   up.set(0,1,0).applyQuaternion(q)
   ahead.set(0,0,-1).applyQuaternion(q)
 }
 function puff(cell,x,y,z,w,h,spin,r,g,b,alpha,floor=false){
   if(alpha<.003||w<=0||h<=0||ordered.length>=cap)return
   const d=(x-eye.x)*ahead.x+(y-eye.y)*ahead.y+(z-eye.z)*ahead.z
   if(!floor){
     if(d<=.06)return
     alpha*=smooth(.06,.41+min(w,h)*.106,d)
   }
   const v=puffs[ordered.length]
   v.cell=cell;v.x=x;v.y=y;v.z=z;v.w=w*.5;v.h=h*.5;v.spin=spin
   v.r=r;v.g=g;v.b=b;v.a=alpha;v.d=d;v.floor=floor
   v.heat=cell===4||cell===5||cell>=8
   ordered.push(v)
 }
 function commit(){
   ordered.sort((a,b)=>b.d-a.d)
   let reserve=extra
   for(const v of ordered){
     const {x,y,z,w,h,r,g,b,a,cell}=v,c=cos(v.spin),s=sin(v.spin)
     const rx=v.floor?c*w:w*(right.x*c+up.x*s)
     const ry=v.floor?0:w*(right.y*c+up.y*s)
     const rz=v.floor?s*w:w*(right.z*c+up.z*s)
     const ux=v.floor?-s*h:h*(up.x*c-right.x*s)
     const uy=v.floor?0:h*(up.y*c-right.y*s)
     const uz=v.floor?c*h:h*(up.z*c-right.z*s)
     const u=(cell%4+.007)/4,t=((cell>>2)+.007)/3
     if(v.heat&&reserve>=4&&h>.27){
       // Split only the larger flame ribbons. Sinusoidal displacement
       // increases with height; adjoining strips share their edge exactly.
       let rx0=x-ux,ry0=y-uy,rz0=z-uz
       for(let i=0;i<5;i++){
         const f=(i+1)*.2,q=(2*f-1)
         const drift=f*(.16*sin(11*f+8*v.spin+cell)+.117*cos(17*f-11*v.spin+cell*1.7))
         const rx1=x+q*ux+rx*drift,ry1=y+q*uy+ry*drift,rz1=z+q*uz+rz*drift
         const ta=t+i*.986/15,tb=t+(i+1)*.986/15
         uv.setXY(pool.emit(rx0-rx,ry0-ry,rz0-rz,r,g,b,a),u,ta)
         uv.setXY(pool.emit(rx0+rx,ry0+ry,rz0+rz,r,g,b,a),u+.2465,ta)
         uv.setXY(pool.emit(rx1+rx,ry1+ry,rz1+rz,r,g,b,a),u+.2465,tb)
         uv.setXY(pool.emit(rx1-rx,ry1-ry,rz1-rz,r,g,b,a),u,tb)
         rx0=rx1;ry0=ry1;rz0=rz1
       }
       reserve-=4
       continue
     }
     uv.setXY(pool.emit(x-rx-ux,y-ry-uy,z-rz-uz,r,g,b,a),u,t)
     uv.setXY(pool.emit(x+rx-ux,y+ry-uy,z+rz-uz,r,g,b,a),u+.2465,t)
     uv.setXY(pool.emit(x+rx+ux,y+ry+uy,z+rz+uz,r,g,b,a),u+.2465,t+.986/3)
     uv.setXY(pool.emit(x-rx+ux,y-ry+uy,z-rz+uz,r,g,b,a),u,t+.986/3)
   }
   pool.commit()
 }
 return {puff,start,commit,dispose(){map.dispose()}}
}
function clasts(root,map){
 const cap=416,rnd=seedRandom(32341),shape=new T.IcosahedronGeometry(1,1)
 const v=shape.attributes.position
 for(let i=0;i<v.count;i++){
   const x=v.getX(i),y=v.getY(i),z=v.getZ(i),j=1+.28*sin(21*x+y*13+17*z)
   v.setXYZ(i,x*j,y*j,z*j)
 }
 shape.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({roughness:.96,metalness:0,map,roughnessMap:map,normalMap:reliefMap(map),normalScale:new T.Vector2(.52,.52)})
 const rock=new T.InstancedMesh(shape,mat,cap),obj=new T.Object3D(),color=new T.Color()
 rock.frustumCulled=false;rock.receiveShadow=true;rock.name='Breccia · displaced solids'
 rock.instanceMatrix.setUsage(T.DynamicDrawUsage)
 rock.setColorAt(0,color);rock.instanceColor.setUsage(T.DynamicDrawUsage)
 const w=Float32Array.from({length:cap},()=>.63+.69*rnd())
 root.add(rock)
 function block(x,y,z,k,angle,r,g,b,squash=1){
   const i=rock.count
   if(i>=cap||k<.006)return
   obj.position.set(x,y,z);obj.rotation.set(angle+i*.4,i*17+angle*.88,angle*.66)
   obj.scale.set(k*w[i],k*.8*squash,k*(1.5-w[i]*.47))
   obj.updateMatrix();rock.setMatrixAt(i,obj.matrix);rock.setColorAt(i,color.setRGB(r,g,b))
   rock.count++
 }
 function commit(){
   rock.visible=rock.count>0
   if(!rock.visible)return
   rock.instanceMatrix.needsUpdate=rock.instanceColor.needsUpdate=true
 }
 return {block,commit,start:()=>{rock.count=0}}
}
export function hazardShapes(root){
 const map=impactTexture('mineral'),vapor=billows(root),stones=clasts(root,map)
 const mat=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3})
 const geo=layer(root,'Faults · folded soil / spatter / deposits',20880,mat,2)
 const at=geo.emit,uv=geo.attribute('uv',2)
 let lava,advect=0
 // Join nonplanar contour lines. Color is interpolated along and across the fold.
 function put(v){
   const [x,y,z,r,g,b]=v
   const i=at(x,y,z,r*1.27,g*1.27,b*1.27)
   if(mat.map===lava){
     const edge=.046*sin(x*.47+z*.51)+.025*sin(x*.36-z*1.24)
     uv.setXY(i,x*.124-advect+edge,z*.182+.039*y-.035*sin(x*.382-advect*6.28))
   }else uv.setXY(i,.39*x+.137*y,.39*z+.213*y)
 }
 function patch(a,b,c,d){put(a);put(b);put(c);put(b);put(d);put(c)}
 return {
   puff:vapor.puff,block:stones.block,patch,
   start(cam,e){
     const skin=e?.id==='volcano'?(lava??=impactTexture('lava')):map
     if(mat.map!==skin){mat.map=skin;mat.needsUpdate=true}
     advect=(e?.age||0)*.113
     vapor.start(cam);stones.start();geo.start()
   },
   commit(){vapor.commit();stones.commit();geo.commit()},
   dispose(){lava?.dispose();map.dispose();reliefMap(map).dispose();vapor.dispose();root.traverse(m=>{m.geometry?.dispose();m.material?.dispose();if(m.isInstancedMesh)m.dispose()})}
 }
}
