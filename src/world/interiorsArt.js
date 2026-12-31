import {terminalDesign,terminalFloor} from './terminalArchitecture.js'
import {terminalHall} from './terminalHall.js'
import * as T from 'three'
import {Stonework} from './settlements.js'
import {brands,storeGoods} from './interiorsPlan.js'
import {seedRandom} from '../model.js'

const {min,max,sin,cos,PI,abs}=Math
const ink=0x222333,brass=0xd8974c,oak=0xb16d46,tea=0x462c27,cream=0xffeac9,white=0xfff6ec,steel=0x65707d
const colors=[0xf4bc4f,0xcf634f,0x6e94aa,0x449785,0xa0bec8,0xd1a076,0xb65c79,0xefe9da]
const two=[-1,1]
const english={farm:'FARM HOUSE',flat:'CASA MARE',hotel:'RIVIERA',tower:'CONTROL',terminal:'DEPARTURES',hangar:'AERO SERVICE',clock:'TEMPO',lab:'ARCHIVES',beacon:'CAPE SOUTH',lifeguard:'RESCUE',observatory:'STELLAR'}
export function layout(a){
 const {w,d}=a.o
 const W=w/2-.39,D=d/2-.4
 const terminal=a.type==='terminal',hangar=a.type==='hangar'
 const H=hangar?13.75:terminal?9.78:a.type==='hotel'?5.68:a.type==='observatory'?8.51:
 a.type==='lifeguard'?2.43:a.type==='shop'&&!a.front?3.17:3.86
 const counterZ=a.type==='shop'?-max(.43,D*.34):terminal?D-10.4:a.type==='hotel'?D-9:0
 const staffed=a.type==='shop'||terminal||a.type==='hotel'
 return {W,D,H,counterZ,staffed,terminal,hangar}
}

// New canvases are made only for the occupied room. All individual floor
// boards use one texture; contact occlusion is painted into its local UVs.
function canvas(w,h){
 if(typeof document==='undefined')return null
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')
}
function painted(root,geo,c,title){
 const map=c?new T.CanvasTexture(c.canvas):null
 if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide})
 const m=geo.finish(root,mat,title,false)
 m.receiveShadow=false
 const uv=m.geometry.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-.1)*20,(uv.getY(i)-.85)*20)
 return mat
}
function floorboards(root,W,D,marks,rand,tile,accent){
 const geom=new Stonework(),c=canvas(1024,768)
 geom.floor(white,0,.003,0,2*W,2*D)
 if(c){
   const dx=1024/(W*2),dz=768/(D*2)
   c.translate(512,384);c.scale(dx,dz)
   c.fillStyle=tile?'#595253':'#513226';c.fillRect(-W,-D,2*W,2*D)
   const step=tile?1.34:.255
   for(let z=-D;z<D;z+=step){
     for(let x=-W-(tile?0:rand()*1.4);x<W;){
       const len=tile?step:1.21+rand()*1.45
       c.fillStyle=tile?['#98897d','#a49387','#8b8076','#92857b'][~~(rand()*4)]:['#a26d4e','#af7752','#9f6643','#88533c','#996548','#b58255'][~~(rand()*6)]
       c.fillRect(x,z,len-.009,step-.009)
       c.fillStyle='#fff4d22a';c.fillRect(x,z,len-.01,.011)
       if(!tile)for(let j=0;j<7;j++){
         c.fillStyle=rand()>.5?'#64342831':'#ffd4952f';c.fillRect(x+rand()*len*.34,z+rand()*step,len*rand()*.66,.006)
       }
       x+=len
     }
   }
   const pool=(x,z,w,d,c1,c2)=>{
     c.save();c.translate(x,z);c.scale(w,d)
     const g=c.createRadialGradient(0,0,0,0,0,1)
     g.addColorStop(0,c1);g.addColorStop(1,c2)
     c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
   }
   for(let x=-W+1;x<W;x+=3.5)for(let z=-D+1;z<D;z+=4.3)pool(x,z,2.65,2.48,'#ffb05a5a','#ffcb7300')
   pool(0,D,4,4,'#fff4bc63','#fffaff00')
   for(const [x,y,z,w,h,d] of marks){
     if(y-h*.5>.15||y<.001)continue
     pool(x,z,w*.97+.24,d*.91+.31,'#160816d6','#12081c00')
     pool(x+.12,z-.08,w*.78,d*.74,'#260f18c7','#1b0d1800')
   }
   for(const s of two){
     pool(s*W,0,1.5,D*2.25,'#281d32bb','#180e1900')
     pool(0,s*D,W*2.25,1.64,'#281d32aa','#180e1900')
   }
   if(!tile){
     c.globalAlpha=.235
     for(let i=0;i<5;i++){
       c.fillStyle=accent;c.beginPath()
       const x=(i-2)*1.11
       c.moveTo(x,D);c.lineTo(x+.94,D);c.lineTo(x+.15,D-2.85);c.lineTo(x-.8,D-2.85);c.fill()
     }
     c.globalAlpha=1
   }
 }
 return painted(root,geom,c,'Interior · floor & baked occlusion')
}
function board(root,x,y,z,w,h,text,sub,accent,dark,lines=[],art=0,flip=false){
 const panel=new Stonework()
 if(flip)panel.face(white,[x+w/2,y-h/2,z],[x-w/2,y-h/2,z],[x-w/2,y+h/2,z],[x+w/2,y+h/2,z])
 else panel.front(white,x,y,z,w,h)
 const width=768,height=Math.max(112,Math.round(width*h/w)),c=canvas(width,height)
 if(c){
   c.fillStyle=dark;c.fillRect(0,0,width,height)
   c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(10,10,width-20,height-20)
   c.textAlign='center';c.textBaseline='middle'
   if(art){
     const grad=c.createLinearGradient(0,0,0,height)
     grad.addColorStop(0,'#443642');grad.addColorStop(.66,accent);grad.addColorStop(1,'#f4c783')
     c.fillStyle=grad;c.fillRect(0,0,width,height)
     c.fillStyle='#ffe9af';c.beginPath();c.arc(540,height*.38,height*.19,0,PI*2);c.fill()
     for(let m=0;m<4;m++){
       c.fillStyle=['#c77167','#604260','#233c5c','#122a3e'][m]
       c.beginPath();c.moveTo(0,height)
       for(let i=0;i<=768;i+=3)c.lineTo(i,height*(.4+.12*m+.145*sin(i*.008+m*.69)+.042*sin(.035*i)+.016*sin(i*.115+m)))
       c.lineTo(width,height);c.fill()
     }
     c.font='900 62px Georgia, serif';c.fillStyle='#ffedce';c.fillText(text,384,height*.82,650)
     c.font='bold 25px system-ui';c.fillText(sub,384,height*.91,664)
   }else if(lines.length){
     c.textAlign='left'
     c.fillStyle=accent;c.font='900 65px system-ui';c.fillText(text,50,height*.17,665)
     c.fillStyle='#fff3dc';c.font='bold 46px system-ui'
     lines.forEach((p,i)=>{
       const t=height*(.39+.205*i)
       c.textAlign='left';c.fillText(p[0],52,t,506)
       c.textAlign='right';c.fillText(p[1],710,t,151)
     })
   }else{
     c.fillStyle='#fff0d2';c.font='900 '+height*.47+'px system-ui';c.fillText(text,384,height*.4,697)
     c.font='bold '+height*.16+'px system-ui';c.fillStyle=accent;c.fillText(sub,384,height*.79,645)
   }
 }
 return painted(root,panel,c,'Interior · '+text)
}
const hex=n=>'#'+n.toString(16).padStart(6,'0')
export function buildInterior(a){
 const {W,D,H,counterZ:z,staffed,terminal,hangar}=layout(a)
 const seed=Math.round(a.o.x*8473+a.o.z*311),rand=seedRandom(seed)
 const choose=arr=>arr[Math.floor(rand()*arr.length)]
 const root=new T.Group(),m=new Stonework(),glow=new Stonework(),solids=[]
 root.name='Interior · '+a.name
 const brand=brands[a.brand],style=a.type,title=brand?.[0]||english[style]
 const design=terminal&&terminalDesign(a)
 const accent=brand?.[2]??(terminal?design.trim:choose(colors)),dark=brand?.[3]??(terminal?design.color:0x233646)
 const tint=brand?hex(accent):'#efb760'
 const tag=hex(dark)
 let hallPlan
 const counter=style==='shop',hall=hangar||terminal||style==='hotel'
 const block=(...args)=>solids.push(args)
 const box=(...args)=>m.box(...args)
 const col=(...args)=>m.column(...args)
 const card=(x,y,z,w,h,label,sub,lines,art)=>{
   box(ink,x,y,z-.049,w+.125,h+.13,.071)
   board(root,x,y,z,w,h,label,sub,tint,tag,lines,art)
 }
 const plant=(u,v,r=.36)=>{
   col(tea,u,.003,v,.67,r*.68,r,9);col(oak,u,.61,v,.08,r*1.04,r*1.04,9)
   for(let i=0;i<13;i++){
     const f=i*2.4,k=1.6*r*(.34+.66*rand()),h=.94+rand()*.95
     const x=cos(f),z=sin(f)
     const p=[u,.66,v],q=[u+x*k*.47,h*.91,v+z*k*.47],t=[u+x*k,h,v+z*k]
     m.rod(0x37563a,p,q,.014,.007,4,false)
     m.face(choose([0x356548,0x5a8846,0x6f995d,0x3e714f]),p,[q[0]-z*.118,q[1],q[2]+x*.118],t,[q[0]+z*.118,q[1],q[2]-x*.118])
   }
   block(u,.41,v,r*2,.82,2*r)
 }
 function lamp(x,z,y){
   const k=max(.1,H-y)
   col(ink,x,y,z,k,.017,.017,6);col(brass,x,y+.035,z,.097,.099,.056)
   col(dark,x,y-.192,z,.247,.337,.109,14)
   glow.column(0xffd49b,x,y-.209,z,.022,.324,.324,14)
   glow.oval(0xffdeaa,x,y-.19,z,.08,.088,.08,8,4)
 }
 function stool(x,z,c){
   col(ink,x,0,z,.075,.256,.221);col(steel,x,.06,z,.58,.046)
   col(brass,x,.28,z,.032,.168);col(c,x,.62,z,.13,.28,.266)
   block(x,.36,z,.48,.72,.48)
 }
 function table(x,z){
   col(ink,x,.01,z,.084,.351);col(steel,x,.08,z,.7,.073)
   col(brass,x,.76,z,.07,.65);col(oak,x,.82,z,.045,.66)
   block(x,.425,z,1.19,.85,1.19)
   col(cream,x-.24,.875,z,.09,.078,.101)
   col(tea,x-.24,.962,z,.006,.09)
   col(accent,x+.17,.875,z,.22,.074,.041)
   for(const s of two){
     m.rod(0x5f8646,[x+.17,1,z],[x+.17+s*.065,1.26,z+.03],.01)
     m.oval(0xfab26b,x+.17+s*.065,1.27,z+.03,.049,.048)
     stool(x,z+s*.99,accent)
   }
 }
 function bookcase(x,v,w,y=2.37){
   box(tea,x,y/2,v,w,y,.35)
   for(let k=0;k<5;k++){
     const l=.109+k*y/5
     box(oak,x,l,v+.116,w,.055,.405)
     for(let p=-w/2+.09;p<w/2-.07;p+=.115){
       const h=.193+rand()*.155
       box(choose(colors),x+p,l+.038+h/2,v+.13,.101,h,.211)
       if(rand()<.42)box(brass,x+p,l+.05+h*.8,v+.241,.078,.022,.015)
     }
   }
   block(x,y/2,v,w,y,.62)
 }
 function sofa(x,v,w,c){
   box(tea,x,.125,v,w,.241,.915)
   box(c,x,.625,v-.355,w,1.04,.238)
   for(let k=0;k<3;k++){
     box(c,x+(k-1)*w*.29,.42,v+.095,w*.29-.022,.25,.695)
     box(c,x+(k-1)*w*.29,.84,v-.162,w*.29-.022,.582,.212)
   }
   for(const s of two)box(c,x+s*(w*.5-.115),.46,v,.228,.732,.967)
   block(x,.47,v,w,.94,.97)
 }
 function suspension(){
   for(let x=-W+2;x<W;x+=3.2)box(tea,x,H-.097,0,.13,.25,2*D)
   for(let k=0;k<4;k++)box(steel,0,H-.108,-D+.2+k*.14,W*2,.042,.067)
 }
 // Full-size perimeter. A shadow gap at each junction and two bands of
 // timber or terrazzo break up oblique grazing angles.
 const wall=counter?choose([0xf3cfa2,0xeccd99,0xf9dfba]):0xe3d6c3
 const entrance=max(-W+1,min(W-1,a.offset))
 if(!terminal){
 box(0x534d47,0,H+.088,0,W*2,.18,D*2)
 for(const s of two){
   box(wall,s*(W+.055),H/2,0,.13,H,D*2)
   box(s>0?wall:dark,0,H/2,s*(D+.055),W*2,H,.13)
   for(const [l,h,c] of [[.48,.95,dark],[.143,.21,tea],[.96,.056,brass],[H-.117,.215,tea]]){
     box(c,s*(W-.037),l,0,.076,h,D*2)
     box(c,0,l,s*(D-.034),W*2,h,.078)
   }
 }
 box(tea,entrance,1.217,D-.083,1.94,2.435,.16)
 for(const s of two){
   box(oak,entrance+s*.437,1.18,D-.17,.845,2.36,.058)
   box(0x4b7985,entrance+s*.437,1.541,D-.214,.702,1.37,.066)
   box(brass,entrance+.091*s,1.11,D-.259,.041,.455,.072)
 }
 board(root,entrance,min(H-.2,2.6),D-.25,1.29,.353,'EXIT','出  口','#a8f9cf','#185646',[],0,true)
 }else{
   for(const s of two){
     box(0x95aab0,s*(W+.055),H/2,0,.13,H,2*D)
     box(0xa6b8bd,0,s>0?H/2:.289,s*(D+.055),2*W,s>0?H:.58,.13)
   }
 }
 block(0,H/2,D+.047,W*2,H,.36);block(0,H/2,-D-.03,W*2,H,.23)
 if(terminal)block(entrance,2.16,D-.343,7.49,4.32,.669)
 for(const s of two)block(s*(W+.03),H/2,0,.24,H,D*2)
 block(0,H+.095,0,2*W,.197,2*D)
 block(0,-.109,0,2*W,.218,2*D)
 if(!hall)suspension()
 if(staffed&&!terminal){
   const width=min(5,W*1.06)
   const signZ=z-1.97
   box(dark,0,1.69,signZ-.23,width+1.53,3.53,.36)
   card(0,2.78,signZ,width+.41,.967,title,a.name)
   box(dark,0,.51,z,width,1.02,.73)
   box(oak,0,1.037,z,width+.2,.149,.863)
   box(tea,0,.128,z,width+.09,.25,.837)
   for(let x=-width/2+.06;x<width/2;x+=.106)box(accent,x,.61,z+.388,.053,.77,.048)
   box(brass,0,.941,z+.405,width,.053,.048)
   block(0,.552,z,width+.2,1.11,.87)
   block(0,.97,z-.948,1.05,1.94,1.1)
   block(0,1.79,signZ-.22,width+1.49,3.58,.42)
   const X=width*.279
   box(steel,X,1.14,z,.556,.077,.289)
   box(ink,X,1.281,z,.117,.27,.087)
   box(ink,X,1.42,z,.552,.35,.078)
   glow.front(0x43bdac,X,1.42,z+.044,.512,.319)
   for(let j=0;j<4;j++)glow.front(0xe8fff4,X-.031,1.495-.057*j,z+.046,.29-.017*j,.017)
   for(const q of two){
     lamp(.325*width*q,z,2.82)
     for(let k=0;k<3;k++)box(oak,q*(width/2-.19),.87+k*.514,signZ+.13,.88,.07,.32)
   }
   if(counter){
     const groceries=storeGoods(a.brand)
     const music=a.brand===1||a.brand===5,boards=a.brand===3||a.brand===7
     for(const s of two){
       if(D>3.45){
         table(s*(W-1.64),1.98)
         plant(s*(W-.66),D-.66)
       }
       const x=s*(W-.573)
       box(tea,x,1.18,-.39,.66,2.36,D*.83)
       block(x,1.18,-.39,.96,2.36,D*.83)
       for(let j=0;j<4;j++){
         const y=.42+.52*j
         box(oak,x-.127*s,y,-.39,.84,.06,D*.83)
         for(let i=0;i<8;i++){
           const z=-.39+(i-3.5)*D*.096,h=.176+rand()*.2
           box(choose(colors),x-.24*s,y+.03+h/2,z,.372,h,D*.076)
           box(cream,x-.43*s,y+.04+h*.59,z,.011,.059,D*.069)
         }
       }
       for(let j=0;j<3;j++)for(let k=0;k<4;k++){
         const u=s*(width/2-.49+.186*k),y=.905+.514*j
         col(choose(colors),u,y,signZ+.119,.21,.068,.072,7)
         col(cream,u,y+.21,signZ+.119,.102,.068,.044,7)
       }
       if(music){
         for(let j=0;j<4;j++){
           const q=x-s*.59,v=.93-.75*j
           m.rod(ink,[q,2.07,v],[q+.029,2.07,v],.325,.325,18)
           m.rod(choose(colors),[q-.01,2.07,v],[q+.04,2.07,v],.125,.125,14)
         }
       }else if(boards){
         for(let i=0;i<3;i++){
           const u=x-s*.626,v=.76-.81*i
           m.oval(choose(colors),u,1.31,v,.096,1.234,.32,10,9)
           box(white,u-s*.095,1.24,v,.028,1.84,.063)
           if(a.brand===7)for(const t of two)for(const b of two)box(ink,u-s*.167,1.31+.71*t,v+.185*b,.15,.13,.116)
         }
       }
     }
     const menuX=width*.71
     if(W>menuX+1)card(-menuX,2.016,signZ+.054,1.89,1.25,'MENU','',groceries.map(p=>[p.name,'$'+p.price]))
     // Countertop props are specific to the business, not just a tint.
     if(music){
       box(ink,-X,1.171,z,.96,.128,.66)
       col(steel,-X,1.24,z,.055,.275);col(ink,-X,1.294,z,.023,.254)
       col(accent,-X,1.318,z,.008,.068)
       m.rod(cream,[-X+.31,1.37,z-.19],[-X+.15,1.342,z+.03],.017)
       for(const s of two)box(ink,s*.84,1.274,signZ+.27,.52,.74,.36)
     }else if(a.brand===6||a.brand===2){
       box(oak,-X,1.134,z,1.18,.087,.507)
       for(let i=0;i<12;i++){
         const u=-X-.418+(i%4)*.252,v=z-.15+~~(i/4)*.15
         m.oval(a.brand===6?choose([0xe05234,0xf18c29,0xa6b938]):0xcf8040,u,1.25,v,.114,.084,.079)
       }
     }else if(boards){
       box(tea,-X,1.142,z,.735,.084,.45)
       for(let i=0;i<3;i++)box(choose(colors),-X-.19+i*.2,1.26,z,.16,.19,.21)
     }else{
       box(steel,-X,1.37,z,.782,.525,.4)
       box(ink,-X,1.38,z+.178,.658,.31,.077)
       for(const s of two){
         col(brass,-X+.192*s,1.438,z+.22,.105,.051)
         col(cream,-X+.192*s,1.183,z+.264,.109,.053,.074)
       }
     }
     if(D>3.4){plant(-W+.693,-D+.65);plant(W-.693,-D+.65)}
   }
 }

 if(hall){
   if(!terminal)for(let i=-W+.26;i<W;i+=6){
     box(0x676371,i,H-.36,0,.42,.79,2*D)
     for(const s of two){
       if(abs(i-entrance)>1.6)box(0x777179,i,H/2,s*(D-.51),.42,H,.72)
       glow.box(0xffe3c6,i,H-.78,s*D*.42,.265,.071,D*.58)
     }
   }
   if(terminal){
     hallPlan=terminalHall({root,a,W,D,H,m,glow,block,card,canvas,painted,plant,table,counterZ:z,design,board})
   }else if(hangar){
     for(const s of two){
       for(let x=12;x<W-5;x+=8){
         const q=x*s
         for(const [dx,dz] of [[0,-D+3],[0,D-3]]){
           box(steel,q,1.9,dz,6.24,3.8,2.51)
           for(let k=0;k<6;k++)box(ink,q,1+k*.38,dz-1.29*Math.sign(dz),5.88,.08,.12)
           for(const step of two)box(0xdd6020,q+step*3.035,2,dz,.14,4,2.7)
           block(q,2,dz,6.24,4,2.73)
         }
       }
       for(let i=0;i<11;i++)box(0xe1aa41,s*11,.014,2.86*(i-5),.16,.02,1.8)
     }
     card(0,6.57,-D+.28,12.6,3.42,title,a.name)
     // Parked twin engine service aircraft. Separate nose, control surfaces,
     // undercarriage, and direct geometry shadows instead of a silhouette.
     const z=-3
     m.oval(white,0,3.33,z,1.37,1.36,11.82,20,13)
     m.oval(0x284458,0,3.51,z+8.9,1.10,.78,2.15,14,10)
     box(0x37909c,0,3.29,z,2.74,.285,12.11)
     for(const s of two){
       for(let j=0;j<8;j++)box(0x325365,s*1.25,3.82,z+4.7-j*1.25,.15,.49,.48)
       m.face(0xdbe1de,[s*.85,2.72,z+3.61],[s*12.4,3.28,z-.19],[s*12.4,3.28,z-2],[s*.85,2.72,z-2.12])
       box(0x438897,s*3.3,3.69,z-9.6,5.61,.13,1.74)
       m.rod(white,[s*4.37,2.04,z-1],[s*4.37,2.04,z+3.48],.61,1.04,20)
       m.rod(ink,[s*4.37,2.04,z+3.47],[s*4.37,2.04,z+3.51],.873,.873,20)
       for(let i=0;i<12;i++)m.rod(steel,[s*4.37,2.04,z+3.54],[s*4.37+.84*sin(PI*i/6),2.04+.84*cos(PI*i/6),z+3.54],.031,.125,4,false)
       col(steel,s*2.61,.39,z,2.46,.126)
       m.rod(ink,[s*2.21,.62,z],[s*2.92,.62,z],.62,.62,16)
       block(4.39*s,1.57,z+.88,2.08,3.06,4.71)
     }
     block(0,2.25,z,2.69,4.5,23.5)
     block(0,2.94,z,24.8,.52,3.88)
     box(0x458894,0,5.42,z-8.87,.31,4.86,2.93)
     col(steel,0,.32,z+8,2.19,.117)
     m.rod(ink,[-.24,.46,z+8],[.24,.46,z+8],.46,.46,16)
   }else{
     for(const s of two){
       plant(s*4,z)
       for(let i=0;i<3;i++){
         const v=5-i*6
         sofa(s*(W-3.71),v,4.22,accent)
         table(s*(W-3.72),v+2)
       }
     }
     card(0,2.68,-D+.165,6.72,3.59,'RIVIERA','EAST COAST',[],1)
   }
 }else if(!counter){
   const domestic=style==='flat'||style==='farm'
   const office=['lab','tower','lifeguard','beacon','clock'].includes(style)
   if(domestic){
     const x=-W+1.61,v=-D+1.73
     const bed=choose(colors)
     box(tea,x,.215,v,2.58,.42,2.79)
     box(oak,x,.8,-D+.215,2.75,1.54,.19)
     box(cream,x,.48,v,2.53,.36,2.77)
     box(bed,x,.681,v+.35,2.55,.15,2.12)
     for(const s of two)m.oval(white,x+s*.555,.73,v-.93,.529,.17,.336)
     for(let i=0;i<8;i++)box(cream,x,.76,v+.88+i*.057,2.42,.01,.021)
     block(x,.38,v,2.56,.76,2.77)
     card(x,2.29,-D+.182,2.13,1.19,'SOUTH BAY','RIVIERA',[],1)
     const u=W-1.83
     box(oak,u,.49,-D+.681,3.3,.98,1.01)
     for(let i=-2;i<=2;i++){
       box(dark,u+i*.627,.46,-D+1.199,.59,.81,.038)
       box(brass,u+i*.627,.71,-D+1.23,.22,.049,.053)
       box(accent,u+i*.63,2.39,-D+.416,.604,.99,.56)
     }
     box(cream,u,1,-D+.66,3.42,.093,1.07)
     box(steel,u-.83,1.064,-D+.7,1.23,.052,.69)
     col(steel,u-.83,1.09,-D+.461,.33,.038)
     for(const t of two)col(ink,u+.85+t*.265,1.063,-D+.661,.04,.199)
     block(u,.52,-D+.65,3.4,1.039,1.18)
     if(D>4.12){
       sofa(-W+1.88,.66,2.76,choose(colors))
       plant(-W+.703,D-.63)
       table(W-1.59,.472)
     }else plant(W-.72,D-.69)
     lamp(0,.74,2.83)
   }else if(office){
     const radius=min(1.8,W*.62)
     box(oak,0,.91,-D+1.11,radius*2,.175,1.18)
     for(const s of two)box(dark,s*(radius-.102),.415,-D+1.11,.133,.82,.945)
     block(0,.49,-D+1.11,radius*2,.98,1.18)
     const n=W<4?1:3
     for(const s of two){
       for(let i=0;i<5;i++)box(choose(colors),s*(radius-.37),1.02+.067*i,-D+1,.46,.056,.32)
       if(W<4){
         const x=s*(W-.38)
         box(oak,x,1.1,-D+1.2,.456,2.2,.948)
         for(let i=0;i<5;i++){
           box(tea,x, .25+i*.403,-D+1.68,.401,.367,.045)
           box(brass,x,.24+i*.403,-D+1.72,.083,.041,.049)
         }
         block(x,1.1,-D+1.2,.456,2.2,.948)
       }
     }
     for(let i=0;i<n;i++){
       const x=(i-(n-1)*.5)*1.07
       box(ink,x,1.27,-D+.87,.137,.552,.147)
       box(steel,x,1.56,-D+.87,1.019,.66,.12)
       glow.front(0x225472,x,1.56,-D+.933,.942,.59)
       for(let r=0;r<6;r++)glow.front(0x5adabc,x-.17,1.42+r*.061,-D+.936,.29+.26*rand(),.027)
       box(ink,x,1.02,-D+1.41,.73,.042,.224)
     }
     if(style==='clock'){
       m.rod(cream,[0,2.61,-D+.11],[0,2.61,-D+.18],.71,.71,30)
       for(let k=0;k<12;k++)box(ink,.588*sin(k*PI/6),2.61+.588*cos(k*PI/6),-D+.201,.055,.076,.035)
       for(const ang of [2,-.73])m.rod(ink,[0,2.61,-D+.215],[.48*sin(ang),2.61+.48*cos(ang),-D+.215],.027)
     }else card(0,min(H-.47,2.63),-D+.236,2.4,.611,title,a.name)
     if(W>4.3)for(const s of two){
       bookcase(s*(W-1.57),-D+.413,2.23)
       plant(s*(W-.68),D-.67)
     }
     if(style==='lab')for(let j=-1;j<2;j++)for(const s of two)bookcase(s*(W-3),j*3.3,3.76)
     if(H>3.6)lamp(.39,.56,H-.91)
   }else{
     for(const s of two){
       bookcase(6*s,-D+.72,3.69)
       sofa(6*s,5.49,4.12,0x3f6388)
     }
     {
       col(steel,0,.04,-1,2.41,1.08,.59)
       m.rod(brass,[-1.12,1.82,-1],[2.96,5.86,-1],.617,.99,24)
       m.rod(ink,[2.96,5.86,-1],[3.15,6.06,-1],.882,.882,24)
       m.rod(dark,[-1.12,1.82,-1],[-1.72,1.22,-1],.266,.266,16)
     }
     block(0,1.6,-1,2.91,3.2,2.14)
     for(let k=0;k<16;k++){
       const x=11.6*sin(k*PI/8),v=11.6*cos(k*PI/8)
       col(steel,x,0,v,H,.23)
     }
     for(let i=0;i<321;i++)glow.oval(0xbadcff,(rand()-.5)*W*2,H-.17,(rand()-.5)*D*2,.019+rand()*.027,.03,.021,4,2)
     card(0,3.28,-D+.334,6.32,2.52,'STELLAR',a.name,[],1)
   }
 }
 if(counter||style==='flat'||style==='farm'){
   // Linen shades, trim and slatted windows on both sides.
   for(const s of two){
     const y=1.96,x=s*(W-.21)
     box(tea,x,y,D*.61,.078,1.89,2.02)
     glow.box(0xe0cead,x-s*.061,y,D*.61,.056,1.71,1.89)
     for(let i=-6;i<=6;i++)box(0x906c4d,x-s*.113,y+i*.129,D*.61,.11,.053,1.93)
     for(const t of two)box(dark,x-s*.165,y,D*.61+t*.91,.17,2.29,.289)
   }
 }
 // Bake a warm diffuse gradient per face. Directional falloff, floor bounce
 // and reveals are independent of sun shadow from the sealed outer walls.
 for(let j=0;j<m.i.length;){
   const n=m.i[j],quad=m.i[j+3]===n
   const k=n*3,at=(q,r)=>m.p[k+q*3+r]-m.p[k+r]
   const nx=at(1,1)*at(2,2)-at(1,2)*at(2,1),ny=at(1,2)*at(2,0)-at(1,0)*at(2,2),nz=at(1,0)*at(2,1)-at(1,1)*at(2,0)
   const d=Math.hypot(nx,ny,nz)||1
   const gain=.82+.31*ny/d+.11*nz/d-.08*nx/d
   for(let t=k;t<k+(quad?12:9);t+=3){
     const y=m.p[t+1]
     const g=gain*(.52+.48*min(1,y/.84))*(.65+.35*min(1,(H-y+1)/1.2))
     if(terminal){
       const daylight=.97+.36*Math.exp(-.12*(m.p[t+2]+D))+.071*Math.cos((m.p[t]-entrance)*PI/design.pitch)
       m.c[t]*=g*daylight;m.c[t+1]*=g*daylight*1.03;m.c[t+2]*=g*daylight*1.11
     }else{m.c[t]*=g*1.19;m.c[t+1]*=g*1.07;m.c[t+2]*=g*.95}
   }
   j+=quad?6:3
 }
 const base=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const lit=base.clone();lit.color.setScalar(2.13)
 const furniture=m.finish(root,base,'Interior · furnishings',false)
 furniture.receiveShadow=false
 const bulbs=glow.finish(root,lit,'Interior · task lighting',false)
 if(bulbs)bulbs.receiveShadow=false
 const floor=terminal?terminalFloor({W,D,lane:entrance,design,canvas,painted,root,solids,rand}):floorboards(root,W,D,solids,rand,hall,hex(accent))
 const disposal=()=>{
   for(const child of root.children){
     child.geometry?.dispose()
     child.material?.map?.dispose()
     child.material?.dispose()
   }
   root.removeFromParent()
 }
 return {root,solids,base,lit,floor,disposal,hallPlan,...layout(a)}
}
