// Re-entry station. All the mechanical parts are built in the pilot's frame:
// +Y is toward the overhead hatch, -Z points through the optical port.
// The three pressure windows are open meshes. Flight scenery, plasma and
// clouds always come from the live scene, never from a second camera.
import * as T from 'three'
import {PI,tau,sin,cos,clamp,mix,V} from './model.js'
import {hardware,cockpitMaterials,display,stick,switchRow,dial,S,P,M,L,R,B,G,
  carbon,ink,satin,nickel,rim,brass,ivory} from './cabControls.js'

const enamel=0xadbabf,blanket=0xc4c7ba,shell=0x627682,blue=0x28628b
const steel=0x344858,seal=0x151f26,safety=0xd93c24,orange=0xf8772a
const legends=['奶蛙航空    /    神舟','返回舱  ·  01','动压   kPa','过载   G','供氧','环控','姿控','再入',
 '分离','主伞','缓冲','锁定','手动','自动','应急','备份','气密检查','光学瞄准','内  开','电源','照明',
 '左舷','右舷','返回舱  ·  02','轨道舱','脱离','电台','信标','救生','通风','排气','回收']
const spec=new WeakMap()
function finishes(shared){
 if(spec.has(shared))return spec.get(shared)
 const m={...shared}
 // A woven inner liner with a subdued constant bounce from the cabin lamps.
 // Preserve shared cabin materials and the original arm/hand sculpts.
 for(const [key,color,strength] of [[R,0x8199ac,.038],[L,0xa6bdca,.065],[M,0x939eb3,.034],[P,0x7f959d,.051]]){
   m[key]=shared[key].clone()
   m[key].emissive.setHex(color)
   m[key].emissiveIntensity=strength
 }
 const atlas=typeof document==='undefined'?null:document.createElement('canvas')
 let print
 if(atlas){
   atlas.width=1024;atlas.height=1024
   const c=atlas.getContext('2d')
   c.fillStyle='#10202a';c.fillRect(0,0,1024,1024)
   c.textAlign='center';c.textBaseline='middle'
   for(const [i,name] of legends.entries()){
     const x=i%4*256+128,y=(i>>2)*90+45
     c.fillStyle=[8,14,25].includes(i)?'#932a16':'#132630'
     c.fillRect(x-126,y-43,252,86)
     c.fillStyle='#eefbff'
     c.font='650 48px "PingFang SC",sans-serif'
     c.fillText(name,x,y+1,222)
   }
   for(let i=0;i<2;i++){
     const x=i*268+134,y=867
     c.save();c.translate(x,y)
     c.fillStyle='#071018';c.beginPath();c.arc(0,0,132,0,tau);c.fill()
     for(let j=0;j<=40;j++){
       const a=PI*(.785+j*.0357)
       c.save();c.rotate(a)
       c.fillStyle=j>33?'#ff8045':j>9&&j<31?'#7feccc':'#d8e8ee'
       c.fillRect(j%5?106:94,-1.5,j%5?9:21,3);c.restore()
       if(j%5===0){
         c.fillStyle='#e6e9ee';c.font='bold 20px Arial'
         c.fillText(String(i?j/5:j),76*cos(a),76*sin(a))
       }
     }
     c.fillStyle='#96c9db';c.font='700 22px Arial';c.fillText(i?'G':'kPa',0,68)
     c.restore()
   }
   print=new T.CanvasTexture(atlas);print.colorSpace=T.SRGBColorSpace;print.anisotropy=4
 }
 m.placard=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:print??null,fog:false})
 spec.set(shared,m)
 return m
}

// Share the edge vertices of each face on padded walls and bevelled keys.
// The normals still follow the rounded corners while upholstery keeps panel UVs.
function bevel(m){
 const plain=m.box
 m.box=(kind,color,o,extent,r,rotation)=>{
   if(!r)return plain(kind,color,o,extent,0,rotation)
   r=Math.min(r,...extent.map(d=>.49*d))
   const geo=new T.BoxGeometry(1,1,1,3,3,3)
   const {position:p,normal:n}=geo.attributes
   const v=V(),a=V()
   const inner=V(...extent).multiplyScalar(.5).addScalar(-r)
   for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j)
     a.set(Math.sign(v.x)*inner.x,Math.sign(v.y)*inner.y,Math.sign(v.z)*inner.z)
     v.set(Math.abs(v.x)>.45?v.x:0,Math.abs(v.y)>.45?v.y:0,Math.abs(v.z)>.45?v.z:0).normalize()
     a.addScaledVector(v,r)
     p.setXYZ(j,a.x,a.y,a.z);n.setXYZ(j,v.x,v.y,v.z)
   }
   m.part(kind,color,geo,o,rotation)
 }
 return m
}

function print(m,geom,x,y,z,u,v,w,h){
 const st=geom.attributes.uv
 for(let i=0;i<st.count;i++)st.setXY(i,(u+st.getX(i)*w)/1024,1-(v+(1-st.getY(i))*h)/1024)
 m.part('placard',0xffffff,geom,[x,y,z])
}
function plate(m,i,x,y,z,w,h=w*.39){
 print(m,new T.PlaneGeometry(w,h),x,y,z,i%4*256+4,(i>>2)*90+4,248,82)
}

// Quilt, insulation ribs and recessed clamping flange around each aperture.
// Generate radii out to the rectangular panel boundary instead of placing
// a painted disc on a solid wall.
function windowWall(m,center,r,w,h,side){
 const [cx,cy,cz]=center
 const main=!side,n=main?96:64,band=main?.068:.053,outer=r+band
 function rimRadius(a){
   return Math.min(w/Math.max(.001,Math.abs(cos(a))),
     (h-Math.sign(sin(a))*cy)/Math.max(.001,Math.abs(sin(a))))
 }
 // Panels trimmed to the straight edges. Insulation is puffed in sectors,
 // with stitched indentations and darker seams toward the ribs.
 const tuft=(u,v)=>Math.sin(u*PI*(main?16:12))**2*Math.sin(v*PI)**.72
 const dye=(shade,u,v)=>shade.setHex(blanket).multiplyScalar(.54+.19*sin(PI*v)+.19*tuft(u,v))
 m.sheet(L,dye,n*2,8,(u,v)=>{
   const a=tau*u,rad=mix(outer-.003,rimRadius(a)+.022,v)
   return [cx+cos(a)*rad,cy+sin(a)*rad,cz-.018+.025*tuft(u,v)]
 },true)
 m.sheet(R,seal,n,1,(u,v)=>{
   const a=tau*u,rad=r+v*band
   return [cx+cos(a)*rad,cy+sin(a)*rad,cz+.012]
 },true)
 m.sheet(M,nickel,n,1,(u,v)=>{
   const a=tau*u,rad=r+.011+v*(band-.018)
   return [cx+cos(a)*rad,cy+sin(a)*rad,cz+.023]
 },true)
 m.sheet(R,ink,n,1,(u,v)=>{
   const a=tau*u,rad=r+.008*(1-v)
   return [cx+cos(a)*rad,cy+sin(a)*rad,cz+.014-.078*v]
 },true)
 for(const [radius,y,t,kind,col] of [[outer+.006,.003,.015,L,0x87959b],[outer,.019,.007,P,enamel],
      [r+.014,.021,.008,M,steel],[r,.022,.009,R,ink],[r,-.003,.004,M,brass],[r+.001,-.052,.005,R,satin]]){
   m.ring(kind,col,[cx,cy,cz+y],radius,t,undefined,n,6)
 }
 m.part(G,0x88b4d9,new T.CircleGeometry(r+.01,n),[cx,cy,cz-.051])
 const total=main?24:16
 for(let j=0;j<total;j++){
   const a=tau*(j+.5)/total,q=r+band*.57,x=cx+q*cos(a),y=cy+q*sin(a)
   m.bolt(x,y,cz+.032,main?.008:.0065,j%6?rim:brass)
 }
 for(let i=0;i<4;i++){
   const a=i*PI/2
   m.box(R,ink,[cx+(r+.024)*cos(a),cy+(r+.024)*sin(a),cz+.027],[.051,.028,.009],.003,[0,0,a])
   m.box(B,main?0xf8eac4:0x9bb7b8,[cx+(r+.005)*cos(a),cy+(r+.005)*sin(a),cz+.033],[.025,.003,.002],0,[0,0,a])
 }
 // A short optical registration scale, physically etched on the inside
 // of the centre port. Only the outer edge is occupied.
 if(main)for(let i=0;i<36;i++){
   const a=tau*i/36,l=i%3?.007:.014
   m.box(B,0xb6c7bf,[cx+(r-.014)*cos(a),cy+(r-.014)*sin(a),cz-.035],[l,.0017,.001],0,[0,0,a])
 }
}

// Slightly bowed coupling sleeves and pipes with metal pressure collars.
function hose(m,points,r,c,kind=L){
 const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)))
 m.path(kind,c,points,r,24,9)
 const len=curve.getLength(),n=Math.min(47,Math.ceil(len/(1.28*r)))
 for(let i=0;i<=n;i++){
   const t=i/n,terminal=i===0||i===n
   if(!terminal&&kind===M&&i%8)continue
   const p=curve.getPointAt(t),axis=curve.getTangentAt(t)
   const h=terminal?r*.91:kind===M?r*.59:r*.15
   const rad=r*(terminal?1.32:kind===M?1.17:1.064)
   m.rod(terminal?M:kind===M?R:L,terminal?brass:kind===M?ink:0x657586,
     p.clone().addScaledVector(axis,h).toArray(),p.addScaledVector(axis,-h).toArray(),rad,rad,9)
 }
}

function sides(k,s){
 const m=k.joint(s<0?'Port pressure window':'Starboard pressure window',[s*.736,0,-.698])
 bevel(m)
 m.node.rotation.y=-s*.802
 windowWall(m,[0,.135,0],.193,.404,.79,s)
 m.box(R,steel,[0,-.332,.04],[.772,.406,.119],.034)
 m.box(P,enamel,[0,-.32,.103],[.708,.337,.023],.019)
 m.box(R,satin,[0,-.32,.117],[.665,.302,.018],.012)
 for(let row=0;row<2;row++){
   const x=-.214,y=-.247-row*.136
   const labels=s<0?[['PWR','CABIN','OXYGEN','HEAT'],['AIR','PUMP','COMMS','AUX']]:[['RCS','MODE','AUTO','LOCK'],['GEN','AC','TRIM','LAMP']]
   switchRow(m,x,y,.13,labels[row],row,.111)
   dial(m,.238,y,.138,.03)
 }
 for(const [x,y] of [[-.32,-.2],[.32,-.2],[-.32,-.434],[.32,-.434]])m.screw(x,y,.134,.009)
 // Rigid hand rails on each side of a soft cover, pin and latch.
 for(const side of S){
   const x=side*.328
   m.path(M,nickel,[[x,-.117,.019],[x,-.081,.098],[x,.36,.098],[x,.402,.007]],.013,13)
   m.rod(R,steel,[x,-.039,.094],[x,.303,.094],.017,.017,10)
   for(let i=0;i<3;i++)m.rod(P,orange,[x,.039+i*.043,.097],[x,.054+i*.043,.097],.0178,.0178,10)
 }
 m.box(P,steel,[0,.469,.046],[.51,.086,.064],.015)
 plate(m,s<0?21:22,-s*.171,.469,.082,.11,.045)
 m.box(B,0xbaddf2,[s*.065,.469,.081],[.282,.027,.009])
 for(let i=0;i<4;i++)m.box(R,satin,[-s*.067+s*.088*i,.469,.089],[.003,.036,.005])
 m.box(L,0x889497,[0,.626,.029],[.691,.172,.089],.034)
}

// Two self-contained analogue backups remain readable if the MFD is dimmed.
function backup(k,s){
 const i=s<0?0:1,m=k.body,x=s*.488,y=-.044,z=-.829,r=.064
 m.disc(R,seal,x,y,z-.005,r*1.24,.062,32)
 m.ring(M,nickel,[x,y,z],r+.006,.005,undefined,32,6)
 print(m,new T.CircleGeometry(r,44),x,y,z+.001,i*268+4,737,260,260)
 const hand=k.joint(i?'Load pointer':'Pressure pointer',[x,y,z+.004])
 hand.box(B,ivory,[r*.34,0,0],[r*1.12,r*.041,.001])
 hand.disc(R,steel,0,0,.002,.007,.002,8)
 hand.disc(M,rim,0,0,.004,.003,.003,8)
 m.part(G,0x8bb4cf,new T.CircleGeometry(r,36),[x,y,z+.007])
 plate(m,2+i,x,y+r+.032,z-.007,.113,.035)
 k.updates.push(({d})=>{
   const f=d.returnFlight??d.launch??d.orbital
   const v=i?clamp(Math.abs(f?.load??d.physics?.load??1)/8):clamp((f?.q??0)/40000)
   hand.node.rotation.z=-PI*(.785+1.428*v)
 })
}

function upper(k,shenzhou){
 const m=k.body
 // Label strip, oxygen routing and annunciator bank sit above the sight.
 m.box(R,steel,[0,.529,-.943],[.793,.108,.088],.018)
 m.box(P,0x93a3ac,[0,.529,-.893],[.764,.096,.023],.009)
 m.box(R,ink,[0,.529,-.875],[.303,.077,.02],.008)
 plate(m,shenzhou?0:23,0,.529,-.863,.282,.06)
 for(const s of S){
   const x=s*.475
   m.box(L,shell,[x,.098,-.897],[.092,1.24,.129],.032)
   hose(m,[[x,.636,-.816],[x,.449,-.819],[x,.211,-.812],[x,.056,-.795]],.021,0xadc1c6)
   for(let j=0;j<2;j++){
     const d=s*(.357+.047*j)
     hose(m,[[s*(.161+.041*j),.617,-.932],[d,.51,-.909],[d,.362,-.88],
       [d,.157,-.883],[s*(.33+.055*j),-.104,-.896]],.011,j?brass:steel,M)
   }
   for(let i=0;i<3;i++){
     const a=s*(.196+i*.066)
     m.box(R,satin,[a,.529,-.876],[.06,.074,.01],.004)
     plate(m,s<0?[4,5,6][i]:[7,9,10][i],a,.513,-.869,.055,.028)
     m.box(R,ink,[a,.544,-.868],[.043,.022,.014])
     const lamp=k.joint('Sequence lamp',[a,.544,-.858])
     lamp.box(B,i===2?0xffad4b:0x6eefd2,[0,0,0],[.033,.011,.003])
     k.updates.push(({d})=>{
       const f=d.returnFlight
       lamp.node.visible=s<0?true:i===0?f?.moduleCut!=null||!!f?.entered:i===1?f?.main>.05:f?.landingBurn>0||f?.contactAge>=0
     })
   }
   m.bolt(s*.358,.53,-.87,.008)
 }
}

function panel(k,accent){
 const m=k.body
 display(k)
 m.box(R,satin,[0,-.389,-.932],[1.22,.612,.133],.046)
 for(const s of S){
   m.box(P,shell,[s*.492,-.194,-.904],[.212,.562,.092],.026)
   m.box(R,0x192c36,[s*.492,-.228,-.851],[.193,.522,.024],.009)
   backup(k,s)
   for(let i=0;i<3;i++){
     const y=-.179-.082*i,x=s*.495
     plate(m,s<0?[19,20,26][i]:[11,13,14][i],x,y,-.829,.099,.033)
     m.box(R,ink,[x,y-.029,-.83],[.101,.025,.017])
     for(const dx of S)m.box(B,dx===1?(i===2?0xc98a40:0x6fcaba):0x364852,
       [x+dx*.023,y-.029,-.82],[.039,.012,.003])
   }
   for(let j=0;j<3;j++){
     const x=s*(.072+j*.112)
     m.box(R,ink,[x,-.521,-.798],[.099,.106,.05],.008)
     plate(m,s<0?[24,25,16][j]:[8,9,10][j],x,-.493,-.77,.086,.03)
     m.disc(M,nickel,x,-.538,-.759,.022,.02,12)
     m.rod(M,rim,[x,-.538,-.76],[x,-.528,-.733],.006,.007,9)
     m.ball(P,j===2?accent:ivory,[x,-.524,-.732],[.011,.013,.011],undefined,10)
     for(const e of S)m.rod(M,0x63717b,[x+e*.037,-.567,-.77],[x+e*.037,-.557,-.727],.004)
   }
   // Life support couplings and retaining bars visible beside the thighs.
   m.box(L,seal,[s*.534,-.627,-.436],[.184,.281,.892],.049)
   m.path(M,nickel,[[s*.609,-.642,-.782],[s*.615,-.402,-.669],
       [s*.591,-.404,-.268],[s*.584,-.571,-.127]],.02)
   hose(m,[[s*.463,-.561,-.813],[s*.438,-.513,-.703],[s*.323,-.564,-.431],
     [s*.287,-.568,-.189]],.028,s<0?0x96abad:0x8996a4)
 }
}

// A pressure glove uses the same four-digit frog grip and its dynamic wrist
// weld. Change only a private copy of the sculpt, never other vehicles' hands.
function suited(k,s){
 stick(k,s,s>0?'space':'throttle',.411,-.358,-.503)
 const name=s<0?'Left':'Right'
 const grasp=k.group.getObjectByName(name+' grasp')
 const glove=grasp.children[0],fore=k.group.getObjectByName(name+' forearm').children[0]
 glove.geometry=glove.geometry.clone()
 fore.material=k.materials[L]
 const tint=glove.geometry.attributes.color
 for(let j=0;j<tint.count;j++){
   const a=tint.getX(j)*6.4
   tint.setXYZ(j,a*.9,a*.91,a*.835)
 }
 const {color,uv}=fore.geometry.attributes
 for(let j=0;j<color.count;j++){
   const v=uv.getY(j)
   const c=new T.Color(v>.925?0xe0dfca:v>.89?0x395c75:v>.856?0x182637:
     v>.81?0x8098a2:v>.791?0x245783:v>.747?0xd6d5c7:v>.71?0x265a86:0xd8dcd5)
   c.multiplyScalar(.9+.12*sin(v*173)+.046*cos(v*259))
   color.setXYZ(j,c.r,c.g,c.b)
 }
 // Pressure coupler and tactile ribs at the joint.
 const [,height,start]=grasp.userData.socket
 const cuff=k.joint(name+' suit cuff',[0,height,start+.013],grasp)
 cuff.rod(R,steel,[0,0,-.003],[0,0,.022],.049,.054,18)
 cuff.ring(P,blue,[0,0,.021],.053,.005,undefined,22,6)
 cuff.ring(M,enamel,[0,0,.005],.05,.003,undefined,22,6)
 cuff.box(P,0xe9e6da,[0,.047,.012],[.027,.013,.018],.003)
}

function pressureHull(k){
 const m=k.body
 // Rear wall, seat backs and the curved transition behind the side ports.
 for(const s of S){
   m.box(R,satin,[s*1.05,0,.104],[.159,1.637,1.15],.023)
   for(let i=0;i<3;i++)for(let j=0;j<4;j++){
     m.box(L,i%2?0xa0afb0:blanket,[s*.978,-.476+j*.331,-.246+.323*i],[.122,.322,.319],.048)
   }
   m.path(M,nickel,[[s*.916,.554,-.409],[s*.826,.613,-.169],
      [s*.808,.608,.37],[s*.723,.516,.554]],.019)
   m.box(L,0x313e48,[s*.288,-.241,.252],[.195,.839,.232],.079)
   m.box(R,seal,[s*.264,.084,.155],[.201,.322,.191],.068)
   m.box(L,shell,[s*.261,.081,.131],[.193,.302,.192],.068)
   m.box(L,0xb5c6ce,[s*.178,-.606,-.342],[.269,.205,.84],.078,[-.21,0,0])
   m.box(L,0x819498,[s*.178,-.471,-.491],[.205,.029,.148],.013,[-.22,0,0])
   m.box(L,blue,[s*.178,-.455,-.491],[.195,.017,.054],.004,[-.21,0,0])
   m.box(L,satin,[s*.179,-.427,-.118],[.096,.018,.325],.008,[.152,0,.064])
   m.box(P,blue,[s*.176,-.405,-.107],[.073,.016,.12],.004)
 }
 m.box(R,shell,[0,0,.637],[2.116,1.657,.2],.019)
 m.box(L,satin,[0,-.185,.372],[.609,1.14,.201],.099)
 m.box(L,carbon,[0,-.203,.277],[.556,.939,.112],.049)
 m.box(R,seal,[0,-.769,-.031],[2.22,.152,1.994])
 m.box(R,steel,[0,.78,-.173],[2.21,.101,1.755])
 for(const s of S){
   m.box(L,blanket,[s*.636,.708,-.121],[.476,.11,1.219],.038)
   m.box(B,0xb2d4e8,[s*.479,.636,-.258],[.063,.023,.53],.008)
 }
 // Overhead transfer hatch, pressure seal and cam locking mechanism.
 const roof=k.joint('Overhead hatch',[0,.735,-.106])
 bevel(roof)
 roof.node.rotation.x=PI/2
 roof.disc(R,seal,0,0,.04,.421,.063,54)
 roof.disc(P,0x778f98,0,0,.06,.362,.034,48)
 roof.ring(M,nickel,[0,0,.069],.373,.021,undefined,48)
 roof.ring(R,steel,[0,0,.066],.287,.013)
 for(let i=0;i<8;i++){
   const a=tau*i/8,x=.328*cos(a),y=.328*sin(a)
   roof.box(M,nickel,[x,y,.085],[.152,.053,.044],.009,[0,0,a])
   roof.bolt(x,y,.108,.015)
 }
 roof.ring(P,orange,[0,0,.148],.183,.015)
 for(let i=0;i<3;i++){
   const a=tau*i/3
   roof.rod(M,rim,[0,0,.099],[.187*cos(a),.187*sin(a),.148],.013)
 }
 roof.disc(M,steel,0,0,.158,.047,.052)
 plate(roof,18,0,.231,.078,.132,.046)
}

export function returnCabin(id,materials){
 const shenzhou=id==='rocket'
 const k=hardware(id,{accent:shenzhou?safety:orange,trim:enamel},finishes(materials??cockpitMaterials()))
 k.group.name=id+' · pressure vessel'
 k.group.userData.station='return'
 bevel(k.body)
 pressureHull(k)
 windowWall(k.body,[0,.142,-.979],.292,.468,.795,0)
 for(const s of S)sides(k,s)
 upper(k,shenzhou)
 panel(k,k.accent)
 for(const s of S)suited(k,s)
 // Window bounce. Heat flux controls glow on the inside faces, separately
 // from the external luminous wake. Keep the display texture unaffected.
 const hot=new T.Color(0xff601c)
 const layers=[R,M,L,P].map(key=>{
   const m=k.materials[key]
   return {m,base:m.emissive.clone(),ambient:m.emissiveIntensity,gain:key===M?.218:key===L?.084:.106}
 })
 k.updates.push(({d,t})=>{
   const flux=clamp(d.returnFlight?.thermal??0)
   const glow=flux*(.88+.064*sin(12*t)+.042*cos(21*t))
   for(const {m,base,ambient,gain} of layers){
     m.emissive.copy(base).lerp(hot,Math.min(1,glow*2))
     m.emissiveIntensity=ambient+gain*glow
   }
 })
 return k.finishKit()
}
