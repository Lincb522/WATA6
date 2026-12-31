// Original game hardware. +X points through the docking port / nose, +Z
// is the vehicle's right side. Dimensions match the near-field camera rig.
import * as T from 'three'
import {launchConfig} from './launchGuidance.js'
const {PI,sin,cos,min,max,abs}=Math,tau=2*PI
const both=[-1,1],white=0xe8ece7,steel=0x9ba9b1,dark=0x18212a,black=0x101822
const brass=0xbd874d,blue=0x153e76,red=0xce3529,rim=0xdde2de
const paint=0,metal=1,rubber=2,glass=3,lamps=4
const polar=(x,a,r)=>[x,r*cos(a),r*sin(a)]
const ease=(a,b,x)=>{const u=min(1,max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const maps=new Map()
function texture(key,w,h,draw){
 if(typeof document==='undefined')return null
 if(maps.has(key))return maps.get(key)
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d'),w,h)
 const map=new T.CanvasTexture(canvas)
 map.name=key;map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8;map.wrapS=map.wrapT=T.RepeatWrapping
 maps.set(key,map)
 return map
}
// Curved wrap with registered UVs across a tapered pressure vessel.
function wrap(parent,name,profile,a,b,material,n=72,repeats=[1,1]){
 const v=[],uv=[],faces=[]
 for(let j=0;j<profile.length;j++){
   const [x,r]=profile[j]
   for(let i=0;i<=n;i++){
     const t=i/n,theta=a+t*(b-a)
     v.push(...polar(x,theta,r))
     uv.push(t*repeats[0],(x-profile[0][0])/(profile.at(-1)[0]-profile[0][0])*repeats[1])
     if(j&&i){
       const d=j*(n+1)+i,f=d-n-1
       faces.push(f-1,f,d,d,d-1,f-1)
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(faces);geo.computeVertexNormals()
 const node=new T.Mesh(geo,material)
 node.name=name;node.castShadow=node.receiveShadow=true;parent.add(node)
 return node
}
function insignia(c,x,y,r){
 c.save();c.translate(x,y);c.scale(r,r)
 const oval=(x,y,rx,ry,color,angle=0)=>{
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fill()
 }
 oval(0,0,.98,.98,'#102e53')
 c.strokeStyle='#54d4ea';c.lineWidth=.07;c.beginPath();c.arc(0,0,.88,-1.9,1.5);c.stroke()
 oval(0,.04,.58,.65,'#ffcc3c');oval(0,.31,.43,.26,'#ffe3a4')
 for(const s of both){
   oval(s*.28,-.17,.148,.169,'#a9c664');oval(s*.28,-.17,.081,.108,'#101c1c')
   oval(s*.249,-.221,.022,.025,'white')
 }
 c.strokeStyle='#2d1d14';c.lineWidth=.048;c.lineCap='round'
 c.beginPath();c.moveTo(-.154,.046);c.quadraticCurveTo(0,.164,.154,.046);c.stroke()
 c.strokeStyle='white';c.lineWidth=.067
 c.beginPath();c.ellipse(0,.072,1.16,.267,-.45,-.127,3.2);c.stroke()
 oval(.85,-.43,.077,.077,'#ef4938')
 c.restore()
}
export function marking(parent,x0,x1,r,a,span,kind='name'){
 const text=kind==='name',logo=kind==='logo'
 const map=texture('奶蛙航空 · '+kind,512,text?2304:512,(c,w,h)=>{
   if(logo)return insignia(c,256,256,222)
   c.textAlign='center';c.textBaseline='middle'
   if(text){
     insignia(c,256,243,211)
     c.fillStyle='#132e4e';c.font='900 381px "PingFang SC","Microsoft YaHei",sans-serif'
     for(let i=0;i<4;i++)c.fillText('奶蛙航空'[i],256,720+i*425,432)
     c.fillStyle='#c22027';c.fillRect(62,2190,388,13)
     c.font='bold 55px Arial';c.fillText('W A T A   6',256,2260)
   }else{
     c.fillStyle='#183348';c.font='bold 136px Arial';c.fillText(kind,256,210,464)
     c.fillStyle='#993829';c.font='bold 54px Arial';c.fillText('FLIGHT  06',256,335)
   }
 })
 if(!map)return
 const material=new T.MeshStandardMaterial({map,roughness:.39,metalness:.08,transparent:true,
   alphaTest:.33,depthWrite:false,side:T.DoubleSide})
 material.forceSinglePass=true
 const decal=wrap(parent,'奶蛙航空 · '+kind,[[x0,r],[x1,r]],a-span/2,a+span/2,material,34)
 decal.castShadow=false;decal.renderOrder=2
}
function plating(kind){
 const hex=kind==='TPS',foil=kind==='MLI'
 return texture(kind,1024,1024,(c,w,h)=>{
   let state=177
   const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
   if(hex){
     c.fillStyle='#060a0c';c.fillRect(0,0,w,h)
     for(let j=-1;j<=32;j++)for(let i=-1;i<=28;i++){
       const x=(i+(j&1)*.5)*w/28,y=j*h/32
       const shade=28+Math.floor(random()*21)
       c.fillStyle='rgb('+shade+','+(shade+3)+','+(shade+6)+')'
       c.beginPath()
       for(let k=0;k<6;k++){
         const a=(k+.5)*tau/6
         c.lineTo(x+20.28*cos(a),y+20.52*sin(a))
       }
       c.fill()
       c.lineWidth=.71;c.strokeStyle='#677381';c.stroke()
     }
   }else{
     const img=c.createImageData(w,h)
     for(let j=0;j<h;j++)for(let i=0;i<w;i++){
       const a=i/w*tau,b=j/h*tau
       const wave=sin(7*a+5*sin(11*b+sin(4*a)))+sin(18*a+sin(14*b))
       const t=foil?166+29*wave+41*sin(41*b+4*wave)+20*random():
         196+6*wave+11*cos(6*a+.22*wave)+19*sin(2*a)+3.3*sin(11*b)+6*(random()-.5)
       const k=(j*w+i)*4
       img.data[k]=t;img.data[k+1]=t+(foil?-14:7);img.data[k+2]=t+(foil?-36:12);img.data[k+3]=255
     }
     c.putImageData(img,0,0)
     for(let i=0;i<1024;i+=foil?64:128){
       c.fillStyle='#121c2288';c.fillRect(i,0,2,1024)
       c.fillStyle='#ffffff99';c.fillRect(i+2,0,2,1024)
     }
     for(let i=0;i<1024;i+=foil?128:4){
       c.fillStyle=foil?'#0e172b66':'#eef1f617';c.fillRect(0,i,1024,1)
     }
   }
 })
}
export function skin(parent,profile,start=0,end=tau,kind='steel',turns=1,length=1){
 const tile=kind==='TPS',foil=kind==='MLI',map=plating(kind)
 const material=new T.MeshStandardMaterial({color:map?0xffffff:tile?0x24282b:steel,map,bumpMap:map,
   bumpScale:tile?.009:foil?.018:.006,metalness:tile?.09:foil?.32:.57,
   roughness:tile?.71:foil?.43:.29,envMapIntensity:1.4,side:T.DoubleSide})
 wrap(parent,kind,profile,start,end,material,Math.ceil(104*(end-start)/tau),[turns,length])
}
function hatch(w,parent,x,z,r){
 const panel=w.joint('Egress pressure hatch',[x,0,z],parent)
 const m=w.joint('Pressure hatch surround',[x,0,z],parent)
 w.group.userData.egressHatch=panel.node
 m.ring([0,0,-.014],r,.036,steel,metal,'z')
 m.ring([0,0,.01],r*.937,.016,brass,metal,'z')
 for(let i=0;i<12;i++){
   const a=tau*i/12
   m.oval([r*cos(a),r*sin(a),.02],[.013,.013,.009],dark,rubber,8)
 }
 panel.rod([0,0,-.073],[0,0,.005],r*.93,white,paint,r*.91,40)
 panel.ring([.035,0,.013],r*.5,.024,steel,metal,'z')
 panel.oval([.035,0,.007],[r*.451,r*.451,.019],0x0c2e41)
 panel.oval([.039,.017,.018],[r*.41,r*.41,.019],0x52aeca,glass)
 panel.rod([-r*.68,-.042,.025],[-r*.68,.042,.025],.012,red)
}
function bell(m,x,y,z,r){
 const p=(u,v)=>[x+u*r,y+v*r,z]
 m.grid(10,32,(u,v)=>[x+u*r*1.63,y+r*(.34+.66*(1-u)**1.57)*cos(tau*v),
  z+r*(.34+.66*(1-u)**1.57)*sin(tau*v)],0x495059,metal,true)
 for(const a of [0,.15,.42,.79])m.ring(p(a*1.63,0),r*(.34+.66*(1-a)**1.57),r*.041,a>.3?brass:steel,metal)
 m.rod(p(1.53,0),p(1.7,0),r*.34,black,rubber)
}
function solarPanels(w,parent){
 for(const side of both){
   const joint=w.joint('Solar rotary union',[-1.64,0,side*.82],parent)
   joint.rod([0,0,-side*.11],[0,0,.079*side],.131,steel,metal,.098)
   const panels=[]
   for(let i=0;i<4;i++){
     const p=w.joint('Shenzhou solar wing '+i,[0,0,0],joint.node)
     panels.push(p.node)
     p.box([0,0,.56*side],[1.17,.031,1.12],brass)
     for(let j=0;j<7;j++)for(let k=0;k<6;k++){
       const x=-.476+j*.1584,z=(.115+.178*k)*side
       p.box([x,0,z],[.149,.038,.168],(i+j+k)%5?0x132a64:0x224c88)
       p.box([x,0,z],[.0036,.041,.162],0x7198c0)
     }
     for(const x of [-.573,.573])p.rod([x,0,0],[x,0,side*1.12],.016,steel)
     for(const z of [0,1.12*side])p.rod([-.58,0,z],[.58,0,z],.021,rim)
   }
   w.updates.push(({launch,orbital,returnFlight})=>{
     const a=launch?launch.elapsed-launch.cuts[2]:(orbital||returnFlight)?.insertedAt!=null?30:99
     const angle=1.522*(1-ease(1,13,a))
     const y=.56*sin(angle),step=1.12*cos(angle)
     for(let i=0;i<4;i++){
       const k=i%2?1:-1
       panels[i].position.set(0,y*k,side*(.06+i*step))
       panels[i].rotation.x=k*side*angle
     }
   })
 }
}
export const crewBells=both.flatMap(y=>both.map(z=>[-2.68,.266*y,.266*z,.156]))
export const shipBells=Array.from({length:6},(_,i)=>{
 const a=tau*i/6,d=i%2?.8:.357
 return [-6.93,d*cos(a),d*sin(a),i%2?.347:.186]
})
export function shenzhou(w,thrust){
 const capsule=w.joint('神舟 · 返回舱'),rail=w.joint('神舟 · 轨道舱'),bus=w.joint('神舟 · 推进舱')
 const r=capsule.hull([[-.78,0,.012,.012],[-.761,0,.415,.415],[-.699,0,.683,.683],
  [-.594,0,.778,.778],[-.35,0,.769,.769],[.07,0,.655,.655],[.59,0,.512,.512],[.761,0,.456,.456],[.831,0,.412,.412]],white)
 r.band(-.78,-.619,0x272123,0,tau,.006,rubber)
 r.band(-.611,-.48,0x634631,0,tau,.01,metal)
 r.band(.618,.768,steel,0,tau,.012,metal)
 r.band(.3,.346,red)
 for(let i=0;i<22;i++)r.stripe(-.493,.605,()=>i*tau/22,.012,0x849298,.007,metal)
 for(const x of [-.59,-.449,.565,.792])capsule.ring([x,0,0],r(x,0)[1],.014,steel)
 capsule.rod([.78,0,0],[.86,0,0],.423,steel,metal,.4,40)
 capsule.rod([.855,0,0],[.865,0,0],.365,dark,rubber,.365,40)
 capsule.ring([.865,0,0],.312,.02,brass)
 hatch(w,capsule.node,.06,.675,.28)
 capsule.oval([.087,0,-.66],[.177,.167,.037],0x0f2634)
 capsule.ring([.087,0,-.674],.171,.026,steel,metal,'z')
 capsule.oval([.088,0,-.677],[.136,.139,.035],0x48b8eb,glass)
 for(let i=0;i<4;i++){
   const [x,y,z]=polar(-.754,(i+.5)*PI/2,.406)
   capsule.ring([x,y,z],.063,.011,steel)
   thrust(w,x,y,z,.063,0xffb560,1.96,3,capsule.node)
 }
 // Corrugated thermal blanket, split docking ring and optical rendezvous equipment.
 skin(rail.node,[[.843,.441],[.96,.72],[1.064,.764],[2.123,.764],[2.284,.662],[2.337,.405]],0,tau,'MLI')
 for(const x of [1.032,1.149,1.946,2.103])rail.ring([x,0,0],.764,.021,rim)
 rail.rod([2.32,0,0],[2.59,0,0],.461,dark,metal,.443,48)
 rail.ring([2.599,0,0],.421,.038,steel)
 rail.ring([2.603,0,0],.287,.021,brass)
 for(let i=0;i<12;i++){
   const a=tau*i/12
   rail.rod(polar(1.074,a,.77),polar(2.087,a,.77),.011,white)
   rail.box(polar(2.553,a,.43),[.122,.063,.074],i%3?steel:brass,metal)
 }
 for(const side of both){
   const p=[1.585,.18,side*.747]
   rail.oval(p,[.228,.22,.079],dark)
   rail.ring([p[0],p[1],side*.796],.202,.031,steel,metal,'z')
   rail.oval([p[0],p[1],side*.804],[.173,.174,.034],0x469bcc,glass)
   rail.box([1.128,side*.776,0],[.145,.096,.29],rim)
   rail.rod([1.125,side*.78,.03],[1.183,side*1.042,.051],.018,steel)
   rail.oval([1.183,side*1.042,.051],[.026,.044,.026],red,lamps)
 }
 const shield=bus.hull([[-2.53,0,.683,.683],[-2.473,0,.845,.845],[-2.261,0,.829,.829],
   [-2.192,0,.773,.773],[-.984,0,.775,.775],[-.826,0,.678,.678],[-.765,0,.575,.575]],white)
 shield.band(-2.478,-2.258,0x97692d,0,tau,.007,metal)
 shield.band(-1.092,-.871,0xb69b62,0,tau,.008,metal)
 bus.rod([-2.466,0,0],[-2.486,0,0],.8,dark,rubber,.799,48)
 for(let i=0;i<32;i++){
   const a=tau*i/32
   shield.stripe(-2.151,-1.144,()=>a,.016,steel,.012,metal)
   if(i%4===0){
     bus.rod(polar(-2.071,a,.792),polar(-1.155,a,.792),.025,rim)
     bus.box(polar(-1.131,a,.779),[.139,.078,.092],dark)
   }
 }
 for(const [x,y,z,radius] of crewBells){
   bell(bus,x,y,z,radius)
   thrust(w,x,y,z,radius,0x85d8ff,2.2,0,bus.node)
 }
 solarPanels(w,bus.node)
 w.updates.push(({returnFlight:s})=>{
   const age=s?.moduleCut==null?s?.entered?99:0:max(0,s.elapsed-s.moduleCut)
   for(const [module,k] of [[bus.node,-1],[rail.node,1]]){
     module.visible=age<22
     module.position.set(k*age*(k<0?1.33:1.88),age*(k<0?-.49:.44),-.09*age)
     module.rotation.set(.124*k*age,.057*age,-.113*k*age)
   }
 })
 const {seat,size}=launchConfig.rocket
 return w.finish(seat,size)
}
function fins(w,parent){
 for(const side of both)for(const fore of [true,false]){
   const p=w.joint(fore?'Forward body flap':'Aft body flap',[fore?2.55:-6.72,fore?.182:.016,side*(fore?1.124:1.246)],parent)
   const plan=fore?[[.0,0,2.61,0,.063],[.38,.166,2.206,0,.087],[.846,.48,1.526,0,.067],[.927,.598,1.109,0,.027]]:
     [[0,0,4.61,0,.122],[.944,-.06,3.026,0,.096],[1.391,.036,2.377,0,.073],[1.461,.126,2.116,0,.04]]
   const blade=p.wing(plan,side,0x242932)
   const span=plan.at(-1)[0],length=plan[0][2]
   for(let i=0;i<11;i++){
     const d1=span*i/11,d2=span*(i+1)/11
     p.grid(2,12,(u,v)=>blade(d1+(d2-d1)*u,v,.005,1),i%2?0xc2c9cf:0xaeb8bf,metal,side<0)
     p.tube(Array.from({length:7},(_,k)=>blade(d2,.03+.94*k/6,.009,-1)),.007,0x4c5458,rubber)
   }
   p.rod([0,0,0],[length,0,0],.105,steel,metal,.084)
   for(let i=0;i<8;i++){
     const x=(i+.37)*length/8
     p.rod([x-.04,0,0],[x+.04,0,0],.122,dark)
   }
   w.updates.push(({returnFlight:r,launch,steer})=>{
     const spread=r?.entered?(.31+.27*sin((r.alpha||0)*2))*(1-(r.flip||0)):.035
     const roll=(r?.bank??steer)*side*.13
     p.node.rotation.x=-side*(spread*(fore?1:.72)+roll+(launch?.08:0))
   })
 }
}
export function starship(w,thrust){
 const body=w.joint('Starship · pressure hull')
 const profile=[[-7,1.26],[-5.5,1.26],[1.8,1.26],[3.44,1.26],[3.94,1.235],[4.5,1.174],
   [5.16,1.024],[5.74,.839],[6.26,.603],[6.74,.344],[6.93,.176],[7,.008]]
 const edge=PI*.485
 skin(body.node,profile,-edge,edge,'steel',1,3)
 skin(body.node,profile,edge,tau-edge,'TPS',2.25,5.8)
 for(let i=0;i<21;i++){
   const x=-6.864+.491*i
   body.ring([x,0,0],1.26,.008,i%5===0?0x51616b:0x89969c,metal,'x',72)
 }
 for(const side of both){
   const seam=profile.map(([x,r])=>polar(x,side*edge,r+.009))
   body.tube(seam,.019,black,rubber,46)
   body.rod([-5.98,.682,side*1.061],[2.6,.682,side*1.061],.043,steel)
   for(let i=0;i<17;i++)body.box([-5.8+i*.51,.682,side*1.063],[.057,.084,.095],dark,metal)
   // Recessed optical sensors with individual window seals.
   for(let i=0;i<5;i++){
     const a=side*(.289+i*.233),x=4.36-.114*i
     const u=w.joint('Observation port',polar(x,a,1.212),body.node)
     u.node.rotation.x=a
     u.oval([0,0,0],[.227,.058,.114],black)
     u.oval([0,.015,0],[.187,.058,.092],0x27678a,glass)
   }
   for(const x of [-5.66,.93,3.025]){
     const block=w.joint('Reaction control manifold',polar(x,.617*side,1.255),body.node)
     block.node.rotation.x=.617*side
     block.box([0,0,0],[.26,.051,.19],steel,metal)
     for(const z of [-.047,.047])block.rod([.04,.024,z],[.04,.034,z],.039,dark,rubber)
   }
 }
 hatch(w,body.node,2,1.26,.31)
 for(const side of both)marking(body.node,-1.19,.48,1.284,side*.96,.709,'W6')
 body.rod([-6.363,0,0],[-6.33,0,0],1.235,black,rubber,1.224,64)
 for(const x of [-6.995,-6.815,-6.473])body.ring([x,0,0],1.245,.024,steel,metal,'x',72)
 for(let i=0;i<42;i++){
   const a=i*tau/42
   body.rod(polar(-6.97,a,1.209),polar(-6.372,a,1.209),.027,steel)
 }
 for(const [x,y,z,r] of shipBells){
   bell(body,x,y,z,r)
   if(r<.2)thrust(w,x,y,z,r,0x65bfff,9.2,3,body.node)
   else thrust(w,x,y,z,r,0x83befa,8.5,0,body.node)
 }
 fins(w,body.node)
 const feet=w.joint('Landing shoes'),legs=w.joint('Starship landing struts',[-6.51,0,0],body.node)
 for(const y of both)for(const z of both){
   const a=[0,.713*y,.713*z],b=[-.63,1.1*y,1.1*z]
   legs.rod(a,b,.065,steel,metal,.05)
   legs.rod([.05,.93*y,.646*z],b,.037,brass)
   legs.rod([.05,.646*y,.93*z],b,.037,steel)
   feet.rod([0,1.1*y,1.1*z],[.108,1.1*y,1.1*z],.164,dark,metal,.124,20)
 }
 w.updates.push(({returnFlight:s,gearDown})=>{
   const t=s?max(s.gear||0,gearDown):0
   feet.node.visible=legs.node.visible=t>.001
   feet.node.position.x=-6.51-.74*t;legs.node.scale.x=t
 })
 const {seat,size}=launchConfig.starship
 return w.finish(seat,size)
}
