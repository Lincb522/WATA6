import * as T from 'three'
import {V,tau,PI,cos,sin,group} from './model.js'
import {builder,label} from './expeditionArt.js'

const white=0xf2f1e8,pearl=0xcad4d9,black=0x171e2b,iron=0x46505d,silver=0x98a6b3,warm=0xc27c38,red=0xcb361c,blue=0x203654
const sides=[-1,1]
function pipe(b,c,r,...points){
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),Math.max(9,points.length*3),r,6)
 b.add(g,c);g.dispose()
}
function barrel(b,x,to,r,c,R=r,y=0,z=0,n=48,solid=false){b.rod(c,[x,y,z],[to,y,z],r,R,n,solid)}
function ring(b,c,x,r,t,y=0,z=0){
 const g=new T.TorusGeometry(r,t,6,40)
 b.add(g,c,new T.Matrix4().makeRotationY(PI*.5).setPosition(x,y,z));g.dispose()
}
function skirt(b,x,y,z,r){
 const F=(u,v,w,c)=>barrel(b,x+u*r,x+v*r,w,c,w,y,z,28)
 // Hollow bell, refractory throat and bands of copper cooling channels.
 barrel(b,x,x+.52*r,r,iron,r*.81,y,z,36)
 barrel(b,x+.52*r,x+1.08*r,r*.81,0x634c3e,r*.47,y,z,36)
 barrel(b,x+1.08*r,x+1.19*r,r*.46,0x171720,r*.46,y,z,24,true)
 ring(b,silver,x,r,.042*r,y,z)
 for(let j=0;j<5;j++){
   const a=.13+j*.169,rim=a<.52?1-.36*a:.81-.60*(a-.52)
   F(a,a+.056,r*(rim+.016),j===4?warm:silver)
 }
 for(let j=0;j<8;j++){
   const a=j*tau/8
   b.rod(0x966043,[x+.1*r,y+.959*cos(a)*r,z+.959*sin(a)*r],[x+.793*r,y+.653*cos(a)*r,z+.653*sin(a)*r],r*.031)
 }
}
function core(b,s,p){
 const R=p.radius,h=p.length*.5,next=p.next,idx=p.event,inner=idx===0?1.49:R*.837
 const x=-h+(idx===0?.65:1.05),stop=h-.664
 const skin=idx===2?pearl:white
 barrel(b,x,stop,R,skin)
 barrel(b,x-.16,x,inner,iron,R)
 barrel(b,x-.193,x-.158,inner,black,inner,0,0,48,true)
 // The open interstage exposes a recessed dome, cross bracing, wiring and
 // bolt flanges after release. No flat cap clipping through the next motor.
 barrel(b,stop,h-.335,R,idx===1?white:black,next)
 barrel(b,h-.335,h,next,black)
 b.gem(silver,stop-.12,0,0,.356,R*.88,R*.88)
 barrel(b,stop-.106,stop-.085,R*.99,blue)
 barrel(b,x+.087,x+.121,R+.005,red)
 for(const xx of [x+.012,x+.171,stop-.145,stop,h-.315,h-.055,h-.012])
   ring(s,xx===h-.055?warm:silver,xx,xx<stop+.001?R:next,.018)
 for(let j=0;j<40;j++){
   const a=tau*j/40,c=cos(a),z=sin(a)
   const at=(v,r)=>[v,c*r,z*r]
   s.rod(silver,at(h-.327,next+.012),at(h-.052,next+.012),.017,.017,5)
   s.box(0xb3b9bf,h-.077,c*(next+.023),z*(next+.023),.091,.041,.043,a)
   if(j%2===0){
     b.rod(pearl,at(x+.208,R),at(stop-.192,R),.014,.014,5)
     s.rod(iron,at(stop+.025,.827*next),[h-.038,.991*next*cos(a+.27),.991*next*sin(a+.27)],.027)
     s.rod(iron,at(stop+.025,.827*next),[h-.038,.991*next*cos(a-.27),.991*next*sin(a-.27)],.027)
     b.box(j%4===0?blue:pearl,x+.41,c*R,z*R,.421,.044,.114,a)
   }
   if(j%10===0){
     const d=a+.144
     const point=(u,f)=>[u,f*cos(d),f*sin(d)]
     s.rod(0xbbc2c6,point(x+.211,R+.038),point(stop-.24,R+.038),.053)
     for(let k=1;k<5;k++){
       const xx=x+(stop-x)*k/5
       s.box(iron,...point(xx,R+.013),.076,.172,.173,d)
     }
     pipe(s,silver,.037,point(stop-.25,R+.038),point(stop-.08,R+.044),point(stop+.17,(R+next)*.55),point(h-.14,next+.058))
     s.box(warm,...point(h-.174,next+.036),.125,.111,.114,d)
   }
 }
 for(const [y,z,r] of (idx?[[0,0,idx===1?.805:.729]]:[[0,0,.434],...sides.flatMap(a=>sides.map(q=>[a*.689,q*.689,.466]))])){
   p.engines.push([-h,y,z,r])
   skirt(s,-h,y,z,r)
 }
 // Payload thrust skirt reaches the annular adapter, while the nozzle
 // inside remains unobstructed when the third stage falls away.
 if(idx===2){
   barrel(b,h,h+.69,.945,iron,.899)
   ring(s,silver,h+.56,.914,.019)
   ring(s,warm,h+.11,.948,.023)
 }else{
   // An open socket surrounds the upper bell, meeting its thrust plate.
   // The socket remains with the spent stage when the engine pulls free.
   const rim=next*.87
   barrel(b,h,h+.183,next,black,rim)
   barrel(b,h+.183,h+.927,rim,skin)
   barrel(b,h+.742,h+.914,rim+.008,iron)
   for(const xx of [.19,.244,.717,.918])ring(s,silver,h+xx,rim,.021)
   for(let k=0;k<32;k++){
     const a=k*tau/32
     const y=rim*cos(a),z=rim*sin(a)
     s.rod(pearl,[h+.261,y,z],[h+.693,y,z],.014,.014,5)
     if(k%4===0)s.box(iron,h+.383,y,z,.239,.056,.101,a)
   }
 }
 const band=group(p.node,(x+stop)*.5,0,-R-.011)
 band.rotation.z=-PI*.5
 label(band,'W6   S'+(idx+1),0,0,0,Math.min(2.17,(stop-x)*.68),.496,'#f4fcff','#182737',PI)
}
function solidMotor(b,s,p){
 const h=p.length*.5,r=p.radius,small=p.role==='pod',dy=small?-.173:0
 const start=-h+.61,neck=h-(small?1.57:2.43)
 const dark=small?red:black
 barrel(b,start,neck,r,white)
 barrel(b,start-.236,start,r*1.068,iron,r)
 barrel(b,start-.335,start-.236,r*1.068,black,r*1.068,0,0,38,true)
 for(const [u,v,a,z] of [[0,.31,1,.93],[.31,.6,.93,.71],[.6,.83,.71,.412],[.83,1,.412,.01]])
   barrel(b,neck+(h-neck)*u,neck+(h-neck)*v,r*a,small&&u>.28?red:white,r*z,0,0,32)
 for(const [x,w,c] of [[start+.03,.21,dark],[start+.34,.09,iron],[neck-.62,.336,dark],[neck-.168,.061,iron]])
   barrel(b,x,x+w,r+.006,c)
 for(let i=0;i<6;i++){
   const x=start+.09+(neck-start-.24)*i/5
   ring(s,i%2===0?iron:silver,x,r,.021)
   ring(s,silver,x+.047,r,.01)
 }
 // Wiring tunnel and upper/lower attachment saddles face the tank.
 const sign=p.side
 s.box(pearl,(neck+start)*.5,r,0,neck-start,.086,.132)
 for(let i=0;i<14;i++)s.box(silver,start+.08+(neck-start-.19)*i/13,r,0,.08,.103,.162)
 for(const x of (small?[-2.387,.81]:[-5.76,3.34])){
   for(const a of sides){
     b.rod(iron,[x+.201*a,dy,-sign*(r-.048)],[x,dy,-sign*(r+.122)],.062)
     b.rod(silver,[x,dy,-sign*r],[x,dy+.164*a,-sign*(r+.098)],.033)
   }
   b.box(black,x,dy,-sign*r,.294,.338,.08)
   s.box(silver,x,dy,-sign*(r+.08),.158,.228,.085)
   for(const a of sides)s.rod(iron,[x+.122*a,dy-.109,-sign*r],[x+.122*a,dy+.109,-sign*r],.038)
 }
 skirt(s,-h,0,0,r*.827)
 p.engines.push([-h,0,0,r*.827])
}
function tank(b,s,p){
 const r=p.radius,h=p.length/2,orange=0xce6a27
 const rows=[[-h,.03],[-h+.23,.68],[-h+.686,.93],[-h+1.161,1],[h-4.19,1],[h-2.87,.962],[h-1.552,.726],[h-.497,.361],[h-.086,.127],[h,.014]]
 for(let j=1;j<rows.length;j++){
   const [a,f]=rows[j-1],[c,k]=rows[j]
   barrel(b,a,c,f*r,j===5?0xd37932:orange,k*r,0,0,64)
 }
 for(let i=0;i<17;i++){
   const x=-h+1.25+i*.568
   barrel(b,x,x+.028,r+.002,i%3?0xb95d29:0xe0782a)
 }
 // Deep, ribbed intertank, oxygen feed lines and orbiter attachment frame.
 barrel(b,.139,1.53,r+.011,0xab5224)
 for(let i=0;i<76;i++){
   const a=tau*i/76
   b.rod(0xda742c,[.15,(r+.02)*cos(a),(r+.02)*sin(a)],[1.5,(r+.02)*cos(a),(r+.02)*sin(a)],.023,.023,5)
 }
 for(const x of [.143,.226,1.466,1.57])ring(s,0x874822,x,r+.028,.036)
 for(const a of sides){
   for(const x of [-2.69,3.217]){
     const f=x>0?.752:.528
     s.box(iron,x,r*.97,a*.343,.334,.132,.386)
     s.rod(silver,[x-.093,r*.915,a*.495],[x+.123,r+f,a*.716],.077)
     s.rod(iron,[x+.362,r*.964,a*.29],[x+.123,r+f,a*.716],.061)
     s.gem(black,x+.106,r+f,a*.716,.138,.067,.086)
   }
   for(const x of [-6.68,2.42])s.box(0xd16724,x,0,a*r,.4,.43,.178)
   pipe(s,pearl,.059,[-3.06,1.716,a*.4],[-3.88,1.444,a*.742],[-4.3,.888,a*1.227],[-4.491,.411,a*1.479],[-5.82,.16,a*1.391])
   for(const x of [-5.78,-5.36,-4.91])s.box(iron,x,.17,a*1.429,.072,.203,.21)
 }
 pipe(s,0xf18b37,.086,[-5.46,.129,-1.416],[-4.11,.424,-1.43],[1.62,.451,-1.42],[3.552,.491,-1.392],[4.66,.522,-1.18])
 for(let i=0;i<15;i++)s.box(0xaa5429,-4.23+i*.547,.43,-1.423,.079,.25,.23,-.321)
}
export function* buildStage(parent,part,materials){
 const node=part.node=group(parent)
 node.name=part.name
 part.engines=[]
 const b=builder(node,materials.shell),s=builder(node,materials.seam)
 yield
 if(part.role==='core')core(b,s,part)
 else if(part.role==='tank')tank(b,s,part)
 else solidMotor(b,s,part)
 b.done();s.done()
 return part
}
