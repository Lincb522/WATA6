// Procedural approach towns, not a survey of individual structures.
// All anchors are geographic. Draw instances in the current local frame,
// never integrate a previous frame's origin delta into their positions.
import * as T from 'three'
import {origin,coordinates,home} from './geoid.js'
import {gateways} from './continent.js'
import {streetKit} from './traffic.js'
import {seedRandom} from '../model.js'

const {max,min,abs,sin,cos,hypot,PI,floor}=Math
const clamped=x=>min(1,max(0,x)),smooth=x=>{const t=clamped(x);return t*t*(3-2*t)}
const milk=0xdedbce,slate=0x454951,steel=0xb2b9bc,asphalt=0x565957
const roofs=[0x874b40,0xb3694a,0xc28c65,0x666e76,0x673f3c,0x485c6b,0xbc7457,0x8c5f48]
const stucco=[0xd9bb97,0xa2816b,0xe3d3b4,0xd6bd96,0xada9a1]
const pick=(r,list)=>list[floor(list.length*r())]

function pitched(g,x,y,z,w,d,h,c){
 // Two roof slopes and a solid gable at each end. A wider eave
 // casts a dark band over the face of the plastered storeys.
 const l=x-w/2,r=x+w/2
 for(const e of [-1,1]){
   const a=z+e*d/2
   const A=[l,y,a],B=[r,y,a],C=[r,y+h,z],D=[l,y+h,z]
   if(e>0)g.face(c,A,B,C,D)
   else g.face(c,B,A,D,C)
   const X=x+e*(w/2-.96)
   g.face(0xc5b299,[X,y,a],[X,y+h,z],[X,y,z],[X,y,z-e*d/2])
 }
}
function poplar(g,x,z,s,r){
 // Tapered, irregular leaf clumps with a darker understorey.
 const tint=pick(r,[0x3d5c33,0x507440,0x4d6336,0x405d36,0x687634,0x415d47])
 const radius=s*(.24+.13*r())
 const rings=[]
 for(let k=0;k<6;k++){
   const a=k*PI/3
   const q=radius*(.85+.33*r()),u=q*cos(a),v=q*sin(a)
   rings.push([[x+.54*u,s*.14,z+.54*v],[x+u,s*(.47+.16*r()),z+v],[x+.47*u,s*.892,z+.47*v]])
 }
 for(let k=0;k<6;k++){
   const a=rings[k],b=rings[(k+1)%6]
   g.face(0x314931,a[0],a[1],b[1],b[0])
   g.face(tint,a[1],a[2],b[2],b[1])
   g.face(tint,a[2],[x,s,z],[x,s,z],b[2])
 }
}
function shelter(mode,silhouette=false){
 const g=streetKit(),glint=streetKit(),r=seedRandom(mode*1777+7)
 const w=21+mode*4,d=17+mode*2,levels=[2,3,2,4][mode],h=levels*3.45
 const roof=pick(r,roofs)
 g.box(pick(r,stucco),0,h*.5-2,0,w,h+4,d)
 g.box(slate,0,h-.21,0,w+1.2,.57,d+1.4)
 pitched(g,0,h,0,w+2,d+2,2.93+.55*mode,roof)
 g.box(roof,0,h+2.97+.55*mode,0,w+2,.56,.81)
 g.box(0x81665c,-w*.32,h+2,2,1.47,4.9,1.84)
 for(const e of [-1,1]){
   const edge=e*(d*.5+.085)
   if(silhouette){
     g.box(0x43505a,0,h*.53,edge,w*.83,h*.37,.36)
     if(e===1)glint.box(0xffbd76,0,h*.5,edge+.28,w*.62,1.86,.5)
     continue
   }
   for(let i=0;i<levels;i++){
     const y=2.14+i*3.4
     g.box(0x444e52,0,y,edge,w*.85,1.57,.28)
     for(let j=-2;j<=2;j++){
       g.box(milk,j*w*.18,y,edge,1.09,1.66,.41)
       if(r()<.27)glint.box(0xffd89e,(j+.5)*w*.18,y,edge*1.021,1.77,1.16,.36)
     }
   }
   if(e===-1)continue
   g.box(0x92604b,0,2,edge+1.97,w*.78,6.1,4.7)
   g.box(0x5d7278,0,5.29,edge+2,w*.82,.55,5.35)
 }
 return [g,glint]
}
function parcel(){
 const g=streetKit(),glint=streetKit()
 const r=seedRandom(8288)
 for(const x of [-65,10]){
   g.box(0xc6c7b9,x,5,0,63,21,117)
   g.box(0x596574,x,13,0,65,3.4,119)
   for(let i=-1;i<=1;i++){
     const z=i*39
     pitched(g,x,15.7,z,65,39,4.6,0x8098a9)
     for(let j=-2;j<=2;j++){
       const t=x+j*12
       g.box(0xafd0d2,t,18.8,z,2.87,1.8,17)
       if(i===1)g.box(0x324557,t,5,58.7,7.4,9.55,.52)
     }
   }
   for(const e of [-1,1])for(let i=-3;i<=3;i++){
     const z=i*15
     g.box(0x416276,x+e*31.69,4.6,z,.74,9,8.4)
     glint.box(0xffdfbb,x+e*32.1,11,z,.55,.94,8.2)
   }
 }
 for(let j=0;j<4;j++)for(let k=0;k<6;k++){
   const stack=1+floor(r()*3)
   for(let s=0;s<stack;s++){
     const c=pick(r,[0x7b3832,0x738185,0x284b6a,0x275e65,0xcc734b])
     g.box(c,72+j*5,1.57+s*3.1,16*k-43,4.74,3.07,14.6)
   }
 }
 for(let i=-1;i<=1;i++){
   const z=27*i
   g.rod(steel,[61,-3,z],[61,26,z],8.64,12)
   g.rod(0x9d5340,[61,24,z],[61,26,z],8.83,12)
   g.rod(0x636669,[61,26,z],[61,29.53,z],4,12)
 }
 return [g,glint]
}
function windmill(){
 const g=streetKit(),blades=streetKit(),glint=streetKit()
 // 132 m hub and three swept, twisted 66 m blades.
 const ring=(y,a)=>[cos(a)*(5.2-y*.02),y,sin(a)*(5.2-y*.02)]
 for(let i=0;i<10;i++){
   const a=i*PI/5,b=a+PI/5
   g.face(0xecece2,ring(-5,a),ring(132,a),ring(132,b),ring(-5,b))
 }
 g.rod(0x9a4d44,[0,20,0],[0,23,0],4.88,10)
 g.rod(0xe4e6e0,[0,132,-9],[0,132,6],4.57,10)
 glint.box(0xf8280f,0,137,-5,2.12,2.43,2.57)
 blades.rod(milk,[0,0,-2.2],[0,0,5.1],4.35,10)
 for(let k=0;k<3;k++){
   const a=k*2*PI/3
   const pt=(u,v,z)=>[u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),z]
   let prev
   for(const [h,w,bend] of [[2.8,1.42,0],[11,3.5,.86],[32,2.88,1.35],[52,1.76,2.89],[56,1.56,3.45],[66,.39,5.57]]){
     const line=[pt(bend-w,h,-.34),pt(bend+w,h,.5),pt(bend,h,.92)]
     if(prev){
       const color=h===56?0xb44b3b:0xe7e9e1
       for(let j=0;j<3;j++)blades.face(color,prev[j],line[j],line[(j+1)%3],prev[(j+1)%3])
     }
     prev=line
   }
 }
 return [g,glint,blades]
}
function canopy(){
 const g=streetKit(),r=seedRandom(634)
 let previous
 for(let i=0;i<10;i++){
   const x=i*9-40,z=7*r()-3.5
   const h=13+r()*10,d=6+r()*4
   const line=[[x,-1,z-d*.68],[x,9,z-d],[x,h,z],[x,11,z+d],[x,-1,z+d*.73]]
   if(previous){
     const colors=[0x345035,pick(r,[0x62813e,0x57743d]),pick(r,[0x416342,0x4a6933]),0x344629]
     for(let k=0;k<4;k++)g.face(colors[k],previous[k],previous[k+1],line[k+1],line[k])
   }
   previous=line
 }
 return g
}
function cropRows(){
 const g=streetKit()
 // Follow the irrigation banks with unequal lengths, avoiding repeated
 // rectangular badges at the same pitch along the entire flight path.
 const bank=t=>[[-.42+.051*sin(5*t),0,t-.5],[.34+.094*sin(4*t),0,t-.42-.05*t]]
 const runs=[.0,.29,.32,.53,.66,1],tints=[0xdbdfca,0x82905b,0xf3e3c8,0xd8cfa1,0xe4e7dc]
 for(let i=0;i<tints.length;i++){
   const [a,b]=bank(runs[i]),[c,d]=bank(runs[i+1])
   g.face(tints[i],a,b,d,c)
 }
 return g
}
function hedgerow(){
 const g=streetKit(),r=seedRandom(1600)
 for(let i=0;i<8;i++){
   const x=i*10-35,z=(r()-.5)*11
   const s=13+9*r()
   g.box(0x584534,x,1,z,1.61,10,1.61)
   poplar(g,x,z,s,r)
 }
 return g
}
function pad(){
 const g=streetKit()
 g.face(0xffffff,[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5])
 return g
}

function sectors(mobile){
 const stations=[]
 const fieldTints=[0x5c743e,0x878654,0x6c8144,0x9b905f,0x505e34,0x8b7f50,0x9c8f4a,0x5c6d3a]
 for(let i=0;i<50;i++){
   const r=seedRandom(928717+i*8191)
   const lat=25.018+i*.0371+r()*.007
   const distance=min(...gateways.map(c=>abs(c.lat-lat)*c.ref.north))
   const detour=distance<3560
   // The broad river runs east of this route. Every branch starts on the
   // western verge and bends into fields well beyond the city footprints.
   const work=i%4===2,farm=i%5===1
   const west=detour?4120+2900*r():i%3===0?430+350*r():980+5200*r()
   const center=origin(home.lon-west/home.east,lat)
   const items=[],angle=(r()-.5)*.51,u=cos(angle),v=sin(angle)
   function place(kind,x,z,a=0,width=1,depth=1,color,alt=0,scale=1){
     const dx=x*u-z*v,dz=x*v+z*u,pt=coordinates(center,dx,dz)
     if(pt.lon>home.lon-(kind==='yard'?.00016:.00076))return
     if(gateways.some(c=>abs(c.lat-pt.lat)*c.ref.north<2380&&abs(c.lon-pt.lon)*c.ref.east<2440))return
     items.push({...pt,kind,a:angle+a,width,depth,color,alt,scale})
   }
   const large=work||i%3===0,count=large?6:4
   // Timbers, lanes and homes share a slightly skewed courtyard grid.
   for(let b=-2;b<=1;b++){
     const z=(b+.5)*105,extent=count*65
     place('yard',0,z,0,extent+9,102,pick(r,[0xb6a087,0xada48d,0x9d937f]),.96)
     place('yard',0,z-52.5,0,extent+10,10,asphalt,1.53)
     for(let j=0;j<count;j++){
       const x=(j-(count-1)*.5)*65
       if(j%2===0)place('yard',x-32,z,PI/2,98,7,asphalt,1.6)
       if(work&&b<0&&j<4)continue
       for(const side of [-1,1]){
         if(r()<.22)continue
         const size=.72+r()*.62
         place('home'+floor(r()*4),x+r()*11,z+side*(22+r()*6),side>0?0:PI,size,size,undefined,0,size)
       }
       if((b+j)%3===0)place('trees',x+15,z-2)
     }
   }
   if(work){
     place('yard',-64,-103,0,229,169,0x696e71,1.75)
     place('wh',-64,-103,0,1,1,undefined,1.81)
   }
   for(let j=0;j<(mobile?7:11);j++){
     const x=(j%2===0?-1:1)*(331+(j%3)*106),z=(j/2|0)*186-389
     place('crops',x,z,.16*sin(i*.85+j*3.4),174+r()*132,112+48*r(),pick(r,fieldTints),.72)
     for(let k=-1;k<=1;k++)place('trees',x+76*k,z+83,.017*r())
   }
   // Feeder lanes end at the through road. Sample terrain at regular
   // intervals rather than stretching a flat decal over the valley.
   const dx=(home.lon-center.lon)*center.east/u
   if(!detour){
     const length=dx-count*32.5-19,n=max(1,Math.ceil(length/135)),span=length/n
     for(let j=0;j<n;j++){
       const x=count*32.5+span*(j+.5)
       place('yard',x,0,0,span+1,14,asphalt,1.36)
       if(j%3===1)place('trees',x,23)
       if(!mobile&&i%2===1&&j%5===1){
         place('home1',x-18,-38)
         place('home3',x+29,-38)
       }
     }
   }
   if(farm){
     for(let j=0;j<(mobile?6:9);j++){
       const x=-1130-356*(j%3),z=(floor(j/3)-1)*410+114*(j%3)
       place('turbine',x,z,.46+sin(i)*.83)
       place('yard',x,z,0,52,52,0xaeaa9c,1.06)
       if(j%3!==2)place('yard',x-178,z+57,-.31,374,11,0x938b75,1.07)
     }
   }
   const radius=max(...items.map(o=>hypot((o.lon-center.lon)*center.east,(o.lat-center.lat)*center.north)))+240
   stations.push({center,items,radius,version:-1})
 }
 return stations
}

export function airCorridor(scene,high,mobile=false){
 const root=new T.Group();root.name='北向航路 · 农镇与风场';scene.add(root)
 const panels=[],matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide})
 const light=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
 const ground=matte.clone();ground.polygonOffset=true;ground.polygonOffsetFactor=-1;ground.polygonOffsetUnits=-1
 let towns,groups,previous,spin=0
 const dummy=new T.Object3D(),tint=new T.Color(),matrix=new T.Matrix4(),sight=new T.Frustum(),test=new T.Sphere()
 function batch(name,source,n,material=matte){
   const m=new T.InstancedMesh(source.mesh(),material,n)
   m.count=0;m.name=name;m.frustumCulled=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(m);panels.push(m)
   return m
 }
 function init(){
   towns=sectors(mobile)
   const base=mobile?14:22
   const pair=([s,g],name,count)=>[batch(name,s,count),batch(name+' · 灯',g,count,light)]
   const turbine=windmill()
   groups={yard:[batch('乡间支路',pad(),base*92,ground)],crops:[batch('农田',cropRows(),base*15,ground)],
     belt:[batch('农田树冠',canopy(),base*82)],trees:[batch('防风林带',hedgerow(),base*82)],
     wh:pair(parcel(),'转运中心',base),turbine:pair(turbine,'风场',base*9),
     rotor:[batch('叶轮',turbine[2],base*9)]}
   for(let j=0;j<4;j++){
     groups['home'+j]=pair(shelter(j),'民居 '+(j+1),base*32)
     groups['roof'+j]=pair(shelter(j,true),'屋脊 '+(j+1),base*32)
   }
 }
 function submit(type,night,color){
   dummy.updateMatrix()
   const meshes=groups[type]
   for(let k=0;k<meshes.length;k++){
     const m=meshes[k]
     if(m.count>=m.instanceMatrix.count||k&&!night)continue
     if(color!=null)m.setColorAt(m.count,tint.setHex(color))
     m.setMatrixAt(m.count++,dummy.matrix)
   }
 }
 function update(w,weather={},cam){
   root.visible=false
   if(!w||w.warm||weather.submerged)return
   const pos=high.pos(w)
   const now=w.time||0
   if(previous!==undefined)spin+=min(.16,max(0,now-previous))*(.63+.38*(weather.wind??.3))
   previous=now
   if(abs(pos.lon-home.lon)>.37||pos.lat<24.91||pos.lat>27.21)return
   if(!towns)init()
   for(const m of panels)m.count=0
   const night=max(weather.night||0,(weather.dusk||0)*.54)
   light.color.setScalar(night*2.2)
   const maxDist=(mobile?18500:28900)*(1-.45*(weather.fog||0)-.2*(weather.rain||0))
   const clear=w.y-high.ground(w.x,w.z),alt=clamped(clear/2000)
   const far=maxDist*(.36+.64*alt)
   const frustum=cam?.isCamera
   if(frustum)sight.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem)
   // Lazy terrain sampling: cache relative to absolute anchors until the
   // DEM changes. A world-origin shift only changes the drawing transform.
   const version=high.version??0
   for(const town of towns){
     const [x,z]=high.local(town.center)
     const d=hypot(w.x-x,w.z-z)
     if(d>far+town.radius)continue
     if(frustum){
       test.center.set(x,125,z);test.radius=town.radius+210
       if(!sight.intersectsSphere(test))continue
     }
     if(town.version!==version){
       for(const o of town.items){
         const [X,Z]=high.local(o)
         o.y=high.ground(X,Z)
         if(o.kind==='crops'||o.kind==='yard'){
           // A single level quad both buried and floated on valley slopes.
           // Fit the tangent plane, suppressing sites that cross a ravine.
           const c=cos(o.a),s=sin(o.a),u=o.width*.5,v=o.depth*.5
           const west=high.ground(X-c*u,Z-s*u),east=high.ground(X+c*u,Z+s*u)
           const south=high.ground(X-s*v,Z+c*v),north=high.ground(X+s*v,Z-c*v)
           const gx=(east-west)/o.width,gz=(south-north)/o.depth
           if(max(abs(gx),abs(gz))>.12||max(abs(west+east-2*o.y),abs(north+south-2*o.y))>4.8)o.y=0
           o.pitch=-Math.atan(gz);o.bank=Math.atan(gx)
         }
       }
       town.version=version
     }
     for(const o of town.items){
       if(!(o.y>0))continue
       const [X,Z]=high.local(o),dist=hypot(w.x-X,w.z-Z)
       if(dist>far)continue
       const range=hypot(dist,max(0,w.y-o.y))
       // Keep uncollided scenery beyond the reachable driving envelope.
       // Fade from the terrain before a low pass reaches the structure.
       const wind=o.kind==='turbine',near=wind?420:310
       if(range<near)continue
       const fade=smooth((range-near)/425)*smooth((far-dist)/2490)
       if(fade<.004)continue
       if(frustum){
         test.center.set(X,o.y+(wind?120:8),Z)
         test.radius=wind?157:o.kind==='yard'||o.kind==='crops'?max(o.width,o.depth)*.75:o.kind==='wh'?134:62
         if(!sight.intersectsSphere(test))continue
       }
       const y=o.y+o.alt
       dummy.position.set(X,y,Z)
       dummy.rotation.set(o.pitch||0,-o.a,o.bank||0,'YXZ')
       dummy.scale.set(o.width*fade,fade*o.scale,o.depth*fade)
       let kind=o.kind
       if(range>(mobile?2450:3870)){
         if(kind==='trees')kind='belt'
         else if(kind.startsWith('home'))kind='roof'+kind[4]
       }
       submit(kind,night>.06,o.color)
       if(wind){
         dummy.position.set(X-sin(o.a)*7*fade,y+132*fade,Z+cos(o.a)*7*fade)
         dummy.rotation.z=spin+o.lat*625.43
         submit('rotor',false)
       }
     }
   }
   for(const m of panels){
     m.visible=m.count>0
     if(!m.visible)continue
     m.instanceMatrix.needsUpdate=true
     if(m.instanceColor)m.instanceColor.needsUpdate=true
     root.visible=true
   }
 }
 update.dispose=()=>{
   root.removeFromParent()
   for(const m of panels){m.dispose();m.geometry.dispose()}
   matte.dispose();light.dispose();ground.dispose()
 }
 return update
}
