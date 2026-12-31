import * as T from 'three'
import {atelier} from './roadFleet.js'
import {roadSlope,roadZ} from './routes.js'
import {PI,tau,sin,cos,clamp,seedRandom,group} from './model.js'
import {allowed,positionAt,dimensions} from './contactsWorld.js'

const {abs,min,max,hypot}=Math
const orange=0xff6722,gold=0xffbc38,azure=0x1282a9,white=0xe4e9e7,red=0xea3125,
 black=0x151d27,tyre=0x24282b,light=0xffe0a1,iron=0x5e707b,steel=0xaabaC5,
 silver=0xcbd4d8,glass=0x244153,navy=0x193867,teal=0x24e2dd,stone=0x93745a
const sides=[-1,1],paint='paint',lamp='lamp'
function materials(){
 return {paint:new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.53,side:T.DoubleSide}),
   lamp:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})}
}

// One baked body per traffic type. Dimensions and centers are the same data
// the continuous collision queries use. Lamps occupy a separate unlit batch.
function objectModel(type,m){
 const node=new T.Group(),q=atelier(node,m)
 const [L,H,W]=dimensions(type),l=L/2,h=H/2,w=W/2
 const box=(c,x,y,z,X,Y,Z,r=0,rot=null)=>q.box(paint,c,[x,y,z],[X,Y,Z],r,rot)
 const emit=(c,x,y,z,X,Y,Z)=>q.box(lamp,c,[x,y,z],[X,Y,Z])
 const rod=(c,A,B,a,b=a,n=12)=>q.rod(paint,c,A,B,a,b,n)
 const ball=(c,x,y,z,a,b,d)=>q.ball(paint,c,[x,y,z],[a,b,d],null,12)
 const pipe=(c,x,y,z,a,r,r2=r,n=16)=>rod(c,[x,y,z],[x,a,z],r,r2,n)
 const glow=(c,x,y,z,r)=>q.ball(lamp,c,[x,y,z],[r,r,r],null,10)
 const ring=(c,x,y,z,r,d)=>q.ring(paint,c,[x,y,z],r,d,[PI/2,0,0],22,6)
 switch(type){
 case 'cone':
   box(tyre,0,-h+.053,0,W,.106,W,.044)
   for(const [a,b,c] of [[.084,.3,orange],[.3,.44,white],[.44,.58,orange],[.58,.71,white],[.71,.816,orange]])
     pipe(c,0,a-h,0,b-h,.228-a*.235,.228-b*.235)
   break
 case 'crate':
   for(let j=0;j<6;j++)box([0xba7641,0x99663f,0xbd865a][j%3],0,-h+.102+j*.18,0,L-.095,.176,W-.095,.014)
   for(const s of sides){
     for(const x of sides){
       box(0x784724,.481*x,0,.491*s,.119,H,.107,.012)
       box(0x6f6452,.297*x,0,0,.067,H+.024,W-.057)
     }
     box(0xc18a54,0,0,.53*s,1.45,.113,.047,0,[0,0,.744])
     emit(light,.2,.18,.55*s,.218,.186,.016)
   }
   break
 case 'barrier':
   box(0xa5a199,0,-.341,0,L,.234,W,.08)
   box(0xb6b5a4,0,.016,0,L-.04,.806,.466,.074)
   for(const s of sides)for(let i=-3;i<=3;i++){
     box(orange,.344*i,.08,s*.242,.171,.614,.025,0,[0,0,.41])
     if(abs(i)===3)emit(gold,i*.34,.448,s*.091,.18,.075,.067)
   }
   break
 case 'pickup':case 'van':case 'rover': {
   const rover=type==='rover',van=type==='van'
   const c=van?0x88a4ac:rover?0xc5c8b3:0xf8ac29
   box(black,0,-h+.395,0,L-.23,.29,W-.24,.071)
   box(c,0,-h+.674,0,L-.061,.606,W,.136)
   box(steel,0,-h+.338,0,L,.114,W-.083,.036)
   const x=van?1.03:.45
   box(c,x,-h+1.24,0,1.68,.884,W-.137,.17)
   box(glass,x+.051,-h+1.284,0,1.65,.542,W-.111,.087)
   box(c,x,-h+1.619,0,1.82,.154,W-.082,.059)
   if(van){
     box(white,-1.027,-h+1.09,0,2.286,1.483,W-.063,.083)
     for(const s of sides){
       box(azure,-1.042,.053,s*(w-.018),2.185,.42,.048)
       box(gold,-1.041,-.178,s*(w-.016),2.189,.065,.051)
       for(let i=0;i<4;i++)box(white,-1.68+i*.288,.097,s*(w+.008),.154,.247,.017,0,[0,0,-.38])
     }
   }else{
     box(iron,-1.54,-h+.998,0,1.53,.113,W-.175)
     for(const s of sides)box(c,-1.5,-h+1.093,s*(w-.068),1.64,.291,.114,.032)
   }
   for(let i=0;i<5;i++)box(black,l-.015,-h+.505+i*.081,0,.051,.051,W*.44)
   for(const s of sides){
     for(const a of sides){
       box(c,x+.744*a,-h+1.275,s*(w-.087),.131,.644,.117,.012)
       box(silver,x+.226*a,-h+1.274,s*(w-.071),.041,.58,.064)
     }
     box(iron,x+.592,-h+1.221,s*(w+.058),.213,.203,.202,.049)
     emit(light,l-.014,-h+.752,.635*s,.078,.177,.417)
     emit(red,-l+.008,-h+.671,.666*s,.072,.225,.21)
     for(const j of rover?[-1,0,1]:sides){
       const X=l*j*.661,Y=-h+.35,Z=w-.096
       rod(tyre,[X,Y,s*(Z-.166)],[X,Y,s*(Z+.127)],.351,.351,18)
       rod(steel,[X,Y,s*(Z+.125)],[X,Y,s*(Z+.145)],.247,.244,16)
       rod(iron,[X,Y,s*(Z+.139)],[X,Y,s*(Z+.168)],.148,.148,8)
     }
   }
   if(rover){
     pipe(iron,-1.14,-.17,0,1.23,.049)
     pipe(azure,-1.14,1.09,0,1.27,.24,.521)
     box(gold,.42,.58,0,.98,.251,1.23,.057)
     glow(red,-1.14,1.4,0,.093)
   }
   break
 }
 case 'buoy':
   pipe(iron,0,-h,0,-1.04,.349,.719)
   pipe(red,0,-1.16,0,-.43,.93,1.057)
   ring(tyre,0,-.83,0,1.037,.106)
   pipe(white,0,-.46,0,-.1,1.064,.71)
   pipe(red,0,-.12,0,.018,.727,.57)
   for(let j=0;j<4;j++){
     const a=j*PI*.5
     rod(red,[.48*cos(a),0,.48*sin(a)],[.213*cos(a),1.38,.213*sin(a)],.052)
   }
   ring(red,0,.76,0,.356,.043)
   pipe(iron,0,1.32,0,1.46,.408)
   pipe(red,0,1.46,0,1.94,.212)
   glow(light,0,1.95,0,.194)
   break
 case 'pier':
   pipe(0x5c6674,0,-h,0,h-.61,1.43,1.27,20)
   for(let j=0;j<6;j++)pipe(j%2?black:gold,0,h-2.14+.34*j,0,h-1.8+.34*j,1.31,1.31,20)
   for(const y of [-.54,.036,.563])ring(black,0,y,0,1.41,.22)
   pipe(steel,0,h-.31,0,h,1.49)
   for(let j=0;j<8;j++)glow(gold,cos(j*PI/4)*1.32,h+.14,sin(j*PI/4)*1.32,.144)
   break
 case 'cutter': {
   const deck=(u,v)=>{
     const a=2*u-1,b=tau*v
     const R=1-.81*Math.pow(max(0,a),2.9)
     return [a*l,-.92+.47*max(0,a)**2+.831*sin(b),w*R*cos(b)]
   }
   q.sheet(paint,navy,16,16,deck)
   box(white,-.61,-.267,0,7.48,.416,W-.36,.18)
   box(orange,-.76,.28,0,4.37,.93,2.21,.17)
   box(glass,-.788,.971,0,4.026,.711,2.096,.114)
   box(white,-.82,1.406,0,4.319,.138,2.374,.072)
   for(const s of sides){
     for(let i=-2;i<=2;i++)box(white,-.77+.954*i,.963,s*1.048,.095,.809,.088)
     for(let i=-2;i<=2;i++)ball(black,-1.136+1.326*i,-.394,1.52*s,.311,.561,.229)
     for(let i=0;i<6;i++)pipe(steel,1+i*.518,.014,s*1.198,.672,.038)
     rod(steel,[1,.672,s*1.198],[3.6,.672,s*1.198],.044)
     emit(s<0?red:teal,1.136,1.476,1.01*s,.318,.113,.172)
   }
   pipe(iron,-1.2,1.45,0,1.82,.091)
   glow(light,-1.2,1.85,0,.117)
   break
 }
 case 'cable':
   pipe(steel,0,-h,0,h,w,w,7)
   for(let i=-12;i<13;i++)pipe(gold,0,i*10,0,i*10+.53,.141)
   break
 case 'pod':
   pipe(iron,0,-h,0,h,.54)
   for(const s of sides){
     ball(orange,0,.956*s,0,1.31,.688,1.31)
     ring(white,0,.762*s,0,1.273,.082)
     glow(teal,0,1.782*s,0,.16)
   }
   break
 case 'rov':
   box(gold,0,0,0,L*.76,1.41,W*.79,.315)
   ball(glass,1.751,0,0,.897,.661,.681)
   for(const s of sides){
     rod(iron,[-2.51,-.62,1.132*s],[2.304,-.62,1.132*s],.348,.361)
     emit(0xb4feff,2.33,-.62,1.131*s,.127,.361,.361)
     rod(white,[-1.724,.796,1.004*s],[1.566,.796,1.004*s],.175)
     emit(teal,0,.986,1.124*s,1.871,.144,.086)
   }
   break
 case 'satellite':
   pipe(silver,0,-h,0,h,1.65,1.37)
   for(let j=-2;j<=2;j++)ring(j===0?gold:iron,0,j*.67,0,1.53,.113)
   emit(teal,0,1.811,0,.741,.17,.52)
   for(const s of sides){
     box(gold,0,0,s*4.323,4.36,.227,4.969)
     for(let i=0;i<6;i++)for(let j=0;j<7;j++)box(0x194795,-1.78+i*.709,0,s*(2.216+.704*j),.676,.283,.661)
   }
   break
 case 'aerostat':
   ball(0xf28e42,0,0,0,w,h,w)
   for(let i=0;i<16;i++){
     const a=i*PI/8
     ball(i%4?white:orange,.571*cos(a),.021,.571*sin(a),4.46,h,4.46)
     if(i%4===0)rod(iron,[3.3*cos(a),-4.17,3.3*sin(a)],[1.36*cos(a),-8,1.36*sin(a)],.057)
   }
   box(0xad6934,0,-9.31,0,3.09,3.16,3.1,.1)
   glow(light,0,-7.46,0,.578)
   break
 case 'drone':
   ball(white,0,0,0,1.42,.63,.81)
   ball(glass,.94,.019,0,.634,.45,.586)
   for(const s of sides)for(const a of sides){
     const X=1.98*s,Z=1.98*a
     rod(iron,[0,0,0],[X,.2,Z],.129)
     ring(black,X,.231,Z,.873,.071)
     pipe(iron,X,.112,Z,.396,.224)
     glow(s>0?red:teal,X,.089,Z,.165)
     box(silver,X,.411,Z,1.566,.074,.16)
   }
   break
 case 'reef':case 'rock':case 'ice':case 'meteor': {
   const r=seedRandom(6424)
   const c=type==='ice'?0x90cbe6:type==='reef'?0x887b61:0x82766b
   const shape=new T.IcosahedronGeometry(1,3),p=shape.attributes.position
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=.93+.081*sin(4*x-5*y)+.052*cos(8*z+7*x)+.026*sin(21*z+8*y)
     p.setXYZ(i,l*x*f,h*y*f,w*z*f)
   }
   shape.computeVertexNormals();q.part(paint,c,shape)
   for(let i=0;i<28;i++){
     const a=i*2.4,y=r()*1.7-.86,R=sqrtSafe(1-y*y)
     q.part(paint,i%3?c:iron,new T.IcosahedronGeometry(.086+r()*.139,0).scale(l,h,w),[l*R*cos(a)*.94,h*y,w*R*sin(a)*.94])
   }
   break
 }
 }
 q.finish()
 node.name='Traffic • '+type
 return node
}
function sqrtSafe(n){return Math.sqrt(max(0,n))}

// Consecutive posts share the exact lane coordinates used by the solver.
function roadside(parent,m,i,bike){
 const root=group(parent,i*128,0,0)
 const p=atelier(root,m)
 const [n,L,Z]=bike?[50,5.56,2.49]:[32,4,4.518]
 for(const s of sides)for(let j=0;j<n;j++){
   const x=L*j,from=x+128*i
   const z=s*Z+(bike?0:roadZ(from)),end=s*Z+(bike?0:roadZ(from+L))
   const delta=end-z,length=hypot(L,delta),angle=-Math.atan2(delta,L)
   const bar=(c,h,w,t)=>p.box(paint,c,[x+L/2,h,z+delta*.5],[length+.01,w,t],0,[0,angle,0])
   if(bike){
     bar(0xb3a58b,.083,.148,.24)
     bar(0xeee5c9,.163,.041,.23)
   }else{
     bar(0x657983,.432,.237,.115)
     bar(steel,.566,.069,.178)
     bar(steel,.32,.054,.164)
     p.box(paint,iron,[x,.403,z+s*.059],[.152,.822,.132])
     p.box(paint,white,[x,.78,z],[.165,.148,.161])
     p.box(lamp,s>0?gold:white,[x,.78,z-s*.05],[.174,.091,.116])
   }
 }
 p.finish();return root
}
function effects(root){
 const N=48,body=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),
   new T.MeshBasicMaterial({toneMapped:false}),N)
 body.frustumCulled=false;root.add(body)
 const piece=new T.Object3D(),c=new T.Color(),r=seedRandom(7741)
 const noise=Array.from({length:N},()=>[r(),r(),r(),r()])
 const n=64,pix=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const d=hypot(i-32,j-32)/32
   pix.set([255,255,255,Math.round(255*max(0,1-d*d)**3)],(j*n+i)*4)
 }
 const map=new T.DataTexture(pix,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true
 const puffs=Array.from({length:10},()=>{
   const p=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,transparent:true}))
   root.add(p);return p
 })
 return (d,w,hero,locate)=>{
   const hit=d.collision,t=d.t||0
   const age=hit?t-hit.t:2
   const sea=d.region==='reef'||d.route>.93
   const sparks=hit&&age>=0&&age<.97&&hit.kind!=='rescue'
   const smoke=d.damage>.49&&d.id!=='bike'&&d.region!=='mesa'
   body.visible=!!sparks
   if(sparks){
     const [x,y,z]=locate(...hit.point),normal=hit.normal
     const k=hit.strength,reach=.41+2.36*k,rock=hit.material==='stone'||hit.material==='wood'
     let n=0
     for(const [u,a,b,f] of noise){
       const life=(.22+.73*f)*(hit.kind==='scrape'?.62:1)
       if(age>=life||u>.39+k*.86)continue
       const s=age/life,A=tau*a
       const V=[sin(A)*reach*3+normal[0]*3,(b+.456)*reach*2.8,cos(A)*reach*3+normal[2]*3]
       const radius=.018+.064*b
       const drag=age*(1-.51*s)
       piece.position.set(x+V[0]*drag,y+V[1]*drag-(sea?1.42:4.91)*age**2,z+V[2]*drag)
       piece.scale.set(radius*(1-s),radius*(1-s),radius*(rock||sea?1.72:6.92)*(1-s))
       piece.lookAt(piece.position.x+V[0],piece.position.y+V[1]-8*age,piece.position.z+V[2])
       piece.updateMatrix();body.setMatrixAt(n,piece.matrix)
       c.set(sea?0xbceaff:rock?b>.58?0xd79d65:0xa87346:b>.5?0xffdd73:0xff8028)
       body.setColorAt(n++,c.multiplyScalar((sea||rock?1:4)*(1-s)))
     }
     body.count=n;body.instanceMatrix.needsUpdate=true
     if(body.instanceColor)body.instanceColor.needsUpdate=true
   }
   puffs.forEach((p,i)=>{
     const blast=i<6
     p.visible=blast?!!sparks:!!smoke
     if(!p.visible)return
     const [a,b,f]=noise[i]
     if(blast){
       const [x,y,z]=locate(...hit.point)
       const size=(.42+hit.strength*2.7)*(.45+age)
       p.position.set(x+age*(a-.5)*3,y+age*(.45+2*f),z+age*(b-.5)*3)
       p.scale.set(size,size,1)
       p.material.opacity=.31*(1-age)**2
       p.material.color.set(sea?0xc7ebf4:hit.material==='stone'?0xd8a778:0x7e8289)
     }else{
       const u=(i*.25+t*.77)%1,k=clamp((d.damage-.49)*2)
       const L=w.size[0]
       p.position.copy(hero.position)
       p.position.x+=(d.region==='mesa'?1:-1)*.32*L-u*(min(6,d.speed*.19)+.98)
       p.position.y+=min(1.94,w.size[1]*.6)+u*2.21
       p.position.z+=.32*sin(t+i)*u
       p.scale.setScalar((.56+1.87*u)*min(1.73,.24*L))
       p.material.opacity=k*.48*sin(PI*u)
       p.material.color.set(sea?0x78cfee:0x323137)
     }
   })
 }
}

export function scenery(scene){
 const root=group(scene),m=materials()
 root.name='Collidable traffic'
 const racks=new Map(),models=new Map()
 const fx=effects(root)
 let id,session,active
 return (d,w,hero)=>{
   root.visible=!!d&&!!w&&!d.preview&&!d.runway&&!d.deck&&!d.launch&&(!d.orbital||d.job)&&!d.airReturn&&!d.returnFlight
   if(!root.visible)return
   if(id!==d.id||session!==w){
     id=d.id;session=w
     if(active)active.g.visible=false
     if(!racks.has(w.region)){
       const g=group(root),rails=[]
       if(w.region==='mesa')for(let i=0;i<10;i++)rails.push(roadside(g,m,i,false))
       if(w.region==='bike')rails.push(roadside(g,m,0,true))
       racks.set(w.region,{g,rails,pool:{}})
     }
     active=racks.get(w.region);active.g.visible=true
   }
   const bike=d.id==='bike',road=w.region==='mesa',sea=w.region==='reef',t=d.t
   const x=bike?d.x:d.start+d.travel
   const y=sea?-10:w.region==='alps'?53:bike&&d.route>.93?-10:0
   const Z=sea?342:bike&&d.route>.93?13.8:0
   const coord=hero.position.x
   const local=a=>coord+(a-x)-w.period*Math.round((a-x)/w.period)
   const locate=(a,b,c)=>[local(a),y+b,Z+c+(road?roadZ(a):0)]
   const pool=active.pool,seen={}
   for(const kind of Object.keys(pool))for(const node of pool[kind])node.visible=false
   for(let i=0;i<active.rails.length;i++){
     const section=active.rails[i]
     section.position.x=bike?0:local(i*128+64)-64
     section.visible=bike?!d.route:abs(section.position.x+64-coord)<284
   }
   for(const o of w.objects){
     if(o.attached||o.type==='rail'||o.type==='curb'||!allowed(d,o))continue
     const p=positionAt(o,t,d.obstacles?.[o.key],w.period,x)
     if(abs(p.x-x)>(bike?124:road?243:337)||abs(p.y+y-hero.position.y)>219)continue
     const key=o.type,list=pool[key]??=[]
     const j=seen[key]??0;seen[key]=1+j
     if(!list[j]){
       if(!models.has(key))models.set(key,objectModel(key,m))
       list[j]=models.get(key).clone();active.g.add(list[j])
     }
     const node=list[j]
     node.visible=true
     if(bike&&abs(local(p.x)-coord)>123){node.visible=false;continue}
     node.position.set(...locate(p.x,p.y,p.z))
     node.rotation.set(0,p.turn+(o.v<0?PI:0)-(road?Math.atan(roadSlope(p.x)):0),p.tip,'YXZ')
     if(key==='drone'||key==='rov')node.rotation.x=.071*sin(t*2+o.phase)
     if(key==='meteor'||key==='ice')node.rotation.x=t*.22+o.phase
     if(key==='buoy'||key==='cutter')node.rotation.x=.067*sin(t*1.5+o.phase)
   }
   fx(d,w,hero,locate)
 }
}
