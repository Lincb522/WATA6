import {glazing} from './world/airportFacade.js'
import {concrete as apronMap} from './world/airportRamp.js'
import {runwayGrass} from './alpineForest.js'
import {buildSteps} from './regionPrep.js'
import * as T from 'three'
import {reliefMaterial} from './surfaceDetail.js'
import {builder,field,label} from './expeditionArt.js'

const {PI,sin,cos,abs,max,min,exp}=Math, tau=2*PI
const sides=[-1,1],white=0xf7f3df,snow=0xf3f3ed,mark=0xf1efde,amber=0xffc130,
      gold=0xffac21,red=0xd93b23,signal=0xff3921,lime=0x6fffa7,ice=0xc9ecff,
      navy=0x18364a,windowBlue=0x27556a,sky=0x5294a3,concrete=0xb3b1a6,iron=0x53616a,
      steel=0x8d9da3,aluminium=0xced5d5,asphalt=0x48525a,coal=0x262d32,black=0x141d23
const sat=x=>max(0,min(1,x))
function ease(x){const a=sat(x);return a*a*(3-2*a)}
function child(parent,name,x=0,y=0,z=0){
  const group=new T.Group()
  group.name=name;group.position.set(x,y,z);parent.add(group)
  return group
}

// A 64 m tile. Rubber tracks are laid over five independently resurfaced
// strips. The second UV set carries much finer physical grain and roughness.
const surface=buildSteps(pavement)
function* pavement(){
  const c=document.createElement('canvas')
  c.width=1536;c.height=816
  const ctx=c.getContext('2d',{alpha:false})
  const img=ctx.createImageData(c.width,c.height)
  let seed=4709
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  for(let j=0;j<c.height;j++){
    if(!(j%24))yield
    const z=j/24-17
    const t=abs(z),strip=6*cos(z*.897)+3*sin(z*1.865)
    const skid=exp(-((t-2.186)**2)*.832)+.341*exp(-((t-4.114)**2)*1.741)
    const tone=97+strip-22*skid+6.167*(r()-.5)
    for(let i=0;i<c.width;i++){
      const v=tone+37*(r()-.5)+4*(r()-.5)+.011*cos(PI*i/768)*j
      const p=(j*c.width+i)*4
      img.data[p]=v;img.data[p+1]=v+2;img.data[p+2]=v+3;img.data[p+3]=255
    }
  }
  ctx.putImageData(img,0,0)
  ctx.lineCap='round'
  for(let j=0;j<490;j++){
    if(!(j%60))yield
    const x=r()*1536,z=(j%2?1:-1)*(1.412+r()*2.681)
    const y=(17+z)*24,l=41+r()**2*864,w=.478+r()*4.11,d=r()*4-2
    ctx.strokeStyle='rgba(21,24,27,'+(.033+.148*r())+')'
    ctx.lineWidth=w
    for(const o of [0,-1536]){
      ctx.beginPath()
      ctx.moveTo(x+o,y)
      ctx.quadraticCurveTo(x+o+l*.531,y+d,x+o+l,y+d*1.34)
      ctx.stroke()
    }
  }
  for(let j=0;j<5;j++){
    const z=69+174*j
    ctx.fillStyle='#1a1e2461';ctx.fillRect(0,z,1536,1.26)
    ctx.fillStyle='#eceeea3c';ctx.fillRect(0,z+1.5,1536,.73)
    for(let i=0;i<3;i++){
      const x=r()*1477,h=8+r()*82
      ctx.fillStyle='#14171820';ctx.fillRect(x,z+2,r()*66,h)
    }
  }
  for(let i=0;i<118;i++){
    let x=r()*1536,y=r()*816
    ctx.beginPath();ctx.moveTo(x,y)
    ctx.lineWidth=.53+r()*1.16
    ctx.strokeStyle='rgba(34,29,33,'+(.141+.36*r())+')'
    for(let j=0;j<12;j++){
      x+=r()*2.4-1.14;y+=r()*4.15
      ctx.lineTo(x,y)
    }
    ctx.stroke()
  }
  const map=new T.CanvasTexture(c)
  map.wrapS=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

const groundSets=new WeakMap()
function finishes(m){
  if(groundSets.has(m))return groundSets.get(m)
  const runway=reliefMaterial(m.asphalt.clone(),'asphalt',.48,1)
  runway.map=surface.take()
  const markings=m.asphalt.clone()
  markings.polygonOffset=true;markings.polygonOffsetFactor=-2;markings.polygonOffsetUnits=-2
  markings.normalScale.setScalar(.19)
  const lamps=m.lamps.clone()
  lamps.side=T.DoubleSide
  const haloSize=48,data=new Uint8Array(haloSize*haloSize*4)
  for(let i=0;i<haloSize*haloSize;i++){
    const u=(i%haloSize+.5)/haloSize-.5,v=(Math.floor(i/haloSize)+.5)/haloSize-.5
    data.set([255,255,255,255*exp(-22*(u*u+v*v))],4*i)
  }
  const map=new T.DataTexture(data,haloSize,haloSize)
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
  const halo=new T.MeshBasicMaterial({vertexColors:true,map,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true,opacity:.13})
  const contact=new T.MeshBasicMaterial({map,color:0x110f0d,depthWrite:false,transparent:true,opacity:.474,side:T.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1})
  const facade=new T.MeshStandardMaterial({map:glazing(false),emissiveMap:glazing(true),emissive:0xffffff,
    emissiveIntensity:.19,side:T.DoubleSide,metalness:.16,roughness:.246})
  const slab=m.asphalt.clone()
  slab.map=apronMap()
  reliefMaterial(slab,'granite',.31)
  slab.roughness=.862
  const set={runway,markings,lamps,halo,contact,facade,slab}
  groundSets.set(m,set)
  return set
}

// A single batch of painted surfaces per sector avoids thousands of small
// cubes for runway dashes, gate boundaries and yellow lead-in curves.
function paint(parent,material){
  const p=[],rgb=[],uv=[],ix=[]
  function quad(c,a,b,d,e,h=.017){
    const start=p.length/3,v=new T.Color(c)
    for(const [x,z] of [a,b,d,e]){
      p.push(x,h,z);rgb.push(v.r,v.g,v.b);uv.push(x*.307,z*.307)
    }
    ix.push(start,start+1,start+2,start,start+2,start+3)
  }
  function line(c,a,b,w,h){
    const dx=b[0]-a[0],dz=b[1]-a[1],k=w*.5/Math.max(.0001,Math.hypot(dx,dz)),u=dz*k,v=-dx*k
    quad(c,[a[0]+u,a[1]+v],[b[0]+u,b[1]+v],[b[0]-u,b[1]-v],[a[0]-u,a[1]-v],h)
  }
  function box(c,x,z,l,w,h){line(c,[x-l*.5,z],[x+l*.5,z],w,h)}
  function done(){
    if(!ix.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix);g.computeVertexNormals()
    const o=new T.Mesh(g,material)
    o.name='Airfield markings'
    o.receiveShadow=true;parent.add(o)
  }
  function polygon(c,outline,holes=[]){
    const start=p.length/3,v=new T.Color(c),shape=outline.map(([x,z])=>new T.Vector2(x,z))
    const gaps=holes.map(h=>h.map(([x,z])=>new T.Vector2(x,z)))
    for(const {x,y:z} of shape.concat(...gaps)){
      p.push(x,.025,z);rgb.push(v.r,v.g,v.b);uv.push(x*.311,z*.311)
    }
    for(const face of T.ShapeUtils.triangulateShape(shape,gaps))for(const i of face)ix.push(start+i)
  }
  return {quad,line,box,polygon,done}
}

function runwayId(p,x,sign){
  // 09 reads from a +X approach, 27 from the reciprocal approach.
  const chamfer=(x1,y1,x2,y2,w)=>[[x1,y1+w],[x1+w,y1],[x2-w,y1],[x2,y1+w],
    [x2,y2-w],[x2-w,y2],[x1+w,y2],[x1,y2-w]]
  const outlines={
    0:chamfer(0,0,4.88,9,.721),
    9:[[0,0],[4.116,0],[4.88,.77],[4.88,8.25],[4.11,9],[.77,9],[0,8.25],[0,4.518],
       [.74,3.787],[3.641,3.787],[3.641,1.16],[0,1.16]],
    2:[[0,7.093],[0,8.207],[.787,9],[4.077,9],[4.88,8.207],[4.88,5.928],[1.286,1.366],
       [1.286,1.164],[4.88,1.164],[4.88,0],[0,0],[0,1.778],[3.591,6.344],[3.591,7.828],[1.292,7.828],[1.292,7.093]],
    7:[[0,7.787],[0,9],[4.885,9],[4.885,7.841],[1.881,0],[.393,0],[3.482,7.787]]
  }
  const counters={0:chamfer(1.224,1.19,3.656,7.81,.19),9:chamfer(1.224,4.927,3.656,7.81,.19)}
  const digits=sign===1?[0,9]:[2,7]
  for(let i=0;i<2;i++){
    const n=digits[i],project=([u,v])=>[x+sign*v,sign*(u-5.769+i*6.658)]
    p.polygon(mark,outlines[n].map(project),counters[n]?[counters[n].map(project)]:[])
  }
}

function apron(g,m,r,k,base,rt,p){
  const inside=k<=4
  // Coherent apron and retaining embankment with matching sector boundaries.
  field(g,m.rock,36,36,(u,v)=>{
    const x=u*128,globalX=base+x,z=(v-.5)*184,d=abs(z)
    const side=ease((d-63)/27),end=ease(max(-globalX-73,globalX-682)/34)
    const wobble=.92*sin(.211*globalX+.127*z)+.61*cos(.273*z-.048*globalX)
    const h=-.091-61*max(side,end)+side*wobble*3.121
    const c=new T.Color(side>.431?0x766b59:0x84984e)
    if(side<=.431)c.lerp(new T.Color(0xb19a61),.39+.27*sin(.13*globalX-.36*z)+.12*cos(.32*z))
    c.multiplyScalar(1.21+.169*wobble+.134*sin(.74*z))
    return [x,h,z,c,globalX*.123,z*.121]
  })
  if(!inside)return
  const span=min(128,608-base)
  runwayGrass(g,k,span)
  for(const s of sides){
    // Graded aggregate shoulders bridge the survey surface and runway edge.
    field(g,m.rock,48,5,(u,v)=>{
      const x=u*span,X=x+base,z=s*(17+v*(3.325+.143*sin(X*1.07)+.144*cos(X*.53)))
      const tone=new T.Color(0x968b72).lerp(new T.Color(0x687849),ease((v-.45)*1.86))
      return [x,-.019-v*.077,z,tone,X*.263,z*.26]
    })
  }
  const top=field(g,rt.runway,16,10,(u,v)=>[u*span,0,34*v-17,new T.Color(1,1,1),(base+u*span)/64,v])
  const more=[]
  for(let j=0;j<top.geometry.attributes.position.count;j++){
    const pos=top.geometry.attributes.position
    more.push(pos.getX(j)*.358,pos.getZ(j)*.358)
  }
  top.geometry.setAttribute('uv1',new T.Float32BufferAttribute(more,2))
  top.name='Runway 09 / 27'
  for(const s of sides){
    p.box(mark,span/2,s*16.823,span,.319)
    p.box(0x444849,span/2,s*18.099,span,2.15,-.014)
    const n=k===4?96:128
    field(g,rt.slab,18,5,(u,v)=>{
      const x=n*u,z=s*(31+31.9*v)
      return [x,-.041,z,new T.Color(0xebe8df),(base+x)/32,z/32]
    })
    for(let j=0;j<17;j++){
      const x=j*8
      if(x<n)p.box(0x676968,x,s*46.861,.054,31.593,-.032)
    }
    for(let j=1;j<4;j++)p.box(0x686763,n*.5,s*(31.292+j*7.776),n,.055,-.032)
    // Hold lanes and the parallel taxi route.
    for(const z of [35.563,38.934])p.box(mark,n*.5,s*z,n,.102,-.015)
    for(let x=1.524;x<n-1.4;x+=5.676)p.box(mark,x,s*37.251,2.815,.143,-.013)
    p.box(amber,n*.5,s*33.54,n,.174,-.017)
    const taxi=36.1+(k===0?8:k%2?9:0)
    p.quad(0x757575,[taxi-9.637,17*s],[taxi+9.637,17*s],[taxi+6.533,s*31],[taxi-6.533,31*s],-.011)
    p.line(amber,[taxi,12.094*s],[taxi,33.548*s],.197,.014)
    for(const t of sides){
      const pt=i=>[taxi+t*(12-12*cos(i*PI/32)),s*(12.5-12*sin(i*PI/32))]
      for(let j=0;j<16;j++)p.line(amber,pt(j),pt(j+1),.169,.014)
    }
    for(let i=0;i<4;i++){
      const z=(26.631+i*.419)*s
      if(i<2)p.box(amber,taxi,z,11.082,.142,.018)
      else for(let j=-5;j<=5;j++)p.box(amber,taxi+j,z,.591,.151,.018)
    }
    // Flush drainage covers along the mown shoulder, outside the grass.
    for(let x=5;x<n;x+=16)if(abs(x-taxi)>11){
      p.box(0x4c5450,x,s*19.15,.89,.397,-.046)
      for(let i=0;i<6;i++)p.box(0x999994,x-.38+.15*i,s*19.15,.036,.369,-.041)
    }
  }
  // Use the global arithmetic progression so dashes do not jump at a sector boundary.
  for(let i=0;i<36;i++){
    const x=38+15.2*i
    if(x>=base&&x<base+128)p.box(mark,x-base,0,9.867,.447,.019)
  }
  for(const sign of sides){
    const end=sign===1?0:608
    if(base<=end&&end<base+128){
      const x=end-base
      p.box(mark,x+1.52*sign,0,.581,33.668)
      for(const s of sides){
        for(let j=0;j<6;j++)p.box(mark,x+8.735*sign,s*(2.431+2.409*j),11.971,1.333)
        p.box(mark,x+62.841*sign,s*8.762,14.472,3.846)
      }
      runwayId(p,x+19.093*sign,sign)
    }
    for(let i=0;i<4;i++){
      const x=end+sign*(97+38*i)
      if(x>=base&&x<base+128)for(const s of sides)for(let j=0;j<max(1,3-i);j++)
        p.box(mark,x-base,s*(7.002+j*1.981),8.617,1.103)
    }
  }
}

function illumination(g,m,r,k,base,rt,tick,b,p){
  const bulbs=builder(g,rt.lamps,false),dust=builder(g,rt.halo,false)
  const billboard=new T.PlaneGeometry(),pose=new T.Object3D()
  function light(c,x,y,z,radius,side=0){
    bulbs.gem(c,x,y,z,radius*1.36,radius,radius)
    pose.position.set(x,y,z)
    pose.scale.setScalar(radius*9.78)
    pose.rotation.y=side===0?PI*.5:0
    pose.updateMatrix()
    dust.add(billboard,c,pose.matrix)
  }
  if(k<=4){
    const n=min(608-base,128)
    for(let i=0;i<16;i++){
      const x=i*8+4
      if(x<n){
        const distance=Math.min(x+base,608-x-base)
        for(const s of sides){
          const z=17.309*s
          b.box(iron,x,.046,z,.237,.146,.267)
          light(distance<76?0xffce63:ice,x,.167,z,.086)
          light(0x3199ff,x,.067,s*31.114,.077)
        }
      }
    }
    for(let j=0;j<16;j++){
      const x=8*j+1
      if(x+base<603&&x+base>29){
        b.box(iron,x,.013,0,.193,.023,.187)
        light(x+base>541?signal:ice,x,.027,0,.042)
      }
    }
    for(const s of sides){
      const taxi=36.1+(k===0?8:k%2?9:0)
      for(let j=0;j<6;j++)light(lime,taxi,.062,(17.863+2.681*j)*s,.056)
    }
  }
  // Keep the approach bars and threshold lights flush with the graded strip.
  for(const sign of sides){
    const end=sign===1?0:608
    if(base<=end&&end<base+128){
      const x=end-base
      for(let j=-9;j<=9;j++){
        light(lime,x+.411*sign,.071,j*1.822,.095)
        light(signal,x-.189*sign,.057,j*1.822,.072)
      }
      for(let i=0;i<4;i++){
        const z=(21.15+i*2.587)*sign,a=x+sign*71.325
        b.box(0xe2d3b4,a,.221,z,.737,.403,1.691)
        b.box(iron,a-sign*.387,.262,z,.063,.233,1.549)
        for(const s of sides)light(i<2?signal:white,a-sign*.447,.272,z+s*.376,.141)
      }
      // A travelling high-intensity flasher moves toward the threshold.
      const rabbit=child(g,'Approach sequence')
      const pulse=builder(rabbit,rt.lamps,false)
      for(let j=-1;j<=1;j++)pulse.box(white,0,.115,j*.442,.178,.062,.348)
      pulse.done()
      tick.push(t=>{
        const phase=(t*1.712)%1
        rabbit.position.x=x-sign*(6+7.463*(8-Math.floor(phase*9)))
        rabbit.visible=phase*9%1<.797
      })
    }
    for(let i=0;i<9;i++){
      const u=end-sign*(6+7.463*i)
      if(u<base||u>=base+128)continue
      const x=u-base,length=i===3||i===6?12.87:3.414
      b.box(iron,x,.007,0,.28,.069,length)
      const n=i===3||i===6?12:3
      for(let j=-n;j<=n;j++)light(i<3?0xffac54:white,x,.062,j*.493,.089)
    }
  }
  bulbs.done();dust.done()
  tick.push((t,w={})=>{
    const {wet=0,dusk=0,night=0,fog=0}=w,dim=max(night,dusk*.74,fog*.59)
    rt.facade.emissiveIntensity=.19+.89*dim
    rt.slab.roughness=.862-.394*wet
    rt.slab.color.setScalar(1-.22*wet)
    rt.runway.roughness=.82-.468*wet
    rt.runway.color.setScalar(1-.26*wet)
    rt.markings.roughness=.735-.372*wet
    rt.lamps.color.setScalar(1.597+dim*2.283)
    rt.halo.opacity=.121+.374*dim
  })
}

function windsock(g,m,x,z,tick,b,e){
  b.rod(aluminium,[x,0,z],[x,5.725,z],.085,.046,8)
  b.rod(red,[x,1.005,z],[x,1.923,z],.093,.081,8)
  b.rod(red,[x,3.334,z],[x,4.278,z],.071,.063,8)
  const vane=child(g,'Wind indicator',x,5.583,z),s=builder(vane,m.plain,false)
  for(const side of sides)s.rod(iron,[0,0,0],[.47,.041,side*.404],.016)
  for(let j=0;j<7;j++){
    const pt=n=>[.47+.426*n,-.029*n*n*.218,0]
    s.rod(j%2?snow:0xf65a20,pt(j),pt(j+1),.418-j*.037,.418-(j+1)*.037,14)
  }
  s.done()
  e.gem(signal,x,5.779,z,.071,.086,.071)
  tick.push((t,w={})=>{
    vane.rotation.order='YXZ'
    vane.rotation.y=2.816+.146*sin(2.34*t+x)+.036*cos(t*5.554)
    vane.rotation.z=-.388+.336*(w.wind??.3)+.053*cos(t*3.91+z)
  })
}

function tower(g,m,x,s,b,e,tick){
  const z=49.161*s
  function drum(c,a,h,lo,hi,n=12){b.rod(c,[x,a,z],[x,h,z],lo,hi,n,true)}
  b.box(concrete,x,1.42,z,9.461,2.921,8.853)
  b.box(white,x,2.964,z,9.868,.216,9.164)
  drum(concrete,2.91,17.52,2.773,2.112)
  drum(iron,17.477,19.119,2.162,4.937)
  drum(aluminium,19.128,19.863,4.938,4.919)
  drum(white,19.837,20.155,5.471,5.441)
  drum(navy,20.123,20.553,4.247,4.267)
  drum(windowBlue,20.538,23.046,4.238,4.912)
  drum(iron,23.037,23.268,4.943,5.433)
  drum(white,23.261,23.758,5.512,5.471)
  drum(aluminium,23.742,24.113,4.982,3.601)
  drum(iron,24.112,24.93,1.297,1.291)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const at=(j,y,d)=>[x+sin(j)*d,y,z+cos(j)*d]
    b.rod(steel,at(a,20.476,4.267),at(a,23.166,4.978),.091,.11,6)
    b.rod(steel,at(a,20.137,5.259),at(a,21.039,5.259),.036,.031,5)
    b.rod(steel,at(a,21.039,5.259),at(a+tau/12,21.039,5.259),.046,.041,5)
    b.rod(iron,at(a,3.019,2.76),at(a,17.531,2.096),.091,.091,5)
    if(i%3===0){
      const p=at(a,23.861,4.024)
      b.rod(iron,p,at(a,26.881,4.024),.054,.027,6)
      e.gem(signal,...at(a,26.879,4.024),.093,.132,.093)
    }
    if(i%2===0)e.gem(0xffbd6a,...at(a,20.447,4.287),.131,.096,.133)
  }
  for(let i=0;i<6;i++){
    const d=2.716-.107*i
    b.box(navy,x,4.371+i*2.238,z-d*s,1.251,1.176,.169)
    b.box(steel,x,4.371+i*2.238,z-(d+.116)*s,.069,1.171,.061)
  }
  for(const a of sides){
    b.box(windowBlue,x+a*2.627,1.699,z-s*4.437,2.818,1.046,.09)
    b.box(iron,x+a*.492,1.076,z-s*4.481,.885,2.156,.101)
  }
  b.rod(iron,[x,24.687,z],[x,26.029,z],.157,.117,8)
  const radar=child(g,'Control tower radar',x,26.048,z)
  const scanner=builder(radar,m.metal,false)
  scanner.box(red,0,0,0,.583,.921,4.593)
  for(let i=-2;i<=2;i++)scanner.box(white,.304,.01,.873*i,.037,.693,.521)
  scanner.box(white,0,.509,0,.696,.152,4.714)
  scanner.done()
  tick.push(t=>{radar.rotation.y=t*1.63})
}

function terminal(g,m,x,s,b,e,k){
  const z=s*60.443,front=z-s*4.944,span=66.147
  const facade=finishes(m).facade
  // Glass curtain wall, a continuous tapered canopy and load-bearing arches.
  // The ridge and skylights follow a single shared parametric surface.
  const wing=u=>8.646+1.182*cos(PI*(u-.5)*2)+.724*cos(PI*u*6)
  const n=36
  const point=(u,v)=>[x+span*(u-.5),wing(u)+1.06*(1-v*v),z+s*v*6.744]
  const sweep=field(g,m.metal,n,8,(u,v)=>{
    const [X,Y,Z]=point(u,2*v-1)
    return [X,Y,Z,new T.Color(0xe5edeb),u,v]
  })
  sweep.name='高山机场 · 翼形铝屋面'
  b.box(aluminium,x,.244,z,span,.536,10.081)
  b.box(iron,x,3.222,z,span,.434,10.34)
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n,x0=x+span*(u-.5),x1=x+span*(v-.5)
    for(const w of sides){
      const a=point(u,w),c=point(v,w)
      b.rod(aluminium,a,c,.164,.164,5)
      b.rod(navy,[a[0],a[1]-.247,a[2]],[c[0],c[1]-.247,c[2]],.178,.178,5)
      if(i%3===0){
        const X=x0+.14
        b.rod(white,[X,.134,z+4.916*w],[X,a[1],z+5.537*w],.089,.122,6)
        b.rod(steel,[X,a[1]-1.832,z+5.26*w],a,.076,.076,6)
        e.box(0xffe2ab,X+.979,a[1]-.682,z+5.106*w,1.661,.053,.063)
      }
    }
    if(i%3===0){
      for(let j=0;j<8;j++)b.rod(i%6?aluminium:steel,point(u,j*.25-1),point(u,j*.25-.75),.063,.063,5)
      const q=point(u,0)
      b.box(0x598096,q[0]+.81,q[1]+.133,z,1.627,.143,3.681,0,0,(wing(v)-wing(u))/(x1-x0))
    }
  }
  for(const side of sides){
    const wall=field(g,facade,n,2,(u,v)=>[x+span*(u-.5),.371+v*(wing(u)-.34),z+side*4.998,
      new T.Color(0xffffff),u*3.7,1-v])
    wall.name='高山机场 · 通透候机厅'
    const end=field(g,facade,4,1,(u,v)=>[x+side*span*.5,.283+v*(wing(0)+.821*(1-(u*2-1)**2)),z+9.992*(u-.5),
      new T.Color(0xf7efdf),u*.72,1-v])
    end.name='高山机场 · 端廊'
    for(let j=-2;j<=2;j++)b.box(aluminium,x+side*span*.5,4.192,z+j*2.33,.23,8.67,.158)
  }
  b.box(navy,x,3.181,front-.157*s,span,.464,.259)
  b.box(amber,x,3.31,front-.308*s,span,.052,.07)
  b.box(navy,x,6.293,front-.458*s,19.17,1.933,.51)
  label(g,k?'高山机场   /   B':'高山机场   /   A',x,6.294,front-.742*s,18.965,1.869,'#fff7d3','#132e41',s>0?PI:0)
  for(let i=0;i<3;i++){
    // Unit coordinates derive from the parked regional jet's forward door.
    const u=x+(i-1)*21.944+.641
    const rot=s*52.759,dock=s*46.81
    b.rod(steel,[u,-.031,rot],[u,3.419,rot],.348,.412,10)
    b.rod(navy,[u,1.332,rot],[u,3.719,rot],1.338,1.338,14,true)
    b.rod(white,[u,3.741,rot],[u,3.916,rot],1.423,1.423,14,true)
    b.box(steel,u,2.422,(front+dock)*.5,1.998,1.75,abs(front-dock)+.217,.028*s)
    b.box(aluminium,u,3.428,(front+dock)*.5,2.076,.211,abs(front-dock)+.246,.028*s)
    for(const d of sides){
      b.box(windowBlue,u+d*.998,2.594,s*49.788,.062,.87,5.059,.024*s)
      for(let j=0;j<5;j++)b.box(white,u+d*1.048,2.56,s*(47.403+j*1.128),.051,1.071,.073)
      b.rod(steel,[u+d*.683,.355,s*48.351],[u+d*.683,1.912,s*48.351],.063,.067,7)
      b.rod(black,[u+d*.511,.248,s*48.351],[u+d*.935,.248,s*48.351],.276,.276,9,true)
    }
    b.box(coal,u,2.152,dock,1.419,1.699,.689)
    for(let j=0;j<4;j++)b.box(iron,u,2.155,dock+s*(j*.156-.157),1.474,1.776,.078)
    e.box(0x99ffc1,u,3.478,dock-s*.311,.364,.121,.087)
    label(g,(k?'B':'A')+' 0'+(i+1),u,2.831,dock-s*.389,1.201,.548,'#ffda54','#172837',s>0?PI:0)
  }
}

function parked(g,m,x,s,style,scale,reverse=false){
  // The closest wingtip remains beyond the 36 m clear strip even for a
  // swept transport wing. Apron aircraft use simplified sealed cockpits.
  const z=s*(style==='liner'?45.683:46.363)
  const a=child(g,'Parked '+style,x,-.028,z)
  a.rotation.y=reverse?PI:0
  a.scale.setScalar(scale)
  const b=builder(a,m.plain,false),fighter=style==='fighter',liner=style==='liner'
  const paint=fighter?0x8f9fa3:snow,accent=fighter?0x435768:liner?0x167b95:signal
  const span=fighter?5.061:liner?6.706:5.731
  const h=fighter?1.537:liner?2.188:1.795,r=fighter?.568:liner?.941:.671
  const pts=fighter?[[-6.37,.491],[-3.83,.956],[.644,1],[3.11,.677],[5.092,.447],[6.83,.017]]:
    [[-7.04,.082],[-5.164,.628],[-3.414,.973],[3.481,1],[4.976,.961],[5.727,.748],[6.317,.461],[6.501,.043]]
  const axis=(q,y=0)=>[q,h+y+max(-q-3.314,0)*.152,0]
  for(let j=1;j<pts.length;j++){
    const [p,r0]=pts[j-1],[q,r1]=pts[j]
    b.rod(paint,axis(p),axis(q),r*r0,r*r1,18,true)
  }
  const wing=(c,points,t=.072)=>{
    const geo=new T.BufferGeometry(),pos=[],ids=[]
    for(const side of sides)for(const [x,y,z] of points)pos.push(x,y+t*side*.5,z)
    for(let j=0;j<points.length;j++){
      const i=(j+1)%points.length,n=points.length
      ids.push(j,i,i+n,j,i+n,j+n)
      if(j>0&&j<n-1)ids.push(0,j,i,n,n+i,n+j)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
    geo.setIndex(ids);geo.computeVertexNormals()
    b.add(geo,c)
  }
  function wheel(x,z,f){
    b.rod(steel,[x,h-.369,z*.317],[x,.266,z],.066,.075,7)
    b.rod(iron,[x-.336,h-.451,z*.636],[x,.311,z],.041,.056,6)
    for(const a of sides){
      b.rod(black,[x,.266*f,z+.017*a],[x,.266*f,z+.159*a],.266*f,.266*f,12,true)
      b.rod(steel,[x,.266*f,z+.161*a],[x,.266*f,z+.171*a],.135*f,.135*f,9,true)
    }
  }
  for(const d of sides){
    const wingtip=fighter?-3.962:-2.139
    wing(fighter?0x61747f:aluminium,[
      [fighter?2.942:1.536,h-.197,d*.302],[wingtip+.482,h+.074,d*span],
      [wingtip-.633,h+.019,d*(span+.057)],[-2.441,h-.284,d*.227]],.121)
    b.rod(iron,[-2.4,h-.253,.634*d],[wingtip-.599,h+.033,d*(span-.053)],.031,.023,5)
    b.box(accent,wingtip-.163,h+.291,d*span,.971,.601,.082,0,0,-.19)
    b.box(d<0?red:lime,wingtip+.277,h+.57,d*span,.114,.074,.082)
    wing(aluminium,[[-4.008,h+.314,.061*d],[-6.057,h+.643,d*2.479],
      [-6.864,h+.658,d*2.486],[-6.154,h+.307,.066*d]],.093)
    if(fighter||d>0){
      const q=fighter?d*.578:0
      b.box(accent,-5.236,h+1.286,q,1.339,2.673,.161,fighter?d*.211:0,0,.32)
      b.box(paint,-5.633,h+2.526,q+(fighter?.221*d:0),1.375,.181,.171,fighter?d*.211:0,0,.32)
      b.box(fighter?amber:gold,-5.526,h+2.033,q+(fighter?.139*d:0),1.376,.163,.191,fighter?d*.211:0,0,.32)
    }
    if(!fighter){
      for(let j=0;j<14;j++)b.box(navy,-3.501+j*.506,h+.183,d*r*.972,.244,.243,.073)
      b.box(accent,.361,h-.166,d*r*.986,7.941,.117,.077)
      b.box(navy,5.347,h+.286,d*r*.722,1.03,.371,.135,0,.326*d,-.085)
      for(const j of [-3.053,3.157])b.box(steel,j,h,d*r*.992,.417,r*1.18,.059)
      const ez=d*2.706,ey=h-.747
      b.rod(iron,[-.275,h-.151,ez],[.368,ey,ez],.131)
      b.rod(accent,[-.863,ey,ez],[1.203,ey,ez],.376,.511,16,true)
      b.rod(aluminium,[1.189,ey,ez],[1.339,ey,ez],.513,.501,16,true)
      b.rod(black,[1.343,ey,ez],[1.355,ey,ez],.433,.429,16,true)
      b.rod(steel,[1.353,ey,ez],[1.474,ey,ez],.117,.044,8,true)
      if(!liner)for(let i=0;i<3;i++){
        const a=i*tau/3+.221
        b.rod(iron,[1.392,ey,ez],[1.382,ey+1.07*cos(a),ez+1.07*sin(a)],.042,.081,6)
      }
    }else{
      b.rod(iron,[-4.47,h,.401*d],[-6.79,h+.237,.401*d],.377,.289,11,true)
      b.box(navy,.351,h-.012,d*.61,2.842,.459,.649)
    }
    wheel(-1.393,d*1.188,1)
    for(const q of sides)b.box(gold,-1.393+q*.272,.078,d*1.188,.104,.163,.432)
  }
  if(fighter){
    const canopy=new T.SphereGeometry(1,18,9).scale(1.577,.619,.537).translate(2.289,h+.47,0)
    b.add(canopy,navy)
    b.rod(iron,[6.673,h,0],[7.488,h,0],.061,.011)
  }
  wheel(4.062,0,.791)
  b.done()
}

function hangar(g,m,b,e,x,s,index,open){
  const z=s*57.338,c= index%2?0x707d78:0x738795
  if(open){
    b.box(coal,x,3.672,z+5.78*s,27.38,7.434,.418)
    b.box(0x747576,x,.033,z,26.823,.116,11.756)
    for(const q of sides){
      b.box(iron,x+q*13.52,3.692,z,.35,7.376,11.969)
      b.box(steel,x+q*4.528,1.038,z+3.13*s,2.173,1.973,2.715)
      for(const h of [.38,.96,1.54])b.box(0xe97622,x+q*4.528,h,z+1.75*s,2.113,.087,.079)
    }
    for(let j=-3;j<=3;j++){
      b.box(steel,x+j*4.263,3.275,z+s*5.356,.311,6.587,.529)
      e.box(0xffdc93,x+j*4.263,6.377,z+s*5.137,2.566,.178,.197)
    }
    b.box(gold,x,5.455,z,13.24,.508,.518)
    b.rod(coal,[x,5.42,z],[x,3.202,z],.045,.045,6)
    b.box(0xe97622,x,3.228,z,.441,.645,.514)
  }else b.box(iron,x,3.706,z,27.38,7.434,11.891)
  for(const d of sides){
    b.box(c,x+d*9.654,3.674,z-s*6.037,7.873,7.531,.232)
    b.box(aluminium,x+d*6.817,8.517,z,14.642,.411,13.821,0,0,-d*.173)
    b.box(c,x+d*6.772,7.955,z,13.754,1.033,12.235,0,0,-d*.177)
    for(let j=0;j<10;j++)b.box(concrete,x+d*(6.054+.726*j),3.707,z-6.207*s,.067,7.429,.152)
    b.box(navy,x+d*9.877,3.157,z-s*6.242,6.884,1.469,.084)
    for(let j=0;j<6;j++)b.box(white,x+d*(6.556+j*1.154),3.154,z-s*6.296,.078,1.487,.067)
  }
  if(!open)b.box(steel,x,3.331,z-s*6.088,11.977,6.744,.26)
  if(!open)for(let j=0;j<19;j++)b.box(iron,x,.429+.337*j,z-s*6.244,11.995,.034,.062)
  else for(let j=-2;j<=2;j++)e.box(0xffdf98,x+j*2.09,5.943,z-s*6.244,1.352,.075,.067)
  b.box(red,x,6.971,z-s*6.281,27.117,.354,.094)
  label(g,'HANGAR  0'+index,x,8.012,z-s*6.429,8.47,1.79,'#f9f5da','#254257',s>0?PI:0)
  for(const d of sides)e.gem(signal,x+13.057*d,7.622,z-s*5.931,.094,.123,.091)
}

function service(g,m,x,s,tick,kind){
  const rescue=kind==='rescue',cart=kind==='train',body=rescue?0xdb4421:cart?amber:0xffda38
  const vehicle=child(g,kind==='train'?'Baggage train':rescue?'Rescue truck':'Follow me')
  const b=builder(vehicle,m.plain,false),lights=builder(vehicle,m.lamps,false)
  b.box(black,0,.292,0,3.061,.207,1.414)
  b.box(body,0,.698,0,3.812,.661,1.539)
  b.box(windowBlue,.344,1.336,0,1.932,.633,1.434)
  b.box(body,.313,1.689,0,2.058,.127,1.525)
  b.box(iron,1.408,1.277,0,.183,.721,1.491,0,0,.337)
  for(const d of sides){
    b.box(body,.323,1.339,d*.719,.111,.623,.051)
    for(const a of sides){
      b.rod(black,[a*1.221,.369,d*.62],[a*1.221,.369,d*.869],.369,.369,12,true)
      b.rod(steel,[a*1.221,.369,d*.867],[a*1.221,.369,d*.877],.189,.189,10,true)
    }
    b.box(white,1.925,.771,d*.501,.089,.211,.379)
    b.box(red,-1.921,.744,d*.536,.071,.179,.213)
    for(let j=0;j<7;j++)b.box(black,-.846+j*.287,.866,d*.781,.141,.139,.039)
    lights.box(rescue?0x287bff:amber,.222,1.859,.347*d,.334,.191,.403)
  }
  if(cart){
    for(let j=0;j<3;j++){
      const u=-3.721-2.693*j
      b.box(steel,u,.39,0,2.356,.247,1.462)
      b.box(iron,u+1.314,.349,0,1.576,.104,.119)
      b.box(j===1?0x805240:0x506c79,u,.879,0,2.143,.778,1.297)
      for(const d of sides)for(const a of sides)
        b.rod(black,[u+a*.67,.228,.601*d],[u+a*.67,.228,.79*d],.264,.264,8,true)
      for(const d of sides)b.box(aluminium,u+d*.721,.912,0,.081,.882,1.351)
    }
  }
  if(rescue){
    b.box(body,-1.982,1.103,0,2.701,1.347,1.622)
    b.box(steel,-1.97,1.098,0,2.136,.764,1.699)
    b.box(white,-2.04,1.841,0,2.216,.157,1.14)
    b.rod(iron,[-2.218,1.874,0],[-1.421,2.451,0],.113)
    b.rod(steel,[-1.419,2.449,0],[-.311,2.41,0],.119,.081)
    for(const d of sides)b.rod(black,[-2.691,.373,d*.543],[-2.691,.373,d*.847],.364,.364,10,true)
  }
  b.done()
  const lamp=lights.done()
  const dir=s<0?1:-1
  vehicle.position.set(x,.004,37.273*s)
  vehicle.rotation.y=s>0?PI:0
  tick.push(t=>{
    const p=t*(cart?.085:.129)+x*.79
    // Keep clear of parked wings. Ground crews reverse into their stand;
    // the tug does not swivel through a train of baggage dollies.
    const phase=sin(p)
    vehicle.position.set(x+33*phase,.004,37.273*s)
    vehicle.rotation.y=(dir<0?PI:0)+.009*dir*sin(p*6)
    lamp.visible=sin(t*9)>.081
  })
}

function contactPads(g,m,p){
  const pool=builder(g,finishes(m).contact,false)
  const sheet=new T.PlaneGeometry(1,1).rotateX(-PI*.5),stamp=new T.Object3D()
  function pad(x,z,w,h){
    stamp.position.set(x,-.012,z);stamp.scale.set(w,1,h);stamp.updateMatrix()
    pool.add(sheet,white,stamp.matrix)
  }
  function aircraft(g,m,x,s,style,f,reverse){
    parked(g,m,x,s,style,f,reverse)
    const z=s*(style==='liner'?45.683:46.363),dir=reverse?-1:1
    // Each protected stand is centred on its actual aircraft and main gear.
    const width=(style==='liner'?8.33:7.44)*f
    for(const q of sides){
      p.box(white,x+q*width,z,.09,14.87,-.019)
      p.box(red,x+q*(width+.206),z,.149,14.87,-.019)
      p.box(amber,x+q*1.459,z+4.68*s,1.276,.139,-.014)
      p.box(white,x+q*3.26,z-5.93*s,2.581,.119,-.023)
    }
    p.box(amber,x,z,.126,13.28,-.019)
    p.box(amber,x,z+3.61*s,3.11,.151,-.019)
    for(let j=0;j<10;j++){
      const a=j*PI/20,b=(j+1)*PI/20
      p.line(amber,[x+dir*3.75*(1-cos(a)),z-s*(6.65+3.75*sin(a))],
        [x+dir*3.75*(1-cos(b)),z-s*(6.65+3.75*sin(b))],.144,-.019)
    }
    pad(x,z,23*f,4.078*f)
    pad(x-1.31*dir,z,4.926*f,19.746*f)
    for(const side of sides)pad(x-1.393*dir*f,z+side*1.188*f,2.991*f,1.415*f)
    pad(x+4.041*dir*f,z,2.771*f,1.021*f)
  }
  return {pad,aircraft,done:pool.done}
}

function forecourt(g,m,r,k,b,e,p,tick){
  const {pad,aircraft,done}=contactPads(g,m,p)
  for(const side of sides){
    const n=k===4?96:128
    for(let j=0;j<4;j++){
      const x=12+j*32
      if(x>n)break
      b.rod(steel,[x,-.03,side*55.819],[x,11.567,side*55.819],.118,.066,8)
      b.box(iron,x,11.631,side*55.819,1.917,.354,.631)
      for(let l=-1;l<=1;l++)e.box(white,x+l*.601,11.648,side*55.467,.45,.229,.068)
    }
    p.box(red,n/2,38.433*side,n,.178,-.021)
    p.box(white,n/2,38.669*side,n,.084,-.021)
    for(let j=0;j<8;j++)p.box(white,4+j*.576,36.66*side,.307,2.993,-.011)
    for(let j=7;j<n-5;j+=14.71)pad(j,52.6*side,23.628,6.474)
    // Low illuminated direction boards face an approaching pilot.
    const tx=36.1+(k===0?8:k%2?9:0),dx=tx+9.051
    b.box(coal,dx,.49,side*23.632,.381,.809,3.227)
    label(g,(side>0?'A':'B')+(k+1)+'  →',dx-.203,.498,side*23.632,3.122,.771,'#151715','#ffc239',-PI*.5)
    for(const n of [-1,1])b.rod(iron,[dx,-.073,side*23.632+n],[dx,.228,side*23.632+n],.073)
    // Frangible edge cones and a low shoulder fence on the far side.
    for(let j=0;j<8;j++){
      const x=1.335+j*(n/8)
      b.rod(red,[x,-.047,42.361*side],[x,.391,42.361*side],.161,.056,7)
      b.rod(white,[x,.161,42.361*side],[x,.249,42.361*side],.128,.106,7)
    }
    b.box(steel,n/2,.806,63.369*side,n,.049,.051)
    b.box(steel,n/2,1.409,63.369*side,n,.049,.051)
    for(let j=0;j<16;j++)b.box(iron,j*n/16,.738,63.369*side,.061,1.614,.061)
  }
  if(k===0||k===1){
    const s=k===0?1:-1,u=k===0?68:71
    terminal(g,m,u,s,b,e,k)
    pad(k===0?13:16,49.161*s,19.237,21.61)
    for(let i=-1;i<=1;i++)pad(u+i*21.944,50.526*s,6.337,16.774)
    for(let j=0;j<3;j++)aircraft(g,m,u+(j-1)*21.944-2.516,s,'liner',1)
    tower(g,m,k===0?13:16,s,b,e,tick)
    hangar(g,m,b,e,54,-s,1+k*2,false)
    hangar(g,m,b,e,92,-s,2+k*2,true)
    aircraft(g,m,55,-s,'prop',.813)
    aircraft(g,m,91,-s,k===0?'fighter':'prop',.873,true)
    service(g,m,59,s,tick,k===0?'train':'rescue')
  }else if(k===2){
    for(const s of sides)for(let j=0;j<3;j++){
      const x=18+43*j
      hangar(g,m,b,e,x,s,5+j,j%2===0)
      aircraft(g,m,x+(j-1)*1.27,s,s>0?'fighter':'prop',s>0?1.085:.964,j===1)
    }
    service(g,m,67,-1,tick,'guide')
  }else if(k===3){
    hangar(g,m,b,e,27,1,8,true)
    hangar(g,m,b,e,102,1,9,false)
    aircraft(g,m,32,1,'fighter',1.061)
    aircraft(g,m,99,1,'liner',1.097,true)
    tower(g,m,107,-1,b,e,tick)
    hangar(g,m,b,e,33,-1,4,true)
    for(let j=0;j<19;j++){
      const x=12+8.471*(j%9),z=-(49.37+3.896*Math.floor(j/9))
      const count=1+Math.floor(r()*2.468)
      if(j===18)continue
      for(let a=0;a<count;a++){
        const c=[0x397285,0xb75935,0xe3b75e,0x639090,0xb4c1b5][Math.floor(r()*5)]
        b.box(c,x,.879+1.803*a,z,7.192,1.784,2.904)
        for(let i=0;i<12;i++)b.box(new T.Color(c).multiplyScalar(.79),x-3.211+i*.581,.882+1.803*a,z+1.464,.163,1.588,.086)
      }
    }
    service(g,m,56,1,tick,'rescue')
  }else{
    hangar(g,m,b,e,28,1,5,true)
    hangar(g,m,b,e,51,-1,8,false)
    aircraft(g,m,30,1,'prop',.93,true)
    aircraft(g,m,51,-1,'fighter',1.135)
    service(g,m,43,1,tick,'guide')
  }
  done()
  windsock(g,m,k===4?79:112,k%2?44.273:-44.273,tick,b,e)
}

// Each call appends one 128 m section. Sector 9 is the reciprocal of -1
// across the 1,280 m wrap and carries the first approach lights.
export function* airfield(g,m,r,k,tick){
  while(!surface.step())yield
  if(k>5&&k!==9)return
  const base=k===9?-128:k*128,rt=finishes(m)
  const b=builder(g,m.plain,false),e=builder(g,rt.lamps,false),p=paint(g,rt.markings)
  apron(g,m,r,k,base,rt,p)
  yield
  illumination(g,m,r,k,base,rt,tick,b,p)
  yield
  if(k<=4)forecourt(g,m,r,k,b,e,p,tick)
  p.done();e.done();b.done()
}
