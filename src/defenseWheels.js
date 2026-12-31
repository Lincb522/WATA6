// Silhouette study for the WATA6 motor pool. Local +X is forward, +Y is up.
// Points are artistic models in world units, tuned for the game's road lanes.
import * as T from 'three'
import {workshop} from './defenseWorkshop.js'
const {PI,cos,sin,min,max,abs}=Math, sides=[-1,1]
const tyre=0x222324,tread=0x2f3030,ink=0x171a1c,steel=0x61615b,alloy=0x858783,glass=0x1b3442,
  lamp=0xffedc0,amber=0xfa8528,red=0xad2921,chrome=0xb6c5c6
// Half-length, half-width, axle radius, stagger of axle centres and beltline.
// Wheel locations follow each profile. No uniform wheel-spacing assumption.
const rigs={
 humvee:[2.33,1.07,.455,[1.56,-1.69],1.07],
 cobra:[2.88,1.23,.515,[1.81,-1.70],1.19],
 chaiprakarn:[2.96,1.25,.51,[1.91,-1.78],1.22],
 nimr:[2.79,1.15,.49,[1.72,-1.69],1.155],
 '08':[3.96,1.50,.596,[2.52,1.02,-1.05,-2.55],1.319],
 stryker:[3.51,1.345,.553,[2.12,.72,-.66,-2.06],1.286],
 btr:[3.82,1.45,.528,[2.18,.9,-.91,-2.19],1.228],
 type16:[4.23,1.48,.609,[2.56,1.08,-1.29,-2.77],1.368],
 centauro:[3.94,1.495,.596,[2.48,.99,-1.02,-2.51],1.35],
 rooikat:[3.55,1.44,.567,[2.24,.74,-.74,-2.25],1.292],
 guarani:[3.45,1.36,.575,[1.98,.45,-1.83],1.314],
 rosomak:[3.89,1.395,.61,[2.34,.84,-.81,-2.31],1.364],
 patria:[3.88,1.45,.612,[2.30,.76,-.79,-2.30],1.38],
 lav:[3.66,1.39,.557,[2.27,.81,-.77,-2.23],1.3],
 btr4:[3.87,1.44,.548,[2.36,.98,-.97,-2.35],1.262],
 terrex:[3.61,1.47,.594,[2.29,.775,-.725,-2.24],1.34],
 anoa:[3,1.24,.532,[1.81,-.62,-1.94],1.248],
 piranha:[3.62,1.32,.549,[2.19,.76,-.76,-2.18],1.272],
 pandur:[2.87,1.224,.512,[1.545,.22,-1.53],1.204],
 lazar:[3.99,1.447,.608,[2.53,1.018,-.9,-2.41],1.38],
 grad:[3.66,1.22,.55,[2.20,-1.28,-2.67],1.231],
 phl:[5.92,1.477,.636,[3.08,1.22,-2.74,-4.60],1.475],
 himars:[3.58,1.22,.58,[1.98,-1.18,-2.62],1.326],
 caesar:[4.46,1.265,.618,[2.71,-1.72,-3.23],1.416],
 g6:[4.61,1.693,.777,[2.73,-.95,-3.02],1.712],
 dana:[4.96,1.475,.596,[2.76,1.14,-1.41,-3.03],1.38]
}
// Back setback and rake, front facet and rake, shoulder height, roof narrowing,
// station centre, station outline and feature profile.
const hulls={
 '08':[.27,.13,.33,1.54,.82,.22,-.19,'wedge','split'],
 stryker:[.24,.28,.14,1.34,.948,.193,.41,'rws','rack'],
 btr:[.34,.47,.13,1.238,.755,.44,.63,'basket','twin'],
 type16:[.11,.18,.17,1.894,.612,.26,-.494,'mcv','plates'],
 centauro:[.34,.32,.28,1.604,.59,.312,-.966,'cent','flare'],
 rooikat:[.61,.41,.2,1.48,.534,.34,-.147,'cat','driver'],
 guarani:[.304,.396,.12,1.258,1.15,.192,-.48,'rws','split'],
 rosomak:[.16,.114,.312,1.448,.767,.26,-.376,'hit','amv'],
 patria:[.28,.16,.244,1.366,.872,.209,-.795,'cupola','amv'],
 lav:[.27,.304,.178,1.306,.884,.167,-.34,'bush','plates'],
 btr4:[.4,.158,.133,.913,.998,.25,-1.39,'parus','windows'],
 terrex:[.214,.079,.213,1.458,1.048,.155,.235,'rws','blocks'],
 anoa:[.22,.056,.18,.682,1.08,.19,.295,'cupola','windows'],
 piranha:[.292,.288,.122,1.525,.875,.29,-.28,'bush','flare'],
 pandur:[.248,.264,.154,1.089,.79,.14,-.063,'cupola','flare'],
 lazar:[.254,.06,.12,.98,1.185,.173,.425,'rws','portholes']
}
export function militaryWheels(u){
 const group=new T.Group(),id=u.code,[L,W,r,xs,y]=rigs[id],scout=u.type==='scout'
 const {add,box:B,joint,rod:R,tag,finish,colors:[A,C,D,E]}=workshop(u,group)
 const base=({humvee:0xb49763,himars:0xc2a77d,nimr:0xc4ab7f,caesar:0xb09c72,g6:0xaa8660,rooikat:0xb69669,
   grad:0x51583d,btr:0x556048,stryker:0x454a36,lazar:0x78805b,pandur:0x596040})[id]??null
 const width=r*(scout?.70:.695),z0=W-width/2+.025
 let station,gun,rest=0,recoil=0,gunX=0,ceiling=y+1.52,seat=[xs[0]-.12,y+.24,-.392,.554]
 const chunk=(p,c,faces)=>{
   const g=new T.BufferGeometry(),arr=[]
   for(const f of faces)for(let i=2;i<f.length;i++)arr.push(...f[0],...f[i-1],...f[i])
   g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();add(p,c,g)
 }
 // Loft asymmetric octagons. Pairs of knuckles can slope independently at either end.
 const loft=(p,c,...levels)=>{
   const rings=levels.map(([h,b,f,w,rear=.1,nose=.12,cut=.5,front=w])=>[
     [b,h,-w+rear*cut],[b+rear,h,-w],[f-nose,h,-front],[f,h,-front+nose*cut],
     [f,h,front-nose*cut],[f-nose,h,front],[b+rear,h,w],[b,h,w-rear*cut]])
   const faces=[rings[0],rings.at(-1).slice().reverse()]
   for(let i=1;i<rings.length;i++)for(let k=0;k<8;k++){
     const a=rings[i-1],b=rings[i],n=(k+1)%8
     faces.push([a[k],b[k],b[n],a[n]])
   }
   chunk(p,c,faces)
 }
 const panel=(p,c,...pts)=>chunk(p,c,[pts])
 const lip=(p,c,a,b,r=.018)=>R(p,c,a,b,r,r,6)
 const vertical=(p,c,x,h,z,rad,len,rad2=rad,n=16)=>R(p,c,[x,h,z],[x,h+len,z],rad,rad2,n)
 const hatch=(p,x,h,z,rr)=>{
   vertical(p,D,x,h,z,rr,.055);vertical(p,A,x,h+.052,z,rr*.946,.035)
   B(p,C,x-.027,h+.102,z,.039,.044,rr*.85)
   B(p,steel,x-rr*.826,h+.074,z,rr*.304,.084,rr*.76)
 }
 const louvre=(p,x,h,z,l,w,n=9)=>{
   B(p,ink,x,h,z,l,.035,w)
   for(let j=0;j<n;j++)B(p,C,x+l*((j+.5)/n-.5),h+.028,z,l*.54/n,.049,w,.28)
 }
 // One high-relief wheel shared by all the axles of an individual rig.
 const roll=[],prototype=joint(group,0,0,0)
 function wheel(){
   const rim=(c,f,t,a,b=a,n=28)=>R(prototype,c,[0,0,f*width],[0,0,t*width],a*r,b*r,n)
   rim(tyre,-.445,.445,.962)
   for(const s of sides){
     rim(tyre,s*.44,s*.51,.936,.838)
     rim(tyre,s*.51,s*.535,.838,.638)
   }
   rim(tread,.53,.54,.736,.70)
   rim(ink,.53,.545,.626)
   rim(C,.542,.571,.585,.553)
   rim(base??A,.57,.574,.508,.49)
   rim(D,.573,.592,.297,.263)
   rim(C,.59,.68,.214,.188,10)
   rim(steel,.68,.684,.13,.13,10)
   for(let j=0;j<10;j++){
     const a=j*.2*PI
     B(prototype,alloy,r*cos(a)*.338,r*sin(a)*.338,width*.58,.025,.031,.022,a)
     const b=a+.275
     B(prototype,D,r*cos(b)*.454,r*sin(b)*.454,width*.578,.021,.053,.019,b)
   }
   // Alternating shoulder lugs and offset tread blocks, modelled around the axle.
   for(let j=0;j<26;j++){
     const a=j*PI/13
     for(const s of sides){
       const b=a+s*.039
       B(prototype,tread,r*.961*cos(b),r*.961*sin(b),width*.258*s,r*.086,r*.153,width*.466,b)
     }
   }
 }
 wheel()
 for(let i=0;i<xs.length;i++){
   const x=xs[i]
   R(group,D,[x,r, -z0],[x,r,z0],r*.162)
   for(const s of sides){
     const z=z0*s,p=roll.length?joint(group,0,0,0):prototype
     p.position.set(x,r+.013,z);p.scale.z=s;p.rotation.order='YXZ'
     const steer=i===0||(xs.length===4&&i===1)
     roll.push({p,i,s,x,steer})
     lip(group,steel,[x-.172,y-.13,s*W*.481],[x,r,z],.064)
     B(group,tyre,x-r*1.10,r*1.402,z,.056,r*.95,width*1.035,-.115)
   }
 }
 const mirror=(x,h,z,s)=>{
   const a=[x,h-.122,z*s],b=[x+.023,h+.074,(z+.165)*s]
   lip(group,D,a,b,.023)
   B(group,D,b[0],b[1],b[2],.087,.273,.149,.032,.028)
   B(group,chrome,b[0]-.042,b[1],b[2],.015,.239,.116,.032)
 }
 const lamps=(x,h,z,s,round=false)=>{
   B(group,D,x,h,z*s,.124,.165,.292)
   if(round){
     R(group,steel,[x+.06,h,z*s],[x+.084,h,z*s],.091)
     R(group,lamp,[x+.084,h,z*s],[x+.094,h,z*s],.074)
   }else B(group,lamp,x+.069,h,z*s,.035,.093,.177)
   B(group,amber,x+.069,h,(z+.119)*s,.034,.074,.05)
   lip(group,C,[x+.094,h+.112,z*s-.184],[x+.094,h+.112,z*s+.184],.018)
 }
 const antenna=(p,x,h,z,lh=1.08)=>{
   vertical(p,D,x,h,z,.044,.153,.039,8)
   R(p,ink,[x,h+.115,z],[x-.098,h+lh,z],.012,.005,5)
 }
 // Windshields set directly onto the raked front face, with gaskets, glazing, wipers.
 const screen=(x,h,w,rise,slope,count=2)=>{
   const q=w/count
   for(let j=0;j<count;j++){
     const z=q*(2*j-count+1),p=(t,d,off=.008)=>[x-slope*t+off,h+t*rise,z+d*q]
     panel(group,ink,p(0,-.985),p(1,-.946),p(1,.946),p(0,.985))
     panel(group,glass,p(.092,-.893,.017),p(.91,-.858,.017),p(.91,.858,.017),p(.092,.893,.017))
     panel(group,0x315263,p(.62,-.86,.023),p(.91,-.853,.023),p(.91,.844,.023),p(.81,.844,.023))
     lip(group,ink,p(.072,-.61,.031),p(.36,0,.031),.013)
     lip(group,ink,p(.289,-.36,.03),p(.431,.36,.03),.015)
   }
 }
 const mount=(x,h,kind)=>{
   station=joint(group,x,h,0);const t=station
   const swing=(x,h,len,rad,angle,rear=.0)=>{
     gun=joint(t,x,h,0);rest=angle;gunX=x;recoil=rad>.06?.175:.046
     B(gun,C,.043,0,0,rad*5,rad*3.36,rad*4,0,.035)
     R(gun,D,[-rear,0,0],[len,0,0],rad*1.32,rad*.76,14)
     if(len>1.74){
       R(gun,base??A,[.128,0,0],[len*.406,0,0],rad*1.35,rad*1.31,14)
       R(gun,C,[len*.402,0,0],[len*.549,0,0],rad*1.69,rad*1.415)
       R(gun,A,[len*.549,0,0],[len*.866,0,0],rad*1.114,rad*.989)
       R(gun,C,[len*.91,0,0],[len,0,0],rad*1.29,rad*1.29)
     }
     R(gun,ink,[len,0,0],[len+.01,0,0],rad*.62)
   }
   if(['cupola','rws','hummer'].includes(kind)){
     const high=kind==='rws',wide=kind==='hummer',rr=high?.271:.421
     vertical(t,D,0,.002,0,rr,.079)
     vertical(t,A,0,.071,0,rr,.127,rr*.95)
     if(high){
       B(t,C,-.109,.329,0,.223,.394,.293,-.196)
       B(t,A,.066,.518,-.196,.381,.243,.198,0,.034)
       B(t,glass,.259,.517,-.196,.022,.151,.164)
       B(t,A,.066,.488,.265,.408,.24,.264)
     }else{
       for(const s of sides){
         B(t,base??C,-.026,.351,s*.308,.665,.423,.056,0,0,s*.219)
         B(t,A,.296,.355,s*.176,.059,.432,.232,0,0,s*.33)
         if(wide)B(t,glass,.33,.453,s*.176,.025,.112,.152,0,0,s*.33)
       }
     }
     swing(.06,high?.535:.46,.923,.035,.048,.38)
     B(gun,D,-.119,.035,0,.692,.149,.12)
     B(gun,ink,.312,.064,0,.43,.054,.076)
     return
   }
   // Distinct turret planforms: front bustle, roof edge, taper, gun and optic centres.
   const [back,front,w,H,cut,nose,len,rad]={
     mcv:[1.46,1.093,1.215,.696,.24,.639,3.786,.086],
     cent:[1.586,1.127,1.074,.716,.268,.473,3.625,.084],
     cat:[1.247,1.076,1.0,.658,.444,.632,3.367,.075],
     wedge:[.891,.719,.772,.632,.295,.351,1.927,.042],
     basket:[.548,.522,.519,.459,.301,.268,2.126,.044],
     bush:[.899,.701,.796,.621,.212,.369,1.403,.045],
     hit:[1.061,.778,.819,.674,.184,.389,1.875,.044],
     parus:[.834,.636,.691,.615,.14,.259,1.735,.041],
     rhino:[2.116,1.406,1.493,1.3,.235,.816,4.107,.132],
     dana:[1.722,1.337,1.332,1.227,.18,.398,4.174,.119]
   }[kind]
   const art=kind==='dana'||kind==='rhino',large=rad>.06
   ceiling=h+H+.342
   vertical(t,D,0,0,0,w*.741,.156,w*.76,24)
   if(kind==='basket'){
     vertical(t,A,0,.122,0,w,.377,w*.615,12);vertical(t,C,0,.486,0,.358,.067)
   }else if(kind==='dana'){
     for(const s of sides){
       const q=joint(t,0,0,s*.816)
       loft(q,base,[.123,-back,front,.481,.17,.127],[.93,-back,front,.5,.186,.197],[H,-back+.35,front-.432,.409])
       B(q,D,.815,.656,.487*s,.291,.102,.088)
       B(q,C,-.883,.594,.489*s,1.019,.556,.097)
       B(q,A,-.902,.603,.541*s,.96,.472,.041)
     }
   }else{
     loft(t,base,[.122,-back+.109,front-.253,w*.874,cut,nose,.84],[H*.571,-back,front,w,cut,nose,.955],
       [H,-back+.116,front-(kind==='mcv'?.417:.257),w*(kind==='cat'?.676:.845),cut,nose*.73,.887])
   }
   const hGun=kind==='dana'?1.107:H*.56+.061
   swing(front*.724,hGun,len,rad,art?.127:.057,art?1.83:.116)
   if(art){
     for(const s of sides)lip(gun,C,[-.689,-.156,.148*s],[1.745,-.156,.148*s],.087)
     B(gun,C,len-.063,0,0,.455,.32,.331)
     for(let j=0;j<3;j++)B(gun,ink,len+.054-.12*j,0,0,.069,.224,.345,-.12)
   }
   hatch(t,-back*.386,H,-w*.432,min(.282,w*.36))
   B(t,D,.084,H+.107,w*.409,.324,.228,.248,0,.027)
   B(t,glass,.247,H+.14,w*.409,.022,.114,.204)
   antenna(t,-back*.646,H,.24*w,large?1.195:.79)
   for(const s of sides){
     if(kind==='parus'||kind==='wedge'){
       const a=kind==='parus'?2:1
       for(let j=0;j<a;j++)R(t,C,[-.758,.398+.186*j,s*(w+.044)],[.74,.538+.186*j,s*(w+.044)],.104,.105)
     }else if(kind!=='basket'&&kind!=='dana'){
       B(t,C,-back*.483,H*.56,s*w,.609*back,H*.524,.096)
       B(t,base??A,-back*.483,H*.588,s*(w+.051),.593*back,H*.391,.053)
       tag(t,-back*.483,H*.59,s*(w+.081),back*.361,H*.279,s)
       for(let j=0;j<4;j++)R(t,D,[.027+j*.093,H*.464,s*(w-.04)],[.115+j*.093,H*.751,s*(w+.095)],.038,.051,7)
     }
   }
   if(large&&kind!=='dana'){
     for(let j=0;j<3;j++)lip(t,C,[-back-.128,H*(.252+j*.315),-w*.786],[-back-.128,H*(.252+j*.315),w*.786])
     for(let j=0;j<6;j++)lip(t,D,[-back-.139,H*.25,(j-2.5)*w*.317],[-back-.139,H*.912,(j-2.5)*w*.317])
   }
 }

 // Articulated armoured stations sit directly on their supporting hulls.
 const troop=()=>{
   const [tail,stern,nose,slope,H,narrow,tur,kind,style]=hulls[id]
   const floor=.426,top=y+H,zt=W-narrow,f=L-slope,b=-L+stern,roof=f-.18
   // Two-stage keel leaves deep visible wheel wells on the inner sponson.
   loft(group,D,[floor,-L+tail+.28,L-1.092,W-.775,.131,.234],[y-.04,-L+tail,L-.38,W-.456,.124,.317])
   loft(group,base,[y-.177,-L+tail,L-.322,W-.147,.186,.424,.48],
       [y,-L,L-nose,W,.195,.511,.386],
       [top-H*.641,-L+stern*.239,L-nose-.078,W,.217,.549,.426],
       [top,b,f,zt,.188,.302,.58])
   for(const s of sides){
     // Upper seam rails follow the changing slope of the flank.
     const a=top-H*.634
     lip(group,C,[-L+stern*.239+.23,a,s*W],[L-nose-.617,a,s*W],.023)
     B(group,C,-.064,y+.011,W*s,L*2-.766,.078,.098)
     B(group,D,-L+.011,y+.092,s*(W-.223),.06,.256,.253)
     B(group,red,-L-.019,y+.157,s*(W-.222),.034,.086,.167)
     lamps(L-nose-.087,a-.183,W-.597,s,id==='btr')
     if(style!=='twin'&&style!=='driver')mirror(f-.466,top-.036,zt+.071,s)
     for(let i=0;i<xs.length;i++)for(const k of sides){
       lip(group,steel,[xs[i]+k*r*.739,y+.063,s*(W+.048)],[xs[i]+k*r*.739,y+.138,s*(W+.048)],.019)
     }
     if(['plates','blocks','amv'].includes(style)){
       const count=style==='blocks'?6:style==='plates'?8:5
       const len=(L+f-.557)/count
       for(let i=0;i<count;i++){
         const x=b+.357+(i+.5)*len,l=len-.045,d=joint(group,0,0,0)
         d.scale.z=s
         const m=style==='blocks'?.096:.058
         loft(d,i%3?base:A,[a-.091,x-l*.5,x+l*.5,.062,.024,.02],
           [a+.078,x-l*.5,x+l*.5,m,.027,.025],[top-.023,x-l*.48,x+l*.48,.064,.05,.042])
         // Tilt plate towards the roof along the upper edge of the side armour.
         const alpha=Math.atan2(narrow,top-a)
         d.rotation.x=-alpha*s
         d.position.z=s*(W-.027+a*sin(alpha));d.position.y+=a*(1-cos(alpha))
         for(const e of sides){
           B(d,steel,x+l*.341*e,a+.134,m+.001,.041,.039,.02)
           B(d,D,x+l*.361*e,top-.089,.069,.04,.032,.02)
         }
       }
     }else if(style==='twin'||id==='btr4'){
       // Central side hatch between the two widely spaced axles.
       B(group,C,0,.947,s*(W-.227),.646,.784,.101)
       B(group,A,0,.94,s*(W-.173),.56,.709,.04)
       for(const k of sides)B(group,D,k*.314,1,s*(W-.145),.084,.122,.054)
       B(group,D,0,.51,s*(W-.163),.682,.046,.149)
       for(let i=0;i<3;i++){
         const x=-.658-i*.577
         R(group,D,[x,a+.133,s*(W-.125)],[x,a+.133,s*(W+.021)],.108)
         R(group,C,[x,a+.133,s*(W+.02)],[x,a+.133,s*(W+.041)],.082)
       }
       if(style==='twin'){
         R(group,C,[-L-.03,a+.065,s*(W-.167)],[-L+1.53,a+.065,s*(W-.167)],.149)
         R(group,ink,[-L-.033,a+.065,s*(W-.167)],[-L-.041,a+.065,s*(W-.167)],.093)
       }
     }else if(style==='portholes'||id==='anoa'){
       const n=style==='portholes'?6:3
       for(let j=0;j<n;j++){
         const x=b+.641+j*.697
         const z1=W-narrow*.801+.009,z2=W-narrow*.242+.012,wy=H*.347
         const plate=(c,l,d,off)=>panel(group,c,[x-l,top-.15-d,s*(z1+off)],[x+l,top-.15-d,s*(z1+off)],
             [x+l,top-.15-wy+d,s*(z2+off)],[x-l,top-.15-wy+d,s*(z2+off)])
         plate(D,.269,0,.029);plate(glass,.208,.042,.047)
         R(group,C,[x,a-.109,s*W],[x,a-.109,s*(W+.063)],.084,.062)
       }
     }else{
       const n=style==='rack'?5:3
       for(let i=0;i<n;i++){
         const x=b+.65+i*.682
         B(group,C,x,a+.021,s*(W-.025),.638,.321,.177)
         B(group,base??A,x,a+.021,s*(W+.07),.574,.271,.055)
         B(group,D,x,a+.105,s*(W+.099),.101,.044,.037)
       }
       if(style==='rack'){
         for(const k of [0,1,2])lip(group,D,[b+.292,a-.089+k*.117,s*(W+.152)],[b+3.801,a-.089+k*.117,s*(W+.152)])
         for(let j=0;j<=6;j++)lip(group,C,[b+.292+j*.585,a-.107,s*(W+.151)],[b+.292+j*.585,a+.184,s*(W+.15)])
       }
     }
     if(['08','rosomak','guarani','btr4','terrex'].includes(id)){
       const z=s*(W-.38)
       R(group,C,[-L+.319,.919,z],[-L-.051,.919,z],.203,.219)
       R(group,ink,[-L-.052,.919,z],[-L-.071,.919,z],.173)
       for(let k=-1;k<=1;k++)B(group,steel,-L-.079,.919+k*.09,z,.029,.026,.317)
     }
   }
   // The keel is recessed at the tyres. Skirts, gravel shields and fold-out
   // steps fill the flat gaps between axles without clipping the tread.
   for(const s of sides){
     for(let j=1;j<xs.length;j++){
       const gap=xs[j-1]-xs[j],x=(xs[j]+xs[j-1])/2,d=gap/2-r*1.08
       if(d>.026){
         const z=(W-.181)*s
         B(group,C,x,r*1.528,z,d*1.907,r*.78,.367)
         if(d>.173){
           B(group,D,x,r*1.307,s*W,d*1.765,r*.156,.124)
           B(group,steel,x,r*1.112,s*(W+.021),d*1.765,.052,.139)
         }
       }
     }
     // Tow eyes, front splash guards and return light surrounds.
     const x=L-nose-.365
     B(group,C,x,y-.113,s*.641,.348,.191,.121)
     lip(group,steel,[x+.094,y-.113,s*.641],[x+.297,y-.179,s*.641],.031)
     B(group,D,x+.265,y-.176,s*.641,.065,.073,.156)
     const z=s*(W-.597)
     for(const edge of sides)lip(group,C,[L-nose,y+.065,z+edge*.184],[L-nose,top-H*.634-.077,z+edge*.184])
     if(style!=='driver')lip(group,C,[f-.436,top+.019,s*(zt-.216)],[f-.023,top+.021,s*(zt-.255)],.028)
     const topRun=b+.324
     for(let i=0;i<4;i++){
       const xx=topRun+i*.61
       if(xx>tur-.683)break
       B(group,C,xx,top+.058,s*(zt-.098),.244,.046,.055)
       for(const e of sides)B(group,D,xx+e*.111,top+.032,s*(zt-.098),.036,.057,.047)
     }
   }
   // Glacis trim with panel seams following the actual front slope.
   const high=y+.359*H,xh=L-nose-.078
   const onFace=(t,z,offset=.027)=>[xh+(f-xh)*t+offset,high+(top-high)*t,z]
   if(!['twin','portholes','windows'].includes(style)){
     const span=min(.938,W-.432)
     const low=(id==='guarani'||id==='08'||id==='rosomak'||id==='terrex')
     const end=low?.432:.231
     panel(group,C,onFace(.037,-span),onFace(end,-span+.032),onFace(end,span-.032),onFace(.037,span))
     panel(group,base??A,onFace(.089,-span+.022,.045),onFace(end-.029,-span+.045,.045),
       onFace(end-.029,span-.045,.045),onFace(.089,span-.022,.045))
     lip(group,D,onFace(.089,-span,.052),onFace(.089,span,.052),.021)
     for(const s of sides){
       const z=s*.636
       lip(group,C,onFace(end-.038,z,.079),onFace(.697,z,.057),low?.036:.021)
       lip(group,C,onFace(.669,z-.065,.037),onFace(.669,z+.065,.037),.023)
       const beam='type16'===id||'rooikat'===id
       if(beam){
         lip(group,D,onFace(.877,z,.031),onFace(.879,z*.326,.031),.017)
         B(group,C,xh+.018,high+.023,z*.588,.165,.092,.146,-.197)
       }
     }
   }
   // Driver's frontal glazing, vision blocks and engine deck depend on body style.
   if(['twin','portholes','windows'].includes(style)){
     const rise=H*.641,run=slope-nose-.078,q=.201
     screen(f+run*(1-q),top-rise*(1-q),min(W-.51,.886),rise*.758,run*.758)
     for(const s of sides)B(group,C,roof,top+.042,s*.54,.352,.08,.692,-.071)
   }else{
     const z=style==='driver'?0:-zt*.451
     hatch(group,roof-.222,top,z,.313)
     for(let k=-1;k<=1;k++){
       B(group,D,roof+.063,top+.066,z+k*.205,.117,.153,.184,0,0,-k*.215)
       B(group,glass,roof+.124,top+.084,z+k*.205,.038,.068,.148,0,0,-k*.215)
     }
   }
   if(style==='twin'||style==='driver'||style==='windows'){
     for(const s of sides)louvre(group,b+.73,top+.016,s*zt*.457,1.05,zt*.747)
   }else louvre(group,f-.682,top+.018,zt*.472,1.065,zt*.663)
   // Rear door follows the slope of the stern wall. Vintage BTR keeps the back louvres.
   if(style!=='twin'&&style!=='driver'){
     const x=-L+.228*stern,w=zt*.563
     loft(group,D,[.496,x+.085,-L+.844,w+.168],[y-.013,x-.072,-L+.978,w+.194])
     loft(group,C,[.602,x-.029,-L+.418,w-.018],[y-.001,x-.074,-L+.615,w+.054],
       [top-.118,b-.084,b+.149,w-.03])
     const door=(c,z,off,d)=>panel(group,c,[x-off,.609,-z],[x-off,.609,z],[x-.068-off,y,z],[b-off,top-d,z],[b-off,top-d,-z],[x-.068-off,y,-z])
     door(A,w-.056,.095,.152)
     B(group,D,x-.106,.591,0,.12,.095,2*w)
     for(const s of sides){
       B(group,steel,x-.166,.623,s*w*.762,.116,.078,.229)
       lip(group,C,[x-.194,y-.041,s*w*.764],[b-.132,top-.182,s*w*.764],.024)
       B(group,D,x-.16,.997,s*w*.766,.049,.144,.104)
     }
     B(group,D,b-.161,top-.322,0,.125,.194,.543)
     B(group,glass,b-.226,top-.31,0,.021,.099,.434)
     B(group,steel,x-.189,y-.176,.121,.052,.043,.294)
   }
   if(id==='btr'||id==='btr4'){
     hatch(group,1.653,top,-.485,.311);hatch(group,1.653,top,.485,.311)
     for(const s of sides){
       const z=s*(zt-.113)
       lip(group,D,[-2.798,top+.112,z],[-.865,top+.115,z],.028)
       for(let j=0;j<5;j++){
         lip(group,C,[-2.798+j*.487,top-.021,z],[-2.798+j*.487,top+.124,z],.021)
         B(group,C,2.011+j*.09,top+.065,s*(zt-.104),.068,.148,.078)
       }
     }
     if(id==='btr'){
       for(const s of sides)B(group,A,-.782,top+.029,s*.443,.907,.062,.654)
       R(group,D,[-L+.042,y-.168,0],[-L+.29,.752,0],.392,.315)
       R(group,C,[-L+.013,y-.172,0],[-L+.019,y-.172,0],.328)
       for(let i=0;i<4;i++)B(group,ink,-L+.003,y-.308+i*.092,0,.034,.043,.573)
     }
   }
   if(id==='btr4')louvre(group,.356,top+.013,-.382,1.262,.914,13)
   if(style==='split'||style==='rack'){
     const x=id==='08'?-.395:-.215
     for(const s of sides){
       const z=s*(W+.027)
       B(group,C,x,y+.407,z,.728,.371,.101)
       B(group,D,x,y+.414,z+s*.056,.635,.262,.037)
       for(let i=0;i<6;i++)B(group,base??A,x-.241+i*.094,y+.411,z+s*.081,.042,.237,.058)
     }
   }
   if(style==='amv'||style==='plates'||id==='piranha'){
     const x=b+1.094
     for(const s of sides){
       const n=id==='type16'?2:5
       for(let j=0;j<n;j++){
         const xx=x+j*.429
         B(group,C,xx,y+.011,W*s,.342,.119,.107)
         B(group,steel,xx,y+.036,(W+.071)*s,.223,.061,.071)
       }
     }
   }
   if(id==='08'||kind==='rws'||kind==='cupola'||id==='lav'){
     for(const s of sides){
       B(group,C,b+.935,top+.026,s*.464,1.316,.049,.711)
       B(group,A,b+.937,top+.056,s*.464,1.182,.046,.646)
       lip(group,D,[b+.922,top+.088,s*.624],[b+1.201,top+.088,s*.624])
     }
   }
   antenna(group,b+.346,top,zt*.749,1.27)
   mount(tur,top,kind);seat=[roof-.187,top-.374,style==='driver'?0:-.461,.554]
   if(!['mcv','cent','cat'].includes(kind))ceiling=top+.81
 }
 // Enclosed cabins, with rear quarter panels and individually raked windows.
 const cab=(back,front,bottom,h,w,rake,windows,frontCount=2,roofBack=0,ft=.09)=>{
   const roof=bottom+h,lipHigh=bottom+h*.437,frontX=front-ft
   loft(group,base,[bottom,back+.052,front-.104,w-.077,.1,.128],[lipHigh,back,frontX,w,.129,.115],
     [roof,back+roofBack,frontX-rake,w-.07,.076,.101])
   loft(group,base??A,[roof,back+roofBack-.031,frontX-rake+.052,w-.034],[roof+.054,back+roofBack-.018,frontX-rake+.021,w-.042])
   const guard=id==='cobra'||id==='chaiprakarn'||id==='nimr',t0=guard?.259:.105,t1=guard?.674:.786
   screen(frontX-rake*t0,lipHigh+h*.563*t0,w-.175,h*.563*t1,rake*t1,frontCount)
   for(const s of sides){
     mirror(frontX-rake*.219-.189,lipHigh+.196,w,s)
     const room=(frontX-back-roofBack-.248)/windows
     for(let j=0;j<windows;j++){
       const a=frontX-.133-room*j,b=a-room+.083
       const vision=guard&&j>=2
       const t=vision?.419:guard?.236:.079
       const sidePane=(paint,d,off)=>{
         const x=(j===0?rake*.887:0),bt=t+d/h,tt=.91-d/h
         const x0=vision?.087:0.,l=b+d+x0,r=a-d-x0
         panel(group,paint,[r-x*tt,lipHigh+h*.563*tt,s*(w-.07*tt+off)],[l,lipHigh+h*.563*tt,s*(w-.07*tt+off)],
             [l,lipHigh+h*.563*bt,s*(w-.07*bt+off)],[r-x*bt,lipHigh+h*.563*bt,s*(w-.07*bt+off)])
       }
       sidePane(ink,0,.013);sidePane(glass,.055,.025)
       if(guard){
         if(vision){
           const x=(a+b)/2
           B(group,C,x,lipHigh-.064,s*(w+.053),.408,.146,.053)
           R(group,steel,[x,lipHigh-.048,s*(w+.074)],[x,lipHigh-.048,s*(w+.102)],.054)
         }else{
           B(group,C,(a+b)*.5,lipHigh+.064,s*(w+.013),a-b,.138,.043)
           for(const q of sides)B(group,steel,(a+b)*.5+q*(a-b)*.424,lipHigh+.074,s*(w+.041),.034,.038,.021)
         }
       }
       B(group,C,(a+b)*.5,lipHigh-h*.192,s*(w-.013),a-b,h*.353,.062)
       B(group,base??A,(a+b)*.5,lipHigh-h*.192,s*(w+.022),a-b-.05,h*.322,.042)
       B(group,D,b+.146,lipHigh-.156,s*(w+.052),.162,.043,.038)
       for(const k of [.09,.308])B(group,steel,a-.084,lipHigh-h*k,s*(w+.052),.084,.069,.038)
     }
     lip(group,D,[back+.155,bottom-.079,w*s],[frontX-.234,bottom-.079,w*s],.048)
   }
   seat=[frontX-rake-.297,lipHigh-.204,-.422,.554]
   return roof+.054
 }
 const grille=(x,h,w,t,n,horizontal=false)=>{
   B(group,D,x,h,0,.09,t,w*2)
   B(group,ink,x+.049,h,0,.018,t-.059,w*2-.055)
   for(let i=1;i<n;i++){
     const f=i/n-.5
     B(group,base??A,x+.064,h+(horizontal?f*t:0),horizontal?0:f*w*2,.029,
       horizontal?.029:t-.041,horizontal?w*2-.05:.043)
   }
 }
 const scoutCar=()=>{
   const hum=id==='humvee',cobra=id==='cobra',long=id==='chaiprakarn',ajban=id==='nimr'
   const [b,f,baseY,h,w,rake,n]=({
     humvee:[-1.118,.852,.733,1.071,.924,.212,2],
     cobra:[-2.744,1.469,.886,1.586,1.14,.397,4],
     chaiprakarn:[-2.801,1.256,.936,1.602,1.14,.358,4],
     nimr:[-1.308,1.177,.818,1.383,1.043,.268,2]
   })[id]
   const hood=baseY+h*.416
   loft(group,D,[.354,-L+.286,L-.403,W-.606],[baseY,-L+.108,L-.136,W-.449])
   loft(group,base,[baseY,-L+.106,L-.153,W-.195],[y,-L+.066,L-.081,W-.089],
     [hood-.041,-L+.093,f+.026,W-.139])
   const top=cab(b,f,baseY,h,w,rake,n,2,cobra?.203:.032)
   loft(group,base,[y-.088,f-.63,L-.028,W-.155],[hood-.101,f-.394,L-.067,W-.223],
       [hood+.054,f-.284,L-(hum?.214:.407),W-.398])
   for(const s of sides){
     for(const x of xs){
       const z=(W-.15)*s
       B(group,base??A,x,y,z,r*2.007,.123,.463)
       for(const a of sides)B(group,base??A,x+a*r*1.079,y-.193,z,.456,.086,.43,-a*1.19)
     }
     B(group,D,-.106,baseY-.191,W*s,1.941,.091,.196)
     lip(group,C,[-1.023,baseY-.191,W*s],[.788,baseY-.191,W*s],.042)
     B(group,C,L-.264,y-.066,(W-.236)*s,.415,.271,.408)
     lamps(L-.076,y-.035,W-.209,s,hum||cobra)
     B(group,red,-L+.018,y-.013,s*(W-.166),.125,.168,.102)
   }
   B(group,C,L-.063,y-.336,0,.239,.168,W*1.993)
   B(group,D,L+.074,y-.344,0,.069,.11,.545)
   if(hum){
     // Low roof, swept rear canvas and seven bold vertical grille openings.
     loft(group,0x967e51,[y+.023,-L+.044,b+.126,W-.133],[top-.01,b-.028,b+.178,w-.064,.04,.04])
     grille(L-.078,y-.083,.529,.323,7)
     louvre(group,1.391,hood+.058,0,.562,.842,10)
     for(const s of sides){
       lip(group,C,[-L+.171,y+.13,s*.689],[b-.066,top-.023,s*.689],.024)
       B(group,D,-L+.021,y-.098,s*.665,.043,.231,.127)
     }
   }else{
     grille(L-.116,y-.036,.493,.485,long?6:9,!ajban)
     for(const s of sides){
       const z=W*s*.274
       louvre(group,1.93,hood+.057,z,.582,.315,6)
       if(!ajban)B(group,amber,.078,top+.036,s*.819,.171,.086,.094)
     }
     if(ajban){
       // Separate cargo tub and tall roll hoops distinguish the pick-up Ajban.
       for(const s of sides)B(group,base,-2.016,y+.214,.957*s,1.41,.448,.142)
       for(const x of [-2.462,-1.569]){
         for(const s of sides)lip(group,C,[x,y,s*.906],[x,top-.229,s*.863],.038)
         lip(group,C,[x,top-.229,-.863],[x,top-.229,.863],.038)
       }
       B(group,base,-L+.094,y+.168,0,.084,.461,1.989)
     }else if(cobra){
       R(group,tyre,[-L-.168,y+.169,.383],[-L+.141,y+.169,.383],r*.921)
       R(group,C,[-L-.177,y+.169,.383],[-L-.152,y+.169,.383],r*.511)
       for(let j=0;j<4;j++)B(group,steel,-L-.044,y+j*.269,-.621,.06,.055,.389)
     }else{
       B(group,C,-L+.026,y+.153,0,.187,1.666,.989)
       B(group,glass,-L-.069,y+.829,0,.031,.261,.503)
     }
   }
   for(const s of sides){
     const low=y-.194
     // Sill guards, folding steps and individual recovery hooks.
     B(group,D,L+.048,low-.149,s*.552,.161,.089,.144)
     B(group,steel,L+.139,low-.147,s*.552,.066,.082,.106)
     lip(group,C,[L+.098,low-.145,s*.702],[L+.107,low+.416,s*.681],hum?.022:.037)
     lip(group,C,[L+.108,low+.416,s*.681],[L-.116,low+.328,s*.94],.028)
     if(!hum){
       B(group,C,xs[0]-.659,hood+.013,s*.596,.146,.079,.105)
       B(group,steel,xs[0]+.339,hood-.013,s*.562,.132,.058,.091)
       const q=(f-b)*.5
       lip(group,C,[b+.291,top+.133,s*(w-.194)],[f-.794,top+.132,s*(w-.194)],.024)
       for(let j=0;j<3;j++)lip(group,D,[b+.291+(q-.543)*j,top,s*(w-.194)],[b+.291+(q-.543)*j,top+.14,s*(w-.194)],.023)
       for(let j=0;j<3;j++)B(group,D,-.726+j*.649,baseY-.157,s*W,.039,.162,.149)
       lip(group,C,[-1.112,baseY-.182,s*(W+.083)],[1.021,baseY-.182,s*(W+.083)],.036)
     }else{
       lip(group,D,[.929,hood-.152,s*.632],[.927,top+.124,s*.635],.067)
       B(group,C,.927,top+.136,s*.635,.177,.115,.144)
       B(group,D,-L-.029,y-.017,s*.233,.111,.193,.036)
     }
   }
   if(!hum){
     lip(group,C,[L+.107,y+.223,-.688],[L+.107,y+.223,.688],.038)
     B(group,steel,L+.16,y-.31,0,.084,.094,.303)
   }
   if(cobra)for(const s of sides){
     B(group,base??A,-1.867,y+.269,s*1.144,1.341,.354,.137)
     for(let i=0;i<3;i++)B(group,D,-2.299+i*.417,y+.263,s*1.217,.182,.064,.037)
   }
   mount(hum?-.176:ajban?-.317:cobra?-.272:.146,top,hum?'hummer':'rws')
   antenna(group,b+.317,top,-.659,.982);ceiling=top+.759
 }

 // Utility rails and loadbeds stay on the chassis while the station traverses.
 const truck=()=>{
   const phl=id==='phl',grad=id==='grad',caesar=id==='caesar',dana=id==='dana'
   const baseY=y-.217
   loft(group,D,[.599,-L+.209,L-.234,W-.781],[y-.043,-L+.175,L-.199,W-.626])
   for(const s of sides){
     B(group,C,0,y-.204,s*.487,2*L-.226,.359,.137)
     for(const x of xs)B(group,base??A,x,y-.027,s*(W-.186),r*2.228,.092,width+.103)
     const span=grad||phl?1.316:dana?1.121:1.747
     const q=phl?-.865:grad?.665:dana?-.062:.368
     B(group,C,q,y-.448,s*(W-.339),span,.554,.536,0,.096)
     for(const k of sides)B(group,D,q+k*span*.307,y-.448,s*(W-.344),.076,.577,.557)
     B(group,D,-L+.114,y-.25,s*(W-.399),.19,.251,.421)
     for(let j=0;j<2;j++)R(group,j?amber:red,[-L+.042,y-.237,s*(W-.463+j*.137)],[-L,y-.237,s*(W-.463+j*.137)],.053)
   }
   B(group,C,L-.044,y-.329,0,.246,.215,W*1.996)
   B(group,C,-L+.046,y-.414,0,.201,.176,W*1.892)
   B(group,D,-L-.059,y-.382,0,.125,.074,.385)
   for(const s of sides){
     // Fuel steps, folding side rail and marked entrance.
     const x=grad?1.563:phl?4.453:dana?3.688:caesar?2.891:2.688
     B(group,C,x,baseY-.213,s*(W-.036),.727,.072,.184)
     for(const t of sides)lip(group,D,[x+t*.33,baseY+.146,s*(W-.077)],[x+t*.33,baseY-.226,s*W],.028)
     const z=(W-.363)*s
     lip(group,D,[L+.074,y-.344,z-.16],[L+.074,y-.344,z+.16],.047)
     B(group,red,-L-.018,y-.307,s*(W-.129),.056,.046,.123)
     for(const e of sides){
       const xx=e*L,h=y-.137
       B(group,steel,xx,h,s*(W-.572),.173,.079,.123)
     }
   }
   if(dana){
     const top=cab(L-2.12,L,baseY,1.609,W-.094,.312,1,2,.147)
     grille(L-.126,y+.022,.644,.317,7,true)
     for(const s of sides){
       B(group,C,L-.522,top+.051,s*.715,1.066,.172,.998,-.113)
       lamps(L-.045,y-.169,W-.339,s,true)
       B(group,A,L-2.558,y+.368,s*(W-.326),.788,.712,.548)
       vertical(group,D,L-2.429,y+.718,s*(W-.39),.131,.73,.106)
     }
     loft(group,base,[y,-L,L-2.072,W-.103],[y+.241,-L+.032,L-2.116,W-.076])
     loft(group,base,[y+.236,-L+.042,-2.298,W-.115],[y+.918,-L+.273,-2.591,W-.202])
     for(const s of sides)louvre(group,-3.599,y+.923,s*.557,1.49,.807)
     mount(-.395,y+.241,'dana')
     for(const s of sides){
       tag(station,-.894,.595,1.362*s,.531,.223,s)
       lip(station,C,[-1.29,1.31,.729*s],[.499,1.31,.729*s])
       for(let j=0;j<4;j++)lip(station,C,[-1.29+j*.454,1.31,.729*s],[-1.29+j*.454,1.165,.729*s])
       B(group,D,-3.76,y+.515,s*(W-.11),.731,.179,.109)
       for(let j=0;j<4;j++)B(group,A,-3.979+j*.199,y+.52,s*(W-.045),.037,.146,.037)
     }
     return
   }
   if(grad){
     const top=cab(.867,2.275,.961,1.605,W-.127,.281,1,2,.045)
     hatch(group,1.552,top,.182,.263)
     for(let j=0;j<3;j++)B(group,amber,2.012,top+.029,(j-1)*.205,.088,.079,.125)
     loft(group,base,[y-.124,1.793,L-.134,.645],[y+.441,2.024,L-.119,.562],[y+.557,2.061,L-.211,.494])
     grille(L-.129,y+.169,.472,.699,12)
     for(const s of sides){
       lamps(L-.229,y+.096,.864,s,true)
       B(group,A,L-.566,y-.011,s*.929,.964,.111,.519)
       B(group,A,L-1.364,y+.057,s*.949,.781,.089,.492)
       for(let j=0;j<6;j++)B(group,D,L-.394-j*.143,y+.281,s*.594,.064,.206,.038)
     }
     R(group,tyre,[.411,y+.582,-.497],[.768,y+.582,-.497],r)
     R(group,C,[.398,y+.582,-.497],[.45,y+.582,-.497],r*.579)
     vertical(group,D,.551,y,.458,.094,top-y+.192,.067)
   }else if(phl){
     const top=cab(L-2.347,L,baseY,1.824,W-.092,.276,2,3,.107)
     for(const s of sides){
       lamps(L-.083,y+.101,W-.271,s)
       B(group,C,L-3.202,y+.839,s*.768,1.586,1.508,1.166)
       B(group,A,L-3.223,y+.891,s*1.376,1.418,1.176,.066)
       for(let j=0;j<8;j++)B(group,D,L-3.199,y+.737+j*.086,s*1.409,1.241,.046,.045)
       louvre(group,L-3.192,y+1.592,s*.756,1.163,.737)
       hatch(group,L-1.071,top,s*.672,.361)
     }
     grille(L-.104,y+.182,.673,.407,7,true)
     for(let j=0;j<4;j++)B(group,amber,L-.348,top+.024,(j-1.5)*.383,.061,.075,.124)
     for(const s of sides){
       const z=s*(W-.181)
       B(group,C,1.219,y+.689,z,.889,.962,.245)
       for(let j=0;j<3;j++)B(group,D,.919+j*.299,y+.722,z+s*.149,.075,.727,.091)
       lip(group,D,[L-2.348,top+.141,z],[L-.521,top+.141,z],.032)
       for(let j=0;j<4;j++)lip(group,C,[L-2.348+j*.609,top+.141,z],[L-2.348+j*.609,top-.04,z],.028)
     }
     B(group,A,1.194,y+.562,0,1.261,1.052,2.502)
   }else{
     const top=cab(L-(caesar?2.736:1.851),L,baseY,caesar?1.662:1.72,W-.067,
       caesar?.364:.189,caesar?2:1,caesar?2:3,.057)
     grille(L-.11,y+.136,.524,.562,8,true)
     for(const s of sides){
       lamps(L-.058,y+.037,W-.292,s)
       for(const k of [0,1])B(group,D,L-1.261,y-.519+k*.155,s*(W-.011),.496,.058,.172)
       if(caesar){
         B(group,amber,L-1.529,top+.059,s*.938,.211,.087,.104)
         B(group,base,.684,y+.661,s*.561,1.934,1.265,1.099)
         for(let j=0;j<3;j++){
           B(group,A,.079+j*.609,y+.673,s*1.12,.558,1.083,.09)
           B(group,D,.098+j*.609,y+.858,s*1.181,.093,.072,.037)
         }
       }else{
         B(group,C,1.396,y+.622,s*.767,.631,1.18,.674)
         for(let k=0;k<4;k++)B(group,D,1.396,y+.759+k*.094,s*1.112,.551,.045,.054)
         antenna(group,L-1.596,top,s*.899,.617)
       }
     }
     if(!caesar){
       hatch(group,L-.941,top,.553,.339)
       B(group,D,L-.189,y+.582,0,.127,.136,W*1.89)
       for(const s of sides){
         const z=(W-.065)*s
         B(group,A,L-.72,y+.499,z,1.018,.157,.114)
         B(group,C,L-.911,y+.141,z,.746,.527,.155)
         B(group,A,L-.931,y+.159,z+s*.083,.689,.469,.024)
         B(group,D,L-1.082,y+.333,z+s*.096,.198,.089,.048)
         B(group,amber,L-.395,top+.009,s*.854,.116,.125,.143)
       }
     }
   }
   const bedEnd=grad?.23:phl?.935:caesar?1.782:1.246
   B(group,base??A,(bedEnd-L)/2,y+.099,0,bedEnd+L,.226,W*1.968)
   for(const s of sides){
     lip(group,C,[-L,y+.101,s*W],[bedEnd,y+.101,s*W],.058)
     for(let j=0;j<8;j++)B(group,D,-L+.276+j*(bedEnd+L-.574)/7,y+.144,s*(W+.029),.027,.174,.067)
   }
   for(const s of sides){
     const z=(W-.166)*s
     // Loadbed uses ribbed skirting and steel tread strips, not a single slab.
     for(let i=0;i<6;i++){
       const x=-L+.489+i*(L+bedEnd-.977)/5
       B(group,D,x,y+.112,z+s*.156,.156,.099,.053)
       B(group,steel,x,y+.137,z+s*.187,.086,.052,.037)
       B(group,C,x,y+.227,z,.027,.044,.237)
     }
     lip(group,D,[-L+.181,y+.221,z],[bedEnd-.111,y+.221,z],.027)
     B(group,D,-L+.057,y+.163,s*.663,.064,.136,.288)
     B(group,amber,-L+.016,y+.177,s*.698,.032,.077,.123)
     B(group,red,-L+.011,y+.177,s*.601,.033,.076,.073)
   }
   if(caesar){
     // Exposed cradle and open rear platform, rather than an enclosed turret.
     station=joint(group,-2.473,y+.201,0)
     vertical(station,D,0,.001,0,.945,.151)
     for(const s of sides){
       const p=joint(station,0,0,s*.39)
       loft(p,A,[.149,-.891,1.011,.116],[1.057,-.351,.203,.104])
       B(group,A,-1.055,y+.632,.939*s,1.378,.807,.437)
       B(group,D,-1.191,y+1.034,.945*s,.842,.065,.428)
       R(group,D,[-2.678,y+.306,.816*s],[-4.088,y+.972,.881*s],.067)
       R(group,C,[-3.399,y+.648,.852*s],[-4.184,y+1.034,.889*s],.102)
       B(group,C,-4.19,y+.688,.942*s,.126,1.467,.16,-.14)
     }
     loft(group,base,[y+.04,-L-.037,-L+.268,W-.065],[y+1.169,-L+.083,-L+.338,W-.139])
     for(let j=0;j<8;j++)B(group,C,-L+.018,y+.606,(j-3.5)*.289,.091,1.119,.083,-.103)
     gun=joint(station,0,1.061,0);recoil=.213;rest=.152
     B(gun,C,-.44,0,0,1.271,.49,.481,0,.068)
     R(gun,A,[.032,0,0],[2.955,0,0],.194,.145,18)
     R(gun,C,[2.935,0,0],[6.715,0,0],.142,.099,18)
     R(gun,D,[6.701,0,0],[7.074,0,0],.171,.186)
     R(gun,ink,[7.074,0,0],[7.087,0,0],.091)
     for(const s of sides){
       R(gun,D,[-.796,.177,.142*s],[2.027,.177,.142*s],.082)
       R(station,C,[-.922,.896,.652*s],[.437,.909,.652*s],.063)
       lip(station,D,[-.918,.926,.653*s],[-.918,.273,.653*s],.039)
       R(station,D,[.646,.239,.511*s],[1.811,1.105,.511*s],.086)
       B(station,base,-.059,1.059,.607*s,.387,.299,.143)
     }
     ceiling=y+1.982
     return
   }
   // Separate representations for the slatted round bundle, paired large tubes
   // and enclosed rectangular pod. These surfaces are decorative only.
   const centre=grad?-1.732:phl?-2.494:-1.189
   station=joint(group,centre,y+.205,0)
   vertical(station,D,0,0,0,grad?.763:1.019,.183)
   const len=grad?3.295:phl?6.101:4.309
   const elev=grad?.985:phl?1.166:.963
   for(const s of sides){
     const p=joint(station,0,0,s*(W-.333))
     loft(p,C,[.169,-1.009,1.123,.127],[elev-.11,-.353,.473,.107])
     R(p,A,[0,elev-.172,-.164],[0,elev-.172,.164],.218)
   }
   gun=joint(station,0,elev,0)
   rest=grad?.086:phl?.069:.061;recoil=.032
   if(grad||phl){
     const rad=grad?.091:.185,row=grad?4:2,col=grad?10:6
     const zSpan=col*rad,h=row*rad
     for(let j=0;j<row;j++)for(let k=0;k<col;k++){
       const z=(k-(col-1)*.5)*rad*2,h=(j-(row-1)*.5)*rad*2
       R(gun,base??A,[-len/2,h,z],[len/2,h,z],rad,rad,grad?9:12)
       for(const s of sides){
         R(gun,C,[s*(len*.5-.056),h,z],[s*(len*.5+.014),h,z],rad,rad)
         R(gun,ink,[s*(len*.5+.014),h,z],[s*(len*.5+.023),h,z],rad*.813)
       }
     }
     for(const m of [-.417,-.217,.128,.409])for(const s of sides){
       B(gun,C,m*len,h*s,0,.084,.032,2*zSpan+.075)
       B(gun,C,m*len,0,(zSpan+.014)*s,.084,2*h+.016,.044)
     }
   }else{
     loft(gun,C,[-.526,-len*.494,len*.494,.911],[-.431,-len*.497,len*.497,1.03],[.491,-len*.5,len*.5,1.008])
     for(const s of sides){
       B(gun,base,0,0,s*1.023,len,.911,.07)
       for(let j=0;j<6;j++){
         const x=((j+.5)/6-.5)*len
         B(gun,A,x,.018,s*1.065,.61,.689,.037)
         for(const e of sides)B(gun,steel,x+.238*e,.25,s*1.085,.039,.035,.031)
       }
       for(const m of [-.487,-.173,.173,.487]){
         B(gun,D,m*len,0,s*1.089,.048,1.092,.041)
         B(gun,C,m*len,s*.497,0,.069,.068,2.187)
       }
       for(let j=0;j<2;j++)for(let k=0;k<3;k++){
         const h=(j-.5)*.468,z=(k-1)*.598
         R(gun,s<0?D:ink,[s*len*.474,h,z],[s*(len*.5+.014),h,z],.208,.207,16)
         R(gun,s<0?A:D,[s*(len*.5+.014),h,z],[s*(len*.5+.023),h,z],.169,.169,16)
       }
     }
   }
   for(const s of sides){
     const z=(W-.434)*s
     R(station,C,[0,.147,z],[.086,elev-.342,z],.098)
     lip(station,C,[-1.094,.297,z],[.086,elev-.201,z],.068)
     B(gun,C,-.116,-.428,z,.694,.095,.321)
     if(grad||phl){
       const d=(grad?.911:1.114)*s
       for(let j=0;j<3;j++)lip(gun,D,[-len*.445,(j-1)*.273,d],[len*.436,(j-1)*.273,d],.025)
       for(const k of sides)B(gun,C,.234*k*len,-.014,d,.094,.829,.091)
       B(gun,C,-.06,.009,d,.693,.253,.103)
       tag(gun,-.06,.009,d+.054*s,.457,.188,s)
     }else{
       tag(gun,.379,.015,s*1.089,.392,.204,s)
       for(const a of sides)B(gun,C,0,.394*a,s*1.097,len*.945,.04,.046)
       for(let j=0;j<5;j++)B(gun,D,-1.38+j*.686,.043,s*1.089,.049,.499,.039)
     }
   }
   ceiling=y+elev+.964
 }
 const rhino=()=>{
   loft(group,D,[.545,-L+.661,L-1.684,W-.873],[y-.168,-L+.279,L-.74,W-.621])
   loft(group,base,[y-.231,-L+.041,L-.412,W-.268,.172,.651,.89,W-.317],
     [y,-L,L-.109,W,.126,.698,.91,W-.211],[y+.573,-L+.256,L-.976,W-.205,.284,.818,.88,W-.472])
   const top=y+.573
   loft(group,base,[top-.134,L-2.382,L-.697,.767,.153,.396],[top+.476,L-1.975,L-1.336,.541])
   screen(L-.921,top+.08,.394,.338,.354,1)
   for(const s of sides){
     B(group,glass,L-1.715,top+.271,s*.619,.416,.246,.113)
     lamps(L-.409,y+.064,W-.735,s,true)
     louvre(group,.855,top+.023,s*.53,1.152,.735)
     B(group,base,.918,y-.394,s*(W-.272),1.759,.846,.501)
     for(let k=0;k<3;k++)B(group,C,.334+k*.59,y-.392,s*(W-.006),.556,.74,.071)
     B(group,C,-2.334,y+.038,s*W,4.247,.24,.069)
     B(group,A,-L+.139,.996,s*1.122,.296,1.194,.279)
   }
   mount(-1.596,top,'rhino')
   for(const s of sides){
     for(let i=0;i<4;i++){
       B(group,D,-L+.435,y+.041-i*.227,s*1.571,.411,.061,.226)
       B(group,A,-2.441+i*.449,top+.097,s*1.434,.348,.135,.132)
     }
     lip(group,C,[-3.533,top+.118,s*1.413],[-.461,top+.117,s*1.412],.042)
     for(const x of [-2.944,-2.148,-1.45]){
       B(station,C,x+.819,.178,s*1.362,.659,.135,.277)
     }
     lip(station,C,[-1.871,1.385,s*1.029],[.449,1.385,s*1.031],.021)
     for(let i=0;i<5;i++)lip(station,D,[-1.869+i*.58,1.385,s*1.03],[-1.869+i*.58,1.255,s*1.03],.018)
     mirror(L-1.457,top+.268,.876,s)
     B(group,red,-L-.012,y-.117,s*1.208,.058,.138,.261)
     B(group,D,L-.693,y+.109,s*(W-.681),.163,.14,.204)
   }
   seat=[L-1.796,top-.201,0,.554]
 }
 if(scout)scoutCar()
 else if(hulls[id])troop()
 else if(id==='g6')rhino()
 else truck()
 finish()
 // Share immutable wheel batches, keep transforms independent for steering and roll.
 for(const w of roll.slice(1))for(const m of prototype.children)w.p.add(m.clone())
 const kit={
   group,size:[2*L+.186,ceiling,2*W+.183],seat,
   update(c){
     const travel=c.travel||0,steer=c.steer||0,speed=c.speed||0,pose=c.unitPose||{}
     for(const {p,i,steer:wheelSteer} of roll){
       p.rotation.z=-travel/r
       p.rotation.y=wheelSteer?-steer*(i?.251:.371):0
       p.position.y=r+.013+.017*sin(i+travel*3.317)*min(1,abs(speed)*.181)
     }
     station.rotation.y=-(pose.turn||0)
     const down=id==='dana'||id==='caesar'||id==='g6'?0:-.057
     gun.rotation.z=rest+min(.39,max(down,pose.tilt||0))
     gun.position.x=gunX-(pose.kick||0)*recoil
   }
 }
 kit.update({})
 return kit
}
