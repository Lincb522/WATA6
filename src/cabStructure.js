// View-space metres referenced to the pilot's seat. Local -Z points to
// the nose. Each machine has its own transverse section, roof and sightline.
import {PI,sin,cos,mix} from './model.js'
import {S,M,P,L,R,G,W,C,B,ink,carbon,satin,nickel,brass,gold,rim,ivory,red,teal,blue,samples} from './cabControls.js'

// Left and right extents are intentionally asymmetric for offset seats.
const sections={
 roadster:['spider',1.88,.86,-.231,0],vintage:['tourer',1.62,.86,-.207,0],
 muscle:['coupe',1.97,.846,-.183,.516],rally:['rally',1.745,.782,-.176,.654],
 pickup:['truck',1.81,.86,-.221,.69],van:['truck',2.147,.94,-.26,.824],
 semi:['truck',1.96,.885,-.157,.886],buggy:['cage',1.883,.759,-.278,.764],
 formula:['tub',.631,.631,-.162,0],kart:['tub',.674,.674,-.407,0],
 jetski:['saddle',.648,.648,-.37,0],chopper:['saddle',.349,.349,-.61,0],
 bike:['saddle',.172,.172,-.826,0],vespa:['saddle',.41,.41,-.524,0],
 sidecar:['saddle',.358,1.46,-.617,0],superbike:['saddle',.371,.371,-.396,0],
 quad:['saddle',.763,.763,-.482,0],
 speedboat:['yacht',1.02,1.152,-.346,0],sail:['teak',1.299,1.299,-.402,0],
 catamaran:['yacht',1.85,1.85,-.374,0],trimaran:['yacht',1.047,1.047,-.333,0],
 clipper:['teak',2.151,2.151,-.343,0],kayak:['canoe',.572,.572,-.324,0],
 lifeboat:['bridge',1.277,1.277,-.295,.819],trawler:['bridge',1.554,1.554,-.188,.834],
 hover:['bridge',1.87,1.87,-.28,.81],paddle:['bridge',1.783,1.783,-.224,.861],
 liner:['bridge',2.5,2.5,-.246,.934],carrier:['bridge',2.238,1.336,-.24,.89],
 tug:['bridge',1.46,1.46,-.219,.866],destroyer:['bridge',1.64,1.64,-.213,.859],
 ferry:['bridge',2.305,2.305,-.199,.816],cargo:['bridge',2.71,2.71,-.257,.904],
 icebreaker:['bridge',2.212,2.212,-.247,.836],sub:['port',1.131,1.131,-.267,.824],
 balloon:['basket',1.048,1.048,-.163,0],blimp:['bridge',1.475,1.475,-.298,.839],
 plane:['radial',.715,.715,-.299,0],biplane:['radial',.69,.69,-.257,0],
 floatplane:['radial',.931,.931,-.256,.73],autogyro:['radial',.612,.612,-.377,0],
 heli:['rotor',1.518,.816,-.298,.757],rescue:['rotor',1.69,.847,-.348,.821],
 tiltrotor:['rotor',.92,1.749,-.314,.795],airliner:['flightdeck',.933,2.182,-.319,.792],
 cargojet:['flightdeck',.954,2.038,-.266,.907],jet:['jet',.779,.779,-.191,0],
 j35:['jet',.732,.732,-.149,0],f35:['jet',.831,.831,-.172,0],
 canard:['jet',.683,.683,-.233,0],flyingwing:['jet',.857,.857,-.193,0],
 glider:['soarer',.66,.66,-.239,0],solar:['soarer',.692,.692,-.239,0],
 starship:['orbiter',1.36,1.36,-.26,.95],rocket:['port',1.198,1.198,-.237,.884],capsule:['port',1.099,1.099,-.248,.809],
 shuttle:['orbiter',.952,1.976,-.247,.872],starliner:['orbiter',1.842,1.842,-.263,.927],
 probe:['port',1.133,1.133,-.229,.813],sailship:['orbiter',1.358,1.358,-.273,.841],
 interceptor:['jet',.798,.798,-.188,0],saucer:['port',1.298,1.298,-.255,.966],
 rover:['moon',1.146,1.146,-.297,0],moonbuggy:['moon',.968,.968,-.423,0],
 crawler:['moon',1.71,1.71,-.272,.918],hopper:['moon',.867,.867,-.22,0],
 drill:['moon',1.493,1.493,-.242,.885]
}
function seat(k,x,passenger=false){
 const {accent,id}=k
 const m=passenger?k.body:k.joint('Pilot seat',[0,0,.182])
 const vintage=['vintage','sidecar','van','trawler','tug','sail','clipper'].includes(id)
 const leather=vintage?0x83462b:id==='roadster'?0x632024:id==='van'?ivory:0x242934
 const seam=vintage?0xb8834e:accent
 m.box(L,leather,[x,-.936,.153],[.815,.198,.755],.076)
 m.box(L,leather,[x,-.474,.506],[.779,.922,.185],.066,[.154,0,0])
 m.box(L,leather,[x,.082,.584],[.475,.307,.174],.071,[.112,0,0])
 for(const s of S){
   m.box(L,leather,[x+.324*s,-.478,.427],[.155,.825,.259],.057,[.137,.172*s,0])
   m.rod(L,seam,[x+.286*s,-.865,.226],[x+.286*s,-.119,.338],.006)
   m.rod(M,nickel,[x+.131*s,-.142,.557],[x+.131*s,.027,.589],.013)
   if(passenger){
     m.box(L,leather,[x+.313*s,-.851,.094],[.157,.19,.591],.06)
     m.box(R,carbon,[x+.277*s,-.857,.385],[.076,1.121,.018],.003,[.16,0,-s*.076])
   }
 }
 if(passenger)for(let i=-3;i<=3;i++)m.box(L,vintage?0x6a301b:0x141720,[x+.061*i,-.465,.418],[.007,.647,.014],0,[.154,0,0])
}
function lap(k,saddle){
 const {id,body:m}=k
 // Lap, legs and boots stay attached to the seat even in a full head turn.
 m.ball(L,carbon,[0,-.751,.167],[.363,.268,.323],undefined,18)
 m.ball(R,0xffcc57,[0,-.539,.168],[.278,.235,.214],undefined,18)
 m.ball(L,carbon,[0,-.384,.422],[.338,.371,.226],undefined,18)
 for(const s of S)m.ball(R,0xffc54b,[s*.247,-.201,.459],[.115,.12,.12],undefined,15)
 for(const s of S){
   const x=s*(saddle?(id==='bike'?.201:.334):.226)
   const y=saddle?-.708:-.661
   m.rod(L,0x252c39,[.171*s,-.806,.121],[x,y,-.315],.145,.117,15)
   m.ball(L,0x2e3642,[x,y,-.31],[.12,.118,.137],undefined,13)
   m.rod(L,0x222731,[x,y,-.316],[x,-1.056,saddle?-.137:-.512],.097,.078,12)
   m.box(R,ink,[x,-1.083,saddle?-.21:-.593],[.174,.137,.298],.048)
   m.rod(L,0x817058,[s*.298,-.799,.05],[x+s*.118,y,-.305],.004)
 }
}
function motorcycle(k,l,r){
 const {body:m,accent,id,trim}=k
 m.box(L,carbon,[0,-.98,.138],[.386,.23,.75],.074)
 if(id==='bike'){
   m.rod(P,accent,[0,-1.361,.243],[0,-.419,-.64],.034)
   m.rod(M,trim,[0,-1.277,.239],[0,-.813,.185],.022)
   return
 }
 const wide=id==='quad'||id==='jetski'
 m.ball(P,accent,[0,-.831,-.247],[.301,.296,.477],undefined,22)
 for(const s of S){
   const x=s*(wide?l:.393)
   m.rod(M,trim,[s*.141,-.59,-.535],[s*.257,-1.076,.054],.028)
   m.rod(M,satin,[s*.137,-1.143,-.211],[x,-1.143,-.211],.032)
   if(wide){
     m.box(P,accent,[x*.66,-.951,-.284],[l*.827,.26,1.334],.085)
     m.box(R,carbon,[x*.739,-.881,-.157],[l*.498,.159,.932],.042)
     m.rod(P,accent,[x,-.878,.344],[x,-.749,-.932],.048)
   }
   if(id==='quad'){
     m.ball(P,accent,[s*.565,-.531,-.894],[.259,.144,.477])
     m.rod(R,carbon,[s*.423,-.835,-.87],[s*.751,-.835,-.87],.299,.299,20)
   }
   if(id==='vespa')m.ball(P,accent,[s*.197,-.771,-.699],[.218,.387,.139])
   if(id==='chopper'||id==='sidecar')for(let j=0;j<6;j++)
     m.rod(M,nickel,[s*.178,-.76-j*.03,-.518],[s*.273,-.76-j*.03,-.518],.171,.17,19)
 }
 if(id==='sidecar'){
   const x=r-.376
   m.ball(P,accent,[x,-.806,-.374],[.447,.364,.883])
   m.box(L,0x5b3221,[x,-.476,-.133],[.655,.091,.768],.045)
   m.box(L,0x6d3d28,[x,-.329,.185],[.658,.41,.108],.041,[.136,0,0])
   m.box(G,0x87b3c2,[x,-.306,-.651],[.686,.329,.023],0,[-.257,0,0])
   for(const s of S)m.rod(M,trim,[x+s*.353,-.473,-.675],[x+s*.353,-.143,-.612],.012)
 }
}

function door(k,s,x,y,style){
 const {body:m,trim,id,accent}=k
 const classic=id==='vintage'||id==='van',rail=style==='cage'||style==='rally'||style==='tub'
 const col=classic?0x713c23:id==='roadster'?0x642029:rail?0x313740:0x20262f
 const skin=classic?W:rail?C:L
 const X=x-.092*s
 if(rail){
   for(const a of [-1,1])m.rod(P,accent,[X,y-.189+a*.132,-.791],[X,y-.189-a*.132,.647],.029)
   m.rod(C,carbon,[X,y-.044,-.971],[X,y-.044,.787],.036)
   if(id==='formula'){
     m.box(C,carbon,[x*1.32,y-.176,.138],[.423,.22,1.61],.058)
     m.box(P,accent,[x*1.289,y-.051,.157],[.121,.025,1.527],.009)
   }
   if(id==='rally'){
     for(let i=0;i<6;i++)m.box(R,0x221e24,[x,.144,-.506+i*.174],[.02,.668,.021])
     for(let i=0;i<5;i++)m.box(R,0x292831,[x,.433-.138*i,-.075],[.021,.022,1.057])
   }
   return
 }
 m.box(skin,col,[X,y-.257,-.071],[.062,.442,1.431],.027)
 m.box(L,carbon,[X-s*.037,y-.325,-.057],[.136,.09,.86],.038)
 m.path(M,trim,[[X,y-.181,-.376],[X-s*.083,y-.186,-.351],[X-s*.077,y-.28,-.064],[X,y-.326,-.031]],.017)
 m.box(R,ink,[X-s*.02,y-.136,.084],[.048,.098,.268],.023)
 m.rod(M,trim,[X-s*.059,y-.122,.153],[X-s*.067,y-.153,-.015],.014)
 for(let i=0;i<3;i++)m.box(R,satin,[X-s*.097,y-.271,-.351+.059*i],[.047,.021,.036],.008)
 for(const a of [-1,1])m.rod(L,classic?0xd0a27b:accent,[X-s*.036,y-.062-.009*a,-.614],[X-s*.036,y-.062-.009*a,.557],.003)
 if(id==='pickup'||id==='semi'||id==='van'){
   const pad=k.joint('Tow mirrors',[x+s*.294,y+.31,-.546])
   pad.box(P,accent,[0,0,0],[.265,.419,.116],.048)
   pad.box(R,ink,[0,0,.036],[.244,.395,.087],.032)
   pad.box(M,0x70878f,[0,0,.078],[.223,.353,.024],.009)
   pad.node.rotation.y=-s*.901
   m.rod(M,trim,[x,y,-.448],[x+s*.301,y+.141,-.565],.022)
 }
}
function instruments(k,s,x,y,style){
 const {body:m,id,accent,trim}=k
 const flight=style==='jet'||style==='flightdeck'||style==='orbiter'||style==='rotor'
 const wood=style==='teak'||['trawler','paddle','tug','blimp'].includes(id)
 const panel=wood?W:flight?C:L
 const base=wood?0x73391a:flight?0x252b37:satin
 const X=s*Math.min(.719,Math.max(.621,Math.abs(x)-.193))
 const h=y-.229
 m.box(panel,base,[X,h-.117,-.18],[.31,.219,1.137],.018)
 m.box(M,trim,[X,h,-.184],[.287,.015,1.018],.005)
 m.box(R,ink,[X,h+.01,-.187],[.273,.016,1.001])
 for(let i=0;i<3;i++){
   const z=-.491+i*.31
   m.box(panel,base,[X,h+.02,z],[.257,.023,.293],.007)
   m.rod(M,trim,[X-s*.064,h+.027,z],[X-s*.064,h+.066,z],.041,.031,14)
   m.rod(R,ink,[X-s*.064,h+.066,z],[X-s*.064,h+.086,z],.028,.025,13)
   m.box(P,ivory,[X-s*.064,h+.086,z+.011],[.006,.003,.025])
   for(let j=0;j<4;j++){
     const Z=z-.09+j*.06
     m.box(B,j===2?gold:flight?teal:accent,[X+s*.044,h+.034,Z],[.019,.005,.027])
     m.box(R,ink,[X+s*.086,h+.044,Z],[.036,.03,.047],.004,[j%2?.244:-.244,0,0])
   }
 }
 if(flight){
   m.rod(M,trim,[X-s*.138,h+.029,-.422],[X-s*.138,h+.029,.256],.009)
   m.box(P,red,[X,h+.052,.249],[.155,.054,.036],.013)
 }
 if(style==='bridge'||style==='flightdeck'||style==='orbiter'){
   // Keep the base and front corners connected all the way to the outer hull.
   m.box(panel,base,[(x+X)*.5,h-.051,-.655],[Math.abs(x-X),.718,.682],.039)
   m.box(L,carbon,[(x+X)*.5,h+.309,-.655],[Math.abs(x-X),.053,.673],.018)
   if(Math.abs(x)>1.54){
     const rx=(x+X)*.5
     m.box(R,ink,[rx,h+.421,-.537],[.449,.25,.169],.024,[0,-s*.376,0])
     for(let j=0;j<7;j++)m.box(B,j%3===0?gold:teal,[rx+.096*j*.5-.161,h+.398,-.404+.019*(j-4)*s],[.021,.044,.011])
     m.box(P,accent,[rx,h+.369,-.432],[.299,.015,.01],0,[0,-s*.376,0])
   }
 }
}
function windowFrame(k,s,x,y,h,style){
 const {body:m,id,accent,trim}=k
 const bridge=['flightdeck','rotor','bridge'].includes(style)
 const port=style==='port',round=style==='jet'||style==='soarer'
 const lip=[x,y,-.886]
 if(round){
   const seam=samples(28,t=>[x*(1-.827*t*t),y+.047+(1.015-y)*t,-.089+.097*t])
   m.path(M,satin,seam,.026,32,9)
   m.path(M,trim,seam.map(([x,y,z])=>[x,y,z-.024]),.005,34,6)
   m.path(R,carbon,[[x,y,-.91],[x*.981,y+.01,-.161],[x*.916,y+.052,.296],[x*.814,y+.157,.768]],.029)
   for(let j=0;j<9;j++)m.rod(M,rim,[x-.064*s,y+.014,.52-j*.136],[x-.064*s,y+.039,.52-j*.136],.009,.008,7)
   return
 }
 if(!h)return
 if(port){
   const X=x-.035*s,center=.169,z=-.028
   const pane=k.joint('Pressure hatch',[X,center,z])
   pane.node.rotation.y=-s*PI*.5
   pane.sheet(P,0x37435b,48,1,(u,v)=>[(.412+1.55*v)*cos(u*2*PI),(.412+1.55*v)*sin(u*2*PI),-.021])
   pane.ring(M,trim,[0,0,0],.436,.038)
   pane.ring(R,carbon,[0,0,.004],.392,.019)
   pane.ring(B,id==='sub'?teal:accent,[0,0,.029],.443,.007)
   for(let j=0;j<16;j++)pane.bolt(.507*sin(j*PI/8),.507*cos(j*PI/8),.014,.015)
   return
 }
 const top=[x*.858,h,.915]
 const p=[x*.858,h,-.664]
 const frontX=s*(bridge?1.079:style==='truck'?1.123:.647)
 const frontH=bridge?.698:style==='truck'?.701:.521
 const rimColor=style==='cage'||style==='rally'?accent:carbon
 const rail=style==='cage'||style==='rally'?P:L
 const junction=[frontX,frontH,bridge?-.983:-.741]
 m.rod(rail,rimColor,[x,y,.674],[x*.86,h,.617],.066,.057)
 m.rod(rail,rimColor,lip,p,.039,.05)
 m.rod(M,trim,p,top,.056)
 m.rod(L,carbon,p,junction,.061)
 m.rod(L,carbon,[x,y,-.842],[s*1.062,y,-.995],.068)
 m.rod(rail,rimColor,p,[x*.863,h,.84],.068)
 m.rod(M,trim,[x*.839,h-.047,-.664],[x*.841,h-.047,.84],.009)
 if(bridge){
   m.rod(M,nickel,[x,y,.022],[x*.861,h,.119],.028)
   m.rod(M,trim,[x-.059*s,y+.057,-.227],[x*.882,h-.012,-.104],.009)
   m.rod(M,satin,[x-.066*s,y+.034,.431],[x*.862,h,.358],.018)
 }
 if(!['cage','rally'].includes(style)){
   m.sheet(G,0x517998,2,2,(u,v)=>[x*(1-.14*v),mix(y,h,v),mix(-.852+.181*v,.747,u)])
   for(const offset of [.099,.154,.873])m.sheet('haze',0xa8cee5,2,1,(u,v)=>[x*(1-.14*u),mix(y,h,u),.88-offset*1.6-.129*u-.024*v])
 }
}
// The view extends out onto the real planform. Span, leading-edge sweep,
// chord and outlet height are specified per airframe in pilot coordinates.
const wings={
 j35:[6.55,3.38,4.39,-.993],f35:[6.104,3.74,4.273,-1.178],
 jet:[5.621,3.911,4.349,-1.03],flyingwing:[9.472,4.67,6.094,-1.135],
 glider:[10.023,.572,1.933,-.924],solar:[12.218,.395,1.771,-.834],
 airliner:[9.735,3.829,4.202,-1.872],cargojet:[8.725,1.677,4.061,1.224],
 tiltrotor:[6.491,.412,2.538,.607],plane:[5.974,.169,2.151,-1.196],
 canard:[5.52,3.214,3.937,-1.318],biplane:[5.162,.217,2.178,-.968],
 floatplane:[7.128,.384,2.12,-1.261],interceptor:[4.673,3.325,4.62,-.919],
 shuttle:[5.739,3.829,4.596,-2.312],sailship:[5.255,2.789,4.255,-.814],
 probe:[6.217,0,2.119,-.096],starliner:[4.956,3.289,4.115,-1.192]
}
function wingRoot(k,s,wing){
 const {id,body:m,trim,accent}=k
 const [span,sweep,chord,h]=wing
 const rootX=sections[id][s<0?1:2]+.044
 const solar=id==='solar'||id==='probe',fight=['j35','jet','f35','flyingwing','interceptor'].includes(id)
 const hue=solar?0x24487b:fight?id==='j35'?0x8a99a6:0x586370:id==='plane'||id==='biplane'?accent:ivory
 const foil=(u,v,offset=0)=>{
   const root=solar?-.32:fight||id==='shuttle'?-.95:-.404
   const y=h+.093*u+.154*sin(PI*v)*(1-u*.667)+offset
   return [s*mix(rootX,span,u),y,root+u*sweep+v*chord*(1-u*(solar?.14:.654))]
 }
 m.sheet(P,hue,12,8,foil)
 for(const t of [0,.296,.773,1])m.path(M,nickel,samples(10,u=>foil(u,t,.004)),.009,12,5)
 for(let j=0;j<(solar?18:5);j++){
   const u=j/(solar?18:5)
   m.path(M,solar?rim:trim,samples(9,v=>foil(u,v,.005)),.006,10,4)
 }
 m.sheet(P,accent,3,9,(u,v)=>foil(.895+u*.054,v,.014))
 m.ball(B,s<0?red:0x3fffc7,foil(1,.15,.013),[.045,.041,.116],undefined,10)
 if(id==='biplane'){
   m.sheet(P,accent,4,7,(u,v)=>foil(u,v,2.097))
   for(const u of [.514,.789])for(const v of [.14,.836])m.rod(M,satin,foil(u,v),foil(u,v,2.097),.028)
 }
 if(id==='airliner'||id==='cargojet'||id==='tiltrotor'){
   const [x,y,z]=foil(.492,.11)
   m.rod(P,hue,[x,y,z],[x,y-.629,z-.514],.201)
   m.rod(P,accent,[x,y-.745,z-1.474],[x,y-.745,z+.759],.562,.333,27)
   m.ring(M,trim,[x,y-.745,z-1.474],.512,.064)
   m.disc(R,ink,x,y-.745,z-1.467,.481,.047,26)
 }
 if(id==='canard'||id==='j35'||id==='f35'){
   const c=id==='canard'
   m.sheet(P,c?accent:hue,5,6,(u,v)=>[s*(.628+u*(c?1.425:1.052)),h+.395-.082*v,-.831+.991*u+(c?1:2.469)*v])
 }
}
function deck(k,s,x,y,style){
 const {id,body:m,accent,trim}=k
 const timber=style==='teak'||['trawler','paddle','tug'].includes(id)
 const rail=style==='bridge'?x+s*(id==='carrier'&&s<0?4.908:1.058):x+s*.32
 const level=y-(style==='bridge'?.938:.339)
 const center=(x+rail)*.5
 m.box(timber?W:P,timber?0x834b2c:id==='carrier'?0x474f55:ivory,[center,level,.247],[Math.abs(rail-x)+.2,.207,3.15])
 for(let j=0;j<5;j++)m.rod(M,timber?0x5b2e12:nickel,[mix(x,rail,j/5),level+.104,-1.301],[mix(x,rail,j/5),level+.104,1.656],.006)
 m.rod(P,accent,[rail,level+.174,-1.335],[rail,level+.174,1.656],.069)
 m.rod(M,trim,[rail,level+.624,-1.335],[rail,level+.624,1.656],.022)
 for(let j=0;j<5;j++){
   m.rod(M,trim,[rail,level+.017,-1.25+j*.72],[rail,level+.624,-1.25+j*.72],.019)
 }
 if(id==='sail'||id==='clipper'||id==='trimaran'||id==='catamaran'){
   m.rod(M,trim,[rail,level+.15,-.717],[0,6.433,-3.849],.014)
   m.rod(M,satin,[x*.873,y,-.076],[x*.873,y+.157,-.076],.051,.046,16)
   for(let j=0;j<4;j++)m.ring(L,ivory,[x*.873,y+.028+.024*j,-.076],.06,.013,[PI*.5,0,0],22,6)
 }
}
export function cabinStructure(k){
 const {body:m,id,trim,accent}=k
 const [style,l,r,y,h]=sections[id]
 k.group.userData.station=style
 k.group.userData.section=sections[id]
 lap(k,style==='saddle')
 if(style==='saddle')return motorcycle(k,l,r)
 const road=['coupe','rally','tub','cage','truck','tourer','spider'].includes(style)
 const boat=['bridge','teak','yacht'].includes(style)&&id!=='blimp'
 const basket=style==='basket',canoe=style==='canoe'
 const bottom=style==='tub'?-1.113:-1.22
 const width=l+r,cx=(r-l)*.5
 m.box(R,ink,[cx,bottom,.036],[width,.157,2.163])
 m.box(R,ink,[cx,-.758,-.992],[width,1.05,.153])
 m.box(L,carbon,[cx,(y+bottom)*.5,.874],[width,y-bottom,.114])
 if(!basket)seat(k,0)
 if(!basket&&!canoe&&(road||['flightdeck','rotor','orbiter','bridge'].includes(style))){
   const other=l>r?-l:r
   if(Math.abs(other)>1.54)seat(k,Math.sign(other)*Math.min(1.207,Math.abs(other)-.458),true)
 }
 for(const s of S){
   const x=s<0?-l:r
   const span=Math.abs(x)
   const skin=basket||style==='teak'?W:road?L:P
   const col=basket?0x884a24:style==='teak'?0x573219:style==='moon'?nickel:road?carbon:0x273342
   m.box(skin,col,[x,(y+bottom)*.5,-.056],[.131,y-bottom,1.994])
   m.box(skin,basket?0x693a1a:carbon,[x,y,-.051],[.148,.066,1.984],.027)
   m.rod(P,accent,[x-.061*s,y+.018,-.959],[x-.061*s,y+.018,.939],.012)
   if(road)door(k,s,x,y,style)
   else if(!basket&&!canoe&&style!=='teak'&&style!=='yacht')instruments(k,s,x,y,style)
   if(basket){
     for(let i=0;i<21;i++)m.rod(L,[0x9a5623,0xaa6a36,0xb86932][i%3],[x-.069*s,y-.032-i*.028,-.738],[x-.069*s,y-.032-i*.028,.926],.015)
     for(let i=0;i<14;i++)m.rod(L,0x723a19,[x-.086*s,y,-.727+i*.116],[x-.087*s,y-.593,-.727+i*.116],.009)
     m.rod(L,0x9b6735,[x-.083*s,y,.411],[x*.646,1.064,.328],.017)
   }
   if(canoe){
     m.box(P,accent,[x,y+.033,-.067],[.108,.113,2.12],.037)
     m.rod(R,carbon,[x*.866,y-.06,-.695],[x*.865,y-.06,.732],.014)
   }
   if(boat)deck(k,s,x,y,style)
   if(wings[id])wingRoot(k,s,wings[id])
   if(style==='moon'||style==='rotor'){
     m.rod(M,satin,[x,y,-.716],[x*.937,y+.559,-.684],.031)
     m.rod(M,trim,[x,y,.378],[x*.938,y+.559,.401],.027)
     m.rod(M,trim,[x*.938,y+.558,.418],[x*.937,y+.558,-.718],.033)
     if(style==='moon'&&id!=='hopper'){
       const X=x+s*.274
       m.rod(R,carbon,[X-s*.177,-1.216,-.73],[X+s*.177,-1.216,-.73],.415,.415,24)
       m.box(P,trim,[X,-.778,-.726],[.44,.07,1.099],.019)
       for(let i=0;i<7;i++)m.box(P,i%2?nickel:0x2a5185,[X,-.733,-.986+i*.096],[.378,.023,.087])
     }
   }
   windowFrame(k,s,x,y,h,style)
   if(span>1.164)m.box(R,carbon,[s*(span+1.028)*.5,-.51,-.856],[span-1.028,.511,.303],.017)
 }
 if(h&&style!=='cage'){
   m.box(L,carbon,[cx,h+.029,.162],[width+.181,.121,2.398])
   m.box(L,satin,[cx,h-.028,.11],[width*.822,.033,1.552],.015)
   m.box(L,carbon,[cx,.033,.938],[width+.053,2*h,.104])
   for(const s of S)m.box(B,style==='port'?teal:ivory,[s*.453,h-.046,.271],[.032,.008,.455])
 }else if(style==='cage'){
   for(const s of S)m.rod(P,accent,[-l*.866,h,.641*s],[r*.866,h,.641*s],.046)
 }
}
