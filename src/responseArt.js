import * as T from 'three'
import {hazardShapes} from './hazardShapes.js'
import {seedRandom,clamp,smooth} from './model.js'

// Local X points toward the viewer's original position. The same kit is
// used for dispatch sites in the archipelago and on rebased continental tiles.
const {sin,cos,max,min,PI,hypot,abs,floor,ceil}=Math,tau=2*PI
const cycle=x=>x-floor(x)
const amber=0xffb237,orange=0xf46829,navy=0x152539,cream=0xede9dc,steel=0x718085,carbon=0x303840,slate=0x486376,
      water=0x087e9d,blue=0x1f618f,jade=0x259f8d,white=0xe5eff7,black=0x121921,wood=0x92704d
const sets=new Set(['rescue','medical','aid','supply','closure','station','power','rubble'])
const rnd=seedRandom(737231),noise=Float32Array.from({length:4096},()=>rnd())
const R=i=>noise[i&4095]
// One visual and collision layout. Positions are in the response site's
// frame; metres measured from the bottom of each article.
export function siteLayout(e){
 const id=e.id,items=[]
 if(!sets.has(id)||id==='rescue'&&e.y< -8)return items
 function add(type,x,z,w,h,d,mass,index=0,base=0,k=1){
   const tent=type==='rear'||type==='side'||type==='flap'||type==='desk'
   const u=tent?-.641:x,v=tent?0:z
   const ground=e.ground(e.x+u*e.dx-v*e.dz,e.z+v*e.dx+u*e.dz)
   const y=type!=='sign'&&Number.isFinite(ground)?max(-10,ground)-e.y:0
   items.push({type,x,y:y+base,z,w,h,d,mass,index,k})
 }
 const cone=(x,z,i)=>add('cone',x,z,.403,.73,.403,3.7,i)
 const rail=(x,z,width)=>add('rail',x,z,.798,1,width,16)
 if(id==='rubble'||id==='closure'){
   for(const s of [-1,1]){
     rail(3.129,1.72*s,3.114)
     add('mast',-1,s*5.21,.28,5.1,.28,0)
     if(id==='closure')for(let i=0;i<8;i++)cone(2.423-i*1.7,s*3.052,i)
   }
   if(id==='closure')add('sign',1,0,.185,3.29,.185,0)
   for(let i=0;i<8;i++)cone(3.765+i*.812,3.041+.316*i,i)
   return items
 }
 if(id==='power'){
   rail(3.164,.116,2.746)
   add('cabinet',1.94,2.771,1.424,1.622,2.516,0)
   for(const s of [-1,1])add('pole',0,s*4.716,.241,7.622,.241,0)
 }else{
   // Keep the tent's opening free; the service counter has its own box.
   add('rear',-3.071,0,.07,2.39,6.1,0)
   for(const s of [-1,1]){
     add('side',-.641,s*3.05,4.86,2.33,.054,0)
     add('flap',1.789,s*2.072,.07,2.36,1.987,0)
   }
   add('desk',.856,0,.847,.98,2.149,0)
 }
 add('mast',-.517,-4.941,.26,5.1,.26,0)
 add('mast',-1.647,5.54,.26,5.1,.26,0)
 for(let i=0;i<(id==='supply'?12:4);i++){
   const layer=floor(i/4),k=layer===0?1.05:layer===1?.971:.89
   const x=2.913-.058*layer,z=(i%2?1:-1)*(1.844+1.138*floor(i%4/2))
   add('crate',id==='power'?3.32:x,z,.754*k,.61*k,1.017*k,26*k,i,layer===2?1.24:layer*.645,k)
 }
 for(const s of [-1,1]){
   if(id==='medical'||id==='rescue')add('cot',4.447,s*3.071,.827,.746,1.936,17)
   rail(6.159,4.524*s,2.421)
   for(let i=0;i<4;i++)cone(7.438+i*1.619,s*(3.87+i*.234),i+1)
 }
 return items
}

function sceneProps(root){
 const obj=new T.Object3D(),rgb=new T.Color(),q=new T.Vector3(0,1,0),dir=new T.Vector3()
 const material=new T.MeshStandardMaterial({roughness:.753,metalness:.055})
 const all=[]
 let frame
 function create(name,geo,capacity){
   const m=new T.InstancedMesh(geo,material,capacity)
   m.frustumCulled=false;m.name=name;m.count=0;m.receiveShadow=true
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.setColorAt(0,rgb)
   m.instanceColor.setUsage(T.DynamicDrawUsage)
   root.add(m);all.push(m)
   return m
 }
 const bars=create('Emergency logistics · containers',new T.BoxGeometry(),670)
 const pipes=create('Emergency logistics · tubes',new T.CylinderGeometry(1,1,1,10),260)
 const spheres=create('Emergency logistics · staff',new T.SphereGeometry(1,12,9),180)
 const cones=create('Temporary perimeter',new T.CylinderGeometry(.116,1,1,12),74)
 const flakes=create('Ground cover · fragments',new T.IcosahedronGeometry(1,0),343)
 function set(mesh,c,x,y,z,l,h,w,angle=0,az=0,tilt=0,aligned=false){
   if(mesh.count>=mesh.instanceMatrix.count)return
   if(!aligned)obj.rotation.set(tilt,az,angle,'YXZ')
   obj.position.set(x,y,z);obj.scale.set(l,h,w);obj.updateMatrix()
   if(frame)obj.matrix.premultiply(frame)
   mesh.setMatrixAt(mesh.count,obj.matrix);mesh.setColorAt(mesh.count++,rgb.setHex(c))
 }
 function line(c,x,y,z,X,Y,Z,r){
   dir.set(X-x,Y-y,Z-z)
   const l=dir.length()
   if(l<.00001)return
   obj.quaternion.setFromUnitVectors(q,dir.normalize())
   set(pipes,c,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,l,r,0,0,0,true)
 }
 return {frame(m){frame=m},box:(...v)=>set(bars,...v),sphere:(...v)=>set(spheres,...v),pipe:(...v)=>set(pipes,...v),
   cone:(...v)=>set(cones,...v),chip:(...v)=>set(flakes,...v),line,
   start(){for(const m of all)m.count=0},
   commit(){
     for(const m of all){
       m.visible=m.count>0
       if(!m.visible)continue
       for(const a of [m.instanceMatrix,m.instanceColor]){
         a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*m.count);a.needsUpdate=true
       }
     }
   }}
}

export function responseArt(parent){
 const root=new T.Group();parent.add(root);root.visible=false;root.name='Response zones'
 let shapes,props,puff,block,box,sphere,pipe,cone,chip,line
 let e,t,id,Q,P,waterY,ground,WX,WZ,px,py,pz
 function count(n){return ceil(n*(.29+.71*Q))}
 function Y(x,z){
   const h=ground(e.x+x*e.dx-z*e.dz,e.z+z*e.dx+x*e.dz)
   return Number.isFinite(h)?max(-10,h)-e.y:0
 }
 function lamp(x,y,z,red=false,offset=0){
   const f=cycle(t*1.18+offset),on=f<.12||f>.221&&f<.317
   pipe(carbon,x,y-.071,z,.116,.041,.116)
   pipe(on?red?0xff6637:0xa0eeff:red?orange:blue,x,y,z,.089,.126,.089)
   if(on)puff(3,x,y+.059,z,1.27,1.27,0,red?5.17:.553,red?.461:2.14,red?.083:5,.763)
 }
 function traffic(x,z,i){
   const y=Y(x,z)
   box(carbon,x,y+.036,z,.403,.074,.403,0,.196)
   puff(3,x,y+.028,z,.86,.91,0,.017,.022,.027,.604,true)
   cone(orange,x,y+.39,z,.175,.68,.175)
   for(const [h,r] of [[.326,.121],[.536,.074]])pipe(cream,x,y+h,z,r,.065,r)
   if(!(i%4))lamp(x,y+.78,z,true,i*.21)
 }
 function barricade(x,z,width,light=false){
   const y=Y(x,z)
   for(const s of [-1,1]){
     const side=z+s*(width*.5-.271)
     line(steel,x,y+.97,side,x+.374,y+.033,side,.047)
     line(steel,x,y+.97,side,x-.374,y+.033,side,.047)
     box(carbon,x,y+.061,side,.798,.121,.184)
   }
   box(cream,x,y+.782,z,.093,.431,width)
   for(let i=0;i<floor(width/.409);i++)
     box(orange,x+.054,y+.781,z-width*.5+.221+i*.409,.029,.422,.198,0,0,.447)
   if(light)lamp(x,y+1.103,z,true)
 }
 function crate(x,y,z,c,k=1){
   box(c,x,y+.261*k,z,.73*k,.503*k,.977*k)
   box(carbon,x,y+.49*k,z,.749*k,.042*k,1.011*k)
   box(c,x,y+.552*k,z,.741*k,.091*k,1.017*k)
   for(const s of [-1,1]){
     box(slate,x,y+.299*k,z+s*.339*k,.747*k,.613*k,.04*k)
     box(steel,x+.381*k,y+.472*k,z+s*.339*k,.044,.115*k,.077*k)
   }
   box(cream,x+.37*k,y+.277*k,z,.025,.136*k,.233*k)
   for(let i=0;i<3;i++)box(slate,x+.387*k,y+(.31-.031*i)*k,z,.013,.013,.133*k)
 }
 function mast(x,z,c,radio=false){
   const y=Y(x,z)
   for(let i=0;i<3;i++){
     const a=i*tau/3
     line(steel,x+.89*cos(a),y,z+.89*sin(a),x,y+1.29,z,.051)
   }
   for(let i=0;i<4;i++)pipe(i%2===0?c:steel,x,y+.64+i*1.21,z,.11-i*.017,1.28,.11-i*.017)
   if(radio){
     for(let j=0;j<4;j++){
       const h=y+3.46+j*.324
       line(cream,x,h,z-.859+j*.164,x,h,z+.859-j*.164,.029)
     }
     const az=t*1.37
     box(carbon,x,y+4.887,z,.108,.204,1.29,0,az)
   }else{
     box(carbon,x,y+4.61,z,.183,.131,1.769)
     for(const s of [-1,1]){
       box(navy,x,y+4.771,z+s*.471,.227,.45,.651,-.343)
       box(white,x+.117,y+4.733,z+s*.471,.061,.362,.574,-.343)
       puff(3,x+.208,y+4.731,z+s*.471,2.1,1.64,0,2.739,2.351,1.61,.51)
     }
     puff(3,x+1.731,y+.093,z,6.59,7.41,0,1.1,1,.586,.216,true)
   }
   lamp(x,y+5.098,z,true)
 }
 // A canvas ridge with separate tension ribs, reflective strips and an
 // open door looking through to the service desk and inner equipment.
 function tent(x,z,c,medical=false){
   const y=Y(x,z),w=3.05,d=2.43
   puff(3,x,y+.059,z,9.62,11.46,0,.021,.024,.027,.93,true)
   box(slate,x,y+.078,z,d*2,.141,w*2)
   box(c,x-d,y+1.2,z,.07,2.39,w*2)
   for(const s of [-1,1]){
     const out=z+w*s
     box(c,x,y+1.186,out,d*2,2.327,.054)
     box(c,x,y+2.911,z+1.576*s,d*2+.26,.091,3.374,0,0,.349*s)
     box(cream,x,y+2.365,z+3.121*s,2*d+.23,.179,.096)
     box(c,x+d,y+1.204,z+s*2.072,.057,2.36,1.987)
     box(cream,x+d+.04,y+.661,z+s*2.087,.048,.116,1.975)
     box(carbon,x+d+.055,y+1.491,z+s*2.086,.033,.667,1.193)
     for(let k=-1;k<=1;k++)box(steel,x+d+.075,y+1.492,z+s*2.086+.35*k,.021,.674,.034)
     for(let i=0;i<=4;i++){
       const a=x-d+i*d*.5
       line(steel,a,y,out,a,y+2.399,out,.033)
       line(steel,a,y+2.331,z+s*3.144,a,y+3.541,z,.042)
       if(i%2===0)line(cream,a,y+2.368,out,a,y+.037,z+s*4.027,.015)
     }
     box(c,x+d+.015,y+1.23,z+s*1.12,.151,2.339,.174)
     box(cream,x+d+.088,y+1.221,z+s*1.12,.068,.138,.189)
   }
   for(let i=0;i<14;i++)box(c,x+d,y+2.356+i*.081,z,.089,.091,5.987-i*.433)
   box(cream,x+d+.081,y+2.757,z,.148,.757,1.968)
   // Service symbol on a white fascia, with a different outline per role.
   if(medical){
     box(jade,x+d+.173,y+2.737,z,.071,.576,.219)
     box(jade,x+d+.175,y+2.737,z,.071,.211,.601)
   }else{
     for(const s of [-1,1]){
       box(c,x+d+.183,y+2.701,z+s*.148,.058,.099,.467,0,0,s*.53)
       box(c,x+d+.183,y+2.861,z+s*.148,.058,.083,.467,0,0,s*.53)
     }
   }
   box(cream,x+1.497,y+.922,z,.847,.117,2.149)
   for(const s of [-1,1])box(carbon,x+1.497,y+.462,z+.847*s,.651,.846,.079)
   box(slate,x+1.436,y+1.18,z-.477,.083,.39,.544,-.16)
   box(black,x+1.482,y+1.18,z-.477,.017,.306,.483,-.16)
   crate(x+.079,y+.156,z+.574,water)
 }
 // Lightweight, articulated relief workers in the game's frog proportions.
 function staff(x,z,c,k){
   const y=Y(x,z),a=t*2.37+k,b=.012*sin(a)
   puff(3,x,y+.065,z,1.453,1.414,k,.014,.019,.028,.77,true)
   for(const s of [-1,1]){
     sphere(navy,x+.056,y+.124,z+s*.186,.241,.113,.139)
     sphere(carbon,x,y+.401,z+s*.173,.156,.368,.149)
   }
   sphere(amber,x,y+.919+b,z,.366,.631,.433)
   sphere(c,x,y+.899+b,z,.407,.482,.468)
   sphere(cream,x+.004,y+.878+b,z,.416,.109,.474)
   for(const s of [-1,1]){
     const a1=s===1?.313+.099*sin(a):.123
     line(c,x,y+1.166+b,z+.31*s,x+.068,y+.92+b,z+.529*s,.133)
     line(amber,x+.068,y+.92+b,z+.531*s,x+.366,y+.747+a1+b,z+.352*s,.091)
     sphere(0x583d26,x+.361,y+.747+a1+b,z+.349*s,.093,.116,.113)
   }
   sphere(amber,x+.053,y+1.416+b,z,.271,.353,.288)
   for(const s of [-1,1]){
     sphere(0x8da35f,x+.279,y+1.49+b,z+.136*s,.045,.073,.075)
     sphere(black,x+.312,y+1.49+b,z+.136*s,.025,.043,.045)
   }
   box(carbon,x+.319,y+1.388+b,z,.022,.014,.184)
   sphere(cream,x+.041,y+1.688+b,z,.287,.141,.313)
   sphere(c,x+.094,y+1.623+b,z,.364,.032,.314)
   if(k%2)box(carbon,x+.411,y+1.211+b,z+.344,.052,.285,.121)
 }

 const moved=new T.Matrix4(),base=new T.Matrix4(),inverse=new T.Matrix4()
 const pt=new T.Vector3(),rot=new T.Quaternion(),one=new T.Vector3(1,1,1)
 function equipment(medicalColor){
   root.updateMatrix();inverse.copy(root.matrix).invert()
   const saved=puff
   for(const o of e.siteItems||siteLayout(e)){
     if(!o.mass||o.skip)continue
     if(o.body){
       const b=o.body
       moved.compose(pt.copy(b.translation()),rot.copy(b.rotation()),one)
         .premultiply(inverse).multiply(base.makeTranslation(-o.x,-o.y-o.h*.5,-o.z))
       props.frame(moved)
       puff=(cell,x,y,z,...args)=>{
         pt.set(x,y,z).applyMatrix4(moved)
         if(args.at(-1)!==true||pt.y-y<.16)saved(cell,pt.x,pt.y,pt.z,...args)
       }
     }
     const {x,y,z,index:i}=o
     if(o.type==='cone')traffic(x,z,i)
     else if(o.type==='rail')barricade(x,z,o.d,true)
     else if(o.type==='crate')crate(x,y,z,i%3===1?slate:i%3===2?amber:water,o.k)
     else if(o.type==='cot'){
       box(cream,x,y+.619,z,.817,.14,1.936)
       box(medicalColor,x,y+.681,z,.827,.132,1.271)
       for(const r of [-1,1]){
         line(steel,x+.339*r,y+.571,z+.699,x+.339*r,y+.033,z-.689,.038)
         line(steel,x+.339*r,y+.571,z-.699,x+.339*r,y+.033,z+.689,.038)
       }
     }
     props.frame(null);puff=saved
   }
 }
 function incident(){
   const medical=id==='medical',medicalColor=medical?jade:orange
   const utilities=id==='power'||id==='station'
   const restricted=id==='closure'||id==='rubble'
   const color=medical?jade:id==='aid'?water:id==='station'?blue:id==='power'?amber:orange
   if(id==='rescue'&&e.y<-8){
     // A buoyed search line and a small covered rescue raft drift with the swell.
     const y=.243+.179*sin(t*1.69)
     for(let i=0;i<12;i++){
       const a=tau*i/12,x=8*cos(a),z=8*sin(a)
       sphere(orange,x,.144*sin(a+2*t),z,.351,.462,.34)
       if(i%3===0)lamp(x,.533,z,true,i*.11)
     }
     box(carbon,0,y,0,4.42,.487,3.174)
     for(const s of [-1,1])pipe(orange,0,y+.179,s*1.422,.361,4.926,.361,PI*.5)
     box(orange,-.177,y+1.241,0,3.509,.134,3.046)
     for(const s of [-1,1])for(const d of [-1,1])pipe(steel,d*1.417,y+.721,s*1.209,.042,.97,.042)
     lamp(-.117,y+1.441,0,true)
     return
   }
   equipment(medicalColor)
   if(restricted){
     for(const s of [-1,1]){
       mast(-1,s*5.21,amber)
     }
     if(id==='rubble'){
       for(let i=0;i<count(141);i++){
         const x=(R(i*11)-.5)*7.131,z=(R(i*11+1)-.5)*10.471
         const k=(.071+R(i*11+2)**2*.921)*max(.241,1.25-.024*(x*x+z*z))
         const h=Y(x,z)+k*.43
         if(i%4===0)box(i%12===0?wood:steel,x,h,z,k*3.2,k*.398,k*.724,.417*sin(i),i*.38)
         else block(x,h,z,k,i,.334,.273,.21)
       }
       for(let i=0;i<count(43);i++){
         const u=cycle(t*.138+R(i*12)),x=R(i*21)*5-2.5,z=R(i*21+7)*9-4.5
         puff(2,x,Y(x,z)+2.89*u,z,3.506,3.118,i-u,.53,.431,.34,P*.321*sin(PI*u))
       }
     }else{
       box(navy,1,2.737,0,.17,1.115,2.64)
       pipe(steel,1,1.23,0,.085,2.46,.085)
       for(const s of [-1,1])box(amber,1.095,2.737,0,.061,.134,1.21,0,0,s*.736)
     }
     staff(3.986,-3.687,orange,1)
     return
   }
   if(id==='power'){
     for(const s of [-1,1]){
       const z=s*4.716,y=Y(0,z)
       pipe(wood,0,y+3.811,z,.121,7.622,.121)
       box(steel,0,y+7.413,z,2.371,.167,.163)
       for(const k of [-1,1]){
         const x=.788*k
         pipe(cream,x,y+7.603,z,.093,.224,.093)
         line(carbon,x,y+7.72,z,x+.129,y+5.79,.414*s,.027)
         line(carbon,x+.129,y+5.79,.414*s,x+.303,y+4.981,.604*s,.027)
       }
     }
     const y=Y(1.94,2.771)
     box(amber,1.94,y+.811,2.771,1.424,1.622,2.516)
     for(let i=0;i<8;i++)box(carbon,2.661,y+.467+i*.107,2.719,.031,.039,1.547)
     lamp(1.94,y+1.741,2.771,true)
     const spark=cycle(t*.672)
     for(let i=0;i<42;i++){
       const age=spark+R(i*3)*.23
       puff(6,.91+age*cos(i),Y(0,0)+4.981-4.83*age**2,age*sin(i),.069,.239,i*.11,.967,2.811,6.17,max(0,1-age*2.6))
     }
   }else tent(-.641,0,color,medical)
   mast(-.517,-4.941,color,utilities);mast(-1.647,5.54,color)
   if(id==='station'){
     for(let i=0;i<2;i++){
       const z=i?2.147:-2.711,x=4.571,y=Y(x,z)
       pipe(steel,x,y+1.02,z,.051,2.04,.051)
       for(let j=0;j<5;j++)pipe(cream,x,y+1.81+.047*j,z,.182,.024,.182)
       const a=t*3.92+i
       pipe(steel,x,y+2.136,z,.044,.334,.044)
       for(let k=0;k<3;k++){
         const ang=a+tau*k/3,X=x+.427*cos(ang),Z=z+.427*sin(ang)
         line(steel,x,y+2.254,z,X,y+2.254,Z,.019)
         sphere(black,X,y+2.254,Z,.094,.092,.086)
       }
     }
   }
   staff(3.919,-1.297,color,1)
   staff(5.142,1.874,water,2)
   if(e.dispatch||e.team)staff(7.72,-.571,amber,3)
 }
 // A single service van shares the incident props' instancing pools. Its
 // entry curve eases to a stop off the flank. Support is cosmetic beyond
 // its existing rescue progress and does not add a vehicle to traffic.
 function relief(){
   const brigade=e.team==='brigade',medical=e.team==='medics',water=e.y<=-9.97
   if(water||e.team==='harbor'){
     if(!water)return
     const approach=1-smooth(.03,.88,e.aid)
     const x=57*approach+9,z=7,y=waterY+.26*sin(t*1.11)
     box(carbon,x,y+.17,z,5.89,.68,2.17)
     for(const s of [-1,1])pipe(orange,x,y+.4,z+s*1.04,.29,5.63,.29,PI*.5)
     box(white,x+.45,y+1.26,z,2.45,1.52,1.97)
     box(navy,x+.45,y+1.65,z,2.49,.64,2)
     box(orange,x+.45,y+2.01,z,2.68,.13,2.19)
     lamp(x+.47,y+2.24,z,true)
     for(let i=0;i<32;i++){
       const a=cycle(t*.49+i*.567)
       puff(2,x+3+a*12,y+.35,z+(i%2?1:-1)*(1+a*2),2+3*a,1.38,i,1.2,1.38,1.46,approach*(1-a))
     }
     return
   }
   const age=e.age-e.dispatch
   const approach=1-smooth(.02,.8,e.aid)
   // Stop and anchor at a fixed world location while the front moves.
   const x=6.25+approach*34-min(age,12)*e.speed,z=brigade?(e.id==='wildfire'?26:e.id==='industrial'?13:7.5):7.31
   const y=Y(x,z),color=brigade?0xcd201c:medical?white:e.team==='rescue'?0xe87620:amber
   puff(3,x,y+.069,z,9.5,4.66,0,.016,.011,.01,.86,true)
   box(carbon,x,y+.479,z,5.82,.24,2.06)
   box(color,x+.913,y+1.661,z,3.74,2.049,2.271)
   box(color,x-1.918,y+1.358,z,1.839,1.96,2.213)
   box(0x1c3142,x-1.952,y+1.86,z,1.751,.752,2.246)
   box(color,x-1.88,y+2.34,z,1.92,.168,2.286)
   box(carbon,x-2.898,y+.84,z,.148,.564,1.48)
   for(const s of [-1,1]){
     box(white,x-2.916,y+.906,z+s*.869,.08,.202,.31)
     box(cream,x+.911,y+1.11,z+s*1.153,3.733,.134,.05)
     for(const r of [-1,1]){
       const X=x+1.842*r
       pipe(black,X,y+.47,z+s*1.065,.451,.37,.451,0,0,PI/2)
       pipe(steel,X,y+.47,z+s*1.249,.239,.053,.239,0,0,PI/2)
     }
     if(medical){
       box(0xd93239,x+.929,y+1.84,z+s*1.156,.208,.98,.04)
       box(0xd93239,x+.929,y+1.84,z+s*1.157,.98,.208,.04)
     }else for(let k=0;k<8;k++)box(k%2?steel:slate,x+.971,y+1.392+.141*k,z+s*1.147,3.082,.126,.038)
     lamp(x-1.71,y+2.574,z+.698*s,s>0,s*.181)
   }
   if(e.aid<.77)return
   staff(x-2.77,z-1.96,brigade?orange:medical?jade:amber,4)
   if(!brigade||!['fire','industrial','wildfire'].includes(e.id))return
   // A roof monitor sweeps across flame clusters. A parabolic arc ends in
   // a mist fan, then intermittent steam rises from the wetted patch.
   const range=e.id==='wildfire'?19:e.id==='industrial'?8:5
   const X=sin(t*.82)*1.42,Z=range*.39*sin(t*1.4),Y0=y+3.29,Y1=Y(X,Z)+.43
   pipe(steel,x,Y0-.31,z,.182,.59,.182)
   const h=2.5+.09*hypot(X-x,Z-z)
   let a=x,b=Y0,c=z
   for(let j=1;j<=25;j++){
     const f=j/25,A=x+(X-x)*f,B=Y0+(Y1-Y0)*f+h*4*f*(1-f),C=z+(Z-z)*f
     line(j===1?carbon:0xb2d5eb,a,b,c,A,B,C,j===1?.117:.042+.046*f)
     a=A;b=B;c=C
     const ph=cycle(j*.437-t*3)
     puff(7,A+f*.38*sin(j+t*3),B+ph*.44*f,C,.164+.31*f,.188+.288*f,j,.72,.891,.99,.74)
   }
   for(let i=0;i<count(47);i++){
     const u=cycle(t*.77+R(9*i)),r=.72+u*2.4
     puff(i%3,X+u*1.94*cos(i),Y1+u*3,Z+u*3*sin(i),r,r,i-u,.62,.82,.89,.49*(1-u))
   }
 }
 function littoral(){
   const ice=id==='seaice',debris=id==='flotsam'
   for(let i=0;i<count(ice?96:debris?67:105);i++){
     const a=i*2.39996+sin(t*.183+i)*.087,r=1.496+R(i*13)*45
     const x=cos(a)*r,z=sin(a)*r
     const y=waterY+.163*sin(.716*x+.261*z+1.269*t)
     const k=.635+R(i*13+4)
     if(ice){
       const tint=i%3===0?0xc5deed:i%3===1?0x9ccad7:0xeaf7fb
       chip(tint,x,y,z,k*3.88,k*.423,k*2.44,.112*sin(a+t),a,.056*cos(t+a))
       if(i%3===0)chip(0xc3e5f7,x+.31,y+.137,z,k*1.385,k*.49,k*2.02,.117*sin(a+t),a)
     }else if(debris){
       if(i%4===0)pipe(i%3?orange:blue,x,y,z,.363,k*1.423,.363,1.237+.109*sin(i+t),a)
       else box(i%3?wood:cream,x,y+.049,z,2.429*k,.113*k,.339*k,.108*sin(i+t),a,.11)
     }else{
       const bloom=e.effect==='algae',spill=id==='spill'
       const color=spill?[.079,.053,.092]:bloom?[.09,.467,.111]:[.613,.336,.088]
       const width=k*11*(.38+.62*P),glint=.5+.5*sin(2*a+t*.687)
       puff(i%3,x,y+.109,z,width,width*.841,a,...color,P*.859,true)
       if(spill)puff(2,x,y+.122,z,width*.716,width*.572,a,.199+glint*.33,.178,.884-glint*.462,P*.341,true)
     }
   }
 }
 function swarm(){
   for(let i=0;i<count(291);i++){
     const a=i*2.39996+t*(.29+.24*R(i*3)),r=1+24*R(i*9+5)
     const x=r*cos(a)+6.24*sin(t*.857+i*.018),z=r*sin(a)+2.83*cos(i*.361+t*1.151)
     const y=Y(x,z)+1.61+R(i*12+5)*7.164+1.13*sin(2.595*t+i)
     const odd=sin(t*32+i),angle=-a
     chip(i%3===0?0x795521:0x382b15,x,y,z,.111,.038,.042,.21*odd,angle,0)
     for(const s of [-1,1])box(i%4===0?0x947547:0x614521,x+sin(angle)*s*.069,y+.035+.057*odd,z+cos(angle)*s*.069,.117,.008,.154,0,angle,-s*odd*.932)
   }
   for(let i=0;i<count(390);i++){
     const x=R(i*11)*64-32+sin(t+i)*3.14,z=R(i*11+1)*58-29
     const y=Y(x,z)+1.693+R(i*11+2)*9+sin(i*.73+t*1.91)
     puff(7,x,y,z,.11,.267,t+i,.042,.027,.011,P*.821)
   }
 }
 function air(){
   const heat=id==='heat',wind=id==='wind',frost=id==='frost'
   const n=count(heat?103:wind?136:frost?249:188)
   for(let i=0;i<n;i++){
     const a=R(i*5+3),b=R(i*5+4),u=cycle(t*(wind?.391:.154)+R(i*5))
     if(heat){
       const x=px+(a-.56)*49,z=pz+(b-.5)*57,h=Y(x,z)
       puff(2,x+.383*sin(i*1.73+t*2.18),h+.089+u*1.316,z,4.91,1.338+u,t*.073,
         1.17,.924,.587,P*.151*sin(PI*u))
       if(i%3===0)puff(3,x,h+.104,z,6.21,4.34,i,.937,.616,.223,P*.183,true)
     }else if(frost){
       const x=px+(a-.55)*71,z=pz+(b-.5)*72,h=Y(x,z)
       puff(i%2,x,h+.063,z,6.96,5.24,i,.74,.857,1.013,.991*P,true)
       puff(6,x,h+(1-u)*6.21,z,.071,.081,i,.86,.939,1.37,.741*P)
       if(i%7===0)puff(2,x,h+u*4,z,11.37,6.44,i+t*.083,.814,.926,.993,.29*P*sin(u*PI))
     }else if(wind){
       const x=px+u*65-37,z=pz+(b-.5)*41+1.362*sin(u*9+i)
       const h=Y(x,z)+.536+a*4.79+sin(u*11+i)*1.33
       chip(i%2?0x9a5933:0x859246,x,h,z,.192*a+.054,.022,.083,i+t*6.376,a*t*5.6,t*1.419)
       if(i%6===0)puff(2,x,h,z,13.743,3.16,.131,.593,.522,.396,.238*sin(u*PI)*P)
     }else{
       const r=3.742+u*17.01,s=2.473+u*12.508
       const x=WX*u*7.92+(a-.5)*r,z=WZ*u*7.92+(b-.5)*r
       puff(i%3,x,Y(x,z)+1.29+u*(7.64+4.28*a),z,s,s*(.66+b*.51),i+u,
         .599+.22*a,.619+.169*a,.544+.19*a,P*.574*sin(PI*u))
     }
   }
 }

 // The auroral curtain is a folded surface, not a static sky texture.
 let curtain
 function aurora(){
   const bands=3,samples=144,rows=6
   if(!curtain){
     const g=new T.BufferGeometry(),n=bands*rows*(samples+1),index=[]
     for(let b=0;b<bands;b++)for(let i=0;i<samples;i++)for(let j=0;j<rows-1;j++){
       const k=(b*(samples+1)+i)*rows+j
       index.push(k,k+1,k+rows,k+1,k+rows+1,k+rows)
     }
     g.setIndex(index)
     for(const [key,d] of [['position',3],['color',4],['normal',3]]){
       const a=new T.BufferAttribute(new Float32Array(n*d),d).setUsage(T.DynamicDrawUsage)
       if(key==='normal')for(let i=0;i<n;i++)a.setXYZ(i,0,1,0)
       g.setAttribute(key,a)
     }
     const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide})
     m.forceSinglePass=true
     curtain=new T.Mesh(g,m);curtain.frustumCulled=false;curtain.renderOrder=1
     curtain.name='Auroral oval · folded curtains';root.add(curtain)
   }
   curtain.visible=true
   const {position,color}=curtain.geometry.attributes
   for(let b=0,k=0;b<bands;b++)for(let i=0;i<=samples;i++){
     const a=(i/samples-.5)*4.59+b*.271-.271
     const r=490+b*127+68*sin(a*4+t*.241+b)+36*sin(7*a-t*.443)+18*cos(a*13.165+t*.214)
     const y=py+64+b*44+21*sin(a*4+t*.331+b)+11*cos(a*1.37+t*.33)
     const intensity=P*(.371+.217*cos(.74*t+a*6)+.269*R(i+b*samples))*(1-abs(i/samples-.5)**4*16)
     for(let j=0;j<rows;j++){
       const h=[0,.074,.143,.281,.648,1][j],angle=a+h*.081
       const dist=r-h*19,ht=(146+72*R(i))*h
       position.setXYZ(k,px-cos(angle)*dist,y+ht,pz+sin(angle)*dist)
       const purple=b===1
       color.setXYZW(k++,purple?.543:.027+.129*h,purple?.094:1.41-.91*h,purple?1.42:.357+h*.614,intensity*[0,.88,.97,.57,.172,0][j])
     }
   }
   position.needsUpdate=color.needsUpdate=true
 }
 function streaks(){
   for(let i=0;i<count(11);i++){
     const u=cycle(t*(.118+.127*R(i+5))+R(i*17)),height=114+92*R(i)
     const side=i%2?1:-1,bright=P*sin(PI*u)
     const x=px-371-147*R(i*11)
     const z=pz+side*(u-.5)*907,y=py+height*(1.11-.937*u)
     for(let j=0;j<39;j++){
       const f=j/38,k=4.51+4.63*f
       puff(6,x-68*f,y+height*.223*f,z-side*214*f,k*2.4,k,.039,.51+.379*f,.841,1.723,bright*(1-f))
     }
     puff(6,x,y,z,17,17,0,4.13,4.73,6.167,bright)
     puff(3,x,y,z,32,32,0,1.72,2.137,3.711,bright*.53)
   }
 }
 function clear(){root.visible=false}
 function update(next,camera){
   if(!next)return clear()
   if(!shapes){
     props=sceneProps(root);shapes=hazardShapes(root)
     ;({box,sphere,pipe,cone,chip,line}=props)
     ;({puff,block}=shapes)
   }
   e=next;id=e.id;t=e.age
   Q=clamp(e.quality??1);P=Math.sqrt(clamp(e.power))
   ground=e.ground
   root.visible=true
   root.position.set(e.x,e.y,e.z);root.rotation.y=-Math.atan2(e.dz,e.dx)
   shapes.start(camera);props.start()
   if(curtain)curtain.visible=false
   const a=e.px-e.x,b=e.pz-e.z
   px=a*e.dx+b*e.dz;py=e.py-e.y;pz=b*e.dx-a*e.dz
   WX=e.windX*e.dx+e.windZ*e.dz;WZ=e.windZ*e.dx-e.windX*e.dz
   waterY=max(-10,e.waterLevel??-10,e.y)-e.y
   if(sets.has(id))incident()
   else if(id==='aurora')aurora()
   else if(id==='streak')streaks()
   else if(id==='swarm')swarm()
   else if(['flotsam','algae','seaice','spill'].includes(id))littoral()
   else if(['wind','heat','frost','plume'].includes(id))air()
   else root.visible=!!e.team
   if(e.team&&e.aid>.025)relief()
   props.commit();shapes.commit()
 }
 return {clear,update,dispose(){
   clear();shapes?.dispose();shapes=null;props=null;curtain=null;root.clear();root.removeFromParent()
 }}
}
