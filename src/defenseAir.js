import {workshop, cockpit, beacon, code, skinSeams, exhaust, thrust, propeller, wheels, intake, radarSeam, insignia, j35, f35} from './airFleet.js'

// Game-scale silhouettes in the local aircraft frame (+X nose, Y up).
// Each planform is drawn separately. Section rows go from tail to nose.
// Wing and tail rows specify span, trailing and leading edge, lift and thickness.
const sides=[-1,1],{PI,sin,cos,abs,max,min}=Math,TAU=2*PI
const paint=0,metal=1,rubber=2,glass=3,lamps=4
const steel=0x828b94,dark=0x30373e,black=0x13191d,rim=0xc5ced2,white=0xe4e3de
// Additional visual profiles. Values are scaled to the game pilot and
// hangar, not manufacturing dimensions. See WATA6-机场与军备.md.
const outlines={
 eagle:{
   skin:[0x909eae,0x657487,0xb6bec5,0x576470],seat:[3.53,.57,0,.749],
   body:[[-5.79,.01,.29,.23],[-3.2,.03,.51,.93],[-.44,.069,.66,.94],[1.78,.069,.601,.608],[3.43,.038,.571,.52],[4.96,-.02,.47,.434],[5.67,-.074,.369,.349],[7.06,-.149,.012,.011]],
   wing:[[.46,-3.64,2.24,.121,.131],[1.16,-3.637,1.77,.121,.116],[3.84,-3.455,-.958,.1,.081],[4.67,-2.966,-1.876,.074,.032]],
   aft:[[.74,-6.648,-3.51,-.039,.086],[1.77,-6.61,-3.665,-.07,.077],[3.074,-6.51,-5.574,-.105,.032]],
   vert:[[.12,-6.031,-2.4,1.344,.093],[.692,-6.072,-3.32,1.344,.086],[2.88,-6.451,-5.036,1.344,.048]],
   tunnel:[-5.91,.596,.488,2.06,.928,-.089,.891],sign:'15'
 },
 hornet:{
   skin:[0x889199,0x647185,0xc2cad0,0x98928a],seat:[3.09,.522,0,.675],
   body:[[-5.966,.011,.151,.193],[-3.38,.009,.419,.995],[-1,.035,.532,1.013],[.86,.015,.565,.717],[2.733,.014,.573,.531],[4.53,-.035,.469,.451],[5.39,-.081,.315,.315],[6.616,-.135,.004,.004]],
   wing:[[.432,-3.52,3.83,.144,.14],[1.087,-3.272,2.428,.092,.093],[1.494,-3.256,.636,.076,.088],[3.42,-3.162,-.373,.009,.071],[4.683,-3.063,-1.308,-.081,.033]],
   aft:[[.64,-6.405,-3.516,-.098,.093],[1.577,-6.372,-3.766,-.122,.071],[3.099,-5.948,-5.03,-.211,.031]],
   vert:[[.12,-5.571,-2.175,.904,.113],[.61,-5.67,-3.05,1.074,.091],[2.296,-5.874,-4.809,1.717,.033]],
   tunnel:[-5.996,.552,.428,.689,1.04,-.248,.83],sign:'18',tip:true
 },
 mirage:{
   skin:[0x98a8bc,0x677e96,0xc0cbd4,0x353a43],seat:[2.035,.531,0,.65],
   body:[[-5.077,0,.493,.49],[-3.52,.082,.673,.673],[-.715,.103,.735,.707],[1.632,.047,.58,.517],[3.043,.042,.449,.39],[4.344,-.058,.29,.246],[5.271,-.138,.008,.008]],
   wing:[[.211,-4.14,2.13,-.132,.133],[.951,-4.14,1.417,-.122,.126],[2.967,-4.14,-2.123,-.096,.084],[3.264,-4.034,-2.761,-.068,.047]],
   vert:[[.359,-4.686,.054,0,.107],[.973,-4.853,-2.052,0,.078],[2.887,-5.161,-4.154,0,.036]],
   tunnel:[-5.142,0,.497,1.83,.62,-.063,.756],sign:'20'
 },
 mig29:{
   skin:[0x869e98,0x596d74,0xb4bdb9,0x535c61],seat:[2.995,.505,0,.677],
   body:[[-5.179,.074,.242,.67],[-2.552,.028,.363,1.106],[-.593,.073,.432,.941],[1.045,.054,.559,.662],[3.137,.02,.497,.483],[4.103,-.044,.412,.417],[5.392,-.109,.254,.231],[6.433,-.181,.009,.009]],
   wing:[[.341,-3.297,3.677,.055,.125],[1.068,-3.275,2.48,.046,.121],[1.39,-3.252,.336,.039,.118],[3.917,-3.092,-1.87,-.092,.037],[4.123,-2.96,-2.14,-.121,.024]],
   aft:[[.922,-5.696,-3.401,.02,.103],[1.516,-5.724,-3.556,-.019,.084],[2.788,-5.52,-4.768,-.227,.033]],
   vert:[[.104,-5.272,-1.863,1.117,.112],[.675,-5.251,-2.993,1.182,.072],[2.443,-5.781,-4.795,1.448,.029]],
   tunnel:[-5.728,.801,.414,1.449,.909,-.352,.84],sign:'29'
 },
 j20:{
   skin:[0x7b8893,0x69757f,0x9ca5a6,0x48545b],seat:[3.66,.53,0,.695],
   body:[[-6.87,.03,.14,.28],[-5,.05,.34,.87],[-2,.02,.51,1.01],[.15,.02,.59,.99],[2.94,.02,.54,.81],[4.1,.02,.47,.69],[5.37,-.06,.37,.51],[6.56,-.14,.21,.31],[7.72,-.2,.005,.008]],
   wing:[[.42,-5.47,3.83,.072,.12],[1.17,-5.65,2.95,.05,.15],[1.65,-5.52,.65,.06,.125],[2.34,-4.76,-.12,.072,.096],[4.778,-3.83,-2.84,.13,.028]],
   fore:[[.68,1.35,3.37,.15,.074],[1.36,1.24,2.93,.159,.062],[2.736,.633,1.556,.362,.024]],
   vert:[[.05,-6.17,-3.03,1.38,.126],[.74,-6.48,-3.95,1.7,.082],[1.96,-6.93,-5.62,2.41,.025]],
   chin:[[-.92,-6.06,-5.21,1.92,.019],[-.15,-5.8,-3.58,1.39,.058]],
   tunnel:[-6.82,.67,.48,3.02,1.22,-.093,.72],sign:'20'
 },
 f22:{
   skin:[0x7a858c,0x566472,0xabb1b2,0x606b74],seat:[3.57,.559,0,.735],
   body:[[-5.16,0,.16,.52],[-3.65,.02,.43,1.06],[-1.24,.02,.61,1.15],[1.09,.059,.62,1.07],[3.16,.1,.5,.79],[4.86,.006,.381,.561],[5.98,-.082,.23,.34],[7.05,-.139,.003,.006]],
   wing:[[.5,-4.58,4.47,.04,.14],[1.17,-4.79,3.13,.06,.15],[1.85,-3.79,2.05,.064,.114],[3.1,-3.14,.754,.052,.076],[5.08,-2.45,-1.38,.035,.034]],
   aft:[[.68,-6.871,-3.117,.084,.132],[1.65,-6.53,-3.263,.071,.093],[3.88,-5.64,-4.82,-.04,.035]],
   vert:[[.15,-5.37,-1.84,1.29,.136],[1.62,-5.96,-3.42,2.12,.082],[2.45,-5.84,-4.36,2.58,.029]],
   tunnel:[-5.83,.728,.51,2.31,1.26,-.116,.876],sign:'22'
 },
 su57:{
   skin:[0xaab8c0,0x566a80,0xd3d9db,0x90999e],seat:[3.81,.543,0,.672],
   body:[[-7.28,.174,.081,.187],[-5.01,.16,.25,.401],[-2.74,.024,.42,1.21],[1.15,.008,.46,1.33],[3.63,.068,.471,.69],[4.96,-.032,.374,.528],[6.29,-.161,.247,.409],[7.43,-.26,.012,.011]],
   wing:[[0,-5.38,4.77,.036,.185],[1.51,-5.49,2.26,.038,.17],[1.96,-3.36,1.93,.03,.17],[4.99,-2.91,-1.59,-.071,.044]],
   aft:[[1.45,-6.65,-3.251,.09,.092],[2.01,-6.66,-3.36,.06,.071],[3.88,-5.64,-4.91,-.22,.022]],
   vert:[[.1,-5.73,-2.93,1.67,.114],[1.45,-6.33,-4.58,2.32,.037],[1.58,-6.26,-4.86,2.39,.03]],
   tunnel:[-6.71,1.136,.51,1.75,1.415,-.327,.857],sign:'57'
 },
 su35:{
   skin:[0x8ca8bb,0x526e89,0xc1d2da,0xd0d4d4],seat:[3.49,.56,0,.685],
   body:[[-7.64,.083,.017,.038],[-6.11,.126,.171,.203],[-4.52,.17,.29,.48],[-1.68,.051,.46,.97],[1.08,.091,.59,1.02],[3.71,.059,.479,.615],[4.837,-.084,.436,.494],[6.03,-.237,.287,.324],[7.3,-.409,.008,.012]],
   wing:[[.23,-4.684,4.88,.02,.127],[.987,-4.493,3.273,.04,.156],[1.72,-3.08,.886,.027,.134],[4.89,-3.28,-2.027,-.145,.036]],
   aft:[[.87,-6.89,-3.17,.01,.084],[2.38,-6.46,-3.73,-.04,.074],[3.25,-6.22,-4.87,-.15,.028]],
   vert:[[.067,-5.62,-1.72,1.344,.152],[.84,-5.662,-2.823,1.372,.112],[2.49,-5.68,-4.72,1.42,.028]],
   chin:[[-1.24,-5.41,-4.75,1.527,.022],[-.105,-4.81,-3.16,1.321,.06]],
   tunnel:[-6.48,.919,.49,.99,1.069,-.43,.824],sign:'35',tip:true
 },
 j10:{
   skin:[0x8898a5,0x6a7b88,0xb1b9bf,0x535d67],seat:[2.486,.565,0,.748],
   body:[[-5.74,0,.513,.511],[-3.831,.036,.691,.721],[-.99,.043,.695,.747],[1.491,.114,.477,.548],[2.849,.052,.437,.55],[4.202,-.04,.39,.415],[5.58,-.182,.232,.24],[6.887,-.283,.006,.008]],
   wing:[[.22,-4.05,1.91,.04,.123],[.894,-4.28,1.39,.052,.119],[3.8,-4.02,-2.828,.051,.034]],
   fore:[[.478,.966,2.863,.225,.078],[1.329,.795,1.968,.226,.063],[2.24,.595,.873,.235,.026]],
   vert:[[.34,-5.588,-1.346,0,.131],[.771,-5.736,-2.247,0,.104],[2.42,-5.964,-4.773,0,.039]],
   chin:[[-1.25,-5.39,-4.877,1.026,.022],[-.29,-5.02,-3.411,.513,.06]],
   tunnel:[-6.202,0,.486,2.206,0,-.562,.729],sign:'10',tip:true
 },
 typhoon:{
   skin:[0x9da4ab,0x808b92,0xb5bdc1,0x797d7d],seat:[2.973,.515,0,.755],
   body:[[-5.66,.084,.217,.381],[-3.58,.114,.539,.827],[-.91,.125,.602,.908],[1.86,.082,.503,.649],[3.443,.006,.49,.566],[4.98,-.17,.351,.384],[6.251,-.253,.011,.015]],
   wing:[[.316,-4.614,1.735,-.016,.155],[1.109,-4.721,1.308,-.032,.113],[4.489,-4.476,-3.179,-.13,.039]],
   fore:[[.442,1.944,3.472,.076,.072],[2.064,1.451,2.029,.027,.026]],
   vert:[[.34,-5.314,.394,0,.161],[.8,-5.598,-2.076,0,.109],[2.641,-5.994,-4.63,0,.042]],
   tunnel:[-6.024,.514,.447,2.012,.48,-.558,.808],sign:'41',tip:true
 },
 rafale:{
   skin:[0x8e959b,0x717c85,0xb7c2c6,0x7f878b],seat:[2.85,.482,0,.715],
   body:[[-5.41,.06,.2,.46],[-4.161,.073,.421,.929],[-1.676,.111,.52,1.027],[1.389,.112,.49,.818],[3.116,.021,.444,.592],[4.305,-.118,.351,.445],[5.92,-.27,.008,.009]],
   wing:[[.413,-4.332,2.97,.071,.131],[1.218,-4.426,1.553,.063,.127],[1.962,-4.278,.488,-.011,.098],[4.219,-4.12,-2.408,-.195,.032]],
   fore:[[.61,1.118,2.888,.279,.081],[2.186,.792,1.411,.195,.027]],
   vert:[[.35,-5.44,-.817,0,.131],[.831,-5.635,-1.965,0,.11],[2.431,-5.82,-4.511,0,.046]],
   tunnel:[-5.72,.551,.419,2.392,.953,-.237,.738],sign:'13',tip:true
 },
 gripen:{
   skin:[0x788491,0x596777,0xa8b4bf,0x525d67],seat:[2.57,.482,0,.722],
   body:[[-5.07,0,.457,.484],[-3.16,.048,.669,.657],[-.72,.047,.65,.768],[1.49,.015,.529,.672],[2.96,.02,.421,.532],[4.16,-.039,.347,.366],[5.8,-.147,.008,.006]],
   wing:[[.262,-3.602,1.558,-.023,.111],[1.198,-3.728,.992,-.043,.102],[3.513,-3.51,-2.307,-.083,.037]],
   fore:[[.578,.842,2.292,.336,.081],[1.831,.499,1.181,.354,.038]],
   vert:[[.39,-5.15,-1.343,0,.137],[.85,-5.244,-1.994,0,.101],[2.457,-5.524,-4.117,0,.036]],
   tunnel:[-5.501,0,.443,1.941,.769,-.199,.667],sign:'39',tip:true
 },
 tejas:{
   skin:[0x7b8995,0x596b7b,0xc1c8ca,0x414850],seat:[2.39,.53,0,.77],
   body:[[-4.85,-.038,.494,.505],[-3.234,-.014,.67,.73],[-1.152,.01,.715,.952],[.535,.045,.67,.839],[2.739,.049,.449,.591],[4.135,-.036,.311,.366],[5.572,-.245,.01,.012]],
   wing:[[.091,-3.909,1.696,.026,.11],[1.51,-4.088,1.243,.01,.12],[1.973,-4.122,.423,.03,.104],[3.593,-3.878,-2.076,.066,.043]],
   vert:[[.371,-4.718,-1.112,0,.132],[.811,-5.027,-1.978,0,.107],[2.439,-5.462,-4.1,0,.051]],
   tunnel:[-5.22,0,.461,1.63,.904,-.179,.746],sign:'33'
 },
 f16:{
   skin:[0x676f7b,0x56636e,0xa7b4bc,0x525962],seat:[2.848,.464,0,.76],
   body:[[-5.202,0,.498,.515],[-3.128,.058,.699,.747],[-.68,.063,.607,.791],[1.42,.101,.47,.649],[3.45,.047,.39,.514],[4.94,-.052,.264,.317],[5.832,-.134,.013,.018]],
   wing:[[.251,-3.502,3.984,.044,.164],[.956,-2.276,1.657,.086,.117],[1.364,-2.303,1.092,.082,.103],[3.913,-2.39,-1.167,.126,.037]],
   aft:[[.58,-6.03,-2.517,.013,.071],[1.117,-5.673,-2.673,-.018,.067],[2.209,-5.143,-3.779,-.254,.039]],
   vert:[[.49,-5.482,-.367,0,.147],[.832,-5.416,-1.936,0,.12],[2.514,-5.808,-4.717,0,.048]],
   chin:[[-.958,-3.691,-3.132,.652,.017],[-.326,-3.024,-1.687,.453,.052]],
   tunnel:[-5.77,0,.467,2.012,0,-.609,.704],sign:'16',tip:true
 },
 f2:{
   skin:[0x285783,0x203751,0x6d92a2,0x343d48],seat:[2.879,.526,0,.761],
   body:[[-5.31,0,.491,.511],[-3.261,.031,.697,.753],[-.56,.087,.622,.826],[1.6,.093,.509,.67],[3.406,.031,.45,.55],[4.833,-.064,.309,.35],[6.04,-.171,.019,.016]],
   wing:[[.272,-3.562,3.946,.046,.16],[.988,-2.55,1.83,.056,.135],[1.596,-2.566,1.197,.07,.091],[4.368,-2.654,-1.169,.11,.044]],
   aft:[[.601,-6.106,-2.792,.01,.084],[1.306,-5.712,-2.994,-.036,.068],[2.391,-5.23,-3.892,-.23,.033]],
   vert:[[.459,-5.631,-.636,0,.164],[.852,-5.529,-2.213,0,.115],[2.693,-5.904,-4.619,0,.044]],
   chin:[[-.968,-3.912,-3.262,.69,.019],[-.352,-3.305,-1.83,.495,.058]],
   tunnel:[-5.98,0,.476,1.998,0,-.64,.731],sign:'02',tip:true
 }
}

// Markings are painted directly on each local wing surface. Keep them
// small and subdued enough to read as paint under strong specular light.
function markings(m,wing,d,k,r,s,id){
 const ctr=wing(d,k)[0]
 const at=(x,z,h)=>{
   const a=d+z*r,y=wing(a,0)[0],span=wing(a,1)[0]-y
   return wing(a,min(.992,max(.01,(ctr+x*r-y)/span)),h)
 }
 const red=0xbd4142,blue=0x264061
 const roundels={
   j10:[red],f2:[white,red],typhoon:[0x506175,0xc6c8c5,0x9f4846],
   rafale:[0xd79854,red,white,blue],tejas:[0xc7823e,white,0x306551],gripen:[0x697682,0x475969],
   mirage:[red,white,blue],spit9:[blue,red],tucano:[0x395a44,0xdea322,blue]
 }
 if(['eagle','hornet','p51','corsair'].includes(id)){
   if(s<0)insignia(m,wing,d,k,r,s,false)
 }else if(id==='j20'||id==='j10'||id==='f22'||id==='f16'||id==='b2'){
    if((id==='f16'||id==='f22'||id==='b2')&&s>0)return
    insignia(m,wing,d,k,r*.79,s,id[0]==='j')
 }else if(id==='su35'||id==='su57'||id==='ka52'||id==='mig29'){
   for(const [radius,h,c] of [[1.08,.014,white],[.94,.019,id==='su57'?0x344960:red]]){
     const a=i=>[cos(i*PI/5)*radius*(i%2?.422:1),sin(i*PI/5)*radius*(i%2?.422:1)]
     for(let i=0;i<10;i++){
       const [x,z]=a(i),[X,Z]=a(i+1)
       m.grid(3,3,(u,v)=>at(u*((1-v)*x+v*X),u*((1-v)*z+v*Z),h),c)
     }
   }
 }else if(roundels[id]){
   const list=roundels[id]
   list.forEach((c,i)=>{
     const dr=1-i*(id==='f2'?.068:id==='rafale'?.212:.281)
     m.grid(4,30,(u,v)=>at(u*dr*cos(TAU*v),u*dr*sin(TAU*v),.012+.004*i),c)
   })
 }
}
function fabric(id,[a,b,c]){
 if(id==='su57'||id==='j20'){
   return (x,y,z)=>{
     const X=Math.round(x*3),Z=Math.round(abs(z)*3),v=sin(X*.677+Z*.414)+cos(X*.477-Z*.941)
     return y<-.12||v<-.95?id==='su57'?c:a:v>.24||abs(z)<.7?b:a
   }
 }
 if(['su35','f2','ka52','tucano'].includes(id)){
   return (x,y,z)=>{
     const v=sin(.872*x+z*1.54)+cos(3.16*z-.83*x)-.387*sin(4.8*x+1.41*z)
     return y<-.337?c:v>.213?b:a
   }
 }
 if(['eagle','mig29','mirage','spit9'].includes(id))return (x,y,z)=>y<-.235?c:sin(1.54*x+.92*z)+cos(x-.12*z)+sin(z*3.47-x*1.8)>.61?b:a
 if(id==='f22')return (x,y,z)=>y<-.16?c:sin(x*2.133+z*.446)+cos(z*3.622-x*.311)>.64?b:a
 return a
}
// Mounts follow the underside sample, even when a wing has anhedral.
// The stores are cosmetic silhouettes. Combat is managed by trainingRange.
function displayPod(m,p,s,tank=false,k=1){
 const [x,y,z]=p
 const at=(i,j,w=0)=>[x+i*k,y+j*k,z+s*w*k]
 m.box(at(-.11,-.101),[.95*k,.27*k,.067*k],steel)
 const h=tank?-.378:-.29
 if(tank){
   m.hull([[-1.72,.018],[-1.186,.154],[-.39,.212],[.53,.202],[1.123,.146],[1.549,.011]].map(([a,r])=>[x+a*k,y+h*k,r*k,r*k]),0x959da5,z,paint,20)
   for(const k of [-1,1])m.rod(at(-1.41,h),at(-1.74,h+.124,k*.31),.029,dark)
 }else{
   m.rod(at(-.981,h),at(.84,h),.072*k,0xb5bfc1,paint,.074*k,14)
   m.rod(at(.837,h),at(1.139,h),.074*k,0x59656c,metal,.012*k)
   m.rod(at(.528,h),at(.577,h),.076*k,0xcba83a,paint)
   m.rod(at(-.66,h),at(-.608,h),.076*k,0x8c5140,paint)
   for(const dir of sides){
     m.grid(1,1,(u,v)=>at(-.963+.354*u-.08*v,h,.234*dir*v),steel)
     m.grid(1,1,(u,v)=>at(-.963+.354*u-.08*v,h+.234*dir*v),steel)
   }
 }
}
// A hinged aerodynamic surface turns about a root chord station rather
// than the aircraft origin. Positive climb and differential roll mix here.
function stabilizer(w,rows,s,color,fore=false){
 const x=rows[0][1]*.4+rows[0][2]*.6,y=rows[0][3]
 const part=w.joint(fore?'Canard':'Stabilator',[x,y,0])
 const wing=part.wing(rows.map(([z,b,a,h,r])=>[z,b-x,a-x,h-y,r]),s,color)
 wing.seam(rows[0][0]+.112,rows.at(-1)[0]-.059,.226)
 w.updates.push(({climb,steer,brake})=>{
   part.node.rotation.z=(fore?.223:-.261)*climb+s*.127*steer+(fore?-.098:.147)*brake
 })
}
function vertical(m,rows,s,c,trim,label,dual=false){
 const f=m.wing(rows.map(([y,b,a,z,r])=>[y,b,a,z*s,r]),1,c,true)
 const h=rows.at(-1)[0],low=rows[0][0]
 f.seam(low+.258,h-.11,.189)
 f.band(h-.113,h-.041,trim)
 if(label){
   const mid=low+(h-low)*.61
   const v=f(mid,1)[0]-f(mid,0)[0]
   code(m,label,(x,y)=>f(mid+y,.47+x*s/v,.012,s),min(.283,.18*v,.151*(h-low)),trim)
   if(!dual)code(m,label,(x,y)=>f(mid+y,.47-x*s/v,.012,-s),min(.283,.18*v,.151*(h-low)),trim)
 }
}
function flatOutlets(w,m,x,y,z,r,color){
 m.rod([x+.23,y,z],[x+1,y,z],r*.723,dark,rubber,r*1.06,20)
 for(const j of sides){
   for(let k=0;k<9;k++){
     const p=(u,v)=>[x+.12*abs(v)+u*.745,y+j*r*(.38+.386*u),z+r*v]
     m.grid(2,2,(u,v)=>p(u,(k+.938*v)/4.5-1),k%2?steel:0x666f72,metal)
   }
   m.grid(2,4,(u,v)=>[x+.203+u*.65,y+r*(v-.5)*1.29,z+j*r*(.92+.058*u)],color)
 }
 m.box([x+.186,y,z],[.077,r*.842,r*1.911],black,rubber)
 const g=w.joint('Rectangular exhaust',[x,y,z])
 thrust(w,0,0,0,r*.847,0x70a2fb,3.4,0,g.node)
 g.node.scale.set(1,.462,1.18)
}
function engines(w,m,d,id,c){
 const [x,off,r,inlet,offset,h,size]=d.tunnel
 const [base,shadow,trim]=d.skin
 const low=id==='f2'||id==='f16'||id==='j10'||id==='typhoon'
 for(const s of off?sides:[1]){
   if(off){
     const center=id==='su35'||id==='su57'?-.198:-.042
     const pod=m.hull([[x+.234,center,r*.929,r*.932],[x+1.08,center,r*1.197,r*1.176],[x+2.74,center*.85,r*1.28,r*1.246],[-.85,h*.734,r*1.321,r*1.354],[inlet-.691,h*.676,r*1.053,r*1.181],[inlet-.152,h,r*.561,r*.64]],c,off*s,paint,28)
     pod.band(x+.29,x+.945,0x57626b,0,TAU,.011,metal)
     if(id==='f22')flatOutlets(w,m,x,center,off*s,r,shadow)
     else{
       exhaust(m,x,center,off*s,r)
       thrust(w,x-.037,center,s*off,r,0x7daaff,3.88)
     }
   }else{
     exhaust(m,x,0,0,r)
     thrust(w,x-.036,0,0,r,0x79aaff,3.745)
   }
 }
 if(low){
   const f16=id==='f16'||id==='f2'
   const rad=f16?.635:id==='j10'?.723:.964
   const p=(a,v)=>{
     const exponent=f16?1:id==='typhoon'?.345:.61
     const signed=t=>Math.sign(t)*abs(t)**exponent
     const z=signed(sin(a)),t=signed(cos(a))
     return [inlet+v*.026+.144*t,h+(t>0?(f16?.09:.258):.418)*t,rad*z]
   }
   m.grid(40,9,(u,v)=>{
     const [x,y,z]=p(TAU*u,1)
     return [x-v*3.631,y+v*.415,z*(1-v*.187)]
   },base)
   m.grid(40,5,(u,v)=>{
     const [x,y,z]=p(TAU*u,0)
     return [x-.172*v,y+(h-y)*v,z*(1-v)]
   },black,rubber)
   m.tube(Array.from({length:45},(_,i)=>p(TAU*i/44,1)),.026,trim,paint,44)
   if(id==='typhoon')m.box([inlet-.05,h-.061,0],[.285,.616,.055],steel)
   if(f16||id==='j10')m.oval([inlet-.126,h+.19,0],[.435,.125,.493],base)
 }else for(const s of sides){
   if(['rafale','tejas','mirage'].includes(id)){
     const z=offset*s
     m.hull([[-2.5,.041,.158,.146],[-.4,-.04,.505,.477],[inlet-.64,h,.442,.441],[inlet-.08,h,.389,.333]],c,z,paint,24)
     m.oval([inlet-.09,h,z],[.116,.412,.347],trim,paint)
     m.oval([inlet-.026,h,z],[.091,.382,.32],black,rubber)
     m.oval([inlet+.03,h,-.19*s+z],[.123,.433,.19],base)
   }else{
     const depth=id==='su35'||id==='su57'?.98:1.18
     m.hull([[inlet-depth*2.57,h+.027,.325,.24],[inlet-depth,h,.488,.454],[inlet-.33,h,.411,.341],[inlet-.119,h,.157,.221]],c,s*offset,paint,24)
     intake(m,s,inlet,h,offset,size,base)
   }
 }
}
function fighter(w,id){
 const d=outlines[id],m=w.joint(id+' / monocoque'),[main,shade,trim,nose]=d.skin,seat=d.seat.slice()
 const c=fabric(id,d.skin),fus=m.hull(d.body,c,0,paint,52)
 const last=d.body.at(-1)[0],split=d.body.at(-3)[0]+.195,tail=d.body[0][0]
 fus.band(split,last-.01,nose)
 fus.band(split-.041,split-.006,trim)
 fus.band(tail+.46,split-.071,trim,2.224,4.059,.013)
 skinSeams(m,fus,[tail+1.34,-1.26,.456,seat[0]-.611,split-.108],10)
 const x=seat[0]
 m.oval([x-2.266,.514,0],[1.905,.197,.391],c,paint,28)
 bubble(m,seat,main,id)
 engines(w,m,d,id,c)
 const pair=d.vert.at(-1)[3]!==0
 const clean=['j20','su57','f22'].includes(id)
 const edge=d.wing.at(-1)[0],root=d.wing[0][0]+.05
 for(const s of sides){
   const wing=m.wing(d.wing,s,c)
   wing.band(root,edge-.019,shade,.008,.072)
   wing.band(root,edge-.034,trim,.943,.999)
   wing.seam(edge*.366,edge*.963,.208)
   wing.seam(edge*.61,edge*.914,.786)
   // Separate the flaperon, aileron and fixed wingtip with engraved
   // chordwise joints. Each joint follows the changing airfoil thickness.
   for(const span of [.424,.632,.921]){
     const p=Array.from({length:15},(_,i)=>wing(edge*span,.026+i*.015,.003))
     m.tube(p,.006,shade,paint,16)
     for(const u of [.09,.165])m.oval(wing(edge*span-.021,u,.009),[.009,.01,.011],steel,metal,8)
   }
   const p=wing(edge*.344,.528,.012)
   m.ring(p,.074,.009,shade,paint,'y',16)
   if(clean){
     radarSeam(m,wing,edge*.289,edge*.9,.726,trim,6)
     radarSeam(m,wing,edge*.372,edge*.915,.235,trim,5)
     for(const x of [.48,.681,.859]){
       const d1=edge*x,d2=d1+.043
       wing.band(d1,d2,shade,.115,.926)
     }
   }else{
     displayPod(m,wing(edge*.483,.473,0,-1),s,true,id==='su35'?1.1:.818)
     displayPod(m,wing(edge*.766,.533,0,-1),s,false,.814)
   }
   markings(m,wing,edge*.69,.55,.275,s,id)
   const [xt,yt,zt]=wing(edge,.416)
   if(d.tip){
     m.rod([xt-.64,yt,zt],[xt+.607,yt,zt],.082,shade,paint,.062,16)
     m.rod([xt+.593,yt,zt],[xt+.772,yt,zt],.063,trim,paint,.014)
   }
   beacon(m,[xt+.188,yt+.016,zt],s,.044)
   if(d.aft)stabilizer(w,d.aft,s,main)
   if(d.fore)stabilizer(w,d.fore,s,main,true)
   if(d.chin)vertical(m,d.chin,s,shade,trim)
   if(pair||s===1)vertical(m,d.vert,s,c,id==='f2'?rim:dark,d.sign,pair)
   if(clean){
     const f=m.wing([[0,-3.416,last-.46,-.008,.077],[.74,-3.51,x+.318,-.01,.103],[1.21,-3.174,x-1.095,-.023,.048]],s,main)
     f.band(.146,.774,trim,.941,.973)
   }
   const z=s*.57
   if(id==='su35'||id==='su57')m.oval([seat[0]+.953,.371,z*.524],[.212,.148,.147],0x32414e,metal)
   for(let i=0;i<6;i++)m.rod(fus(-2.39+i*.126,s*.534,.012),fus(-2.363+i*.126,s*.754,.012),.013,shade)
 }
 if(id==='j20'||id==='f22'){
   const px=id==='j20'?4.96:4.693
   m.oval([px,-.354,0],[.389,.115,.219],shade)
   m.oval([px+.067,-.424,0],[.215,.081,.166],0x2e3a43,metal)
 }
 if(id==='rafale'||id==='tejas'){
   m.tube([[x+.39,.006,.481],[x+.831,.102,.831],[x+1.507,.156,.856],[x+1.787,.28,.871]],.048,shade,metal)
   m.rod([x+1.757,.261,.872],[x+1.913,.37,.88],.083,steel)
 }
 if(!clean&&id!=='rafale')m.rod([last-.11,d.body.at(-1)[1],0],[last+.335,d.body.at(-1)[1]-.029,0],.023,steel,metal,.007)
 return w.finish(seat,[last-min(d.tunnel[0],d.aft?.[0][1]??0,tail),d.vert.at(-1)[0]+1.73,edge*2],[0,.201,0])
}

// Independent gear pivot and tire contact for nonstandard landing layouts.
function gear(w,h,points,fixed=false){
 for(const [x,y,d,r,pair=false,axles=1] of points)for(const s of d?sides:[0]){
   const leg=w.joint('Wheel fairing',[x,y,s*d]),length=h+y-r
   const z=s*(d>.9?.134:.267)
   leg.rod([0,0,0],[0,-length,z],.052,steel)
   leg.rod([0,0,0],[0,-length*.57,z*.57],.073,dark)
   leg.rod([-.295,0,0],[0,-length*.69,z*.69],.034,rim)
   leg.rod([0,-length,z-.088],[0,-length,z+.088],.064,dark)
   if(axles>1)leg.rod([-r,-length,z],[r,-length,z],.086,dark)
   for(let i=0;i<axles;i++)wheels(w,leg.node,[(i-(axles-1)*.5)*r*2.11,-length,z],r,steel,pair)
   if(!fixed){
     leg.box([0,-length*.333,z*.37+s*.132],[2.242*r,.591*length,.036],steel)
     w.updates.push(({gearDown,steer})=>{
       leg.node.visible=gearDown>.014
       leg.node.rotation.z=-(1-gearDown)*PI*.52
       leg.node.position.y=y+(1-gearDown)*.27
       leg.node.rotation.y=s?0:-steer*.232
     })
   }
 }
 const id=w.group.name
 w.group.name='custom-undercarriage'
 return (seat,size,center)=>{
   const kit=w.finish(seat,size,center)
   w.group.name=id
   return {...kit,groundHeight:h}
 }
}
function spirit(w){
 const m=w.joint('Continuous flying wing'),main=0x3e454d,edge=0x59616b,shadow=0x303844
 // Swept straight leading edges. The alternating W-shaped trailing edge
 // runs all the way between the tips; no fin, stabilizer or external stores.
 const stations=[
   [0,-2.836,4.21,.029,.474],[.71,-2.258,3.61,.016,.45],
   [1.841,-1.303,2.657,.006,.335],[3.532,-2.706,1.246,.003,.221],
   [5.201,-1.329,-.166,.042,.115],[8.316,-4.032,-2.817,.126,.038],
   [8.448,-3.934,-2.93,.146,.029]
 ]
 const seat=[2.491,.423,0,.537]
 for(const s of sides){
   const wing=m.wing(stations,s,main)
   for(let j=0;j<stations.length-1;j++){
     const a=stations[j][0]+.012,b=stations[j+1][0]-.01
     if(b-a<.2)continue
     wing.band(a,b,edge,.939,.991)
     wing.band(a,b,shadow,.028,.056)
     wing.seam(a,b,.193)
     radarSeam(m,wing,a,b,.777,shadow,5)
     if(j>=2){
       wing.band(a,a+.027,edge,.062,.916)
       wing.band(b-.027,b,shadow,.062,.916)
     }
   }
   markings(m,wing,4.42,.539,.228,s,'b2')
   beacon(m,wing(8.402,.36),s,.035)
   // Paired dorsal nacelles vanish into the broad wing before the tail.
   const z=1.168*s
   m.hull([[-1.758,.182,.026,.029],[-1.022,.229,.152,.499],[.352,.298,.315,.564],[1.507,.364,.372,.495],[1.928,.432,.071,.387]],main,z,paint,30)
   for(const dir of sides){
     const p=(v,l)=>[1.701+.193*v,.434+.238*v,s*(1.168+dir*l*.425)]
     m.grid(5,6,p,black,rubber)
     m.rod(p(0,1),p(1,.89),.021,edge)
     m.rod(p(1,0),p(1,1),.021,edge)
     m.rod(p(0,0),p(1,0),.016,edge)
     m.grid(2,4,(u,v)=>[-1.754+.895*u,.236+.154*u,s*(1.168+dir*.431*v)],dark,metal)
   }
 }
 const skin=m.hull([[-2.722,.087,.012,.031],[-.61,.134,.402,.462],[1.84,.156,.446,.636],[2.749,.106,.465,.621],[3.77,.03,.163,.27],[4.253,.011,.006,.012]],main,0,paint,38)
 skin.band(3.768,4.213,shadow)
 cockpit(m,seat,shadow)
 m.oval([1.997,.587,0],[.969,.312,.414],main,paint,24)
 for(const s of sides){
   m.rod([2.692,.861,0],[3.177,.514,s*.137],.021,main,paint)
   m.rod([2.417,.827,.26*s],[2.691,.607,.481*s],.029,main,paint)
 }
 const finish=gear(w,1.192,[[2.223,-.258,0,.16,true],[-.54,-.126,1.738,.194,true,2]])
 const kit=finish(seat,[8.285,2.09,20.466],[0,.004,0])
 m.node.scale.z=1.211
 return kit
}
function tucano(w){
 const m=w.joint('A-29 / tandem trainer'),base=0x57635a,light=0xa5aaa2,low=0x344237
 const c=fabric('tucano',[base,low,light])
 const skin=m.hull([[-4.342,.239,.104,.062],[-3.728,.191,.227,.162],[-1.986,.126,.423,.351],[-.73,.054,.608,.482],[.653,0,.643,.49],[1.997,-.008,.541,.419],[3.262,.008,.454,.36],[3.734,.035,.384,.29]],c)
 skin.band(3.474,3.751,low)
 skin.band(-4,3.433,light,2.28,4.001,.013)
 skinSeams(m,skin,[-2.538,-.327,1.937,2.957])
 const seat=[.852,.568,0,.773]
 // Two seats and a single long, elevated greenhouse.
 bubble(m,seat,low,'tucano')
 m.oval([3.192,-.351,0],[.441,.168,.273],low)
 m.oval([3.469,-.42,0],[.149,.106,.191],black)
 const fin=[[.188,-4.522,-2.073,0,.102],[.655,-4.58,-3.184,0,.083],[1.852,-4.74,-4.063,0,.028]]
 vertical(m,fin,1,c,light,'29')
 for(const s of sides){
   const wing=m.wing([[0,-1.054,1.339,-.302,.143],[1.075,-.971,1.242,-.313,.131],[3.839,-.442,.863,.008,.067],[4.311,-.246,.756,.082,.045],[4.42,-.13,.614,.091,.019]],s,c)
   wing.seam(.663,4.243,.233)
   wing.band(3.922,4.05,low)
   beacon(m,wing(4.381,.613),s,.037)
   markings(m,wing,3.26,.548,.264,s,'tucano')
   displayPod(m,wing(1.849,.54,0,-1),s,true,.644)
   displayPod(m,wing(2.714,.54,0,-1),s,false,.62)
   stabilizer(w,[[.103,-4.454,-3.013,.374,.077],[1.519,-4.344,-3.597,.449,.043],[1.661,-4.264,-3.696,.457,.02]],s,base)
   m.rod([2.98,-.07,.327*s],[2.565,-.124,.591*s],.104,steel,metal,.122)
   m.rod([2.58,-.124,.588*s],[2.541,-.125,.611*s],.116,black)
 }
 propeller(w,[3.788,.056,0],1.103,5)
 m.hull([[3.587,.052,.304,.302],[3.848,.053,.278,.279],[4.092,.054,.199,.202],[4.269,.054,.004,.004]],0x242b2c)
 const finish=gear(w,1.486,[[2.478,-.361,0,.197],[-.333,-.314,1.228,.254]])
 return finish(seat,[9,3.34,8.84],[0,.13,0])
}
// Greenhouses are faceted longitudinal sections. Transparent panes
// interpolate exactly between the same rails that carry the metal frames.
function canopy(m,sections,col,scale=1){
 const at=([x,bottom,w,xt,top,wt],s,h)=>[x+(xt-x)*h,bottom+(top-bottom)*h,s*(w+(wt-w)*h)]
 const line=(a,b,u)=>a.map((x,i)=>x*(1-u)+b[i]*u)
 const first=sections[0],last=sections.at(-1)
 for(const s of sides){
   for(const section of sections)m.rod(at(section,s,0),at(section,s,1),.027*scale,col,paint)
   for(let i=1;i<sections.length;i++){
     const a=sections[i-1],b=sections[i]
     const p=(u,v)=>line(at(a,s,v),at(b,s,v),u)
     m.grid(6,5,p,0x5a7582,glass)
     m.grid(4,4,(u,v)=>line([p(u,1)[0],p(u,1)[1]+.045,0],p(u,1),v),col)
     m.rod(p(0,0),p(1,0),.044*scale,col,paint)
     m.rod(p(0,1),p(1,1),.051*scale,col,paint)
   }
 }
 for(const a of [first,last]){
   m.grid(6,6,(u,v)=>line(at(a,1,v),at(a,-1,v),u),a===first?col:0x5b7a86,a===first?paint:glass)
   m.rod(at(a,1,1),at(a,-1,1),.039*scale,col,paint)
   m.rod(at(a,1,0),at(a,-1,0),.026*scale,col,paint)
   if(a===last&&a[2]>.626)m.rod(at(a,0,0),at(a,0,1),.029,col)
 }
}
function seatWell(m,seat,ink=black){
 const [x,y,z,k]=seat
 m.box([x,y-.042,z],[1.314*k,.189*k,1.16*k],ink,rubber)
 m.box([x-.681*k,y+.507*k,z],[.271*k,1.187*k,1.136*k],ink,rubber,.11)
 m.oval([x-.771*k,y+1.128*k,z],[.166*k,.331*k,.404*k],dark,rubber)
 for(const side of sides){
   m.box([x-.57*k,y+.614*k,z+side*.33*k],[.049*k,.936*k,.101*k],0x595944,rubber,.117)
   m.rod([x-.796*k,y+1.171*k,z+side*.404*k],[x-.573*k,y+1.3*k,z+side*.391*k],.023*k,0xb89144)
   m.box([x+.073*k,y+.093*k,z+side*.635*k],[1.371*k,.311*k,.19*k],dark,paint)
   for(let i=0;i<5;i++)m.box([x+(.117*i-.183)*k,y+.26*k,z+side*.644*k],[.062*k,.047*k,.086*k],steel)
 }
 m.oval([x+.974*k,y+.56*k,z],[.403*k,.174*k,.684*k],black,rubber)
 m.box([x+.858*k,y+.807*k,z],[.034*k,.34*k,.462*k],0x669e87,glass,.28)
 m.box([x+1.049*k,y+.315*k,z],[.462*k,.479*k,1.317*k],ink,paint)
 for(let j=-1;j<=1;j++){
   m.box([x+.791*k,y+.348*k,z+j*.416*k],[.095*k,.332*k,.379*k],steel,metal)
   m.box([x+.74*k,y+.327*k,z+j*.416*k],[.032*k,.243*k,.272*k],j?0x366863:0x239779,lamps)
 }
}
const gunships={
 apache:{
   colors:[0x515344,0x383b30,0x797e69],rotor:[.095,1.721,5.409,4],tail:[-5.913,1.216,.238],
   section:[[-6.19,.294,.131,.112],[-4.792,.242,.18,.172],[-2.996,.171,.269,.24],[-1.381,.079,.562,.44],[.197,.006,.687,.478],[1.275,-.076,.509,.531],[2.33,-.242,.438,.491],[3.569,-.319,.321,.404],[4.204,-.237,.206,.267],[4.331,-.235,.056,.088]],
   fin:[[.052,-6.231,-5.091,0,.13],[.361,-6.298,-5.074,0,.118],[1.39,-6.297,-5.796,0,.06]],
   greenhouse:[[.483,.381,.474,.572,1.211,.307],[1.73,.259,.49,1.582,1.174,.364],[2.379,.063,.469,2.016,.81,.343],[3.306,.011,.419,2.949,.747,.284],[3.681,-.045,.337,3.263,.578,.24]],
   stub:[[.271,-.833,.875,-.057,.119],[2.028,-.748,.529,-.178,.058],[2.187,-.688,.443,-.18,.038]],
   seat:[1.229,.238,0,.481],out:[-1.571,.463,.667],gear:[[1.066,-.187,.722,.274],[-5.667,.263,0,.143]]
 },
 z10:{
   colors:[0x414849,0x273238,0x555b5e],rotor:[-.188,1.492,5.24,5],tail:[-5.966,1.355,-.186],
   section:[[-6.452,.304,.068,.075],[-5.08,.27,.147,.113],[-2.12,.219,.284,.242],[-1.081,.078,.641,.371],[.636,-.037,.651,.481],[1.462,-.184,.444,.421],[2.671,-.266,.402,.394],[3.563,-.267,.237,.33],[4.199,-.258,.067,.124]],
   fin:[[-.131,-6.669,-5.471,0,.072],[.319,-6.493,-5.115,0,.116],[1.542,-6.432,-5.897,0,.048]],
   greenhouse:[[.513,.366,.382,.606,1.088,.212],[1.518,.301,.421,1.236,.977,.312],[2.218,.139,.409,1.862,.68,.272],[3.137,.014,.36,2.724,.57,.244],[3.536,-.02,.267,3.041,.452,.187]],
   stub:[[.184,-.647,.705,-.044,.127],[1.84,-.712,.299,-.201,.052],[2.137,-.699,.138,-.25,.031]],
   seat:[1.119,.201,0,.447],out:[-1.376,.433,.529],gear:[[1.203,-.311,.654,.231],[-5.859,.211,0,.127]]
 },
 ka52:{
   colors:[0x586458,0x343c36,0x798271],rotor:[-.081,1.768,5.191,3],
   section:[[-5.98,.352,.139,.107],[-4.719,.309,.236,.198],[-2.304,.24,.39,.334],[-.748,.138,.675,.598],[.417,.069,.791,.777],[1.588,-.059,.674,.793],[2.681,-.241,.543,.664],[3.338,-.262,.367,.489],[3.746,-.273,.19,.371],[3.873,-.25,.029,.086]],
   fin:[[-.059,-6.223,-5.347,0,.108],[.828,-6.147,-4.709,0,.144],[1.335,-6.356,-5.382,0,.059]],
   greenhouse:[[.762,.391,.72,.849,1.07,.544],[1.814,.298,.782,1.614,.96,.574],[2.506,.13,.661,2.191,.706,.509],[2.956,.065,.523,2.357,.557,.386]],
   stub:[[.304,-1.084,.864,-.048,.117],[1.999,-1.14,.307,-.16,.086],[2.646,-1.094,.079,-.229,.051]],
   seat:[1.715,.263,-.299,.451],out:[-1.659,.639,.61],gear:[[2.364,-.486,0,.171,true],[-.811,-.433,.808,.246]]
 }
}
function gunship(w,id){
 const d=gunships[id],m=w.joint(id+' / hull'),[main,shade,light]=d.colors
 const coax=id==='ka52',longbow=id==='apache',color=fabric(id,d.colors),[x,y,r,n]=d.rotor
 const fus=m.hull(d.section,color,0,paint,36)
 skinSeams(m,fus,[-4.417,-3.004,-1.972,-1.083,.323,3.036],9)
 const [cx,cy,cz,k]=d.seat,second=coax?[cx,cy,-cz,k]:[cx+1.321,cy-.394,0,k*.91]
 m.well(cx,cy-.042,1,.802,coax?.704:.433)
 if(!coax)m.well(second[0],second[1]-.05,1,.789,.451)
 seatWell(m,d.seat)
 seatWell(m,second)
 canopy(m,d.greenhouse,shade)
 vertical(m,d.fin,1,color,light,coax?'52':longbow?'64':'10')
 m.oval([-.156,.63,0],[1.282,.511,.446],color)
 m.rod([x,.854,0],[x,y+.039,0],.109,steel)
 for(const p of [y-.498,y-.33,y-.163]){
   m.rod([x,p-.041,0],[x,p+.054,0],.195,dark,metal,.205)
 }
 function hub(height,sign){
   propeller(w,[x,height,0],r,n,'y',false,w.group,sign)
   m.oval([x,height,0],[.297,.134,.298],steel)
   for(let j=0;j<n;j++){
     const a=j*TAU/n
     m.rod([x+.086*cos(a),height-.374,.086*sin(a)],[x+.287*cos(a),height,.287*sin(a)],.024,rim)
   }
 }
 hub(y,1)
 if(coax){
   m.rod([x,y,0],[x,y+.723,0],.081,dark)
   hub(y+.673,-1)
   m.oval([x,y+.798,0],[.341,.085,.341],shade)
 }else{
   propeller(w,d.tail,.906,4,'z',true)
   m.rod([d.tail[0],d.tail[1],0],d.tail,.101,steel)
   if(longbow){
     m.rod([x,y,0],[x,y+.483,0],.097,black)
     m.oval([x,y+.505,0],[.519,.215,.518],shade,paint,32)
     m.ring([x,y+.488,0],.515,.018,steel,metal,'y',34)
   }
 }
 for(const s of sides){
   const [a,b,z]=d.out
   const nac=m.hull([[a,b,.173,.201],[a+.317,b,.32,.313],[-.54,b,.362,.355],[.311,b-.018,.363,.344],[.723,b-.087,.223,.217]],color,z*s,paint,26)
   nac.band(a,a+.196,0x303636)
   m.rod([a+.019,b,z*s],[a-.123,b+.071,z*s],.19,black,rubber,.156,16)
   m.rod([.704,b-.088,z*s],[.811,b-.086,z*s],.221,shade,metal,.197,20)
   m.rod([.811,b-.086,z*s],[.824,b-.086,z*s],.18,black,rubber)
   m.rod([.824,b-.086,z*s],[.866,b-.086,z*s],.099,steel)
   for(let i=0;i<5;i++)m.box([a+.476+i*.076,b+.119,s*(z+.312)],[.023,.196,.026],dark)
   m.oval([1.206,-.237,(coax?.658:.417)*s],[1.336,.211,.19],color)
   for(const a of [-2.881,-2.383])m.rod(fus(a,s*1.746),fus(a+.113,s*2.074,.123),.018,dark)
   for(const a of [.786,1.947])m.rod([a,-.12,(coax?.791:.568)*s],[a+.118,-.12,(coax?.791:.568)*s],.018,steel)
   const stub=m.wing(d.stub,s,main)
   const tip=d.stub.at(-1)[0]
   beacon(m,stub(tip,.47),s,.037)
   const stations=coax?[1.064,1.667,2.255]:[1.046,1.669]
   for(const [j,h] of stations.entries()){
     const [px,py,pz]=stub(h,.533,0,-1)
     m.box([px,py-.138,pz],[.648,.276,.105],shade)
     if(j===0||coax&&j===1){
       m.rod([px-.696,py-.381,pz],[px+.612,py-.381,pz],.226,main,paint,.228,24)
       for(let n=-1;n<6;n++){
         const v=py-.381+(n<0?0:.145*sin(n*PI/3)),z=pz+(n<0?0:.145*cos(n*PI/3))
         m.rod([px+.603,v,z],[px+.631,v,z],.053,black,rubber)
       }
     }else for(const dz of [-.125,.125])displayPod(m,[px,py-.108,pz+dz],s,false,.66)
   }
   const t=m.wing([[.042,-5.658,-4.627,.287,.067],[1.377,-5.543,-4.928,.307,.04]],s,main)
   t.seam(.198,1.316,.204)
   if(coax)vertical(m,[[.035,-5.49,-4.952,1.36,.025],[.614,-5.571,-5.063,1.36,.014]],s,shade,main)
   else m.rod([2.522,-.254,.458*s],[3.047,-.362,.647*s],.034,shade)
 }
 // Distinct chin turrets and the offset fairing on the coaxial type.
 const nose=coax?3.098:longbow?4.142:3.749,h=coax?-.669:-.351
 m.oval([nose,h,0],[.294,.269,.27],shade)
 m.oval([nose+.224,h-.03,0],[.123,.158,.17],0x253947,metal)
 m.oval([nose+.319,h-.068,.029],[.041,.071,.095],0x528a85,metal)
 const arm=w.joint('Chin fairing',[coax?.287:2.393,coax?-.534:-.726,coax?.853:0])
 arm.oval([0,0,0],[.319,.177,.233],shade)
 arm.rod([.066,-.067,0],[coax?1.524:1.137,-.115,0],.049,black,metal,.037)
 w.updates.push(({steer,climb})=>{arm.node.rotation.y=-steer*(coax?.12:.512);arm.node.rotation.z=climb*.262})
 const finish=gear(w,1.509,d.gear,!coax)
 return finish(d.seat.slice(),[12.117,coax?4.109:3.873,r*2],[-.524,.412,0])
}

function osprey(w){
 const m=w.joint('V-22 composite tub'),main=0x828d94,accent=0x606c74,trim=0xa3afb4
 const seat=[2.714,.037,-.246,.567]
 const fus=m.hull([[-5.19,.383,.078,.214],[-4.16,.376,.287,.427],[-2.936,.176,.614,.762],[-1.698,.022,.821,.863],[1.227,.013,.826,.881],[2.332,-.064,.717,.833],[3.109,-.232,.487,.764],[4.033,-.324,.364,.561],[4.343,-.254,.184,.367],[4.51,-.288,.012,.03]],main)
 fus.band(-3.321,3.992,trim,2.312,4.005,.016)
 skinSeams(m,fus,[-3.104,-1.945,-.873,.417,1.33,2.094],10)
 m.well(2.94,-.031,1,1.433,.811)
 canopy(m,[[1.854,.188,.809,1.994,.882,.551],[2.694,.138,.842,2.557,.893,.611],[3.639,.021,.679,3.009,.772,.492],[3.932,-.034,.576,3.32,.634,.417]],accent)
 seatWell(m,seat);seatWell(m,[2.714,.037,.246,.567])
 m.oval([-.127,.776,0],[1.19,.332,.845],accent,paint,28)
 m.rod([3.926,-.454,-.426],[5.37,-.476,-.55],.061,accent)
 m.rod([5.31,-.475,-.541],[5.59,-.46,-.558],.081,steel)
 for(const s of sides){
   m.hull([[-2.848,-.394,.019,.027],[-2.347,-.413,.307,.234],[-.634,-.443,.359,.298],[.935,-.473,.317,.277],[1.887,-.341,.038,.057]],main,s*.832,paint,24)
   for(const x of [-1.626,-.871,-.076,.754,1.519]){
     const p=fus(x,s*1.284,.006)
     m.oval(p,[.144,.155,.031],accent)
     m.oval([x,p[1],p[2]+s*.018],[.114,.125,.031],0x293a48,metal)
   }
   const tail=m.wing([[.042,-5.244,-3.925,.329,.083],[1.914,-5.237,-4.189,.393,.052]],s,main)
   tail.seam(.191,1.839)
   vertical(m,[[-.19,-5.216,-4.395,1.842,.037],[.4,-5.43,-3.917,1.885,.069],[1.904,-5.584,-4.681,1.952,.036]],s,main,dark,'22',true)
   const wing=m.wing([[0,-1.038,.808,.916,.183],[1.113,-1.095,.787,.927,.164],[4.331,-1.048,.598,.718,.102]],s,main)
   wing.band(1.19,4.192,accent,.816,.978)
   wing.seam(.667,4.113,.301)
   m.rod([-.211,.714,3.918*s],[-.211,.714,4.685*s],.254,steel)
   const q=w.joint('Rotating power pod',[-.219,.724,s*4.394])
   const nac=q.hull([[-1.449,-.064,.249,.247],[-.766,-.097,.437,.384],[.184,-.128,.482,.443],[.891,-.11,.441,.398],[1.264,.003,.237,.231]],main)
   nac.band(.657,.71,trim)
   nac.band(-1.436,-1.031,accent)
   q.rod([-1.541,-.063,0],[-1.355,-.059,0],.208,black,rubber)
   q.oval([.892,-.393,0],[.298,.221,.315],accent)
   q.oval([1.078,-.367,0],[.146,.203,.271],black,rubber)
   q.rod([1.126,0,0],[1.541,0,0],.167,steel)
   q.oval([1.644,0,0],[.286,.233,.233],trim,paint,22)
   beacon(q,[.111,.027,.459*s],s,.05)
   propeller(w,[1.476,0,0],3.311,3,'x',false,q.node,s)
   w.updates.push(({stroke,steer,climb,brake,gearDown,grounded})=>{
     const blend=max(gearDown,grounded?1:0,stroke)
     q.node.rotation.z=(.046+.089*climb-.151*s*steer+.356*brake)*(1-blend)+PI*.5*blend
   })
 }
 return w.finish(seat,[11.16,5.56,15.442],[-.176,.373,0])
}

// Taildraggers. Each airframe has an independent wing profile, canopy,
 // engine cowling, undercarriage track and spinner. All art here is local.
const heritage={
 p51:{skin:[0xb7bfc6,0x808994,0xc2c7cc],accent:0xbb3034,seat:[.18,.494,0,.67],radius:1.416,fan:3.59,
   body:[[-4.36,.277,.135,.055],[-3.58,.231,.247,.164],[-1.611,.11,.495,.344],[-.02,-.027,.674,.421],[1.3,.003,.634,.435],[2.57,.041,.489,.403],[3.43,.052,.376,.357]],
   wing:[[0,-1.21,1.398,-.382,.162],[1.12,-1.09,1.315,-.32,.118],[1.26,-1.063,1.026,-.303,.119],[4.264,-.936,.308,.012,.059],[4.55,-.812,.16,.042,.031],[4.609,-.55,-.022,.049,.021]],
   fin:[[.176,-4.345,-2.056,0,.083],[.647,-4.375,-3.236,0,.068],[1.599,-4.552,-3.839,0,.033],[1.682,-4.461,-4.063,0,.018]],
   gear:1.23,number:'51'},
 spit9:{skin:[0x4c6245,0x626c77,0xaeb5b4],accent:0x94b4ad,seat:[.055,.452,0,.598],radius:1.389,fan:3.48,
   body:[[-4.196,.299,.139,.066],[-3.124,.213,.337,.171],[-1.14,.149,.539,.291],[.063,.029,.662,.389],[1.52,-.011,.561,.395],[2.76,.017,.481,.402],[3.392,.056,.342,.331]],
   // Cosine-spaced stations keep a smooth elliptical tip.
   wing:Array.from({length:17},(_,i)=>{
     const t=i*PI/32,k=cos(t),x=.123+.29*sin(t)
     return [4.689*sin(t),x-1.38*k-.009,x+1.087*k+.009,-.306+.391*sin(t),.136*k+.005]
   }),
   fin:[[.201,-4.087,-2.896,0,.088],[.821,-4.37,-3.356,0,.06],[1.279,-4.282,-3.728,0,.034],[1.482,-4.119,-3.948,0,.017]],
   gear:.737,number:'09'},
 corsair:{skin:[0x253d59,0x263345,0x596f82],accent:0xd3ad50,seat:[-.719,.481,0,.709],radius:1.548,fan:3.666,
   body:[[-4.895,.32,.139,.064],[-4.119,.196,.319,.237],[-2.418,.115,.528,.412],[-.715,.007,.715,.52],[1.419,.011,.709,.631],[2.388,.027,.671,.674],[3.253,.036,.65,.632]],
   wing:[[0,-1.363,1.643,-.183,.184],[.61,-1.296,1.647,-.219,.172],[1.44,-1.161,1.583,-.646,.148],[1.701,-1.107,1.502,-.694,.139],[1.927,-1.065,1.412,-.653,.131],[4.76,-.59,.536,-.022,.073],[5.014,-.461,.351,.043,.031],[5.129,-.15,.181,.061,.013]],
   fin:[[.241,-4.814,-2.651,0,.119],[.854,-4.931,-3.441,0,.083],[1.534,-4.857,-3.98,0,.062],[1.789,-4.58,-4.264,0,.023]],
   gear:1.499,number:'41'}
}
function heritageFighter(w,id){
 const d=heritage[id],spit=id==='spit9',radial=id==='corsair'
 const m=w.joint('Classic / '+id),c=fabric(id,d.skin),seat=d.seat.slice(),edge=d.wing.at(-1)[0]
 const skin=m.hull(d.body,c,0,paint,44),tail=d.body[0][0]
 skin.band(tail+.62,3.202,d.skin[2],2.466,3.819,.011)
 skinSeams(m,skin,[tail+.9,-2.41,-1.481,1.528,2.322,2.872],11)
 if(spit)m.hull([[-3.283,.397,.062,.106],[-1.312,.593,.241,.231],[-.59,.693,.231,.263]],d.skin[0])
 if(radial){
   skin.band(2.016,2.33,d.skin[1])
   skin.band(3.069,3.244,d.accent)
   m.oval([3.257,.036,0],[.052,.608,.59],black,rubber)
   for(let i=0;i<14;i++){
     const a=i*TAU/14,p=k=>[3.312,.036+cos(a)*k,sin(a)*k]
     m.rod(p(.155),p(.511),.069,steel,metal,.094,9)
   }
   m.rod([3.29,.036,0],[3.806,.036,0],.22,steel,metal,.118)
 }else{
   m.hull([[d.fan-.29,.051,.336,.337],[d.fan,.051,.356,.354],[d.fan+.223,.05,.252,.253],[d.fan+.429,.05,.012,.012]],d.accent)
   if(!spit){
     skin.band(1.031,3.332,0x46563e,-.67,.67,.014)
     m.hull([[-2.005,-.365,.12,.183],[-.852,-.58,.322,.345],[.176,-.592,.274,.327],[.471,-.687,.169,.293]],steel)
     m.oval([.475,-.693,0],[.03,.131,.258],black)
   }
 }
 bubble(m,seat,d.skin[1],id)
 propeller(w,[d.fan,.052,0],d.radius,radial?3:4)
 vertical(m,d.fin,1,c,d.accent,d.number)
 for(const s of sides){
   const wing=m.wing(d.wing,s,c)
   wing.seam(.772,edge*.959,.231)
   wing.seam(edge*.547,edge*.909,.838)
   beacon(m,wing(edge*.986,.502),s,.038)
   markings(m,wing,edge*.72,.51,.406,s,id)
   if(spit){
     m.box(wing(1.51,.414,0,-1),[1.03,.244,.472],d.skin[2])
     wing.band(1.994,edge-.176,0xf1bb48,.971,.999)
   }else if(radial){
     m.oval([.98,-.674,s*1.138],[.463,.131,.48],d.skin[1])
     wing.band(1.651,1.692,steel)
   }else{
     wing.band(1.686,1.891,0x1d252a)
     wing.band(2.222,2.428,0x1d252a)
   }
   if(!radial)for(let j=0;j<6;j++){
     const x=2.856-j*.171
     m.rod([x,.172,.344*s],[x-.117,.151,.481*s],.058,0x674d40,metal)
     m.oval([x-.119,.15,.482*s],[.025,.04,.041],black)
   }
   const x=tail+.181,z=radial?1.952:1.738
   stabilizer(w,[[.104,x,x+1.403,.316,.091],[z*.75,x+.124,x+1.019,.401,.053],[z,x+.37,x+.774,.43,.023]],s,d.skin[0])
 }
 // Tail wheel sits higher in local space. A nose-up stance puts all
 // three wheel contacts on the same plane at rest.
 const h=radial?1.619:1.543,x=1.071,t=tail+.618
 const close=gear(w,h,[[x,radial?-.52:-.311,d.gear,.267]])
 const y=-.268
 const wheel=w.joint('Tail wheel',[t,y,0])
 wheel.rod([.124,.34,0],[0,0,0],.04,dark)
 wheels(w,wheel.node,[0,0,0],.112)
 w.updates.push(({gearDown})=>{wheel.node.visible=gearDown>.32})
 const pitch=Math.atan2(y+h-.267,x-t)+Math.asin(.155/Math.hypot(x-t,h-.267+y))
 const kit=close(seat,[d.fan+(radial?.31:.45)-tail,3.5,edge*2],[0,.12,0])
 kit.groundPitch=pitch
 kit.groundHeight=.267+(h-.267)*cos(pitch)-x*sin(pitch)
 return kit
}

export function militaryAir(u){
 const w=workshop(),id=u.code
 // The carrier pair has dedicated, animated airframes already. Keep the
 // folding tips and the 35B lift-fan mechanism, with a clean flight profile.
 w.group.name=u.id
 const build={j35,f35,tucano,b2:spirit,v22:osprey}[id]||(
   gunships[id]?gunship:heritage[id]?heritageFighter:outlines[id]?fighter:null)
 if(!build)throw Error('Unknown military airframe '+id)
 const kit=build(w,id)
 const [coat,,,windows]=w.finishes
 const amber=['f22','f35','j20'].includes(id)
 const rotors=!!gunships[id]||!!heritage[id]||id==='v22'||id==='tucano'
 windows.color.setHex(amber?0xffb565:rotors?0xcfd9dd:0xa4b9c6)
 windows.metalness=amber?.446:.24
 const update=kit.update
 const hubs=[],plumes=[]
 kit.group.traverse(o=>{
   if(o.isGroup&&o.name==='Spinning rotor')hubs.push(o)
   if(o.isGroup&&o.name==='Thrust')plumes.push(o)
   if(o.isMesh&&o.name==='Spinning rotor'&&o.material===coat){
     // Matte composite blades with subdued tip markings.
     const rgb=o.geometry.attributes.color
     for(let i=0;i<rgb.count;i++){
       const r=rgb.getX(i),g=rgb.getY(i),b=rgb.getZ(i)
       if(r>2*g&&r<.22)rgb.setXYZ(i,.014,.019,.022)
       else if(r>.54&&g>.32&&b<.09)rgb.setXYZ(i,.565,.316,.077)
     }
   }
 })
 kit.group.userData.airframe=id
 kit.update=(c={})=>{
   update(c)
   const wet=c.wet||0
   coat.roughness=(rotors?.599:.514)-wet*.15
   coat.envMapIntensity=.68+.436*wet
   windows.opacity=(amber?.52:.45)+.082*wet
   if(id==='ka52')hubs[1].rotation.x+=PI/3
   if((c.throttle??0)<.132&&(c.speed??0)<.25){
     for(const n of plumes)n.visible=false
     hubs.forEach((hub,i)=>{hub.rotation.x=(id==='ka52'&&i===1?PI/3:0)+.272})
     w.finishes[5].opacity=0
   }
 }
 kit.update({gearDown:1,grounded:true,throttle:0})
 return kit
}

// Asymmetric canopy shoulders fair the cockpit into the fuselage spine.
// All positions, including the A-29 rear tub, share the avatar anchor.
// Parametric sections avoid overlapping two unrelated bubble meshes.
function bubble(m,seat,color,id){
 const [x,y,z,k]=seat,dual=id==='tucano',flanker=id==='su35'||id==='su57'
 const delta=['j10','typhoon','rafale','tejas','gripen'].includes(id)
 const from=x-k*(dual?3.351:flanker?2.018:1.956),to=x+k*(delta?1.941:1.872)
 const radius=k*(dual?.659:.667)
 const width=u=>radius*max(.005,sin(PI*u))**(dual?.33:.432)
 const base=u=>y+k*((dual?.214:.096)*(1-u)-.194*u)
 const cap=(u,v)=>{
   const angle=PI*v
   const h=k*max(.007,sin(PI*u))**(dual?.426:.628)
   return [from+(to-from)*u,base(u)+h*(dual?.894:.915)*sin(angle),width(u)*cos(angle)]
 }
 m.well((from+to)/2,y-.215*k,k,(to-from)*.45,radius*.995)
 seat[1]=y-.247*k;seat[3]=k*(dual?.594:.583)
 seatWell(m,seat)
 if(dual)seatWell(m,[x-1.309,seat[1]+.096,0,seat[3]*.975])
 for(const end of [0,1]){
   m.grid(52,5,(u,v)=>{
     const p=cap(u,end)
     return [p[0],p[1]-v*.451*k,p[2]*(1-v*.28)]
   },color)
   const outline=Array.from({length:41},(_,i)=>cap(i/40,end))
   m.tube(outline,.027,black,rubber,46)
   m.tube(outline.map(([x,y,z])=>[x,y-.038,z]),.013,steel,metal,46)
 }
 m.grid(52,24,cap,0x8fbbce,glass)
 for(const u of dual?[.142,.519,.827]:flanker||delta?[.184,.744]:[.207]){
   m.tube(Array.from({length:25},(_,i)=>cap(u,i/24)),.022,black,rubber,29)
 }
 if(id==='j20')m.tube(Array.from({length:31},(_,i)=>cap(i/30,.5)),.009,dark,paint,36)
}
