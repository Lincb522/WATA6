// Pinus pinea and fastigiate cypress. The same crown anchors and stem profile
// are used at every range. Even the most distant silhouettes enclose a volume.
import * as T from 'three'
import {seedRandom,tau} from '../model.js'
const {sin,cos,hypot,max}=Math
const V=(...xyz)=>new T.Vector3(...xyz)
const up=V(0,1,0)

export function conifer(kind,lod,variant=0){
  const pine=kind===1,r=seedRandom(1627+kind*713+variant*397)
  const near=lod===0,mid=lod===1,far=lod>=3
  const p=[],uv=[],rgb=[],ix=[],bent=[]
  const col=new T.Color()
  function v(x,y,z,c,k,tile,u,w,nx,ny,nz){
    const i=p.length/3
    p.push(x,y,z)
    col.setHex(c)
    rgb.push(col.r*k,col.g*k,col.b*k)
    uv.push(((tile&3)+.024+.952*u)*.25,((tile>>2)+.024+.952*w)*.25)
    if(nx!==undefined){
      const d=hypot(nx,ny,nz)||1
      bent.push(i,nx/d,ny/d,nz/d)
    }
    return i
  }
  function quad(a,b,c,d){ix.push(a,b,c,a,c,d)}
  // Tapered junctions, continuous texture coordinates along each bough and
  // a parallel-transport frame to avoid folding the bark over sharp bends.
  function wood(path,radii,n,hue=0xb08762){
    let tangent=V(),normal=V(1,0,0),binormal=V(),start
    for(let j=0;j<path.length;j++){
      const a=path[j],t=j/(path.length-1),k=p.length/3
      tangent.subVectors(path[Math.min(j+1,path.length-1)],path[Math.max(j-1,0)]).normalize()
      if(Math.abs(normal.dot(tangent))>.975)normal.copy(up)
      normal.addScaledVector(tangent,-normal.dot(tangent)).normalize()
      binormal.crossVectors(tangent,normal)
      for(let i=0;i<=n;i++){
        const h=tau*i/n,d=cos(h),e=sin(h)
        const dx=normal.x*d+binormal.x*e,dy=normal.y*d+binormal.y*e,dz=normal.z*d+binormal.z*e
        const radius=radii[j]*(1+.079*sin(5*h+2*t)+.047*sin(3*h-4*t))
        const q=v(a.x+radius*dx,a.y+radius*dy,a.z+radius*dz,hue,.72+.19*t+.105*cos(h-1.43)+.057*sin(h*3+4*t),14,i/n,t,dx,dy,dz)
        if(j&&i)quad(start+i-1,start+i,q,q-1)
      }
      start=k
    }
  }

  // A dense inner crown with offset, scalloped layers. Vertex normals model
  // a canopy receiving diffuse light from above instead of flat tangent planes.
  function crown(x,y,z,w,h,d,c,gain,n,rows,a){
    const base=v(x-.14*w,y-h,z+.08*d,c,gain*.55,pine?8:9,.5,.054,0,1,0)
    let prev=base
    for(let j=0;j<rows;j++){
      const u=rows===1?.5:(j+.72)/(rows+.44)
      const elev=sin((u-.5)*Math.PI)
      const radius=(1-elev*elev)**(pine?.47:.48)
      const first=p.length/3
      for(let i=0;i<n;i++){
        const theta=a+i*tau/n+.13*j
        const lobe=sin(theta*3+2.6*a)+.47*sin(theta*5-1.8*j)
        const reach=radius*(1+.16*lobe+.061*cos(1.7*i+3*j))*(pine?1:1.16-.42*u)
        const dx=cos(theta),dz=sin(theta)
        const dy=elev+.185*sin(3.1*theta-1.5*j)+.094*sin(i*4+a)+.043*cos(i*21.3+j*7.5)
        const light=(pine?.44+.79*u+.12*lobe+.078*sin(i*7.5+2*a):.59+.49*u+.065*lobe)*gain
        const q=v(x+w*(dx*reach+.085*elev),y+h*dy,z+d*(dz*reach-.13*elev),c,light,pine?8:9,
          .5+.43*(.86*dx+.46*dz)*radius,.5+.423*elev+.215*(.85*dz-.46*dx)*radius,dx*(pine?1:.72),.82+.61*u,dz*(pine?1:.72))
        const next=first+(i+1)%n
        if(j)quad(prev+i,q,next,prev+(i+1)%n)
        else ix.push(base,q,next)
      }
      prev=first
    }
    const top=v(x+.086*w,y+h,z-.163*d,c,gain*1.23,pine?8:9,.5,.933,-.08,1,.05)
    for(let i=0;i<n;i++)ix.push(prev+i,top,prev+(i+1)%n)
  }
  // Split each terminal tuft along a lifting midrib, with independent roll,
  // lateral sweep and tapered outer halves. These are individual twig fans.
  function tuft(x,y,z,angle,width,lift,length,c,gain){
    const dx=cos(angle),dz=sin(angle),bias=.38*sin(angle*3.64)
    const slices=near?2:1
    let last
    for(let j=0;j<=slices;j++){
      const u=j/slices,stretch=length*u,wide=width*(.68+.38*sin(u*2.34))
      const first=p.length/3
      for(let s=-1;s<=1;s++){
        const q=s*wide+bias*u
        const gainY=(pine?.68+.57*u-.12*Math.abs(s):.67+.39*u-.059*Math.abs(s))*(1+s*bias*.36)
        v(x+dx*stretch-dz*q,y+u*lift+.21*sin(u*2.6)-Math.abs(s)*width*.29+s*bias*.26,z+dz*stretch+dx*q,
          c,gain*gainY,pine?2:3,.5+s*.5,u,dx*.53-dz*s*.29,.81+u*.54,dz*.53+dx*s*.29)
      }
      if(j){
        quad(last,last+1,first+1,first)
        quad(last+1,last+2,first+2,first+1)
      }
      last=first
    }
  }

  if(pine){
    const stem=[V(0,-.64,0),V(-.064,.36,.028),V(.082,1.58,.04),V(.28,2.79,-.19),
      V(.14,3.37,-.08),V(-.19,4.46,.16),V(-.43,5.12,.37),V(-.35,6.42,.23)]
    if(near)wood(stem,[.46,.323,.269,.228,.209,.157,.113,.062],10)
    else if(mid)wood([stem[0],stem[3],stem[5],stem[7]],[.354,.224,.159,.069],6)
    else wood([stem[0],stem[7]],[.31,.133],lod===2?4:3)
    if(near)for(let i=0;i<5;i++){
      const a=i*tau/5
      wood([stem[2],V(.27*cos(a),.34,.28*sin(a)),V(.98*cos(a),-.14,1.04*sin(a))],[.16,.15,.031],4)
    }
    const palette=[0x97ae73,0x9eb464,0x90aa76,0x8ea572,0xabc170,0x85a76e,0xa8b963,0x829e69]
    if(!far){
      // Anchors are independent of LOD so that characteristic low branches
      // and the highest clump stay in the same places during a fly-by.
      const tips=[[.19,6.81,-.49,1.94],[2.08,5.53,.6,1.59],[-1.72,6.13,1.7,1.81],
        [-1.54,5.18,-1.88,1.66],[1.67,5.98,-1.92,1.88],[.48,5.5,2.34,1.56],
        [-2.66,5.29,-.08,1.36],[2.94,5.35,-.84,1.32],[-.48,6.98,.92,1.52],
        [-.88,6.41,-1.18,1.73],[1.37,6.64,1.32,1.52]]
      for(let j=0;j<(near?11:mid?9:6);j++){
        const [u0,y0,z0,w0]=tips[j],k=variant===0?0:1
        const x=u0+.62*k*sin(j*3.28+variant*2.68),z=z0+.72*k*cos(j*6.51+variant*7.55)
        const y=y0+k*(.74*sin(j*9.43+variant*3.4)+.38*cos(j+variant))
        const w=w0*(1+k*.25*sin(j*2.894+variant*4.19))
        const a=Math.atan2(z,x),tip=V(x,y,z)
        const from=stem[3+(j*7)%3]
        const fork=V(x*.44+.18*sin(j*8.24),from.y+.44*(y-from.y)-.28,z*.56)
        const bend=V(x*.85,y-.48,z*.84+.29*cos(j*3.51))
        if(near)wood([from,fork,bend,tip],[.143,.097,.067,.025],5,0xa88058)
        else if(mid)wood([from,bend,tip],[.151,.081,.032],3)
        else if(j>0)wood([stem[4],tip],[.134,.032],3)
        const hue=palette[(j*3+2)%8]
        const gain=.98+.105*sin(2.48*j)
        const span=near?.79:mid?.91:1.06
        crown(x,y+.29,z,w*span,(1.09+.29*cos(j))*span,w*.84*span,hue,gain,near?9:mid?6:5,near?3:mid?2:1,a)
        const count=near?17:mid?8:3
        for(let b=0;b<count;b++){
          const t=a+b*2.4,ax=cos(t),az=sin(t)
          const reach=.33+.54*r(),h=.12+.67*r()
          const u=x+w*ax*reach,v=y+h,Z=z+w*.86*az*reach
          if(near&&b%3===0){
            const joint=V(u-.48*ax,v-.42,Z-.51*az)
            wood([bend,joint,V(u,v,Z)],[.059,.023,.009],3,0x93704c)
          }
          // Leave exposed hanging sprays and younger, thinner shoots on
          // the outermost fork. Staggered heights break up the umbrella rim.
          const drop=b%5===2
          tuft(u-.62*ax,v-.69,Z-.62*az,t,.59+.55*r(),(drop?.19:.63)+1.11*r(),.91+.59*r(),palette[(b+j)%8],.91+.34*r())
          if(near&&b%2===0){
            const tip=t+.61*sin(j+3.76*b)
            tuft(u,v-.17,Z,tip,.33+.12*r(),drop?-.47:.77,.72+.33*r(),palette[(b+j+3)%8],drop?.95:1.41)
          }
        }
      }
    }else{
      if(lod===3){
        crown(-.38,6.52,.13,2.89,1.51,2.77,palette[0],1.03,7,1,1.1)
        crown(1.37,5.7,-.85,2.42,1.12,2.58,palette[1],.99,6,1,.21)
        crown(-1.64,5.56,.01,2.45,1.41,2.57,palette[5],1.01,6,1,.84)
      }else{
        crown(-1.16,6.28,.21,3.18,1.93,3.48,palette[0],1.06,6,1,.95)
        crown(1.77,5.76,-.27,2.46,1.43,3.27,palette[5],.94,5,1,.19)
      }
    }
  }else{
    const stem=[V(0,-.65,0),V(.032,1.03,-.05),V(-.13,3.53,.12),V(.07,5.12,.03),V(.21,8.36,.12)]
    if(near)wood(stem,[.22,.158,.147,.076,.013],7)
    else if(mid)wood([stem[0],stem[2],stem[4]],[.21,.129,.013],5)
    else if(lod===2)wood([stem[0],stem[2]],[.19,.1],3)
    const hue=[0x699467,0x82a565,0x699975,0x799961,0x7ea868]
    if(lod<3){
      const clusters=near?7:mid?5:4
      for(let i=0;i<clusters;i++){
        const t=i/(clusters-1),r=(1.08-.72*t*t)*(.97+.08*sin(i*2.53))
        crown(-.07+.24*t+.083*variant*sin(i*4),1.82+5.88*t,.12*sin(7*t),r,1.65-.31*t,r*.96,hue[i%5],.93+.19*t,near?8:mid?6:5,near?3:mid?2:1,i*2.23+variant)
      }
      for(let j=0;j<(near?99:mid?32:7);j++){
        const a=j*2.399,t=j/(near?99:mid?32:7),y=.72+6.61*t
        const radius=(.82-.58*t*t)*(.69+.38*r()),dx=cos(a)*radius,dz=sin(a)*radius
        if(near&&j%4===0)wood([V(.08*t,y-.21,0),V(dx*.85,y+.18,dz*.85),V(dx,y+.72,dz)],[.046,.032,.008],3)
        tuft(.147*t+.61*dx,y,.67*dz,a,.19+.44*radius,1.23+.62*r(),.14+radius*.63,hue[j%5],.88+t*.27)
      }
    }else{
      crown(.037,4.21,.02,1.12,4.32,1.15,hue[2],1.08,lod===3?6:5,lod===3?3:2,1.2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(ix)
  const norm=new T.BufferAttribute(new Float32Array(p.length),3)
  for(let i=0;i<bent.length;i+=4)norm.setXYZ(bent[i],bent[i+1],bent[i+2],bent[i+3])
  g.setAttribute('normal',norm)
  return g
}
