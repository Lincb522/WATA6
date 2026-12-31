import * as T from 'three'
import {handheld} from '../handheld.js'

// Six cuts, three dye lots each. Each 448 × 272 panel wraps from the centre
// back through the centre front and back again. The neck is at local y = 0.
const shirts=[
 [[0x078d91,0xd95152,0x283871],[0x282344,0x973650,0x2363a1],
  [0x4472c7,0x9053b8,0x179e8f],[0x222039,0xffead9,0x175493],
  [0xe15659,0x7553a5,0x12667a],[0x387463,0x49579b,0xa1365f]],
 [[0xff6f9e,0xc673ba,0x30aba0],[0x4a368b,0x156d97,0x9d2755],
  [0xf6b48e,0xd495dc,0x7ddcc9],[0xf7487a,0x665bc8,0x0facb8],
  [0x2d95b7,0xd65070,0x449264],[0x8964d0,0xea5579,0x28959d]]
]
const denim=[0x487499,0x253763,0x855577,0x326283,0x424475,0x28676c]
const trousers=[0xb48757,0x374970,0x252a4d,0x456087,0x264e49,0x484153]
export const shorts=(k,woman=true)=>(woman?denim:trousers)[k]
export const coatColor=(k,woman,v,jobs,alt)=>shirts[+woman][k][v]
// The shared waist seam sits between the last possible hem (97) and the
// first trouser row (99), so lower-body UVs can be swapped independently.
export const hemlines=[[96,93,96,95,92,97],[75,80,85,74,77,91]]

const rgb=n=>'#'+n.toString(16).padStart(6,'0')
const ivory='#fff4da',gold='#ffcd59',ink='#201837',peach='#ff9970',aqua='#74efdb'
const light='#fff8dd85',shadow='#27133569'
let cloth
export function uniforms(jobs,alt){
 if(cloth)return cloth.clone()
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas')
 const scale=handheld?.5:1
 canvas.width=448*6*scale;canvas.height=272*7*scale
 const g=canvas.getContext('2d')
 if(!g)return null
 g.scale(scale,scale)
 g.lineJoin='round';g.lineCap='round'
 const paths=new Map()
 function fill(color,...box){g.fillStyle=color;g.fillRect(...box)}
 function band(color,y,h){fill(color,-224,y,448,h)}
 function draw(color,path,width=0){
   let p=paths.get(path)
   if(!p){p=new Path2D(path);paths.set(path,p)}
   if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke(p)}
   else{g.fillStyle=color;g.fill(p)}
 }
 function oval(color,x,y,rx,ry=rx){
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()
 }
 function mirror(fn){
   for(const e of [-1,1]){g.save();g.scale(e,1);fn(e);g.restore()}
 }
 function fade(top,bottom,y,h){
   const dye=g.createLinearGradient(0,y,0,y+h)
   dye.addColorStop(0,top);dye.addColorStop(1,bottom)
   band(dye,y,h)
 }
 function text(word,color,x,y,width,size,slant=false){
   g.font=(slant?'italic ':'')+'900 '+size+'px Arial, sans-serif'
   g.textAlign='center';g.textBaseline='middle'
   g.save();g.scale(-1,1);g.fillStyle=color;g.fillText(word,-x,y,width);g.restore()
 }
 function flower(x,y,r,tone){
   g.save();g.translate(x,y);g.scale(r,r)
   for(let i=0;i<5;i++){
     g.rotate(Math.PI*.4)
     draw(tone,'M0 0C-1-.59-.29-1.55.31-.9Q.76-.45 0 0')
     draw('#eb6e5d8a','M0 0L-.12-.67 .16-.23Z')
   }
   oval(gold,0,0,.225);g.restore()
 }
 function tropical(big){
   const dx=big?55:40,dy=big?33:27
   for(let j=0;j<4;j++)for(let i=-5;i<=5;i++){
     const x=i*dx+(j%2?dx*.45:0),y=9+j*dy+3*Math.sin(i*4+j)
     g.save();g.translate(x,y);g.rotate(Math.sin(x)*2.7)
     if(big){
       draw('#0b354ac4','M-17 15Q-18-2-1-7L-7 1 2-5 5-13Q15-13 21-20Q19-5 14 2L8-3 10 5 3 10-1 4-1 12Z')
       draw('#8fe9b0','M-17 15Q7 3 21-20',1.5)
     }else{
       draw('#12695daa','M-3 1Q-23 6-14 13Q-5 11-3 1M-7 3Q-19 0-16-7Q-9-6-7 3')
     }
     g.restore()
     flower(x+6,y+3,big?10:7.5,(i+j)%3?ivory:peach)
   }
 }
 function necklace(start,depth,width){
   const path='M-'+width+' '+start+' Q0 '+(2*depth-start)+' '+width+' '+start
   draw('#693723',path,5.1);draw(gold,path,3.7)
   g.setLineDash([2,3]);draw('#fff3a0',path,2);g.setLineDash([])
   oval('#7e4524',0,depth+5,7.3);oval(gold,0,depth+4,6.3);oval('#fff5b2',-1,depth+3,2.4)
 }
 function hoodie(woman,base,trim){
   const stop=woman?91:96
   fade('#ffffff21','#1a0f362f',1,stop-1)
   draw(ink,'M-46 1Q0 49 46 1Z')
   draw(cream,'M-34 0Q0 35 34 0Z')
   mirror(()=>{
     draw(shadow,'M-5 27Q46 11 46 2L95 6Q76 29 48 31L2 34Z')
     draw(base,'M-5 27Q39 11 44-4L90 4Q72 25 47 27L2 31Z')
     draw(light,'M-5 27Q31 16 44 1',2)
     oval(ink,33,24,3.4);oval(ivory,33,24,2.4)
     draw(ink,'M33 26Q32 37 29 50',3.8)
     draw(ivory,'M33 26Q32 37 29 50',2)
     fill(gold,27.7,48,3.6,5.2)
     draw(shadow,'M30 60L65 81H4V59Z')
     draw(base,'M29 58L59 78H5V58Z')
     draw(light,'M30 60L57 78',1.7)
   })
   band(shadow,stop-9,9)
   for(let i=-224;i<224;i+=4)fill('#ffffff2b',i,stop-8,1.2,7)
   if(woman){
     draw(ivory,'M-16 24H16L12 91H-11Z')
     mirror(()=>draw(trim,'M15 23L11 89',3.1))
     draw(trim,'M-59 36Q-70 24-76 34Q-79 42-59 50Q-41 40-46 33Q-52 24-59 36')
   }else{
     text('WAVES',trim,0,43,52,13,true)
     fill(ivory,-28,50,56,1.8)
   }
 }
 let cream
 function mens(k,v,base,trim){
   if(k===0){
     tropical(true)
     draw(shadow,'M-39 1Q-11 51-49 97H49Q11 51 39 1Z')
     draw(ivory,'M-33 1Q-8 51-43 97H43Q8 51 33 1Z')
     draw('#edaf47','M-31 1Q0 42 31 1Z')
     mirror(()=>{
       draw(shadow,'M24 35L63 11 36 1Z')
       draw(base,'M24 30L59 9 37-1Z')
       draw(light,'M24 29L58 9',2)
     })
     for(const [x,y] of [[-27,43],[-30,61],[-36,81]])oval(ivory,x,y,2.4)
   }else if(k===1){
     band(trim,3,4);band(ivory,8,1.5)
     text('SUNSET',trim,1,43,136,36,true)
     text('SUNSET',ivory,-1,40,136,36,true)
     text('SOCIAL CLUB',trim,0,61,96,12)
     draw(trim,'M-69 66L65 67-48 72Z')
   }else if(k===2){
     hoodie(false,base,trim)
   }else if(k===3){
     mirror(()=>{
       draw('#ffc948','M83 0Q77 36 131 50L155 8V0Z')
       draw(trim,'M83 0Q77 36 131 50',4)
     })
     draw(trim,'M-58 0Q0 64 58 0',6)
     draw(cream,'M-58 0Q0 64 58 0Z')
     necklace(6,47,61)
     band(trim,85,3)
   }else if(k===4){
     // A screened sun broken into horizontal bands above two curling waves.
     for(let j=0;j<7;j++){
       const w=35*Math.sqrt(1-((j-3)/3.47)**2)
       fill(['#ffdc67','#ffc254','#ffa55c','#ff8c6c','#ff7572','#fc6687','#f65d97'][j],-w,19+6*j,2*w,4.7)
     }
     draw(aqua,'M-67 63Q-20 75 4 43T46 37Q29 35 29 47Q29 62 60 58Q21 88-67 63Z')
     draw(ivory,'M-60 69Q-15 79 10 56Q15 76 61 64',3)
     text('PARADISE',ivory,0,83,96,12,true)
   }else{
     for(let x=-224;x<224;x+=31){fill('#140b2c61',x,0,14,98);fill('#ffefdc82',x+3,0,2,98)}
     for(let y=3;y<98;y+=24){band('#160f2b78',y,11);band('#ffefdc75',y+7,2)}
     draw('#17152c','M-39 0Q-19 44-34 98H34Q19 44 39 0Z')
     draw(cream,'M-37 0Q0 30 37 0Z')
     mirror(()=>{
       draw(shadow,'M25 33L74 14 42 1 18 29Z')
       draw(base,'M24 29L67 11 41 1Z')
       draw(ivory,'M39 0Q19 44 34 98',1.7)
     })
     text('azul',trim,0,46,43,17,true)
     for(let i=0;i<4;i++)oval(ivory,31+i,31+i*18,2.3)
   }
 }
 function womens(k,v,base,trim){
   if(k===0){
     tropical(false)
     for(let i=-224;i<224;i+=12)oval(ivory,i,3,6.4,4)
     band(ivory,71,3.2)
     draw(base,'M-16 55Q-23 73-9 72L0 68Q12 77 19 63Q12 51 0 61Z')
     oval(cream,0,65,4)
   }else if(k===1){
     band(ivory,2,5);band(trim,8,3)
     text('MIAMI',trim,0,43,121,36)
     text('MIAMI',ivory,0,40,121,36)
     draw(trim,'M-60 60Q-31 52 0 60T60 60',3)
     band(ivory,73,3)
   }else if(k===2){
     // Crocheted chevrons with a scalloped neckline.
     for(let x=-224;x<224;x+=5)fill('#2b143017',x,0,1,85)
     for(let j=0;j<4;j++){
       g.save();g.translate(0,17+j*17)
       const wave='M-224 0l28 8 28-8 28 8 28-8 28 8 28-8 28 8 28-8 28 8 28-8 28 8 28-8 28 8 28-8 28 8 28-8'
       draw(j%2?ivory:trim,wave,5);g.translate(0,5);draw(shadow,wave,1)
       g.restore()
     }
     band(ivory,3,8);band(base,11,3)
     for(let i=-224;i<224;i+=14)oval(ivory,i,10,7.1,5)
   }else if(k===3){
     // Narrow crossover straps over a two-tone beach top.
     band(cream,0,22)
     mirror(()=>{
       draw(cream,'M48 0Q87 38 129 46L164 0Z')
       draw(trim,'M65 0Q49 32 0 44',9)
       draw(ivory,'M64 0Q48 32 0 44',2)
       draw('#ffffff30','M13 49Q47 40 75 24Q51 53 15 53Z')
     })
     band(ink,64,9);band(trim,65,3)
     draw(ivory,'M0 36L13 47 0 58-13 47Z');oval(gold,0,47,5)
   }else if(k===4){
     for(let x=-224;x<=224;x+=13)fill('#fffaf075',x,0,3,77)
     draw(ivory,'M-37 0L0 59 37 0Z')
     mirror(()=>{
       draw(base,'M35 1L68 14 25 28 0 56Z')
       draw(shadow,'M32 0L68 14 25 28',2)
       draw(trim,'M0 59Q-29 35-39 54Q-43 66-7 65L-26 78-8 73Z')
     })
     oval(ivory,0,59,7)
   }else hoodie(true,base,trim)
 }
 function special(k){
   if(k===0){
     band('#182947',0,96)
     draw('#0b1021','M-85 0H-47Q0 36 47 0H85L100 91H-100Z')
     mirror(()=>{
       draw('#30435d','M66 0L72 42',15)
       fill('#405575',57,18,20,8)
     })
     fill('#213043',-81,26,162,64)
     fill('#0b1423',-45,29,91,26)
     text('POLICE','#f5f6fc',0,42,81,20)
     // Shield, radio and segmented protective panels.
     draw(gold,'M-74 33L-62 28-50 33V44Q-50 52-62 56Q-74 51-74 44Z')
     oval('#264768',-62,42,6.8)
     draw(ivory,'M-62 35L-60 40-54 40-59 44-57 49-62 46-67 49-65 44-70 40-64 40Z')
     fill('#090e1b',51,22,23,33);fill(ink,66,7,4,18)
     fill('#70bdc6',54,26,16,6)
     for(let i=0;i<4;i++)fill('#596e81',55,36+3*i,15,1.5)
     for(let j=-2;j<=2;j++){
       fill('#131e30',j*30-13,60,26,28)
       fill('#405170',j*30-13,60,26,7)
       oval('#8c9aa5',j*30,65,1.7)
     }
     band('#090f1c',90,6)
     for(const x of [-224,224]){
       fill('#10172b',x-63,29,126,29)
       text('POLICE',ivory,x,44,113,26)
     }
   }else{
     band('#201628',0,96)
     fade('#191628','#502458',18,78)
     draw('#120d1e','M-32 1L0 39 32 1Z')
     mirror(()=>{
       draw('#7a3693','M32 0L71 15 42 22 55 32 16 60 37 32 18 23Z')
       draw('#d98bff','M60 14L29 26 49 32 20 54',2)
       draw('#b058d1','M17 40L43 49 28 72 19 62 11 78 2 54Z')
       draw('#311547','M6 53L32 55 17 63Z')
       draw('#ffdf7b','M11 55L23 56 17 59Z')
       draw('#793a8c','M88 12Q64 67 98 78L81 31 111 48Z')
     })
     draw('#d49fff','M0 29L10 54 0 80-10 54Z')
     draw(ink,'M0 38L5 57 0 66-5 57Z')
     band('#150e1f',85,10);band('#a657c7',88,2)
     for(const x of [-224,224]){
       g.save();g.translate(x,0)
       draw('#a34cd2','M-49 16L0 40 49 16 31 51 0 77-31 51Z')
       draw('#301236','M-32 36L-5 45-9 54-30 45ZM32 36L5 45 9 54 30 45Z')
       draw(gold,'M0 39L6 50 0 65-6 50Z')
       g.restore()
     }
   }
 }
 function bottoms(k,woman){
   const cloth=rgb(shorts(k,woman)),thread=woman?'#f7d9bf9c':'#ffe7c468'
   band(cloth,99,86)
   fade('#0f0b233d','#ffffff09',99,45)
   band('#1a0a2454',99,11)
   band(k%3===1?'#18172b':k%3===2?'#4a2f3b':'#7f4a38',100,7.5)
   band('#fcd2ab50',101,1.4)
   for(let j=-5;j<=5;j++)if(j){
     const X=38*j
     fill(cloth,X-3.5,99,7,12);fill(thread,X-2.7,99,1.3,11.5)
   }
   fill(gold,-9,100,18,8);fill('#523449',-6,102,12,4)
   mirror(()=>{
     draw(thread,'M41 110Q52 129 94 124M43 110Q54 126 94 121 M109 110V161 M0 108V127Q0 134 7 135',1.05)
     draw('#11082330','M124 113H187V139L155 148L124 140Z')
     draw(thread,'M125 114H186V139L155 147L125 139Z',1.15)
     if(woman){
       draw('#fff8d83a','M55 140Q96 142 107 152L83 156 34 144Z')
       draw(thread,'M6 167Q74 134 112 145L178 160 M8 170Q74 137 112 148L178 163',1.7)
     }else if(k%2===0)draw('#11112947','M56 132L87 140 32 141 70 144 84 156Z')
   })
 }
 for(let row=0;row<7;row++)for(let k=0;k<(row===6?2:6);k++){
   const extra=row===6,woman=!extra&&row>=3,v=row%3
   const base=rgb(coatColor(k,woman,v,jobs,alt)),trim=[aqua,peach,gold][(k+v)%3]
   const bottom=extra?96:hemlines[+woman][k]
   g.save();g.translate(224+448*k,88+272*row);g.beginPath();g.rect(-224,-88,448,272);g.clip()
   fade('#ffdf60','#ffbb38',-88,272)
   cream=g.createLinearGradient(0,0,0,108);cream.addColorStop(0,'#ffcc47');cream.addColorStop(1,'#ffe3a4')
   oval('#ffe3a4',0,98,93,47)
   fade('#42142c49','#42142c00',bottom,8)
   g.save();g.beginPath();g.rect(-224,1,448,bottom-1);g.clip()
   band(base,0,bottom)
   if(extra)special(k)
   else if(woman)womens(k,v,base,trim)
   else mens(k,v,base,trim)
   mirror(()=>{
     draw('#0b082534','M106 24Q99 49 108 '+bottom,1.8)
     draw('#19052b33','M96 '+(bottom-16)+'l-41 10 23-3-33 7 50-8Z')
     draw('#ffffff3d','M84 '+(bottom-10)+'l-29 7',1.3)
   })
   band('#08092430',bottom-3,2.8);band('#ffedee4b',bottom-4,.85)
   g.restore()
   band('#312234',97,2)
   bottoms(extra?(k?3:1):k,woman)
   g.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.name='WATA6 · boardwalk wardrobe'
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 cloth=map
 return map
}
