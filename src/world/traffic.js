// Island traffic. All clocks use simulation time, including moving colliders.
import * as T from 'three'
import {finish as vehicleFinish} from '../finish.js'
import {roads,hubs} from './geo.js'
import {seedRandom} from '../model.js'
import {displacedPose} from './trafficForces.js'
import {carLimit} from './evacuation.js'
import {waterMotion} from '../hazardMath.js'
import {swells,wavePoint} from '../water.js'

const {sin,cos,abs,hypot,atan2,PI}=Math, tau=2*PI
const ink=0x162029,glass=0x274655,sand=0xfff4db,silver=0xb2c1c3,red=0xbb3224
const vec=(x,y,z)=>new T.Vector3(x,y,z)

// Build a single indexed vertex-colour mesh for each reusable moving part.
function kit(){
 const p=[],c=[],index=[],paint=new T.Color()
 function point(color,x,y,z){
   paint.setHex(color)
   c.push(paint.r,paint.g,paint.b)
   return p.push(x,y,z)/3-1
 }
 function quad(a,b,d,e){index.push(a,b,d,a,d,e)}
 function face(color,a,b,d,e){quad(...[a,b,d,e].map(v=>point(color,...v)))}
 function box(color,x,y,z,w,h,d){
   const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=z-d/2,f=z+d/2
   const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f],E=[l,b,k],F=[r,b,k],G=[r,t,k],H=[l,t,k]
   face(color,A,B,C,D);face(color,F,E,H,G);face(color,B,F,G,C)
   face(color,E,A,D,H);face(color,D,C,G,H);face(color,E,F,B,A)
 }
 function rod(color,start,end,r,sides=6){
   const a=vec(...start),b=vec(...end),u=b.clone().sub(a).normalize()
   const v=vec(0,0,0).crossVectors(u,abs(u.y)>.9?vec(1,0,0):vec(0,1,0)).normalize()
   const w=vec(0,0,0).crossVectors(u,v),first=p.length/3
   for(let j=0;j<sides;j++){
     const angle=tau*j/sides
     const q=v.clone().multiplyScalar(r*cos(angle)).addScaledVector(w,r*sin(angle))
     point(color,...q.clone().add(a));point(color,...q.add(b))
     const k=first+j*2,m=first+((j+1)%sides)*2
     quad(k,m,m+1,k+1)
     if(j>0&&j<sides-1)index.push(first,m,k,first+1,k+1,m+1)
   }
 }
 // Longitudinal sections [x, bottom, top, beam/2, roof/2].
 function shell(color,rows){
   const origin=p.length/3
   for(const [x,b,t,r,u=r*.86] of rows){
     const h=t-b,k=p.length/3
     for(const [z,y] of [[-r*.86,b],[r*.86,b],[r,b+.19*h],[r,b+.7*h],[u,t],[-u,t],[-r,b+.7*h],[-r,b+.19*h]])point(color,x,y,z)
     if(k>origin)for(let j=0;j<8;j++){const a=k+j,b=k+(j+1)%8;quad(a-8,a,b,b-8)}
   }
   const last=p.length/3-8
   for(let i=1;i<7;i++)index.push(origin,origin+i,origin+i+1,last,last+i+1,last+i)
 }
 function mesh(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(p,3))
   g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(index)
   g.computeVertexNormals()
   return g
 }
 return {point,quad,face,box,rod,shell,mesh}
}

function automobile(open=false){
 const paint=kit(),trim=kit(),lamp=kit(),wheel=kit(),brake=kit(),panes=kit()
 const body=0xffffff,rubber=0x10161f,alloy=0xd5e0df
 // Loft an indexed grid with shared normals. Separate grids at panel
 // creases keep a narrow specular line along each shoulder.
 function skin(part,rows){
   let prev
   for(const row of rows){
     const next=row.map(v=>part.point(...v))
     if(prev)for(let j=1;j<next.length;j++)part.quad(prev[j-1],prev[j],next[j],next[j-1])
     prev=next
   }
 }
 // x, bonnet height, shoulder half-width, bottom of the rolled wheel arch.
 const rows=[[-2.14,.786,.79,.323],[-2.106,.88,.826,.29],[-1.943,.976,.874,.263],[-1.79,.983,.89,.265]]
 for(const d of [-1,1]){
   for(let i=0;i<=8;i++){
     const a=PI*i/8,x=d*1.38-.366*cos(a)
     rows.push([x,d<0?.985-.013*(x+1.38):.921-.163*(x-1.38)-.121*(x-1.38)**2,.901+.018*sin(a),.333+.366*sin(a)])
   }
   if(d===-1)rows.push([-.979,.979,.89,.263],[-.19,.964,.896,.252],[.85,.955,.89,.253],[.976,.95,.89,.264])
 }
 rows.push([1.79,.823,.895,.266],[1.938,.791,.865,.27],[2.091,.741,.831,.292],[2.147,.659,.797,.323])
 const bow=(x,z)=>x-Math.sign(x)*Math.min(1,Math.max(0,(abs(x)-1.8)/.292))*.20*abs(z)**3
 const edge=(x,y,z,c=body)=>[c,bow(x,z),y,z]
 const shell=(e,[x,h,r,b])=>{
   const shoulder=Math.max(h-.091,b+.074),flare=b>.3&&abs(x)<1.8?.028:0
   return [edge(x,h,0),edge(x,h-.013,e*r*.54),edge(x,h-.029,e*r*.77),
     edge(x,h-.026,e*r*.868),edge(x,h-.051,e*r*.953),
     edge(x,shoulder,e*r),edge(x,b+(shoulder-b)*.53,e*(r-.006+flare*.48),0xf2f2f2),
     edge(x,b+.028,e*(r-.018+flare),0xe2e2e2),edge(x,b,e*(r-.026+flare),0xb4b4b4)]
 }
 for(const e of [-1,1]){
   // The passenger compartment is a real cavity. On the near side
   // substitute an open sill for the hinged front door during boarding.
   const shoulders=rows.map(row=>shell(e,row))
   const rear=rows.findIndex(r=>r[0]===-.979),forward=rear+2
   skin(paint,shoulders.slice(0,rear+1))
   skin(paint,shoulders.slice(forward))
   skin(paint,shoulders.slice(rear,forward+(open&&e<0?0:1)).map(v=>v.slice(3)))
   trim.box(0x17171e,-.32,.348,0,2.1,.046,1.635)
   trim.box(0x3a3740,-.255,.764,e*.374,.145,.735,.537)
   trim.box(0x241f2a,-.245,1.137,e*.374,.128,.211,.367)
   trim.box(0x29232f,.028,.463,e*.374,.513,.101,.512)
   trim.box(0x262933,.777,.876,e*.385,.305,.159,.775)
   skin(trim,rows.map(row=>{
     const [x,,r,b]=row
     return [[rubber,...shell(e,row).at(-1).slice(1)],edge(x,b,.684*e,rubber)]
   }))
 }
 trim.box(rubber,0,.287,0,3.93,.117,1.38)
 // Wrap the fascias to the same cubic radius as the fenders. Light pipes
 // and vents use normal offsets so they stay flush at the corners.
 for(const d of [-1,1]){
   const row=d>0?rows.at(-1):rows[0],x=row[0],h=row[1]
   const at=(z,y,offset=0)=>[bow(x,z)+d*offset,y,z]
   function ribbon(part,col,pts,depth){
     skin(part,pts.map(([z,y,t])=>[[col,...at(z,y,depth)],[col,...at(z,t,depth)]]))
   }
   for(const e of [-1,1]){
     const outline=shell(e,row)
     skin(paint,outline.slice(0,6).map(([c,u,v,z])=>[[c,u,v,z],[0xe1e1e1,u,.323,z]]))
     const last=outline[5]
     paint.face(body,last.slice(1),[last[1],.323,last[3]],outline[8].slice(1),outline[7].slice(1))
     const band=(part,color,pts,o)=>ribbon(part,color,pts.map(([z,b,t])=>[e*z,b,t]),o)
     band(trim,rubber,[[0,.306,.358],[.45,.3,.343],[.75,.307,.366],[.793,.339,.387 ]],.023)
     band(trim,0x687179,[[0,.298,.311],[.45,.292,.305],[.762,.299,.312]],.028)
     if(d>0){
       band(trim,ink,[[0,.416,.643],[.283,.415,.642],[.399,.461,.614]],.014)
       band(trim,silver,[[0,.637,.646],[.289,.635,.643],[.399,.609,.617]],.024)
       for(let j=0;j<3;j++){
         const b=.461+j*.055
         band(trim,0x718091,[[0,b,b+.011],[.344,b,b+.011]],.024)
       }
       band(trim,rubber,[[.452,.391,.435],[.657,.383,.483],[.74,.408,.49],[.707,.38,.408]],.019)
       band(trim,silver,[[.49,.396,.407],[.657,.391,.402],[.728,.41,.421]],.028)
       band(trim,ink,[[.367,.605,.639],[.473,.531,.639],[.666,.538,.626],[.791,.578,.599]],.019)
       band(lamp,0xd6eeff,[[.426,.606,.621],[.469,.568,.589],[.666,.584,.608],[.769,.587,.598]],.026)
       for(const z of [.504,.592])band(lamp,0xe0e8ee,[[z,.559,.594],[z+.055,.562,.597]],.029)
       band(lamp,0xff761c,[[.705,.563,.581],[.768,.583,.59]],.028)
       trim.face(ink,at(e*.79,.572,.022),[1.903,.628,e*.885],[1.876,.689,e*.871],at(e*.79,.611,.022))
       lamp.face(0xe2edff,at(e*.78,.58,.029),[1.903,.648,e*.891],[1.889,.665,e*.886],at(e*.78,.598,.029))
     }else{
       band(trim,0x381828,[[0,.683,.729],[.414,.684,.738],[.532,.616,.736],[.782,.644,.712]],.015)
       band(lamp,0xe01f12,[[0,.697,.712],[.481,.701,.716],[.713,.695,.711],[.78,.67,.685]],.025)
       // The stop material is front-sided. Both lenses must face aft.
       const stop=[[.447,.684,.715],[.545,.642,.705],[.758,.655,.696]]
       band(brake,0xff321a,e>0?stop.reverse():stop,.019)
       band(trim,rubber,[[.33,.326,.375],[.599,.305,.437],[.746,.319,.418]],.029)
       band(lamp,0xf4311b,[[.523,.463,.48],[.727,.458,.479]],.01)
       trim.rod(silver,[-2.069,.349,e*.57],[-2.153,.349,e*.57],.067,9)
       trim.rod(rubber,[-2.148,.349,e*.57],[-2.157,.349,e*.57],.051,9)
     }
   }
   const y=d>0?.426:.555
   trim.box(0x182634,x+d*.039,y,0,.022,.113,.377)
   trim.box(d>0?0xecf4ea:0xffdb86,x+d*.051,y,0,.007,.086,.333)
   for(let j=0;j<7;j++)trim.box(ink,x+d*.058,y,(j-3)*.038,.007,j===2?.016:.049,j%3?.019:.012)
   trim.rod(silver,[x,.599+(d<0?.103:0),0],[x+d*.03,.599+(d<0?.103:0),0],.036,6)
 }
 // Pillars frame a continuous, crowned windscreen and rear light.
 for(const d of [-1,1]){
   const rear=d<0,x=rear?-1.492:1.182,X=rear?-.839:.46,y=rear?.963:.924
   const pane=(s,t)=>[d*(abs(x)*(1-t)+abs(X)*t+(.083-.046*t)*(1-s*s)+.037*sin(t*PI)),
     y+(1.399-y)*t+.011*(1-s*s),s*(.77-.151*t)]
   skin(panes,[-1,-.53,0,.53,1].map(s=>[0,.15,.62,.95,1].map((t,i)=>[
     [0x172738,0x274254,0x456278,0x364e65,ink][i],...pane(s,t)])))
   for(const e of [-1,1]){
     paint.rod(body,pane(e,0),pane(e,1),rear?.035:.032,7)
     trim.rod(ink,pane(e*.948,0),pane(e*.948,1),.014,5)
   }
   if(!rear)for(const s of [-.85,.08])trim.rod(rubber,pane(s,.092),pane(s+.72,.105),.012,4)
 }
 const roof=[[-.929,1.379,.58],[-.845,1.416,.641],[-.663,1.453,.657],[-.213,1.47,.659],[.247,1.456,.648],[.45,1.418,.641],[.543,1.385,.59]]
 skin(paint,roof.map(([x,h,w])=>[-1,-.92,-.61,0,.61,.92,1].map(z=>[body,x,h-.027*z*z-.021*z**12,w*z])))
 for(const e of [-1,1]){
   const p=(x,y,z)=>[x,y,z*e]
   const glassRows=[[-1.203,.963,-.803,1.379],[-1.066,.96,-.72,1.386],[-.19,.937,-.19,1.397],[.856,.923,.44,1.388],[1.176,.914,1.16,.942]]
   skin(panes,(open&&e<0?glassRows.slice(0,3):glassRows).map(([x,y,u,v])=>[[ink,...p(x,y,.813)],[0x233849,...p(.9*x+.1*u,y*.9+v*.1,.804)],
     [0x344b5b,...p(.32*x+.68*u,y*.32+v*.68,.713)],[0x182633,...p(u,v,v<1?.779:.644)]]))
   trim.rod(ink,p(-.19,.934,.805),p(-.19,1.395,.652),.046)
   trim.rod(silver,p(-1.464,.967,.821),p(1.16,.916,.82),.013,5)
   paint.face(body,p(-1.558,.961,.759),p(-1.194,.949,.834),p(-.796,1.391,.675),p(-.871,1.387,.623))
   paint.rod(body,p(1.173,.908,.791),p(.457,1.395,.638),.031)
   trim.rod(ink,p(.855,.941,.811),p(.463,1.39,.642),.023,5)
   paint.rod(body,p(-1.2,.965,.818),p(-.798,1.383,.655),.023,5)
   trim.rod(ink,p(-.814,1.387,.649),p(.46,1.387,.647),.016,5)
   trim.box(rubber,0,.282,.888*e,2.05,.065,.071)
   trim.box(0x8d9799,0,.321,.917*e,1.97,.016,.019)
   for(const x of [-.19,.844])trim.rod(ink,p(x,.302,.882),p(x,.9,.902),.006,4)
   for(const x of [-.89,.018]){
     if(open&&e<0&&x>0)continue
     trim.box(ink,x,.823,.901*e,.186,.035,.023)
     trim.rod(silver,p(x-.075,.834,.923),p(x+.075,.834,.923),.013,5)
   }
   trim.rod(ink,p(.821,.934,.776),p(.811,1.024,.967),.024,5)
   skin(paint,[[.741,1.04,.052,.114],[.785,1.042,.063,.123],[.852,1.047,.052,.104],[.891,1.041,.026,.069]].map(([x,y,h,w])=>
     Array.from({length:9},(_,j)=>[body,...p(x,y+h*sin(PI*j/4),.969+w*cos(PI*j/4))])))
   paint.rod(body,p(.749,1.04,.971),p(.885,1.04,.971),.051,7)
   trim.face(0x90b9cc,p(.735,1.002,.876),p(.735,1.001,1.05),p(.735,1.08,1.061),p(.735,1.078,.881))
   trim.rod(ink,p(.745,.995,.878),p(.757,.994,1.073),.012,5)
   lamp.face(0xffbe62,p(.884,1.04,.936),p(.88,1.04,1.019),p(.827,1.033,1.093),p(.888,1.028,.93))
   for(const x of [-1.38,1.38]){
     skin(trim,Array.from({length:9},(_,i)=>{
       const a=PI*i/8
       return [.311,.368].map(r=>[rubber,...p(x+r*cos(a),.333+r*sin(a),.921)])
     }))
   }
   // A single revolved profile carries the tread bevel, sidewall,
   // polished rim and recessed vent. Both wheels spin on the axle.
   const wp=(a,r,z)=>p(cos(a)*r,sin(a)*r,z)
   skin(wheel,Array.from({length:17},(_,j)=>[
     [.297,.745,0x16181d],[.334,.779,0x16191d],[.334,.911,0x121417],[.313,.941,0x24272b],
     [.257,.949,0x121417],[.246,.955,alloy],[.226,.952,silver],[.222,.917,0x222939],[0,.914,0x121722]
   ].map(([r,z,col])=>[col,...wp(j*PI/8,r,z)])))
   for(let j=0;j<5;j++){
     const a=tau*j/5
     for(const t of [-1,1])wheel.face(t<0?alloy:0x9dacad,
       wp(a-.41,.048,.966),wp(a+.41,.048,.966),wp(a+.061+t*.13,.228,.953),wp(a-.07+t*.13,.228,.953))
   }
   wheel.rod(0x718489,p(0,0,.936),p(0,0,.969),.065,10)
   wheel.rod(ink,p(0,0,.965),p(0,0,.975),.04,8)
 }
 brake.box(0xff2512,-1.037,1.298,0,.043,.027,.434)
 return {paint,trim,lamp,wheel,brake,panes}
}

function cruiser(){
 const hull=kit(),cloth=kit()
 hull.shell(0xf4eee1,[[-4.6,-.3,.65,1.23,1.41],[-2.4,-.84,.78,1.66,1.8],[.4,-.94,.88,1.61,1.82],[3,-.64,1,1.08,1.16],[5,-.22,1.25,.023,.05]])
 hull.box(0xaa7747,-2.6,.79,0,3.45,.087,2.55)
 hull.box(sand,-.43,1.04,0,4.4,.51,2.22)
 hull.box(glass,-.46,1.39,0,3.51,.32,2.04)
 hull.box(0xfff3da,-.46,1.58,0,3.66,.106,2.16)
 hull.rod(silver,[.83,.66,0],[.83,13.52,0],.071)
 hull.rod(silver,[.84,2.04,0],[-4.27,2.22,0],.058)
 hull.rod(silver,[.84,8.5,-1.06],[.84,8.5,1.06],.036)
 for(const e of [-1,1]){
   hull.rod(silver,[.83,13.46,0],[.83,8.51,1.06*e],.013,4)
   hull.rod(silver,[.83,8.51,1.06*e],[.61,.9,1.52*e],.015,4)
   for(const x of [-1.5,-.47,.56])hull.box(sand,x,1.39,1.021*e,.09,.34,.06)
   const rail=[[-4.47,1.33,1.36*e],[-2.5,1.46,1.79*e],[.36,1.56,1.82*e],[2.98,1.68,1.158*e],[4.94,1.94,.062*e]]
   rail.forEach(([x,y,z],i)=>{
     if(i){
       hull.rod(0x244559,[x,y-.81,z],[rail[i-1][0],rail[i-1][1]-.81,rail[i-1][2]],.078)
       hull.rod(silver,rail[i-1],rail[i],.023)
     }
     hull.rod(silver,[x,y-.73,z],[x,y,z],.024)
   })
 }
 hull.rod(silver,[.83,13.46,0],[4.96,1.29,0],.024)
 hull.rod(silver,[.83,13.46,0],[-4.57,.73,0],.022)
 hull.face(red,[.82,13.4,0],[-.48,13.35,.22],[-.45,13.17,.26],[.82,13.03,0])
 // Two cambered, tapering panels with a sun stripe in the upper main.
 for(const dir of [-1,1]){
   const point=(u,v)=>[.82+dir*(.14+u*(dir<0?4.62:3.81))*(1-v*.97),2.22+v*(dir<0?10.73:9.71)-u*(1-v)*(dir<0?0:.91),(.74*sin(PI*u)+.13*u)*(1-v)]
   for(let i=0;i<8;i++)for(let row=0;row<12;row++){
     const a=i/8,b=(i+1)/8,l=row/12,h=(row+1)/12
     const part=dir>0||row===7||row===9?cloth:hull
     part.face(part===cloth?0xffffff:0xfff5db,point(a,l),point(b,l),point(b,h),point(a,h))
   }
 }
 return {hull,cloth}
}

// Join the coastal carriageway to the two inland roads, rounding junctions.
// Interpolate by arc length, so a car crossing a survey vertex never teleports.
function circuit(){
 const route=[...roads[0]].reverse().concat(roads[1].slice(1),roads[4].slice(1,-1).reverse())
 const points=[]
 route.forEach(([x,z],i)=>{
   function toward(j){
     const [a,b]=route[(i+j+route.length)%route.length],s=Math.min(.14,9/hypot(a-x,b-z))
     return [x+(a-x)*s,z+(b-z)*s]
   }
   const [a,b]=toward(-1),[c,d]=toward(1)
   for(let j=0;j<=10;j++){
     const t=j/10,u=1-t
     points.push([u*u*a+2*u*t*x+t*t*c,u*u*b+2*u*t*z+t*t*d])
   }
 })
 let length=0
 const lane=points.map(([x,z],i)=>{
   const [a,b]=points[(i+points.length-1)%points.length],[c,d]=points[(i+1)%points.length]
   // Unit tangents must be added as vectors across the +/- PI seam.
   const ux=(x-a)/hypot(x-a,z-b)+(c-x)/hypot(c-x,d-z)
   const uz=(z-b)/hypot(x-a,z-b)+(d-z)/hypot(c-x,d-z)
   const theta=atan2(-uz,ux)
   return {x:x+3.25*sin(theta),z:z+3.25*cos(theta),yaw:theta}
 })
 const spans=[]
 lane.forEach((a,i)=>{
   const b=lane[(i+1)%lane.length],dx=b.x-a.x,dz=b.z-a.z
   const distance=hypot(dx,dz),n=Math.ceil(distance/6)
   const turn=atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw))
   // Constrain lateral acceleration through the bends and slow at the port.
   const cap=Math.max(3.5,Math.sqrt(3.2*distance/Math.max(.001,abs(turn))))
   for(let j=0;j<n;j++){
     const x=a.x+dx*j/n,z=a.z+dz*j/n,limit=z>-12&&x>-735&&x<-85?12:18
     spans.push({x,z,yaw:a.yaw+turn*j/n,dx:dx/n,dz:dz/n,turn:turn/n,
       distance:length,ds:distance/n,v:Math.min(cap,limit)})
     length+=distance/n
   }
 })
 // The backward pass reserves braking distance, the forward pass limits
 // acceleration. Walk across the loop seam twice to keep velocity continuous.
 const n=spans.length
 for(let j=2*n-1;j>=0;j--){
   const a=spans[j%n],b=spans[(j+1)%n]
   a.v=Math.min(a.v,Math.sqrt(b.v*b.v+2*3.6*a.ds))
 }
 for(let j=0;j<2*n;j++){
   const a=spans[j%n],b=spans[(j+1)%n]
   b.v=Math.min(b.v,Math.sqrt(a.v*a.v+2*2.4*a.ds))
 }
 let period=0
 spans.forEach((a,i)=>{
   const b=spans[(i+1)%n],dt=2*a.ds/(a.v+b.v)
   a.start=period;a.end=period+=dt;a.acc=(b.v-a.v)/dt
 })
 function place(time,out){
   const cycles=Math.floor(time/period),d=time-cycles*period
   let low=0,high=spans.length-1
   while(low<high){
     const mid=(low+high)>>1
     if(spans[mid].end<=d)low=mid+1
     else high=mid
   }
   const s=spans[low],t=d-s.start,travel=t*(s.v+.5*s.acc*t),u=travel/s.ds
   out.speed=s.v+s.acc*t
   out.x=s.x+u*s.dx;out.z=s.z+u*s.dz;out.yaw=s.yaw+s.turn*u
   return cycles*length+s.distance+travel
 }
 return {place,period}
}

function seaplane(){
 const frame=kit(),prop=kit(),ochre=0xffb925
 frame.shell(ochre,[[-6,-.04,.27,.16],[-2.6,-.21,.48,.46],[-1.75,-.61,.86,.79],[.14,-.73,.94,.87],[1.54,-.64,.89,.86],[2.3,-.55,.53,.63],[3.8,-.45,.43,.54],[4.1,-.28,.26,.32]])
 frame.shell(glass,[[-1.58,.21,.98,.858,.71],[1.06,.14,1.07,.89,.74],[2.35,.18,.375,.65,.57]])
 frame.rod(silver,[3.91,0,0],[4.37,0,0],.16,10)
 frame.box(ochre,.08,1.11,0,1.94,.17,13.94)
 frame.box(ochre,-5.31,.32,0,1.13,.112,4.53)
 frame.face(red,[-5.91,.19,0],[-6.12,2.37,0],[-5.35,2.37,0],[-4.11,.25,0])
 frame.box(sand,-5.62,1.89,0,.919,.19,.049)
 for(const e of [-1,1]){
   frame.box(red,.08,1.115,6.54*e,1.966,.19,.55)
   frame.box(ink,.12,.91,3.86*e,1.48,.22,.3)
   frame.rod(ochre,[-.22,-.52,.64*e],[.14,1,4.25*e],.057)
   frame.rod(ochre,[1.33,-.52,.64*e],[.49,1,4.25*e],.052)
   frame.rod(ink,[.96,.142,.896*e],[.96,1.05,.762*e],.049)
   frame.rod(ink,[-.31,.142,.896*e],[-.31,1.05,.762*e],.049)
   frame.rod(red,[-4.88,.1,.24*e],[-1.74,-.16,.797*e],.067)
   frame.box(red,.02,-.17,.852*e,3.51,.12,.085)
   for(const x of [-1.63,1.51])frame.rod(silver,[x,-.4,.61*e],[x,-1.71,1.07*e],.063)
   frame.rod(sand,[-2.7,-1.68,e*1.08],[2.45,-1.68,e*1.08],.257,8)
   frame.rod(ochre,[2.42,-1.66,e*1.08],[3.28,-1.42,e*1.08],.234,8)
   prop.box(ink,0,e*.672,0,.056,1.345,.178)
   prop.box(ochre,0,e*1.269,0,.064,.123,.185)
 }
 return {frame,prop}
}

function gull(){
 const torso=kit()
 torso.shell(sand,[[-.51,.05,.079,.083],[-.13,-.08,.087,.092],[.157,-.08,.105,.089],[.346,.036,.134,.066],[.384,.066,.112,.022]])
 torso.rod(0xe99d39,[.359,.067,0],[.491,.05,0],.019)
 torso.face(0xc4d1d5,[-.18,.03,-.05],[-.18,.03,.05],[-.56,.084,.162],[-.56,.084,-.162])
 const wings=[kit(),kit()]
 wings.forEach((wing,i)=>{
   const e=i?1:-1
   wing.face(0xf6f3df,[.121,.034,0],[-.17,.019,0],[-.121,.158,.43*e],[.138,.162,.39*e])
   wing.face(0xe3eaee,[.138,.162,.39*e],[-.121,.158,.43*e],[-.159,.044,.67*e],[.008,.064,.65*e])
   for(let j=0;j<4;j++){
     const x=-.158+j*.041
     wing.face(0x303440,[x,.048,.64*e],[x+.053,.048,.64*e],[x-.052,-.027,(.71+j*.039)*e],[x-.105,-.037,(.69+j*.039)*e])
   }
 })
 return {torso,wings}
}

// Bake light attenuation and foam once in local metres. These linear RGBA
// masks are shared across the fleet and work in both standard renderers.
function imprint(width,height,x0,x1,beam,shade){
 const bytes=new Uint8Array(width*height*4)
 for(let row=0,i=0;row<height;row++)for(let col=0;col<width;col++){
   const x=x0+(x1-x0)*(col+.5)/width,z=beam*(.5-(row+.5)/height)
   const [r,g,b,a]=shade(x,z)
   bytes[i++]=r;bytes[i++]=g;bytes[i++]=b;bytes[i++]=255*Math.min(1,Math.max(0,a))
 }
 const map=new T.DataTexture(bytes,width,height)
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
const bell=v=>Math.exp(-v*v)
function roadMasks(batch,cars){
 const contact=imprint(128,64,-3.3,3.3,3.4,(x,z)=>{
   const end=Math.max(0,abs(x)-1.65),edge=Math.max(0,abs(z)-.64)
   const wheel=bell((abs(x)-1.38)/.32)*bell((abs(z)-.84)/.17)
   const shade=.52*bell(end/.55)*bell(edge/.34)+.25*bell(end/.87)*bell(edge/.53)
   return [4,6,9,shade+.52*wheel]
 })
 const light=imprint(384,128,-8,19,8,(x,z)=>{
   const front=x>0,t=abs(x)-2.04,reach=front?16.7:5.8
   const width=.14+t*(front?.098:.078),edge=Math.min(1,t*1.7)
   const lamp=bell((abs(z)-.63)/width)+.52*bell(z/(width*1.5))
   const mirror=bell((abs(z)-.61)/.12)*bell(t/2.2)
   const alpha=t>0?(lamp*.8+mirror*.65)*edge*(1-t/reach)**2:0
   return front?[255,226,170,alpha]:[255,22,5,alpha]
 })
 function stamp(name,w,d,x,map,add){
   const plane=new T.PlaneGeometry(w,d).rotateX(-PI/2).translate(x,add?.018:.014,0)
   const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
     polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
     blending:add?T.AdditiveBlending:T.NormalBlending})
   const mesh=batch(name,plane,cars,material,false)
   mesh.renderOrder=add?2:1
   return mesh
 }
 return [stamp('Strada · contact patch',6.6,3.4,0,contact,false),stamp('Strada · dipped beams',27,8,5.5,light,true)]
}

function bowWaves(parent,boats){
 const rng=seedRandom(1775)
 const map=imprint(256,128,-23,4.7,14,(x,z)=>{
   const t=4.7-x,d=abs(z),age=t/27.7
   const noise=.35+.65*rng(),foam=d+.076*sin(x*3+z*2)+.085*cos(x*1.7-z*3)
   const rim=1.42*(1-Math.exp(-t*.68))+t*.19
   const wash=bell((foam-rim)/(.13+age*.68))+.49*bell((foam-rim+.51)/(.08+age*.52))
   const churn=x<-4.4?bell(d/(1.03-age*.66))*(.62+.33*cos(4*t-z*3)):0
   const alpha=(wash+churn)*noise*(1-age)*Math.min(1,t)
   return [186,235,242,alpha]
 })
 // One deforming grid for all wakes. Bend each ribbon to the shared ocean
 // surface so the foam never tilts with the mast while a yacht is heeling.
 const length=18,across=6,vertices=boats*(length+1)*(across+1)
 const pos=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage)
 const uv=[],index=[],geometry=new T.BufferGeometry()
 for(let i=0;i<boats;i++)for(let u=0;u<=length;u++)for(let v=0;v<=across;v++){
   const k=uv.length/2,l=k+across+1
   uv.push(u/length,v/across)
   if(u<length&&v<across)index.push(k,l,k+1,k+1,l,l+1)
 }
 geometry.setIndex(index);geometry.setAttribute('position',pos)
 const normals=new Float32Array(pos.count*3)
 for(let i=1;i<normals.length;i+=3)normals[i]=1
 geometry.setAttribute('normal',new T.BufferAttribute(normals,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.86})
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Regatta · bow waves';mesh.frustumCulled=false
 parent.add(mesh)
 const perHull=28,transform=new T.Matrix4()
 const droplets=new T.InstancedMesh(new T.OctahedronGeometry(1),
   new T.MeshBasicMaterial({color:0xebfbff,transparent:true,depthWrite:false}),boats*perHull)
 droplets.name='Regatta · bow spray';droplets.frustumCulled=false
 droplets.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(droplets)
 const seeds=Array.from({length:perHull},()=>[rng(),rng(),rng()])
 let last=-Infinity
 return (time,wind,regatta,light,particles)=>{
   // Wake geometry has a separate cadence. Keep vehicle matrices and
   // colliders at simulation frequency even on high refresh rate phones.
   material.opacity=light
   if(time>=last&&time-last<1/30-1e-5)return
   last=time
   let k=0,drops=0
   for(const {ob,phase,speed} of regatta){
     const c=cos(ob.yaw),s=sin(ob.yaw),wake=.44+.56*speed+.04*sin(time*1.66+phase)
     const count=Math.floor(perHull*particles*speed)
     for(let j=0;j<count;j++){
       const [r,b,f]=seeds[j],side=j%2?1:-1
       const launch=(.72+1.37*b)*(.7+.47*wind)*speed,life=2*launch/9.81
       const p=((time+phase)*(.92+.15*f)/life+r)%1,age=life*p
       const along=3.5-r*1.23-age*speed*3.8,across=side*(.99+r*.54+age*(1.6+.92*f))
       const x=ob.x+c*along+s*across-age*wind,z=ob.z-s*along+c*across+age*wind*.35
       const y=wavePoint(x,z,time,wind).y+.046+age*(launch-4.905*age)
       const rad=(.027+.07*f)*speed*(.42+.58*sin(PI*p))
       transform.makeScale(rad*1.46,rad*.85,rad).setPosition(x,y,z)
       droplets.setMatrixAt(drops++,transform)
     }
     const ox=ob.x+(4.7-27.7*wake)*c+7*s,oz=ob.z-(4.7-27.7*wake)*s+7*c
     const ux=27.7*wake*c/length,uz=-27.7*wake*s/length,vx=-14*s/across,vz=-14*c/across
     const first=k
     for(let u=0;u<=length;u++){
       for(let v=0;v<=across;v++){
         pos.setXYZ(k++,ox+u*ux+v*vx,-9.952,oz+u*uz+v*vz)
       }
     }
     // Same six swells as wavePoint. Advance phase by regular grid intervals
     // instead of evaluating a dozen trig functions at each foam vertex.
     for(const [dx,dz,period,h,p] of swells){
       const f=tau/period,angle=f*(ox*dx+oz*dz)-Math.sqrt(9.81*f)*time+p
       const ru=f*(ux*dx+uz*dz),rv=f*(vx*dx+vz*dz),amplitude=h*(.61+1.37*wind)
       const cu=cos(ru),su=sin(ru),cv=cos(rv),sv=sin(rv)
       let x=cos(angle)*amplitude,y=sin(angle)*amplitude,idx=first*3+1
       for(let u=0;u<=length;u++){
         let a=x,b=y
         for(let v=0;v<=across;v++){
           pos.array[idx]+=b;idx+=3
           const next=a*cv-b*sv
           b=b*cv+a*sv;a=next
         }
         const next=x*cu-y*su
         y=y*cu+x*su;x=next
       }
     }
   }
   pos.needsUpdate=true
   droplets.count=drops;droplets.material.opacity=light
   droplets.instanceMatrix.needsUpdate=true
 }
}

export function createTraffic(parent){
 const rng=seedRandom(497193),meshes=[],obstacles=[]
 const matte=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68})
 const enamel=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.29,metalness:.18})
 const bulbs=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,color:new T.Color(2.5,2.5,2.5)})
 const work=new T.Object3D()
 function batch(name,model,n,material=matte,shadows=true){
   const mesh=new T.InstancedMesh(model.isBufferGeometry?model:model.mesh(),material,n)
   mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.castShadow=shadows;mesh.receiveShadow=true
   // Distributed moving objects span the island. A cached initial bounding
   // sphere would cull part of a flock when its orbit leaves that volume.
   mesh.frustumCulled=false
   parent.add(mesh);meshes.push(mesh)
   return mesh
 }
 function pose(x,y,z,yaw,bank=0,pitch=0,scale=1){
   work.position.set(x,y,z);work.rotation.set(bank,yaw,pitch,'YXZ')
   work.scale.setScalar(scale);work.updateMatrix()
   return work.matrix
 }
 function bounds(y,w,h,d){
   const collider={x:0,y,z:0,w,h,d,yaw:0}
   obstacles.push(collider)
   return collider
 }
 const kerb=[[-630,-5.72,Math.PI],[-421,-5.72,Math.PI],[-211,-5.72,Math.PI],
   [-650,5.72,0],[-542,5.72,0],[-366,5.72,0],[-130,-5.72,Math.PI],[215,5.72,0],[488,-5.72,Math.PI],[831,5.72,0]]
 // Keep the painted panel on the front hinge, with the latch travelling
 // outwards. The inner lining and window frame turn with the outer skin.
 const surround=new T.Group(),hinge=new T.Group()
 parent.add(surround);surround.add(hinge);hinge.name='Strada · hinge'
 const glazing=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide})
 const panel=kit(),inset=kit(),opening=kit(),window=kit()
 panel.shell(0xffffff,[[-1.02,.342,.918,.027],[-.87,.304,.948,.039],[-.08,.312,.934,.041],[0,.357,.924,.035]])
 inset.box(ink,-.505,.627,.046,.94,.492,.03)
 inset.box(0x52464a,-.505,.705,.066,.84,.13,.07)
 inset.box(silver,-.35,.73,.098,.227,.038,.021)
 inset.box(silver,-.832,.822,-.056,.162,.036,.038)
 inset.box(ink,-.51,.942,0,1.044,.043,.089)
 window.face(glass,[-1,.96,0],[-.78,1.388,0],[-.288,1.37,0],[0,.96,0])
 inset.rod(ink,[-1,.941,0],[-1,1.39,0],.024)
 inset.rod(ink,[-1,1.39,0],[-.29,1.39,0],.021)
 inset.rod(ink,[-.29,1.39,0],[0,.947,0],.021)
 opening.box(0x111621,-.497,.65,0,.985,.62,.042)
 const upholstery=matte.clone()
 const skin=new T.Mesh(panel.mesh(),enamel.clone())
 hinge.add(skin,new T.Mesh(inset.mesh(),upholstery),new T.Mesh(window.mesh(),glazing))
 const exposed=automobile(true),interior=new T.Group()
 interior.add(new T.Mesh(exposed.paint.mesh(),skin.material),new T.Mesh(exposed.trim.mesh(),enamel),
   new T.Mesh(exposed.panes.mesh(),glazing))
 const filler=new T.Mesh(opening.mesh(),matte)
 surround.add(filler,interior)
 const profiles={muscle:0xec5119,van:0x416880,pickup:0xe59433,rally:0x287bbc,semi:0xc73a2d}
 function animateDoor(w,c){
   const b=c.world?.boarding,car=b?.car?b.car.source.streetCar:w.streetCar
   const model=b?.car?.source.parkedId||c.id
   const on=b&&b.centerX!=null&&!b.saddle&&(car||profiles[model])
   const k=on?T.MathUtils.smoothstep(b.progress,b.pulling?.025:.08,b.pulling?.174:.34)*
     (1-T.MathUtils.smoothstep(b.progress,b.pulling?.89:.72,b.pulling?.994:.96)):0
   hinge.visible=surround.visible=k>.001
   if(!hinge.visible)return
   surround.position.set(b.centerX,w.floor||0,b.centerZ)
   surround.rotation.y=-b.heading
   surround.scale.z=b.side
   skin.material.color.setHex(car?.finish??profiles[model])
   const x=car?.842:(c.world.doorOffset||0)+.55
   const z=car?-.933:-((b.car?b.car.d*.5+.558:c.world.doorRadius??1.57)-.54)
   const h=!car&&model==='semi'?.59:0
   hinge.position.set(x,h,z)
   hinge.rotation.y=-k*1.14
   filler.position.set(x,h,z)
   filler.visible=!car;interior.visible=!!car
   if(car){
     interior.position.y=.022
     const m=pose(0,-200,0,0,0,0,.001)
     for(const mesh of [chassis,fittings,windows]){
       mesh.setMatrixAt(car.slot,m);mesh.instanceMatrix.needsUpdate=true
     }
   }
 }
 hinge.visible=surround.visible=false
 let fixedStops=0
 const cars=34+kerb.length,loop=circuit(),body=automobile()
 const chassis=batch('Strada · enamel',body.paint,cars,enamel)
 const fittings=batch('Strada · windows & trim',body.trim,cars,enamel)
 const windows=batch('Strada · glazing',body.panes,cars,glazing,false)
 const lamps=batch('Strada · lights',body.lamp,cars,bulbs,false)
 const brakes=batch('Strada · stop',body.brake,cars,new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(3,.85,.85)}),false)
 const axles=batch('Strada · wheels',body.wheel,2*cars,upholstery)
 for(const part of [chassis,fittings,axles,interior,hinge])vehicleFinish(part)
 const [shadow,pools]=roadMasks(batch,cars)
 const fleet=Array.from({length:cars},(_,i)=>{
   const colors=[0xffeabf,0x13646b,0xac291a,0xd8e1e3,0x28465c,0xf19c29,0x778775,0x613842]
   chassis.setColorAt(i,new T.Color(colors[i%colors.length]))
   const o=bounds(.754,4.34,1.465,1.873)
   o.roadCar=true
   o.occupied=!kerb[i]||i===1||i===4||i===8
   o.streetCar={slot:i,finish:colors[i%colors.length]}
   if(kerb[i]){
     const [x,z,yaw]=kerb[i]
     Object.assign(o,{x,z,yaw,pulledOver:true,speed:0})
     return {o,start:0,clock:0,fraction:0,braking:true}
   }
   let start=(i-kerb.length+.24+rng()*.46)*loop.period/(cars-kerb.length)
   // Leave garage exits clear at time zero, even on the oncoming lane.
   for(let j=0;j<6;j++){
     loop.place(start,o)
     if(!hubs.some(h=>hypot(h.x-o.x,h.z-o.z)<50)&&hypot(o.x,o.z)>60)break
     start+=2.2
   }
   return {o,start,clock:start,fraction:1}
 })
 const paths=[[-705,221,606,105,4],[200,542,395,245,4],[-1170,807,402,338,3],[1435,351,439,188,4]]
 const boats=paths.reduce((n,r)=>n+r[4],0),boat=cruiser(),regatta=[]
 const hulls=batch('Regatta · yacht',boat.hull,boats)
 const sails=batch('Regatta · spinnaker',boat.cloth,boats)
 const wakes=bowWaves(parent,boats)
 for(const [x,z,a,b,n] of paths){
   const offset=rng()*tau
   for(let j=0;j<n;j++){
     sails.setColorAt(regatta.length,new T.Color([0xf26b35,0xfef5e1,0x1884a6,0xf9c05e,0x42948f][regatta.length%5]))
     regatta.push({x,z,a,b,phase:offset+j*tau/n,ob:bounds(-9.62,9.5,2.65,3.45)})
   }
 }
 const plane=seaplane()
 const airframe=vehicleFinish(batch('Seaplane · pontoon',plane.frame,1,enamel,false))
 const propeller=batch('Seaplane · airscrew',plane.prop,1,matte,false)
 const clusters=[[-168,67,9],[-555,29,14],[704,426,36],[794,1019,23],[-1188,56,20],[133,45,12]]
 const birds=clusters.flatMap(([x,z,h])=>Array.from({length:7},()=>({
   x:x+rng()*18-9,z:z+rng()*14-7,h:h+rng()*7,
   r:12+24*rng(),speed:.17+rng()*.23,phase:rng()*tau,size:.8+rng()*.32
 })))
 const bird=gull(),bodies=batch('Gulls · flock',bird.torso,birds.length,matte,false)
 const wings=bird.wings.map((wing,i)=>batch('Gulls · wing '+i,wing,birds.length,matte,false))
 let wind=.2,foam=.86,particles=1,slow=0
 function weather({night=0,dusk=0,storm=0,rain=0,wet=0,wind:breeze=.2,graphics,emergency=0}={}){
   slow=emergency
   wind=breeze
   particles=Math.max(0,Math.min(1,(graphics?.particles??100)*.01))
   foam=.86-.53*night-.22*dusk-.17*storm
   const twilight=Math.max(night,.63*dusk,.69*storm,.36*rain)
   bulbs.color.setScalar(1.36+5.1*twilight)
   pools.material.opacity=twilight*(.65+.46*wet)
   pools.visible=twilight>.025
   shadow.material.opacity=.91-.26*night-.15*rain
 }
 // Route time follows the driven distance. Traffic should queue behind a
 // stopped or parked vehicle and resume from the same spot when it moves.
 let lastTime
 function following(car,dt,player,vehicles,event){
   const {o}=car,u=cos(o.yaw),v=-sin(o.yaw)
   let gap=Infinity
   function consider(b){
     if(!b||b.source===o||abs(b.y-o.y)>(b.h+o.h)*.5)return
     const x=b.x-o.x,z=b.z-o.z
     if(x*x+z*z>1600)return
     const along=x*u+z*v
     if(along<=0)return
     const c=abs(cos(b.yaw-o.yaw)),s=abs(sin(b.yaw-o.yaw))
     if(abs(z*u-x*v)>.5*(o.d+c*b.d+s*b.w)+.18)return
     const dist=along-.5*(o.w+c*b.w+s*b.d)
     gap=Math.min(gap,dist)
   }
   consider(player)
   for(const b of vehicles)consider(b)
   const pace=Math.max(3.5,o.speed||12)
   const emergency=o.emergency>0||o.abandoned
   if(o.emergency>0)o.emergency=Math.max(0,o.emergency-dt)
   const desired=emergency?0:Math.min(1-.74*slow,carLimit(event,o.x,o.z,0,-o.yaw,pace)/pace,Math.sqrt(2*5.8*Math.max(0,gap-1.22))/pace)
   car.braking=emergency||desired<car.fraction-.035||gap<1.4
   const rate=desired>car.fraction?2.65:8.6
   car.fraction+=Math.sign(desired-car.fraction)*Math.min(abs(desired-car.fraction),dt*rate/pace)
   car.clock+=Math.min(dt*car.fraction,Math.max(0,gap-.55)/pace)
 }
 function update(time,player,vehicles=[],event=null){
   const dt=time-lastTime;lastTime=time
   let stopCount=0
   for(let i=0;i<cars;i++){
     const car=fleet[i],{o,start}=car
     if(o.taken){
       // Keep this instanced slot, obstacle and hull together. A stolen
       // car cannot leave an invisible blocker or respawn in the camera.
       const hidden=pose(0,-200,0,0,0,0,.001)
       for(const part of [chassis,fittings,windows,lamps,shadow,pools])part.setMatrixAt(i,hidden)
       for(let j=0;j<2;j++)axles.setMatrixAt(2*i+j,hidden)
       continue
     }
     if(o.displaced)continue
     let s=0
     if(!o.pulledOver){
       if(!player||!(dt>=0&&dt<=.2)){car.clock=start+time;car.fraction=1}
       else following(car,dt,player,vehicles,event)
       s=loop.place(car.clock,o)
     }
     const m=pose(o.x,.022,o.z,o.yaw)
     chassis.setMatrixAt(i,m);fittings.setMatrixAt(i,m);windows.setMatrixAt(i,m);lamps.setMatrixAt(i,m);shadow.setMatrixAt(i,m)
     pools.setMatrixAt(i,m)
     if(car.braking)brakes.setMatrixAt(stopCount++,m)
     for(let j=0;j<2;j++){
       const axle=j?1.38:-1.38
       axles.setMatrixAt(2*i+j,pose(o.x+cos(o.yaw)*axle,.355,o.z-sin(o.yaw)*axle,o.yaw,0,-s/.334))
     }
   }
   brakes.count=fixedStops=stopCount
   for(let i=0;i<boats;i++){
     const {x,z,a,b,phase,ob}=regatta[i],k=phase+time*4.8/a
     ob.boat=true
     if(ob.displaced){regatta[i].speed=0;continue}
     regatta[i].speed=hypot(sin(k),b*cos(k)/a)
     ob.x=x+a*cos(k);ob.z=z+b*sin(k);ob.yaw=atan2(-b*cos(k),-a*sin(k))
     const surface=wavePoint(ob.x,ob.z,time,wind)
     const wave=event?.wash?waterMotion(event,ob.x,ob.z,-ob.yaw):null
     const swell=.45*(surface.y+10)+.085*sin(time*1.5+phase)+(wave?wave.y+10:0)
     ob.y=-9.62+swell
     const m=pose(ob.x,-10+swell,ob.z,ob.yaw,.07+.046*sin(time+phase)+(wave?.roll||0)*.61,.023*cos(1.45*time+i)+(wave?.pitch||0)*.68)
     hulls.setMatrixAt(i,m);sails.setMatrixAt(i,m)
   }
   wakes(time,wind,regatta,foam,particles)
   const angle=time*.101-1.9,heading=-angle-PI/2
   const x=-241+446*cos(angle),z=321+446*sin(angle),y=88+20*sin(2*angle)
   const pitch=.088*cos(2*angle),bank=.415
   airframe.setMatrixAt(0,pose(x,y,z,heading,bank,pitch))
   work.translateX(4.24);work.rotateX(time*52);work.updateMatrix()
   propeller.setMatrixAt(0,work.matrix)
   for(let i=0;i<birds.length;i++){
     const b=birds[i],t=b.phase+time*b.speed,yaw=-t-PI/2
     const u=b.x+b.r*cos(t),v=b.z+b.r*sin(t),h=b.h+1.47*sin(2*t+i)
     const roll=.21+.085*sin(t+i)
     const flap=.54*sin(12*time+b.phase*3)*Math.max(0,sin(time*1.13+b.phase))
     bodies.setMatrixAt(i,pose(u,h,v,yaw,roll,0,b.size))
     wings[0].setMatrixAt(i,pose(u,h,v,yaw,roll+flap,0,b.size))
     wings[1].setMatrixAt(i,pose(u,h,v,yaw,roll-flap,0,b.size))
   }
   for(const m of meshes)m.instanceMatrix.needsUpdate=true
 }
 // Use the integrated transform for every part, including the axles.
 // A decal must never follow a tumbling vehicle up into the air.
 const localWheel=new T.Matrix4(),burnt=new T.Color(),ash=new T.Color(0x302e2e)
 function syncDisplaced(){
   for(let i=0;i<cars;i++){
     const j=fleet[i].o.displaced
     if(!j)continue
     const hidden=pose(0,-200,0,0,0,0,.001)
     pools.setMatrixAt(i,hidden);shadow.setMatrixAt(i,hidden)
     const m=displacedPose(work,j)
     for(const part of [chassis,fittings,windows])part.setMatrixAt(i,m)
     if(j.scorch>.01){
       chassis.setColorAt(i,burnt.setHex(fleet[i].o.streetCar.finish).lerp(ash,j.scorch))
       chassis.instanceColor.needsUpdate=true
     }
     lamps.setMatrixAt(i,j.scorch>.55?pose(0,-200,0,0,0,0,.001):m)
     if(j.scorch>.55)displacedPose(work,j)
     for(let k=0;k<2;k++){
       localWheel.makeRotationZ(-j.spin).setPosition(k?1.38:-1.38,.333,0).premultiply(m)
       axles.setMatrixAt(2*i+k,localWheel)
     }
   }
   for(let i=0;i<boats;i++){
     const j=regatta[i].ob.displaced
     if(!j)continue
     const m=displacedPose(work,j,j.x,j.y,j.z,.38)
     hulls.setMatrixAt(i,m);sails.setMatrixAt(i,m)
   }
   for(const mesh of [pools,shadow,chassis,fittings,windows,lamps,axles,hulls,sails])mesh.instanceMatrix.needsUpdate=true
 }
 weather();update(0)
 // A takeover only changes the driver. Reuse the exact instances,
 // including the original enamel, trim, axles and road-light masks.
 function present(w,c){
   if(!c.parkedOnly){brakes.count=fixedStops;animateDoor(w,c)}
   const i=w.streetCar?.slot
   if(!Number.isInteger(i)||!fleet[i]?.o.taken)return
   const y=w.y-.026,yaw=-w.a,roll=c.world?.foot?0:(c.bank||0),pitch=w.grade||0
   if(w.wreck&&!c.parkedOnly){
     const j=w.wreck,offset=j.pivot+.026
     const hidden=pose(0,-200,0,0,0,0,.001)
     pools.setMatrixAt(i,hidden);shadow.setMatrixAt(i,hidden)
     if(c.cockpit)work.position.set(0,-200,0)
     else displacedPose(work,{q:j.rotation},w.x,w.y+j.pivot,w.z,offset)
     work.updateMatrix()
     for(const part of [chassis,fittings,windows,lamps]){
       part.setMatrixAt(i,work.matrix);part.instanceMatrix.needsUpdate=true
     }
     for(let k=0;k<2;k++){
       localWheel.makeRotationZ(-(c.travel||0)/.334).setPosition(k?1.38:-1.38,.333,0).premultiply(work.matrix)
       axles.setMatrixAt(2*i+k,localWheel)
     }
     shadow.instanceMatrix.needsUpdate=pools.instanceMatrix.needsUpdate=axles.instanceMatrix.needsUpdate=true
     return
   }
   const m=pose(w.x,y,w.z,yaw,roll,pitch,c.cockpit?.00001:1)
   for(const part of (surround.visible&&interior.visible&&i===(c.world?.boarding?.car?.source.streetCar||w.streetCar)?.slot&&!c.parkedOnly?[lamps,shadow,pools]:[chassis,fittings,windows,lamps,shadow,pools])){
     part.setMatrixAt(i,m);part.instanceMatrix.needsUpdate=true
   }
   if(!c.cockpit&&c.brake>.22&&brakes.count<cars){
     brakes.setMatrixAt(brakes.count++,m);brakes.instanceMatrix.needsUpdate=true
   }
   for(let j=0;j<2;j++){
     const a=j?1.38:-1.38
     axles.setMatrixAt(2*i+j,pose(w.x+cos(yaw)*a,y+.333+sin(pitch)*a,w.z-sin(yaw)*a,
       yaw-(j?.36*(c.steer||0):0),roll,-(c.travel||0)/.334,c.cockpit?.00001:1))
   }
   axles.instanceMatrix.needsUpdate=true
 }
 return {update,syncDisplaced,present,obstacles,weather,owned:slot=>fleet[slot]?.o.taken?fleet[slot].o.streetCar:null,get wind(){return wind},take(o){
   if(!o.roadCar||o.taken||!obstacles.includes(o))return false
   obstacles.splice(obstacles.indexOf(o),1);o.taken=true
   return true
 }}
}

export {automobile as sedanGeometry,roadMasks,kit as streetKit}
