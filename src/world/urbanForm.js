// Shared chart for the authored urban districts. The lattice is a design
// coordinate system, not the rendered road network. One forward map drives
// the street fabric, traffic, map, and the four corners of every collider.
import * as T from 'three'
import {bank} from './riverBend.js'
import * as landmarks from './metropolisLandmarks.js'
import {seedRandom,smooth} from '../model.js'

const {sin,cos,hypot,atan2,min,max,abs,floor,round}=Math
const profiles={
  // Major/minor radii, bearing, river bend, swirl, wave and phase.
  city:     [1660,1370, .26, 270,  .116,126, .25],
  beijing:  [1590,1480, .02,  62, -.036, 36, .48],
  shanghai: [1660,1360,-.81, 382,  .107,137,1.83],
  guangzhou:[1750,1260, .38,-316, -.163,132,2.23],
  chengdu:  [1550,1460, .17,  93,  .215, 46,2.68],
  shenzhen: [1900, 992,-.22, 324, -.078,156,3.21],
  lhacity:  [1780, 842, .31, 173,  .039,192,3.89],
  chongqing:[1820,1080,-.65, 400, -.178,185,4.51],
  xian:     [1620,1250, .05, -91,  .045, 35,4.87],
  wuhan:    [1520,1400, .88,-416,  .151,159,5.29],
  urumqi:   [1890,1030,1.24,-295, -.049,138,5.66],
  kunming:  [1620,1250,-.48, 237,  .177,131,6.25],
  hangzhou: [1700,1220, .67, 354, -.121, 90, .87],
  harbin:   [1790,1140,-.56,-171,  .148,124,1.21],
  qingdao:  [1760,1010, .79,-399, -.159,156,1.53],
  valley0:  [1330, 972, .23,-216, -.151,105,4.07],
  valley1:  [1550,1010,1.01, 347,  .151,132,4.41],
  valley2:  [1380,1110, .66, 230, -.172,113,2.79],
  valley3:  [1640,1225,-.61, 315,  .09, 136,2.21],
  valley4:  [1620,1000, .37,-274,  .132,118, .73],
  valley5:  [1520, 923,-.25, 320, -.148,177,5.48]
}
const profile=site=>profiles[site?.id]||profiles.city
const cache=new WeakMap()
const fallback={id:'city',variant:0}
const cell=(i,j)=>(j+17)*35+i+17
const quant=x=>100*round(x*.01)

// Keep all occupied plots, exits and the airport on their common datum.
// The shoulder fades into the DEM radially, with shorter transitions
// across mountain valleys than along them. It is bounded by districtAt.
export function cityFeather(site,x,z){
  const ax=abs(x),az=abs(z)
  if(ax>=4100||az>=4100)return 1
  const r=hypot(x,z)
  if(r<=1880)return 0
  const [width,height,theta]=profile(site)
  const p=abs(x*cos(theta)+z*sin(theta))
  const elongate=(width-height)*.52*p*p/(r*r)
  const apron=min(hypot(max(0,ax-1680),max(0,abs(z+1910)-278)),
    hypot(max(0,ax-2220),max(0,abs(z+1970)-177)))
  return min(smooth(2320,3480+elongate,r),smooth(140,1510,apron))
}

function make(site){
  const [major,minor,angle,bend,twist,wave,phase]=profile(site)
  const C=cos(angle),S=sin(angle)
  const belt=site.id==='beijing'||site.id==='xian'
  const dx=new Float32Array(35*35),dz=dx.slice()
  const parcels=new Uint8Array(dx.length),touch=new Uint8Array(dx.length)
  const edgeX=new Uint8Array(dx.length),edgeZ=edgeX.slice()
  const plots=[],edges=[],corners=[],points=[]
  const clamp=(x,a,b)=>max(a,min(b,x))
  // Displace connected junctions, then limit adjacent gradients. With
  // displacement gradients below one the mapping stays invertible. Axial
  // avenues, the central landmarks and the approach reserve remain fixed.
  for(let j=-16;j<=16;j++)for(let i=-16;i<=16;i++){
    const x=i*100,z=j*100,n=cell(i,j),r=hypot(x,z)
    // Preserve constant lane width where the bridge deck takes over.
    if(abs(x)<=100&&bank(site,0,z)<200)continue
    const edge=smooth(0,510,min(1700-abs(x),1700-abs(z)))
    const k=smooth(410,980,max(abs(x),abs(z)))*smooth(0,425,min(abs(x),abs(z)))*edge
    if(!k)continue
    const u=(x*C+z*S)*.001,v=(z*C-x*S)*.001
    const fan=twist*(.88+.22*cos(r*.0024+phase))
    const tide=wave*sin(u*2.1+phase)*(.61+.36*cos(v*1.7))
    const bankShift=.44*wave*sin(v*2.6-phase)+.36*bend*sin(v*1.3+phase*.36)
    dx[n]=k*(-z*fan+bankShift*C-tide*S)
    dz[n]=k*( x*fan+bankShift*S+tide*C)
  }
  // Enforce a bound on displacement-vector changes in metres, rather
  // than clipping the final map or displacing individual buildings.
  for(let pass=0;pass<115;pass++){
    let changed=false
    for(let j=-17;j<=17;j++)for(let i=-17;i<=17;i++){
      const a=cell(i,j)
      for(let axis=0;axis<2;axis++){
        if(axis?j===17:i===17)continue
        const b=a+(axis?35:1)
        const x=dx[b]-dx[a],z=dz[b]-dz[a],squared=x*x+z*z
        const contraction=axis?z:x
        if(squared<=1025&&contraction>=-19.005)continue
        const A=dx[a]||dz[a],B=dx[b]||dz[b]
        const f=max(1-32/Math.sqrt(squared),contraction<0?1+19/contraction:0)*(A&&B?.5:1)
        if(A){dx[a]+=x*f;dz[a]+=z*f}
        if(B){dx[b]-=x*f;dz[b]-=z*f}
        changed=true
      }
    }
    if(!changed)break
  }
  // Build around an oriented, winding valley. Only components connected
  // to the middle are developed. The edge streets form a continuous
  // perimeter along the remaining blocks, including both sides of inlets.
  for(let j=-16;j<16;j++)for(let i=-16;i<16;i++){
    const x=(i+.5)*100,z=(j+.5)*100
    const a=(x*C+z*S)/major,b=(z*C-x*S-bend*sin(a*2.92)*(.83+.17*cos(phase)))/minor
    const shore=1+.109*sin(a*5.9+phase)*cos(b*3.81-phase)+.071*cos(a*8.64-b*3.83+phase)
    const inside=belt?abs(a)**4+abs(b)**4<1.06+.19*sin(a*4+phase):a*a+b*b<shore
    const k=cell(i,j)
    const u=x+.25*(dx[k]+dx[k+1]+dx[k+35]+dx[k+36]),v=z+.25*(dz[k]+dz[k+1]+dz[k+35]+dz[k+36])
    if(bank(site,u,v)<125)continue
    if(inside||min(abs(x),abs(z))<=50||max(abs(x),abs(z))<=450)parcels[k]=1
  }
  const flood=[cell(0,0)]
  // Both banks of the axial bridge are connected even where the full
  // floodplain is deliberately free of building lots.
  for(let j=1;j<16;j++)flood.push(cell(0,j),cell(-1,j))
  for(let n=0;n<flood.length;n++){
    const k=flood[n]
    if(parcels[k]!==1)continue
    parcels[k]=2
    for(const d of [-35,-1,1,35])if(parcels[k+d]===1)flood.push(k+d)
  }
  function block(x,z){
    if(max(abs(x),abs(z))>=1700)return false
    if(max(abs(x),abs(z))>=1600){
      // Short tree-lined exits rather than an artificial square green belt.
      if(min(abs(x),abs(z))>=160||bank(site,x,z)<=112)return false
      // A quay can interrupt the outer green belt. Keep the second
      // plot only when its inside neighbour reaches the axial bridge.
      return abs(z)<1600||abs(x)<100||bank(site,50*Math.sign(x),z)>112
    }
    return parcels[cell(floor(x*.01),floor(z*.01))]===2
  }
  // Bilinear interpolation is exact on all four sides of a block. End
  // points shared by adjacent mesh batches therefore remain coincident.
  function point(x,z,out={}){
    if(abs(x)>=1700||abs(z)>=1700){out.x=x;out.z=z;return out}
    const a=floor(x*.01),b=floor(z*.01),k=cell(a,b)
    const u=x*.01-a,v=z*.01-b,p=u*v,q=u-p,t=v-p,w=1-q-t-p
    out.x=x+dx[k]*w+dx[k+1]*q+dx[k+35]*t+dx[k+36]*p
    out.z=z+dz[k]*w+dz[k+1]*q+dz[k+35]*t+dz[k+36]*p
    return out
  }
  function inverse(x,z,out={}){
    if(abs(x)>=1700||abs(z)>=1700){out.x=x;out.z=z;return out}
    let X=x,Z=z
    for(let it=0;it<6;it++){
      const a=floor(X*.01),b=floor(Z*.01),k=cell(a,b)
      const u=X*.01-a,v=Z*.01-b
      point(X,Z,out)
      const rx=out.x-x,rz=out.z-z
      if(abs(rx)+abs(rz)<1e-7)break
      const A=1+.01*((1-v)*(dx[k+1]-dx[k])+v*(dx[k+36]-dx[k+35]))
      const B=.01*((1-u)*(dx[k+35]-dx[k])+u*(dx[k+36]-dx[k+1]))
      const C=.01*((1-v)*(dz[k+1]-dz[k])+v*(dz[k+36]-dz[k+35]))
      const D=1+.01*((1-u)*(dz[k+35]-dz[k])+u*(dz[k+36]-dz[k+1]))
      const det=A*D-B*C
      X=clamp(X-(D*rx-B*rz)/det,-1699.999999,1699.999999)
      Z=clamp(Z-(A*rz-C*rx)/det,-1699.999999,1699.999999)
    }
    out.x=X;out.z=Z;return out
  }
  const p0={},p1={}
  function heading(x,z,a){
    const u=cos(a)*8,v=sin(a)*8
    point(x-u,z-v,p0);point(x+u,z+v,p1)
    return atan2(p1.z-p0.z,p1.x-p0.x)
  }
  function unheading(x,z,a){
    const u=cos(a)*8,v=sin(a)*8
    inverse(x-u,z-v,p0);inverse(x+u,z+v,p1)
    return atan2(p1.z-p0.z,p1.x-p0.x)
  }
  for(let j=-17;j<=17;j++)for(let i=-17;i<=17;i++){
    const x=i*100,z=j*100,k=cell(i,j)
    corners[k]={x:x+dx[k],z:z+dz[k],id:k,links:[]}
    if(block(x+50,z+50))plots.push({x:x+50,z:z+50,id:k})
  }
  function connect(a,b,axis,main){
    const P=corners[a],Q=corners[b]
    const length=hypot(Q.x-P.x,Q.z-P.z)
    const edge={a:P,b:Q,axis,main,length}
    edges.push(edge)
    P.links.push(edge);Q.links.push(edge)
    touch[a]=touch[b]=1
    ;(axis?edgeZ:edgeX)[a]=1
  }
  for(let i=-16;i<=16;i++)for(let j=-17;j<=16;j++){
    const x=i*100,z=j*100+50
    if(i===0||block(x+50,z)||block(x-50,z))connect(cell(i,j),cell(i,j+1),1,i%4===0)
    if(i===0||block(z,x+50)||block(z,x-50))connect(cell(j,i),cell(j+1,i),0,i%4===0)
  }
  for(const c of corners)if(c.links.length)points.push(c)
  function node(x,z){
    return max(abs(x),abs(z))<=1700&&!!touch[cell(round(x*.01),round(z*.01))]
  }
  function link(x,z,axis){
    if(max(abs(x),abs(z))>1700)return false
    return axis?!!edgeZ[cell(round(x*.01),floor(z*.01))]:!!edgeX[cell(floor(x*.01),round(z*.01))]
  }
  function roadAt(x,z){
    if(abs(x)<10&&z>=-1810&&z<=-1700)return true
    const p=inverse(x,z,p0)
    const i=quant(p.x),j=quant(p.z)
    const u=abs(i-p.x),v=abs(j-p.z)
    if(max(u,v)<11&&node(i,j))return true
    return u<(i%400===0?9.4:7.4)&&link(i,p.z,1)||v<(j%400===0?9.4:7.4)&&link(p.x,j,0)
  }
  function stroke(g,major,x=0,z=0,range=Infinity){
    for(const e of edges){
      if(major!=null&&e.main!==major)continue
      if(abs(e.a.x-x)>range+135||abs(e.a.z-z)>range+135)continue
      g.moveTo(e.a.x,e.a.z);g.lineTo(e.b.x,e.b.z)
    }
  }
  function fill(g,x=0,z=0,range=Infinity){
    for(const p of plots){
      const i=p.id,a=corners[i],b=corners[i+1],c=corners[i+36],d=corners[i+35]
      if(abs(a.x-x)>range+150||abs(a.z-z)>range+150)continue
      g.moveTo(a.x,a.z);g.lineTo(b.x,b.z);g.lineTo(c.x,c.z);g.lineTo(d.x,d.z);g.closePath()
    }
  }
  function deform(root,obstacles){
    root.traverse(o=>{
      const g=o.geometry,p=g?.attributes?.position
      if(!p||o.isInstancedMesh||g.userData.urbanWarp)return
      g.userData.urbanWarp=true
      const data=p.array
      let moved=false
      for(let i=0;i<data.length;i+=3){
        const x=data[i],z=data[i+2]
        if(z<=-1700||max(abs(x),abs(z))<=400)continue
        point(x,z,p0)
        if(x===p0.x&&z===p0.z)continue
        data[i]=p0.x;data[i+2]=p0.z;moved=true
      }
      if(moved){
        p.needsUpdate=true
        g.computeVertexNormals();g.computeBoundingSphere()
        if(g.boundingBox)g.computeBoundingBox()
      }
    })
    if(!obstacles)return
    for(const obstacle of obstacles){
      const {x,z,w,d,h}=obstacle
      if(z+d*.5<=-1700||max(abs(x)+w*.5,abs(z)+d*.5)<=400)continue
      // The building's four deformed corners are the collider. A rotated
      // bounding box alone would leave phantom walls on curved streets.
      const pts=[]
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
      for(const u of [-1,1])for(const v of [-1,1]){
        const p=point(x+u*w*.5,z+v*d*.5)
        x0=min(x0,p.x);x1=max(x1,p.x);z0=min(z0,p.z);z1=max(z1,p.z)
        pts.push(p)
      }
      if(abs(x0-x+w*.5)+abs(x1-x-w*.5)+abs(z0-z+d*.5)+abs(z1-z-d*.5)<1e-6)continue
      obstacle.x=(x0+x1)*.5;obstacle.z=(z0+z1)*.5
      obstacle.w=x1-x0;obstacle.d=z1-z0
      const hull=obstacle.hull=new Float32Array(24)
      let k=0
      for(const i of [0,2,3,1])for(const side of [-1,1]){
        hull[k++]=pts[i].x-obstacle.x;hull[k++]=side*h*.5;hull[k++]=pts[i].z-obstacle.z
      }
    }
  }
  return {site,block,link,node,point,inverse,heading,unheading,roadAt,stroke,fill,deform,points,edges,plots,corners}
}
export function urbanForm(site=fallback){
  let f=cache.get(site)
  if(!f){f=make(site);cache.set(site,f)}
  return f
}

// Aircraft-scale proxy. Roads, building plots, parks, landmark reservations
// and skyline are sampled from the same chart as the street-level meshes.
export function urbanSkyline(site,mobile=false){
  const form=urbanForm(site)
  const boxes=[],m=new T.Matrix4(),t=new T.Color(),r=seedRandom(2901+site.variant*7)
  const marks=landmarks.cityLandmarks(site)
  function box(x,y,z,w,h,d,color,a=0){
    boxes.push([x,y,z,w,h,d,color,a])
  }
  box(0,1,-1970,3140,2,76,0x424a54)
  box(90,12,-1770,720,24,100,0xb5c0cd)
  for(const e of form.edges){
    const {a,b,main}=e
    box((a.x+b.x)/2,.59,(a.z+b.z)/2,e.length+3,1,main?18:13,main?0x949186:0x72777b,atan2(b.z-a.z,b.x-a.x))
  }
  const colors=[0x7c8b9a,0x97a5ad,0x565967,0x98a7ac,0xbcad9b]
  for(const {x,z} of form.plots){
    const p=form.point(x,z),a=form.heading(x,z,0)
    const lawn=max(abs(x),abs(z))>=1600
    const park=lawn||r()<.094
    box(p.x,.16,p.z,84,.32,84,park?0x738650:0x85867e,a)
    if(park||marks.some(k=>k.x===x&&k.z===z))continue
    const inner=max(0,1-hypot(x,z)/1700)
    const tall=hypot(x,z)<710&&r()<inner*.91
    const count=mobile||tall?1:2
    for(let i=0;i<count;i++){
      const h=landmarks.districtHeight(site,x,z,tall?85+inner*(88+r()*176):11+inner**1.36*r()*115+r()*23)
      const q=count===1?p:form.point(x+(i?20:-20),z)
      box(q.x,h*.5,q.z,count===1?57:30,h,54+10*r(),colors[floor(r()*colors.length)],a)
    }
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),boxes.length)
  mesh.name='城市远景 · '+site.name
  for(let i=0;i<boxes.length;i++){
    const [x,y,z,w,h,d,c,a]=boxes[i],u=cos(a),v=sin(a)
    m.set(w*u,0,-d*v,x,0,h,0,y,w*v,0,d*u,z,0,0,0,1)
    mesh.setMatrixAt(i,m);mesh.setColorAt(i,t.setHex(c))
  }
  mesh.add(landmarks.makeSkylineLandmarks(site))
  mesh.addEventListener('dispose',()=>{
    const materials=new Set(),geometry=new Set()
    mesh.traverse(node=>{
      if(node.geometry)geometry.add(node.geometry)
      if(node.material)materials.add(node.material)
      if(node.isInstancedMesh&&node!==mesh)node.dispose()
    })
    for(const g of geometry)g.dispose()
    for(const m of materials)m.dispose()
  })
  return mesh
}
