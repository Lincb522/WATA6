// Trees and xeric plants grown once, then streamed as shared 3D specimens.
// All instances are anchored in island coordinates, including after fast travel.
import * as T from 'three'
import {foliageMaterial} from '../surfaceLight.js'
import {conifer} from './conifers.js'
import {foliageAtlas} from './foliageAtlas.js'
import {seedRandom, smooth, tau} from '../model.js'
const {sin,cos,PI}=Math
const colors=new Map()
function rgb(hex){
 if(!colors.has(hex))colors.set(hex,new T.Color(hex))
 return colors.get(hex)
}
function specimen(kind,lod,variant){
 if(kind===1||kind===2)return conifer(kind,lod,variant)
 const near=lod===0,r=seedRandom(389+87*kind)
 const points=[],colors=[],indices=[],uv=[]
 function v(x,y,z,c,k=1,tile=15,a=.5,b=.5){
   const color=rgb(c)
   colors.push(k*color.r,k*color.g,k*color.b)
   if(kind===5)uv.push(.63*x+.19*z,.52*z+.74*y)
   else uv.push(((tile&3)*256+5+a*246)/1024,((tile>>2)*256+5+b*246)/1024)
   points.push(x,y,z)
   return points.length/3-1
 }
 function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
 // A spray grows along the tangent of its supporting branch. No plane
 // faces the camera. Varying tip lift, width, yaw and tint break up repeats.
 function spray(x,y,z,angle,w,h,reach,tile,color,gain=1){
   const c=cos(angle),s=sin(angle)
   const start=v(x-s*w,y,z+c*w,color,gain*.51,tile,0,0)
   v(x+s*w,y,z-c*w,color,gain*.61,tile,1,0)
   v(x+c*reach+s*w,y+h,z+s*reach-c*w,color,gain*1.35,tile,1,1)
   v(x+c*reach-s*w,y+h,z+s*reach+c*w,color,gain*1.14,tile,0,1)
   quad(start,start+1,start+2,start+3)
 }
 const neutral=0xffffff
 if(kind===0){
   // Layered palm fronds. The two curved halves descend from a central rib,
   // with gaps between individual pinnates in both levels of detail.
   // Joined, gently fluted bark rings. Continuous normals keep the colour
   // of old leaf scars distinct from the silhouette of the trunk.
   const rings=near?39:7,sides=near?10:6
   for(let j=0;j<=rings;j++){
     const t=j/rings,base=.152+.114*(1-t)**5+.052*t**8
     for(let k=0;k<=sides;k++){
       const a=k*tau/sides
       const radius=base+.005*sin(2*a+1.23*j)+.003*sin(3*a+.34*j)+(near?.008*cos(PI*j):0)
       const shade=.94+.061*cos(14*t+.5*cos(a))+.04*sin(11*a+j*.9)
       const i=v(.55*t*t+radius*cos(a),-.43+t*7.48,radius*sin(a),0xbf9d7a,shade,0,k/sides,t)
       if(j&&k)quad(i-sides-2,i-1,i,i-sides-1)
     }
   }
   // The rough crownshaft retains the diamond-shaped attachment points of
   // the oldest fronds, with the uppermost leaf bases peeling away.
   if(near)for(let i=0;i<73;i++){
     const u=i/73,t=.78+u*.215,x=.55*t*t,y=-.43+t*7.48,a=i*2.4
     const d=cos(a),e=sin(a),w=.083+.03*u,R=.152+.04*u
     const p=v(x+d*R,y-.112,e*R,0x896348,.69)
     v(x+d*(R+.03)-e*w,y+.018,e*(R+.03)+d*w,0xb48352,.87)
     v(x+d*(R+.069+.11*u*u),y+.116,e*(R+.069+.11*u*u),0xe1b273,.96)
     v(x+d*(R+.03)+e*w,y+.018,e*(R+.03)-d*w,0xb98c5c,.73)
     quad(p,p+3,p+2,p+1)
   }
   const leaves=near?30:20
   for(let i=0;i<leaves;i++){
     const t=i/leaves,angle=i*2.39996+.34*r(),dx=cos(angle),dz=sin(angle)
     const lift=-1.28+t*3.49,span=(2.83-.81*t*t+.35*r())*(1-.75*t**9)
     const hue=[0xcacc95,0x98bf7c,0xbed276,0x94c597,0xabc787][i%5],bend=.91+.64*r()
     const twist=.43*sin(i*7.11),sweep=.45*sin(i*1.38)
     const count=near?11:5
     let prior
     for(let k=0;k<=count;k++){
       const u=k/count,reach=span*u,alt=7.03+lift*u+bend*sin(PI*u)
       const x=.55+dx*reach-dz*sweep*u*u,z=dz*reach+dx*sweep*u*u,shade=.59+.54*t+.62*u
       const edge=.48+.093*sin(PI*u),drop=.19+.27*u,rot=twist*u
       const a=v(x-dz*edge,alt-drop+rot,z+dx*edge,hue,1.03*shade,10,0,u)
       v(x,alt,z,hue,1.18*shade,10,.5,u)
       v(x+dz*edge,alt-drop*.82-rot,z-dx*edge,hue,.92*shade,10,1,u)
       if(k){quad(prior,a,a+1,prior+1);quad(prior+1,a+1,a+2,prior+2)}
       if(near&&k>1&&k<count&&i<23){
         // Separate hanging tips catch the low sun outside the main spray.
         for(const s of [-1,1]){
           const l=edge*(.58+.47*sin(PI*u))*(.97+.126*sin(i*3.71+k*1.37+s))
           const along=.17+.127*sin(k*5+s)
           const p=v(x,alt+.022,z,hue,.8*shade)
           v(x+dx*.061,alt+.024,z+dz*.061,hue,.98*shade)
           v(x+dx*along-dz*l*s,alt-drop*1.37+rot*s,z+dz*along+dx*l*s,hue,1.09*shade)
           if(s===1)indices.push(p,p+2,p+1)
           else indices.push(p,p+1,p+2)
         }
       }
       prior=a
     }
   }
   if(near)for(let i=0;i<9;i++){
     const a=i*2.39
     spray(.55,6.89,0,a,.21,-.82-.44*r(),.36,2,0xc68a44,.78)
   }
 }else if(kind===3||kind===6){
   // Multiple ellipsoidal groups of stems grow from offset crowns.
   const flowers=kind===3,n=near?(flowers?29:18):8
   for(let j=0;j<n;j++){
     const a=j*2.399,spread=.18+r()*.32
     const x=cos(a)*spread,z=sin(a)*spread,h=.8+.51*r()-.46*spread
     const leaf=flowers?[4,1,7,12,4,1,13,4][j%8]:[1,6,7,5,6,7][j%6]
     const hue=leaf===1||leaf===7?0xc7dd8d:neutral
     spray(x,-.096,z,a+.59*r(),.34+.32*r(),h,.27+.51*r(),leaf,hue,.84+.29*r())
   }
   if(near)for(let i=0;i<12;i++){
     const a=i*2.41,radius=.5+.46*r()
     spray(cos(a)*radius,-.067,sin(a)*radius,a,.23+.22*r(),.3+r()*.48,.13,6,0xdec864,.93)
   }
 }else if(kind===4){
   // Tapered waxy blades with a crease down the central vein and an
   // upturned tip. Shorter, more upright leaves emerge from the rosette.
   for(let j=0;j<29;j++){
     const a=j*2.4,t=j/29,d=cos(a),e=sin(a),w=(1.03-.71*t)*(.76+.36*r()),h=.26+t*.98
     const col=[0x83a882,0x548775,0x9eb96e,0x558f7e][j%4]
     let prior
     for(let k=0;k<=6;k++){
       const u=k/6,width=.127*(.071+sin(PI*u)**.67)*(1.1-.43*u)
       const x=d*w*u**1.39,z=e*w*u**1.39,y=-.13+h*u+.16*sin(PI*u)
       const a=v(x-e*width,y+width*.42,z+d*width,col,.33+u,11,0,u)
       v(x,y,z,col,.54+u,11,.5,u)
       v(x+e*width,y+width*.51,z-d*width,col,.41+u,11,1,u)
       if(k){quad(prior,a,a+1,prior+1);quad(prior+1,a+1,a+2,prior+2)}
       prior=a
     }
   }
   for(let i=0;i<6;i++)spray(0,-.063,0,i*2.4,.51,.32,.74,6,0xe7c575)
 }else{
   // Chipped blocks of limestone with a warm oxide seam.
   const n=near?13:6,m=near?7:4
   for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
     const u=j/m,a=i*tau/n+.17*u,w=.04+Math.pow(Math.max(0,sin(PI*u)),.32)*(.79+.32*r())
     const l=v(cos(a)*w,.63*u+.047*r()+.105*cos(a)*w-.29,sin(a)*w*.74,j===2?0xc1855a:0xf5c69b,.51+1.23*u+.26*r())
     if(j){const p=j*n+(i+1)%n;quad(l,l-n,p-n,p)}
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
export function plantGroves(parent,plants,stone,sample,leaf=foliageMaterial){
 const shadows=forestShade(parent,sample)
 const cover={side:T.DoubleSide,roughness:.86,vertexColors:true,map:foliageAtlas(),alphaTest:.29}
 const leaves=leaf(cover)
 leaves.emissive.setRGB(.005,.008,.002)
 const needles=leaf(cover)
 // Low-frequency skylight under denser conifers.
 needles.emissive.setRGB(.009,.015,.006)
 needles.roughness=.95
 needles.color.setRGB(.73,.86,.72)
 const cypress=leaf(cover)
 cypress.color.copy(needles.color)
 cypress.emissive.setRGB(.018,.034,.009)
 cypress.roughness=1
 const rock=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.94,vertexColors:true,map:stone,flatShading:true})
 const pose=new T.Object3D(),color=new T.Color()
 const groups=plants.map((row,k)=>{
   const conifers=k===1||k===2
   // Bake each tree's irregular proportions once. A fast camera pan only
   // reorders 16-float blocks, without rebuilding thousands of rotations.
   const transforms=new Float32Array(row.length*16)
   for(let i=0;i<row.length;i++){
     const p=row[i]
     p.offset=i*16;p.variant=Math.abs((p.x*4131+p.z*1327)|0)%3;p.distance2=0
     pose.position.set(p.x,p.y,p.z)
     if(conifers){
       const w=.84+.29*sin(p.a*3.38+p.x)+.19*cos(p.z*.36)
       const d=1+.16*sin(p.z*7.38)
       pose.scale.set(p.s*(.59+.48*w),p.s*(1+.17*cos(p.x*.94+p.a)),p.s*d)
       pose.rotation.set(.048*sin(p.z),p.a,.061*cos(p.x+p.a),'YXZ')
     }else{pose.scale.setScalar(p.s);pose.rotation.set(0,p.a,0,'YXZ')}
     pose.updateMatrix();pose.matrix.toArray(transforms,p.offset)
   }
   const ranges=[[111,635],[65,176,555,1100,4400],[63,173,530,1080,4400],[48,136],[58],[58,342],[45,122]][k]
   const meshes=ranges.flatMap((limit,i)=>Array.from({length:conifers&&i<3?3:1},(_,variant)=>{
     const count=Math.min(row.length,conifers?[18,92,414,2000,5600][i]:i===0?140:i===1?890:i===2?1290:5600)
     const o=new T.InstancedMesh(specimen(k,i,variant),k===5?rock:k===2?cypress:conifers?needles:leaves,count)
     o.count=0;o.frustumCulled=false;o.castShadow=i===0;o.receiveShadow=i===0
     o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.name='Island flora / '+k+' / '+i
     o.setColorAt(0,color.set(0xffffff));o.instanceColor.setUsage(T.DynamicDrawUsage)
     parent.add(o)
     return {o,count,limit,variant:conifers&&i<3?variant:-1}
   }))
   // Keep the horizon from dropping entire stands as quality changes. Each
   // instance retains its hue and orientation at every detail level.
   return {row,meshes,k,conifers,transforms,visible:[],far:[],bands:Array.from({length:18},()=>[])}
 })
 // Animate the near palm crown once per frame. Sag increases with distance
 // from the rib base, leaving the trunk and its collision volume fixed.
 const palm=groups[0].meshes[0].o,blade=palm.geometry.attributes.position
 const rest=blade.array.slice(),weights=new Float32Array(rest.length)
 blade.setUsage(T.DynamicDrawUsage)
 for(let i=0;i<rest.length;i+=3){
   const x=rest[i]-.55,y=rest[i+1]-7.03,z=rest[i+2]
   const weight=smooth(.35,3,Math.hypot(x,z,y))*smooth(-2.16,-.56,y)
   const phase=.68*x+.81*z
   weights[i]=weight;weights[i+1]=weight*sin(phase);weights[i+2]=weight*cos(phase)
 }
 // Precompute the flex modes of each specimen once. An entire stand
 // shares six near meshes per species, independent of the number of trees.
 const boughs=[]
 for(const group of groups)if(group.conifers)for(const {o,variant,limit} of group.meshes){
   if(limit>180)continue
   const pos=o.geometry.attributes.position
   pos.setUsage(T.DynamicDrawUsage)
   const origin=pos.array.slice(),flex=new Float32Array(origin.length)
   const phase=variant*2.13+group.k*.968
   for(let j=0;j<origin.length;j+=3){
     const x=origin[j],y=origin[j+1],z=origin[j+2]
     const tip=smooth(.86,9,y),h=smooth(.12,2.6,Math.hypot(x,z))
     const phi=phase+.73*x+1.35*z+.66*y
     flex[j]=tip*(.11+.042*h)
     flex[j+1]=sin(phi)*tip*h*.068
     flex[j+2]=cos(phi)*tip*h*.068
   }
   boughs.push({o,origin,pos,flex,phase})
 }
 let last=-1
 function sway(time,wind,night=0){
   cypress.emissiveIntensity=1-.83*night
   if(last===time)return
   last=time
   for(const {o,origin,pos,flex,phase} of boughs){
     if(!o.visible)continue
     const w=wind*(.63+.34*sin(time*.93+phase)),u=wind*sin(time*2.78+phase),v=wind*cos(time*2.78+phase)
     const dst=pos.array
     for(let j=0;j<origin.length;j+=3){
       const sway=flex[j]*w,flutter=flex[j+1]*u+flex[j+2]*v
       dst[j]=origin[j]+sway+.68*flutter
       dst[j+1]=origin[j+1]+flutter
       dst[j+2]=origin[j+2]-.64*sway+.36*flutter
     }
     pos.needsUpdate=true
   }
   if(!palm.visible)return
   const a=sin(time*2.67)*wind,b=cos(time*2.67)*wind,tilt=(.66+.32*sin(time*1.34))*wind
   for(let i=0;i<rest.length;i+=3){
     blade.array[i]=rest[i]+.19*weights[i]*tilt
     blade.array[i+1]=rest[i+1]+.26*(weights[i+1]*a+weights[i+2]*b)
     blade.array[i+2]=rest[i+2]-.267*weights[i]*tilt
   }
   blade.needsUpdate=true
 }
 function stream(x,z,y,range,inFront){
   const low=range<=1250
   shadows.begin()
   for(const {row,meshes,k,conifers,transforms,visible,far,bands} of groups){
     const scale=low?.74:1
     for(const m of meshes){m.o.count=0;m.distance=m.limit>1000?Math.min(3300+range*.45,m.limit):m.limit*scale}
     const cutoff=meshes[meshes.length-1].distance**2
     for(const p of row){
       const distance=(x-p.x)**2+(z-p.z)**2+(y-p.y)**2
       if(p.felled||distance>cutoff||!inFront(p.x,p.z))continue
       p.distance2=distance
       if(conifers&&distance>1210000)far.push(p)
       else if(conifers&&distance>32400)bands[Math.floor(Math.sqrt(distance)/64)].push(p)
       else visible.push(p)
     }
     // Budgets are assigned by screen relevance, never seed order. The
     // airfield windbreak is deliberately planted last in the land survey.
     if(conifers){
       visible.sort((a,b)=>a.distance2-b.distance2)
       // Exact ordering matters for close crowns. Bucket distant stands
       // front to back in 64 m bands to avoid sorting thousands on a pan.
       for(const band of bands){
         for(const p of band)visible.push(p)
         band.length=0
       }
     }
     const horizon=meshes.length-1
     for(let i=0;i<visible.length+far.length;i++){
       const nearby=i<visible.length,p=nearby?visible[i]:far[i-visible.length]
       const distance=p.distance2
       if(k<=2&&distance<54400)shadows.add(p,k)
       for(let j=nearby?0:horizon;j<meshes.length;j++){
         const m=meshes[j],o=m.o
         if(distance>m.distance*m.distance||o.count>=m.count||(m.variant!==-1&&m.variant!==p.variant))continue
         const dst=o.instanceMatrix.array,offset=o.count*16
         for(let k=0;k<16;k++)dst[offset+k]=transforms[p.offset+k]
         color.setRGB(p.l,p.l*p.g,p.l*p.b);o.setColorAt(o.count++,color)
         break
       }
     }
     visible.length=far.length=0
     for(const {o} of meshes){
       o.visible=o.count>0
       if(!o.visible)continue
       o.instanceMatrix.clearUpdateRanges();o.instanceMatrix.addUpdateRange(0,o.count*16)
       o.instanceColor.clearUpdateRanges();o.instanceColor.addUpdateRange(0,o.count*3)
       o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
     }
   }
   shadows.finish()
 }
 // A felled tree uses the same mesh, rotation and scale as its upright instance.
 const trunks=[]
 for(const {row,k,meshes,transforms,conifers} of groups)if(conifers){
   for(const p of row){
     const src=meshes[p.variant].o
     trunks.push({p,k,src,transforms})
   }
 }
 return {stream,sway,trunks}
}

// Contact and canopy penumbra are draped over the actual triangulated ground.
// Cache each patch on first approach and batch all live patches in one draw.
function forestShade(parent,sample){
 const cap=680,sides=9,n=1+sides*2,stride=2*n*3
 const cache=new WeakMap(),g=new T.BufferGeometry(),index=[],colors=[]
 const pos=new T.BufferAttribute(new Float32Array(cap*stride),3).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<cap*2;i++){
   const start=n*i
   colors.push(.013,.018,.008,i%2?.275:.61)
   for(let j=0;j<sides*2;j++)colors.push(.017,.029,.014,j<sides?(i%2?.17:.265):0)
   for(let j=0;j<sides;j++){
     const a=start+1+j,b=start+1+(j+1)%sides
     index.push(start,b,a,a,b,b+sides,a,b+sides,a+sides)
   }
 }
 g.setIndex(index);g.setAttribute('position',pos)
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 const normals=new Float32Array(pos.count*3)
 for(let i=1;i<normals.length;i+=3)normals[i]=1
 g.setAttribute('normal',new T.BufferAttribute(normals,3))
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.45,polygonOffsetUnits:-1}))
 mesh.name='Dappled root shade';mesh.frustumCulled=false;mesh.visible=false
 parent.add(mesh)
 let count=0
 function add(p,k){
   if(count===cap)return
   let patch=cache.get(p)
   if(!patch){
     patch=new Float32Array(stride)
     let j=0
     function point(x,z){
       x=p.x+x*p.s;z=p.z+z*p.s
       patch[j++]=x;patch[j++]=(sample?.(x,z)??p.y)+.021;patch[j++]=z
     }
     function spot(x,z,w,h){
       point(x,z)
       for(const q of [.36,1])for(let i=0;i<sides;i++){
         const t=i*tau/sides+p.a,r=q*(1+.14*sin(3*t)+.08*cos(5*t)),u=h*r*sin(t)
         point(x+w*r*cos(t)-.175*u,z+u)
       }
     }
     spot(.04,-.11,k===1?1.48:.94,k===1?1.83:1.29)
     if(k===0)spot(.12,-.4,1.26,1.69)
     else spot(.64,-3.1,k===1?3.86:1.47,k===1?5.9:4.6)
     cache.set(p,patch)
   }
   pos.array.set(patch,stride*count++)
 }
 return {begin(){count=0},add,finish(){
   mesh.visible=count>0;g.setDrawRange(0,count*sides*18)
   if(!count)return
   pos.clearUpdateRanges();pos.addUpdateRange(0,count*stride);pos.needsUpdate=true
 }}
}
