// Assembly and payload service bays, rollout gauge and emergency access.
import * as T from 'three'
import {group,seedRandom,tau,sin,cos} from './model.js'
import {builder,label} from './expeditionArt.js'
import {launchHalls} from './padClearance.js'
import {reliefMaterial} from './surfaceDetail.js'
import {service} from './recoveryWorks.js'
const dark=0x232c33,ash=0x64737c,steel=0x929b9e,light=0xe0dfd8,cobalt=0x40627a
const danger=0xbd361b,blue=0x29526a,orange=0xe89221,glass=0x1a3849
const white=new T.Color(3.1,2.19,1.43),sides=[-1,1]

// Project in object metres to avoid stretching sheet seams across an entire
// wall when the static pieces are batched. Normal / roughness stay in UV0.
export function metalSheets(builder){
 const o=builder.done()
 const {position:p,normal:n,uv}=o.geometry.attributes
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const top=Math.abs(n.getY(i))>.625
   uv.setXY(i,(Math.abs(n.getX(i))>.625?z:x)/5.2,(top?z:y)/4.1)
 }
 const m=reliefMaterial(o.material,'granite',.11)
 m.roughness=.56;m.metalness=.21
 return o
}
function cladding(){
 const size=256,pix=new Uint8Array(size*size*4),r=seedRandom(1406)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const ridge=x%16,edge=y%128
   const weather=(.5+.5*cos(x*.42+sin(x*.151)))*Math.exp(-edge*.045)
   const v=238-26*weather-(ridge<3?54:ridge<5?6:21)-7*r()-(edge<2?86:0)
   const i=4*(y*size+x)
   pix[i]=v;pix[i+1]=v;pix[i+2]=v;pix[i+3]=255
 }
 const tex=new T.DataTexture(pix,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.anisotropy=4
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
 return new T.MeshStandardMaterial({map:tex,vertexColors:true})
}
export function launchDistrict(root,base,m,tick){
 const g=group(root,0,base,0),r=seedRandom(94266)
 const shell=builder(g,cladding()),b=builder(g,m.steel),lamps=builder(g,m.light,false)
 const glazing=builder(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.18,metalness:.46}),false)
 for(const [i,[x,z,w,h,d]] of launchHalls.entries()){
   const low=h<10,front=z-.5*d,stroke=i<2?blue:i===2?danger:cobalt
   const bayWidth=(w-1.4)/(i===0?1:3),doorH=h*(i? .66:.79)
   shell.box(light,x,h/2,z,w,h,d)
   shell.box(ash,x,.64,z,w+.27,1.28,d+.21)
   b.box(dark,x,h+.05,z,w+.96,.27,d+.73)
   shell.box(steel,x,h+.34,z,w+.37,.45,d+.39)
   b.box(stroke,x,h*.82,z,w+.21,h*.18,d+.24)
   // High bay smoke vents, drain risers, lightning finials, insulated ducting.
   for(const side of sides){
     const bx=x+side*w*.5
     for(let j=0;j<=6;j++){
       const p=z+d*(j/6-.5)
       b.box(steel,bx,.5*h,p,.37,h,.22)
       b.box(dark,bx+side*.21,h*.47,p,.08,h*.91,.1)
       if(j===6)continue
       for(let k=0;k<(low?1:3);k++){
         const y=h*(.65-.19*k),height=Math.min(1.37,h*.12)
         glazing.box(r()>.5?glass:0x2b4756,bx+side*.14,y,p+d/12,.12,height,d*.145)
         b.box(ash,bx+side*.28,y-height*.51,p+d/12,.31,.12,d*.15)
         b.box(steel,bx+side*.24,y,p+d/12,.06,height,.081)
       }
     }
     const a=bx-side*1.61
     b.rod(steel,[a,h,z],[a,h+1.88,z],.041)
     lamps.gem(0xf23d1f,a,h+1.89,z,.091,.1,.091)
     for(let j=0;j<(low?1:3);j++){
       const u=x+side*w*.31,v=z+(j-1)*d*.24
       shell.box(ash,u,h+.81,v,2.23,1.15,2.7)
       b.box(light,u,h+1.45,v,2.4,.16,2.94)
       for(let k=0;k<4;k++)b.box(dark,u,h+.78+.135*k,v-1.37,1.91,.074,.1)
     }
     b.box(steel,x+side*w*.36,h+.9,z,1.51,.63,d*.78)
     b.box(ash,bx,.52*h,front-.18,.42,h*1.03,.62)
     b.box(stroke,bx,.52*h,front-.51,.24,h*.99,.18)
   }
   for(let j=0;j<(i===0?1:3);j++){
     const u=x+(i?j-1:0)*bayWidth,W=bayWidth*(i?.84:.77)
     b.box(dark,u,doorH*.52,front-.28,W+.5,doorH*1.04,.63)
     shell.box(i===0?steel:ash,u,doorH*.49,front-.64,W,doorH*.98,.15)
     for(let k=0;k<doorH-.3;k+=i?.63:1.1){
       b.box(i?0x414c52:ash,u,k+.34,front-.75,W,.087,.11)
     }
     for(const s of sides){
       b.box(steel,u+s*(W*.5+.15),doorH*.5,front-.82,.16,doorH,.14)
       b.box(orange,u+s*(W*.5+.15),.75,front-.87,.21,1.51,.17)
       b.box(ash,u+s*W*.225,doorH*.63,front-.82,W*.4,.72,.12)
       glazing.box(glass,u+s*W*.225,doorH*.63,front-.9,W*.38,.55,.09)
     }
     b.box(dark,u,doorH+.29,front-.64,W+.86,.19,1.59)
     lamps.box(white,u,doorH+.19,front-1.15,W*.57,.092,.15)
   }
 }
 metalSheets(shell);b.done();lamps.done();glazing.done()
 label(g,'奶蛙航空  ·  总装测试',-44.04,18.85,1,16.46,2.35,'#ffebcf','#24475b',Math.PI/2)
 label(g,'03   消防保障',-45,5.14,-26.21,8.7,.93,'#fff8e9','#af311c',Math.PI)
 label(g,'推进剂供应   04',52,6.55,-20.26,12,1.07,'#ffefe7','#28506a',Math.PI)
 const cars=[]
 for(let i=0;i<3;i++){
   const truck=service(g,i===2?'rescue':'fire',.87)
   truck.obj.position.set(-45+(i-1)*7.2,.06,-30.44)
   truck.obj.rotation.y=Math.PI*.5
   cars.push(truck)
 }
 tick.push((t,w,clock)=>cars.forEach((a,i)=>a.flash(clock+i*.64)))
}
export function launchRoads(root,base,m){
 const g=group(root,0,base,0),b=builder(g,m.plain,false),lit=builder(g,m.light,false)
 // Split heavy transport lane with recessed rails. Cross-road expansion
 // joints and recessed drainage grates on the surveyed concrete hardstand.
 for(const s of sides){
   const x=s*4.12
   b.box(dark,x,.029,-23.26,.55,.058,35)
   b.box(steel,x,.081,-23.27,.18,.062,35)
   for(let j=0;j<43;j++){
     const z=-40.46+.81*j
     b.box(ash,x,.094,z,.39,.075,.2)
   }
   b.box(orange,s*5.53,.044,-32,.12,.05,17)
   for(let j=0;j<7;j++)b.box(light,s*5.19,.064,-38.6+j*2.22,.82,.051,.23,0,-s*.73)
   for(let j=0;j<20;j++){
     const x=8.6+j*1.8
     b.box(ash,s*x,.019,-24.5,.67,.032,.74)
     for(let j=0;j<5;j++)b.box(dark,s*x,.041,-24.71+j*.11,.51,.025,.051)
   }
   for(let j=0;j<14;j++){
     const x=s*(11+j*3.67)
     b.box(light,x,.038,-34,.09,.03,6.3)
     b.box(orange,x+1.8,.053,-37,.99,.048,.11)
   }
   // Small service bunkers and handrails along the open approach.
   for(let j=0;j<12;j++){
     const x=s*(8+j*3.79),z=-39.4
     b.box(steel,x,.29,z,3.61,.58,.74)
     b.box(light,x,.71,z,3.61,.32,.41)
     b.box(dark,x,.89,z,3.6,.084,.42)
     for(let k=0;k<5;k++)b.box(orange,x-1.5+k*.73,.71,z-.226,.31,.33,.049,0,0,-.49)
     if(j%3===1)lit.gem(0xff8c21,x,1.064,z,.091,.15,.088)
   }
 }
 b.done();lit.done()
}
export function inlandWorks(root,base,m){
 const g=group(root,0,base,0),b=builder(g,m.plain,false),e=builder(g,m.light,false)
 // An access spur, turnout and protected control centre away from the pad.
 for(const z of [-59,64]){
   b.box(0x454646,0,-.32,z,274,.6,7.7)
   for(let i=-21;i<22;i++)b.box(light,i*6.25,.018,z,2.95,.027,.13)
   for(const s of sides)b.box(orange,0,.012,z+3.56*s,274,.038,.11)
 }
 for(const x of [-128,0,128])b.box(0x525351,x,-.38,2,10,.65,123)
 for(let j=0;j<9;j++){
   const x=-173+41*j,z=108+sin(j*6.7)*9
   const h=6+(j*13%5),colour=j%3===1?0x879397:0xb3a997
   b.box(colour,x,h*.5-3,z,32,h+6,15)
   for(const sign of sides){
     const p=x+sign*15.97
     b.box(blue,p,h*.65,z,.26,1.05,15.3)
     for(let k=-2;k<=2;k++){
       b.box(steel,p,h*.5,z+k*3.4,.46,h,.21)
       b.box(steel,x+sign*(3+k*1.23),h*.5,z-7.57,.16,h,.21)
     }
     b.box(dark,x+sign*10.5,h*.265,z-7.65,5.82,h*.53,.35)
     b.box(ash,x+sign*10.5,h*.255,z-7.89,4.98,h*.514,.17)
     for(let k=0;k<4;k++)b.box(steel,x+sign*10.5,1.2*k,z-8,5.2,.17,.11)
   }
   b.box(ash,x,h+1.16,z,15.67,1.66,5.2)
   for(let k=0;k<5;k++)b.box(dark,x+2.68*k-5.37,h+1.08,z-2.61,2.01,.52,.1)
   for(let i=0;i<6;i++)b.box(steel,x-14+5.4*i,h+1.02,z+6,.55,1.94,.8)
   b.box(ash,x,h,z,33,.6,15.83)
   b.box(blue,x,h*.65,z-7.51,32.2,1,.44)
   for(let i=-5;i<=5;i++)b.box(glass,x+2.79*i,h*.68,z-7.81,2.54,.73,.09)
   if(j%2)b.box(steel,x+8,h+.42,z,4,1.3,10.7)
 }
 for(let j=0;j<9;j++){
   const x=j*39-157,z=143+7*cos(j*2.9)
   for(const s of sides)b.rod(ash,[x+1.61*s,-3,z],[x+.41*s,18,z],.157,.093,5)
   for(let k=0;k<5;k++){
     const y=3.5*k,w=1.39-.201*k
     for(const s of sides)b.rod(ash,[x+w*s,y,z],[x-(w-.21)*s,y+3.51,z],.076,.076,4)
   }
   b.box(steel,x,16,z,5.92,.24,.26)
   if(j<8)for(const s of sides)for(let k=0;k<6;k++){
     const p=i=>[x+2.56*s+39*i/6,16-1.68*sin(Math.PI*i/6),z+i/6*(143+7*cos((j+1)*2.9)-z)]
     b.rod(dark,p(k),p(k+1),.063,.063,4)
   }
   e.gem(0xe54828,x,18,z,.1,.21,.12)
 }
 b.done();e.done()
}
