import {buildSteps,requestArt,saveArt,consumeArt} from './regionPrep.js'
import * as T from 'three'
import {group,seedRandom,clamp,smooth,mix} from './model.js'

const {sin,cos,abs,exp,PI,max,min,sqrt,floor,pow}=Math,tau=2*PI
import {sites,pointsFor,span,loop} from './landmarks.js'
const sides=[-1,1]
const cream=0xf3d996,stone=0x839484,amber=0xffba60,brass=0xcc9143,iron=0x3a4548,
      blue=0x52d4e5,teal=0x40dcaf,ivory=0xc9c7a7,coral=0xff674a,wood=0x995431
const pick=(r,a)=>a[floor(r()*a.length)]
const sat=clamp
const colours=new Map()
function colour(hex){
  if(hex.isColor)return hex
  if(!colours.has(hex))colours.set(hex,new T.Color(hex))
  return colours.get(hex)
}
function tone(c,k){return colour(c).clone().multiplyScalar(k)}
function hash(x,z){
  let a=Math.imul(x,1828381)^Math.imul(z,2357099)
  a=Math.imul(a^(a>>>15),0x45d9f3b)
  return ((a^(a>>>14))>>>0)/2147483648-1
}
// x is wrapped at every octave, including the samples on either side of the seam.
function noise(x,y,n=32){
  const a=x*n/loop,b=y*n/loop,i=floor(a),j=floor(b)
  const u=smooth(0,1,a-i),v=smooth(0,1,b-j),f=(i+n*5)%n,g=(i+1+n*5)%n
  return mix(mix(hash(f,j),hash(g,j),u),mix(hash(f,j+1),hash(g,j+1),u),v)
}
function rough(x,y){return noise(x,y,32)+noise(x,y,96)*.52+noise(x,y,256)*.23+noise(x,y,640)*.11}

// A reusable indexed surface batch for rock, organisms and artefacts. The
// second UV layer carries slowly travelling ribbons of refracted sunlight.
function batch(){
  const pts=[],rgb=[],uv=[],idx=[]
  function vertex([x,y,z,c,k=1,s=x*.09,t=(y+z)*.09]){
    c=colour(c);pts.push(x,y,z);uv.push(s,t);rgb.push(c.r*k,c.g*k,c.b*k)
  }
  function grid(n,m,f){
    let off=pts.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      vertex(f(i/n,j/m,i,j))
      if(i&&j){
        const p=off+j*(n+1)+i
        idx.push(p-n-2,p-1,p-n-1,p-n-1,p-1,p)
      }
    }
  }
  function face(c,...A){
    const off=pts.length/3
    for(let i=0;i<A.length;i++){
      vertex([...A[i],c,1,i===1||i===2?1:0,i>=2?1:0])
      if(i>1)idx.push(off,off+i-1,off+i)
    }
  }
  function box(c,x,y,z,w,h,d,rz=0,ry=0){
    const p=[],a=sin(rz),b=cos(rz),u=sin(ry),v=cos(ry)
    for(let i=0;i<8;i++){
      const X=w*((i&1)-.5),Y=h*((i>>1&1)-.5),Z=d*((i>>2)-.5),U=b*X-a*Y
      p.push([x+v*U+u*Z,y+b*Y+a*X,z+v*Z-u*U])
    }
    for(const q of [[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]])face(c,...q.map(i=>p[i]))
  }
  function rod(c,A,B,w,h=w,n=6,cap=false){
    const dir=new T.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]).normalize()
    const L=new T.Vector3(...(abs(dir.y)<.9?[0,1,0]:[1,0,0])).cross(dir).normalize()
    const M=new T.Vector3().crossVectors(dir,L)
    const base=pts.length/3
    grid(n,1,(u,v)=>{
      const o=v?B:A,R=v?h:w,a=R*cos(tau*u),b=R*sin(tau*u)
      return [o[0]+L.x*a+M.x*b,o[1]+L.y*a+M.y*b,o[2]+L.z*a+M.z*b,c,.79+.21*v,u,v]
    })
    if(cap)for(let i=1;i<n-1;i++)idx.push(base,base+i,base+i+1,base+n+1,base+n+i+2,base+n+i+1)
  }
  function oval(c,x,y,z,w,h,d,N=8,M=5){
    grid(N,M,(u,v)=>{
      const r=sin(v*PI),a=u*tau
      return [x+w*cos(a)*r,y-h*cos(v*PI),z+d*sin(a)*r,c,.57+.62*v,u,v]
    })
  }
  function finish(g,m,name){
    if(!pts.length)return
    const geo=new T.BufferGeometry()
    for(const [type,a,n] of [['position',pts,3],['color',rgb,3],['uv',uv,2]])geo.setAttribute(type,new T.Float32BufferAttribute(a,n))
    geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
    const obj=new T.Mesh(geo,m)
    obj.name=name;g.add(obj)
    return obj
  }
  return {grid,face,box,rod,oval,finish}
}

function* rippleMap(){
  const n=384,key='caustic-v1',saved=consumeArt(key,Uint8Array,n*n*4)
  const p=saved||new Uint8Array(n*n*4)
  if(!saved)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(!i&&!(j%12))yield
    const u=tau*i/n,v=tau*j/n
    const x=u+.093*sin(6*v+2*u)+.07*cos(8*u-5*v),y=v+.13*sin(5*u+v*3)+.056*cos(9*v-x*5)
    const a=cos(4*x+3*y)+sin(6*y-2*x)+.61*sin(5*x-4*y)
    const b=cos(7*x-3*y)+sin(4*y+2*x)+.43*sin(6*x+3*y)
    const k=255*min(1,.72*exp(-22*a*a)+.53*exp(-33*b*b))
    const o=4*(n*j+i)
    p[o]=p[o+1]=p[o+2]=k;p[o+3]=255
  }
  if(!saved)saveArt(key,p)
  const tex=new T.DataTexture(p,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
function palette(scene,caustics){
  const map=scene.userData.limestone??null
  const std=extra=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89,...extra})
  const basic=extra=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...extra})
  return {caustics,rock:std({map,bumpMap:map,bumpScale:.21,emissive:0x0d2c37,emissiveMap:map}),reef:std({map,bumpMap:map,bumpScale:.154,
    emissiveMap:caustics,emissive:0x428b82,emissiveIntensity:.13}),
    ruins:std({map,bumpMap:map,bumpScale:.126}),ship:std({metalness:.09,roughness:.68,emissive:0x281a12}),
    fronds:std({roughness:.72}),corals:std({roughness:.76}),glow:basic({}),
    haze:basic({transparent:true,opacity:.082,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true})}
}

// Fluted limestone masses. A common profile locates the living rim and
// lets adjacent overhangs project into very different depths.
function crag(b,r,x,y,z,w,h,d,c,foot=-.16,n=24,m=14){
  const phase=r()*tau,tilt=w*(r()-.5)*.36
  const band=r()*4.5,groove=2+r()*5
  b.grid(n,m,(u,v)=>{
    const a=u*tau,l=sin(a),q=cos(a)
    const top=smooth(.853,1,v),rim=smooth(.86,.98,v)
    const t=v*(1-foot)+foot,dy=y+h*t
    const A=sin(a*5+phase+v)+.59*sin(a*11+2*v)+.29*sin(a*19-phase)
    const shale=sin(dy*.91+q+band)*sin(dy*.257+l*3)
    const flute=1+.143*A+.121*noise(x+q*w+l*d,dy,160)+.082*shale
    const R=(1-top)*flute*(.99-.11*v+.121*sin(groove*v+phase)+.139*rim)*pow(smooth(0,.33,v),.48)
    const tX=x+tilt*(v-1)+w*q*R,X=tX+.5*l*(1-top),Z=max(29.5,z+d*l*R+(1-smooth(0,.56,v))*max(14,min(36,84-z)))
    const Y=dy+min(h*.117,2.2)*(.66*A+.69*sin(v*9+band)+.6*shale)*(1-top)
    const k=.53+.32*v+.147*shale+.176*sin(5*a+v+phase)+.33*top
    const C=colour(c).clone().lerp(colour(y+h>-109?0xded4aa:0x65a79b),top*.52)
    return [X,Y,b.guard?.(X,Y,Z)??Z,C,k,(u*w*.47+q*.246),(Y+.53*Z)*.082]
  })
}
function arch(b,r,x,y,z,w,h,d,c){
  // A continuous eroded vault with a darker underside.
  const seed=r()*tau
  b.grid(19,45,(u,v)=>{
    const a=u*tau,t=(v-.5)*PI,L=cos(t),V=sin(t)
    const p=1+.184*sin(7*a+t*4+seed)+.109*cos(11*t-3*a)+.15*sin(23*t+a*3)
    const A=sin(a)*d*p*(1.68-.72*L)
    const X=x+V*(w+A)+2.7*sin(7*t+seed),Y=y+L*(h+A)+1.3*sin(9*t)
    const Z=z+d*cos(a)*p+3.8*sin(4*t)
    return [X,Y,Z,c,.74+.34*sin(a)+.18*sin(t*14+a)+.21*p,v*w*.29,u*d*.51]
  })
  for(const s of sides)crag(b,r,x+s*w,y-31,z,1.48*d,36,d*1.43,c,-.1,16,10)
}
function wall(b,r,base,side){
  const offset=side>0?0:337
  function profile(x){
    return -17-11*(1+sin(x*tau/256+side))**2-64*max(0,-sin(x*tau/320+.91*side))**4
  }
  b.grid(68,74,(u,v)=>{
    const X=u*span,x=X+base,top=profile(x),y=mix(-289,top,v)
    const f=rough(x,side*110+y*.87),a=rough(x,offset+363)
    const cave=1-smooth(.61,1,v)
    const z=103+27*a+16*f+14*cos(7*v+side)+21*sin(y*.035+x*tau/128+side)*cave
    const level=sin(y*.39+2.3*f+x*tau/320)
    const c=colour(0x315569).clone().lerp(colour(0xb4b983),smooth(.32,1,v))
    return [X,min(-13.6,y+2.7*f+1.47*level),max(67,z),c,.94+.22*f+.12*level+.21*sin(y*.091+a),x*.094,y*.105]
  })
  // Two more ridges visible through the saddle points behind the canyon.
  b.grid(52,17,(u,v)=>{
    const X=u*span,x=base+X,k=rough(x,offset+v*60),a=rough(x,side*110+profile(x)*.87)
    const z=103+27*rough(x,offset+363)+16*a+14*cos(7+side)
    const edge=profile(x)+2.7*a+1.47*sin(profile(x)*.39+2.3*a+x*tau/320)
    const up=-28+min(15,19*k)-48*(.5+.5*cos(x*tau/160+side))
    const depth=mix(min(-13.6,edge),up,smooth(0,.28,v))-39*sin(v*PI*2)**2
    return [X,depth,max(67,z)+246*v,0x7d9c8e,1+k*.26,x*.075,v*21]
  })
}
function floorBed(b,base){
  b.grid(48,51,(u,v)=>{
    const X=span*u,x=base+X,z=(2*v-1)*123
    const f=rough(x,z),ripple=sin(x*1.24+z*.65+sin(z*.23)+f*3)
    const side=smooth(26,93,abs(z))
    const y=-278+side*(19+17*f)
    const c=colour(0xadb3a8).clone().lerp(colour(0x52727c),side)
    return [X,y,z,c,1+.18*f+.052*ripple,x*.127,z*.131]
  })
}


// Grow a small library of whole colonies. Each instance includes a different
// branching pattern or polyp bed, then receives its own heading, size and tint.
function* specimens(m){
  const r=seedRandom(802914),library=[],sway=[]
  function specimen(c,name,f){
    const b=batch(),e=batch(),root=new T.Group()
    f(b,e)
    const model=b.finish(root,c,name),light=e.finish(root,m.glow,name+' fluorescence')
    library.push([model,light].filter(Boolean))
    return model
  }
  // Staghorn and planar sea fan. Fine branches turn upwards at their tips.
  for(let j=0;j<2;j++){
    yield
    specimen(m.corals,'Gorgonians',(b,e)=>{
      function branch(base,a,l,d){
        const bend=a+.16*(r()-.5),delta=j?.081:.184
        const p=[base[0]+l*sin(bend),base[1]+l*cos(bend),base[2]+l*delta*(r()-.5)*4]
        const c=j?0xff5747:0xff9f5a
        b.rod(tone(c,1.23-.111*d),base,p,l*.125,l*.076,5,true)
        if(d){
          branch(p,a*.86+.21+.48*r(),l*(.68+.24*r()),d-1)
          branch(p,a*.83-.19-.56*r(),l*(.67+.26*r()),d-1)
          if(d===2&&r()<.57)branch(p,.28*(r()-.5),l*.84,d-1)
        }else{
          const q=[p[0]+sin(a*.54)*.072,p[1]+.087,p[2]]
          e.rod(j?0xff7b77:0xffd082,p,q,l*.123,l*.046,4,true)
        }
      }
      for(let i=-1;i<=1;i++)branch([0,0,0],i*.67,.33,3)
    })
  }
  yield
  specimen(m.corals,'Table reef',(b,e)=>{
    for(let i=0;i<7;i++){
      const a=i*2.4,w=.23+r()*.31,x=.48*sin(a),z=.48*cos(a),y=.196+i*.113
      b.rod(0xbd6738,[0,0,0],[x,y,z],.058,.092)
      b.grid(12,2,(u,v)=>{
        const p=u*tau,q=v*w*(.97+.069*cos(5*p+a))
        return [x+cos(p)*q,y+.08*v**2+.028*cos(4*p)*v,z+sin(p)*q,0xffae55,.63+v*.54]
      })
      for(let k=0;k<7;k++){
        const p=tau*k/7,q=w*.81
        e.rod(0xffcc73,[x+q*cos(p),y+.022,z+q*sin(p)],[x+q*cos(p),y+.082,z+q*sin(p)],.039,.026,4,true)
      }
    }
  })
  yield
  specimen(m.corals,'Tube sponges',(b,e)=>{
    for(let i=0;i<6;i++){
      const a=2.39*i,q=.158+.24*r(),x=q*cos(a),z=q*sin(a),w=.052+.089*r(),y=.27+.69*r()
      b.rod(0xb478cd,[x*.4,0,z*.4],[x,y,z],w*.54,w,8)
      b.rod(0x5f345a,[x,y-.16,z],[x,y-.024,z],w*.53,w,8,true)
      e.rod(0xff8ca5,[x,y-.045,z],[x,y,z],w*1.019,w,9)
    }
  })
  yield
  specimen(m.corals,'Glass lilies',(b,e)=>{
    for(let i=0;i<4;i++){
      const a=i*2.4,x=.43*sin(a),z=.43*cos(a),h=.34+.56*r(),w=h*.24
      b.rod(0x72c8ba,[x*.5,0,z*.5],[x,h,z],.039,.028)
      b.oval(0x277da6,x,h,z,w,.094,w,7,3)
      e.grid(9,2,(u,v)=>{
        const q=u*tau,l=(.64+.41*v)*w
        return [x+l*cos(q),h-.035+v*.12+.034*sin(4*q),z+l*sin(q),i%3?0x23dbc7:0x7cb3ff,1.63-.99*v]
      })
      e.oval(0x82ffe9,x,h+.086,z,.054,.086,.054,5,3)
    }
  })
  // A moving ribbon canopy. Shared vertex buffers make whole beds of kelp
  // undulate with the current, with zero per-instance updates.
  for(let j=0;j<2;j++){
    yield
    const mesh=specimen(m.fronds,'Kelp canopy',b=>{
      for(let k=0;k<8;k++){
        const a=k*2.4,w=.026+.043*r(),h=.49+.57*r(),J=.11+.23*r()
        b.grid(2,10,(u,v)=>{
          const l=J*(.3+.7*v)+v*.077*sin(11*v+a)
          const A=a+.68*sin(11*v+a),d=w*(2*u-1)*pow(sin(PI*v),.51)
          return [l*cos(a)+d*cos(A),h*v+.042*sin(12*v+a)*d,l*sin(a)+d*sin(A),
            j?0x82cb59:0x1fbca5,.35+v*.75+u*.27]
        })
      }
    })
    const p=mesh.geometry.attributes.position
    p.setUsage(T.DynamicDrawUsage)
    sway.push({p,data:p.array.slice(),j})
  }
  return {library,animate(t){
    for(const {p,data,j} of sway){
      for(let i=0;i<data.length;i+=3){
        const h=data[i+1]
        p.array[i]=data[i]+.147*h*sin(4*h-1.27*t+3*data[i+2]+j*2.7)
        p.array[i+2]=data[i+2]+.079*h*h*cos(6*h-1.66*t+j)
      }
      p.needsUpdate=true
    }
  }}
}
function garden(g,r,bio){
  const pools=bio.library.map(()=>[]),obj=new T.Object3D()
  function plant(id,x,y,z,h,tint=0xffffff){
    const width=id>=5?h*(.37+.48*r()):h*(.63+.54*r())
    obj.position.set(x,y,max(27.4+width,z));obj.rotation.y=(id<2?1.29:tau)*(r()-.5)
    obj.scale.set(width,h,width);obj.updateMatrix()
    pools[id].push([obj.matrix.clone(),tint])
  }
  function cluster(x,y,z,h,deep){
    const species=deep?pick(r,[3,4,4,4]):pick(r,[0,1,1,2,2,3,5,6])
    const tints=deep?[0x73eaff,0xa7fded,0x91b4fb,0x8b88f7]:
      [0xffeca4,0xfdbeb3,0xffb56c,0xfff2d0,0xe89dff]
    const tint=pick(r,tints)
    for(let i=0;i<3;i++){
      const a=2.4*i,w=h*sqrt(r())*.71
      const id=i>1?(deep?4:pick(r,[0,2,3,5,6])):species
      const size=min(-y-12,h*(i===0?1.15:.37+.42*r())*(id>=5?2.33:1))
      if(size>.4)plant(id,x+w*cos(a),y-.12,max(30,z+w*sin(a)),size,id>=5?0xe6f6a1:tint)
    }
  }
  function done(){
    for(let j=0;j<pools.length;j++){
      const list=pools[j]
      if(!list.length)continue
      for(const template of bio.library[j]){
        const o=new T.InstancedMesh(template.geometry,template.material,list.length)
        o.name=template.name
        list.forEach(([mat,tint],i)=>{o.setMatrixAt(i,mat);o.setColorAt(i,colour(tint))})
        o.computeBoundingSphere();g.add(o)
      }
    }
  }
  return {plant,cluster,done}
}


// Ruined sanctuary. Construct the capitals and shafts as individual stone
// courses so missing courses, fallen drums and cracked lintels stay legible.
function sanctuary(b,e,r,x,y,z,F){
  const col=[0x9fab95,0xadbaab,0x98a59e,0x9f9e7c,0xbfa47a]
  function box(c,X,Y,Z,a,h,d,k=0,u=0){b.box(c,x+X*F,y+Y*F,z+Z*F,a*F,h*F,d*F,k,u)}
  function post(X,Z,h){
    const v=x+X*F,u=z+Z*F
    box(0x664e36,X,.39,Z,3.68,.81,3.68)
    box(cream,X,1.01,Z,3.14,.51,3.14)
    const layers=[[1.26,1.76,1.47,1.31],[1.76,2.16,1.23,1.23]]
    for(let j=0;j<h;j++)layers.push([2.14+j*2.1,4.23+j*2.1,1.028-.044*j,1.013-.044*j])
    if(h===6){
      layers.push([14.75,15.03,1.036,1.036],[15.03,16.03,1.06,1.72])
      box(cream,X,16.24,Z,3.42,.42,3.42)
    }
    for(const [a,d,w,t] of layers)b.rod(pick(r,col),[v,y+a*F,u],[v,y+d*F,u],F*w,F*t,12,true)
    if(h>2)e.rod(teal,[v,y+4.181*F,u],[v,y+4.25*F,u],1.043*F,1.05*F,12)
    for(let j=0;j<10;j++){
      const a=tau*j/10
      b.rod(0x687e7d,[v+1.019*F*sin(a),y+2.167*F,u+F*1.019*cos(a)],
        [v+F*(1.02-h*.044)*sin(a),y+(2.11+h*2.1)*F,u+F*(1.02-h*.044)*cos(a)],F*.078,F*.047,4)
    }
  }
  for(let i=0;i<5;i++)box(pick(r,col),0,.14-i*.747,2,51+i*1.53,.78,22+i*1.7)
  for(let i=-3;i<=3;i++)for(const j of [-1,1]){
    const broken=i===-3||(i===3&&j===-1)
    post(i*7.07,j*7+1,broken?2+floor(r()*3):6)
  }
  for(let j=0;j<15;j++)box(pick(r,col),r()*47-24,.54,r()*13-8,1+r()*2.73,1+r(),1.7,r()*.76,r()*4)
  for(const j of [-1,1]){
    const Z=j*7+1
    box(0x998e72,0,17.18,Z,33.72,1.59,3.46)
    box(cream,0,18.11,Z,34.37,.56,3.95)
    for(let i=-9;i<=9;i++)box(0x765f43,i*1.74,17.12,Z,.78,1.04,3.69)
    b.face(0x8f906e,[x-16.73*F,y+18.2*F,z+Z*F],[x+16.73*F,y+18.2*F,z+Z*F],[x,y+25.3*F,z+Z*F])
    for(const s of sides){
      box(cream,s*8.9,21.96,Z,19.83,.88,5.44,-s*.403)
      box(0x775836,s*8.9,22.56,Z,20.27,.44,5.88,-s*.403)
    }
  }
  box(0x445451,0,7.87,9,32,15,1.9)
  for(const s of sides){
    box(0x805e38,17.51*s,3.42,-8,2.43,16.7,2.7,s*1.23)
    box(0x686542,8*s,21.68,1,18.76,1.15,11.95,-s*.405)
  }
  // Weathered bronze rings, inset light in the oculus.
  for(const [a,R,c,B] of [[4,.48,brass,b],[3.39,.073,teal,e],[2.83,.153,brass,b],[1.97,.079,blue,e]]){
    B.grid(36,7,(u,v)=>{
      const q=u*tau,w=v*tau,d=(a+R*sin(w))*F
      return [x+d*cos(q),y+9*F+d*sin(q),z+F*(1.2+R*cos(w)),c]
    })
  }
  b.oval(0x236c77,x,y+9*F,z+2*F,3.95*F,3.95*F,.69*F,18,10)
  e.oval(0x65fcd9,x,y+9*F,z+1.09*F,.84*F,.84*F,.48*F)
}

// A broken wooden hull lying across two outcrops. The clipped sails are
// double-curved patches, including holes and unequal frayed lower edges.
function wreck(b,e,r,x,y,z){
  const p=(a,h,d)=>[x+a-.077*h,y+h+.077*a+.22*d,z+d-.22*h]
  const colour=[0x835334,0xb07549,0x8b462d,0x633829,0x9a7045]
  function plank(a,h,q){
    const v=abs(a)/37
    const w=7.86*(1-.79*v**3.2)*pow(h,.57)
    return p(a,10.86*h+3.48*v**4,w*q)
  }
  for(const q of sides){
    for(let j=0;j<12;j++){
      const n=9+j%3
      for(let i=0;i<n;i++){
        const X=-37+74*i/n,W=74/n
        if(X>-16&&X<-8&&j>3&&r()<.61)continue
        b.grid(3,1,(u,v)=>[...plank(X+u*W,(j+v*.94)/12,q),j===9?iron:pick(r,colour)])
      }
    }
    for(let i=-35;i<36;i+=3.3){
      if(r()<.12)continue
      b.rod(iron,plank(i,.27,q),plank(i,1.1,q),.168,.19)
      if(i>-25&&i<27){
        b.rod(iron,plank(i,.76,q*.94),plank(i,.76,q*1.12),.71,.69,10,true)
        b.rod(0x193238,plank(i,.76,q*1.12),plank(i,.76,q*1.13),.57,.57,10,true)
      }
    }
    for(const j of [1,1.105]){
      for(let i=-36;i<35;i+=3)b.rod(brass,plank(i,j,q),plank(i+3,j,q),.129)
    }
  }
  for(let i=-36;i<36;i+=2)b.rod(pick(r,colour),plank(i,.952,-1),plank(i,.952,1),.54,.58,6)
  b.rod(wood,p(28,12,0),p(48,20,0),.68,.14)
  b.rod(iron,p(-34,1,0),p(36,3,0),.54)
  for(const [X,H,L] of [[-22,29,-6],[0,43,4.2],[20,35,6.25]]){
    b.rod(wood,p(X,6,0),p(X+L,H,0),1.08,.238,11)
    for(const side of sides)for(let j=-2;j<3;j++){
      b.rod(iron,p(X+L*.88,H-4,0),plank(X+j*1.8,1,side),.077)
    }
    for(let i=0;i<2;i++){
      const t=H-3-9.6*i,A=X+L*(t-6)/(H-6),len=5.44+i*2.28
      if(t<16)continue
      b.rod(wood,p(A-len,t-.74,-3),p(A+len,t+.74,3),.267)
      if(r()<.22)continue
      for(let j=0;j<12;j++){
        if(r()<.21)continue
        b.grid(2,6,(u,v)=>{
          const k=(j+u)/6-1,fold=sin(PI*v)*(1-k*k*.51)
          const low=3.32+2.98*abs(sin(k*3.71+1.14))+1.5*sin(k*26)
          return [...p(A+k*len-1.83*fold,t+k*.74-v*low,k*3-2.16*fold),0xaca780,.88+.11*sin(21*k)]
        })
      }
    }
  }
  b.rod(iron,p(-28,29,0),p(4.2,43,0),.074)
  b.rod(iron,p(4.2,43,0),p(26.25,35,0),.074)
  b.rod(iron,p(26.25,35,0),p(48,20,0),.074)
  for(let i=-3;i<=3;i++){
    b.rod(0x5d2e23,p(-37,4,1.44*i),p(-37,17,1.44*i),.67,.74)
    e.rod(0xe2a352,p(-37.69,13.39,1.44*i),p(-37.69,14.21,1.44*i),.257)
  }
}

function smokers(b,e,g,r,x,z){
  for(let i=0;i<9;i++){
    const a=i*2.4,t=i?r()*11:0,X=x+t*sin(a),Z=z+t*.62*cos(a)
    const h=i?5+17*r():31,w=i?1.53+r()*1.72:4.4
    const phase=r()*tau
    b.grid(14,15,(u,v)=>{
      const q=tau*u
      const R=w*(1+.086*sin(5*q+v)+.137*cos(v*18+q)+.1*sin(53*v))*(1.33-v*.92)
      return [X+R*sin(q)+.84*sin(v*11+phase),-281+v*h,Z+R*cos(q),0x526470,.76+.18*sin(v*22+phase)+v*.35]
    })
    const y=-281+h,cx=X+.84*sin(11+phase)
    for(let j=0;j<5;j++){
      const f=j*.3,R=w*(.473-j*.037)
      b.rod(j===2?0xe9773b:0x754638,[cx,y+f-.42,Z],[cx,y+f-.12,Z],R,R*.931,11)
    }
    e.rod(0xff6b28,[cx,y+.74,Z],[cx,y+.91,Z],w*.34,w*.34,11,true)
    g.vent(cx,y+1,Z,w)
  }
}


function* district(root,m,bio,index,s){
  const r=seedRandom(84297+index*9217+s*516),base=index*span
  const g=group(root);g.scale.z=s
  const ticks=[],flora=[]
  const rock=batch(),lit=batch(),relic=batch(),accent=batch()
  const points=pointsFor(index,s)

  const safe=[]
  for(const delta of [-1,0,1]){
    const section=(index+8+delta+(s<0?3:0))%8
    for(const [x,y,key] of sites[section]){
      safe.push([(s>0?x:span-x)+delta*span,y,key==='arch'?73:66,key==='arch'?45:key==='wreck'?46:37])
    }
  }
  let activeY
  const guard=(x,y,z)=>{
    if(z>80)return z
    for(const [X,Y,Z,W] of safe){
      if(Y===activeY||abs(x-X)>W+10||y<Y-6||y>Y+64)continue
      const k=(1-smooth(W,W+10,abs(x-X)))*smooth(Y-6,Y+2,y)*(1-smooth(Y+45,Y+64,y))
      z=mix(z,max(z,Z+5*sin(x*.29+y*.33)),k)
    }
    return max(z,45-16*smooth(-273,-235,y))
  }
  lit.guard=rock.guard=guard
  const coats=[0xa5b8ac,0x74979a,0x88a5a4,0xa9ae8b]
  const lower=[0x426b79,0x577486,0x456679,0x364c69]
  wall(rock,r,base,s)
  yield
  const pools=[]
  for(let k=0;k<3;k++){
    const patch=group(g)
    flora.push([patch,-52-96*k])
    pools.push(garden(patch,r,bio))
  }
  const at=y=>pools[y>-98?0:y>-191?1:2]
  // Vertical garden islands. Individual spurs taper into the limestone
  // behind them. Their number and relief vary around the circumference.
  for(let j=0;j<6;j++){
    yield
    const n=j===0?6:5
    for(let i=0;i<n;i++){
      const x=(i+.07+.88*r())*span/n
      const y=-22-j*43-9*r()-j*1.62+min(17,j*9)*sin((base+x)*tau/128+4.66*j+s)
      if(points.some(([u,v])=>abs(u-x)<54&&y>v-18&&y<v+52))continue
      const z=guard(x,y,46+r()*36+8*sin(y*.18+index))
      const w=12+r()*16,h=26+r()*33,d=min(z-25,.71*w+12)
      const c=pick(r,j>2?lower:coats)
      const material=j<2?lit:rock
      // Inner talus joins the fringing reef to the continental slope.
      crag(material,r,x,y-h-13,z+32,w*1.35,h+7,d+31,c,-.28,11,8)
      crag(material,r,x,y-h,z,w,h,d,c,-.24,17,13)
      for(let k=0;k<3;k++){
        const X=x+(r()-.5)*w*.95,Y=y-(.11+.51*r())*h,Z=guard(X,Y,max(34,z-d*(.23+.44*r())))
        const R=3.3+7*r()
        crag(material,r,X,Y-R*1.7,Z,R*1.36,R*1.7,R,c,-.16,12,7)
        if(k===0||r()<.37)at(Y).cluster(X,Y-.81,guard(X,Y,Z),1.8+r()*3.8,j>2)
      }
      at(y).cluster(x,y-1,z,r()*3.21+2.95,j>2)
      if(j<3&&i%2===0){
        for(let h=0;h<4;h++){
          at(y).plant(5+i%2,x+r()*7-3.5,y-1.46,z+r()*7-3.5,min(-y-11,5+r()*16))
        }
      }
    }
  }
  for(const [x,y,key] of points){
    yield
    activeY=y
    const material=y>-95?lit:rock
    const z=key==='arch'?50:49
    const c=pick(r,y<-154?lower:coats)
    if(key==='arch'){
      arch(material,r,x,y,z,31,33,8.6,c)
      for(const i of sides){
        crag(material,r,x+i*32,y-65,z+9,19,68,25,c,-.39,20,13)
        at(y).cluster(x+i*32,y-1,z-12,6,y<-155)
      }
      at(y).cluster(x,y+38,z,5,y<-155)
      continue
    }
    for(let j=-1;j<=1;j++){
      crag(material,r,x+j*24,y-48,z+18,31,48,34,c,-.19,19,14)
    }
    if(key==='wreck')wreck(relic,accent,r,x,y-4,z-3)
    else sanctuary(rock,accent,r,x,y,z,1.16)
    for(let j=-6;j<=6;j++){
      const X=x+j*6,Z=38+r()*6,Y=y-1.3-5*r()
      crag(material,r,X,Y-13,Z+1,9,13,8,c,-.46,12,7)
      if(r()<.84)at(y).cluster(X,Y-.61,Z,2.1+r()*3.4,y<-155)
    }
  }
  activeY=undefined
  // Fringing colonies on projecting spurs catch more light than the deep
  // cliff-face gardens. Flat coral shelves overlap in fan-shaped rosettes.
  const fans=batch(),tips=batch(),rng=seedRandom(1741+137*index+311*s)
  for(let i=0;i<52;i++){
    if(!(i%6))yield
    const j=i%7,x=span*(floor(i/7)+rng())/8
    const y=-18-37*j-24*rng()
    if(guard(x,y,33)>36||guard(x,y+9,33)>40)continue
    const z=35+5*rng(),w=4.7+rng()*4.3
    const deep=j>2
    crag(j<2?lit:rock,rng,x,y-17,z+6,w*1.47,16.7,11,pick(rng,deep?lower:coats),-.31,11,8)
    crag(rock,rng,x,y-23,z+19,10.4,20,14.2,pick(rng,coats),-.41,10,8)
    const c=pick(rng,deep?[0x447eb6,0x44689a,0x637bb1]:[0xf58f5c,0xe44733,0xfbaa36,0xa3488b])
    const glow=pick(rng,deep?[0x5ad6f8,0x2adaab,0x7bafea]:[0xfa765b,0xea9744,0xc56c3e,0xf1cc68])
    for(let l=0;l<8;l++){
      const X=x+7*rng()-3.5,Y=y-.97-.73*l,Z=z+1.12-.681*l
      const w=1.5+1.94*rng(),p=rng()*14
      fans.grid(9,2,(u,v)=>{
        const a=u*tau,d=v*w*(1+.08*sin(a*4+p))
        return [X+d*cos(a),Y+.31*v*v-.37*v*sin(a)+.163*v*cos(3*a+p),Z+.81*d*sin(a),c,.61+.78*v]
      })
      for(let m=0;m<5;m++){
        const a=tau*(.53+.09*m),d=w*(1+.08*sin(4*a+p))
        const xx=X+.83*d*cos(a),zz=Z+.68*d*sin(a),yy=Y+.22-.27*sin(a)+.11*cos(3*a+p)
        tips.rod(glow,[xx,yy,zz],[xx,yy+.144,zz],.138,.081,4)
      }
    }
    const pool=at(y)
    if(rng()<.94)pool.plant(deep?4:pick(rng,[0,1,3,6]),x,y-1.3,z+2.2,4.3+rng()*4.61)
    if(!deep)pool.plant(pick(rng,[0,1,5]),x+2,y-3,z+4,min(-y-12,4.81+rng()*5.23))
  }
  yield
  fans.finish(g,m.corals,'Reef ledges')
  tips.finish(g,m.glow,'Colony edges')
  lit.guard=rock.guard=null
  // Talus and small living outcrops stop short of the 52 metre fairway.
  for(let i=0;i<33;i++){
    const x=r()*span,z=30+r()*19,w=1+r()*5
    const y=-278+r()*w*1.6
    crag(rock,r,x,y-w*2.2,z,w*1.3,w*2.2,w,pick(r,lower),-.1,10,6)
    if(i%3===1)at(y).cluster(x,y-.5,z,1.46+r()*3.76,true)
  }
  const vents=[]
  const vent=(x,y,z,w)=>vents.push([x,y,z,w])
  if((index+(s<0?1:0))%2===0)smokers(rock,accent,{vent},r,58+39*r(),39)
  if(vents.length){
    const smoke=group(g)
    const rows=vents.filter(v=>v[3]>2.5)
    for(const [x,y,z,w] of rows){
      const l=group(smoke,x,y,z),plume=batch()
      for(let i=0;i<9;i++){
        const H=i*1.6*w*.51,R=w*(.31+.178*i)
        plume.oval(tone(i===0?0xff873b:0x628cb9,.23*(1-i/10)),sin(i*2)*R*.29,H,cos(i*5)*R*.28,R,R*1.67,R,9,6)
      }
      plume.finish(l,m.haze,'Thermal plume')
      ticks.push(t=>{l.rotation.z=.123*sin(.72*t+x)+.051;l.scale.y=.92+.122*sin(1.46*t+z)})
    }
  }
  yield
  rock.finish(g,m.rock,'Trench wall and stone ruins')
  yield
  lit.finish(g,m.reef,'Sunlit fringing reef')
  relic.finish(g,m.ship,'Sunken sailing vessel')
  accent.finish(g,m.glow,'Hydrothermal vents and inlaid bronze')
  yield
  pools.forEach(p=>p.done())
  return (t,x,y)=>{
    for(const tick of ticks)tick(t)
    for(const [patch,h] of flora)patch.visible=Math.hypot(x,max(0,abs(y-h)-27))<133
  }
}
function* terrain(scene){
  const root=group(null,0,0,342),m=palette(scene,yield* rippleMap()),bio=yield* specimens(m)
  root.name='Pelagic canyon'
  function* sector(i){
    const g=group(),bottom=batch(),update=[]
    floorBed(bottom,i*span)
    bottom.finish(g,m.rock,'Abyssal plain')
    yield
    for(const s of sides)update.push(yield* district(g,m,bio,i,s))
    return {g,update}
  }
  const parts=sites.map((_,i)=>buildSteps(()=>sector(i)))
  return {root,parts,draw(t,pos){
    m.caustics.offset.set(.024*t,.021*t)
    bio.animate(t)
    for(let i=0;i<parts.length;i++){
      const origin=i*span,centre=origin+span*.5
      const offset=loop*Math.round((pos.x-centre)/loop)
      const distance=max(0,abs(centre+offset-pos.x)-span*.5)
      if(distance>=342){
        if(parts[i].active)parts[i].active.visible=false
        continue
      }
      const {g,update}=parts[i].take()
      if(!parts[i].active){root.add(g);parts[i].active=g}
      g.position.x=origin+offset;g.visible=true
      update.forEach(f=>f(t,distance,pos.y))
    }
  }}
}

export function abyss(scene){
  requestArt(['caustic-v1','fish-v1'])
  const state=buildSteps(()=>terrain(scene))
  const all=buildSteps(function*(){
    while(!state.step())yield
    // The two tiles on either side of the usual departure point come first.
    const {parts}=state.take()
    for(const i of [0,7,1,6,2,3,4,5])while(!parts[i].step())yield
  })
  let attached
  function show(course,hero,camera,w){
    if(course?.id!=='sub'||!(course.depth>.4)){
      if(attached){attached.removeFromParent();attached=null}
      return
    }
    const current=state.take()
    if(!attached){attached=current.root;scene.add(attached)}
    current.root.position.z=course.world?hero.position.z:342
    current.draw(course.t||0,hero.position)
  }
  show.prepare=key=>key!=='sub'||all.step()
  show.peek=key=>key==='sub'&&state.ready?state.peek().parts.filter(p=>p.ready).map(p=>p.peek().g):[]
  show.evict=(keep,trees)=>{
    if(keep.has('sub'))return
    if(state.ready){
      const {root,parts}=state.peek()
      trees.add(root)
      // Prefetched sectors can be ready without ever joining the root.
      for(const part of parts)if(part.ready&&!part.active)trees.add(part.peek().g)
    }
    attached=null
    all.reset();state.reset()
  }
  return show
}
