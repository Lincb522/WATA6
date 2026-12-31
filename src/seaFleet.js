import {enclose} from './crewEnclosure.js'
import * as T from 'three'
import {reliefMap} from './surfaceDetail.js'
import {launches,buildLaunch} from './seaLaunch.js'

// All the shipyard dimensions are in metres. X is the bow, Y=0 the
// load waterline. The last value in each helm position is the rider scale.
const designs={
  ...launches,
  sub:      {name:'深蓝',seat:[1.116,1,0,0.71],size:[7.4,3.05,2.14]},
  catamaran:{name:'白鲸',seat:[1.056,2.765,0,0.699],size:[10.7,4.09,5.32]},
  tug:      {name:'炉火',seat:[0.942,2.941,0,0.659],size:[9.38,4.48,3.32]},
  speedboat:{name:'蓝焰',seat:[-0.323,0.676,0,0.787],size:[6.5,1.54,2.23]},
  jetski:   {name:'逐浪',seat:[-.22,.954,0,.93],size:[3.16,1.42,1.24]},
  sail:     {name:'信风',seat:[-2.15,1.142,0,0.794],size:[8.6,9.62,2.58]},
  liner:    {name:'曙光',seat:[5.024,4.444,0,0.593],size:[22,6.16,4.37]},
  destroyer:{name:'守望',seat:[2.014,3.091,0,0.597],size:[18.5,5.84,3.12]},
  carrier:  {name:'远洋',seat:[0.829,4.01,2.49,0.585],size:[28.4,6.36,7.61]}
}

const {PI,sin,cos,abs,pow,max,min,sqrt}=Math,tau=PI*2,sides=[-1,1]
const lerp=(a,b,t)=>a+(b-a)*t
const sat=x=>max(0,min(1,x))
function ramp(a,b,x){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const V=a=>new T.Vector3(...a)
const rgb=c=>c?.isColor?c:new T.Color(c)
const tint=(c,f)=>rgb(c).clone().multiplyScalar(f)
const black=0x11202a,rubber=0x25333b,iron=0x455665,steel=0xb4c7ce,chrome=0xeaf2f2
const chalk=0xf6f4eb,ivory=0xffedc9,clay=0xa54a2e,teak=0xb86432,oak=0xe19b56
const gold=0xe9b351,navy=0x103354,ocean=0x08758c,blue=0x1e6eb2,cyan=0x33dede
const red=0xe6482a,amber=0xffac21,lime=0x12ef94,ice=0xb1edff
const grey=0x8598a2,fog=0xb5c1c3,slate=0x586d7b,deckGrey=0x43535e
const COAT='enamel',M='brightwork',D='matte',G='glass',W='windows',L='running lights',S='screen'

function part(parent,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name
  g.position.set(x,y,z)
  if(parent)parent.add(g)
  return g
}

// Filtered microtexture in local metres. The red channel carries shallow
// grain for relief, green modulates gloss and blue preserves the base alloy.
const surfaces=new Map()
function microFinish(kind){
  if(surfaces.has(kind))return surfaces.get(kind)
  const n=128,data=new Uint8Array(n*n*4)
  let noise=312069
  for(let i=0;i<n*n;i++){
    const u=tau*(i%n)/n,v=tau*Math.floor(i/n)/n
    noise=(Math.imul(noise,1664525)+1013904223)>>>0
    const r=noise/4294967296-.5
    const waves=sin(u*3+sin(v*4))*cos(7*v-u)+sin(u-v*5)*.5
    const fibre=kind===D?cos(43*v+1.13*sin(u*5)+waves)+.31*sin(36*u):
      kind===M?sin(v*54+sin(u))*1.41:cos(v*15-u*12+waves)*.24
    data.set([127+23*waves+47*r+21*fibre,221+9*waves+25*r+9*fibre,255,255],i*4)
  }
  const scan=new T.DataTexture(data,n,n)
  scan.generateMipmaps=true
  scan.magFilter=T.LinearFilter
  scan.minFilter=T.LinearMipmapLinearFilter
  scan.wrapS=scan.wrapT=T.RepeatWrapping
  scan.needsUpdate=true
  surfaces.set(kind,scan)
  return scan
}

// Merge directly into indexed buffers, retaining hard chines and smooth
// longitudinal normals. One draw per finish per independently moving assembly.
export function workshop(group){
  const finishes={},batches=new Map()
  const spec={
    [COAT]:[.32,.07],[M]:[.221,.74],[D]:[.74,.038],[G]:[.122,.31],
    [W]:[.161,.24],[S]:[.125,.06]
  }
  function finish(k){
    if(finishes[k])return finishes[k]
    const base={side:T.DoubleSide,vertexColors:true}
    let m
    if(k===L)m=new T.MeshBasicMaterial(base)
    else {
      const [roughness,metalness]=spec[k]
      if(k===COAT||k===G||k===S){
        m=new T.MeshPhysicalMaterial({...base,roughness,metalness,clearcoat:k===COAT?.296:.438,clearcoatRoughness:.157})
      }else m=new T.MeshStandardMaterial({...base,roughness,metalness})
      if(k===D||k===M||k===COAT){
        m.roughnessMap=microFinish(k)
        m.normalMap=reliefMap(m.roughnessMap)
        m.normalScale.setScalar(k===M?.166:k===D?.36:.084)
      }
      if(k===S)Object.assign(m,{transparent:true,opacity:.225,depthWrite:false,forceSinglePass:true})
    }
    m.name='Marine '+k
    return finishes[k]=m
  }
  function batch(k=COAT){
    const g=active
    if(!batches.has(g))batches.set(g,{})
    const all=batches.get(g)
    return all[k]??={p:[],n:[],c:[],index:[]}
  }
  let active=group
  function use(g=group){active=g}
  const unitBox=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,16,10)
  const small=new T.SphereGeometry(1,9,6),cylinders=new Map()
  const up=new T.Vector3(0,1,0),tmp=new T.Vector3(),matrix=new T.Matrix4()
  const normal=new T.Matrix3(),orientation=new T.Quaternion(),euler=new T.Euler()
  const scale=new T.Vector3(),pos=new T.Vector3()
  function stamp(geo,color,k){
    const b=batch(k),{position:p,normal:n}=geo.attributes,c=rgb(color),start=b.p.length/3
    matrix.compose(pos,orientation,scale)
    normal.getNormalMatrix(matrix)
    for(let i=0;i<p.count;i++){
      tmp.fromBufferAttribute(p,i).applyMatrix4(matrix)
      b.p.push(tmp.x,tmp.y,tmp.z)
      tmp.fromBufferAttribute(n,i).applyNormalMatrix(normal)
      b.n.push(tmp.x,tmp.y,tmp.z)
      b.c.push(c.r,c.g,c.b)
    }
    for(const index of geo.index.array)b.index.push(start+index)
  }
  function block(c,x,y,z,l,h,w,k,rz=0,ry=0,rx=0){
    pos.set(x,y,z);scale.set(l,h,w)
    orientation.setFromEuler(euler.set(rx,ry,rz,'YXZ'))
    stamp(unitBox,c,k)
  }
  function ball(c,x,y,z,l,h=l,w=l,k,rz=0){
    pos.set(x,y,z);scale.set(l,h,w)
    orientation.setFromEuler(euler.set(0,0,rz))
    stamp(max(l,h,w)<.092?small:orb,c,k)
  }
  function rod(c,a,b,r,t=r,k=M,n=8){
    const v=V(b).sub(V(a)),length=v.length()
    if(length<.00001)return
    const ratio=+(t/r).toFixed(4),key=ratio*1000+n
    if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(ratio,1,1,n))
    pos.fromArray(a).addScaledVector(v,.5)
    orientation.setFromUnitVectors(up,v.normalize())
    scale.set(r,length,r)
    stamp(cylinders.get(key),c,k)
  }
  function pole(c,x,y,z,h,r,t=r,k=M,n=12){
    rod(c,[x,y,z],[x,y+h,z],r,t,k,n)
  }
  function cable(c,points,r,k=M,n=0){
    if(n)points=new T.CatmullRomCurve3(points.map(V)).getPoints(n).map(p=>p.toArray())
    for(let i=1;i<points.length;i++)rod(c,points[i-1],points[i],r,r,k,6)
  }
  // A regular patch has connected vertices for continuous highlights,
  // and lets fabrics, hull paint and glass carry a subtle colour gradient.
  function patch(color,cols,rows,point,k){
    const b=batch(k),start=b.p.length/3,shade=typeof color==='function'?color:null
    const c0=shade?null:rgb(color)
    const local=[]
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows,p=point(u,v,j,i),c=shade?rgb(shade(u,v,j,i)):c0
      b.p.push(...p);b.c.push(c.r,c.g,c.b);local.push(V(p))
      if(i<rows&&j<cols){
        const a=start+i*(cols+1)+j,d=a+cols+1
        b.index.push(a,a+1,d,d,a+1,d+1)
      }
    }
    const at=(i,j)=>local[min(rows,max(0,i))*(cols+1)+min(cols,max(0,j))]
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const tangent=at(i,j+1).clone().sub(at(i,j-1)),rise=at(i+1,j).clone().sub(at(i-1,j))
      const n=tangent.cross(rise).normalize()
      if(!n.lengthSq())n.set(0,1,0)
      b.n.push(n.x,n.y,n.z)
    }
  }
  const quad=(c,a,b,d,e,k)=>patch(c,1,1,(u,v)=>v?(u?d:e):(u?b:a),k)
  function prism(c,outline,y,h,k,roof=c){
    const m=outline.length
    const centre=outline.reduce(([x,z],[a,b])=>[x+a/m,z+b/m],[0,0])
    const p=(j,top=0)=>[outline[j%m][0],y+top*h,outline[j%m][1]]
    for(let j=0;j<m;j++){
      quad(c,p(j),p(j+1),p(j+1,1),p(j,1),k)
      for(const top of [0,1]){
        const mid=[centre[0],y+top*h,centre[1]]
        quad(top?roof:c,p(j,top),p(j+1,top),mid,mid,k)
      }
    }
  }
  function disk(c,x,y,z,r,h,k,top=c){
    pole(c,x,y,z,h,r,r,k,24)
    if(top!==c)pole(top,x,y+h,z,.006,r*.98,r*.98,k,24)
  }
  function hoop(c,x,y,z,r,thick,axis='x',k=M,segments=24){
    const p=Array.from({length:segments+1},(_,i)=>{
      const a=tau*i/segments,u=r*cos(a),v=r*sin(a)
      return axis==='x'?[x,y+u,z+v]:axis==='y'?[x+u,y,z+v]:[x+u,y+v,z]
    })
    cable(c,p,thick,k)
  }
  // Thin bevelled slabs have the footprint of a clipped rectangle.
  function slab(c,x,y,z,l,h,w,b=.1,k,top=c){
    const a=l/2,d=w/2
    b=min(b,a*.95,d*.95)
    prism(c,[[a-b,-d],[a,-d+b],[a,d-b],[a-b,d],[-a+b,d],[-a,d-b],[-a,-d+b],[-a+b,-d]].map(([u,v])=>[x+u,z+v]),y-h/2,h,k,top)
  }
  function bake(){
    // Bake fixed fittings into the root. Children with live transforms
    // (notably the steering wheel) keep their original local coordinates.
    use()
    group.updateMatrixWorld(true)
    for(const [g,set] of batches)if(g.userData.fixed){
      normal.getNormalMatrix(g.matrixWorld)
      for(const [k,b] of Object.entries(set)){
        const dest=batch(k),base=dest.p.length/3
        for(let i=0;i<b.p.length;i+=3){
          tmp.fromArray(b.p,i).applyMatrix4(g.matrixWorld)
          dest.p.push(tmp.x,tmp.y,tmp.z)
          tmp.fromArray(b.n,i).applyNormalMatrix(normal)
          dest.n.push(tmp.x,tmp.y,tmp.z)
          dest.c.push(b.c[i],b.c[i+1],b.c[i+2])
        }
        for(const idx of b.index)dest.index.push(base+idx)
      }
      batches.delete(g)
      if(!g.children.length)group.remove(g)
    }
    for(const [g,set] of batches)for(const [k,b] of Object.entries(set)){
      const geometry=new T.BufferGeometry()
      geometry.setIndex(b.index)
      for(const [key,array] of [['position',b.p],['normal',b.n],['color',b.c]])
        geometry.setAttribute(key,new T.Float32BufferAttribute(array,3))
      if(k===D||k===M||k===COAT){
        const uv=new Float32Array(b.p.length*2/3)
        const tile=k===M?3.106:k===D?1.646:1.019
        for(let i=0,j=0;i<b.p.length;i+=3){
          const x=b.p[i],y=b.p[i+1],z=b.p[i+2]
          uv[j++]=tile*(x+.369*z+.151*y)
          uv[j++]=tile*(y*.97+z*.792)
        }
        geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
      }
      const mesh=new T.Mesh(geometry,finish(k))
      mesh.name=g.name+' · '+k
      mesh.castShadow=k!==S&&k!==L
      mesh.receiveShadow=k!==L
      g.add(mesh)
    }
    batches.clear()
    return ({night,wet,action,boost})=>{
      for(const [key,[rough]] of Object.entries(spec)){
        if(finishes[key])finishes[key].roughness=rough*(1-(key===D?.27:.42)*wet)
        if(key===COAT&&finishes[key])finishes[key].clearcoat=.296+.31*wet
      }
      if(finishes[W])finishes[W].emissive.setRGB(1.87,.897,.245).multiplyScalar(night)
      if(finishes[L])finishes[L].color.setScalar(.94+2.67*night+1.24*action+.67*boost)
    }
  }
  return {block,ball,rod,pole,cable,patch,quad,prism,disk,hoop,slab,use,bake}
}

export function seaFleet(id){
  const spec=designs[id]
  if(!spec)throw new RangeError('Unknown vessel '+id)
  const {name}=spec,seat=spec.seat.slice(),size=spec.size.slice()
  const group=part(null,name)
  const {block,ball,rod,pole,cable,patch,quad,prism,disk,hoop,slab,use,bake}=workshop(group)
  const live=[]
  const move=fn=>live.push(fn)
  // A pulse starts one complete performance, independent of the pulse's
  // decay rate. Further clicks are ignored until the moving parts return.
  function cycle(seconds,animate){
    let age=seconds,last=0
    move(state=>{
      // The route clock is also available for pause, seeking and stills.
      if(state.pulse!=null){
        if(state.pulse<1||last!==1)animate(seconds*sat(state.pulse),state)
        last=state.pulse
        return
      }
      if(state.action>.04&&state.action>last+.025&&age>=seconds)age=0
      last=state.action
      if(age<=seconds)animate(age,state)
      age+=max(0,state.dt)
      if(age>seconds&&age-state.dt<=seconds)animate(seconds,state)
    })
  }
  // Fair each set of sections from the transom to the stem. The skirt is
  // continuous below Y=0, so wave troughs expose a painted keel, not a hole.
  function hull(stations,lines,deck,{cockpit,trim=chrome,planks=0,stem=.27,stern=.12}={}){
    const curve=new T.CatmullRomCurve3(stations.map(V)),n=48
    const row=curve.getPoints(n)
    function at(x){
      if(x<=row[0].x)return row[0].clone()
      for(let j=1;j<=n;j++)if(row[j].x>=x){
        const a=row[j-1],b=row[j]
        return a.clone().lerp(b,(x-a.x)/(b.x-a.x))
      }
      return row[n].clone()
    }
    function point(j,s,depth,width){
      const {x,y,z}=row[j],u=j/n
      return [x-depth*(stem*u**5-stern*(1-u)**6),y*(1-depth),s*width*z]
    }
    for(const s of sides){
      for(let i=0;i<lines.length-1;i++){
        const [d,w,c,k]=lines[i],[f,v]=lines[i+1]
        patch((u,t)=>tint(c,(.934+.066*cos(u*6-.58))*(1-.082*t)),n,1,
          (u,t,j)=>point(j,s,lerp(d,f,t),lerp(w,v,t)),k)
        if(s<0)for(const j of [0,n])
          quad(c,point(j,-1,d,w),point(j,1,d,w),point(j,1,f,v),point(j,-1,f,v),k)
      }
      cable(trim,row.map(v=>[v.x,v.y,s*v.z]),max(.012,min(.033,row[9].z*.018)))
    }
    const deckRows=row.slice()
    if(cockpit)deckRows.push(at(cockpit[0]),at(cockpit[1]))
    deckRows.sort((a,b)=>a.x-b.x)
    const pin=(a,s,z,h=0)=>[a.x,a.y+h,s*min(z,a.z)]
    for(let j=1;j<deckRows.length;j++){
      const a=deckRows[j-1],b=deckRows[j],x=(a.x+b.x)/2
      const inner=cockpit&&x>cockpit[0]&&x<cockpit[1]?cockpit[2]:0
      for(const s of sides){
        quad(deck,pin(a,s,inner),pin(b,s,inner),pin(b,s,b.z),pin(a,s,a.z),D)
        if(inner)quad(teak,pin(a,s,inner),pin(b,s,inner),[b.x,cockpit[3],s*inner],[a.x,cockpit[3],s*inner],D)
        if(planks)for(let z=.001;z<max(a.z,b.z);z+=planks){
          const i=Math.round(z/planks)
          const l=max(z,inner),r=z+planks*.945
          if(r<=l)continue
          const c=tint(oak,.673+.121*sin(15*i)+.093*cos(32*i+s))
          quad(c,pin(a,s,l,.0025),pin(b,s,l,.0025),pin(b,s,r,.0025),pin(a,s,r,.0025),D)
        }
      }
    }
    if(cockpit){
      const [aft,fore,w,h]=cockpit
      for(const v of [at(aft),at(fore)])quad(teak,[v.x,h,-w],[v.x,h,w],pin(v,1,w),pin(v,-1,w),D)
      block(rubber,(aft+fore)/2,h,0,fore-aft,.075,w*2,D)
    }
    return at
  }
  const keel=(c,trim=gold)=>[[0,1,ivory],[.053,1.006,trim,M],[.086,1.008,c],[.28,1.004,c],
    [.68,.986,c],[.81,.96,chalk],[.857,.95,c],[.926,.92,clay],[1.12,.89,clay],
    [1.39,.775,black],[1.56,.508,black],[1.67,.008]]
  function rail(path,height=.28,r=.012,steps=2,wire=chrome){
    for(const p of path)rod(steel,p,[p[0],p[1]+height,p[2]],r*1.18,r*.95,M,6)
    for(let j=1;j<=steps;j++)cable(j===steps?wire:steel,path.map(([x,y,z])=>[x,y+height*j/steps,z]),
      j===steps?r:r*.59)
  }
  function rim(at,x1,x2,count,h=.31){
    for(const s of sides){
      const path=[]
      for(let i=0;i<=count;i++){
        const {x,y,z}=at(lerp(x1,x2,i/count))
        path.push([x,y,s*z*.963])
      }
      rail(path,h)
    }
  }
  function cleat(x,y,z,f=1){
    for(const s of sides)pole(steel,x+s*.061*f,y,z,.086*f,.028*f)
    rod(chrome,[x-.16*f,y+.096*f,z],[x+.16*f,y+.096*f,z],.024*f)
  }
  function fittings(at,xs,f=1){
    for(const s of sides)for(const x of xs){
      const {y,z}=at(x)
      cleat(x,y,s*z*.855,f)
    }
  }
  function flag(x,y,z,f=1){
    const cloth=part(group,'Signal pennant',x,y,z)
    cloth.scale.setScalar(f)
    use(cloth)
    for(let i=0;i<3;i++)patch(i===0?0x168971:i===1?chalk:red,6,4,(u,v)=>{
      const a=(i+u)/3
      return [-a*(1-.093*sin(v*PI)),.063*sin(a*7)-v*.49-.06*a,.126*sin(a*7+.46*v)*a]
    },D)
    use()
    let fabric,rest
    move(({t,speed,travel,throttle,steer})=>{
      const wave=t*6.54+travel*.198
      cloth.rotation.y=.18*sin(wave)+.08*sin(t*3.68)+.213*steer
      cloth.rotation.z=.21/(1+abs(speed)*.57)+.039*sin(4.86*t)
      if(!fabric){
        fabric=cloth.children[0].geometry
        rest=fabric.attributes.position.array.slice()
        fabric.attributes.position.setUsage(T.DynamicDrawUsage)
      }
      const a=fabric.attributes.position
      for(let j=0;j<a.count;j++){
        const u=-rest[3*j],v=rest[3*j+1]
        a.setXYZ(j,-u,v+.067*u*sin(12*u-wave),u*(.12+.046*throttle)*sin(8*u-wave+v*.63))
      }
      a.needsUpdate=true
      fabric.computeVertexNormals()
    })
  }
  // Glazing follows an eight-sided swept wheelhouse. Each bay gets a gasket,
  // reflective glass, a mullion and its own slightly different sky tint.
  function house(x,y,z,l,h,w,c=chalk,{slope=.16,roof=chrome,light=true,bay=.39,cut=.21}={}){
    const ring=u=>{
      const a=l/2-slope*u,b=w/2-slope*.36*u,q=min(cut,a*.56,b*.56)
      return [[a-q,-b],[a,-b+q],[a,b-q],[a-q,b],[-a+q,b],[-a,b-q],[-a,-b+q],[-a+q,-b]]
        .map(([i,j])=>[x+i,y+h*u,z+j])
    }
    const map=(j,u,v)=>{
      const r=ring(v),a=r[j],b=r[(j+1)%8]
      return a.map((q,i)=>lerp(q,b[i],u))
    }
    for(let j=0;j<8;j++){
      const p=(u,v)=>map(j,u,v)
      const n=max(1,Math.round(V(p(0,.57)).distanceTo(V(p(1,.57)))/bay))
      for(const [low,high,col] of [[0,.235,c],[.235,.286,iron],[.872,.94,black],[.94,1,roof]])
        quad(col,p(0,low),p(1,low),p(1,high),p(0,high))
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+.915)/n,d=(i+1)/n
        const hue=(.89+.127*sin(i*39+j))
        patch((u,v)=>tint(v>.52?0x5c98a6:0x174456,hue*(.69+v*.34+.126*u)),1,3,
          (u,v)=>p(lerp(a,b,u),lerp(.286,.872,v)),light?W:G)
        quad(c,p(b,.286),p(d,.286),p(d,.872),p(b,.872),M)
      }
    }
    slab(roof,x,y+h,z,l-2*slope+.106,.067,w-.72*slope+.107,cut)
  }
  function radar(x,y,z,f=1){
    pole(iron,x,y,z,.19*f,.15*f,.083*f,M)
    const bar=part(group,'Sweeping radar',x,y+.2*f,z)
    bar.scale.setScalar(f)
    use(bar)
    slab(chalk,0,0,0,.266,.134,1.51,.079)
    block(blue,.134,0,0,.009,.067,1.171)
    ball(amber,0,.092,0,.057,.051,.057,L)
    use()
    move(({t})=>{bar.rotation.y=t*2.39})
  }
  function lifeRing(x,y,z,f=1){
    for(let j=0;j<24;j++){
      const p=i=>[x+cos(i*PI/12)*.155*f,y+sin(i*PI/12)*.155*f,z]
      rod(j%6<=1?chalk:0xff5615,p(j),p(j+1),.043*f,.043*f,D)
    }
  }
  // Wheel and controls are specified in rider coordinates, so the folded
  // wrists meet the grips at the same point on every bridge.
  function helm(type,deck){
    use()
    const cabin=enclose(id,seat,deck,{quad,rod,block,ball,S,M,D,L})
    if(cabin)group.userData.crew=cabin
    if(!cabin&&id!=='sub'&&id!=='jetski'){
      const [a,h,v,k]=seat
      const scull=id==='sail'||id==='clipper'
      const width=({speedboat:.681,sail:.719,clipper:.856,lifeboat:.621,trimaran:.522})[id]
      const color=scull?teak:id==='lifeboat'?0xf66729:id==='speedboat'?ivory:0x0c5e67
      // An open helm drains over the sill. Leave space aft of the bench
      // and keep the two grab rails clear of rigging and moving foils.
      for(const side of sides){
        const z=v+width*side
        const upper=h+.249*k
        const low=scull?deck:h-.169
        const stern=a-.468*k,bow=a+.877*k
        slab(color,(stern+bow)*.5,(low+upper)*.5,z,bow-stern,upper-low,.079,.032)
        for(const x of [stern+.043,bow-.043])rod(chrome,[x,upper,z],[x,upper+.089,z],.017)
        rod(chrome,[stern+.043,upper+.089,z],[bow-.043,upper+.089,z],.018)
        if(scull)for(let i=0;i<5;i++)block(oak,stern+.098+i*.238*k,h+.073,z+side*.043,.019,.159,.012)
      }
      slab(iron,a-.283*k,h+.127*k,v,.095,.424*k,.579*k,.04,D)
      slab(color,a-.281*k,h+.327*k,v,.124,.095,.592*k,.041,D)
    }
    const [x,y,z,f]=seat,jet=type==='jet'
    const base=part(group,'Helm and instrumentation',x,y,z)
    base.userData.fixed=true
    base.scale.setScalar(f)
    const floor=(deck-y)/f
    use(base)
    for(const s of sides){
      const dz=.242*s
      rod(iron,[.613,-.383,dz],[.252,-.383,dz],.024,.021)
      slab(rubber,.372,-.366,dz,.331,.038,.182,.043,D)
      for(let j=0;j<5;j++)block(steel,.257+.055*j,-.344,dz,.015,.011,.138,M)
    }
    if(!jet){
      const classic=type==='classic'
      pole(iron,0,floor,0,.125,.175,.15)
      pole(steel,0,floor+.1,0,-floor-.172,.06)
      slab(teak,0,-.115,0,.583,.063,.565,.095)
      slab(classic?ivory:0x31424e,0,-.059,0,.599,.118,.58,.095,D)
      for(const s of sides)cable(classic?teak:steel,[[-.269,-.066,s*.287],[.246,-.066,s*.287]],.011)
      slab(iron,.719,(floor+.133)*.5,0,.291,.133-floor,.629,.079)
      slab(classic?teak:grey,.728,.19,0,.239,.339,.912,.057)
      block(black,.599,.214,0,.027,.26,.813,G)
      for(const i of [-1,0,1]){
        const p=i*.217,h=i?.077:.104
        rod(chrome,[.585,.221,p],[.552,.221,p],h,h,M,20)
        rod(black,[.551,.221,p],[.547,.221,p],h*.85,h*.85,D,20)
        for(let j=0;j<=10;j++){
          const a=(j-5)*.44
          block(j===10?red:ivory,.543,.221+cos(a)*h*.69,p+sin(a)*h*.69,.007,.012,.005,L,0,0,a)
        }
        const pointer=part(base,'Instrument needle',.538,.221,p)
        use(pointer)
        rod(red,[0,0,0],[0,.714*h,0],.006,.003,L)
        ball(gold,0,0,0,.006,.009,.009,L)
        use(base)
        move(({rpm,throttle,speed,brake})=>{
          const reading=i<0?rpm:i>0?.16+.69*throttle-.12*brake:sat(abs(speed)/22)
          pointer.rotation.x=-2.161+4.313*reading
        })
      }
      rod(chrome,[.65,.194,0],[.476,.219,0],.066,.041)
      // Reversible binnacle throttle next to the three instrument dials.
      slab(iron,.684,.043,.429,.264,.217,.147,.037,M)
      const throttleArm=part(base,'Engine control',.654,.127,.467)
      use(throttleArm)
      rod(chrome,[0,0,0],[0,.207,0],.017,.014)
      ball(red,0,.214,0,.039,.031,.033)
      use(base)
      for(let j=0;j<6;j++)block(j===0?red:gold,.578,-.01+.041*j,.309,.015,.018,.028,M)
      move(({brake,gear,throttle})=>{
        throttleArm.rotation.z=brake*.36-.564*throttle*Math.sign(gear)
      })
    }else{
      rod(iron,[.619,-.205,0],[.492,.219,0],.121,.064)
      block(black,.568,.261,0,.126,.115,.286,G,-.43)
      block(ice,.498,.278,0,.011,.049,.189,L,-.43)
    }
    const wheel=part(base,jet?'Handlebars':'Steering wheel',.482,.221,0)
    use(wheel)
    if(jet){
      for(const s of sides){
        cable(iron,[[0,0,0],[.061,.018,s*.229],[.021,.011,s*.291],[-.137,.009,s*.315]],.031)
        rod(black,[.052,.02,s*.28],[-.141,.009,s*.315],.039,.037,D,12)
        rod(amber,[-.139,.009,s*.315],[-.153,.009,s*.317],.038)
        cable(steel,[[.053,-.024,s*.275],[.01,-.05,s*.297],[-.112,-.06,s*.331]],.011)
      }
    }else{
      hoop(type==='classic'?teak:black,0,0,0,.282,.021,'x',D,36)
      for(let i=0;i<3;i++)rod(chrome,[0,0,0],[0,.271*sin(tau*i/3),.271*cos(tau*i/3)],.022,.014)
      rod(gold,[-.035,0,0],[.047,0,0],.064,.071,M,16)
    }
    use()
    move(({steer})=>{if(jet)wheel.rotation.y=steer*.23;else wheel.rotation.x=steer*.71})
  }
  // Stations for sculpted fairings are x, bottom, crown, half-beam.
  function fairing(c,points,k=COAT,z=0,power=.72){
    const low=new T.CatmullRomCurve3(points.map(([x,y,h,w])=>new T.Vector3(x,y,w)))
    const high=new T.CatmullRomCurve3(points.map(([x,y,h,w])=>new T.Vector3(x,h,w)))
    const round=x=>Math.sign(x)*pow(abs(x),power)
    patch(c,26,22,(u,v)=>{
      const a=low.getPoint(u),b=high.getPoint(u)
      return [a.x,lerp(a.y,b.y,.5+.5*round(cos(tau*v))),z+a.z*round(sin(tau*v))]
    },k)
  }
  function speedboat(){
    const at=hull([[-3.21,.49,.806],[-2.89,.551,.989],[-1.53,.604,1.082],[-.08,.621,1.095],
      [1.23,.675,.971],[2.46,.738,.561],[3.25,.803,.01]],
      [[0,1,teak],[.052,1.012,chrome,M],[.093,1.01,clay],[.135,1,navy],[.209,1.005,gold,M],
       [.234,1.005,navy],[.48,.995,blue],[.538,.989,navy],[.727,.96,ivory],[.78,.978,navy],
       [.918,.943,red],[1.021,.871,clay],[1.29,.681,black],[1.59,.004]],clay,
      {cockpit:[-1.448,.75,.796,.225],planks:.084,stem:.395})
    helm('classic',.225)
    // Quilted side bolsters, rear lounge and striped engine hatches.
    for(const s of sides){
      block(ivory,-.337,.511,s*.773,2.19,.37,.083,D,.018)
      for(let i=0;i<17;i++)block(teak,-1.337+i*.122,.513,s*.726,.009,.269,.012,D,.21)
      cable(chrome,[[-1.422,.622,s*.797],[.71,.687,s*.797]],.023)
      block(teak,-2.227,.6,s*.457,1.334,.099,.737,D,.035)
      for(let j=0;j<7;j++)block(ivory,-2.216,.679,s*(.16+j*.099),1.318,.096,.094,D,.035)
      block(teak,-2.86,.664,s*.457,.051,.08,.741,M)
      for(let j=0;j<8;j++){
        const x=-2.416+.088*j
        block(iron,x,.681,s*.909,.049,.028,.151,M,.04)
        block(chrome,x+.018,.704,s*.909,.014,.022,.15,M)
      }
      for(const [i,x] of [-2.67,-2.41,-2.15].entries()){
        const {y,z}=at(x)
        const p=sign=>[x,y*.595,s*(z+sign)]
        rod(chrome,p(-.043),p(.019),.076,.081,M,16)
        rod(black,p(.019),p(.025),.058,.057,D,16)
      }
      rod(iron,[-3.046,.163,s*.508],[-3.281,.184,s*.508],.104,.092,M,16)
      rod(black,[-3.28,.184,s*.508],[-3.285,.184,s*.508],.076,.076,D,16)
      // Horizontal steps deploy outboard with the polished foil struts.
      const foil=part(group,'Deployable foil',-.506,.113,s*1.031)
      use(foil)
      for(const x of [-.19,.28])rod(steel,[x,0,0],[x-.12,-.58,s*.066],.034,.057,M)
      slab(blue,.015,-.603,s*.248,1.149,.058,.554,.147)
      block(gold,.008,-.579,s*.495,.94,.028,.042,M)
      use()
      move(({action,boost,brake,steer})=>{
        foil.rotation.x=-s*(.084+1.148*max(action,boost*.287)+.181*brake)
        foil.rotation.z=.114*brake+.067*steer*s
      })
    }
    block(ivory,-1.346,.609,0,.19,.378,1.492,D,-.126)
    block(ivory,-1.167,.485,0,.471,.129,1.442,D)
    // Forward sweep of a two-pane laminated windscreen.
    const pane=(s,u,v)=>[.858-.794*u*u-v*(.245-.099*u),.691-.064*u+v*(.749-.431*u*u),s*(.908-.09*v)*u]
    for(const s of sides){
      patch(0x88cdd9,17,3,(u,v)=>pane(s,u,v),S)
      for(const v of [0,1])cable(chrome,Array.from({length:18},(_,i)=>pane(s,i/17,v)),.018)
      for(const u of [.72,1])rod(chrome,pane(s,u,0),pane(s,u,1),.016)
    }
    rod(chrome,pane(1,0,0),pane(1,0,1),.019)
    for(const s of sides){
      const lens=[1.354,.76,s*.713]
      ball(chrome,...lens,.167,.072,.084,M)
      ball(s<0?red:lime,1.41,.778,s*.762,.097,.05,.048,L)
      for(const x of [1.14,1.245,1.35,1.455,1.56]){
        const {z,y}=at(x)
        block(steel,x,y*.617,s*z,.032,.185,.046,M,-.4,.216*s)
      }
    }
    fittings(at,[-2.921,-1.445,.94,2.458],.721)
    cable(chrome,[[.837,.671,0],[2.14,.741,0],[3.277,.814,0]],.021)
    pole(steel,2.733,.735,0,.163,.049)
    ball(chrome,2.741,.928,0,.136,.117,.119,M)
    ball(ivory,2.851,.932,0,.033,.084,.085,L)
    rod(chrome,[-3.05,.489,0],[-3.197,1.489,0],.021,.011)
    flag(-3.192,1.458,0,.539)
  }
  function jetski(){
    const at=hull([[-1.53,.191,.421],[-1.24,.257,.568],[-.832,.253,.585],[.124,.276,.604],
      [.903,.434,.552],[1.392,.481,.354],[1.58,.443,.012]],
      [[0,1,black],[.097,1.032,rubber,D],[.179,1.029,0x10c8c8],[.42,1.002,ocean],
      [.65,.946,amber],[.74,.958,black],[.87,.922,iron],[1.203,.807,black],[1.63,.008]],rubber,
      {trim:iron,stem:.227})
    fairing(0x0bbbbc,[[-1.385,.212,.223,.005],[-1.25,.185,.51,.411],[-.815,.227,.692,.377],
      [-.213,.207,.749,.191],[.197,.217,.752,.212],[.583,.287,.825,.303],
      [1.105,.353,.763,.444],[1.43,.438,.56,.221],[1.582,.439,.453,.003]])
    fairing(black,[[-1.23,.374,.39,.004],[-1.113,.318,.76,.311],[-.84,.397,.892,.36],
      [-.393,.277,.917,.206],[.068,.23,.873,.161],[.26,.482,.901,.143],[.43,.783,.796,.002]],D)
    fairing(0x344754,[[-1.12,.711,.726,.012],[-.982,.676,.883,.247],[-.744,.752,.976,.291],
      [-.518,.818,.964,.229],[-.224,.823,.963,.194],[.022,.831,.983,.187],[.192,.867,1.018,.137],[.281,.854,.858,.005]],D)
    fairing(black,[[.212,.64,.652,.004],[.352,.636,.861,.239],[.639,.605,1.001,.32],
      [1.136,.546,.778,.305],[1.448,.501,.516,.001]],COAT,0,.831)
    for(const s of sides){
      cable(amber,[[-1.06,.756,s*.205],[-.8,.878,s*.299],[-.482,.89,s*.218],[-.221,.917,s*.198],[.128,.93,s*.168]],.012,COAT,15)
      cable(iron,[[-1.194,.57,s*.304],[-1.207,.694,s*.387],[-.921,.763,s*.405],[-.806,.689,s*.337]],.031,M,13)
      for(let i=0;i<15;i++)block(iron,-1.181+i*.092,.293,s*.431,.056,.032,.201,D,0,s*.226)
      const edge=[[-1.36,.276,s*.49],[-.706,.316,s*.564],[.028,.352,s*.58],[.394,.494,s*.534],
        [.885,.626,s*.481],[1.333,.551,s*.348],[1.542,.469,s*.104]]
      cable(0x0ccfc9,edge,.047,COAT,23)
      cable(amber,edge.map(([x,y,z])=>[x,y-.047,z*1.041]),.018,COAT,23)
      const vent=[[.129,.257,s*.302],[.333,.638,s*.286],[.961,.632,s*.455],[.772,.367,s*.476]]
      quad(black,...vent,D)
      for(let j=0;j<6;j++){
        const x=.247+.079*j,z=.315+.021*j
        rod(steel,[x,.37,s*z],[x+.167,.573,s*(z+.028)],.018,.01)
      }
      cable(rubber,[[.761,.832,s*.222],[1.124,.757,s*.284],[1.352,.645,s*.143]],.049,D,16)
      cable(ice,[[.794,.86,s*.244],[1.133,.791,s*.301],[1.352,.674,s*.163]],.022,L,16)
      rod(black,[.493,.811,s*.186],[.577,.951,s*.398],.029,.023,D)
      ball(0x0ac7bf,.574,.987,s*.409,.064,.074,.116)
      ball(0x74a3ae,.53,.99,s*.411,.03,.056,.094,G)
      for(let j=0;j<3;j++){
        const x=.467+.135*j,{z,y}=at(x)
        block(chalk,x,y*.643,s*z,.059,.142,.016,COAT,-.694,s*.098)
      }
    }
    patch(0x174256,19,3,(u,v)=>{
      const a=u*2-1
      return [.867-.2*v-.26*a*a,.899+v*(.291-.224*a*a)-.116*a*a,a*.308]
    },G)
    helm('jet',.31)
    slab(iron,-1.347,.258,0,.415,.095,.935,.123,D)
    for(let i=0;i<6;i++)block(rubber,-1.479+.057*i,.314,0,.028,.019,.748,D)
    const nozzle=part(group,'Steerable water jet',-1.332,.042,0)
    use(nozzle)
    for(const [x,a,b,c] of [[-.105,.194,.171,black],[-.183,.17,.168,steel],[-.253,.154,.131,iron]]){
      rod(c,[x+.11,0,0],[x,0,0],a,b,M,18)
    }
    rod(black,[-.253,0,0],[-.257,0,0],.113,.113,D,18)
    hoop(cyan,-.26,0,0,.137,.012,'x',L)
    use()
    const reverse=part(nozzle,'Reverse gate',-.163,.071,0)
    use(reverse)
    for(const s of sides)rod(steel,[.073,-.042,s*.131],[-.194,.121,s*.146],.02)
    slab(black,-.166,.126,0,.157,.061,.354,.04,D)
    use()
    move(({steer,action,boost,brake,gear,rpm,t})=>{
      nozzle.rotation.y=-steer*.54
      nozzle.rotation.z=.07+.56*action+.11*boost+.012*sin(t*37)*rpm
      reverse.rotation.z=1.163*max(brake,gear<0?1:0)
    })
  }
  function sail(){
    const at=hull([[-4.28,.813,.731],[-3.619,.771,.983],[-2.18,.704,1.201],[-.827,.68,1.284],
      [1.088,.691,1.192],[2.43,.763,.938],[3.683,.863,.396],[4.3,.93,.01]],keel(chalk,navy),teak,
      {planks:.12,trim:teak,stem:.529})
    block(navy,0,-.847,0,1.83,1.05,.146)
    ball(iron,0,-1.301,0,1.141,.167,.217,M)
    helm('classic',.711)
    house(.638,.676,0,2.979,.465,1.69,ivory,{bay:.629,light:false})
    slab(teak,.42,1.184,0,.887,.039,.739)
    slab(0x195066,.42,1.221,0,.781,.034,.629,.09,G)
    for(const s of sides){
      slab(ivory,-2.473,.847,.743*s,2.146,.241,.32)
      slab(oak,-2.47,.983,.742*s,2.161,.041,.333)
      for(const x of [-3.101,-1.517]){
        const z=.915*s
        pole(iron,x,.776,z,.137,.096,.077)
        disk(chrome,x,.911,z,.111,.032,M)
        for(let i=0;i<4;i++)hoop(ivory,x,.818+.02*i,z,.092,.011,'y',D,16)
      }
    }
    rim(at,-4.24,4.235,14,.429)
    rail([[-4.241,.823,-.702],[-4.241,.823,.702]],.437)
    lifeRing(-4.284,1.086,.061,.88)
    fittings(at,[-3.93,-.68,2.964],1)
    // Double spreaders, shrouds and running rigging.
    const mast=.44,top=9.59
    pole(oak,mast,.89,0,top-.89,.091,.042,M,14)
    pole(gold,mast,9.49,0,.151,.063,.05)
    for(const s of sides){
      for(const [h,q] of [[4.292,.794],[6.91,.526]])
        rod(steel,[mast,h,0],[mast-.079,h+.063,s*q],.035,.021)
      cable(steel,[[-.549,.683,s*1.23],[.361,4.355,s*.794],[.361,6.973,s*.526],[mast,9.361,0]],.012)
      cable(ivory,[[-1.13,.714,s*1.011],[.361,4.355,s*.794],[mast,6.87,0]],.009,D)
      rod(iron,[mast,9.4,0],[-4.105,.819,s*.662],.012)
    }
    rod(steel,[mast,9.258,0],[4.23,.928,0],.015)
    flag(mast,9.586,0,.867)
    // Reef lines follow the camber rather than crossing the sail as chords.
    for(const sign of sides){
      const aft=sign<0,c=part(group,aft?'Mainsail':'Genoa',mast,0,0)
      use(c)
      const point=(u,v)=>{
        const chord=1-.978*v
        const luff=aft?-.069:3.682*(1-v)+.042
        const foot=aft?2.733:4.103
        const x=luff-foot*chord*u
        const y=lerp(aft?3.79:1.163,aft?9.212:9.099,v)+u*chord*(aft?.05:.407)
        const z=chord*(sin(u*PI)*(.525+.034*sin(v*37))+.068*sin(PI*v)*u+.011*sin(13*PI*u+v*20))
        return [x,y,z]
      }
      const cols=aft?[0x175687,0x1d86a0,chalk,0xec4e2c,ivory,ivory,ivory,ivory,ivory,ivory]:
        [0xfff3d5,0xfff3d5,0x1398a2,0xfff3d5,0xfff3d5,0xfff3d5,0xfff3d5,0xfff3d5,0xfff3d5,0xf26a39]
      for(let i=0;i<10;i++){
        patch((u,v)=>tint(cols[i],.878+.106*sin(u*PI)-.042*cos(6.28*v)),23,5,
          (u,v)=>point(u,(i+v)/10),D)
        cable(i===2?oak:0xd2bc91,Array.from({length:17},(_,j)=>point(j/16,i/10)),.008,D)
      }
      for(const u of [0,1])cable(chalk,Array.from({length:16},(_,j)=>point(u,j/15)),.016,D)
      if(aft){
        rod(oak,[-.011,3.767,0],[-2.879,3.809,0],.061,.044)
        rod(iron,[-.93,3.789,0],[-.087,2.076,0],.029,.024)
      }
      use()
      move(({t,action,steer})=>{
        c.rotation.y=(aft?.206:.044)+.041*steer+(aft?-.486:-.111)*action+.024*sin(t*1.57+sign)
        c.scale.z=1+.079*sin(t*2.026+sign)-.268*sin(PI*action)
      })
    }
    // Backstay blocks and a sprung mainsheet follow the boom's tack.
    for(const s of sides){
      const sheet=part(group,'Mainsheet',-1.379,1.242,s*.644)
      use(sheet)
      pole(iron,0,0,0,1,.009)
      use()
      const pin=new T.Vector3(),lift=new T.Vector3(0,1,0)
      move(()=>{
        const spar=group.getObjectByName('Mainsail')
        if(!spar)return
        pin.set(-2.836,3.805,0).applyQuaternion(spar.quaternion).add(spar.position).sub(sheet.position)
        sheet.scale.y=pin.length()
        sheet.quaternion.setFromUnitVectors(lift,pin.normalize())
      })
      pole(iron,-1.379,.735,s*.644,.512,.029)
      ball(gold,-1.379,1.249,s*.644,.068,.056,.069,M)
    }
    pole(steel,-4.12,.804,.571,1.1,.023)
    flag(-4.12,1.874,.571,.652)
  }
  function funnel(x,y,z,f,colour=red){
    const g=part(group,'Ventilated funnel',x,y,z)
    g.userData.fixed=true
    g.scale.set(f*1.24,f,f)
    g.rotation.z=.143
    use(g)
    for(const [low,high,r,c] of [[0,.12,.459,steel],[.12,.933,.418,colour],[.933,.989,.425,ivory],
      [.989,1.269,.434,black],[1.269,1.311,.455,iron]]){
      pole(c,0,low,0,high-low,r,r,COAT,26)
    }
    disk(black,0,1.311,0,.394,.009,D)
    for(const s of sides){
      ball(ivory,0,.596,s*.418,.198,.209,.014)
      ball(blue,0,.596,s*.43,.161,.161,.012)
      rod(chrome,[-.107,.514,s*.445],[.103,.681,s*.445],.027)
    }
    for(let j=0;j<8;j++)block(steel,-.468,.147+j*.139,0,.058,.016,.201,M)
    for(const s of sides)pole(steel,-.496,.112,.091*s,1.154,.012)
    use()
    return [x-.188*f,y+1.31*f,z]
  }
  function whistle(stacks){
    // Soft radial billows generated locally, always facing the camera.
    const n=64,pixels=new Uint8Array(n*n*4)
    for(let i=0;i<n*n;i++){
      const x=(i%n-31.5)/32,y=(Math.floor(i/n)-31.5)/32
      const a=sat(1-x*x-y*y)
      pixels.set([255,255,255,255*a*a*(.9+.05*sin(i)+.046*cos(x*19))],i*4)
    }
    const map=new T.DataTexture(pixels,n,n);map.needsUpdate=true;map.magFilter=T.LinearFilter
    const jets=stacks.flatMap(([x,y,z])=>Array.from({length:6},(_,i)=>{
      const puff=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
      group.add(puff);puff.visible=false
      return age=>{
        const u=sat((age-i*.142)/2.139)
        puff.visible=u>0&&u<1
        puff.position.set(x-3.91*u*u,y+3.4*u-.226*sin(7*u),z+.309*sin(i+u*2.97)*u)
        puff.scale.setScalar(.57+2.48*u)
        puff.material.opacity=.854*ramp(0,.153,u)*ramp(1,.491,u)
      }
    }))
    cycle(2.9,age=>jets.forEach(run=>run(age)))
  }
  function liner(){
    const at=hull([[-10.996,1.236,.827],[-10.412,1.251,1.58],[-9.03,1.297,1.928],[-6.931,1.31,2.011],
      [1.293,1.31,2.076],[5.37,1.339,1.981],[7.413,1.397,1.774],[9.789,1.608,.844],[11,1.898,.015]],
      keel(navy),0xcf9863,{stem:.893,stern:.183})
    rim(at,-10.597,10.89,30,.224)
    fittings(at,[-9.509,-8.435,8.011,9.196],1.113)
    for(const s of sides){
      for(let i=0;i<40;i++){
        const x=-9.093+i*.449,{y,z}=at(x)
        const port=(d,h)=>[x,h,s*(z+d)]
        const h=y*.643
        rod(gold,port(-.054,h),port(.046,h),.095,.095,M,10)
        rod(black,port(.046,h),port(.052,h),.071,.071,W,10)
      }
      for(let j=0;j<2;j++)for(let i=0;i<32;i++){
        const x=-8.12+i*.46,y=1.706+.66*j,z=s*1.768
        block(black,x,y,z,.359,.237,.054)
        block(0x367892,x,y+.015,z+s*.027,.312,.181,.012,W)
      }
      for(const h of [1.37,2.011,2.718,3.263]){
        const end=h>3?5.03:6.32
        rail(Array.from({length:24},(_,i)=>[lerp(h>3?-6.59:-8.693,end,i/23),h,s*(h>3?1.442:1.981)]),.198,.011)
      }
      for(let i=0;i<6;i++){
        const x=-6.98+1.869*i,z=1.978*s,y=2.426
        slab(red,x,y,z,1.447,.239,.391,.182)
        slab(ivory,x,y+.125,z,1.326,.112,.344,.141)
        block(blue,x,y+.119,z+s*.176,.814,.082,.016,G)
        for(const a of [-1,1]){
          const q=x+.683*a
          cable(steel,[[q,2.83,s*1.652],[q,2.838,s*2.139],[q,2.551,s*2.081]],.027)
        }
      }
    }
    for(const y of [1.638,2.288]){
      slab(chalk,-1.083,y,0,15.149,.678,3.523,.43)
      slab(chalk,-1.061,y+.334,0,15.739,.077,4.052,.441,COAT,0xb8824f)
    }
    house(-.755,2.674,0,12.728,.509,2.685)
    house(4.602,3.217,0,2.841,.796,3.176,chalk,{slope:-.082,bay:.378})
    slab(chalk,4.583,4.039,0,3.245,.092,3.782,.256,COAT,oak)
    for(const s of sides)rail([[3.248,4.069,1.727*s],[4.367,4.069,1.727*s],[5.809,4.069,1.727*s],
      [6.151,4.069,s*1.269],[6.151,4.069,0]],.316)
    helm('modern',4.086)
    const funnels=[-3.55,-.889].map(x=>funnel(x,3.201,0,1.456))
    whistle(funnels)
    pole(steel,2.346,3.124,0,2.725,.089,.048)
    radar(2.346,5.825,0,1.151)
    for(const h of [4.581,5.211])
      rod(steel,[2.371,h,-.918],[2.371,h,.918],.038)
    for(const s of sides)rod(iron,[2.346,5.637,0],[.847,3.187,1.234*s],.013)
    pole(steel,-6.69,3.164,0,2.384,.059,.029)
    rod(iron,[-6.69,5.527,0],[2.346,5.686,0],.013)
    for(let i=0;i<26;i++)ball(ivory,-6.519+i*.342,5.536+i*.006,0,.033,.039,.033,L)
    flag(-6.69,5.532,0,.97)
    // Davit winches, a pair of steam whistles and shelter canopies.
    for(const s of sides){
      rod(gold,[5.31,4.268,s*1.327],[5.844,4.372,s*1.327],.041,.121,M,14)
      pole(chrome,5.373,4.053,s*1.327,.246,.034)
      for(let j=0;j<5;j++){
        const x=-5.922+j*1.767
        pole(steel,x,3.157,s*.864,.563,.026)
        for(let i=0;i<8;i++){
          patch(i%2?red:ivory,2,1,(u,v)=>{
            const a=tau*(i+u)/8,r=.01+.363*v
            return [x+r*cos(a),3.868-.159*v,s*.864+r*sin(a)]
          },D)
        }
      }
    }
    // Stern sun terrace and recessed swimming pool.
    slab(chalk,-7.811,2.711,0,1.536,.128,2.511,.32)
    slab(ocean,-7.811,2.781,0,1.394,.024,2.335,.31,G)
    for(let j=0;j<6;j++)block(0x7fdbdd,-7.811,2.799,-.854+.343*j,1.248,.014,.017,G)
    for(const x of [7.147,8.028,8.88])for(const s of sides){
      disk(steel,x,at(x).y, .53*s,.204,.141,M)
      disk(iron,x,at(x).y+.141,.53*s,.139,.193,M)
    }
  }
  function mast(x,y,z,f=1){
    const g=part(group,'Sensor mast',x,y,z)
    g.userData.fixed=true
    g.scale.setScalar(f)
    use(g)
    pole(slate,0,0,0,1.544,.327,.129,COAT,8)
    slab(grey,0,.769,0,.683,.102,1.586,.105)
    slab(steel,0,1.496,0,.488,.091,1.269,.064)
    for(const s of sides){
      rod(iron,[0,.254,0],[0,.741,s*.653],.026)
      pole(steel,0,.772,s*.645,.27,.084,.059)
      ball(chalk,0,1.079,s*.645,.129,.141,.129)
      pole(iron,0,1.543,s*.583,.53,.021,.009)
      rod(grey,[0,1.536,s*.442],[-.123,1.814,s*.51],.049,.026)
      ball(s>0?lime:red,0,2.073,s*.583,.035,.038,.035,L)
    }
    pole(iron,.071,1.441,0,.864,.062,.021)
    pole(steel,.071,2.289,0,.588,.02,.008)
    ball(red,.071,2.891,0,.046,.057,.046,L)
    use()
    radar(x,y+1.811*f,z,.778*f)
  }
  function helicopter(){
    const heli=part(group,'Search and rescue',-6.289,1.019,0)
    use(heli)
    fairing(chalk,[[-.827,.42,.426,.004],[-.643,.276,.657,.178],[-.388,.182,.731,.263],
      [.324,.171,.789,.296],[.651,.236,.632,.271],[.932,.341,.42,.063],[.944,.379,.381,.001]])
    ball(0x194453,.459,.509,0,.469,.305,.301,G,-.189)
    ball(red,-.097,.778,0,.421,.161,.203)
    rod(chalk,[-.469,.504,0],[-1.682,.736,0],.152,.044,COAT)
    rod(red,[-1.676,.688,0],[-1.777,1.121,0],.103,.044,COAT)
    block(red,-1.332,.709,0,.133,.049,.628)
    for(const s of sides){
      block(red,-.22,.423,s*.259,.334,.391,.029)
      block(0x164254,-.196,.53,s*.284,.241,.161,.027,G)
      cable(iron,[[.286,.745,.191*s],[.387,.564,.303*s],[.414,.36,.285*s]],.016)
      for(const x of [-.29,.298])rod(steel,[x,.312,.185*s],[x,.044,.288*s],.021)
      cable(iron,[[-.689,.033,.288*s],[.482,.033,.288*s],[.694,.106,.288*s]],.027)
      ball(s>0?red:lime,-1.417,.759,.27*s,.039,.036,.038,L)
    }
    pole(steel,-.052,.828,0,.251,.031)
    const rotor=part(heli,'Rotor',-.052,1.065,0)
    use(rotor)
    for(let j=0;j<4;j++){
      const a=PI*j/2
      block(iron,.784*cos(a),0,.784*sin(a),1.522,.019,.091,D,0,-a)
      block(amber,1.51*cos(a),.003,1.51*sin(a),.091,.019,.092,D,0,-a)
    }
    const tail=part(heli,'Tail rotor',-1.75,.926,.115)
    use(tail)
    for(const a of [0,PI/2])block(black,0,0,0,.556,.051,.021,D,a)
    use()
    move(({t})=>{rotor.rotation.y=t*29;tail.rotation.z=t*47})
    cycle(7.3,a=>{
      const u=a/7.3,s=sin(PI*u),out=ramp(0,.57,s)
      heli.position.set(-6.289+.612*sin(tau*u)*out,1.019+2.973*out+.71*s,4.73*s*s)
      heli.rotation.y=-1.097*sin(tau*u)*out
      heli.rotation.x=.073*sin(tau*u)*out
    })
  }
  function destroyer(){
    const at=hull([[-9.24,.966,1.083],[-7.531,.976,1.363],[-5.765,.981,1.478],[-.833,1.075,1.526],
      [3.991,1.104,1.423],[6.803,1.287,1.024],[9.25,1.619,.016]],
      [[0,1,grey],[.26,1.015,grey],[.687,.964,slate],[.749,.947,grey],
      [.931,.908,black],[1.021,.894,clay],[1.492,.648,clay],[1.682,.018]],deckGrey,
      {trim:grey,stem:.681})
    rim(at,-9.183,9.141,26,.199)
    fittings(at,[-7.715,-4.55,4.165,7.171],.872)
    slab(deckGrey,-6.392,.986,0,4.798,.047,2.439,.367)
    hoop(chalk,-6.41,1.021,0,1.038,.021,'y',D,38)
    block(chalk,-6.41,1.022,0,.112,.011,1.085,D)
    for(const s of sides)block(chalk,-6.41,1.022,.529*s,1.031,.011,.112,D)
    helicopter()
    // Hangar and aft exhaust housing, vent banks and service bays.
    slab(grey,-2.81,1.455,0,2.412,1.001,2.312,.17,COAT,slate)
    block(iron,-4.025,1.437,0,.034,.773,1.577,M)
    for(let i=0;i<9;i++)block(steel,-4.047,1.097+.086*i,0,.018,.046,1.487)
    slab(grey,-1.511,1.719,0,1.566,1.487,1.601,.36)
    for(const s of sides){
      slab(slate,-1.513,2.581,.348*s,.939,.368,.51,.147,COAT,iron)
      slab(iron,-1.51,2.788,.348*s,.902,.113,.487,.109,COAT,black)
      for(let i=0;i<7;i++)block(iron,-1.879+.114*i,2.185,s*.806,.058,.331,.018,D,-.21)
      block(iron,-2.964,1.491,s*1.162,1.237,.52,.025)
      slab(rubber,-2.902,1.429,s*1.184,1.146,.211,.293,.121,D)
      block(amber,-2.771,1.581,s*1.217,.652,.126,.176)
      for(const x of [-3.505,-2.397])rod(steel,[x,1.933,s*1.108],[x,1.671,s*1.319],.044)
      lifeRing(-1.864,1.499,s*1.17,.849)
      for(let j=0;j<3;j++)rod(chrome,[.283+j*.217,1.477,.817*s],[.283+j*.217,1.477,1.315*s],.093,.093)
    }
    slab(grey,1.758,1.577,0,3.507,1.017,2.279,.496)
    house(1.639,2.046,0,2.767,.599,2.303,grey,{slope:-.084,bay:.356,roof:slate})
    slab(grey,1.644,2.681,0,3.061,.089,2.651,.348,COAT,slate)
    for(const s of sides)rail([[.451,2.728,1.229*s],[1.313,2.728,1.229*s],[2.815,2.728,1.229*s],
      [3.112,2.728,s*.979],[3.112,2.728,0]],.259)
    helm('modern',2.724)
    mast(.452,2.701,0,1.073)
    flag(.524,5.563,0,.741)
    const dish=part(group,'Satellite tracking radome',-3.363,2.159,-.297)
    pole(steel,-3.363,1.949,-.297,.221,.091)
    use(dish)
    patch(fog,24,8,(u,v)=>[.117*v*v,.279*cos(tau*u)*v,.269*sin(tau*u)*v],M)
    for(const s of sides)rod(steel,[.083,.224*s,0],[.329,0,0],.015)
    ball(iron,.329,0,0,.043,.039,.041,M)
    use()
    move(({t,steer})=>{dish.rotation.y=.732*sin(.976*t)+.643*steer;dish.rotation.z=.374+.221*cos(.448*t)})
    // Weather dome, foredeck capstans and chain lockers.
    disk(slate,4.947,1.083,0,.81,.219,COAT)
    pole(grey,4.947,1.269,0,.354,.659,.489,COAT,14)
    ball(fog,4.947,1.61,0,.494,.401,.494)
    for(const s of sides){
      disk(slate,6.614,1.244,s*.363,.175,.157,M)
      disk(iron,6.614,1.384,s*.363,.197,.064,M)
      cable(iron,[[6.613,1.413,s*.415],[7.478,1.431,s*.563],[7.927,1.429,s*.517]],.042)
    }
  }
  function jet(x,y,z,yaw,f,launch=false){
    const g=part(group,launch?'Catapult aircraft':'Folded deck aircraft',x,y,z)
    g.userData.fixed=!launch
    g.rotation.y=yaw;g.scale.setScalar(f)
    use(g)
    fairing(fog,[[-1.331,.173,.184,.006],[-1.217,.128,.378,.238],[-.74,.114,.44,.303],
      [.19,.101,.451,.217],[.861,.156,.423,.156],[1.54,.284,.288,.004]])
    ball(0x254355,.64,.424,0,.381,.148,.132,G,-.058)
    for(const s of sides){
      const wing=[[-.944,.181],[.518,.146],[-.36,1.106],[-.778,1.133],[-.659,.422]]
      prism(grey,wing.map(([u,v])=>[u,v*s]),.239,.057,D,fog)
      block(blue,-.557,.283,s*1.089,.412,.054,.093)
      prism(grey,[[-1.347,s*.143],[-.731,s*.143],[-1.135,s*.631],[-1.357,s*.621]],.291,.043)
      quad(slate,[-1.232,.284,s*.149],[-.623,.327,s*.138],[-1.023,.821,s*.283],[-1.244,.819,s*.289])
      block(blue,-1.14,.819,s*.285,.248,.067,.018)
      rod(iron,[-1.101,.261,s*.123],[-1.394,.268,s*.123],.122,.091,M,12)
      rod(black,[-1.394,.268,s*.123],[-1.399,.268,s*.123],.071,.071,D,12)
      block(black,.086,.231,s*.244,.561,.119,.099,G)
      rod(black,[-.474,.089,.286*s],[-.474,.089,.333*s],.092,.092,D,10)
      rod(iron,[-.457,.221,.293*s],[-.457,.097,.293*s],.029)
    }
    rod(black,[.781,.071,-.033],[.781,.071,.033],.076,.076,D,10)
    rod(steel,[.781,.221,0],[.781,.086,0],.027)
    use()
    if(!launch)return
    const fire=part(g,'Engine flare',-1.35,.262,0)
    use(fire)
    for(const s of sides)rod(amber,[0,0,s*.123],[-.958,0,s*.123],.086,.005,L,12)
    use()
    cycle(5.74,a=>{
      const u=ramp(0,4.43,a),rise=max(0,a-1.916)
      const dx=4.112*a*a
      const reset=a>=4.87
      g.visible=a<4.42||a>=5.07
      g.position.set(reset?x:x+dx,reset?y-1.221*ramp(5.74,5.07,a):y+rise*rise*2.761,reset?z:z-2.211*rise*rise)
      g.rotation.z=reset?0:.258*ramp(1.612,2.647,a)
      g.rotation.x=reset?0:.433*ramp(2.489,3.821,a)
      g.rotation.y=reset?yaw:yaw+.326*ramp(2.031,4.1,a)
      fire.visible=a>.062&&a<4.45
      fire.scale.x=.494+.633*u+.109*sin(55*a)
    })
  }
  function carrier(){
    const at=hull([[-14.11,1.726,1.698],[-12.498,1.733,2.368],[-8.64,1.742,2.621],[-2.252,1.737,2.713],
      [6.053,1.741,2.734],[10.812,1.735,2.231],[13.002,1.713,1.23],[14.161,1.742,.109]],
      [[0,1,slate],[.143,1.004,grey],[.268,.91,grey],[.329,.88,grey],[.784,.789,black],[.968,.762,clay],
       [1.277,.704,clay],[1.529,.491,iron],[1.702,.008]],slate,{trim:grey,stem:.783})
    const shape=[[-14.2,-2.06],[-12.263,-3.293],[-6.841,-3.867],[3.194,-3.84],[6.024,-3.039],
      [12.647,-2.294],[14.201,-1.841],[14.201,1.611],[10.003,2.658],[7.221,3.015],
      [4.592,3.582],[-4.401,3.703],[-7.149,3.174],[-12.782,2.811],[-14.2,2.279]]
    prism(slate,shape,1.719,.223,COAT,deckGrey)
    for(let j=0;j<shape.length;j++){
      const [x,z]=shape[j],[u,v]=shape[(j+1)%shape.length]
      rod(chrome,[x,1.944,z],[u,1.944,v],.031)
      const m=max(1,Math.floor(Math.hypot(x-u,z-v)/.727))
      for(let i=0;i<m;i++)ball(j%3?ice:amber,lerp(x,u,i/m),1.981,lerp(z,v,i/m),.033,.031,.033,L)
    }
    for(const s of sides){
      for(let i=0;i<13;i++){
        const x=-10.692+1.542*i,{z}=at(x)
        block(iron,x,1.285,z*s*.91,1.278,.407,.076)
        for(const a of [-1,1])block(grey,x+.437*a,1.245,z*s*.926,.096,.589,.418,COAT,0,0,s*.426)
        for(let j=0;j<3;j++)block(steel,x,1.21+.083*j,z*s*.934,.682,.043,.148,M)
      }
      for(const x of [-10.479,-6.788,-2.467,2.411,7.844]){
        const {z}=at(x)
        slab(grey,x,1.313,z*s,1.98,.163,1.032,.224)
        for(let j=0;j<5;j++)rod(chrome,[x-.666+j*.322,1.461,z*s],[x-.666+j*.322,1.461,(z+.367)*s],.122,.122)
      }
    }
    // Catapult track and angled recovery strip with arresting wires.
    function stripe(c,a,b,width,h=.011){
      const dx=b[0]-a[0],dz=b[1]-a[1]
      block(c,(a[0]+b[0])/2,1.944+h/2,(a[1]+b[1])/2,Math.hypot(dx,dz),h,width,D,0,-Math.atan2(dz,dx))
    }
    for(const s of sides){
      stripe(chalk,[-13.063,-.398+s*1.348],[13.634,-.398+s*1.348],.061)
      stripe(amber,[-12.534,-.357+s*1.442],[5.197,-1.807+s*1.442],.051,.018)
      stripe(black,[-9.076,-.398+s*.087],[13.941,-.398+s*.087],.043)
      for(let i=0;i<36;i++)ball(ice,-12.696+.731*i,1.97,-.398+s*1.253,.029,.023,.031,L)
      for(let j=0;j<7;j++)stripe(chalk,[-13.213,-.4+s*(.292+j*.142)],[-12.105,-.4+s*(.292+j*.142)],.074)
    }
    for(let j=0;j<29;j++)block(chalk,-11.94+j*.861,1.951,-.398,.436,.014,.061,D)
    for(let j=0;j<4;j++)stripe(steel,[-11.424+j*.578,-2.05],[-11.136+j*.578,1.123],.026,.029)
    for(const x of [-8.348,7.423])block(chalk,x,1.952,-.398,.112,.016,2.099,D)
    for(let i=0;i<4;i++)jet(-11.61+i*2.443,1.96,1.994,.451,.756)
    for(let i=0;i<3;i++)jet(-6.424+i*2.651,1.96,-2.759,-.188,.779)
    jet(5.806,1.959,1.904,.354,.787)
    jet(8.48,1.959,1.704,.264,.726)
    jet(-5.751,1.967,-.398,0,1,true)
    const rabbit=part(group,'Sequenced approach lamps',-12.713,1.995,-.396)
    use(rabbit)
    for(const s of sides)for(let j=0;j<3;j++)ball(amber,j*.119,0,s*1.201,.064,.038,.043,L)
    use()
    move(({t,action})=>{rabbit.position.x=-12.713+24.88*((t*.56+action*.43)%1)})
    // Island offset to starboard; the helm is on the open bridge wing.
    slab(grey,-.499,2.326,2.483,4.632,.767,1.735,.205)
    house(-.376,2.621,2.476,4.314,.402,1.666,grey,{slope:-.084,bay:.318})
    house(-.224,3.032,2.481,4.317,.505,1.839,grey,{slope:-.071,bay:.318})
    slab(grey,-.253,3.592,2.479,4.672,.115,2.031,.214,COAT,slate)
    helm('modern',3.647)
    for(const s of sides)rail([[-2.294,3.641,2.481+s*.956],[-1.113,3.641,2.481+s*.956],
      [.001,3.641,2.481+s*.956],[1.751,3.641,2.481+s*.956],[2.022,3.641,2.481+s*.678],[2.022,3.641,2.481]],.266)
    mast(-.786,3.618,2.479,.938)
    slab(slate,-1.973,4.166,2.469,.692,1.204,1.029,.146)
    slab(iron,-1.973,4.849,2.469,.657,.216,.903,.121,M,black)
    for(const s of sides)ball(chalk,-1.746,4.292,2.482+s*.571,.264,.259,.253)
    for(let j=0;j<4;j++)pole(steel,-2.674+.139*j,2.596,3.303,1.468+.24*(j%2),.023,.012)
    flag(-.724,6.159,2.479,.703)
    slab(amber,3.339,2.097,2.559,1.242,.259,.698,.127)
    block(iron,3.272,2.311,2.771,.576,.155,.209)
    for(const x of [2.998,3.748])for(const s of sides)rod(black,[x,2.072,2.481+s*.341],[x,2.072,2.481+s*.466],.137,.137,D,10)
  }
  function sub(){
    const yellow=0xffb51f
    // A low pressure hull with port and starboard ballast pods and a clear
    // forward observation blister. Its arcs meet at the sealed access hatch.
    fairing(yellow,[[-3.477,-.057,-.053,.006],[-3.048,-.426,.403,.422],[-2.101,-.67,.79,.823],
      [-1.184,-.814,.839,.944],[-.426,-.834,.633,.967],[.61,-.823,.561,.939],
      [2.311,-.777,.612,.931],[3.163,-.503,.574,.612],[3.613,-.11,.158,.104],[3.66,.04,.044,.007]],COAT,0,.913)
    for(const s of sides){
      const z=s*.863
      fairing(iron,[[-2.86,-.024,-.01,.003],[-2.318,-.241,.269,.213],[.443,-.291,.272,.197],
        [2.073,-.238,.253,.202],[2.841,.019,.026,.003]],M,z)
      rod(red,[-2.237,.137,z+s*.16],[2.39,.154,z+s*.139],.053,.043,COAT,12)
      for(let j=0;j<8;j++){
        const x=-2.187+.533*j
        cable(steel,[[x,-.149,z+s*.134],[x,.059,z+s*.207],[x,.274,z+s*.104],[x,.356,z-s*.109]],.027,M,9)
      }
      for(const x of [-1.872,-1.237,-.602]){
        const q=(x<-1.6?.774:.869)*s
        rod(black,[x,.428,s*.421],[x,.428,q],.217,.204,D,24)
        rod(chrome,[x,.428,q],[x,.428,q+s*.055],.201,.194,M,24)
        rod(0x096791,[x,.428,q+s*.055],[x,.428,q+s*.072],.143,.141,W,24)
        for(let i=0;i<6;i++)ball(iron,x+cos(tau*i/6)*.17,.429+sin(tau*i/6)*.17,q+s*.062,.018,.018,.012,M)
      }
      rod(steel,[2.516,.183,s*.711],[3.193,.266,s*.622],.132,.188,M,20)
      rod(black,[3.19,.266,s*.622],[3.224,.27,s*.617],.192,.18,D,20)
      rod(ice,[3.224,.27,s*.617],[3.281,.277,s*.613],.133,.116,L,20)
      cable(black,[[-2.273,.364,s*.683],[-2.021,.755,s*.556],[-.401,.819,s*.562],[-.241,.437,s*.786]],.026,M,16)
    }
    const canopy=(u,v)=>{
      const a=u*tau,d=v*PI*.497,r=cos(d)
      return [1.266+1.647*cos(a)*r,.592+1.793*sin(d),.946*sin(a)*r]
    }
    patch(0x81c6d4,54,24,canopy,S)
    group.userData.crew={top:2.385,sill:.7,beam:.946}
    for(const u of [.116,.384,.616,.884]){
      cable(iron,Array.from({length:25},(_,i)=>canopy(u,i/24)),.036,M)
    }
    disk(yellow,1.266,2.352,0,.267,.084)
    hoop(iron,1.266,2.447,0,.173,.026,'y')
    for(let j=0;j<8;j++)ball(steel,1.266+cos(j*tau/8)*.209,2.44,sin(j*tau/8)*.209,.024,.026,.024,M)
    for(const [v,color,r] of [[0,black,.086],[.032,steel,.041],[.051,yellow,.03]])
      cable(color,Array.from({length:61},(_,i)=>canopy(i/60,v)),r)
    for(const s of sides)cable(steel,Array.from({length:21},(_,i)=>canopy(.5+s*.157,i/20)),.019)
    for(let i=0;i<32;i++)ball(steel,...canopy(i/32,.019),.049,.045,.049,M)
    slab(black,1.197,.579,0,2.69,.063,1.368,.399)
    helm('modern',.604)
    slab(yellow,-1.193,1.012,0,1.183,.82,.873,.246)
    slab(black,-1.194,1.415,0,1.144,.092,.904,.281,D)
    disk(steel,-1.239,1.445,0,.316,.211,M)
    pole(iron,-1.239,1.469,0,.367,.147)
    const eye=part(group,'Periscope',-1.239,1.701,0)
    use(eye)
    pole(steel,0,-.817,0,1.679,.086,.078,M,16)
    pole(yellow,0,.602,0,.249,.089)
    rod(black,[-.044,.816,0],[.317,.816,0],.106,.131,D,16)
    rod(ice,[.316,.816,0],[.337,.816,0],.098,.094,L,16)
    use()
    move(({t,steer,action})=>{
      eye.position.y=1.184+.986*action
      eye.rotation.y=.514*sin(t*1.044)+steer*.481+action*2.49
    })
    pole(iron,-1.608,1.406,.19,1.23,.027,.013)
    ball(red,-1.608,2.65,.19,.051,.052,.051,L)
    pole(steel,-1.681,1.293,-.142,.762,.046)
    ball(ice,-1.681,2.056,-.142,.073,.071,.07,L)
    block(yellow,-2.958,.459,0,.487,.864,.089,COAT,.292)
    block(black,-3.097,.883,0,.47,.091,.093,COAT,.081)
    block(yellow,-2.82,-.044,0,.553,.063,1.853,COAT)
    rod(iron,[-3.318,0,0],[-3.697,0,0],.148,.093,M)
    hoop(yellow,-3.526,0,0,.521,.049,'x',COAT,32)
    const prop=part(group,'Bronze screw',-3.551,0,0)
    use(prop)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      block(gold,0,.278*cos(a),.278*sin(a),.078,.413,.142,M,.046,.061,a)
    }
    use()
    const sonar=part(group,'Sonar dome',-1.671,1.908,-.124)
    use(sonar)
    slab(amber,0,0,0,.182,.107,.723,.032)
    block(black,.086,0,0,.039,.097,.644,D)
    use()
    move(({travel,t,steer,gear,rpm,brake})=>{
      prop.rotation.x=travel*4.16+sin(t*19)*rpm
      prop.rotation.y=steer*.112
      sonar.rotation.y=t*1.171+.216*steer
      sonar.rotation.z=.091*brake
    })
  }
  function catamaran(){
    for(const s of sides){
      const pontoon=part(group,'Wave-piercing bow',0,0,s*1.923)
      pontoon.userData.fixed=true
      use(pontoon)
      const at=hull([[-5.35,.678,.421],[-4.214,.831,.662],[-1.269,.876,.686],[1.12,.907,.629],
        [3.478,.983,.536],[4.481,1.054,.317],[5.35,1.158,.006]],
        [[0,1,chalk],[.131,1.019,fog],[.172,1.018,chalk],[.295,1.007,navy],[.48,.998,navy],
          [.517,.987,ocean],[.554,.984,chalk],[.882,.849,ocean],[1.094,.761,black],[1.49,.02]],chalk,{stem:.184})
      for(let i=0;i<7;i++){
        const x=-2.768+i*.736,{z,y}=at(x)
        block(0x2f6981,x,y*.607,s*z,.433,.115,.038,G)
      }
      rim(at,2.644,5.283,6,.361)
      fittings(at,[-4.829,3.621],.749)
      for(let j=0;j<4;j++)slab(chalk,-5.03+.214*j,.728+.073*j,0,.341,.153,.971,.063,COAT,oak)
      use()
    }
    slab(chalk,-.69,.902,0,7.889,.216,4.982,.478,COAT,0xd1a66f)
    slab(chalk,-.253,1.143,0,6.246,.279,4.316,.551)
    house(-.256,1.256,0,5.973,.997,4.231,chalk,{slope:.508,bay:.726,cut:.562})
    slab(chalk,-.318,2.256,0,6.106,.155,4.436,.633,COAT,oak)
    helm('modern',2.326)
    for(const s of sides){
      for(let j=0;j<3;j++)block(0x1a5e73,1.446+j*.212,2.353,s*1.372,.024,.014,.709)
      rail([[-3.018,2.341,1.556*s],[-2.092,2.341,s*2.032],[.173,2.341,s*2.032],
        [1.997,2.341,s*2.032],[2.623,2.341,s*1.528],[2.623,2.341,0]],.327,.014)
      slab(ivory,-.371,2.477,s*1.367,2.621,.278,.737,.169,D)
      for(let j=0;j<6;j++)slab(chalk,-1.391+j*.417,2.651,s*1.367,.387,.098,.746,.036,D)
      block(chalk,-1.611,2.963,s*1.749,.266,1.476,.155,COAT,.334)
      block(black,-1.564,2.948,s*1.837,.121,1.133,.018,G,.334)
      ball(s>0?lime:red,-1.861,3.493,s*1.819,.074,.059,.046,L)
      for(let j=0;j<4;j++){
        const x=-4.116+.229*j
        block(chalk,x,1.082+.252*j,s*1.252,.355,.114,.818)
        block(oak,x,1.144+.252*j,s*1.252,.316,.021,.772,D)
      }
      const wing=part(group,'Folding swimming terrace',-2.663,1.036,s*2.467)
      use(wing)
      slab(chalk,0,0,s*.609,3.139,.089,1.211,.174,COAT,oak)
      for(let i=0;i<9;i++)block(0xae733a,0,.049,s*(.099+i*.124),2.885,.009,.016,D)
      cable(steel,[[-1.132,0,s*1.116],[-1.132,.183,s*1.116],[1.132,.183,s*1.116],[1.132,0,s*1.116]],.027)
      use()
      move(({action})=>{wing.rotation.x=-s*(1.382-1.377*action)})
    }
    slab(chalk,-1.821,3.65,0,2.188,.147,3.912,.45)
    for(const s of sides)for(let i=0;i<5;i++){
      const x=-2.579+i*.371
      block(0x173d59,x,3.738,s*.831,.338,.044,1.557,G)
      for(let j=0;j<6;j++)block(steel,x,3.764,s*(.237+j*.233),.328,.008,.014,M)
    }
    radar(-1.861,3.719,0,1.059)
    for(let j=0;j<21;j++){
      const a=j/20
      rod(steel,[3.182+1.496*a,1.012+a*.052,-1.769],[3.182+1.496*a,1.012+a*.052,1.769],.011)
      rod(ivory,[3.182,1.017,-1.764+3.528*a],[4.678,1.073,-1.764+3.528*a],.013,.013,D)
    }
    // Articulated aft steering pods turn with the driver's command.
    for(const s of sides){
      const pod=part(group,'Electric pod',-5.12,.368,1.923*s)
      use(pod)
      slab(chalk,-.143,0,0,.403,.573,.432,.083)
      block(blue,-.16,0,s*.218,.293,.091,.016)
      pole(iron,-.178,-.696,0,.548,.074)
      rod(iron,[-.374,-.612,0],[.054,-.612,0],.139,.062)
      use()
      move(({steer,brake})=>{pod.rotation.y=-.438*steer;pod.rotation.z=brake*.229})
    }
    rod(chrome,[4.682,1.068,-2.017],[4.682,1.068,2.017],.047)
    rod(steel,[-4.273,.954,0],[-4.669,2.351,0],.027,.018)
    flag(-4.664,2.318,0,.692)
  }
  function tug(){
    const at=hull([[-4.683,.761,.247],[-4.344,.724,1.016],[-3.441,.713,1.443],[-1.086,.747,1.602],
      [.689,.813,1.639],[2.616,.957,1.491],[4.101,1.138,.912],[4.658,1.241,.073]],
      [[0,1,red],[.136,1.013,rubber,D],[.224,1.032,black,D],[.342,1.028,0x254247],
        [.796,.963,ivory],[.862,.933,red],[1.195,.88,clay],[1.669,.011]],teak,{planks:.174,trim:iron,stem:.377})
    rim(at,-4.175,4.575,19,.25)
    for(const s of sides){
      for(const x of [-3.221,-2.161,-.959,.274,1.415,2.518,3.451]){
        const {z,y}=at(x)
        for(const a of sides)rod(steel,[x+.148*a,y+.059,z*s*.973],[x+.168*a,y-.301,(z+.094)*s],.017)
        hoop(black,x,y-.447,(z+.09)*s,.258,.077,'z',D,20)
        hoop(rubber,x,y-.447,(z+.146)*s,.267,.024,'z',D,20)
      }
      for(let i=0;i<6;i++){
        const x=3.977+i*.109,{y,z}=at(x)
        pole(black,x,y-.709,s*(z+.081),.719,.111,.134,D,9)
      }
      for(let j=0;j<5;j++)block(iron,-1.442+j*.17,1.31,s*1.169,.084,.331,.026,M,-.209)
      lifeRing(.479,1.329,s*1.189,1.104)
      lifeRing(1.713,1.312,s*1.189,1.104)
    }
    slab(0xd85c29,.32,1.192,0,4.072,.843,2.319,.232)
    slab(ivory,.367,1.626,0,4.198,.112,2.576,.237,COAT,teak)
    house(.91,1.644,0,2.378,.771,2.173,ivory,{slope:-.081,bay:.441,roof:ivory})
    slab(red,.896,2.462,0,2.751,.132,2.659,.289,COAT,oak)
    for(const s of sides)rail([[-.278,2.518,1.179*s],[.864,2.518,s*1.194],
      [1.953,2.518,s*1.194],[2.191,2.518,s*.978],[2.191,2.518,0]],.26)
    helm('classic',2.527)
    funnel(-1.043,1.67,0,1.397,amber)
    pole(oak,-.231,2.47,-.942,1.987,.048,.028)
    rod(iron,[-.232,4.194,-1.286],[-.232,4.194,-.517],.028)
    flag(-.237,4.388,-.942,.687)
    ball(ivory,-.23,4.476,-.942,.073,.079,.073,L)
    fittings(at,[-3.966,2.919,3.701])
    for(const s of sides){
      pole(iron,3.034,1.018,s*.521,.21,.184)
      for(let j=0;j<4;j++)hoop(ivory,3.034,1.138+.046*j,s*.521,.184,.029,'y',D)
      disk(steel,3.034,1.306,s*.521,.232,.048,M)
    }
    // Stern winch, articulated derrick and a suspended, level hook.
    disk(iron,-2.316,.713,0,.452,.226,M)
    pole(amber,-2.316,.914,0,.997,.192,.141,COAT)
    rod(steel,[-2.309,1.528,-.342],[-2.309,1.528,.342],.193,.193,M,18)
    for(let j=0;j<8;j++)hoop(iron,-2.31,1.525,-.252+.068*j,.199,.033,'z',M,14)
    const drum=part(group,'Powered capstan',-3.168,1.052,-.817)
    use(drum)
    pole(iron,0,-.267,0,.414,.137,.163)
    disk(steel,0,.117,0,.198,.047,M)
    for(const s of sides)rod(gold,[0,.157,0],[.241*s,.157,0],.029)
    use()
    move(({action,rpm,t})=>{drum.rotation.y=8.2*action+.286*sin(t*5)*rpm})
    const turn=part(group,'Derrick turret',-2.316,1.878,0)
    const arm=part(turn,'Boom')
    use(arm)
    block(amber,-1.065,0,0,2.38,.148,.194)
    for(let j=0;j<5;j++)block(black,-2.186+.109*j,0,0,.05,.157,.201,D,-.35)
    rod(amber,[-.093,0,0],[-.438,.498,0],.063)
    rod(iron,[-.446,.477,0],[-2.174,.074,0],.018)
    rod(black,[-2.191,0,-.159],[-2.191,0,.159],.141)
    const wire=part(arm,'Hoist',-2.19,0,0)
    use(wire)
    pole(steel,0,-1,0,1,.018)
    const hook=part(arm,'Tow hook',-2.19,0,0)
    use(hook)
    block(red,0,0,0,.17,.194,.15)
    cable(iron,[[0,-.034,0],[0,-.239,0],[-.152,-.338,0],[-.219,-.211,0]],.031,M,11)
    use()
    move(({t,action,steer})=>{
      turn.rotation.y=action*.966+.019*steer
      arm.rotation.z=-.153-.618*action
      wire.rotation.z=hook.rotation.z=-arm.rotation.z+.052*sin(t*2.346)+steer*.097
      wire.scale.y=.934+.497*action
      hook.position.x=-2.19+sin(wire.rotation.z)*wire.scale.y
      hook.position.y=-cos(wire.rotation.z)*wire.scale.y
    })
  }
  const original={speedboat,jetski,sail,liner,destroyer,carrier,sub,catamaran,tug}
  if(original[id])original[id]()
  else buildLaunch(id,{group,part,block,ball,rod,pole,cable,patch,quad,prism,disk,hoop,slab,use,
    move,cycle,hull,keel,fairing,helm,rail,rim,fittings,flag,house,radar,lifeRing,
    funnel,mast,whistle,black,rubber,iron,steel,chrome,chalk,ivory,clay,teak,oak,gold,navy,
    ocean,blue,cyan,red,amber,lime,ice,grey,fog,slate,deckGrey,COAT,M,D,G,W,L,S,tint})
  move(bake())
  function update({t=0,dt=0,speed=0,travel=0,steer=0,boost=0,action=0,pulse,night=0,wet=0,climb=0,brake=0,throttle=0,rpm=0,gear=1}={}){
    const state={t,dt,speed,travel,steer,boost,brake,throttle,rpm,gear,action:pulse==null?action:action*ramp(0,.226,pulse),pulse,night,wet,climb}
    for(const f of live)f(state)
  }
  update()
  return {group,seat,size,update}
}
