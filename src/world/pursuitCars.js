// The island patrol. Lights, paint, wheels and ground spill are batched
// separately, with no dynamic point lights or per-car shader variants.
import {displacedPose} from './trafficForces.js'
import * as T from 'three'
import {roads,airPavement} from './geo.js'
const {sin,cos,atan2,hypot,abs,min,max,PI,sqrt}=Math
const clamp=(x,l,h)=>min(h,max(l,x))
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const arc=a=>atan2(sin(a),cos(a))
const navy=0x111725,ink=0x0a1018,white=0xf8f6e8,glass=0x263d50,steel=0x889eac,chrome=0xd3dce1

function builder(){
 const p=[],c=[],indices=[],uv=[],dye=new T.Color()
 function vertex(a,color,u,v){
   dye.setHex(color)
   c.push(dye.r,dye.g,dye.b);uv.push(u,v);p.push(...a)
 }
 function quad(color,a,b,d,e){
   const i=p.length/3
   vertex(a,color,0,0);vertex(b,color,1,0);vertex(d,color,1,1);vertex(e,color,0,1)
   indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 function box(color,x,y,z,w,h,d){
   const X=w*.5,Y=h*.5,Z=d*.5
   const a=[x-X,y-Y,z+Z],b=[x+X,y-Y,z+Z],m=[x+X,y+Y,z+Z],n=[x-X,y+Y,z+Z]
   const f=[x-X,y-Y,z-Z],q=[x+X,y-Y,z-Z],s=[x+X,y+Y,z-Z],t=[x-X,y+Y,z-Z]
   quad(color,a,b,m,n);quad(color,q,f,t,s);quad(color,b,q,s,m)
   quad(color,f,a,n,t);quad(color,n,m,s,t);quad(color,f,q,b,a)
 }
 // A longitudinal loft gives the windscreen its rake and rounds the nose.
 function shell(color,sections){
   let previous
   for(const [x,b,h,w,r] of sections){
     const ring=[[x,b,-w*.88],[x,b,w*.88],[x,b+.08,w],[x,h-.07,w],[x,h,r],[x,h,-r],[x,h-.07,-w],[x,b+.08,-w]]
     if(previous)for(let i=0;i<8;i++){
       const j=(i+1)%8
       quad(color,previous[i],ring[i],ring[j],previous[j])
     }
     if(!previous||x===sections.at(-1)[0])quad(color,ring[0],ring[1],ring[4],ring[5])
     previous=ring
   }
 }
 function axle(color,z,r,thickness,n){
   const pt=(k,d)=>[r*cos(2*k*PI/n),r*sin(2*k*PI/n),z+d]
   for(let k=0;k<n;k++){
     quad(color,pt(k,0),pt(k+1,0),pt(k+1,thickness),pt(k,thickness))
     quad(color,pt(k,thickness),pt(k+1,thickness),[0,0,z+thickness],[0,0,z+thickness])
   }
 }
 function finish(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(indices);g.computeVertexNormals()
   return g
 }
 return {box,quad,shell,axle,finish}
}

function livery(){
 if(typeof document==='undefined')return null
 const c=document.createElement('canvas');c.width=512;c.height=128
 const g=c.getContext('2d')
 if(!g)return null
 g.fillStyle='#fcf9ec';g.fillRect(0,0,512,128)
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#152138';g.font='italic 900 89px Arial';g.fillText('POLICE',291,49,401)
 g.fillStyle='#1e5877';g.fillRect(87,94,413,4)
 g.fillStyle='#21324c';g.font='bold 24px Arial';g.fillText('S E A  B R E E Z E',291,114)
 g.fillStyle='#bb8437';g.beginPath();g.moveTo(42,6);g.lineTo(81,20)
 g.quadraticCurveTo(79,91,42,117);g.quadraticCurveTo(5,91,4,20);g.closePath();g.fill()
 g.fillStyle='#18344c';g.beginPath();g.arc(42,51,26,0,2*PI);g.fill()
 g.fillStyle='#ffe095';g.font='46px Arial';g.fillText('★',42,53)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

function motorPool(root){
 const count=3,batches=[],matrix=new T.Object3D(),temp=new T.Matrix4()
 const body=builder(),wheels=builder(),mark=builder(),lamp=builder()
 body.shell(navy,[[-2.39,.37,.81,.84,.78],[-2.24,.28,.94,.94,.85],[-1.27,.26,1.02,.96,.9],
    [.95,.26,.95,.966,.9],[2.02,.31,.87,.935,.85],[2.34,.39,.78,.88,.79]])
 body.shell(glass,[[-1.68,.934,1.071,.83,.78],[-.96,.981,1.498,.791,.718],
    [.49,.953,1.51,.802,.711],[1.32,.917,1.073,.858,.786]])
 body.shell(white,[[-1.036,1.456,1.535,.732,.68],[-.72,1.47,1.596,.75,.68],[.32,1.47,1.59,.742,.688],[.592,1.45,1.527,.726,.683]])
 body.box(ink,-.08,1.633,0,.365,.11,1.56)
 body.box(ink,2.351,.608,0,.044,.264,1.075)
 body.box(ink,2.473,.323,0,.118,.105,1.96)
 body.box(steel,2.46,.68,0,.081,.076,1.173)
 body.box(ink,-2.39,.344,0,.11,.13,1.64)
 body.box(white,-2.399,.601,0,.019,.159,.435)
 body.box(ink,-1.032,1.899,.594,.017,.723,.021)
 for(let k=0;k<4;k++)body.box(steel,2.377,.53+k*.049,0,.018,.012,.99)
 for(const s of [-1,1]){
   const x=s*.972
   body.box(white,-.059,.659,x,2.096,.596,.036)
   body.box(navy,-.134,.666,x*1.023,.027,.61,.016)
   body.box(steel,-.031,.951,x*1.02,2.34,.043,.021)
   body.box(ink,-.054,.346,x,2.163,.07,.061)
   body.box(ink,.693,.869,x*1.035,.174,.047,.04)
   body.box(ink,-.812,.869,x*1.035,.18,.047,.04)
   body.box(ink,.786,1.076,1.014*s,.203,.156,.245)
   body.box(chrome,.675,1.086,1.045*s,.026,.096,.154)
   body.box(ink,2.453,.543,s*.52,.123,.662,.098)
   body.box(steel,2.356,.463,.67*s,.032,.026,.381)
   body.box(steel,-1.15,.988,.825*s,.34,.022,.088)
   body.box(0xff7435,2.261,.578,.821*s,.26,.064,.076)
   body.box(0x192a39,-.041,1.749,.371*s,.363,.166,.045)
   body.box(0xf6f3da,2.344,.704,.69*s,.023,.163,.357)
   body.box(0xff3434,-2.396,.715,.639*s,.028,.15,.496)
   body.box(ink,2.185,.35,.823*s,.371,.152,.165)
   body.box(steel,-.071,1.222,s*.808,.077,.512,.036)
   body.quad(white,[-1.608,.985,s*.87],[-1.36,.986,s*.88],[-.809,1.512,s*.806],[-1.042,1.485,s*.812])
   body.quad(white,[1.15,.985,s*.866],[1.291,.97,s*.865],[.577,1.49,s*.827],[.489,1.49,s*.825])
   mark.quad(0xffffff,[-1.04*s,.409,x*1.036],[.927*s,.409,x*1.036],[.927*s,.832,x*1.036],[-1.04*s,.832,x*1.036])
   wheels.axle(ink,s*.775,.366,.252*s,20)
   wheels.axle(steel,s*1.026,.258,.012*s,16)
   wheels.axle(navy,s*1.037,.192,.011*s,16)
   wheels.axle(chrome,s*1.048,.081,.019*s,10)
   for(let k=0;k<6;k++){
     const q=k*PI/3,pt=(a,r)=>[cos(a)*r,sin(a)*r,1.052*s]
     wheels.quad(chrome,pt(q-.27,.08),pt(q-.07,.237),pt(q+.1,.237),pt(q+.27,.08))
   }
 }
 lamp.box(0xffffff,-.08,1.747,0,.344,.142,.712)
 lamp.box(0xffffff,2.401,.611,0,.025,.063,.21)
 lamp.box(0xffffff,-2.416,.728,0,.024,.059,.15)
 const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.33,metalness:.29})
 const light=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false})
 function batch(label,g,material,n=3,shadow=false){
   const o=new T.InstancedMesh(g,material,n)
   o.name='Patrol · '+label;o.frustumCulled=false;o.castShadow=shadow;o.receiveShadow=shadow
   o.visible=false;o.count=0;o.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(o);batches.push(o)
   return o
 }
 const cabin=batch('interceptor',body.finish(),surface,count,true)
 const tyres=batch('alloy wheels',wheels.finish(),surface,6)
 const decals=livery()
 const labels=decals&&batch('door seals',mark.finish(),new T.MeshStandardMaterial({map:decals,roughness:.38,side:T.DoubleSide}))
 const strobes=batch('roof lights',lamp.finish(),light,6)
 // Feathered contact patch and twin reflected flashes on wet pavement.
 const p=[],idx=[],colors=[]
 for(let i=0;i<16;i++){
   const a=i*PI/8
   p.push(cos(a),0,sin(a));colors.push(1,1,1,0);idx.push(16,(i+1)%16,i)
 }
 p.push(0,0,0);colors.push(1,1,1,1)
 const ellipse=new T.BufferGeometry()
 ellipse.setAttribute('position',new T.Float32BufferAttribute(p,3))
 ellipse.setAttribute('color',new T.Float32BufferAttribute(colors,4))
 ellipse.setIndex(idx);ellipse.computeVertexNormals()
 const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.87,
   side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1.52,polygonOffsetUnits:-2})
 const glow=shade.clone();glow.blending=T.AdditiveBlending;glow.opacity=.36
 const dark=batch('tyre shade',ellipse,shade),flares=batch('beacon spill',ellipse,glow,6)
 const color=new T.Color(),black=new T.Color(0x080f21)
 return function render(cars,t){
   for(const o of batches)o.count=0
   for(const car of cars)if(car.active){
     const {x,y,z,a,roll,pitch,spin}=car
     matrix.position.set(x,y,z);matrix.rotation.set(roll,-a,pitch,'YXZ');matrix.updateMatrix()
     const m=car.displaced?displacedPose(matrix,car.displaced):matrix.matrix
     function place(o,offset=null,tint=null){
       if(o){
         o.setMatrixAt(o.count,offset?offset.premultiply(m):m)
         if(tint)o.setColorAt(o.count,tint)
         o.count++
       }
     }
     place(cabin);place(labels)
     if(!car.displaced)place(dark,temp.makeScale(3.47,1,1.56).setPosition(0,.019,0),black)
     for(const side of [-1,1]){
       place(tyres,temp.makeRotationZ(-spin).setPosition(side*1.492,.369,0))
       const pulse=(t*2.36+.143*car.id+(side>0?.5:0))%1
       const flash=!car.disabled&&(pulse<.159||pulse>.208&&pulse<.369)
       color.setHex(car.disabled?0x22161b:side===1?0x176aff:0xff2436).multiplyScalar(flash?2.12:.17)
       place(strobes,temp.makeTranslation(0,0,.402*side),color)
       if(flash)place(flares,temp.makeScale(3.53,1,1.87).setPosition(.02,.024,side*1.3),color)
     }
   }
   for(const o of batches){
     o.visible=!!o.count
     if(!o.visible)continue
     o.instanceMatrix.needsUpdate=true
     if(o.instanceColor)o.instanceColor.needsUpdate=true
   }
 }
}

// The graph has only a few dozen junctions. Its all-pairs first-hop table
// also lets cars approach a moving projection from either end of an edge.
const vertices=[],ids=new Map(),edges=[]
function id(x,z){
 const key=x+','+z
 if(!ids.has(key)){ids.set(key,vertices.length);vertices.push({x,z})}
 return ids.get(key)
}
for(const route of roads)for(let j=1;j<route.length;j++){
 const i=id(...route[j-1]),k=id(...route[j]),p=vertices[i],q=vertices[k]
 const length=distance(p,q),dx=(q.x-p.x)/length,dz=(q.z-p.z)/length
 edges.push({i,k,p,q,dx,dz,length})
}
const costs=vertices.map((_,i)=>vertices.map((_,j)=>i===j?0:Infinity))
const next=vertices.map(()=>vertices.map(()=>-1))
for(const {i,k,length} of edges){
 costs[i][k]=costs[k][i]=length;next[i][k]=k;next[k][i]=i
}
for(let k=0;k<vertices.length;k++)for(let i=0;i<vertices.length;i++)for(let j=0;j<vertices.length;j++){
 const d=costs[i][k]+costs[k][j]
 if(d<costs[i][j]){costs[i][j]=d;next[i][j]=next[i][k]}
}
function nearest(x,z){
 let best=Infinity,segment,u
 for(const e of edges){
   const a=x-e.p.x,b=z-e.p.z
   const t=clamp(a*e.dx+b*e.dz,0,e.length),d=(a-t*e.dx)**2+(b-t*e.dz)**2
   if(d<best){best=d;segment=e;u=t}
 }
 const e=segment
 return {x:e.p.x+u*e.dx,z:e.p.z+u*e.dz,e,u,range:sqrt(best)}
}
function route(car,last){
 const a=nearest(car.x,car.z),b=nearest(last.x,last.z)
 const way=[a]
 if(a.e!==b.e){
   let start,end,lowest=Infinity
   for(const u of [a.e.i,a.e.k])for(const v of [b.e.i,b.e.k]){
     const cost=distance(a,vertices[u])+costs[u][v]+distance(vertices[v],b)
     if(cost<lowest){lowest=cost;start=u;end=v}
   }
   while(start!=null&&start>=0){
     way.push(vertices[start])
     if(start===end)break
     start=next[start][end]
   }
 }
 way.push(b)
 const look=clamp(5+car.speed*.31,5,15)
 let k=1
 while(k<way.length-1&&distance(car,way[k])<4.4)k++
 const A=way[k-1],B=way[k],len=max(.01,distance(A,B))
 const dx=(B.x-A.x)/len,dz=(B.z-A.z)/len
 const along=clamp((car.x-A.x)*dx+(car.z-A.z)*dz+look,0,len)
 const lane=car.id===2?-1.95:2.1
 const outgoing=way[k+1]
 const corner=outgoing&&((outgoing.x-B.x)*dx+(outgoing.z-B.z)*dz)<.96*distance(B,outgoing)
 const offset=corner?lane*min(1,(len-along+2)/7):lane
 return {x:A.x+along*dx-dz*offset,z:A.z+along*dz+dx*offset,
   corner:corner?distance(B,car):Infinity}
}

export function createPursuitCars(root,ground,blocked=()=>false){
 const draw=motorPool(root)
 const cars=Array.from({length:3},(_,id)=>({id,x:0,y:0,z:0,a:0,spin:0,speed:0,active:false,
    hp:100,disabled:false,roll:0,pitch:0,retry:0,plan:0,reverse:0,stuck:0,search:null}))
 let last=null,clock=0
 const traffic=[],walkers=[]
 function neighbors(car,scene){
   traffic.length=walkers.length=0
   if(!scene)return
   // The actual kinematic hull also covers the abandoned car while the
   // player is on foot. It is only an obstacle, never a steering target.
   if(scene.player)traffic.push(scene.player)
   if(!car.active)return
   for(const b of scene.traffic||[]){
     if(abs(b.x-car.x)+abs(b.z-car.z)>43||abs(b.y-car.y)>2.1)continue
     traffic.push(b)
   }
   for(const a of scene.actors||[]){
     if(!a.hidden&&!a.down&&!a.offDuty&&abs(a.x-car.x)+abs(a.z-car.z)<36&&abs(a.y-car.y)<2.1)walkers.push(a)
   }
 }
 const floor=(x,z)=>{
   const h=ground(x,z)
   const pavement=airPavement(x,z)
   return pavement?max(h,pavement):h===0?.023:h
 }
 function clear(x,z,y){
   const h=floor(x,z)
   return Number.isFinite(h)&&h>-.35&&abs(h-y)<.82&&!blocked(x,z,h)
 }
 function fits(car,x,z,a,y){
   if(!clear(x,z,y))return false
   const u=cos(a),v=sin(a)
   for(const o of cars)if(o!==car&&o.active){
     const dx=x-o.x,dz=z-o.z
     if(dx*dx+dz*dz>27.04)continue
     // Opposing cars can pass each other in adjacent 3 m lanes.
     const side=1.09+1.07*abs(cos(o.a-a))+2.42*abs(sin(o.a-a))
     if(abs(dz*u-dx*v)<side&&abs(dz*cos(o.a)-dx*sin(o.a))<side&&
        abs(dx*u+dz*v)<4.93)return false
   }
   for(const b of traffic){
     const dx=x-b.x,dz=z-b.z
     if(abs(dx)+abs(dz)>6+b.w+b.d||abs(b.y-y-.8)>.88+(b.h||1.6)*.5)continue
     const yaw=b.yaw||0,a1=abs(cos(yaw+a)),a2=abs(sin(yaw+a))
     if(abs(dz*u-dx*v)<1.08+(a1*b.d+a2*b.w)*.5&&
        abs(dx*u+dz*v)<2.54+(a2*b.d+a1*b.w)*.5&&
        abs(dx*cos(yaw)-dz*sin(yaw))<b.w*.5+2.54*a1+1.08*a2&&
        abs(dx*sin(yaw)+dz*cos(yaw))<b.d*.5+1.08*a1+2.54*a2)return false
   }
   for(const o of walkers){
     const dx=x-o.x,dz=z-o.z
     if(dx*dx+dz*dz<12&&abs(dz*u-dx*v)<1.3&&abs(dx*u+dz*v)<2.61)return false
   }
   for(const end of [-1.98,0,2.19]){
     const X=x+u*end,Z=z+v*end
     if(end&&!clear(X,Z,y))return false
     if(!clear(X-v*.96,Z+u*.96,y)||!clear(X+v*.96,Z-u*.96,y))return false
   }
   return true
 }
 function dispatch(car,scene){
   const near=nearest(last.x,last.z)
   const direction=cos(last.travel)*near.e.dx+sin(last.travel)*near.e.dz>=0?1:-1
   const span=[42,67,94][car.id]
   for(let k=0;k<14;k++){
     const side=(k%2===0?1:-1)*(car.id===1?1:-1)*direction
     const d=span+Math.floor(k/2)*8
     const a=atan2(near.e.dz,near.e.dx)+k*2.4
     let x,z
     if(near.range<78){
       const hit=nearest(near.x+near.e.dx*d*side,near.z+near.e.dz*d*side)
       x=hit.x+side*hit.e.dz*2.24;z=hit.z-side*hit.e.dx*2.24
     }else{x=last.x+d*cos(a);z=last.z+d*sin(a)}
     const yaw=atan2(last.z-z,last.x-x),y=floor(x,z)
     // A unit joining an already fast pursuit is rolling with traffic.
     const closing=cos(yaw-last.travel)
     const speed=closing>.58?min(32,10+.62*last.speed):10
     if(hypot(last.x-x,last.z-z)<33||!fits(car,x,z,yaw,y))continue
     if(scene?.traffic?.some(o=>hypot(x-o.x,z-o.z)<5.4))continue
     if(scene?.actors?.some(o=>!o.hidden&&!o.offDuty&&hypot(x-o.x,z-o.z)<3.5))continue
     Object.assign(car,{x,y,z,a:yaw,active:true,speed,emergency:0,reverse:0,stuck:0,plan:0,pitch:0,
        roll:0,check:0,sees:false,search:null,spin:0,hp:100,disabled:false,lastHit:null})
     return
   }
   car.retry=clock+.82
 }
 function patrol(car){
   // When contact is lost, the search is anchored only to the last sighting.
   car.role='search'
   if(!car.id&&!car.search&&distance(car,last)>8)return last
   if(!car.search||distance(car,car.search)<6||clock>car.search.end){
     const center=nearest(last.x,last.z),e=center.e
     const direction=(car.search?.direction??(car.id%2?-1:1))*-1
     const d=direction*(24+car.id*22)
     const p=nearest(center.x+d*e.dx,center.z+d*e.dz)
     car.search={x:p.x,z:p.z,direction,end:clock+5}
   }
   return car.search
 }
 function station(car){
   car.role=['pursue','intercept','support'][car.id]
   if(!car.id)return last
   const foot=last.foot||last.speed<3,axis=nearest(last.x,last.z).e
   const direction=axis.dx*cos(last.travel)+axis.dz*sin(last.travel)>=0?1:-1
   const lead=car.id===1?(foot?8.7:clamp(last.speed*.95,10,32)):-9.5
   const side=car.id===1?-2.3:2.45
   const lane=nearest(last.x+axis.dx*lead*direction,last.z+axis.dz*lead*direction)
   return {x:lane.x-lane.e.dz*side*direction,z:lane.z+lane.e.dx*side*direction}
 }
 function decide(car,tracked,stars){
   const goal=tracked?station(car):patrol(car)
   car.targetX=goal.x;car.targetZ=goal.z
   const range=distance(car,goal),edge=nearest(goal.x,goal.z)
   // Follow the roads until the final approach. Off-road steering is
   // permitted on flat ground only, including taxiways and apron surfaces.
   const direct=range<22||edge.range>8&&range<max(60,edge.range+14)
   const target=direct?goal:route(car,goal)
   const bearing=atan2(target.z-car.z,target.x-car.x)
   const stop=tracked?(car.id?1.1:last.foot?6.1:3.25+last.half):2.3
   const cruise=tracked?min(42,18+stars*3.6+min(last.speed*.18,7)):12
   const cap=direct&&edge.range>7?12:cruise
   const aim=arc(bearing-car.a)
   const closing=tracked&&!car.id&&range>0?last.speed*max(0,((last.x-car.x)*cos(last.travel)+(last.z-car.z)*sin(last.travel))/range):0
   const bend=direct?Infinity:7+sqrt(12*max(0,target.corner-4))
   let desired=min(cap,sqrt(15*max(0,range-stop)+closing*closing),bend)
   desired=min(desired,5+33/(1+8*aim*aim))
   if(range<stop+.17)desired=closing
   // Even during a rolling interception, brake before crossing the
   // suspect's position. A parked support unit must not ram a pedestrian.
   if(tracked&&car.id){
     const gap=distance(car,last)-(last.foot?6.1:3.25+last.half)
     const closingIn=(last.x-car.x)*cos(car.a)+(last.z-car.z)*sin(car.a)>0
     if(closingIn)desired=min(desired,sqrt(19*max(0,gap)))
   }
   for(const o of walkers){
     const x=o.x-car.x,z=o.z-car.z,u=cos(car.a),v=sin(car.a)
     const ahead=x*u+z*v,lateral=z*u-x*v+((o.vz||0)*u-(o.vx||0)*v)*.52
     if(ahead>0&&abs(lateral)<1.58)desired=min(desired,sqrt(18*max(0,ahead-3.5)))
   }
   let best=-Infinity,turn=aim,free=0
   const probe=clamp(car.speed*.68+4.4,4.4,19)
   for(const side of [0,-.37,.37,-.74,.74,-1.18,1.18]){
     const steer=clamp(aim,-.93,.93)+side
     const angle=car.a+steer,u=cos(angle),v=sin(angle)
     let length=0
     for(const fraction of [.36,.68,1]){
       const d=probe*fraction,X=car.x+d*u,Z=car.z+d*v
       if(!fits(car,X,Z,angle,car.y))break
       length=d
     }
     const score=length/probe-abs(side)*.4
     if(score>best){best=score;turn=side===0?aim:steer;free=length}
     if(!side&&length===probe)break
   }
   if(free<probe)desired=min(desired,free?max(3,free*.85):1.6)
   if(abs(turn)>1.47)desired=min(desired,4.75)
   if(!free&&desired>0)car.stuck+=.13
   if(car.stuck>.47&&range>stop+1&&clock>car.reverse){
     car.reverse=clock+1.13;car.stuck=0
     car.reverseDir=turn<0?-1:1
   }
   car.aim=car.a+turn;car.desired=desired;car.plan=clock+.115
 }
 function move(car,dt,tracked,stars){
   if(car.disabled){
     car.desired=0;car.aim=car.a;car.role='disabled'
     if(!car.speed)return
   }else if(clock>=car.plan)decide(car,tracked,stars)
   const reverse=car.reverse>clock
   const v=car.emergency>0||car.disabled?0:reverse?-4.9:car.desired*clamp(.58+car.hp*.006,.58,1)
   if(car.emergency>0)car.emergency=max(0,car.emergency-dt)
   car.speed+=clamp(v-car.speed,-14*dt,7.3*dt)
   const limit=dt*min(1.64,14/max(5,abs(car.speed)))*min(1,abs(car.speed)/2.2)
   let turn=clamp(arc(car.aim-car.a),-limit,limit)
   if(reverse)turn=car.reverseDir*limit
   const a=arc(car.a+turn),dx=cos(a),dz=sin(a)
   const x=car.x+dx*car.speed*dt,z=car.z+dz*car.speed*dt
   if(!fits(car,x,z,a,car.y)){
     car.speed=0;car.stuck+=dt
     if(reverse)car.reverse=0
     car.plan=min(car.plan,clock+.06)
     return
   }
   if(abs(car.speed)>2.3)car.stuck=0
   car.spin+=car.speed*dt/.366
   car.x=x;car.y=floor(x,z);car.z=z;car.a=a
   const pitch=atan2(floor(x+dx,z+dz)-floor(x-dx,z-dz),2)
   const bank=atan2(floor(x+dz,z-dx)-floor(x-dz,z+dx),2)
   car.pitch+=clamp(pitch-car.pitch,-dt,dt)
   car.roll+=clamp(bank-clamp(turn*car.speed*.061,-.055,.055)-car.roll,-dt,dt)
 }
 function update(dt,p,stars,tracked,scene){
   const count=clamp(Math.floor(stars)-1,0,3)
   if(!count){
     for(const o of cars){o.active=false;o.retry=0;o.speed=0}
     last=null;draw(cars,clock);return
   }
   dt=clamp(dt,0,.24);clock+=dt
   if(tracked)last={x:p.x,z:p.z,travel:p.travel??((p.a||0)+(p.direction<0||p.speed<0?PI:0)),foot:!!p.foot,
     speed:abs(p.speed||0),half:min(12,(p.length||4)*.5)}
   for(const o of cars){
     if(o.active&&o.displaced)continue
     if(o.id>=count||!last){o.active=false;continue}
     if(o.active&&tracked&&distance(o,last)>(o.disabled?130:390))o.active=false
     neighbors(o,scene)
     if(!o.active&&tracked&&clock>=o.retry)dispatch(o,scene)
     if(!o.active)continue
     if(o.tracked!==tracked){o.plan=0;o.tracked=tracked}
     if(tracked)o.search=null
     const steps=Math.ceil(dt*40)
     for(let j=0;j<steps;j++)move(o,dt/steps,tracked,stars)
   }
   draw(cars,clock)
 }
 // Stage a pose only. Do not activate a car or enter its pathfinding loop.
 function warm(w,stage){
   stage.restore(()=>draw(cars,clock))
   draw([{id:0,x:w.x+12,y:floor(w.x+12,-1),z:-1,a:3.23,roll:0,pitch:0,spin:.6,active:true}],.04)
 }
 return {update,cars,warm}
}

export {motorPool as patrolArt}
