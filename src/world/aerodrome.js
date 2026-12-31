// Airside furniture shares the settlement batches for masonry, ground paint,
// runway and apron lighting. Coordinates use the same metre survey as roads.
import * as T from 'three'
import {taxiLinks as links,airPavement} from './geo.js'
const {sin,cos,PI,hypot,abs}=Math
const white=0xf4f5e9,silver=0x9aaeb8,blue=0x184462,iron=0x2c3945,ink=0x17252e
const brassPipe=0x8f6e43,glass=0x2b5166,gold=0xffbe2f,orange=0xf37d31,red=0xbb3537,paint=0xffce4a
export {links}
export const sheds=[-465,-361,882,998,1114]

// The signs are in a single atlas with gutters. The Node simulation has no
// DOM and still builds the same terrain, object placements and collisions.
function wayfinding(Stonework){
 const faces=new Stonework(),records=new Map()
 function text(word,fg,bg,x,y,z,width,height,heading=0){
   const key=[word,fg,bg].join('/')
   if(!records.has(key))records.set(key,{word,fg,bg,index:records.size})
   const {index}=records.get(key),a=cos(heading)*width/2,b=-sin(heading)*width/2
   const h=height/2
   faces.face(0xffffff,[x-a,y-h,z-b],[x+a,y-h,z+b],[x+a,y+h,z+b],[x-a,y+h,z-b])
   // 4 by 16 labels per page.
   const u=(index%4)*.25,v=1-Math.floor(index/4)/16
   faces.uv.splice(-8,8,u+.003,v-.06,u+.247,v-.06,u+.247,v-.002,u+.003,v-.002)
 }
 function finish(root){
   if(typeof document==='undefined')return
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=globalThis.matchMedia?.('(pointer: coarse)').matches?1024:2048
   const ctx=canvas.getContext('2d')
   if(!ctx)return
   ctx.scale(canvas.width/2048,canvas.height/2048)
   for(const {index,word,fg,bg} of records.values()){
     const x=(index%4)*512,y=Math.floor(index/4)*128
     ctx.fillStyle=bg;ctx.fillRect(x,y,512,128)
     ctx.textAlign='center';ctx.textBaseline='middle'
     ctx.font='900 92px Arial, sans-serif'
     ctx.fillStyle=fg;ctx.fillText(word,x+256,y+68,468)
   }
   const map=new T.CanvasTexture(canvas)
   map.name='Sea Breeze · airfield signs';map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.32,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
   faces.finish(root,mat,'Sea Breeze · wayfinding',false)
 }
 return {text,finish}
}

export function airside({root,Stonework,Shade,m,g,lines,l,block,range,mat,anim,paving}){
 const {text,finish}=wayfinding(Stonework)
 // Reuse the same sign atlas across both terminals.
 for(let i=-4;i<=4;i++){
   const x=120+73*i
   text('B 0'+(i+5),'#ffdb70','#103653',x-7.4,5,-1148.44,5.88,2.38,PI)
 }
 const ao=new Shade(),sun=new Shade()
 // Depth bias on the apron and its markings can hide contact shadows at
 // grazing angles. Keep the ambient layer just above both rendered surfaces.
 function patch(x,z,w,d,strength=.46){
   const y=airPavement(x,z)+.006
   ao.spot(x,z,w,d,y,strength)
 }
 function foot(x,z,w,d,reach){
   const y=airPavement(x,z)+.006
   for(const s of [-1,1]){
     const u=x+s*w/2,v=z+s*d/2
     ao.strip([x-w/2,y,v],[x-w/2-.76,y,v+3*s],[x+w/2+.76,y,v+3*s],[x+w/2,y,v],.77,0)
     ao.strip([u,y,z-d/2],[u+2*s,y,z-d/2-.36],[u+2*s,y,z+d/2+.36],[u,y,z+d/2],.72,0)
   }
   sun.cast(x,y,z-d/2,w,reach,.18*reach,.27,1.35)
 }
 for(const x of sheds)foot(x,-933,75,45,24.5)
 for(const x of [294,609])foot(x,-939,x===294?114:106,37,17)
 patch(386,-965,10.8,10.8,.6)
 sun.cast(386,.087,-965,8.5,27,5,.33,1.24)
 for(const x of [281,637]){
   const X=x+(x===281?-12.1:12.1)
   patch(X,-964.6,4.8,5.1,.62)
   patch((X+x)/2,-966.8,9,4.37)
   patch(x,-974.4,4.64,16.33,.68)
   patch(x,-975.8,16.57,5.1,.41)
   patch(x,-965.75,.8,1.24,.88)
   for(const s of [-1,1]){
     patch(x+s*2.55,-975.6,1.19,1.44,.91)
     patch(x+s*4.47,-974.8,2.13,4.2,.61)
   }
   sun.spot(x+.9,-978.3,3.8,15.7,.086,.41)
   sun.spot(x+1.1,-980.7,15,4.5,.086,.43)
 }
 for(const x of [-139,-109,-79])patch(x,-921,18.6,17.4,.8)
 sun.cast(-110,.087,-961,66,5.5,1,.38,.57)
 const detail=new Stonework(),edge=new Stonework(),beacons=new Stonework()
 // A continuous reflected skyline runs across the panes. Vary tint and
 // the horizon subtly between panes as in a metal-framed curtain wall.
 const glazing=new Stonework()
 function glassPanel(x,y,z,w,h,phase){
   const l=x-w/2,r=x+w/2,b=y-h/2
   const hue=.79+.161*sin(phase*3.1)
   const heights=[0,.14,.265,.37+.08*sin(phase*1.63),.51,.7,.94,1]
   const color=[0x385365,0x658699,0x486c7a,0x274454,0x82afc8,0x608ca3,0x426885,0x243844]
   for(let i=0;i<7;i++){
     const u=b+h*heights[i],v=b+h*heights[i+1],offset=glazing.c.length
     glazing.face(color[i],[r,u,z],[l,u,z],[l,v,z],[r,v,z],0,hue)
     const next=new T.Color(color[i+1]).multiplyScalar(hue)
     for(let k=6;k<12;k+=3)next.toArray(glazing.c,offset+k)
   }
 }

 const asphalt=paving?0x736f6f:0x505355,apron=paving?0xbab8ae:0x858680
 function line(color,x,z,X,Z,width=.31,y=.104){
   const k=width/(2*hypot(X-x,Z-z)),u=(Z-z)*k,v=(x-X)*k
   lines.face(color,[x-u,y,z-v],[X-u,y,Z-v],[X+u,y,Z+v],[x+u,y,z+v])
 }
 function curve(x,z,dx,dz,r,y){
   let X=x,Z=z+dz*r
   for(let k=1;k<=9;k++){
     const a=k*PI/18,u=x+dx*r*(1-cos(a)),v=z+dz*r*(1-sin(a))
     line(paint,X,Z,u,v,.35,y);X=u;Z=v
   }
 }
 // Taxiway A. Runway and terminal ends remain open. The connector paint
 // is set slightly above the older apron and the road running through it.
 const C=-1001
 // The shoulder is physically paved on either side. During a slow
 // runway backtrack the long wheelbase of a widebody sweeps past the
 // edge stripe even while both main axles stay inside it.
 for(const s of [-1,1])g.floor(paving?0xa09b92:0x636465,425,.059,-1040+s*27.5,2150,7)
 g.floor(asphalt,425,.072,C,2112,26)
 g.floor(paving?0x807d7d:0x57585b,425,.074,C,2112,19.5)
 lines.floor(paint,425,.103,C,2112,.34)
 for(const [x,w] of [[-405.5,229],[1001.5,373]]){
   g.floor(apron,x,.061,-950,w,84)
   // Surface expansion joints, service lanes and stand-off lines.
   for(let i=x-w/2+9;i<x+w/2;i+=9)lines.floor(0x696c6a,i,.068,-948,.052,80)
   for(let z=-913;z>=-985;z-=9)lines.floor(0x696c6a,x,.068,z,w,.043)
   for(let i=x-w/2+3;i<x+w/2-2;i+=7.1)lines.floor(white,i,.081,-960,3.9,.19)
   lines.floor(red,x,.079,-958,w,.24)
 }
 for(const x of sheds){
   line(paint,x,-956,x,C,.39,.086)
   for(const s of [-1,1]){
     curve(x,C,s,1,13,.088)
     line(white,x+s*21,-957,x+s*21,-981,.17,.083)
     line(white,x+s*21,-981,x+s*13,-985,.17,.083)
     line(paint,x,-971,x+s*3.3,-971,.27,.085)
   }
 }
 // Apron slab joints, red clearances, stop ticks and striped safety zones.
 for(let x=224;x<700;x+=10)lines.floor(0x6b706f,x,.069,-946,.051,84)
 for(let z=-910;z>=-980;z-=10)lines.floor(0x6b706f,460,.069,z,480,.058)
 for(const X of [281,637]){
   for(const s of [-1,1]){
     line(red,X+s*16.28,-958.6,X+s*16.28,-979,.23,.085)
     line(red,X+s*16.28,-979,X+s*10.9,-986,.23,.085)
     line(white,X+s*16.65,-958.6,X+s*16.65,-979,.13,.085)
     line(white,X+s*16.65,-979,X+s*11.21,-986,.13,.085)
     for(let i=0;i<11;i++)line(white,X+s*(18+i*.74),-979,X+s*(20+i*.74),-982,.19,.085)
   }
 }
 for(let i=0;i<links.length;i++){
   const x=links[i],id='A'+(i+1)
   g.floor(asphalt,x,.078,-1008.3,x>=855?30:22.8,17.4)
   // Radiused shoulders between the horizontal and vertical pavements.
   for(const s of [-1,1]){
     const a=x+11*s
     g.face(asphalt,[a,.079,-1016],[a+6*s,.079,-1016],[a+2*s,.079,-1013.7],[a,.079,-1010])
     curve(x,C,s,-1,x>=855?19.5:13,.116)
     // Entry to the runway bends away from the near hold bars.
     curve(x,-1040,s,1,x>=855?19.5:14,.115)
   }
   line(paint,x,C,x,-1039,.34,.116)
   for(const z of [-1011,-1011.57])lines.floor(paint,x,.096,z,20.7,.21)
   for(let q=0;q<10;q++)for(const z of [-1012.27,-1012.93])lines.floor(paint,x-9.42+q*2.08,.096,z,1.13,.21)
   for(const s of [-1,1]){
     const X=x+17.9*s,Z=-1014.76
     detail.box(iron,X,.522,Z,.18,.91,3.41)
     text(id+'  ↗','#10141b','#ffcc31',X-.103,.526,Z,3.24,.8,-PI/2)
     text(id+'  ↖','#10141b','#ffcc31',X+.103,.526,Z,3.24,.8,PI/2)
   }
 }
 // Alternate gaps along each taxilane at intersecting pavements.
 for(const s of [-1,1])for(let x=-628;x<1478;x+=10){
   if(s===-1&&links.some(u=>abs(u-x)<18))continue
   if(s===1&&((x>-523&&x<-289)||(x>216&&x<815)||(x>810&&x<1191)||abs(x+112)<13))continue
   for(let k=0;k<2;k++)lines.floor(paint,x,.088,C+s*(12.01-.42*k),10,.16)
   if((x+628)%20===0){
     const v=C+s*12.67
     detail.column(iron,x,.075,v,.067,.195,.143,8)
     detail.column(gold,x,.141,v,.112,.064,.042,7)
     edge.column(0x438fff,x,.251,v,.117,.087,.063,8)
   }
 }
 for(let i=0;i<106;i++)edge.floor(0x37e3bc,-625+20*i,.113,C,.39,.36)
 for(const dir of [-1,1]){
   const start=dir>0?-650:1500
   // Short crossbars of approach lights at the two ends of the coastal shelf.
   for(let i=1;i<=6;i++){
     const x=start-7*i*dir,w=i===4?7:1
     for(let k=-w;k<=w;k++){
       const z=-1040+k*1.88
       detail.box(iron,x,.102,z,.31,.186,.48)
       beacons.box(0xfff4d9,x,.221,z,.37,.17,.51)
     }
   }
   // Approach slope lights, offset from the usable runway.
   for(let k=0;k<4;k++){
     const x=start+dir*217,z=-1074-3.4*k
     detail.box(white,x,.51,z,1.23,.88,1.46)
     beacons.box(k<2?0xff3b28:0xffefce,x-dir*.634,.698,z,.072,.39,1.19)
   }
 }
 // Distance remaining in hundreds of metres.
 for(let n=0;n<14;n++){
   const x=-596+n*150,z=-1070
   detail.box(ink,x,.662,z,.24,1.25,1.43)
   for(const s of [-1,1])text(String(Math.round((s===1?650+x:1500-x)/100)),'#fdfced','#20272c',x+s*.126,.687,z,1.32,1.13,s*PI/2)
 }
 const cool=new T.MeshStandardMaterial({vertexColors:true,emissive:0x3070f2,roughness:.22})
 const hot=new T.MeshStandardMaterial({vertexColors:true,emissive:0xffffff,roughness:.31})
 range(edge.finish(root,cool,'Taxiway A · inset lights',false),2050)
 range(beacons.finish(root,hot,'09 / 27 · approach',false),2900)
 anim.push((t,w,wet,night=0)=>{
   cool.emissiveIntensity=.58+1.61*night
   hot.emissiveIntensity=.36+1.3*night
 })
 // Barrel-vault hangars with translucent ridge lights, corrugated doors,
 // a high clerestory and a dedicated service lane on each side.
 for(let j=0;j<sheds.length;j++){
   const x=sheds[j]
   const pt=(k,z)=>[x+38.9*cos(k*PI/16),15.84+6.95*sin(k*PI/16),z]
   for(let i=0;i<16;i++){
     const a=pt(i,-956.8),b=pt(i+1,-956.8),c=pt(i+1,-909.1),d=pt(i,-909.1)
     const shade=i===7||i===8?0x4c7081:i%3?0xb5c5ce:0x97acb6
     m.face(shade,a,b,c,d)
     m.face(0x9aadb6,a,[x,15.8,-956.8],b)
     m.face(0xa7b4b9,c,[x,15.8,-909.1],d)
     detail.rod(iron,a,b,.129,.129,4,false)
   }
   for(let k=-8;k<=8;k++){
     const X=x+k*3.83
     detail.face(k%2?0x637e8c:0x6e8590,[X+1.89,.19,-955.917],[X-1.89,.19,-955.917],
       [X-1.89,14.19,-955.917],[X+1.89,14.19,-955.917],6)
     glassPanel(X,10.9,-956.236,3.69,1.61,k+j)
   }
   for(let i=-15;i<=15;i++){
     const X=x+i*2.02
     detail.box(i%5?0x5c727d:silver,X,7.5,-956.07,i%5?.061:.18,13.74,.21)
     if(i%5!==0)detail.box(silver,X,10.89,-956.27,.069,1.71,.058)
   }
   // Door leaf tracks, folding seams, built-in access and warning strips.
   for(let k=0;k<4;k++)detail.box(0x3b4f59,x,1.62+2.15*k,-956.084,65.7,.063,.114)
   for(const s of [-1,1]){
     const X=x+s*30.2
     detail.box(0xa8bbc1,X,1.64,-956.19,1.97,3.19,.39)
     detail.box(0x516771,X,1.56,-956.41,1.58,2.98,.069)
     detail.box(glass,X,2.18,-956.48,1.26,.97,.072)
     detail.box(white,X,3.33,-956.41,2.42,.11,.52)
     for(let i=0;i<4;i++)detail.box(ink,x+s*34.9,1.38+i*.57,-956.586,.974,.27,.041)
     detail.box(iron,x+s*34.2,.36,-957.61,1.67,.61,1.01)
     detail.box(gold,x+s*34.2,.69,-957.62,1.68,.13,1.05)
   }
   for(let k=-2;k<=2;k++){
     detail.box(iron,x+k*13,13.64,-956.52,3.48,.54,.72)
     l.box(0xffefa3,x+k*13,13.58,-956.92,3.35,.36,.22)
   }
   m.box(0x4f7184,x,15.37,-956.31,68,1.02,.37)
   m.box(blue,x,18.04,-957.01,33.2,3.97,.39)
   text('HANGAR   0'+(j+1),'#fffdf1','#163853',x,18.02,-957.32,32.7,3.78,PI)
   for(const s of [-1,1]){
     m.box(orange,x+s*34.9,7.62,-955.86,.97,14.86,1.42)
     l.box(0xffcf86,x+s*33.52,14.43,-956.88,1.14,.27,.41)
     m.box(0x426071,x+s*37.54,11,-933,.23,3.6,43.1)
     for(let k=0;k<9;k++)detail.box(silver,x+s*37.71,8,-953+k*5,.53,15.86,.38)
   }
 }
 // Two enclosed boarding bridges connect the parked commuter aircraft.
 for(const x of [281,637]){
   const s=x===281?-1:1,X=x+s*12.1
   detail.column(blue,X,.074,-964.6,6.19,2.46,2.46,14)
   detail.box(0xd6dbd6,X,4.56,-961,4.5,3.69,7.04)
   detail.box(silver,x+s*7.7,4.46,-966.4,11.45,3.62,3.7)
   detail.box(glass,x+s*7.7,4.87,-968.31,11.21,1.35,.13)
   for(let k=0;k<7;k++)detail.box(white,x+s*(2.2+k*1.83),4.88,-968.41,.13,1.43,.13)
   detail.box(ink,x+s*1.88,4.17,-966.39,1.5,3.37,3.33)
   // Chocks under the main gear and two safety cones at each wing tip.
   for(const flank of [-1,1]){
     for(const ds of [-1,1]){
       detail.box(gold,x+flank*2.55,.163,-975.6+ds*.515,.58,.19,.223)
       const X=x+flank*15.46,Z=-977+ds*2.96
       detail.box(ink,X,.11,Z,.56,.083,.56)
       detail.column(orange,X,.13,Z,.72,.208,.037,7)
       detail.column(white,X,.443,Z,.15,.139,.101,7)
       patch(X,Z,.83,.71,.49)
     }
   }
   detail.box(blue,X,6.56,-966.6,5.46,1.93,.18)
   text(x===281?'A 02':'A 10','#ffdf74','#133853',X,6.56,-966.71,5.42,1.86,PI)
   detail.box(iron,x+s*4.71,1.52,-966.62,.53,2.83,.58)
   block(X,3.13,-961.97,4.9,6.29,8.31)
   block(x+s*7.3,4.49,-966.4,12.2,3.83,3.92)
 }
 // Tower guardrails and the rotating radar's foundation.
 for(let k=0;k<16;k++){
   const pt=(i,r,y)=>[386+r*cos(i*PI/8),y,-965+r*sin(i*PI/8)]
   detail.rod(silver,pt(k,8.2,35.17),pt(k,8.2,36.32),.072,.072,4,false)
   detail.rod(silver,pt(k,8.2,36.31),pt(k+1,8.2,36.31),.067,.067,4,false)
   if(k%4===0)l.box(0xff4e31,...pt(k,8.2,36.54),.39,.48,.39)
 }
 m.column(iron,386,35.2,-965,4,2.48,1.06,12)
 m.column(white,386,39.2,-965,1.84,1.19,.68,10)
 // Jet fuel depot, including a bund, fill lines and a dedicated truck gate.
 g.floor(apron,-114,.066,-938,116,96)
 g.floor(asphalt,-112,.064,-987,21,3)
 for(let i=-162;i<=-62;i+=10)lines.floor(0x686865,i,.073,-961,.056,46)
 for(let j=-980;j<=-950;j+=10)lines.floor(0x686865,-114,.073,j,115,.056)
 for(let i=-166;i<=-59;i+=6.5)lines.floor(white,i,.081,-977,3.5,.24)
 for(let j=-154;j<=-65;j+=15){
   lines.floor(paint,j,.087,-960,.21,19)
   lines.floor(paint,j+3.1,.087,-969.5,6.39,.21)
 }
 for(const x of [-164,-65]){
   lines.floor(red,x,.088,-932,.34,67)
   lines.floor(white,x-.46,.088,-932,.19,67)
 }
 const depot=-109
 for(let i=0;i<3;i++){
   const x=depot+(i-1)*30,z=-921
   m.column(0xd1dad7,x,.066,z,12,11.3,11.3,22)
   m.column(red,x,9.25,z,1.4,11.36,11.36,22)
   m.column(silver,x,12,z,2.31,11.53,3.1,22)
   m.column(white,x,14.2,z,.41,3.24,3.24,10)
   for(let k=0;k<12;k++){
     const a=k*PI/6,b=(k+1)*PI/6
     detail.rod(iron,[x+11.53*sin(a),12,z+11.53*cos(a)],[x+11.53*sin(b),12,z+11.53*cos(b)],.067,.067,5,false)
   }
   detail.rod(brassPipe,[x,1.27,z-10],[x,1.27,-946],.42,.42,7)
   detail.box(blue,x,6.59,z-11.4,11.3,2.73,.29)
   text('JET A-1','#fafcfb','#14394e',x,6.59,z-11.57,11.18,2.52,PI)
   block(x,6.88,z,20.6,13.76,20.6)
 }
 for(const s of [-1,1]){
   const x=depot+44*s
   m.box(0x979f9e,x,.628,-924,.59,1.24,52)
   block(x,.628,-924,.59,1.24,52)
 }
 for(const z of [-950,-898]){
   m.box(0x979f9e,depot,.628,z,88,1.24,.59)
   block(depot,.628,z,88,1.24,.59)
 }
 detail.rod(brassPipe,[depot-31,1.27,-946],[depot+31,1.27,-946],.43,.43,8)
 m.box(0x899aa1,-110,4.58,-957,66,.41,9.15)
 block(-110,4.58,-957,66,.41,9.15)
 for(let i=-2;i<=2;i++){
   const x=-110+15*i
   detail.box(iron,x,2.31,-957,.59,4.62,.62)
   detail.box(orange,x,1.17,-957,1.46,2.19,1.31)
   block(x,2.31,-957,1.46,4.62,1.32)
 }
 // Ground service fleet. All wheels sit on the apron; truck boxes cover
 // the actual parking bays and leave the painted aircraft routes usable.
 function vehicle(x,z,type){
   const tank=type===0,luggage=type===1,body=tank?white:luggage?gold:orange
   const length=tank?9.9:luggage?3.46:4.5,w=tank?2.75:2.02
   const cab=x-length*.5+(tank?1.19:.75)
   patch(x,z,length*.82,w*.94,.75)
   sun.spot(x+.42,z-1.8,length*.79,2.7,airPavement(x,z)+.005,.51)
   detail.box(iron,x,.733,z,length,.54,w)
   detail.box(body,x,1.21,z,length,.54,w-.12)
   detail.box(body,cab,1.71,z,tank?2.4:1.57,1.21,w)
   detail.box(glass,cab,2.23,z,tank?2.44:1.61,.89,w+.06)
   const front=x-length*.5
   detail.box(iron,front-.073,1.31,z,.092,.48,w*.53)
   detail.box(silver,front-.139,1.29,z,.051,.061,w*.54)
   detail.box(ink,front-.076,2.22,z,.047,.88,.038)
   detail.box(body,cab,2.76,z,tank?2.58:1.66,.21,w+.19)
   detail.box(orange,cab,2.95,z,.34,.25,.33)
   for(const s of [-1,1]){
     detail.box(white,front-.064,1.11,z+s*w*.38,.186,.25,.27)
     detail.box(iron,front+.021,2.21,z+s*w*.5,.114,.96,.11)
     detail.box(iron,cab+(tank?1.17:.765),2.23,z+s*w*.5,.087,.95,.11)
     detail.box(silver,cab+.39,1.59,z+s*(.5*w+.02),.27,.057,.044)
     detail.box(red,x+length*.5-.05,.84,z+s*w*.37,.17,.19,.26)
     detail.box(ink,front+.19,2.19,z+s*(w*.5+.14),.16,.34,.13)
     for(const k of (tank?[-3.43,1.94,3.51]:[-length*.32,length*.32])){
       const p=[x+k,.512,z+s*(w*.5-.12)],q=[x+k,.512,z+s*(w*.5+.13)]
       patch(q[0],q[2],.79,.55,.91)
       detail.rod(ink,p,q,.457,.457,10)
       detail.rod(silver,q,[q[0],q[1],q[2]+s*.044],.25,.25,7)
     }
   }
   if(tank){
     detail.rod(white,[x-2.25,2.31,z],[x+4.95,2.31,z],1.22,1.22,12)
     for(const s of [-1,1])detail.box(red,x+1.26,2.31,z+s*1.21,7.16,.38,.056)
     detail.box(silver,x+2,3.58,z,4.18,.14,.61)
   }else if(luggage){
     for(let i=1;i<=3;i++){
       const a=x+i*3.5
       detail.box(iron,a-.52,.51,z,3.56,.17,.55)
       detail.box(gold,a,.759,z,2.75,.19,1.87)
       detail.box(0x697e87,a,1.36,z,2.54,1.03,1.72)
       detail.box(white,a,1.97,z,2.8,.15,1.97)
       patch(a,z,2.32,1.54,.76)
       for(const s of [-1,1]){
         const v=z+s*.84
         detail.rod(ink,[a,.412,v-.18],[a,.412,v+.18],.35,.35,10)
         detail.rod(silver,[a,.412,v-.196],[a,.412,v+.196],.17,.17,8)
         patch(a,v,.73,.52,.8)
         for(let k=-1;k<2;k++)detail.box(iron,a+k*1.15,1.35,z+s*.89,.069,1.09,.055)
         detail.box(white,a,1.71,z+s*.89,2.2,.071,.038)
       }
     }
     block(x+6.88,1.12,z,10.5,2.12,1.95)
   }else detail.box(silver,x+.76,1.59,z,2.69,.33,1.72)
   block(x,1.61,z,length,tank?3.68:3.04,w+.2)
 }
 for(const [x,z] of [[-129,-961],[-416,-970],[825,-929],[576,-964]])vehicle(x,z,0)
 for(const [x,z] of [[235,-964],[585,-976],[661,-973],[-500,-969]])vehicle(x,z,1)
 for(const [x,z] of [[353,-962],[611,-966],[-320,-970],[1051,-938]])vehicle(x,z,2)
 const panes=new T.MeshStandardMaterial({vertexColors:true,roughness:.18,metalness:.16,emissive:0x223346})
 glazing.finish(root,panes,'Sea Breeze · reflected skyline',false)
 const contact=ao.finish(root,'Apron · tyre and sill occlusion'),projected=sun.finish(root,'Apron · sunlight')
 for(const shade of [contact,projected]){
   shade.polygonOffsetFactor=-1.57;shade.polygonOffsetUnits=-3
 }
 anim.push((t,w,wet,night=0,cloud=0)=>{
   panes.emissiveIntensity=.84+.41*night
   contact.opacity=.88-.18*night-.043*cloud
   projected.opacity=.81*(1-.94*night)*(1-.83*cloud)
 })
 range(detail.finish(root,mat,'Ground services · apron details'),730)
 finish(root)
}
