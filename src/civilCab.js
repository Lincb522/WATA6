import * as T from 'three'
import {hardware,P,R,G,B,M,L,ink,carbon,nickel,ivory,rim,red,green,grip} from './cabControls.js'
import {civilProfile} from './civilCabProfile.js'
import {civilDisplay} from './civilCabDisplay.js'

const sides=[-1,1],{max,min,PI,sin}=Math
const rubber=0x191c20,bezel=0x20252b,ash=0x555d64,brushed=0xabb3b1,steel=0x494d50,shaft=0x35393c
const white=0xebe6d9,lamp=0xbddccc
const plate=(m,c,a,b,w,d=w)=>m.rod(R,c,a,b,w,d,8)
const face=(m,k,c,a,b,d,e)=>m.sheet(k,c,1,1,(u,v)=>v?u?d:e:u?b:a)
function trimWindow(m,points,pale,lining){
 const [a,b,c,d]=points
 face(m,G,0x88adbf,a,b,c,d)
 for(let i=0;i<4;i++){
   const v=points[i],w=points[(i+1)%4]
   plate(m,rubber,v,w,.026)
   m.rod(P,pale,[v[0],v[1],v[2]+.013],[w[0],w[1],w[2]+.013],.013,.013,8)
   const point=[v[0]*.94+.06*w[0],v[1]*.94+.06*w[1],v[2]*.94+.06*w[2]+.025]
   m.ball(M,lining,point,[.006,.006,.004],undefined,8)
 }
}
function shell(k,p){
 const m=k.body,{pitch:x,pillar,post,roof,paint:[panel,lower,upper]}=p
 const narrow=p.control==='column'||p.style==='prop'
 const four=['C919','787','A220','CARAVAN','TWIN OTTER'].includes(p.family)
 const end=2*x+pillar,wide=pillar+x
 const roofZ=p.palette==='boeing'?-.868:p.family==='C919'?-.94:-.88
 const windZ=narrow?-1.206:p.family==='747'?-1.531:-1.391
 // The captain sits on the left. Offset the centre post correctly instead of
 // mirroring the windshield around the player's own sight line.
 const sill=-.171,top=roof-.086,backL=1.061
 m.box(R,lower,[x,-.86,-1.25],[2*wide+.31,1.38,.372],.041)
 m.box(R,panel,[x,roof+.024,-.008],[2*wide+.41,.14,2.56],.039)
 m.box(R,lower,[x,-1.242,.131],[2*wide+.46,.211,2.89],.031)
 m.box(R,panel,[x,-.261,backL],[2*wide+.395,2.11,.101],.018)
 m.box(L,lower,[x,-.148,.99],[.574,1.484,.079],.023)
 for(const s of sides){
   const pilot=x+s*x,w=x+s*wide,rear=w+.16*s
   const a=[x+s*.033,sill-.011,windZ],b=[w,sill-.008,-1.022],c=[w-s*post,top-.051,-.677],d=[x+s*.028,top,roofZ]
   if(p.family==='A350'){b[0]-=s*.06;b[2]-=.074;c[1]-=.039}
   const q=[x+s*(wide+.117),sill+.028,-.18],r=[x+s*(wide+.051),top-.133,-.092]
   const u=[rear,sill-.031,.39],v=[rear-s*.043,top-.151,.321]
   trimWindow(m,[a,b,c,d],upper,brushed)
   if(four){
     trimWindow(m,[b,u,v,c],upper,brushed)
     plate(m,lower,b,u,.042)
     face(m,R,panel,b,u,[rear,sill-.42,u[2]],[w,sill-.42,b[2]])
   }else{
     trimWindow(m,[b,q,r,c],upper,brushed)
     trimWindow(m,[q,u,v,r],upper,brushed)
     plate(m,lower,q,r,.043)
     face(m,R,panel,b,q,[q[0],sill-.42,q[2]],[w,sill-.42,b[2]])
     face(m,R,panel,q,u,[u[0],sill-.42,u[2]],[q[0],sill-.42,q[2]])
   }
   // A-post trim, window rails, curved ceiling transitions, sun blind.
   plate(m,upper,b,c,.056,.068)
   plate(m,upper,u,v,.075)
   plate(m,upper,d,c,.056)
   plate(m,upper,c,v,.056)
   face(m,R,upper,d,c,[rear,roof+.018,roofZ],[x,roof+.018,roofZ])
   face(m,R,upper,c,v,[rear,roof+.019,v[2]],[rear,roof+.019,roofZ])
   face(m,R,upper,v,u,[rear,sill-.03,backL],[rear,top,backL])
   face(m,R,panel,u,[rear,sill-.03,backL],[rear,-1.273,backL],[rear,-1.273,u[2]])
   face(m,R,lower,u,b,[w,-1.275,b[2]],[rear,-1.275,u[2]])
   m.box(R,panel,[w-s*.061,-.791,-.107],[.261,.586,1.224],.039)
   m.box(L,lower,[w-s*.078,-.478,-.159],[.253,.051,1.163],.018)
   m.box(R,rubber,[w-s*.088,-.44,-.274],[.178,.026,.286],.006)
   for(let i=0;i<9;i++)m.box(M,ash,[w-s*.088,-.425,-.388+i*.028],[.147,.009,.009])
   m.box(R,lower,[w-s*.031,-.186,-.229],[.043,.037,.136],.009)
   m.rod(M,rim,[w-s*.071,-.154,-.381],[w-s*.071,-.154,-.066],.011)
   const l=[d[0]*.74+c[0]*.26,d[1]-.032,d[2]*.74+c[2]*.26]
   const r1=[d[0]*.27+c[0]*.73,c[1]-.019,d[2]*.27+c[2]*.73]
   plate(m,lower,l,r1,.018)
   m.box(L,lower,[w-s*.068,.042,.449],[.141,.811,.223],.023)
   m.box(R,panel,[w-s*.136,.05,.273],[.037,.251,.143],.01)
   // Flush eyebrow panes on early 737/727-era decks.
   if(p.family==='737-200'||p.family==='737 CLASSIC'){
     m.box(R,lower,[pilot,top-.042,-.743],[.433,.102,.081],.007,[.061,s*.206,0])
     m.box(G,0x7094a1,[pilot,top-.042,-.699],[.397,.083,.022],.007,[.061,s*.206,0])
   }
   // A swept windshield wiper at the base of each forward pane.
   const sweep=k.joint('Windshield wiper',[w-s*.065,sill+.002,-1.08])
   sweep.rod(M,shaft,[0,0,0],[-s*wide*.37,.068,-.091],.009)
   sweep.rod(R,rubber,[-s*wide*.13,.067,-.006],[-s*wide*.766,.079,-.246],.011)
   sweep.rod(M,steel,[-s*wide*.226,.081,-.043],[-s*wide*.673,.09,-.215],.004)
   k.updates.push(({wet,t})=>sweep.node.rotation.z=-s*max(0,wet-.16)*1.01*(1+sin(t*3.577))*.5)
   // Seat cushion, backrest, head rest and arm rests. Both seat paths stay
   // inside the cabin even looking all the way to the right.
   const fabric=p.palette==='boeing'?0x706e67:0x3a444e
   m.box(L,fabric,[pilot,-.682,.092],[.48,.148,.518],.046)
   m.box(L,fabric,[pilot,-.28,.353],[.496,.776,.155],.057,[-.112,0,0])
   m.box(L,lower,[pilot,.144,.392],[.328,.274,.131],.046)
   m.rod(M,steel,[pilot,-1.181,.021],[pilot,-.699,.021],.084)
   for(const side of sides){
     m.box(L,lower,[pilot+side*.279,-.37,.07],[.086,.073,.396],.029)
     m.box(R,ink,[pilot+side*.133,-.109,.254],[.046,.531,.013],.005,[0,0,-side*.142])
     m.box(M,nickel,[pilot+side*.133,-.297,.232],[.056,.065,.015],.003)
     m.box(R,lower,[pilot+side*.122,-.979,-.751],[.122,.249,.046],.009,[-.313,0,0])
     for(let i=0;i<6;i++)m.box(M,steel,[pilot+side*.122,-1.055+i*.025,-.709-i*.008],[.112,.008,.019])
   }
   for(let i=0;i<7;i++)m.box(M,nickel,[w-s*.195,-.12+i*.046,.432],[.041,.017,.012])
 }
 plate(m,upper,[x,sill-.024,windZ],[x,top+.034,roofZ],.056,.048)
 m.rod(R,lower,[x,sill-.024,windZ+.048],[x,top+.022,roofZ+.042],.019)
 m.box(R,lower,[x,top-.027,roofZ+.025],[.125,.093,.113],.017)
 m.box(R,ink,[x,top-.027,roofZ+.084],[.092,.059,.011],.005)
 m.box(B,white,[x,top-.027,roofZ+.091],[.006,.053,.008])
 for(const s of sides)m.box(M,white,[x+s*.037,top-.027,roofZ+.095],[.021,.006,.006])
 // Windshield base, brow and glare shield.
 m.box(R,bezel,[x,-.245,-1.13],[2*wide+.162,.213,.373],.036)
 m.box(R,ink,[x,-.182,-1.062],[2*wide+.105,.092,.47],.035)
 m.box(L,rubber,[x,-.146,-.896],[2*wide+.058,.037,.153],.017)
 m.box(R,panel,[x,-.678,-1.014],[2*wide+.085,.866,.138],.035)
 m.box(R,lower,[x,-.693,-.926],[2*wide+.106,.132,.036],.015)
}

function overhead(k,p){
 const {pitch:x,roof,paint:[panel,lower,upper]}=p
 const m=k.joint('Flight deck roof',[x,roof-.104,-.307])
 m.node.rotation.x=1.243
 const w=p.style==='prop'?.56:.735
 m.box(R,lower,[0,0,0],[w,1.143,.116],.023)
 const labels=['BATT','PUMP','FUEL','AIR','HEAT','AUTO','LIGHTS','BUS','TEMP','FLIGHT','LAMP','AUX']
 for(let j=0;j<4;j++)for(let i=-1;i<=1;i++){
   const x=i*w*.295,y=.388-.252*j,b=w*.256
   m.box(R,panel,[x,y,.067],[b,.234,.027],.004)
   m.text(labels[j*3+i+1],x,y+.076,.082,.087)
   for(const s of sides)m.box(M,nickel,[x+s*b*.424,y+.092,.082],[.012,.012,.004])
   for(let q=0;q<3;q++)for(let t=0;t<2;t++){
     const u=x+(q-1)*b*.264,v=y+.014-t*.067
     if((j+i+t+q)%3===1){
       m.disc(R,carbon,u,v,.086,.019,.009,8)
       m.rod(M,rim,[u,v,.081],[u,v-.012,.108],.007)
     }else{
       m.box(R,rubber,[u,v,.085],[.034,.041,.017])
       m.box(B,t===0&&i!==1?0x78bfab:ink,[u,v+.008,.095],[.024,.006,.004])
       m.box(M,nickel,[u,v-.008,.095],[.021,.005,.004])
     }
   }
 }
 for(const s of sides){
   m.box(L,upper,[s*(w*.5+.062),-.014,-.02],[.08,1.201,.132],.023)
   m.box(R,rubber,[s*(w*.5+.062),.219,.067],[.051,.111,.016],.003)
 }
}

function displays(k,p,screens){
 const {body:m}=k,{pitch:x,pillar,layout,paint:[panel,lower]}=p
 const faces=[]
 // All display surfaces have independently raycastable UV planes pointing
 // into the shared instrument atlas. Physical knobs use the same input routes.
 function lcd(role,action,a,b,z,w,h,cell,rx=0,ry=0){
   const q=new T.PlaneGeometry(w,h),uv=q.attributes.uv
   const [l,t,dx,dy]=Array.isArray(cell)?cell:[(cell%4)*400,Math.floor(cell/4)*320,400,320]
   for(let i=0;i<4;i++)uv.setXY(i,(l+1+uv.getX(i)*(dx-2))/1600,1-(t+1+(1-uv.getY(i))*(dy-2))/800)
   const node=new T.Mesh(q,screens.material)
   node.userData.control=action;node.userData.face=role
   node.position.set(a,b,z);node.rotation.set(rx,ry,0)
   node.frustumCulled=false
   k.group.add(node);faces.push(node)
 }
 function display(role,act,a,b,w,h,cell,z=-.885,theta=.061){
   const rot=[theta,0,0]
   m.box(R,bezel,[a,b,z-.039],[w+.028,h+.03,.073],.011,rot)
   m.box(R,ink,[a,b,z-.007],[w+.013,h+.014,.011],.004,rot)
   lcd(role,act,a,b,z,w,h,cell,theta)
   for(const s of sides)for(const j of sides){
     m.disc(M,steel,a+s*(w*.5+.008),b+j*(h*.5+.008),z+j*theta*h*.5,.0042,.006,8)
   }
   if(h>.2){
     m.disc(M,steel,a-w*.402,b-h*.5-.008,z-.001,.011,.018,10)
     m.box(B,lamp,[a+w*.45,b-h*.5-.008,z-.004],[.009,.003,.009])
   }
 }
 const wide=layout.startsWith('wide'),analog=layout==='round',hybrid=layout==='hybrid',eight=layout==='eight'
 const six=layout==='six'||layout==='wide6'||eight||hybrid
 const each=wide||layout==='garmin'
 const span=each&&layout!=='wide6'?min(x*.855,.489):eight?.322:x*.674
 const c=.451,ht=hybrid?.236:wide?.287:analog?.29:.298
 // The centre column differs between the wide integrated displays, the
 // classic stacked engine pages and commuter round-dial clusters.
 for(const s of sides){
   const offset=x+s*x
   if(analog){
     display('Six pack','unit',offset,-c,.579,.315,5)
     continue
   }
   if(layout==='garmin'){
     display('PFD','unit',offset,-c,.423,.301,0);continue
   }
   const separation=(span+.044)*.5
   const shift=each&&layout!=='wide6'?.031:eight?.041:.035
   const left=offset+s*(separation+shift),right=offset-s*(separation-shift)
   display('PFD','unit',left,-c,span,ht,0)
   display('Navigation','mode',right,-c,span,ht,1)
   if(hybrid){
     for(let i=0;i<4;i++){
       const a=offset+(i-1.5)*.157
       m.disc(R,ink,a,-.656,-.885,.065,.043,14)
       m.disc(M,ash,a,-.656,-.88,.055,.011,14)
       m.disc(R,rubber,a,-.656,-.873,.049,.011,14)
       m.box(B,white,[a,-.656,-.867],[.004,.079,.006],0,[0,0,i*.863])
     }
   }
   if(eight){
     const a=offset+s*.487
     display('OIS','mode',a,-c,.204,.281,4)
   }
 }
 const central=layout==='wide5'||layout==='wide4'
 if(central){
   // Four large front displays. The fifth EICAS display is on the front
   // pedestal for C919/A220/787. On the MAX, power data is on the inboard MFD.
   if(layout==='wide5')display('Engine','airPanel',x,-.705,.31,.191,2,-.862,.341)
   else {
     const nd=faces.find(f=>f.userData.face==='Navigation'&&f.position.x>x)
     if(nd){
       const uv=nd.geometry.attributes.uv
       for(let i=0;i<4;i++)uv.setX(i,uv.getX(i)+.25)
       nd.userData.control='airPanel';nd.userData.face='Engine'
     }
   }
 }else{
   const w=layout==='garmin'?.278:analog?.29:x*.511
   display(layout==='garmin'?'Navigation':'Engine',layout==='garmin'?'mode':'airPanel',x,-.431,w,.226,analog?6:layout==='garmin'?1:2)
   if(six)display('Systems','airPanel',x,-.676,w,.197,3,-.871,.218)
 }
 // Glare-shield autopilot / navigation strip and variable heading displays.
 const sx=x+pillar-.064,spanW=2*sx
 m.box(R,rubber,[x,-.226,-.907],[spanW,.145,.145],.024)
 m.box(R,panel,[x,-.229,-.828],[spanW-.031,.116,.023],.007)
 const labels=['SPEED','NAV','ALT','MODE']
 for(let i=0;i<4;i++){
   const a=x+(.195*(i-1.5))
   m.box(R,lower,[a,-.229,-.811],[.18,.105,.015],.005)
   lcd(labels[i],['airPanel','mode','airHold','airPanel'][i],a,-.208,-.799,.136,.057,[i*225,640,225,160])
   const knob=k.joint('Selector '+i,[a,-.263,-.799])
   knob.node.userData.control=['airPanel','mode','airHold','airPanel'][i]
   knob.disc(M,steel,0,0,.017,.024,.021,14)
   knob.disc(R,brushed,0,0,.031,.018,.02,12)
   knob.box(R,ink,[0,.009,.032],[.004,.011,.004])
   k.updates.push(({d,steer})=>knob.node.rotation.z=-(i===1?steer:i===0?d.throttle||0:i===2?d.foil?.pitch||0:d.foil?.flaps||0)*1.263)
   for(const s of sides){
     m.box(R,rubber,[a+s*.057,-.261,-.798],[.046,.031,.016],.003)
     m.box(B,i===1?0x56d2b3:brushed,[a+s*.057,-.257,-.789],[.03,.005,.002])
   }
 }
 for(const s of sides){
   const a=x+s*(x+.051)
   for(let j=0;j<3;j++){
     if(s<0&&j<2)continue
     const x0=a+(j-1)*.108
     m.text(['RADIO','GYRO','HOLD'][j],x0,-.2,-.815,.071)
     m.disc(R,rubber,x0,-.247,-.791,.029,.039,12)
     m.disc(M,brushed,x0,-.247,-.783,.018,.028,8)
     for(let i=0;i<6;i++)m.box(B,white,[x0+(i-2.5)*.011,-.287,-.81],[.006,.006,.007])
   }
   const d=x+s*(x+pillar-.123)
   for(let i=0;i<2;i++){
     const a=d-s*i*.095
     m.box(R,ink,[a,-.226,-.802],[.081,.062,.031],.006)
     m.box(R,i?0xf5a026:0xaf2418,[a,-.22,-.785],[.066,.045,.01],.003)
   }
 }
 lcd('Type','light',-.177,-.229,-.774,.167,.078,[930,640,365,160])
 // Tactile guarded controls below the PFD. Emit via the game simulation.
 const actions=[['LIGHTS','light'],['HOLD','airHold'],['BRAKE','airBrake'],['GEAR','airGear'],['FLAP','airDevice']]
 for(let i=0;i<actions.length;i++){
   const [label,op]=actions[i],a=(i-2)*.134
   const b=hybrid?-.783:-.687
   const q=k.joint(label+' control',[a,b,-.868])
   q.node.userData.control=op
   q.box(R,ink,[0,0,0],[.12,.068,.04],.008)
   q.box(R,ash,[0,.001,.025],[.104,.052,.023],.006)
   q.text(label,0,0,.038,.094)
   q.box(B,i===2?0xf4bc66:0x7cc6bd,[0,-.023,.04],[.042,.003,.004])
 }
 // The lever moves between the up/down detents; gear state comes directly
 // from the flight controller, including transition and ground lock.
 const gx=central?x:x-.191
 const gear=k.joint('Gear selector',[gx,-.52,-.804])
 gear.node.userData.control='airGear'
 m.box(R,rubber,[gx,-.51,-.859],[.064,.201,.075],.005)
 m.box(M,brushed,[gx,-.512,-.819],[.011,.171,.012])
 gear.rod(M,rim,[0,0,-.028],[0,0,.051],.009)
 gear.rod(R,rubber,[-.027,0,.053],[.027,0,.053],.026)
 gear.rod(M,ivory,[-.028,0,.053],[.028,0,.053],.019)
 const gearLamp=k.joint('Gear indicators',[gx,-.363,-.828])
 for(const [x1,y1] of [[0,.011],[-.013,-.012],[.013,-.012]])gearLamp.disc(B,green,x1,y1,.015,.009,.008,8)
 k.updates.push(({d})=>{
   const g=d.foil?.gear??d.gearDown??1
   gear.node.position.y=-.47-g*.093;gearLamp.node.visible=g>.961
 })
 return faces
}

function controls(k,p,screens){
 const m=k.body,x=p.pitch,[panel,lower]=p.paint,side=p.control==='side',n=p.engines
 // Centre pedestal tapers down toward the pilot. The thrust levers are
 // separate pieces on one linked bank because the game has a common throttle.
 m.box(R,lower,[x,-.997,-.242],[.497,.515,1.312],.045)
 m.box(R,panel,[x,-.731,-.239],[.468,.041,1.173],.012)
 for(const s of sides){
   m.box(M,shaft,[x+s*.236,-.717,-.241],[.014,.063,1.195],.006)
   const a=x+s*.155
   m.box(R,bezel,[a,-.725,-.679],[.14,.067,.214],.006,[.315,0,0])
   for(let i=0;i<6;i++)for(let j=0;j<4;j++)
     m.box(R,j===3?brushed:ash,[a+(j-1.5)*.029,-.662-i*.008,-.710+i*.024],[.022,.016,.016],0,[.315,0,0])
   for(let i=0;i<7;i++)m.box(M,brushed,[a,-.698,-.523+i*.026],[.032,.018,.011])
   m.box(R,ink,[a,-.692,-.104],[.127,.029,.16],.006)
   m.rod(M,nickel,[a,-.686,-.104],[a,-.654,-.104],.025)
   const fn=k.joint(s<0?'Speed brake':'Flap lever',[x+s*.182,-.657,-.469])
   fn.node.userData.control=s<0?'airBrake':'airDevice'
   fn.rod(M,nickel,[0,0,0],[0,.094,0],.014,.014,8)
   fn.box(R,s<0?steel:ivory,[0,.098,0],[.074,.033,.056],.009)
   k.updates.push(({d})=>fn.node.rotation.x=-.374+.741*(s<0?+(d.foil?.brake||0):d.foil?.flaps??0))
 }
 const thrust=k.joint('Throttle quadrant',[x,-.557,-.544])
 const step=n===4?.046:.077
 const nearest=-step*(n-1)*.5
 for(let i=0;i<n;i++){
   const a=nearest+i*step,w=step*.892
   m.box(R,rubber,[x+a,-.691,-.418],[step*.788,.036,.289],.007)
   m.box(M,brushed,[x+a,-.663,-.418],[.006,.028,.241])
   thrust.rod(M,steel,[a,-.171,0],[a,.117,0],.019,.013,9)
   thrust.box(R,side?white:ash,[a,.097,.026],[w,.032,.037],.004)
   thrust.rod(R,side?ink:ivory,[a-w*.5,.134,0],[a+w*.5,.134,0],.034,.034,16)
   thrust.box(R,steel,[a,.137,.024],[w*.697,.032,.034],.004)
   if(i===0||i===n-1)thrust.box(R,red,[a+Math.sign(a)*w*.516,.134,.012],[.009,.018,.018])
 }
 k.updates.push(({d,power})=>{
   const q=d.foil?.power??power
   thrust.node.rotation.x=.37-q*.943
   thrust.node.position.z=-.538-q*.054
 })
 // The propeller control bank on the Twin Otter sits above the windscreens.
 if(p.control==='column'){
   thrust.node.position.y=.497
   for(const s of sides)m.box(R,lower,[x+s*.139,.487,-.468],[.097,.091,.263])
   k.updates.push(()=>thrust.node.rotation.z=PI)
 }
 if(side){
   for(const s of sides){
     const x1=x+s*(x+.436)
     m.box(R,lower,[x1,-.57,-.501],[.172,.184,.229],.032)
     m.rod(R,ink,[x1,-.49,-.536],[x1,-.418,-.536],.096,.066,18)
     const stick=k.joint('Flight stick',[x1,-.423,-.536])
     stick.rod(R,ink,[0,0,0],[0,.168,.009],.03,.034,12)
     stick.box(R,rubber,[0,.169,.015],[.081,.065,.077],.022)
     stick.disc(P,red,-s*.028,.178,.055,.015,.012)
     stick.disc(R,ash,s*.015,.172,.054,.017,.009,8)
     k.updates.push(({steer,d})=>{
       stick.node.rotation.z=-steer*.321
       stick.node.rotation.x=(d.foil?.stick??d.climb??0)*.366
     })
     if(s<0)grip(k,stick,-1,[0,.105,.007],'stick',.033)
   }
   grip(k,thrust,1,[nearest,.133,.001],'throttle',.046)
 }else{
   const horn=p.control==='horn'
   for(const s of sides){
     const xx=x+s*x,w=horn?.187:.205
     const yoke=k.joint('Flight stick',[xx,-.497,-.601])
     // Keep a small gap between the moving yoke centre and the column.
     m.rod(R,lower,[xx,-1.06,-.647],[xx,-.489,-.665],.051,.032)
     m.rod(R,ink,[xx,-.499,-.671],[xx,-.499,-.583],.065)
     yoke.disc(R,rubber,0,0,.039,.066,.078,16)
     yoke.box(R,steel,[0,0,.043],[.074,.081,.01],.004)
     for(const j of sides){
       const z=horn?.028:.019,t=horn?.122:.067
       yoke.path(R,ink,[[0,0,0],[w*j*.39,-t*.544,0],[w*j*.895,-t*.407,0],[w*j,.004,z],[w*j,.107,z]],.022,20,9)
       yoke.rod(R,rubber,[j*w,-.006,z],[j*w,.106,z],.029)
       yoke.box(R,rubber,[w*j,.119,z],[.065,.043,.059],.008)
       yoke.box(P,j<0?red:brushed,[w*j,.121,z+.031],[.023,.016,.008],.003)
     }
     for(let i=0;i<4;i++)yoke.box(R,brushed,[0,.024-.016*i,.049],[.043,.004,.003])
     k.updates.push(({d,steer})=>{
       yoke.node.rotation.z=-steer*.59
       yoke.node.position.z=-.601+.074*(d.foil?.stick??d.climb??0)
     })
     if(s<0)for(const j of sides)grip(k,yoke,j,[j*w,.053,horn?.028:.019],'yoke')
   }
 }
}
export function civilCab(code,materials){
 const p=civilProfile(code)
 const k=hardware('airliner',{accent:p.paint[0],trim:p.paint[2]},materials)
 const screen=civilDisplay(k.materials)
 shell(k,p);overhead(k,p)
 const faces=displays(k,p,screen)
 controls(k,p,screen)
 const kit=k.finishKit(),base=kit.update
 kit.group.name='Flight deck · '+p.family
 kit.group.userData={station:'flightdeck',section:['civil',p.pitch,p.pillar,p.roof,p.post],family:p.family,control:p.control,engines:p.engines,layout:p.layout}
 for(const f of faces)f.name=f.userData.face
 kit.civil=true
 kit.faces=faces
 kit.update=(d={},s={},pitch=0,roll=0,yaw=0)=>{
   base(d)
   const data=screen.update(d,s,p,pitch,roll,yaw)
   if(data)kit.group.userData.telemetry=data
   screen.material.color.setScalar(s.light===false?.357:1.14)
   kit.group.userData.code=d.aircraft?.code??p.code
 }
 return kit
}
