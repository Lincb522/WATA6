import * as THREE from 'three'
import {coastalMaterial,soften,carveStone,coastHaze} from './coast.js'
import {createCanopies} from './canopies.js'

// Layered promontories, limestone stacks and an eroded natural arch.
// Local elevations are relative to the waterline.
export function createIsles(scene) {
  const root=new THREE.Group()
  root.name='Faraglioni'
  scene.add(root)
  const {PI,sin,cos,pow,sqrt,abs,min,max}=Math
  const tau=2*PI, sea=-10
  let seed=41849
  function rand(a=0,b=1) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return a+seed/4294967296*(b-a)
  }
  const pick=arr=>arr[Math.floor(rand()*arr.length)]
  const colors=new Map()
  function tint(c,b=1) {
    if(!colors.has(c)) colors.set(c,new THREE.Color(c))
    return colors.get(c).clone().multiplyScalar(b)
  }
  const weather=scene.userData.terrainWeather??={value:new THREE.Vector4()}
  const stone=coastalMaterial(null,scene.userData.limestone,weather)
  const trees=createCanopies(root,false,weather,coastHaze)
  let xyz=[],rgb=[],tags=[],rounds=[],kind=4
  function batch(name) {
    carveStone(xyz,rgb,tags)
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
    g.setAttribute('estate',new THREE.Uint8BufferAttribute(tags,2))
    g.computeVertexNormals()
    soften(g,rounds)
    g.computeBoundingSphere()
    const mesh=new THREE.Mesh(g,stone)
    mesh.name=name
    root.add(mesh)
    xyz=[]; rgb=[]; tags=[]; rounds=[]
  }
  function vertex(p,c,m=1) {
    xyz.push(...p); tags.push(kind,0)
    rgb.push(c.r*m,c.g*m,c.b*m)
  }
  function quad(a,b,c,d,col,low=1,high=low) {
    const f=rand(.935,1.065)
    vertex(a,col,low);vertex(b,col,low);vertex(c,col,high)
    vertex(a,col,low*f);vertex(c,col,high*f);vertex(d,col,high*f)
  }
  const leaves=[0x386c4c,0x325f42,0x5e8548,0x5c8042,0x7b9044]
  const cream=[0xe7c199,0xd4aa87,0xc09e7c,0xe6bd96,0xd8b796]
  const ico=new THREE.IcosahedronGeometry(1)
  const arr=ico.attributes.position.array
  function boulder(p,r,h,depth,c) {
    const yaw=rand(0,tau),s=sin(yaw),f=cos(yaw)
    if(kind===3) rounds.push([xyz.length,arr.length,...p,r,h,depth,.71])
    for(let i=0;i<arr.length;i+=3) {
      const u=arr[i],v=arr[i+1],w=arr[i+2]
      const k=1+.17*sin(11*u+6*w-3*v)
      vertex([p[0]+r*(f*u+s*w)*k,p[1]+v*h*k,p[2]+depth*(w*f-u*s)*k],c,.84+v*.32+w*.09)
    }
  }
  function growth(p,r) {
    kind=3
    const h=r*rand(.43,.69),d=r*rand(.73,1.12),leaf=tint(pick(leaves),rand(.69,1.24))
    if(p[2]<118)trees.crown(...p,r,h,d,leaf.toArray(),false)
    else trees.thicket(...p,r)
    boulder(p,r*.781,h*.757,d*.768,leaf)
    // Wind-sheared evergreen crowns and the occasional taller spindle.
    const restore=seed
    const clusters=p[2]<110&&abs(p[0])<110&&r>.88?1:0
    for(let i=0;i<clusters;i++) {
      const t=i*2.4+p[0],q=rand(.36,.58),r2=r*rand(.28,.46)
      const x=p[0]+r*cos(t)*q,z=p[2]+d*sin(t)*q
      boulder([x,p[1]+h*rand(-.18,.52),z],r2,r2*rand(.61,1.24),r2*.79,leaf.clone().multiplyScalar(rand(.78,1.51)))
    }
    seed=restore
    kind=4
  }
  function local(cx,cz,angle) {
    const c=cos(angle),s=sin(angle)
    return (x,y,z)=>[cx+x*c+z*s,sea+y,cz+z*c-x*s]
  }

  // Irregular profiles are shared by the ridges, talus toe and rock faces,
  // so their strata line up around each stack.
  function stack(x,z,w,h,d,angle=0,lean=.2,far=false) {
    const pt=local(x,z,angle), angleOffset=rand(0,tau)
    const n=far?38:w>7?42:21
    const layers=far ? [[-.17,1.08],[.09,1.06],[.16,.91],[.27,.94],[.57,.86],[.65,.92],[.79,.79],[.92,.75],[.96,.52],[1,.23],[.98,.001]]
      : [[-.18,1.04],[.05,1.08],[.14,.947],[.23,.8],[.365,.87],[.43,.74],[.66,.72],[.73,.59],[.85,.55],[.88,.41],[.96,.33],[1,.08],[.98,.001]]
    const ribs=[]
    for(let i=0;i<n;i++) {
      const a=tau*i/n
      ribs.push([a,1+.137*sin(3*a+angleOffset)+.083*sin(7*a+1)+.045*sin(15*a+angleOffset)+rand(-.054,.074),rand(.81,1.06)])
    }
    const hue=far ? tint(0xb5ad8d) : tint(pick(cream))
    let prev
    for(let j=0;j<layers.length;j++) {
      const [f,rad]=layers[j]
      const next=[]
      for(const [a,k] of ribs) {
        const r=k*rad*(1+rand(-.072,.085)+.045*sin(9*a+f*10+angleOffset))
        const u=w*(r*cos(a)+f*lean+sin(f*5)*.033)
        const v=d*(-r*sin(a)+.135*f)
        const y=h*(f+rad*(.113*cos(a+.4)+.04*sin(3*a+2.4))+rand(-.025,.025)
          +(far?f*(.156*cos(a+angleOffset)+.054*sin(4*a+angleOffset)+.019*sin(11*a))*min(rad*3,1):0))
        next.push(pt(u,y,v))
      }
      if(prev) for(let i=0;i<n;i++) {
        const k=(i+1)%n,a=ribs[i][0]
        const hollow=min(1,max(0,1-ribs[i][1]) * 3.36)
        const c=hue.clone().multiplyScalar(ribs[i][2]*(.94+.086*sin(j*2.6))*(1-.51*hollow))
        if(j<=2) c.lerp(tint(0x607078),j===1?.82:.25)
        if(f>.78 && (rad<.23 || rndLeaf(i,j,angleOffset)>.27)) c.lerp(tint(far?0x415e34:0x718442),.81)
        quad(prev[i],prev[k],next[k],next[i],c,j<=2?.58:.89,1)
        if(far && (j>=7||j===4&&sin(a*7)>.14)) {
          const size=.79+1.19*abs(sin(a*19+angleOffset))
          trees.thicket(...next[i],size)
        }
        if(!far && (f>.71 || (f>.32 && sin(i*1.43+j*.56)>.46))) {
          trees.thicket(...next[i],max(.28,w*(.067+.044*cos(a*5.3+j))))
        }
        if(!far && f>=.83 && rad>.01 && rand()<.52) growth(next[i],rand(.06,.172)*w)
        if(!far&&f>.25&&f<.78&&sin(i*.87+j*1.56+angleOffset)>.83) {
          growth(next[i],rand(.045,.083)*w)
        }
      }
      prev=next
    }
    if(!far) for(let i=0;i<27;i++) {
      const a=rand(0,tau),r=rand(.91,1.46),size=w*rand(.074,.26)
      boulder(pt(w*cos(a)*r,rand(-.43,.18),d*sin(a)*r),size,size*rand(.58,1.4),size*.9,tint(pick(cream),.82))
    }
    function rndLeaf(i,j,phase) { return sin(i*.92+j*.6+phase) }
  }

  function arch() {
    // Sweep a closed irregular rock section over the opening so that its
    // shaded soffit remains visible in tracking and aerial camera angles.
    const pt=local(-67,70,-.79)
    const n=60, m=32
    let prior
    for(let i=0;i<=n;i++) {
      const u=(i/n-.5)*2
      const x=u*11.8
      const belly=max(0,1-pow(abs(x+.31)/3.13,2.65))
      const bottom=belly>0 ? 3.4+5.2*sqrt(belly)+rand(-.5,.49) : -2.5
      const cap=pow(max(0,1-u*u),.365)
      const top=cap*(16.7-3.25*u+2.04*sin(x*.57)+.76*cos(x*.94)+.37*cos(x*2.24))+rand(-.28,.38)
      const mid=(top+bottom)/2
      const height=(top-bottom)/2
      const depth=cap*(3.91-.81*sin(x*.5)+.67*cos(x*1.27)+rand(-.3,.32))
      const ring=[]
      for(let j=0;j<m;j++) {
        const a=tau*j/m
        const k=Math.sign(sin(a))*pow(abs(sin(a)),.64)
        const w=Math.sign(cos(a))*pow(abs(cos(a)),.54)
        const y=mid+height*k+cap*rand(-.34,.34)
        const z=-w*depth*(1.035-.18*k+.08*sin(y*1.8+x*.4)+.087*sin(x*2.76+y*.21)+.083*cos(x*1.41-y*.54)+rand(-.083,.085))
        ring.push(pt(x+u*max(0,1-y/18)*.75-.087*y+rand(-.11,.11),y,z))
      }
      if(prior) for(let j=0;j<m;j++) {
        const k=(j+1)%m
        const weathered=.1*sin(i*.44)+.095*cos(j*2.85+i*.13)
        const color=tint(pick(cream),.86+weathered+.068*sin(i*2.1))
        if(j>=m*.64 && j<m*.85) color.lerp(tint(0x435262),.72)
        if(j>=m*.125 && j<m*.38) color.lerp(tint(0x728643),rand(.55,.84))
        quad(prior[j],prior[k],ring[k],ring[j],color,.86,1)
      }
      if(cap>.44) for(let j=3;j<13;j++) {
        if((j+i)%3===0)trees.thicket(...ring[j],.63+.33*cos(i+j))
        if(rand()<.226) growth(ring[j],rand(.31,1.05))
      }
      if(cap>.30&&abs(x)>3.3&&sin(x*1.48)<-.43) {
        const p=ring[Math.floor(m*rand(.84,.99))]
        growth(p,rand(.23,.62))
      }
      if(abs(x)>5.7 && cap>.28) {
        const p=ring[Math.floor(m*rand(.83,.99))]
        const radius=rand(.31,.94)
        boulder(p,radius,radius*rand(1.21,2.7),radius*.84,tint(pick(cream),rand(.53,.92)))
      }
      prior=ring
    }
    for(const k of [-1,1]) for(let j=0;j<33;j++) {
      const r=rand(.42,1.56)
      boulder(pt(k*rand(5.2,13.2),rand(-.31,.33),rand(-5.5,5.5)),r,r*rand(.65,1.53),r*.91,tint(pick(cream),.78))
    }
  }

  // Continuous ridge-and-valley terrain. Low-frequency warping bends the
  // spurs towards the sea. Successively smaller octaves carve rock flutings.
  const mountains={position:[],index:[],rgb:[],tags:[],clr:[]}
  const clamp=(x,a=0,b=1)=>max(a,min(b,x))
  const smooth=t=>t*t*(3-2*t)
  function sample(i,j) {
    let h=Math.imul(i,0x68e31da4)+Math.imul(j,0x17f64b91)|0
    h=Math.imul(h^h>>>15,0x1b56c4e9)
    return ((h^h>>>14)>>>0)/2147483648-1
  }
  function noise(x,z) {
    const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
    return (1-v)*(sample(i,j)*(1-u)+sample(i+1,j)*u)+v*(sample(i,j+1)*(1-u)+sample(i+1,j+1)*u)
  }
  function ridge(x,z,width,depth,high,angle,peaks,near) {
    const pt=local(x,z,angle)
    const n=near?147:width<59?108:x<100?293:182
    const m=near?24:width<59?15:x<100?29:19
    const {position,index,clr}=mountains
    const shore=width<59
    const offset=position.length/3
    for(let i=0;i<=n;i++) {
      const u=i/n, a=u*2-1, ax=width*a
      const envelope=pow(max(0,1-a*a),.45)
      const base=2.7+1.9*noise(x+ax*.123,x)
      const warpX=7.2*noise(x+ax*.026,z)+2.37*noise(ax*.081,z*.2)
      const spread=depth*(.87+.26*noise(x+ax*.041,z)-.107*abs(noise(ax*.14,z*.4)))*envelope
      const block=noise(x+ax*.046,z*.14)
      const ledges=.55+.37*block
      for(let j=0;j<=m;j++) {
        const s=(j/m)*2-1
        const dx=ax+.33*noise(x+ax*.6,j*.64)*envelope
        const dz=spread*s+4.1*sin(ax*.061)+.71*warpX+1.18*noise(ax*.234,j*.47)
        const U=dx+warpX+dz*.31+noise(dx*.043+57,dz*.08)*3.6
        const V=dz+z+2.88*noise(x+dx*.042,dz*.091)
        const uu=(U/width+1)*.5
        let prominence=0
        for(const [p,w,h] of peaks) {
          const radial=Math.abs((uu-p)/w)
          const crest=Math.exp(-2.64*pow(radial,3.06))*h
          prominence+=crest*crest*crest
        }
        const profile=pow(prominence,1/3)
        const q=abs(s)
        const k=clamp(q+.05*noise(ax*.127,V*.09))
        const run=1-.38*pow(k,.79)-.62*smooth(clamp((k-ledges)*3.8))
        let rugged=0, scale=.044, strength=.70
        for(let k=0;k<5;k++) {
          const f=noise(U*scale+3.76*k,V*.52*scale-1.88*k)
          const ridge=pow(1-abs(f),2)-.44
          rugged+=strength*ridge
          scale*=2.073
          strength*=.495
        }
        const flutes=noise(U*.157,V*.037)
        const bench=smooth(clamp(.49+2.96*noise(U*.048,V*.022)))
        const modulation=.096*noise(U*.029,V*.038)+.144*rugged+.053*flutes
        let cap=.178+profile*(.647+.195*bench+.076*block)+modulation
        if(!near && !shore) {
          // A lower saddle over the western anchorage preserves open sky
          // between the two principal spurs.
          const west=x+dx*cos(angle)+dz*sin(angle)
          cap*=.997-.38*Math.exp(-((west+.62*z-27)**2)/1060)
        }
        const foot=max(.35,base*(near?2.56:shore?.92:1.16)+
          (near?3.2:shore?1.65:1.42)*noise(x+ax*.062,z+V*.042)+1.1*noise(ax*.243,z*.33))
        const toe=1.-smooth(clamp((k-.75)*4))
        const y0=(foot+high*cap*(.083*toe+.96*run))*envelope
        const ground=y0-(1-smooth(clamp((1-q)*m*.65)))*(foot+3.3)
        const p=pt(dx,ground,dz)
        position.push(...p)
        clr.push([rugged+.34*flutes,near,noise(U*.119,V*.124),shore,noise(U*.057,V*.061),q,bench])
        if(i&&j) {
          const k=offset+i*(m+1)+j
          const l=k-m-1
          if((i+j)%2===0) index.push(l-1,l,k,l-1,k,k-1)
          else index.push(l-1,l,k-1,l,k,k-1)
        }
        if(near && j>0 && j<m && ground>3 && (rugged<.15||q<.47) && rand()<.103) {
          growth(p,rand(.58,2.08))
        }
        if(shore&&j>0&&j<=m*.63&&ground>1.84&&rand()<.055) {
          growth(p,rand(.55,1.63))
        }
        if(near&&j===1&&rand()<.51) {
          boulder(p,rand(.97,2.41),rand(1.5,4.6),rand(1.32,2.75),tint(pick(cream),rand(.62,1.1)))
        }
      }
    }
  }
  function relief() {
    const {position,index,clr,rgb,tags}=mountains
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
    g.setIndex(index)
    g.computeVertexNormals()
    const n=g.attributes.normal
    for(let i=0;i<n.count;i++) {
      const [spine,near,vegetation,shore,patch,q,bench]=clr[i],height=position[3*i+1]+10
      const escarpment=1-smooth(clamp((n.getY(i)-.345)/.473))
      const lowerCliff=1-smooth(clamp((height-1.09+vegetation*3.54+patch*3.18+(near?-2:0))*.39))
      const rock=clamp(max(escarpment,lowerCliff)+vegetation*.31+patch*.23+.12*spine)
      const slope=clamp(n.getX(i)*.65+.57*n.getY(i)+.36)
      const exposed=tint(near?0xe3bd93:0xc6b296,.53+.74*slope)
      const forest=tint(near?0x47652f:shore?0x36592e:0x345a3f,.76+.38*vegetation+.16*patch)
      const shade=clamp(.49+.57*spine+.41*slope+.15*bench+.093*patch,.28,1.28)
      if(height>2.4&&q<.99&&(rock<.67||q<.14||n.getY(i)>.29&&patch>.47)) {
        const x=position[i*3],z=position[i*3+2],f=sample(i,871)
        const stand=noise(x*.123,z*.166)
        if((near||shore||z<198||q<.17)&&f<(shore?.82:.37)+.86*stand) {
          const r=(shore?1.07:near?1.27:1.73)*(.98+.37*sample(i,325)+.41*stand)
          trees.thicket(x,height+sea,z,r)
        }
      }
      const col=forest.lerp(exposed,rock).multiplyScalar(shade)
      rgb.push(col.r,col.g,col.b)
      tags.push(6,Math.floor(rock*255))
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
    g.setAttribute('estate',new THREE.Uint8BufferAttribute(tags,2))
    soften(g,[])
    g.computeBoundingSphere()
    const mesh=new THREE.Mesh(g,stone)
    mesh.name='Appennino'
    root.add(mesh)
  }
  ridge(-120,34,63,34,43,-1.22,[[.17,.47,.97],[.52,.28,.69],[.72,.24,.38]],true)
  stack(-99,62,10,17,8,.22,-.3)
  stack(-91,68,5,8.3,4.2,.39,-.3)
  batch('Western cape')

  arch()
  stack(-46,92,9.4,28,6.8,.35,-.33)
  stack(-38,94,4.6,12,4.8,.35,-.35)
  stack(-31,97,2.9,5,3.2)
  batch('Arco naturale')

  stack(79,87,8.1,16.6,5.6,-.31,.33)
  stack(90,88,5.3,10.9,4.6,.18,.26)
  stack(100,84,3.1,3.9,2.4,.2,.17)
  batch('I gemelli')

  ridge(381,43,65,37,42,1.16,[[.16,.34,.47],[.51,.36,.8],[.81,.42,.99]],true)
  stack(344,71,14,22,8.6,.2,.32)
  stack(328,83,8.2,11.6,5,.21,.35)
  batch('Eastern cape')

  // A broken front of partly drowned limestone benches separates the
  // evergreen spurs from the long mountain silhouettes behind them.
  for(const p of [
    [-100,94,16,19,9,.61,-.29],[-29,135,12,14,7,.31,.19],
    [-17,148,15,21,9,.7,-.04],[8,146,14,9,8,.22,.23],
    [53,142,20,12,8,-.38,.21],[122,168,15,9,8,-.26,-.16],
    [158,172,16,18,11,.46,-.06],[296,127,15,17,9,-.38,-.28]
  ])stack(...p,true)
  batch('Drowned limestone benches')

  ridge(-74,167,128,39,40,-.12,[[.11,.37,.72],[.39,.32,.89],[.61,.30,.55],[.83,.17,.28]],false)
  ridge(19,226,142,49,53,.16,[[.16,.28,.67],[.40,.31,.58],[.54,.12,.72],[.68,.32,.46]],false)
  ridge(43,148,42,19,14,-.31,[[.12,.27,.52],[.51,.29,.81],[.83,.31,.55]],false)
  ridge(177,246,114,34,41,-.08,[[.28,.32,.52],[.61,.26,.58],[.77,.23,.77]],false)
  ridge(307,166,106,39,44,.24,[[.23,.22,.31],[.56,.38,.91],[.84,.24,.75]],false)
  ridge(142,151,25.7,13,12.2,.31,[[.17,.33,.37],[.46,.28,.91],[.68,.32,.51],[.82,.22,.36]],false)
  batch('Outer islands')
  relief()
  trees.finish()
  ico.dispose()
  return root
}
