import * as T from 'three'
const {sin,cos,PI,hypot,atan2,min,max}=Math
const V=(...a)=>new T.Vector3(...a)
const ink=0x151920,blue=0x2c3949,steel=0x576474,light=0xa6bac4,shine=0xdde6ea,
 gold=0xdca64a,brass=0xa97e44,copper=0x915025,wood=0xa84b25,walnut=0x69351e,
 cord=0x251c22,red=0x9b2821,olive=0x495344,ivory=0xe3d5ae
const finishes={walnut,wood,silver:light,nickel:0x98a5ad,red:0x8f3924,steel,blue,olive,black:0x282e33,bakelite:0x482622,sand:0x998260,brass,case:0x754a32}
const bronze=new Set(['xiphos','ge','yue','khopesh','kopis'])
// Four facets meet at the spine. Each station has an in-plane centre, edge
// radius and thickness. Repeated stations permit curved tips and narrow waists.
function edgeGeometry(path){
 const positions=[],tex=[]
 let prev
 function tri(p,q,r){
   positions.push(...p,...q,...r)
   tex.push(0,0,1,0,1,1)
 }
 for(const [x,y,r,d,z=0] of path){
   const ring=[[x,y+r,z],[x,y,z+d],[x,y-r,z],[x,y,z-d]]
   if(prev){
     for(let i=0;i<4;i++){
       const j=(i+1)%4
       tri(prev[i],prev[j],ring[i]);tri(prev[j],ring[j],ring[i])
     }
   }else{tri(ring[2],ring[1],ring[0]);tri(ring[3],ring[2],ring[0])}
   prev=ring
 }
 tri(prev[0],prev[1],prev[2]);tri(prev[0],prev[2],prev[3])
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 g.computeVertexNormals()
 return g
}
export function sculpt(a,part,kit){
 const {box,rod,pin,loop,add,triggerGuard}=kit
 const {key,finish,style,stock,fore,mag,optic,end,bore,design}=a
 const paint=finishes[finish]||wood
 const woodwork=['walnut','wood','red','case'].includes(finish)
 const body=woodwork?blue:paint,accent=woodwork?brass:steel
 function link(c,x,y,X,Y,r,s=r,z=0,n=12){
   add(new T.CylinderGeometry(s,r,hypot(X-x,Y-y),n,1),c,(x+X)*.5,(y+Y)*.5,z,atan2(Y-y,X-x)-PI/2)
 }
 function ball(c,x,y,r,z=0,h=r,d=r){
   add(new T.SphereGeometry(1,14,9).scale(r,h,d),c,x,y,z)
 }
 function hoops(c,x,y,z,r,d,axis='x'){
   const g=new T.TorusGeometry(r,d,7,24)
   if(axis==='x')g.rotateY(PI/2)
   add(g,c,x,y,z)
 }
 function axe(x,y,w,h,beard=false,metal=steel,s=1){
   // The cheek flares to a scalloped, bevelled cutting edge.
   const path=[]
   for(let i=0;i<=12;i++){
     const t=i/12,spread=.32+.68*t*t
     path.push([h*t*(1-.04*t),w*(beard?.19:.07)*t*t,w*spread,.044*(1-.92*t*t)])
   }
   function face(start,count,color,extra){
     let g=edgeGeometry(path.slice(start,start+count))
     if(extra)g.scale(1.013,1.007,1.12)
     g.rotateZ(s*PI/2)
     add(g,color,x,y)
   }
   face(0,13,metal);face(10,3,shine,true)
   pin(brass,x,y,0,.029,.107)
 }
 function blade(x,L,shape,r,curve,material){
   const points=[],ridge=[],twin=['spike','leaf','flame','twin','wave'].includes(shape)
   const N=shape==='wave'||shape==='flame'?56:30
   const d=min(.022,.46*r)
   for(let i=0;i<=N;i++){
     const t=i/N
     let width=r*(1-.21*t),y=curve*t*t
     let taper=.78
     switch(shape){
       case 'leaf':width=r*(.55+.55*sin(PI*t)**2);taper=.68;break
       case 'spike':width=r*(1-.9*t);taper=.86;break
       case 'wave':case 'flame':
         width=r*(shape==='wave'?1.03-.63*t:.83-.2*t)
         y+=sin(t*(shape==='wave'?9:14)*PI)*r*.49*sin(PI*t)**.48
         break
       case 'hook':width=r*(1-t*.62);y=curve*t**1.65;taper=.59;break
       case 'khopesh':width=r*(.41+.54*min(1,t*2));y=curve*sin(max(0,t-.28)*PI*1.19)**2;break
       case 'chop':width=r*(.5+.72*t**1.58);taper=.93;break
       case 'khanda':width=r*(.59+.57*t);taper=.92;break
       case 'dao':width=r*(.8+.19*sin(t*PI));taper=.77;break
       case 'seax':taper=.64;break
       case 'clip':taper=.68;y+=.022*sin(max(0,t-.64)*PI*3.3);break
       case 'katana':taper=.92;break
       case 'kukri':width=r*(.58+.56*sin(PI*t)**1.64);y=curve*max(0,t-.31)*1.49;taper=.72;break
     }
     if(t>taper){
       const tip=(t-taper)/(1-taper)
       if(!twin)y+=width*tip*(shape==='seax'||shape==='clip'?-.78:.7)
       width*=max(.007,1-tip)
     }
     const p=x+(L-x)*t
     const depth=d*(1-.44*t)*min(1,17*(1-t)+.03)
     points.push([p,y,width,depth])
     ridge.push([p,y+(twin?0:.46*width),depth])
   }
   const g=edgeGeometry(points)
   add(g,material)
   // Ground bevel and a recessed-looking dark fuller; mirrored on both faces.
   const color=g.attributes.color
   for(let i=0;i<color.count;i++){
     const f=i%24,brightness=f>=6&&f<18?1.17:.74
     color.setXYZ(i,color.getX(i)*brightness,color.getY(i)*brightness,color.getZ(i)*brightness)
   }
   if(L-x>.34&&shape!=='spike'){
     for(const s of [-1,1]){
       const lines=ridge.slice(1,Math.floor(N*.74)).map(([x,y,d])=>[x,y,s*d*(twin?.97:.55)])
       loop(twin?steel:shine,lines,.0038)
     }
   }
 }
 if(!a.slot){
   const {L,shape,width:r,bend,guard:g,two}=a
   const long=style==='长兵',stick=style==='锤棒',ax=style==='斧钺'
   const handle=long||stick||ax
   const metal=bronze.has(key)?0xc7954e:key==='rapier'?shine:light
   const wrapped=['katana','tanto','odachi','wakizashi','naginata','tangdao'].includes(key)
   const pommel=key==='quarterstaff'?-.91:long?-.56:two?-.36:-.19
   const top=long?L*(g==='crescent'||g==='disk'?.623:g==='wrap'?.46:g==='hook'?.97:.76):
     ax?L-.047:stick?L-.062:.141
   const finish=long?key==='qiang'?red:walnut:stick?key==='tieJian'?steel:walnut:wrapped?ink:cord
   rod(finish,(top+pommel)*.5,0,top-pommel,.035,handle?.036:.043)
   if(handle)rod(wood,.035,0,.188,.036,.036)
   for(let i=0;i<12;i++){
     const x=(handle?-.12:pommel)+i*(handle?.24:top-pommel)/12
     rod(wrapped?ivory:i%4===0?brass:cord,x,0,wrapped?.009:.012,handle?.037:.045)
     if(wrapped)for(const side of [-1,1])box(ink,x,.001,side*.041,.035,.046,.009,0,side*.72)
   }
   for(const x of [pommel,top-.021])rod(brass,x,0,.037,.048,.051)
   if(g==='ring')hoops(gold,pommel-.058,0,0,.06,.014,'z')
   else if(g==='lobed')for(let j=-2;j<=2;j++)ball(brass,pommel-.032+j*j*.006,j*.034,.037)
   else if(g==='wheel'){rod(gold,pommel-.012,0,.036,.116);rod(gold,pommel-.069,0,.089,.032,.01)}
   else if(g==='globe'||g==='cross'||g==='basket'||g==='great')ball(gold,pommel-.041,0,.061)
   else if(handle)rod(steel,pommel-.059,0,.115,.014,.041)
   else rod(gold,pommel-.011,0,.036,.054,.047)
   if(stick){
     if(shape==='mace'){
       rod(steel,L-.119,0,.23,.045)
       for(let j=0;j<6;j++){
         const wing=edgeGeometry([[L-.257,.026,.014,.013],[L-.183,.075,.052,.02],[L-.076,.075,.047,.016],[L-.016,.041,.017,.012]])
         add(wing.rotateX(PI*j/3),light)
       }
       ball(brass,L-.021,0,.05)
     }else if(shape==='hammer'){
       box(blue,L-.077,0,0,.164,bend,.119,.012)
       for(const s of [-1,1]){
         if(s===1&&g==='beak')link(steel,L-.077,.1,L-.111,.29,.055,.004)
         else box(steel,L-.077,s*bend*.45,0,.165,.058,.126,.009)
       }
       pin(gold,L-.077,0,0,.039,.134)
     }else if(shape==='ball'){
       ball(g==='gold'?gold:steel,L-r,0,r)
       for(let i=0;i<12;i++){
         const angle=i*.524
         if(g==='gold')add(new T.TorusGeometry(.137,.009,5,16,PI).rotateX(angle),brass,L-r)
         else add(new T.CylinderGeometry(.003,.026,.116,7).translate(0,.121,0).rotateX(angle),light,L-r)
       }
       rod(steel,L-.003,0,.11,.023,.008)
     }else if(shape==='club'){
       rod(walnut,.646*L,0,.707*L,.053,r,0,8)
       for(let i=0;i<7;i++)for(let j=0;j<8;j++){
         const t=i/6
         add(new T.CylinderGeometry(.011,.019,.029,6).translate(0,.06+.035*t,0).rotateX(j*PI/4),steel,L*(.37+.58*t))
       }
     }else if(g==='ribs'){
       rod(steel,.57*L,0,L*.86,.064,.033,0,4)
       for(let j=0;j<9;j++)rod(blue,.26+.081*j,0,.013,.065-.003*j,.065-.003*j,0,4)
     }else if(g==='knot')ball(walnut,top,.016,.085)
     else if(g==='tonfa')link(walnut,.172,0,.172,-.234,.042)
     return
   }
   if(ax){
     const x=L-.084
     if(g==='hook')add(edgeGeometry([[0,0,r,.022],[.166,.033,r*.67,.017],[.297,.18,.002,.002]]).rotateZ(PI/2),metal,x)
     else axe(x,0,r,bend,g==='beard',bronze.has(key)?brass:steel)
     if(g==='double')axe(x,0,r,bend,false,steel,-1)
     if(g==='spike')link(steel,x,0,x-.018,-bend*.86,.042,.003)
     if(g==='block')box(steel,x,-.059,0,.111,.069,.092,.01)
     return
   }
   if(long){
     rod(steel,top,0,.161,.046,.041)
     if(g==='hook'){
       add(edgeGeometry([[0,0,r,.022],[.131,0,r*.79,.019],[.314,.01,.002,.002]]).rotateZ(PI/2),metal,top)
       box(brass,top,-.08,0,.116,.188,.045)
       return
     }
     blade(top,L,shape,r,bend,metal)
     if(g==='crescent'){
       // Brass collar, ridge and back hook on the broad crescent blade.
       for(let j=0;j<3;j++)rod(gold,top-.089+j*.026,0,.009,.054)
       loop(gold,[[top,.021,0],[top+.096,.084,0],[top+.19,.142,0],[top+.227,.126,0]],.014)
       hoops(brass,top+.113,.114,0,.036,.007,'z')
     }
     if(g==='tassel'||g==='crescent')for(let i=0;i<15;i++){
       const t=PI*2*i/15
       link(i%2?red:0xb32409,top-.046,.022*cos(t),top-.267+.028*cos(t*3),.084*cos(t)-.061,.009,.005,.034*sin(t),6)
     }
     if(g==='axe'){axe(top,.007,.176,.17);link(steel,top,-.01,top+.061,-.211,.057,.002)}
     if(g==='bill')loop(steel,[[top,0,0],[top+.124,.12,0],[top+.09,.19,0],[top-.048,.182,0]],.025)
     if(g==='crescent')link(gold,top,.048,top-.098,.166,.053,.003)
     if(g==='stop')link(blue,top,-.114,top,.114,.028)
     if(g==='disk')rod(gold,top,0,.014,.078)
     if(g==='wrap')for(let j=0;j<9;j++)rod(ivory,top-.126-j*.018,0,.009,.044)
     for(const s of [-1,1]){
       if(g==='cross'||g==='wings')link(metal,top,0,top+(g==='cross'?.047:.146),s*.179,.054,.002)
       if(g==='fork'){
         loop(steel,[[top,0,0],[top+.047,s*.117,0],[top+.184,s*.158,0]],.024)
         link(light,top+.162,s*.159,L-.03,s*.16,.035,.003)
       }
       if(g==='ji'){
         loop(steel,[[top-.06,0,0],[top-.026,s*.149,0],[top+.134,s*.149,0],[top+.181,0,0]],.019)
         add(edgeGeometry([[top-.153,s*.097,.003,.001],[top+.04,s*.169,.04,.016],[top+.29,s*.096,.003,.001]]),light)
       }
     }
     return
   }
   blade(top,L,shape,r,bend,metal)
   if(g==='disk')rod(gold,top,0,.024,.096)
   else if(g==='globe')ball(walnut,top,0,.046,0,.124,.063)
   else if(g==='flat'||g==='kris'||g==='lobed'||g==='waist')box(g==='kris'?brass:gold,top,0,0,.032,g==='lobed'?.261:.15,.097,.009)
   else if(g==='frame'){
     link(walnut,0,-.104,0,.104,.027)
     for(const s of [-1,1])box(gold,-.038,.099*s,0,.431,.023,.041)
   }else{
     const span=g==='great'?.29:g==='cross'?.19:g==='jian'?.107:.143
     for(const side of [-1,1]){
       link(gold,top,0,top+(g==='swan'?.071*side:g==='jian'?.046:0),side*span,.035,.019)
       if(g==='great')link(light,.448,0,.51,.129*side,.029,.002)
     }
   }
   if(['basket','cup','knuckle','wheel'].includes(g)){
     loop(gold,[[top,-.117,0],[.02,-.157,0],[pommel+.019,-.112,0],[pommel,0,0]],.016)
     if(g==='cup'||g==='basket')add(new T.SphereGeometry(.147,22,10,0,2*PI,0,PI*.44).scale(1,.75,1).rotateZ(-PI/2),g==='cup'?steel:brass,.06)
     if(g==='basket')for(let i=0;i<4;i++)add(new T.TorusGeometry(.134,.01,6,25,PI).rotateZ(PI/2).rotateX(i*PI/4),gold,.018)
   }
   return
 }


 if(a.slot===1){
   const rev=a.revolver,open=['open','nambu','toggle','broom'].includes(design)
   const hp=rev||open?woodwork||design==='vent'||design==='classic'?walnut:cord:design==='wedge'?ink:paint
   if(part==='slide'){
     if(rev){
       if(design==='pepper'){
         for(let i=0;i<6;i++){
           const t=i*PI/3,y=.16+.047*sin(t),z=.047*cos(t)
           rod(brass,.219,y,.36,.026,.026,z);rod(ink,.404,y,.012,.019,.019,z)
         }
         return
       }
       rod(body,.119,.138,.129,.069,.069,0,20)
       for(let i=0;i<a.clip;i++){
         const t=i*PI*2/a.clip
         rod(ink,.128,.138+.065*sin(t),.093,.011,.011,.065*cos(t),8)
         rod(brass,.047,.138+.041*sin(t),.012,.015,.015,.041*cos(t),10)
       }
       return
     }
     const wedge=design==='wedge',tog=design==='toggle'
     if(open){
       box(body,.024,.161,0,.189,.078,.081,.012)
       if(tog){
         for(const x of [-.062,.009])pin(ink,x,.191,0,.028,.103)
         box(steel,-.021,.192,0,.076,.019,.042,.003)
       }else{
         rod(steel,-.067,.161,.081,.038)
         box(ink,-.059,.205,0,.05,.026,.059,.005)
       }
       if(design==='open')for(const s of [-1,1])box(steel,.226,.149,.041*s,.301,.044,.011,.003)
     }else{
       box(body,.024,.157,0,.194,.087,.099,.011)
       box(body,.284,.157,0,.212,.087,.099,design==='round'?.029:.01)
       box(body,.152,.141,0,.104,.057,.098,.004)
       if(wedge)rod(light,.189,.187,.381,.042,.042,0,6)
       if(design==='rail')box(ink,.199,.194,0,.33,.021,.06,.007)
     }
     const count=design==='round'?6:design==='classic'?11:8
     for(let j=0;j<count;j++)box(ink,-.061+.093*j/count,.162,0,.006,.051,.1,0,design==='poly'?.14:-.25)
     for(const s of [-1,1])box(ink,-.04,.215,.022*s,.039,.026,.019)
     if(!open)box(ink,.35,.207,0,.029,.026,.012)
     if(design==='nambu')pin(gold,-.055,.13,0,.011,.108)
     return
   }
   const grip=rev?-.38:design==='toggle'?-.43:-.225
   box(blue,0,.007,0,.101,.226,.076,.012,grip)
   if(design==='broom'||design==='nambu'||design==='plow')ball(hp,-.023,-.026,.059,0,.1,.049)
   for(const s of [-1,1]){
     box(hp,-.009,-.014,s*.041,.099,.183,.018,.009,grip)
     for(const d of [-.069,.061])pin(light,d*.24,d-.008,s*.052,.007,.004)
     for(let i=0;i<6;i++)box(woodwork?walnut:blue,-.019+.004*i,-.062+.016*i,.051*s,.064,.004,.004)
   }
   triggerGuard(.087,.04)
   if(rev){
     const low=design==='low',barrel=low?.101:.166
     box(body,0,.128,0,.117,.142,.089,.018)
     box(body,.118,.081,0,.21,.031,.091,.004)
     box(body,.121,.213,0,.196,.016,.061,.004)
     if(design!=='pepper'){
       rod(body,.297,barrel,.229,.038)
       rod(ink,.411,barrel,.003,.026)
       box(ink,.371,.214,0,.047,.031,.014,0,.22)
       box(red,.35,.226,0,.008,.013,.016)
       if(['vent','low','lug','snub'].includes(design))box(body,.283,.133,0,.201,.092,.061,.009)
       if(design==='vent'){
         box(light,.304,.213,0,.217,.013,.053)
         for(let i=0;i<4;i++)box(light,.219+i*.049,.202,0,.021,.023,.053)
       }else if(design==='break')box(blue,.22,.089,0,.068,.089,.072,.005)
       else if(['rod','plow'].includes(design))rod(steel,.287,.117,.214,.015,.015,.024)
     }
     if(design!=='snub')box(steel,-.061,.205,0,.077,.025,.037,.005,-.49)
     pin(accent,-.009,.116,0,.015,.093)
   }else{
     const bodyLength=open?.167:design==='slim'?.272:design==='block'?.386:.356
     box(body,bodyLength*.5-.067,.104,0,bodyLength,.047,.086,.007)
     rod(open?body:steel,.235,.161,.346,open?.028:.036)
     rod(ink,.409,.161,.004,.02)
     if(open)box(ink,.376,.199,0,.029,.024,.012)
     if(design==='broom')box(walnut,.189,.024,0,.086,.155,.077,.009)
     if(design==='rail'||design==='poly'||design==='block')
       for(let i=0;i<5;i++)box(ink,.161+.026*i,.078,0,.016,.019,.07)
     if(design==='classic')pin(brass,.023,.106,0,.018,.109)
     if(design==='nambu')hoops(steel,-.071,-.11,0,.024,.006,'z')
   }
   return
 }
 if(a.arch){
   const bow=stock==='bow',cx=bow?.526:.767,cy=.126
   if(part==='mag'){
     rod(ivory,.472,0,.881,.009)
     rod(steel,.953,0,.094,.033,.002,0,4)
     for(let i=0;i<3;i++)add(new T.BoxGeometry(.097,.031,.004).translate(.093,.018,0).rotateX(i*2.094),red)
     return
   }
   if(!bow){
     box(paint,.241,.075,0,1.093,.119,.097,.018)
     box(steel,.389,.133,0,.806,.02,.093,.005)
     box(ink,0,.015,0,.084,.196,.081,.01,-.2)
     box(paint,-.282,.019,0,.128,.149,.118,.015,.23)
     triggerGuard(.087,.042)
   }else{
     link(paint,cx,cy-.189,cx,cy+.187,.034,.034)
     for(let j=0;j<8;j++)link(cord,cx,cy-.103+j*.021,cx,cy-.091+j*.021,.037)
   }
   function point(x,y,z=0){return bow?[cx+x,cy+y,z]:[cx+x,cy+z,y]}
   for(const s of [-1,1]){
     const cam=fore==='cam',symmetric=fore==='yumi'?(s===1?1.27:.66):1
     const span=(bow?(fore==='horn'?.704:cam?.634:.88):fore==='steel'?.59:.661)*symmetric
     const path=[]
     for(let i=0;i<=8;i++){
       const f=i/8,y=f*span*s,x=-f*f*(bow?.32:.197)+
         (fore==='recurve'||fore==='horn'?max(0,f-.7)**2*2:cam?.06*sin(PI*f):0)
       path.push(point(x,y))
     }
     loop(fore==='steel'?steel:paint,path,cam?.026:.022)
     if(fore==='horn'||fore==='recurve')loop(ivory,path.map(([x,y,z])=>[x+.021,y,z]),.007)
     const tip=path.at(-1)
     loop(blue,[tip,point(-cx+.005,0)],.004)
     if(cam){
       const g=new T.TorusGeometry(.074,.015,7,22)
       if(!bow)g.rotateX(PI/2)
       add(g,ink,...tip)
       ball(brass,tip[0],tip[1],.027,tip[2])
       loop(ink,[[tip[0]+.066,tip[1],tip[2]],point(-.168,0)],.006)
     }else ball(brass,tip[0],tip[1],.023,tip[2])
   }
   return
 }
 if(part==='mag'){
   const drum=mag==='drum'
   if(drum){
     pin(ink,0,-.051,0,.137,.113)
     for(const s of [-1,1]){
       hoops(steel,0,-.051,.059*s,.114,.007,'z')
       pin(blue,0,-.051,.065*s,.058,.011)
       pin(brass,0,-.051,.071*s,.015,.006)
     }
     box(ink,0,.074,0,.067,.075,.082)
   }else if(mag==='case'||mag==='belt'){
     box(mag==='case'?olive:blue,0,-.017,-.078,.216,.228,.198,.012)
     for(let i=0;i<5;i++)box(ink,-.079+i*.039,-.031,.024,.014,.149,.011)
     for(let j=0;j<11;j++)rod(j%3?brass:steel,0,.121+j*.011,.114,.016,.012,-.193-.072*sin(j*.314))
   }else if(mag==='pan'){
     add(new T.CylinderGeometry(.214,.216,.056,28),ink)
     add(new T.CylinderGeometry(.118,.124,.017,24),steel,0,.033)
     for(let j=0;j<18;j++)add(new T.BoxGeometry(.147,.016,.008).translate(.124,.024,0).rotateY(j*.349),blue)
   }else if(mag==='helix'){
     rod(blue,.129,0,.513,.068)
     for(let j=0;j<16;j++)rod(ink,-.092+j*.029,0,.01,.07)
   }else if(mag==='internal'||mag==='inner'){
     box(steel,0,.092,0,.136,mag==='inner'?.127:.044,.071,.009)
     for(let j=0;j<(a.old?1:2);j++)rod(a.pellets>1?red:brass,0,.128+j*.036,.107,.017)
   }else{
     const curve=mag==='banana'?.87:mag==='curve'||mag==='sideCurve'?.45:mag==='top'?-.75:0
     const length=mag==='short'?.187:mag==='grip'?.247:mag==='offset'?.207:mag==='box'?.282:.349
     const width=style==='冲锋枪'?.067:.102
     for(let i=0;i<6;i++){
       const f=i/5,x=curve*f*f*.138,y=.097-length*f
       box(mag==='banana'&&key==='AKM'?walnut:ink,x,y,0,width,length*.231,.068,.006,curve*f*.82)
       for(let j=-1;j<2;j++)box(steel,x+j*width*.24,y,0,.007,length*.209,.072,0,curve*f*.82)
     }
   }
   return
 }


 // Stock silhouette, fore-end, sights and visible furniture vary independently.
 const machine=style==='机枪',bull=stock==='bull',classic=stock==='drop'
 const rear=stock==='short'?-.402:bull?-.422:classic?-.615:stock==='wire'?-.45:-.531
 const grip=woodwork?paint:ink
 if(['loop','under','wire','rails'].includes(stock)){
   for(const z of [-.041,.041])link(steel,-.066,.12,rear,.079,.015,.015,z)
   if(stock==='loop'||stock==='under')link(steel,rear,-.068,-.04,.097,.014)
   if(stock==='wire')loop(steel,[[rear,.075,-.04],[rear,-.088,0],[rear,.075,.04]],.012)
   else box(ink,rear,.051,0,.036,.193,.094,.007)
 }else if(stock==='frame'||stock==='thumb'){
   const x=stock==='thumb'?-.143:-.05
   box(paint,(x+rear)*.5,.127,0,x-rear,.079,.078,.018)
   link(paint,rear,-.025,.01,-.061,.032,.036)
   box(paint,rear+.021,.044,0,.072,.211,.089,.014)
   if(stock==='thumb'){
     link(paint,x,.125,-.073,.116,.046)
     box(ink,rear+.135,.17,0,.256,.044,.093,.01)
   }
   box(ink,rear-.011,.035,0,.034,.224,.092,.007)
 }else if(stock==='slide'||stock==='adjust'){
   rod(steel,-.26,.136,.468,.042)
   box(paint,rear+.146,.108,0,.283,.105,.096,.018)
   box(paint,rear+.114,.026,0,.265,.078,.094,.014,.521)
   box(ink,rear,.044,0,.052,.23,.104,.009)
   if(stock==='adjust')box(ink,rear+.147,.19,0,.203,.046,.085,.009)
 }else{
   const full=bull?.199:classic?.111:.141
   const length=-rear+.03,slant=bull?.014:classic?.164:.11
   box(paint,rear*.5,.093,0,length,full,.107,.022,slant)
   box(paint,rear+.129,.042,0,.259,.159,.103,.022,slant*1.6)
   box(a.old?brass:ink,rear,.044,0,.029,.212,.109,.006,.057)
   if(stock==='scar'||stock==='metal'){
     box(body,rear+.158,.157,0,.276,.061,.112,.012)
     box(ink,-.229,.101,0,.036,.145,.104)
   }
   if(bull)for(let j=0;j<5;j++)box(ink,rear+.028+j*.017,.043,0,.008,.084,.111)
 }
 if(stock!=='loop'){
   if(classic){
     box(grip,-.023,.029,0,.154,.117,.096,.03,.258)
     pin(brass,-.047,.035,0,.009,.101)
   }else{
     box(grip,-.012,-.006,0,.09,.201,.08,.018,-.204)
     for(let j=0;j<6;j++)box(woodwork?cord:blue,-.022+j*.003,-.071+j*.019,0,.081,.005,.084,0,.04)
   }
 }else link(steel,-.061,.073,-.121,-.075,.016)
 triggerGuard(.091,.038)
 const tube=fore==='tube'||fore==='vent'||fore==='cool',iron=machine?blue:body
 if(tube)rod(blue,.119,.137,.463,.066)
 else box(iron,.129,.128,0,.463,machine?.16:.127,.108,.013)
 for(const s of [-1,1]){
   box(steel,.121,.152,.053*s,.196,.037,.008,.003)
   box(ink,.15,.152,.058*s,.143,.009,.004)
   for(let j=0;j<3;j++)pin(steel,-.046+j*.167,.103,.056*s,.008,.01)
 }
 const front=classic||bull?.179:.321
 const sw=fore==='long'?.058:tube?.062:.059
 const c=fore==='vent'||fore==='square'||machine&&fore==='slot'?blue:paint
 const X=(front+end)/2,span=end-front
 if(tube||fore==='triangle'||fore==='service')rod(c,X,.126,span,fore==='cool'?.095:.075,fore==='triangle'?.04:fore==='cool'?.096:sw)
 else box(c,X,.119,0,span,.124,.116,.015)
 if(classic)box(paint,X-.119,.074,0,span+.247,.092,.105,.018)
 if(fore==='wood'||fore==='rib'||fore==='triangle'||fore==='rail'||fore==='cool'){
   const count=fore==='cool'?18:fore==='wood'?3:11
   for(let j=0;j<count;j++){
     const f=(j+.5)/count
     if(fore==='cool')rod(ink,front+span*f,.126,.011,.098)
     else box(fore==='wood'?cord:ink,front+span*f,.128,0,.012,fore==='wood'?.048:.088,fore==='triangle'?.151-.069*f:.121)
   }
   if(fore==='wood'||fore==='rib')rod(body,X,.193,span,.028)
 }
 if(['slot','vent','square'].includes(fore))for(const s of [-1,1]){
   const n=fore==='slot'?6:9
   for(let i=0;i<n;i++){
     const x=front+(i+.5)*span/n
     if(fore==='vent')pin(ink,x,.125,s*(.073-.013*i/n),.021,.004)
     else box(ink,x,.13,s*.059,.59*span/n,.048,.005,.002)
   }
 }
 if(fore==='vert')box(grip,front+.119,.002,0,.084,.193,.082,.021,stock==='drop'?.234:0)
 if(fore==='offset')box(body,.153,.031,0,.209,.325,.123,.021,-.227)
 if(fore==='rail'||fore==='square'||stock==='scar'){
   for(let j=0;j<23;j++)box(steel,-.047+(end+.036)*j/23,.194,0,.021,.016,.069)
 }
 const high=bore==='low'?.113:.154
 const shroud=bore==='can'||bore==='heavy'||a.pellets>1
 const radius=shroud?.046:machine?.029:.022
 rod(steel,.582,high,.826,radius)
 let lip=radius
 if(bore==='double'){
   for(const s of [-1,1]){
     rod(blue,.754,high,.492,.041,.041,.038*s)
     rod(ink,1,high,.002,.032,.032,.038*s)
   }
 }else{
   if(['under','stack','lever'].includes(bore))rod(blue,.668,.077,bore==='stack'?.656:.569,bore==='stack'?.039:.029)
   if(bore==='spike')link(steel,.929,.119,.492,.048,.019,.008)
   if(bore==='hook')link(steel,.953,.142,.817,.104,.011)
   if(bore==='rib')for(let i=0;i<11;i++)rod(ink,.61+i*.022,.156,.009,.044)
   if(bore==='big'){
     box(blue,.935,high,0,.136,.116,.132,.012)
     for(let i=0;i<2;i++)box(ink,.902+i*.057,high,0,.019,.079,.135)
   }else if(['brake','cage','slant','funnel','bell','ring','can'].includes(bore)){
     const funnel=bore==='funnel'||bore==='bell',w=bore==='can'?.977-end:bore==='bell'?.22:.106
     lip=funnel?bore==='bell'?.097:.07:bore==='can'?.054:.034
     rod(bore==='bell'?brass:blue,1-w*.5,high,w,funnel?radius:lip,lip)
     if(['brake','cage'].includes(bore))for(let i=0;i<4;i++)rod(ink,.92+.018*i,high,.009,lip+.001)
     if(bore==='slant')box(blue,.984,.139,0,.053,.034,.053,0,-.535)
   }
   rod(ink,1.004,high,.007,lip*.73)
 }
 if(key==='M82'){
   for(const z of [-.059,.059]){
     box(blue,.254,.152,z,.477,.018,.009)
     for(let i=0;i<5;i++)pin(ink,.018+.081*i,.115,z,.009,.007)
   }
   box(ink,-.48,.128,0,.024,.171,.119)
 }
 if(['lever','match','flint','bell'].includes(bore)){
   box(brass,.091,.109,.055,.227,.089,.017,.007)
   if(bore==='lever')loop(brass,[[-.066,.046,0],[-.105,-.046,0],[.021,-.029,0],[.119,.039,0]],.012)
   else{
     pin(brass,.053,.125,.077,.036,.013)
     loop(accent,[[.051,.126,.079],[.009,.237,.08],[.039,.271,.082],[.085,.261,.081]],.014)
     if(bore==='match')loop(ivory,[[.085,.257,.08],[.096,.311,.091],[.018,.305,.099]],.006)
     for(const x of [.397,.569,.773])rod(brass,x,.119,.02,.071)
   }
 }
 if(a.bolt||classic&&!a.old){
   link(steel,.047,.153,.071,.021,.012,.011,.085)
   pin(steel,.047,.15,.067,.013,.064)
   ball(blue,.071,.021,.024,.085)
 }
 if(machine||a.bolt&&!classic){
   for(const z of [-.059,.059])link(ink,end,.089,Math.max(.259,end-.414),.063,.016,.012,z)
 }
 const sightX=min(.894,end+.022)
 if(!['none','bead'].includes(optic)){
   box(blue,sightX,.198,0,.031,.106,.045)
   if(optic==='hood'||optic==='loop')hoops(blue,sightX,.255,0,.033,.009)
   if(optic==='carry'||optic==='bridge'){
     box(body,.166,.283,0,.408,.034,.061,.006)
     for(const x of [.017,.322])box(ink,x,.233,0,.046,.113,.071,.006,x<.1?.258:-.258)
   }else if(['scope','large','auga','dot'].includes(optic)){
     const x=optic==='auga'?.306:.128,y=optic==='auga'?.275:.289
     const len=optic==='large'?.559:optic==='dot'?.127:.398
     const radius=optic==='large'?.057:optic==='auga'?.032:.041
     for(const sign of [-1,1]){
       box(ink,x+sign*len*.225,.221,0,.036,.1,.069,.005)
       rod(ink,x+sign*len*.408,y,len*.222,radius)
       rod(0x287982,x+sign*len*.526,y,.004,radius*.79)
     }
     rod(blue,x,y,len*.78,.034)
     pin(steel,x,y,0,.026,.098)
   }else if(optic==='holo'){
     box(ink,.118,.211,0,.157,.067,.094,.009)
     hoops(blue,.143,.278,0,.051,.016)
   }else{
     const x=optic==='side'?-.042:.034
     box(ink,x,.206,0,.062,optic==='ladder'?.093:.051,.063,.004)
   }
 }else box(brass,.918,.194,0,.022,.015,.009)
}
