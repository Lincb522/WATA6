import * as T from 'three'
import {PI,tau,cos,sin,mix,clamp,group,smooth} from './model.js'

// Dimensions, seat, grip centre and shoe rest. Contact points are in rider
// coordinates, shared by the controls on the bodywork and the bird's pose.
export const cockpit={
  superbike:[[2.13,1.24,.85],[-.012,.806,0,.812],[.452,1.293,.411],[.017,.401,.334]],
  sidecar:[[2.28,1.39,1.63],[.011,.772,-.337,.862],[.446,1.381,.411],[.16,.451,.261]],
  quad:[[2.34,1.33,1.49],[.023,.859,0,.88],[.46,1.427,.437],[.184,.449,.291]],
  buggy:[[3.49,1.89,1.971],[-.134,.712,.343,.791],[.47,1.454,.214],[.632,.59,.169]],
  muscle:[[4.83,1.263,2.119],[-.434,.546,.37,.787],[.519,1.455,.223],[.721,.618,.163]],
  pickup:[[5.11,1.634,2.17],[.262,.877,.381,.882],[.526,1.486,.208],[.718,.59,.16]],
  van:[[4.68,2.86,2.18],[1.182,.897,.358,.811],[.503,1.428,.21],[.67,.558,.16]],
  semi:[[7.41,3.15,2.6],[.625,1.422,.458,1.017],[.501,1.423,.223],[.712,.621,.177]],
  kart:[[1.939,.763,1.31],[-.072,.219,0,.672],[.532,1.394,.197],[.799,.855,.227]],
  vintage:[[3.92,1.192,1.59],[-.297,.572,0,.763],[.506,1.441,.239],[.76,.641,.174]]
}
const S=[-1,1],P='paint',R='rubber',M='alloy',L='leather',H='lamp',D='dash',B='tail'
const ink=0x14171b,graphite=0x31383e,nickel=0x9ca6ab,chrome=0xe0dee1,brass=0xe4932b,ivory=0xffeed0,red=0xec2017,brown=0x794128
const axis=[0,PI/2,0],points=(n,f)=>Array.from({length:n+1},(_,j)=>f(j/n))
const signpow=(x,p)=>Math.sign(x)*Math.abs(x)**p

export function customRoad(id,root,m,atelier,wheel){
 const [size,seat,hand,foot]=cockpit[id]
 const [sx,sy,sz,scale]=seat
 const b=atelier(root,m),motions=[]
 const {box,ball,rod,ring,sheet,path}=b
 const point=([x,y,z],s=1)=>[sx+x*scale,sy+(y-1)*scale,sz+z*s*scale]
 const color={superbike:0x0052db,sidecar:0x46624d,quad:0xd6f024,buggy:0xffaf10,muscle:0xec5119,
   pickup:0x0b5487,van:0x12aeb3,semi:0xa51422,kart:0xec2047,vintage:0x074439}[id]
 const motorbike=['superbike','sidecar','quad'].includes(id)
 const leather=['vintage','sidecar','van','pickup'].includes(id)?brown:ink
 function joint(label,pos,build,move){
   const g=group(root,...pos),a=atelier(g,m)
   g.name=label;build(a);a.finish()
   motions.push(d=>move(g,d))
 }
 function roll(x,z,r,w,steering=false,style=''){
   const f=wheel(root,m,x,r,w,style!=='wire',z<0?-1:1,style,z)
   motions.push(d=>f(d.travel,steering?-d.steer*(motorbike?.158:.284):0))
 }
 // Swept sections of a fairing, nose or fuselage. Width and camber vary
 // independently, with shape power below one producing a rounded rectangle.
 function shell(k,c,sections,z=0,p=.78,arc=tau,offset=0){
   const curves=[1,2,3].map(i=>new T.CatmullRomCurve3(sections.map(q=>new T.Vector3(q[0],q[i],0))))
   const fn=(u,v)=>{
     const a=v*arc+offset,h=curves[0].getPoint(u),ry=curves[1].getPoint(u),rz=curves[2].getPoint(u)
     return [h.x,h.y+ry.y*signpow(cos(a),p),z+rz.y*signpow(sin(a),p)]
   }
   sheet(k,c,sections.length*5,36,fn,true)
   return fn
 }
 function fender(x,z,r,w,c,from=.32,to=2.862){
   const fn=(u,v)=>{
     const a=mix(from,to,u),q=2*v-1,h=r-.052*q**6
     return [x+h*cos(a),r-.062+h*sin(a),z+w*q*.5]
   }
   sheet(P,c,42,12,fn)
   for(const v of [0,1])path(M,chrome,points(23,u=>fn(u,v)),.007,26)
 }
 function lamp(x,y,z,r,c=chrome){
   rod(M,c,[x-r,y,z],[x,y,z],r*.88,r,24)
   ring(M,c,[x,y,z],r*.925,r*.106,axis,28,6)
   ball(H,ivory,[x,y,z],[r*.316,r*.871,r*.871],null,16)
 }
 function brake(x,y,z,w=.09){
   box(M,graphite,[x,y,z],[.064,.088,w+.046],.021)
   box(B,red,[x-.031,y,z],[.031,.061,w],.014)
 }
 function stripes(x,y,z,w,n=5){
   for(let i=0;i<n;i++)box(M,graphite,[x+i*.052,y,z],[.029,.021,w],.007,[0,0,-.42])
 }
 function shock(x,z,y,r,a){
   const at=u=>[x+a*u,mix(y,r,u),z]
   rod(M,chrome,at(0),at(1),.02)
   rod(M,graphite,at(.58),at(1.07),.033)
   path(P,red,points(57,u=>[x+a*u+.039*sin(14*PI*u),mix(y,r,u),z+.039*cos(14*PI*u)]),.009,61,5)
 }
 function burner(pos,r){
   m.exhaust??=new T.MeshStandardMaterial({emissive:0xfc5416,emissiveIntensity:2,transparent:true,opacity:.79,vertexColors:true,depthWrite:false})
   joint('Afterfire',pos,f=>{
     for(const s of S)f.rod('exhaust',s<0?0xffc939:0x6fc6ff,[0,0,0],[s<0?-.45:-.243,.016*s,0],r*(s<0?.75:.912),.002,12)
   },(g,d)=>{
     const hot=Math.max(d.action,d.boost)
     g.visible=hot>.01
     g.scale.set(hot*(.72+.24*sin(66*d.t)+.118*cos(43*d.t)),.8+.2*hot,.8+.2*hot)
   })
 }
 function steering(){
   const [x,y]=point(hand),w=hand[2]*scale
   if(motorbike){
     rod(M,nickel,[x+.051,y-.314,sz],[x+.084,y-.027,sz],.027)
     rod(M,graphite,[x+.069,y-.193,sz],[x+.093,y-.021,sz],.032)
     for(const s of S){
       const p=q=>[x+.106*(1-q),y+.02*(1-q),sz+s*w*q]
       path(M,chrome,[[x+.056,y-.21,sz],[x+.099,y-.044,sz+s*.105],p(.6),p(.806),p(1.207)],.017)
       rod(R,ink,p(.796),p(1.219),.025)
       for(let i=0;i<7;i++)rod(M,i===6?chrome:graphite,p(.806+.063*i),p(.814+.063*i),.026)
       const pad=point(foot,s)
       box(R,ink,[pad[0],pad[1]-.018,pad[2]],[id==='quad'?.38:.135,.036,.132],.016)
       rod(M,nickel,[pad[0],pad[1]-.023,sz], [pad[0],pad[1]-.023,pad[2]],.019)
       path(M,chrome,[p(.779),[x+.05,y-.042,sz+s*w],[x+.043,y-.037,sz+s*w*1.24]],.006,9)
       path(R,graphite,[p(.741),[x+.089,y-.13,sz+s*.165],[x-.023,y-.358,sz+.12*s]],.006)
     }
   }else{
     const classic=id==='vintage'||id==='van'||id==='muscle'
     rod(M,ink,[x,y,sz],[x+.207,y-.256,sz],.043)
     const pivot=group(root,x,y,sz),g=group(pivot),a=atelier(g,m)
     pivot.rotation.z=-.423
     a.ring(L,classic?brown:ink,[0,0,0],w,.016,axis)
     for(let j=0;j<3;j++){
       const q=tau*j/3
       a.rod(M,nickel,[0,0,0],[0,-w*cos(q),w*sin(q)],.023,.014)
     }
     a.rod(M,chrome,[-.021,0,0],[.02,0,0],.047)
     a.rod(M,brass,[-.024,0,0],[-.022,0,0],.031)
     a.finish()
     motions.push(d=>g.rotation.x=-.85*d.steer)
     for(const s of S){
       const p=point(foot,s)
       box(M,nickel,p,[.126,.023,.073],.006,[0,0,.221])
       for(let i=-1;i<=1;i++)box(R,ink,[p[0]+i*.033,p[1]+.012+i*.008,p[2]],[.011,.006,.067])
     }
   }
   rod(M,graphite,[x+.084,y-.065,sz],[x+.17,y+.032,sz],.023)
   const at=[x+(motorbike?.119:.148),y+.046,sz],r=motorbike?.051:.061
   rod(M,chrome,at,[at[0]+.061,at[1]-.016,sz],r,r)
   rod(R,ink,at,[at[0]-.005,at[1],sz],r*.923)
   for(let j=0;j<11;j++){
     const a=j*.412-2.06
     rod(j===10?B:D,ivory,[at[0]-.008,at[1]+r*.75*cos(a),sz+r*.75*sin(a)],[at[0]-.008,at[1]+r*.88*cos(a),sz+r*.88*sin(a)],.002,undefined,6)
   }
   joint('Tachometer',at,h=>h.rod(P,red,[-.011,0,0],[-.011,r*.82,0],.003,.0017,6),(g,d)=>g.rotation.x=-2.11+4.24*d.rpm)
 }
 function bucket(z,k=1){
   const x=sx-.288*scale
   box(L,leather,[x,sy-.067,z],[.693*k,.132,.513*k],.06)
   box(L,leather,[x-.369*k,sy+.174*k,z],[.139,.575*k,.512*k],.069,[0,0,.237])
   box(L,leather,[x-.429*k,sy+.486*k,z],[.144,.224*k,.326*k],.056,[0,0,.237])
   for(const s of S)path(L,ivory,[[x+.297*k,sy,z+s*.195*k],[x-.227*k,sy,z+s*.212*k],[x-.328*k,sy+.193*k,z+s*.207*k],[x-.357*k,sy+.424*k,z+s*.197*k]],.004,11)
   for(let i=-2;i<=2;i++)rod(L,graphite,[x-.291*k,sy+.057*k,z+.062*i],[x-.364*k,sy+.391*k,z+.062*i],.008)
 }
 function windshield(x,y,w,h,rake=.24){
   const p=(u,v)=>[x-rake*v-.12*(u*2-1)**2,y+h*v,(u*2-1)*(w-.068*v)]
   sheet('glass',0x89ccdf,31,9,p)
   for(const v of [0,1])path(M,graphite,points(25,u=>p(u,v)),.018,25)
   for(const u of [0,1])rod(P,color,p(u,0),p(u,1),.041,.029)
   for(const s of S){
     rod(M,chrome,[x-.224,y-.047,s*w],[x-.267,y+.094,s*(w+.109)],.018)
     ball(P,color,[x-.267,y+.098,s*(w+.132)],[.074,.059,.104])
     ball(M,chrome,[x-.329,y+.098,s*(w+.132)],[.018,.048,.075])
   }
 }
 function engine(x,y,z,k=1){
   box(M,graphite,[x,y,z],[.473*k,.433*k,.284*k],.047)
   for(const s of S){
     const p=h=>[x,y,z+h*s*k]
     rod(M,nickel,p(.131),p(.184),.135*k,.124*k,22)
     ring(M,chrome,p(.181),.117*k,.008)
     for(let j=0;j<9;j++)box(M,j%2===0?nickel:graphite,[x,y+.097*k+j*.023*k,z+.101*s*k],[.346*k,.012,.147*k])
     for(let j=0;j<6;j++)rod(M,brass,[x+.09*cos(tau*j/6)*k,y+.09*sin(tau*j/6)*k,z+.18*s*k],[x+.09*cos(tau*j/6)*k,y+.09*sin(tau*j/6)*k,z+.193*s*k],.009,.009,6)
   }
 }
 function bicycle(){
   const sport=id==='superbike',z=sz
   roll(-.724,z,.321,.177,false,sport?'sport':'wire')
   roll(.731,z,.331,.135,true,sport?'sport':'wire')
   fender(.731,z,.39,.189,color,.57,2.78)
   engine(-.029,.451,z)
   for(const s of S){
     const pt=(x,y,d)=>[x,y,z+s*d]
     path(M,graphite,[pt(-.724,.321,.104),pt(-.218,.317,.148),pt(.281,.389,.137),pt(.487,.897,.072)],.037)
     rod(M,nickel,pt(-.724,.321,.103),pt(-.368,.756,.112),.028)
     rod(M,sport?brass:chrome,pt(.731,.331,.086),pt(.446,1.051,.086),.031)
     rod(M,graphite,pt(.731,.331,.086),pt(.617,.621,.086),.041)
     path(M,chrome,[pt(.176,.483,.134),pt(.194,.192,.158),pt(-.116,.172,.201),pt(-.661,.331,.223)],.031)
     rod(M,graphite,pt(-.327,.228,.219),pt(-.841,.414,.229),.064,.059)
     rod(M,chrome,pt(-.797,.398,.229),pt(-.861,.422,.23),.061,.061)
     rod(R,ink,pt(-.858,.422,.23),pt(-.866,.424,.23),.044)
     if(sport)burner(pt(-.865,.424,.23),.052)
     shock(-.674,z+s*.133,.361,.685,.258)
     path(M,graphite,[pt(.526,.979,.101),pt(.565,1.091,.243),pt(.563,1.138,.315)],.011)
     ball(M,nickel,pt(.559,1.142,.335),[.027,.044,.064])
   }
   ball(L,leather,[-.276,sy-.052,z],[.301,.058,.193],[0,0,-.047])
   ball(P,color,[.226,.786,z],[.284,.157,.205],[0,0,.206])
   rod(M,chrome,[.291,.904,z],[.291,.945,z],.049)
   if(sport){
     shell(P,color,[[-1.02,.978,.006,.031],[-.861,.93,.057,.111],[-.589,.849,.092,.201],[-.351,.737,.072,.176],[-.129,.696,.034,.069]],0,.676)
     brake(-.951,.941,0,.106)
     const cowl=shell(P,color,[[.042,.781,.018,.089],[.327,.808,.143,.196],[.568,.875,.169,.252],[.807,.867,.091,.211],[.925,.844,.014,.081]])
     for(const s of S){
       const fair=(u,v)=>{
         const x=mix(-.324+.46*v,.303+.327*v,u)
         return [x,.166+.635*v+.037*u,s*(.166+.111*sin(PI*v)*sin(PI*u)+.042*v)]
       }
       sheet(P,color,24,15,fair)
       for(const [y,c] of [[.198,ivory],[.313,0x24d4df],[.62,ink]]){
         sheet(P,c,20,3,(u,v)=>{const p=fair(u,y+.293*u+.091*v);p[2]+=s*.003;return p})
       }
       box(M,graphite,[.677,.928,.192*s],[.206,.085,.102],.039,[.043,.257*s,-.238])
       path(H,ivory,[[.561,.948,.249*s],[.688,.931,.245*s],[.807,.915,.186*s],[.863,.884,.117*s]],.009,18)
       for(const i of [0,1,2])path(R,graphite,points(13,u=>{const p=fair(.368+.078*i+.133*u,.376+.221*u);p[2]+=s*.005;return p}),.008,13)
       path(H,ivory,points(17,u=>cowl(.595+.341*u,s*(.208+.083*u))),.016)
       path(M,ink,[[-.38,.67,s*.167],[.099,.53,s*.191],[.491,.871,s*.16]],.035)
     }
     sheet('glass',0x305663,28,9,(u,v)=>[.733-.221*v-.099*(u*2-1)**2,.939+.201*v,.172*(2*u-1)])
   }else{
     fender(-.724,z,.38,.214,color,.751,3.346)
     lamp(.624,.939,z,.122)
     brake(-1.06,.496,z)
     for(const s of S)ball(P,ivory,[.207,.796,z+.196*s],[.133,.068,.017],[0,0,.215])
     // A suspended, independently sprung passenger boat with a tonneau.
     const pod=.362
     for(const x of [-.493,.249])rod(M,graphite,[x,.352,z],[x,.378,.726],.027)
     roll(-.381,.743,.321,.135,false,'wire')
     fender(-.381,.743,.383,.173,color)
     const hull=shell(P,color,[[-.884,.551,.036,.042],[-.771,.526,.178,.249],[-.504,.494,.213,.309],[.177,.481,.214,.307],[.504,.481,.163,.232],[.67,.485,.012,.038]],pod,.793)
     ball(L,brown,[-.232,.689,pod],[.387,.059,.244])
     for(const s of S)path(M,brass,points(24,u=>hull(u,s*.206)),.008,25)
     lamp(.527,.637,pod,.063)
     rod(P,ivory,[.064,.512,.663],[.064,.512,.676],.101,.101,32)
     box(P,ink,[.065,.523,.679],[.031,.131,.009],.004,[0,0,-.197])
     box(L,0x834120,[-.661,.757,pod],[.257,.166,.407],.044)
     for(const s of S)box(M,brass,[-.662,.757,pod+s*.117],[.271,.174,.032],.014)
     joint('Pennant',[-.762,.83,.511],a=>{
       a.rod(M,chrome,[0,0,0],[0,.679,0],.009)
       a.sheet(P,red,18,4,(u,v)=>[-u*.446,.649-.215*v*(1-u)-.06*u,.036*sin(9*u)])
       a.sheet(P,ivory,16,2,(u,v)=>[-u*.279,.608-.083*v*(1-u)-.032*u,.038*sin(5.63*u)+.003])
     },(g,d)=>{g.visible=d.action>.024;g.scale.y=.031+.969*d.action;g.rotation.y=.278*sin(9*d.t)})
   }
 }
 function offroad(){
   const atv=id==='quad',x=atv?.691:1.186,z=atv?.519:.801,r=atv?.339:.389
   box(M,graphite,[0,.343,0],[2*x+.297,.166,atv?.462:1.364],.047)
   for(const s of S){
     const p=(a,b,c)=>[a,b,c*s]
     for(const k of S){
       roll(k*x,s*z,r,atv?.254:.323,k>0,'trail')
       for(const q of S)rod(M,ink,p(k*x+.227*q,.36,.169),p(k*x,r,z),.026)
       shock(k*x,z*.746*s,r,r+.404,-.219*k)
       if(atv)fender(k*x,s*z,r+.091,.427,color,.643,2.413)
       box(R,ink,p(k*x-r-.106,.319,z),[.024,.268,.246],.011,[0,0,-.14])
     }
     brake(-x-.152,.735,s*(atv?.257:.51))
     lamp(x+(atv?.282:.426),atv?.811:.768,s*(atv?.218:.457),.089)
     path(M,graphite,[p(x+.142,.378,.312),p(x+.254,.596,.39),p(x+.183,.811,.317),p(x+.183,.819,0)],.029)
   }
   if(atv){
     engine(-.118,.493,0)
     ball(L,ink,[-.237,.795,0],[.462,.067,.252])
     box(P,color,[-.711,.713,0],[.53,.126,.873],.06)
     box(P,color,[.664,.773,0],[.541,.267,.733],.114)
     box(M,ink,[.938,.741,0],[.041,.209,.343],.015)
     for(let i=0;i<5;i++)box(M,nickel,[.96,.681+.029*i,0],[.014,.008,.291],.004)
     box(L,graphite,[.221,.781,0],[.414,.191,.467],.091)
     for(const s of S)path(M,graphite,[[-.519,.59,.252*s],[-.325,.346,.374*s],[.293,.342,.369*s],[.616,.704,.272*s]],.033,18)
     for(let i=0;i<4;i++)box(M,graphite,[.583+i*.057,.901,0],[.021,.023,.413],.009)
     for(let j=-3;j<=3;j++)rod(M,nickel,[-.953,.809,.119*j],[-.51,.809,.119*j],.012)
     for(const x of [-.531,-.927])rod(M,graphite,[x,.812,-.391],[x,.812,.391],.021)
     for(const s of S){
       box(M,graphite,[-.022,.365,.329*s],[.699,.046,.28],.023)
       path(P,color,[[-.711,.681,.331*s],[-.297,.624,.24*s],[.163,.654,.201*s],[.697,.828,.311*s]],.039)
       box(P,color,[.458,1.224,.393*s],[.051,.086,.224],.023,[.16*s,.33*s,-.217])
     }
     rod(M,nickel,[.955,.525,-.19],[.955,.525,.19],.087)
     for(let j=0;j<19;j++)ring(M,chrome,[.955,.525,-.144+j*.016],.088,.008,null,14,5)
     joint('Recovery winch',[1.035,.538,0],a=>{
       a.rod(R,ink,[0,0,0],[1.044,-.288,0],.012)
       a.ring(P,red,[1.063,-.306,0],.063,.016)
     },(g,d)=>{const v=Math.sin(PI*d.pulse);g.scale.set(.114+v,.5+.5*v,1);g.rotation.y=.036*sin(8*d.t)})
   }else{
     for(const s of S){
       const p=(a,b,c)=>[a,b,s*c]
       bucket(sz*s)
       path(M,graphite,[p(-1.322,.482,.53),p(-1.084,1.258,.601),p(-.681,1.683,.639),p(-.097,1.678,.639),p(.818,.816,.676),p(1.291,.468,.588)],.046,33)
       rod(P,color,p(-.778,.389,.671),p(-.681,1.674,.638),.039)
       rod(M,ink,p(-.738,.511,.634),p(.823,.787,.612),.043)
       rod(M,graphite,p(-.944,.464,.562),p(-.686,1.627,-.509),.036)
       box(P,color,p(.034,.562,.661),[1.45,.31,.097],.043,[0,0,.064])
       box(P,color,p(1.116,.808,.468),[.964,.137,.274],.067,[0,0,-.097])
       box(M,ink,p(.496,.78,.347),[.313,.154,.664],.071)
       rod(M,nickel,p(-.646,1.272,.637),p(-.745,1.302,.731),.014)
       rod(M,ink,p(-.745,1.302,.731),p(-.946,1.993,.767),.011)
       box('flare',red,p(-.953,1.987,.767),[.037,.061,.036],.012)
       for(let j=0;j<4;j++)box(P,ink,p(-.51+.123*j,.533+.006*j,.711),[.074,.273,.012],0,[0,0,-.49])
     }
     for(const x of [-.679,-.131])rod(M,ink,[x,1.672,-.652],[x,1.672,.652],.039)
     box(P,color,[1.113,.733,0],[1.093,.181,1.229],.081,[0,0,-.139])
     stripes(.797,.866,0,.63)
     engine(-1.214,.584,0,1.129)
     box(M,ink,[1.624,.639,0],[.073,.159,.584],.031)
     for(let i=-4;i<=4;i++)box(M,nickel,[1.666,.641,i*.06],[.013,.119,.024],.004)
     joint('Search array',[-.118,1.718,0],a=>{
       a.rod(M,chrome,[0,0,-.56],[0,0,.56],.03)
       for(let i=-2;i<=2;i++){
         a.rod(M,graphite,[-.075,.108,i*.216],[.031,.108,i*.216],.107,.102)
         a.rod(H,ivory,[.031,.108,i*.216],[.047,.108,i*.216],.089)
       }
     },(g,d)=>{g.rotation.z=1.301*(1-d.actuate);g.rotation.y=d.actuate*.168*sin(d.t*4.571)})
   }
 }
 function coach(){
   const van=id==='van',pickup=id==='pickup',sport=id==='muscle',truck=id==='semi'
   const x=truck?3.574:pickup?2.438:sport?2.313:2.222
   const span=truck?1.074:sport?.816:.876
   const z=truck?1.128:sport?.906:.939
   const wheels=truck?[-2.953,-1.789,2.469]:pickup?[-1.517,1.603]:sport?[-1.493,1.417]:[-1.456,1.369]
   const r=truck?.509:pickup?.448:van?.364:.355
   const top=truck?1.894:van?1.203:pickup?1.134:.823
   const hood=truck?1.406:van?1.844:pickup?1.18:.236
   const low=truck?.547:pickup?.42:van?.231:.192
   const width=truck?.338:pickup?.313:.26
   const start=truck?-.761:-x
   box(M,graphite,[0,low,0],[2*x-.26,.194,z*1.478],.074)
   box(P,color,[(x+start)/2,low+.189,0],[x-start,.394,z*1.37],.106)
   bucket(sz,scale/.804);bucket(-sz,scale/.804)
   box(L,graphite,[hood-.066,top-.157,0],[.266,.277,z*1.757],.068)
   windshield(hood,top,z-.086,truck?.398:van?.253:sport?.307:.311,van?.093:.221)
   // Side skins share a continuous waistline. Wheel wells are actual cutouts.
   const taper=X=>(sport?.124:.061)*smooth(x-.45,x,Math.abs(X))
   const deck=X=>top-(sport?.091:.07)*smooth(hood+.196,x,X)+.065*Math.exp(-(((X-wheels.at(-1))*2.62)**2))
   function side(X,v,s,bias=0){
     const d=Math.min(...wheels.map(p=>Math.abs(X-p)))
     const a=r+.075
     const edge=mix(r+Math.sqrt(Math.max(0,a*a-d*d)),low,smooth(a-.006,a+.057,d))
     return [X,mix(edge,deck(X),v),s*(z-taper(X)+.019*sin(v*PI)-.014*(1-v)+bias)]
   }
   for(const s of S){
     const p=(a,b,c)=>[a,b,c*s]
     sheet(P,color,247,9,(u,v)=>side(mix(start,x,u),v,s),s<0)
     sheet(P,color,198,2,(u,v)=>{const q=side(mix(start,x,u),1,s);q[2]*=1-.146*v;return q})
     for(const X of wheels){
       roll(X,s*span,r,width,X>0,truck?'truck':pickup?'trail':van?'white':'')
       if(truck&&X<0){
         rod(R,ink,p(X,r,.625),p(X,r,.91),r*.986,r*.986,38)
         fender(X,s*.946,r+.097,.628,graphite)
         box(R,ink,p(X-.61,.371,.942),[.031,.628,.607],.015)
         continue
       }
       const a=r+.093
       path(M,pickup?ink:chrome,points(40,u=>p(X+a*cos(PI*u),r+a*sin(u*PI),z+.012)),pickup?.039:.012,42)
       sheet(R,ink,42,2,(u,v)=>p(X+(a-.009)*cos(PI*u),r+(a-.009)*sin(PI*u),z-.267*v))
     }
     path(M,chrome,points(91,u=>side(mix(start,x,u),.918,s,.009)),.008,98,5)
     const archX=wheels.at(-1)
     const yoke=(u,v)=>[mix(hood+.041,x-.076,u),deck(mix(hood+.041,x-.076,u))+.016+.053*sin(PI*v)*sin(PI*u),s*(z-.132+.082*v)]
     sheet(P,color,32,7,yoke,s<0)
     path(M,chrome,points(36,u=>yoke(u,.119)),.005,36,6)
     box('flare',brass,p(archX+r+.128,deck(archX+r+.128)-.123,z-.018),[.094,.045,.028],.014)
     const seam=truck?-.624:Math.max(sx-.884,wheels[0]+r+.111)
     for(const a of [seam,Math.min(hood,wheels.at(-1)-r-.161)])
       if(a>start)path(R,ink,points(12,u=>side(a,u,s,.005)),.004,12,5)
     box(M,chrome,p(seam+.197,top-.122,z+.023),[.193,.027,.027],.012)
     const frontLip=x-.176
     for(let j=0;j<3;j++)box(M,sport?graphite:nickel,p(frontLip-.091*j,deck(frontLip)-.193,z-.01),[.039,.103,.025],.009,[0,.08*s,-.19])
     box(M,chrome,p(x-.038,low+.053,z*.51),[.211,.142,z*.992],.047)
     box(M,nickel,p(-x+.051,low+.064,z*.503),[.213,.145,z*.988],.046)
     brake(-x,low+.278,s*(z-.192),sport?.406:.176)
     if(sport)for(const q of [.593,.812])lamp(x+.033,top-.212,q*s,.098)
     else lamp(x+.03,top-(truck?.544:.293),s*(z-.218),truck?.138:.129)
     box('flare',0xf17a1c,p(x+.019,low+.187,z-.191),[.043,.065,.16],.019)
   }
   // Nose, grille, tail panel and full-depth dash.
   box(P,color,[x-.134,(low+top-.064)/2,0],[.278,top-.068-low,z*1.853],.09)
   box(P,truck?ink:color,[-x+.101,low+.196,0],[.211,.268,z*1.739],.052)
   if(!van){
     const w=truck?.555:.438,h=truck?.478:sport?.142:.196,y=truck?1.24:top-.231
     box(M,ink,[x+.009,y,0],[.119,2*h,w*2],.053)
     for(let j=-8;j<=8;j++)box(M,truck?chrome:nickel,[x+.071,y,j*w*.109],[.028,h*1.811,.019],.008)
     box(M,chrome,[x+.084,y,0],[.031,.041,2*w],.012)
     ball(P,color,[x+.106,y,0],[.03,.077,.096])
   }
   const deckPoint=(u,v)=>{
     const X=mix(hood,x,u),q=v*2-1
     return [X,deck(X)+.046*(1-q*q),q*(z-taper(X))]
   }
   sheet(P,color,39,22,deckPoint,true)
   if(sport){
     for(const s of S){
       path(P,color,[[-2.196,.815,.861*s],[-1.571,.89,.907*s],[-1.163,.876,.901*s],[-.914,.817,.881*s]],.046,24)
       box(M,chrome,[-2.341,.628,.479*s],[.066,.142,.739],.023)
       for(let i=0;i<3;i++)box(B,red,[-2.374,.629,(.258+i*.223)*s],[.033,.097,.185],.015)
       for(let j=0;j<3;j++)rod(M,graphite,[1.496+j*.081,.785,s*.589],[1.518+j*.081,.763,s*.755],.012)
     }
     box(P,color,[-1.761,.704,0],[1.077,.262,1.792],.122)
     box(P,ink,[-2.147,.867,0],[.265,.054,1.814],.023,[0,0,-.167])
     for(const s of S){
       sheet(P,ink,28,5,(u,v)=>{const p=deckPoint(u,.5+s*(.023+.106*v));p[1]+=.004;return p})
       box(P,ink,[-1.72,.838,s*.153],[.924,.006,.196])
       rod(M,chrome,[-2.346,.173,s*.621],[-2.067,.173,s*.621],.074)
       rod(R,ink,[-2.354,.173,s*.621],[-2.34,.173,s*.621],.061)
       for(let j=0;j<4;j++)box(M,graphite,[.526+j*.064,.487,s*.927],[.032,.236,.011],.004,[0,0,-.19])
     }
     joint('Blower intake',[1.173,.829,0],a=>{
       a.box(M,chrome,[0,.039,0],[.497,.182,.416],.062)
       for(const i of [-1,0,1]){
         a.rod(M,graphite,[.201,.056,i*.136],[.304,.056,i*.136],.068,.067)
         a.rod(P,red,[.304,.056,i*.136],[.309,.056,i*.136],.058)
       }
     },(g,d)=>g.position.y=.802+.153*d.boost+.006*d.rpm*sin(d.t*44))
     joint('Supercharger pulley',[1.416,.886,0],a=>{
       a.ring(M,chrome,[0,0,0],.075,.013,axis)
       for(let i=0;i<3;i++)a.rod(M,graphite,[0,0,0],[0,.075*cos(tau*i/3),.075*sin(tau*i/3)],.009)
     },(g,d)=>{g.position.y=.813+.153*d.boost;g.rotation.x=d.travel*5.1+d.t*.875})
   }else if(pickup){
     sheet(R,ink,22,9,(u,v)=>[-.698,1.012+.502*u,(2*v-1)*.755])
     box(M,chrome,[-.671,1.611,0],[.079,.066,1.824],.031)
     for(const s of S){
       box(P,ivory,[.137,.64,s*.954],[1.628,.077,.028],.013)
       for(let j=0;j<4;j++)box(M,graphite,[.796+.056*j,.91,s*.966],[.032,.126,.021],.008,[0,0,-.164])
       box(M,graphite,[2.418,.856,.501*s],[.11,.167,.263],.049)
       box(H,ivory,[2.476,.856,.501*s],[.017,.113,.212],.008)
     }
     box(P,color,[-.709,1.227,0],[.113,.816,1.879],.041)
     box(M,ink,[-1.548,.754,0],[1.528,.12,1.794],.023)
     for(let i=-6;i<=6;i++)rod(M,graphite,[-2.32,.825,i*.12],[-.812,.825,i*.12],.017)
     for(const s of S){
       box(M,chrome,[-1.621,1.143,s*.869],[1.627,.068,.14],.033)
       path(M,chrome,[[-1.274,1.139,s*.761],[-.899,1.603,s*.725],[-.884,1.686,s*.512],[-.894,1.687,0]],.039)
       box(M,graphite,[.091,.353,s*.963],[1.872,.097,.212],.041)
       for(let j=0;j<5;j++)box(M,nickel,[-.067+j*.192,.403,s*.963],[.047,.012,.167],.006)
     }
     box(L,brown,[-1.238,.927,0],[.612,.263,.596],.027)
     for(const i of [-1,1])box(M,brass,[-1.238,.928,.209*i],[.621,.27,.039],.018)
     joint('Drop tailgate',[-2.362,.762,0],a=>{
       a.box(P,color,[0,.185,0],[.107,.379,1.729],.051)
       a.box(M,chrome,[-.061,.284,0],[.037,.071,.327],.016)
       a.box(M,ink,[.06,.178,0],[.019,.299,1.656])
     },(g,d)=>g.rotation.z=1.588*smooth(0,.248,d.pulse)*(1-smooth(.716,1,d.pulse)))
   }else if(van){
     for(const s of S){
       const z=s*.907
       box(P,ivory,[-.883,1.623,z],[2.669,.881,.099],.049)
       box(P,ivory,[.977,1.098,z],[2.268,.204,.136],.067)
       for(let i=0;i<3;i++){
         const X=-1.744+.841*i
         box(M,graphite,[X,1.641,z+.054*s],[.774,.607,.027],.013)
         box(P,0x244c60,[X,1.641,z+.071*s],[.698,.526,.019],.009)
         rod(M,chrome,[X+.066,1.38,z+.086*s],[X+.066,1.894,z+.086*s],.013)
         for(let j=0;j<3;j++)box(L,0xe9b55e,[X-.314+.027*j,1.645,z+.084*s],[.021,.494,.023],.006)
       }
       for(let i=0;i<3;i++)path(P,[0xe66a3f,0xffca5e,ivory][i],points(42,u=>[-2.118+4.197*u,.958+.059*sin(u*19.6)+.031*i,s*.969]),.014,43)
       path(P,ivory,[[2.194,1.151,s*.902],[2.224,.978,s*.631],[2.235,.739,0]],.092,16)
       box(M,graphite,[1.042,.229,s*.943],[.917,.068,.137],.031)
     }
     for(const s of S){
       box(M,graphite,[-.631,.624,.956*s],[1.79,.044,.037],.018)
       box(M,chrome,[-.233,1.074,.963*s],[.137,.039,.024],.011)
       for(let i=0;i<6;i++)box(M,graphite,[-1.973+i*.052,1.112,.954*s],[.025,.11,.027],.011,[0,0,-.196])
       lamp(2.279,.711,s*.736,.122)
     }
     for(const j of [-1,0,1])box(M,chrome,[2.271,.43+.049*j,0],[.053,.028,.794],.011)
     box(P,ivory,[-2.143,1.639,0],[.143,.927,1.796],.064)
     box(P,0x234658,[-2.224,1.682,0],[.033,.551,1.382],.016)
     box(P,ivory,[-.912,2.036,0],[2.776,.167,1.947],.074)
     ring(M,chrome,[2.281,.748,0],.132,.019,axis)
     for(let j=0;j<3;j++)rod(M,chrome,[2.282,.744,0],[2.282,.744+.124*cos(j*tau/3),.124*sin(j*tau/3)],.013)
     joint('Canvas loft',[-2.186,2.06,0],a=>{
       a.box(P,ivory,[1.264,.037,0],[2.612,.126,1.706],.061)
       for(const s of S) {
         a.ball(P,s<0?0xffac39:0xef5046,[1.21,.217,s*.393],[1.38,.049,.248],[0,0,.034],32)
         a.ball(P,ivory,[1.21,.26,s*.393],[1.024,.012,.019],[0,0,.034])
         a.box(M,graphite,[1.21+.803*s,.146,0],[.074,.093,1.594],.036)
       }
     },(g,d)=>g.rotation.z=.233*d.actuate)
     joint('Tent',[-2.188,2.057,0],a=>{
       for(const s of S)a.sheet(L,0xe9ac51,31,5,(u,v)=>[2.481*u,.599*u*v,s*(.794+.006*cos(46*u))])
       a.box(L,0xf1bd68,[2.427,.293,0],[.128,.591,1.567],.04)
       a.box(R,graphite,[2.494,.323,0],[.013,.292,1.011],.006)
     },(g,d)=>g.scale.y=.012+.988*d.actuate)
   }else{
     box(M,ink,[-2.149,.875,0],[2.398,.201,1.333],.067)
     rod(M,graphite,[-2.414,.892,0],[-2.414,1.081,0],.603,.574,32)
     for(const s of S){
       for(let j=0;j<8;j++)box(M,chrome,[1.486+.072*j,1.712,s*1.146],[.031,.188,.043],.011,[0,0,-.189])
       box(P,color,[2.561,1.154,1.161*s],[1.622,.194,.256],.089,[0,0,-.091])
       rod(M,chrome,[1.109,.858,1.157*s],[1.109,1.969,1.157*s],.126)
       for(let j=0;j<6;j++)ring(M,graphite,[1.109,1.548+.051*j,1.157*s],.129,.011,[PI/2,0,0],22)
       box(M,chrome,[.901,1.952,1.277*s],[.086,.38,.103],.037)
       for(const y of [1.819,2.077])rod(M,nickel,[.902,y,1.261*s],[1.167,1.773,1.082*s],.016)
       for(let j=0;j<5;j++)ball('flare',brass,[.154+.174*j,.414,1.218*s],[.022,.023,.023],null,10)
     }
     rod(M,chrome,[1.619,1.954,0],[3.377,1.862,0],.015)
     box(P,color,[-.526,1.953,0],[.659,1.982,2.241],.193)
     box(P,color,[-.481,2.903,0],[.869,.258,2.301],.119)
     for(let j=-4;j<=4;j++)ball('flare',brass,[-.087,2.966,.253*j],[.085,.052,.064],null,12)
     for(const s of S){
       const z=s*1.122
       rod(M,chrome,[-.829,1.137,z],[-.829,3.09,z],.093)
       rod(M,graphite,[-.829,3.09,z],[-.829,3.101,z],.073)
       for(let j=0;j<5;j++)ring(M,graphite,[-.829,1.301+j*.207,z],.094,.011,[PI/2,0,0],22)
       rod(M,chrome,[-1.188,.592,z*.708],[-.434,.592,z*.708],.234,.234,22)
       for(const x of [-1.041,-.688])rod(M,graphite,[x-.037,.592,z*.708],[x,.592,z*.708],.241)
       for(let i=0;i<3;i++)box(M,chrome,[.549,.446+.236*i,s*(1.159-.04*i)],[1.049,.064,.233],.023)
       path(P,ivory,[[-.716,1.54,z],[-.201,1.433,z+.014*s],[.944,1.331,z+.016*s],[2.218,1.563,z+.013*s],[3.272,1.501,z+.005*s]],.049)
     }
   }
 }
 function kart(){
   for(const s of S){
     for(const x of [-.586,.579])roll(x,s*.51,.157,x>0?.147:.207,x>0,'race')
     const z=s*.391
     path(P,red,[[-.717,.167,z],[-.357,.152,z],[.187,.171,z],[.586,.183,s*.301],[.782,.187,.196*s]],.025)
     box(P,color,[.034,.188,s*.483],[.722,.224,.224],.067)
     for(let i=0;i<3;i++)box(P,ivory,[-.204+.084*i,.18,s*.596],[.039,.17,.014],.006,[0,0,-.372])
     rod(M,nickel,[.532,.158,.065*s],[.591,.163,.536*s],.023)
     rod(M,graphite,[.56,.151,s*.237],[.804,.169,s*.392],.024)
   }
   box(M,ink,[0,.128,0],[1.36,.046,.723],.022)
   box(P,color,[.829,.181,0],[.245,.196,1.136],.091)
   box(P,ivory,[.873,.249,0],[.122,.091,.556],.044)
   box(P,color,[.488,.341,0],[.105,.402,.213],.049,[0,0,.489])
   box(P,ivory,[.543,.366,0],[.043,.217,.183],.019,[0,0,.489])
   box(M,ink,[-.834,.176,0],[.185,.191,1.109],.086)
   bucket(0,.759)
   engine(-.479,.323,.291,.644)
   rod(M,chrome,[-.536,.324,-.28],[-.919,.354,-.28],.059)
   burner([-.913,.354,-.28],.06)
   brake(-.907,.204,0)
 }
 function vintage(){
   for(const s of S){
     const z=.669*s
     for(const X of [-1.22,1.243]){
       roll(X,z,.378,.164,X>0,'wire')
       fender(X,z,.457,.222,color,.684,2.592)
       rod(M,nickel,[X,.378,.196*s],[X,.378,z],.045)
       for(let j=0;j<4;j++)path(M,nickel,[ [X-.389,.344+j*.011,s*.425],[X,.272+j*.011,s*.425],[X+.389,.344+j*.011,s*.425]],.011,11)
     }
     box(L,brown,[-.06,.266,s*.503],[1.467,.064,.249],.029)
     rod(M,chrome,[-1.751,.327,s*.475],[.817,.433,s*.475],.047)
     for(let j=0;j<4;j++)path(M,nickel,[[.867+.154*j,.721,.347*s],[.866+.154*j,.626,.484*s],[.821+.14*j,.432,.479*s],[.431,.416,.471*s]],.032)
     lamp(1.538,.799,.492*s,.127,brass)
     brake(-1.373,.684,s*.334,.087)
   }
   shell(P,color,[[-1.898,.624,.012,.018],[-1.57,.659,.219,.314],[-1.19,.662,.325,.464],[-.954,.607,.214,.431],[-.843,.515,.029,.35]])
   box(P,color,[-.244,.432,0],[1.533,.246,.821],.094)
   for(const s of S){
     box(P,color,[-.336,.623,s*.394],[1.235,.367,.087],.041)
     rod(P,ivory,[-.163,.634,.419*s],[-.163,.634,.442*s],.156,.156,29)
     for(const i of [-1,1])box(P,ink,[-.163+.052*i,.635,.447*s],[.039,.166,.012],.005,[0,0,-.179])
   }
   bucket(0,.857)
   shell(P,color,[[.192,.623,.217,.376],[.341,.654,.323,.411],[1.206,.665,.305,.358],[1.774,.67,.26,.31]],0,.549)
   for(const x of [.431,1.398])path(L,brown,points(23,u=>[x,.661+.326*signpow(cos((u-.5)*PI),.521),.399*signpow(sin((u-.5)*PI),.583)]),.021,24)
   box(M,brass,[1.774,.674,0],[.123,.613,.704],.057)
   box(R,ink,[1.838,.674,0],[.018,.54,.612],.009)
   for(let i=-6;i<=6;i++)box(M,nickel,[1.864,.671,.044*i],[.014,.506,.011])
   ball(M,chrome,[1.703,.989,0],[.062,.049,.062])
   windshield(.231,.871,.379,.147,.061)
   joint('Cooling impeller',[1.889,.699,0],a=>{
     for(let i=0;i<5;i++){
       const q=tau*i/5
       a.ball(M,brass,[0,.117*cos(q),.117*sin(q)],[.022,.113,.047],[q,.173,0],14)
     }
     a.rod(M,chrome,[-.017,0,0],[.047,0,0],.063)
   },(g,d)=>{g.rotation.x=d.t*3.9+d.travel+.81*d.rpm+tau*17*smooth(0,1,d.pulse)})
 }
 if(id==='superbike'||id==='sidecar')bicycle()
 else if(id==='buggy'||id==='quad')offroad()
 else if(id==='kart')kart()
 else if(id==='vintage')vintage()
 else coach()
 steering()
 b.finish()
 return {seat,size,move(t,travel,steer,speed,boost,action,pulse,rpm,brake,throttle,gear){
   // Hydraulic and electrical accessories use the action envelope even on
   // vehicles whose special action has no effect on engine thrust.
   const actuate=action*smooth(0,.168,pulse)
   const d={t,travel,steer,speed,boost,action,pulse,rpm,brake,throttle,gear,actuate}
   for(const f of motions)f(d)
 }}
}
