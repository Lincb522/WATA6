import * as T from 'three'
import {seedRandom} from '../model.js'
import {islandApron,mainlandApron} from './arrivalTaxi.js'

const {PI,abs,sin,cos,min,max}=Math
const frame=0x365164,ink=0x1b3544,aluminium=0xc6d4da,opal=0xeaf0ef,light=0xffdfaa
const schemes={
 HFW:[0x0c8393,0xf4ab48,0xf6f4eb,0],PEK:[0x953729,0xffba51,0xe9d4a3,1],
 PVG:[0x136392,0x39c3d9,0xe9eced,2],CAN:[0x11765f,0xfbc965,0xfff9e8,0],
 TFU:[0x8a4430,0xffbf64,0xe1ccc0,3],SZX:[0x246583,0x46c2ab,0xf3f7f8,3],
 LXA:[0x933723,0xffbc4a,0xfff4de,1],CKG:[0x255168,0xff773a,0xd6d5c8,2],
 XIY:[0x6c3828,0xe2a650,0xe7dece,1],WUH:[0x16628b,0xf5bd46,0xe2eaf1,0],
 URC:[0x007977,0xffad4c,0xfce9cb,3],KMG:[0x907137,0x64b692,0xf9e6bf,2],
 HGH:[0x316c62,0x8fd8bd,0xebebe3,3],HRB:[0x284a76,0x92c9db,0xf2f4f7,2],
 TAO:[0x144e82,0x38bed7,0xe3eaf0,0]
}
function texture(w,h,draw,repeat=false){
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d')
 if(!g||typeof g.createLinearGradient!=='function')return null
 draw(g,w,h)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}
// Two panes per mullion bay, a suspended ceiling, reflected skyline and a
// separate night layer. Repeat in metres, including across adjoining halls.
export function glazing(night){
 return texture(768,384,(g,w,h)=>{
   const r=seedRandom(72165)
   const fill=(c,x,y,W,H)=>{g.fillStyle=c;g.fillRect(x,y,W,H)}
   const grad=g.createLinearGradient(0,0,0,h)
   for(const [i,c] of [[0,'#123045'],[.41,'#57869b'],[.58,'#96b3bd'],[.61,'#71919b'],[.78,'#1d3849'],[1,'#162734']])grad.addColorStop(i,c)
   fill(night?'#0b1620':grad,0,0,w,h)
   for(let k=0;k<128;k++){
     const x=k*6,y=208-r()*40
     fill(night?'#56728918':'#142c4622',x,y,9,46)
   }
   for(let i=0;i<8;i++){
     const x=i*96,off=r()<.18
     fill(off?'#0e253657':'#e1edee0d',x,0,94,h)
     for(const y of [34,182]){
       for(let j=0;j<3;j++){
         fill('#0e232b70',x+7+j*29,y,17,113)
         fill(night&&!off?'#deb67983':'#b7e5ff26',x+8+j*29,y+4,16,91)
         fill('#1d2c39ac',x+8+j*29,y+77,16,3)
       }
       fill('#0c2029da',x,y+128,96,14)
       fill(night&&!off?'#fff2ba':'#e7e8c2be',x+7,y+2,77,4)
       fill(night?'#ffdda970':'#c0e3fc55',x+10,y+10,71,2)
     }
     for(const u of [x,x+48]){
       fill('#162a35',u,0,3,h);fill('#b6d6e0b0',u+3,0,1,h)
     }
   }
   for(let i=0;i<12;i++){
     const y=i*32
     fill('#061a289c',0,y,w,2);fill('#f0f5eb63',0,y+2,w,1)
   }
 },true)
}
function panel(b,p,q,r,s,col=0xffffff,u=0,v=0,U=1,V=1){
 const n=b.uv.length
 b.face(col,p,q,r,s)
 b.uv.splice(n,8,u,v,U,v,U,V,u,V)
}
export function airportFacade(root,site,Stonework,block,portFor){
 const port=portFor?.(site?.id||'island')||{iata:'HFW',name:'海风机场'}
 const {iata,name}=port,island=!site
 const [base,accent,roof,style]=schemes[iata]||schemes.HFW
 const cast=new Stonework(),glass=new Stonework(),lamps=new Stonework(),signs=new Stonework()
 const mats=[],maps=[],tags=new Map()
 function tag(msg,x,y,z,w,h,front=1,bg='#123447',fg='#f5f8f8'){
   const key=[msg,bg,fg].join('|')
   if(!tags.has(key))tags.set(key,{msg,bg,fg,k:tags.size})
   const {k}=tags.get(key)
   const X=x-front*w/2,E=x+front*w/2,U=.5*(k%2),V=1-.0625*(1+(k>>1))
   panel(signs,[X,y-h/2,z],[E,y-h/2,z],[E,y+h/2,z],[X,y+h/2,z],0xffffff,U+.003,V+.002,U+.497,V+.0605)
 }
 function fascia(x,y,z,width,h,msg,face=1){
   cast.box(ink,x,y,z,width+.32,h+.23,.31)
   tag(msg,x,y,z+.17*face,width,h,face)
   cast.box(accent,x,y-h*.5-.099,z+.17*face,width+.31,.11,.077)
 }
 const beam=(color,a,b,r=.121)=>cast.rod(color,a,b,r,r,5,false)
 const skin=(x,y,z,width,h,face)=>{
   const L=x-width*face/2,R=x+width*face/2
   panel(glass,[L,y,z],[R,y,z],[R,y+h,z],[L,y+h,z],0xffffff,0,0,width/25,1)
 }
 function gate(x,Z,d,j,front){
   const z=Z+d*front/2
   cast.box(frame,x,1.948,z+front*.093,8.92,3.896,.334)
   for(const s of [-1,1]){
     const X=x+1.69*s
     cast.box(0x39667a,X,1.88,z+.276*front,3.292,3.63,.132)
     cast.box(aluminium,x+s*.207,1.214,z+.387*front,.061,.823,.092)
     cast.box(opal,x+s*3.57,1.897,z+.343*front,.196,3.76,.388)
     cast.box(0x9db5ba,X,1.084,z+.353*front,3.23,.127,.042)
   }
   for(const q of [-1,1]){
     const X=x+q*5.83
     cast.box(ink,X,1.435,z+front*.354,1.837,2.78,.474)
     cast.box(base,X,1.51,z+front*.606,1.711,2.519,.054)
     for(let j=0;j<6;j++)cast.box(j%2?aluminium:accent,X,2.154-j*.25,z+front*.644,1.432-j*.068,.081,.024)
     lamps.box(light,X,2.538,z+front*.644,1.462,.104,.064)
   }
   if(front<0){
     // Keep the boarding bridges out of the passenger doorway.
     cast.box(base,x,4.13,z-1.33,8.73,.251,3.61)
     lamps.box(light,x,3.958,z-3.13,8.45,.07,.099)
   }
   const id=front<0?'B':island?'A':x>0?'E':'W'
   fascia(x,5.19,z+.45*front,10.32,1.42,id+'0'+(j+1)+'    出发  ·  DEPARTURES',front)
 }
 function concourse(center,Z,span,d,count,h,publicSide,offset=0,title=''){
   const left=center-span*.5,right=center+span*.5,step=span/count
   const top=u=>{
     const t=u*PI,c=cos(t)
     return h+1.64*sin(t)+(style===0?1.91*sin(6*t+.42):style===1?3.4*abs(c)**7+.7*cos(10*t):
       style===2?2.5*sin(5*t)**2:3.12*abs(sin(4*t)))
   }
   const n=count===1?24:count*10
   const rib=(i,q,edge=0)=>{
     const u=i/n,spanX=left+span*u,D=d*.5
     const arch=sin(PI*u)
     const rise=top(u)+.58*arch+(q===0?2.6:-.73*abs(q))
     return [spanX,rise-edge,Z+q*(D+(q>0?6:4))]
   }
   for(let i=0;i<n;i++){
     const a=left+i*span/n,B=a+span/n
     const h1=top(i/n),h2=top((i+1)/n)
     const surface=i%6===3?0x548093:i%2===1?roof:0xccd7dd
     for(const q of [-1,1]){
       const u=rib(i,q),v=rib(i+1,q)
       const z=Z+d*.5*q
       const p=rib(i,0),e=rib(i+1,0)
       cast.face(surface,u,v,e,p)
       cast.face(roof,u,v,rib(i+1,q,.468),rib(i,q,.468))
       cast.face(ink,[a,h-2.353,z],[B,h-2.353,z],[B,h2-.73,z],[a,h1-.73,z])
       if(i%2===0){
         beam(aluminium,u,p,.107)
         beam(frame,[a,u[1]-.455,u[2]],[a,h-2.52,z+q*.599],.126)
         beam(roof,[a,u[1]-.456,u[2]],[a,u[1]-.456,Z],.08)
         beam(roof,[a,h-3,z+q*.21],[a,u[1]-.48,u[2]],.108)
       }
     }
     if(i%4===1){
       const y=(h1+h2)*.5+2.97
       cast.box(0x607d8b,a,y,Z,span/n*.647,.271,4.96)
     }
   }
   for(const side of [-1,1]){
     const z=Z+d*.5*side
     cast.box(frame,center,1.99,z-side*.35,span,3.94,.58)
     skin(center,.22,z,span,h-2.38,side)
     for(const [y,c,depth,H] of [[.23,frame,.61,.36],[3.951,base,.62,.37],[7.18,aluminium,.33,.139],[h-2.34,base,1.41,.67]]){
       cast.box(c,center,y,z,span,H,depth)
     }
     for(let i=0;i<=n;i++){
       const x=left+i*span/n
       cast.box(aluminium,x,(h-1.72)*.5,z+side*.131,.193,h-1.72,.34)
     }
     // One continuous covered curb, with branching pillars outside each door.
     if(side===publicSide){
       const reach=island?4.57:6.72
       const v=z+side*(reach-.48)
       cast.box(ink,center,6.38,z+side*reach*.5,span,.512,reach+.28)
       cast.box(roof,center,6.702,z+side*reach*.5,span,.16,reach+.45)
       cast.box(base,center,6.34,z+side*(reach+.217),span,.487,.116)
       lamps.box(light,center,6.16,z+side*(reach+.287),span,.078,.057)
       for(let j=0;j<count;j++){
         const x=left+(j+.5)*step+offset
         for(const r of [-1,1]){
           const X=x+r*11.45
           cast.box(frame,X,.449,v,.824,.815,.821)
           block(X,2.11,v,.76,4.22,.76)
           cast.column(aluminium,X,.304,v,4.117,.236,.29,7)
           for(const q of [-1,1])beam(roof,[X,4.124,v],[X+q*2.82,6.135,v],.188)
         }
         gate(x,Z,d,j,publicSide)
       }
     }
     for(let i=0;i<count;i++){
       const x=left+(i+.5)*step
       lamps.box(light,x,h-2.678,z+.66*side,step-.64,.076,.12)
     }
   }
   for(const q of [-1,1]){
     const a=q<0?left:right
     const end=top(q<0?0:1)
     const R=Z+d*.5,L=Z-d*.5
     panel(glass,[a,.09,L],[a,.09,R],[a,end-.726,R],[a,end-.726,L],0xffffff,0,0,d/23,1)
     cast.face(frame,[a,end-.73,L],[a,end-.73,R],[a,end+2.58,Z])
     for(let i=0;i<=8;i++)cast.box(roof,a,end*.464,L+d*i/8,.46,end*.93,.193)
   }
   for(let j=0;j<count*2;j++){
     const u=left+(j+.5)*span/(count*2)
     const hY=top((j+.5)/(count*2))+3.11
     const w=min(span/(count*2)*.364,10)
     cast.box(ink,u,hY,Z,w,1.28,4.8)
     cast.box(aluminium,u,hY+.67,Z,w+.188,.14,5.01)
     for(let k=-3;k<=3;k++)cast.box(frame,u+.117*w*k,hY+.789,Z,.064*w,.114,4.1)
   }
   const w=min(46,span*.482)
   for(const q of [-1,1]){
     const sign=title||iata+'   '+name+(center>0?'   东区 E':'   西区 W')
     fascia(center,h-4.25,Z+q*(d/2+.63),w,2.67,sign,q)
   }
 }
 function link(x,Z,w,h,y){
   cast.box(ink,x,y,Z,w,.62,7.2)
   block(x,y+h*.5,Z,w,h+.62,7.7)
   for(const u of (w>100?[379,424,483,529]:[-24,24])){
     cast.box(ink,u,.514,Z,2.32,.813,3.61)
     cast.box(aluminium,u,y*.383,Z,1.48,y*.748,2.48)
     for(const q of [-1,1])for(const side of [-1,1]){
       beam(opal,[u,y*.55,Z+q*.842],[u+side*4.91,y-.33,Z+q*2.58],.348)
     }
     block(u,y*.414,Z,1.71,y*.8,2.761)
   }
   cast.box(roof,x,y+h,Z,w,.638,7.81)
   for(const q of [-1,1]){
     skin(x,y,Z+3.51*q,w,h,q)
     cast.box(base,x,y+h-.389,Z+3.52*q,w,.48,.41)
     lamps.box(light,x,y-.23,Z+3.653*q,w,.103,.14)
     const n=Math.ceil(w/6)
     for(let i=0;i<n;i++)beam(aluminium,[x-w/2+i*w/n,y+(i%2?h:0),Z+3.55*q],
       [x-w/2+(i+1)*w/n,y+(i%2?0:h),Z+3.55*q],.164)
   }
 }
 if(island){
   concourse(294,-939,114,37,1,14.74,1,5,'HFW     海风机场    T1 / 出发')
   concourse(609,-939,106,37,1,14.74,1,5,'HFW     海风机场    T1 / 到达')
   concourse(120,-1108,657,34,9,14.48,-1,0,'海风机场     SEA BREEZE   T2')
   link(453.5,-938,205,5.47,8.17)
   fascia(450,10.63,-934.2,43,2.99,'T1    海风机场    SEA BREEZE')
 }else{
   for(const q of [-1,1])concourse(q*276,-1750,470,52,5,18.71,1)
   link(0,-1748,82,6.13,8.91)
   fascia(0,11.82,-1744.18,42,3.86,iata+'    '+name)
 }
 // The arrivals walk hugs the building side, outside the swept wing
 // envelope. Keep the public entrances and the tower access lane clear.
 const stand=island?islandApron:mainlandApron
 const end=stand.bar+29,west=island?662:511,elbow=stand.x-(island?69:54)
 const north=island?-928:-1740,east=stand.x+31
 function walk(x,z,w,d){
   const along=w>d,size=max(w,d),n=Math.ceil(size/3.5)
   cast.box(base,x,.46,z,w,.87,d)
   cast.box(frame,x,3.3,z,w,5,d)
   cast.box(aluminium,x,6.35,z,w+.49,.437,d+.49)
   cast.box(roof,x,6.72,z,w+1,.34,d+1)
   block(x,3.38,z,w,6.76,d)
   for(const s of [-1,1]){
     for(const [y,h] of [[1,1.94],[3.31,2.38]]){
       if(along)skin(x,y,z+(d/2+.024)*s,w,h,s)
       else{
         const u=x+(w/2+.024)*s,l=z+d*.5*s,r=z-d*.5*s
         panel(glass,[u,y,l],[u,y,r],[u,y+h,r],[u,y+h,l],0xffffff,0,0,d/22,1)
       }
     }
     for(let i=0;i<=n;i++){
       const a=(i/n-.5)*size
       cast.box(aluminium,along?x+a:x+w*s*.5,3.42,along?z+d*s*.5:z+a,.178,5.58,.178)
     }
     lamps.box(light,along?x:x+s*w*.5,6.024,along?z+s*d*.5:z,along?w:.178,.116,along?.178:d)
   }
 }
 walk((west+elbow-3.5)/2,north,elbow-3.5-west,7)
 walk(elbow,(north+end)/2,7,end-north+7)
 walk((elbow+3.5+east)/2,end,east-elbow-3.5,7)
 for(const s of [-1,1]){
   const x=stand.x+s*16
   cast.box(ink,x,2.284,end-3.72,6.68,4.546,.412)
   for(const j of [-1,1]){
     cast.box(0x739aa6,x+j*1.49,2.13,end-4,2.85,4.13,.18)
     cast.box(aluminium,x+j*.242,1.312,end-4.16,.147,1.11,.178)
   }
   cast.box(roof,x,4.62,end-4.66,7.9,.29,2.68)
   lamps.box(light,x,4.426,end-5.68,6.9,.11,.13)
   fascia(x,5.438,end-3.83,12.3,1.352,iata+'    到达  ·  ARRIVALS',-1)
 }
 const albedo=glazing(false),emissive=albedo?glazing(true):null
 const atlas=texture(1024,1024,g=>{
   for(const {msg,bg,fg,k} of tags.values()){
     const x=(k%2)*512,y=(k>>1)*64
     g.fillStyle=bg;g.fillRect(x,y,512,64)
     g.font='750 35px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
     g.fillText(msg,x+256,y+31,490)
   }
 })
 const facade=new T.MeshStandardMaterial({map:albedo,emissiveMap:emissive,emissive:0xffffff,roughness:.225,metalness:.162,side:T.DoubleSide,vertexColors:true})
 const type=new T.MeshStandardMaterial({map:atlas,emissiveMap:atlas,emissive:0xffffff,roughness:.4,side:T.DoubleSide})
 const solid=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.183,roughness:.516})
 const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
 for(const [batch,material,label] of [[cast,solid,'连续屋面与落客廊'],[glass,facade,'玻璃幕墙'],[lamps,glow,'线形照明'],[signs,type,'航站指引']]){
   const node=batch.finish(root,material,iata+' · '+label,batch===cast)
   node.userData.terminalShell=true
   mats.push(material)
 }
 maps.push(albedo,emissive,atlas)
 function update(night=0,wet=0){
   facade.emissiveIntensity=.032+night*.884
   facade.roughness=.224-wet*.085
   type.emissiveIntensity=.25+.78*night
   glow.color.setScalar(.9+night*.65)
 }
 update()
 return {update,dispose(){
   for(const a of mats)a.dispose()
   for(const a of maps)a?.dispose()
 }}
}
