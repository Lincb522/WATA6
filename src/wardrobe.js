import {modelCache} from './fleetCache.js'
import {cockpit} from './roadCustom.js'
import * as T from 'three'
import {atelier} from './roadFleet.js'
import {PI,tau,cos,sin,mix,smooth,seedRandom} from './model.js'

const navy=0x172740,cream=0xfff5dc,black=0x18191e,steel=0xc7d4d8,gold=0xffbd42,scarlet=0xdd291b
const cloth='cloth',trim='trim',metal='metal',lens='lens',coat='coat'
const both=[-1,1]
export const gripTargets={},footTargets={}
for(const [id,[,,grip,foot]] of Object.entries(cockpit)){
  gripTargets[id]=grip;footTargets[id]=foot
}
function fitControls(ids,hand,foot){
  for(const id of ids.split(' ')){
    gripTargets[id]=hand;footTargets[id]=foot
  }
}
fitControls('trawler lifeboat ferry paddle clipper hover kayak trimaran cargo icebreaker',[.482,1.236,.282],[.31,.67,.219])
fitControls('j35 f35 biplane floatplane airliner cargojet tiltrotor autogyro canard flyingwing rescue solar capsule starliner probe sailship interceptor saucer',[.38,1.236,.424],[.31,.67,.219])
fitControls('moonbuggy crawler hopper drill',[.42,1.382,.302],[.43,.68,.24])
const cuts={
  // cut, headwear, base fabric, accent, eyewear
  superbike:['racer','helmet',0x114dd5,0x49dbf4,'sport'],
  sidecar:['post','leather',0x456243,0xebab54],
  quad:['racer','helmet',0x314a39,0xe4ee23,'sport'],
  buggy:['racer','dome',0x8f5322,0xffce2c,'sport'],
  muscle:['biker','tuft',0x402524,0xf88716,'aviator'],
  pickup:['western','western',0x275685,0xd13528,'aviator'],
  van:['resort','sun',0x0b9288,0xffc545,'aviator'],
  semi:['western','peak',0x842323,0xfab133,'aviator'],
  kart:['racer','helmet',0xcb1438,0xf5f0e2,'sport'],
  vintage:['pioneer','leather',0x423626,0xf3e5b3],
  trawler:['rain','bucket',0xffbd17,0x3e4a34],
  lifeboat:['life','dome',0xff5912,0xf6eada],
  ferry:['naval','officer',0x0a2848,0xffdc6e],
  paddle:['pilot','sun',0x982527,0xffbc33],
  clipper:['sailor','bandana',cream,0x254063],
  hover:['pilot','comms',0x45615c,0xfad41b],
  kayak:['life','dome',0xe0351e,0x52abe7],
  trimaran:['rain','peak',cream,0x233d60,'sport'],
  cargo:['life','dome',0xf9731d,0xffdc1a],
  icebreaker:['polar','hood',0xcc3033,cream,'sport'],
  biplane:['pioneer','leather',0x8b502d,0xfee0b2],
  floatplane:['resort','peak',0x009c9c,0xffc125,'aviator'],
  airliner:['pilot','officer',0x102744,0xffdc82,'aviator'],
  cargojet:['pilot','comms',0x416254,0xaabb87],
  tiltrotor:['pilot','helmet',0x444a61,0xe96822,'sport'],
  autogyro:['pioneer','leather',0x775638,0xe3c786],
  canard:['racer','helmet',0xf4291b,0xfece31,'aviator'],
  flyingwing:['racer','helmet',0x242932,0x838994,'sport'],
  rescue:['pilot','comms',0xe12c1d,0xf9bd41],
  solar:['pilot','dome',cream,0x4c8ae3,'sport'],
  capsule:['space','pressure',0xf0a901,cream],
  starliner:['space','pressure',0x182844,0xecbd6f,'aviator'],
  probe:['space','pressure',0xa6d9ec,0x1844aa],
  sailship:['space','pressure',0xf5f1de,0xbc853d],
  interceptor:['space','pressure',0x232634,0xdd4325,'sport'],
  saucer:['space','pressure',0x80cca5,0xabefbf,'diving'],
  moonbuggy:['space','pressure',0xe64c26,0xffe499,'sport'],
  crawler:['space','pressure',0xde9420,0x252f37],
  hopper:['space','pressure',0x4f89b9,cream],
  drill:['space','pressure',cream,0x11b9bf],
  chopper:['biker','crest',0x17191c,0xe42416,'aviator'],
  roadster:['resort','tuft',0x138d98,0xfcd57e,'aviator'],
  rally:['racer','peak',0xd28d42,black,'sport'],
  formula:['racer','helmet',0xce1c25,cream,'sport'],
  vespa:['post','dome',0x264e8b,0xe03232],
  plane:['pilot','officer',navy,cream,'aviator'],
  glider:['pilot','officer',cream,navy],
  j35:['pilot','helmet',0x273e64,0x88c4e3,'sport'],
  f35:['pilot','helmet',0x516352,0x222935,'sport'],
  jet:['pilot','helmet',0x384d40,0x978765,'sport'],
  heli:['pilot','comms',0xdb5913,0x354544],
  shuttle:['space','pressure',cream,0x5285cf],
  starship:['space','pressure',0xf1f4fa,0x161d2d],
  rocket:['space','pressure',0xf27319,cream],
  rover:['space','pressure',0xe5dfce,0xc52829],
  speedboat:['life','tuft',0xd32f1d,cream,'sport'],
  jetski:['life','peak',0xff931a,0x152737,'sport'],
  liner:['pilot','officer',cream,navy,'aviator'],
  destroyer:['naval','officer',0x253441,cream],
  carrier:['naval','officer',navy,gold,'aviator'],
  sail:['sailor','sailor',cream,navy],
  catamaran:['sailor','sun',navy,cream,'aviator'],
  tug:['naval','officer',0x1a3142,0xe89e3b],
  sub:['dive','hood',0x1c303d,0xfed034,'diving'],
  balloon:['pioneer','leather',0x7b4829,0xf9dfa8],
  blimp:['pioneer','leather',0x432924,0xdb8343]
}

function textile(tropical){
  const n=tropical?320:96,d=new Uint8Array(n*n*4),rng=seedRandom(932)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const idx=(j*n+i)*4
    const weave=242+6*sin((i+j)*PI*.5)+6*cos((i-j)*PI*.5)+12*(rng()-.5)
    d[idx]=d[idx+1]=d[idx+2]=weave
    if(tropical){
      // Seamless hibiscus repeat. Irregular petals, pollen centres and long
      // veined leaves are sampled in cloth space, so the print follows folds.
      let color=0x0b8a95
      for(const [x,y,a,w,h,c] of [[.17,.59,.4,.09,.29,0x235664],[.81,.66,-.86,.08,.33,0x91d4a4],[.27,.78,1.03,.081,.35,0x76ad71],[.47,.18,-.8,.11,.35,0x0f605a],[.77,.03,-.75,.063,.25,0x96dcad]]){
        const s=i/n-x-Math.round(i/n-x),t=j/n-y-Math.round(j/n-y)
        const v=(s*sin(a)+t*cos(a))/h,u=(s*cos(a)-t*sin(a))/w+.18*v*v
        if(Math.abs(v)<1&&Math.abs(u)<1-v*v){
          color=Math.abs(u)<.05||Math.abs(sin(19*v-2.8*Math.abs(u)))<.107?0xffdf8f:c
        }
      }
      for(const [x,y,r,phase,c] of [[.253,.263,.24,.74,0xff7953],[.667,.714,.238,.25,0xffe5a9],[.94,.185,.121,.42,0xffca62],[.086,.89,.11,.9,0xff8962]]){
        const s=i/n-x-Math.round(i/n-x),t=j/n-y-Math.round(j/n-y)
        const q=Math.hypot(s,t)/r,a=Math.atan2(s,t)+phase+.56*q
        if(q<.51+.49*(.5+.5*cos(5*a))**.273){
          color=q<.135?0xffdc36:q<.372+.084*sin(21*a)?0xbc3732:sin(25*a)>.94?cream:c
        }
      }
      d[idx]=((color>>16)&255)*weave/255
      d[idx+1]=((color>>8)&255)*weave/255
      d[idx+2]=(color&255)*weave/255
    }
    d[idx+3]=255
  }
  const tex=new T.DataTexture(d,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(tropical?5:18,tropical?2:7)
  if(tropical)tex.colorSpace=T.SRGBColorSpace
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
function fabrics(){
  const grain=textile(false)
  const fabric=(roughness,metalness,props={})=>{
    const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness,metalness,...props})
    m.userData.edge=true
    return m
  }
  return {
    cloth:fabric(.744,.017,{map:grain,bumpMap:grain,bumpScale:.00072}),
    coat:fabric(.407,.083,{bumpMap:grain,bumpScale:.00055}),
    trim:fabric(.5,.061),metal:fabric(.226,.82),
    lens:fabric(.098,.517,{envMapIntensity:1.73}),
    visor:fabric(.124,.34,{transparent:true,opacity:.244,depthWrite:false,forceSinglePass:true})
  }
}

// These sections follow the down, with enough ease for the moving wing roots.
const torso=[
  [1.088,-.342,.261,.393],[1.109,-.345,.279,.42],[1.172,-.36,.32,.499],
  [1.238,-.365,.341,.538],[1.354,-.354,.354,.563],[1.412,-.331,.346,.545],
  [1.471,-.294,.322,.5],[1.521,-.236,.294,.459],[1.571,-.173,.259,.397],
  [1.622,-.104,.229,.337],[1.669,-.048,.201,.269],[1.723,-.009,.183,.226],
  [1.769,.002,.167,.204],[1.808,-.008,.16,.194]
]
function fit(y,a,h=0){
  let i=1
  while(i<torso.length-1&&y>torso[i][0])i++
  const p=torso[i-1],q=torso[i],t=(y-p[0])/(q[0]-p[0])
  const fold=.0029*sin(13*a+3*y)+.0018*cos(19*a-14*y)+.0016*sin(62*y+a*2.4)
  return [mix(p[1],q[1],t)+(mix(p[3],q[3],t)+h+fold)*cos(a),y,(mix(p[2],q[2],t)+h+fold)*sin(a)]
}
const sweep=(n,f)=>Array.from({length:n+1},(_,j)=>f(j/n))
function jacket(g,m,id,[style,hat,color,accent]){
  const b=atelier(g,m),formal=hat==='officer',space=style==='space',sport=style==='life'
  const leather=style==='biker'||style==='pioneer',resort=style==='resort'
  const hem=1.106,neck=1.752
  b.sheet(resort?'silk':leather?coat:cloth,resort?0xffffff:color,96,55,(u,v)=>fit(mix(hem,neck,v),tau*(u-.5)),true)
  function band(y,w,c,p=.006){
    b.sheet(trim,c,72,4,(u,v)=>fit(y+w*(v-.5),u*tau,p+.004*sin(v*PI)),true)
  }
  const cord=(c,y,r,ease=.004,k=trim)=>b.path(k,c,sweep(48,u=>fit(y,u*tau,ease)),r,51,7)
  const lapel=(a,y,d=.018)=>fit(y,a,d)
  band(hem+.016,.032,leather?black:color)
  cord(leather?0xb69873:accent,hem+.029,.0027,.012)
  if(style==='sailor')for(let i=0;i<7;i++)band(1.18+i*.068,.024,accent)
  if(!resort){
    b.path(trim,formal?color:black,sweep(22,u=>fit(mix(hem,neck,u),0,.004)),.012,26)
    b.path(metal,formal?gold:steel,sweep(22,u=>fit(mix(hem,neck,u),0,.016)),.0038,26)
    b.box(metal,steel,fit(1.536,0,.025),[.012,.04,.015],.004,[0,0,.32])
  }
  // Folded collars and shoulder boards stay attached to the moving torso.
  band(1.74,.065,space?black:leather?color:resort?0x119ba3:accent,.016)
  cord(space?steel:leather?0xba8b5a:accent,1.77,.005,.022)
  for(const s of both){
    if(formal||leather||resort||style==='post'||style==='sailor'){
      const point=(u,v)=>{
        const y=1.52+.235*u-.053*sin(PI*u)*v
        const a=s*mix(.099+.476*u,.106+.964*u+.32*sin(PI*u),v)
        return lapel(a,y,.018+.013*v)
      }
      const c=resort?0x117f83:style==='sailor'?accent:style==='pioneer'?0xe8c695:color
      b.sheet(leather?coat:trim,c,16,10,point,s<0)
      b.path(trim,leather?0xb18760:resort?cream:accent,sweep(18,u=>point(u,1)),.0032,21)
      if(style==='biker'||formal){
        b.ball(metal,formal?gold:steel,point(.442,.897),[.011,.012,.012],null,10)
      }
    }
    if(formal||style==='biker'){
      b.sheet(coat,black,10,8,(u,v)=>fit(1.623+.094*u,s*(.815+.97*v),.019))
      for(let i=0;i<4;i++){
        const f=s*(.969+i*.207)
        if(formal)b.path(trim,gold,sweep(8,u=>fit(1.633+.075*u,f,.025)),.008,8)
        else for(const y of [1.648,1.688]){
          const a=fit(y,f,.024)
          b.rod(metal,steel,a,[a[0]+.011,a[1]+.037,a[2]+s*.021],.013,.0013,8)
        }
      }
      for(let j=0;j<5;j++){
        const y=1.194+j*.073
        b.ball(metal,formal?gold:steel,fit(y,s*.276,.012),[.011,.014,.014],null,10)
      }
      if(style==='biker'){
        b.path(metal,steel,sweep(9,u=>fit(1.461+.108*u,s*(.473+.494*u),.013)),.006,11)
        b.ring(metal,steel,fit(1.544,s*.881,.022),.016,.003,[0,-s*.58,0],16)
      }
    }
    if(formal||style==='racer'||style==='pilot'){
      const p=fit(1.586,s*.511,.024)
      for(let i=0;i<3;i++)b.box(trim,[scarlet,0x2874b6,gold][i],[p[0]+.004*(1-i),p[1],p[2]+s*.021*i],[.012,.024,.02],.002,[0,-s*.47,0])
      b.path(metal,gold,sweep(8,u=>fit(1.617+.011*u,s*(.42+.366*u),.02)),.006,8)
    }
    if(sport||space||style==='racer'||style==='dive'||hat==='helmet'||hat==='comms'){
      const panel=(u,v,h=.019)=>fit(1.17+.548*u,s*(.136+v*(.933+.116*sin(u*PI))),h+.027*sin(PI*v))
      b.sheet(boatFinish(style),color,33,14,panel)
      for(const v of [0,1])b.path(trim,accent,sweep(28,u=>panel(u,v)),.008,28)
      if(space){
        b.path(metal,steel,sweep(17,u=>fit(1.356+.243*u,s*(.619+.38*u),.077)),.024,17)
        for(let i=0;i<9;i++){
          const u=i/9,p=panel(.353+.436*u,.461+.414*u,.053)
          b.ring(metal,iron,p,.023,.004,[1.06,0,.18],14,5)
        }
      }
    }
  }
  function boatFinish(k){return k==='life'||k==='dive'?coat:cloth}
  if(space||sport||style==='dive'){
    for(const y of [1.25,1.455]){
      band(y,.042,black,.052)
      b.box(metal,steel,fit(y,0,.061),[.03,.057,.091],.011)
      b.box(coat,black,fit(y,0,.078),[.012,.032,.063],.004)
    }
    if(space){
      band(1.777,.049,steel,.038)
      b.box(trim,cream,[.306,1.56,0],[.112,.143,.222],.018)
      b.box(coat,navy,[.364,1.568,0],[.01,.092,.183],.004)
      for(let i=0;i<4;i++)b.box(trim,[scarlet,gold,0x90e3f5,0x80cc7f][i],[.374,1.573,-.062+i*.04],[.009,.029,.029],.004)
    }
  }
  if(resort){
    const necklace=u=>{
      const a=2.36*(2*u-1)
      return fit(1.414+.315*(1-Math.exp(-Math.abs(a)*1.47)),a,.049)
    }
    const curve=new T.CatmullRomCurve3(sweep(56,necklace).map(p=>new T.Vector3(...p)))
    const count=Math.ceil(curve.getLength()/.023)
    for(let j=0;j<=count;j++){
      const t=j/count,p=curve.getPointAt(t),tangent=curve.getTangentAt(t)
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),tangent)
      rot.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),j%2?1.8:.54))
      b.part(metal,gold,new T.TorusGeometry(.013,.0047,6,14).scale(1.39,1,1),p.toArray(),rot)
    }
    const p=necklace(.5)
    p[1]-=.048
    b.rod(metal,gold,[p[0]-.005,p[1],0],[p[0]+.008,p[1],0],.05,.05,30)
    b.ring(metal,0xffdc7e,[p[0]+.01,p[1],0],.04,.004,[0,PI/2,0],27)
    b.ball(lens,0x22bcbd,[p[0]+.012,p[1],0],[.012,.023,.023])
  }
  if(style==='western'){
    // Contrasting yoke and pearl snaps, with two western patch pockets.
    for(const side of both){
      const patch=(u,v)=>fit(1.555+.145*v-.06*sin(PI*u),side*(.108+2.824*u),.025)
      b.sheet(cloth,id==='semi'?0x3c2625:0x244060,36,12,patch)
      b.path(trim,cream,sweep(26,u=>patch(u,0)),.004,27)
      const pocket=(u,v)=>fit(1.343+.122*v-.02*sin(PI*u),side*(.215+.352*u),.021)
      b.sheet(cloth,color,12,6,pocket)
      b.path(trim,cream,sweep(14,u=>pocket(u,.81)),.003,14)
      for(let j=0;j<5;j++)b.ball(trim,cream,fit(1.251+j*.076,side*.067,.021),[.009,.01,.01],null,10)
    }
    band(1.738,.066,scarlet,.026)
    b.sheet(cloth,scarlet,31,12,(u,v)=>fit(1.726-.164*Math.sin(PI*u)*v,1.45*(2*u-1),.036+.009*v))
    for(let j=0;j<11;j++)b.ball(cloth,cream,fit(1.664+.031*sin(j*4),.102*(j-5),.049),[.005,.005,.005],null,8)
  }
  if(style==='racer'||style==='rain'||style==='life'||style==='pilot'&&!formal){
    for(const side of both){
      const line=(u,v)=>fit(1.475+.224*u,side*(1.899-.908*u+.31*v),.033)
      b.sheet(trim,style==='life'||style==='rain'?cream:accent,23,5,line)
      b.path(trim,black,sweep(17,u=>line(u,.071)),.003,17)
      if(style==='racer'){
        for(let j=0;j<3;j++)b.sheet(coat,j===1?color:accent,16,3,(u,v)=>fit(1.452+.153*u,side*(.327+.38*j+.309*u+.237*v),.065))
        b.path(trim,cream,sweep(16,u=>fit(1.694-.042*u,side*(.296+1.309*u),.068)),.006,17)
      }
    }
    if(id==='rescue'||id==='lifeboat'){
      const pos=fit(1.591,.688,.087)
      b.box(trim,cream,pos,[.024,.096,.094],.011,[0,-.497,0])
      b.box(trim,scarlet,[pos[0]+.015,pos[1],pos[2]+.009],[.011,.073,.022],.004,[0,-.497,0])
      b.box(trim,scarlet,[pos[0]+.015,pos[1],pos[2]+.009],[.011,.022,.073],.004,[0,-.497,0])
    }
  }
  if(style==='polar'){
    for(let j=0;j<7;j++)band(1.169+.081*j,.079,color,.019)
    cord(cream,1.768,.024,.027,cloth)
  }
  if(space){
    const mark=fit(1.63,1.279,.063)
    b.ball(trim,accent,mark,[.048,.052,.012],[0,.23,0],16)
    b.ring(metal,gold,[mark[0],mark[1],mark[2]+.013],.042,.004,[0,.23,0],22)
    for(let j=0;j<3;j++)b.path(trim,accent,sweep(16,u=>fit(1.579+.107*u,1.832+j*.105,.028)),.007,16)
    if(id==='hopper'||id==='interceptor'||id==='shuttle'||id==='starship')for(const q of both){
      b.rod(metal,steel,[-.712,1.34,.113*q],[-.449,1.686,.113*q],.093)
      b.rod(trim,accent,[-.481,1.647,.113*q],[-.452,1.69,.113*q],.095)
    }
  }
  if(style==='post'){
    b.sheet(coat,0x713b1e,35,4,(u,v)=>fit(1.11+.635*u,-1.47+2.658*u+.232*v,.049))
    b.box(coat,0xa45f33,[-.426,1.265,-.364],[.327,.215,.115],.035)
    b.box(metal,gold,[-.426,1.286,-.427],[.055,.051,.016],.008)
  }
  b.finish()
}
const iron=0x3b4550
function eyewear(b,style){
  const dark=style==='aviator',dive=style==='diving',rim=dark?gold:dive?0xffc826:iron
  for(const s of both){
    const lenspoint=(t,r,d=0)=>{
      const a=t*tau,dx=cos(a)*(.103+.006*sin(a))*r
      const x=.091+dx,y=.037+sin(a)*(dive?.082:.073)*r+.011*dx
      return [x,y,s*(.198-.426*dx+.017*(1-r*r)+d)]
    }
    const sky=new T.Color(dark?0x6592af:dive?0x97f0ef:0x6695d0)
    const sea=new T.Color(dark?0x112f45:dive?0x226577:0x264571)
    const ink=new T.Color(0x0b111e)
    const dye=(c,u,v)=>{
      const h=sin(tau*u)*v,dx=cos(tau*u)*v
      const sun=smooth(.06,.58,h+.26*dx-.212*dx*dx)
      c.copy(ink).lerp(sea,smooth(-.1,-.68,h)).lerp(sky,.72*sun)
    }
    b.sheet(lens,dye,52,15,(u,v)=>lenspoint(u,.002+.998*v),s>0)
    b.path(dive?trim:metal,rim,sweep(47,t=>lenspoint(t,1)),dive?.015:dark?.005:.011,49)
    b.path(metal,dark?0x93c7d2:steel,sweep(10,u=>lenspoint(.239+.106*u,.788,.0016)),.002,10,5)
    b.path(dive?trim:metal,rim,[[.004,.066,.235*s],[-.102,.077,.198*s],[-.214,.053,.154*s],[-.27,.031,.08*s]],dive?.019:.007)
    b.path(metal,rim,[[.178,.075,.16*s],[.23,.074,.096*s],[.254,.082,0]],.005)
  }
}
function headwear(g,m,id,[style,hat,color,accent,glasses]){
  const b=atelier(g,m)
  function brim(y,R,w,c,k=trim){
    b.path(k,c,sweep(58,t=>[-.023+R*cos(t*tau),y+.013*cos(t*tau),R*.82*sin(t*tau)]),w,62,8)
  }
  if(glasses)eyewear(b,glasses)
  if(hat==='western'||hat==='bucket'){
    const western=hat==='western',tone=western?0xae6833:color
    const brimPoint=(u,v)=>{
      const a=tau*u,r=.166+v*(western?.224:.149)
      return [-.041+r*cos(a),.123+(western?.12*sin(a)**4:-.05)*v*v+.017*cos(a*2),r*.89*sin(a)]
    }
    b.sheet(cloth,tone,68,13,brimPoint)
    b.path(trim,western?0x633514:accent,sweep(54,u=>brimPoint(u,1)),.006,58)
    b.sheet(cloth,tone,61,18,(u,v)=>{
      const a=tau*u,r=.226-.036*v-.179*smooth(.83,1,v)
      return [-.034+r*cos(a),.115+.189*v-(western?.044:0)*cos(a)**2*v*v,.836*r*sin(a)]
    })
    brim(.159,.217,.021,western?0x5b2e18:accent)
    for(const side of both)b.ball(metal,gold,[-.047,.151,.191*side],[.033,.025,.011])
  }else if(hat==='bandana'){
    b.ball(cloth,scarlet,[-.052,.133,0],[.228,.084,.16])
    brim(.106,.224,.019,scarlet)
    b.ball(cloth,scarlet,[-.249,.111,0],[.073,.041,.049])
    for(const side of both)b.sheet(cloth,scarlet,22,6,(u,v)=>[-.257-.279*u,.119+.037*sin(5*u)+.078*v*(1-.417*u)-.092*u,.087*u*side+.01*sin(13*u)])
  }else if(hat==='officer'||hat==='peak'||hat==='sailor'||hat==='sun'){
    const officer=hat==='officer',peak=hat==='peak',sun=hat==='sun'
    const c=sun?0xf4d088:peak?color:id==='tug'||id==='destroyer'?navy:cream
    const shape=officer?[[.106,.226],[.166,.212],[.174,.226],[.234,.263],[.264,.252],[.285,.181],[.29,.001]]:
      peak?[[.107,.224],[.144,.222],[.196,.197],[.238,.137],[.254,.001]]:
      [[.108,.218],[.168,.205],[.219,.203],[.234,.178],[.249,.001]]
    b.sheet(cloth,c,54,shape.length-1,(u,v)=>{
      const [y,r]=shape[Math.round(v*(shape.length-1))],a=tau*u
      return [-.023+r*cos(a),y+.013*cos(a)+(officer?.143:0)*r*cos(a),.82*r*sin(a)]
    },true)
    if(sun)b.ball(cloth,c,[-.031,.135,0],[.364,.024,.305],[0,0,.049],36)
    if(officer||peak){
      b.sheet(coat,peak?accent:black,32,10,(u,v)=>{
        const a=2.4*(u-.5),span=sin(u*PI)**.58
        return [-.023+(.184+.137*v*span)*cos(a),.141-.03*v-.024*v*v+.013*span,.179*sin(a)*(1+.18*v)]
      })
      for(const f of [.77,.933])b.path(metal,peak?cream:gold,sweep(18,u=>{
        const a=2.4*(u-.5),span=sin(u*PI)**.58
        return [-.023+(.184+.137*f*span)*cos(a),.143-.03*f-.024*f*f+.013*span,.179*sin(a)*(1+.18*f)]
      }),.003,20)
    }
    if(!peak){
      brim(.139,.217,.025,officer?black:navy)
      brim(.135,.236,.005,officer?gold:cream)
      if(officer)brim(.147,.236,.004,gold,metal)
    }
    const x=officer?.247:.213,y=officer?.231:.173
    b.ball(trim,navy,[x,y,0],[.01,.047,.05])
    b.ring(metal,gold,[x+.009,y,0],.039,.004,[0,PI/2,0],24)
    b.rod(metal,gold,[x+.014,y-.024,0],[x+.014,y+.023,0],.005)
    for(const s of both){
      b.path(metal,gold,[[x+.014,y-.017,0],[x+.014,y-.017,s*.014],[x+.014,y+.002,s*.028]],.004,8)
      if(officer)b.path(metal,gold,[[x+.002,y-.014,s*.043],[x-.009,y-.004,s*.069],[x-.021,y+.014,s*.091]],.005,8)
    }
  }else if(hat==='crest'){
    for(let j=0;j<27;j++){
      const t=j/26,x=.132-.411*t,y=.148+.069*sin(PI*t)-.101*t**3
      const h=.077+.102*sin(PI*t)**.76
      b.rod(coat,j%3===0?0xe54b22:0xac0f15,[x,y-.037,0],[x-.079*t,y+h,.012*sin(18*t)],.033,.001,8)
    }
    for(const s of both)b.ring(metal,steel,[-.129,-.027,.185*s],.031,.005)
  }else if(hat!=='tuft'){
    const space=hat==='pressure',retro=hat==='leather',hood=hat==='hood',dome=hat==='dome'
    const shell=markers[2]
    const shape=(u,v)=>{
      const a=tau*u,edge=1.171+(space?1.148:.871)*smooth(.31,-.85,cos(a))
      const q=edge*v,R=space?.337:.265
      return [-.024+R*cos(a)*sin(q),.004+R*.93*cos(q),R*.852*sin(a)*sin(q)]
    }
    b.sheet(retro?coat:lens,shell,64,25,shape)
    b.path(trim,black,sweep(56,t=>shape(t,1)),.013,58)
    for(const s of both){
      const p=(x,y,z)=>[x,y,z*s]
      if(!retro&&!space)for(const h of [.033,.061]){
        b.path(trim,dome?0xc72424:accent,sweep(18,u=>[-.024+.261*cos(.496+2.19*u),.004+.243*sin(.496+2.19*u),s*h]),.009,20)
      }
      if(!hood){
        const z=space?.274:.219
        b.rod(coat,black,p(-.102,.014,z-.078),p(-.102,.014,z+.009),.088,.087,28)
        b.rod(metal,space?steel:iron,p(-.102,.014,z+.01),p(-.102,.014,z+.022),.076,.072,28)
        b.rod(trim,shell,p(-.102,.014,z+.022),p(-.102,.014,z+.031),.058,.053,24)
        b.ring(metal,space?gold:steel,p(-.102,.014,z+.032),.037,.003)
      }
      if(!space&&!hood){
        b.path(coat,retro?0x5a3722:black,[p(-.093,-.013,.212),p(-.087,-.106,.173),p(-.049,-.181,.119),p(.014,-.184,.018)],.013)
      }
    }
    if(id==='icebreaker'){
      b.path(cloth,cream,sweep(64,u=>shape(u,1)),.026,64,8)
      for(let i=0;i<52;i++)b.ball(cloth,i%2?0xdbcbae:cream,shape(i/52,.99),[.036,.027,.033],null,8)
    }
    if(id==='saucer'){
      for(const q of both){
        b.path(metal,steel,[[0,.284,q*.081],[-.043,.374,q*.128],[-.081,.389,q*.179]],.009)
        b.ball(lens,0x8fffb8,[-.081,.389,q*.179],[.038,.038,.038])
      }
    }
    if(space){
      for(const s of both)b.path(trim,accent,sweep(22,u=>[-.024+.329*cos(.616+2.46*u),.004+.306*sin(.616+2.46*u),.081*s]),.016,24)
      // A ring at each seal gives the transparent pressure shield a readable
      // silhouette even against a bright cloud or reflected lunar terrain.
      b.path(metal,steel,sweep(35,u=>shape(u,.941)),.008,42)
      // A clear wraparound pressure visor stops at the bird's upper bill.
      const visor=(u,v)=>{
        const a=(u-.5)*4.363,q=1.038+v*(.627+.498*(1-smooth(.14,.67,cos(a))))
        return [-.024+.348*cos(a)*sin(q),.004+.321*cos(q),.301*sin(a)*sin(q)]
      }
      b.sheet('visor',0x82c3d9,45,14,visor)
      b.path(metal,gold,sweep(40,u=>visor(u,.054)),.009,42)
      for(const side of both)b.path(metal,steel,sweep(24,u=>visor(.5+side*(.195+.296*u),.99)),.009,24)
      for(const u of [.071,.929])b.path(metal,steel,sweep(12,v=>visor(u,v)),.007,14)
    }
    if(hat==='comms'||hat==='helmet'||(retro&&id!=='vintage'&&id!=='sidecar')){
      b.path(metal,iron,[[-.104,-.04,.23],[-.062,-.099,.232],[.067,-.139,.178],[.153,-.129,.157]],.007,16)
      b.ball(coat,black,[.164,-.128,.15],[.042,.021,.024])
    }
  }
  b.finish()
}

// Each cut has just one set of positions, UVs, skin weights and material
// bindings. Negative linear red tags are temporary pattern-making marks;
// record the spans before applying the first palette. No marker reaches a draw.
const markers=[1,2,3].map(i=>new T.Color(-i,0,0))
function palette(id){
  const [,hat,color,accent]=cuts[id]
  const space=hat==='pressure',retro=hat==='leather',hood=hat==='hood',dome=hat==='dome'
  const shell={icebreaker:color,kayak:accent,cargo:accent,buggy:0xffc727,saucer:0x4abca5,starliner:navy,interceptor:0x2b3343,hopper:0x2476ae,crawler:0xf3bb14}[id]??(space?cream:retro?0x522a1b:hood?black:hat==='comms'?0x435341:id==='jet'?0x435065:dome?cream:color)
  return [color,accent,shell].map(c=>new T.Color(c))
}
function coatKey(id){
  const [style,hat]=cuts[id]
  if(id==='semi'||id==='rescue'||id==='lifeboat')return id
  if(id==='hopper'||id==='interceptor'||id==='shuttle'||id==='starship')return 'hose'
  if(hat==='officer')return 'uniform'
  return style==='pilot'&&(hat==='helmet'||hat==='comms')?'flight':style
}
function hatKey(id){
  const [,hat,,,glasses]=cuts[id]
  if(id==='icebreaker'||id==='saucer')return id
  if(id==='tug'||id==='destroyer')return 'navy'
  if(id==='vintage'||id==='sidecar')return 'classic'
  return hat+'/'+(glasses||'')
}
function patternRack(parent,m,cut,make,mb,bind){
  const samples=new Map()
  for(const id of Object.keys(cuts))samples.set(cut(id),id)
  const cache=modelCache(key=>{
    const sample=samples.get(key),[style,hat,,,glasses]=cuts[sample]
    if(make===jacket&&style==='resort'&&!m.silk){
      m.silk=m.cloth.clone()
      m.silk.map=textile(true)
    }
    const group=new T.Group(),stencils=[]
    make(group,m,sample,[style,hat,markers[0],markers[1],glasses])
    bind?.(group)
    group.traverse(o=>{
      const attr=o.geometry?.attributes.color
      if(!attr)return
      const data=attr.array,spans=[]
      for(let start=0,end;start<data.length;start=end){
        const tag=data[start]
        end=start+3
        if(tag>=0)continue
        while(end<data.length&&data[end]===tag)end+=3
        spans.push([start,end,-tag-1])
      }
      if(spans.length)stencils.push({attr,spans})
    })
    let current
    function tint(id){
      if(id===current)return
      current=id
      group.name=(make===jacket?'Wardrobe ':'Headwear ')+id
      const colors=palette(id)
      for(const {attr,spans} of stencils){
        const data=attr.array
        for(const [start,end,slot] of spans){
          const {r,g,b}=colors[slot]
          for(let j=start;j<end;j+=3){
            data[j]=r;data[j+1]=g;data[j+2]=b
          }
        }
        attr.needsUpdate=true
      }
    }
    tint(sample)
    return {group,tint}
  },mb,{canShare:()=>false,ownMaterials:false,maxEntries:samples.size})
  // Warm another livery without recolouring the active cut. Bind to the
  // original armature rest pose even if the bird is leaning into a turn.
  function mount(id){
    const piece=id?cache.get(cut(id)):null
    cache.select(piece)
    if(piece){
      piece.tint(id)
      if(piece.group.parent!==parent)parent.add(piece.group)
    }
  }
  return {mount,prepare:id=>cache.prepare(cut(id)),peek:id=>cache.peek(cut(id)),limit:cache.limit,stats:cache.stats}
}
export function wardrobe(root,body,head,dress){
  const m=fabrics()
  const coats=patternRack(body,m,coatKey,jacket,1.18,dress)
  const hats=patternRack(head,m,hatKey,headwear,.52)
  const scarf=root.getObjectByName('Scarf')||body.children.find(o=>Math.abs(o.position.y-1.784)<.001)
  const crest=head.userData.crest||head.children.find(o=>Math.abs(o.position.y-.116)<.001)
  let goggles=head.getObjectByName('Goggle lens')
  while(goggles?.parent&&goggles.parent!==head)goggles=goggles.parent
  const originalGoggles=goggles?.position.clone()
  let active=null
  function change(id){
    if(!Object.hasOwn(cuts,id))id=null
    if(id===active)return
    coats.mount(id);hats.mount(id)
    active=id
    if(scarf)scarf.visible=!id
    if(crest)crest.visible=!id||cuts[id][1]==='tuft'
    if(goggles){
      goggles.visible=!id||cuts[id][1]==='leather'
      goggles.position.copy(originalGoggles)
      if(id&&goggles.visible)goggles.position.y+=.069
    }
  }
  change.prepare=id=>{
    if(!Object.hasOwn(cuts,id))return true
    const a=coats.prepare(id),b=hats.prepare(id)
    return a&&b
  }
  change.peek=id=>Object.hasOwn(cuts,id)?[coats.peek(id),hats.peek(id)].filter(Boolean):[]
  change.limit=n=>{coats.limit(n);hats.limit(n)}
  change.stats=()=>{
    const c=coats.stats(),h=hats.stats()
    return {count:c.count+h.count,bytes:c.bytes+h.bytes,budget:c.budget+h.budget,
      builds:c.builds+h.builds,evictions:c.evictions+h.evictions,coats:c,hats:h}
  }
  return change
}
