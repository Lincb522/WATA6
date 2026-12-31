import * as T from 'three'
import {shoalFloor} from './swim.js'
import {seedRandom} from '../model.js'

const {min,max,sin,cos,PI,hypot,floor}=Math
// Build a small tropical fish along the X axis. A swept elliptical body,
// bands, paired forked fins and black eyes share the same instance buffer.
function butterfly(){
 const xyz=[],rgb=[],faces=[]
 const vertex=(x,y,z,c)=>{
   xyz.push(x,y,z);rgb.push(c.r,c.g,c.b)
   return xyz.length/3-1
 }
 const rings=[[-.47,.038,.016],[-.37,.096,.046],[-.22,.187,.074],[-.16,.211,.085],[-.063,.238,.104],[.15,.221,.1],[.227,.178,.087],[.31,.105,.061],[.43,.029,.023],[.46,.003,.003]]
 const dark=new T.Color(0x111c29),gold=new T.Color(0xffc246),pale=new T.Color(0xfff7d1)
 for(let i=0;i<rings.length;i++){
   const [x,h,d]=rings[i]
   for(let j=0;j<12;j++){
     const s=j*PI/6,q=vertex(x,h*cos(s),d*sin(s),i===3||i===6?dark:i===5?pale:gold)
     if(!i)continue
     const b=j===11?q-11:q+1
     faces.push(q-12,b-12,q,q,b-12,b)
   }
 }
 for(const sign of [-1,1]){
   faces.push(vertex(-.357,sign*.018,0,gold),vertex(-.64,sign*.153,0,gold),vertex(-.53,-sign*.03,0,pale))
   faces.push(vertex(.061,.05,sign*.079,pale),vertex(-.198,-.025,sign*.221,gold),vertex(.023,-.089,sign*.091,pale))
   const p=vertex(.293,.045,sign*.082,dark)
   for(let i=0;i<8;i++){vertex(.293+.026*cos(i*PI/4),.045+.026*sin(i*PI/4),sign*.081,dark);faces.push(p,p+1+i,p+1+(i+1)%8)}
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(faces);geo.computeVertexNormals()
 return geo
}
function life(scene,root){
 const shadow=new T.Color(),helper=new T.Object3D()
 const add=(geo,mat,count)=>{
   const mesh=new T.InstancedMesh(geo,mat,count)
   mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(mesh)
   return mesh
 }
 const fishes=add(butterfly(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),96)
 const fan=add(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial(),720)
 const coral=add(new T.CylinderGeometry(.37,1,1,5),new T.MeshLambertMaterial(),1700)
 const colors=[0xdb784f,0xff965b,0x8a515d,0x9c8139,0x188d81,0x425654]
 const hues=[0xfffceb,0x93dffa,0xffb77c,0xf2f3ef]
 const write=(mesh,k,x,y,z,size,tall,wide,yaw,pitch,roll=0)=>{
   helper.position.set(x,y,z);helper.scale.set(size,tall,wide)
   helper.rotation.set(roll,yaw,pitch,'YXZ')
   helper.updateMatrix();mesh.setMatrixAt(k,helper.matrix)
 }
 let last=''
 function bed(x,z){
   const X=Math.round(x/8),Z=Math.round(z/8)
   if(last===X+','+Z)return
   last=X+','+Z
   let n=0,arms=0
   for(let i=X-3;i<=X+3;i++)for(let j=Z-3;j<=Z+3;j++){
     const rng=seedRandom((i*7919+j*5527)|0)
     const u=(i+rng()-.5)*8,v=(j+rng()-.5)*8
     const base=shoalFloor(scene.userData.soundings,u,v)
     if(base< -28||base> -11.94)continue
     const color=colors[floor(rng()*colors.length)]
     const amp=.59+rng()*.78
     // Forked antlers catch light above the flatter colonies. Build
     // seeded patches once when the diver enters a new eight-metre cell.
     const hue=shadow.setHex(rng()>.5?0xffad85:0xe87966)
     const ox=u+.85*amp,oz=v+.57*amp
     for(let j=0;j<7;j++){
       const a=j*2.4,h=(.39+rng()*.49)*amp,len=h*.5
       const tilt=.15+rng()*.92,dx=-sin(tilt)*cos(a)*len,dz=sin(tilt)*sin(a)*len
       write(coral,arms,ox+dx,base+cos(tilt)*len,oz+dz,.058,h,.057,a,tilt)
       coral.setColorAt(arms++,hue)
       for(let k=0;k<3;k++){
         const f=.7+k*.43
         write(coral,arms,ox+f*dx,base+cos(tilt)*len*f+.111*amp,oz+f*dz,.038,h*.47,.038,a+sin(k),tilt*.43-.3)
         coral.setColorAt(arms++,hue)
       }
     }
     for(let k=0;k<14;k++){
       const side=k*2.38,r=(k<1?0:rng()*.71)*amp
       const light=shadow.setHex(k?color:0x3a514b).multiplyScalar(k?.77+rng()*.82:1)
       const span=(k?.12+.29*rng():.79)*amp
       write(fan,n,u+cos(side)*r,base+(k?.14+rng()*.47:-.04)*amp,v+sin(side)*r,span,k?.044+.052*rng():.4,span*.78,side,.15-.39*rng(),k?.32*(rng()-.5):0)
       fan.setColorAt(n++,light)
     }
   }
   coral.count=arms;coral.instanceMatrix.needsUpdate=true
   if(coral.instanceColor)coral.instanceColor.needsUpdate=true
   fan.count=n;fan.instanceMatrix.needsUpdate=true
   if(fan.instanceColor)fan.instanceColor.needsUpdate=true
 }
 return w=>{
   const {x,y,z,time:t}=w
   bed(x,z)
   let n=0
   const u=floor(x/13),v=floor(z/13)
   for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
     const at=sin(i*7+j*4.924),ct=t*.186+at*32
     for(let k=0;k<10;k++){
       const phi=ct+.18*sin(k*7.44)
       const s=k*.54+at*9,angle=phi+PI*.5
       const px=i*13+6.5+5*cos(phi)+1.84*sin(s*5)
       const pz=j*13+6.5+5*sin(phi)+1.57*cos(s*3)
       const r=hypot(px-x,pz-z)
       const ground=shoalFloor(scene.userData.soundings,px,pz)
       const py=max(ground+.25,-11.85-.83*cos(phi+s)+.17*sin(t+s))
       if(r>15||py> -10.64)continue
       const size=(.374+.184*cos(s)) *min(1,(15-r)*.44)*min(1,max(0,r-.73))
       const yaw=-angle+.18*sin(t*8.7+s)
       write(fishes,n,px,py,pz,size,size,size,yaw,.13*sin(t+s))
       fishes.setColorAt(n++,shadow.setHex(hues[(k+Math.abs(i))%4]).multiplyScalar(.84+.23*cos(t*4+s)))
     }
   }
   fishes.count=n;fishes.instanceMatrix.needsUpdate=true
   if(fishes.instanceColor)fishes.instanceColor.needsUpdate=true
 }
}
export function swimReef(scene){
 const root=new T.Group(),waterTint=new T.Color()
 root.name='Free dive · lagoon schools and coral'
 root.visible=false;scene.add(root)
 let animate,bedMaterial
 return (w,camera,weather)=>{
   const level=w?.foot&&w.swimming&&w.aqua?.dip>.05?w.seaY-camera.position.y:0
   if(root.visible&&level<=.025)bedMaterial?.color.setRGB(1,1,1)
   root.visible=level>.025
   if(!root.visible)return 0
   bedMaterial??=scene.getObjectByName('Lagoon · submerged terrace')?.material
   bedMaterial?.color.setRGB(2.32,.79,.98)
   animate??=life(scene,root)
   animate(w)
   waterTint.setHex(0x17788a).multiplyScalar((1-weather.night*.75)*(.98-.36*weather.cover))
   scene.fog.color.copy(waterTint)
   scene.fog.density=.059+.019*weather.rain+.012*weather.night
   scene.background=waterTint
   return level
 }
}
