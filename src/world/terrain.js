// Island surface, paved network, roadsides and suspension viaduct.
// Elevations, bridge limits and junctions all come from the driving survey.
import * as T from 'three'
import {vent} from '../caldera.js'
import {basaltMaterial,calderaRim,basaltTint} from './basalt.js'
import {roadSkin} from './streetSurface.js'
import {reliefMaterial} from '../surfaceDetail.js'
import {seedRandom,smooth,tau} from '../model.js'
import {heightAt,roadDistance,roads,reserved,islets,runway,bridge} from './geo.js'
import {landcover} from './uplands.js'
import {meadow} from './meadow.js'
import {bathymetry} from './bathymetry.js'
import {plantGroves} from './groves.js'
const {sin,cos,abs,min,max,hypot,ceil,floor}=Math

function indexed(parent,name,p,uv,rgb,index,material,shadows=false){
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setIndex(index);geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,material)
 mesh.name=name;mesh.castShadow=shadows;mesh.receiveShadow=true
 parent.add(mesh)
 return mesh
}

// A finer lattice follows the roads through all districts. On a cell boundary
// the coarser face consumes the same edge vertices as its finer neighbour.
function island(parent,surface,x0,z0,x1,z1,detail,offshore=false){
 const cone=offshore&&detail,unit=cone?2:6
 const step=cone?8:offshore&&!detail&&x1-x0<940?12:24,nx=ceil((x1-x0)/step),nz=ceil((z1-z0)/step),fine=new Uint8Array(nx*nz)
 const p=[],uv=[],rgb=[],idx=[],row=nx*4+1
 const unique=new Uint32Array(row*(nz*4+1)),offset=new Uint32Array(nx*nz+1)
 const tint=new T.Color(),green=new T.Color(0x607237),rock=new T.Color(0xd9b192),forest=new T.Color(0x244f3e),sand=new T.Color(0xffcc99),summit=new T.Color(0x8c8179)
 const color=new T.Color(),cool=new T.Color(0x574f49),copper=new T.Color(0xb46b41)
 // Weathering follows a long tilted limestone bed. Short cross faults break
 // up both the skyline and the shelves. Keep port, apron and road profiles.
 const fault=(x,z)=>.5+.5*sin(.036*x-.044*z+1.24*cos(x*.012+z*.008))
 function relief(x,z,h,road){
   if(cone&&hypot(x-vent.x,z-vent.z)<221)return h
   if(h< -7||road<15||reserved(x,z))return h
   const f=fault(x,z),cut=sin(.081*z-.047*x)+.53*sin(x*.031+z*.027)+.44*sin(x*.13-z*.115)
   const lift=smooth(15,52,road)
   if(offshore){
     const run=smooth(-1,16,h)
     const tower=smooth(.16,.83,f)*(.82+.38*cut)
     const base=h+lift*run*(9+18*tower+3*cut+min(h*.14,28)*f)
     const tier=2.9*sin(base*.31-x*.014+z*.025)
     return base+run*lift*tier
   }
   if(z>9&&z<69)return h+smooth(9,17,z)*smooth(-7,-1,h)*(.52*cut+.41*f-.23)
   return h+lift*smooth(1,39,h)*(6.2*cut+f*min(h*.19,43)+4.8*cos(.31*h-.032*x))
 }
 function sample(x,z){
   const key=(x-x0)/unit+row*((z-z0)/unit)
   if(unique[key])return unique[key]-1
   const road=roadDistance(x,z,50)
   let h=heightAt(x,z)
   if(h>0&&(road<15||runway(x,z)))h=0
   else h=relief(x,z,h,road)
   const i=p.length/3
   p.push(x,h,z)
   uv.push(x/7.8+.031*h,z/7.8+.096*h)
   const patch=.47+.26*sin(.061*x+.022*z+.17*h)+.22*cos(.047*z-.017*x)+.11*cos(x*.57+z*.56)
   const strata=.5+.41*cos(.46*h+.022*z+.045*x+patch*1.8)
   const shore=smooth(0,-6,h)
   tint.set(0xbc9457).lerp(green,smooth(.06,.75,patch)).lerp(forest,smooth(-1,23,h)*(.54+.46*patch))
   tint.lerp(rock,smooth(40,140,h)*strata).lerp(summit,smooth(159,306,h)*.79)
   if(z>=9&&z<56&&abs(x)<1750)tint.lerp(copper,.56+.21*patch).lerp(sand,smooth(.06,.94,strata)*.65)
   tint.lerp(sand,max(.34*smooth(18,6,road),shore)).multiplyScalar((1.02+.46*patch+.46*strata)*(1-.69*smooth(-9,-24,h)))
   rgb.push(tint.r,tint.g,tint.b)
   unique[key]=i+1;return i
 }
 if(detail)for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const x=x0+step*(i+.5),z=z0+step*(j+.5)
   fine[i+j*nx]=cone?hypot(x-vent.x,z-vent.z)<172:roadDistance(x,z,45)<42||abs(z-32)<38&&x>=-1650&&x<=1680||z< -156&&z> -1655&&abs(x)<1560&&heightAt(x,z)>38
 }
 function cell(x,z,s){
   const a=sample(x,z),b=sample(x,z+s),c=sample(x+s,z+s),d=sample(x+s,z)
   if(max(p[3*a+1],p[3*b+1],p[3*c+1],p[3*d+1])<-25)return
   if(abs(p[3*a+1]-p[3*c+1])<abs(p[3*b+1]-p[3*d+1]))idx.push(a,b,c,c,d,a)
   else idx.push(a,b,d,b,c,d)
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const x=x0+i*step,z=z0+j*step,k=j*nx+i
   offset[k]=idx.length
   if(fine[k]){
     for(let d=0;d<step;d+=unit)for(let e=0;e<step;e+=unit)cell(x+d,z+e,unit)
   }else{
     const split=[i>0&&fine[k-1],j<nz-1&&fine[k+nx],i<nx-1&&fine[k+1],j>0&&fine[k-nx]]
     if(!split.some(Boolean)){cell(x,z,step);continue}
     const center=sample(x+step/2,z+step/2)
     let a=sample(x,z)
     for(let e=0;e<4;e++){
       const n=split[e]?4:1
       for(let l=1;l<=n;l++){
         const f=l/n
         const b=sample(x+step*(e===0?0:e===1?f:e===2?1:1-f),z+step*(e===0?f:e===1?1:e===2?1-f:0))
         idx.push(a,b,center);a=b
       }
     }
   }
 }
 offset[nx*nz]=idx.length
 const mesh=indexed(parent,'Limestone shelf',p,uv,rgb,idx,surface)
 const attrs=mesh.geometry.attributes
 for(let i=0;i<attrs.position.count;i++){
   const slope=1-attrs.normal.getY(i)
   if(slope<.044&&!cone)continue
   const x=p[3*i],h=p[i*3+1],z=p[i*3+2]
   const bed=sin(h*.21-x*.031-z*.016)+.51*cos(.086*x-.058*z)+.27*sin(h*.71)
   const seam=smooth(-.88,.98,bed)
   color.copy(cool).lerp(rock,.24+.75*seam).lerp(copper,.3*fault(x,z)).multiplyScalar(.72+.86*seam)
   tint.fromBufferAttribute(attrs.color,i).lerp(color,.9*smooth(.044,.29,slope))
   if(cone)basaltTint(tint,x,h,z,slope)
   attrs.color.setXYZ(i,tint.r,tint.g,tint.b)
 }
 if(cone){mesh.material=basaltMaterial();mesh.name='South cape · basalt and cinder beds';mesh.castShadow=true}
 return sampleTriangles(mesh.geometry,offset,x0,z0,nx,nz,step)
}

// Use the exact rendered triangles for tyre, landing gear and tree placement.
// The high-frequency mathematical height field can differ from an interpolated
// mountain slope, especially at the transition between road and open hillside.
function sampleTriangles(g,offset,x0,z0,nx,nz,step){
 const index=g.index.array,pts=g.attributes.position.array
 return (x,z)=>{
   const i=floor((x-x0)/step),j=floor((z-z0)/step)
   if(i<0||j<0||i>=nx||j>=nz)return
   const k=i+j*nx
   for(let t=offset[k];t<offset[k+1];t+=3){
     const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3
     const dx=x-pts[a],dz=z-pts[a+2]
     const ux=pts[b]-pts[a],uz=pts[b+2]-pts[a+2]
     const vx=pts[c]-pts[a],vz=pts[c+2]-pts[a+2]
     const inv=1/(ux*vz-vx*uz)
     const u=(dx*vz-dz*vx)*inv,v=(uz*-dx+ux*dz)*inv
     if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return pts[a+1]*(1-u-v)+pts[b+1]*u+pts[c+1]*v
   }
 }
}

// Subtle transverse bands in the scan give a worn lane, rubber deposits
// under the wheels, and a dusty shoulder. UVs track metres through bends.
function highway(parent){
 const p=[],uv=[],rgb=[],idx=[],pigment=new T.Color()
 const rng=seedRandom(92861)
 const posts=[]
 const asphalt=reliefMaterial(new T.MeshStandardMaterial({map:roadSkin(),roughness:1,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),'asphalt',.51)
 function stripe(a,b,c,d,left,right,lum){
   const n=p.length/3
   for(const [q,color] of [[a,left],[b,right],[c,right],[d,left]]){
     p.push(q[0],q[1],q[2])
     uv.push(q[0]/4.28,q[2]/4.28)
     pigment.set(color)
     rgb.push(pigment.r*lum,pigment.g*lum,pigment.b*lum)
   }
   idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 const junctions=new Map()
 for(const poly of roads)for(const [x,z] of poly){
   const key=x+' '+z;junctions.set(key,1+(junctions.get(key)||0))
 }
 const cross=(x,z)=>junctions.get(x+' '+z)>1
 // Shared edge normals give solid, mitred bends instead of gaps at corners.
 const edge=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);return [-dz/len,dx/len]}
 for(let l=0;l<roads.length;l++){
   const poly=roads[l],base=.013+l*.001
   const joints=poly.map((point,i)=>{
     if(i===0)return edge(point,poly[1])
     if(i===poly.length-1)return edge(poly[i-1],point)
     const a=edge(poly[i-1],point),b=edge(point,poly[i+1])
     const w=max(.56,1+a[0]*b[0]+a[1]*b[1])
     return [(a[0]+b[0])/w,(a[1]+b[1])/w]
   })
   for(let j=1;j<poly.length;j++){
     const [x,z]=poly[j-1],[X,Z]=poly[j],a=joints[j-1],b=joints[j],length=hypot(X-x,Z-z)
     function point(s,k,h){
       const f=s/length
       return [x+(X-x)*f+k*(a[0]+(b[0]-a[0])*f),base+h,z+(Z-z)*f+k*(a[1]+(b[1]-a[1])*f)]
     }
     function strip(s,e,u,v,left,right=left,h=0,lum=1){
       stripe(point(s,u,h),point(s,v,h),point(e,v,h),point(e,u,h),left,right,lum)
     }
     const gap0=cross(x,z)?8.8:0,gap1=cross(X,Z)?8.8:0
     const surface=[[0,0x7c7c7a],[1.61,0x696c6d],[2.08,0x585e63],[2.78,0x686969],[3.53,0x575c61],[4.24,0x727271],[5.83,0x8c8880],[6,0x4d4e50],[6.46,0xb9a58a]]
     for(let i=1;i<surface.length;i++){
       const [k,c]=surface[i-1],[h,d]=surface[i]
       strip(0,length,k,h,c,d);strip(0,length,-h,-k,d,c)
     }
     // Faded ivory edge lines. Stop before junctions and the apron.
     const end=length-gap1-(Z===-1040?40:0)
     for(const s of [-1,1])strip(gap0,end,s*5.42-.091,s*5.42+.091,0xffecd0,0xfdf8e6,.006,1.39)
     for(let t=gap0+1;t<end;t+=9.6){
       strip(t,min(t+3.3,end),-.087,.087,0xffdda1,0xffebb1,.007,1.49)
       if(t+5<end)strip(t+4.88,t+5,-.055,.055,0xffe590,0xffd577,.024,2.3)
     }
     // Reflective guideposts only along the outer, rural stretches.
     for(let t=gap0+14;t<end-8;t+=24){
       for(const k of [-6.68,6.68]){
         const [u,,v]=point(t,k,0)
         if(abs(v)<8||reserved(u,v)||roadDistance(u,v,8)<6.28||abs(heightAt(u,v))>.19)continue
         posts.push([u,v,Math.atan2(x-X,Z-z)])
       }
     }
     // Heat checking on the margins of older pavement.
     for(let t=gap0+4+rng()*20;t<end-4;t+=14+rng()*23){
       const sign=rng()>.5?1:-1
       let u=5.88*sign
       for(let e=0;e<6;e++){
         const v=u-sign*(.07+rng()*.27),y=t+rng()*.43-.092
         stripe(point(t,u,.004),point(t+.012*sign,u,.004),point(y+.01*sign,v,.004),point(y,v,.004),0x353339,0x29272a,1)
         u=v;t=y
       }
     }
   }
 }
 indexed(parent,'Strada litoranea',p,uv,rgb,idx,asphalt)
 return {asphalt,posts}
}

// Consolidate architecture into a few material batches without duplicating
// hundreds of thousands of transformed vertices for roadside stonework.
function architecture(parent,obstacles,posts,farms){
 const pose=new T.Object3D(),swatch=new T.Color(),parts=[[],[],[]],r=seedRandom(804)
 const concrete=new T.MeshStandardMaterial({roughness:.82})
 const iron=new T.MeshStandardMaterial({roughness:.38,metalness:.41})
 const enamel=new T.MeshStandardMaterial({roughness:.34,emissive:0xffb463,emissiveIntensity:.45})
 function box(color,x,y,z,w,h,d,rot=0,slot=0){
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(0,rot,0)
   const range=Math.abs(x-770)<10&&z>15?4000:
     w>4?1260:max(w,h,d)>1.5?570:max(w,h,d)>.12?220:85
   pose.updateMatrix();parts[slot].push([pose.matrix.clone(),color,range*range])
 }
 for(const [x,y,z,w] of farms){
   box(0xead8b6,x,y+1.3,z,w,6.2,7.6)
   box(0xb24f32,x,y+4.55,z,w+.5,.44,8.2)
   box(0xcf7250,x,y+4.98,z,w+.38,.48,5.4)
   box(0xad4830,x,y+5.39,z,w+.24,.42,2.78)
   box(0xf2d4ac,x-w*.31,y+5.38,z+.4,.7,2.22,.74)
   for(const side of [-1,1]){
     box(0x28404a,x,y+1.19,z+3.83*side,1.48,2.95,.13)
     for(const edge of [-1,1])box(0x3e6864,x+edge*w*.31,y+2.29,z+3.82*side,1.54,1.51,.12)
   }
 }
 const up=new T.Vector3(0,1,0)
 function stay(x,y,z,Y,Z,d,c){
   pose.position.set(x,(Y+y)/2,(Z+z)/2);pose.scale.set(d,hypot(Y-y,Z-z),d)
   pose.quaternion.setFromUnitVectors(up,new T.Vector3(0,Y-y,Z-z).normalize())
   pose.updateMatrix();parts[1].push([pose.matrix.clone(),c,2500*2500])
 }
 const solid=(x,y,z,w,h,d)=>obstacles.push({x,y,z,w,h,d})
 for(const [x,z,a] of posts){
   box(0xf2ebdd,x,.37,z,.119,.87,.113,a)
   box(0x303338,x,.681,z,.126,.17,.126,a,1)
   box(0xff7228,x,.689,z,.13,.067,.13,a,2)
 }
 // Low seaside stone parapet, with long views and breaks for the marina.
 for(let x=-1500;x<1559;x+=12){
   if((x>=-252&&x<-84)||(x>=756&&x<792)||abs(x+1180)<56)continue
   const X=x+6,sea=6.92
   box(0x998370,X,.104,sea,12,.348,.43)
   box(0xe5c59c,X,.291,sea,12,.079,.47)
   box(0x775a44,X,.354,sea,12,.047,.43)
   box(0xe6cea5,X,.4,sea,12,.07,.469)
   solid(X,.235,sea,12,.47,.47)
   for(let j=0;j<3;j++){
     const sx=x+4*j
     box(0xcbad87,sx,.311,sea,.54,.689,.51)
     box(0xf1d7b1,sx,.648,sea,.609,.132,.603)
     box(0x455860,sx+2,.565,sea,3.81,.043,.048,0,1)
     if(j===0)box(0xffaf41,sx,.468,sea-.265,.119,.087,.021,0,2)
   }
   // Chisel-sized joints between capstones break up the long horizon line.
   for(let i=0;i<12;i++)box(0x785f4a,x+i+r()*.104,.368,sea,.017,.145,.472)
 }
 // Cable-supported channel crossing. Pylons sit outside the traffic envelope.
 const axis=770,stone=0xe4d4bc,steel=0x40616a,red=0xc95031
 box(0x706a61,axis,-.59,420,13.1,1.18,810)
 solid(axis,-.69,420,13.1,1.05,810)
 for(let j=0;j<27;j++){
   const z=15+j*30
   for(const s of [-1,1]){
     const x=axis+6.39*s
     box(steel,x,-.69,z+15,.36,1.08,30,0,1)
     box(stone,x,.11,z+15,.38,.48,30)
     box(steel,x,.551,z+15,.093,.102,30,0,1)
     box(steel,x,.862,z+15,.159,.109,30,0,1)
     solid(x,.12,z+15,.49,1.66,30)
     for(let i=0;i<10;i++)box(steel,x,.556,z+3*i,.087,.54,.102,0,1)
     box(0xffb872,x-s*.105,.811,z,.06,.124,.29,0,2)
   }
   if(z<=195||z>=645){
     box(0xac9f8c,axis,-1.56,z,12.95,1.29,2.43)
     for(const s of [-1,1]){
       box(stone,axis+4*s,-8.1,z,1.32,14,2.24)
       box(steel,axis+4*s,-9.73,z,2.08,3.6,3.1,0,1)
       solid(axis+4*s,-8.1,z,1.68,14,2.56)
     }
   }
 }
 for(const z of [285,555]){
   for(const s of [-1,1]){
     const x=axis+s*7.66
     box(0xb35734,x,15,z,2.26,57,3)
     box(red,x,17.33,z,2.7,46.1,1.41)
     box(0xffe2b0,x,41.76,z,2.39,.91,3.2)
     box(0xff8052,x,43.63,z,.41,.37,.41,0,2)
     solid(x,15,z,2.6,57,3)
   }
   for(const y of [-4,29.68,39.13]){
     box(red,axis,y,z,15.32,2.11,1.98)
     box(0x722f23,axis,y-1,z,15.32,.28,2.32)
     solid(axis,y,z,15.32,2.11,1.98)
   }
 }
 for(const side of [-1,1]){
   const x=axis+side*6.97
   const line=z=>z<285?1.17+40*((z-105)/180)**2:z>555?1.17+40*((z-735)/180)**2:7.5+33.67*((z-420)/135)**2
   for(let z=105;z<735;z+=5){
     stay(x,line(z),z,line(z+5),z+5,.29,red)
     stay(x,-.31,z,line(z),z,.061,steel)
   }
 }
 const cube=new T.BoxGeometry(),batches=[]
 for(let i=0;i<3;i++){
   const o=new T.InstancedMesh(cube,[concrete,iron,enamel][i],parts[i].length)
   o.name=['Stonework','Bridge cables & rails','Reflectors'][i]
   o.setColorAt(0,swatch.set(0xffffff))
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.instanceColor.setUsage(T.DynamicDrawUsage)
   o.frustumCulled=false;o.castShadow=i!==2;o.receiveShadow=i!==2;parent.add(o)
   batches.push(o)
 }
 function stream(x,z,y,inFront){
   for(let i=0;i<batches.length;i++){
     const o=batches[i],row=parts[i]
     o.count=0
     for(let j=0;j<row.length;j++){
       const m=row[j][0],e=m.elements
       if(e[10]<700&&((x-e[12])**2+(y-e[13])**2+(z-e[14])**2>row[j][2]||!inFront(e[12],e[14])))continue
       o.setMatrixAt(o.count,m)
       o.setColorAt(o.count++,swatch.set(row[j][1]))
     }
     o.visible=o.count>0
     if(!o.visible)continue
     o.instanceMatrix.clearUpdateRanges();o.instanceMatrix.addUpdateRange(0,o.count*16)
     o.instanceColor.clearUpdateRanges();o.instanceColor.addUpdateRange(0,o.count*3)
     o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
   }
 }
 return {enamel,stream}
}

function seeds(obstacles,sample){
 const plants=Array.from({length:7},()=>[]),r=seedRandom(9364)
 function add(k,x,z,s,h=heightAt(x,z)){
   if(hypot(x-vent.x,z-vent.z)<134+sin(.093*x+.18*z)*9||z>vent.z&&z<1271&&abs(x-vent.x)<27)return
   plants[k].push({x,y:(sample(x,z)??h)-.036,z,s,a:r()*tau,l:.73+r()*.49,g:.86+.21*r(),b:.81+.33*r()})
 }
 // A discontinuous palm walk leaves windows onto the water. Keep the port,
 // the bridge toe and the natural arch clear for vehicles.
 for(let x=-1494;x<1550;x+=13+15*r()){
   const z=8.41+1.17*r()
   if(reserved(x,z)||abs(x-770)<33)continue
   if(r()<.8||x>-739&&x<-245){
     const scale=.74+.55*r()
     add(0,x,z,scale)
     obstacles.push({x,y:3*scale,z,w:.37,h:6.5*scale,d:.37})
   }
   for(let i=0;i<6;i++){
     const a=x+(r()-.5)*9
     if(reserved(a,z))continue
     add(i%3===1?4:3,a,z-.93+r()*1.71,.51+.73*r())
   }
 }
 // Pockets of scrub and agave between exposed ledges. Plant in loose
 // clumps so the water remains visible from a cockpit above the railing.
 for(let i=0;i<361;i++){
   const x=-1534+r()*3092,z=10.46+9*r()
   if(reserved(x,z)||abs(x-770)<20)continue
   const size=.64+.82*r()
   for(let j=0;j<7;j++){
     const u=x+(r()-.5)*8,v=z+3*r()-1.1
     const k=j<2?5:j<4?4:6
     add(k,u,v,size*(k===5?.7+1.64*r():.43+.69*r()))
   }
 }
 // Coastal outcrops below the palms and at the tide line.
 for(let j=0;j<2260;j++){
   const x=-1800+r()*3600,z=19+r()*41
   if(reserved(x,z)||abs(x-770)<16)continue
   const y=heightAt(x,z)
   if(y>-13&&y<.03)add(5,x,z,1.06+3.47*r(),y)
 }
 // Local verges are sampled along the travelled centreline instead of on
 // an axis-aligned grid. This keeps planting density stable on bends.
 for(const poly of roads)for(let j=1;j<poly.length;j++){
   const [x,z]=poly[j-1],[X,Z]=poly[j],len=hypot(X-x,Z-z)
   const dx=(X-x)/len,dz=(Z-z)/len
   for(let t=1;t<len;t+=2.55+4.8*r()){
     const k=r(),tree=k<.25,offset=(tree?10+r()*17:7.4+6*r()**2)*(r()<.5?1:-1)
     const u=x+dx*t-dz*offset,v=z+dz*t+dx*offset
     if((v>0&&v<34&&abs(u)<1640)||reserved(u,v)||roadDistance(u,v,8)<7.11)continue
     const y=heightAt(u,v)
     if(y<-.1)continue
     if(tree){
       add(r()<.67?2:1,u,v,.66+.76*r(),y)
     }else{
       add(k<.48?4:k<.64?3:5,u,v,.44+1.06*r(),y)
     }
   }
 }
 function grove(x,z,w,d,n){
   for(let j=0;j<n;j++){
     const a=x+w*r(),b=z+d*r()
     if(reserved(a,b)||roadDistance(a,b,17)<16||(b>0&&b<35))continue
     const y=heightAt(a,b)
     if(y< -12)continue
     if(y<-.23||y>136&&r()<.67){add(5,a,b,2+5*r(),y);continue}
     const stand=sin(a*.028)*cos(b*.033)+.45*sin(b*.061+a*.053)
     if(stand<-.44)continue
     const s=.63+.82*r()
     add(r()<.72?1:2,a,b,s,y)
     if(stand>.68){
       for(let i=0;i<6;i++){
         const u=a+r()*31-15,v=b+r()*31-15
         if(!reserved(u,v))add(i?1:2,u,v,s*(.72+.37*r()))
       }
     }
   }
 }
 grove(-1850,-1700,3700,1710,8050)
 // Pine and juniper along the embankment outside the airfield fence.
 for(let j=0;j<156;j++){
   const x=-1460+2970*r(),z=-1366-106*r()
   for(let i=0;i<16;i++){
     const X=x+(r()-.5)*76,Z=z+(r()-.5)*39,Y=sample(X,Z)
     if(Y>=0&&Z< -1344&&Y<115)add(r()<.84?1:2,X,Z,.76+1.35*r(),Y)
   }
 }
 for(const [x,z,w,d] of islets){
   grove(x-w,z-d,2*w,2*d,ceil(w*d/235))
   // Wind breaks along the outer shores. Umbrella crowns form a dark belt
   // below the bare limestone skyline.
   for(let j=0;j<ceil(w*d/3200);j++){
     const a=tau*r(),dist=.41+.53*r(),u=x+cos(a)*w*dist,v=z+sin(a)*d*dist
     for(let n=0;n<12;n++){
       const bx=u+(r()-.5)*87,bz=v+(r()-.5)*46
       const h=sample(bx,bz)
       if(h>0&&h<186&&!reserved(bx,bz)&&roadDistance(bx,bz,15)>12)add(n%4?1:2,bx,bz,1.01+r()*1.12,h)
     }
   }
 }
 return plants
}

export function createTerrain(parent){
 let owner=parent
 while(owner.parent)owner=owner.parent
 const limestone=owner.userData.limestone||null
 const surface=new T.MeshStandardMaterial({roughness:.91,map:limestone,vertexColors:true,bumpMap:limestone,bumpScale:.024})
 const obstacles=[]
 const tiles=[island(parent,surface,-1968,-1920,1968,96,true)]
 for(const [x,z,w,h] of islets){
   const a=ceil(w*1.23/24)*24,b=ceil(h*1.23/24)*24
   tiles.push(island(parent,surface,x-a,z-b,x+a,z+b,x===1040,true))
 }
 function sample(x,z){
   for(const tile of tiles){
     const y=tile(x,z)
     if(y!==undefined)return y
   }
 }
 function groundAt(x,z){return bridge(x,z)?0:sample(x,z)??heightAt(x,z)}
 owner.userData.soundings=bathymetry(parent)
 const {asphalt,posts}=highway(parent)
 const cape=calderaRim(parent,sample,obstacles)
 const vegetation=seeds(obstacles,sample)
 const {farms,soil}=landcover(parent,vegetation,sample,obstacles)
 const {enamel:reflectors,stream}=architecture(parent,obstacles,posts,farms)
 const plant=plantGroves(parent,vegetation,limestone,sample)
 const grasses=meadow(parent,sample,farms)
 const direction=new T.Vector3(),previous=new T.Vector3()
 let lastX=Infinity,lastZ=Infinity,lastY=Infinity,lastRange=-1,lastCone=-2
 function update(x,z,t,weather={},y=0,camera){
   // Widen the horizontal cone to include the mirror pass, nearby shadow
   // casters, and everything a camera pan could reveal before the next update.
   const range=weather.graphics?.trees??2000
   if(camera)camera.getWorldDirection(direction)
   else direction.set(0,1,0)
   const slope=abs(direction.y)
   const cone=camera&&slope<.73?cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+.34+slope*.7):-1
   if((x-lastX)**2+(z-lastZ)**2+(y-lastY)**2>=36||range!==lastRange||
      previous.distanceToSquared(direction)>.008||abs(lastCone-cone)>.05){
     lastX=x;lastZ=z;lastY=y;lastRange=range;lastCone=cone
     previous.copy(direction)
     const inv=1/max(.001,hypot(direction.x,direction.z))
     const dx=direction.x*inv,dz=direction.z*inv
     const cx=camera?.position.x??x,cz=camera?.position.z??z
     function inFront(px,pz){
       const a=px-cx,b=pz-cz,d=a*a+b*b
       return d<4900||a*dx+b*dz>=cone*Math.sqrt(d)-18
     }
     plant.stream(x,z,y,range,inFront)
     stream(x,z,y,inFront)
   }
   cape(x,z,y)
   plant.sway(t,weather.wind||0,weather.night||0)
   grasses(x,z,t,weather,y,camera)
   const wet=weather.wet||0
   asphalt.roughness=1-.64*wet
   asphalt.color.setScalar(1-.27*wet)
   surface.color.setScalar(1-.24*wet);soil.color.copy(surface.color)
   reflectors.emissiveIntensity=.18+1.96*(weather.night||0)+.61*(weather.dusk||0)
 }
 update(-650,0,0)
 return {update,obstacles,groundAt,trunks:plant.trunks,invalidateTrees(){lastX=Infinity}}
}
