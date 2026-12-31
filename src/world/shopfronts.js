// Coastal arcade. The wall, awnings and sign brackets belong to facade().
// Each address has a single tenant across its shop glass, door and lightboxes.
import * as T from 'three'
import {roadPaintMaterial} from './streetSurface.js'
import {metricUV} from '../surfaceDetail.js'
import {crossings} from './geo.js'
import {seedRandom} from '../model.js'
const tenants=[
 ['Luna','月光咖啡','#fbba7a','#46273a',true],
 ['STEREO','黑胶唱片','#ff73ac','#20274a',false],
 ['SOLEIL','日光面包房','#ffd082','#572c23',false],
 ['BREAK','浪尖冲浪社','#6beed0','#14365a',false],
 ['Marée','潮汐酒馆','#82e9fb','#272744',true],
 ['VINYL 66','海湾音乐厅','#ee8fff','#372142',true],
 ['MERCATO','沿岸鲜果','#ffad6a','#184140',false],
 ['CIRRUS','云端滑板','#f8e878','#183145',true]
]
// Eight 512x256 tiles. Left is a recessed display, right the projecting
// sign, fascia and two door plaques. No external files or per-shop textures.
function arcadeAtlas(){
 if(typeof document==='undefined')return
 const c=document.createElement('canvas');c.width=c.height=1024
 const g=c.getContext('2d')
 if(!g)return
 const rand=seedRandom(3464)
 function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function oval(x,y,w,h,c){g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=c;g.fill()}
 function label(str,x,y,max,font,color){
   g.fillStyle=color;g.font=font;g.textBaseline='middle';g.textAlign='center';g.fillText(str,x,y,max)
 }
 tenants.forEach(([name,tag,tint,base],i)=>{
   g.save();g.translate((i%2)*512,Math.floor(i/2)*256)
   rect(0,0,512,256,base)
   const glow=g.createRadialGradient(128,98,13,128,104,149)
   glow.addColorStop(0,tint+'a0');glow.addColorStop(1,'#080f1f96')
   rect(0,0,256,256,glow)
   rect(34,43,188,158,'#1c102397')
   for(const x of [15,26,229,240])rect(x,0,3,256,'#12152480')
   label(name,128,66,144,'italic bold 27px Georgia',tint)
   const colors=[tint,'#e98354','#eda23e','#8ac4bf','#f6d3a4','#ab5475']
   if(i%4===3){
     for(let j=0;j<5;j++){
       const x=55+36*j,h=50+rand()*18
       oval(x,147,14,h,colors[j]);rect(x-1,155-h,2,2*h-17,base)
       rect(x-10,174,20,6,base)
     }
   }else for(let k=0;k<3;k++){
     const y=113+k*33
     rect(33,y,190,6,base);rect(33,y,190,1.6,tint)
     for(let j=0;j<6;j++){
       const x=55+29*j,col=colors[Math.floor(rand()*6)]
       if(i%4===1){
         rect(x-13,y-26,26,26,col);oval(x,y-13,11,11,'#151625');oval(x,y-13,4,4,tint)
       }else if(i%4===2){
         for(let b=-1;b<=1;b++)oval(x+8*b,y-6-(b?0:8),i===2?10:7,6,i===2?'#e6a153':col)
       }else for(let b=-1;b<=1;b++){
         const u=x+9*b,h=10+8*rand()
         rect(u-2,y-h-6,4,10,col);rect(u-3.6,y-h,7.2,h,col);rect(u-3.6,y-9,7.2,6,'#ffe1a9')
       }
     }
   }
   rect(7,198,242,58,'#130d21a8')
   for(let x=14;x<244;x+=7)rect(x,208,3,48,'#d5814450')
   rect(6,197,244,8,'#956441');rect(7,197,242,2,'#ffcf88')
   for(const x of [39,217]){
     rect(x-1,0,2,51,'#2e2532')
     g.shadowBlur=18;g.shadowColor='#ffbf58'
     oval(x,55,13,7,'#fff7ca');g.shadowBlur=0
     oval(x,50,15,8,base);rect(x-15,50,30,5,base)
   }
   g.save();g.beginPath();g.rect(0,0,256,256);g.clip()
   g.transform(1,0,-.53,1,0,0)
   for(const x of [76,222,302])rect(x,0,x===222?31:7,256,'#c1efff20')
   g.restore()
   rect(263,7,242,99,tint);rect(266,10,236,93,base)
   g.shadowColor=tint;g.shadowBlur=7
   label(name,384,44,216,i%4?'900 45px Arial':'italic bold 53px Georgia','#fff6d7')
   g.shadowBlur=0
   label(tag,384,84,194,'bold 23px sans-serif',tint)
   for(const x of [277,460])rect(x,83,30,2,tint)
   rect(256,117,256,45,tint)
   label(name+'   /   '+tag,384,141,238,'bold 23px sans-serif',base)
   // Only the first tile owns the bilingual plaques. Other bottom strips
   // contain a shared perspective view down the shop aisle, behind the doors.
   if(i){
     const x=256
     rect(x,174,256,82,'#111a29')
     rect(x+68,192,120,48,tint+'59')
     for(const s of [-1,1]){
       for(let q=0;q<5;q++){
         const u=384+s*(20+q*26)
         rect(u-9,199-q*3,18,46+q*4,'#182333')
         rect(u-7,202-q*3,14,24+q*2,colors[q]+'66')
         rect(u-7,218,14,2,tint+'70')
       }
     }
     for(let q=0;q<4;q++)oval(384,180+q*6,15-q*3,2,'#ffebc2')
     for(let q=0;q<3;q++)rect(271,236+q*7,226,1,'#bbbbbb51')
   }else for(let j=0;j<2;j++){
     const x=256+j*128,color=j?'#f5ae8b':'#87ffce'
     rect(x,174,128,82,'#122030');rect(x+5,181,118,68,color);rect(x+7,183,114,64,'#122030')
     label(j?'CLOSED':'OPEN',x+64,206,101,'900 28px Arial',color)
     label(j?'休 息 中':'营 业 中',x+64,234,97,'bold 18px sans-serif','#f5edda')
   }
   g.restore()
 })
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
import {capture} from './buildingParts.js'
export function shopfronts({root,Stonework,mat,anim,range,fronts,pool}){
 const cards=new Stonework(),blocks=new Map(),switches=[]
 function near(x){
   const k=Math.floor((x+740)/112)
   if(!blocks.has(k))blocks.set(k,new Stonework())
   return blocks.get(k)
 }
 const map=arcadeAtlas()
 function panel(id,x,y,z,w,h,u,v,W,H,side=0){
   const dx=side?0:w/2,dz=-side*w/2
   const start=cards.p.length/3
   cards.face(0xffffff,[x-dx,y-h/2,z-dz],[x+dx,y-h/2,z+dz],[x+dx,y+h/2,z+dz],[x-dx,y+h/2,z-dz])
   const a=((id%2)*512+u)/1024,b=1-(Math.floor(id/2)*256+v)/1024,r=a+W/1024,t=b-H/1024
   cards.uv.splice(-8,8,a,t,r,t,r,b,a,b)
   return start
 }
 for(let i=0;i<fronts.length;i++){
   const {x,z,w}=fronts[i],m=near(x),id=(i*5+Math.floor(i/8)*2)%8
   const [,name,tint,,late]=tenants[id],bays=Math.max(3,Math.round(w/3.1))
   const collect=capture(m,cards)
   Object.assign(fronts[i],{name,tint,brand:id,closed:false})
   m.box(0x21344a,x,3.61,z+.52,4.13,.71,.423)
   const first=panel(id,x,3.61,z+.748,4,.66,258,119,252,41)
   for(const s of [-1,1])panel(id,x-w*.398+s*.102,3.84,z+2.25,1.8,.76,258,2,252,109,s)
   let badge
   const frame=[0x244352,0x693c34,0x1d4b47,0x423748][i%4]
   for(let k=0;k<bays;k++){
     const u=x+w*((k+.5)/bays-.5),door=k===Math.floor(bays/2)
     if(door)panel(id||2,u,1.31,z+.078,2.105,2.11,260,176,248,78)
     else panel(id,u,1.31,z+.078,2.105,2.11,4,4,248,248)
     m.box(frame,u,2.37,z+.106,2.19,.084,.115)
     m.box(door?frame:0xeee1c3,u,.251,z+.123,2.18,.208,door?.15:.286)
     for(const s of [-1,1])m.box(frame,u+s*1.04,1.31,z+.102,.064,2.093,.103)
     if(door){
       m.box(frame,u,1.31,z+.098,.092,2.103,.092)
       m.front(0xe4b55e,u,.421,z+.092,2.08,.115)
       for(const s of [-1,1]){
         m.box(0xe5b562,u+.104*s,1.12,z+.201,.034,.485,.041)
         for(const y of [.91,1.33])m.box(0xb27c44,u+.104*s,y,z+.14,.032,.036,.125)
       }
       badge=panel(0,u+.49,1.62,z+.127,.47,.295,258,176,124,78)
       for(const s of [-1,1])m.rod(0xd4a05f,[u+.49,1.927,z+.127],[u+.49+s*.192,1.75,z+.127],.005,.005,3,false)
       if(late)pool(u,z+1.53,.155,2.84,1.31,Number(tint.replace('#','0x')),.45)
     }else{
       m.front(frame,u,.641,z+.1,2.12,.045)
       for(const s of [-1,1])m.front(frame,u+.801*s,1.345,z+.096,.027,2.05)
     }
   }
   collect(fronts[i])
   if(!late)switches.push({address:fronts[i],first,badge,end:cards.p.length/3})
   // Gutter inlets follow each actual frontage. All ribs are flush decals.
   const a=x+w*.28
   m.front(0x343239,a,.139,-7.185,.864,.087)
   m.floor(0x443f3a,a,.026,-6.15,1.08,.51)
   m.floor(0x171823,a,.029,-6.15,.97,.418)
   for(let r=-5;r<=5;r++)m.floor(0x827869,a+r*.087,.032,-6.15,.032,.418)
   m.floor(0x675d52,a,.034,-6.15,.99,.037)
 }
 // Keep paint clear of lane studs and the center stripe. Subtle wear runs
 // down the existing pair of wheel tracks in each direction.
 const stripes=new Stonework()
 for(const x of crossings){
   for(const s of [-1,1])for(let i=0;i<6;i++){
     const worn=i===2||i===4
     stripes.floor(worn?0xbebfb8:0xf3edda,x,.028,s*(.54+i*.86),2.86,worn?.401:.426)
   }
 }
 const paint=roadPaintMaterial(),strip=stripes.finish(root,paint,'Arcade · crossings',false)
 metricUV(strip.geometry);range(strip,182)
 anim.push((t,w,wet)=>{paint.roughness=.79-.41*wet;paint.color.setScalar(1-.16*wet)})
 for(const [k,m] of blocks)range(m.finish(root,mat,'Arcade · trim '+k,false),83)
 if(!map||!fronts.length)return
 const panelMat=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false})
 const glass=cards.finish(root,panelMat,'Arcade · storefronts',false)
 range(glass,215)
 const {color,uv}=glass.geometry.attributes
 let shut=false
 // A single attribute upload at closing/opening, no per-frame canvas work.
 anim.push((t,wind,wet,night,cover,dusk)=>{
   panelMat.color.setScalar(.86+.37*night+.16*dusk)
   if(shut?night>.31:night<.55)return
   shut=!shut
   for(const {address,first,badge,end} of switches){
     address.closed=shut
     for(let j=first;j<end;j++){
       const lit=j<first+12?.37:.095
       if(j>=badge&&j<badge+4)uv.setX(j,uv.getX(j)+(shut?.125:-.125))
       else if(shut)color.setXYZ(j,lit*.57,lit*.83,lit*1.38)
       else color.setXYZ(j,1,1,1)
     }
   }
   color.needsUpdate=uv.needsUpdate=true
 })
}
