import {customRoad} from './roadCustom.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {V,group,PI,tau,sin,cos,mix,clamp,smooth} from './model.js'

const signs=[-1,1], yAxis=V(0,1,0)
const black=0x17191c,iron=0x373b3e,chrome=0xc8d0d3,steel=0x737c7f,brass=0xe5a658
const pearl=0xffe9bc,wine=0x710f14,red=0xfb3018,tan=0xb15e32
const rubber='rubber',alloy='alloy',paint='paint',leather='leather',lamp='lamp',tail='tail'

// Keep moving assemblies separate. Combine all static details of a given
// finish, retaining smooth normals, local UVs and linear-space vertex dye.
export function atelier(parent,materials){
  const buckets=new Map()
  function part(k,c,g,p,rotation){
    if(!buckets.has(k))buckets.set(k,{pos:[],norm:[],uv:[],rgb:[],idx:[]})
    const {pos,norm,uv,rgb,idx}=buckets.get(k),start=pos.length/3
    if(rotation)g.applyQuaternion(rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation)))
    if(p)g.translate(...p)
    const {position:a,normal:b,uv:d}=g.attributes,dye=typeof c==='function',color=new T.Color(dye?0xffffff:c)
    for(let i=0;i<a.count;i++){
      pos.push(a.getX(i),a.getY(i),a.getZ(i))
      norm.push(b.getX(i),b.getY(i),b.getZ(i))
      uv.push(d?d.getX(i):0,d?d.getY(i):0)
      if(dye)c(color,d.getX(i),d.getY(i))
      rgb.push(color.r,color.g,color.b)
    }
    if(g.index)for(const i of g.index.array)idx.push(start+i)
    else for(let i=0;i<a.count;i++)idx.push(start+i)
    g.dispose()
  }
  function rod(k,c,a,b,r,r2=r,n=12){
    const u=V(...a),v=V(...b),g=new T.CylinderGeometry(r2,r,u.distanceTo(v),n)
    part(k,c,g,u.clone().lerp(v,.5).toArray(),new T.Quaternion().setFromUnitVectors(yAxis,v.sub(u).normalize()))
  }
  function box(k,c,p,d,r=0,rot){
    part(k,c,r?new RoundedBoxGeometry(...d,1,r):new T.BoxGeometry(...d),p,rot)
  }
  function ball(k,c,p,d,rot,n=20){part(k,c,new T.SphereGeometry(1,n,Math.ceil(n*.56)).scale(...d),p,rot)}
  function ring(k,c,p,r,w,rot,n=40,m=8){part(k,c,new T.TorusGeometry(r,w,m,n),p,rot)}
  function path(k,c,a,r,n=18,m=7,loop=false){
    part(k,c,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(v=>V(...v)),loop),n,r,m,loop))
  }
  function sheet(k,c,u,v,fn,flip=false){
    const pos=[],idx=[],uv=[]
    for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
      const x=i/u,y=j/v,o=j*(u+1)+i
      pos.push(...fn(x,y));uv.push(x,y)
      if(i&&j){
        const a=o-u-2,b=a+1,d=o-1
        if(flip)idx.push(a,d,b,b,d,o)
        else idx.push(a,b,d,b,o,d)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    part(k,c,g)
  }
  function finish(){
    for(const [k,b] of buckets){
      const g=new T.BufferGeometry()
      for(const [name,a,n] of [['position',b.pos,3],['normal',b.norm,3],['color',b.rgb,3],['uv',b.uv,2]])
        g.setAttribute(name,new T.Float32BufferAttribute(a,n))
      g.setIndex(b.idx)
      const o=new T.Mesh(g,materials[k])
      o.castShadow=!o.material.transparent&&k!==lamp&&k!==tail
      o.receiveShadow=true
      parent.add(o)
    }
    buckets.clear()
    return parent
  }
  return {part,rod,box,ball,ring,path,sheet,finish}
}
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
function finishes(){
  const surface=(roughness,metalness,more)=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness,metalness,...more
  })
  return {
    paint:new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,metalness:.45,roughness:.212,clearcoat:.96,clearcoatRoughness:.112}),
    rubber:surface(.731,.028),leather:surface(.486,.08),alloy:surface(.217,.826),
    glass:surface(.143,.12,{transparent:true,opacity:.29,depthWrite:false,forceSinglePass:true}),
    lamp:surface(.128,.153,{emissive:0xffefca}),tail:surface(.213,.17,{emissive:0xfd1806}),
    flare:surface(.186,.18,{emissive:0xff8531}),dash:surface(.178,.15,{emissive:0x6ad8fd,emissiveIntensity:.76})
  }
}

function wheel(parent,materials,x,r,w,isCar=false,side=1,style='',lateral){
  const pivot=group(parent,x,r+(style==='trail'?.021:0),lateral??side*(style==='trail'?.913:style==='race'?.841:isCar?.824:0)),spin=group(pivot)
  const b=atelier(spin,materials)
  const rim=r*(style==='trail'?.583:style==='race'?.645:isCar?.748:w>.16?.652:.703),half=w/2
  // Revolve the crown, the rolled shoulder and the slightly inset sidewall.
  const profile=[[rim,-half*.86],[rim+.016,-half*.98],[r-.041,-half],[r-.016,-half*.91],
    [r-.004,-half*.762],[r,-half*.57],[r,half*.57],[r-.004,half*.762],
    [r-.016,half*.91],[r-.041,half],[rim+.016,half*.98],[rim,half*.86]]
  b.sheet(rubber,0x1c1e21,80,profile.length-1,(u,v)=>{
    const [R,z]=profile[Math.round(v*(profile.length-1))]
    return [R*cos(tau*u),R*sin(tau*u),z]
  })
  b.rod(alloy,0x30363c,[0,0,-half*.86],[0,0,half*.86],rim,rim,56)
  const both=isCar&&style!=='sport'?[side]:signs
  for(const s of both){
    const z=half*s,face=z*.961
    for(const [k,c,R,W,depth] of [[alloy,chrome,rim,.011,.95],[rubber,iron,rim+.021,.00195,1],[rubber,iron,r-.044,.002,1],[alloy,isCar?0x2d363b:brass,rim-.016,.004,.949]])
      b.ring(k,c,[0,0,z*depth],R,W,undefined,52,6)
    const disk=rim*.726
    b.rod(alloy,steel,[0,0,z*.879],[0,0,z*.903],disk,disk,48)
    b.rod(alloy,iron,[0,0,z*.899],[0,0,z*.922],disk*.48,disk*.48,24)
    for(let i=0;i<28;i++){
      const a=i*tau/28,R=disk*(i%2?.783:.929)
      b.rod(rubber,black,[R*cos(a),R*sin(a),z*.901],[R*cos(a),R*sin(a),z*.908],.006,.006,6)
    }
    if(isCar){
      // Split forged spokes, machined highlights over the graphite barrels.
      for(let j=0;j<5;j++)for(const f of signs){
        const a=j*tau/5+.24
        function spoke(q,v,d=0){
          const R=mix(.035,rim-.008,q),angle=a+f*(.053+.202*q)+.087*q
          const width=(.012+.009*(1-q))*(v*2-1)
          return [R*cos(angle)-width*sin(angle),R*sin(angle)+width*cos(angle),s*(half*(.951+.101*sin(q*PI))+d)]
        }
        b.sheet(alloy,0x596470,7,2,(u,v)=>spoke(u,v),s<0)
        for(const f2 of [0,1])b.sheet(alloy,chrome,7,1,(u,v)=>spoke(u,f2,.003-.014*v))
      }
    }else{
      for(let j=0;j<22;j++){
        const a=j*tau/22,c=a+(j%2?1:-1)*.376
        b.rod(alloy,chrome,[.047*cos(a),.047*sin(a),s*(half+.002)],[(rim-.015)*cos(c),(rim-.015)*sin(c),s*half*.941],.0034,.0029,5)
      }
    }
    b.rod(alloy,isCar?black:chrome,[0,0,face],[0,0,face+.021*s],.058,.049,22)
    b.rod(alloy,brass,[0,0,face+.021*s],[0,0,face+.024*s],.022,.019,16)
    for(let j=0;j<5;j++){
      const a=j*tau/5
      b.rod(alloy,chrome,[.037*cos(a),.037*sin(a),face+.02*s],[.037*cos(a),.037*sin(a),face+.029*s],.006,.006,6)
    }
    const caliper=atelier(pivot,materials)
    caliper.box(paint,isCar?0xff9b18:0x392a21,[-disk*.856,.024,z*.928],[.059,.127,.021],.009,[0,0,-.19])
    caliper.finish()
  }
  for(let j=-1;j<=1;j++)b.ring(rubber,0x0a0b0c,[0,0,j*half*.415],r-.0013,.002,undefined,64,4)
  for(let j=0;j<44;j++)for(const s of signs){
    const a=j*tau/44+.019*s
    b.sheet(rubber,0x0e0e10,3,1,(u,v)=>{
      const A=a+.083*u+.017*v,R=r+.0007-.0085*u**5
      return [R*cos(A),R*sin(A),s*half*(.12+.696*u)]
    })
  }
  if(style==='white'||style==='truck'){
    const pos=side*half
    b.ring(rubber,style==='white'?pearl:iron,[0,0,pos],rim+.039,.025,null,52,6)
    b.rod(alloy,chrome,[0,0,pos],[0,0,pos+.013*side],rim*.779,rim*.764,32)
    b.ball(alloy,steel,[0,0,pos+.016*side],[rim*.594,rim*.594,.036])
    if(style==='truck')for(let i=0;i<10;i++){
      const a=tau*i/10,r=rim*.663
      b.rod(alloy,iron,[r*cos(a),r*sin(a),pos],[r*cos(a),r*sin(a),pos+.028*side],.023,.023,8)
    }
  }
  if(style==='trail'){
    for(let j=0;j<30;j++)for(const s of signs){
      const a=tau*(j+(s>0?.414:0))/30
      b.box(rubber,0x292724,[r*cos(a),r*sin(a),s*half*.482],[.036,.062,half*1.204],0,[.27*s,0,a,'ZXY'])
    }
    b.ring(paint,0xff9327,[0,0,side*half],rim+.022,.013)
    for(let j=0;j<16;j++){
      const a=tau*j/16,R=rim+.021
      b.rod(alloy,chrome,[R*cos(a),R*sin(a),side*half],[R*cos(a),R*sin(a),side*(half+.02)],.008,.008,6)
    }
  }
  if(style==='race'&&r>.209){
    b.ring(rubber,0xf83b2e,[0,0,side*half],r-.073,.008)
    b.ring(rubber,0xee4242,[0,0,side*half],r-.066,.003)
    for(let j=0;j<10;j++)b.box(rubber,0xffd5a4,[(r-.049)*cos(j*.094),(r-.049)*sin(j*.094),side*half],[.015,.015,.005],0,[0,0,j*.094-.3])
  }
  b.finish()
  return (travel,yaw=0)=>{spin.rotation.z=-travel/r;pivot.rotation.y=yaw}
}
function cruiser(groupRoot,m){
  const b=atelier(groupRoot,m),wheels=[wheel(groupRoot,m,-.836,.347,.22),wheel(groupRoot,m,.839,.357,.137)]
  // Seamless rolled fenders and the sprung rear triangle.
  for(const [x,y,r,width,a0,a1] of [[-.836,.347,.374,.122,.447,3.59],[.839,.357,.387,.087,.73,2.752]]){
    function arch(u,v){
      const a=mix(a0,a1,u),q=2*v-1,R=r-.036*q**4
      return [x+R*cos(a),y+R*sin(a),width*q]
    }
    b.sheet(paint,wine,44,16,arch)
    for(const s of signs){
      b.path(alloy,chrome,samples(27,u=>arch(u,s>0?1:0)),.006,28)
      b.path(paint,brass,samples(27,u=>arch(u,.5+s*.398)),.0028,28)
    }
  }
  for(const s of signs){
    const pt=(x,y,z=.111)=>[x,y,s*z]
    b.path(paint,black,[pt(-.86,.35),pt(-.62,.384),pt(-.372,.239),pt(.26,.238),pt(.352,.353),pt(.444,.837)],.029,28)
    b.path(paint,black,[pt(-.385,.233),pt(-.474,.571),pt(-.235,.704),pt(.438,.887,.043)],.024,18)
    b.rod(alloy,steel,pt(-.843,.346,.127),pt(-.331,.339,.127),.027,.037)
    b.rod(alloy,chrome,pt(-.856,.349,.129),pt(-.59,.632,.129),.023,.025)
    b.path(alloy,chrome,samples(84,u=>[-.811+.191*u+.027*sin(16*PI*u),.395+.205*u-.025*sin(16*PI*u),s*.136+.037*cos(16*PI*u)]),.006,86,6)
    for(const X of [[-.836,.347,.124],[.839,.357,.092]]){
      const [x,y,z]=X
      b.rod(alloy,chrome,pt(x,y,z-.04),pt(x,y,z+.024),.032,.025,10)
    }
    // Chrome telescopic fork through two triple clamps.
    const fork=u=>pt(.839-.514*u,.357+.698*u,.096)
    b.rod(alloy,chrome,fork(-.049),fork(1),.021,.021,20)
    b.rod(alloy,steel,fork(-.048),fork(.465),.034,.029,20)
    for(const q of [.059,.442,.795,.935])b.rod(alloy,chrome,fork(q),fork(q+.032),.036,.036,20)
    b.path(alloy,chrome,[pt(.406,.976,.086),pt(.403,1.066,.148),pt(.365,1.096,.266),pt(.268,1.054,.382),pt(.223,1.042,.474)],.016)
    b.rod(rubber,black,pt(.281,1.06,.319),pt(.215,1.038,.465),.025,.025)
    for(const t of [0,.12,.24,.36,.48,.6,.72,.84,1])b.rod(alloy,t===0||t===1?chrome:iron,pt(.281-.067*t,1.06-.022*t,.32+.145*t),pt(.278-.067*t,1.059-.022*t,.326+.145*t),.027,.027)
    b.path(alloy,chrome,[pt(.307,1.064,.309),pt(.301,1.053,.377),pt(.254,1.022,.464)],.008)
    b.path(rubber,iron,[pt(.308,1.073,.31),pt(.395,.972,.24),pt(.461,.846,.171),pt(.176,.582,.097)],.006)
    b.path(alloy,chrome,[pt(.296,1.062,.31),pt(.289,1.134,.31),pt(.294,1.184,.392)],.008)
    b.ball(alloy,iron,pt(.304,1.187,.418),[.021,.046,.078],[0,.36*s,0])
    b.ball(alloy,chrome,pt(.289,1.187,.425),[.008,.041,.072],[0,.36*s,0])
    b.rod(alloy,steel,pt(.059,.307,.122),pt(.059,.307,.32),.019)
    b.rod(rubber,black,pt(.059,.309,.193),pt(.059,.309,.313),.026)
    for(let i=0;i<6;i++)b.rod(alloy,chrome,pt(.059,.309,.2+.021*i),pt(.059,.309,.204+.021*i),.027)
    b.ball(paint,black,pt(-.498,.509,.127),[.14,.099,.052],[0,0,.31])
    b.ball(alloy,brass,pt(-.48,.533,.177),[.056,.012,.005],[0,0,.19])
    for(const [x,y,z] of [[.539,.941,.153],[-1.072,.601,.167]]){
      b.rod(alloy,chrome,pt(x,y,.067),pt(x,y,z),.014)
      b.ball(alloy,black,pt(x,y,z),[.041,.034,.034])
      b.ball('flare',0xff6f0a,pt(x+(x>0?.026:-.026),y,z),[.019,.03,.03])
    }
  }
  for(const q of [.806,.951])b.rod(alloy,steel,[.839-.514*q,.357+.698*q,-.096],[.839-.514*q,.357+.698*q,.096],.028)
  // A sculpted two-tone teardrop tank with recessed gold and ivory panels.
  function tank(u,a){
    const x=-.182+.566*u,k=Math.max(0,sin(PI*u))**.498*(.717+.49*u)
    return [x,.725+.146*u+.139*cos(a)*k,.169*sin(a)*k]
  }
  b.sheet(paint,wine,52,48,(u,v)=>tank(u,tau*v))
  for(const s of signs){
    const inset=(u,v)=>{
      const p=tank(.17+.702*u,s*(1.381+(v-.5)*1.09*sin(PI*u)**.65+.14*u))
      p[2]+=.0017*s
      return p
    }
    b.sheet(paint,0xefd49d,32,12,inset)
    for(const v of [0,1])b.path(alloy,brass,samples(22,u=>inset(u,v)),.003,22)
    b.ball(alloy,iron,[.187,.862,s*.18],[.067,.031,.009],[0,0,.18])
    for(let i=0;i<3;i++)b.box(alloy,brass,[.185+.017*i,.864+.005*i,s*.191],[.009,.033-.006*i,.004],0,[0,0,-.36])
  }
  b.rod(alloy,chrome,[.227,.965,0],[.224,.993,0],.046,.04,24)
  b.rod(alloy,black,[.268,.986,0],[.219,1.039,0],.059,.056,28)
  b.rod('dash',0x426477,[.217,1.039,0],[.214,1.042,0],.047,.047,24)
  b.ball(leather,0x422019,[-.506,.619,0],[.292,.053,.179],[0,0,-.051])
  b.ball(leather,0x602f1c,[-.728,.704,0],[.154,.063,.156],[0,0,-.371])
  for(const s of signs)b.path(leather,0xcb9062,[[-.761,.686,.138*s],[-.65,.638,.157*s],[-.52,.637,.172*s],[-.36,.628,.149*s],[-.249,.62,.081*s]],.004)
  b.ball(alloy,chrome,[.526,.896,0],[.13,.114,.114])
  b.ring(alloy,chrome,[.614,.904,0],.103,.014,[0,PI/2,0])
  b.ball(lamp,0xfff0d7,[.611,.904,0],[.062,.103,.103])
  for(let i=-5;i<=5;i++)b.path(lamp,pearl,samples(8,u=>{
    const z=.016*i,y=2*(u-.5)*Math.sqrt(.0099-z*z)
    return [.612+.062*Math.sqrt(1-(y*y+z*z)/.01061),.904+y,z]
  }),.0015,8,4)
  b.ball(tail,0xef2419,[-1.143,.556,0],[.054,.039,.091])
  b.box(alloy,steel,[-1.195,.467,0],[.014,.099,.161],.005,[0,0,-.231])
  // Heat shields, rolled slash-cut ends and twin exhaust headers.
  for(const i of [0,1]){
    const y=.197+.098*i,z=.217+.028*i
    b.path(alloy,chrome,[[.233-.446*i,.619,.121],[.284-.486*i,.519,.181],[.243-.387*i,y+.105,z],[.15-.345*i,y,z],[-.468,y,z]],.035,32,12)
    b.rod(alloy,chrome,[-.277,y,z],[-.899,y,z],.046,.047,24)
    for(const x of [-.882,-.439])b.rod(alloy,steel,[x,y,z],[x-.023,y,z],.049,.049,24)
    b.rod(rubber,black,[-.899,y,z],[-.901,y,z],.037,.037,20)
  }
  b.box(alloy,iron,[-.532,.343,-.159],[.612,.144,.074],.034)
  // Tooled leather panniers, hand straps, a small running light and two
  // separate copper fuel lines distinguish the cruiser in the rear view.
  for(const s of signs){
    const p=(x,y,z)=>[x,y,z*s]
    b.box(leather,0x311c15,p(-.891,.498,.208),[.339,.218,.147],.061,[0,0,-.098])
    b.box(leather,0x583022,p(-.886,.566,.22),[.355,.133,.147],.051,[0,0,-.098])
    for(const j of signs){
      const x=-.884+.094*j
      b.box(leather,0x221916,p(x,.516-.013*j,.292),[.038,.19,.012],.005)
      b.box(alloy,brass,p(x,.479-.013*j,.303),[.051,.052,.016],.007)
      b.box(leather,0x3b2118,p(x,.479-.013*j,.311),[.034,.029,.009],.003)
      b.rod(alloy,chrome,p(x,.458-.013*j,.319),p(x,.5-.013*j,.319),.003)
    }
    b.path(leather,0xd5945a,[p(-1.039,.564,.284),p(-.984,.526,.294),p(-.824,.505,.294),p(-.734,.516,.283)],.002,15,5)
    b.path(alloy,brass,[p(.114,.792,.129),p(-.047,.719,.147),p(-.145,.645,.141),p(-.194,.565,.147)],.008,17,6)
    b.path(alloy,chrome,[p(-1.109,.686,.142),p(-.849,.744,.154),p(-.67,.687,.139)],.012,22,6)
    b.rod(tail,red,p(-1.124,.53,.118),p(-1.153,.504,.131),.022,.021)
    for(let i=0;i<4;i++)b.box(alloy,chrome,p(-.177+.028*i,.489,.196),[.006,.058,.004])
  }
  b.finish()
  const motor=group(groupRoot),e=atelier(motor,m)
  e.rod(alloy,steel,[-.097,.392,-.153],[-.097,.392,.166],.159,.152,32)
  for(const s of signs){
    const P=(u,z=0)=>[-.049+s*.248*u,.382+.282*u,z]
    e.rod(alloy,black,P(.12),P(1),.102,.105,20)
    for(let j=0;j<12;j++){
      const u=.331+j*.05
      e.rod(alloy,j%2?steel:chrome,P(u),P(u+.012),.117,.117,16)
    }
    e.rod(alloy,chrome,P(.89),P(1.04),.116,.109,12)
    for(const j of signs){
      e.rod(alloy,chrome,P(.249,.11*j),P(.97,.11*j),.011)
      e.path(rubber,iron,[P(.906,.082*j),P(1.063,.116*j),[.028,.71,.084*j],[-.19,.573,.129*j]],.006)
    }
    for(const [x,y,r,z] of [[-.097,.392,.129,.181],[.058,.518,.116,.203]]){
      e.rod(alloy,black,[x,y,.113*s],[x,y,z*s],r,r,36)
      e.ring(alloy,chrome,[x,y,z*s],r-.008,.012)
      e.ball(alloy,chrome,[x,y,z*s],[r*.738,r*.738,.028])
      e.ring(alloy,brass,[x,y,(z+.024)*s],r*.395,.003)
      for(let i=0;i<8;i++){
        const a=tau*i/8,p=[x+r*.781*cos(a),y+r*.781*sin(a)]
        e.rod(alloy,steel,[...p,(z+.004)*s],[...p,(z+.011)*s],.006,.006,6)
      }
    }
  }
  e.finish()
  return {seat:[-.21,.67,0,.92],size:[2.45,1.24,.97],move(t,travel,steer,speed,boost){
    wheels[0](travel);wheels[1](travel,-steer*.11)
    motor.position.y=(.0011+.002*boost)*sin(t*(48+Math.abs(speed)*1.5))
  }}
}

function spyder(root,m){
  const b=atelier(root,m),wheels=[],R=.353
  for(const s of signs)for(const x of [-1.364,1.364])wheels.push(wheel(root,m,x,R,x>0?.266:.315,true,s))
  // Sections of the coachwork. Interpolate both shoulder and deck heights
  // independently. A wheel aperture is cut out of the side, not painted on.
  const rows=[
    [-2.24,.759,.644,.596],[-2.202,.858,.728,.684],[-2.09,.955,.782,.751],
    [-1.82,1.016,.798,.82],[-1.406,1.024,.81,.856],[-1.061,.977,.794,.808],
    [-.834,.931,.776,.766],[-.49,.908,.757,.739],[-.05,.902,.722,.716],
    [.45,.929,.728,.728],[.81,.968,.731,.759],[1.24,.993,.677,.808],
    [1.543,.997,.612,.793],[1.787,.982,.52,.679],[2.06,.932,.437,.517],
    [2.197,.821,.392,.416],[2.251,.612,.383,.367]
  ]
  function read(x,k){
    const i=Math.max(1,rows.findIndex(v=>v[0]>=Math.min(2.251,x)))
    const a=rows[Math.max(0,i-2)],b=rows[i-1],c=rows[i],d=rows[Math.min(rows.length-1,i+1)]
    const t=clamp((x-b[0])/(c[0]-b[0])),t1=1-t
    return mix(b[k],c[k],t*t*(3-2*t))+t*t1*(c[0]-b[0])*(t1*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]))
  }
  function roof(x,q,h=0){
    const t=Math.abs(q)
    const y=mix(read(x,2),read(x,3),smooth(.486,.856,t))-.031*smooth(.901,1,t)
      +.012*sin(PI*t)**2-.024*Math.exp(-((t-.561)**2)*147)*smooth(.512,1,x)
    return [x,y+h,read(x,1)*q]
  }
  function arch(x){
    const d=Math.abs(Math.abs(x)-1.364)
    return .145+(.209+Math.sqrt(Math.max(0,.395**2-d*d)))*(1-smooth(.39,.425,d))
  }
  function flank(x,v,s,d=0){
    const y=mix(arch(x),read(x,3)-.031,v)
    const inset=.076*(1-smooth(.026,.87,v))+.029*sin(PI*v)-.018*sin(PI*2*v)
    const archLip=.015*(1-smooth(.378,.421,Math.abs(Math.abs(x)-1.364)))
    const vent=.063*Math.exp(-((x+.503)**2)*3)*sin(v*PI)**2
    return [x,y,(read(x,1)+d-inset*(1-smooth(.157,.357,arch(x)))-vent+archLip*(1-v))*s]
  }
  const aft=-1.049,fore=.562
  for(const s of signs){
    for(const [x0,x1,q] of [[-2.24,aft,0],[aft,fore,.734],[fore,2.251,0]]){
      b.sheet(paint,red,Math.ceil((x1-x0)*34),q?12:26,(u,v)=>roof(mix(x0,x1,u),s*mix(q,1,v)),s>0)
    }
    b.sheet(paint,red,358,13,(u,v)=>flank(mix(-2.24,2.251,u),v,s),s<0)
    b.sheet(rubber,black,180,2,(u,v)=>{
      const p=flank(mix(-2.24,2.251,u),0,s)
      p[2]-=s*.34*v;p[1]-=.015*v
      return p
    })
    for(const x0 of [-1.364,1.364]){
      b.path(paint,red,samples(70,u=>flank(x0+.418*(u*2-1),.009,s,.001)),.009,64)
      b.sheet(rubber,black,44,2,(u,v)=>[x0-.391*cos(PI*u),.353+.39*sin(PI*u),s*(.556+.412*v)])
    }
    // The sculpted outer sill returns into an air scoop behind each door.
    b.path(alloy,black,[[-1.023,.164,.89*s],[-.85,.134,.938*s],[.132,.123,.891*s],[.947,.147,.961*s]],.036,22,9)
    b.path(paint,red,[[-.953,.181,.927*s],[-.673,.236,.914*s],[.232,.179,.877*s],[.937,.168,.946*s]],.027,24)
    const scoop=(u,v,offset=.004)=>{
      const x=mix(-.93+.142*v,.111-.62*v,u)
      return flank(x,.202+.594*v*(1-u**1.28)+.081*u,s,offset)
    }
    b.sheet(rubber,0x101419,38,16,scoop)
    b.path(paint,red,samples(29,u=>scoop(u,1,.018)),.022,26)
    b.path(alloy,steel,samples(25,u=>scoop(u,0,.011)),.008,22)
    for(let j=1;j<=4;j++)b.path(alloy,iron,samples(8,u=>scoop(j*.036,u,.01)),.007,8,5)
    b.path(rubber,black,[flank(-.771,1,s,.002),flank(-.642,.834,s,.002),flank(-.512,.677,s,.003),flank(-.35,.528,s,.005),flank(-.046,.263,s,.008),flank(.668,.121,s,.005),flank(.713,.286,s,.005),flank(.665,.76,s,.005),flank(.536,.999,s,.002)],.0043,52)
    b.path(alloy,iron,samples(16,u=>flank(-.62+.157*u,.932,s,.009)),.012,12)
    b.path(alloy,chrome,samples(16,u=>flank(-.62+.154*u,.941,s,.014)),.004,12)
    // Twin rising LED eyebrows nested in smoked projector enclosures.
    const head=(u,v,h=.004)=>roof(1.663+.425*u-.068*v,(.913-.292*u+.084*v*(.41+sin(PI*u)))*s,h)
    b.sheet(alloy,0x15232b,28,9,head)
    for(const v of [.139,.844])b.path(lamp,0xfbfff9,samples(23,u=>head(.042+.87*u,v,.014)),.009,23,6)
    for(let i=0;i<3;i++){
      const [x,y,z]=head(.207+.168*i,.46,.012)
      b.ball(alloy,chrome,[x,y,z],[.034,.02,.035],[0,0,-.51],14)
      b.ball(lamp,pearl,[x+.008,y+.012,z],[.024,.011,.025],[0,0,-.51],12)
    }
    b.path(paint,red,samples(38,u=>roof(.601+u*1.389,s*(.669-.282*u),.002)),.008,38)
    // Braked carbon vents, engine lid vanes and rear buttresses.
    for(let i=0;i<6;i++){
      const x=-1.887+.069*i
      b.path(rubber,iron,samples(9,u=>roof(x+.054*u,s*(.098+.394*u),.006)),.017,10,5)
    }
    b.sheet(paint,red,37,22,(u,v)=>{
      const q=roof(-1.852+.827*u,s*(.071+.662*v),-.004)
      q[1]+=.262*u**1.6*sin(PI*v)**1.32
      return q
    })
    b.path(alloy,iron,[[-1.044,.808,.178*s],[-1.048,.99,.242*s],[-1.049,1.053,.369*s],[-1.032,.993,.505*s],[-1.024,.791,.566*s]],.027,26)
    // Side mirror stalks are independent from the sloping A-pillars.
    b.path(alloy,iron,[[.382,.744,.846*s],[.336,.817,.934*s],[.278,.827,1.024*s]],.023,16)
    b.ball(paint,red,[.273,.856,1.026*s],[.106,.065,.122],[0,.437*s,.081])
    b.ball(alloy,chrome,[.203,.846,1.059*s],[.016,.047,.094],[0,.437*s,.081])
    b.path(lamp,pearl,[[.333,.84,1.124*s],[.378,.835,1.071*s],[.381,.836,1.007*s]],.005,10)
    // Cockpit shell and hand-stitched sports seats.
    b.sheet(leather,black,24,3,(u,v)=>{
      const [x,y,z]=roof(mix(aft,fore,u),.734*s)
      return [x,mix(y,.174,v),z-.034*s*v]
    })
    b.path(leather,iron,samples(24,u=>roof(mix(aft,fore,u),.734*s,.004)),.019,21)
    const z=.36*s
    b.box(leather,tan,[-.494,.384,z],[.819,.176,.516],.082)
    b.box(leather,0x763b21,[-.94,.646,z],[.162,.593,.529],.075,[0,0,.205])
    b.box(leather,tan,[-.895,.656,z],[.117,.551,.392],.054,[0,0,.205])
    b.box(leather,tan,[-.983,.95,z],[.122,.24,.337],.057,[0,0,.206])
    for(const f of signs){
      b.ball(leather,tan,[-.864,.669,z+.224*f],[.128,.293,.084],[0,0,.211])
      b.path(leather,pearl,[[-.12,.46,z+.188*f],[-.48,.475,z+.188*f],[-.761,.485,z+.181*f],[-.796,.521,z+.171*f],[-.851,.795,z+.142*f],[-.894,.904,z+.138*f]],.003,16,5)
    }
    for(let j=0;j<6;j++)b.rod(leather,0x904323,[-.801-j*.012,.516+j*.051,z-.138],[-.801-j*.012,.516+j*.051,z+.138],.009)
    b.rod(alloy,chrome,[-2.25,.239,.674*s],[-2.073,.239,.674*s],.076,.076,32)
    b.rod(rubber,black,[-2.255,.239,.674*s],[-2.246,.239,.674*s],.063,.063,28)
  }
  for(const x of [aft,fore])b.sheet(leather,black,26,2,(u,v)=>{
    const [a,y,z]=roof(x,(u*2-1)*.736)
    return [a,mix(y,.163,v),z]
  })
  for(const x of [-2.24,2.251])b.sheet(paint,red,64,4,(u,v)=>{
    const [xx,y,z]=roof(x,2*u-1)
    return [xx,mix(.145,y,v),z*(.91+.09*v)]
  })
  // Jet intakes wrap around the taper of the nose.
  b.box(rubber,black,[2.195,.272,0],[.139,.206,1.389],.06)
  for(let i=0;i<5;i++)b.box(alloy,iron,[2.263,.20+i*.035,0],[.009,.008,1.246],.003)
  for(const s of signs){
    b.box(rubber,black,[2.113,.284,.733*s],[.12,.229,.356],.052,[0,.451*s,0])
    for(let i=0;i<4;i++)b.box(alloy,iron,[2.176,.207+.047*i,.752*s],[.013,.013,.271],.005,[0,.451*s,0])
    b.box(paint,red,[2.227,.261,.481*s],[.111,.301,.085],.037,[.379*s,.32*s,-.061])
    b.path(alloy,iron,[[2.266,.119,0],[2.274,.129,.484*s],[2.186,.126,.87*s],[1.937,.143,.907*s],[1.817,.158,.937*s]],.031)
    b.box(alloy,black,[-2.205,.61,.561*s],[.121,.148,.626],.052,[0,-.188*s,0])
    for(const y of [.575,.646])b.path(tail,0xff2519,[[-2.287,y,.291*s],[-2.286,y,.584*s],[-2.229,y+.034,.814*s],[-2.186,y+.043,.871*s]],.014,18)
    b.box(rubber,black,[-2.22,.404,.454*s],[.091,.1,.771],.039,[0,-.087*s,0])
    for(let j=0;j<4;j++)b.box(alloy,iron,[-2.214,.179,(.106+j*.127)*s],[.18,.145,.026],.01,[0,0,-.25])
  }
  b.box(paint,red,[2.009,.466,0],[.132,.026,.157],.011,[0,0,-.32])
  b.box(alloy,brass,[2.022,.477,0],[.088,.017,.068],.007,[0,0,-.32])
  b.box(rubber,black,[0,.161,0],[4.351,.081,1.458],.037)
  b.box(leather,iron,[.385,.608,0],[.326,.256,1.329],.079)
  b.box(leather,tan,[.217,.603,0],[.131,.188,1.306],.055)
  b.box(leather,iron,[-.127,.373,0],[.819,.318,.149],.074)
  b.box('dash',0x264469,[.132,.661,0],[.026,.156,.213],.013,[0,0,.186])
  b.ball(leather,black,[.276,.726,.36],[.18,.117,.245])
  for(const s of signs){
    b.rod(alloy,chrome,[.133,.748,.36+.073*s],[.18,.737,.36+.073*s],.059,.058)
    b.rod('dash',iron,[.126,.748,.36+.073*s],[.131,.748,.36+.073*s],.05)
  }
  // One swept piece of laminated glass. No opaque roof across the bird's bill.
  function screen(u,v){
    const q=2*u-1,x=.713-.418*v-(.313-.127*v)*q*q
    return [x,.731+.32*v-.043*q*q*v,q*(.84-.106*v)]
  }
  b.sheet('glass',0x82bacc,42,14,screen)
  for(const v of [0,1])b.path(alloy,iron,samples(39,u=>screen(u,v)),.019,36)
  for(const u of [0,1])b.path(paint,red,samples(8,v=>screen(u,v)),.034,12)
  b.rod(rubber,black,[.031,.877,.36],[.233,.633,.36],.039,.06)
  for(const s of signs){
    // Cross-drilled cooling slats, side repeaters and stacked rear LEDs.
    for(let i=0;i<7;i++){
      const x=1.478+i*.038
      b.path(alloy,iron,samples(7,u=>roof(x+.057*u,s*(.691+.162*u),.005)),.008,9,5)
    }
    for(let i=0;i<8;i++){
      const z=s*(.311+.048*i)
      b.box(tail,red,[-2.282,.606,z],[.016,.037,.016],.004,[.18*s,0,0])
      b.box(alloy,steel,[-2.267,.398,z],[.012,.054,.007],0,[.491*s,0,0])
    }
    b.path('flare',brass,samples(8,u=>flank(.751+u*.082,.893,s,.009)),.008,10,5)
    b.path(alloy,chrome,samples(17,u=>roof(.634+.887*u,s*(.068+.092*u),.001)),.0027,17,5)
    b.box(leather,0x3b211b,[-1.028,.93,.724*s],[.092,.126,.05],.019)
    b.box(alloy,chrome,[.165,.64,.554*s],[.032,.026,.073],.013)
  }
  b.finish()
  const steering=group(root,.033,.879,.36),wheelPart=group(steering),steer=atelier(wheelPart,m)
  steering.rotation.z=-.449
  steer.ring(leather,black,[0,0,0],.164,.018,[0,PI/2,0])
  steer.rod(alloy,iron,[-.028,0,0],[.032,0,0],.054,.067)
  steer.rod(alloy,brass,[-.033,0,0],[-.027,0,0],.025)
  for(const p of [[0,.018,.161],[0,.018,-.161],[0,-.16,0]])steer.rod(alloy,steel,[0,0,0],p,.026,.019)
  steer.finish()
  const spoiler=group(root,-2.057,.769,0),blade=atelier(spoiler,m)
  blade.box(alloy,iron,[0,0,0],[.184,.031,1.674],.014,[0,0,-.08])
  for(const s of signs)blade.box(alloy,black,[0,-.084,s*.531],[.101,.171,.044],.017,[0,0,-.23])
  blade.finish()
  return {seat:[-.29,.473,.36,.71],size:[4.59,1.17,2.29],move(t,travel,yaw,speed,boost,action){
    wheels.forEach((f,i)=>f(travel,i%2?-.234*yaw:0))
    wheelPart.rotation.x=-yaw*.84
    spoiler.position.y=.791+.139*Math.max(boost,action,smooth(10,28,Math.abs(speed)))
  }}
}

export function roadFleet(id){
  const root=group()
  root.name=id
  const model={chopper:cruiser,roadster:spyder,rally:trail,formula:race,vespa:scooter}[id]
  const m=finishes(),{seat,size,move}=model?model(root,m):customRoad(id,root,m,atelier,wheel)
  function update({t=0,travel=0,steer=0,speed=0,boost=0,night=0,action=0,wet=0,pulse=1,rpm=0,brake=0,throttle=0,gear=1}={}){
    const flash=clamp(+action)
    m.lamp.emissiveIntensity=.36+2.08*night+flash*(1.47+.91*sin(t*24))
    m.tail.emissiveIntensity=.302+night*1.32+flash+brake*4.84
    m.dash.emissiveIntensity=.38+.443*night+.796*rpm+.177*throttle
    m.flare.emissiveIntensity=.16+.41*night+smooth(.11,.54,Math.abs(steer))*Math.max(0,sin(t*9.4))
    m.paint.roughness=.212-wet*.081
    m.paint.clearcoatRoughness=.112-wet*.045
    m.rubber.roughness=.731-wet*.253
    move(t,travel,steer,speed,+boost,flash,pulse,rpm,brake,throttle,gear)
  }
  update()
  return {group:root,seat,size,update}
}

function race(root,m){
  const b=atelier(root,m),wheels=[],teal=0x08c9ba,silver=0xb9c7d4,carbon=0x171c24
  function bodyline(u,v){
    const x=mix(.184,2.509,u),a=tau*v,r=mix(.316,.114,smooth(0,.86,u))+.043*smooth(.87,1,u)
    return [x,.444-.217*u+.013*sin(tau*u)+(.071+.147*(1-u))*cos(a),r*sin(a)]
  }
  b.sheet(paint,silver,58,32,bodyline)
  b.ball(paint,teal,[2.478,.221,0],[.129,.086,.165])
  b.box(rubber,carbon,[-.319,.106,0],[3.073,.075,1.469],.031)
  b.ball(paint,carbon,[-1.13,.482,0],[.934,.326,.339],[0,0,.137])
  b.ball(paint,teal,[-1.231,.644,0],[.892,.146,.208],[0,0,.319])
  b.box(leather,black,[-.33,.168,0],[.932,.125,.535],.052)
  b.box(leather,black,[-.686,.452,0],[.152,.49,.451],.062,[0,0,.167])
  b.ball(paint,carbon,[-.941,.816,0],[.287,.235,.189],[0,0,-.548])
  b.rod(alloy,teal,[-.848,.974,0],[-.763,.974,0],.13,.126,24)
  b.rod(rubber,black,[-.762,.975,0],[-.756,.975,0],.094,.096,24)
  b.rod(alloy,chrome,[-1.918,.524,0],[-2.197,.524,0],.064,.067,24)
  b.rod(rubber,black,[-2.198,.524,0],[-2.21,.524,0],.058,.058,24)
  b.box(tail,red,[-2.152,.255,0],[.054,.13,.099],.012)
  for(const s of signs){
    const P=(x,y,z)=>[x,y,z*s]
    for(const x of [-1.646,1.593]){
      wheels.push(wheel(root,m,x,.364,x>0?.304:.37,true,s,'race'))
      for(const h of [.249,.49])for(const f of signs)
        b.rod(alloy,carbon,P(x+f*.383,h,.141),P(x,.358+(h-.36)*.77,.746),.027,.019)
      b.rod(alloy,steel,P(x-.14,.535,.114),P(x,.224,.745),.019)
      b.rod(alloy,carbon,P(x-.094,.392,.113),P(x-.129,.361,.756),.013)
    }
    b.path(paint,teal,samples(34,t=>bodyline(t,.094*s)),.016,31)
    // Fluted sidepods with deeply undercut radiator inlets.
    const pod=(u,v)=>{
      const a=tau*v,x=mix(-1.442,.551,u)
      const h=.053+.216*smooth(.004,.872,u)
      return P(x,.317+.049*u+h*cos(a),.274+.287*u+.324*sin(a)*(.31+.69*smooth(.06,.734,u)))
    }
    b.sheet(paint,silver,34,27,pod)
    b.ball(rubber,black,P(.55,.392,.564),[.056,.247,.303])
    b.path(paint,teal,samples(33,v=>pod(1,v)),.019,35)
    b.path(paint,teal,samples(32,u=>pod(u,.176)),.025,33)
    // Thin graphic details follow the compound curvature of the race livery.
    for(const i of [0,1,2])b.sheet(paint,i===1?teal:carbon,6,12,(u,v)=>{
      const p=pod(.421+.039*i+.024*u+.138*v,.122+.231*v)
      p[2]+=s*.003
      return p
    })
    for(let i=0;i<3;i++)b.path(alloy,carbon,samples(15,u=>pod(.646+i*.031+.093*u,.04+.088*u)),.009,13)
    b.path(paint,carbon,[P(-1.178,.22,.457),P(-.395,.188,.81),P(.38,.149,.818),P(.667,.243,.752)],.029,18)
    b.path(paint,carbon,[P(-.769,.643,.207),P(-.242,.585,.319),P(.183,.613,.286),P(.539,.58,.23)],.081,24)
    // Halo and mirrors. The front support lands between the pilot and nose.
    b.path(alloy,carbon,[P(-.69,.653,.202),P(-.608,.834,.297),P(-.133,.847,.365),P(.221,.791,.309),P(.402,.758,.033)],.035,28)
    b.path(paint,teal,[P(-.69,.664,.223),P(-.608,.841,.321),P(-.133,.863,.388),P(.233,.809,.334),P(.411,.779,.051)],.008,28)
    b.rod(alloy,carbon,P(.214,.542,.314),P(.201,.73,.623),.019)
    b.box(paint,teal,P(.186,.752,.625),[.114,.092,.21],.033)
    b.box(alloy,chrome,P(.127,.753,.625),[.009,.061,.151],.003)
    b.box(alloy,carbon,P(2.269,.232,.956),[.672,.277,.033],.014,[0,0,-.196])
    b.box(paint,teal,P(2.198,.273,.977),[.349,.081,.01],.004,[0,0,-.196])
    b.box(paint,carbon,P(-2.114,.791,.564),[.535,.576,.044],.021,[0,0,.09])
    b.box(paint,teal,P(-2.197,.811,.588),[.117,.491,.01],.004,[0,0,-.404])
    b.rod(alloy,carbon,P(-1.779,.334,.181),P(-2.052,.898,.221),.045)
    for(let i=0;i<6;i++)b.box(alloy,carbon,P(-1.961,.172,.089*i+.091),[.453,.127,.024],.011,[0,0,-.224])
  }
  b.rod(alloy,carbon,[.399,.768,0],[.316,.584,0],.036)
  for(let i=0;i<4;i++)b.box(paint,i===2?teal:carbon,[2.468-.118*i,.097+.052*i,0],[.177,.033,1.945],.014,[0,0,-.271])
  b.box(paint,silver,[-2.044,.837,0],[.265,.063,1.106],.027,[0,0,-.277])
  b.rod(alloy,carbon,[.157,.619,0],[.336,.429,0],.027)
  for(const s of signs){
    // Divergent cascade wings, end plates, racing numbers and radiator fins.
    for(const X of [2.173,2.36]){
      b.box(alloy,carbon,[X,.237,s*.362],[.041,.259,.025],.011,[0,0,.379])
      b.box(alloy,teal,[X-.04,.163,s*.681],[.089,.037,.487],.014,[0,0,-.36])
    }
    for(let i=0;i<6;i++)b.box(alloy,iron,[.584,.235+i*.049,s*.54],[.047,.016,.456],.004,[0,0,.251])
    for(const q of signs)b.box(paint,pearl,[-2.093+.047*q,.841,.593*s],[.046,.199,.009],0,[0,0,-.373])
    b.path(paint,teal,samples(23,u=>bodyline(.206+.672*u,.036*s)),.007,24,6)
    b.rod(alloy,steel,[1.502,.326,.734*s],[1.224,.543,.441*s],.009)
  }
  b.box(alloy,black,[-2.15,.888,0],[.183,.16,.078],.036)
  b.finish()
  const flap=group(root,-2.152,.966,0),wing=atelier(flap,m)
  wing.box(paint,teal,[-.097,0,0],[.24,.047,1.11],.021)
  wing.box(paint,carbon,[-.17,.023,0],[.045,.038,1.106],.014)
  wing.finish()
  const stick=group(root,.147,.624,0),d=atelier(stick,m)
  d.box(alloy,carbon,[0,0,0],[.064,.159,.309],.026)
  d.box('dash',steel,[-.034,.017,0],[.01,.073,.152],.004)
  for(const s of signs){
    d.box(leather,black,[0,0,.146*s],[.069,.202,.054],.023)
    for(let i=0;i<3;i++)d.ball(paint,[red,teal,brass][i],[-.038,-.031+.037*i,.107*s],[.01,.012,.012],null,10)
  }
  d.finish()
  return {seat:[-.22,.235,0,.65],size:[5.06,1.112,2.123],move(t,travel,yaw,speed,boost,action){
    wheels.forEach((f,i)=>f(travel,i%2?-yaw*.229:0))
    stick.rotation.x=-.666*yaw
    flap.rotation.z=-.598+.583*boost
    m.tail.emissiveIntensity+=action*(1.33+1.13*sin(t*26))
  }}
}

function trail(root,m){
  const b=atelier(root,m),wheels=[],amber=0xf88a15,kaki=0xc19d5f
  b.box(rubber,black,[-.063,.358,0],[3.557,.231,1.167],.073)
  b.box(paint,amber,[-.091,.582,0],[1.835,.27,1.496],.091)
  b.box(leather,iron,[-.14,.697,0],[1.526,.168,1.361],.046)
  b.box(paint,amber,[1.195,.871,0],[1.488,.348,1.259],.12,[0,0,-.081])
  b.box(alloy,black,[1.935,.792,0],[.064,.227,.916],.028)
  for(let i=-5;i<=5;i++)b.box(alloy,steel,[1.968,.791,i*.074],[.025,.191,.022],.009)
  b.box(alloy,iron,[1.956,.611,0],[.193,.119,1.461],.044)
  b.path(alloy,black,[[2.013,.634,-.698],[2.079,.701,-.474],[2.068,.961,-.367],[2.073,.966,.374],[2.079,.701,.474],[2.013,.634,.698]],.041,27)
  b.box(alloy,iron,[1.458,1.001,0],[.554,.086,.733],.035,[0,0,-.078])
  for(let j=0;j<6;j++)b.box(rubber,black,[1.279+.071*j,1.061-.006*j,0],[.036,.018,.609],.008)
  b.box(paint,kaki,[-1.3,.791,0],[.889,.456,1.417],.073)
  b.box(rubber,black,[-1.714,.472,0],[.227,.132,1.74],.064)
  b.box(alloy,black,[-1.914,.906,0],[.203,.223,.201],.049)
  b.rod(rubber,black,[-1.863,.873,0],[-2.123,.873,0],.41,.412,44)
  b.rod(alloy,iron,[-2.119,.873,0],[-2.14,.873,0],.232,.223,28)
  b.ring(alloy,steel,[-2.143,.873,0],.223,.013,[0,PI/2,0])
  for(let j=0;j<36;j++){
    const a=tau*j/36
    b.box(rubber,iron,[-1.993,.873+.414*cos(a),.414*sin(a)],[.278,.034,.051],0,[a,.187,0])
  }
  for(const s of signs){
    const P=(x,y,z)=>[x,y,s*z]
    for(const x of [-1.251,1.277]){
      wheels.push(wheel(root,m,x,.437,.331,true,s,'trail'))
      for(const h of [.307,.554])for(const f of signs)b.rod(alloy,iron,P(x+f*.312,h,.384),P(x,.429,.831),.034)
      b.rod(alloy,chrome,P(x,.443,.722),P(x-.206,.941,.568),.028)
      b.path(paint,red,samples(75,u=>P(x-.213*u+.061*sin(u*PI*15),.46+.461*u,.729-.16*u+.061*cos(u*PI*15))),.013,76)
      b.path(paint,amber,[P(x-.631,.649,.842),P(x-.414,.965,.842),P(x,.998,.842),P(x+.408,.931,.842),P(x+.596,.633,.842)],.052,22)
      b.box(alloy,iron,P(x-.477,.349,.902),[.04,.351,.341],.018,[0,0,-.133])
    }
    b.path(alloy,black,[P(-1.637,.749,.69),P(-1.396,1.264,.698),P(-.939,1.741,.67),P(-.822,1.804,.529),P(-.822,1.804,0)],.047,19)
    b.rod(alloy,black,P(-.862,.572,.649),P(-.906,1.778,.644),.051)
    b.rod(alloy,amber,P(-.89,1.122,.651),P(-.899,1.534,.651),.06)
    b.rod(alloy,black,P(-1.534,1.044,.647),P(-.895,1.723,.047),.032)
    b.path(alloy,black,[P(-.901,1.017,.701),P(-.312,.864,.71),P(.215,.884,.741),P(.71,1.118,.706)],.047,18)
    b.path(alloy,steel,[P(-.782,.373,.676),P(-.664,.324,.912),P(.668,.324,.912),P(.742,.364,.667)],.041,18)
    b.box(paint,amber,P(-.032,.689,.769),[1.493,.339,.071],.035)
    for(let j=0;j<3;j++)b.box(rubber,black,P(-.414+j*.148,.69,.81),[.076,.348,.012],.005,[0,0,-.417])
    b.box(leather,0x442f22,P(-.424,.771,.346),[.596,.068,.501],.032)
    b.box(leather,0x533a2a,P(-.778,.995,.346),[.171,.61,.496],.078,[0,0,.158])
    b.box(leather,black,P(-.843,1.322,.346),[.183,.218,.358],.073)
    b.box(leather,iron,P(.482,.909,.346),[.302,.28,.671],.071)
    b.box(paint,black,P(.454,1.158,.916),[.107,.131,.254],.049)
    b.box(alloy,chrome,P(.398,1.16,.915),[.013,.097,.206],.006)
    b.rod(alloy,iron,P(.577,.958,.669),P(.461,1.141,.926),.024)
    b.box(tail,red,P(-1.742,.766,.566),[.064,.194,.198],.029)
    b.rod(alloy,black,P(1.869,.831,.54),P(2.004,.831,.54),.121,.119,26)
    b.rod(lamp,pearl,P(2.003,.831,.54),P(2.017,.831,.54),.095,.094,25)
    b.ring(alloy,chrome,P(2.013,.831,.54),.112,.009,[0,PI/2,0],27)
    b.rod(alloy,iron,P(.676,1.009,.706),P(.519,1.289,.673),.033)
  }
  b.sheet('glass',0x99b5c8,20,7,(u,v)=>[.695-.165*v,.978+.301*v,(u*2-1)*(.709-.037*v)])
  b.rod(alloy,black,[.52,1.282,-.681],[.52,1.282,.681],.032)
  b.rod(alloy,iron,[.17,1.184,.346],[.462,.982,.346],.034)
  b.ring(leather,black,[.17,1.184,.346],.181,.021,[0,PI/2,-.33,'ZXY'])
  b.rod(alloy,steel,[.17,1.184,.173],[.17,1.184,.519],.017)
  b.box(alloy,iron,[1.996,.629,0],[.223,.137,.392],.049)
  b.rod(alloy,steel,[2.084,.648,-.174],[2.084,.648,.174],.071)
  for(let i=0;i<19;i++)b.ring(alloy,chrome,[2.088,.648,-.134+.015*i],.073,.007,null,17,5)
  b.path(paint,red,[[2.142,.649,.038],[2.157,.537,.029],[2.151,.476,-.013],[2.141,.518,-.054]],.016,16,6)
  for(const s of signs){
    b.box(leather,0x7e582a,[-1.382,1.112,s*.382],[.529,.217,.348],.046)
    for(const j of signs)b.box(alloy,brass,[-1.381,1.112,s*.382+.089*j],[.536,.222,.029],.013)
    b.path(alloy,iron,[[.069,.948,.683*s],[.181,1.112,.712*s],[.587,1.127,.679*s]],.02,13)
    for(let j=0;j<4;j++)b.box(alloy,chrome,[.483+j*.063,.643,.811*s],[.029,.116,.017],.007,[0,0,-.24])
  }
  b.finish()
  const bar=group(root,-.789,1.814,0),lights=atelier(bar,m)
  for(let j=-2;j<=2;j++){
    const z=j*.219
    lights.rod(alloy,black,[0,0,z],[0,.112,z],.023)
    lights.rod(alloy,iron,[-.051,.103,z],[.029,.103,z],.1,.099,23)
    lights.rod(lamp,pearl,[.026,.103,z],[.034,.103,z],.086,.086,22)
    lights.ring(alloy,chrome,[.036,.103,z],.092,.007,[0,PI/2,0],22)
  }
  lights.finish()
  return {seat:[-.2,.8,.346,.84],size:[4.29,2.016,2.21],move(t,travel,yaw,speed,boost,action,pulse){
    wheels.forEach((f,i)=>f(travel,i%2?-yaw*.227:0))
    bar.rotation.z=-1.21+1.28*Math.max(boost,Math.sin(pulse*PI))
    m.lamp.emissiveIntensity+=action*1.18
  }}
}

function scooter(root,m){
  const b=atelier(root,m),aqua=0x54c6ba,ivory=0xffedc2
  const rear=wheel(root,m,-.602,.239,.116),front=wheel(root,m,.623,.239,.112)
  // Pressed-steel side cowls, sweeping leg shield and a ribbed floorboard.
  b.box(paint,aqua,[.034,.257,0],[.831,.089,.454],.041)
  for(let i=-3;i<=3;i++)b.box(rubber,iron,[.058,.304,.052*i],[.501,.013,.017],.006)
  b.ball(paint,aqua,[-.398,.546,0],[.491,.228,.225],[0,0,.082])
  b.ball(leather,0x683b24,[-.361,.706,0],[.394,.076,.203],[0,0,-.017])
  const shield=(u,v)=>{
    const q=2*u-1
    return [.252+.203*sin(v*2.019)-.12*q*q,.277+.732*v,.261*q*(.833+.164*sin(PI*v))]
  }
  b.sheet(paint,aqua,24,26,shield)
  b.path(alloy,chrome,samples(21,u=>shield(u,1)),.011,22)
  b.path(paint,ivory,[[.301,.284,0],[.407,.48,0],[.478,.737,0],[.443,1.041,0]],.046)
  b.path(alloy,chrome,[[.611,.245,.087],[.568,.321,.087],[.412,.519,.087],[.386,1.082,.036]],.029)
  b.sheet(paint,aqua,42,16,(u,v)=>{
    const a=.301+u*2.55,r=.271-.042*(v*2-1)**4
    return [.623+r*cos(a),.239+r*sin(a),.102*(2*v-1)]
  })
  b.ball(paint,aqua,[.414,1.127,0],[.134,.095,.149])
  b.ring(alloy,chrome,[.508,1.131,0],.087,.013,[0,PI/2,0])
  b.ball(lamp,pearl,[.508,1.131,0],[.053,.086,.086])
  for(const s of signs){
    const P=(x,y,z)=>[x,y,z*s]
    b.ball(paint,aqua,P(-.529,.479,.182),[.359,.194,.111],[0,0,.037])
    b.path(alloy,chrome,[P(-.814,.441,.238),P(-.659,.49,.288),P(-.384,.527,.282),P(-.239,.571,.237)],.009)
    for(let i=0;i<4;i++)b.rod(alloy,iron,P(-.635+.043*i,.41,.284),P(-.615+.043*i,.462,.292),.006)
    b.path(alloy,chrome,samples(25,u=>shield(s>0?1:0,u)),.011,24)
    b.path(paint,ivory,[P(-.789,.49,.259),P(-.668,.545,.277),P(-.432,.578,.267),P(-.253,.614,.22)],.006)
    b.path(alloy,chrome,[P(.412,1.13,.073),P(.39,1.128,.223),P(.316,1.116,.394)],.016)
    b.rod(rubber,black,P(.362,1.123,.249),P(.314,1.114,.384),.024)
    b.path(alloy,chrome,[P(.355,1.131,.217),P(.379,1.224,.231),P(.396,1.281,.302)],.007)
    b.ball(alloy,chrome,P(.396,1.283,.323),[.023,.066,.067])
    b.ball('flare',0xf47612,P(.393,.814,.204),[.024,.076,.034])
    b.path(alloy,chrome,[P(-.482,.455,.21),P(-.687,.638,.206),P(-.786,.682,.177),P(-1.008,.684,.177)],.016)
  }
  b.ball(tail,red,[-.882,.514,0],[.061,.061,.109])
  b.box(leather,0x80431d,[-.912,.798,0],[.296,.217,.43],.034)
  for(const s of signs)b.box(leather,0x462e22,[-.912,.798,s*.146],[.305,.227,.039],.014)
  b.box(alloy,brass,[-1.064,.858,0],[.019,.078,.083],.009)
  b.rod(alloy,chrome,[.314,1.166,0],[.281,1.18,0],.054,.049,24)
  b.rod('dash',0x8db9c3,[.277,1.181,0],[.28,1.18,0],.042)
  b.ring(alloy,brass,[.529,1.131,0],.087,.004,[0,PI/2,0],33)
  for(const s of signs){
    b.path(alloy,chrome,[[.381,.918,.213*s],[.411,.823,.197*s],[.406,.624,.173*s],[.343,.416,.132*s]],.005,19)
    b.path(rubber,iron,[[.358,1.119,.268*s],[.323,1.067,.178*s],[.35,1.015,.061*s],[.398,.849,.039*s]],.004,15)
    b.box(alloy,brass,[-1.054,.789,.143*s],[.044,.049,.051],.011)
    b.box(leather,0x4e2f1f,[-1.076,.789,.143*s],[.006,.034,.026])
    b.rod(alloy,steel,[-.768,.389,.169*s],[-.522,.261,.164*s],.019)
  }
  b.finish()
  const lid=group(root,-.762,.906,0),top=atelier(lid,m)
  top.box(leather,0xab6436,[-.149,.026,0],[.317,.066,.447],.023)
  top.rod(alloy,brass,[-.158,.061,-.061],[-.158,.061,.061],.016)
  top.finish()
  const letters=[]
  for(let j=0;j<4;j++){
    const parcel=group(root),p=atelier(parcel,m)
    p.box(leather,ivory,[0,0,0],[.17,.01,.247],.004)
    for(const s of signs)p.rod(paint,j%2?red:0x3397bb,[-.084,.005,s*.119],[.023,.005,0],.003)
    p.box(paint,red,[.043,.007,-.08],[.033,.005,.046])
    p.finish();letters.push(parcel)
  }
  return {seat:[-.09,.772,0,.86],size:[1.968,1.35,.824],move(t,travel,yaw,speed,boost,action,pulse){
    rear(travel);front(travel,-yaw*.133)
    lid.rotation.z=-1.171*Math.sin(PI*pulse)**.58
    letters.forEach((o,i)=>{
      const f=clamp((pulse-.131-.091*i)/.567)
      o.visible=f>0&&f<1
      if(!o.visible){o.position.set(-.911,.83,0);o.scale.setScalar(0);return}
      o.position.set(-.968-f*2.311,.931+.721*sin(f*PI)+f*.283,(i-1.5)*(.039+.313*f)+.158*f*cos(11*f))
      o.rotation.set(.044+f*3.069,.24*i+f*4.681,1.126*sin(7*f))
      o.scale.setScalar((1-smooth(.718,1,f))*smooth(0,.091,f))
    })
  }}
}
