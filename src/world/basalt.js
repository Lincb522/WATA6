import * as T from 'three'
import {vent,fade,throat,width} from '../caldera.js'
import {seedRandom} from '../model.js'
import {reliefMaterial,aggregate,reliefMap} from '../surfaceDetail.js'
import {impactTexture} from '../impactTexture.js'
import {handheld} from '../handheld.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {abs,min,max,sin,cos,hypot,atan2,exp}=Math
const scoria=new T.Color(0x4c4140),ash=new T.Color(0x8a7870),oxide=new T.Color(0xb96238),dark=new T.Color(0x292935),sulfur=new T.Color(0xffc668)
export function basaltTint(c,x,h,z,slope){
 const u=vent.x-x,s=z-vent.z,r=hypot(u,s)
 if(r>192)return
 const a=atan2(u,s),seam=sin(.341*h+.045*s+.082*u+sin(.114*u+.059*s)*1.84)
 const cut=.5+.5*sin(a*13+sin(3*a+.044*r)*1.16+.071*r)
 const grit=sin(.731*s-.31*u)+.62*cos(.286*s+.513*u)
 const k=fade(190,133,r+9*grit)
 let bed=0
 if(s>0)for(let j=0;j<3;j++)bed=max(bed,fade(2.42,.76,abs(u-throat(s,j))/width(s,j)))
 const tint=stone.copy(scoria).lerp(ash,.14+.32*cut+.18*seam+.1*grit)
 tint.lerp(oxide,fade(.1,.98,seam)*(.16+.36*fade(27,71,h)))
 tint.lerp(dark,.84*bed)
 tint.lerp(sulfur,fade(31,15,r)*fade(.04,.86,.32+grit*.28)*.65)
 tint.multiplyScalar((.54+cut*.48+grit*.195)*(1-.51*slope))
 c.lerp(tint,max(k,bed*.95*fade(177,155,r)))
}
const stone=new T.Color()
export function basaltMaterial(){
 const rock=impactTexture('mineral')
 return new T.MeshStandardMaterial({map:rock,vertexColors:true,normalMap:reliefMap(rock),
   normalScale:new T.Vector2(.93,.93),roughnessMap:rock,roughness:1})
}
// Polygonal cooling joints, tilted strata and broken rock fans grow out of
// the mountain's actual triangles. Keep the drainage gullies unobstructed.
export function calderaRim(parent,ground,obstacles){
 const rand=seedRandom(882144),obj=new T.Object3D(),tone=new T.Color()
 const material=reliefMaterial(new T.MeshStandardMaterial({map:aggregate('granite')}),'granite',.67)
 const near=new T.Group()
 parent.add(near);near.name='South cape · fumaroles and basalt fans'
 const loose=new T.DodecahedronGeometry(1,0)
 const joints=new T.CylinderGeometry(.79,1.08,2,6,1,false).toNonIndexed()
 for(const g of [loose,joints]){
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     p.setXYZ(i,x+.16*z*y,y+.34*x-.17*z+.11*cos(8*x+2*z),z-.26*x*y)
   }
   g.computeVertexNormals()
 }
 for(const [shape,n,columns] of [[joints,handheld?510:1030,true],[loose,handheld?1310:2850,false]]){
   const rocks=new T.InstancedMesh(shape,material,n)
   rocks.name=columns?'Basalt colonnades':'Cinders and fallen scoria'
   let count=0
   for(let k=0;count<n&&k<n*3;k++){
     const theta=6.283*rand(),radius=columns?22+rand()*117:13+rand()*150
     const apron=!columns&&k%4===0
     const x0=vent.x+(apron?rand()*120-60:cos(theta)*radius),z0=vent.z+(apron?127+rand()*38:sin(theta)*radius)
     const w=(columns?.91+rand()*1.6:.23+rand()**2*1.82)*fade(185,148,radius)
     const m=columns?4+rand()*9:3+rand()*6
     const spin=rand()*6.283,band=rand()
     for(let i=0;i<m&&count<n;i++){
       const shift=(i-m*.5)*w*1.5
       const x=x0+cos(spin)*shift+(rand()-.5)*w,z=z0+sin(spin)*shift+(rand()-.5)*w
       const h=ground(x,z),s=z-vent.z,u=vent.x-x
       if(h==null||h<(columns?6:.021)||hypot(u,s)<18||s>160||s< -153||abs(u)>185)continue
       if(s>0&&[0,1,2].some(j=>abs(u-throat(s,j))<width(s,j)+w*1.47))continue
       const r=w*(.58+.72*rand())*(apron?.49:1),height=r*(columns?1.24+rand()*1.61:.48+.54*rand())
       obj.position.set(x,h-.36*height,z)
       obj.rotation.set((rand()-.43)*.49,spin+rand()*.38,(rand()-.52)*.36)
       obj.scale.set(r,height,r*(.57+.54*rand()))
       obj.updateMatrix();rocks.setMatrixAt(count,obj.matrix)
       tone.set(0x554c49).lerp(ash,band*.6).lerp(oxide,.14*rand()).multiplyScalar(.58+rand()*.86)
       rocks.setColorAt(count++,tone)
     }
   }
   rocks.count=count;rocks.receiveShadow=true;rocks.castShadow=true;near.add(rocks)
 }
 // Low roadside survey instruments. Thick piers have corresponding colliders.
 const parts=[]
 function piece(geometry,hex,x,y,z,rx=0,ry=0,rz=0){
   const g=geometry.index?geometry.toNonIndexed():geometry,c=new T.Color(hex)
   g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z)
   const color=new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
   for(let i=0;i<color.count;i++)color.setXYZ(i,c.r,c.g,c.b)
   g.setAttribute('color',color);parts.push(g)
 }
 const box=(c,x,y,z,w,h,d,...angles)=>piece(new T.BoxGeometry(w,h,d),c,x,y,z,...angles)
 const post=(c,x,y,z,r,h)=>piece(new T.CylinderGeometry(r,r,h,9),c,x,y,z)
 const X=vent.x+11.7,Z=1232,Y=ground(X,Z),steel=0x71767a,pale=0xdfded1,paint=0xed632b,night=0x172330
 box(steel,X,Y+.15,Z,1.8,.48,1.51)
 box(pale,X,Y+1.11,Z,1.24,1.59,.87)
 for(let j=0;j<6;j++)box(night,X,Y+.73+j*.067,Z+.442,.92,.027,.013)
 box(steel,X,Y+1.919,Z,1.34,.12,1.04)
 post(steel,X,Y+3.52,Z,.071,3.3)
 for(let j=0;j<4;j++)post(paint,X,Y+3+j*.58,Z,.074,.29)
 box(steel,X,Y+2.64,Z+.6,1.92,.92,.095,-.62)
 for(let j=0;j<7;j++)box(0x163c65,X-.786+.262*j,Y+2.674,Z+.65,.244,.84,.024,-.62)
 box(steel,X+.6,Y+4.27,Z,1.32,.056,.069)
 post(pale,X+1.1,Y+4.28,Z,.109,.48)
 for(let j=0;j<7;j++)post(pale,X-.01,Y+5.13+j*.051,Z,.165,.021)
 obstacles.push({x:X,y:Y+1.13,z:Z,h:2.12,d:1.24,w:1.6})
 for(let side of [-1,1])for(let i=0;i<6;i++){
   const x=vent.x+side*(12.8+i*3.6),z=1238.9+.051*(x-vent.x),y=ground(x,z)
   box(steel,x,y+.38,z,.13,.94,.16)
   box(pale,x,y+.72,z,3.61,.23,.087,0,-.051)
   box(night,x,y+.666,z+.045,3.59,.035,.021,0,-.051)
   box(paint,x,y+.8,z+.082,.226,.105,.021)
   obstacles.push({x,y:y+.42,z,w:3.59,h:.87,d:.23})
 }
 const rack=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.58}))
 rack.castShadow=rack.receiveShadow=true;near.add(rack)
 return (x,z,y)=>{near.visible=hypot(x-vent.x,z-vent.z,y)<950}
}


// Frame the skyline only while stopped at the turnout. Release immediately
// on free look, and blend back to chase as the player accelerates.
export function overlookLens(d,f){
 const w=d?.world
 if(!w||w.highland||w.foot||d.manual||d.watch||d.view!==1||w.wreck||w.boarding||d.region!=='mesa')return
 const mix=fade(26,5,hypot(w.x-vent.x,w.z-vent.z-180))*fade(.65,.97,-sin(w.a))*fade(5,.5,abs(d.speed))
 if(!mix)return
 const active=w.hazard?.event?.id==='volcano'
 const k=d.zoom||1
 const cam=[2.27*k,2.1*k,7.45*k],at=[1.69*k,(active?3.56:3.21)*k,0]
 for(let i=0;i<3;i++){
   f.cam[i]+=(cam[i]-f.cam[i])*mix
   f.at[i]+=(at[i]-f.at[i])*mix
 }
 f.fov+=(68-f.fov)*mix
}
