// Breakable harbour cargo, windbreak glazing and farm fencing. Prefabs and
// rigid fragments share vertices, including painted markings on split panels.
import {impactAt,bodyForce} from '../impactField.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {seedRandom,tau} from '../model.js'
import {roadDistance} from './geo.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {abs,min,max,sin,cos}=Math

// Shared linear-colour material maps. Use object-space cuts of the same plank
// for the intact and broken versions so the grain stays on each splinter.
function finishMap(kind,n=256){
 const bytes=new Uint8Array(n*n*4),r=seedRandom(99177)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n,v=y/n,i=(x+n*y)*4
   if(kind==='contact'){
     const d=((2*u-1)**4+(2*v-1)**4)**.25
     bytes[i]=bytes[i+1]=bytes[i+2]=255
     bytes[i+3]=Math.round(172*(1-T.MathUtils.smoothstep(d,.39,1)))
     continue
   }
   const knot=Math.hypot(1.7*sin((u-.38)*Math.PI),sin((v-.57)*Math.PI))
   const line=62*v+.41*sin(3*tau*u+.41*cos(5*tau*v))+4*Math.exp(-9*knot*knot)+.09*r()
   const worn=sin(3*tau*u+2.8*sin(tau*v))*.24+.16*sin(29*tau*v+u*3)
   let f
   if(kind==='wood'){
     f=.84+.075*sin(tau*line)+.037*cos(2*tau*line)+.064*cos(tau*line*.129)+.084*r()
     f-=.45*Math.exp(-40*knot*knot)+.108*max(0,sin(tau*line)-.78)*3
   }else{
     const scratch=sin(188*tau*v+u*13)>.982&&worn>.14
     f=.89+.087*worn+.092*r()-(scratch?.29:0)-(r()>.996?.35:0)
   }
   bytes[i]=bytes[i+1]=bytes[i+2]=min(255,255*f)
   bytes[i+3]=255
 }
 const map=new T.DataTexture(bytes,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}
// Amber route plate and white pictogram, legible on both sides of the shelter.
function routePlate(){
 const w=512,h=64,rgba=new Uint8Array(w*h*4)
 const navy=[3,15,24],white=[244,239,205],amber=[249,141,14]
 function fill(x,y,dx,dy,col){
   for(let j=y;j<y+dy;j++)for(let i=x;i<x+dx;i++){
     const p=((h-1-j)*w+i)*4
     rgba[p]=col[0];rgba[p+1]=col[1];rgba[p+2]=col[2];rgba[p+3]=255
   }
 }
 fill(0,0,w,h,navy)
 fill(410,0,102,64,amber)
 fill(15,10,49,42,white);fill(19,17,41,21,navy)
 for(const i of [20,51]){fill(i,43,8,6,navy);fill(i,52,8,5,white)}
 const type={N:[17,25,25,21,19,19,17],A:[14,17,17,31,17,17,17],V:[17,17,17,17,17,10,4],
   E:[31,16,16,30,16,16,31],T:[31,4,4,4,4,4,4],0:[14,17,17,17,17,17,14],7:[31,1,2,4,8,8,8]}
 function label(str,x,y,n,col){
   for(const c of str){
     const rows=type[c]
     for(let j=0;j<7;j++)for(let i=0;i<5;i++)if((rows[j]>>(4-i))&1)fill(x+i*n,y+j*n,n,n,col)
     x+=7*n
   }
 }
 label('NAVETTE',96,11,6,white);label('07',419,8,7,navy)
 const map=new T.DataTexture(rgba,w,h)
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0x666666,roughness:.46})
}
function library(){
 const wood=new T.MeshStandardMaterial({vertexColors:true,map:finishMap('wood'),roughness:.82})
 const enamel=new T.MeshStandardMaterial({vertexColors:true,map:finishMap('enamel'),roughness:.38,metalness:.31})
 const sign=routePlate()
 const shade=new T.MeshBasicMaterial({map:finishMap('contact',64),transparent:true,color:0x181512,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const glass=new T.MeshStandardMaterial({vertexColors:true,color:0xacedef,metalness:.11,roughness:.11,opacity:.53,transparent:true,depthWrite:false,side:T.DoubleSide})
 const items={},r=seedRandom(5378)
 const pine=[0xae7543,0xcf9958,0xc29056,0xbe814a,0xe0aa68,0xd49a5a]
 const grain=()=>pine[Math.floor(r()*pine.length)]
 let parts=[]
 function part(raw,mat,hex,x,y,z,roll=0,mass=1){
   const g=raw.index?raw.toNonIndexed():raw
   g.clearGroups()
   const c=new T.Color(hex),xyz=g.attributes.position
   const a=new T.BufferAttribute(new Float32Array(xyz.count*3),3)
   for(let i=0;i<xyz.count;i++){
     const f=mat===wood?.93+.074*sin(114*xyz.getY(i)+17*xyz.getZ(i))+.061*r():1
     a.setXYZ(i,c.r*f,c.g*f,c.b*f)
   }
   g.setAttribute('color',a)
   g.computeBoundingBox()
   const center=g.boundingBox.getCenter(V()),size=g.boundingBox.getSize(V())
   if(mat===wood){
     const uv=g.attributes.uv,U=r(),W=r()
     const upright=size.y>max(size.x,size.z)
     for(let j=0;j<uv.count;j++){
       const u=uv.getX(j),v=uv.getY(j)
       uv.setXY(j,U+(upright?v:u)*.94,W+(upright?u:v)*.51)
     }
   }
   const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),roll)
   const p=V(x,y,z).add(center.clone().applyQuaternion(q))
   g.translate(-center.x,-center.y,-center.z)
   parts.push({g,mat,p,q,mass,size})
 }
 function board(x,y,z,w,h,d,color=grain(),angle=0,mat=wood,mass=1){
   const g=mat===wood?new RoundedBoxGeometry(w,h,d,1,.007):new T.BoxGeometry(w,h,d)
   part(g,mat,color,x,y,z,angle,mass)
 }
 function save(name,material,hp,w,h,d){
   const group=new T.Group()
   group.name='可破坏 · '+material
   const shadow=new T.Mesh(new T.PlaneGeometry(w*1.67,max(.83,d*1.68)),shade)
   shadow.rotation.x=-Math.PI*.5;shadow.position.y=.004
   group.add(shadow)
   for(const m of [wood,enamel,glass,sign]){
     const gs=parts.filter(a=>a.mat===m).map(({g,p,q})=>g.clone().applyQuaternion(q).translate(p.x,p.y,p.z))
     if(!gs.length)continue
     const mesh=new T.Mesh(mergeGeometries(gs),m)
     mesh.castShadow=m!==glass;mesh.receiveShadow=true
     group.add(mesh)
     for(const g of gs)g.dispose()
   }
   items[name]={group,parts,material,hp,w,h,d}
   parts=[]
 }
 for(const s of [-1,1]){
   for(let i=0;i<5;i++)board(0,.103+i*.191,s*.412,.94,.185,.048)
   for(let i=0;i<4;i++)board(s*.445,.127+i*.237,0,.058,.231,.777)
   for(let i=0;i<2;i++){
     board((i-.5)*.834,.493,s*.461,.115,.975,.06,0xddad76)
     board(0,.069+i*.852,s*.469,.76,.118,.059,0xe3b77b)
   }
   board(0,.494,s*.461,1.012,.12,.049,0xd5aa70,.77*s)
   // Steel packing bands and a stencil on the end grain.
   board(s*.483,.49,0,.024,.946,.068,0x59636a,0,enamel,.21)
   board(s*.486,.657,-.184,.019,.113,.162,0xf2dec0,0,wood,.06)
 }
 for(let j=0;j<4;j++)board(0,.991,(j-1.5)*.217,.939,.047,.211)
 save('crate','木箱',68,1.01,1.016,1)
 for(const s of [-1,1]){
   board(s*1.13,.61,0,.145,1.31,.15,0x99633b)
   board(0,.37+(s+1)*.275,.103,2.43,.139,.062,0xc79866)
   board(s*1.13,1.27,0,.157,.044,.164,0x4b5962,0,enamel,.21)
 }
 for(let i=0;i<7;i++)board((i-3)*.294,.593,.167,.15,.99+.087*r(),.051,i%2?0xbda280:0xd4bf96,0,wood,.49)
 save('fence','木栅栏',44,2.43,1.3,.391)
 // Triangular safety glass pieces split around an off-centre stress point.
 for(let j=0;j<3;j++)for(let i=0;i<2;i++){
   const x=i*.78-.78,y=.18+j*.54
   const p=[[x,y],[x+.78,y],[x+.78,y+.54],[x,y+.54]]
   const a=x+.17+.42*r(),b=y+.141+.23*r()
   for(let k=0;k<4;k++){
     const shape=new T.Shape()
     shape.moveTo(a,b);shape.lineTo(...p[k]);shape.lineTo(...p[(k+1)%4]);shape.closePath()
     part(new T.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:false}),glass,0xffffff,0,0,-.009,0,.14)
   }
 }
 for(const s of [-1,1]){
   board(.81*s,1.1,0,.078,2.2,.094,0x3b5057,0,enamel,1.2)
   board(0,s*.836+.995,0,1.568,.049,.057,0xadc1c4,0,enamel,.6)
   board(.794*s,.043,0,.109,.081,.52,0x37464b,0,enamel,.54)
   board(0,1.137+s*.033,-.016,1.558,.017,.004,0xf5f9e6,0,enamel,.04)
 }
 board(0,1.992,0,1.55,.225,.074,0xffffff,0,sign,.65)
 board(0,2.19,-.123,1.859,.081,.791,0x405d63,0,enamel,1.64)
 board(0,2.17,-.515,1.867,.064,.027,0xea993d,0,enamel,.19)
 save('pane','玻璃',20,1.702,2.23,.19)
 // Eight curved shell panels, reinforcing hoops, painted stripe and lids.
 for(let j=0;j<8;j++){
   part(new T.CylinderGeometry(.341,.34,.971,4,1,true,j*tau/8,tau/8),enamel,0xb64728,0,.51,0,0,.89)
 }
 for(const y of [.043,.263,.749,.982])part(new T.CylinderGeometry(.354,.354,.036,24,1,true),enamel,0x563833,0,y,0,0,.36)
 for(const y of [.32,.697])part(new T.CylinderGeometry(.345,.345,.062,24,1,true),enamel,0xffc970,0,y,0,0,.15)
 for(const y of [.018,1.005])part(new T.CylinderGeometry(.347,.347,.031,24),enamel,0x87402e,0,y,0,0,.8)
 part(new T.CylinderGeometry(.053,.056,.036,12),enamel,0x35424a,.199,1.028,0,0,.08)
 save('drum','铁桶',79,.707,1.047,.707)
 board(0,0,0,.136,.023,.019,0xe7bd80,.26,wood,.034)
 items.chip=parts.pop()
 board(0,0,0,.082,.029,.012,0xd2804a,.16,enamel,.051)
 items.flake=parts.pop()
 return items
}

export function createFracture(root,world,groundAt,obstacles=[]){
 const prefabs=library(),live=new Map(),props=[],debris=[],rand=seedRandom(1981)
 const footprints=[]
 const scene=new T.Group()
 scene.name='Breakable props';root.add(scene)
 const dentShape=new T.CircleGeometry(.031,9),dentMaterial=new T.MeshBasicMaterial({color:0x2c211c,side:T.DoubleSide})
 const scarKnots=dentShape.attributes.position
 for(let i=1;i<scarKnots.count;i++)scarKnots.setY(i,scarKnots.getY(i)*(.38+rand()*.76))
 function place(key,x,z,road=false){
   const type=prefabs[key],{w,h,d}=type
   if(!road&&roadDistance(x,z)<7.35)return
   let y=groundAt(x,z)
   if(!Number.isFinite(y)||y<-.75)return
   y+=road?.018:.008
   if(z>7&&z<14.75&&x>-244&&x<-83)y=max(y,.137)
   if(obstacles.some(o=>abs(x-o.x)<(w+o.w)*.5+.03&&abs(z-o.z)<(d+o.d)*.5+.03&&
      y+h>o.y-o.h*.5&&y+.12<o.y+o.h*.5))return
   const mesh=type.group.clone()
   mesh.position.set(x,y,z)
   scene.add(mesh)
   const item={mesh,type,hp:type.hp,collider:null,marks:0,fatigue:0}
   const shape=key==='drum'?R.ColliderDesc.cylinder(h/2,w/2):R.ColliderDesc.cuboid(w/2,h/2,d/2)
   item.collider=world.createCollider(shape.setTranslation(x,y+h*.5,z))
   live.set(item.collider.handle,item)
   props.push(item)
   footprints.push({x,y:y+h*.5,z,w,h,d,get removed(){return item.collider===null||!!item.free}})
 }
 function cargo(x,z,road=false){
   place('crate',x,z,road)
   place('drum',x+1.123,z+.055,road)
   place('crate',x+2.238,z-.036,road)
 }
 cargo(-632,5.71,true)
 place('pane',-627.46,5.92,true)
 place('fence',-624.76,5.88,true)
 cargo(-582,5.74,true)
 for(const [x,z] of [[-179,11.6],[-144,11.6],[438,-888],[463,-886],[396,-897],[783,989],[1444,-625],[-1269,-716],[-1167,-11],[83,-16]]){
   cargo(x,z);place('pane',x+4.39,z+.55);place('drum',x-.31,z-1.05)
 }
 for(const [x,z] of [[-1196,-23],[1394,-605],[-1231,-742],[782,1012],[469,-855],[130,-15],[942,-14]]){
   for(let i=0;i<5;i++)place('fence',x+i*2.454,z)
 }
 function remove(i){
   const a=debris[i]
   world.removeRigidBody(a.body)
   scene.remove(a.mesh)
   debris.splice(i,1)
 }
 function scatter(item,part,point,impulse,weapon){
   while(debris.length>=94)remove(0)
   const {g,mat,p,q,size,mass}=part
   const pos=item.mesh.position.clone().add(p)
   const mesh=new T.Mesh(g,mat)
   mesh.position.copy(pos);mesh.quaternion.copy(q)
   mesh.castShadow=!mat.transparent
   scene.add(mesh)
   const force=min(48,impulse.length()),falloff=1/(1.14+pos.distanceTo(point))
   const kick=impulse.clone().normalize().multiplyScalar((1.5+force*.41)*falloff/(.58+mass))
   const intensity=mat.transparent?2.89:weapon==='vehicle'?2.22:1.34
   kick.addScaledVector(pos.clone().sub(point).normalize(),intensity*rand())
   kick.y+=.81+rand()*intensity
   const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setRotation(q)
     .setLinvel(kick.x,kick.y,kick.z).setAngvel(V(rand()*11-5,rand()*9-4,rand()*12-6))
     .setLinearDamping(.24).setAngularDamping(.76).setCcdEnabled(kick.lengthSq()>115))
   const hull=mat.transparent||item.type===prefabs.drum
   const shape=(hull&&R.ColliderDesc.convexHull(g.attributes.position.array))||
     R.ColliderDesc.cuboid(max(.016,size.x*.461),max(.016,size.y*.461),max(.016,size.z*.461))
   // Do not let adjacent split panels explosively push each other apart.
   shape.setCollisionGroups(0x00020001).setMass(mass).setFriction(.67).setRestitution(mat.transparent?.12:.32)
   world.createCollider(shape,body)
   debris.push({mesh,body,ttl:4.6+rand()*4.18})
 }
 function owns(collider){return !!collider&&live.has(collider.handle)}
 function chip(item,point,impulse,weapon){
   const {type,mesh}=item,metal=type===prefabs.drum
   const p=point.clone().sub(mesh.position)
   p.y=T.MathUtils.clamp(p.y,.03,type.h-.03)
   const normal=V()
   if(metal){
     normal.set(p.x,0,p.z).normalize()
     p.x=normal.x*.348;p.z=normal.z*.348
   }else if(abs(p.x)/type.w>abs(p.z)/type.d){
     normal.x=p.x<0?-1:1;p.x=normal.x*type.w/2
     p.z=T.MathUtils.clamp(p.z,-type.d/2,type.d/2)
   }else{
     normal.z=p.z<0?-1:1;p.z=normal.z*type.d/2
     p.x=T.MathUtils.clamp(p.x,-type.w/2,type.w/2)
   }
   if((type===prefabs.crate||metal)&&item.marks++<4){
     const mark=new T.Mesh(dentShape,dentMaterial)
     mark.position.copy(p);mark.quaternion.setFromUnitVectors(V(0,0,1),normal)
     mark.scale.x=weapon==='bat'?2.1:1.16
     mesh.add(mark)
   }
   for(let i=0;i<(metal?2:4);i++){
     const piece=metal?prefabs.flake:prefabs.chip
     const local=p.clone().addScaledVector(normal,.097)
     local.y+=(rand()-.5)*.137
     scatter(item,{...piece,p:local},point,normal.clone().multiplyScalar(min(6,impulse.length()*.29)),weapon)
   }
 }
 function damage(collider,point,impulse,amount,weapon){
   const item=live.get(collider?.handle)
   if(!item)return null
   item.hp-=amount
   const broken=item.hp<=0
   if(broken){
     live.delete(collider.handle)
     if(item.free){
       world.removeRigidBody(item.free);item.free=null
     }else world.removeCollider(collider,true)
     item.collider=null;item.mesh.visible=false
     for(const part of item.type.parts){
       if(!item.loose)scatter(item,part,point,impulse,weapon)
       else scatter(item,{...part,p:part.p.clone().applyQuaternion(item.mesh.quaternion),
           q:item.mesh.quaternion.clone().multiply(part.q)},point,impulse,weapon)
     }
   }else{
     if(item.type!==prefabs.pane)chip(item,point,impulse,weapon)
     item.hit=.12
     item.dir=impulse.x<0?-1:1
   }
   return {broken,material:item.type.material}
 }
 const sample={},load={},kick=V()
 function entrain(a){
   // Break the ground constraint and retain the original object and
   // material. Loose barrels roll and boxes collide before splitting.
   const {w,h,d}=a.type,p=a.mesh.position,drum=a.type===prefabs.drum
   live.delete(a.collider.handle);world.removeCollider(a.collider,true)
   const body=a.free=world.createRigidBody(R.RigidBodyDesc.dynamic()
     .setTranslation(p.x,p.y+h*.5,p.z).setCcdEnabled(true)
     .setLinearDamping(.13).setAngularDamping(.38))
   const shape=drum?R.ColliderDesc.cylinder(h/2,w/2):R.ColliderDesc.cuboid(w/2,h/2,d/2)
   a.collider=world.createCollider(shape.setFriction(.54).setRestitution(.14).setMass(drum?66:37),body)
   live.set(a.collider.handle,a)
   a.mesh.children[0].visible=false
   a.loose=true;a.speed=0
 }
 function transport(body,e,dt,h,m=body.mass()){
   const p=body.translation(),v=body.linvel(),f=impactAt(e,p.x,p.y-h*.5,p.z,sample)
   const g=bodyForce(f,v.x,v.y,v.z,m,h,load)
   kick.set(g.x,g.y+9.81,g.z).clampLength(0,112).multiplyScalar(m*min(dt,.077))
   if(kick.lengthSq()>.00001)body.applyImpulseAtPoint(kick,{x:p.x+.13*h,y:p.y+h*.31,z:p.z+h*.08},true)
 }
 function update(dt,player){
   const e=!player.highland&&player.hazard?.damageEnabled&&player.hazard.event
   if(e)e.loose=0
   for(const a of props){
     if(!a.collider)continue
     const p=a.mesh.position
     const r2=(p.x-player.x)**2+(p.z-player.z)**2
     a.mesh.visible=r2<58564
     if(a.free){
       if(r2>56*56||p.y< -14){
         live.delete(a.collider.handle);world.removeRigidBody(a.free)
         a.collider=a.free=null;a.mesh.visible=false;continue
       }
       const b=a.free,h=a.type.h,v=b.linvel()
       a.mesh.quaternion.copy(b.rotation())
       p.set(0,-h*.5,0).applyQuaternion(a.mesh.quaternion).add(b.translation())
       const speed=Math.hypot(v.x,v.y,v.z)
       if(a.speed-speed>7.1){
         damage(a.collider,p.clone(),V(v.x,4,v.z),200,'vehicle')
         if(e)e.broken=(e.broken||0)+1
         continue
       }
       a.speed=speed
       if(e){transport(b,e,dt,h);e.loose++}
       continue
     }
     if(e&&r2<2116){
       const f=impactAt(e,p.x,p.y,p.z,sample),fragile=a.type===prefabs.pane
       const free=a.type===prefabs.crate||a.type===prefabs.drum
       const load=max(f.structural,f.heat,fragile?f.wear:0,f.shock)
       if(free&&(f.swirl>.16||f.force>.33||f.drag>.8||f.quake>.31)&&f.shock<.67){
         entrain(a);transport(a.free,e,dt,a.type.h);e.loose++;continue
       }
       const stress=max(0,load-(fragile?.14:.29))
       a.fatigue+=stress*dt*(fragile?6:1.26)
       if(a.fatigue>1||f.shock>.67){
         kick.set(f.ax+f.fx,1+max(0,f.lift),f.az+f.fz).clampLength(4,24)
         damage(a.collider,p.clone(),kick,240,'vehicle')
         e.broken=(e.broken||0)+1
         continue
       }
     }
     if(a.hit>0){
       a.hit=max(0,a.hit-dt)
       a.mesh.rotation.z=a.dir*.028*sin(61*a.hit)*a.hit/.12
     }
   }
   for(let i=debris.length-1;i>=0;i--){
     const a=debris[i],p=a.body.translation()
     if((a.ttl-=dt)<=0||abs(p.x-player.x)>57||abs(p.z-player.z)>57||p.y< -14){remove(i);continue}
     if(e)transport(a.body,e,dt,.21)
     a.mesh.position.copy(p)
     a.mesh.quaternion.copy(a.body.rotation())
     if(a.ttl<.57)a.mesh.scale.setScalar(a.ttl/.57)
   }
 }
 function warm(w,stage){
   const sample=new T.Group()
   stage.restore(()=>scene.remove(sample))
   for(const [i,key] of ['crate','drum','pane','fence'].entries()){
     const mesh=prefabs[key].group.clone()
     mesh.position.set(w.x+7+i*2.7,.04,5.87);sample.add(mesh)
   }
   const mark=new T.Mesh(dentShape,dentMaterial)
   mark.position.set(w.x+7,1.24,5.42);sample.add(mark)
   scene.add(sample)
 }
 function disaster(x,z,r,impulse){
   for(const item of live.values()){
     const p=item.mesh.position
     if(Math.hypot(x-p.x,z-p.z)<r){
       damage(item.collider,p.clone(),impulse,140,'vehicle');break
     }
   }
 }
 return {owns,damage,update,obstacles:footprints,warm,disaster}
}
