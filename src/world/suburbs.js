// Aerial detail beyond the simulated centre. All offsets are metres from
// the local district origin; georeferencing stays with the terrain system.
import * as T from 'three'
import {cities,cityStrip} from './continent.js'
import {bank,bankProfile,riverZ,riverHalf,reach} from './riverBend.js'
import {urbanForm} from './urbanForm.js'
import {coordinates} from './geoid.js'
import {roadAt} from './roadGraph.js'
import {districtHeight} from './metropolisLandmarks.js'
import {seedRandom,smooth} from '../model.js'

const {abs,sin,cos,hypot,max,min,floor,round}=Math
const roofs=[0xbdbabb,0xb3bcbf,0xd1c6b6,0x91a0ad,0xb19480,0xa8aca1,0xa9a393,0x758792]
const shades=[0x425834,0x536339,0x536d39,0x456044,0x526440,0x6f7f4d,0x374d33]
const yards=[0x888984,0x85847b,0x7b827e,0x8a867a,0x979488]
const parks=[0x617345,0x52693b,0x7b784c,0x777e50]
const tau=Math.PI*2
const palette=new Map()
function ink(hex){
  if(!palette.has(hex))palette.set(hex,new T.Color(hex))
  return palette.get(hex)
}

// Roof and wall albedos use different parts of one tiny procedural atlas.
// Keep the aerial facades mipmapped: at cruise altitude a house is only
// a few pixels across.
export function facades(){
  const n=128,r=seedRandom(33695),day=new Uint8Array(n*n*4),night=new Uint8Array(n*n*4)
  for(let k=0;k<16;k++)for(let j=0;j<8;j++){
    const lit=r()<.37,shade=.28+r()*.25
    for(let y=0;y<16;y++)for(let x=0;x<8;x++){
      const p=((j*16+y)*n+k*8+x)*4
      const pane=x>0&&x<7&&y>4&&y<13
      const v=pane?shade:y<2?.64:.98
      day[p]=v*236;day[p+1]=v*241;day[p+2]=v*251;day[p+3]=night[p+3]=255
      if(lit&&pane){night[p]=251;night[p+1]=185;night[p+2]=99}
    }
  }
  // The leftmost few texels form a small neutral panel for the roofs.
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    const p=(y*n+x)*4
    for(let k=0;k<3;k++){day[p+k]=251;night[p+k]=0}
  }
  return [day,night].map(array=>{
    const t=new T.DataTexture(array,n,n)
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true;t.needsUpdate=true
    return t
  })
}

function resources(){
  const [map,emissiveMap]=facades()
  const house=new T.BoxGeometry(),uv=house.attributes.uv
  for(let j=0;j<uv.count;j++){
    if(house.attributes.normal.getY(j)>.9)uv.setXY(j,.062,.062)
    else uv.setXY(j,.128+.84*uv.getX(j),.16+.78*uv.getY(j))
  }
  // The airborne observer never sees the underside of these masses.
  // A six-facet canopy with a lit shoulder keeps a stand of several
  // thousand trees inexpensive even on a low-end GPU.
  house.setIndex([...house.index.array].filter((v,i)=>i<18||i>=24))
  house.clearGroups()
  const canopy=new T.BufferGeometry(),colors=[],p=[.04,.54,-.08],faces=[]
  for(let i=0;i<6;i++){
    const radius=i%2?.56:.48
    p.push(radius*cos(i*tau/6),-.25+.108*sin(i*5),radius*sin(i*tau/6))
    faces.push(0,(i+1)%6+1,i+1)
  }
  canopy.setAttribute('position',new T.Float32BufferAttribute(p,3))
  canopy.setIndex(faces);canopy.computeVertexNormals()
  const vertices=canopy.attributes.position
  for(let i=0;i<vertices.count;i++){
    const k=max(.22,.74+.85*vertices.getY(i))
    colors.push(k,k,k)
  }
  canopy.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return {
    house,canopy,map,emissiveMap,
    wall:new T.MeshLambertMaterial({map,emissiveMap,emissive:0xffffff,emissiveIntensity:0}),
    leaf:new T.MeshLambertMaterial({vertexColors:true}),
    road:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
    lamp:new T.MeshBasicMaterial({color:0xffb85e,toneMapped:false}),
    light:new T.PlaneGeometry().rotateX(-Math.PI/2)
  }
}

// Cluster the instance buffers by material. Construct one group per city,
// not one object per home. Only the group matrix moves on a world rebase.
function* instances(parent,name,values,geometry,material){
  if(!values.length)return
  const mesh=new T.InstancedMesh(geometry,material,values.length/8)
  const matrix=new T.Matrix4()
  for(let n=0;n<mesh.count;n++){
    const i=n*8,a=values[i+6],c=cos(a),s=sin(a)
    const w=values[i+3],d=values[i+5]
    matrix.set(w*c,0,-d*s,values[i], 0,values[i+4],0,values[i+1], w*s,0,d*c,values[i+2], 0,0,0,1)
    mesh.setMatrixAt(n,matrix);mesh.setColorAt(n,ink(values[i+7]))
    if(n%768===767)yield
  }
  mesh.name=name;mesh.frustumCulled=false
  parent.add(mesh)
}

function* build(ctx,high,mobile,art){
  const {site}=ctx
  const r=seedRandom(86491+site.variant*761+round(site.lat*1000)),phase=r()*tau
  const homes=[],leaves=[],lamps=[],pos=[],color=[],indices=[]
  const any=a=>a[floor(r()*a.length)]
  const planar=(x,z)=>max(abs(x),abs(z))
  const form=urbanForm(site)
  const slots=new Map(),cell={}
  // Mark occupied plots in undeformed coordinates so the suburban
  // fringe can fill the indented edge of a valley without straddling a
  // city lane. Outside, leave space for the actual intercity corridors.
  function clear(x,z,margin=0){
    if(bank(site,x,z)<20+margin)return false
    if(abs(z-cityStrip)<=260+margin||x*x+z*z>=(6980-margin)**2||
      min(abs(x),abs(z))<20+margin||site.corridor&&x+margin>=2920)return false
    if(planar(x,z)>1460&&planar(x,z)<1760&&min(abs(x),abs(z))<275+margin)return false
    if(planar(x,z)<1740+margin){
      const p=form.inverse(x,z,cell),a=p.x,b=p.z,k=margin*1.34+12
      if(form.block(a,b)||form.block(a-k,b-k)||form.block(a+k,b-k)||
         form.block(a-k,b+k)||form.block(a+k,b+k))return false
      // Along the edge of town a link can serve just one block. Protect
      // that lane and its junction even on its undeveloped side.
      const i=round(a*.01)*100,j=round(b*.01)*100
      const ex=abs(a-i),ez=abs(b-j)
      if(ex<k&&ez<k&&form.node(i,j)||ex<k&&form.link(i,b,1)||ez<k&&form.link(a,j,0))return false
    }
    if(planar(x,z)>1570){
      const i=round(x/100),j=round(z/100),id=i*160+j
      let distance=slots.get(id)
      if(distance===undefined){
        const p=coordinates(site.ref,i*100,j*100)
        const hit=roadAt(p.lon,p.lat,211)
        distance=hit?hit.d-hit.road.half:1000
        slots.set(id,distance)
      }
      if(distance<80+margin)return false
    }
    return true
  }
  const ground=(x,z)=>hypot(x,z)<1810?site.level:high.ground(ctx.u+x,ctx.v+z)
  const safePoint=([x,y,z])=>Number.isFinite(y)&&clear(x,z)
  function surface(a,b,c,d,tint){
    if(!safePoint(a)||!safePoint(b)||!safePoint(c)||!safePoint(d))return
    const n=pos.length/3,v=ink(tint)
    pos.push(...a,...b,...c,...d)
    for(let i=0;i<4;i++)color.push(v.r,v.g,v.b)
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  function tile(x,z,w,d,c,s,tint,h){
    const corner=(a,b)=>{
      const X=x+a*w*c-b*d*s,Z=z+a*w*s+b*d*c
      return [X,ground(X,Z)+h,Z]
    }
    const A=corner(-1,1),B=corner(1,1),C=corner(1,-1),D=corner(-1,-1)
    if(abs(A[1]+C[1]-B[1]-D[1])>6||abs(A[1]-C[1])+abs(B[1]-D[1])>24)return
    surface(A,B,C,D,tint)
  }
  function grove(x,z,radius,n){
    for(let j=0;j<n;j++){
      const a=r()*tau,b=radius*Math.sqrt(r()),p=x+b*cos(a),q=z+b*sin(a)
      const sz=12+22*r(),h=sz*(.53+.38*r())
      if(!clear(p,q,sz*.86))continue
      const y=ground(p,q)
      if(y<1||!Number.isFinite(y))continue
      leaves.push(p,y+.35*h,q,sz*1.23,h,sz,a,any(shades))
    }
  }
  // Interior roads retain their exact 100 m pitch. Outside, bend the
  // street axes gradually to follow the valley and split up the grid.
  function warp(x,z){
    if(planar(x,z)<1700){
      const p=form.point(x,z)
      return [p.x,p.z]
    }
    const f=smooth(1740,4400,planar(x,z))
    return [x+f*(170*sin(z*.00135+phase)+113*sin(.0008*x+.00031*z)),
            z+f*(195*sin(x*.00105-phase)+81*sin(z*.00127+x*.00048))]
  }
  function road(a,b,width,major){
    const [x,z]=a,[X,Z]=b,dx=X-x,dz=Z-z,len=hypot(dx,dz)
    if(len<1||!clear((x+X)*.5,(z+Z)*.5,width*.5))return
    if(abs(z-cityStrip)<261||abs(Z-cityStrip)<261)return
    const v=ground(x,z),V=ground(X,Z)
    if(min(v,V)<1||abs(v-V)>.16*len||abs(ground((x+X)*.5,(z+Z)*.5)-.5*(v+V))>2.8)return
    const s=dz/len,c=dx/len
    const strip=(half,h,tint)=>{
      const l=s*half,k=-c*half
      surface([x-l-c,v+h,z-k-s],[X-l+c,V+h,Z-k+s],[X+l+c,V+h,Z+k+s],[x+l-c,v+h,z+k-s],tint)
    }
    if(major)strip(width*.76,1.3,0xaaa496)
    strip(width*.5,major?1.76:1.1,major?0x4e5459:0x666764)
    if(major){
      strip(1.2,2.1,0xc9b68e)
      const lx=x+s*width*.54,lz=z-c*width*.54
      if(clear(lx,lz,4))lamps.push(lx,v+6,lz,3.5,2,3.5,0,0xfff7cf)
    }
  }
  // Arterials grow out of the existing street ends. Northern routes
  // start beyond the approach reserve, so none cross the active strip.
  yield
  const trunks=[[-800,1,1],[1200,1,1],[-1200,-1,1],[800,-1,1],
    [-800,-1,0],[800,-1,0],[400,1,0],[-1200,1,0]]
  for(const [cross,sign,vertical] of trunks){
    let begin=vertical&&sign<0?2400:1702
    if(begin<2000){
      while(begin>650){
        const t=(begin-52)*sign
        if(form.link(vertical?cross:t,vertical?t:cross,vertical))break
        begin-=100
      }
    }
    const finish=!vertical&&sign>0&&site.corridor?2700:6400
    const point=d=>vertical?warp(cross,sign*d):warp(sign*d,cross)
    for(let d=begin;d<finish;d+=75)road(point(d),point(d+75),d<4200?22:15,true)
    yield
  }
  yield
  // Rows of trees flank the through road, while the highway itself is
  // drawn on the landscape. No geometry is laid over the runway or road.
  if(site.corridor){
    for(const direction of [-1,1]){
      for(let d=1770;d<6200;d+=mobile?89:47){
        const z=d*direction
        if(abs(z-cityStrip)<360)continue
        for(const side of [-1,1]){
          const x=side*(66+sin(z*.006+phase)*9)
          if(r()<.8)grove(x,z,20,mobile?2:3)
        }
      }
      yield
    }
  }
  function block(x,z,weight){
    const [X,Z]=warp(x,z)
    if(!clear(X,Z,49))return
    const y=ground(X,Z)
    if(y<1||!Number.isFinite(y)||abs(ground(X+35,Z)-y)>10||abs(ground(X,Z-35)-y)>10)return
    const [L,B]=warp(x-50,z+50),[E,S]=warp(x+50,z+50)
    const a=Math.atan2(S-B,E-L),c=cos(a),s=sin(a)
    const industry=weight<.61&&r()<.16
    const park=!industry&&r()<.085
    tile(X,Z,43,43,c,s,park?any(parks):any(yards),.89)
    if(park){grove(X,Z,36,mobile?4:8);return}
    const [A,F]=warp(x-50,z-50)
    if(z+50!==800&&z+50!==-800&&z+50!==400&&z+50!==-1200)road([L,B],[E,S],10,false)
    if(x-50!==-800&&x-50!==1200&&x-50!==-1200&&x-50!==800)road([A,F],[L,B],10,false)
    const rolls=r(),n=industry?1:rolls<weight*.62?4:rolls<.88?2:1
    const tone=any(roofs)
    // Vary heights by block. Short apartment clusters lean into the
    // arterial corridors and garden courts sit lower towards the fields.
    const rise=weight>.76&&n===2&&rolls<.69&&abs(Z-cityStrip)>870?1.54:1
    const stagger=sin(X*.017+Z*.022)*5.7
    for(let i=0;i<n;i++){
      const p=n===1?0:(i%2?19:-19),q=n===1?0:n===2?(i?stagger:-stagger):(i>1?19:-19)
      const u=X+p*c-q*s,v=Z+p*s+q*c
      const h=districtHeight(site,u,v,industry?10+r()*4:(7+weight*(7+18*r())+r()*5)*rise)
      const w=industry?74:n===1?43+r()*19:23+r()*9
      const d=industry?55:n===4?21+r()*9:35+r()*22
      if(!clear(u,v,max(abs(c)*w+abs(s)*d,abs(s)*w+abs(c)*d)*.5+1))continue
      const floorY=ground(u,v)
      if(floorY<1||!Number.isFinite(floorY))continue
      homes.push(u,floorY+h*.5-2,v,w,h+4,d,a,industry?0x91b7c6:tone)
      if(!mobile&&(industry||n<4&&r()<.34)){
        homes.push(u-4,floorY+h+1.4,v-5,w*.37,3,d*.29,a,0x858b91)
      }
    }
    if(!mobile||r()<.62)grove(X+33*c,Z+33*s,15,mobile?1:2)
    if(r()<.36&&clear(L,B,4))lamps.push(L,y+5,B,3,3,3,0,0xf9e1ac)
  }
  // Sample compact perimeter bands first. Neighbourhoods develop around
  // the major streets, with secondary hamlets separated by open farmland.
  let steps=0
  for(let ring=5;ring<64;ring++){
    for(let j=-ring;j<=ring;j++)for(let side=0;side<4;side++){
      const s=side%2?1:-1
      const x=(side<2?s*(ring+.5):j+.5*s)*100
      const z=(side<2?j-.5*s:s*(ring+.5))*100
      if(site.corridor&&x>3200||hypot(x,z)>6800||form.block(x,z))continue
      const outer=ring*100
      const band=sin(x*.0023+phase)+sin(z*.0027-phase)+sin((x-z)*.0039+.7*phase)
      let boundary=1700
      const sign=side%2?1:-1
      for(let k=1650;k>=450;k-=100){
        if(form.block(side<2?k*sign:x,side<2?z:k*sign)){
          boundary=k+50;break
        }
        boundary=k-50
      }
      const distance=outer-boundary
      const near=1-smooth(60,1830,distance-band*268)
      const front=side<2?min(abs(z+800),abs(z-800),abs(z-400),abs(z+1200)):
        min(abs(x+800),abs(x-1200),abs(x+1200),abs(x-800))
      const along=(1-smooth(30,330,front))*(1-smooth(1200,4250,distance))
      const village=smooth(1.66,2.85,band)*(1-smooth(2700,4700,distance))
      // Break up the lower valley's east bank well before the river
      // exclusion line. The green breaks vary with the street bearing.
      const bank=site.corridor?1-smooth(2030,2860,x+180*sin(z*.0018+phase)+95*sin(z*.0054)):1
      const inward=smooth(450,1260,boundary)
      const density=max((.53+.38*inward)*near,.73*along,.72*village)*bank
      if(r()<density*(mobile?.66:.95)){
        block(x,z,density)
      }else if(r()<(.055+.09*max(0,band))*(mobile?.56:1)){
        const [u,v]=warp(x,z)
        grove(u,v,47+39*r(),mobile?5:9)
      }
      if(++steps%96===0)yield
    }
  }
  // River-end shelterbelts weave into the ordinary tree and street
  // buffers, preserving clearance around the bridge and sealed plots.
  const estuary=bankProfile(site)
  if(estuary)for(const side of [-1,1]){
    for(let d=1590;d<reach;d+=mobile?66:45){
      const x=side*d,mid=riverZ(estuary,x),radius=riverHalf(estuary,x)
      for(const bankDir of [-1,1]){
        const margin=74+29*sin(d*.016+phase)+26*r()
        const z=mid+bankDir*(radius+margin)
        grove(x,z,46+31*r(),mobile?5:9)
      }
    }
    yield
  }
  yield
  const root=new T.Group()
  root.name='城市边缘 · '+site.name
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  const streets=new T.Mesh(g,art.road)
  streets.frustumCulled=false;streets.name='城郊 · 街坊与干道';root.add(streets)
  yield
  yield* instances(root,'城郊 · 住宅与厂房',homes,art.house,art.wall)
  yield
  yield* instances(root,'城郊 · 防护林与树冠',leaves,art.canopy,art.leaf)
  yield* instances(root,'城郊 · 道路照明',lamps,art.light,art.lamp)
  return root
}


function remove(root){
  if(!root)return
  root.removeFromParent()
  for(const child of root.children){
    if(child.isInstancedMesh)child.dispose()
    else child.geometry.dispose()
  }
}
export function suburbs(scene,high,mobile=false){
  const group=new T.Group(),loaded=new Map()
  group.name='城郊航拍';scene.add(group)
  let art,frame=0
  function update(w,weather,cam,geo){
    group.visible=false
    if(!w||w.warm||weather?.submerged)return
    const y=cam?.position?.y??w.y
    // The ground simulation owns the streets, physics and near scenery.
    if(y-high.ground(w.x,w.z)<85)return
    const reach=mobile?16500:24200
    let closest=Infinity,work
    frame++
    for(const site of cities){
      const [u,v]=high.local(site),d=hypot(w.x-u,w.z-v)
      let ctx=loaded.get(site)
      if(site===geo||d>reach+(ctx?2400:0)){
        if(ctx){remove(ctx.root);loaded.delete(site)}
        continue
      }
      if(!ctx){
        ctx={u,v,site}
        ctx.job=build(ctx,high,mobile,art??=resources())
        loaded.set(site,ctx)
      }
      ctx.u=u;ctx.v=v
      if(ctx.root){
        ctx.root.position.set(u,0,v)
        // Streaming a higher-resolution tile may change the valley floor.
        // Rebuild in slices only after a material change, keeping the
        // previous geometry visible while the replacement is prepared.
        if(!ctx.job&&frame%64===0&&ctx.version!==high.version){
          const signature=sample=>high.ground(u+sample[0],v+sample[1])
          if(ctx.heights.some((h,i)=>abs(h-signature(probes[i]))>4))ctx.job=build(ctx,high,mobile,art)
          else ctx.version=high.version
        }
      }
      if(ctx.job&&d<closest){closest=d;work=ctx}
    }
    if(!loaded.size)return
    group.visible=true
    const night=weather?.night??0,dusk=weather?.dusk??0
    art.wall.emissiveIntensity=.014+.96*night+.11*dusk
    art.lamp.visible=night+dusk>.26
    art.lamp.color.set(0xffc16a).multiplyScalar(.76+night*1.83+dusk*.4)
    if(work){
      const until=performance.now()+(mobile?1.8:3.3)
      do{
        const chunk=work.job.next()
        if(chunk.done){
          remove(work.root)
          work.root=chunk.value;work.root.position.set(work.u,0,work.v)
          group.add(work.root);work.job=null;work.version=high.version
          work.heights=probes.map(([x,z])=>high.ground(work.u+x,work.v+z))
          break
        }
      }while(performance.now()<until)
    }
  }
  update.dispose=()=>{
    for(const ctx of loaded.values())remove(ctx.root)
    loaded.clear();group.removeFromParent()
    if(art)for(const resource of Object.values(art))resource.dispose()
  }
  return update
}
const probes=[[-2630,3400],[2300,3200],[-4400,-400],[-3450,-2700],[1350,-3600]]
