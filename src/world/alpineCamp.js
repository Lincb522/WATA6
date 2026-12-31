import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'

// Local +X follows the Rongbuk valley towards Everest. Units are metres.
// Keep every cloth vertex near the origin even though the ground is >5 km up.
const heading=.992,U=Math.cos(heading),V=Math.sin(heading)
const {cos,sin,PI,abs,max,min,hypot}=Math
const dark=0x253044,black=0x132136,ivory=0xf6eee1,gold=0xffb52d,steel=0xa1b5bd
const burnt=0xfe6924,red=0xd63831,khaki=0x757665,teal=0x237783,navy=0x1d4361
const banners=[0x1353c0,0xeef4ff,0xf03b29,0x009265,0xffcf25]

function signage(height){
 if(typeof document==='undefined')return
 const c=document.createElement('canvas')
 c.width=c.height=1024
 const g=c.getContext('2d')
 if(!g)return
 g.textAlign='center';g.textBaseline='middle'
 function label(str,x,y,font,color=ivory){
   g.fillStyle=typeof color==='number'?'#'+color.toString(16).padStart(6,'0'):color
   g.font=font+' sans-serif';g.fillText(str,x,y,946)
 }
 g.fillStyle='#102234';g.fillRect(0,0,1024,1024)
 g.strokeStyle='#dabf87';g.lineWidth=9;g.strokeRect(15,15,994,482)
 g.beginPath()
 for(const [x,y] of [[60,126],[239,126],[326,83],[378,99],[503,40],[557,73],[581,64],[693,111],[746,93],[814,126],[960,126]])g.lineTo(x,y)
 g.stroke()
 label('珠 峰 北 坡',512,226,'900 136px')
 label('R O N G B U K    /    N O R T H   C A M P',512,339,'bold 42px','#e2c58f')
 g.fillStyle='#ffd071';g.fillRect(51,387,922,82)
 label('WATA6     •     '+Math.round(height)+' M',512,429,'900 64px',black)
 for(let i=0;i<4;i++){
   const y=512+i*128
   g.fillStyle=i===1?'#9e2a2b':'#152935';g.fillRect(0,y,1024,128)
   g.fillStyle=i===1?'#ffefda':'#fec244';g.fillRect(12,y+9,174,110)
   label('0'+(i+1),99,y+67,'900 93px',black)
   label(['登山队  /  ALPINE','医疗站  /  MEDICAL','气象站  /  METEO','后勤  /  SUPPLY'][i],593,y+67,'bold 76px')
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}

export function createAlpineCamp(scene,drive,ground){
 let camp,base,ropes,lights,labels
 let colliders=[]
 const q={x:0,y:sin(-heading/2),z:0,w:cos(heading/2)}
 function hide(){
   if(!camp)return
   for(const c of colliders)if(c.isValid())drive.world.removeCollider(c,true)
   colliders=[]
   camp.removeFromParent()
   const mats=new Set()
   for(const child of camp.children){child.geometry.dispose();mats.add(child.material)}
   for(const m of mats){m.map?.dispose();m.dispose()}
   base=camp=ropes=lights=labels=null
 }
 function build(X,Z){
   const Y=ground(X,Z),r=seedRandom(709435)
   base={X,Y,Z}
   camp=new T.Group();camp.name='Rongbuk · north expedition camp'
   camp.rotation.y=-heading;camp.position.set(X,Y,Z);scene.add(camp)
   const worldX=(x,z)=>X+x*U-z*V,worldZ=(x,z)=>Z+x*V+z*U
   let spin=null
   const terrain=(x,z)=>ground(worldX(x,z),worldZ(x,z))-Y
   function elevation(x,z){
     if(spin)[x,z]=spin(x,z)
     return terrain(x,z)
   }
   const ao=[],indices=[],colors=[]
   function shadow(x,z,w,d,opacity){
     const o=ao.length/3,n=16
     const put=(x,z,a)=>{
       ao.push(x,terrain(x,z)+.032,z)
       colors.push(.015,.011,.028,a)
     }
     put(x,z,opacity)
     for(let j=0;j<2;j++)for(let i=0;i<n;i++){
       const a=2*PI*i/n,R=j?1:.65,u=o+i+1,v=o+(i+1)%n+1
       put(x+cos(a)*w*R,z+sin(a)*d*R,j?0:opacity*.77)
       if(j)indices.push(u,v,v+n,u,v+n,u+n)
       else indices.push(o,u,v)
     }
   }
   const shell=new Stonework(),kit=new Stonework(),glow=new Stonework(),sign=new Stonework(),flags=new Stonework()
   const knots=[]
   function solid(x,y,z,w,h,d){
     if(spin)[x,z]=spin(x,z)
     const rotation=spin?spin.rotation:q
     const desc=R.ColliderDesc.cuboid(w*.5,h*.5,d*.5).setTranslation(worldX(x,z),Y+y,worldZ(x,z)).setRotation(rotation).setFriction(.67)
     colliders.push(drive.world.createCollider(desc))
   }
   function plaque(a,b,h,cell){
     const v=cell===0?.5:.5-cell*.125,w=cell===0?1:v+.125
     sign.face(ivory,a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]])
     sign.uv.splice(-8,8,0,v,1,v,1,w,0,w)
   }
   function lantern(x,y,z){
     kit.column(black,x,y,z,.068,.097,.087,7)
     glow.column(0xffc15a,x,y+.068,z,.145,.078,.071,8)
     kit.column(black,x,y+.213,z,.052,.091,.079,7)
     for(const s of [-1,1])kit.column(dark,x,y,z+.078*s,.236,.007,.007,4)
   }
   function pack(x,y,z,color){
     kit.oval(color,x,y+.37,z,.222,.368,.187,9,6)
     kit.oval(color,x-.134,y+.263,z,.112,.174,.139,7,4)
     kit.box(dark,x,y+.093,z,.345,.107,.313)
     for(const s of [-1,1]){
       kit.rod(dark,[x-.08,y+.65,z+.115*s],[x-.22,y+.23,z+.115*s],.024,.023,5)
       kit.box(steel,x-.213,y+.363,z+.115*s,.035,.063,.052)
     }
     kit.rod(khaki,[x,y+.66,z-.249],[x,y+.66,z+.249],.107,.107,8)
     for(const s of [-1,1])kit.rod(black,[x,y+.66,z+s*.112],[x,y+.66,z+s*.14],.112,.112,7)
   }
   function crate(x,y,z,color=khaki){
     kit.box(color,x,y+.215,z,.934,.43,.546)
     kit.box(dark,x,y+.368,z,.945,.018,.556)
     kit.box(color,x,y+.414,z,.96,.075,.566)
     kit.box(ivory,x-.474,y+.24,z,.009,.084,.172)
     for(const s of [-1,1]){
       kit.box(black,x+s*.29,y+.227,z,.064,.457,.569)
       kit.box(steel,x+s*.29,y+.354,z+.286,.087,.092,.018)
       kit.box(black,x-.479,y+.23,z+.186*s,.031,.077,.136)
     }
   }
   function bottles(x,y,z){
     for(let i=-1;i<=1;i++){
       const u=x+i*.221
       kit.column(i?teal:ivory,u,y,z,.73,.106,.092)
       kit.column(steel,u,y+.722,z,.091,.092,.043)
       kit.column(gold,u,y+.80,z,.08,.032)
       kit.column(black,u,y+.876,z,.028,.053)
       kit.column(dark,u,y+.426,z,.099,.111)
       kit.rod(black,[u,y+.85,z],[u,y+.85,z+.09],.021)
     }
   }
   function tent(cx,cz,id,tint,trim){
     const s=Math.sign(cz),h=elevation(cx,cz),A=2.26,L=2.14,H=2.72
     // Ground follows a tangent plane under the tent, extended below the
     // grade at the skirt to seal gaps along the uneven scree.
     const turn=-s*[.62,.61,.34,.47][id]
     const batches=[shell,kit,glow,sign].map(m=>[m,m.p.length])
     const d=cos(turn),e=sin(turn)
     spin=(x,z)=>[cx+d*(x-cx)-e*(z-cz),cz+e*(x-cx)+d*(z-cz)]
     spin.rotation={x:0,y:sin(-(heading+turn)/2),z:0,w:cos((heading+turn)/2)}
     shadow(cx,cz,3.53,3.63,.69)
     const gx=(elevation(cx+A,cz)-elevation(cx-A,cz))/(2*A)
     const gz=(elevation(cx,cz+s*L)-elevation(cx,cz-s*L))/(2*L)
     function at(u,y,v){return [cx+u,h+y+gx*u+gz*v,cz+s*v]}
     const rib=(j,t)=>at((A-.24*t*t)*cos(j),.13+(H-.21*t*t)*sin(j),L*t)
     function cloth(j,t){
       const p=rib(j,t)
       const scallop=sin((t+1)*2*PI)**2
       const inset=.023*scallop+.014*cos(j*17+sin(t*8))*(.3+scallop)
       p[0]-=inset*cos(j);p[1]-=inset*sin(j)
       return p
     }
     // Sixteen strips per hoop with alternating reinforced panels,
     // segmented aluminum poles, guy anchors and contrasting rain skirts.
     for(let j=0;j<20;j++){
       const a=j*PI/20,b=(j+1)*PI/20
       for(let k=0;k<16;k++){
         const t=(k-8)/8,v=t+.125
         const band=j<3||j>16||j===9||j===10
         shell.face(band?trim:tint,cloth(a,t),cloth(b,t),cloth(b,v),cloth(a,v),0,.82+.16*sin(a)+r()*.054)
       }
       for(let k=0;k<=4;k++){
         const t=k*.5-1
         kit.rod(j===5||j===14?steel:black,rib(a,t),rib(b,t),.027,.027,5,false)
       }
     }
     for(const side of [-1,1]){
       for(let j=0;j<16;j++){
         const t=(j-8)/8
         const a=rib(side>0?0:PI,t),b=rib(side>0?0:PI,t+.125)
         shell.face(dark,a,b,[b[0],b[1]-.41,b[2]],[a[0],a[1]-.41,a[2]])
       }
       for(let j=0;j<5;j++){
         const t=(j-2)/2
         if(j%2===0){
           const u=cx+side*3.19,v=cz+s*t*2.35,g=elevation(u,v)
           kit.rod(0xffbc42,rib(side>0?.46:PI-.46,t),[u,g+.053,v],.009,.009,4,false)
           kit.rod(steel,[u,g-.036,v],[u+side*.07,g+.127,v],.026,.023,5)
         }
       }
     }
     // Front panels stop at the rolled doorway. No invisible centre box.
     for(const t of [-1,1]){
       for(let j=0;j<20;j++){
         const a=j*PI/20,b=(j+1)*PI/20,p=rib(a,t),q=rib(b,t)
         const base=j=>t===1||j<7||j>12?-.16:2.15
         shell.face(t===1?trim:tint,p,q,at(q[0]-cx,base(j),t*L),at(p[0]-cx,base(j),t*L),0,.82)
       }
     }
     const opening=2.02*cos(.35*PI)
     for(const a of [-1,1]){
       const u=a*opening
       kit.rod(trim,at(u,.04,-L-.03),at(u,2.14,-L-.03),.083,.076,7)
       for(const v of [.48,1.7])kit.rod(dark,at(u,v,-L-.03),at(u,v+.055,-L-.03),.088,.088,7)
       solid(cx+1.87*a,h+.92,cz,.65,2.44,4.19)
       solid(cx+1.31*a,h+.94,cz-s*2.05,.84,2.44,.196)
     }
     solid(cx,h+1.14,cz+s*2.075,3.45,2.65,.18)
     solid(cx,h+2.496,cz,3.59,.46,4.08)
     kit.rod(navy,at(-opening,2.165,-L-.054),at(opening,2.165,-L-.054),.072,.072,9)
     plaque(at(.8*s,2.24,-L-.081),at(-.8*s,2.24,-L-.081),.2,id+1)
     kit.rod(black,at(0,H+.12,-.43),at(0,2.396,-.43),.013)
     lantern(cx,h+2.116,cz-s*.43)
     // Low field cot with sleeping roll, an open aisle and equipment along
     // the back wall. Keep equipment under the canopy clear of the door.
     const x=cx+1.21,z=cz+s*.18
     kit.box(navy,x,h+.33,z,.689,.15,2.06)
     for(const a of [-1,1])for(const b of [-1,1])kit.column(steel,x+a*.28,h-.136,z+b*.88,.437,.023)
     kit.oval(id===1?ivory:trim,x,h+.421,z,.344,.136,.87,10,6)
     kit.oval(ivory,x,h+.46,z+s*.82,.295,.132,.178,9,5)
     solid(x,h+.22,z,.69,.66,2.1)
     crate(cx-.51,h+.03,cz+s*1.62,id===1?red:khaki)
     pack(cx-1.16,h+.017,cz+s*.38,trim)
     solid(cx-.48,h+.26,cz+s*1.625,1.03,.76,.64)
     if(id===1){
       // White-on-green medical sign.
       kit.box(0x13745f,cx-1.35,h+1.41,cz-s*2.165,.46,.46,.018)
       for(const [w,d] of [[.31,.09],[.09,.31]])kit.box(ivory,cx-1.35,h+1.41,cz-s*2.179,w,d,.022)
     }else bottles(cx+.35,h,cz+s*1.78)
     // Woven floor runner and a mountain itinerary board with contour
     // lines. The liner is cut to the footprint, regardless of grade.
     for(let i=0;i<16;i++){
       const v=-2+i*.25
       shell.face(i%2?0x36475a:0x405264,at(-1.88,.026,v),at(1.88,.026,v),
         at(1.88,.026,v+.25),at(-1.88,.026,v+.25))
     }
     for(const u of [-.67,.67])shell.face(0xe8aa68,at(u,.032,-2),at(u+.028,.032,-2),at(u+.028,.032,2),at(u,.032,2))
     const panel=(c,x,y,w,h,v)=>shell.face(c,at(x-w/2,y-h/2,v),at(x+w/2,y-h/2,v),
       at(x+w/2,y+h/2,v),at(x-w/2,y+h/2,v))
     panel(black,-.11,1.49,1.7,.91,1.989)
     panel(0xdacfac,-.11,1.49,1.64,.85,1.981)
     for(let j=0;j<6;j++){
       const color=j===4?red:j===0?teal:0x88735e
       function path(i){return at(-.881+.138*i,1.224+j*.092+.096*sin(i*.78)+.044*cos(i*2.47+j*.25)+.007*i,1.96)}
       for(let i=0;i<11;i++)kit.rod(color,path(i),path(i+1),j===4?.016:.009,undefined,4,false)
     }
     for(const s of [-1,1])kit.rod(black,at(1.04*s,.89,1.997),at(.84*s,1.984,1.987),.012,.011,4)
     for(let j=0;j<6;j++){
       const u=.96+j*.094
       kit.rod(id===1?teal:navy,[cx+u,h+.517,z-.25],[cx+u,h+.517,z+.29],.052,.052,6)
     }
     for(const [batch,start] of batches){
       for(let i=start;i<batch.p.length;i+=3){
         const [x,z]=spin(batch.p[i],batch.p[i+2])
         batch.p[i]=x;batch.p[i+2]=z
       }
     }
     spin=null
   }
   tent(12.2,-6.16,0,0xffb437,burnt)
   tent(15.8,6.41,1,0xf54a35,0xe6dbc0)
   tent(26.4,-7.07,2,0xe38631,0xfbc432)
   tent(33.1,7.84,3,0x138999,0xf2a538)
   function solar(x,z){
     shadow(x+.26,z,1.38,2.22,.38)
     const y=elevation(x,z),angle=.68
     const point=(u,v,h=0)=>[x+sin(angle)*v-cos(angle)*h,y+.984+cos(angle)*v+sin(angle)*h,z+u]
     kit.face(steel,point(-1.54,-.79),point(1.54,-.79),point(1.54,.79),point(-1.54,.79))
     for(let j=0;j<6;j++)for(let k=0;k<12;k++){
       const a=(k-6)*.25+.009,b=(j-3)*.25+.009,c=a+.232,d=b+.232
       kit.face((j+k)%3===1?0x153652:0x1a2c4b,point(a,b,.016),point(c,b,.016),point(c,d,.016),point(a,d,.016))
       for(let f=1;f<3;f++)kit.face(0x455471,point(a+.077*f,b,.019),point(a+.077*f+.006,b,.019),
         point(a+.077*f+.006,d,.019),point(a+.077*f,d,.019))
     }
     for(const s of [-1,1]){
       kit.rod(black,point(s*1.535,-.78,.01),point(s*1.535,.78,.01),.03,.03,5)
       kit.rod(dark,point(-1.54,s*.783,.01),point(1.54,s*.783,.01),.03,.03,5)
       const p=[x+1.06,y-.13,z+s*1.13]
       kit.rod(steel,point(s*1.13,.66),p,.036)
       kit.rod(dark,point(s*1.13,-.742),p,.026)
       kit.rod(dark,point(s*1.13,-.742),[x-.49,y-.17,p[2]],.035)
     }
     solid(x+.18,y+.68,z,1.4,1.84,3.13)
   }
   solar(22.1,6.33)
   solar(23.1,9.77)
   function bench(x,z){
     const y=elevation(x,z)
     kit.box(0xbb9464,x,y+.81,z,2.21,.072,.933)
     kit.box(0xaebdc8,x,y+.769,z,2.244,.037,.966)
     for(const side of [-1,1])for(const t of [-1,1]){
       kit.rod(steel,[x+t*1.02,y-.14,z+side*.397],[x+t*.48,y+.78,z+side*.392],.029)
       kit.rod(steel,[x+t*.48,y-.14,z+side*.397],[x+t*1.02,y+.78,z+side*.392],.028)
     }
     kit.box(ivory,x-.26,y+.856,z,.836,.012,.623)
     for(let i=0;i<6;i++)kit.box(0x85a79a,x-.54+i*.114,y+.867,z,.02,.006,.54)
     // Field radio with a whip antenna, thermos, enamel cups and route map.
     kit.box(dark,x+.62,y+.993,z-.07,.568,.296,.329)
     kit.box(0x8da483,x+.54,y+1.04,z+.104,.241,.096,.05)
     kit.rod(black,[x+.839,y+1.095,z-.156],[x+.93,y+1.95,z-.156],.013,.007)
     for(let i=0;i<5;i++)kit.rod(steel,[x+.47+i*.079,y+.924,z+.094],[x+.47+i*.079,y+.924,z+.138],.022)
     for(const s of [-1,1])kit.column(s<0?ivory:navy,x+.29,y+.848,z+s*.26,.123,.066)
     kit.column(red,x+.75,y+.84,z+.31,.246,.069)
     kit.column(black,x+.75,y+1.08,z+.31,.069,.062)
     lantern(x-.918,y+.843,z+.228)
     solid(x,y+.32,z,2.286,1.08,1)
   }
   bench(19.63,-4.67)
   for(const [x,z,color] of [[8.4,4.56,red],[19.92,5.24,khaki],[24.86,6.7,navy],[24.84,5.99,gold],[28.25,5.45,khaki],[29.41,5.22,teal],[27.06,10.5,red]]){
     const y=elevation(x,z)
     shadow(x,z,.84,.594,.57)
     crate(x,y-.03,z,color)
     if(color===red)bottles(x,y+.43,z)
     else pack(x,y+.43,z,color===khaki?burnt:teal)
     solid(x,y+.406,z,.92,1.13,.56)
   }
   // A two-post trailhead with the actual local DEM height.
   const sx=7.26,sz=-5.82,sy=elevation(sx,sz)
   for(const s of [-1,1]){
     kit.box(0x8f6045,sx+.089,sy+.95,sz+s*.884,.167,2.58,.15)
     kit.box(steel,sx+.089,sy+2.185,sz+s*.884,.17,.062,.16)
     kit.box(gold,sx+.089,sy+.53,sz+s*.884,.18,.118,.165)
   }
   kit.box(dark,sx,sy+1.568,sz,.139,1.164,2.289)
   plaque([sx-.074,sy+1.009,sz-1.12],[sx-.074,sy+1.009,sz+1.12],1.12,0)
   solid(sx,sy+.849,sz,.28,2.6,2.173)

   // A guyed weather mast, instrument cage and segmented poles.
   function post(x,z,height){
     const y=elevation(x,z)
     kit.column(steel,x,y-.23,z,height+.28,.052,.031)
     kit.column(dark,x,y-.063,z,.59,.097)
     for(let k=.62;k<height;k+=1.3)kit.column(red,x,y+k,z,.26,.054)
     kit.column(burnt,x,y+height-.075,z,.153,.062)
     solid(x,y+height*.45,z,.117,height*1.16,.117)
     return [x,y+height,z]
   }
   const mast=post(22.57,-8.53,6.95)
   const [mx,my,mz]=mast
   kit.rod(black,[mx,my-.6,mz-1.2],[mx,my-.6,mz+.87],.026)
   for(let i=0;i<6;i++)kit.column(ivory,mx,my-.6-i*.073,mz+.72,.046,.183,.136)
   kit.rod(steel,[mx,my-.63,mz-1.09],[mx,my-.178,mz-1.09],.022)
   for(let i=0;i<3;i++){
     const a=i*PI*2/3,x=mx+cos(a)*.265,z=mz-1.09+sin(a)*.265
     kit.rod(black,[mx,my-.18,mz-1.09],[x,my-.18,z],.014)
     kit.oval(black,x,my-.18,z,.097,.066,.068)
   }
   for(const s of [-1,1]){
     const x=mx+s*2.22,z=mz-1
     kit.rod(ivory,[mx,my-1.1,mz],[x,elevation(x,z),z],.012,.012,4)
   }
   function line(a,b,dip){
     const point=t=>a.map((v,k)=>v+(b[k]-v)*t-(k===1?4*dip*t*(1-t):0))
     const n=max(2,Math.round(hypot(b[0]-a[0],b[2]-a[2])/.418))
     const phase=r()*6
     for(let j=0;j<n;j++){
       const p=point(j/n),q=point((j+1)/n)
       kit.rod(ivory,p,q,.009,.009,3,false)
       const color=banners[j%5]
       const h=.39+r()*.19,seed=phase+j*.27
       // Pin both upper corners to the catenary. Motion travels from
       // the tied edge into the loose hem, maintaining the panel length.
       for(let k=0;k<=4;k++)for(let l=0;l<2;l++){
         const origin=point((j+.07+l*.85)/n),id=flags.p.length/3
         knots.push([origin,k*.25,h,seed+l*.43])
         flags.p.push(...origin)
         const c=new T.Color(color).multiplyScalar(.78+.21*sin(k*1.83+j*.43))
         flags.c.push(c.r,c.g,c.b)
         if(k&&l)flags.i.push(id-3,id-2,id-1,id-1,id-2,id)
       }
     }
   }
   const first=post(12.11,-2.84,4.95),second=post(16.66,3.11,5.47)
   line(first,second,.749)
   line(first,mast,1.03)
   const far=post(33.61,4.77,5.57)
   line(second,far,1.15)
   line(far,post(40.09,-5.9,5.34),1.3)
   // Scree, glacial erratics and trail-marker cairns. Their bases follow
   // the same height samples used for tyres, the player and camp colliders.
   for(let k=0;k<226;k++){
     const x=-7+61*r(),z=(r()<.5?-1:1)*(2.86+20*r())
     const w=.051+r()**3*(abs(z)>12?1.47:.217),h=w*(.35+.56*r())
     if(abs(z)<12&&w>.13)continue
     const y=elevation(x,z),tint=[0x565358,0x645c5d,0x8d8077,0x554b49,0xb2a59c][k%5]
     kit.oval(tint,x,y-.021,z,w,h,w*(.55+.58*r()),6,3)
     if(h>.18)shadow(x,z,w*1.32,w*1.19,.46)
     if(h>.65)solid(x,y+h*.29,z,w*1.48,h*1.26,w*1.43)
   }
   for(const [x,z] of [[6.27,3.65],[17.7,-3.33],[36.8,4.2],[41,-4.1],[58,5.1]]){
     let y=elevation(x,z)
     for(let i=0;i<6;i++){
       const w=.395-i*.055
       kit.oval(i%2?0x665a57:0xa19383,x+.07*r(),y,z+.04*r(),w,w*.46,w*.76,7,4)
       y+=w*.716
     }
   }
   const contact=new T.BufferGeometry()
   contact.setAttribute('position',new T.Float32BufferAttribute(ao,3))
   contact.setAttribute('color',new T.Float32BufferAttribute(colors,4));contact.setIndex(indices)
   const mask=new T.Mesh(contact,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,
     depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
   mask.name='Camp · ground contact';camp.add(mask)
   const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96})
   const hard=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.689,metalness:.095})
   shell.finish(camp,fabric,'Camp · ripstop canvas')
   kit.finish(camp,hard,'Camp · field equipment')
   lights=new T.MeshBasicMaterial({vertexColors:true})
   glow.finish(camp,lights,'Camp · storm lanterns',false)
   const map=signage(Y)
   if(map){
     labels=new T.MeshBasicMaterial({map,side:T.DoubleSide})
     sign.finish(camp,labels,'Camp · altitude and bay signs',false)
   }
   const flagGeometry=new T.BufferGeometry()
   const pos=new T.Float32BufferAttribute(flags.p,3)
   pos.setUsage(T.DynamicDrawUsage)
   flagGeometry.setAttribute('position',pos)
   flagGeometry.setAttribute('color',new T.Float32BufferAttribute(flags.c,3))
   flagGeometry.setIndex(flags.i)
   const cloth=new T.Mesh(flagGeometry,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
   cloth.name='Camp · wind flags';cloth.frustumCulled=false;camp.add(cloth)
   ropes=(t,wind)=>{
     const power=min(1.28,.62+.7*wind),drift=sin(t*1.68)*.08
     for(let i=0;i<knots.length;i++){
       const [[x,y,z],u,h,a]=knots[i]
       const angle=power*(.74+.24*sin(5*t-a-u*4)+.12*sin(11*t-a*3-u*5))
       const loose=u*h*sin(angle)
       pos.setXYZ(i,x+loose,y-u*h*cos(angle),z+u*drift+loose*.16)
     }
     pos.needsUpdate=true
     flagGeometry.computeVertexNormals()
   }
 }
 function update(x,z,t,weather={}){
   if(!camp||hypot(x-base.X,z-base.Z)>.16||abs(ground(x,z)-base.Y)>.55){
     hide();build(x,z)
   }
   camp.visible=true
   ropes(t,weather.wind??.35)
   lights.color.setScalar(1.33+(weather.night||0)*1.8+.19*sin(t*23))
   if(labels)labels.color.setScalar(.93-.31*(weather.night||0))
 }
 return {update,hide}
}
