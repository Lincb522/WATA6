import {buildSteps,saveArt,consumeArt} from './regionPrep.js'
import * as T from 'three'
import {PI,tau,sin,cos,mix,smooth,clamp,group,seedRandom,V} from './model.js'

const {sqrt,hypot,abs,exp,min,max,floor}=Math
const color=c=>new T.Color(c)
const ice=0xe5f5e9,ink=0x071424,coal=0x152b3c
const sides=[-1,1]
const range=(v,a,b)=>min(b,max(a,v))
const square=x=>x*x
const spot=(x,y)=>exp(-x*x-y*y)

// A common sculpting space for the nekton. The nose is along X, the port
// flank along -Z. Each section describes its centre and both ellipse radii.
function surface(){
  const pos=[],rgb=[],idx=[],uv=[]
  function point(x,y,z,c){
    const v=c.isColor?c:color(c)
    pos.push(x,y,z);rgb.push(v.r,v.g,v.b)
    uv.push(x*1.6+z*.93,z*1.27+y*2.48)
  }
  function patch(...args){return buildSteps(()=>patchSteps(...args)).take()}
  function* patchSteps(U,N,fn,reverse=false,closed=true){
    const offset=pos.length/3,n=N+(closed?0:1)
    for(let j=0;j<=U;j++)for(let k=0;k<n;k++){
      if(!k&&!(j%12))yield
      fn(j/U,k/N)
      if(j>0&&k<N){
        const a=offset+j*n+k,b=offset+j*n+(k+1)%n
        if(!reverse)idx.push(a-n,b-n,a,a,b-n,b)
        else idx.push(a-n,a,b-n,a,b,b-n)
      }
    }
  }
  function loft(...args){return buildSteps(()=>loftSteps(...args)).take()}
  function* loftSteps(axis,rows,U,N,paint){
    const last=rows.length-1
    function sample(t){
      const i=min(last-1,floor(t*last)),q=t*last-i
      return rows[i].map((b,k)=>{
        const a=rows[max(0,i-1)][k],c=rows[i+1][k],d=rows[min(last,i+2)][k]
        return b+.5*q*((c-a)+q*(2*a-5*b+4*c-d+q*(3*b-a-3*c+d)))
      })
    }
    let prev=-1,row
    yield* patchSteps(U,N,(t,v)=>{
      if(prev!==t){row=sample(t);prev=t}
      const [a,b,c,w,h]=row,theta=tau*v,r=cos(theta),s=sin(theta)
      const u=b+max(.00001,w)*r,z=c+max(.00001,h)*s
      const p=axis===0?[a,u,z]:axis===1?[z,a,u]:[u,z,a]
      const shade=typeof paint==='function'?paint(p,t,r,s,theta):paint
      point(...p,shade)
    },rows[0][0]>rows[last][0])
  }
  function bead(c,x,y,z,a,b=a,d=a,n=10,h=6){
    patch(h,n,(u,v)=>{
      const gate=sin(PI*u)
      point(x-a*cos(PI*u),y+gate*b*cos(tau*v),z+gate*d*sin(tau*v),c)
    })
  }
  function path(c,samples,r=.004,m=5){
    const A=V(),B=V(),D=V(),C=V()
    const steps=samples.length-1
    let k=-1,q
    patch(steps,m,(u,v)=>{
      const i=Math.round(steps*u)
      if(i!==k){
        q=samples[i];k=i
        D.fromArray(samples[min(steps,i+1)]).sub(C.fromArray(samples[max(0,i-1)])).normalize()
        if(i===0){
          if(abs(D.y)<.93)A.set(0,1,0)
          else A.set(1,0,0)
        }
        A.addScaledVector(D,-D.dot(A)).normalize()
        B.crossVectors(D,A)
      }
      const size=typeof r==='function'?r(u):r,ca=cos(v*tau)*size,cb=sin(v*tau)*size
      point(q[0]+ca*A.x+cb*B.x,q[1]+ca*A.y+cb*B.y,q[2]+ca*A.z+cb*B.z,typeof c==='function'?c(u):c)
    })
  }
  function eye(x,y,z,r,iris=0xb79556){
    for(const s of sides){
      bead(coal,x,y,z*s,r*1.43,r*1.19,r*.66)
      bead(iris,x+.09*r,y,(z+.27*r)*s,r,r,.59*r)
      bead(ink,x+.17*r,y,(z+.532*r)*s,r*.762,r*.849,r*.419)
      bead(0xe2ffff,x+.42*r,y+.33*r,(z+.916*r)*s,r*.165,r*.188,r*.054,6,4)
    }
  }
  // Two quadrature poses encode the travelling wave field, including its
  // normal derivatives. Each individual can swim at its own cadence.
  function* geometry(deform){
    yield
    const g=new T.BufferGeometry()
    g.setIndex(idx)
    for(const [key,array,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(array,n))
    g.computeVertexNormals()
    if(deform){
      g.morphTargetsRelative=true
      g.morphAttributes.position=[];g.morphAttributes.normal=[]
      for(const phase of [0,PI/2]){
        const a=new Float32Array(pos.length),b=new T.BufferGeometry()
        for(let i=0;i<pos.length;i+=3){
          if(!(i%3072))yield
          const x=pos[i],y=pos[i+1],z=pos[i+2]
          const [u,v,w]=deform(x,y,z,phase)
          a[i]=x+u;a[i+1]=y+v;a[i+2]=z+w
        }
        yield
        b.setIndex(g.index);b.setAttribute('position',new T.BufferAttribute(a,3));b.computeVertexNormals()
        const n=b.attributes.normal.array,o=g.attributes.normal.array
        for(let i=0;i<a.length;i++){a[i]-=pos[i];n[i]-=o[i]}
        g.morphAttributes.position.push(b.attributes.position);g.morphAttributes.normal.push(b.attributes.normal)
      }
    }
    g.computeBoundingSphere()
    return g
  }
  return {point,patch,loft,loftSteps,bead,path,eye,geometry}
}
const sample=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))

function* lateralSkin(){
  const key='fish-v1',n=256,saved=consumeArt(key,Uint8Array,n*n*4)
  const data=saved||new Uint8Array(n*n*4),rnd=seedRandom(3814)
  const a=saved?null:Float32Array.from({length:n*n},rnd)
  function noise(x,y,f){
    x*=f;y*=f
    const i=floor(x),j=floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j)
    const at=(p,q)=>a[(p&(f-1))+n*(q&(f-1))]
    return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v)
  }
  if(!saved)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(!i&&!(j%24))yield
    const x=i/n,y=j/n,k=(i+j*n)*4
    const grain=.34*noise(x,y,8)+.26*noise(x,y,16)+.21*noise(x,y,32)+.11*noise(x,y,64)+.08*rnd()
    const glint=smooth(.67,.85,grain)
    const l=147+133*grain+25*glint+10*rnd()
    data[k]=data[k+1]=data[k+2]=min(255,l);data[k+3]=255
  }
  if(!saved)saveArt(key,data)
  const map=new T.DataTexture(data,n,n)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.needsUpdate=true
  return map
}

// Species-specific cross sections from the tail stock to the jaw. Dolphins
// have a distinct melon, the sperm whale a blunt forehead above a narrow jaw.
const profiles={
  hump:[[-.836,.02,.019,.031],[-.71,.014,.046,.041],[-.51,.003,.09,.067],[-.363,.011,.145,.114],[-.13,.004,.192,.164],[.155,0,.206,.181],[.34,.008,.186,.163],[.602,.025,.128,.138],[.83,.033,.073,.097],[.959,.027,.037,.062],[1,.027,0,0]],
  sperm:[[-.83,.009,.018,.032],[-.73,.003,.039,.041],[-.55,.019,.088,.077],[-.39,.008,.124,.115],[-.116,0,.172,.163],[.16,0,.189,.177],[.401,0,.205,.174],[.547,.007,.209,.158],[.732,.023,.194,.157],[.919,.046,.173,.143],[.978,.07,.121,.089],[1,.091,0,0]],
  dolphin:[[-.836,.013,.016,.033],[-.738,.024,.041,.022],[-.537,.036,.072,.047],[-.348,.027,.113,.082],[-.065,0,.156,.124],[.259,-.013,.174,.157],[.481,-.002,.146,.132],[.639,.001,.124,.103],[.725,-.006,.098,.078],[.771,-.036,.057,.061],[.804,-.057,.026,.048],[.953,-.043,.024,.026],[.994,-.041,.009,.011],[1,-.04,0,0]],
  whaleShark:[[-.831,.025,.015,.018],[-.709,.015,.041,.034],[-.571,.008,.078,.069],[-.391,0,.134,.102],[-.068,.009,.179,.142],[.273,.003,.186,.176],[.583,-.006,.153,.18],[.779,-.016,.115,.165],[.932,-.026,.079,.134],[.993,-.041,.029,.084],[1,-.046,0,0]],
  shark:[[-.79,.01,.019,.029],[-.63,.012,.038,.034],[-.487,.017,.069,.052],[-.209,.01,.107,.091],[.014,.015,.136,.124],[.341,0,.157,.138],[.58,-.014,.13,.111],[.752,-.013,.089,.087],[.894,-.006,.05,.051],[1,-.026,0,0]]
}
function* cetacean(kind){
  const g=surface(),rnd=seedRandom(991)
  const whale=kind==='hump',sperm=kind==='sperm',dolphin=kind==='dolphin',spotted=kind==='whaleShark'
  const shark=kind==='shark'||spotted
  const dark=whale?0x244155:sperm?0x364a5c:dolphin?0x486d86:spotted?0x22536b:0x3e5867
  const middle=sperm?0x6d797f:spotted?0x517d86:whale?0x516773:0x92b7bf
  const pale=color(sperm?0x8c9591:dolphin?0xf3e2c5:ice)
  const A=color(dark),B=color(middle)
  const rows=profiles[kind].map(([x,y,a,b])=>[x,y,0,a,b])
  const n=whale?89:spotted?81:37,N=whale||spotted?72:36
  yield* g.loftSteps(0,rows,n,N,(p,t,v,l,a)=>{
    const x=p[0],angle=a-PI
    const salt=.053*sin(53*x+31*a)+.099*sin(22*a-17*x)*sin(36*x)+.135*sin(11*x+7*a)
    const throat=smooth(-.15,.36,x)*(1-smooth(.942,1,x))*smooth(-.13,-.52,v)
    const folds=whale?throat*(.5+.5*cos(41*angle+sin(5*x+angle*4)))**3:0
    if(whale){
      p[1]-=.042*smooth(.35,.81,x)*max(0,v)*(1-smooth(.715,1,x))+.005*folds*v
      p[2]*=1-.024*folds-.049*smooth(.41,.71,x)*smooth(.001,.154,v)
    }
    if(spotted){
      p[2]+=Math.sign(l)*.0047*smooth(-.794,-.4,x)*smooth(.65,.369,x)*smooth(.069,.286,v)*(.5+.5*sin(a*23+x*.48))**5
    }
    const line=dolphin?-.245+.278*sin(5*x)+.35*spot((x-.69)/.236,(v+.22)/.67)
      :whale?-.193-.441*smooth(.09,-.539,x)+.317*salt:sperm?-.74+.22*salt:spotted?-.35:-.254+.056*cos(6*x)
    const belly=smooth(line+.089,line-.069,v)*(shark?1:smooth(-.791,-.463,x))
    const c=A.clone().lerp(B,clamp(.4-.37*v+salt*(sperm||whale?1:.444)))
    if(dolphin){
      const flank=spot((x+.011)/.912,(v+.016-.086*sin(6*x))/.218)
      c.lerp(B,.87*flank).lerp(A,.781*spot((x-.528)/.24,(v+.204)/.126))
    }
    c.lerp(pale,belly*(sperm?.512:.917))
    return c.multiplyScalar(1-.45*folds+.076*salt)
  })
  yield
  // Surface positions at the eye, mouth commissure and gill arches.
  function at(x,a,relief=0){
    let j=1
    while(j<rows.length-1&&rows[j][0]<x)j++
    const q=(x-rows[j-1][0])/(rows[j][0]-rows[j-1][0])
    const evalAt=k=>{
      const b=rows[j-1][k],c=rows[j][k],a=rows[max(0,j-2)][k],d=rows[min(rows.length-1,j+1)][k]
      return b+.5*q*((c-a)+q*(2*a-5*b+4*c-d+q*(3*b-a-3*c+d)))
    }
    return [x,evalAt(1)+cos(a)*(evalAt(3)+relief),sin(a)*(evalAt(4)+relief)]
  }
  const ex=sperm?.443:dolphin?.648:whale?.409:spotted?.807:.756
  const eye=at(ex,sperm?2.159:dolphin?1.767:whale?1.569:1.461,.001)
  g.eye(...eye,dolphin?.016:whale?.0092:.0108)
  for(const s of sides){
    const lip=sample(27,q=>{
      const x0=whale?.421:dolphin?.661:sperm?.469:spotted?.883:.665
      const x=mix(x0,shark&&!spotted?.862:.997,q)
      const a=whale?1.57+.054*sin(q*PI):sperm?2.38+.477*q:shark&&!spotted?2.129+.167*q+.77*q**3:dolphin?1.925-.193*q:1.983-.115*q
      return at(x,s*a,.00147)
    })
    g.path(ink,lip,u=>.00143+(spotted?.0048:.0024)*sin(PI*u),6)
    if(shark){
      for(let j=0;j<5;j++){
        g.path(ink,sample(12,u=>at((spotted?.329:.336)+.036*j-.019*sin(PI*u),s*(1.26+u*(.961-j*.064)),.00124)),u=>.0011+.0032*sin(PI*u),5)
      }
    }else{
      const hole=at(dolphin?.462:whale?.335:.837,s*.082)
      if(!sperm||s<0)g.bead(ink,...hole,.018,.003,.008,9,5)
    }
    if(whale)for(let j=0;j<37;j++){
      const p=at(.467+.471*((j%13)/13+.057*rnd()),s*(j<13?1.616:j<26?.84:.103)+.071*rnd(),-.003)
      const r=.006+.009*rnd()
      g.bead(j%11?middle:0xc8ad88,...p,r*1.09,r,r,6,4)
    }
    if(spotted){
      // Painted rows of stars on either side of the longitudinal ridges.
      for(let j=0;j<10;j++){
        const a=.106+.176*j
        for(let k=0;k<36;k++){
          const x=-.611+.041*k+.017*(j%2)+.011*rnd()
          const q=at(x,s*(a+.036*sin(9*x)+.017*rnd()),.00183),r=(.0034+.0034*rnd())*(.82+.23*cos(2*x))
          g.bead(0xe4edda,...q,r,r*.973,r*.87,5,2)
        }
      }
      for(let j=0;j<8;j++)g.path(0xaecbc4,sample(11,u=>at(-.51+j*.115+.008*sin(u*6),s*(.44+u*1.194),.0017)),.00169,4)
    }
    const x=whale?.267:sperm?.343:dolphin?.358:.315,z=whale?.141:dolphin?.117:sperm?.106:spotted?.128:.108
    const span=whale?.562:sperm?.196:dolphin?.241:spotted?.311:.342
    const depth=whale?.232:sperm?.182:.257
    g.loft(2,[[0,-.04,-.057,.083,.032],[.13,.012,-.074,.088,.034],[.38,-.033,-.111,.081,.026],
      [.68,-.116,-.144,.061,.013],[.887,-.185,-.165,.036,.008],[1,-.257,-.174,.002,.002]].map(([t,f,y,w,h])=>[s*(z+span*t),x+depth*f/.257,y*(shark?.719:1),w,h]),
      20,10,(p,t,v,l)=>{
        if(whale)p[0]+=.0097*cos(41*t)*sin(t*PI)*max(0,v)**5
        const f=whale?smooth(.09,.45,t+.075*sin(11*t+4*v))*(1-smooth(.87,.997,t)):shark?smooth(-.51,-.936,l)*.64:.031
        return A.clone().lerp(pale,f)
      })
    if(shark){
      const x=spotted?-.819:-.774
      const upper=s>0,w=upper?.314:spotted?.194:.151
      g.loft(1,[[0,0,-.01,.024,.044],[.225,0,-.024,.024,.057],[.42,0,-.057,.017,.041],[.812,0,-.126,.009,.025],[1,0,-.202,.001,.001]]
        .map(([y,a,b,c,d])=>[y*w*s+.018,a,b*(upper?1:.736)+x,c,d]),18,10,(p,t)=>A.clone().lerp(B,.127+t*.426))
      g.loft(2,[[s*.081,-.216,-.078,.091,.021],[s*.123,-.244,-.103,.056,.009],[s*.174,-.317,-.125,.002,.002]],11,10,dark)
    }else{
      const span=whale?.354:sperm?.337:.267
      g.loft(2,[[0,-.821,.02,.044,.026],[.214,-.852,.024,.073,.023],[.463,-.862,.029,.098,.018],[.76,-.913,.038,.079,.012],[1,-1.033,.067,0,0]]
        .map(([z,...a])=>[span*s*z,...a]),21,11,(p,t,r,h)=>{
          p[0]+=.006*sin(t*29)*max(0,-r)**5
          return A.clone().lerp(pale,whale?smooth(-.379,-.86,h)*sin(PI*t)*.891:.06)
        })
    }
  }
  const dx=whale?-.387:sperm?-.356:dolphin?-.038:-.132,dy=whale?.103:sperm?.103:dolphin?.133:.136
  const dh=whale?.082:sperm?.066:dolphin?.156:spotted?.171:.192
  g.loft(1,[[0,0,dx,.025,.132],[.332,0,dx-.011,.018,.074],[.698,0,dx-.037,.011,.035],[1,0,dx-(shark?.088:.109),0,0]].map(([y,...a])=>[dy+y*dh,...a]),
    16,14,(p,t)=>A.clone().lerp(B,.131+.35*t))
  if(shark)g.loft(1,[[.046,0,-.524,.021,.052],[.103,0,-.536,.01,.023],[.132,0,-.574,0,0]],9,9,dark)
  if(sperm)for(let j=0;j<5;j++)g.bead(middle,-.437-.046*j,.123-.012*j,0,.029,.019,.021)
  return yield* g.geometry((x,y,z,p)=>{
    const v=clamp((.131-x)/.949),a=(dolphin?.153:shark?.147:.158)
    const phase=p+v*2.335,move=a*v*v*sin(phase)
    const slope=-a/.949*v*(2*sin(phase)+v*2.335*cos(phase))
    const fin=.081*sin(p-.572)*smooth(.14,whale?.61:.372,abs(z))*smooth(-.32,.035,x)
    const tail=move+min(0,x+.818)*slope
    return shark?[-slope*z,fin*.49,tail]:[-slope*y,tail+fin,.014*sin(p)*v]
  })
}

function manta(){
  const g=surface(),black=color(0x0b263b),white=color(0xd1ece5)
  for(const s of sides){
    // The entire pectoral disc is continuous from the cephalic channel
    // to the tapered outer wing. The wing tips lag the shoulder stroke.
    g.loft(2,[[0,.021,0,.377,.096],[.107,.023,.003,.36,.095],[.205,.031,.012,.27,.069],
      [.431,-.04,.011,.226,.046],[.63,-.129,.009,.173,.029],[.862,-.232,.021,.097,.017],
      [1,-.291,.069,.001,.001]].map(([z,...q])=>[z*s,...q]),44,39,(p,t,r,h)=>{
        const x=p[0],z=abs(p[2])
        const chevron=spot((z-.23)/.18,(x-.197+.202*z+.55*abs(z-.184))/.09)
        const rim=smooth(.818,.995,-r),belly=smooth(.16,-.052,h)
        const pigment=.051*sin(25*x)*sin(109*z)+.031*sin(51*z+17*x)
        return black.clone().lerp(white,clamp(.035+.172*rim+.85*belly+smooth(.5,.88,chevron+pigment)*.86))
      })
    g.loft(0,[[.166,.041,.143,.031,.048],[.273,.027,.154,.042,.044],[.366,.014,.168,.037,.038],
      [.439,-.019,.143,.039,.027],[.479,-.041,.126,0,0]].map(([x,y,z,...r])=>[x,y,z*s,...r]),
      24,11,(p,u,h)=>black.clone().lerp(white,smooth(.31,-.49,h)))
    for(let j=0;j<5;j++){
      const x=.167-j*.041
      g.path(ink,sample(8,u=>[x-.016*cos(PI*u),-.087+.029*u*u,(.062+u*.087)*s]),.0045,4)
    }
  }
  g.eye(.284,.053,.17,.014)
  g.bead(ink,.392,.001,0,.016,.023,.125)
  g.path(0x314952,sample(19,u=>[.397-.025*square(2*u-1),-.023-.005*sin(PI*u),u*.256-.128]),.0068)
  g.path(0x182a36,sample(31,u=>[-.282-u*.741,.082*sin(u*PI)-.104*u,.065*sin(u*5)*u]),u=>.014-.012*u,6)
  g.loft(1,[[.031,0,-.282,.018,.087],[.083,0,-.307,.016,.047],[.118,0,-.348,.001,.001]],14,8,ink)
  return g.geometry((x,y,z,t)=>{
    const w=abs(z),a=t-2.378*w+1.516*x
    return [0,.367*w**1.44*sin(a)+.051*y*cos(a),-.055*Math.sign(z)*w*w*cos(a)+.053*sin(t+4*x)*smooth(-.27,-1,x)]
  })
}

function turtle(){
  const g=surface(),ochre=color(0xb17b31),olive=color(0x67562a),sand=color(0xf1dd98)
  const scale=(p,t,a,h,r)=>{
    const u=abs(sin(61*p[0]+26*p[2]+sin(7*r))),v=abs(sin(41*p[2]-68*p[1]+r))
    return olive.clone().lerp(sand,.131+.692*smooth(.49,.137,min(u,v))+.168*(1-a))
  }
  g.loft(0,[[-.749,0,0,.006,.006],[-.61,.021,0,.122,.247],[-.387,.057,0,.194,.386],[-.014,.083,0,.228,.487],
    [.271,.077,0,.215,.429],[.483,.03,0,.136,.293],[.598,0,0,0,0]],71,77,(p,t,v,l)=>{
      const x=p[0],edge=abs(l),ring=edge<.304?0:edge<.862?1:2
      const q=(x+.036*sin(8*l)+.043*cos(x*19))*[4.1,4.17,11][ring]+[.47,0,.133][ring]
      const a=min(abs(edge-.294),abs(edge-.856)),b=abs(sin(q*PI))
      const seam=max(smooth(.022,.002,a),smooth(.22,.019,b))
      p[1]-=.012*seam*max(.01,v)+.045*edge
      p[2]*=1+.011*seam
      const c=olive.clone().lerp(ochre,.423+.22*sin(q*PI)+.16*sin(47*l+41*x))
      c.lerp(sand,.248*smooth(.44,.11,b)+.52*smooth(.85,.99,edge))
      return c.lerp(sand,smooth(-.019,-.72,v)).multiplyScalar(1-.51*seam)
    })
  g.loft(0,[[.33,.023,0,.12,.126],[.564,.012,0,.104,.09],[.664,.058,0,.107,.103],[.74,.081,0,.14,.119],
    [.829,.088,0,.121,.119],[.932,.061,0,.092,.084],[.971,.056,0,.038,.041],[.983,.041,0,0,0]],38,26,scale)
  g.eye(.822,.128,.107,.036,0x987639)
  for(const s of sides){
    g.bead(ink,.953,.108,s*.039,.012,.008,.007)
    g.path(0x3b2718,[[.783,.047,.11*s],[.867,.043,.107*s],[.935,.052,.084*s],[.971,.047,.015*s]],.005)
    g.loft(2,[[.223,.377,.012,.104,.048],[.392,.39,-.034,.123,.067],[.536,.368,-.064,.132,.043],
      [.745,.245,-.123,.122,.029],[.887,.096,-.141,.072,.021],[.969,-.004,-.168,0,0]].map(([z,...q])=>[s*z,...q]),39,14,scale)
    g.loft(2,[[.107,-.467,0,.113,.065],[.314,-.529,-.027,.141,.044],[.421,-.611,-.089,.102,.016],
      [.472,-.647,-.112,0,0]].map(([z,...q])=>[z*s,...q]),19,12,scale)
  }
  return g.geometry((x,y,z,p)=>{
    const f=smooth(.29,.986,abs(z))*smooth(-.194,.144,x)
    return [-.093*f*cos(p),.398*f*sin(p-abs(z))+.017*smooth(.424,.831,x)*cos(p),-.093*f*Math.sign(z)*cos(p)]
  })
}

function squid(){
  const g=surface(),a=color(0x8c275a),b=color(0xff9977)
  g.loft(0,[[-.411,-.02,0,.016,.016],[-.322,-.02,0,.072,.078],[-.249,-.022,0,.097,.101],
    [-.144,-.013,0,.072,.081],[-.109,0,0,.122,.116],[.084,.014,0,.128,.126],[.427,.027,0,.101,.109],
    [.693,.014,0,.066,.062],[.843,.006,0,.029,.031],[.941,0,0,.002,.002]],46,28,(p,t,h,s,q)=>{
      const spots=smooth(.62,.88,sin(51*p[0]+17*q)*cos(22*q-8*t))
      return a.clone().lerp(b,.271+.21*h+.177*sin(7*p[0]+3*q)+.31*spots)
    })
  for(const side of sides){
    g.loft(2,[[0,.563,.009,.369,.021],[.117,.647,.014,.224,.019],[.243,.544,.011,.117,.013],
      [.294,.462,0,0,0]].map(([z,...q])=>[z*side,...q]),23,12,(p,t,h)=>a.clone().lerp(b,.4+.44*h))
    for(let j=0;j<13;j++)g.bead(new T.Color(.09,1.4,1.9),-.074+.051*j,.007,(.124-.038*(j/12)**1.72)*side,.006,.007,.005,6,4)
  }
  g.eye(-.267,.013,.086,.049,0x94e0e4)
  for(let j=0;j<10;j++){
    const l=j>7?.955:.516+.139*sin(j*2),a=j*2.4,w=j>7?.043:.16
    const line=u=>[-.302-u*l,-.032+(w*u+.048)*cos(a+.27*sin(7*u)),(.062+w*u)*sin(a+.71*u)+.05*sin(8*u+j)*u]
    g.path(u=>color(0xd15554).lerp(color(0xf6b37f),u*.621),sample(36,line),u=>(.024-.021*u)*(j>7?.626:1)+(j>7?.021*spot((u-.937)/.048,0):0),7)
    if(j%2===0)for(let l=0;l<11;l++){
      const [x,y,z]=line(.123+l*.061)
      g.bead(0xf8c198,x,y-.013,z,.0048,.0044,.006,5,3)
    }
  }
  return g.geometry((x,y,z,p)=>{
    const arms=smooth(-.293,-1.18,x)
    const f=sin(x*8+p+z*3)
    return [.019*arms*f,.236*arms*f+.085*smooth(.077,.298,abs(z))*sin(p*1+4*x),.109*arms*cos(9*x+p+3*y)+z*.127*cos(p)]
  })
}

function medusa(){
  const g=surface(),rim=new T.Color(.41,1.33,2.14),bell=new T.Color(.068,.271,.869),core=new T.Color(1.77,.23,.837)
  g.patch(14,48,(u,v)=>{
    const a=v*tau,r=sin(u*1.762)*(.507+.011*cos(18*a)*u)
    const c=bell.clone().lerp(rim,.21+.75*u**12+.429*max(0,cos(12*a+u))**13)
    g.point(r*cos(a),.152+.431*cos(u*1.762)+.02*u*u*cos(18*a),r*sin(a),c)
  },false)
  for(let j=0;j<16;j++){
    const a=j*PI/8
    g.path(j%2?rim:core,sample(16,t=>{
      const q=a+.58*t+.083*sin(t*11+j)
      const r=.458-.161*t+.131*sin(10*t+j)*t
      return [r*cos(q),.115-t*(1.08+.27*sin(j*2)),r*sin(q)]
    }),t=>.0082-.0066*t,3)
  }
  for(let j=0;j<5;j++){
    const a=tau*j/5
    g.path(t=>core.clone().lerp(rim,t),sample(14,t=>[(.134+.071*t)*cos(a+t*2.3),.343-1.072*t,(.134+.082*t)*sin(a+t*2.3)]),
      t=>(.049+.021*cos(36*t))*(1-.57*t),5)
    g.bead(core,.133*cos(a),.372,.133*sin(a),.111,.077,.081,8,4)
  }
  return g.geometry((x,y,z,p)=>{
    const bell=smooth(.076,.514,y),tail=smooth(.093,-1.14,y),r=.184*sin(p)*(1-bell)*(1-tail)
    return [x*r+.164*tail*cos(p+y*4.2),.134*cos(p)*bell+.063*sin(p)*tail,z*r+.128*tail*sin(p+y*4.2)]
  })
}

const shoals={
  silver:['银汉鱼',0x28516e,0x94e1ee,0xf0f0c0,.087,.579],
  gold:['金鳞鲹',0x214255,0x86bab6,0xfab436,.131,.783],
  tang:['蓝刺尾鱼',0x153dbe,0x129cee,0xffdb20,.226,.394],
  anthias:['金花鲈',0xe4422f,0xff892d,0xffb842,.151,.353],
  lamp:['灯笼鱼',0x102c51,0x285689,0x66fce9,.104,.379],
  saury:['秋刀鱼',0x1f4d70,0x94becc,0x7cafd2,.073,.717]
}

// The entire shoal is drawn in two instanced batches. Split at the caudal
// peduncle to preserve a different tail-beat phase for every fish.
function smallFish(kind){
  const [,dorsal,flank,fin,H]=shoals[kind],deep=kind==='lamp',tang=kind==='tang'
  const g=surface(),tail=surface()
  const back=color(dorsal),side=color(flank)
  const highlight=deep?new T.Color(.137,.824,1.62):color(0xfff9e1)
  const thick=H*.449
  g.loft(0,[[-.376,.008,0,.026,.019],[-.24,0,0,.537*H,thick*.58],[-.09,.012,0,.86*H,thick*.93],
    [.161,0,0,H,thick],[.29,-.005,0,.89*H,thick*.836],[.423,-.01,0,.46*H,.031],[.48,-.006,0,.001,.001]],
    tang?12:7,tang?10:7,(p,t,h,l,a)=>{
      const c=back.clone().lerp(side,smooth(.99,.134,h))
      if(tang)return c.lerp(color(0x071737),clamp(.96*spot((p[0]+.031)/.261,(h-.41*cos(t*9))/.314)+.819*smooth(.343,.548,h)))
      if(deep)return c.lerp(highlight,smooth(-.09,-.36,h)*.311)
      if(kind==='gold')return c.lerp(color(fin),.65*spot(.21,(h-.195)/.281)).lerp(highlight,smooth(.08,-.82,h))
      return c.lerp(highlight,smooth(.442,-.721,h)*(kind==='anthias'?.325:.924))
    })
  for(const s of sides){
    const sign=s<0
    g.patch(1,3,(u,v)=>{
      const x=mix(.198,-.247,v)-.082*u*(1-v)
      const y=H*(.82-.415*v+u*(.43-.271*v+.131*sin(PI*v)))
      g.point(x,y,s*.003,fin)
    },sign,false)
    g.patch(1,1,(u,v)=>g.point(.165-.138*u-.082*v,-.134*H-.033*u,s*(thick*.931+.072*u),fin),!sign,false)
    for(const [r,h,c] of [[.028,.0013,deep?highlight:ice],[.019,.0028,ink]]){
      g.patch(1,6,(u,v)=>g.point(.312+u*r*cos(v*tau),H*.173+u*r*sin(v*tau),s*(thick*.85+h),c),sign)
    }
    if(deep)for(let j=0;j<6;j++){
      const x=-.16+.064*j
      g.patch(1,4,(u,v)=>g.point(x+u*.011*cos(v*tau),H*-.326+u*.011*sin(v*tau),s*thick*.971,highlight),sign)
    }
    const span=tang?.154:kind==='gold'?.187:.123
    tail.patch(3,1,(u,v)=>{
      const a=span*u,l=mix(.025,-.131,u)+.036*sin(PI*u)
      const chord=(tang?.129:.096)*(1-u)+.052*sin(u*PI)
      tail.point(l-v*chord,a*s,.0045*(v-.5),fin)
    },s<0,false)
  }
  return [buildSteps(g.geometry).take(),buildSteps(tail.geometry).take()]
}

function shoal(root,cache,materials,kind,count,center,radii,depthBand,speed,phase){
  const [name,,,,,size]=shoals[kind],r=seedRandom(6133+count+floor(phase*173))
  const pair=cache[kind]??=smallFish(kind)
  const [body,tail]=pair.map(g=>{
    const fish=new T.InstancedMesh(g,kind==='lamp'?materials.lantern:materials.scales,count)
    fish.name=name
    fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
    root.add(fish);return fish
  })
  const seed=Array.from({length:count},(_,i)=>{
    const q=i*2.3999,v=r()*tau,h=sqrt(r()),tint=.68+.61*r()
    const tone=new T.Color(tint*(.83+.24*r()),tint,tint*(.81+.31*r()))
    body.setColorAt(i,tone);tail.setColorAt(i,tone)
    return [q,.61+.49*r(),h*sin(v),h*cos(v),r()*tau,size*(.663+.628*r())]
  })
  const [cx,cy,cz]=center,[rx,ry,rz]=radii,[minDepth,maxDepth]=depthBand
  const dummy=new T.Object3D(),pivot=new T.Matrix4(),fin=new T.Matrix4()
  dummy.rotation.order='YZX'
  const forward=cx>8&&abs(cz)<9
  const bounds=new T.Sphere(V(),hypot(rx*1.29,ry*1.37,rz*1.38)+2)
  body.boundingSphere=tail.boundingSphere=bounds
  return (t,D,route,lane,camera,record,heroY)=>{
    const band=range(D,minDepth,maxDepth),visible=abs(D-band)<42
    body.visible=tail.visible=visible
    if(!visible)return
    const time=t*speed,change=time*.21-route*8+phase
    const ox=cx+2.68*sin(change),oy=-10-band+cy+1.4*sin(time*.42+D*.092+phase)
    const oz=cz+1.27*cos(change*1.25+route*2)-lane*.113
    bounds.center.set(ox,oy,oz)
    let nearest=Infinity,dx,dy,dz
    for(let i=0;i<count;i++){
      const [q,rad,a,b,k,l]=seed[i]
      const wave=q+time*(.143+.072*rad)-route*3
      const c=cos(wave),s=sin(wave)
      const x0=rx*(rad*c+.183*a),z0=rz*(s*rad+.27*b)
      const curl=.38*sin(2*wave-time*.272+phase)+.21*sin(time*.796+q*.92)
      const y0=ry*(a*.73+curl)
      let x=ox+(forward?z0:x0)
      let z=oz+(forward?x0:z0)
      const y=range(oy+y0+.131*sin(time*2.23+q),-274.2,-10.96)
      // Near fish split around the pressure hull. Keep the forward window
      // clear and avoid placing an individual inside a free camera.
      if(forward)x+=max(0,5.13+.15*b-x)*(1-smooth(2.21,4.11,abs(z)))
      else z+=max(0,3.45+.19*b-z)*(1-smooth(4.68,6.45,abs(x)))
      const vx=forward?rz*c:-rx*s,vz=forward?-rx*s:rz*c
      const yaw=Math.atan2(-vz,vx)+.128*cos(time*5.49+k)
      const tailBeat=sin(t*(7.431+l*4.2)+k)
      dummy.position.set(x,y,z)
      dummy.rotation.set(.194*c+.136*sin(wave+time),yaw+.074*tailBeat,.12*cos(2*wave)+.054*sin(time*2.23+q))
      const near=smooth(.519,1.483,dummy.position.distanceTo(camera))
      const scale=l*near
      dummy.scale.setScalar(scale);dummy.updateMatrix()
      body.setMatrixAt(i,dummy.matrix)
      pivot.makeRotationY(.536*tailBeat).setPosition(-.369,.008,0)
      fin.multiplyMatrices(dummy.matrix,pivot)
      tail.setMatrixAt(i,fin)
      const dist2=x*x+z*z+square(y-heroY)
      if(dist2<nearest&&near>.5){nearest=dist2;dx=x;dy=y-heroY;dz=z}
    }
    body.instanceMatrix.needsUpdate=tail.instanceMatrix.needsUpdate=true
    if(nearest<Infinity)record(name,sqrt(nearest),dx,dy,dz)
  }
}

const species={
  hump:'座头鲸',sperm:'抹香鲸',dolphin:'宽吻海豚',whaleShark:'鲸鲨',shark:'灰礁鲨',
  manta:'蝠鲼',turtle:'绿海龟',squid:'大王乌贼',jelly:'发光水母'
}
const form={manta,turtle,squid,jelly:medusa}
function* ecosystem(root){
  const texture=yield* lateralSkin()
  const stock=(properties={})=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.533,metalness:.036,...properties
  })
  const materials={
    skin:stock({map:texture,bumpMap:texture,bumpScale:.017,roughness:.392}),
    scales:stock({roughness:.281,metalness:.239}),
    lantern:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
    glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
      opacity:.612,depthWrite:false,blending:T.NormalBlending,forceSinglePass:true}),
    mantle:stock({map:texture,bumpMap:texture,bumpScale:.023,emissive:0x491426,roughness:.314})
  }
  const active=[],cache={},rnd=seedRandom(65134)
  const clockFace=V()
  // Patrol cells are periodic in the 1280 m course coordinate. The forward
  // lanes cross the bow, leaving space for the submarine and its camera.
  function* animal(key,scale,origin,axes,band,rate,phase,freq,depthShift=0){
    const [ox,oy,oz]=origin,[rx,rz]=axes,[top,bottom]=band
    const light=key==='jelly',ray=key==='manta',slow=key==='hump'||key==='sperm'
    const skin=light?materials.glow:key==='squid'?materials.mantle:materials.skin
    const geometry=cache[key]??=yield* (form[key]?form[key]():cetacean(key))
    const o=new T.Mesh(geometry,skin)
    o.name=species[key];o.rotation.order='YZX'
    root.add(o)
    const pulse=rnd()*tau
    const clearance=ray?scale*.539:light?scale*.74:scale*.321
    active.push((t,D,route,lane,camera,record,heroY)=>{
      const yTarget=range(D+depthShift*(D-(top+bottom)*.5),top,bottom)
      if(abs(D-yTarget)>65){o.visible=false;return}
      const u=phase+rate*t+Math.sign(rate)*route*(slow?2:4)
      const swim=t*freq+pulse,a=sin(u),b=cos(u)
      const x=ox+rx*a
      const side=oz<0?-1:1,raw=oz+rz*b-.116*lane
      const safety=(ray?scale*1.018:scale*.691)+2.18
      const z=raw+side*(1-smooth(4.53+scale,6.28+scale,abs(x)))*max(0,safety-side*raw)
      const bob=light?.342*cos(swim):.212*scale*sin(.5*u+swim*.264)+.154*cos(1.21*swim)
      const y=range(-10-yTarget+oy+bob+1.93*sin(.076*D+u*.5+pulse),-275+clearance,-11.19-clearance)
      o.position.set(x,y,z)
      const distance=hypot(x,z,y-heroY)
      const near=o.position.distanceTo(camera)
      const fade=smooth(.75+scale*.23,2.5+.927*scale,near)*(1-smooth(42,63,abs(yTarget-D)))
      o.visible=fade>.001
      if(!o.visible)return
      o.scale.setScalar(fade*scale)
      const heading=light?.67*sin(.16*t+pulse):Math.atan2(rz*rate*a,rx*rate*b)
      const bank=ray?.354+.238*sin(u):light?.152:.063
      o.rotation.set(bank*(light?sin(.493*t+phase):sin(u+.67)),heading,.09*sin(.61*swim+u)+(light?.148*sin(u*2.5):0))
      o.morphTargetInfluences[0]=cos(swim)
      o.morphTargetInfluences[1]=sin(swim)
      if(fade>.7)record(o.name,distance,x,y-heroY,z)
    })
  }
  // Mother and calf travel together while the deeper-diving odontocete
  // follows the shelf below. The two metre marks are depth limits, not LODs.
  yield* animal('hump',6.86,[-8.4,3.28,15.8],[15.2,4.7],[8,73],.151,.05,1.716,-.085)
  yield* animal('hump',3.77,[-12.36,1.23,19.1],[15.2,4.7],[10,76],.151,.064,2.224,-.085)
  yield* animal('sperm',7.83,[-8.6,2.76,15.9],[12.3,5.7],[92,259],.117,.164,1.412,-.017)
  yield* animal('whaleShark',5.62,[27.4,1.91,.18],[4.14,11.9],[6,143],-.188,1.21,1.946,-.034)
  yield* animal('whaleShark',4.48,[4.31,-5.41,12.73],[11.13,3.83],[6,127],-.177,.85,2.256,-.061)
  yield* animal('manta',3.37,[15.6,-1.41,-.648],[3.75,8.21],[5,188],.293,1.117,2.349,-.052)
  yield* animal('manta',2.993,[-4.97,-4.38,6.42],[7.38,1.39],[4,131],.394,.145,2.763,-.058)
  yield* animal('manta',2.42,[4.71,3.06,10.45],[5.624,1.695],[123,260],-.258,.881,1.974,-.08)
  yield* animal('turtle',.987,[8.766,1.194,.163],[2.63,4.4],[3.8,69],.211,.782,2.235)
  yield* animal('turtle',1.214,[.83,2.108,5.147],[4.61,1.556],[5,103],-.261,.35,1.913)
  for(let i=0;i<4;i++){
    yield* animal('dolphin',1.377+.207*rnd(),[-5.317+i*2.63,1.96+i*.408,7.339+i*1.596],
      [9.62,1.83],[4.19,89],.493,.531-i*.036,4.146+.227*i,-.039)
    yield* animal('dolphin',1.346+.18*rnd(),[24.386+i*1.683,4.128-i*.91,-6.387+i*1.825],
      [7.486,9.593],[3.3,104],.468,.349+i*.221,3.742+.253*i,-.042)
  }
  yield* animal('shark',1.719,[-4.635,-1.37,6.246],[8.2,1.2],[9,162],-.381,.57,3.057)
  yield* animal('shark',1.649,[12.839,2.87,-1.53],[3.64,6.494],[6,146],.361,.467,3.242)
  yield* animal('shark',1.97,[-11.29,.861,-6.246],[7.19,2.619],[11,147],.354,1.992,3.444)
  yield* animal('squid',4.96,[23.374,2.51,-1.585],[4.327,9.612],[151,260],-.173,1.715,2.234,-.099)
  yield* animal('squid',3.773,[-3.461,-2.41,8.841],[8.639,3.366],[135,258],.232,.563,2.686,-.035)
  yield* animal('squid',2.237,[-6.731,4.438,5.816],[4.817,1.618],[175,260],.273,.132,3.221,-.055)
  for(let j=0;j<19;j++){
    const bow=j%2===0
    yield* animal('jelly',.371+rnd()**1.45*.944,[bow?9.33+12.31*rnd():-11.44+15.68*rnd(),-5.7+11*rnd(),bow?-7.73+16.5*rnd():5.11+9.731*rnd()],
      [1.771,1.311],[100+rnd()*76,260],.239+.044*rnd(),rnd()*tau,1.74+rnd()*1.64,.068)
  }
  for(const patch of [
    ['silver',201,[-7.27,-3.847,10.91],[11.43,2.788,3.71],[3.38,128],1.48,0],
    ['tang',37,[-2.17,-1.224,5.5],[6.76,1.811,1.24],[4.29,47],2.118,1.681],
    ['gold',42,[12.59,2.742,.23],[6.412,1.774,2.249],[4.511,126],1.462,1.197],
    ['anthias',55,[9.035,-1.31,-.193],[6.694,1.531,1.776],[3.67,73],1.887,.796],
    ['silver',188,[32.51,-3.102,2.11],[12.37,3.37,5.79],[6.4,134],1.29,3.418],
    ['saury',78,[-11.784,5.36,21.153],[15.718,2.659,2.234],[72.873,222],1.172,2.943],
    ['lamp',104,[16.124,-1.091,.36],[7.814,2.43,2.68],[97,260],1.699,.546],
    ['lamp',127,[-4.291,-3.651,8.739],[8.634,2.248,2.145],[120,260],1.434,1.444],
    ['saury',49,[11.24,2.751,3.224],[5.362,1.304,1.875],[116,258],1.543,.875],
  ]){yield;active.push(shoal(root,cache,materials,...patch))}
  const seen=new Map()
  function record(name,dist,dx,dy,dz){
    if(dist<(seen.get(name)?.dist??Infinity))seen.set(name,{name,dist,dx,dy,dz})
  }
  return function render(course,hero,camera,w,sightings){
    const t=course.t||0,D=course.depth,lane=course.world?0:hero.position.z-342
    const route=(hero.position.x-19)*tau/1280
    root.position.set(hero.position.x,0,hero.position.z)
    clockFace.copy(camera.position).sub(root.position)
    seen.clear()
    for(const move of active)move(t,D,route,lane,clockFace,record,hero.position.y)
    for(const observation of seen.values())sightings.push(observation)
    sightings.sort((a,b)=>a.dist-b.dist)
  }
}

export function marineLife(scene){
  let root=group()
  const sightings=[]
  root.name='Open water fauna'
  root.visible=false
  const swim=buildSteps(()=>ecosystem(root))
  function update(course,hero,camera,w){
    sightings.length=0
    root.visible=course?.id==='sub'&&course.depth>.4
    if(!root.visible){root.removeFromParent();return}
    if(!root.parent)scene.add(root)
    swim.take()(course,hero,camera,w,sightings)
  }
  update.prepare=key=>key!=='sub'||swim.step()
  update.peek=key=>key==='sub'&&swim.ready?[root]:[]
  update.evict=(keep,trees)=>{
    if(keep.has('sub')||!swim.reset())return
    trees.add(root);sightings.length=0
    root=group();root.name='Open water fauna';root.visible=false
  }
  update.sightings=sightings
  return update
}
