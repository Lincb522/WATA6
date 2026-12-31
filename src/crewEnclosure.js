import * as T from 'three'
// Geometry is specified relative to the hip joint, the same reference as the
// character rig and the helm. Dimensions of each bridge stay in vehicle metres.
// [distance aft, distance forward, half beam, windscreen rake, skin, roof]
const bridge={
  liner:[1.51,1.15,1.57,-.075,0xf4f3eb,0x28466a],
  catamaran:[1.46,1.11,.889,.218,0xfffaed,0x185d7f],
  tug:[.888,.977,.904,-.069,0xf0eedf,0xb93120],
  destroyer:[1.035,.899,.858,-.078,0x727e88,0x404d5b],
  carrier:[1.022,.966,.784,-.041,0x87939a,0x485864],
  trawler:[1.051,1.084,1.016,-.068,0xe68d2e,0xf8ecd9],
  ferry:[1.441,1.263,1.707,-.072,0xf9f6f0,0x245fb7],
  paddle:[1.013,.834,1.078,.009,0xe6cfa8,0xad3828],
  hover:[1.242,1.166,1.067,.233,0xffb225,0x202a31],
  cargo:[1.302,1.208,1.817,-.058,0xf1f0e7,0xaf3930],
  icebreaker:[1.429,1.166,1.589,-.045,0xe6ecec,0xbb372a],
  rover:[.583,.704,.586,.115,0xe3dfcc,0xeda136],
  moonbuggy:[.556,.717,.587,.114,0xe26026,0x232c42],
  drill:[.673,.822,.631,.139,0x2d578e,0xd69a36],
  crawler:[.735,.866,.724,.096,0xeeb232,0x262e39],
  hopper:[.721,.801,.727,.144,0xe6e5df,0xb88346]
}
const dark=0x1b2a36,metal=0xb5c2c9
export function enclose(id,seat,deck,kit,moon=false){
  const spec=bridge[id]
  if(!spec)return
  const [aft,front,w,rake,skin,trim]=spec
  const [x,y,z,k]=seat
  const {quad,rod,block,ball,S,M,D,L}=kit
  const top=y+1.636*k,sill=y+.344*k
  const roof=top+.032
  // The eight corners keep the front pillars out of the forward sight line.
  const cut=Math.min(.313,w*.275)
  function outline(level){
    const py=[deck,sill,top][level],a=x-aft+(level===2?.048:0)
    const b=x+front-(level===2?rake:0),r=w-(level===2?.047:0)
    return [[b,r-cut],[b-cut,r],[a+cut,r],[a,r-cut],[a,-r+cut],[a+cut,-r],[b-cut,-r],[b,-r+cut]].map(([u,v])=>[u,py,z+v])
  }
  const A=outline(0),B=outline(1),C=outline(2)
  const bar=(c,a,b,width)=>rod(c,a,b,width,width,M)
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    quad(skin,A[i],A[j],B[j],B[i])
    quad(trim,C[i],C[j],[x,roof,z],[x,roof,z])
    quad(moon?0x8eb6cd:0x62a9c1,B[i],B[j],C[j],C[i],S)
    bar(skin,A[i],B[i],.034)
    bar(dark,B[i],B[j],.04)
    bar(skin,B[i],C[i],.042)
    bar(dark,C[i],C[j],.049)
    bar(trim,C[i].map((t,k)=>k===1?t+.046:t),C[j].map((t,k)=>k===1?t+.046:t),.041)
    if(i===7||i===3){
      const panes=moon?1:w>1.35?5:3
      for(let j0=1;j0<panes;j0++)bar(dark,lerp(B[i],B[j],j0/panes),lerp(C[i],C[j],j0/panes),.021)
    }else if(i===1||i===5){
      const t=i===1?.722:.278
      bar(dark,lerp(B[i],B[j],t),lerp(C[i],C[j],t),.024)
    }
  }
  for(const side of [-1,1]){
    const v=z+side*w
    block(trim,x+(front-aft)/2,deck+(sill-deck)*.34,v,front+aft-2*cut,.048,.024)
    block(metal,x-aft*.42,sill-.119,v,.171,.027,.045,M)
    ball(side>0?0x00f0b2:0xe7472b,x+front-cut-.085,top+.086,v-side*.115,.05,.046,.05,L)
    // Each chart display faces inward, alongside the animated dials.
    const p=z+side*.4*k
    block(dark,x+.628*k,y+.346*k,p,.048,.222*k,.211*k,D)
    block(0x3596ac,x+.628*k-.026,y+.346*k,p,.008,.169*k,.18*k,L)
    for(let j=0;j<4;j++)block(j?0x88e4ca:0xffaa56,x+.628*k-.032,y+(.301+j*.031)*k,p,.005,.012,.133*k-j*.012,L)
  }
  block(dark,x-.436*k,y+.217*k,z,.092,.65*k,.6*k,D)
  block(trim,x-.436*k,y+.54*k,z,.111,.088,.595*k)
  if(moon){
    block(skin,x,top+.056,z,.73,.085,.768)
    for(let i=-3;i<=3;i++)block(0x273b60,x+.093*i,top+.104,z,.084,.015,.627)
    block(dark,x+front-rake+.026,top-.064,z,.078,.124,.482)
    for(const side of [-1,1])block(0xbde8ff,x+front-rake+.072,top-.064,z+side*.137,.018,.078,.169,L)
  }else{
    const a=x-aft*.63
    block(skin,a,top+.069,z,.37,.109,.677)
    block(dark,a,top+.139,z,.318,.05,.585)
    for(let j=-2;j<=2;j++)block(skin,a,top+.173,z+j*.091,.285,.028,.028)
    bar(metal,[a,top,z-.29],[a-.082,top+.31,z-.29],.016)
  }
  // Vessel-specific bridge furniture. Keep the forward glazing uninterrupted.
  if(id==='destroyer'||id==='carrier'){
    const post=x-.63
    block(skin,post,top+.19,z,.353,.329,.329)
    ball(0xe0e5e7,post,top+.367,z,.191,.17,.191)
    for(const q of [-1,1])bar(metal,[x-.48,top,z+.441*q],[x-.511,top+.39,z+.441*q],.011)
  }else if(id==='paddle'||id==='tug'){
    for(const q of [-1,1]){
      block(0xb98636,x+.133,top+.154,z+q*.317,.346,.103,.11,M)
      ball(metal,x+.31,top+.157,z+q*.317,.034,.074,.073,M)
    }
  }else if(id==='icebreaker'||id==='trawler'||id==='cargo'){
    for(const q of [-1,1])for(let i=0;i<3;i++){
      const v=z+q*(w-.42+.061*i)
      block(dark,x+front-rake-.143,top+.11,v,.117,.115,.061)
      block(0xffdeb1,x+front-rake-.084,top+.11,v,.02,.076,.055,L)
    }
  }
  return {sill,top,beam:w}
}

// Lunar chassis use the expedition indexed-mesh writer. Keep their clear
// panels in a dedicated draw to avoid applying opacity to the pressure frame.
export function lunarCabin(id,group,b,e,seat,deck){
  const panels=[],colors=[],glass=[],tint=new T.Color()
  function quad(c,a,b,d,f,k){
    const dst=k==='glass'?glass:panels
    tint.set(c)
    for(const p of [a,b,d,a,d,f]){
      dst.push(...p)
      if(dst===panels)colors.push(tint.r,tint.g,tint.b)
    }
  }
  const out=enclose(id,seat,deck,{quad,S:'glass',L:'light',D:'dark',M:'metal',
    block:(c,x,y,z,w,h,d,f)=>(f==='light'?e:b).box(c,x,y,z,w,h,d),
    ball:(c,x,y,z,w,h,d)=>e.gem(c,x,y,z,w,h,d),
    rod:(c,a,d,r,t)=>b.rod(c,a,d,r,t)
  },true)
  const panelsMesh=(src,m,name)=>{
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(src,3))
    if(src===panels)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,m);mesh.name=name
    group.add(mesh)
  }
  panelsMesh(panels,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.42,metalness:.27}),'压力舱 · 舱体')
  panelsMesh(glass,new T.MeshPhysicalMaterial({side:T.DoubleSide,color:0x67858f,roughness:.12,
    transparent:true,opacity:.235,depthWrite:false,forceSinglePass:true,clearcoat:.62}),'压力舱 · 观察窗')
  group.userData.crew=out
}
