import {fieldCamp} from './recoveryRange.js'
import {groundDetail} from './rangeTerrain.js'
import {reliefMaterial} from './surfaceDetail.js'
// Metres in the local tangent frame: X along runway 09, Z to starboard.
// Materials, ambient occlusion and mobile equipment shared by recovery sites.
import * as T from 'three'
import {builder,field,fBm} from './expeditionArt.js'
import {terrain,groundDisc,landGrain} from './groundBlend.js'
import {group,seedRandom,smooth,clamp,cos,sin,tau,mix} from './model.js'

const PI=Math.PI,red=0xe94324,orange=0xf78a23,steel=0x62717b,dark=0x25333b,ice=0xe0e7e4,
 yellow=0xffbc2c,blue=0x426579,glass=0x1b3a4a,ivory=0xf8f3d9,black=0x20262b
const gravel=new Map()
function paint(size,render,h=size){
 const c=document.createElement('canvas')
 c.width=size;c.height=h
 render(c.getContext('2d'),size,h)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 return map
}
function deckMap(type){
 if(gravel.has(type))return gravel.get(type)
 const seed=seedRandom(251+type.length*61),slab=type==='slab',road=type==='road',plate=type==='plate'
 const image=paint(512,(c,n)=>{
   const img=c.createImageData(n,n)
   for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
     const v=222+seed()*32-(seed()**5)*(slab?39:74)-(plate?6:0)*sin(j/6+n*sin(i/82)/400)
     img.data[k]=v;img.data[k+1]=v;img.data[k+2]=v;img.data[k+3]=255
   }
   c.putImageData(img,0,0)
   for(let i=0;i<1400;i++){
     c.fillStyle=i%4?'#ffffff12':'#20190209'
     c.fillRect(seed()*n,seed()*n,(road?163:23)*seed(),1+seed()*3)
   }
   for(let i=0;i<84;i++){
     const r=seed()*54+4
     c.fillStyle=i%2?'#53351a0b':'#f9f2df0c'
     c.beginPath();c.ellipse(seed()*n,seed()*n,r,r*seed(),.21,0,tau);c.fill()
   }
   if(plate||slab){
     const count=plate?8:3
     for(let j=0;j<count;j++)for(let i=0;i<count;i++){
       const d=n/count,x=d*i,y=d*j
       c.strokeStyle='#1a1d208f';c.lineWidth=plate?1:1.6;c.strokeRect(x,y,d-.2,d-.2)
       c.strokeStyle='#fdfbf39f';c.lineWidth=.7;c.strokeRect(x+2,y+2,d-4,d-4)
       c.fillStyle='rgba(85,73,70,'+seed()*.105+')';c.fillRect(x,y,d,d)
       if(plate)for(const corner of [4,d-5]){
         c.fillStyle='#1b2526b0';c.fillRect(x+corner,y+4,2,2);c.fillRect(x+corner,y+d-5,2,2)
       }
     }
   }
   if(!plate)for(let k=0;k<7;k++){
     let x=seed()*n,y=seed()*n
     c.strokeStyle='#1d211e49';c.lineWidth=.85;c.beginPath();c.moveTo(x,y)
     for(let i=0;i<14;i++){x+=4+seed()*7;y+=seed()*19-10;c.lineTo(x,y)}
     c.stroke()
   }
 })
 image.wrapS=image.wrapT=T.RepeatWrapping
 gravel.set(type,image)
 return image
}
export function surface(root,x,z,w,d,y,kind,tint,span=13){
 const map=deckMap(kind).clone()
 map.repeat.set(w/span,d/span)
 const detail=map.clone()
 detail.colorSpace=T.NoColorSpace
 const plate=kind==='plate'
 const mat=new T.MeshStandardMaterial({map,bumpMap:detail,bumpScale:plate?.036:.017,roughnessMap:detail,
   color:tint,roughness:plate?.57:.96,metalness:plate?.46:.025,
   polygonOffset:true,polygonOffsetFactor:-.2,polygonOffsetUnits:plate?-2:-1})
 const slab=new T.Mesh(new T.PlaneGeometry(w,d),mat)
 const uv=slab.geometry.attributes.uv.clone()
 for(let i=0;i<uv.count;i++)uv.setXY(i,w*uv.getX(i)/2.3,d*uv.getY(i)/2.3)
 slab.geometry.setAttribute('uv1',uv)
 reliefMaterial(mat,plate?'granite':'asphalt',plate?.19:.52,1)
 slab.rotation.x=-PI/2;slab.position.set(x,y,z);slab.receiveShadow=true
 root.add(slab)
 return slab
}
let occlusion
function shade(root,x,z,w,d,y=.015,alpha=.52){
 occlusion??=paint(128,(c,n)=>{
   const g=c.createRadialGradient(n*.5,n*.5,5,n*.5,n*.5,n*.5)
   for(const [a,b] of [[0,'#121113d6'],[.56,'#1915159c'],[1,'#110e0e00']])g.addColorStop(a,b)
   c.fillStyle=g;c.fillRect(0,0,n,n)
 })
 const p=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:occlusion,
    transparent:true,opacity:alpha,depthWrite:false}))
 p.rotation.x=-PI/2;p.position.set(x,y,z);root.add(p)
 return p
}
function sign(root,label,x,y,z,width,h,colour='#e5eee8',back='#243644',heading=PI,ground=false){
 const map=paint(512,(c,w,h)=>{
   c.fillStyle=back;c.fillRect(0,0,w,h)
   c.fillStyle=colour;c.strokeStyle=colour;c.lineWidth=2.5
   if(!ground)c.strokeRect(6,6,w-12,h-12)
   c.font='900 '+Math.floor(h*.63)+'px Arial, sans-serif'
   c.textAlign='center';c.textBaseline='middle';c.fillText(label,w/2,h*.53,w*.92)
 },128)
 const p=new T.Mesh(new T.PlaneGeometry(width,h),new T.MeshStandardMaterial({map,alphaTest:.22,roughness:.84}))
 if(ground)p.rotation.set(-PI/2,0,heading)
 else p.rotation.y=heading
 p.position.set(x,y,z);root.add(p);return p
}
function metal(root,albedo=.31,cast=true){
 return builder(root,new T.MeshStandardMaterial({vertexColors:true,metalness:albedo,roughness:.61}),cast)
}
function bulbs(root){
 return builder(root,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false)
}
let flare
function beacon(root,x,y,z,tint,size){
 flare??=paint(96,(c,n)=>{
   const g=c.createRadialGradient(48,48,0,48,48,48)
   for(const [d,k] of [[0,1],[.085,.88],[.24,.33],[.6,.08],[1,0]])g.addColorStop(d,'rgba(255,255,255,'+k+')')
   c.fillStyle=g;c.fillRect(0,0,n,n)
 })
 const p=new T.Sprite(new T.SpriteMaterial({map:flare,color:tint,depthWrite:false,transparent:true,
  toneMapped:false,blending:T.AdditiveBlending}))
 p.scale.set(size,size,1);p.position.set(x,y,z);root.add(p)
 return p
}

// Local +X points through the windscreen. A single contiguous mesh carries
// tyres, tread sidewalls, wheel hubs, bumpers, lamps, glass and recovery rig.
export function service(root,kind='rescue',scale=1){
 const obj=group(root),m=metal(obj),flat=kind==='lift',tender=kind==='fire'
 const colour=flat?yellow:tender?0xcc3925:ice
 m.box(black,0,.67,0,5.97,.45,2.03);m.box(colour,1.97,1.42,0,2.18,1.16,2.35)
 m.box(colour,1.73,2.59,0,2,.17,2.4)
 m.box(glass,1.73,2.14,0,1.9,.79,2.27)
 m.box(glass,2.72,2.14,0,.15,.83,2.32,0,0,.23)
 m.box(steel,3.09,.73,0,.25,.36,2.44)
 m.box(black,3.09,1.26,0,.13,.57,1.7)
 for(let j=0;j<4;j++)m.box(steel,3.16,1.09+j*.115,0,.07,.045,1.67)
 if(!flat)m.box(colour,-1.08,1.88,0,3.79,1.9,2.31)
 else m.box(steel,-1.04,1,0,4.1,.24,2.4)
 for(const s of [-1,1]){
   m.box(colour,2.64,2.14,s*1.15,.105,.96,.09,0,0,.2)
   m.box(colour,.83,2.1,s*1.15,.14,.86,.12)
   m.box(dark,2.1,2.18,s*1.4,.19,.35,.11)
   m.rod(black,[2.56,2.4,s*1.14],[2.1,2.23,s*1.4],.029)
   m.box(ivory,3.14,1.08,s*.98,.09,.29,.35)
   m.box(red,-3.02,.79,s*.89,.12,.27,.29)
   for(const x of [-2.21,-.75,1.98]){
     m.rod(black,[x,.535,.8*s],[x,.535,1.246*s],.535,.535,16,true)
     m.rod(steel,[x,.535,1.25*s],[x,.535,1.27*s],.315,.315,12,true)
     m.rod(dark,[x,.535,1.273*s],[x,.535,1.31*s],.158,.158,10,true)
   }
   m.box(tender?ivory:orange,1.97,1.56,1.19*s,2.1,.18,.034)
   if(!flat){
     m.box(tender?ivory:orange,-1.03,1.56,1.187*s,3.79,.24,.04)
     if(tender){
       for(let j=0;j<8;j++)m.box(steel,-1.03,1.82+j*.109,1.183*s,3.48,.079,.038)
       m.rod(ice,[-2.8,2.96,s],[-.04,2.96,s],.064)
     }else{
       m.box(red,-1,2.22,1.184*s,.87,.22,.04)
       m.box(red,-1,2.22,1.184*s,.22,.87,.04)
     }
   }
 }
 for(const x of [-2.2,-.75,1.98]){
   m.box(black,x,.91,0,1.29,.17,2.56)
   m.box(steel,x,.98,0,1.35,.082,2.61)
 }
 for(const s of [-1,1]){
   m.box(black,1.24,1.78,s*1.196,.21,.074,.028)
   m.box(steel,1.86,.81,s*1.24,1.81,.072,.24)
   m.box(black,1.77,2.11,s*1.176,.05,.74,.048)
   m.box(dark,1.72,2.68,s*.83,2.04,.074,.079)
   m.rod(black,[2.8,1.91,s*.14],[2.73,2.09,s*.87],.027)
   for(let j=0;j<6;j++)m.box(ivory,-2.84+.65*j,1.57,s*1.218,.32,.083,.029)
 }
 m.box(black,1.85,2.71,0,.43,.11,1.68)
 m.box(red,1.85,2.82,.46,.36,.16,.72);m.box(0x307cf7,1.85,2.82,-.46,.36,.16,.72)
 m.done()
 const a=beacon(obj,1.85,2.87,.48,0xff3510,2.27),b=beacon(obj,1.85,2.87,-.48,0x3175ff,2.24)
 shade(obj,0,0,10.3,5.4,.025,.93)
 obj.scale.setScalar(scale)
 return {obj,flash(t){a.material.opacity=.16+.81*smooth(.35,.96,sin(t*13));b.material.opacity=.1+.86*smooth(.35,.96,-sin(t*13))}}
}

// A tapered girder with diagonals, cap rails and opposing hydraulic lines.
function boom(m,x,y,z,len,w,tint=steel){
 for(const side of [-1,1]){
   for(const b of [-1,1])m.rod(tint,[x+w*side,y+.42*b,z],[x+w*side,y+.42*b,z+len],.087)
   m.rod(dark,[x+w*side,y+.52,z],[x+w*side,y+.52,z+len],.043)
   for(let j=0;j<len;j++)m.rod(tint,[x+w*side,y+(j%2?.42:-.42),z+j],[x+w*side,y+(j%2?-.42:.42),z+Math.min(len,j+1)],.054)
 }
 m.box(dark,x,y+.34,z+.5*len,w*1.96,.075,len)
}
function lattice(root,x,z,height,w,industrial=false){
 const m=metal(root),n=Math.ceil(height/(w*1.77)),dh=height/n
 for(const s of [-1,1])for(const u of [-1,1]){
   m.rod(steel,[x+w*s,0,z+w*u],[x+w*s,height,z+w*u],w*.089,w*.089,8,true)
   for(let i=0;i<n;i++){
     const c=industrial?steel:i%2?red:ice,a=[x+w*s,dh*i,z+w*u]
     m.rod(c,a,[x-w*s,dh*(i+1),z+w*u],w*.046)
     m.rod(c,a,[x+w*s,dh*(i+1),z-w*u],w*.046)
   }
 }
 for(let i=0;i<=n;i++){
   m.box(i%2?steel:dark,x,i*dh,z,2*w+.44,.16,2*w+.44)
   if(!industrial)continue
   m.box(0x3f545d,x,i*dh+.67,z,1.42*w,1.34,w)
   for(const b of [-1,1]){
     m.box(yellow,x,i*dh+.96,z+b*(w+.13),w*2+.21,.065,.065)
     for(let j=-3;j<=3;j++)m.box(yellow,x+j*w/3,i*dh+.49,z+b*(w+.13),.05,.91,.05)
   }
 }
 m.rod(ice,[x,height,z],[x,height+5.52,z],.093,.046)
 m.done()
 return beacon(root,x,height+5.52,z,0xff3a1a,3.36)
}
function lighting(root,x,z,h=19){
 const m=metal(root),lights=bulbs(root)
 m.rod(steel,[x,0,z],[x,h,z],.24,.13)
 m.box(steel,x,h,z,5.6,.57,.44)
 for(const side of [-1,1])for(let i=-2;i<=2;i++){
   m.box(dark,x+1.13*i,h,z+side*.33,1,.89,.32,side*.47)
   lights.box(ivory,x+1.13*i,h-.09,z+side*.49,.89,.73,.12,side*.47)
 }
 m.done();lights.done()
 return beacon(root,x,h,z,0xffe5bf,5.5)
}
function road(root,x,z,len,span=9,y=-.095){
 surface(root,x,z,len,span,y,'road',0x544f48,16)
 const m=metal(root,.01,false)
 for(const b of [-1,1])m.box(0xd2cdab,x,y+.014,z+b*(span*.5-.49),len,.021,.13)
 for(let i=0;i<len-8;i+=13)m.box(ivory,x-len*.5+i+4,y+.019,z,6,.018,.122)
 m.done()
}
function farm(root,x,z,scale=1){
 const pod=group(root,x,0,z),m=metal(pod)
 pod.scale.setScalar(scale)
 surface(pod,0,0,83,64,-.016,'slab',0x9aa39f)
 for(let i=-2;i<=2;i++){
   const xx=i*14
   for(const dz of [-15,11]){
     const h=dz>0?23:15,r=dz>0?4.2:5.2
     m.rod(ice,[xx,0,dz],[xx,h,dz],r,r,24,true)
     for(const y of [1,2,h-.8,h-2])m.rod(y<3?steel:red,[xx,y,dz],[xx,y+.22,dz],r+.048,r+.048,24)
     for(let j=0;j<14;j++)m.box(dark,xx-r-.19,1+1.33*j,dz,.27,.079,.7)
     m.rod(steel,[xx-r-.51,0,dz],[xx-r-.51,h+1,dz],.085)
     m.rod(steel,[xx,h+.15,dz],[xx,h+.15,dz+5.9],.254)
     m.rod(steel,[xx,0,dz+5.9],[xx,h+.15,dz+5.9],.254)
     shade(pod,xx,dz,24,22,.027)
   }
 }
 for(let i=0;i<3;i++)m.rod(i?steel:yellow,[-38,1+i*.52,24],[38,1+i*.52,24],.215)
 m.done()
}
function hall(root,x,z,n,side=1,scale=1){
 const pod=group(root,x,0,z),m=metal(pod,.27,false),e=bulbs(pod)
 pod.scale.setScalar(scale)
 pod.rotation.y=side===1?0:PI
 const w=34,d=54,h=15
 m.box(0x939c9f,0,h/2,0,w*2,h,d)
 m.box(0x34424b,0,7,-27.28,62,13,.62)
 m.box(glass,0,7,-27.61,48,12,.175)
 for(let i=-6;i<=6;i++){
   const xx=5*i
   m.box(blue,xx,7.6,-27.72,.174,12.43,.13)
   m.box(steel,xx,12.38,-27.91,4.72,1.11,.14)
   if(i%2===0)e.box(0xffdfac,xx,13.88,-28.46,2.33,.16,.24)
 }
 for(const s of [-1,1]){
   m.box(0x626e76,s*22,6.8,-28,15.5,12.08,.36)
   for(let i=0;i<9;i++)m.box(0x859197,s*22,1.4+i*1.17,-28.24,15.46,.081,.19)
   m.box(red,s*31.6,7.73,-27.69,1.3,15.4,1.4)
   m.box(0x2b424f,s*34.1,10,0,.25,2.58,d)
   for(let j=-4;j<=4;j++)m.box(steel,s*34.32,7.67,j*6.4,.53,15.35,.42)
 }
 for(let i=-8;i<8;i++){
   const a=i*.075,b=a+.075,rad=60
   const y=h+rad*(cos(a+.0375)-cos(.6)),xx=rad*sin(a+.0375)
   m.box(i%2?0xb8c4c6:0xa0afb5,xx,y,0,4.63,.5,d+3,0,0,-a-.0375)
   m.rod(0x4b6571,[rad*sin(a),h+rad*(cos(a)-cos(.6)),-28.6],[rad*sin(b),h+rad*(cos(b)-cos(.6)),-28.6],.38)
   m.box(0x4b5d66,xx,(h+y)/2,-26.61,4.5,y-h+.3,1)
   if(i%2===0)m.rod(ice,[xx,h,-27.45],[xx,y,-27.45],.18)
 }
 m.box(orange,0,14.72,-27.88,69,.75,.71)
 m.box(dark,0,16.9,-28.53,27,3.98,.59)
 reliefMaterial(m.done().material,'granite',.19);e.done()
 sign(pod,'WATA  /  '+String(n).padStart(2,'0'),0,16.95,-28.93,17,3.22)
 shade(pod,0,-23,115,48,.021,.65)
}

function grasses(root,steppe){
 const rand=seedRandom(8913),v=[],rgb=[],tint=new T.Color(),tip=new T.Color()
 const patches=steppe?6300:2900
 for(let i=0;i<patches;i++){
   const a=rand()*tau,d=steppe?2.4+rand()**1.7*99:32+56*rand()
   const x=steppe?d*cos(a):rand()*2600-480,z=steppe?d*sin(a):d*(i%2?1:-1)
   if(steppe&&Math.abs(x)<6&&z<10.6)continue
   const h=(steppe?.17:.35)+rand()**3*(steppe?.39:.85)
   const y=steppe?-.037:-.29
   const light=rand()
   tint.setHex(steppe?0x645329:0x444727)
   tip.setHex(light>.54?0xdfac55:0xa9ab4e).multiplyScalar(.5+light*.65)
   for(let j=0;j<7;j++){
     const b=rand()*tau,u=x+rand()*.65,l=z+rand()*.63
     const w=.009+rand()*.017,e=cos(b)*w,f=sin(b)*w,m=h*(.36+rand()*.83)
     v.push(u-e,y,l-f,u+e,y,l+f,u+m*(.14+sin(b)*.53),y+m,l+cos(b)*m*.52)
     rgb.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b,tip.r,tip.g,tip.b)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
 const plants=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}))
 plants.receiveShadow=true;root.add(plants);return plants
}
function tower(root,x,z){
 const m=metal(root,.32,false),signal=bulbs(root)
 m.rod(0x99a5ac,[x,0,z],[x,36,z],5,3.9,16)
 for(let i=0;i<12;i++){
   const a=i*tau/12
   m.rod(steel,[x+cos(a)*5,0,z+sin(a)*5],[x+cos(a)*4,36,z+sin(a)*4],.22)
   m.rod(whiteTone,[x+cos(a)*8.3,38,z+sin(a)*8.3],[x+cos(a)*9.7,43,z+sin(a)*9.7],.16)
 }
 for(const [y,r,h,c] of [[33,6.5,2,steel],[36,9,1,ice],[37,10,.45,red],[42.8,10.2,.85,ice],[43.65,9.84,.27,dark],[45,4.2,2.5,ice]])
   m.rod(c,[x,y,z],[x,y+h,z],r,r,12,true)
 m.rod(glass,[x,37.5,z],[x,42.83,z],8.29,9.59,12,true)
 for(const dx of [-4,0,4])m.rod(ice,[x+dx,43,z],[x+dx,53+dx,z],.12)
 signal.gem(red,x+4,57.1,z,.39,.57,.39)
 m.done();signal.done()
 const rotor=group(root,x,49,z),mast=metal(rotor)
 mast.box(ice,0,0,0,8.6,1.58,.52);mast.box(orange,0,0,.28,8.29,.84,.055);mast.done()
 return rotor
}
const whiteTone=0xd9ddd9

export function enrichAirfield(root){
 const m=metal(root,.07,false),lights=bulbs(root)
 const antenna=tower(root,860,152),rise=lattice(root,408,122,29,1.67)
 road(root,710,-105,3120,8,-.1)
 road(root,930,312,3120,10,-.079)
 surface(root,814,209,940,141,-.089,'slab',0xb1b0ab,19)
 for(let i=0;i<6;i++)hall(root,490+i*125,226,i+5,1,1.19)
 farm(root,1240,217,1.25)
 for(let i=0;i<4;i++){
   const z=31.5+i*3.61
   m.box(steel,-78,.58,z,1.9,.84,1.87)
   lights.box(i<2?red:ivory,-79,.64,z,.33,.49,1.69)
   beacon(root,-79.28,.64,z,i<2?0xff3316:0xfff4dd,2.42)
 }
 for(let x=-480;x<2200;x+=240){
   for(const b of [-1,1]){
     const z=b*30.86
     m.box(black,x,.57,z,.33,1.16,1.34)
     lights.box(0xffe6a0,x-.18,.7,z,.085,.17,.66)
   }
   sign(root,'A'+Math.round((x+720)/240)+'   09–27',x,.81,41,5.8,1.39,'#201e12','#ffd14c',-1.95)
 }
 for(let i=0;i<12;i++){
   const x=438+i*67.4
   lighting(root,x,134,15)
   m.box(yellow,x,.015,176,.13,.018,54)
   m.box(yellow,x,.018,151,46,.019,.16)
   m.box(ice,x+20,1.1,182,13.7,2.36,2.41)
   for(let k=-6;k<=6;k++)m.box(steel,x+20+k*1.03,1.12,180.75,.078,2.4,.1)
 }
 for(let i=0;i<18;i++){
   const x=103+i*12
   m.rod(steel,[x,0,134],[x,8.2,134],.216)
   m.rod(ice,[x,8,134],[x+12,8,134],.31)
   m.rod(ice,[x,4,134],[x+12,8,134],.14)
 }
 m.done();lights.done()
 grasses(root,false)
 const cars=Array.from({length:7},(_,i)=>service(root,i%3?'fire':'rescue',1.14))
 return (t)=>{
   rise.material.opacity=sin(t*4)>.58?1:.19
   antenna.rotation.y=t*1.87
   cars.forEach(({obj,flash},i)=>{
     const side=i%2?1:-1,pos=((i*713+t*(8+i%4)*side)%3060+3060)%3060
     obj.position.set(pos-670,-.11,i%3?-105+side*2.08:312+side*2.1)
     obj.rotation.y=side<0?PI:0;flash(t+i)
   })
 }
}

// Two opposing rail-guided arms. The vertical carriages hold clear during
// the flip; the inner jaws close only after stable, in-tolerance contact.
function clamps(root){
 const arms=[],base=metal(root),lamps=[]
 for(const b of [-1,1]){
   const x=9.5*b
   lamps.push(lattice(root,x,-12.4,33.6,1.92,true))
   base.box(steel,x,14,-10.16,2.36,28,.41)
   for(let i=0;i<28;i++)base.box(i%2?orange:dark,x,1.34+i*.95,-9.9,1.23,.75,.33)
   const rail=group(root,x,9,-9.59),m=metal(rail)
   m.box(dark,0,0,0,3,3.4,1.2)
   m.box(yellow,0,0,.53,2.45,2.65,1.2)
   boom(m,0,0,.91,9.15,.67,orange)
   for(const s of [-1,1])m.rod(steel,[s*.62,1,.74],[s*.62,.44,9.75],.145)
   m.done()
   const piston=group(rail,0,0,9.59),supports=metal(piston)
   supports.box(dark,-.5*b,0,0,1,.62,1.21)
   supports.box(orange,-.5*b,.28,0,1,.11,1.36)
   for(const z of [-.68,.68])supports.rod(steel,[0,-.18,z],[-b,-.18,z],.118)
   supports.done()
   const carriage=group(rail),axis=metal(carriage)
   axis.box(steel,-b*2.05,0,0,5.83,.72,1.11)
   axis.box(yellow,-b*4.73,0,0,.64,1.13,2)
   axis.box(dark,-b*5.16,0,0,.27,.82,1.45)
   for(let k=0;k<7;k++)axis.box(dark,-b*4.69,k*.143-.45,1.015,.51,.041,.025)
   axis.done()
   const lock=beacon(carriage,-4.75*b,.63,.72,orange,1.17)
   arms.push({rail,carriage,lock,b,piston})
 }
 base.box(steel,0,31.63,-12.41,19,2.48,2.44)
 base.box(dark,0,32.93,-12.41,22.77,.34,4.52)
 base.done()
 sign(root,'STARSHIP  /  01',0,31.58,-11.12,11.94,2.25,'#fff2c3','#2e3b44',0)
 return (r,t)=>{
   const grip=r.padLock||0,progress=smooth(0,.66,grip)
   for(const {rail,carriage,lock,b,piston} of arms){
     rail.position.y=mix(13.7,8.23,progress)
     const travel=(2.897-r.x*b)*grip,dz=grip*r.z
     piston.scale.x=.82+Math.hypot(travel,dz)
     piston.rotation.y=b*Math.atan2(dz,travel)
     carriage.position.set(-b*travel,0,9.59+dz)
     lock.material.color.setHex(grip===1?0x65ff98:orange)
     lock.material.opacity=grip===1?1:.65+.35*sin(7*t)
   }
   lamps.forEach(l=>l.material.opacity=.4+.6*smooth(.43,.75,sin(t*5)))
 }
}
function compound(root,towerBay){
 const m=metal(root,.16,false)
 serviceDistrict(root)
 for(const b of [-1,1]){
   road(root,0,56*b,1190,9,-.026)
   for(let j=0;j<7;j++){
     const x=j*37-145
     lighting(root,x,43*b,14+(j%2)*6)
     for(let i=0;i<9;i++){
       const v=x+i*4.09
       m.box(steel,v,1.1,b*36,.073,2.27,.09)
       m.box(yellow,v,1.89,b*36,.12,.33,.12)
     }
   }
   for(const h of [.46,1.39,2.12])m.box(steel,-24,h,b*36,310,.075,.075)
 }
 m.done()
 farm(root,-59,119);farm(root,147,-126,1.17)
 for(let j=0;j<5;j++)hall(root,j*92-168,-160,j+1,-1,1.13)
 tower(root,104,108)
 const arms=towerBay?clamps(root):null
 const trucks=Array.from({length:4},(_,i)=>service(root,i%2?'fire':'rescue'))
 return (s,t)=>{
   arms?.(s,t)
   trucks.forEach(({obj,flash},i)=>{
     const side=i%2?1:-1
     obj.position.set((i<2?112:-174)+side*2.8-smooth(1,14,s.contactAge)*(i<2?80:-124),-.02,side*54)
     obj.rotation.y=i<2?PI:0;flash(t+i*.413)
   })
 }
}

function plateau(root,meadow){
 const cool=new T.Color(meadow?0x7f764a:0x526340),warm=new T.Color(meadow?0xae855c:0xca9956)
 const flank=new T.Color(meadow?0x725537:0x5c6462)
 groundDisc(root,new T.MeshStandardMaterial({map:deckMap('loam'),aoMap:landGrain(82),vertexColors:true,roughness:1}),5,.022,(x,z)=>{
   const r=Math.hypot(x,z)
   // Filter out the short waves as vertex spacing grows. Long ridges
   // follow the same regional contour, with a lower relief on the steppe.
   const wide=fBm(x/2880-z/1750,z/1860+x/2900)
   const folds=fBm(x/684+.65*wide,z/840-.44*wide)
   const small=fBm(x/122,z/146)*(1-smooth(480,2300,r))
   const relief=.7*wide+.34*folds+.18*small
   const height=-.13+smooth(meadow?300:630,1520,r)*(28+42*folds+16*small)
     +smooth(940,6950,r)*(meadow?410:440)*(.92+1.1*relief+.24*Math.abs(fBm(x/143,z/132)))
   const tint=cool.clone().lerp(warm,clamp(.52+.89*relief+.36*small)).lerp(flank,smooth(170,570,height))
   const n=fBm(x/32+.61*folds,z/55)
   return [height,tint.multiplyScalar(.99+.36*n+.15*small),x/42,z/42]
 })
}
export function verticalField(root,star,padMap){
 plateau(root,false)
 const works=compound(root,star),ring=metal(root,.54),bulb=bulbs(root),glows=[]
 surface(root,0,0,108,82,-.055,'slab',0xa9a5a0)
 surface(root,0,0,52,52,-.018,'plate',0x85898a,7)
 const target=new T.Mesh(new T.PlaneGeometry(45,45),new T.MeshStandardMaterial({
   map:padMap(),metalness:.26,roughness:.74,bumpMap:deckMap('plate'),bumpScale:.041,
   polygonOffset:true,polygonOffsetFactor:-.26,polygonOffsetUnits:-4}))
 target.rotation.x=-PI/2;target.position.y=0;target.receiveShadow=true;root.add(target)
 for(let i=0;i<48;i++){
   const a=i*tau/48,x=23.4*cos(a),z=23.4*sin(a)
   ring.box(i%4?yellow:dark,x,.058,z,.56,.12,2.79,0,-a)
   if(i%2===0){
     bulb.gem(0xffeab2,x,.19,z,.19,.13,.19)
     glows.push(beacon(root,x,.27,z,0xffa12f,1.36))
   }
 }
 for(const x of [-32,32])for(const z of [-21,20]){
   const g=metal(root)
   g.box(steel,x,.73,z,8.1,1.46,2.42)
   g.box(orange,x,.84,z,8.18,.39,2.48)
   for(let i=0;i<18;i++)g.box(dark,x-3.66+.43*i,1.53,z,.21,.22,2.23)
   g.done()
 }
 ring.done();bulb.done()
 sign(root,star?'01  /  STARSHIP':'02  /  VTOL',0,.017,-19.21,9,1.6,'#e8e4ca','#00000000',PI,true)
 const glow=beacon(root,0,.37,0,0xffae56,18)
 return (r,t)=>{
   works(r,t)
   glows.forEach((l,i)=>l.material.opacity=.3+.7*smooth(.28,.72,cos(t*5-i*PI/3)))
   glow.material.opacity=r.landingBurn*(1-smooth(0,22,r.height))*.65
   glow.position.set(r.x,.38,r.z)
 }
}

function medevac(root){
 const body=group(root),h=metal(body),e=bulbs(body),props=group(body,0,2.16,0)
 const canopy=new T.SphereGeometry(1,24,14),p=new T.Object3D()
 function round(c,x,y,z,w,d,hgt){
   p.position.set(x,y,z);p.scale.set(w,hgt,d);p.updateMatrix();h.add(canopy,c,p.matrix)
 }
 round(ice,0,.43,0,3.53,1.23,1.4)
 round(glass,1.6,.69,0,2.08,1.249,1.04)
 round(red,0,-.03,0,3.61,1.26,.61)
 h.rod(ice,[-1.6,.7,0],[-9.07,1.79,0],.76,.24,12)
 h.box(red,-8.9,2.51,0,1.13,2.38,.26,0,0,.29)
 h.box(steel,-7.45,1.56,0,.76,.13,3.9)
 h.rod(black,[0,1.12,0],[0,2.18,0],.15)
 for(const b of [-1,1]){
   h.box(red,-.99,.71,b*1.16,.73,.19,.055)
   h.box(red,-.99,.71,b*1.16,.19,.73,.055)
   h.rod(dark,[-2.67,-1.45,b],[2.91,-1.45,b],.082)
   for(const x of [-1.36,1.04])h.rod(steel,[x,-.46,b*.5],[x,-1.45,b],.071)
   e.gem(b<0?red:0x41ff62,-7.45,1.56,b*1.91,.18,.12,.12)
 }
 const m=metal(props),aft=group(body,-8.96,2.36,.31),r=metal(aft)
 for(let j=0;j<4;j++){
   const a=j*PI/2
   m.box(black,3.54*cos(a),0,-3.54*sin(a),7.09,.062,.32,0,a)
   m.box(yellow,6.82*cos(a),0,-6.82*sin(a),.42,.08,.33,0,a)
   r.box(black,.68*cos(a),.68*sin(a),0,1.36,.13,.07,0,0,a)
 }
 m.done();r.done();h.done();e.done()
 return (t,x,z)=>{
   const a=t*.083+.72
   body.position.set(x+cos(a)*61,18+3.6*sin(.31*t),z+sin(a)*61)
   body.rotation.set(-.18,-a-PI/2,-.061,'YXZ')
   props.rotation.y=t*29;aft.rotation.z=t*63
 }
}
function stairTruck(root){
 const truck=service(root,'lift',.87),platform=group(truck.obj),m=metal(platform)
 m.box(dark,0,0,0,2.4,.15,1.92)
 m.box(steel,-1.45,-.063,0,.55,.086,1.28)
 for(let k=0;k<4;k++)m.box(yellow,-1.67+k*.114,-.017,0,.063,.023,1.26)
 for(const b of [-1,1]){
   for(let j=0;j<3;j++)m.rod(yellow,[j-1,0,.92*b],[j-1,1.16,.92*b],.037)
   for(const y of [.59,1.16])m.rod(yellow,[-1,y,.92*b],[1.2,y,.92*b],.043)
   m.rod(steel,[-2.4,-.77,.86*b],[.58,-.06,.86*b],.072)
 }
 m.done()
 return (s,t)=>{
   const f=s.ramp||0,a=smooth(.4,8,s.contactAge)
   truck.obj.rotation.y=PI/2
   truck.obj.position.set(s.x,-.011,s.z-mix(39,5.84,a))
   platform.position.set(-1.78-2.14*f,1.32-.39*f,0)
   truck.flash(t)
 }
}
export function grassField(root){
 plateau(root,true)
 const camp=fieldCamp(root),plants=grasses(root,true)
 const prairie=deckMap('loam').clone()
 const dry=new T.Color(0xb88958),sage=new T.Color(0x89804d)
 terrain(groundDetail(field(root,new T.MeshStandardMaterial({map:prairie,vertexColors:true,roughness:1}),182,182,(u,v)=>{
   const x=580*u-290,z=580*v-290,spot=fBm(x*.033,z*.037),k=fBm(x*.11,z*.09)
   const colour=dry.clone().lerp(sage,clamp(.43+spot*1.3+k*.86))
   const wash=Math.abs(sin(x*.129-z*.031+spot*2.51+k*.69))
   const shadow=smooth(7,15,Math.abs(z+79))
   const shade=1-.28*(1-shadow)*smooth(95,81,Math.abs(x))
   return [x,-.054,z,colour.multiplyScalar(shade*(.98+.57*k+(.23-.43*wash))),x/6+.13*k,z/6+.09*k]
 }),'silt',1.52,.85),286)
 const dirt=metal(root,.01,false),rand=seedRandom(699)
 for(let j=0;j<1500;j++){
   const x=(rand()-.5)*85,z=(rand()-.5)*91
   if(Math.hypot(x,z)<2.4||Math.abs(x)<6&&z> -1.6&&z<11)continue
   const s=.032+rand()**3*.15
   dirt.gem(j%2?0x807056:0x655542,x,-.047,z,s,.32*s,s*.63,0,rand()*6.3)
 }
 // When a pilot lands off-centre, clear the actual path taken by the
 // lift and recovery crew. Restore the original vegetation for the next run.
 const stones=dirt.done()
 const clearGround=[plants,stones].map(o=>{
   const p=o.geometry.attributes.position,source=p.array.slice()
   return (x,z)=>{
     p.array.set(source)
     if(x!=null)for(let i=0;i<p.count;i++){
       const dx=p.getX(i)-x,dz=p.getZ(i)-z
       if(Math.abs(dx)<3.95&&dz> -2.3&&dz<10.8)p.setY(i,-.35)
     }
     p.needsUpdate=true
   }
 })
 let parked=false
 road(root,0,-124,1480,7,-.019)
 for(let j=0;j<3;j++){
   const truck=service(root,j?'rescue':'lift',1.06)
   truck.obj.position.set(j===0?-29:j===1?-51:21,0,j===0?-56:j===1?-62:-77)
   truck.obj.rotation.y=[.38,-.62,-.17][j]
   truck.flash(j*.47)
 }
 for(const [x,z] of [[-56,-75],[-37,-75],[-13,-76],[31,-89]])shade(root,x,z,23,16,.014,.84)
 const station=group(root,68,0,-79)
 hall(station,0,0,7,-1,.59)
 sign(station,'东风着陆场   07',0,9.95,17.23,15.7,2.37,'#fefcf6','#b94323',0)
 const flash=lattice(root,18,-74,28,1.67)
 const truck=stairTruck(root),cars=Array.from({length:5},(_,j)=>service(root,j%2?'fire':'rescue',.95))
 const rotor=medevac(root)
 const mark=shade(root,0,0,4.4,4.4,-.032,.5)
 const lights=[-1,1].map(b=>beacon(root,b*1.2,.25,0,0xffb74d,4.2))
 return (r,t)=>{
   if((r.contactAge>=0)!==parked){
     parked=!parked
     for(const clear of clearGround)clear(parked?r.x:null,r.z)
   }
   camp(t);truck(r,t);rotor(t,r.x,r.z)
   const age=r.contactAge
   flash.material.opacity=.11+.89*smooth(.25,.58,sin(7*t))
   mark.position.set(r.x,-.03,r.z);mark.visible=age>=0
   lights.forEach((l,i)=>{l.position.set(r.x+(i?1:-1)*1.16,.36,r.z);l.material.opacity=r.landingBurn})
   cars.forEach(({obj,flash},j)=>{
     const side=j%2===0?1:-1,k=smooth(-3+j,8+j,age<0?-r.height/7:age)
     const x=mix(side*(121+j*18),side*(8+j*2.44),k),z=mix(-72,-4-j*4.41,k)
     obj.position.set(r.x+x,0,r.z+z);obj.rotation.y=(side>0?-2.71:-.46)
     flash(t+j*.29)
   })
 }
}

export function rescuePort(root){
 const hull=group(root),m=metal(hull),e=bulbs(hull)
 // Hospital and crane ship, sloped flare at bow, recessed stern well deck.
 const stations=[[-39,6.5],[-33,8],[-8,8.3],[14,8.26],[26,7.4],[34,5.23],[40,.11]]
 for(let i=1;i<stations.length;i++){
   const [x0,w0]=stations[i-1],[x1,w1]=stations[i],x=(x0+x1)/2,l=x1-x0
   m.box(steel,x,3.55,0,l,.5,Math.min(w0,w1)*2)
   for(const b of [-1,1]){
     const yaw=-b*Math.atan2(w1-w0,l)
     m.box(0x233a4b,x,1.42,b*(w0+w1)/2,Math.hypot(l,w1-w0)+.14,5.2,.49,0,yaw)
     m.box(orange,x,2.8,b*(w0+w1)/2,Math.hypot(l,w1-w0)+.33,.72,.52,0,yaw)
     m.rod(ice,[x0,5,b*w0],[x1,5,b*w1],.054)
     for(let j=0;j<8;j++)m.box(ice,x0+l*j/8,4.5,b*mix(w0,w1,j/8),.068,1.04,.07)
   }
 }
 m.box(dark,-39.07,1.43,0,.32,5.16,13.5)
 for(let i=0;i<3;i++){
   m.box(ice,9+i,5.44+3.02*i,0,29-i*5,3.11,13-i)
   m.box(steel,9+i,7+3.02*i,0,30.6-i*5,.18,13.9-i)
   for(const b of [-1,1]){
     for(let j=0;j<11-i*2;j++)m.box(glass,-3.02+i*3+j*2.38,5.56+i*3.02,b*(6.52-.5*i),1.91,1.25,.14)
     m.box(glass,23.65-i*1.51,5.56+i*3.02,b*2.49,.18,1.26,4.53)
   }
 }
 m.rod(ice,[8,12.9,0],[8,25.5,0],.5,.16)
 m.rod(orange,[-1,11,-1.7],[-1,15.2,-1.7],1.23,1.2,14,true)
 m.box(ice,8,19.8,0,1.1,.28,9)
 for(const b of [-1,1]){
   e.gem(b>0?0x60ff98:0xff160c,8,20,4.55*b,.17,.24,.17)
   for(let j=0;j<3;j++)m.rod(orange,[-4.1+j*5,7.2,b*7.16],[-.21+j*5,7.2,b*7.16],.68,.68,14,true)
   m.rod(yellow,[-18,3.55,b*6],[-18,14,b*6],.51,.38,12)
   if(b===1)boom(m,-18,14,0,6,.36,yellow)
   m.rod(yellow,[-18,10,b*6],[-31,18,b*5],.4)
   m.rod(black,[-31,18,b*5],[-31,6.7,b*5],.047)
   m.rod(black,[-31,18,b*5],[-18,14,b*6],.072)
   m.rod(yellow,[-18,14,b*6],[-18,14,0],.31)
   m.box(orange,-23.6,4.75,0,9.8,.4,.41)
 }
 m.box(ice,-18,14.5,0,.71,1,14)
 const radar=group(hull,8,23,0),blade=metal(radar)
 blade.box(ice,0,0,0,5.9,.52,.61);blade.done()
 m.done();e.done()
 sign(hull,'海  事  救  援    18',6,2,8.62,18,2.13,'#fff3d2','#00000000',0)
 const light=beacon(hull,8,25.65,0,red,3.77)
 const port=group(root,1148,0,277),dock=metal(port)
 for(let j=0;j<6;j++){
   const x=j*52-144
   dock.box(0x596971,x,1.71,0,53,4,96)
   dock.box(ice,x,10,23,47,12,29)
   dock.box(steel,x,15.84,23,49,1.5,30)
   for(const dx of [-13,13])dock.rod(orange,[x+dx,3,-21],[x+dx,48,-21],2.18)
   dock.rod(red,[x,47,-56],[x,47,20],1.71)
   dock.rod(dark,[x,47,-51],[x,9,-51],.26)
 }
 dock.done()
 return (r,t)=>{
   const k=smooth(-55,20,r.contactAge<0?-r.height/7:r.contactAge)
   hull.position.set(31-27*k,.31*sin(1.1*t),-98+32*k)
   hull.rotation.set(.023*sin(t*1.63),.21,.009*cos(t*.95))
   radar.rotation.y=t*1.75
   light.material.opacity=sin(t*5)>.4?.93:.23
 }
}

// Stream a windbreak as crossed alpha-tested planes; each atlas cell has a
// distinct branch network, translucent gaps and a sunlit edge, not solid hulls.
export function windbreak(root,scale=1){
 const random=seedRandom(4143)
 const leaves=document.createElement('canvas')
 leaves.width=80;leaves.height=96
 const g=leaves.getContext('2d')
 for(let i=0;i<90;i++){
   const u=random()*tau,t=31*Math.sqrt(random()),dx=t*sin(u),dy=1.34*t*cos(u)
   g.fillStyle=dy>12?'#364b29':dy< -17?'#87924f':i%2?'#5b7039':'#506534'
   g.beginPath();g.ellipse(40+dx,48+dy,random()*6+2,random()*4+3,u,0,tau);g.fill()
 }
 const map=paint(1024,c=>{
   for(let k=0;k<4;k++){
     c.save();c.translate(256*k+128,490)
     c.beginPath();c.rect(-128,-490,256,510);c.clip()
     const tree=(x,y,a,d,w,depth)=>{
       const x1=x+sin(a)*d,y1=y-cos(a)*d
       c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle='#4a3b2b';c.lineWidth=w;c.stroke()
       if(!depth){
         c.drawImage(leaves,x1-40,y1-48)
         return
       }
       tree(x1,y1,a*.61+(random()-.5)*.48,d*.81,w*.74,depth-1)
       for(const side of [-1,1])tree(x1,y1,a*.72+side*(.26+random()*.65),d*(.48+random()*.31),w*.58,depth-1)
     }
     tree(0,0,0,113,14,5)
     c.restore()
   }
 },512)
 const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.4,roughness:1,vertexColors:true})
 const grove=builder(root,material,false),matrix=new T.Object3D()
 const panes=[]
 for(let i=0;i<4;i++){
   const g=new T.PlaneGeometry(1,1),uv=g.attributes.uv
   for(let k=0;k<4;k++)uv.setX(k,(i+uv.getX(k))*.25)
   panes.push(g)
 }
 for(let i=0;i<1240*scale;i++){
   const s=i%2?-1:1,x=3000*random()-640
   const z=s*(s<0?154+random()*85:440+random()*69)
   const h=8+random()**2*11
   const tint=new T.Color().setScalar(random()*.44+.67)
   for(const turn of [0,PI/2]){
     matrix.position.set(x,h*.5-1,z);matrix.rotation.y=turn+random()*.64
     matrix.scale.set(h*.63,h,1)
     matrix.updateMatrix();grove.add(panes[i%4],tint,matrix.matrix)
   }
 }
 grove.done()
}

// Outlying propellant logistics, equipment aprons, photovoltaic farm and
// retention basins remain legible during the high oblique part of approach.
function serviceDistrict(root){
 const m=metal(root,.16,false),rnd=seedRandom(164)
 const solar=metal(root,.48,false)
 const top=0xbab8a9,lanes=0x4d5255
 for(const z of [-277,247])road(root,0,z,862,10,-.059)
 for(const x of [-431,-244,241,431]){
   m.box(lanes,x,-.115,-13,11,.12,538)
   for(let j=-22;j<20;j++)m.box(ivory,x,-.042,12.75*j,.16,.014,5.87)
 }
 surface(root,-21,-159,437,156,-.088,'slab',0xadada5,37)
 surface(root,-9,151,438,148,-.089,'slab',0xaca89b,36)
 for(let i=0;i<16;i++){
   const x=-219+27.6*i
   for(const b of [-1,1]){
     m.box(yellow,x,-.036,b*86,23.61,.019,.19)
     m.box(ivory,x+11.7,-.032,b*101,.17,.018,32)
     m.box(0x839197,x,.12,b*74,11.1,.37,.32)
   }
 }
 for(let i=0;i<13;i++){
   const x=-188+i*29
   m.box(0xaeb6ba,x,4,201,24.78,8.17,27.43)
   m.box(i%3?steel:orange,x,8.22,201,25.37,.35,28)
   m.box(dark,x,3.6,187.21,14.3,7.18,.39)
   for(let j=0;j<5;j++)m.box(ice,x+12-j*5.9,8.56,201,.3,.31,27.6)
   m.box(dark,x,8.83,205,4.47,.81,8.6)
   m.box(whiteTone,x,9.27,205,4.12,.11,8.11)
 }
 // Tanker service loop and connected pipe racks outside the hot zone.
 for(const x of [-335,333])for(const z of [-156,137]){
   surface(root,x,z,152,127,-.079,'slab',0x989c98,33)
   if(x>0&&z>0){
     for(let i=0;i<9;i++)for(let j=0;j<12;j++){
       const a=x-58+14*i,b=z-53+j*9.5
       solar.box(i%2?0x1c4160:0x163c5d,a,2.34,b,13.5,.24,6.4,.32)
       solar.box(ice,a,2.46,b,.071,.045,6.4,.32)
       solar.box(steel,a,1.18,b,.41,2.36,.41)
     }
   }else if(z<0&&x<0){
     for(let i=-1;i<=1;i++){
       m.box(0x6b756b,x+i*46,.2,z,41,.85,109)
       solar.box(0x395962,x+i*46,.75,z,37,.46,104)
     }
   }else{
     for(let i=0;i<8;i++){
       const xx=x+(i%4-1.5)*32,zz=z+(i<4?-31:31),h=9+rnd()*13
       m.rod(ice,[xx,0,zz],[xx,h,zz],11,11,24,true)
       m.rod(red,[xx,h-1.6,zz],[xx,h-.98,zz],11.06,11.06,24)
       m.rod(steel,[xx,h,zz],[xx,h+1.84,zz],11.06,1.26,24,true)
       m.rod(steel,[xx+11.11,0,zz],[xx+11.11,h+1,zz],.23)
       m.rod(steel,[xx,2.34,zz],[xx,2.34,z],.7)
     }
     for(let j=0;j<3;j++)m.rod(j===2?yellow:steel,[x-68,2.4,z+j*2],[x+68,2.4,z+j*2],.57)
   }
 }
 for(let i=0;i<97;i++){
   const x=-214+i*4.4
   m.box(steel,x,1.22,-64,.17,2.46,.17)
   m.box(steel,x,2.36,-64,.21,.2,3.82)
 }
 for(let b=0;b<4;b++)m.rod(b===2?yellow:steel,[-214,2.64,-65.25+b*.83],[211,2.64,-65.25+b*.83],.36)
 for(const b of [-1,1]){
   for(let j=0;j<8;j++){
     const x=b*(142+j*9),z=-84+rnd()*11
     m.box(j%3?steel:orange,x,1.32,z,2.64,2.66,11.33)
   }
 }
 for(let j=0;j<42;j++){
   const x=-207+j*10,z=-263
   m.box(0x384340,x,.89,z,4.77,1.83,2.24)
   m.box(rnd()<.43?top:ice,x,1.78,z,2.82,.36,2.11)
 }
 m.done();solar.done()
}
