import * as T from 'three'
import {makeRoadTrees} from './roadTrees.js'
export {makeRoadTrees}
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'
import {pointOn} from './roadGraph.js'
import {origin,offset} from './geoid.js'

const {sin,cos,PI,floor,abs}=Math
const steel=0x96a5ab,chalk=0xece6d6,clay=0xad5639,ink=0x26323b,slate=0x404953,wood=0x78402c,
      windowTint=0x335164,amber=0xffae29,red=0xbf3932,green=0x126552
function signMap(name,text,tone){
 const c=canvas(768,256)
 if(!c)return texture(null)
 c.width=768;c.height=256
 const g=c.getContext('2d')
 g.fillStyle=tone;g.fillRect(0,0,768,256)
 g.strokeStyle='#fffde7';g.lineWidth=5;g.strokeRect(10,10,748,236)
 g.fillStyle='#fff';g.font='800 92px system-ui';g.textAlign='center';g.textBaseline='middle'
 g.fillText(name,384,94,660)
 g.fillStyle='#ffda8f';g.font='bold 48px system-ui';g.fillText(text,384,192,680)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}
export function sign(group,name,text,x,y,z,a,width,tone='#146353'){
 if(typeof document==="undefined")return
 const map=signMap(name,text,tone)
 const mesh=new T.Mesh(new T.PlaneGeometry(width,width/3),new T.MeshBasicMaterial({map}))
 mesh.name=name;mesh.rotation.y=a;mesh.position.set(x,y,z)
 mesh.userData.own=true
 group.add(mesh)
}

const marine=0x123948,jade=0x077a70,cream=0xf7f2df,brass=0xe9ac4b,ruby=0xd33a2b,blue=0x187a97
const lightMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
const shadowMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
 polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
const panels={
 prices:[0,0,384,768],mark:[384,0,1152,192],mart:[384,192,576,192],food:[960,192,576,192],
 coffee:[384,384,576,192],care:[960,384,576,192],display:[384,576,320,192],
 pump:[704,576,320,192],charge:[1024,576,512,192],
 stock:[0,768,768,256],door:[768,768,384,256],window:[1152,768,384,256]
}
let retailMaterial
function canvas(w,h){
 if(typeof document!=='undefined'){
   const c=document.createElement('canvas')
   c.width=w;c.height=h
   return c
 }
 if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h)
}
function texture(c){
 if(!c){
   const map=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
   map.needsUpdate=true
   return map
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
// Original roadside brand, one shared atlas. Prices are decorative game
// values, not a source of current retail prices or live service data.
function paintShop(){
 const c=canvas(1536,1024)
 if(!c)return texture(null)
 const g=c.getContext('2d')
 g.textBaseline='middle';g.textAlign='center'
 const rect=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)}
 const word=(s,x,y,size,width,color='#fff7df',font='system-ui')=>{
   g.fillStyle=color;g.font='900 '+size+'px '+font;g.fillText(s,x,y,width)
 }
 function logo(x,y,s){
   g.save();g.translate(x,y);g.scale(s,s);g.transform(1,0,-.18,1,0,0)
   g.lineWidth=15;g.strokeStyle='#f7fff2';g.lineJoin='round'
   g.beginPath();g.moveTo(-51,-36);g.lineTo(-26,36);g.lineTo(0,-3);g.lineTo(25,36);g.lineTo(51,-36);g.stroke()
   g.fillStyle='#ffcf44';g.beginPath();g.moveTo(-9,-41);g.lineTo(27,-41);g.lineTo(-1,-20);g.closePath();g.fill()
   g.restore()
 }
 rect(0,0,384,768,'#0b3540')
 rect(0,0,384,271,'#03756e')
 rect(0,267,384,10,'#ffbc42')
 logo(192,79,1.29);word('WATA',192,180,87,335)
 word('驿  站',192,238,39,292,'#ffdd74')
 for(let i=0;i<3;i++){
   const y=290+122*i
   rect(18,y,348,106,'#101f25')
   word(['92#','95#','0#'][i],85,y+55,49,99)
   word(['7.32','7.81','7.02'][i],241,y+54,83,202,i===2?'#8deec4':'#ffb51f','monospace')
 }
 word('加油    餐饮    充电',192,687,31,342)
 rect(12,725,360,25,'#e9ab29')
 rect(384,0,1152,192,'#036d63');logo(508,96,1.35)
 word('WATA',819,106,160,490);word('驿站',1285,102,121,347,'#ffda59')
 rect(384,177,1152,13,'#ffba38')
 function title(key,title,line,bg){
   const [x,y,w,h]=panels[key]
   rect(x,y,w,h,bg);rect(x,y+7,w,7,'#ffbf35')
   word(title,x+w/2,y+87,83,w-54)
   word(line,x+w/2,y+151,30,w-48,'#ffdfb9')
 }
 title('mart','沿途便利店','WATA    ·    24 H','#126c63')
 title('food','小灶餐厅','现炒小菜     鲜汤面','#ae3525')
 title('coffee','半途咖啡','ROADHOUSE  COFFEE','#743e29')
 title('care','汽修养护','轮胎  ·  快修  ·  洗车','#155584')
 title('charge','快充车位','EV    ·    120 kW','#146a86')
 rect(384,576,320,192,'#15232b')
 word('账单   286.40',544,621,41,286,'#deefd7','monospace')
 word('升数     39.13',544,672,39,286,'#deefd7','monospace')
 rect(402,705,282,3,'#698189')
 word('单价    7.32',544,735,30,270,'#e9b95c')
 rect(704,576,320,192,'#08776a');word('92#    95#',864,635,60,269)
 word('无铅汽油',864,716,39,270,'#ffcc41')
 const r=seedRandom(783)
 for(const name of ['stock','window','door']){
   const [x,y,w,h]=panels[name]
   const grad=g.createLinearGradient(x,y,x,y+h)
   grad.addColorStop(0,'#283e4b');grad.addColorStop(.42,'#325365');grad.addColorStop(1,'#202a39')
   g.fillStyle=grad;g.fillRect(x,y,w,h)
   for(let i=0;i<4;i++){
     rect(x+16+i*w/4,y+18,w/5,5,'#ffe1ad')
     rect(x+22+i*w/4,y+40,w/5.8,3,'#b1aaa3')
   }
   if(name==='stock')for(let row=1;row<=4;row++){
     for(let col=0;col<34;col++){
       const a=x+15+21.8*col,b=y+59+row*39,t=13+14*r()
       rect(a,b-t,16,t,['#994c3d','#c3aa59','#849069','#93553a','#ccc7b2'][floor(5*r())])
       rect(a,b-t*.52,16,t*.41,'#dedfd163')
     }
     rect(x+12,y+59+row*39,w-24,5,'#736152')
   }
   for(let i=0;i<9;i++){
     rect(x+r()*w*.8,y+55+r()*112,r()*w*.19,34+r()*31,'#d2eeff14')
   }
   if(name==='door')word('欢迎光临',x+w/2,y+126,40,w*.78,'#feefc0')
   if(name==='window')word('热   食',x+w/2,y+142,56,w*.67,'#ffe7b3')
 }
 return texture(c)
}
function shopBoards(){
 const builder=new Stonework()
 function put(key,x,y,z,a,w,h){
   const l=cos(a)*w*.5,k=sin(a)*w*.5,b=y-h*.5,e=y+h*.5
   builder.face(0xffffff,[x-l,b,z+k],[x+l,b,z-k],[x+l,e,z-k],[x-l,e,z+k])
   const [X,Y,W,H]=panels[key]
   const u=(X+2)/1536,U=(X+W-2)/1536,v=1-(Y+H-2)/1024,V=1-(Y+2)/1024
   builder.uv.splice(builder.uv.length-8,8,u,v,U,v,U,V,u,V)
 }
 function finish(root){
   if(!builder.i.length)return
   retailMaterial??=new T.MeshBasicMaterial({map:paintShop(),toneMapped:false})
   builder.finish(root,retailMaterial,'WATA 驿站 · 零售与油价灯箱',false)
 }
 return {put,finish}
}
// Feathered ground-contact patches, all in one transparent draw. Insets
// and roof overhangs can cast independent soft contact at different scales.
function contacts(){
 const p=[],c=[],indices=[]
 function add(x,y,z,w,d,alpha=.48,spread=1.8){
   const i=p.length/3
   for(const q of [0,.46,1]){
     const a=w*.5+q*spread,b=d*.5+q*spread
     p.push(x-a,y,z+b,x+a,y,z+b,x+a,y,z-b,x-a,y,z-b)
     for(let k=0;k<4;k++)c.push(.016,.013,.026,alpha*(1-q)**2)
   }
   indices.push(i,i+1,i+2,i,i+2,i+3)
   for(let l=i;l<i+8;l+=4)for(let k=0;k<4;k++){
     const a=l+k,b=l+(k+1)%4
     indices.push(a,b,a+4,b,b+4,a+4)
   }
 }
 function finish(root){
   if(!indices.length)return
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,4))
   g.setIndex(indices);g.computeVertexNormals()
   const patches=new T.Mesh(g,shadowMat)
   patches.name='场院 · 接触阴影';patches.renderOrder=-1;root.add(patches)
 }
 return {add,finish}
}

function station(ctx,stop){
 const {b,light,boards,shadow,trees,root,block,r}=ctx
 function edge(color,x,y,z,w,d,h){
   for(const k of [-1,1]){
     b.box(color,x,y,z+d*.5*k,w,h,.084)
     b.box(color,x+k*w*.5,y,z,.085,h,d)
   }
 }
 function bolt(x,z){
   b.column(amber,x,.11,z,.86,.097,.091,7)
   b.column(ink,x,.48,z,.157,.101,.095,7)
 }
 function pump(x,z,sign){
   const f=z+sign*.61
   b.box(ink,x,.44,z,1.22,.36,1.17)
   b.box(jade,x,.965,z,1.139,1.29,1.122)
   b.box(chalk,x,1.84,z,1.2,1.09,1.21)
   b.box(amber,x,2.39,z,1.216,.113,1.216)
   for(const q of [-1,1]){
     const a=q>0?0:PI
     boards.put('display',x,1.912,z+q*.61,a,.902,.55)
     boards.put('pump',x,1.01,z+q*.566,a,1.095,.642)
     light.box(0xffd474,x+.23,1.478,z+q*.61,.28,.038,.021)
     b.box(ink,x-.23,1.47,z+q*.61,.23,.145,.024)
   }
   // Two independent hose loops, a dock and painted nozzle grips.
   for(const side of [-1,1]){
     const x1=x+side*.65
     const points=[[x1,2.12,z-.19],[x1+side*.16,1.95,z-.14],[x1+side*.18,.62,z-.22],
       [x1+side*.13,.46,z],[x1+side*.21,.67,z+.25],[x1+side*.16,1.49,z+.24]]
     for(let k=1;k<points.length;k++)b.rod(ink,points[k-1],points[k],.036,.036,5,false)
     b.rod(side>0?ruby:jade,points.at(-1),[x1,1.76,z+.16],.074,.06,6)
     b.box(slate,x1,1.78,z+.12,.137,.206,.194)
   }
   b.box(steel,x,1.59,f,.33,.04,.049)
 }
 // The forecourt starts beyond the outer shoulder. Opposing entry slots
 // remain open, even when the player's vehicle is a long van or truck.
 b.floor(0x7c807f,0,.014,42.4,191,57)
 for(let j=0;j<10;j++)b.floor(0x676d6e,-90+20*j,.023,42.4,.04,56)
 for(let j=0;j<4;j++)b.floor(0x686d6d,0,.024,18.5+15*j,191,.041)
 for(const side of [-1,1]){
   for(let k=0;k<11;k++)b.floor(cream,side*83,.036,21+k*3.6,.16,2.1)
   for(const x of [36,40,44,48,52]){
     b.floor(cream,side*x,.041,50,.14,9)
     b.box(0x969a9b,side*x,.126,54,2.77,.23,.275)
   }
   const x=side*37
   b.floor(chalk,x,.04,30,8,.34)
   for(const s of [-1,1])b.face(chalk,[x+side*5,.041,30],[x+side*2,.041,30+s*1.5],[x+side*2,.041,30])
 }
 // A deep soffit, independent fascia layers, illuminated trim, recessed
 // rectangular fixtures and two rows of island columns.
 b.box(0xe1e1d8,0,6.23,30,45.4,.64,22)
 b.box(marine,0,6.59,30,45.84,.64,22.44)
 b.box(jade,0,7.17,30,46,1.07,22.61)
 edge(cream,0,7.78,30,46.18,22.78,.24)
 edge(amber,0,6.57,30,46.14,22.76,.176)
 for(const side of [-1,1]){
   light.box(0xffe2ae,0,6.005,30+side*10.98,45.75,.116,.171)
   light.box(0xffe2ae,side*22.72,6.005,30,.118,.116,22.1)
   boards.put('mark',side*23.085,7.18,30,side*PI/2,6.5,1.07)
   boards.put('mark',0,7.18,30+side*11.34,side===1?0:PI,6.35,1.05)
   for(const x of [-14,0,14]){
     const z=30+side*6
     b.box(0x848988,x,.175,z,8.57,.31,2.386)
     edge(0xe5a826,x,.216,z,8.58,2.39,.16)
     b.box(chalk,x,3.16,z,.718,5.91,.805)
     b.box(jade,x,.881,z,.776,1.15,.847)
     b.box(amber,x,1.48,z,.784,.086,.852)
     for(const sign of [-1,1]){
       b.rod(0xcdd6d2,[x,4.95,z],[x+sign*1.55,5.98,z],.126,.19,5)
       pump(x+sign*2.32,z,side)
       bolt(x+sign*3.91,z-.75);bolt(x+sign*3.91,z+.75)
       light.box(0xffefd8,x+sign*3.1,5.89,z,2.61,.078,.512)
     }
     b.column(ruby,x-.7,.32,z+.36,.76,.151,.148,8)
     b.box(ink,x-.7,1.125,z+.36,.232,.105,.13)
     b.box(marine,x,4.81,z,1.53,1.04,1.07)
     for(const q of [-1,1])boards.put('pump',x+q*.773,4.85,z,q*PI/2,1.06,.68)
     shadow.add(x,.044,z,8.3,2.4,.63,1.06)
     block(x,z,8.58,2.38,2.52)
     block(x,z,.812,.86,6.25)
   }
 }
 shadow.add(0,.038,30,40,19,.23,5.2)
 for(let row=0;row<2;row++)for(let col=0;col<9;col++){
   const x=(col-4)*4.81,z=25+row*9.1
   b.box(steel,x,7.92,z,4.48,.23,8.62)
   b.box(0x334461,x,8.043,z,4.32,.03,8.45)
   for(let k=-3;k<=3;k++)b.floor(0x637889,x,8.06,z+k*1.135,4.31,.033)
 }
 // Window reveals sit behind the posts. Coloured signs, food counters,
 // stocked aisles, folding doors and a paved pedestrian zone share a roof.
 b.box(cream,0,3.51,62,61,7.07,14);block(0,62,61,14,7.6)
 b.box(0xaba89b,0,.11,56,64,.185,8.81)
 b.box(ink,0,.38,54.83,60.2,.54,.43)
 shadow.add(0,.23,58,61,8,.6,3)
 for(let i=0;i<18;i++){
   const x=-28.05+i*3.3
   const door=[2,8,14].includes(i)
   boards.put(door?'door':i<12?'stock':'window',x,2.52,54.833,PI,3.24,3.91)
   b.box(steel,x-1.64,2.61,54.76,.121,4.44,.345)
   b.box(steel,x,3.768,54.72,3.274,.094,.148)
   if(door){
     b.box(steel,x,2.15,54.69,.075,3.39,.11)
     for(const q of [-1,1])b.box(brass,x+.19*q,1.65,54.56,.064,.738,.13)
   }
 }
 b.box(marine,0,5.79,54.28,62.11,2.28,2.183)
 b.box(amber,0,7.02,54.28,62.42,.24,2.316)
 b.box(cream,0,7.34,62,62.58,.455,17.83)
 for(let j=0;j<4;j++){
   const x=(j-1.5)*15.4
   boards.put(['care','coffee','mart','food'][j],x,5.78,53.176,PI,8.36,2.14)
   light.box(0xffe5bc,x,4.63,53.33,14.34,.092,.23)
 }
 for(const q of [-1,1]){
   b.box(slate,q*22,8.116,61,11,1.38,6)
   for(let j=-3;j<=3;j++)b.box(0x8b9a9c,q*22+j*1.36,8.17,57.93,.9,.93,.28)
 }
 b.box(jade,0,8.68,58.2,16,2.45,.3)
 sign(root,stop.name,'WATA   ·   24 H',0,8.75,58.02,PI,7.1)
 // Twin double-sided price pylons on the entrance verge.
 for(const q of [-1,1]){
   const x=62*q,z=20.2
   b.box(chalk,x,3.41,z,.852,6.73,2.85)
   b.box(marine,x,9.89,z,.957,8.96,4.68)
   b.box(jade,x,14.43,z,1.083,.23,4.83)
   for(const s of [-1,1]){
     boards.put('prices',x+s*.488,9.9,z,s*PI/2,4.37,8.72)
     b.box(amber,x,9.9,z+s*2.42,1,9.08,.134)
     light.box(0xfbd46b,x+s*.512,3.01,z,.053,3.65,.142)
   }
   b.box(slate,x,.44,z,2.67,.85,5.21)
   shadow.add(x,.054,z,2.64,5.24,.61,1.75)
   block(x,z,2.7,5.2,5.7)
   // EV cabinets and side shelters away from the through road.
   const px=q*66
   b.box(blue,px,4.51,60,15,.29,7.44)
   b.box(marine,px,4.04,56.33,15,.82,.151)
   boards.put('charge',px,4.06,56.236,PI,4.43,.97)
   for(let row=-1;row<=1;row++){
     const u=px+row*5.2
     b.box(steel,u,2.27,61.6,.278,4.58,.278)
     b.box(chalk,u,1.36,60.73,1.17,2.61,.763)
     b.box(ink,u,1.965,60.31,.892,.614,.17)
     light.box(0x97f4bc,u,2.49,60.31,.825,.106,.18)
     block(u,61.02,1.21,1.88,4.6)
   }
   for(let i=0;i<4;i++){
     const X=q*(34.6+i*5.6)
     b.box(0xd7d1c6,X,.45,61,4.76,.87,3.53)
     b.box(0x6f7650,X,.883,61,4.5,.052,3.31)
     trees.add(X,.84,61,5.87+2*r(),false,r)
     shadow.add(X,.051,61,4.7,3.53,.57,1.31)
     block(X,61,4.8,3.58,.87)
   }
 }
}

function house(ctx,x,z,side,tibet,city,shop){
 const {b,light,boards,r,block,shadow}=ctx
 const n=tibet?1+floor(r()*2.24):city?2+floor(r()*3.95):1+floor(2*r())
 const w=10+5.8*r(),d=9+r()*3.2,h=3.34*n
 const coat=[0xf8ead0,0xeddbc0,0xddc6a5,0xb78359,0xc8cac4,0xe5d2bb,0xe5be9a][floor(r()*7)]
 const fascia=tibet?0x87241e:r()<.5?slate:clay
 const front=z-side*d*.5
 const cornice=tibet?0x492b24:ink
 block(x,z,w,d,h+.65)
 shadow.add(x,.031,z,w,d,.48,2.55)
 b.box(tibet?chalk:coat,x,h*.5-.19,z,w,h+.38,d)
 b.box(tibet?0x926f56:0x888878,x,.39,z,w+.26,.84,d+.23)
 if(tibet||city&&n>3){
   b.box(fascia,x,h,z,w+.54,.82,d+.4)
   b.box(cornice,x,h+.49,z,w+.86,.23,d+.88)
   b.box(tibet?cream:0xa3a6a3,x+w*.24,h+1.13,z,w*.34,1.52,d*.52)
   if(tibet){
     // Deep black window surrounds, red ochre cornice, split beam
     // ends, roof parapets and a wind mast against the mountain skyline.
     for(const q of [-1,1]){
       b.box(chalk,x+q*w*.493,h+.927,z,.47,.71,d+.37)
       b.box(chalk,x,h+.91,z+q*d*.49,w,.65,.43)
       b.box(wood,x,h+1.265,z+q*d*.49,w+.13,.108,.49)
       b.box(cornice,x+q*w*.49,h+1.282,z,.57,.098,d+.25)
     }
     for(let k=-4;k<=4;k++){
       const X=x+k*w*.112
       b.box(k%2?chalk:brass,X,h+.04,front-side*.274,.231,.238,.21)
       b.box(wood,X,h-.51,front-side*.282,.276,.187,.59)
     }
     const pole=x-w*.34
     b.column(wood,pole,h+.53,z,3.75,.084,.046,6)
     for(let j=0;j<4;j++)b.box([red,blue,brass,chalk][j],pole+.61,h+2.78+j*.32,z,1.25,.31,.065)
   }else{
     for(let i=-1;i<=1;i++){
       b.box(ink,x+i*w*.23,h+.96,z-d*.28,2.17,1.03,1.82)
       b.box(steel,x+i*w*.23,h+1.53,z-d*.28,2.42,.18,2.13)
     }
   }
 }else{
   const l=x-w/2-.77,u=x+w/2+.77,top=h+2.61
   for(const k of [1,-1]){
     const f=z+k*(d/2+.89)
     b.face(fascia,[l,h,f],[u,h,f],[u-1.8,top,z],[l+1.8,top,z])
     b.face(fascia,[k>0?l:u,h,f],[k>0?l:u,h,2*z-f],[k>0?l+1.8:u-1.8,top,z])
     b.box(cornice,x,h,f,u-l,.3,.198)
     for(let i=-4;i<=4;i++){
       b.rod(fascia,[x+i*w*.114,h+.034,f],[x+i*(w-2.1)*.113,top+.041,z],.073,.069,4,false)
     }
   }
   b.box(slate,x,top,z,w-1.7,.26,.31)
   b.box(0x966952,x+.27*w,h+1.82,z-.23*d,1.13,2.86,1.08)
 }
 for(let k=0;k<n;k++){
   const y=k*3.34+1.959
   for(let j=-1;j<=1;j++){
     const u=x+j*w*.302,door=j===0&&!k
     b.box(tibet?cornice:chalk,u,y,front-side*.08,2.51,2.13,.21)
     b.box(door?wood:windowTint,u,door?1.35:y,front-side*.205,2.13,door?2.76:1.78,.194)
     if(!door&&r()<.23)light.box(0xffce80,u,y,front-side*.302,1.93,1.68,.026)
     b.box(door?ink:chalk,u,y,front-side*.328,.102,1.91,.08)
     b.box(tibet?red:ink,u,y+.94,front-side*.394,2.696,.183,.828)
     if(tibet){
       b.box(0x3c221b,u,y-.87,front-side*.39,2.76,.235,.53)
       b.box(amber,u,y+.808,front-side*.373,2.53,.069,.19)
       for(const q of [-1,1]){
         b.box(cornice,u+q*1.15,y,front-side*.363,.211,1.94,.345)
         b.box(chalk,u+q*.59,y,front-side*.372,.074,1.78,.084)
       }
     }
     for(const q of [1,-1])b.box(windowTint,x+q*w*.5,y,z+j*d*.308,.161,1.69,1.73)
   }
   if(k)b.box(tibet?cornice:chalk,x,y-1.75,z,w+.26,.164,d+.353)
 }
 if(shop){
   const color=tibet?red:[green,red,wood,blue][floor(4*r())],q=side>0?PI:0
   b.box(color,x,3.203,front-side*.95,w,.872,2.18)
   boards.put(shop,x,3.21,front-side*2.058,q,4.15,.89)
   b.box(0xaca795,x,.073,front-side*1.68,w,.176,3.42)
   for(const k of [-1,1]){
     b.column(wood,x+k*w*.47,0,front-side*1.751,2.85,.108,.121,5)
     light.box(0xffebb3,x+k*w*.236,2.747,front-side*1.958,w*.42,.055,.096)
   }
 }
}
function bunting({b},x,z,w,h){
 const colors=[0x2855ac,chalk,0xc8362d,0x2a8c53,0xf3be34]
 for(const q of [-1,1]){
   const u=x+q*w*.5
   b.column(wood,u,0,z,h+.437,.107,.056,6)
   b.column(brass,u,h+.411,z,.23,.108,.019,7)
 }
 const count=floor(w/.87)
 const sag=t=>h-1.36*sin(PI*t)
 for(let i=0;i<count;i++){
   const t=i/count,s=(i+1)/count,u=x+w*(t-.5),v=x+w*(s-.5)
   const y=sag(t),Y=sag(s),d=.48+.22*cos(i*.83)
   b.rod(ink,[u,y,z],[v,Y,z],.022,.022,4,false)
   b.face(colors[i%5],[u,y,z],[v-.09,Y,z],[v-.06,Y-.96,z+d],[u+.15,y-.92,z+d*.7])
 }
}
function gate(ctx,side,tibet,name){
 const {b,light,shadow,root,block}=ctx
 const x=-69*side,z=side*26.4
 const columns=tibet?0x7a211b:0xa03221
 const beam=tibet?0xf5e1be:0x783d2e
 for(const k of [-1,1]){
   const v=z+k*6.9
   b.box(0x9d9486,x,.62,v,2.3,1.24,2.37)
   b.box(chalk,x,1.26,v,2.46,.214,2.53)
   b.column(columns,x,1.35,v,5.74,.53,.477,10)
   for(const y of [1.76,5.475,6.15])b.column(brass,x,y,v,.138,.571,.567,10)
   b.rod(beam,[x,4.48,v],[x,6.87,v-k*2.71],.284,.27,6)
   b.rod(beam,[x,5.21,v],[x,6.94,v+k*1.85],.259,.26,6)
   block(x,v,2.32,2.4,7.5)
   shadow.add(x,.046,v,2.374,2.4,.5,1.9)
   const V=z+k*5.03
   b.column(wood,x,5.081,V,1.846,.042,.042,4)
   light.oval(0xf3712c,x,5.38,V,.46,.675,.46,9,6)
   for(const j of [-1,1])b.column(brass,x,5.33+j*.55,V,.14,.293,.25,8)
 }
 b.box(beam,x,6.81,z,1.37,.75,18.04)
 b.box(columns,x,7.84,z,1.14,1.6,16.86)
 b.box(brass,x,8.72,z,1.96,.28,18.46)
 for(let j=-8;j<=8;j++)b.box(beam,x,8.34,z+j,2.53,.251,.31)
 for(const k of [-1,1]){
   const a=k*PI/2
   b.box(marine,x+k*.843,7.735,z,.246,2.095,7.219)
   sign(root,name,tibet?'高 原 驿 路':'古 道 新 街',x+k*.98,7.74,z,a,5.96,tibet?'#8f251a':'#16594b')
   if(!tibet){
     b.face(slate,[x+k*2.83,8.89,z-9.33],[x+k*2.83,8.89,z+9.33],[x,10.35,z+8.41],[x,10.35,z-8.41])
     b.box(wood,x+k*2.83,8.86,z,.245,.256,18.9)
   }
 }
 if(tibet){
   b.box(0x581712,x,9.11,z,2.65,.672,18.31)
   b.box(chalk,x,9.68,z,3.14,.482,19)
   for(let k=-5;k<=5;k++)b.box(brass,x,9.16,z+1.573*k,2.81,.208,.333)
   b.column(brass,x,9.91,z,1.19,.517,.024,9)
 }else b.box(wood,x,10.33,z,.381,.281,17.93)
}
function village(ctx,side,tibet,city,stop){
 const {b,light,shadow,trees,r,block}=ctx
 const limit=city?104:78
 const soil=tibet?0x978566:0x73844d
 b.floor(soil,0,-.09,side*(limit+14)*.5,209,limit-14)
 b.floor(0x8e8474,0,-.01,side*26.4,201,9.82)
 for(const x of [-53,0,53])b.floor(0x898682,x,.004,side*(limit+11)*.5,x?8.7:10.88,limit-11)
 if(city)b.floor(0x898682,0,.008,side*75,178,7.5)
 for(let j=0;j<(city?3:2);j++)for(const x of [-91,-70,-36,-17,17,36,70,91]){
   if(!city&&r()<.273)continue
   const z=side*([44,62,89][j]+(r()-.5)*2.38)
   const shop=(!j&&city)||(!tibet&&j===0&&r()<.28)?['coffee','care','mart','food'][floor(4*r())]:null
   house(ctx,x+(r()-.5)*1.5,z,side,tibet,city,shop)
 }
 gate(ctx,side,tibet,stop.name)
 if(tibet)for(const x of [-31,32])bunting(ctx,x,side*19.61,33.5,7.46)
 for(let j=-9;j<=9;j++){
   const x=j*10+r()*3
   if(abs(x)<11||abs(abs(x)-53)<10||abs(x+69*side)<10)continue
   const h=tibet?4+r()*3.6:5.7+r()*5.68
   const z=side*(17.5+r()*1.66)
   trees.add(x,-.1,z,h,tibet,r)
   shadow.add(x,.035,z,1.25,1.4,.45,h*.29)
   block(x,z,.43,.43,h*.55)
   if(r()<.92)trees.add(x,-.1,side*(limit-3.8),h*1.237,tibet,r)
 }
 for(const k of [-1,1])for(let step=0;step<4;step++){
   const x=k*(11+step*24),z=side*33.86
   if(abs(x+69*side)<7)continue
   b.column(ink,x,0,z,5.48,.122,.089,6)
   b.rod(ink,[x,5.46,z],[x,5.72,z-side*1.46],.072,.058,5)
   light.box(0xffe3ac,x,5.724,z-side*1.47,.44,.12,.81)
   b.column(brass,x,.28,z,.177,.157,.157,6)
   block(x,z,.27,.27,5)
 }
}
export function roadside(stop,ref,group,mat,obstacles){
 const {kind,s,road}=stop,r=seedRandom(stop.i+road.id*721)
 const o=origin(stop.lon,stop.lat),[X,Z]=offset(ref,o.lon,o.lat)
 // Align the court to the mean tangent over its entire length. Even on
 // a bend, the paved through road and both shoulders remain unobstructed.
 const chord=t=>{const p=pointOn(road,s+t);return offset(o,p.lon,p.lat)}
 const [x0,z0]=chord(-101),[x1,z1]=chord(101)
 const a=Math.atan2(z1-z0,x1-x0),cosA=cos(a),sinA=sin(a)
 const root=new T.Group(),b=new Stonework(),light=new Stonework()
 root.position.set(X,stop.y-ref.y,Z);root.rotation.y=-a;root.name=stop.name
 group.add(root)
 const block=(x,z,w,d,h)=>obstacles.push({x:X+x*cosA-z*sinA,y:stop.y-ref.y+h*.5,z:Z+x*sinA+z*cosA,w,d,h,a})
 const tibet=stop.y>2500||stop.lon<101&&stop.lat<34,city=kind===1
 const boards=shopBoards(),trees=makeRoadTrees(true),shadow=contacts()
 const ctx={r,root,b,light,boards,trees,shadow,block}
 for(const side of [-1,1]){
   // Join the forecourt and village entrances to the real curved road
   // shoulders. The apron never covers the lane markings.
   const connection=(distance,across)=>{
     const p=pointOn(road,s+distance,side*(road.half-.075))
     const [u,v]=offset(o,p.lon,p.lat)
     const x=u*cosA+v*sinA
     const z=v*cosA-u*sinA
     return across?[x,.012,side*(kind===2&&side===1?14.18:16)]:[x,p.y-stop.y+.023,z]
   }
   function throat(x,width){
     const k=width/4
     for(let j=-2;j<2;j++){
       const a=x+j*k,bound=a+k
       b.face(0x7d7b74,connection(a,false),connection(bound,false),connection(bound,true),connection(a,true))
     }
   }
   if(kind===2&&side===1){
     for(const k of [-1,1])throat(k*82,25)
     station(ctx,stop)
   }
   else{
     for(const x of [-53,0,53])throat(x,x===0?11:9)
     village(ctx,side,tibet,city,stop)
   }
 }
 b.finish(root,mat,stop.name,true)
 boards.finish(root);shadow.finish(root);trees.finish(root)
 light.finish(root,lightMat,'驿站 · 灯带与灯笼',false)
}
