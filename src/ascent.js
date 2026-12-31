import {buildSteps} from './regionPrep.js'
import * as T from 'three'
import {group,PI,tau,clamp,smooth,sin,cos,seedRandom} from './model.js'
import {field} from './expeditionArt.js'
import {plate,preparePlates} from './topography.js'
import {reliefMap} from './surfaceDetail.js'
import {hardware,placePart,motorPower} from './separation.js'
import {buildStage} from './separationArt.js'
import {buildLaunchPart} from './launchStack.js'
import {shipBells,crewBells} from './orbiterArt.js'

// Exhaust is layered around the individual bell mouths, not the stack axis.
// The hot core has a series of shock cells. A translucent underexpanded
// plume widens in the thinning air, fading before the edge of the geometry.
function exhaust(parent,bells,cold){
 const root=group(parent),layers=[]
 const pulse=new T.Color(),base=new T.Color()
 const colors=cold?[0x71aaff,0x9de6ff,0xfffcf2]:[0xff4b17,0xffad3d,0xfff9c7]
 for(let j=0;j<3;j++){
   const material=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,
     depthWrite:false,forceSinglePass:true,blending:T.AdditiveBlending,fog:false,toneMapped:false})
   base.set(colors[j])
   const shell=field(root,material,14,38,(u,v)=>{
     const a=u*tau
     const cell=Math.pow(.5+.5*cos((v*4.8+.2)*tau),2.4)
     const edge=1+.147*sin(v*14+3*a)*v+.118*sin(v*36+5*a)*v-.139*cell
     const width=(.96-.19*j)*(.82+.257*sin(PI*v))*(.05+.95*(1-v)**.51)*edge
     const density=(1-v)**(1.1+j*.287)*(.65+.32*cell+.23*sin(21*v+a)**2)
     pulse.copy(base).multiplyScalar(density*(1.35+.488*j))
     return [-v,cos(a)*width,sin(a)*width,pulse,u,v]
   })
   shell.receiveShadow=false;shell.frustumCulled=false
   const pipes=bells.map(([x,y,z,r],i)=>{
     const plume=i?shell.clone():shell
     if(i)root.add(plume)
     plume.position.set(x+.022,y,z)
     return {plume,r}
   })
   layers.push({pipes,material})
 }
 return (time,power,vacuum,clearance=Infinity)=>{
   root.visible=power>.005&&clearance>.2
   if(!root.visible)return
   for(let i=0;i<3;i++){
     const {pipes,material}=layers[i]
     const wide=1+vacuum*[3.67,1.49,.69][i]
     material.opacity=[.185,.448,.872][i]*Math.sqrt(power)*(1-vacuum*[.37,.31,.245][i])
     for(let j=0;j<pipes.length;j++){
       const {plume,r}=pipes[j]
       const flicker=.952+.084*sin(time*45+3*i+.912*j)+.041*cos(time*82+i+j*3)
       const length=Math.min(clearance,(cold?18:23)*r*power*flicker*[1,.731,.473][i])
       const spread=wide*r*(.31+.85*Math.sqrt(power))
       plume.scale.set(length,spread,spread)
       plume.rotation.x=time*(2.9+i)+j*2.31
     }
   }
 }
}

// Short, radial jets blow the attachment bolts clear. Every particle has a
// closed-form trajectory so moving a replay cursor produces the same puff.
function vent(parent,part,map){
 const {radius:r,length,role,side}=part,puffs=[],node=group(parent)
 const rnd=seedRandom(937+Math.round(100*length))
 const pair=!!side,collar=role==='core'
 for(let j=0;j<14;j++){
   const theta=j*tau/14+rnd()*.19,sign=j%2?1:-1
   const material=new T.SpriteMaterial({transparent:true,map,rotation:theta,depthWrite:false,
     color:0xdde7ef,blending:j%3?T.NormalBlending:T.AdditiveBlending})
   const o=new T.Sprite(material)
   node.add(o)
   const x=collar?length*.5+(part.event===2?.521:.889):sign*length*(pair?.308:.221)
   const dy=collar?cos(theta):pair?.31*cos(theta):1
   const dz=collar?sin(theta):pair?-side:.38*sin(theta)
   const speed=1.53+2.61*rnd()
   puffs.push({o,theta,x,dy,dz,speed,start:rnd()*.174,base:.47*rnd()+.36})
 }
 return age=>{
   node.visible=age>-.022&&age<1.07
   if(!node.visible)return
   for(const {o,theta,x,dy,dz,speed,start,base} of puffs){
     const a=age-start
     o.visible=a>=0&&a<.84
     if(!o.visible)continue
     const d=speed*a+r
     o.position.set(x+(collar?.36:cos(theta))*a,dy*d,dz*d)
     o.scale.setScalar(.18+4.31*base*a)
     o.material.opacity=.87*(1-smooth(.04,.81,a))
     o.material.rotation=theta+a
     o.material.color.setRGB(1,.42+.481*smooth(.015,.174,a),.125+.863*smooth(.027,.181,a))
   }
 }
}
function steam(parent){
 const r=seedRandom(611);
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,64);
 g.addColorStop(0,'#ffffff');g.addColorStop(.43,'#ffffffb7');g.addColorStop(.73,'#ffffff59');g.addColorStop(1,'#ffffff00');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const map=new T.CanvasTexture(c),clouds=group(parent);
 const puffs=Array.from({length:88},(_,i)=>{
   const m=new T.SpriteMaterial({map,depthWrite:false,transparent:true,rotation:r()*tau});
   const o=new T.Sprite(m);clouds.add(o);
   return [o,r(),r(),r(),i*tau/88];
 });
 const ember=new T.Color(0xffac45)
 const update=(t,held=false)=>{
   clouds.visible=held||t>-.52&&t<7.8;
   if(!clouds.visible)return;
   for(const [o,a,b,c,dir] of puffs){
     const age=held?(t+5.9*a)%5.9:t+.52-1.15*a,dt=Math.max(0,age),f=smooth(0,1.57,dt);
     const R=2+dt*(2.1+b*8),size=1.86+dt*(3.41+c*3);
     o.position.set(R*sin(dir),-2.24+.17*dt*dt+f*8.83*c,R*cos(dir));
     o.scale.set(size,size*.82,1);
     o.material.opacity=smooth(0,.31,age)*(1-smooth(1.85,6.12,age))*.884;
     o.material.color.setRGB(.42+.494*c,.47+.434*c,.51+.415*c).lerp(ember,.87*(1-f));
   }
 };
 update.map=map;return update
}
function* build(scene){
 yield* preparePlates(['grit'])
 const root=group(scene),grit=plate('grit')
 const materials={
   shell:new T.MeshStandardMaterial({vertexColors:true,roughness:.544,metalness:.127,roughnessMap:grit,
     normalMap:reliefMap(grit),normalScale:new T.Vector2(.115,.115),side:T.DoubleSide}),
   seam:new T.MeshStandardMaterial({vertexColors:true,roughness:.326,metalness:.659,side:T.DoubleSide})
 }
 const lamp=new T.PointLight(0xffa353,0,29,1.8),payload=group(root),vapor=steam(root)
 const stack={}
 payload.add(lamp)
 for(const id of Object.keys(hardware)){
   const kit=stack[id]={root:group(root),parts:[]}
   for(const desc of hardware[id]){
     const construct=id==='shuttle'?buildStage:buildLaunchPart
     const part=yield* construct(kit.root,{...desc},materials)
     part.burst=vent(part.node,part,vapor.map)
     if(part.role==='heavy'){
       part.center=exhaust(part.node,part.engines.slice(0,3),true)
       part.fire=exhaust(part.node,part.engines.slice(3),true)
     }else if(part.engines.length)part.fire=exhaust(part.node,part.engines,part.role==='upper')
     kit.parts.push(part)
     yield
   }
 }
 const mains=exhaust(payload,[[-6.13,.272,0,.454],[-6.13,-.476,.491,.454],[-6.13,-.476,-.491,.454]],true)
 const oms=exhaust(payload,[[-5.86,.706,.841,.293],[-5.86,.706,-.841,.293]],true)
 const insert=exhaust(payload,crewBells,true)
 const raptor=exhaust(payload,shipBells,true)
 const venting=[]
 for(let i=0;i<12;i++){
   const a=i*tau/12,g=group(payload,-7.42,1.19*cos(a),1.19*sin(a))
   g.quaternion.setFromUnitVectors(new T.Vector3(-1,0,0),new T.Vector3(-.3,cos(a),sin(a)).normalize())
   venting.push(exhaust(g,[[0,0,0,.069]],true))
 }
 const offset=new T.Vector3(),inverse=new T.Quaternion()
 function clearance(prior,x,origin){
   if(!prior.node.visible)return Infinity
   offset.copy(prior.node.position).sub(origin).applyQuaternion(inverse)
   if(Math.hypot(offset.y,offset.z)>prior.radius*1.5)return Infinity
   return Math.max(0,x-offset.x-prior.length*.5-.92)
 }
 return (d,hero)=>{
   const L=d.launch,t=L.time,shuttle=d.id==='shuttle',star=d.id==='starship'
   const vacuum=1-Math.pow(clamp(L.atmos??1),.18)
   const cockpit=!!(d.cockpit||d.seatView)
   payload.visible=!cockpit
   inverse.copy(hero.quaternion).invert()
   payload.position.copy(hero.position);payload.quaternion.copy(hero.quaternion)
   for(const id in stack)stack[id].root.visible=id===d.id
   const parts=stack[d.id].parts
   let level=0
   for(const p of parts){
     const age=placePart(p,L,hero)
     const range=p.node.position.distanceTo(hero.position)
     p.node.visible=range<210&&(!cockpit||age>=0)
     if(!p.node.visible)continue
     p.burst(age)
     if(!p.fire)continue
     const strength=motorPower(p,L)
     if(age<0)level=Math.max(level,strength)
     // Use the actual departing skirt's position to clip the ignition jet.
     const limit=p.role==='upper'?clearance(parts[0],p.xyz[0]-p.length*.5,hero.position):Infinity
     if(p.center)p.center(t,L.stage===1?Math.min(1,strength*11):strength,vacuum)
     p.fire(t,p.center&&L.stage===1?0:strength,vacuum,limit)
   }
   const main=shuttle&&t>=0&&L.stage<2&&L.thrust>0?L.mainThrottle:0
   mains(t,main,vacuum)
   oms(t,shuttle?L.oms||0:0,vacuum)
   insert(t,d.id==='rocket'?L.oms||0:0,vacuum,d.id==='rocket'?clearance(parts[1],-2.68,hero.position):Infinity)
   const shipPower=star&&L.stage>0&&L.thrust>0?L.mainThrottle:0
   const hot=star&&L.stage===1
   raptor(t,shipPower,vacuum,hot?.83:star?clearance(parts[0],-6.93,hero.position)+1:Infinity)
   for(const jet of venting)jet(t,hot?shipPower:0,.41)
   if(star&&L.stage>0)level=Math.max(level,shipPower)
   lamp.position.set(star?(L.stage===0?-27.08:-7.35):shuttle?(level>.001?-11:-6.81):
      [-29.1,-29.1,-15.07,-2.8][L.stage],shuttle&&level>.01?-2.65:0,0)
   lamp.color.setHex(level>.2&&L.stage===0?0xff993d:0x94ccff)
   lamp.intensity=(level*178+main*82+47*(L.oms||0))*(.965+.096*sin(71*t))
   const held=!L.liftoff&&L.thrust>0
   vapor(held?t:L.liftoff?t-(L.liftoffAt||0):-1,held)
 }
}
export function ascent(scene){
 let holder=group();
 const job=buildSteps(()=>build(holder));
 function show(d,hero,eye){
   if(!d?.launch){holder.removeFromParent();return}
   const update=job.take();
   if(!holder.parent)scene.add(holder);
   update(d,hero,eye);
 }
 show.prepare=key=>key!=='launch'||job.step();
 show.peek=key=>key==='launch'&&job.ready?[holder]:[];
 show.evict=(keep,trees)=>{
   if(keep.has('launch')||!job.reset())return;
   trees.add(holder);holder=group();
 };
 return show;
}
