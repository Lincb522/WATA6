// Visual profiles for WATA6's compressed sea scale. +X is forward, +Z
// starboard and Y=0 is the shared sea surface. Hull numbers identify a
// representative ship. These meshes are illustration, not engineering data.
import * as T from 'three'
import {workshop} from './seaFleet.js'

const {PI,sin,cos,min,max,abs,sqrt}=Math, both=[-1,1],tau=2*PI
const mix=(a,b,u)=>a+(b-a)*u
const dark=0x17202a,iron=0x384651,steel=0x6d818e,deck=0x505a63,light=0xc2ced4,sky=0x294764
const rubber=0x22272b,ice=0xe3f6f8,white=0xeeeae1,orange=0xe89030,red=0xae4a2b,green=0x35cfa5
const paint='enamel',matte='matte',window='windows',lights='running lights'
const tint=(c,t)=>new T.Color(c).multiplyScalar(t)

// Length, beam, freeboard, stern width ratio, bow fullness, paint, markings,
// bridge station and crown width, hangar length, stack positions, mast family.
const escorts={
 '055':[19.7,2.48,1.07,.76,1.62,0x9eaeb5,'101',2.59,1.94,3.24,[-.58,-2.62],'integrated'],
 '054':[16.74,2.13,.83,.73,1.27,0xabb8bc,'529',2.36,1.56,2.55,[-1.4],'truss'],
 burke:[18.03,2.42,.94,.78,1.34,0x8a979f,'51',2.10,2,0,[.12,-2.38],'tripod'],
 maya:[19,2.35,1.03,.74,1.46,0x778591,'179',2.37,1.79,2.73,[.08,-2.62],'pyramid'],
 sejong:[19.38,2.55,.99,.8,1.68,0x8d9ca4,'991',2.25,2.1,3.3,[.1,-2.58],'pyramid'],
 type45:[18.62,2.44,.88,.86,1.36,0xabb8c1,'D32',2.55,2.11,3.51,[-.46,-2.48],'dome'],
 horizon:[17.95,2.39,.86,.74,1.52,0x9cabaf,'D620',2.19,1.82,3.09,[-.41,-2.19],'crown'],
 alvaro:[17.1,2.21,.89,.8,1.61,0xa2b0b9,'F101',2.12,1.76,2.79,[-.48,-2.17],'panel'],
 hobart:[17.84,2.34,.96,.82,1.45,0x91a3ae,'39',2.51,1.87,2.85,[-.53,-2.28],'panel']
}
// Markings mapped onto the actual hull surface, avoiding floating billboards.
const glyphs={
 0:'123450',1:'12',2:'01643',3:'01623',4:'5612',5:'05623',6:'054326',7:'012',8:'0123456',9:'015623'
}
const strokes=[[.08,.95,.92,.95],[.92,.95,.92,.5],[.92,.5,.92,.05],[.08,.05,.92,.05],[.08,.5,.08,.05],[.08,.95,.08,.5],[.08,.5,.92,.5]]
const letters={D:[0,1,2,3,4,5],F:[0,4,5,6],R:[0,1,4,5,6,7],Q:[0,1,2,3,4,5,7],P:[0,1,4,5,6],H:[1,2,4,5,6],A:[0,1,2,4,5,6]}
function stencil(quad,text,h,project,c=white){
 const w=h*.56
 Array.from(text).forEach((digit,i)=>{
   const x=(i-(text.length-1)/2)*w*1.39-(digit==='1'?.307*w:0)
   const segments=letters[digit]||glyphs[digit]
   for(const seg of segments){
     let [a,b,e,f]=strokes[seg]||[.48,.5,1,.02]
     const dx=(e-a)*w,dy=(f-b)*h,q=.054*h/Math.hypot(dx,dy)
     const point=(u,v,s,t)=>project(x+(u-.5)*w+q*(s*dy+t*dx),(v-.5)*h+q*(t*dy-s*dx))
     quad(c,point(a,b,1,-.64),point(e,f,1,.64),point(e,f,-1,.64),point(a,b,-1,-.64),matte)
   }
 })
}

export function militaryNavy(u){
 const id=u.code,group=new T.Group(),yard=workshop(group)
 group.name=u.name+' · 舰艇'
 const {block:B,ball:S,rod:R,pole:P,prism,patch,quad,hoop,slab,use}=yard
 const moves=[]
 let size,seat,grey=0x98a8b2
 function fixture(name,x,y,z,fixed=false,scale=1,heading=0){
   const g=new T.Group()
   g.position.set(x,y,z);g.name=name;g.userData.fixed=fixed
   g.rotation.y=heading;g.scale.setScalar(scale)
   group.add(g);use(g)
   return g
 }
 // Transition between unequal bevelled deck sections, preserving hard chines.
 function loft(c,x,y,z,l,h,w,L=l,W=w,dx=0,b=.16,roof=c,k=paint){
   const foot=(a,d,e)=>{
     a/=2;d/=2
     const v=min(b,a*.82,d*.8)
     return [[a-v,-d],[a,-d+v],[a,d-v],[a-v,d],[-a+v,d],[-a,d-v],[-a,-d+v],[-a+v,-d]].map(([p,r])=>[x+p+dx*e,y+h*e,z+r])
   }
   const low=foot(l,w,0),high=foot(L,W,1)
   for(let i=0;i<8;i++){
     const j=(i+1)%8
     quad(c,low[i],low[j],high[j],high[i],k)
     if(i>0&&i<7)quad(roof,high[0],high[i],high[j],high[0],k)
   }
 }
 function line(c,y,x,z,x1,z1,w=.038,k=matte){
   B(c,(x+x1)/2,y,(z+z1)/2,Math.hypot(x1-x,z1-z),.011,w,k,0,Math.atan2(z-z1,x1-x))
 }
 function pennant(x,y,z,c){
   P(iron,x,y,z,.7,.014,.009)
   patch(c,8,3,(a,b)=>[x-.41*a,y+.7-.237*b-.06*a,.065*sin(8*a)*a+z],matte)
   patch(white,8,1,(a,b)=>[x-.41*a,y+.61-.033*b-.06*a,.065*sin(8*a)*a+z+.006],matte)
 }
 function hull(L,W,Y,stern,bow,carrier=false,z=0,skiff=false){
   const half=L/2,r=W/2
   const shear=t=>Y*(1+(carrier?.007:.29)*max(0,(t-.32)/.68)**2.1)
   const breadth=t=>r*(t<0?1-(1-stern)*(-t)**3.2:.016+.984*(1-t**bow)**.82)
   const layers=[[0,1,grey],[.25,1.01,tint(grey,.93)],[.56,.98,grey],[.84,.928,tint(grey,.81)],
     [.941,.911,dark],[1.042,.899,skiff?rubber:0x8f3627],[1.33,.81,skiff?iron:0x7f3022],[1.59,.53,skiff?rubber:0x6d291e],[1.67,.012]]
   const pt=(t,s,[v,b])=>[t*half-(v**.91)*Y*(.66*max(0,t)**5-.28*max(0,-t)**5),shear(t)*(1-v),z+s*b*breadth(t)]
   for(const s of both){
     for(let i=0;i<layers.length-1;i++){
       patch(layers[i][2],40,1,(a,v)=>pt(a*2-1,s,layers[i+v]),matte)
       for(const end of both)quad(layers[i][2],pt(end,s,layers[i]),pt(end,s,layers[i+1]),pt(end,0,layers[i+1]),pt(end,0,layers[i]),matte)
     }
     if(!skiff){
       // Fine rubbing strakes at the boot top and service doors along the flanks.
       patch(tint(grey,.64),38,1,(a,b)=>pt(mix(-.987,.931,a),s,[.09+.017*b,1.009]),matte)
       for(let i=0;i<10;i++){
         const t=-.873+i*.132
         const p=pt(t,s,[.241,1.009])
         B(iron,p[0],p[1],p[2],.112,.061,.017,matte)
         if(i%3===0)for(let j=0;j<4;j++){
           const q=pt(t,s,[.693+j*.044,.967-j*.012])
           B(light,q[0],q[1],q[2],.077,.012,.016,matte)
         }
       }
     }
     if(!carrier){
       const count=skiff?15:34
       const rail=(a,h)=>[half*a,shear(a)+h,z+s*breadth(a)*.99]
       let last
       for(let i=0;i<=count;i++){
         const a=mix(-.986,.995,i/count),h=skiff?.09:.124
         const p=rail(a,h)
         R(light,rail(a,0),p,.009)
         if(last)R(light,last,p,.008)
         if(i%6===0)S(s<0?red:green,...rail(a,h+.009),.019,.017,.019,lights)
         last=p
       }
     }
   }
   patch(deck,40,1,(a,v)=>pt(2*a-1,v*2-1,layers[0]),matte)
   patch(iron,40,1,(a,v)=>pt(2*a-1,v*2-1,layers.at(-1)),matte)
   if(!skiff){
     for(const s of both){
       const prop=fixture('推进器',-L*.445,-.408*Y,s*r*.46)
       R(steel,[0,0,0],[L*.129,.19,0],.046)
       for(let i=0;i<5;i++)B(0xb6925e,0,.162*sin(i*tau/5),.162*cos(i*tau/5),.032,.137,.29,matte,0,.32,-i*tau/5)
       moves.push(({travel=0})=>{prop.rotation.x=travel*s*1.9})
       use()
     }
   }
   return {pt,shear,breadth}
 }
 function bridge(x,y,z,l,w,h=.255){
   const b=.19
   loft(grey,x,y,z,l,.053,w,l+.124,w+.11,0,b)
   loft(0x1d394a,x,y+.053,z,l+.124,h,w+.11,l+.226,w+.187,0,b,iron,window)
   slab(grey,x,y+h+.091,z,l+.325,.087,w+.271,b,paint,steel)
   for(const s of both){
     for(let i=0;i<8;i++){
       const a=(w+.11-2*b)*(i/7-.5),t=(l+.124-2*b)*(i/7-.5)
       R(grey,[x+s*(l*.5+.066),y+.051,z+a],[x+s*(l*.5+.117),y+h+.057,z+a],.014)
       R(grey,[x+t,y+.051,z+s*(w*.5+.059)],[x+t,y+h+.056,z+s*(w*.5+.097)],.014)
     }
     S(s<0?red:green,x,y+h+.13,z+s*(w*.5+.122),.041,.029,.032,lights)
   }
   return y+h+.133
 }
 // Raised steel catwalks and the thin shadow lines below their hand rails.
 function walk(x,y,z,l,s){
   B(steel,x,y,z,l,.056,.263)
   B(iron,x,y-.043,z,l,.061,.208)
   for(let i=0;i<=6;i++)R(light,[x+l*(i/6-.5),y,z+s*.116],[x+l*(i/6-.5),y+.169,z+s*.116],.009)
   for(const h of [.11,.169])R(light,[x-l*.5,y+h,z+s*.116],[x+l*.5,y+h,z+s*.116],.008)
   for(let i=-2;i<=2;i++){
     const a=x+l*i/5
     R(steel,[a,y-.201,z-s*.162],[a,y,z+s*.109],.021)
   }
 }
 function liferafts(x,y,z,count,s){
   for(let i=0;i<count;i++){
     const x1=x+.15*(i-(count-1)*.5)
     R(light,[x1,y,z],[x1,y,z+.267*s],.064,.064,paint)
     R(steel,[x1,y,z+.123*s],[x1,y,z+.149*s],.069,.069)
   }
 }
 function ladder(x,y,z,h,s){
   for(const side of both)R(steel,[x+.067*side,y,z],[x+.067*side,y+h,z-.053*s],.013)
   for(let j=0;j<8;j++)R(light,[x-.069,y+h*j/8,z-s*.053*j/8],[x+.069,y+h*j/8,z-s*.053*j/8],.009)
 }
 function dome(x,y,z,r){
   P(steel,x,y,z,r*.79,r*.641,r*.752)
   S(light,x,y+r*1.255,z,r,r*.97,r)
   hoop(steel,x,y+r*1.254,z,r,.009,'y',matte,14)
 }
 function sweep(x,y,z,r){
   P(steel,x,y,z,.19,.047,.037)
   const g=fixture('旋转雷达',x,y+.211,z)
   B(iron,0,0,0,.109,r*.69,2*r,matte,-.123)
   B(0x24323e,.058,0,0,.013,r*.57,1.9*r,matte,-.123)
   for(let i=-3;i<=3;i++)B(steel,-.059,0,i*r*.26,.025,r*.665,.027)
   moves.push(({t=0})=>{g.rotation.y=1.79*t})
   use()
 }
 function mount(x,y,z,k=1){
   const g=fixture('旋转炮座',x,y,z,false,k)
   P(steel,0,0,0,.097,.41,.42,matte,16)
   loft(grey,0,.093,0,.955,.101,.88,.94,.87,0,.16)
   loft(grey,0,.191,0,.94,.404,.87,.51,.52,-.061,.142)
   B(dark,.32,.451,0,.036,.32,.138,matte,.531)
   R(steel,[.21,.39,0],[.79,.491,0],.104,.067)
   R(iron,[.72,.481,0],[1.56,.628,0],.058,.038)
   moves.push(({unitPose})=>{g.rotation.y=-(unitPose?.turn||0)})
   use()
 }
 function rotorcraft(x,y,z,k=1){
   fixture('舰载直升机',x,y,z,true,k)
   S(steel,0,.231,0,.425,.172,.152)
   S(0x213743,.23,.245,0,.217,.144,.142,window)
   R(steel,[0,.239,0],[-.97,.332,0],.131,.044)
   B(steel,-.946,.399,0,.127,.282,.027,paint,.298)
   R(dark,[-.945,.486,.012],[-.945,.486,.05],.034)
   B(iron,-.946,.48,.054,.026,.237,.018,matte,.39)
   P(iron,0,.334,0,.159,.021)
   for(const s of both){
     R(iron,[.09,.194,0],[.13,.051,s*.164],.022)
     S(rubber,.13,.054,s*.164,.055,.055,.024)
     B(iron,-.1,.506,0,1.73,.008,.042,matte,0,.76*s)
   }
   use()
 }


 function warship(){
   const [L,W,y,stern,bow,body,no,bx,bw,hang,stacks,style]=escorts[id]
   grey=body
   const {pt,shear}=hull(L,W,y,stern,bow)
   const integrated=style==='integrated',brit=style==='dome',fr=style==='crown',patriot=style==='panel'
   const lattice=style==='truss'||style==='tripod',tall=style==='pyramid'
   const front=bx+1.05,back=-L*.286,mainWidth=W*(integrated||brit?.955:.873)
   const crown=y+(integrated?1.67:tall?1.61:brit?1.53:fr?1.39:patriot?1.25:1.19)
   size=[L,crown+2.65,W]
   // Raise the bridge past the lower, faceted equipment deck.
   loft(grey,bx-.56,y-.036,0,3.67,.626,mainWidth,3.28,mainWidth*.941,-.041,.295,steel)
   loft(grey,bx-.55,y+.58,0,3.18,crown-y-.6,mainWidth*.929,2.54,bw*.879,-.086,.394)
   const roof=bridge(bx,crown-.022,0,1.53,bw,.228)
   seat=[bx-.1,crown-.336,0,.414]
   slab(steel,bx+.26,roof+.02,0,.523,.046,bw*.79,.05)
   for(const s of both){
     // Orient the painted number along the bow flare, without a flat decal.
     stencil(quad,no,.343,(a,b)=>{const t=.67+a*s*2/L
       const v=.461-b/shear(t),p=pt(t,s,[v,1.012-(v-.25)*.106])
       return [p[0],p[1],p[2]+s*.012]
     })
     const d=pt(.837,s,[.24,1])
     S(iron,...d,.116,.091,.066)
     R(steel,d,[d[0]-.02,d[1]-.216,d[2]-.018*s],.029)
     for(const a of [-.857,-.73,.846])P(steel,L*.5*a,shear(a),.285*s,.091,.046,.056)
     // Faceted array covers on the front corners. Older lattice ships have open rails.
     if(!brit&&!fr&&style!=='truss'&&!patriot){
       const x=bx+.713,z=s*(mainWidth*.385),h=y+.55+(crown-y-.55)*.44
       B(steel,x,h,z,.606,.542,.073,matte,0,s*.796,-s*.174)
       B(integrated?0x8798a4:0xc0c2bd,x+.034,h,z+.034*s,.548,.492,.04,matte,0,s*.796,-s*.174)
     }
     S(light,bx-.433,roof+.114,s*bw*.385,.153)
     P(steel,bx+.45,roof,s*bw*.426,.46,.02,.008)
     const m=front-.31
     R(steel,[m,crown+.35,.62*s],[m-.23,roof+.58,.61*s],.026)
     R(steel,[m-.23,roof+.58,.61*s],[m-.47,roof+.58,.61*s],.019)
     // Tenders on cradles alongside the funnel.
     const q=stacks[0]-.84,dist=W*(integrated?.328:.447)
     B(grey,q,y+.03,s*dist,1.34,.074,.235)
     for(const a of [-.395,.398])R(steel,[q+a,y+.14,s*.623],[q+a,y+.216,s*dist],.047)
     S(rubber,q,y+.25,s*dist,.537,.123,.155)
     S(0xaebbc1,q,y+.288,s*dist,.473,.093,.113)
     B(orange,q-.107,y+.383,s*dist,.192,.114,.108)
     hoop(0xf67235,bx-.16,y+.343,s*mainWidth*.496,.094,.022,'z',matte,12)
     for(let i=0;i<4;i++)B(iron,bx-1.61+i*.153,y+.28,s*mainWidth*.494,.103,.289,.032,matte,.15)
   }
   // Foredeck and hatch seams.
   const px=L*.354
   if(!fr)mount(px,shear(.708)-.015,0,id==='054'?.74:brit?.838:.964)
   if(fr)for(const s of both)mount(px-.23,shear(.682)-.025,s*.347,.64)
   const bays=(x,h,n,r)=>{
     slab(steel,x,h,0,n*.16+.084,.104,r*.16+.084,.05,matte,iron)
     for(let i=0;i<n;i++)for(let j=0;j<r;j++)B(0x85919a,x+.16*(i-(n-1)/2),h+.063,(j-(r-1)/2)*.16,.139,.029,.141,matte)
   }
   const vls=(px+front+.137)*.5
   bays(vls,shear(2*vls/L)+.026,integrated||tall?9:6,8)
   // Keep the flush forebody on Nanchang. Open bridges have projecting walkways
   // and a separate terraced deck with individual liferaft canisters.
   if(integrated){
     loft(grey,-1.465,y-.015,0,3.952,.637,W*.928,3.854,W*.825,0,.25,steel)
     loft(grey,-1.559,y+.523,0,3.619,.473,W*.698,3.292,W*.61,0,.175)
     for(const s of both){
       const l=s*W*.447
       B(iron,-1.268,y+.348,l,1.262,.389,.035,matte,0,0,-.173*s)
       B(steel,-1.268,y+.369,l+.016*s,1.173,.339,.038,matte,0,0,-.174*s)
       for(let i=0;i<9;i++)B(dark,-1.696+i*.107,y+.364,l+.046*s,.061,.254,.027,matte,0,0,-.181*s)
       for(let i=0;i<3;i++)B(light,-.377+.101*i,y+.521,s*1.061,.068,.058,.029)
       B(steel,bx-.644,y+1.21,s*1.021,.926,.527,.071,matte,0,0,-.193*s)
       B(0x94a2ab,bx-.643,y+1.21,s*1.059,.897,.498,.028,matte,0,0,-.193*s)
     }
   }else{
     for(const s of both){
       const n=brit||fr?1.387:patriot?1.686:tall?2.28:2.592
       walk(bx-.403,y+.621,s*mainWidth*.46,n,s)
       if(!brit&&!fr)liferafts(bx-.839,y+.734,s*mainWidth*.421,patriot?4:5,s)
       ladder(bx+.53,y+.063,s*mainWidth*.494,.596,s)
       if(tall||style==='tripod'){
         walk(bx-.809,crown-.135,s*bw*.47,1.321,s)
         for(let j=0;j<3;j++)B(iron,bx-.472+j*.145,crown-.245,s*bw*.471,.111,.092,.045)
       }
     }
   }
   const mx=bx-(patriot?1.29:1.104),base=crown-.121
   const high=roof+(brit?2.06:fr?1.85:tall?1.58:lattice?1.695:patriot?1.265:1.77)
   if(lattice){
     const level=base-.09
     for(const s of both){
       R(grey,[mx-.513,level,.53*s],[mx,high,0],.064,.029)
       R(grey,[mx+.36,level,.478*s],[mx,high,0],.054,.017)
       for(let i=0;i<4;i++){
         const v=i/5,a=1-v,b=a-.2
         R(steel,[mx-.515*a,level+v*(high-level),.51*a*s],[mx+.359*b,level+(v+.2)*(high-level),.484*b*s],.014)
         R(steel,[mx+.368*a,level+v*(high-level),.51*a*s],[mx-.516*b,level+(v+.2)*(high-level),.484*b*s],.014)
       }
     }
   }else{
     const w=patriot?1.427:brit?1.11:integrated?1.018:.916,top=patriot?.837:brit?.586:fr?.486:.359
     loft(grey,mx,base,0,w*1.18,high-base,w,top,top,-.051,.199,iron)
     if(patriot||integrated)for(const s of both){
       B(integrated?steel:light,mx,base+(high-base)*.435,s*(w*.28+top*.22),w*.62,w*.56,.046,matte,0,0,-.174*s)
     }
     if(!brit)for(let l=0;l<4;l++)B(iron,mx+.184,high-.071-l*.061,0,.046,.028,.184)
   }
   if(brit||fr){
     P(iron,mx-.061,high,0,.19,.256,.211)
     S(fr?light:0xced8dd,mx-.061,high+.351,0,fr?.43:.349)
     hoop(steel,mx-.061,high+.351,0,fr?.432:.352,.011,'y',matte)
   }else{
     P(steel,mx,high-.19,0,.894,.036,.008)
     S(red,mx,high+.71,0,.029,.026,.029,lights)
     sweep(mx,high-.046,0,style==='truss'?.488:.348)
   }
   for(let j=0;j<(integrated?1:3);j++){
     const a=high-.39-j*.371,r=.512+j*.173
     slab(steel,mx,a,0,.256,.061,r*2,.057)
     for(const s of both){
       R(steel,[mx,a-.302,0],[mx,a,s*r*.84],.026)
       P(iron,mx,a,s*r,.26,.015,.006)
     }
   }
   // Each crown carries its own platforms and aerials.
   if(tall||style==='tripod'){
     const ext=id==='maya'?.896:.673
     for(const s of both){
       R(steel,[mx-.534,base+.2,s*.465],[mx-.26,high+.074,s*.104],.032)
       R(steel,[mx-.661,base+.611,s*.53],[mx-.337,high+.327,s*.046],.029)
       P(iron,mx-.234,high-.711,s*ext,.745,.017,.006)
       R(steel,[mx-.412,high-.721,0],[mx-.234,high-.711,s*ext],.036)
       R(steel,[mx,base+.161,s*bw*.321],[mx,high+.506,0],.009)
       dome(bx-.983,roof-.046,s*.806,tall?.155:.117)
     }
     P(steel,mx-.334,high-.334,0,.891,.027,.012)
   }
   if(brit||fr){
     for(const s of both){
       B(steel,mx-.141,base+.922,s*.588,.662,.088,.288)
       dome(mx-.169,base+.931,s*.644,brit?.165:.127)
       R(steel,[mx-.14,base+.56,s*.324],[mx-.118,base+.94,s*.71],.033)
     }
   }
   if(integrated){
     for(const s of both){
       B(steel,mx,high-.648,s*.322,.486,.271,.034,matte,0,0,-s*.17)
       R(light,[mx+.014,high-.712,s*.241],[mx+.014,high-.624,s*.707],.025)
       P(iron,mx+.014,high-.634,s*.707,.292,.014,.005)
     }
     P(iron,mx,high-.101,0,.834,.034,.012)
     loft(grey,bx+1.502,y-.033,0,.79,.498,1.132,.656,.773,0,.091,steel)
     mount(bx+1.517,y+.458,0,.452)
   }
   // Distinct single / split / paired exhaust trunks.
   for(const [n,x] of stacks.entries()){
     const h=brit?(n?1.43:1.76):integrated?1.477:fr?1.83:patriot?1.638:1.558
     const l=style==='truss'?1.34:integrated?1.667:1.085
     loft(grey,x,y-.015,0,l+.251,h,1.544,l*.854,1.166,-.191,.195,iron)
     loft(iron,x-.191,y+h,0,l*.865,.154,1.175,l*.818,1.068,-.064)
     for(const s of both){
       if(!integrated){
         const a=x+.017
         for(let j=0;j<4;j++)B(iron,a-.071,y+.294+.056*j,s*(.744-j*.009),l*.611,.026,.034)
         if(n===1||style==='truss')ladder(a+.268,y+.027,s*.783,.962,s)
         B(steel,a-.051,y+.852,s*.695,l*.991,.063,.102)
         B(iron,a-.051,y+.809,s*.69,l*.995,.022,.109)
       }
       for(let j=0;j<6;j++)B(iron,x-.063,y+h*.664+j*.061,s*(.651-j*.007),.568,.035,.025,matte,0,0,-.131*s)
       P(dark,x-.236,y+h+.146,s*.269,.083,.205,.207,matte)
     }
   }
   // Aft hull and aviation deck.
   const cy=back*.5-L*.25,hw=W*.379
   hoop(white,cy,y+.013,0,hw,.018,'y',matte,42)
   line(white,y+.011,back,0,-L*.494,0,.03)
   for(const s of both)line(white,y+.013,cy-.306,s*.29,cy+.306,s*.29,.052)
   if(hang){
     const aft=back+hang*.5,hy=y+(fr||brit?1.211:integrated?1.111:1.06)
     loft(grey,aft,y-.012,0,hang,hy-y,W*.89,hang-.19,W*.747,.064,.158,deck)
     const n=integrated||tall||brit?2:1
     for(let k=0;k<n;k++){
       const z=(k-(n-1)/2)*.848,w=n===1?1.116:.741
       B(iron,back+.003,y+.438,z,.064,.862,w)
       for(let j=0;j<11;j++)B(0x8e9ca4,back-.028+j*.0021,y+.06+j*.076,z,.03,.052,w-.08)
     }
     for(const s of both){
       for(let k=0;k<5;k++){
         B(iron,back+.42+k*.162,y+.514,s*W*.424,.113,.279,.038,matte,0,0,-s*.137)
         B(grey,back+1.414+k*.115,y+.279,s*W*.436,.085,.244,.044,matte,0,0,-s*.147)
       }
       P(steel,back+.348,hy,s*.669,.322,.018)
       S(white,back+.348,hy+.348,s*.669,.119)
     }
     for(const s of both){
       ladder(back+.195,y+.025,s*W*.439,.988,s)
       if(!integrated){
         walk(back+hang*.621,y+.511,s*W*.431,hang*.47,s)
         liferafts(back+hang*.724,y+.606,s*W*.394,3,s)
       }
       R(iron,[back+.264,hy,s*.582],[back+.334,hy+.621,s*.564],.018,.009)
     }
     if(fr||brit){
       loft(grey,back+1.23,hy-.01,0,.911,1.488,.912,.462,.438)
       sweep(back+1.23,hy+1.541,0,.617)
     }else{
       const a=back+.832
       P(steel,a,hy-.03,0,.354,.18,.184)
       S(light,a,hy+.343,0,.181)
       if(!integrated)sweep(a+.564,hy+.034,0,.278)
       else bays(back+1.982,hy+.037,6,7)
     }
   }else{
     bays(back+.761,y+.063,8,8)
     for(const s of both){
       P(grey,-3.337,y,s*.614,.749,.198,.162)
       S(light,-3.337,y+.836,s*.614,.194)
     }
   }
   if(style==='truss'){
     for(const s of both){
       for(let j=0;j<3;j++)R(steel,[-.652+j*.172,y+.185,s*.254],[-.741+j*.172,y+.63,s*.814],.084)
       dome(-1.027,y+.793,s*.684,.11)
     }
     sweep(-2.715,y+1.16,0,.494)
     P(steel,-2.715,y+.877,0,.312,.062,.032)
   }else if(id==='burke'){
     for(const s of both){
       dome(-1.692,y+.218,s*.76,.117)
       walk(-2.271,y+.422,s*.863,1.265,s)
       liferafts(-2.211,y+.527,s*.787,4,s)
       R(iron,[-2.07,y+1.511,s*.329],[-2.057,y+2.061,s*.346],.029)
     }
     mount(-3.206,y+.032,0,.6)
   }else if(patriot){
     for(const s of both){
       dome(-.919,y+.681,s*.744,.184)
       walk(-1.963,y+.442,s*.733,1.091,s)
     }
   }
   if(!brit&&id!=='054'&&id!=='burke'&&id!=='sejong')rotorcraft(cy,y+.013,0,1.156)
   pennant(-L*.494,y,0,integrated||id==='054'?0xc43729:0x284672)
 }


 function jet(x,y,z,a,k,model){
   fixture('固定翼舰载机',x,y,z,true,k,a)
   const c=model===0?0xbac6cc:model===1?0x808b94:0xa4b3bf
   const mono=model===1
   R(c,[-.697,.185,0],[.379,.185,0],mono?.122:.089,.141,paint)
   R(c,[.379,.185,0],[.84,.17,0],.141,.013,paint)
   S(sky,.293,.288,0,.209,.102,.077,window)
   if(mono)R(iron,[-.73,.185,0],[-.61,.185,0],.094,.095)
   for(const s of both){
     prism(c,[[-.477,.038*s],[.296,.05*s],[-.214,.519*s],[-.36,.524*s]],.169,.046)
     prism(c,[[-.722,.067*s],[-.374,.087*s],[-.638,.316*s],[-.795,.316*s]],.189,.019)
     if(!mono){
       R(steel,[-.55,.164,.109*s],[.134,.169,.106*s],.092,.053)
       R(iron,[-.65,.163,.111*s],[-.556,.163,.11*s],.064,.078)
       B(c,-.296,.326,s*.523,.185,.277,.024,paint,.134,0,s*.085)
     }
     quad(steel,[-.72,.2,.119*s],[-.375,.203,.119*s],[-.584,.495,.18*s],[-.699,.512,.18*s])
     S(rubber,-.194,.049,.159*s,.05,.05,.021)
     R(steel,[-.22,.154,.138*s],[-.194,.042,.159*s],.012)
   }
   S(rubber,.414,.052,0,.05,.05,.021)
   R(steel,[.414,.102,0],[.414,.039,0],.014)
   use()
 }
 function flattop(){
   const cn=id==='003',us=id==='ford',gb=id==='queen',inr=id==='vikrant'
   const [L,W,num,X,Z,stops,elevators]={
     '003':[28.4,7.04,'18',-2.76,2.457,
       [[-1,.46,.51],[-.86,.577,.765],[-.51,.786,.874],[-.17,.949,.902],[.26,1,.842],[.46,.669,.742],[.82,.52,.58],[1,.427,.377]],[[.16,1],[-.46,1]]],
     ford:[29.34,7.43,'78',-4.34,2.659,
       [[-1,.49,.558],[-.876,.667,.739],[-.668,.758,.794],[-.342,.929,.919],[.121,1,.956],[.343,.966,.768],[.487,.697,.688],[.911,.503,.497],[1,.381,.414]],[[.205,1],[-.047,1],[-.586,-1]]],
     queen:[26.91,7.11,'Q',2.034,2.13,
       [[-1,.752,.702],[-.828,.947,.934],[-.39,1,.968],[.411,1,.951],[.809,.9,.742],[.897,.815,.486],[1,.649,.187]],[[.005,1],[-.543,1]]],
     vikrant:[25.82,6.41,'R11',-.527,2.119,
       [[-1,.656,.593],[-.63,.769,.726],[-.218,.964,.94],[.293,1,.885],[.438,.878,.819],[.688,.47,.678],[.892,.374,.452],[1,.294,.362]],[[.265,1],[-.422,1]]]
   }[id]
   const half=L/2,w=W/2,d=gb?2.171:inr?1.933:1.878,c=gb?0x555e66:cn?0x59616a:inr?0x626c6f:0x494f56
   grey=cn?0x9ba9b1:us?0x87929a:inr?0x8d999d:0xaeb9bd
   seat=[X+.41,d+.67,Z,.463];size=[L,5.622,W]
   const {breadth}=hull(L*.997,W*.658,d-.222,.633,1.733,true)
   const edge=(t,s)=>{
     const i=stops.findIndex(b=>b[0]>=t)
     if(i<1)return s*w*stops[i===0?0:stops.length-1][s<0?1:2]
     const a=stops[i-1],b=stops[i],j=s<0?1:2
     return w*s*mix(a[j],b[j],(t-a[0])/(b[0]-a[0]))
   }
   const ramp=t=>(inr?.711:gb?.574:0)*max(0,(t-.619)/.381)**2
   for(let i=1;i<stops.length;i++){
     const t=stops[i-1][0],a=stops[i][0]
     const at=(f,s,h)=>[half*f,d+(gb&&s>0?0:ramp(f))+h,edge(f,s)]
     const top=(f,s)=>[half*f,d+(gb&&s>0?0:ramp(f)),0]
     for(const s of both){
       patch(c,6,1,(u,v)=>v?at(mix(t,a,u),s,0):top(mix(t,a,u),s),matte)
       patch(grey,6,1,(u,v)=>at(mix(t,a,u),s,-.217*v))
       patch(tint(grey,.72),6,1,(u,v)=>v?at(mix(t,a,u),s,-.217):[half*mix(t,a,u),d-.22,0])
       for(let b=0;b<6;b++){
         const p=at(mix(t,a,b/6),s,.023)
         R(steel,p,at(mix(t,a,(b+1)/6),s,.023),.025)
         S(i%3?ice:orange,...p,.031,.031,.031,lights)
       }
     }
   }
   if(gb||inr){
     // Faired ski jump. On Queen Elizabeth it is offset to port and has
     // a straight vertical divider alongside the flat starboard apron.
     const start=.619
     for(const s of gb?[0]:both)patch(grey,24,1,(q,j)=>{
       const t=mix(start,1,q),p=s?edge(t,s):0
       return [half*t,d-.223+j*(ramp(t)+.019),p]
     })
     if(gb)patch(grey,24,1,(q,j)=>{
       const t=mix(start,1,q)
       return [half*t,d-.227+ramp(t)*j,edge(t,-1)]
     })
   }
   for(const s of both){
     B(grey,half*s,d-.11,(edge(s,1)+edge(s,-1))*.5,.022,.223,edge(s,1)-edge(s,-1))
     if(s===1&&(gb||inr)){
       const r=gb?0:edge(s,1),l=edge(s,-1)
       B(grey,half,d+ramp(s)*.5-.004,(l+r)*.5,.023,ramp(s),r-l)
       for(let j=0;j<8;j++)B(iron,half+.012,d+ramp(s)*.461,l+(r-l)*(.121+.108*j),.018,.221,.101)
     }
     for(let i=0;i<22;i++){
       const t=-.953+.089*i,b=breadth(t)*s,e=edge(t,s),h=d-.227
       quad(tint(grey,.839),[t*half-.096,h,b],[t*half-.096,h,e],[t*half+.097,h,e],[t*half+.097,h,b])
       if(abs(e-b)>.256){
         for(const q of both)quad(grey,[t*half+q*.081,h+.016,e],[t*half+q*.081,h+.016,b*.85],[t*half+q*.081,h-.673,b*.946],[t*half+q*.081,h-.19,e*.92])
         B(grey,t*half,h-.106,e*.947,.177,.228,.053)
       }
       if(abs(t)<.74){
         B(iron,t*half,h-.398,b*.992,.918,.421,.102)
         for(let j=0;j<4;j++)B(steel,t*half,h-.532+j*.089,b*1.023,.797,.047,.082)
       }
       if(i%3===2){
         const m=t*half,j=e-.104*s
         slab(grey,m,h-.097,j-.131*s,1.112,.16,.736,.11,paint,steel)
         for(let q=0;q<4;q++)R(light,[m-.332+q*.221,h,j],[m-.332+q*.221,h,j+.285*s],.087)
         P(iron,m-.526,h-.066,j,.581,.014,.004)
       }
     }
   }
   // Lift seams with corner hazard hashes and tie-down points.
   for(const [t,s] of elevators){
     const x=t*half,z=edge(t,s)-s*.698
     slab(iron,x,d+.009,z,1.979,.022,1.173,.09,matte)
     slab(steel,x,d+.023,z,1.938,.014,1.128,.089,matte)
     for(let k=-4;k<=4;k++){
       line(orange,d+.037,x+k*.195,z-.523*s,x+k*.195+.096,z-.415*s,.051)
       line(light,d+.037,x+k*.195,z+.487*s,x+k*.195+.096,z+.395*s,.044)
     }
   }
   // Painted guides follow the deck curvature, including the upturned bow.
   function guide(color,a,z,b,v,thick=.046,dash=false,bias=.014){
     const n=dash?29:b>.612?28:1
     for(let i=0;i<n;i++){
       const f=i/n,g=(i+(dash?.55:1))/n,x=mix(a,b,f),q=mix(a,b,g)
       const p=(u,X,s)=>[X*half,d+ramp(X)+bias,mix(z,v,u)+s*thick*.5]
       quad(color,p(f,x,-1),p(f,x,1),p(g,q,1),p(g,q,-1),matte)
     }
   }
   const start=inr?.626:.467,end=inr?-2.04:-2.46,stop=inr?.39:.364
   if(!gb){
     for(const s of both)guide(white,-.981,start+s*.767,stop,end+s*.761,.059)
     guide(orange,-.981,start,stop,end,.073,true,.029)
   }
   if(gb||inr){
     const z=inr?.236:-.959
     guide(white,gb?-.947:.027,z,.997,z,.071,true)
     for(const s of both)guide(white,gb?-.956:.01,z+s*.644,.99,z+s*.644,.067)
     for(const x of [-.7,-.451,-.186,.07,.332]){
       const m=gb?.481:-.34
       hoop(white,half*x,d+.031,m,.648,.021,'y',matte)
       line(white,d+.031,half*x-.276,m,half*x+.276,m,.079)
     }
   }else{
     const tracks=[[.227,-.866,.955,-1.054],[.301,1.031,.95,.55],[-.289,-1.29,.338,-2.548]]
     if(us)tracks.push([-.428,-2.04,.138,-3.189])
     for(const [a,z,b,v] of tracks){
       guide(dark,a,z,b,v,.106,false,.042)
       guide(steel,a,z,b,v,.035,false,.048)
       for(const s of both)guide(white,a,z+s*.25,b,v+s*.226,.038,false,.033)
       line(white,d+.031,a*half,z-.353,a*half,z+.353,.065)
     }
   }
   if(!gb)for(let j=0;j<(us?3:4);j++){
     const x=-L*.397+j*.454
     line(dark,d+.046,x-.144,-.901,x+.164,1.012,.044)
   }
   stencil(quad,num,gb?1.275:inr?.456:.893,(x,y)=>{
     const t=gb?-.861:inr?.766+y/half:.808+y/half
     return [t*half+(gb?y:0),d+ramp(t)+.061,(gb?.612:inr?-.938:-.226)+x]
   })
   // Low-contrast nonskid lanes, parking marks and attachment rings.
   for(let i=0;i<17;i++){
     const t=-.926+i*.097,x=t*half
     if(i%2===0)line(0x656f77,d+.007,x,edge(t,-1)+.038,x,edge(t,1)-.038,.022)
     for(const s of both){
       const z=edge(t,s)
       line(white,d+.019,x-.133,z-s*.234,x+.126,z-s*.234,.039)
       line(white,d+.021,x,z-s*.353,x,z-s*.097,.033)
       for(let j=0;j<3;j++)P(iron,x,d+.006,z-s*(.581+j*.495),.007,.027,.027,matte,6)
     }
   }
   if(!gb){
     for(let j=0;j<7;j++){
       const x=-half+.516+j*.415,z=mix(start,end,(.516+j*.415)/(half*(stop+.981)))
       for(const s of both)line(white,d+.026,x,z+.825*s,x+.099,z+1.024*s,.035)
     }
   }
   for(const s of both){
     for(const t of [-.773,-.281,.064,.551]){
       const x=t*half,z=edge(t,s)+s*.089
       slab(grey,x,d-.092,z,.911,.141,.395,.098,matte,steel)
       R(steel,[x-.313,d-.527,z-s*.438],[x-.312,d-.12,z],.038)
       R(steel,[x+.316,d-.537,z-s*.426],[x+.312,d-.12,z],.038)
       if(t===-.773||t===.551){
         dome(x,d-.065,z,.144)
         P(iron,x+.242,d-.022,z,.609,.012,.005)
       }else{
         for(const a of both)R(steel,[x+a*.284,d,z],[x+.154+a*.292,d+.741,z+.324*s],.017,.007)
       }
     }
   }
   // Compact islands. The British ship has independent forward and aft bridges.
   function island(x,z,l,h,front){
     loft(grey,x,d, z,l,h,1.097,l-.433,.851,.041,.163)
     const t=bridge(x+.18,d+h,z,l*.75,1.047,.225)
     loft(grey,x-.167,t-.019,z,l*.476,.466,.858,l*.358,.66,-.14)
     if(!gb&& !inr)bridge(x-.313,t+.351,z,l*.453,.809,.174)
     if(inr||gb){
       const j=x-l*.31
       loft(grey,j,t-.041,z,.922,.808,.736,.663,.573,-.16,.146,iron)
       B(iron,j-.159,t+.79,z,.718,.134,.592)
       for(let q=0;q<4;q++)B(dark,j-.417+.174*q,t+.865,z,.095,.031,.407)
     }
     const b=x+(inr?.335:gb?.272:-.061),height=t+(gb&&front?1.455:cn?1.673:1.28)
     loft(grey,b,t+.321,z,.823,height-t-.319,.674,.377,.337,-.148)
     if(gb)S(light,b-.14,height+.177,z,.268)
     else sweep(b-.146,height,z,.383)
     for(const s of both){
       const dz=s*.536
       for(let i=0;i<5;i++)B(dark,x+l*.228-.127*i,d+.278,z+dz,.081,.081,.038)
       P(iron,b-.28,height-.319,z+s*.301,.679,.012,.007)
       S(light,b+.39,t+.643,z+s*.316,.15)
       R(steel,[b-.206,height-.417,z],[b-.232,height-.362,z+s*.544],.029)
       if(front)stencil(quad,num,.446,(a,v)=>[x-.47+a*s,d+h*.525+v,z+s*(.557-.12*(.525+v/h))])
     }
     for(let j=0;j<4;j++)P(steel,x+.577+j*.142,t,z+.431,.456+j*.093,.014,.007)
     for(const s of both){
       walk(x-.022,d+h-.082,z+s*.508,l*.835,s)
       ladder(x+l*.242,d+.028,z+s*.551,h-.145,s)
       for(let j=0;j<6;j++)B(iron,x+.303+j*.069,d+.562,z+s*.501,.036,.219,.023)
       R(steel,[b-.118,height-.726,z+s*.214],[b-.111,height-.623,z+s*.637],.031)
       dome(b-.117,height-.656,z+s*.61,.119)
       if(us||cn)B(steel,b-.032,height-.441,z+s*.249,.351,.327,.058,matte,0,0,-s*.211)
       if(us||cn)B(0x526574,b-.034,height-.44,z+s*.275,.291,.274,.036,matte,0,0,-s*.211)
       if(gb)for(let j=0;j<3;j++)B(iron,x-l*.327,t+.182+j*.09,z+s*.348,.461,.053,.04)
     }
     if(us){
       const q=x-.873
       P(steel,q,height-.944,z,.866,.053,.027)
       for(let i=0;i<3;i++)R(steel,[q-.161,height-.421+i*.112,z-.288],[q,height-.421+i*.112,z+.268],.018)
       R(iron,[q,height-.164,z],[b-.141,height+.271,z],.01)
     }
     P(iron,b-.139,height,z,.827,.019,.009)
     S(red,b-.139,height+.827,z,.039,.029,.026,lights)
   }
   island(X,Z,cn?3.211:us?2.759:gb?2.001:4.014,gb?1.379:1.166,true)
   if(gb)island(-3.33,Z,2.364,1.085,false)
   // Deliberately leave the landing strip clear.
   const parks=gb?[[-11.19,1.43],[-9.74,1.58],[-8.31,1.69],[-5.644,2.268],[4.53,2.224],[5.875,2.144],[7.227,2.054]]:
     inr?[[-11.64,-1.133],[-9.93,-1.56],[2.37,1.588],[5.07,1.761],[6.419,1.728]]:
     us?[[-11.378,2.031],[-10.134,2.03],[-8.855,2.068],[-7.568,2.095],[-6.255,2.167],[1.099,2.256],[4.613,2.025],[5.901,1.906]]:
     [[-10.541,1.886],[-9.011,1.938],[-7.657,2.04],[-4.981,2.137],[-.448,2.217],[.979,2.226],[4.011,1.996],[5.36,1.862]]
   for(const [x,z] of parks)jet(x,d+.04,z,z>0?1.029:-1.021,gb?.902:.972,gb?1:cn?0:2)
   rotorcraft(gb?9.2:inr?-7.38:-L*.395,d+.014,gb?1.19:inr?1.626:-1.055,.852)
   for(const p of [-1,1]){
     const x=p*1.42,z=1.32
     B(orange,x,d+.098,z,.395,.118,.19,matte)
     for(const s of both)for(const a of both)S(dark,x+s*.122,d+.063,z+a*.096,.054,.054,.027)
   }
 }


 function submersible(){
   const song=id==='039',us=id==='virginia',rus=id==='borei',nl=id==='walrus'
   const [L,r,crown,sail,len,h,bow,stern]={
     '039':[8.924,.541,.418,1.023,1.652,.825,.602,.366],
     walrus:[8.237,.555,.394,.728,1.069,.813,.498,.314],
     virginia:[10.757,.527,.316,2.505,1.423,.704,.729,.392],
     borei:[12.545,.614,.463,2.849,2.337,.804,.719,.454]
   }[id]
   const half=L*.5,cy=crown-r,color=rus?0x2e373d:nl?0x3a474b:us?0x2f393d:0x30393d
   const radius=t=>t>bow?sqrt(max(0,1-((t-bow)/(1-bow))**2)):t<-stern?.161+.839*sin(PI/2*((1+t)/(1-stern))**1.41):1
   const skin=(t,a,b=0)=>{
     const d=radius(t)*r+b
     return [t*half,cy+cos(a)*d,sin(a)*d]
   }
   size=[L,crown+h+.949,r*2.539]
   seat=[sail,crown-.109,0,.279]
   const tip=t=>t>bow?bow+(1-bow)*sin((t-bow)/(1-bow)*PI*.5):t
   patch((a,b,i,j)=>tint(cos(tau*b)<-.06&&rus?0x75312c:color,.874+.137*((i*7+j*11)%13)/13),96,36,(a,b)=>skin(tip(2*a-1),tau*b),matte)
   for(const s of both){
     patch(iron,43,1,(a,b)=>skin(a*1.653-.803,s*(1.754+b*.027),.004),matte)
     // A pair of recessed inspection plates on the fairwater bow.
     patch(tint(color,.691),7,3,(a,b)=>skin(.51+.12*a,s*(.983+b*.404),.004),matte)
     for(let i=0;i<5;i++)patch(steel,1,1,(a,b)=>skin(.736+a*.014,s*(1.003+.06*i+b*.019),.005),matte)
   }
   for(let i=-6;i<=6;i++)patch(iron,1,32,(a,b)=>skin(i*.128+a*.002,tau*b,.003),matte)
   for(const s of both){
     patch(tint(color,.8),28,1,(a,b)=>skin(a*1.432-.696,s*(1.103+.06*b),.006),matte)
     for(let i=0;i<25;i++){
       const x=L*(i*.022-.293),a=i%6===0?.19:.41
       B(dark,x,crown-.074,s*(.251+r*.06),.102,.043,.018,matte,0,0,-s*a)
     }
   }
   // Long dorsal fairing, forward sail lip and recessed hatches.
   if(rus){
     loft(color,-.284,crown-.153,0,5.944,.272,.884,5.184,.631,-.027,.24,color,matte)
     for(let j=0;j<8;j++)for(const s of both)slab(iron,-2.556+j*.551,crown+.122,.157*s,.433,.019,.282,.076,matte,color)
   }else if(song)loft(color,-.324,crown-.102,0,5.964,.157,.511,5.452,.367,.033,.141,color,matte)
   else{
     for(let j=0;j<5;j++)P(iron,-2.11+j*.917,crown-.035,0,.044,.105,.095,matte)
   }
   const bottom=crown+(rus?.088:song?.024:-.037),top=bottom+h
   const slope=rus?-.367:song?-.24:nl?-.078:-.094
   if(us||rus)S(color,sail+len*.293,bottom-.014,0,len*.364,.231,.224,matte)
   loft(color,sail,bottom-.081,0,len,h+.081,.429,len*(rus?.637:.858),.349,slope,.182,iron,matte)
   const cap=sail+slope
   slab(color,cap,top+.013,0,len*(rus?.644:.857),.049,.366,.15,matte)
   if(song)loft(color,cap+.07,top+.021,0,.987,.176,.348,.906,.291,-.127,.104,color,matte)
   const head=top+(song?.205:.036)
   for(const s of both){
     for(let i=0;i<4;i++)B(dark,cap+i*.083,head-.093,s*.168,.058,.046,.031,matte)
     const fin=us?L*.327:cap+.064,b=us?cy+.064:bottom+h*.475
     const outline=[[fin+.17,.057*s],[fin+.122,.837*s],[fin-.166,.816*s],[fin-.309,.057*s]]
     for(const q of both)quad(color,...outline.map(([x,z])=>[x,b+.027*q,z]),matte)
     for(let j=0;j<4;j++){
       const [x,z]=outline[j],[x1,z1]=outline[(j+1)%4]
       quad(color,[x,b-.027,z],[x,b+.027,z],[x1,b+.027,z1],[x1,b-.027,z1],matte)
     }
   }
   for(let i=0;i<5;i++){
     const x=cap+(i-2)*.134,y=head+[.364,.57,.284,.72,.498][i]
     P(iron,x,head-.023,0,y-head+.033,.028,.026)
     P(dark,x,y-.08,0,.099,.044,.041)
     if(i===3){
       R(steel,[x,y,0],[x+.085,y,0],.029)
       S(0x86b9c2,x+.09,y,0,.009,.024,.024,window)
     }
     if(i%2===1)P(steel,x,y-.191,0,.067,.029,.029)
   }
   // The Dutch boat's four foils make an X. Other boats have cruciform tails.
   const aft=-L*(nl?.381:us?.39:rus?.397:.42),tail=fixture('尾翼',aft,cy,0)
   tail.rotation.x=nl?PI/4:0
   for(const s of both){
     prism(color,[[.421,.048*s],[.126,.723*s],[-.276,.743*s],[-.312,.082*s]],-.046,.091,matte)
     const q=[[.474,.044*s],[.143,.701*s],[-.249,.701*s],[-.33,.026*s]]
     if(rus&&s===1)for(const i of [1,2])q[i][1]*=1.34
     for(const v of both)quad(color,...q.map(([x,y])=>[x,y,.04*v]),matte)
     for(let i=0;i<4;i++){
       const [a,b]=q[i],[c,d]=q[(i+1)%4]
       quad(iron,[a,b,-.04],[a,b,.04],[c,d,.04],[c,d,-.04],matte)
     }
   }
   use()
   moves.push(({steer=0})=>{tail.rotation.y=-steer*.088})
   if(us||rus){
     R(color,[-half+.22,cy,0],[-half-.058,cy,0],.241,.223,matte,24)
     R(dark,[-half-.051,cy,0],[-half-.067,cy,0],.204,.203,matte,24)
     hoop(steel,-half-.062,cy,0,.224,.011)
   }
   const hub=fixture('艉部推进器',-half-(us||rus?.071:.015),cy,0)
   R(iron,[.062,0,0],[-.083,0,0],.087,.041)
   for(let i=0;i<7;i++){
     const a=tau*i/7,point=(q,t,r)=>[q,r*cos(a+t),r*sin(a+t)],m=us||rus?.185:.272
     quad(us||rus?iron:0x92784e,point(0,0,.048),point(.017,.07,m),point(-.041,.648,m),point(-.041,.821,.037),matte)
   }
   moves.push(({travel=0})=>{hub.rotation.x=travel*2.54})
   use()
 }
 function coastal(){
   const nor=id==='skjold',y=nor?.771:.536
   grey=nor?0x7e928e:0x525b45
   if(nor){
     size=[8.228,2.985,2.479]
     seat=[1.047,.993,0,.364]
     for(const s of both)hull(8.228,.631,y,.81,2.32,false,s*.88,true)
     loft(grey,-.218,.268,0,7.416,.477,2.098,7.089,2.211,0,.417,deck)
     loft(grey,-.571,y-.054,0,5.404,.544,2.183,4.437,1.716,-.069,.39)
     loft(grey,.76,y+.451,0,2.112,.299,1.692,1.729,1.448,-.063,.274)
     bridge(.694,y+.716,0,1.485,1.357,.2)
     loft(grey,-.295,y+.986,0,.698,.938,.777,.433,.387,-.098)
     sweep(-.396,y+1.89,0,.273)
     P(iron,-.314,y+1.76,0,.755,.024,.01)
     mount(2.557,y+.013,0,.586)
     for(const s of both){
       R(steel,[-.349,y+1.341,s*.254],[-.573,y+1.917,s*.243],.032,.015)
       R(iron,[-.286,y+1.815,s*.093],[-.471,y+1.728,s*.472],.026)
       R(light,[-.291,y+1.404,s*.204],[-.471,y+1.728,s*.472],.017)
       loft(grey,-1.789,y+.437,.531*s,1.966,.373,.72,1.481,.556,.109,.131,steel)
       for(let j=0;j<3;j++)B(iron,-1.833-j*.148,y+.231,1.005*s,.107,.198,.032,matte,0,0,-s*.445)
       stencil(quad,'P960',.167,(a,b)=>[1.148+s*a,.541+b,s*(1.196-b*.03)])
       R(steel,[-.541,y+1.384,0],[-.497,y+1.432,.624*s],.024)
     }
   }else{
     size=[6.713,2.837,1.721]
     seat=[.819,.769,0,.433]
     hull(6.713,1.721,y,.903,3.276,false,0,true)
     loft(grey,-.149,y-.031,0,4.442,.468,1.466,4.184,1.239,.086,.221)
     bridge(.849,.968,0,1.433,1.177,.388)
     slab(grey,.814,1.489,0,1.812,.091,1.533,.106)
     B(grey,.935,1.247,0,2.144,.454,.284)
     B(iron,1.994,1.257,0,.026,.253,.224)
     B(iron,2.557,.632,0,1.14,.07,.451,matte,.179)
     for(const s of both){
       R(rubber,[-3.131,.476,.768*s],[1.423,.47,.868*s],.063)
       R(rubber,[1.423,.47,.868*s],[3.186,.654,.154*s],.067,.033)
       for(let j=0;j<3;j++)S(iron,-.441-j*.436,.751,s*.689,.073,.073,.032)
       for(let j=0;j<5;j++)B(j%2?0x736b4e:0x39473c,-1.836+j*.841,.766,s*.692,.431,.381,.032,matte,s*.439,0,-s*.241)
       R(iron,[.135,1.532,s*.513],[.053,2.476,0],.031)
       R(iron,[.092,1.894,s*.691],[.097,1.894,0],.024)
       P(iron,.081,1.896,s*.635,.848,.015,.008)
       stencil(quad,'801',.186,(a,b)=>[1.277+s*a,.297+b,.846*s])
     }
     sweep(.034,2.393,0,.391)
     for(const s of both)R(steel,[-3.191,.577,s*.579],[-2.033,.641,s*.674],.035)
     mount(-1.53,.95,0,.432)
   }
 }
 switch(u.type){
   case 'sub':submersible();break
   case 'carrier':flattop();break
   case 'patrol':coastal();break
   default:warship()
 }
 const finish=yard.bake()
 function update(state={}){
   for(const motion of moves)motion(state)
   const {wet=0,night=0,boost=0,action=0}=state
   finish({wet,night,boost,action})
 }
 update()
 return {group,seat,size,update}
}
