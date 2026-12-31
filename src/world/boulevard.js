// Coastal Art Deco district. All signs, palms and façades are made locally,
// with a shared lightbox atlas and two batches for the neon and its spill.
import * as T from 'three'
import {heightAt,roadDistance} from './geo.js'
import {seedRandom} from '../model.js'
import {capture,connectPart} from './buildingParts.js'
import {shopfronts} from './shopfronts.js'
const {sin,cos,PI,sqrt,abs,min,max}=Math,tau=2*PI
const orange=0xff6444,white=0xfff4dd,coral=0xf76576,pink=0xff5593,rose=0xffafad,
 mint=0x58d8c6,aqua=0x49f3ed,cobalt=0x254668,lagoon=0x208489,glass=0x285272,
 plum=0x442653,ink=0x19223c,oak=0xa67354,amber=0xffbe64

function lightboxes(Stonework){
 const faces=new Stonework()
 // Faces may look along +Z, -X or +X. The same atlas works on each side.
 function sign(id,x,y,z,w,h,angle=0){
   const a=w*.5*cos(angle),b=-w*.5*sin(angle),c=h*.5
   faces.face(0xffffff,[x-a,y-c,z-b],[x+a,y-c,z+b],[x+a,y+c,z+b],[x-a,y+c,z-b])
   const u=id%2*.5,v=1-Math.floor(id/2)*.25
   faces.uv.splice(-8,8,u+.004,v-.245,u+.496,v-.245,u+.496,v-.005,u+.004,v-.005)
 }
 function finish(root,anim,range){
   if(typeof document==='undefined')return
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=1024
   const g=canvas.getContext('2d')
   if(!g)return
   const colors=['#ff5289','#58f5e7','#ffdb8d','#ff746f']
   const words=['MOTEL','Laguna','TIDE BAR','RESCUE','SURF','BAY  09','Mar Azul','CASA']
   const sub=['VACANCY','OCEAN CLUB','PALM BEACH','BEACH PATROL','BOARDS','MARINA','HOTEL','CAFÉ']
   function bar(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
   for(let i=0;i<8;i++){
     g.save();g.translate(i%2*512,Math.floor(i/2)*256)
     const fill=g.createLinearGradient(0,0,430,256)
     fill.addColorStop(0,i===3?'#ed485e':'#152348')
     fill.addColorStop(1,i===3?'#c92f56':'#4c2049')
     bar(0,0,512,256,fill)
     const c=colors[i%4],d=colors[(i+1)%4]
     g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineCap='round'
     if(i===0){
       // Vertical, double-tube motel marquee.
       g.translate(256,128);g.scale(6.61,1)
       g.shadowBlur=12;g.shadowColor=c;g.strokeStyle=c;g.lineWidth=1.33;g.strokeRect(-34,-119,68,238)
       g.font='900 47px Arial';g.fillStyle='#ff9bc7'
       for(let k=0;k<5;k++)g.fillText(words[i][k],0,-88+k*45,49)
     }else if(i===3){
       bar(38,109,121,34,'white');bar(81,66,35,120,'white')
       g.fillStyle='white';g.font='bold 82px Arial';g.fillText(words[i],330,99,287)
       g.font='bold 44px Arial';g.fillText(sub[i],330,172,283)
     }else{
       g.shadowColor=d;g.shadowBlur=11;g.strokeStyle=d;g.lineWidth=3
       g.beginPath();g.roundRect(17,17,478,222,21);g.stroke()
       g.font='bold 35px Arial';g.fillStyle=d;g.fillText(sub[i],256,191,272)
       for(const x of [41,397])for(let k=0;k<2;k++)bar(x,183+k*11,74,3,d)
       g.shadowColor=c;g.shadowBlur=19;g.lineWidth=4;g.strokeStyle=c;g.fillStyle='#ffe9de'
       g.font=i===1||i===6?'italic bold 125px Georgia':'900 102px Arial'
       g.strokeText(words[i],256,103,421);g.fillText(words[i],256,103,421)
     }
     g.restore()
   }
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const panel=new T.MeshBasicMaterial({map,toneMapped:false})
   range(faces.finish(root,panel,'Ocean Drive · neon lettering',false),870)
   anim.push((t,w,wet,night)=>panel.color.setScalar(.93+.35*night))
 }
 return {sign,finish,faces}
}

// Share the wind-bent trunk and leaf meshes with the island grove. Only
// the street placement and the two instance streams belong to this district.
export function avenuePalms(root,anim,fallback){
 const sources=[0,1].map(id=>root.parent.getObjectByName('Island flora / 0 / '+id))
 if(sources.some(o=>!o))return fallback
 const plants=[],pose=new T.Object3D()
 const batches=sources.map((src,id)=>{
   const mesh=new T.InstancedMesh(src.geometry,src.material,104)
   mesh.name='Boulevard palms / '+id
   mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=id===0;mesh.receiveShadow=id===0
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   root.add(mesh)
   return mesh
 })
 let px=Infinity,pz=Infinity,py=Infinity
 anim.push((t,w,wet,night,cloud,dusk,x,y,z)=>{
   if((x-px)**2+(y-py)**2+(z-pz)**2<16)return
   px=x;py=y;pz=z
   for(const mesh of batches)mesh.count=0
   for(const p of plants){
     const d=(x-p.x)**2+(z-p.z)**2+y*y
     if(d>760**2)continue
     const mesh=batches[d<72**2?0:1]
     mesh.setMatrixAt(mesh.count++,p.matrix)
   }
   for(const mesh of batches){
     mesh.instanceMatrix.needsUpdate=true;mesh.visible=!!mesh.count
   }
 })
 return (m,x,y,z,h,side)=>{
   pose.position.set(x,y,z);pose.rotation.y=(side<0?PI:0)+sin(x)*.4
   pose.scale.setScalar(h/7.05);pose.updateMatrix()
   plants.push({x,z,matrix:pose.matrix.clone()})
 }
}

export function boulevard({root,Stonework,mat,anim,range,block,ao,fronts,plant}){
 const m=new Stonework(),f=new Stonework(),led=new Stonework(),wash=new Stonework()
 const rng=seedRandom(79115),{sign,finish,faces}=lightboxes(Stonework)
 const tube=(color,x,y,z,w,h,d)=>led.box(color,x,y,z,w,h,d)
 function pool(x,z,y,w,d,color,strength){
   // Soft elliptical pools are projected onto concrete or the walkway.
   const ray=(k,t)=>[x+cos(k*PI/6)*w*t,y,z+sin(k*PI/6)*d*t]
   for(let i=0;i<12;i++){
     wash.face(color,[x,y,z],ray(i+1,1),ray(i,1),null,0,strength)
     wash.c.fill(0,wash.c.length-6)
   }
 }
 function wire(x,y,z,X,Y,Z,n,sag){
    const p=k=>[x+(X-x)*k/n,y+(Y-y)*k/n-sag*sin(PI*k/n),z+(Z-z)*k/n]
    for(let k=0;k<n;k++){
      f.rod(ink,p(k),p(k+1),.018,.018,4,false)
      const [u,v,w]=p(k+.5)
      led.oval([amber,0xff7089,0xffda95,aqua][k%4],u,v-.081,w,.063,.104,.063,5,3)
    }
 }
 shopfronts({root,Stonework,mat,anim,range,fronts,pool})
 // The first row keeps the original balconies and shops. Stepped parapets
 // and inset, illuminated fluting follow the actual width of each building.
 for(let j=0;j<fronts.length;j++){
   const collect=capture(m,f,led,wash,faces)
   const {x,z,w,h}=fronts[j],color=j%3===0?pink:aqua
   if(j%3!==0){
     const X=x-w*.42
     m.box(j%3===2?lagoon:coral,X,h-.29,z+.218,.83,3.47,.45)
     for(let k=-1;k<=1;k++)tube(color,X+k*.217,h-.13,z+.463,.053,3.22-abs(k)*.8,.045)
     tube(color,x,h-.42,z+.25,w-.19,.077,.069)
     m.box(white,x,h-.55,z+.22,w+.17,.15,.31)
     if(j%5===2){
       m.box(ink,x,h+.51,z+.237,5.58,1.89,.41)
       sign(j%2?6:1,x,h+.51,z+.458,5.41,1.79)
     }
   }
   if(abs(x+614)<2||abs(x+496)<4||abs(x+339)<6||abs(x+194)<6){
     const X=x-w*.32,Z=z+4.32
     const y=min(9.35,h-.09)
     for(const b of [-1,1])m.box(ink,X,y+2*b,z+1.9,.113,.138,4.07)
     m.box(plum,X,y,Z,.43,6.05,1.66)
     for(const s of [-1,1]){
       tube(aqua,X,y,Z+s*.84,.47,5.98,.067)
       sign(0,X+s*.231,y,Z,1.63,5.96,s*PI*.5)
     }
     for(let k=0;k<3;k++)tube(k===1?pink:amber,X,y-3.11-k*.16,Z,.53,.079,2.16-.34*k)
     pool(X,-9.7,.159,3.4,2.1,pink,.25)
   }
   if(j%4===0)tube(color,x,3.367,z+.259,w-.34,.041,.07)
   collect(fronts[j])
 }
 function palm(x,z,h,lean){
   plant(m,x,0,z,h,lean)
   const a=(lean<0?PI:0)+sin(x)*.4
   function p(t){
     const u=(.43+t*7.05)/7.48,offset=.55*u*u*h/7.05
     return [x+offset*cos(a),t*h,z-offset*sin(a)]
   }
   for(let k=0;k<5;k++){
     const radius=.194*h/7.05+.016
     led.rod(k%3?aqua:pink,p(.17+k*.032),p(.174+k*.032),radius,radius,8,false)
   }
   block(x,h*.38,z,.44,h*.79,.44)
 }
  // Raised rescue cabins; the seaward side faces the swimming area. The
 // flagstaff, lane side ladder and rescue board can be seen from the road.
 function patrol(x,z){
   const collect=capture(m,f,led,wash,faces)
   const deck=1.86
   for(const s of [-1,1])for(const q of [-1,1]){
     m.box(oak,x+2.03*s,.63,z+1.59*q,.22,2.86,.22)
     m.rod(white,[x+2*s,.04,z+1.59*q],[x-2*s,deck,z+1.59*q],.074,.074,5)
   }
   m.box(lagoon,x,deck,z,5.83,.31,4.92)
   m.box(white,x,deck+.178,z,5.95,.12,5.07)
   m.box(coral,x,2.63,z,4.66,1.18,3.66)
   m.box(glass,x,3.88,z,4.47,1.48,3.52)
   for(let k=0;k<3;k++){
     const b=3.29+k*.424
     const c=[0x5597ad,0x386489,0x2d4a6b][k]
     f.box(c,x,b+.211,z,4.491,.421,3.543)
   }
   for(const s of [-1,1]){
     f.box(white,x+s*2.269,3.73,z,.091,.913,.063)
     f.box(white,x,3.69,z+s*1.784,.072,.866,.04)
     for(let k=0;k<3;k++)f.box(white,x,4.42-k*.069,z+s*1.813,4.69,.028,.152)
   }
   m.box(white,x,4.115,z,4.69,.076,3.71)
   for(const s of [-1,1]){
     m.box(white,x,3.21,z+s*1.83,4.8,.15,.17)
     m.box(white,x+2.31*s,3.21,z,.17,.15,3.76)
     for(let k=-1;k<=1;k++){
       m.box(white,x+2.25*s,3.91,z+1.77*k,.132,1.47,.13)
       m.box(white,x+k*2.25,3.91,z+s*1.763,.141,1.47,.13)
     }
     sign(3,x+s*2.352,2.664,z,2.65,.914,s*PI*.5)
     for(let k=0;k<4;k++)f.box(rose,x,2.17+k*.245,z+s*1.84,4.6,.026,.025)
   }
   m.box(coral,x,4.72,z,5.99,.28,4.98)
   m.box(mint,x,4.94,z,6.24,.24,5.18)
   tube(0xff9aba,x,4.803,z,6.15,.089,5.06)
   tube(aqua,x,1.982,z,5.91,.061,4.961)
   pool(x,z-2.19,.075,4.76,2.69,pink,.25)
   m.column(white,x+1.31,5.05,z+.77,2.64,.053,.042,7)
   for(let k=0;k<4;k++){
     const X=x+1.31+k*.46,Y=7.61-.081*sin(k*1.6),Z=z+.77+.192*sin(k*2)
     const H=7.61-.081*sin((k+1)*1.6),D=z+.77+.192*sin((k+1)*2)
     m.face(k%2?amber:coral,[X,Y,Z],[X+.46,H,D],[X+.46,H-.91,D],[X,Y-.91,Z])
   }
   // Open steel guardrail and stair handrail.
   for(const s of [-1,1]){
     const Z=z+s*2.41
     f.rod(white,[x-2.86,2.81,Z],[x-.12,2.81,Z],.035,.035,6)
     for(let j=0;j<3;j++)f.box(white,x-2.86+j*1.37,2.42,Z,.044,.82,.046)
     const U=x+.72+.75*s
     f.rod(white,[U,1.1,z-4.69],[U,2.9,z-2.27],.042,.042,6)
     for(let j=0;j<3;j++)f.box(white,U,.739+j*.817,z-4.53+j*1.11,.057,.83,.057)
   }
   for(let i=0;i<7;i++)f.box(white,x+.72,.234+i*.271,z-4.58+i*.37,1.54,.15,.41)
   for(const s of [-1,1])m.rod(mint,[x+.72+.76*s,.39,z-4.68],[x+.72+.76*s,2.05,z-2.31],.098,.098,6)
   for(let i=0;i<16;i++){
     const p=k=>[x-1.04+.413*cos(k*PI/8),2.61+.413*sin(k*PI/8),z-1.98]
     f.rod(i%4?orange: white,p(i),p(i+1),.079,.079,5,false)
   }
   for(const s of [-1,1]){
     m.oval(s>0?amber:mint,x-2.17+s*.37,1.31,z-2.663,.321,1.344,.111,8,7)
     f.box(white,x-2.17+s*.37,1.36,z-2.765,.049,2.26,.027)
   }
   const station=block(x,2.47,z,5.91,5.02,5.08)
   collect(station)
   connectPart(block(x+.72,.82,z-3.51,1.56,1.71,2.23),station)
   ao.spot(x,z,4.7,3.97,.056,.8)
 }
 function cantina(x,z,port){
   const collect=capture(m,f,led,wash,faces)
   const floor=.92
   m.box(0xa97251,x,floor-.25,z,13.73,.48,6.84,7)
   for(const s of [-1,1])for(const q of [-1,1]){
     m.box(oak,x+s*5.84,1.66,z+q*2.68,.31,6.31,.31)
     m.box(white,x+s*5.84,2.49,z+q*2.68,.4,3.26,.4)
   }
   m.box(port?lagoon:coral,x,4.45,z,13.42,.33,6.87)
   m.box(white,x,4.69,z,13.63,.168,7.03)
   m.box(ink,x,2.49,z+2.74,9.72,3.5,.39)
   m.box(port?coral:mint,x,1.48,z-.07,9.86,1.14,.81,7)
   m.box(white,x,2.11,z-.07,10.26,.13,1.04)
   tube(aqua,x,1.993,z-.544,9.87,.061,.073)
   tube(pink,x,4.47,z-3.474,13.5,.125,.129)
   m.box(ink,x,4.86,z-3.65,6.36,2.25,.21)
   sign(port?5:2,x,4.86,z-3.77,6.14,2.11,PI)
   for(const s of [-1,1]){
     tube(pink,x+s*6.719,4.48,z,.06,.127,6.92)
     m.box(ink,x+s*6.799,4.67,z, .18,1.97,4.56)
     sign(port?5:2,x+s*6.91,4.674,z,4.43,1.89,s*PI*.5)
   }
   for(let j=0;j<3;j++){
     f.box(oak,x,2.11+j*.57,z+2.37,9.09,.077,.41)
     for(let k=0;k<22;k++){
       const X=x-4.2+k*.4,Y=2.16+j*.57
       const c=[0x8bd5a3,0x219080,0xffab65,0xee6751,0x7aa8d6][(j+k)%5]
       f.column(c,X,Y,z+2.33,.22,.073,.073,5)
       f.box(c,X,Y+.262,z+2.33,.054,.134,.054)
     }
     tube(j%2?pink:aqua,x,2.16+j*.57,z+2.54,9.12,.051,.064)
   }
   for(let k=-3;k<=3;k++){
     const X=x+k*1.39
     f.column(cobalt,X,floor,z-1.43,.72,.107,.069,6)
     f.column(k%2?rose:aqua,X,1.68,z-1.43,.16,.384,.38,10)
   }
   for(let i=0;i<4;i++)f.box(mint,x,.16+i*.21,z-4.65+i*.36,5.11,.21,.37)
   wire(x-5.78,4.24,z-2.7,x+5.78,4.24,z-2.7,19,.61)
   collect(block(x,2.16,z,13.64,4.67,6.83))
   pool(x,z-3.81,.082,6.4,1.77,aqua,.17)
 }
 patrol(-626.85,15.46)
 patrol(-368.6,15.06)
 cantina(-558.59,15.67,false)
 cantina(-193,18.61,true)
 for(const [x,z,h,a] of [[-619,15.94,7.78,1.19],[-605.5,15.1,6.29,-1.84],[-549.42,14.2,8.74,-1.1],[-567.4,13.5,7.81,1.5],
    [-374.5,10.61,7.3,-1.04],[-202,16.6,8.75,.93],[-184.2,16.7,7.39,-1.19],[-129,18.34,9,1.6]])palm(x,z,h,a)
 wire(-567.4,5.11,13.51,-549.42,5.41,14.25,20,.71)
 wire(-202,5.76,16.7,-184.2,5.61,16.7,20,.82)
 for(const x of [-232,-145,-98]){
   const z=13.77
   m.box(lagoon,x,1.31,z,.28,2.4,.29)
   m.box(plum,x,2.16,z,3.96,1.59,.19)
   sign(x===-145?5:4,x,2.16,z-.114,3.79,1.42,PI)
   tube(pink,x,3.02,z,4.11,.094,.27)
   pool(x,12.71,.149,2.19,1.93,pink,.18)
 }
 // The old promenade railing forms a low-profile light trough. Keep
 // the entrance, steps, traffic lane and the horizon unobstructed.
 for(let i=-732;i<-252;i+=12){
   const tone=(i/12)%2===0?pink:aqua
   for(let j=0;j<3;j++){
     const x=i+j*4+2
     tube(tone,x,.305,6.721,3.45,.037,.049)
     pool(x,6.46,.025,3.26,1.73,tone,.081)
   }
 }
 // Attach a pair of thin luminous wraps to existing slanted palm trunks.
 // Reuse their surveyed placements; no extra roadside obstacles are needed.
 const matrix=new T.Matrix4()
 for(const id of [0,1]){
   const grove=root.parent.getObjectByName('Island flora / 0 / '+id)
   if(!grove)continue
   for(let j=0;j<grove.count;j++){
     grove.getMatrixAt(j,matrix)
     const x=matrix.elements[12],z=matrix.elements[14]
     if(x< -732||x> -249||z<7.5||z>10)continue
     function axis(height){
       const u=(height+.43)/7.48
       return new T.Vector3(.55*u*u,height,0).applyMatrix4(matrix).toArray()
     }
     const scale=matrix.elements[5]
     for(let k=0;k<3;k++){
       const y=1.34+k*.162,r=(.181+.114*(1-(y+.43)/7.48)**5)*scale
       led.rod(k===2?pink:aqua,axis(y),axis(y+.051),r,r,10,false)
     }
     pool(x,6.12,.031,2.87,3.17,aqua,.084)
   }
 }
 // Slatted sunset marquee at the beach club, visible from either direction.
 function sunset(x,z,word){
   m.column(cobalt,x,0,z,6.49,.171,.145,9)
   m.column(coral,x,.11,z,.69,.42,.32,9)
   m.box(ink,x,5.88,z,.46,2.37,5.14)
   for(const s of [-1,1]){
     sign(word,x+s*.246,5.88,z,5.08,2.26,s*PI/2)
     tube(aqua,x+s*.16,2.78,z,.042,3.65,.077)
   }
   for(let k=0;k<3;k++)tube(k===0?pink:aqua,x,4.57-.16*k,z,.49,.079,5.75-k*.62)
   for(let k=0;k<10;k++){
     const v=(k+.49)/10
     tube(new T.Color(0xff4b95).lerp(new T.Color(0xffc767),v).getHex(),
          x,7.14+k*.183,z,.21,.149,3.68*sqrt(1-v*v))
   }
   block(x,2.94,z,.58,5.86,.58)
   pool(x,6.54,.028,5.71,3.12,pink,.112)
 }
 sunset(-608.31,13.04,1)
 sunset(-125,12.4,6)
 // A low-rise podium and slim, staggered towers frame the far shore.
 // Only the distant headland is used; no buildings are placed on sea tiles.
 const towers=new Stonework(),windows=new Stonework()
 for(let i=0;i<13;i++){
   const x=804+i*43,z=-32-(i%5)*39
   const base=heightAt(x,z),h=[73,96,146,104,65,115,145,85,59,101,87,72,54][i]
   const w=23+rng()*9,d=26
   if(base<0||roadDistance(x,z,49)<27)continue
   const c=[0x60959d,0x6c7b91,0xb67e87,0x46768a][i%4]
   const collect=capture(towers,windows)
   towers.box(c,x,base+h*.5-4,z,w,h+8,d)
   towers.box(0xbdd0ce,x,base+.86,z,w+1.76,7.62,d+1.86)
   towers.box(white,x,base+4.93,z,w+2.54,.68,d+2.4)
   for(let j=-2;j<=2;j++){
     towers.front(0x23485d,x+j*(w-3)/5,base+2.23,z+d/2+.97,(w-4)/5,3.94)
     towers.front(0x87c5c5,x+j*(w-3)/5,base+3.89,z+d/2+.99,(w-4)/5,.4)
   }
   towers.box(white,x,base+h,z,w+1,1.6,d+1)
   towers.box(c,x,base+h+2,z,w*.59,4,d*.68)
   for(const s of [-1,1])towers.box(white,x+s*(w/2-.58),base+h*.5,z,1.55,h,d+.58)
   for(let k=2;k<h/4;k++){
     const y=base+k*4-1.91
     towers.front(0x406578,x,y,z+d*.5+.084,w-2.01,2.67)
     towers.front(0x446576,x,y,z-d*.5-.07,w-2.01,2.67)
     towers.face(0x406578,[x+w/2+.03,y-1.3,z-d/2+.61],[x+w/2+.03,y-1.3,z+d/2-.61],
       [x+w/2+.03,y+1.3,z+d/2-.61],[x+w/2+.03,y+1.3,z-d/2+.61])
     towers.face(0x456682,[x-w/2-.03,y-1.3,z-d/2+.61],[x-w/2-.03,y-1.3,z+d/2-.61],
       [x-w/2-.03,y+1.3,z+d/2-.61],[x-w/2-.03,y+1.3,z-d/2+.61])
     if(rng()<.74)windows.front(rng()<.5?amber:aqua,x+(rng()-.5)*(w-9),y,z+d*.5+.18,4.8,1.61)
   }
   windows.box(i%2?pink:aqua,x,base+h-1.02,z,w+.38,.61,d+.41)
   collect(block(x,base+h*.5,z,w+1.55,h,d+1.61))
 }
 const tubing=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
 const spill=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,
   depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const skyline=tubing.clone()
 range(m.finish(root,mat,'Riviera · Ocean Drive'),1450)
 range(f.finish(root,mat,'Riviera · beach furniture'),340)
 range(led.finish(root,tubing,'Riviera · sign tubes',false),920)
 range(wash.finish(root,spill,'Riviera · reflected light',false),320)
 range(towers.finish(root,mat,'Riviera · headland skyline',false),3500)
 range(windows.finish(root,skyline,'Riviera · hotel lights',false),2700)
 finish(root,anim,range)
 anim.push((t,w,wet,night=0,cloud=0,dusk=0)=>{
   const glow=min(1,dusk+night)
   tubing.color.setScalar(.91+.34*glow)
   skyline.color.setScalar(.31+.67*glow)
   spill.opacity=.014+.91*glow+.064*wet
 })
}
