import * as T from 'three'
import {stageY} from './practiceGame.js'

const {PI,sin,min,max}=Math
function paint(width,height,draw){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 draw(c.getContext('2d'),width,height)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function label(ctx,x,y,text,size,color,align='center'){
 ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle'
 ctx.font='900 '+size+'px Arial, sans-serif';ctx.fillText(text,x,y)
}
function grain(ctx,w,h,intensity){
 const im=ctx.getImageData(0,0,w,h),p=im.data
 let seed=19292
 for(let i=0;i<p.length;i+=4){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0
   const v=intensity*(seed/4294967296-.47)
   p[i]+=v;p[i+1]+=v;p[i+2]+=v
 }
 ctx.putImageData(im,0,0)
}
function rubber(ctx,w,h){
 const fill=ctx.createLinearGradient(0,0,w,0)
 for(const [x,c] of [[0,'#0a121e'],[.1,'#203846'],[.24,'#3b4b5d'],[.5,'#334259'],[.76,'#464453'],[.91,'#443943'],[1,'#0b101c']])fill.addColorStop(x,c)
 ctx.fillStyle=fill;ctx.fillRect(0,0,w,h)
 // Diffuse reflections of the strip fixtures in the worn resin floor.
 for(let i=0;i<10;i++){
   const y=150+i*195,halo=ctx.createLinearGradient(0,y-96,0,y+96)
   halo.addColorStop(0,'#def6ff00');halo.addColorStop(.5,'#adeeff22');halo.addColorStop(1,'#def6ff00')
   ctx.fillStyle=halo;ctx.fillRect(0,y-96,w,192)
 }
 for(let j=0;j<h;j+=64)for(let i=0;i<w;i+=64){
   ctx.fillStyle='#1415267f';ctx.fillRect(i,j,64,1);ctx.fillRect(i,j,1,64)
   ctx.fillStyle=(i+j)%128===0?'#e3ffff03':'#16061e0a';ctx.fillRect(i,j,64,64)
 }
 const origin=1536
 for(let i=-1;i<=1;i++){
   const x=w/2+i*262.4
   ctx.fillStyle='#15182780';ctx.fillRect(x-105,32,210,h-64)
   ctx.fillStyle='#c9dfff70'
   for(let j=0;j<22;j++)ctx.fillRect(x-2,origin-j*64-24,4,20)
   for(let j=5;j<=20;j+=5){
     const y=origin-j*64
     ctx.fillStyle='#b6dfffa0';ctx.fillRect(x-104,y,208,2)
     label(ctx,x-87,y+17,String(j),19,'#b6dfffa0')
   }
   label(ctx,x,origin-85,'0'+(i+2),64,'#ccdbea75')
   for(let s of [-1,1]){
     ctx.fillStyle='#a8cbe95a';ctx.fillRect(x+s*110,36,3,h-64)
   }
 }
 ctx.fillStyle='#ffb654';ctx.fillRect(32,origin-25,w-64,6)
 for(let i=24;i<w-30;i+=24){
   ctx.fillStyle='#ffb654ad';ctx.beginPath();ctx.moveTo(i,origin-44);ctx.lineTo(i+9,origin-44)
   ctx.lineTo(i+19,origin-32);ctx.lineTo(i+10,origin-32);ctx.fill()
 }
 label(ctx,w/2,origin+108,'W  A  T  A    /    0  6',42,'#abc6d8aa')
 grain(ctx,w,h,18)
}
function bulkhead(ctx,w,h){
 ctx.fillStyle='#101927';ctx.fillRect(0,0,w,h)
 for(let i=0;i<32;i++)for(let j=0;j<8;j++){
   const x=i*32,y=j*32,g=ctx.createLinearGradient(0,y,0,y+32)
   g.addColorStop(0,'#364252');g.addColorStop(.22,'#253447');g.addColorStop(1,'#101829')
   ctx.fillStyle=g;ctx.fillRect(x+1,y+1,30,30)
   ctx.fillStyle='#0d1621';for(let n=2;n<31;n+=4)ctx.fillRect(x+n,y+2,2,27)
 }
 ctx.fillStyle='#121827';ctx.fillRect(0,38,w,78)
 for(let i=0;i<w;i+=23){
   ctx.fillStyle='#df4567';ctx.fillRect(i,111,14,3)
 }
 label(ctx,512,78,'WATA6    /    TRAINING DIVISION',38,'#faf5df')
 grain(ctx,w,h,11)
}
function face(ctx,w,h){
 const r=w/2
 for(let i=10;i>=1;i--){
   ctx.beginPath();ctx.arc(r,r,r*i*.1,0,PI*2)
   ctx.fillStyle=i<3?'#ffe3a2':i<5?'#f6524d':i<9?'#1a2436':'#ebeada'
   ctx.fill();ctx.strokeStyle=i<5?'#912b33':'#718195';ctx.lineWidth=2;ctx.stroke()
   if(i>2)for(let s of [-1,1])label(ctx,r+s*(i-.5)*r*.1,r,String(11-i),14,i<9?'white':'#172337')
 }
 ctx.strokeStyle='#171d29';ctx.lineWidth=3;ctx.beginPath();ctx.arc(r,r,7,0,PI*2);ctx.stroke()
 grain(ctx,w,h,10)
}
// Geometry is shared across attempts and all weapon families. Static
// architecture is batched into two instance buffers and a few textured quads.
export function rangeArt(scene){
 const room=new T.Group()
 room.name='WATA6 / training hall';room.visible=false;scene.add(room)
 room.position.y=stageY
 const boxes=[[],[]]
 const add=(x,y,z,w,h,l,color,lit=0,rx=0,rz=0)=>boxes[lit].push([x,y,z,w,h,l,color,rx,rz])
 const solid=(g,geo,color,x=0,y=0,z=0,basic=false)=>{
   const mat=basic?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.59,metalness:.24})
   const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);return m
 }
 const textPlane=(parent,w,h,x,y,z,tex,a=-PI/2)=>{
   const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
   p.position.set(x,y,z);p.rotation.y=a;parent.add(p);return p
 }
 const floor=textPlane(room,16,32,8,0,0,paint(1024,2048,rubber))
 floor.geometry.rotateX(-PI/2)
 textPlane(room,16,5.8,23.92,2.9,0,paint(1024,256,bulkhead))
 textPlane(room,16,5.8,-7.92,2.9,0,paint(1024,256,bulkhead),PI/2)
 add(8,5.95,0,32,.3,16,0x182030)
 for(let i=0;i<27;i++){
   const x=-7+i*1.16
   add(x,5.54,0,.18,.46,16,0x243243)
   add(x,5.32,0,.08,.047,16,0x5d6f83)
   if(i%3===0){
     for(const z of [-5.8,0,5.8]){
       add(x,5.19,z,.48,.22,3.35,0x101a2a)
       add(x,5.061,z,.33,.06,3.2,0xddefff,1)
     }
   }
 }
 for(let side of [-1,1]){
   const border=side<0?0x5ae4ec:0xff536f
   add(8,2.9,side*8,32,5.8,.28,0x202f44)
   add(8,.1,side*7.7,32,.2,.54,0x1b2a39)
   add(8,.223,side*7.56,32,.035,.23,border,1)
   for(let j=0;j<16;j++){
     const x=-7+j*2
     add(x,2.96,7.82*side,1.93,5.48,.17,j%2?0x35465b:0x3a4c63)
     add(x,.9,7.71*side,1.94,1.58,.11,0x212c3f)
     add(x,1.89,7.7*side,1.92,.15,.16,0x889aae)
     add(x,1.91,7.61*side,1.87,.06,.05,border,1)
     add(x,4.22,7.66*side,1.93,1.16,.19,0x101822)
     for(let n=0;n<8;n++)add(x-.83+n*.234,4.22,7.52*side,.107,1.05,.097,0x434e5b)
     if(j%2===0){
       add(x-.97,2.85,7.45*side,.32,5.68,.68,0x1b2539)
       add(x-.97,2.46,7.08*side,.093,3.45,.055,border,1)
       add(x-.97,4.85,6.87*side,.22,1.83,.29,0x47586a,0,side*.79)
     }
   }
   // Equipment cabinets in the back corners.
   for(let j=0;j<4;j++){
     const x=-6.9+j*.92
     add(x,1.08,side*6.84,.91,2.16,1,0x121d28)
     add(x,1.08,side*6.31,.84,2.02,.09,0x465569)
     for(let n=0;n<5;n++)add(x,1.9-.06*n,6.25*side,.61,.028,.05,0x141826)
     add(x+.26,1.1,6.2*side,.07,.33,.1,0x91aaaa)
   }
 }
 for(const sign of [-1,0,1]){
   const z=sign*4.1
   for(const side of [-1,1]){
     add(10.5,4.76,z+side*1.38,23,.16,.13,0x0f1924)
     add(10.5,4.646,z+side*1.38,23,.042,.067,0x84a9c8,1)
   }
   const hue=['#78dde0','#ffc986','#ff7592'][sign+1]
   const tex=paint(384,144,(ctx,w,h)=>{
     ctx.fillStyle='#0b1320';ctx.fillRect(0,0,w,h)
     ctx.fillStyle=hue;ctx.fillRect(0,h-9,w,9)
     label(ctx,70,65,'0'+(sign+2),75,'white')
     label(ctx,259,66,[6,10,16][sign+1]+' M',43,hue)
   })
   add(8.58,4.21,z,.39,.93,2.52,0x101724)
   textPlane(room,2.34,.85,8.365,4.21,z,tex)
   add(22.9,.64,z,1.7,1.36,4.031,0x26303b,0,0,-.18)
   add(22.02,1.21,z,.11,.075,4.014,0xffac51,1)
 }
 for(let n=0;n<2;n++){
   const mat=n?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.63,metalness:.24})
   const inst=new T.InstancedMesh(new T.BoxGeometry(),mat,boxes[n].length)
   const tmp=new T.Object3D()
   boxes[n].forEach(([x,y,z,w,h,l,color,rx,rz],i)=>{
     tmp.position.set(x,y,z);tmp.rotation.set(rx,0,rz);tmp.scale.set(w,h,l);tmp.updateMatrix()
     inst.setMatrixAt(i,tmp.matrix);inst.setColorAt(i,new T.Color(color))
   })
   room.add(inst)
 }
 const targetMap=paint(512,512,face)
 const plates=Array.from({length:3},(_,i)=>{
   const g=new T.Group();room.add(g)
   const bolt=solid(g,new T.CylinderGeometry(.674,.674,.108,48),0x222e3d)
   bolt.rotation.z=PI/2
   const ring=solid(g,new T.TorusGeometry(.644,.025,8,48),0xffbf5e,-.057,0,0,true)
   ring.rotation.y=-PI/2
   const disk=new T.Mesh(new T.CircleGeometry(.61,64),new T.MeshBasicMaterial({map:targetMap}))
   disk.position.x=-.059;disk.rotation.y=-PI/2;g.add(disk)
   const cord=solid(room,new T.BoxGeometry(.037,1,.043),0x4a6370)
   solid(g,new T.BoxGeometry(.1,.18,.23),0xb0bcc8,.02,.67,0)
   const pivot=solid(g,new T.TorusGeometry(.092,.018,7,20),0x393e47,.047,.765,0)
   pivot.rotation.y=-PI/2
   const indicator=solid(g,new T.BoxGeometry(.041,.072,.157),0xffbd63,-.034,.716,0,true)
   const trolley=solid(room,new T.BoxGeometry(.27,.165,2.88),0x586274)
   const tag=solid(room,new T.BoxGeometry(.08,.11,.49),0xffcf6c,0,0,0,true)
   const scars=new T.InstancedMesh(new T.CircleGeometry(1,9),new T.MeshBasicMaterial({color:0x201221}),20)
   g.add(scars);scars.count=0;scars.frustumCulled=false
   const shade=solid(room,new T.CircleGeometry(.63,22),0x161829,0,.009,0,true)
   shade.rotation.x=-PI/2;shade.scale.y=.39
   let last=-10,pin=0
   function stamp(time,dy,dz){
     const size=.021
     scars.setMatrixAt(pin,new T.Matrix4().makeRotationY(-PI/2).scale(new T.Vector3(size,size,size)).setPosition(-.068,dy,dz))
     scars.count=max(pin+1,scars.count)
     scars.instanceMatrix.needsUpdate=true;pin=(pin+1)%20
     last=time
   }
   function move(p,state){
     const a=state.age-last
     const x=p.x,y=p.y,z=p.z,scale=p.radius/.61
     const bright=state.active===i,on=bright||state.active<0
     const color=a<.21?0x79ffac:bright?0xffd345:on?[0x79eeee,0xffb658,0xff6082][i]:0x465169
     ring.material.color.setHex(color);tag.material.color.setHex(color);indicator.material.color.setHex(color)
     disk.material.color.setScalar(on?1:.18)
     ring.scale.setScalar(bright?1+.047*(.5+.5*sin(state.age*8)):1)
     g.position.set(x,y,z);g.scale.setScalar(scale)
     shade.position.set(x,.008,z);shade.scale.x=scale
     const reach=4.66-y-.786*scale
     cord.scale.y=reach;cord.position.set(x+.042,4.66-reach*.5,z)
     trolley.position.set(x,4.59,state.near?(i-1)*2.54:(i-1)*4.1)
     tag.position.set(x-.16,4.59,z)
   }
   return {move,stamp,reset(){scars.count=0;last=-10;pin=0}}
 })
 return {room,plates}
}
