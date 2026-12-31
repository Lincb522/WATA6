// Separate practical sets share their lighting, cast and patrol car. Distances
// are in metres, with the street running east and the station facing south.
import * as T from 'three'
import {handheld} from '../handheld.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {V,group,mesh,mat,rod,seedRandom,tau} from '../model.js'
import {glFoliageMaterial} from '../surfaceLight.js'
import {plantGroves} from './groves.js'
const ink=0x111b30,teal=0x264751,brass=0xc89755,pearl=0xe9dbc3,cyan=0x55f4ff,pink=0xff368e
const {PI,sin}=Math
export function canvasMap(w,h,draw){
 const c=document.createElement('canvas'),scale=handheld&&w>=960?.5:1
 c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale)
 const g=c.getContext('2d')
 // Preserve the artwork coordinates, including the live booking card.
 g.scale(c.width/w,c.height/h)
 draw(g,w,h)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
export function plaque(p,map,x,y,z,w,h,lit=true){
 return mesh(p,new T.PlaneGeometry(w,h),lit?new T.MeshBasicMaterial({map,toneMapped:false}):mat(0xffffff,.66,0,{map}),x,y,z,false)
}
function lettering(text,color='#fff3db',background='#111e30',wide=4){
 return canvasMap(1024,Math.round(1024/wide),(g,w,h)=>{
   g.fillStyle=background;g.fillRect(0,0,w,h)
   g.font='900 '+Math.round(.78*h)+'px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle'
   g.fillStyle=g.shadowColor=color;g.shadowBlur=handheld?9:18;g.fillText(text,w/2,h*.54,w*.94)
   g.shadowBlur=0;g.fillText(text,w/2,h*.54,w*.94)
 })
}
function batches(p){
 const blocks=[[],[]]
 const box=(c,x,y,z,w,h,d,lit=false)=>blocks[+lit].push([c,x,y,z,w,h,d])
 box.finish=()=>{
   const m=new T.Matrix4(),col=new T.Color()
   blocks.forEach((row,i)=>{
     if(!row.length)return
     const o=new T.InstancedMesh(new T.BoxGeometry(),i?new T.MeshBasicMaterial({toneMapped:false}):mat(0xffffff,.57,.13),row.length)
     o.receiveShadow=!i
     row.forEach(([c,x,y,z,w,h,d],j)=>{
       o.setMatrixAt(j,m.makeScale(w,h,d).setPosition(x,y,z))
       o.setColorAt(j,col.setHex(c))
     })
     p.add(o)
   })
 }
 return box
}
export function glowMap(){
 return canvasMap(96,96,g=>{
   const r=g.createRadialGradient(48,48,0,48,48,48)
   for(const [d,a] of [[0,1],[.09,.67],[.24,.245],[.58,.065],[1,0]])r.addColorStop(d,'rgba(255,255,255,'+a+')')
   g.fillStyle=r;g.fillRect(0,0,96,96)
 })
}
export function halo(p,map,x,y,z,r,c){
 const s=new T.Sprite(new T.SpriteMaterial({map,color:c,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
 s.scale.set(r,r*.83,1);s.position.set(x,y,z);p.add(s);return s
}
function roadSurface(p){
 const shader=Reflector.ReflectorShader
 const floor=new Reflector(new T.PlaneGeometry(180,78),{
   textureWidth:handheld?320:512,textureHeight:handheld?180:288,multisample:0,clipBias:.002,shader:{...shader,
    vertexShader:'varying vec2 road;\n'+shader.vertexShader.replace('vUv =','road = position.xy; vUv ='),
    fragmentShader:'varying vec2 road;\n'+shader.fragmentShader.replace(
      'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
      `float grain=fract(sin(dot(floor(road*127.),vec2(42.35,32.21)))*18513.492);
       float rip=fract(sin(dot(floor(road*vec2(12.,97.)),vec2(2.367,1.824)))*16293.);
       vec2 uv=vUv.xy/vUv.w+vec2(.002,.009)*(grain+rip-1.);
       vec3 reflection=texture2D(tDiffuse,uv).rgb;
       reflection+=texture2D(tDiffuse,uv+vec2(.001,.009)).rgb;
       reflection+=texture2D(tDiffuse,uv-vec2(.002,.007)).rgb;
       vec3 tar=vec3(.037,.041,.072)*(.44+.62*grain+.27*rip);
       gl_FragColor=vec4(tar+reflection*(.054+.043*rip),1.);`)
   }})
 floor.rotation.x=-PI/2;p.add(floor)
}
function exterior(p,map){
 const rng=seedRandom(724),box=batches(p),palms=[]
 const sky=canvasMap(16,512,(g,w,h)=>{
   const k=g.createLinearGradient(0,0,0,h)
   for(const [t,color] of [[0,'#141735'],[.33,'#273479'],[.43,'#a05ba3'],[.47,'#fb789a'],[.49,'#ffaf85'],[.515,'#ba5a85'],[1,'#151b34']])k.addColorStop(t,color)
   g.fillStyle=k;g.fillRect(0,0,w,h)
 })
 mesh(p,new T.SphereGeometry(155,40,28),new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false}),0,0,0,false)
 roadSurface(p)
 for(let i=-16;i<=16;i++){
   const x=i*5.5,h=6+rng()*24
   box(0x353452,x,h/2,-33-rng()*9,5.6,h,5)
   for(let j=0;j<h-2;j+=2.05)for(let k=0;k<3;k++)if(rng()>.39)box(rng()>.47?0xf1af87:0x8ca0d0,x-1.5+1.5*k,j+1,-30,.66,.49,.11,true)
   box(0xe2b781,x,.008,2.6,3.35,.008,.09)
 }
 box(0xbfc1c7,0,.06,-5.37,120,.12,3)
 box(0xffd1a7,0,.045,-3.83,120,.105,.16)
 box(0xffe6cc,0,.011,-3.35,120,.008,.089)
 const lounge=canvasMap(1024,384,(g,w,h)=>{
   const k=g.createLinearGradient(0,0,0,h)
   k.addColorStop(0,'#2e2449');k.addColorStop(.47,'#87546a');k.addColorStop(.83,'#3d2446');k.addColorStop(1,'#191e38')
   g.fillStyle=k;g.fillRect(0,0,w,h)
   for(let j=0;j<9;j++){
     const x=70+j*118
     g.fillStyle='#291d38';g.fillRect(x-2,0,4,90)
     g.shadowColor='#fc9274';g.shadowBlur=24;g.fillStyle='#ffda9d'
     g.fillRect(x-14,88,29,10);g.shadowBlur=0
     g.fillStyle='#362745';g.fillRect(x-47,124,84,116)
     for(let i=0;i<27;i++){
       g.fillStyle=i%3?'#bf816a':'#89aec7'
       g.fillRect(x-42+i%9*9,138+31*Math.floor(i/9),5,6+17*rng())
     }
   }
   g.fillStyle='#f19387';g.fillRect(0,227,w,5);g.fillStyle='#221c37';g.fillRect(0,232,w,49)
   for(let j=0;j<11;j++){
     g.fillRect(j*99-25,263,50,13);g.fillRect(j*99-2,267,4,82)
   }
   for(let j=0;j<13;j++){
     g.fillStyle='#161730';g.fillRect(83*j,0,7,h)
     g.fillStyle='#89608b';g.fillRect(83*j+7,0,1,h)
   }
 })
 const titles=['PALMA','BISCAYNE','GLOW','SOL  76','LAGOON','AZURA']
 for(let i=-1;i<=4;i++){
   const x=i*13,h=5.66+2.72*(i%2===0?0:1),c=i%2?pink:cyan
   box(i%2?0x794868:0x385973,x,h/2,-10,12.76,h,5)
   for(let j=0;j<3;j++)box(c,x,h-.19*j,-7.38,12.85,.055,.12,true)
   for(let j=0;j<5;j++){
     box(0x101a3e,x+j*2.44-4.88,1.52,-7.39,2.16,2.91,.06)
     for(let k=4;k<h-.4;k+=2.47){
       box(rng()>.4?0xefaa80:0x1a2140,x+j*2.44-4.88,k,-7.38,1.82,1.48,.08,true)
       box(ink,x+j*2.44-4.88,k,-7.28,.06,1.58,.12)
     }
   }
   plaque(p,lounge,x,1.499,-7.25,11.93,2.757)
   box(ink,x,3.01,-6.75,12.99,.259,1.8)
   box(c,x,3.01,-5.804,12.94,.081,.09,true)
   plaque(p,lettering(titles[i+1],i%2?'#ff7cbc':'#79efff','#16233f',5),x,3.495,-6.04,4.3,.78)
   for(const k of [-4.8,4.8]){
     box(c,x+k,1.59,-6,.085,2.87,.085,true)
     halo(p,map,x+k,2.97,-5.73,1.68,c)
   }
 }
 for(let i=-3;i<8;i++){
   const x=i*6.5-2.8
   palms.push({x,y:.1,z:-4.84,s:.84+rng()*.38,a:i*.93,l:1,g:1,b:1})
   for(let k=0;k<4;k++)box(k?cyan:pink,x,1.42+.19*k,-4.84,.405,.048,.402,true)
 }
 box.finish()
 const trees=plantGroves(p,[palms],null,()=>.1,glFoliageMaterial)
 trees.stream(0,0,0,1500,()=>true)
 return t=>trees.sway(t,.53)
}
function seal(){
 return canvasMap(512,512,(g,w,h)=>{
   g.translate(w/2,h/2);g.fillStyle='#142435';g.fillRect(-256,-256,w,h)
   for(const [r,line] of [[238,6],[219,3],[162,3]]){
     g.beginPath();g.arc(0,0,r,0,tau);g.strokeStyle='#d9ba77';g.lineWidth=line;g.stroke()
   }
   g.fillStyle='#ffe398';g.beginPath()
   for(let i=0;i<14;i++){const a=i*PI/7-PI*.5,r=i%2?92:148;g.lineTo(Math.cos(a)*r,sin(a)*r)}
   g.fill()
   g.fillStyle='#134060';g.beginPath();g.arc(0,0,71,0,tau);g.fill()
   g.textBaseline='middle';g.textAlign='center';g.fillStyle='#ffe7a9';g.font='900 76px Arial';g.fillText('06',0,5)
   const text='OCEAN  BAY   •   POLICE   •   WATA  6   •   '
   g.font='bold 27px Arial'
   for(let i=0;i<text.length;i++){
     g.save();g.rotate(i*tau/text.length);g.fillText(text[i],0,-189);g.restore()
   }
 })
}
function station(p,shield,map){
 const box=batches(p),doors=[]
 const pavement=mat(0x64727a,.47)
 mesh(p,new T.BoxGeometry(42,.12,25),pavement,0,-.06,2,false)
 box(0x49516a,0,4,-9.25,29,8,1)
 box(ink,0,5.56,-3.26,17,4.4,1.62)
 // The doors reveal an actual lit passage to the front desk.
 for(const side of [-1,1]){
   box(0x385463,side*3.2,1.72,-5.46,.34,3.56,6.06)
   box(0xc6a15e,side*2.99,1.31,-5.46,.12,.05,6.1)
   for(let j=0;j<4;j++){
     box(0x223947,side*2.98,1.3,-3.86-1.17*j,.07,2.65,.92)
     box(0xffdf99,side*2.93,2.54,-3.86-1.17*j,.05,.056,.73,true)
   }
 }
 for(let j=0;j<5;j++)box(0xeaffff,0,3.24,-3.15-j*1.14,2.55,.05,.25,true)
 box(0x466d76,0,1.72,-8.12,6.2,3.65,.24)
 box(ink,0,.58,-7.16,4.9,1.16,.74)
 box(brass,0,1.14,-7.16,5.07,.044,.85)
 plaque(p,shield,0,2.053,-7.96,1.44,1.44)
 plaque(p,lettering('B O O K I N G','#eeeacf','#132438',7),0,.697,-6.77,1.55,.24)

 for(const s of [-1,1]){
   box(0x8a8b8f,s*6.6,3.8,-2.41,5.9,7.6,1.49)
   for(let i=0;i<6;i++)box(0x333b50,s*(4.07+i*.89),3.6,-1.58,.073,7.2,.38)
   box(0x1e4855,s*2.89,1.71,-2.23,1.21,3.33,.14)
   box(cyan,s*3.6,2.35,-2.15,.062,4.7,.21,true)
   const door=group(p,s*1.08,0,-2.21)
   doors.push(door)
   const d=batches(door)
   d(0x25475b,0,1.68,0,2.107,3.36,.072)
   d(0x82b6b9,0,1.39,.044,2.096,.25,.024)
   for(const a of [-1,1])d(brass,a*1.03,1.68,.044,.055,3.37,.055)
   d(brass,-.78*s,1.36,.126,.049,.85,.054);d.finish()
   box(0x194353,s*4.15,.33,-.03,1.32,.66,1.55)
   for(let i=0;i<21;i++){
     const a=2.4*i
     rod(p,mat(i%2?0x388367:0x1c604c),[s*4.15,.55,0],[s*4.15+sin(a)*.88,.98+.56*Math.cos(a*.71),Math.cos(a)*.84],.15,.012,6)
   }
   for(let j=0;j<3;j++)box(0xffd6a7,s*(1.12+j),3.14,-1.31,.55,.014,.36,true)
   halo(p,map,s*2.6,3.16,-1.24,1.2,0xffdda7)
 }
 box(ink,0,3.35,-1.72,7.32,.33,2.16)
 box(0xfff5cf,0,3.323,-.626,7.24,.065,.05,true)
 box(0x172b3c,0,4.31,-2.02,8.21,1.62,.51)
 plaque(p,shield,-3.1,4.33,-1.74,1.12,1.12)
 plaque(p,lettering('OCEAN  BAY   POLICE','#fff3cc','#142435',5.4),.6,4.43,-1.74,5.56,.77)
 plaque(p,lettering(' P R E C I N C T     /     0 6 ','#8bebef','#142435',13),.61,3.915,-1.74,4.2,.294)
 box(0xffdfa4,0,5.11,-1.7,8.22,.037,.04,true)
 for(let i=-14;i<=14;i++)box(0x303d46,i*.91,.001,2,.008,.001,16)
 for(let i=0;i<10;i++)box(0x34404b,0,.002,i*1.1-2,26,.001,.009)
 box.finish()
 return f=>doors.forEach((d,i)=>{d.position.x=(i?1:-1)*(1.08+f*1.98)})
}
function records(p,shield){
 const box=batches(p)
 box(0x283641,0,-.054,0,12,.094,12)
 box(0x61757a,0,1.96,-2.94,12,3.92,.23)
 box(0x607479,-4.6,1.96,0,.25,3.92,7)
 box(0x172e38,0,.65,-2.77,12,1.3,.13)
 box(0xcda365,0,1.31,-2.68,12,.042,.045)
 for(let i=-3;i<=3;i++){
   const x=i*.98
   box(ink,x,2.16,-2.751,.95,1.24,.11)
   for(let j=0;j<11;j++)box(0x608fa4,x,1.605+j*.112,-2.678,.91,.067,.035,true)
 }
 box(ink,-1.55,2.03,-2.57,1.68,1.68,.19)
 plaque(p,shield,-1.55,2.03,-2.46,1.64,1.64)
 box(0x182d37,0,.53,-.19,3.96,1.06,.8)
 box(0x925938,0,1.061,-.19,4.12,.085,.98)
 box(brass,0,.87,.22,3.87,.025,.019)
 for(let i=0;i<34;i++)box(0x604334,-1.84+.111*i,.42,.22,.083,.79,.02)
 for(let i=0;i<3;i++)box(pearl,.14+.065*i,1.111+.011*i,-.194,.365,.012,.333)
 box(0x273439,-.84,1.115,-.173,.45,.024,.35)
 box(0x5cfcdc,-.84,1.134,-.173,.34,.015,.23,true)
 box(ink,1.315,1.26,-.359,.066,.36,.08)
 box(ink,1.315,1.46,-.332,.866,.536,.072)
 box(0x45616b,1.315,1.47,-.291,.32,.085,.012)
 box(0x313d4f,1.315,1.123,-.5,.62,.034,.167)
 box(0x0d2531,-1.174,1.225,.16,.67,.229,.077)
 plaque(p,lettering('BOOKING  06','#fddba2','#1c2836',4.7),-1.174,1.225,.203,.655,.15)
 for(let j=0;j<3;j++){
   box(ink,-4.21,1.15,-1.42+j*.96,.61,2.3,.87)
   for(let k=0;k<5;k++){
     box(0x3e575c,-3.875,.249+.446*k,-1.42+j*.96,.08,.412,.83)
     box(brass,-3.821,.249+.446*k,-1.42+j*.96,.05,.05,.29)
   }
 }
 for(let k=-2;k<3;k++)box(0xd4faff,k*1.6,3.005,-.64,1.22,.071,.66,true)
 box.finish()
 const paper=plaque(p,canvasMap(384,328,(g,w,h)=>{
   g.fillStyle='#fff5df';g.fillRect(0,0,w,h)
   g.fillStyle='#2a3736';g.font='bold 30px Arial';g.fillText('POLICE     /     06',36,48)
   for(let j=0;j<8;j++)g.fillRect(36,72+j*27,w-72,2)
 }),.27,1.142,-.194,.36,.32,false);paper.rotation.x=-PI*.5
 const imprint=plaque(p,lettering('FILED','#712734','#cf8263',3),.255,1.143,-.211,.153,.04,false)
 imprint.rotation.x=-PI*.5
 const press=group(p,.16,1.153,-.232)
 const handle=batches(press)
 handle(ink,0,0,0,.183,.068,.103);handle(brass,0,.05,0,.147,.03,.091)
 handle(ink,0,.101,0,.076,.092,.067);handle.finish()
 return (y,t)=>{press.position.y=1.177+y;imprint.visible=t>11.65}
}
function portrait(p,shield){
 const box=batches(p)
 box(0x1f3541,0,1.6,-1.75,12,5,.3)
 const chart=canvasMap(2048,1024,(g,w,h)=>{
   g.fillStyle='#d6d9c7';g.fillRect(0,0,w,h)
   g.fillStyle='#adb8af'
   for(let j=0;j<13000;j++)g.fillRect(Math.random()*w,Math.random()*h,1.2,1.2)
   g.textBaseline='middle';g.textAlign='center'
   for(let i=0;i<30;i++){
     const y=h-i*h/30
     g.fillStyle=i%5?'#69787a':'#283c46'
     g.fillRect(0,y,w,i%5?2:6)
     if(!(i%2)){
       g.font='bold 24px monospace'
       for(const x of [640,1408]){
         g.fillStyle='#d6d9c7';g.fillRect(x-44,y-14,88,30)
         g.fillStyle='#223846';g.fillText(i*10,x,y+3)
       }
     }
   }
 })
 plaque(p,chart,0,1.5,-1.55,6,3,false)
 for(const side of [-1,1]){
   box(ink,2.03*side,1.6,-1.49,.14,3.21,.22)
   box(0xe9ffff,2.03*side,1.6,-1.35,.041,2.89,.054,true)
   box(teal,2.85*side,1.6,-1.47,1.502,3.28,.21)
   plaque(p,shield,side*2.86,1.83,-1.34,.94,.94)
 }
 box(ink,0,2.829,-1.38,3.92,.309,.076)
 plaque(p,lettering('O C E A N   B A Y    •    P D    0 6','#ffde9e','#132438',13),0,2.829,-1.33,3.77,.265)
 box(0x1b2b36,0,.07,-1.4,6,.14,.13)
 box(0x44515a,0,-.05,0,18,.1,12)
 box.finish()
}
export function custodySets(scene){
 const map=glowMap(),shield=seal()
 const groups=['Boulevard','Station','Booking','Portrait'].map(name=>{
   const obj=group(scene);obj.name=name;return obj
 })
 const palms=exterior(groups[0],map),doors=station(groups[1],shield,map),press=records(groups[2],shield)
 portrait(groups[3],shield)
 function release(){
   const maps=new Set()
   for(const g of groups)g.traverse(o=>{
     if(o.isReflector)o.getRenderTarget().dispose()
     if(o.material?.map?.isCanvasTexture)maps.add(o.material.map)
   })
   for(const texture of maps)texture.dispose()
 }
 return {map,release,show(i,t,position){
   groups.forEach((g,j)=>g.visible=i===j)
   if(i===0)palms(t)
   if(i===1)doors(position)
   if(i===2)press(position,t)
 }}
}
