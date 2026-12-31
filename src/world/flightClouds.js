// Georeferenced cloud streets for the open-world flight camera. The orbital
// renderer has its own altitude scale and its own cloud pass.
import * as T from 'three'
import {seedRandom,smooth,clamp} from '../model.js'
import {regions} from './geoid.js'

const {max,min,cos,sin,floor,sqrt,abs,PI}=Math
const summits=regions.filter(p=>p.alt>5500)
const C=4,R=2
function hash(x,z,s){
  let n=Math.imul(x,73856093)^Math.imul(z,19349663)^Math.imul(s,83492791)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}

// Eight cloud lobes. Integrate water content through a set of ellipsoids
// and approximate self-shadowing along the illuminated upper surface.
// A shared texture and ordinary RGBA attributes work on both renderers.
function atlas(mobile){
  const w=mobile?96:160,h=w*3/4
  const bytes=new Uint8Array(C*R*w*h*4),random=seedRandom(523229)
  const noise=Float32Array.from({length:16384},()=>random()-.5)
  function sample(x,y){
    const i=floor(x),j=floor(y),a=x-i,b=y-j
    const p=i&127,q=(i+1)&127,t=(j&127)*128,u=((j+1)&127)*128
    return (noise[t+p]*(1-a)+noise[t+q]*a)*(1-b)+(noise[u+p]*(1-a)+noise[u+q]*a)*b
  }
  const depth=new Float32Array(w*h),crown=new Float32Array(w*h)
  const haze=new Float32Array(w*h)
  for(let cell=0;cell<C*R;cell++){
    depth.fill(0);crown.fill(0)
    function lobe(x,y,r,z,k){
      const a=r*w,b=a*(.66+random()*.29)
      const cx=x*w,cy=y*h
      for(let j=max(0,floor(cy-b));j<min(h,cy+b+1);j++){
        const v=(j-cy)/b
        for(let i=max(0,floor(cx-a));i<min(w,cx+a+1);i++){
          const u=(i-cx)/a,q=1-u*u-v*v
          if(q<=0)continue
          const p=j*w+i,d=sqrt(q)*r
          depth[p]+=d*q
          crown[p]=max(crown[p],d+z)
        }
      }
      if(k)for(let i=0;i<6;i++){
        const angle=random()*PI*2
        lobe(x+cos(angle)*r*.72,y+sin(angle)*r*.73,r*(.29+.31*random()),z+r*(.05+.66*random()),k-1)
      }
    }
    const drift=random()*.4+.3
    for(let i=0;i<6;i++){
      const x=.19+i*.123,t=1-abs(x-drift)*1.65
      lobe(x,.334+random()*.06,.088+.053*t,random()*.04,2)
      if(t>.35)lobe(x,.29+t*(.24+random()*.14),.082+t*.062,random()*.06,2)
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i/w,y=j/h,p=j*w+i
      const n=sample(x*12+cell,y*10)+.56*sample(x*24,y*21)+.35*sample(x*61,y*47)+.2*sample(x*96,y*81)
      const f=sample(y*19,x*18)+.58*sample(x*52,y*45)+.24*sample(x*101,y*95)
      const ix=min(w-2,max(1,floor(i+w*.064*n))),iy=min(h-2,max(1,floor(j+h*.076*f)))
      const b=iy*w+ix
      haze[p]=crown[b]+.032*n
      const d=depth[b]*(1+.6*n)*smooth(.095,.25,y+f*.026)
      const density=(1-Math.exp(-6*d))*smooth(0,.11,min(x,y,1-x,1-y))
      const o=((floor(cell/C)*h+j)*w*C+cell%C*w+i)*4
      bytes[o+3]=255*clamp(density)
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const p=j*w+i,o=((floor(cell/C)*h+j)*w*C+cell%C*w+i)*4
      if(!bytes[o+3])continue
      let shadow=0
      for(const s of [2,5,11,23,38]){
        const b=p+s*w-min(i,floor(s*.43))
        if(b<haze.length)shadow=max(shadow,haze[b]-haze[p]-s/w*.27)
      }
      const rim=1-bytes[o+3]/255
      const sun=clamp(.19+.85*j/h+.32*rim+.26*haze[p]-shadow*3.7)
      bytes[o]=68+187*sun
      bytes[o+1]=95+160*sun
      bytes[o+2]=138+117*sun
    }
  }
  const map=new T.DataTexture(bytes,w*C,h*R)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

export function flightClouds(scene,mobile=false){
  const limit=mobile?192:420,geometry=new T.BufferGeometry()
  const indices=new Uint16Array(limit*6)
  const pool=Array.from({length:limit},(_,i)=>{
    const a=i*4
    indices.set([a,a+1,a+2,a,a+2,a+3],6*i)
    return {}
  })
  const active=[]
  geometry.setIndex(new T.BufferAttribute(indices,1))
  function dynamic(name,n){
    const a=new T.BufferAttribute(new Float32Array(limit*4*n),n)
    a.setUsage(T.DynamicDrawUsage);geometry.setAttribute(name,a)
    return a
  }
  const position=dynamic('position',3),normal=dynamic('normal',3),uv=dynamic('uv',2),color=dynamic('color',4)
  const material=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,fog:false,map:atlas(mobile)
  })
  const field=new T.Mesh(geometry,material)
  field.frustumCulled=false;field.visible=false;field.renderOrder=-9
  field.name='Flight · trade wind cumulus'
  scene.add(field)
  const direction=new T.Vector3()
  function update(w,weather,cam,geo){
    const quality=(weather?.graphics?.clouds??100)*.01
    field.visible=false
    if(!w||!geo||!cam||w.ground||w.warm||quality<=0)return
    const {night=0,dusk=0,cover=0,rain=0,fog=0,flash=0}=weather||{}
    const air=smooth(55,495,w.y-(w.floor??0))*(1-smooth(15800,23000,w.y))
    if(!air)return
    const {lon,lat}=geo
    if(!Number.isFinite(lon+lat))return
    const east=111320*cos(lat*PI/180),north=111180,t=w.time||0
    const X=lon*98000,Z=-lat*north,ratio=east/98000
    const eye=cam.position
    cam.getWorldDirection(direction)
    // Preserve the main ridges even during a cloudy approach. The clouds
    // themselves are depth-tested and dip behind intervening mountains.
    let ridge=1
    for(const peak of summits){
      const dx=(lon-peak.lon)*east,dz=(lat-peak.lat)*north
      ridge=min(ridge,smooth(6500,34000,sqrt(dx*dx+dz*dz)))
    }
    const clarity=(.91-.27*cover-.24*rain-.18*fog)*(1-night*.89)+flash*.25
    const q=min(1,quality)
    active.length=0
    for(let layer=0;layer<3;layer++){
      const high=layer===2
      const spacing=[6700,9900,15800][layer]
      const base=[1770,3850,10900][layer]
      const radius=min(cam.far*.89,spacing*(mobile?3.2:4.25)*(.7+.3*q))
      const count=Math.ceil(radius/spacing+.5)
      // The cloud field is stationary in geographical space apart from
      // wind advection. Never anchor the field to the current scene origin.
      const wind=t*(4.7+layer*4.8),xGrid=X-wind,zGrid=Z+wind*.32
      const cx=floor(xGrid/spacing),cz=floor(zGrid/spacing)
      const threshold=(high?.51:.52)+cover*.27-(1-q)*.14
      const opacity=air*(high?.22:.77)*(.66+.34*q)*(.33+.67*ridge)
      for(let j=cz-count;j<=cz+count;j++)for(let i=cx-count;i<=cx+count;i++){
        const s=layer*13+5
        const weight=smooth(-.09,.09,threshold-hash(i,j,s))
        if(!weight)continue
        const x=((i+.16+.68*hash(i,j,s+1))*spacing-xGrid)*ratio+w.x-eye.x
        const z=(j+.16+.68*hash(i,j,s+2))*spacing-zGrid+w.z-eye.z
        const y=base+spacing*(hash(i,j,s+3)-.5)*.105-eye.y
        const span=spacing*(.31+.32*hash(i,j,s+4))
        if(x*direction.x+y*direction.y+z*direction.z < -span)continue
        const dist=sqrt(x*x+y*y+z*z)
        if(dist>radius)continue
        const fade=opacity*weight*(1-smooth(.63,1,dist/radius))
        const pieces=high?2:3
        // A wisp surrounds the camera within the body. This is modelled
        // separately to avoid billboard intersections through the cockpit.
        const local=1-smooth(.08,.44,sqrt(x*x+z*z+y*y*(high?60:8))/span)
        for(let k=0;k<pieces;k++){
          const scale=k===0?1:.36+.38*hash(i+k,j,s+5)
          const dx=x+span*(k===0?0:k===1?.24:-.26)
          const dz=z+span*(k===0?0:k===1?-.21:.19)
          const dy=y+(k===0?0:span*(hash(i,j+k,s+6)-.45)*(high?.055:.15))
          const d=sqrt(dx*dx+dy*dy+dz*dz)
          const alpha=fade*smooth(.045,.41,d/span)*(k===0?1:.74)
          if(alpha<.014||active.length>=limit-1)continue
          const a=pool[active.length]
          a.x=dx;a.y=dy;a.z=dz;a.d=d;a.width=span*scale
          a.height=span*scale*(high?.12:.39+hash(i,j,s+7)*.16)
          a.alpha=alpha;a.tile=floor(hash(i+k,j,s+8)*8)
          a.lit=.79+.23*max(0,-dz/d)+.19*max(0,-dy/d)
          a.haze=smooth(2700,35000,d)
          active.push(a)
        }
        if(local>.001&&active.length<limit){
          const a=pool[active.length],d=max(65,cam.near*8)
          a.x=direction.x*d;a.y=direction.y*d;a.z=direction.z*d
          a.d=d;a.width=d*13;a.height=d*9;a.alpha=local*fade*.57
          a.tile=0;a.lit=.91;a.haze=.2
          active.push(a)
        }
      }
    }
    if(!active.length)return
    active.sort((a,b)=>b.d-a.d)
    let index=0
    for(const item of active){
      const {x,y,z,d,width,height,alpha,tile,lit,haze}=item
      const planar=sqrt(x*x+z*z),rx=planar>1e-4?-z/planar:1,rz=planar>1e-4?x/planar:0
      const ux=-rz*y/d,uy=planar/d,uz=rx*y/d
      const strength=clarity*lit
      const r=strength*(1+.41*dusk-.26*night-.25*haze)
      const g=strength*(1-.13*dusk-.15*night-.12*haze)
      const b=strength*(1-.42*dusk+.38*night+.08*haze)
      const h=height+(width*.77-height)*abs(y)/d
      for(let k=0;k<4;k++){
        const v=k>1?1:0,u=(k===1||k===2)?1:0,dx=(u-.5)*width,dy=(v-.5)*h
        position.setXYZ(index,eye.x+x+rx*dx+ux*dy,eye.y+y+uy*dy,eye.z+z+rz*dx+uz*dy)
        normal.setXYZ(index,-x/d,-y/d,-z/d)
        color.setXYZW(index,r,g,b,alpha)
        uv.setXY(index,(tile%C+.014+.972*u)/C,(floor(tile/C)+.014+.972*v)/R)
        index++
      }
    }
    for(const attr of [position,normal,color,uv]){
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,index*attr.itemSize)
      attr.needsUpdate=true
    }
    geometry.setDrawRange(0,active.length*6)
    field.visible=true
  }
  update.dispose=()=>{
    field.removeFromParent();geometry.dispose();material.map.dispose();material.dispose()
  }
  return update
}
