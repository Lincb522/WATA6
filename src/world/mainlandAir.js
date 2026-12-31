import * as T from 'three'
import {home,origin,coordinates,offset} from './geoid.js'
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'

const {sin,cos,PI,abs,max,min,hypot,floor,round}=Math
const tau=2*PI
const ease=(a,b,x)=>{const k=min(1,max(0,(x-a)/(b-a)));return k*k*(3-2*k)}
const festival=origin(90.60,30.72),route=origin(home.lon,25)
const cream=0xffebc4,white=0xfffae7,steel=0x293b48,rope=0x483932
const palettes=[
 [0xe94128,0xffb826,0xfff2cc,0x882034],
 [0x079fbe,0x01d6b2,0xffe7bf,0x213e80],
 [0x513698,0xea487f,0xffab44,0x3a2659],
 [0xf39419,0xf85c2f,0xfeed86,0x9a3928],
 [0x1565a1,0xf2edcf,0xe64d2c,0x173960],
 [0x117965,0x83b946,0xffda43,0x184448],
 [0xcb2842,0x854174,0xffd17c,0x532951]
]
// Revolve the envelope's gore pattern from the mouth up to the parachute
// valve. A recessed seam and an expanding mid-panel catch the grazing sun.
const profile=[
 [4.85,1.86],[6.32,2.16],[7.28,2.75],[8.71,3.81],[10.4,5.19],[12.36,6.97],
 [14.49,8.61],[16.82,10.01],[19.22,11.13],[21.66,11.77],[24.01,11.96],
 [26.34,11.72],[28.49,11.14],[30.58,10.12],[32.39,8.65],[33.88,6.65],
 [34.96,4.27],[35.43,2.51],[35.54,.02]
]
function envelope(style,mobile){
 const [a,b,c,d]=palettes[style]
 const p=[],normal=[],color=[],index=[],dye=new T.Color()
 const n=20,strips=mobile?2:4
 const pattern=(i,j)=>{
   if(j===0||j===17)return d
   if(j===1||j===16)return c
   switch(style){
     case 0:return j===5||j===13?b:j===6||j===12?c:i%4<2?a:b
     case 1:return (i+floor(j/3))%4===0?c:i%2?a:b
     case 2:return j<5?d:j<8?b:j<11?c:j<14?b:a
     case 3:return abs(j-9)+abs(i%5-2)*2<4?a:i%5===0?c:b
     case 4:return j<6?c:j<11?(i+floor(j/2))%2?b:a:b
     case 5:return (i+floor(j/2))%5<2?c:i%2?b:a
     default:return (j===4||j===14)?c:(i+j/4|0)%5<2?a:b
   }
 }
 for(let i=0;i<n;i++)for(let j=0;j<profile.length-1;j++){
   dye.setHex(pattern(i,j))
   const start=p.length/3
   for(let k=0;k<=strips;k++){
     const s=k/strips,u=(i+s)*tau/n,ripple=sin(PI*s)
     const tint=(.77+.23*ripple)*(.78+.22*ease(1,10,j))
     for(const row of [j,j+1]){
       const [y,r]=profile[row],q=r*(1-.018*(1-ripple))
       p.push(q*cos(u),y,q*sin(u))
       color.push(dye.r*tint,dye.g*tint,dye.b*tint)
       const e=profile[max(0,row-1)],f=profile[min(row+1,profile.length-1)]
       const gradient=(e[1]-f[1])/(f[0]-e[0]),v=u-.13*cos(s*PI)
       const inv=1/hypot(1,gradient)
       normal.push(cos(v)*inv,gradient*inv,sin(v)*inv)
     }
     if(k){const h=start+2*k;index.push(h-2,h-1,h,h,h-1,h+1)}
   }
 }
 const g=new T.BufferGeometry()
 for(const [key,data] of Object.entries({position:p,normal,color}))g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 g.setIndex(index)
 return g
}
function basket(){
 const g=new Stonework()
 g.box(0x90633e,0,0,0,2.11,1.22,1.64)
 for(let i=0;i<6;i++)g.box(i%2?0xc28c50:0xd6a363,0,i*.19-.49,0,2.16,.135,1.71)
 for(const x of [-1,1])for(const z of [-.78,.78]){
   g.rod(rope,[x,-.65,z],[x,.74,z],.128)
   g.rod(steel,[x,.71,z],[x,2.67,z],.046)
   g.rod(rope,[x,2.64,z],[x*1.34,4.94,z*1.59],.037)
   g.rod(rope,[x,2.71,z],[x*2.61,8.72,z*3.73],.027)
 }
 g.box(0x48342b,0,.644,0,2.31,.18,1.88)
 g.box(steel,0,2.61,0,2.18,.11,1.76)
 for(const e of [-1,1]){
   g.column(0x775944,e*.43,2.65,0,.56,.244,.269)
   g.column(steel,e*.43,3.11,0,.124,.28,.27)
   g.oval(e>0?0xb33638:0x1d706e,e*.49,.956,0,.34,.56,.29,9,6)
   g.oval(0xffca46,e*.49,1.506,.03,.327,.37,.306,9,6)
   for(const s of [-1,1]){
     g.oval(0x9fbe63,e*.49+.129*s,1.569,.266,.087,.092,.081)
     g.oval(0x191f2b,e*.49+.129*s,1.572,.323,.051,.068,.048)
   }
 }
 return g
}
function celebration(root,high,mobile){
 const field=new T.Group();field.name='纳木错 · 高原热气球节';root.add(field)
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78})
 const flame=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide})
 const meshes=[]
 function instances(name,g,n,m){
   const mesh=new T.InstancedMesh(g,m,n)
   mesh.name=name;mesh.count=0;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   field.add(mesh);meshes.push(mesh)
   return mesh
 }
 const holder=new T.Group(),size=mobile?30:51
 const silk=palettes.map((_,k)=>instances('热气球 · 拼幅 '+k,envelope(k,mobile),10,mat))
 const basketMesh=instances('吊篮与索具',basket().finish(holder,mat,'basket').geometry,size,mat)
 const jets=new Stonework()
 for(const e of [-1,1]){
   jets.column(0x69c8ff,e*.43,0,0,.49,.18,.25)
   jets.column(0xffdf8d,e*.43,.42,0,1.03,.25,.14)
   jets.column(0xff8c37,e*.43,1.4,0,.93,.14,.02)
 }
 const burn=instances('燃烧器',jets.finish(holder,flame,'burn').geometry,size,flame)
 // Place the nearest three on opposite sides of the incoming flight
 // line. Empty space down the middle lets a pilot pass between them.
 const starts=[[3520,-254,5440,1.31],[3330,-611,5506,1.17],[3020,-84,5314,1.44],
   [2630,-795,5369,1.39],[2442,411,5592,1.09],[2130,-462,5210,1.16],[1528,-917,5545,1.31]]
 const r=seedRandom(30551),list=[]
 for(let i=0;i<size;i++){
   const a=i*2.39,radius=460+2140*r()
   const [x,z,y,s]=starts[i]||[radius*cos(a),radius*sin(a),4813+876*r(),.88+.6*r()]
   list.push({...coordinates(festival,x,z),y,s,i,
     phase:r()*tau,style:i%palettes.length,spin:r()*tau,level:0,checked:-1})
 }
 const obj=new T.Object3D()
 const write=m=>{obj.updateMatrix();m.setMatrixAt(m.count++,obj.matrix)}
 return (w,weather,dist)=>{
   field.visible=!!w&&dist<16800
   if(!field.visible)return
   const t=w.time||0,night=weather.night||0
   mat.emissive.setRGB(.038+.033*night,.018+.011*night,.011)
   flame.color.setScalar(2.88+night*2.74)
   for(const m of meshes)m.count=0
   for(const a of list){
     const [u,v]=high.local(a)
     const phase=.023*t+a.phase
     const x=u+58*sin(phase),z=v+41*cos(phase*.73)
     if(a.checked!==(high.version??0)){
       a.checked=high.version??0
       a.level=4718
       for(let i=0;i<8;i++){
         const a0=i*PI/4
         a.level=max(a.level,high.ground(u+76*cos(a0),v+63*sin(a0))||0)
       }
     }
     const cycle=t*(.39+.012*(a.i%7))+a.phase
     const lift=23*sin(cycle*.11)+7.56*sin(cycle*.243)
     const level=max(a.level,high.ground(x,z)||0)
     const y=max(a.y,level+106)+lift
     const distance=hypot(w.x-x,w.y-y,w.z-z)
     if(distance>14800)continue
     const s=a.s*(1-ease(11200,14800,distance))
     obj.position.set(x,y,z);obj.scale.setScalar(s)
     obj.rotation.set(.013*sin(cycle*.42),a.spin+.083*sin(phase),.015*cos(phase*2),'YXZ')
     write(silk[a.style])
     if(distance<6800)write(basketMesh)
     const heat=ease(.55,.91,sin(cycle))
     if(heat>.01&&distance<6800){
       obj.translateY(3.235*s)
       obj.scale.y=s*heat*(.83+.1*sin(33*cycle))
       write(burn)
     }
   }
   for(const m of meshes){
     m.visible=m.count>0
     if(m.visible)m.instanceMatrix.needsUpdate=true
   }
 }
}

// A second level of detail for a scene without the local airport. When
// the terminal is loaded, the exact same airframe (gear up) flies here.
function regional(){
 const m=new Stonework(),navy=0x1c4471
 for(const [x,X,r,R] of [[-26,-12,.16,2.77],[-12,17,2.77,2.77],[17,21.3,2.77,2.52],[21.3,24,2.52,1.3],[24,24.96,1.3,.2]])
   m.rod(white,[x,0,0],[X,0,0],r,R,18)
 for(const e of [-1,1]){
   const p=(x,y,z)=>[x,y,z*e]
   m.face(0xe7e9e8,p(5,-.8,1),p(-7,.76,24),p(-10,.76,24),p(-7,-.8,1))
   m.face(0x319cb8,p(-7,.76,24),p(-9,3.26,25),p(-10,3.26,25),p(-10,.76,24))
   m.face(0xbfcdd2,p(-16,1,0),p(-22,2,9),p(-24,2,9),p(-22,1,0))
   m.rod(navy,p(.2,-2.36,9),p(5,-2.36,9),1.26,1.7,12)
   m.rod(steel,p(5,-2.36,9),p(5.13,-2.36,9),1.48,1.48,12)
   m.box(navy,1,.27,2.72*e,29,.54,.17)
   m.face(navy,p(20.43,1.52,1.98),p(22.33,.81,1.79),p(22.99,.71,.05),p(20.7,1.84,.05))
 }
 m.face(navy,[-11,1,0],[-20,9.76,0],[-23,9.76,0],[-21,1,0])
 m.face(0x19b4c5,[-17,5,.01],[-20,8.71,.01],[-22,7.5,.01],[-20,4,.01])
 return m.finish(new T.Group(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),'航班 · 支线机')
}
function cruise(root,high,mobile){
 const fleet=new T.Group();fleet.name='北向航路 · 过境客机';root.add(fleet)
 let scene=root
 while(scene.parent)scene=scene.parent
 const airport=scene.getObjectByName('WA • cabin')
 const cabin=airport?new T.Mesh(airport.geometry.clone(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.58})):regional()
 const lamp=new Stonework()
 for(const s of [-1,1]){
   lamp.oval(s<0?0xff3139:0x31f4a2,-6.16,.52,17.77*s,.66,.38,.48)
   lamp.oval(0xf8ffff,2.53,-.8,3*s,.56,.48,.4)
 }
 const lights=lamp.finish(new T.Group(),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),'航班 · 航行灯',false)
 const count=mobile?3:4,steps=mobile?28:54
 const jets=Array.from({length:count},(_,i)=>{
   const g=new T.Group()
   g.add(cabin.clone(),lights.clone());g.name='WA '+(731+i*47)
   fleet.add(g)
   return g
 })
 // Two camera-facing strips with a dense centre and transparent edges.
 // Each sample is the wake left behind the engine at an earlier time.
 const ribbon=new T.BufferGeometry(),index=[]
 const pts=new T.BufferAttribute(new Float32Array(count*2*3*(steps+1)*3),3).setUsage(T.DynamicDrawUsage)
 const rgba=new T.BufferAttribute(new Float32Array(count*2*3*(steps+1)*4),4).setUsage(T.DynamicDrawUsage)
 const normals=pts.clone()
 ribbon.setAttribute('position',pts);ribbon.setAttribute('color',rgba);ribbon.setAttribute('normal',normals)
 for(let k=0;k<count*2;k++)for(let j=0;j<steps;j++)for(let e=0;e<2;e++){
   const a=k*(steps+1)*3+j*3+e
   index.push(a,a+1,a+3,a+3,a+1,a+4)
 }
 ribbon.setIndex(index)
 const trails=new T.Mesh(ribbon,new T.MeshBasicMaterial({
   transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide
 }))
 trails.material.forceSinglePass=true
 trails.name='高空凝结尾迹';trails.frustumCulled=false
 fleet.add(trails)
 const eye=new T.Vector3(),side=new T.Vector3(),heading=new T.Vector3()
 function update(w,weather,cam,geo){
   fleet.visible=!!w&&abs(geo.lat-26.41)<1.68&&abs(geo.lon-home.lon)<.32
   if(!fleet.visible)return
   for(const plane of jets)plane.visible=false
   let shown=0,drawn=0
   const [px,pz]=offset(route,geo.lon,geo.lat),t=w.time||0
   const daylight=1-.89*(weather.night||0)-.17*(weather.storm||0)
   const haze=.75-.36*(weather.cover||0)-.21*(weather.rain||0)
   function crossing(x,z,y,a,k){
     if(shown>=count||z< -328000||z>3400)return
     const [X,Z]=high.local(coordinates(route,x,z))
     const d=hypot(w.x-X,w.y-y,w.z-Z)
     if(d>20200||d<290)return
     const floor=high.ground(X,Z)
     if(floor>y-1200)return
     const fade=ease(290,730,d)*(1-ease(14300,20200,d))
     const model=jets[shown++],pitch=.014+.004*sin(t*.17+k)
     const scale=airport?1.49:1.13
     model.visible=true
     model.position.set(X,y,Z)
     model.rotation.set(.014*sin(t*.15+k),-a,pitch,'YXZ')
     model.scale.setScalar(scale*fade)
     if(y<8650||daylight<.14)return
     const u=cos(a),v=sin(a)
     heading.set(u,0,v)
     if(cam?.position)eye.subVectors(cam.position,model.position)
     else eye.set(w.x-X,w.y-y,w.z-Z)
     side.crossVectors(heading,eye)
     if(side.lengthSq()<.01)side.set(0,1,0)
     side.normalize();eye.normalize()
     for(const e of [-1,1]){
       let id=drawn++*(steps+1)*3
       for(let i=0;i<=steps;i++){
         const f=i/steps,s=51+6320*f*f
         const rough=sin(.037*t+.017*s+k)+.64*sin(k+s*.043)
         const drift=rough*(.44+5*f)+f*f*68
         const spread=(9.37+f*f*8)*e+drift
         const x=X-s*u-spread*v,z=Z-s*v+spread*u
         const yy=y-2.6-42*f*f+sin(.013*s+t*.061)*(1.33+f*6.5)
         const opacity=fade*max(0,daylight)*haze*ease(0,.106,f)*(1-ease(.29,1,f))*(.91+.08*rough)
         const width=3.04+22*f+rough*f*4.4
         for(let edge=-1;edge<=1;edge++){
           const q=edge*width
           normals.setXYZ(id,eye.x,eye.y,eye.z)
           pts.setXYZ(id,x+side.x*q,yy+side.y*q,z+side.z*q)
           rgba.setXYZW(id,1.15,1.17,1.25,edge===0?opacity:0)
           id++
         }
       }
     }
   }
   // Geographic tracks don't follow the camera. Repeated slots are
   // separated by >2x the drawing radius. Wrap always happens out of sight.
   for(const [x,y,speed,offset,k] of [[-2230,10280,244,-7320,0],[3880,11230,-231,11920,1]]){
     const z0=t*speed+offset
     const z=z0+round((pz-z0)/42200)*42200
     crossing(x,z,y,Math.sign(speed)*PI/2,k)
   }
   // East-west airways cross the northbound track above the 9550 m cruise.
   const nearest=round((pz+4100)/23600)
   for(let j=nearest-1;j<=nearest+1;j++){
     const z=j*23600-4100,sign=j%2?-1:1
     const start=t*sign*241+sin(j*1.321)*12840-4310
     const x=start+round((px-start)/52600)*52600
     crossing(x,z,10830,sign>0?0:PI,29+j)
   }
   ribbon.setDrawRange(0,drawn*steps*12)
   if(drawn){pts.needsUpdate=true;rgba.needsUpdate=true;normals.needsUpdate=true}
   trails.visible=drawn>0
 }
 return update
}

export function mainlandAir(root,high,mobile=false){
 const world=new T.Group();world.name='高原空域';root.add(world)
 let show,airways
 function update(w,weather={},cam){
   world.visible=!!w&&!w.warm&&!weather.submerged
   if(!world.visible)return
   const geo=high.pos(w)
   const distance=hypot((geo.lon-festival.lon)*festival.east,(geo.lat-festival.lat)*festival.north)
   if(distance<16800)show??=celebration(world,high,mobile)
   show?.(w,weather,distance)
   if(!airways&&abs(geo.lon-home.lon)<.32&&abs(geo.lat-26.41)<1.68)airways=cruise(world,high,mobile)
   airways?.(w,weather,cam,geo)
 }
 update.dispose=()=>{
   world.removeFromParent()
   const assets=new Set()
   world.traverse(m=>{if(m.isMesh){assets.add(m.geometry);assets.add(m.material);if(m.isInstancedMesh)assets.add(m)}})
   for(const asset of assets)asset.dispose()
   world.clear()
 }
 return update
}
