import * as T from 'three'
import {reliefMaterial} from '../surfaceDetail.js'
import {seedRandom} from '../model.js'
import {Stonework} from './settlements.js'

const {cos,sin,PI,floor,abs,hypot,min,max}=Math,TAU=PI*2
// Each start lies on the right side of the same clockwise road. Long
// tangents around the stops leave room to accelerate with a heavy vehicle.
export const mesaStarts=[
 [-385,-1417.35,0],[1417.35,-375,PI/2],[390,1417.35,PI],[-1417.35,380,-PI/2]
]
const controls=[
 [-985,-1324],[-608,-1420],[-468,-1420],[-217,-1420],[-74,-1420],
 [260,-1303],[566,-1480],[948,-1401],[1250,-1188],[1220,-889],[1420,-620],
 [1420,-482],[1420,-184],[1420,-38],[1470,373],[1201,664],[1228,1050],
 [934,1377],[610,1420],[492,1420],[132,1420],[0,1420],[-289,1215],
 [-589,1436],[-1070,1370],[-1376,1179],[-1545,889],[-1420,619],
 [-1420,483],[-1420,136],[-1420,2],[-1279,-411],[-1576,-837],[-1384,-1163]
]
const path=new T.CatmullRomCurve3(controls.map(([x,z])=>new T.Vector3(x,0,z)),true)
path.arcLengthDivisions=4032
const circumference=path.getLength(),N=Math.ceil(circumference/5.8)
export const mesaRoute=path.getSpacedPoints(N).map(v=>[v.x,v.z])
const distances=mesaRoute.map(([x,z],i)=>{
 const [X,Z]=mesaRoute[(i+1)%N],[u,v]=mesaRoute[(i+N-1)%N]
 const a=Math.atan2(Z-v,X-u)
 return {x,z,a,dx:cos(a),dz:sin(a)}
})
const verge=(i,d,along=0)=>{
 const {x,z,dx,dz}=distances[(i+N)%N]
 return [x-dz*d+dx*along,z+dx*d+dz*along]
}
const clear=(x,z,r)=>{
 for(let i=0;i<N;i+=2){
   const a=distances[i]
   if(abs(a.x-x)<r+6&&abs(a.z-z)<r+6&&hypot(a.x-x,a.z-z)<r+6)return false
 }
 return true
}
const clay=0xb35a36,cream=0xffe6b6,amber=0xff9735,steel=0x646761,red=0xb53221
const color=c=>new T.Color(c)

// Tiled desert plates use the same warm sandstone, porphyry and dry asphalt
// palette as the vehicle showroom's linear road. The shared art preload is
// deliberately not started again when this geographic tile is constructed.
function grain(kind,mobile){
 const size=mobile?256:512,r=seedRandom(4637)
 const data=new Uint8Array(size*size*4)
 for(let i=0;i<size*size;i++){
   const u=i%size/size*TAU,v=floor(i/size)/size*TAU
   const lower=3.5*sin(v*4+u+1.4*cos(7*u))+.9*sin(5*u+v*11)
   const dust=23*(r()+r()-1)+7*cos(u*13+v*2)+6*sin(v*21+u*13)
   const stain=kind==='strata'?16*sin(v*36+lower)+8*cos(61*v+u)+16*cos(v*9+.37*lower):
                 kind==='sand'?9*sin(3*u+v+lower*.23)+4*cos(v*49+u*7+lower*.41):41*(r()-.5)
   const s=Math.min(255,191+dust+stain)
   data[i*4]=data[i*4+1]=data[i*4+2]=s;data[i*4+3]=255
 }
 const t=new T.DataTexture(data,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
 t.anisotropy=mobile?2:8;t.needsUpdate=true
 return t
}
// Indexed grids retain shared normals across adjacent strips, with one
// material per sector. No duplicated geometries for the thousands of strata.
class Surface{
 constructor(){this.p=[];this.uv=[];this.c=[];this.i=[]}
 grid(W,H,sample){
   for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
     const [x,y,z,c,u,v]=sample(i,j),k=this.p.length/3
     this.p.push(x,y,z);this.uv.push(u,v);this.c.push(c.r,c.g,c.b)
     if(i&&j)this.i.push(k-W-2,k-1,k-W-1,k-W-1,k-1,k)
   }
 }
 done(root,material,name){
   if(!this.i.length)return
   const g=new T.BufferGeometry()
   g.setIndex(this.i)
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
   g.computeVertexNormals();g.computeBoundingSphere()
   const mesh=new T.Mesh(g,material)
   mesh.name=name;mesh.receiveShadow=true;root.add(mesh)
   this.p.length=this.uv.length=this.c.length=this.i.length=0
 }
}
function survey(root,materials,b,e,mobile,obstacles){
 const sand=new Surface(),asphalt=new Surface(),mark=new Surface()
 const n=mobile?81:126
 const hills=obstacles.filter(o=>o.w>29&&o.y-o.h*.5<1)
 sand.grid(n,n,(i,j)=>{
   const x=4100*(i/n-.5),z=4100*(j/n-.5)
   let shade=.81+.19*sin(.007*x+cos(.024*z))+.08*cos(.03*z+.009*x)+.09*sin(i*3.96+j)
   for(const o of hills){
     const u=abs(x-o.x-o.w*.26)/o.w
     if(u>1.54)continue
     const v=abs(z-o.z-o.d*.3)/o.d
     if(v>1.51)continue
     shade*=1-.54*max(0,min(1,1.42-u*u-v*v))
   }
   return [x,.008,z,color(0xe18852).multiplyScalar(shade),x/15,z/15]
 })
 sand.done(root,materials.sand,'戈壁 · 冲积平原')
 const bands=[-7.8,-5.76,-5.54,-4.42,-3.38,-2.5,-1.66,0,1.66,2.5,3.38,4.42,5.54,5.76,7.8]
 const period=Math.round(circumference/10)
 for(let k=0;k<N;k+=236){
 asphalt.grid(min(236,N-k),bands.length-1,(u,j)=>{
   const i=u+k
   const d=bands[j],a=abs(d),[x,z]=verge(i,d),worn=abs(abs(a-2.53)-.88)<.23
   const c=color(a>5.72?(a>6?0xde8b56:0xb4734a):a>5.28?0x887b6c:0x5e5a59)
   c.multiplyScalar((worn?.83:1)+.048*cos(i%N*1.72+j)+.02*sin(j*5.38))
   return [x,.035,z,c,i/N*period,d*.26]
 })
 asphalt.done(root,materials.asphalt,'赤岩公路 · 闭环')
 }
 for(const q of [-1,1])for(const line of [.155,5.05]){
   const c=color(line>1?0xffebc7:0xffb428)
   mark.grid(N,1,(i,j)=>{
      const [x,z]=verge(i,q*line+(j-.5)*(line>1?.16:.147))
      return [x,.051,z,c,0,0]
   })
 }
 mark.done(root,materials.plain,'双黄线与路肩')
 for(let i=0;i<N;i+=5)for(const q of [-1,1]){
   const [x,z]=verge(i,6.23*q)
   if(abs(x+315)<28&&z< -1350&&q===1)continue
   b.box(0xe5c597,x,.393,z,.15,.84,.15)
   b.box(0x423a34,x,.64,z,.155,.214,.155)
   e.box(q>0?0xff6541:0xffcc84,x,.68,z,.16,.086,.162)
 }
}
const terraces=[
 [-.05,1.41,0x964526],[.08,1.31,0xad5032],[.24,1,0xd37442],[.34,.92,0xbd572e],
 [.43,.884,0x994226],[.455,.929,0xe0854c],[.48,.897,0xf1995f],[.68,.75,0xca542e],
 [.72,.81,0xea8053],[.74,.78,0xb24830],[.89,.72,0xe5804c],[.91,.741,0xf3bc7c],
 [.98,.71,0xb85230],[1,.64,0xdf8552],[1.032,.34,0xd17949],[1.04,.001,0xe9a06a]
]
function butte(s,obstacles,x,z,a,h,r,mobile){
 const phase=r()*TAU,shade=.66+.29*r(),n=a<26?(mobile?9:12):mobile?15:25
 const profile=a>39&&!mobile?terraces:a>26?[0,1,2,4,5,6,7,9,10,11,12,14,15].map(i=>terraces[i]):
 [0,1,2,5,7,9,10,12,15].map(i=>terraces[i])
 const flare=(a1,v)=>.13*sin(5*a1+phase)+.059*cos(9*a1+.64*phase+v*.2)+.069*sin(3*a1+.9*v+phase)
 s.grid(n,profile.length-1,(i,j)=>{
   const t=i/n*TAU,[v,width,c]=profile[j]
   const w=flare(t,v),radius=a*width*(1+w)
   const y=h*(v+.028*cos(3*t+phase)*width+.032*w)
   return [x+radius*cos(t),y,z+radius*sin(t)*.78,color(c).multiplyScalar(shade*(1+1.4*w)),i/n*Math.round(a/4),v*h*.075+w*.53]
 })
 obstacles.push({x,y:h*.125,z,w:a*1.81,h:h*.25,d:a*1.43},
   {x,y:h*.63,z,w:a*1.21,h:h*.76,d:a*.97})
}
function sandstone(root,materials,mobile,obstacles){
 const shape=new Surface(),r=seedRandom(31112)
 const stone=(x,z,w,h)=>butte(shape,obstacles,x,z,w,h,r,mobile)
 // The Twin Peaks and the two walls of the gateway are not scattered props.
 stone(-166,-1550,52,176);stone(-36,-1581,63,192)
 stone(-137,-1628,31,86);stone(-110,-1531,24,56)
 stone(-4,-1280,66,110)
 for(let k=0;k<10;k++){
   const [x,z]=verge(floor(N*(.375+.01*k)),132+28*cos(k*2))
   stone(x,z,29+r()*25,53+r()*96)
   stone(1591+32*sin(k*3),-158+53*k,19+r()*36,43+r()*75)
 }
 for(const q of [-1,1])stone(1420+q*85,-262,34,68)
 // A naturally eroded arch with radial compression along the top and
 // separate overhead collision. The lane remains clear across both shoulders.
 shape.grid(60,21,(i,j)=>{
   const alpha=i/60*PI,t=j/21*TAU
   const x=cos(alpha),y=sin(alpha),edge=1-y
   const rough=.9*cos(5*t+alpha*11)+.69*sin(3*t-alpha*7)
   const scale=7.3+8.7*edge**2+1.17*rough
   const c=terraces[2+((Math.round(y*14+rough*.22)+12)%12)][2]
   return [1420+x*(39+cos(t)*scale),-1+y*(46+cos(t)*scale),-262+sin(t)*scale*1.16,
     color(c).multiplyScalar(.86+.16*cos(t)+.074*rough),alpha*5,t*1.3]
 })
 for(const q of [-1,1]){
   obstacles.push({x:1420+q*36,y:13,z:-262,w:23,h:26,d:21})
   obstacles.push({x:1420+q*26,y:30,z:-262,w:21,h:17,d:16})
 }
 obstacles.push({x:1420,y:43,z:-262,w:41,h:14,d:17})
 shape.done(root,materials.rock,'落日拱门 · 双峰')
 for(const q of [-1,1])for(const p of [-1,1]){
   for(let i=0;i<94;i++){
     const a=i<32?45+68*r():10+36*r()
     const x=q*r()*(2010-1.86*a),z=p*r()*(2010-1.86*a)
     if(!clear(x,z,a*1.82+13))continue
     if(abs(z+1420)<272&&abs(x+190)<404)continue
     if(abs(x+1420)<383&&abs(z-168)<680)continue
     if(abs(x-1420)<175&&abs(z+272)<180)continue
     stone(x,z,a,(.62+r()*1.64)*a)
   }
   shape.done(root,materials.rock,'丹霞 · 侵蚀阶地')
 }
}

function sign(root,cn,en,x,y,z,angle,size,tint='#24615d'){
 let map=null
 if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas')
   canvas.width=768;canvas.height=288
   const g=canvas.getContext('2d')
   g.fillStyle=tint;g.fillRect(0,0,768,288)
   g.strokeStyle='#fff2ce';g.lineWidth=6;g.strokeRect(13,13,742,262)
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff7de'
   g.font='bold 116px system-ui,sans-serif';g.fillText(cn,384,116,694)
   g.font='bold 46px sans-serif';g.fillText(en,384,224,689)
   map=new T.CanvasTexture(canvas)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 }
 const m=new T.MeshBasicMaterial({map})
 const panel=new T.Mesh(new T.PlaneGeometry(size,size*.375),m)
 panel.position.set(x,y,z);panel.rotation.y=angle
 panel.name=cn;root.add(panel)
}
function outpost(root,b,e,obstacles){
 const X=-315,Z=-1392,glass=0x38505d
 b.floor(0xb78b6b,X,.027,Z-5,52,30)
 b.box(red,X,2.36,Z,21,4.72,9.6)
 b.box(cream,X,4.57,Z,22.4,.85,10.35)
 b.box(red,X,5.06,Z,22.55,.19,10.43)
 b.box(0xf1d398,X,.25,Z-1,22.57,.47,11.5)
 obstacles.push({x:X,y:2.6,z:Z,w:21.2,h:5.2,d:9.6})
 for(const side of [-1,1]){
   for(let k=0;k<5;k++){
     const x=X+side*(2.78+k*1.62)
     b.box(0xffdcc4,x,2.26,Z-4.83,1.65,2.38,.1)
     b.box(glass,x,2.26,Z-4.92,1.53,2.24,.12)
     b.box(0x718f90,x,2.28,Z-4.99,1.51,.06,.03)
     e.box(0xffcb81,x,3.27,Z-5,1.18,.064,.03)
   }
   b.box(0x6e828e,X+.92*side,1.83,Z-4.91,1.76,3.2,.21)
   b.box(0x2b4752,X+.92*side,2.15,Z-5.05,1.58,2.23,.18)
   b.box(cream,X+.34*side,1.76,Z-5.18,.09,.53,.083)
   for(let j=0;j<3;j++){
     const x=X+side*(3.32+j*2.21)
     b.box(0xb62818,x,5.66,Z,1.72,1.19,1.68)
     for(let i=0;i<6;i++)b.box(0x615a53,x,5.26+i*.15,Z-.87,1.37,.1,.17)
   }
   for(const q of [-1,1]){
     b.column(steel,X+side*8.43,0,Z-14+q*2.4,4.51,.14,.14,8)
     b.column(red,X+side*8.43,0,Z-14+q*2.4,1.94,.18,.18,8)
     const x=X+side*5+q*1.07,z=Z-14
     b.box(red,x,.89,z,.97,1.78,.9)
     b.box(cream,x,1.35,z,1.09,.69,.98)
     b.box(0x221f26,x,1.41,z-.507,.77,.31,.064)
     e.box(0xffe399,x,1.43,z-.55,.51,.095,.02)
     b.column(red,x,1.69,z,.16,.53,.53,16)
     for(let j=0;j<12;j++){
       const curve=u=>[x+.49+.32*sin(u*PI),1.45-1.01*sin(u*PI)-u*.39,z+.14-.7*u]
       b.rod(0x262624,curve(j/12),curve((j+1)/12),.027,.027,5,false)
     }
     obstacles.push({x,y:.89,z,w:1.05,h:1.78,d:1.04})
   }
 }
 b.box(cream,X,4.72,Z-14,19.53,.5,8.23)
 b.box(red,X,5.06,Z-14,19.79,.22,8.39)
 e.box(0xffbb68,X,4.46,Z-18.05,19.34,.056,.14)
 for(let i=-3;i<=3;i++)e.box(0xffdec4,X+i*2.76,4.45,Z-14,1.46,.092,.44)
 sign(root,'双峰驿站','T W I N   P E A K S',X,6.35,Z-18.24,PI,7.1,'#a83221')
 b.box(steel,X-18,4.3,Z-17,.41,8.64,.36)
 b.box(0x97341e,X-18,7.2,Z-17,.35,3.13,8.14)
 sign(root,'赤岩公路','M E S A   R U N',X-18.24,7.2,Z-17,-PI*.5,8,'#ae402a')
 sign(root,'双峰驿站','F U L L   S E R V I C E',X-17.76,7.2,Z-17,PI*.5,8,'#aa3122')
 // Sagging conductors run along the northern shoulder.
 for(let i=0;i<=12;i++){
   const x=-560+38*i,z=-1431
   b.column(0x62442e,x,0,z,8,.17,.104,8)
   b.box(0x563323,x,7.56,z,.16,.19,3.48)
   for(let k=-1;k<=1;k++){
     b.column(0x92a99b,x,7.64,z+k*1.37,.28,.088,.091,7)
     if(i===12)continue
     const pt=u=>[x+38*u,7.92-1.08*sin(u*PI),z+k*1.37]
     for(let j=0;j<7;j++)b.rod(0x232329,pt(j/7),pt((j+1)/7),.023,.023,4,false)
   }
 }
}
function blades(root,b,e,material,obstacles){
 const rotors=[]
 for(let i=0;i<14;i++){
   const x=i%2?-1656+67*cos(i*1.2):-1213+63*sin(i*.83)
   const z=512-i*86,H=67+11*cos(i*1.56),spin=new Stonework()
   if(!clear(x,z,72))continue
   const azimuth=.16+.43*sin(i*.84)
   b.column(0xe4e8e2,x,0,z,H,2.38,1.03,14)
   b.column(0xabbfc1,x,.1,z,3.1,2.42,2.27,14)
   b.box(0xd7d9cd,x,H,z,3.91,3.26,8.21)
   e.box(0xff4927,x,H+1.91,z,.64,.43,.63)
   spin.oval(cream,0,0,0,1.87,1.87,2.35,9,5)
   for(let j=0;j<3;j++){
     const pt=(t,u)=>[H*.48*t*cos(j*TAU/3)-u*sin(j*TAU/3),
       H*.48*t*sin(j*TAU/3)+u*cos(j*TAU/3),.47*t]
     const section=(t,s)=>pt(t,s*(.13+2.4*(1-t)*min(1,t*6.5))+(1-t)**3)
     for(let k=0;k<11;k++){
       const a=k/11,h=(k+1)/11,c=k===9?red:0xefeee7
       const A=section(a,-1),B=section(h,-1),C=section(h,1),D=section(a,1)
       spin.face(c,A,B,C,D);spin.face(c,D,C,B,A)
     }
   }
   const hub=spin.finish(root,material,'风车坡 · 叶轮',false)
   hub.position.set(x,H,z-4.56);hub.rotation.y=azimuth
   rotors.push({hub,speed:.63+.11*sin(i),phase:i*2.43})
   obstacles.push({x,y:H/2,z,w:4.3,d:4.3,h:H})
 }
 return rotors
}
function markers(root,b,e){
 const tags=[['双峰驿站','TWIN PEAKS'],['落日拱门','SUNSET ARCH'],['仙人掌谷','CACTUS VALLEY'],['风车坡','WIND RIDGE']]
 for(let i=0;i<4;i++){
   const [a,d,theta]=mesaStarts[i]
   const point=(along,r)=>[a+along*cos(theta)-sin(theta)*r,d+along*sin(theta)+cos(theta)*r]
   const [x,z]=point(27,6.41)
   for(const q of [-1,1]){
     const [X,Z]=point(27,q*2.53+6.41)
     b.column(steel,X,0,Z,4.06,.088,.088,7)
     e.box(amber,X,1.42,Z,.18,.12,.18)
   }
   b.box(0x504641,x,3.2,z,abs(cos(theta))>.5?.22:7.37,2.74,abs(cos(theta))>.5?7.37:.22)
   const [u,v]=point(26.86,6.41),[m,n]=point(27.14,6.41)
   sign(root,...tags[i],u,3.2,v,-PI/2-theta,7.21)
   sign(root,...tags[i],m,3.2,n,PI/2-theta,7.21)
 }
}

function contactMap(){
 const n=64,bytes=new Uint8Array(n*n*4)
 for(let k=0;k<n*n;k++){
   const r=hypot((k%n-31.5)/32,(floor(k/n)-31.5)/32)
   bytes[k*4]=bytes[k*4+1]=bytes[k*4+2]=255
   bytes[k*4+3]=255*max(0,1-r*r)**2
 }
 const tex=new T.DataTexture(bytes,n,n)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
function flora(root,materials,mobile){
 const visible=[]
 // Reuse the mesh of each species, subdividing roadside batches so that
 // frustum culling does not submit every leaf on the other side of the park.
 const r=seedRandom(39571),helper=new T.Object3D(),shade=new T.Color()
 const geometry=Array.from({length:7},(_,id)=>{
   const b=new Stonework()
   if(id<3){
     const c=[0x457348,0x5b8846,0x608047][id]
     b.column(c,0,.012,0,3.87,.21,.15,8)
     b.oval(c,0,3.86,0,.149,.22,.149,6,3)
     for(let j=0;j<id+1;j++){
       const a=j*2.51,low=1.34+.65*r(),H=.67+r()*1.35,w=.63+r()*.48
       const pt=(u,y)=>[u*cos(a),y,sin(a)*u]
       const knee=pt(w,low+.51)
       b.rod(c,pt(.096,low),pt(w-.27,low+.12),.143,.137,6,false)
       b.rod(c,pt(w-.27,low+.12),knee,.137,.138,6,false)
       b.rod(c,knee,pt(w,low+.51+H),.138,.104,6,false)
       b.oval(c,w*cos(a),low+.51+H,w*sin(a),.106,.17,.106,5,3)
     }
     if(id===1)b.oval(0xff7439,0,4.07,0,.097,.101,.097,6,3)
   }else if(id<5){
     for(let k=0;k<11;k++){
       const a=2.4*k,d=.17+r()*.31,h=.17+r()*.63
       const v=[0,.015,0],p=[d*cos(a),h,d*sin(a)]
       const u=[cos(a)*d*.41+.084*sin(a),h*.55,sin(a)*d*.41-.084*cos(a)]
       const w=[cos(a)*d*.41-.084*sin(a),h*.55,sin(a)*d*.41+.084*cos(a)]
       const c=id===3?(k%2?0x889342:0x8b9843):(k%2?0xc39445:0x8d7e3f)
       b.face(c,v,u,p,w)
     }
     if(id===3){
       b.column(0x99723e,0,.21,0,.84,.025,.019,5)
       for(let i=0;i<4;i++)b.oval(i%2?amber:red,.071*cos(i*2),.82+i*.093,.071*sin(i*2),.071,.12,.064,3,2)
     }
   }else b.oval(id===5?0xa96947:0xe2965c,0,.003,0,.63,.46,.44,5,3)
   return b.finish(new T.Group(),materials.plain,'',false).geometry
 })
 const penumbra=new T.PlaneGeometry(1,1).rotateX(-PI/2)
 const span=40
 for(let start=0;start<N;start+=span){
   const group=new T.Group()
   root.add(group);visible.push({group,focus:distances[min(N,start+span/2)]})
   const batches=geometry.map(()=>[])
   for(let i=start;i<min(N,start+span);i++){
     const {x,z}=distances[i],valley=z>1114&&abs(x)<990
     for(const q of [-1,1]){
       const count=mobile?3:5
       for(let k=0;k<count+(valley?1:0);k++){
         const near=k<count-1,d=near?5.88+8*r()**1.72:12+73*r()**1.76
         const [X,Z]=verge(i,d*q,(r()-.5)*5.78)
         if(abs(X+315)<27&&abs(Z+1392)<21)continue
         const cactus=!near&&r()<(valley?.79:.13)
         const kind=cactus?floor(r()*3):3+floor(r()*4)
         const scale=cactus?.51+1.21*r():kind<5?.36+1.37*r():near?.052+.49*r():.3+3.6*r()
         batches[kind].push([X,Z,scale])
       }
     }
   }
   const shadows=new T.InstancedMesh(penumbra,materials.shade,batches.reduce((n,b)=>n+b.length,0))
   let si=0
   for(let j=0;j<geometry.length;j++){
     const points=batches[j]
     if(!points.length)continue
     const mesh=new T.InstancedMesh(geometry[j],(j===3||j===4)?materials.leaves:materials.plain,points.length)
     mesh.name=j<3?'仙人掌谷 · 巨柱仙人掌':j<5?'丝兰与灌丛':'风蚀砾石'
     for(let k=0;k<points.length;k++){
       const [x,z,s]=points[k]
       helper.position.set(x,j<5?.021:.017,z)
       helper.rotation.set(0,r()*TAU,0)
       helper.scale.set(s,s*(.75+.41*r()),s);helper.updateMatrix()
       mesh.setMatrixAt(k,helper.matrix)
       const width=s*(j<3?1.7:1.27)
       helper.position.set(x+.14*width,.067,z+.17*width)
       helper.rotation.set(0,.74,0)
       helper.scale.set(width,1,width*(j<3?2.8:1.28));helper.updateMatrix()
       shadows.setMatrixAt(si++,helper.matrix)
       mesh.setColorAt(k,shade.setRGB(.65+.42*r(),.66+.36*r(),.66+.38*r()))
     }
     mesh.computeBoundingSphere();group.add(mesh)
   }
   shadows.name='植被 · 接触阴影'
   shadows.computeBoundingSphere();group.add(shadows)
 }
 return (x,z)=>{
   for(const {group,focus} of visible)group.visible=hypot(focus.x-x,focus.z-z)<(mobile?320:490)
 }
}
export function buildMesaPark(site,mobile=false){
 const root=new T.Group(),obstacles=[]
 root.name=site.name||'赤岩公路'
 const mat=options=>new T.MeshStandardMaterial({vertexColors:true,roughness:.88,...options})
 const rock=grain('strata',mobile),asphalt=grain('grit',mobile),sand=grain('sand',mobile)
 const materials={
   shade:new T.MeshBasicMaterial({map:contactMap(),transparent:true,color:0x361a18,opacity:.58,depthWrite:false}),
   sand:reliefMaterial(mat({map:sand}),'silt',.51),
   asphalt:reliefMaterial(mat({map:asphalt}),'asphalt',.51),
   rock:reliefMaterial(mat({map:rock,side:T.DoubleSide}),'granite',.89),
   leaves:mat({side:T.DoubleSide}),plain:mat(),lights:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
 }
 const b=new Stonework(),e=new Stonework()
 sandstone(root,materials,mobile,obstacles)
 survey(root,materials,b,e,mobile,obstacles)
 outpost(root,b,e,obstacles)
 const basin=new T.Mesh(new T.PlaneGeometry(31,21).rotateX(-PI/2),materials.shade)
 basin.position.set(-315,.062,-1404);root.add(basin)
 markers(root,b,e)
 const rotors=blades(root,b,e,materials.plain,obstacles)
 b.finish(root,materials.plain,'双峰驿站 · 供油站与路侧设施',false)
 e.finish(root,materials.lights,'赤岩公路 · 反光道钉与航标',false)
 const vegetation=flora(root,materials,mobile)
 let dead=false
 function update(time,weather,x,z){
   if(dead)return
   vegetation(x,z)
   const wind=weather?.wind||0
   for(const {hub,speed,phase} of rotors)hub.rotation.z=phase+time*speed+.16*wind*sin(.62*time+phase)
   materials.lights.color.setScalar(.96+1.04*(weather?.night||0))
   materials.asphalt.roughness=.89-.59*(weather?.wet||0)
 }
 function dispose(){
   if(dead)return
   dead=true
   const geo=new Set(),shaders=new Set(),maps=new Set()
   root.traverse(o=>{
     if(!o.geometry)return
     if(o.isInstancedMesh)o.dispose()
     geo.add(o.geometry);shaders.add(o.material)
     if(o.material.map)maps.add(o.material.map)
   })
   for(const m of geo)m.dispose()
   for(const m of shaders)m.dispose()
   for(const m of maps)m.dispose()
   root.removeFromParent();root.clear()
 }
 return {root,obstacles,update,dispose}
}
