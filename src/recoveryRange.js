// A surveyed staging area, deliberately separated from the landing ellipse.
// All dimensions below are in metres in the landing frame.
import * as T from 'three'
import {group,seedRandom,tau,sin,cos,smooth} from './model.js'
import {builder,fBm,label,field} from './expeditionArt.js'
import {reliefMaterial} from './surfaceDetail.js'
import {handheld} from './handheld.js'
import {shelter} from './rangeTerrain.js'

const {hypot,abs}=Math
const ivory=0xe6e3d8,white=0xe1e7ee,rust=0x9b4627,hazard=0xf5b933,red=0xc94425
const steel=0x8b9396,black=0x252626,glass=0x27465c,olive=0x626344

// Tyre tread, wheel loads and a feathered gravel shoulder in a continuous
// strip. Map the actual spline length, keeping tread spacing through bends.
function tracks(root){
 const rng=seedRandom(8001)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')
 for(let x=0;x<256;x++){
   const w=(x%64)-32
   const a=.67*Math.exp(-w*w/62)+.39*Math.exp(-w*w/490)
   c.fillStyle='rgba(71,42,17,'+a*.63+')'
   c.fillRect(x,0,1,256)
 }
 for(let i=0;i<1600;i++){
   c.fillStyle=i%3?'#59433129':'#d6b48630'
   c.fillRect(32+64*(i%4)+21*(rng()-.5),256*rng(),rng()*5+1,rng()*6)
 }
 for(let j=0;j<4;j++)for(let i=0;i<32;i++){
   const x=32+j*64,y=i*8
   c.beginPath();c.moveTo(x-6,y);c.lineTo(x,y+2.4);c.lineTo(x+6,y)
   c.lineWidth=2.5;c.strokeStyle='#50311c79';c.stroke()
 }
 const tex=new T.CanvasTexture(canvas)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const m=new T.MeshStandardMaterial({map:tex,vertexColors:true,depthWrite:false,roughness:1,
   transparent:true,side:T.DoubleSide,alphaTest:.005,polygonOffset:true,polygonOffsetFactor:-.1,polygonOffsetUnits:-1})
 for(const path of [
   [[-3,-119],[-2,-83],[1,-61],[0,-38],[0,-8]],
   [[-240,-102],[-149,-94],[-81,-69],[-61,-49],[-24,-29],[-16,-13]],
   [[-218,-74],[-129,-59],[-106,-27],[-113,79],[-68,125],[86,112],[163,148]],
   [[186,-94],[130,-75],[82,-67],[52,-50],[32,-39],[11,-17]],
   [[-19,-278],[-19,-159],[-24,-96],[-26,-79],[-57,-62],[-79,-74]],
   [[4,281],[11,244],[57,187],[110,158],[143,81],[149,-94],[238,-166]]
 ]){
   const line=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)))
   const length=line.getLength(),step=Math.ceil(length/4)
   const white=new T.Color(0xad9867)
   let tangent,axis
   field(root,m,1,step,(a,t)=>{
     if(a===0){axis=line.getPointAt(t);tangent=line.getTangentAt(t)}
     const d=(a-.5)*(path[0][0]===-3?4.4:6.3)*(.71+.29*smooth(0,.05,t)*smooth(1,.98,t))
     return [axis.x+d*tangent.z,-.025,axis.z-d*tangent.x,white,a,length*t/7]
   })
 }
}

// Folding field hospitals, emergency generator, temporary landing markers,
// microwave relay and striped wind sleeve at the helipad.
export function fieldCamp(root){
 tracks(root)
 const m=builder(root,reliefMaterial(new T.MeshStandardMaterial({
   vertexColors:true,roughness:.78,metalness:.06,side:T.DoubleSide
 }),'silt',.14))
 const e=builder(root,new T.MeshBasicMaterial({vertexColors:true}),false)
 const tents=[[-56,-75,0],[-37,-75,1],[-13,-76,2],[31,-89,3]]
 for(const [x,z,k] of tents){
   const fabric=k===1||k===3?ivory:olive
   m.box(fabric,x,1.34,z,13,2.82,7)
   m.box(olive,x,.34,z,13.16,.72,7.13)
   for(const s of [-1,1]){
     m.box(fabric,x,3.52,z+s*1.77,13.39,.11,3.99,s*.411)
     m.box(fabric,x+s*3.85,2.22,z+4.5,3.32,.13,2.33,.078)
     for(let i=-3;i<=3;i++){
       const px=x+i*2.1
       m.rod(steel,[px,4.36,z],[px,2.77,z+s*3.64],.042,.042,5)
       m.rod(steel,[px,2.77,z+s*3.64],[px,.04,z+s*3.64],.042,.042,5)
       if(i%2===0){
         m.rod(steel,[px,2.54,z+s*3.64],[px,0,z+s*5.08],.022,.022,4)
         m.box(glass,px,1.58,z+s*3.51,1.29,.77,.054)
       }
     }
     for(const u of [-1,1])m.rod(steel,[x+s*3.85+u*1.58,2.11,z+5.49],[x+s*3.85+u*1.58,0,z+5.49],.041,.041,4)
     m.box(white,x+s*6.55,1.28,z,.08,2.2,2.2)
     if(k===1||k===3){
       m.box(red,x+s*6.64,1.39,z,.11,.38,1.65)
       m.box(red,x+s*6.64,1.39,z,.11,1.65,.38)
     }
   }
   // Taper the fabric gable ends below each ridge.
   for(let j=0;j<9;j++)m.box(fabric,x,2.78+j*.17,z,12.99,.19,7.13-j*.775)
   m.box(black,x,1.27,z+3.51,2.4,2.63,.064)
   e.box(0xffdea7,x,2.58,z+3.69,1.78,.11,.14)
   for(let j=0;j<6;j++){
     const a=x+.89*(j%3)+2.8,b=z+6.72+Math.floor(j/3)*.74
     m.box(k%2?hazard:olive,a,.37,b,.82,.79,.67)
     m.box(black,a,.62,b,.84,.036,.695)
     m.box(steel,a,.37,b+.34,.26,.17,.044)
   }
 }
 label(root,'医疗保障  +',-37,3.32,-71.16,6.74,.98,'#b53422','#edefe5')
 label(root,'搜索救援  01',-13,3.32,-72.16,6.74,.98,'#f6ecd0','#505d43')
 // Portable radio communications mast, coax lines and a diesel set.
 const cx=-23,cz=-55
 for(const s of [-1,1]){
   m.rod(steel,[cx+s*.74,0,cz],[cx+s*.139,15.4,cz],.115,.072)
   m.rod(black,[cx,11.7,cz],[cx+s*5,.07,cz+3.03],.019,.019,3)
   for(let i=0;i<11;i++){
     const w=.74-.053*i
     m.rod(steel,[cx+s*w,i*1.39,cz],[cx-s*(w-.053),i*1.39+1.39,cz],.047,.047,4)
   }
   m.box(white,cx+s*.76,14.7,cz,.33,1.88,.26)
 }
 e.gem(0xfe341a,cx,15.58,cz,.114,.153,.114)
 m.box(olive,cx-3,.81,cz,3.24,1.68,2.23)
 for(let i=0;i<9;i++)m.box(black,cx-3,.47+.118*i,cz+1.13,1.7,.061,.077)
 m.rod(black,[cx-4.1,1.2,cz],[cx-4.1,2.29,cz],.119)
 const x=-69,z=-26
 m.rod(0x717477,[x,-.08,z],[x,.014,z],12.6,12.6,48,true)
 for(let i=0;i<48;i++){
   const a=tau*i/48
   m.box(ivory,x+11.68*cos(a),.04,z+11.68*sin(a),.53,.04,1.55,0,-a)
   if(i%4===0)e.gem(0xffd67c,x+12.47*cos(a),.14,z+12.47*sin(a),.16,.131,.16)
 }
 for(const s of [-1,1])m.box(white,x+s*2.36,.04,z,1,.035,8.32)
 m.box(white,x,.04,z,4.8,.035,1.02)
 m.rod(steel,[x+14,0,z],[x+14,8,z],.085)
 const sleeve=group(root,x+14,8,z),fabric=builder(sleeve,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
 for(let j=0;j<6;j++)fabric.rod(j%2?ivory:rust,[.5*j,-.021*j*j,0],[.5*(j+1),-.021*(j+1)**2,0],.33-.034*j,.296-.034*j,14)
 fabric.done();m.done();e.done()
 const trees=[],rng=seedRandom(50312)
 for(let i=0;i<150;i++){
   const x=-213+452*rng()
   if(abs(x+28)<18||abs(x-144)<16)continue
   trees.push([x,-.25,-169+11*rng()+9*sin(x*.13),3+rng()*4])
 }
 shelter(root,trees,true)
 const scrub=builder(root,new T.MeshLambertMaterial({vertexColors:true}),false)
 for(let i=0;i<(handheld?1400:3100);i++){
   const a=rng()*tau,d=16+rng()**1.47*222,x=d*cos(a),z=d*sin(a)
   if((z<-50&&z>-132&&abs(x)<120)||hypot(x+69,z+26)<13)continue
   const cluster=fBm(x/26,z/24)
   if(cluster<-.21)continue
   const w=(.31+.58*rng())*(.83+.93*cluster)
   if(abs(x)<4.6&&z<0)continue
   for(let j=0;j<5;j++){
     const angle=j*1.2567+rng()*.7,h=(.16+.61*rng())*w
     scrub.rod(j%3?0x645530:0x988855,[x,-.104,z],[x+w*.62*cos(angle),h,z+w*.62*sin(angle)],.21*w,.017,3)
   }
 }
 scrub.done()
 return t=>{sleeve.rotation.y=.54+.19*sin(t*.74)+.11*sin(1.25*t);sleeve.rotation.z=.073*sin(t*3.5)}
}
