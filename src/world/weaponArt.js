import * as T from 'three'
import {sculpt} from './armorySculpt.js'
import {gunByKey} from './armoryData.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// One set of buffers for both cameras. All distances are in the character's
// local units. +X points along the bore and the right palm surrounds (0,0,0).
let library
const iron=0x344250,blue=0x233444,black=0x12191f,steel=0x758694,silver=0xb6c1c6
const brass=0xe7a452,wood=0xa84b25,leather=0x48251b,mint=0x36e7cd,red=0xf34e31
const V=(...xyz)=>new T.Vector3(...xyz)
const {PI,sin,cos}=Math
function makeLibrary(){
 const parts=[],out={}
 function add(g,c,x=0,y=0,z=0,angle=0,grain=0){
   if(g.index)g=g.toNonIndexed()
   g.rotateZ(angle).translate(x,y,z)
   const p=g.attributes.position,col=new T.Color(c),rgb=new Float32Array(3*p.count)
   for(let i=0;i<p.count;i++){
     const a=p.getX(i),b=p.getY(i),d=p.getZ(i)
     const f=grain?1+.125*sin(480*d+17*a+sin(38*b))+.097*cos(309*b+10*a+sin(92*d)):1
     rgb[3*i]=col.r*f;rgb[3*i+1]=col.g*f;rgb[3*i+2]=col.b*f
   }
   g.setAttribute('color',new T.BufferAttribute(rgb,3))
   parts.push(g)
 }
 const box=(c,x,y,z,l,h,w,r=0,a=0)=>add(r?new RoundedBoxGeometry(l,h,w,1,r):new T.BoxGeometry(l,h,w),c,x,y,z,a,c===wood)
 const rod=(c,x,y,len,r,s=r,z=0,n=16)=>add(new T.CylinderGeometry(s,r,len,n),c,x,y,z,-PI/2,c===wood)
 const pin=(c,x,y,z,r,depth)=>add(new T.CylinderGeometry(r,r,depth,10).rotateX(PI/2),c,x,y,z)
 function loop(c,points,width){
   const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
   add(new T.TubeGeometry(path,16,width,8,false),c)
 }
 function bake(key){
   const g=mergeGeometries(parts)
   g.computeBoundingBox();g.computeBoundingSphere()
   out[key]=g;parts.length=0
 }
 // Bat profile. The ridged wrap follows a single helix across the handle.
 const bat=[[-.18,.035],[-.174,.048],[-.154,.05],[-.142,.044],[-.136,.032],[-.126,.028],
   [.17,.029],[.28,.035],[.46,.052],[.65,.069],[.76,.074],[.997,.074],[1.03,.07],[1.05,.059],[1.058,.041]]
 for(let j=1;j<bat.length;j++){
   const [a,r]=bat[j-1],[b,s]=bat[j]
   rod(j<6?brass:j===6?black:wood,.5*(a+b),0,b-a,r,s,0,28)
 }
 const spiral=[]
 for(let i=0;i<=110;i++)spiral.push([-.126+.291*i/110,.029*cos(.57*i),.029*sin(.57*i)])
 add(new T.TubeGeometry(new T.CatmullRomCurve3(spiral.map(p=>V(...p))),176,.004,5),blue)
 rod(brass,.184,0,.012,.032);rod(blue,.853,0,.114,.076)
 for(const x of [.782,.816,.921])rod(brass,x,0,.011,.0768)
 for(let i=0;i<12;i++){
   const a=2*PI*i/12
   add(new T.BoxGeometry(.039,.002,.022).rotateY(.49).rotateX(a),mint,.866,.076*cos(a),.076*sin(a))
 }
 rod(leather,1.059,0,.004,.035)
 bake('bat')
 function triggerGuard(x,y){
   loop(blue,[[x-.058,y+.011,0],[x-.053,y-.038,0],[x+.02,y-.048,0],
     [x+.056,y-.041,0],[x+.063,y+.026,0]],.009)
   pin(steel,x-.043,y+.039,0,.009,.088)
 }
 // Semi-automatic. Receiver, captured barrel and lower rail stay in place.
 box(blue,-.006,-.007,0,.106,.227,.077,.017,-.203)
 box(black,-.009,-.013,0,.089,.185,.083,.014,-.203)
 for(let i=0;i<10;i++){
   const d=.015*(i-4.5)
   box(iron,d*.201-.01,d-.015,0,.081,.005,.085,0,-.063)
 }
 pin(brass,-.008,-.016,0,.019,.089);pin(blue,-.008,-.016,0,.013,.09)
 box(blue,.121,.101,0,.388,.045,.085,.009)
 box(black,.217,.078,0,.164,.019,.068,.003)
 for(let i=0;i<5;i++)box(iron,.163+.029*i,.065,0,.016,.01,.072)
 box(iron,-.054,.093,0,.085,.026,.073,.008,-.07)
 box(steel,.058,.094,-.043,.084,.016,.009,.004)
 pin(iron,.032,.063,0,.012,.084)
 triggerGuard(.083,.047)
 rod(black,.23,.162,.353,.035);rod(steel,.377,.162,.028,.036)
 rod(iron,.406,.162,.004,.029);rod(0x030508,.408,.162,.001,.022)
 rod(brass,.122,.163,.1,.031)
 bake('pistol')
 // The top ejection port is open over the chamber. Leave the sight line clear.
 box(iron,.001,.164,0,.157,.083,.096,.01)
 box(iron,.271,.164,0,.209,.083,.096,.01)
 box(iron,.122,.163,-.041,.103,.078,.012,.005)
 box(blue,.12,.135,.032,.103,.025,.026,.005)
 for(const side of [-1,1]){
   for(let i=0;i<10;i++)box(black,(i<6?-.059:.21)+i*.02,.162,.048*side,.008,.059,.003,0,-.23)
   box(steel,.272,.189,.046*side,.18,.003,.003)
   box(black,-.036,.216,.022*side,.049,.031,.025,.004)
   rod(0xb8ffd8,-.061,.224,.003,.0044,.0044,.022*side,10)
 }
 box(black,-.035,.205,0,.058,.011,.076,.004)
 box(blue,.341,.213,0,.038,.02,.014,.003)
 rod(mint,.342,.224,.034,.0058)
 box(black,-.078,.164,0,.006,.051,.055,.003)
 for(let i=0;i<4;i++)box(iron,-.082,.149+i*.01,0,.003,.004,.044)
 bake('slide')
 box(iron,-.011,-.038,0,.076,.197,.054,.009,-.203)
 box(black,-.033,-.128,0,.11,.023,.087,.006,-.103)
 box(brass,-.032,-.119,0,.104,.006,.082,0,-.103)
 rod(brass,.002,.064,.075,.018)
 bake('mag')
 loop(brass,[[0,.018,0],[-.005,0,0],[.003,-.019,0],[.012,-.022,0]],.007)
 bake('trigger')
 // Pump-action. Oiled walnut, checkered grip, lined recoil pad and vent rib.
 box(wood,-.2,.031,0,.347,.128,.104,.029,.207)
 box(wood,-.012,-.006,0,.103,.179,.089,.021,-.26)
 box(leather,-.369,-.006,0,.044,.161,.111,.012,.082)
 box(black,-.389,-.01,0,.028,.169,.116,.012,.082)
 for(let i=0;i<6;i++)box(blue,-.404-.0018*i,-.069+.021*i,0,.004,.007,.086,0,.082)
 box(black,-.231,.104,0,.209,.045,.094,.021,.189)
 pin(brass,-.126,.032,0,.013,.108)
 box(blue,.042,.119,0,.178,.145,.121,.018)
 box(blue,.265,.12,0,.183,.144,.121,.017)
 box(blue,.15,.119,-.034,.112,.131,.05,.009)
 box(iron,.15,.069,0,.123,.054,.111,.01)
 box(black,.153,.146,0,.09,.065,.103,.007)
 rod(steel,.153,.148,.094,.022,.022,.029)
 for(const s of [-1,1]){
   box(steel,.266,.103,.06*s,.098,.003,.003)
   box(brass,.281,.115,.061*s,.036,.005,.003)
   pin(steel,.041,.12,s*.061,.008,.004)
 }
 triggerGuard(.09,.041)
 rod(iron,.785,.156,.932,.039,.036,0,24)
 rod(black,1.239,.156,.03,.038);rod(steel,1.252,.156,.003,.032)
 rod(0x030509,1.254,.156,.003,.027)
 rod(blue,.698,.066,.739,.035)
 rod(steel,1.074,.066,.038,.035,.033)
 for(let i=0;i<3;i++)rod(black,1.06+.01*i,.066,.004,.036)
 box(blue,1.031,.121,0,.047,.144,.077,.009)
 box(black,.616,.2,0,1.166,.009,.028,.002)
 for(let i=0;i<10;i++)box(iron,.346+i*.093,.19,0,.023,.017,.018)
 box(black,.062,.196,0,.088,.02,.072,.004)
 for(const side of [-1,1]){
   box(black,.056,.212,.023*side,.044,.028,.021,.003)
   rod(0xe3ffd1,.033,.218,.003,.0036,.0036,.022*side,8)
 }
 box(blue,1.172,.207,0,.048,.012,.018,.003)
 rod(red,1.17,.218,.042,.006)
 bake('shotgun')
 rod(wood,.535,.066,.336,.065,.065,0,24)
 for(let i=0;i<13;i++)rod(leather,.404+i*.022,.066,.008,.066)
 for(const x of [.377,.694])rod(brass,x,.066,.014,.066)
 for(const side of [-1,1])box(steel,.367,.096,side*.044,.202,.023,.012,.003)
 bake('pump')
 rod(red,0,0,.113,.026);rod(black,.057,0,.002,.022)
 rod(brass,-.049,0,.026,.027);rod(brass,-.064,0,.006,.03)
 bake('shell')
 // Faceted luminous jets surround a short white-hot core.
 for(let i=0;i<9;i++){
   const angle=2*i*PI/9,d=.055+.026*sin(i*4.5)
   const l=.13+.096*absSin(i*32),p=new T.OctahedronGeometry(1)
   p.scale(l*.5,.021,.028).rotateZ(.44).rotateX(angle)
   add(p,i%2?0xff9831:0xffc762,l*.48,d*.71*cos(angle),d*.71*sin(angle))
 }
 add(new T.OctahedronGeometry(1,1).scale(.163,.053,.053),0xfff7cb,.154)
 bake('flash')
 // Each prop has a separate outline. Socket positions stay in the character
 // rig's coordinates so changing props cannot shift the holding hand.
 const charcoal=0x282c30,phosphate=0x46494a,olive=0x485044,bronze=0x72512d
 function duplicate(key,paint){
   const g=out[key].clone()
   if(paint){
     const v=g.attributes.color,tmp=new T.Color()
     for(let i=0;i<v.count;i++){
       tmp.fromBufferAttribute(v,i)
       if(tmp.r>tmp.b*1.6&&tmp.r>.03)tmp.setHex(paint)
       v.setXYZ(i,tmp.r,tmp.g,tmp.b)
     }
   }
   parts.push(g)
 }
 for(const name of ['G17','92FS','P226','M1911']){
   const old=name==='M1911',full=name==='92FS',flat=name==='G17'
   duplicate('pistol')
   for(const s of [-1,1]){
     const cover=old?wood:full?charcoal:flat?black:phosphate
     box(cover,-.014,-.017,s*.043,.088,.176,.015,.006,-.201)
     for(let i=0;i<9;i++)box(old?leather:charcoal,-.026+i*.0022,-.071+i*.013,s*.051,.063,.004,.003,0,old?.213:0)
     if(!flat){
       for(const x of [-1,1])pin(steel,-.013+.015*x,-.014+.065*x,.052*s,.006,.004)
       box(phosphate,.017,.096,.052*s,.071,.012,.012,.003,.162)
     }
   }
   if(old||full)pin(phosphate,-.084,.161,0,.025,.057)
   if(!old)box(charcoal,.23,.074,0,flat?.129:.185,.023,.081,.006)
   bake(name)
   if(full){
     box(steel,.014,.163,0,.184,.084,.091,.01)
     for(const s of [-1,1])box(steel,.241,.142,s*.04,.29,.048,.016,.004)
     box(charcoal,-.039,.212,0,.053,.027,.061,.007)
     box(black,.356,.193,0,.019,.035,.031)
   }else duplicate('slide')
   for(const z of [-.05,.05])for(let j=0;j<(old?10:6);j++)
     box(black,-.051+j*(old?.009:.014),.165,z,.005,.067,.005,0,old?-.201:0)
   if(name==='P226')box(charcoal,.267,.193,0,.19,.026,.088,.009)
   bake(name+'-top')
 }
 duplicate('shotgun',0x935429);box(leather,-.213,.094,0,.164,.047,.103,.011,.2);bake('M870')
 duplicate('shotgun',charcoal);box(black,-.003,-.082,0,.098,.175,.092,.021,-.284)
 box(charcoal,.064,.201,0,.315,.042,.101,.01);bake('M3')
 duplicate('pump',charcoal);box(black,.529,.059,0,.389,.084,.143,.019)
 for(let i=0;i<8;i++)box(phosphate,.408+i*.035,.059,0,.013,.089,.148,.007)
 bake('M3-fore')
 for(const name of ['MP5','UZI','P90','QBZ-95','FAMAS','M4','AK-74','SG 550']){
   const p90=name==='P90',mp=name==='MP5',uzi=name==='UZI',french=name==='FAMAS',ch=name==='QBZ-95'
   const ak=name==='AK-74',sg=name==='SG 550',bull=p90||french||ch
   const end=p90?.894:uzi?.801:mp?.792:ch?.736:ak?.625:sg?.753:french?.71:.739
   const accent=ak?wood:sg?olive:charcoal
   const back=uzi?-.234:mp?-.57:bull?-.438:ak?-.614:-.541
   const hand=uzi?.309:mp?.334:p90?.175:.335
   box(charcoal,.121,.122,0,.436,.124,.1,.012)
   box(accent,-.015,-.016,0,.085,.182,.081,.013,-.226)
   triggerGuard(.086,.043)
   if(p90){
     box(olive,.065,.102,0,.989,.134,.119,.043)
     box(olive,-.291,.018,0,.277,.19,.115,.043,.264)
     loop(olive,[[-.304,-.028,0],[-.218,-.117,0],[-.076,-.119,0],[.051,-.039,0],[.247,-.085,0],[.366,.094,0]],.044)
     box(charcoal,.529,.254,0,.303,.055,.107,.015)
     for(const x of [.429,.651])box(black,x,.219,0,.041,.082,.077,.003)
   }else if(bull||ak||mp){
     box(accent,back*.51,.099,0,-back+.027,bull?.16:.122,.103,.025,bull?0:.143)
     if(ak||mp)box(accent,back+.11,.046,0,.223,.122,.109,.024,.299)
     box(black,back,.061,0,.044,.211,.12,.012,.011)
   }else if(!uzi){
     rod(charcoal,back/2,.135,-back,.043)
     box(black,back,.048,0,.053,.225,.097,.009)
     if(sg)box(olive,back*.54,.012,0,-back,.042,.077,.012,.348)
     else{
       box(phosphate,back+.147,.11,0,.276,.091,.088,.014)
       box(black,back+.129,.044,0,.324,.073,.089,.016,.443)
     }
   }else{
     box(phosphate,.167,.152,0,.735,.135,.129,.008)
     box(black,-.121,.088,0,.169,.069,.116,.013)
     box(iron,-.021,.226,0,.128,.028,.063,.008)
   }
   box(accent,(hand+end)*.5,mp?.126:.123,0,end-hand,.121,.112,.019,mp?.086:0)
   rod(phosphate,(end+.98)/2,.155,.98-end,.022)
   rod(black,.956,.155,.088,.034);rod(iron,.99,.155,.014,.035);rod(black,1,.155,.009,.022)
   for(let i=0;i<(ak?3:9);i++)box(black,hand+.029+i*(end-hand-.055)/(ak?2:8),ak?.161:.12,0,.013,ak?.026:.071,.114,.003)
   for(const z of [-.055,.055]){
     box(phosphate,.154,.141,z,.15,.023,.01)
     for(let i=0;i<3;i++)pin(black,.026+i*.118,.083,z,.009,.01)
   }
   if(ch||french){
     const x0=french?-.258:-.09,x1=french?.684:.416
     box(charcoal,(x0+x1)*.5,.278,0,x1-x0,.043,.059,.009)
     for(const x of [x0+.049,x1-.052])box(black,x,.223,0,.067,.113,.06,.009,x>0?.259:-.259)
     if(ch)box(black,.325,.022,0,.071,.136,.069,.012,.34)
   }else if(!p90&&!uzi){
     if(ak||mp||sg){
       rod(phosphate,.331,.193,.653,.031)
       box(iron,end-.003,.201,0,.035,.103,.057,.006)
       if(ak)box(phosphate,.871,.2,0,.027,.121,.039,.003)
     }else{
       for(let i=0;i<16;i++)box(phosphate,.006+i*.021,.194,0,.014,.019,.066)
       box(black,.673,.221,0,.041,.101,.044,.006)
       box(black,.611,.222,0,.151,.025,.043,.006,.652)
     }
     box(black,.021,.226,0,.059,.051,.056,.007)
   }
   bake(name)
   if(p90){
     box(bronze,0,0,0,.917,.053,.089,.014)
     for(let i=0;i<21;i++)box(0x997447,i*.039-.391,.001,0,.017,.03,.09)
   }else{
     const curve=ak?.52:mp?.361:uzi?0:.172
     for(let j=0;j<6;j++){
       const a=j/5
       box(ak?0x713a26:charcoal,curve*a*a*.127,.103-a*(mp?.298:.232),0,mp||uzi?.073:.109,.062,.075,.008,curve*a)
       for(const s of [-1,1])box(ak?leather:phosphate,curve*a*a*.127+.021*s,.103-a*(mp?.298:.232),0,.01,.058,.079,.002,curve*a)
     }
   }
   bake(name+'-mag')
 }
 out.rifle=out.M4
 out.loader=out['M4-mag']
 // Only retain a few custom profiles. All poses share the same vertex formats,
 // and Three can re-upload a disposed buffer if still held by a live pickup.
 const extra=new Map(),kit={add,rod,box,loop,pin,triggerGuard}
 let bytes=0
 out.profile=key=>{
   if(out[key])return out[key]
   if(extra.has(key)){
     const g=extra.get(key)
     extra.delete(key);extra.set(key,g)
     return g
   }
   const part=key.endsWith('-mag')?'mag':key.endsWith('-top')?'slide':'body'
   const a=gunByKey.get(part==='body'?key:key.slice(0,-4))
   if(!a)throw new Error('Unknown equipment: '+key)
   sculpt(a,part,kit);bake(key)
   const g=out[key]
   delete out[key]
   g.name=key
   g.userData.vertexBytes=Object.values(g.attributes).reduce((sum,b)=>sum+b.array.byteLength,0)
   extra.set(key,g);bytes+=g.userData.vertexBytes
   while(bytes>6800000&&extra.size>3){
     const id=extra.keys().next().value,evicted=extra.get(id)
     bytes-=evicted.userData.vertexBytes;extra.delete(id);evicted.dispose()
   }
   return g
 }
 return out
}
const absSin=t=>Math.abs(sin(t))
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.315,metalness:.53})
const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.12})
const fire=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
export const weaponShape=key=>(library??=makeLibrary()).profile(key)
export function weaponPiece(parent,key){
 const geometry=weaponShape(key)
 const m=new T.Mesh(geometry,key==='flash'?fire:['slide','trigger','mag','shell'].includes(key)?metal:matte)
 m.name='Equipment · '+key
 m.castShadow=m.receiveShadow=key!=='flash'
 parent.add(m)
 return m
}
