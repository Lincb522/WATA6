import * as T from 'three'
import {builder} from './expeditionArt.js'
import {skin,marking} from './orbiterArt.js'
const {PI,sin,cos}=Math,tau=2*PI,both=[-1,1]
const white=0xf6f7f3,ice=0xc9d3d7,carbon=0x17212a,dark=0x304052,steel=0xa2aeb3,red=0xc7322e,
 gold=0xcf9451,blue=0x1e4e87,sky=0x469bcc,navy=0x102c52
const point=(x,a,r)=>[x,r*cos(a),r*sin(a)]
function drum(b,c,x,X,r,R=r,cap=false){
 b.rod(c,[x,0,0],[X,0,0],r,R,64,cap)
}
function band(b,c,x,d,r){
 drum(b,c,x,x+d,r+.008)
}
function coil(b,c,x,r,w,y=0,z=0,n=50){
 b.add(new T.TorusGeometry(r,w,5,n),c,new T.Matrix4().makeRotationY(PI/2).setPosition(x,y,z))
}
function sector(b,c,rows,a,d,n=48){
 const data=[],index=[]
 for(let j=0;j<rows.length;j++){
   const [x,r]=rows[j]
   for(let i=0;i<=n;i++){
     data.push(...point(x,a+(d-a)*i/n,r))
     if(i&&j){
       const k=j*(n+1)+i
       index.push(k-n-2,k-n-1,k,k,k-1,k-n-2)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(data,3))
 g.setIndex(index);g.computeVertexNormals();b.add(g,c)
}
function sweep(b,color,r,start,rise,width){
 const points=[],indices=[]
 for(let i=0;i<=156;i++){
   const a=i*tau/156,x=start+rise*(.5+.5*sin(2*a))**1.5
   points.push(...point(x,a,r),...point(x+width,a,r))
   const n=i*2
   if(i)indices.push(n-2,n,n+1,n+1,n-1,n-2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(indices);g.computeVertexNormals();b.add(g,color);g.dispose()
}
function motor(s,p,x,y,z,r){
 p.engines.push([x,y,z,r])
 const small=p.role==='heavy'
 const ring=(u,w,c)=>coil(s,c,x+r*u,r*w,r*.042,y,z,small?16:30)
 const cup=(u,w,v,W,c)=>s.rod(c,[x+r*u,y,z],[x+r*v,y,z],w*r,W*r,small?14:24)
 cup(0,1,.69,.764,dark)
 cup(.69,.764,1.48,.34,0x584332)
 cup(1.48,.34,1.67,.53,steel)
 ring(.026,1,steel);ring(.74,.756,gold);ring(1.37,.418,dark)
 s.rod(carbon,[x+1.46*r,y,z],[x+1.47*r,y,z],r*.34,r*.34,12,true)
 if(!small)for(let i=0;i<9;i++){
   const a=i*tau/9,c=cos(a)*r,k=sin(a)*r
   s.rod(gold,[x+.2*r,y+c*.94,z+k*.94],[x+1.3*r,y+c*.49,z+k*.49],r*.018)
 }
}
function bulkhead(s,x,r,c){
 drum(s,c,x-.017,x+.017,r,r,true)
 coil(s,steel,x,r,.029)
 for(let i=0;i<28;i++){
   const a=tau*i/28
   s.box(i%4?ice:gold,...point(x,a,r),.09,.048,.052,a)
 }
}
function cables(s,x,X,r,angles){
 for(const a of angles){
   const at=(u,d)=>point(u,a,r+d)
   s.rod(steel,at(x,.043),at(X,.043),.037,.037,8)
   s.rod(steel,at(x-.26,0),at(x,.043),.037)
   s.rod(steel,at(X,.043),at(X+.172,0),.037)
   for(let i=0;i<=10;i++)s.box(i%4?ice:dark,...at(x+i*(X-x)/10,.044),.062,.086,.104,a)
 }
}
function core(b,s,p){
 const h=p.length/2,r=p.radius,upper=p.role==='upper'
 const aft=-h+(upper?.91:.64),top=h-(upper?.44:1.37)
 drum(b,white,aft,top,r)
 drum(s,dark,aft-.09,aft,r*.94,r)
 bulkhead(s,aft-.095,r*.943,carbon)
 // Engine bay, flange covers and outer feed tunnels.
 band(b,navy,aft,.332,r)
 band(b,sky,aft+.34,.084,r)
 band(b,red,aft+.492,.044,r)
 for(const x of [aft+.01,aft+.58,aft+.68,top-.82,top-.063])coil(s,steel,x,r,.016)
 for(const x of [aft+.856,top-.994,top-2.118])band(b,ice,x,.036,r)
 for(let i=0;i<24;i++){
   const a=i*tau/24
   if(i%2===0)sector(b,navy,[[top-.788,r+.009],[top-.239,r+.009]],a,a+.262,5)
   s.rod(i%6?ice:steel,point(aft+.014,a,r+.019),point(aft+.318,a,r+.019),.017,.017,5)
   s.box(steel,...point(top-.112,a,r+.006),.143,.052,.092,a)
 }
 cables(s,aft+.757,top-1.478,r,[.12,PI-.12,.91,PI+.91,-.91,-PI-.91])
 for(const side of both){
   const a=side*PI/2
   if(upper)marking(p.node,-3.7,2.947,r+.029,a,1.37)
   else marking(p.node,1.914,3.887,r+.022,a,1.269,'CZ-2F')
 }
 // Painted blue sweep, in two curved layers around the tank.
 sweep(b,blue,r+.012,aft+.633,upper?.48:2.144,.267)
 sweep(b,sky,r+.012,aft+.923,upper?.48:2.144,.072)
 if(upper){
   motor(s,p,-h,0,0,.544)
   for(let j=0;j<4;j++){
     const [x,y,z]=point(-h+.25,PI*j/2,.77)
     motor(s,p,x,y,z,.151)
   }
   drum(b,ice,top,h-.092,r,1.149)
   bulkhead(s,h-.106,1.141,carbon)
   coil(s,gold,h-.062,1.142,.047)
 }else{
   for(const y of both)for(const z of both)motor(s,p,-h,y*.407,z*.407,.346)
   bulkhead(s,top,r,carbon)
   s.gem(steel,top+.039,0,0,.33,.964,.964)
   for(let i=0;i<18;i++){
     const a=tau*i/18
     for(const k of both)s.rod(ice,point(top+.026,a,1.017),point(h-.033,a+k*.1745,1.017),.029)
   }
   coil(s,steel,h-.042,r-.006,.036)
   drum(b,white,h-.061,h+.81,r)
   band(s,steel,h+.68,.07,r)
 }
}
function pod(b,s,p){
 const h=p.length/2,r=p.radius,x=-h+.69,end=h-2.325,a=p.angle
 drum(b,white,x,end,r)
 drum(b,steel,x-.185,x,r*.931,r)
 bulkhead(s,x-.171,r*.923,dark)
 motor(s,p,-h,0,0,.391)
 for(const [u,v,m,n] of [[0,.28,1,.93],[.28,.57,.93,.746],[.57,.8,.746,.41],[.8,1,.41,.019]])
   drum(b,u<.8?white:red,end+u*2.325,end+v*2.325,r*m,r*n)
 for(const [u,c,d] of [[0,navy,.231],[.25,blue,.106],[.399,sky,.035],[.48,ice,.047],[4.105,ice,.038],
   [5.568,blue,.11],[5.763,sky,.37],[6.162,navy,.227],[6.462,red,.056]])band(b,c,x+u,d,r)
 for(const u of [x,x+.658,end-1.532,end-.082,end])coil(s,steel,u,r,.016)
 cables(s,x+.824,end-1.255,r,[a+.81,a-.81])
 for(const u of [-3.386,1.836]){
   s.box(steel,...point(u,a,-r),.219,.171,.34,a)
   for(const k of both)s.rod(dark,point(u+k*.26,a,-.677),point(u,a,-.829),.046)
 }
 // A thin, tapered stability fin with a recessed root.
 const foil=new T.Shape()
 foil.moveTo(x+.56,r-.024);foil.lineTo(x+.127,r+.574);foil.lineTo(x+.654,r+.574)
 foil.lineTo(x+2.168,r-.024);foil.closePath()
 const geo=new T.ExtrudeGeometry(foil,{depth:.043,bevelEnabled:false})
 b.add(geo,white,new T.Matrix4().makeRotationX(a));geo.dispose()
 s.rod(steel,point(x+.66,a,r+.574),point(x+2.18,a,r),.025)
}
function fairing(b,s,p){
 const h=p.length/2,r=p.radius,a=p.side>0?0:PI,end=a+PI
 const profile=[[-h,r],[1.35,r],[1.942,1.13],[2.42,1.014],[2.84,.86],[3.14,.625],[h,.466]]
 sector(b,white,profile,a,end)
 sector(s,dark,profile.map(([x,r])=>[x,r-.026]),a,end)
 for(const theta of [a,end])for(let j=1;j<profile.length;j++){
   const [x,f]=profile[j-1],[X,F]=profile[j]
   s.rod(steel,point(x,theta,f),point(X,theta,F),.019)
 }
 for(const [x,c,d] of [[-h,steel,.074],[-2.991,red,.049],[-2.834,blue,.144],[-2.657,sky,.05],[1.17,steel,.035]])
   sector(b,c,[[x,r+.009],[x+d,r+.009]],a,end)
 marking(p.node,-.83,.911,r+.02,p.side*PI/2,1.371,'logo')
 for(let j=0;j<2;j++){
   const theta=a+.385+j*2.372
   s.box(white,...point(-1.43,theta,r+.064),1.511,.141,.318,theta)
   for(let k=0;k<11;k++)s.box(dark,...point(-2.107+.132*k,theta,r+.142),.021,.035,.328,theta)
   s.rod(ice,point(1.203,theta,r+.115),point(2.102,theta,1.146),.101,.051,16)
   s.rod(carbon,point(1.115,theta,r+.144),point(1.213,theta,r+.117),.13,.076,16)
 }
}
function tower(b,s,p){
 const h=p.length/2
 drum(b,white,-h,-1.303,.498,.221)
 for(let i=0;i<4;i++){
   const a=i*PI/2
   for(const k of both)s.rod(steel,point(-1.435,a+k*.442,.296),point(-.591,a,.185),.026)
   s.rod(white,point(-1.34,a,.252),point(-.197,a,.183),.033)
   s.rod(dark,point(-.512,a,.341),point(-.214,a,.123),.11,.069,14)
   p.engines.push([-.512,cos(a)*.341,sin(a)*.341,.11])
 }
 drum(b,white,-.545,1.231,.203)
 drum(b,red,1.231,1.467,.205,.094)
 drum(s,steel,1.467,h,.047,.014)
 for(const x of [-.48,-.313,.891,1.158])coil(s,dark,x,.203,.017)
}
function heavy(b,s,p){
 const h=p.length/2,r=p.radius,lo=-h+.556,hi=h-.911
 skin(p.node,[[lo,r],[hi,r]],0,tau,'steel',2,5)
 for(let x=lo;x<hi;x+=.514)coil(s,steel,x,r,.012)
 for(const x of [lo+.124,lo+.584,hi-1.207,hi-.814,hi-.481])coil(s,dark,x,r,.022)
 cables(s,lo+.951,hi-1.41,r,[.58,-.58,PI+.58,PI-.58])
 for(let i=0;i<46;i++){
   const a=tau*i/46
   s.rod(steel,point(lo,a,1.265),point(lo+.754,a,1.265),.035)
 }
 bulkhead(s,lo,r,carbon)
 for(const [count,d,r] of [[3,.192,.152],[10,.574,.154],[20,1.015,.147]]){
   for(let i=0;i<count;i++){
     const a=i*tau/count
     motor(s,p,-h,d*cos(a),d*sin(a),r)
   }
 }
 // Vented hot-staging cylinder and steel heat dome.
 bulkhead(s,hi,r,carbon)
 b.gem(steel,hi,0,0,.319,1.18,1.18)
 for(let i=0;i<40;i++){
   const a=i*tau/40
   for(const k of both)s.rod(steel,point(hi,a,r-.041),point(h-.046,a+k*.075,r-.041),.022)
 }
 for(const x of [hi+.116,h-.091,h-.026])coil(s,steel,x,r-.029,.042)
 for(let i=0;i<4;i++){
   const a=PI*.25+i*PI/2
   const at=(u,v)=>[hi-.935,u*cos(a)-v*sin(a),u*sin(a)+v*cos(a)]
   s.rod(dark,at(1.176,0),at(1.516,0),.154)
   for(let j=0;j<=11;j++){
     s.box(j%11?steel:dark,...at(1.587+.076*j,0),.151,.023,.858,a)
     s.box(j%11?steel:dark,...at(2.005,-.418+.076*j),.151,.857,.022,a)
   }
 }
 for(const side of both)marking(p.node,4.113,6.134,1.275,side*PI/2,1.53,'W6')
}
export function* buildLaunchPart(parent,p,materials){
 const node=p.node=new T.Group()
 parent.add(node);node.name=p.name
 p.engines=[]
 const b=builder(node,materials.shell),s=builder(node,materials.seam)
 yield
 const build={core,upper:core,pod,fairing,tower,heavy}[p.role]
 build(b,s,p)
 b.done();s.done()
 return p
}
