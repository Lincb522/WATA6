import * as T from 'three'
import {workshop} from './defenseWorkshop.js'

// Artist-authored game silhouettes. X forward, Y up. The four forward
// stations taper the bustle, shoulders, cheek and nose independently.
// [length, beam, deck, bow rake, ring x, rear, front, turret half-beam,
//  height, cheek break, nose fraction, barrel reach, skirt, silhouette]
const profile={
 '99a':[7.36,3.61,1.43,1.46,.14,2.39,2.08,1.64,.89,.35,.19,4.06,.56,'arrow'],
 '15':[6.96,3.26,1.42,1.4,.04,2.07,1.68,1.42,.94,.49,.35,3.89,.56,'module'],
 '04a':[7.18,3.21,1.78,1.42,-.29,1.17,1.06,1.06,.74,.37,.32,2.38,.35,'twin'],
 plz:[7.5,3.36,1.53,1.26,-1.03,2.12,1.51,1.43,1.48,.58,.62,6.22,.31,'slab'],
 abrams:[7.91,3.68,1.39,1.64,.32,2.69,1.96,1.69,.93,.12,.48,3.91,.54,'abrams'],
 bradley:[6.62,3.31,1.93,1.39,-.14,1.02,.96,1.04,.81,.58,.42,2.16,.77,'bradley'],
 m109:[6.77,3.17,1.52,1.22,-1.13,1.98,1.23,1.43,1.51,.64,.71,4.83,.13,'box'],
 t90:[6.97,3.58,1.32,1.55,.22,1.86,1.68,1.55,.77,.26,.27,4.59,.65,'facet'],
 bmp3:[7.21,3.26,1.56,1.52,-.14,1.06,1.02,1.01,.69,.1,.34,2.48,.25,'cone'],
 tunguska:[7.78,3.25,1.53,1.35,-.19,1.59,1.37,1.16,1.14,.67,.43,2.65,.21,'sam'],
 leo:[7.74,3.7,1.44,1.56,.22,2.66,2.31,1.68,.92,.46,.26,4.72,.54,'keil'],
 puma:[7.38,3.62,1.96,1.78,-.19,1.63,1.09,1.23,.67,.22,.56,2.37,.75,'remote'],
 pzh:[7.97,3.56,1.58,1.47,-1.19,2.45,1.81,1.54,1.58,.45,.62,6.67,.42,'slab'],
 gep:[7.06,3.36,1.52,1.14,-.26,1.52,1.34,1.14,1.39,.77,.69,3.43,.14,'flak'],
 challenger:[8.33,3.64,1.51,1.76,.32,2.33,1.96,1.58,.96,.21,.36,4.19,.69,'british'],
 leclerc:[6.95,3.64,1.41,1.54,.11,2.08,1.82,1.55,.96,.36,.37,4.21,.64,'module'],
 type10:[7.07,3.29,1.39,1.59,.11,2.04,1.85,1.5,.8,.14,.21,3.97,.6,'arrow'],
 k2:[7.49,3.57,1.39,1.59,.12,2.38,1.96,1.57,.85,.29,.52,4.68,.63,'module'],
 k9:[7.43,3.39,1.53,1.33,-1,2.21,1.51,1.46,1.39,.48,.56,6.25,.26,'slab'],
 cv90:[6.68,3.18,1.74,1.41,-.41,1.53,1.03,1.01,.78,.45,.5,2.39,.65,'swede'],
 ariete:[7.63,3.58,1.45,1.36,.21,2.23,1.81,1.54,.94,.45,.48,3.93,.56,'british'],
 arjun:[8.03,3.79,1.53,1.63,.24,2.65,1.94,1.66,1.05,.73,.64,3.98,.45,'box'],
 altay:[7.78,3.69,1.46,1.42,.09,2.44,1.94,1.62,.98,.35,.34,4.46,.59,'module'],
 merkava:[7.59,3.74,1.51,2.01,-.59,2.27,2.19,1.67,.923,.04,.21,4.54,.64,'saucer'],
 namer:[7.58,3.75,2.05,2.06,.05,.59,.61,.52,.42,.35,.61,.8,.78,'rws'],
 krab:[7.57,3.44,1.51,1.31,-1.07,2.32,1.47,1.45,1.52,.55,.65,6.46,.29,'box'],
 oplot:[7.13,3.57,1.34,1.41,.08,1.93,1.84,1.59,.84,.24,.25,4.51,.72,'facet'],
 khalid:[6.94,3.51,1.38,1.61,.14,1.79,1.71,1.49,.91,.19,.29,4.34,.56,'facet'],
 zulfiqar:[7.18,3.51,1.45,1.34,.29,2.21,1.84,1.57,.99,.09,.51,4.32,.52,'abrams']
}
const {PI,cos,sin,min,max,hypot,atan2}=Math
const sides=[-1,1],shadow=0x212325,track=0x383736,tire=0x202021,iron=0x565653,hub=0x86837b,sight=0x155065,glass=0x79adbd
// Join convex cross-sections, keeping hard normals on the folds.
function shell(add,p,color,rings){
 const points=[],n=rings[0].length
 function tri(a,b,c){points.push(...a,...b,...c)}
 for(let j=1;j<n-1;j++){
   tri(rings[0][0],rings[0][j+1],rings[0][j])
   const last=rings.at(-1)
   tri(last[0],last[j],last[j+1])
 }
 for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
   const k=(i+1)%n,a=rings[j-1],b=rings[j]
   tri(a[i],a[k],b[k]);tri(a[i],b[k],b[i])
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals()
 add(p,color,g)
}
export function militaryTracks(u){
 const id=u.code,N=u.variant,group=new T.Group()
 const {box:B,rod:R,joint,finish,add,tag,colors:[A,C,D,E]}=workshop(u,group)
 const [L,W,H,rake,cx,back,front,tw,th,breakAt,nose,reach,skirt,style]=profile[id]
 const tank=u.type==='tank',how=u.type==='gun',aa=u.type==='aa',tiny=id==='namer'
 const half=L*.5,z0=W*.5,w0=z0*.939,TW=tank?.618:.52,off=z0-TW*.53
 const frontMotor=how||['bradley','04a','puma','cv90','namer','merkava'].includes(id)
 const disc=(p,c,x,y,z,r,h,n=16)=>R(p,c,[x,y,z],[x,y+h,z],r,r,n)
 const rolling=[]
 const radius=min(.475,(L-1.67)/(2*N)*.948),span=half-.47
 // The hull rises at both ends and the front upper plate runs back
 // to the driver's hatch. Mudguards are separate from the glacis.
 const body=(x,y,z,t,w)=>[[x,y,-z],[x,t,-w],[x,t,w],[x,y,z]]
 shell(add,group,null,[
   body(-half+.07,.72,z0*.66,H-.084,w0*.944),body(-half+.52,.403,z0*.64,H,w0),
   body(half-rake,.403,z0*.63,H,w0),body(half-.77,.438,z0*.61,H-(H-.872)*(rake-.77)/rake,w0*.94),
   body(half,.847,z0*.779,.909,w0*.897)
 ])
 B(group,D,-rake*.49,H-.074,0,L-rake-.07,.084,W*.934)
 const motorX=frontMotor?half-rake-.55:-half+.98
 for(const s of sides){
   const z=s*off
   // Sprockets and idlers sit above the road wheels.
   const wheel=(x,y,r,drive=false,aux=false)=>{
     const p=joint(group,x,y,z)
     rolling.push({p,r,s})
     const rim=(color,a,b,c,n=16)=>R(p,color,[0,0,s*a],[0,0,s*b],c,c,n)
     rim(aux?iron:tire,-.17,.16,r,22);rim(C,.158,.187,r*.866,22)
     rim(A,.184,.198,r*.76);rim(D,.198,.205,r*.587);rim(A,.205,.226,r*.443)
     rim(iron,.226,.24,r*.264);rim(C,.24,.253,r*.173)
     for(let k=0;k<(drive?13:8);k++){
       const a=k*PI*2/(drive?13:8)
       B(p,drive?iron:hub,r*(drive?1.014:.33)*cos(a),r*(drive?1.014:.33)*sin(a),s*(drive?.015:.229),drive?.066:.035,drive?.086:.035,drive?.37:.027,a)
     }
   }
   for(const dir of sides)wheel(dir*span,.689,.295,dir===(frontMotor?1:-1),true)
   const inner=span-.482
   for(let i=0;i<N;i++){
     const x=inner*(2*i/(N-1)-1)
     R(group,iron,[x-.15,.76,z*.74],[x,radius+.06,z],.08)
     wheel(x,radius+.075,radius)
   }
   B(group,shadow,0,.807,z*.817,span*1.92,.37,.13)
   // Rubber pads, metal shoes and the inclined uphill run at each end.
   const path=[[-inner,.047],[inner,.047]]
   for(const s0 of [1,-1])for(let k=0;k<=9;k++){
     const a=s0===1?-.99+k*2.56/9:1.57+k*2.56/9
     path.push([s0*span+.351*cos(a),.689+.351*sin(a)])
   }
   path.push(path[0])
   for(let k=1;k<path.length;k++){
     const [x,y]=path[k-1],dx=path[k][0]-x,dy=path[k][1]-y,dist=hypot(dx,dy),num=max(1,Math.round(dist/.172)),a=atan2(dy,dx)
     B(group,track,x+dx*.5,y+dy*.5,z,dist+.018,.064,TW*.942,a)
     for(let j=0;j<num;j++){
       const u0=(j+.5)/num,tx=x+dx*u0,ty=y+dy*u0
       B(group,iron,tx,ty,z,dist/num*.858,.082,TW,a)
       B(group,tire,tx+.041*sin(a),ty-.041*cos(a),z,dist/num*.665,.028,TW*.73,a)
     }
   }
   B(group,C,-.08,1.105,z,L-.2,.11,TW+.101)
   B(group,A,half-.144,1.025,z,.32,.096,TW+.102,-.507)
   B(group,shadow,-half+.089,.829,z,.079,.508,TW,-.16)
   const panels=how?7:id==='merkava'||id==='namer'?10:id==='t90'?9:6
   const delta=(L-.592)/panels
   for(let i=0;i<panels;i++){
     const x=-half+.2+delta*(i+.5),depth=skirt*(i===0&&tank?.67:i===panels-1?.83:1)
     const sy=1.199+(H>1.7?.21:.061)
     B(group,null,x,sy-depth/2,s*z0,delta-.018,depth,.103,0,.015)
     B(group,C,x,sy-.027,s*(z0+.055),delta-.035,.051,.024)
     for(const q of sides)B(group,iron,x+q*(delta*.5-.082),sy-.118,s*(z0+.061),.041,.045,.03)
     if(style==='facet'||id==='bradley'||id==='puma'||id==='99a'||id==='15'){
       for(const a of sides)B(group,i%3===0?A:null,x+a*delta*.242,sy-depth*.56,s*(z0+.097),delta*.457,depth*.7,.118,.03)
     }
   }
   // Louvered engine cover, headlamp guards and tow eyes.
   const mx=motorX,mz=frontMotor?(s===1?.864:.118):s*.51
   B(group,D,mx,H+.009,mz,1.12,.026,.702)
   for(let i=0;i<14;i++)B(group,C,mx-.52+i*.08,H+.035,mz,.05,.032,.66,.18)
   const lx=half-.37,lz=s*(off-.092)
   B(group,D,lx,1.196,lz,.235,.149,.352)
   for(let i=0;i<2;i++)R(group,i?0xeedaae:glass,[lx+.12,1.202,lz+i*.128*s],[lx+.142,1.202,lz+i*.128*s],.062)
   for(const h of [-.193,.193])R(group,C,[lx,1.149,lz+h],[lx,1.34,lz+h],.018)
   R(group,C,[lx,1.34,lz-.193],[lx,1.34,lz+.193],.018)
   B(group,0x972e1f,-half-.01,1.047,z,.05,.077,.232)
   for(const k of sides)R(group,C,[k*(half-.19),.778,z*.72],[k*(half-.009),.81,z*.73],.073)
   if(id==='t90'||id==='khalid'||id==='oplot'||id==='challenger'){
     R(group,C,[-half-.29,.953,.27*s],[-half-.29,.953,1.19*s],.282,.282,18)
     for(const t of [.37,1.09])R(group,iron,[-half-.29,.953,s*t],[-half-.29,.953,s*(t+.041)],.289)
   }
 }

 // Driver's station, hinged access plates, tools, grilles and brackets.
 const driverX=half-rake-.304,driverZ=frontMotor?-.781:id==='abrams'?0:.241
 disc(group,D,driverX,H+.011,driverZ,.312,.029,20)
 disc(group,A,driverX,H+.041,driverZ,.277,.027,20)
 for(const s of [-1,0,1]){
   B(group,C,driverX+.192,H+.106,driverZ+s*.135,.114,.103,.128)
   B(group,sight,driverX+.251,H+.116,driverZ+s*.135,.014,.044,.098)
 }
 const trackRoof=H>1.7,angledSide=id==='puma'||id==='bradley'||id==='namer'
 const noseGrade=atan2(H-.907,rake)
 for(const side of sides){
   const z=side*(w0-.252)
   // Rigging and individual panels break the highlights along the front slope.
   if(tank){
     for(let j=0;j<3;j++)for(let k=0;k<3;k++){
       const x=half-(j+.547)*rake/3,y=.91+(H-.91)*(j+.547)/3
       if(style==='facet'||style==='arrow'||id==='k2'||id==='khalid')
         B(group,null,x,y+.032,side*(.238+k*.427),rake/3-.013,.063,.407,-noseGrade)
     }
     B(group,C,half-.279,.931+(H-.91)*.279/rake,side*w0*.434,.146,.053,w0*.78,-noseGrade)
   }else{
     const x=half-rake*.54,y=.91+(H-.91)*.54,l=hypot(H-.91,rake)
     B(group,D,x,y+.026,side*w0*.39,l*.558,.026,w0*.72,-noseGrade)
     B(group,null,x,y+.05,side*w0*.39,l*.531,.043,w0*.695,-noseGrade)
     for(let j=0;j<2;j++)B(group,iron,x+.183,y+.046,side*w0*(.167+.424*j),.074,.076,.123,-noseGrade)
   }
   // Tools on the fenders and relief along the rear deck.
   const end=half-rake-.077,first=-half+.149,n=tank?5:4,len=(end-first)/n
   for(let j=0;j<n;j++){
     const x=first+len*(j+.5)
     B(group,null,x,H-.021,z,len-.018,.091,.397)
     B(group,D,x,H+.026,z,.228,.029,.039)
     if(j===0||j===n-1){
       B(group,C,x,H+.045,z,.148,.033,.051)
       for(const s of sides)B(group,iron,x+s*.133,H+.041,z,.046,.061,.086)
     }
   }
   if(trackRoof||how||aa){
     const sy=trackRoof?1.409:1.251,dy=H-sy+.029
     const count=angledSide?6:4
     for(let j=0;j<count;j++){
       const l=(end-first)/count,x=first+l*(j+.5)
       const depth=angledSide?.223:.114
       B(group,iron,x,H-dy*.5,side*(w0-.013),l-.016,dy,.092)
       B(group,null,x,H-dy*.5,side*(w0+depth*.453),l-.039,dy-.029,depth)
       B(group,C,x,H-.018,side*(w0+depth),l-.079,.049,.046)
       for(const k of sides)B(group,hub,x+k*l*.36,H-.074,side*(w0+depth),.031,.036,.056)
       if(angledSide&&j%2===0){
         B(group,D,x,H-dy*.56,side*(w0+depth),.381,.162,.041)
         for(let k=0;k<4;k++)B(group,A,x,H-dy*.56+.046-k*.03,side*(w0+depth+.023),.342,.016,.032)
       }
     }
   }else{
     R(group,C,[-half+.33,H+.043,z],[-half+2.34,H+.043,z],.045)
     R(group,iron,[-half+.33,H+.063,z-.152*side],[-half+2.34,H+.063,z-.152*side],.026)
     for(let k=0;k<3;k++)B(group,D,-half+.462+k*.834,H+.087,z-side*.069,.053,.055,.256)
   }
   // Engine exhaust and rear access doors are visible in chase view.
   if(!frontMotor||how||aa){
     B(group,D,-half+.022,.92,side*.517,.095,.435,.991)
     for(let k=0;k<7;k++)B(group,iron,-half-.036,.744+k*.058,side*.52,.088,.028,.954,.164)
   }
   if(!tank&&!aa&&!how){
     const x=-half+.837
     B(group,D,x,H+.026,.52*side,1.034,.067,.861)
     B(group,null,x,H+.068,.52*side,.973,.053,.81)
     B(group,iron,x-.348,H+.105,.52*side,.069,.053,.265)
     const rail=side*(w0-.092)
     for(let k=0;k<4;k++)R(group,C,[-half+.342+k*.453,H,rail],[-half+.342+k*.453,H+.199,rail],.018)
     R(group,C,[-half+.331,H+.197,rail],[-half+1.726,H+.197,rail],.018)
   }
 }
 const ringHeight=H+.08
 const turret=joint(group,cx,ringHeight,0)
 const angled=['keil','arrow','saucer'].includes(style)
 const round=['facet','cone','twin','saucer'].includes(style)
 const shallow=angled||round
 const faceted=['module','facet','arrow'].includes(style)
 const pivot=th*(angled?.47:how?.51:.52)
 const tr=tw*(style==='saucer'?.7:.78)
 disc(group,shadow,cx,H,0,tr,.1,32)
 disc(group,C,cx,H+.083,0,tr+.045,.077,32)
 const outline=(y,rear,tip,wide,bevel,flat)=>{
   const f=front*tip,b=back*rear,t=tw*wide
   const half=[[f,y,t*flat],[f*(.51+.49*breakAt),y,t*(flat+(1-flat)*(round?.74:.51))],
      [breakAt*f,y,t*.963],[-b*(round?.24:.39),y,t],[-b*(1-bevel),y,t*(round?.874:.985)],[-b,y,t*(round?.482:.819)]]
   return half.concat(half.slice().reverse().map(([x,y,z])=>[x,y,-z]))
 }
 shell(add,turret,null,[
   outline(0,.928,shallow?.732:.903,shallow?.767:.913,.114,nose),
   outline(pivot,1,1,1,round?.271:.128,nose),
   outline(th,style==='box'?.997:.936,style==='saucer'?.43:angled?.598:style==='abrams'?.704:round?.702:.834,style==='saucer'?.626:round?.798:.916,.149,nose)
 ])
 const mantlet=front*(angled?.695:how?.89:.811)
 const gun=joint(turret,mantlet,pivot,0)
 const bore=(y,z,start,end,r,c,d=r)=>R(gun,c,[start,y,z],[end,y,z],r,d,16)
 const muzzle=how?.124:tank?.094:.058
 if(!aa&&!tiny){
   const w=tank?.733:how?.86:.39
   B(gun,C,0,.006,0,.547,th*.526,w,.01,.07)
   B(gun,D,.229,0,0,.321,th*.389,w*.867,0,.041)
   if(style==='british'||style==='facet')for(let i=0;i<5;i++)B(gun,A,.245+i*.056,0,0,.034,th*.334-i*.026,w*.817-i*.049)
   const m=reach- (how?.472:.11)
   bore(0,0,.26,m,muzzle*1.24,A,muzzle*.95)
   bore(0,0,.31,reach*.413,muzzle*1.53,C,muzzle*1.38)
   bore(0,0,reach*.405,reach*.565,muzzle*1.695,A,muzzle*1.49)
   for(const x of [.39,reach*.389,reach*.57,m-.14])bore(0,0,x,x+.038,muzzle*1.441,iron)
   if(how){
     for(const s of sides)R(gun,C,[.053,-.061,s*.232],[1.421,-.061,s*.197],.087,.061)
     bore(0,0,m-.013,reach,.193,C,.192)
     for(let i=0;i<3;i++)B(gun,shadow,m+.107+i*.128,0,0,.071,.128,.392,.114)
   }else{
     bore(0,0,m,reach,muzzle*1.16,C)
     if(tank)B(gun,D,reach-.156,.115,0,.132,.094,.105)
   }
   bore(0,0,reach,reach+.004,muzzle*.841,0x121414)
   if(style==='cone'||style==='twin')bore(.012,-.263,.01,reach-.16,.046,iron)
 }
 for(const s of sides){
   // Each cheek follows its own shoulder-to-nose line, leaving the
   // central moving gun mount clear even at maximum elevation.
   const sx=breakAt*front,bz=.962*tw,ex=front,ez=nose*tw
   if(faceted||style==='keil'||style==='british'||id==='k9'){
     const count=style==='keil'?2:style==='facet'?6:style==='arrow'?4:3
     const wp=(t,h,offset)=>[sx+(ex-sx)*t+offset*(bz-ez),pivot+h*th,s*(bz+(ez-bz)*t+offset*(ex-sx))]
     const deep=shallow?.114:.071
     for(let k=0;k<count;k++){
       const a=k/count+.008,b=(k+1)/count-.009
       const course=(h,m)=>[wp(a,h,m),wp(b,h,m),wp(b,h,m-.19),wp(a,h,m-.19)]
       const m=angled?.422:.366
       shell(add,turret,style==='facet'&&k%3===1?A:null,[course(-m,-deep*.92),course(0,deep),course(m,-deep*1.23)])
     }
   }
   if(!tiny&&!aa&&!round&&style!=='bradley'){
     const qty=style==='module'||style==='remote'?4:how?2:3
     const a=back*.378,b=back*.84
     for(let i=0;i<qty;i++){
       const x=-b+(i+.5)*(b-a)/qty
       B(turret,i%2?A:null,x,th*.52,s*tw,(b-a)/qty-.017,th*.611,.133,0,.02)
       B(turret,iron,x,th*.748,s*(tw+.07),.098,.029,.021)
     }
     tag(turret,-back*.611,th*.5,s*(tw+.069),min(.678,back*.409),.23,s)
   }
   if((tank||how)&&style!=='british'){
     const outer=back+(style==='abrams'?.481:.312)
     for(let j=0;j<3;j++) {
       R(turret,C,[-outer,th*(.13+.31*j),0],[-outer,th*(.13+.31*j),s*tw*.831],.023)
       R(turret,C,[-outer,th*(.13+.31*j),s*tw*.831],[-back*.869,th*(.13+.31*j),s*tw*.831],.023)
     }
     for(let i=0;i<6;i++)B(turret,iron,-outer,th*.45,s*tw*(i+.55)*.14,.034,th*.678,.037)
     if(id==='merkava')for(let j=0;j<12;j++){
       const z=s*tw*(j+.5)*.069
       R(turret,iron,[-outer,.12,z],[-outer,-.116,z],.013)
       B(turret,track,-outer,-.127,z,.057,.078,.057,0,.014)
     }
     if(['abrams','arjun','k2','altay'].includes(id))B(turret,0x74674e,-back-.11,th*.52,s*tw*.363,.43,.552,tw*.609,.047,.099)
   }
   if(tank||how||id==='cv90'){
     const n=style==='british'?5:id==='leo'?8:4
     for(let i=0;i<n;i++){
       const x=-.449+i*.114,h=th*(.568+i*.014)
       R(turret,D,[x,h-.035,s*tw*.896],[x+.101,h+.133,s*tw*1.081],.048,.053)
       R(turret,tire,[x+.101,h+.133,s*tw*1.081],[x+.113,h+.151,s*tw*1.096],.054)
     }
   }
   if(!tiny){
     const ht=id==='abrams'?1.49:how?1.17:aa?.62:.899
     R(turret,C,[-back*.729,th-.066,s*tw*.524],[-back*.729,th+.101,s*tw*.524],.048,.022)
     R(turret,track,[-back*.729,th+.101,s*tw*.524],[-back*.826,th+ht,s*tw*.561],.015,.006)
   }
 }
 // Offset sights, gunner/commander lids and variant-specific roofline.
 const optic=(x,y,z,l,h,w)=>{
   B(turret,D,x,y,z,l,h,w,0,.029)
   B(turret,sight,x+l*.506,y,z,.021,h*.568,w*.719)
   B(turret,glass,x+l*.541,y+h*.19,z,.024,.023,w*.642)
 }
 if(!tiny&&!aa){
   for(const s of tank||how?sides:[1]){
     const x=-back*(how?.293:.211),z=s*tw*.401
     disc(turret,D,x,th-.018,z,.329,.081,22)
     disc(turret,A,x,th+.06,z,.292,.044,22)
     B(turret,iron,x,th+.129,z,.171,.054,.043)
     for(let j=0;j<6;j++){
       const a=j*.628-1.57
       B(turret,D,x+.315*cos(a),th+.096,z+.315*sin(a),.086,.096,.131,0,0,-a)
     }
   }
   if(!how)optic(front*.247,th+.122,-tw*.31,.539,.275,.436)
   if(['99a','15','abrams','leo','leclerc','challenger','k2','oplot','merkava','arjun','type10','t90','altay'].includes(id)){
     const x=.144,z=tw*.424
     disc(turret,C,x,th,z,.181,.222)
     optic(x,th+(id==='oplot'?.454:.309),z,.364,id==='oplot'?.563:.274,.371)
   }
 }
 if(tiny||tank||how){
   const x=tiny?0:-back*.114,z=tiny?0:-tw*.538,y=th+(tiny?.108:.367)
   disc(turret,track,x,th,z,.083,y-th+.031)
   B(turret,iron,x+.11,y,z,.59,.128,.123)
   R(turret,shadow,[x+.36,y,z],[x+1.067,y,z],.035,.025)
   B(turret,C,x+.13,y-.048,z-.171,.269,.236,.194)
   if(tiny||['altay','t90','99a','oplot'].includes(id))optic(x-.12,y+.106,z+.131,.255,.229,.193)
 }
 // Per-profile turret fittings and roof contours.
 if(tank){
   for(const s of sides){
     const x=-back*.594,z=s*tw*.321
     B(turret,D,x,th+.008,z,.81,.023,tw*.578)
     B(turret,null,x,th+.029,z,.78,.03,tw*.545)
     if(id==='abrams'||id==='leo'||id==='altay'||id==='k2'||id==='arjun'){
       const zs=s*(tw+.113)
       for(let j=0;j<3;j++){
         const xp=-back*.754+j*.373
         B(turret,A,xp,th*.39,zs,.354,th*.331,.157,0,.022)
         B(turret,D,xp,th*.469,zs+s*.082,.138,.031,.016)
       }
       R(turret,C,[-back*.897,th*.658,zs],[-back*.331,th*.658,zs],.024)
     }
     if(id==='99a'||id==='15'||id==='oplot'||id==='t90'||id==='khalid'){
       for(let j=0;j<5;j++){
         const ax=-back*.772+j*back*.107
         B(turret,null,ax,th*.57,s*(tw-.034),back*.101,th*.654,.262,.013)
         B(turret,C,ax,th*.61,s*(tw+.106),back*.074,.089,.028)
       }
     }
     if(id==='merkava'||id==='type10'||id==='t90'||id==='99a'){
       for(let i=0;i<4;i++)B(turret,null,-back*.692+i*back*.099,th+.068,s*tw*.568,back*.095,.086,.362)
     }
   }
   if(id==='99a'){
     optic(-1.014,th+.194,-.53,.431,.36,.369)
     B(turret,C,-1.019,th+.371,-.53,.468,.068,.438)
   }
   if(id==='abrams'){
     optic(-.264,th+.239,.789,.356,.281,.227)
     B(turret,A,.659,th+.269,-.483,.585,.086,.507)
   }
 }
 if(how){
   for(const s of sides){
     for(let j=0;j<3;j++){
       const x=-back*.718+j*.48,z=s*(tw+.097)
       B(turret,null,x,th*.381,z,.438,.463,.169)
       B(turret,D,x,th*.398,z+s*.096,.237,.035,.027)
     }
     R(turret,iron,[-back*.754,th+.093,s*.88],[.052,th+.093,s*.88],.029)
     for(let i=0;i<4;i++)B(turret,iron,-back*.75+i*back*.25,th+.046,s*.88,.041,.109,.041)
     B(turret,null,-back*.986,th*.571,s*.53,.167,th*.763,.709)
   }
   optic(.499,th+.16,-.497,.39,.323,.399)
 }
 if(aa||style==='bradley'||style==='swede'){
   const z=tw+.024
   B(turret,C,-.453,th*.451,z,.711,.353,.192)
   for(let j=0;j<3;j++)R(turret,track,[-.16+j*.114,th*.267,z],[-.04+j*.114,th*.519,z+.206],.046)
   optic(-.285,th+.067,.608,.471,.168,.371)
 }
 if(style==='bradley'||style==='remote'||style==='swede'){
   const z=-tw
   B(turret,C,0,.528,z,1.52,.46,.545,.142,.058)
   for(const k of sides)R(turret,tire,[.686,.619,z+k*.117],[.798,.638,z+k*.117],.104)
   optic(.142,th+.177,.105,.5,.399,.464)
 }
 if(tiny||id==='bradley'||id==='cv90'||id==='puma'||id==='04a'){
   B(group,C,-half+.052,1.102,0,.177,H-.887,1.53)
   B(group,null,-half-.052,1.102,0,.059,H-.984,1.32)
   for(const s of sides)B(group,iron,-half-.091,.802,s*.51,.021,.327,.037)
   if(tiny)for(const s of sides)disc(group,C,-1.058,H,.612*s,.383,.101)
 }
 const array=joint(turret,-back*.789,th+.625,0)
 if(aa){
   for(const s of sides){
     const z=s*(tw+.153)
     R(gun,C,[-mantlet-.381,0,z],[.121,0,z],.191,.154)
     bore(0,z,.115,reach,.059,track)
     bore(0,z,.074,reach*.55,.094,D)
     if(id==='tunguska')for(const y of [-.29,-.039])for(const k of sides){
       const az=s*(tw+.446+.124*k)
       bore(y,az,-mantlet-1.089,.886,.119,C)
       bore(y,az,.835,.923,.107,shadow)
     }
   }
   disc(turret,C,-back*.789,th,0,.09,.635)
   B(array,C,0,0,0,.143,.895,1.927,.145,.064)
   for(let i=0;i<12;i++)B(array,D,.062,0,(i-5.5)*.152,.097,.737,.043,.145)
   B(turret,D,front-.16,th*.824,0,.538,.49,.608,0,.07)
   R(turret,C,[front,th*.797,0],[front+.434,th*.797,0],.371,.284,22)
   R(turret,A,[front+.425,th*.797,0],[front+.55,th*.797,0],.283,.134,22)
 }
 finish()
 return {group,size:[L+.05,H+th+(aa?1.17:.604),W+.182],seat:[frontMotor?.65:.94,H-.583,-.421,.55],
   update(c){
     const pose=c.unitPose||{}
     for(const {p,r,s} of rolling)p.rotation.z=-((c.travel||0)-s*(pose.pivot||0)*off)/r
     turret.rotation.y=-(pose.turn||0)
     gun.rotation.z=how?.098+max(-.074,pose.tilt||0):.018+max(-.076,pose.tilt||0)
     gun.position.x=mantlet-(pose.kick||0)*(tank||how?.249:.095)
     if(aa)array.rotation.y=(c.t||0)*1.53
   }}
}
