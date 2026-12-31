import * as T from 'three'
import {bone,sideName,weights,skin as bindSkin,solve,align,limit} from './rig.js'
import {V, group, mesh, PI, tau, sin, cos, mix, clamp, smooth, seedRandom} from './model.js'

// Tileable reticulate scales. The low creases darken the skin, and the same
// relief catches light on the dorsal plates at the front of the tarsus.
function grain(feathers=false) {
  const n=256, pixels=new Uint8Array(n*n*4),rand=seedRandom(feathers?63871:25483)
  const count=24,sites=Array.from({length:count*count},()=>[.14+.72*rand(),.14+.72*rand(),rand()])
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+y*n)*4, u=x/n, v=y/n
    let tint,relief
    if(feathers){
      const a=tau*u,b=tau*v
      const fibres=cos(a*39+4*sin(b+2*a)+.63*cos(a*8-b*6))+.54*cos(a*73+8*sin(5*a)+cos(b*5-a))
      tint=.934+.043*fibres+.016*rand()
      relief=.5+.19*fibres
    }else{
      const X=u*count,Y=v*count
      let first=10,second=10,c=0
      for(let j=Math.floor(Y)-1;j<=Math.floor(Y)+1;j++)for(let k=Math.floor(X)-1;k<=Math.floor(X)+1;k++){
        const p=sites[((j+count)%count)*count+((k+count)%count)]
        const d=(k+p[0]-X)**2+(j+p[1]-Y)**2
        if(d<first){second=first;first=d;c=p[2]}else if(d<second)second=d
      }
      const edge=smooth(.012,.231,Math.sqrt(second)-Math.sqrt(first))
      tint=.689+.209*edge+.094*c+.015*rand()
      relief=.165+.52*edge+.137*c+.089*rand()
    }
    pixels[i]=pixels[i+1]=pixels[i+2]=Math.min(255,tint*255)
    pixels[i+3]=255*clamp(relief)
  }
  function tile(data,format){
    const texture=new T.DataTexture(data,n,n,format)
    texture.generateMipmaps=true
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.minFilter=T.LinearMipMapLinearFilter
    texture.magFilter=T.LinearFilter
    texture.anisotropy=4
    texture.needsUpdate=true
    return texture
  }
  const bump=Uint8Array.from({length:n*n},(_,i)=>pixels[4*i+3])
  return new T.MeshStandardMaterial({
    vertexColors:true,roughness:feathers?.846:.582,map:tile(pixels,T.RGBAFormat),
    bumpMap:tile(bump,T.RedFormat),bumpScale:feathers?.048:.211
  })
}
const skin=grain(),down=grain(true)
const color=hex=>new T.Color(hex)
const pale=color(0xf4ae62), coral=color(0xda6d3a), ochre=color(0xdb8143)
const cinnamon=color(0xa35031), horn=color(0x764a38),warm=color(0xfffbef),cool=color(0xd8ddd9)

function strip(parent,name,material,rows,n,shade) {
  const p=new T.BufferAttribute(new Float32Array((rows+1)*(n+1)*3),3)
  p.setUsage(T.DynamicDrawUsage)
  const g=new T.BufferGeometry(),idx=[],rgb=[],uv=[]
  for(let j=0;j<=rows;j++)for(let k=0;k<=n;k++){
    const a=j*(n+1)+k
    if(k<n&&j<rows)idx.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)
    const v=shade(j,k,uv)
    rgb.push(v.r,v.g,v.b)
  }
  g.setAttribute('position',p)
  const normal=new T.BufferAttribute(new Float32Array(p.array.length),3)
  normal.setUsage(T.DynamicDrawUsage)
  g.setAttribute('normal',normal)
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  const o=mesh(parent,g,material)
  o.name=name
  o.frustumCulled=false
  const xyz=p.array,N=normal.array,row=(n+1)*3
  function finish(){
    p.needsUpdate=true
    // Central differences along the changing silhouette give smooth normals
    // at the UV seam without rebuilding triangle adjacency on every frame.
    for(let j=0;j<=rows;j++){
      const start=j*row
      for(let k=0;k<n;k++){
        const i=start+3*k,l=k===0?start+3*(n-1):i-3,r=i+3
        const t=j===0?i:i-row,b=j===rows?i:i+row
        const dx=xyz[r]-xyz[l],dy=xyz[r+1]-xyz[l+1],dz=xyz[r+2]-xyz[l+2]
        const ex=xyz[b]-xyz[t],ey=xyz[b+1]-xyz[t+1],ez=xyz[b+2]-xyz[t+2]
        const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
        const scale=1/Math.sqrt(x*x+y*y+z*z+1e-20)
        N[i]=x*scale;N[i+1]=y*scale;N[i+2]=z*scale
      }
      const end=start+3*n
      N[end]=N[start];N[end+1]=N[start+1];N[end+2]=N[start+2]
    }
    normal.needsUpdate=true
  }
  return {p,finish,o}
}

// Four digits, with the short inner toe turned medially. The web is lofted
// between the actual adjacent rays and has a concave trailing edge.
function webbedFoot(root,s){
  const base=bone(root,'Sole'+sideName(s),.058,-.057,0)
  const digitsSkin=[],influence=[],toes=[]
  const v=[],idx=[],rgb=[],uv=[],spring=[],curl=[]
  const point=(x,y,z,c,u,w,toe=0,q=0,edge=0)=>{
    const bend=smooth(.139,.735,q)
    digitsSkin.push(0,toe,edge?toe+1:0,0)
    influence.push(1-bend,bend*(1-edge),bend*edge,0)
    v.push(x,y,z*s)
    rgb.push(c.r,c.g,c.b)
    uv.push(u,w)
    // Correct the sole against a level pedal while the heel changes pitch.
    const lock=1-smooth(.007,.061,y)
    spring.push(0,-Math.max(-.067,Math.min(.067,x))*lock,0)
    curl.push(0,smooth(.071,.217,x)*(.006+.002*sin(z*46)),0)
  }
  function grid(n,m,evaluate,reverse=false){
    const offset=v.length/3
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      evaluate(i/n,j/m)
      if(i===n||j===m)continue
      const a=offset+i*(m+1)+j,b=a+m+1
      if((s<0)!==reverse)idx.push(a,b,a+1,a+1,b,b+1)
      else idx.push(a,a+1,b,a+1,b+1,b)
    }
  }
  function ramp(list,t){
    const q=t*(list.length-1),j=Math.min(list.length-2,Math.floor(q)),u=q-j
    return list[j].map((b,i)=>{
      const a=list[Math.max(j-1,0)][i],c=list[j+1][i],d=list[Math.min(j+2,list.length-1)][i]
      return b+.5*u*((c-a)+u*(2*a-5*b+4*c-d+u*(3*b-a-3*c+d)))
    })
  }
  // A flattened plantar pad rolls forward onto the leading rubber block.
  const pad=[[-.108,.034,.041,.002],[-.096,.014,.063,.023],[-.078,.002,.087,.036],
    [-.056,0,.094,.043],[-.029,0,.068,.05],[.006,0,.046,.054],
    [.043,0,.031,.048],[.065,0,.026,.036],[.081,.008,.013,.006]]
  grid(38,26,(u,v)=>{
    const [x,b,t,r]=ramp(pad,u),a=v*tau-PI/2, h=cos(a)
    const y=Math.max(0,b+(t-b)*(h>0 ? .37+.63*h:.37*(1+h)**1.81))
    const z=r*sin(a)+u*.006
    const c=ochre.clone().lerp(cinnamon,.56*(1-smooth(-1,.14,h))).lerp(pale,.272*smooth(-.48,.77,h))
    point(x,y,z,c,u*1.3,v*1.57)
  })
  const digits=[
    // start X, Z, tip X, Z, length of claw, lateral curvature, width
    [-.058,-.014,-.011,-.053,.012,-.006,.0127],
    [-.031,-.021,.139,-.053,.018,-.004,.0176],
    [-.029,.002,.183,.019,.021,.003,.0211],
    [-.046,.022,.133,.108,.017,.009,.0182]
  ]
  const ray=(j,t)=>{
    const [x,z,X,Z,n,k,w]=digits[j]
    const puff=sin(PI*t)
    const offsetX=k*puff*.56
    const lift=j===0 ? .008:0
    const ridge=Math.exp(-((t-.474)**2)*227)+.77*Math.exp(-((t-.81)**2)*264)
    const height=.0128+.022*(1-t)**2+.0038*ridge+lift
    const radius=w*(1.053-.367*t+.096*ridge+.113*(1-t))
    return [mix(x,X,t)-offsetX,height,mix(z,Z,t)+k*puff,radius]
  }
  for(let j=0;j<4;j++){
    const [x,z,X,Z,n]=digits[j],len=Math.hypot(X-x,Z-z),dx=(X-x)/len,dz=(Z-z)/len
    toes.push(bone(base,'Digit.'+(j+1)+sideName(s),x,.021,z*s))
    const count=j===0?5:j===2?13:11
    grid(count*4,14,(u,v)=>{
      const [cx,cy,cz,r]=ray(j,u)
      const a=(v-.25)*tau,h=cos(a),q=sin(a)
      const plate=.5+.5*cos(count*tau*u+.714*q*q)
      const dorsal=smooth(.06,.91,h),band=smooth(.16,.94,plate)*dorsal
      const w=r*(1-.066*band)
      const top=h*(r*.814+.0011)-.00197*band
      const c=coral.clone().lerp(pale,.26+.32*dorsal).lerp(cinnamon,.21*band+.63*smooth(-.15,-.96,h))
      point(cx-dz*q*w,Math.max(.0002,cy+top),cz+dx*q*w,c,u*len*7.7,v*.59,j+1,u)
    })
    // Short, gently arched keratin tips, broader where they leave the toe.
    grid(9,10,(u,v)=>{
      const [cx,cy,cz,r]=ray(j,1)
      const progress=n*(u*1.18-.18),a=v*tau,tip=Math.max(.019,(1-u)**.56)
      const rad=r*.892*tip
      const c=color(0xbb8158).lerp(horn,.25+.71*u)
      point(cx+progress*dx-dz*rad*sin(a),cy+.0022+.0031*sin(PI*u)-.0087*u*u+.67*rad*cos(a),
        cz+progress*dz+dx*rad*sin(a),c,u*.23,v*.34,j+1,1)
    })
  }
  for(let j=0;j<3;j++){
    const membrane=(u,v,top)=>{
      const hollow=sin(v*PI),t=u*(.966-hollow*(j===0?.334:.152))
      const a=ray(j,t),b=ray(j+1,t)
      const x=mix(a[0],b[0],v),z=mix(a[2],b[2],v)
      const rib=Math.abs(sin(v*PI*5+sin(u*2.1)*.251))
      const crease=.00186*(1-rib)*hollow*t
      const sag=hollow*(.0045+.0045*sin(t*PI))
      const y=mix(a[1],b[1],v)-sag+crease+.0037*hollow*t**4
      const c=color(0xe7934d).lerp(color(0xdd7340),.64*hollow+.23*rib)
      c.lerp(pale,.33*smooth(.71,1,u)).multiplyScalar(top?1.029:.756)
      const thickness=(.0046-.0032*u)*Math.sqrt(1-u**18)
      point(x,Math.max(.0027,y+(top?1:-1)*thickness),z,c,x*6.31,z*6.31,j+1,t,v)
    }
    grid(14,17,(u,v)=>membrane(u,v,true))
    grid(14,17,(u,v)=>membrane(u,v,false),true)
  }
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.morphAttributes.position=[new T.Float32BufferAttribute(spring,3),new T.Float32BufferAttribute(curl,3)]
  g.morphTargetsRelative=true
  g.computeVertexNormals()
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(digitsSkin,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(influence,4))
  const foot=new T.SkinnedMesh(g,skin)
  base.add(foot)
  foot.castShadow=foot.receiveShadow=true
  base.updateWorldMatrix(true,true)
  foot.bind(new T.Skeleton([base,...toes]),foot.matrixWorld)
  foot.frustumCulled=false
  foot.name='Plantar pad, toe plates and interdigital membranes'
  return {base,flex(p,angle,fixed,brake){
    foot.morphTargetInfluences[0]=fixed?0:Math.tan(angle)
    foot.morphTargetInfluences[1]=fixed?.134:cos(p-.47)*.64
    for(let j=0;j<4;j++){
      const pressure=fixed?brake:smooth(-.91,.71,cos(p-.29))
      const toe=toes[j]
      toe.rotation.z=(fixed?.001:.008+.013*sin(p+j*.42))-.019*pressure
      toe.rotation.y=s*(j-2)*(.009+.021*pressure)
    }
  }}
}

function shank(root,s){
  const count=88,n=26,shape=[]
  const {p,finish,o}=strip(root,'Tibiotarsus and tarsometatarsus',skin,count,n,(j,k,uv)=>{
    const a=k*tau/n-s*PI/2,b=cos(a),l=sin(a)
    const upper=smooth(0,32,j),joint=Math.exp(-((j-39)**2)/43),toe=smooth(73,88,j)
    const q=clamp((j-44)/44)
    const ridge=Math.cos(PI*2*(j*.246+.15*l*l))
    const scute=smooth(.33,.991,ridge)*smooth(.19,.96,b)*smooth(39,53,j)
    const tendon=Math.exp(-((Math.abs(l)-.45)**2)*71)*smooth(.15,.68,b)
    const sheen=smooth(.38,.98,b)
    const taper=(1-.46*smooth(83,88,j))*(.18+.82*smooth(0,6,j))
    const r=(.0563-.0199*upper+.0121*joint-.0073*sin(PI*q)+.0021*toe)*taper
    const front=r+.00317*tendon-.00219*scute+.0015*sheen
    shape.push([b*front*(1.02-.163*toe),l*r*(.917+.126*joint+.132*toe)])
    uv.push(1.46*k/n,j*.051)
    return ochre.clone().lerp(coral,.37+.42*joint).lerp(pale,.21+.129*sheen)
      .lerp(cinnamon,.273*scute+.236*joint+.207*smooth(.13,-.93,b))
      .multiplyScalar(1+.056*tendon-.167*(1-smooth(0,16,j)))
  })
  const centers=Array.from({length:count+1},()=>V())
  const start=V(),end=V(),d=V()
  return (knee,hock,ankle,palette)=>{
    start.lerpVectors(knee,hock,.8)
    end.lerpVectors(hock,ankle,.233)
    for(let j=0;j<=count;j++){
      const c=centers[j]
      if(j<32)c.lerpVectors(knee,hock,mix(.27,.8,j/32))
      else if(j<46){
        const u=(j-32)/14
        c.copy(start).multiplyScalar((1-u)**2).addScaledVector(hock,2*(1-u)*u).addScaledVector(end,u*u)
      }else{
        c.lerpVectors(end,ankle,(j-46)/42)
        c.y-=.013*smooth(82,88,j)
      }
    }
    for(let j=0;j<=count;j++){
      const c=centers[j]
      d.subVectors(centers[Math.min(count,j+1)],centers[Math.max(0,j-1)])
      const len=1/Math.max(.0001,Math.hypot(d.x,d.y)),ux=-d.y*len,uy=d.x*len
      for(let k=0;k<=n;k++){
        const i=j*(n+1)+k,[r,h]=shape[i]
        p.setXYZ(i,c.x+ux*r,c.y+uy*r,c.z+h)
      }
    }
    finish()
    weights(o.geometry,(_,i)=>{
      const row=Math.floor(i/(n+1))
      if(row<32)return [1,1,0]
      if(row>=46)return [2,3,smooth(78,89,row)*.66]
      const t=(row-32)/3.5,k=Math.floor(t),ids=[1,4,5,6,2]
      return [ids[k],ids[k+1],t-k]
    })
    return bindSkin(o,palette)
  }
}

function thigh(root,s){
  const rows=35,n=48
  const control=Array.from({length:7},()=>V())
  const widths=[.067,.129,.139,.122,.096,.072,.033]
  const depths=[.068,.1,.107,.102,.082,.064,.029]
  const profiles=[]
  const {p,finish,o}=strip(root,'Feathered thigh',down,rows,n,(j,k,uv)=>{
    const t=j/rows,a=k*tau/n-s*PI/2
    const sweep=9*a+.694*sin(2*a+1.37*t)+t*1.32
    const tips=(.5+.5*cos(sweep))**.37
    const feather=smooth(.28,.694,t)
    const u=clamp(t-.118*feather*(1-tips)+.021*sin(5*a)*feather)*6
    const width=1+(.074*tips-.046)*feather
    const i=Math.min(5,Math.floor(u)),q=u-i
    const v=Math.max(0,i-1),h=Math.min(6,i+2)
    // All weights and section dimensions are fixed in feather coordinates.
    const f0=-.5*q*(1-q)**2,f1=1-.5*q*q*(5-3*q)
    const f2=.5*q*(1+q*(4-3*q)),f3=-.5*q*q*(1-q)
    const w=widths[v]*f0+widths[i]*f1+widths[i+1]*f2+widths[h]*f3
    const d=depths[v]*f0+depths[i]*f1+depths[i+1]*f2+depths[h]*f3
    profiles.push({A:control[v],B:control[i],C:control[i+1],D:control[h],
      f0,f1,f2,f3,x:w*width*cos(a),z:d*width*sin(a),turn:smooth(.435,.817,u/6)})
    uv.push(1.91*k/n,t*1.26)
    return cool.clone().lerp(warm,.31+.574*smooth(.12,.68,t))
      .multiplyScalar(.94+.069*tips-.231*(1-tips)*feather-.073*smooth(.68,1,t))
  })
  const local=V()
  return (hip,knee,hock,palette)=>{
    control[0].copy(hip).add(local.set(-.046,.094,0))
    control[1].lerpVectors(hip,knee,.341).add(local.set(-.035,.079,0))
    control[2].lerpVectors(hip,knee,.699).add(local.set(-.04,.049,0))
    control[3].lerpVectors(knee,hock,.118).add(local.set(-.044,.009,0))
    control[4].lerpVectors(knee,hock,.26).add(local.set(-.012,.007,0))
    control[5].lerpVectors(knee,hock,.402)
    control[6].lerpVectors(knee,hock,.531)
    const len=Math.hypot(hock.x-knee.x,hock.y-knee.y)
    const tx=(knee.y-hock.y)/len,ty=(hock.x-knee.x)/len
    for(let i=0;i<profiles.length;i++){
      const {A,B,C,D,f0,f1,f2,f3,x,z,turn}=profiles[i]
      const dx=1+(tx-1)*turn,dy=ty*turn,r=x/Math.sqrt(dx*dx+dy*dy)
      p.setXYZ(i,
        f0*A.x+f1*B.x+f2*C.x+f3*D.x+r*dx,
        f0*A.y+f1*B.y+f2*C.y+f3*D.y+r*dy,
        f0*A.z+f1*B.z+f2*C.z+f3*D.z+z)
    }
    finish()
    weights(o.geometry,(_,i)=>[0,1,smooth(.242,.724,Math.floor(i/(n+1))/rows)])
    return bindSkin(o,palette)
  }
}

// Pelican knees point forward beneath the plumage, hocks bend backwards.
// The foot stays tangent to the pedal, even while the pelvis is moving.
const angled=new Set(['buggy','muscle','pickup','van','semi','kart','vintage'])
export function leg(root,s,pelvis){
  const suffix=sideName(s),femur=.309,tibia=.438,tarsus=.377
  const upper=bone(pelvis,'Hip'+suffix,0,0,.196*s)
  const shin=bone(upper,'Knee'+suffix,0,-femur,0)
  const metatarsal=bone(shin,'Hock'+suffix,0,-tibia,0)
  const ankleBone=bone(metatarsal,'Ankle'+suffix,0,-tarsus,0)
  const foot=webbedFoot(ankleBone,s)
  const twist=[.25,.5,.75].map((u,j)=>bone(metatarsal,'HockTendon.'+(j+1)+suffix))
  const turn=new T.Quaternion(),incoming=V(),outgoing=V(),tangent=V(),origin=V()
  const hip=V(),knee=V(),hock=V(),ankle=V(),target=V()
  const axis=V(),pole=V(),fq=new T.Quaternion(),tq=new T.Quaternion(),mq=new T.Quaternion(),aq=new T.Quaternion()
  const Z=V(0,0,1)
  function update(phase,fixed,motion={},id){
    const p=phase+(s<0?PI:0)
    const tilt=angled.has(id)
    const angle=fixed?(tilt?.226:0):-.027+.118*cos(p+.5)
    if(fixed)target.set(fixed[0],fixed[1]+(tilt?.017:0),fixed[2]*s)
    else target.set(-.07+.189*cos(p),.323-.189*sin(p),.181*s)
    aq.setFromAxisAngle(Z,angle)
    ankle.set(-.058,.057,0).applyQuaternion(aq).add(target)
    hip.copy(pelvis.position).add(upper.position)
    axis.subVectors(ankle,hip)
    const d=Math.max(1e-6,axis.length())
    axis.multiplyScalar(1/d)
    pole.set(-axis.y,axis.x,s*.117)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    // Cap femur flexion by the length left for the tibia and tarsus.
    // Preserve a small bend at both extremes of the crank cycle.
    const f=.108+.173*smooth(1.047,.561,d)
    const reach=tibia+tarsus-.006
    const along=limit(Math.max(Math.sqrt(femur*femur-f*f),(d*d+femur*femur-reach*reach)/(2*d)),.111,femur-.0001)
    knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,femur*femur-along*along)))
    pole.set(ankle.y-knee.y,knee.x-ankle.x,.021*s)
    solve(knee,ankle,pole,tibia,tarsus,hock)
    align(fq,hip,knee);align(tq,knee,hock);align(mq,hock,ankle)
    upper.quaternion.copy(fq)
    shin.quaternion.multiplyQuaternions(fq.invert(),tq)
    metatarsal.quaternion.multiplyQuaternions(tq.invert(),mq)
    ankleBone.quaternion.multiplyQuaternions(mq.invert(),aq)
    // A single weighted hinge shortens the inner tendon as it opens.
    // Carry three intermediate rings along its actual curved centreline.
    incoming.subVectors(knee,hock).multiplyScalar(.2)
    outgoing.subVectors(ankle,hock).multiplyScalar(.233)
    for(let j=0;j<3;j++){
      const u=.25*(j+1),joint=twist[j]
      joint.position.copy(incoming).multiplyScalar((1-u)**2).addScaledVector(outgoing,u*u).applyQuaternion(mq)
      tangent.copy(incoming).multiplyScalar(u-1).addScaledVector(outgoing,u)
      joint.quaternion.multiplyQuaternions(mq,align(turn,origin,tangent))
    }
    foot.flex(p,angle,!!fixed,motion.brake||0)
  }
  // The lofted scutes, sinews and down are generated in a bent bind pose.
  // No CPU-side vertex uploads are needed for subsequent pedal revolutions.
  update(0,[-.07,.323,.181])
  upper.updateWorldMatrix(true,true)
  const palette=new T.Skeleton([upper,shin,metatarsal,ankleBone,...twist])
  shank(root,s)(knee,hock,ankle,palette)
  thigh(root,s)(hip,knee,hock,palette)
  update.target=target;update.sole=foot.base;update.joints=[upper,shin,metatarsal,ankleBone]
  return update
}
