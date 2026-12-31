import * as THREE from 'three'
import {createCanopies} from './canopies.js'

export const coastData={ready:null,maps:null}

// The town is built in small strips so the camera and the key light can each
// cull their own part of the coast. All stonework, foliage and paint is baked
// into vertex colours, including contact shading below eaves and tree crowns.
export function createCoast(scene) {
  const root = new THREE.Group()
  root.name = 'Riviera village'
  scene.add(root)

  let seed = 671323
  const rnd = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296)
  const range = (a,b) => a + rnd()*(b-a)
  const pick = arr => arr[Math.floor(rnd()*arr.length)]
  const { PI, sin, cos, floor, abs, max, min } = Math
  const clamp = t => max(0,min(1,t))
  function smooth(a,b,v) {
    const t=clamp((v-a)/(b-a))
    return t*t*(3-2*t)
  }
  const palette = new Map()
  function color(hex) {
    if (typeof hex !== 'number') return hex
    if (!palette.has(hex)) palette.set(hex, new THREE.Color(hex).toArray())
    return palette.get(hex)
  }
  function shade(hex,s=1) {
    const c = color(hex)
    return [c[0]*s,c[1]*s,c[2]*s]
  }
  function mix(a,b,f) {
    const c=color(a), d=color(b)
    return c.map((v,i)=>v*(1-f)+d[i]*f)
  }

  const batches = new Map()
  const highlands={points:new WeakMap(),pos:[],index:[]}
  const field=gardenMap()
  const atmosphere=scene.userData.terrainWeather??={value:new THREE.Vector4()}
  const trees=createCanopies(root,true,atmosphere,coastHaze)
  let pos,rgb,tags,rounds,kind=0,glow=0
  function chunk(x,depth=0) {
    const id = depth>=100 ? 'far' : (depth<18?'lane':'hill') + floor(x/(depth<18 ? 32:70))
    if (!batches.has(id)) batches.set(id,{pos:[],rgb:[],tags:[],rounds:[],near:depth<18})
    ;({pos,rgb,tags,rounds}=batches.get(id))
  }
  function vertex(p,c,s) {
    if(kind===6) {
      if(!highlands.points.has(p)) {
        highlands.points.set(p,highlands.pos.length/3)
        highlands.pos.push(...p)
      }
      highlands.index.push(highlands.points.get(p))
      return
    }
    pos.push(p[0],p[1],p[2]); tags.push(kind,glow)
    rgb.push(c[0]*s,c[1]*s,c[2]*s)
  }
  function tri(a,b,c,hex,sa=1,sb=sa,sc=sa) {
    const col = color(hex)
    vertex(a,col,sa); vertex(b,col,sb); vertex(c,col,sc)
  }
  function quad(a,b,c,d,hex,bottom=1,top=bottom) {
    const col=color(hex)
    vertex(a,col,bottom); vertex(b,col,bottom); vertex(c,col,top)
    vertex(a,col,bottom); vertex(c,col,top); vertex(d,col,top)
  }
  let bx=0,by=0,bz=0,cs=1,sn=0
  function local(x=0,y=0,z=0,yaw=0) {
    bx=x; by=y; bz=z; cs=cos(yaw); sn=sin(yaw)
  }
  function pt(x,y,z) {
    return [bx+x*cs+z*sn,by+y,bz+z*cs-x*sn]
  }
  function panel(x,y,z,w,h,col,bot=1,top=bot) {
    quad(pt(x-w/2,y,z),pt(x+w/2,y,z),pt(x+w/2,y+h,z),pt(x-w/2,y+h,z),col,bot,top)
  }
  function box(x,y,z,w,h,d,col,bot=1,top=bot) {
    const a=pt(x-w/2,y,z+d/2), b=pt(x+w/2,y,z+d/2)
    const c=pt(x+w/2,y,z-d/2), e=pt(x-w/2,y,z-d/2)
    const A=pt(x-w/2,y+h,z+d/2), B=pt(x+w/2,y+h,z+d/2)
    const C=pt(x+w/2,y+h,z-d/2), E=pt(x-w/2,y+h,z-d/2)
    quad(a,b,B,A,col,bot,top)
    quad(b,c,C,B,col,bot,top)
    quad(c,e,E,C,col,bot,top)
    quad(e,a,A,E,col,bot,top)
    quad(A,B,C,E,col,top)
    quad(e,c,b,a,col,bot*.78)
  }
  const shapes=[0,1].map(n=>{
    const geo=new THREE.IcosahedronGeometry(1,n)
    const array=geo.getAttribute('position').array
    geo.dispose()
    return array
  })
  // A lobed branch tip, with a drooping underside and an asymmetric crest.
  // It is only used to feather the outline of larger umbrella pines.
  const sprig=[]
  for(let i=0;i<5;i++) {
    const a=i*PI*.4,b=a+PI*.4
    const p=[cos(a),.14*sin(a*2),-sin(a)],q=[cos(b),.14*sin(b*2),-sin(b)]
    sprig.push(...p,...q,.32,1,.11,...q,...p,-.28,-.66,.12)
  }
  // Irregular clumps with a shaded underside, for both rocks and leaves.
  function clump(x,y,z,w,h,d,col,detail=0,jag=.1,accent=true) {
    const was=kind, center=pt(x,y,z)
    kind=center[1]<-1.2 ? 4:3
    if(kind===3 && w>.34) field.stamp(center[0],center[1]+h*.65,center[2],w*.79,d*.79)
    const close=kind===3 && w>1.4 && center[2]>-39 && center[0]>-4&&center[0]<288
    const v=!accent&&kind===3?sprig:shapes[close?1:detail], c=color(col)
    const foliage=kind===3&&accent&&center[1]<36&&w>.071
    const near=center[0]>-15&&center[0]<283&&center[2]>-29
    if(foliage) {
      if(w>.28 || near) trees.crown(...center,w,h,d,c,near&&w>.19)
      w*=.816;h*=.792;d*=.815
    }
    if(kind===3) rounds.push([pos.length,v.length,...center,w,h,d,.69])
    if(kind===3) jag*=.91
    const spin=range(-PI,PI), a=cos(spin), b=sin(spin)
    for (let i=0;i<v.length;i+=3) {
      const u=v[i]*a+v[i+2]*b, k=v[i+1], l=v[i+2]*a-v[i]*b
      const r=1+jag*(sin(9*u+12*k-4*l)+.49*cos(19*l+spin+7*k))
      const wind=kind===3?.13*k:0
      vertex(pt(x+(u*r+wind)*w,y+k*h*r,z+l*d*r),c,.694+.457*k+.085*u+.068*l)
    }
    if(accent&&kind===3&&center[2]+d<-4.5&&((near&&w>.27)||(w>1.23&&center[2]>-110))) {
      // Split the skyline of each large crown into sunlit leaf clusters.
      // Preserve the lot sequence with a local random stream.
      const restore=seed
      const tufts=near?(w>1.21 ? 3 : center[2]>-12 ? 1 : 0):0
      for(let i=0;i<tufts;i++) {
        const t=i*2.4+spin
        const ny=range(-.38,.94),nx=cos(t)*Math.sqrt(1-ny*ny),nz=sin(t)*Math.sqrt(1-ny*ny)
        const scale=near?range(.199,.392):range(.29,.53)
        clump(x+(nx*.878+ny*.179)*w,y+ny*h*.94,z+nz*d*.88,w*scale,h*scale*1.17,d*scale,
              shade(c,range(.77,1.43)+ny*.24),0,.216,false)
      }
      seed=restore
    }
    kind=was
  }
  function trunk(a,b,r1,r2,col,n=5) {
    const dir=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    const u=new THREE.Vector3(0,0,1).cross(dir).normalize()
    const v=dir.clone().cross(u)
    function offset(p,r,t) {
      const f=cos(t)*r,g=sin(t)*r
      return [p[0]+f*u.x+g*v.x,p[1]+f*u.y+g*v.y,p[2]+f*u.z+g*v.z]
    }
    let p=offset(a,r1,0), q=offset(b,r2,0)
    for(let i=1;i<=n;i++) {
      const t=i*2*PI/n, p2=offset(a,r1,t),q2=offset(b,r2,t)
      quad(p,p2,q2,q,col,.88,1)
      p=p2; q=q2
    }
  }

  const edge=x=>3.14+71.86*smooth(65,117,x)*(1-smooth(140,188,x))
  function hash(x,z) {
    let h = Math.imul(x,374761393)+Math.imul(z,668265263)
    h=Math.imul(h^h>>>13,1274126177)
    return ((h^h>>>16)>>>0)/2147483648-1
  }
  function noise(x,z) {
    const i=floor(x), j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j)
    return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j)) +
      v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
  }
  function elevation(x,d) {
    const t=d-edge(x)
    const valley = smooth(80,160,d)
    const rise=.40+.10*sin(.046*x)+.05*sin(.079*x-1)
    const foothill = max(0,t-5.6)*rise + min(3,max(0,t-1))*.145
      + smooth(5,50,t)*(noise(x*.074,t*.081)*4+noise(x*.17,t*.14)*1.35)
    const bend=noise(x*.014,d*.019)*7.4
    const folds=1-abs(noise((x-.34*d+bend)*.027,d*.034))
    const terrace=smooth(-.24,.317,noise((x+bend)*.035,d*.021))
    const ridge=18+d*.094+noise((x+bend)*.0117,d*.013)*21+
      noise((x-bend)*.031,d*.026)*11+noise(x*.061,d*.047)*4.9+
      22*abs(sin(x*.014+d*.021))*smooth(110,210,d)+13*folds*folds+
      16*terrace+5.1*noise(x*.129,d*.097)+1.83*noise(x*.32,d*.179)
    return foothill*(1-valley)+ridge*valley
  }
  // Keep the innermost contour level with the road. Further inland switch
  // from coast-following contours to Cartesian ones so peaks stay broad.
  const depths=[-14,-9.5,-8,-6,-5.6,-3.6,-2.3,-1.7,0,1.05,2.1,3.1,5.7,8.5,11,14,17,20,23,26,30,34,38,42,48,54,61,69,78,89,102,117,135,155,177,202,230,261,295,333,375,420,470,525,585]
  function contour(x) {
    const shift=edge(x)
    return depths.map((t,i)=>{
      if(t<0) {
        const face=.42+.36*sin(x*.73+t*.1)+.13*sin(x*2.11)
        const bed=sin(x*.43+t*.06)*.54+sin(x*.07-t*.126)*.53
        const cut=.39+noise(x*.37,t*.17)*.34+noise(x*.086,t*.087)*.47
        return [x,t+range(-.15,.15)+bed,-shift+min(shift-3.15,(2-t*.15)*face)-max(.02,cut)]
      }
      const d=t + shift*(1-smooth(20,160,t)) + (t>2?range(-1,1)*min(t*.07,4)*(1-.57*smooth(42,85,t)):0)
      const u=x+range(-1,1)*min(t*.056,1)
      return [u,elevation(u,d),-d]
    })
  }
  // Scatter trees on the triangles themselves, including the back of the
  // inlet where an analytic height approximation can miss a steep face.
  const sites=new Map()
  function strip(a,b,c) {
    if(a[0]<-176||a[0]>451||a[2]<-140) return
    const x0=floor(min(a[0],b[0],c[0])/12),x1=floor(max(a[0],b[0],c[0])/12)
    const z0=floor(min(a[2],b[2],c[2])/12),z1=floor(max(a[2],b[2],c[2])/12)
    for(let k=x0;k<=x1;k++) for(let j=z0;j<=z1;j++) {
      const key=k+j*1024
      if(!sites.has(key)) sites.set(key,[])
      sites.get(key).push(a,b,c)
    }
  }
  function ground(x,d) {
    const data=sites.get(floor(x/12)+1024*floor(-d/12))
    if(data) for(let i=0;i<data.length;i+=3) {
      const a=data[i],b=data[i+1],c=data[i+2]
      const dx=x-a[0],dz=-d-a[2],u=b[0]-a[0],v=b[2]-a[2],s=c[0]-a[0],r=c[2]-a[2]
      const inv=1/(u*r-v*s)
      const l=(dx*r-dz*s)*inv,m=(dz*u-dx*v)*inv
      if(l>=0&&m>=0&&l+m<=1) return a[1]+l*(b[1]-a[1])+m*(c[1]-a[1])
    }
    return elevation(x,d)
  }
  let prev = contour(-785)
  for (let x=-782;x<1050;x+=x < -150 || x>415 ? 9 : 2.3) {
    const next=contour(x)
    chunk(x,30)
    for(let j=0;j<depths.length-1;j++) {
      if (j===28) chunk(x,101)
      const a=prev[j], b=next[j], c=next[j+1], d=prev[j+1]
      const t=depths[j], y=(a[1]+b[1]+c[1]+d[1])*.25
      let col
      kind=t<0?4:t>=69?6:0
      if(t<0) {
        col=shade([0x677579,0x968573,0xdbb389,0xc99b7d,0xe5c093,0xe6bb93,0xc69876,0xf5d2ac][j],range(.82,1.10))
      } else {
        const slope=max(abs(a[1]-d[1]),abs(b[1]-c[1]))/max(.1,a[2]-d[2])
        const moss=clamp(.64+noise(x*.043,t*.08)*.8-smooth(.45,.96,slope)*.85)
        col=mix(0xeeb47d,0x97ac51,moss)
        col=mix(col,mix(0x416c62,0x8da473,.5+noise(x*.024,y*.1)*.5),smooth(8,40,y))
        col=mix(col,mix(0x446377,0x99b5be,.48+noise(x*.014,t*.03)*.49),smooth(64,255,t))
        col=shade(col,range(.88,1.08))
      }
      const dark=t<0 ? .74 : t<7 ? .65 : .91
      if(rnd()<.5) {
        if(t>=0) {strip(a,b,c);strip(a,c,d)}
        tri(a,b,c,col,dark,dark,1)
        tri(a,c,d,col,dark,1,1)
      } else {
        if(t>=0) {strip(a,b,d);strip(b,c,d)}
        tri(a,b,d,col,dark,dark,1)
        tri(b,c,d,col,dark,1,1)
      }
    }
    prev=next
  }

  kind=1
  // Scattered limestone at the foot of the bay.
  for(let i=0;i<155;i++) {
    const x=range(74,180), d=edge(x),r=range(.35,3.2)
    if(d<r*3+6) continue
    chunk(x,d)
    clump(x,-10+range(-1,.25),-d+range(1,6),r,r*range(.5,1.6),r*.88,pick([0xf2c09c,0xc9ad95,0xb4876a,0xcf9968]),i%4===0?1:0,.2)
  }
  const leafy=[0x427142,0x3e6638,0x647a39,0x607d3f,0x82944d,0x7e9655]
  const canopy=[0x2c593e,0x375f40,0x45693a,0x60743a,0x4c6732]
  function pine(x,y,d,h,near) {
    local(x,y,-d,range(-.45,.45))
    const s=range(-.15,.15), wood=pick([0x875b40,0x7c5438,0x74523d])
    const a=pt(0,-.75,0),b=pt(h*(s*.43+.043),h*.342,.017*h),c=pt(h*s,h*.68,0)
    trunk(a,b,h*.024,h*.018,wood,7)
    trunk(b,c,h*.018,h*.012,wood,6)
    const n=near ? 7 : 5
    const leaf=pick(canopy)
    for(let i=0;i<n;i++) {
      const theta=i*2*PI/n+x, r=range(.173,.401)*h
      const px=h*s+cos(theta)*r,pz=sin(theta)*r*.83, py=range(.675,.908)*h-.087*cos(theta)*h
      const elbow=pt(h*s+cos(theta)*r*.72,py*.80,pz*.77)
      if(near) {
        trunk(i%2===0?b:c,elbow,h*.013,h*.008,wood)
        trunk(elbow,pt(px,py,pz),h*.008,h*.004,wood)
      } else trunk(c,pt(px,py,pz),h*.013,h*.004,wood)
      const col=shade(leaf,range(.68,1.26))
      if(near) {
        // Short, tapered lateral boughs below the main umbrella.
        const end=pt(px+.12*h*cos(theta+.93),py-.085*h,pz+.12*h*sin(theta+.93))
        trunk(elbow,end,h*.006,h*.002,wood,4)
        const restore=seed
        clump(px+.12*h*cos(theta+.93),py-.057*h,pz+.12*h*sin(theta+.93),
              h*.116,h*.067,h*.138,shade(col,.77),0,.17)
        seed=restore
      }
      clump(px,py,pz,h*.193,h*.097,h*.174,col,near?1:0,.12)
      if(near) for(let k=0;k<4;k++) {
        clump(px+range(-.14,.14)*h,py+range(-.06,.07)*h,pz+range(-.12,.12)*h,
          h*.102,h*.069,h*.107,shade(col,range(.83,1.28)))
      }
    }
    clump(h*s,h*.914,0,h*.27,h*.117,h*.235,shade(leaf,1.17),near?1:0)
    local()
  }
  function cypress(x,y,d,h) {
    const col=pick([0x25594a,0x31583b,0x2b603f,0x305d35,0x426439])
    const lean=range(-.035,.035)*h
    trees.crown(x+lean*.43,y+h*.45,-d,h*.081,h*.51,h*.081,color(col),d<32,true)
    const n=d<35 ? 7:4
    const start=pos.length
    kind=3
    field.stamp(x,y+h*.74,-d,h*.08,h*.08)
    let ring
    for(const [k,w] of [[-.17,.004],[.13,.087],[.53,.074],[.82,.043],[1,.001]]) {
      const next=[]
      for(let i=0;i<n;i++) {
        const t=i*PI*2/n+k
        const radius=h*w*range(.86,1.14)
        next.push([x+lean*k+radius*cos(t),y+h*k,-d-radius*sin(t)])
      }
      if(ring) for(let i=0;i<n;i++) {
        const j=(i+1)%n
        quad(ring[i],ring[j],next[j],next[i],col,.46+k*.60,.63+k*.65)
      }
      ring=next
    }
    rounds.push([start,pos.length-start,x+lean*.4,y+h*.31,-d,h*.096,h*.89,h*.096,.87])
    if(d<23 && d-h*.113>4.19 && x>-8&&x<280) {
      const restore=seed
      for(let i=0;i<10;i++) {
        const t=range(.15,.86),a=i*2.39+x,r=(.083-.069*t*t)*h
        clump(x+lean*t+cos(a)*r*.87,y+t*h,-d+sin(a)*r*.87,r*.49,r*1.45,r*.54,
              shade(col,range(.79,1.31)),0,.14,false)
      }
      seed=restore
    }
    kind=1
  }

  const stucco=[0xe7cca9,0xd58c69,0xe7b67a,0xf1eddd,0xeac999,0xe6a88e,0xe1a853,0xd47b5c,0xeab77f,0xf3e9ce,0xe9a894,0xe5bd86,0xe4cca7,0xdce1cb]
  const brick=[0xa95538,0xbf6946,0xb35432,0x9e4931,0xb35431,0xb86139,0x9a583a]
  const shutters=[0x1c5c52,0x175650,0x40756b,0x34747c,0x345166,0x398376,0x406944,0x466347]
  const iron=0x303d3e, plaster=0xffe8c0
  const flowers=[0xfa3b55,0xff6475,0xf6357c,0xf8c340,0xfff6c3,0xe83055]
  function balcony(x,y,z,w,bloom) {
    box(x,y-.13,z+.39,w,.15,.89,plaster,.78,1)
    box(x,y+.78,z+.79,w,.058,.048,iron)
    for(let i=-1;i<=1;i+=2) box(x+i*(w-.04)/2,y+.78,z+.395,.048,.058,.79,iron)
    const n=Math.ceil(w/.21)
    for(let i=0;i<=n;i++) panel(x+(i/n-.5)*(w-.04),y,z+.8,.036,.79,iron)
    if (bloom) {
      box(x,y+.52,z+.83,w*.62,.24,.26,0xc25833)
      const col=pick(flowers)
      for(let i=0;i<7;i++) {
        const dx=x+range(-.3,.3)*w
        clump(dx,y+.79,z+.84,.225,.158,.17,pick(leafy))
        clump(dx-.04,y+range(.8,.95),z+.94,.122,.122,.1,col)
      }
    }
  }
  function entryLight(x,y,paint) {
    field.light(pt(x,y,.35),3.36,.97)
    // Small bronze lanterns below the lintels. Their panes share the same
    // lighting uniform as the rooms and therefore appear in wet reflections.
    panel(x-.05,y-.096,.026,.32,.32,paint,.87,.58)
    box(x,y,.046,.097,.26,.071,iron)
    box(x,y+.237,.196,.044,.043,.37,iron)
    box(x,y+.146,.316,.236,.048,.218,iron)
    kind=5; glow=249
    box(x,y-.086,.316,.153,.227,.153,0xffcf86,.92,.65)
    kind=1; glow=0
    box(x,y-.134,.316,.198,.043,.211,iron)
    for(const k of [-1,1]) box(x+k*.082,y-.108,.397,.017,.271,.019,iron)
  }
  function facade(w,h,floors,paint,green,lod,front,hasAwning) {
    const n=max(2,Math.round(w/2.55))
    const gap=w/n, tw=min(.99,gap*.39)
    const step=h/floors, glass=pick([0x254454,0x2d4850,0x203d43,0x274450])
    const shop=front&&lod===0&&hasAwning
    const balconyFloor=front&&lod===0&&floors>=2?1:0
    const index=floor(rnd()*n)
    if (lod<2) {
      panel(0,h-.63,.004,w,.42,paint,.97,.36)
      panel(0,.14,.004,w,.56,paint,.48,.87)
    }
    if(shop) panel(-.19,.16,.006,w-.58,2.5,paint,.85,.43)
    for(let f=0;f<floors;f++) {
      for(let i=0;i<n;i++) {
        const x=gap*(i-(n-1)/2)
        const isBalcony=balconyFloor>0&&f===balconyFloor&&index===i
        const door=front&&f===0&&(i===0||shop)
        const y=f*step+(door||isBalcony ? .12 : .86)
        const wh=(f+1)*step-y-.65
        const ww=door?tw*1.34:tw
        const z=.043
        if(lod<2) panel(x,y-.07,z*.5,ww+.24,wh+.2,plaster,.98,.79)
        if(lod===0 && !door) panel(x-.055,y-.188,.009,ww+.35,.115,paint,.77,.47)
        if(!door||shop) {
          kind=5
          const room=.5+.5*hash(floor(bx*3.78+i*1.86),floor(bz*2.13+f*6.79))
          glow=room>.39 ? 105+room*145 : 12
        }
        panel(x,y,z,ww,wh,door&&!shop?green:glass,1.16,.59)
        if(glow) {
          if(front&&f===0&&glow>24) field.light(pt(x,y+.43*wh,.26),shop?3.7:2.76,glow/417)
          tags[tags.length-7]*=.68; tags[tags.length-3]*=.68; tags[tags.length-1]*=.68
        }
        kind=1; glow=0
        if(lod===1 && (!door||shop)) {
          panel(x,y,z+.01,.068,wh,plaster,.79,.87)
          panel(x,y+wh*.63,z+.017,ww,.052,plaster,.75,.92)
          panel(x,y-.114,z+.044,ww+.31,.089,plaster,.54,1.04)
          panel(x-.077,y-.272,.014,ww+.34,.146,paint,.92,.49)
          panel(x,y+wh-.123,z+.025,ww+.12,.145,glass,.72,.26)
        }
        if(lod===2&&front&&!door) {
          panel(x,y-.094,z+.02,ww+.19,.088,plaster,.61,.97)
          panel(x,y+wh*.56,z+.008,ww,.061,plaster,.6,.83)
        }
        if(lod===1&&door&&!shop) {
          panel(x,y+.06,z+.014,.059,wh-.06,0x432d22)
          panel(x,y+wh+.06,.04,ww+.44,.183,plaster,.44,1.)
          panel(x,y+wh-.23,.05,ww,.23,green,1.,.27)
          box(x,y-.21,.16,ww+.4,.2,.37,plaster,.47,.93)
        }
        if(lod===0 && door && !shop) {
          box(x,y-.14,.1,ww+.26,.18,.28,plaster)
          entryLight(x+ww*.5+.253,y+wh*.772,paint)
          for(const k of [-1,1]) {
            for(const [off,height] of [[.15,.47],[.77,wh-.97]]) {
              panel(x+k*ww*.23,y+off,z+.01,ww*.35,height,green,.52,.55)
              panel(x+k*ww*.23,y+off+.036,z+.02,ww*.32,height-.085,green,1.24,.79)
            }
            box(x+.086*k,y+1.08,.066,.049,.17,.067,0xe7b753)
          }
          panel(x,y,z+.014,.022,wh,green,.33,.38)
          panel(x-.17,y+wh+.075,z+.005,ww+.4,.2,paint,.71,.47)
          box(x,y+wh+.11,.125,ww+.42,.19,.34,plaster)
        } else if(lod===0) {
          panel(x,y+.035,z+.01,.057,wh-.07,plaster,.94,.76)
          panel(x,y+wh*.63,z+.013,ww,.057,plaster)
          // Projecting lintels and a small occlusion band in the stucco.
          panel(x,y+wh-.052,z+.018,ww+.16,.12,glass,.59,.24)
          box(x,y+wh+.08,z+.051,ww+.32,.11,.16,plaster)
          if(!door) box(x,y-.094,z+.07,ww+.28,.117,.23,plaster)
        }
        if(!door && (lod<=1 || (front&&rnd()<.5))) {
          for(const sign of [-1,1]) {
            const u=x+sign*(ww*.76+.065), sh=ww*.44
            if(lod===0) {
              panel(u-.058,y-.11,.017,sh+.03,wh+.095,paint,.58,.76)
              box(u,y,.072,sh,wh,.095,green,.73,1)
              if(front) for(let k=0;k<7;k++) panel(u,y+.12+k*(wh-.25)/7,.124,sh-.09,.035,green,.43,.5)
            } else panel(u,y,.037,sh,wh,green,.82,1)
          }
        }
        if(isBalcony) {
          panel(x-.079,y-.51,.011,gap*.91,.41,paint,.97,.42)
          balcony(x,y,0,gap*.86,true)
        }
      }
    }
    if(shop) {
      const cloth=pick([0xde462c,0x319282,0xe79c33])
      for(let i=1;i<n;i++) entryLight((i-n*.5)*gap,1.81,paint)
      const count=n*6-1
      for(let i=0;i<count;i++) {
        const u=(i/count-.5)*(w-.5), v=u+(w-.5)/count
        const c=i%2?plaster:cloth
        quad(pt(u,2.25,1.25),pt(v,2.25,1.25),pt(v,2.85,.02),pt(u,2.85,.02),c)
        panel((u+v)/2,2.12,1.25,v-u,.13,c,.9,.71)
        for(let s=0;s<6;s++) {
          const a=PI*(1+s/6),b=a+PI/6,r=(v-u)*.5,m=(v+u)*.5
          tri(pt(m,2.12,1.25),pt(m+r*cos(a),2.12+.078*sin(a),1.25),
              pt(m+r*cos(b),2.12+.078*sin(b),1.25),c,.9,.92,.88)
        }
      }
    }
  }

  // Climbing flowers cascade over the sunnier corners and shop facades.
  function vine(x,h,length,w) {
    const blossom=pick([0xed3674,0xed4274,0xfe4a38,0xff5a84])
    const side=x<0?1:-1
    for(let i=0;i<14;i++) {
      const v=i/13
      const k=x+range(-.16,.14)+side*.18*cos(v*3.25)
      const py=h-v*length, depth=range(.22,.49),r=range(.22,.45)
      clump(k,py,depth,r,r*1.2,r,pick(leafy))
      if(rnd()<.63) clump(k,py,depth+.19,r*.57,r*.79,r*.69,blossom)
    }
    for(let i=0;i<21;i++) {
      const v=i/20
      const k=x+side*w*v
      const py=h+range(-.28,.15)+.18*sin(v*10)
      const depth=range(.22,.42), r=range(.29,.54)*(1-v*.5)
      clump(k,py,depth,r,r*1.18,r,pick(leafy))
      for(let j=0;j<3;j++) {
        clump(k+range(-r*.61,r*.61),py+range(-r*.5,r*.56),depth+r*.82,
              r*.45,r*.65,r*.42,shade(blossom,range(.85,1.29)))
      }
    }
  }
  const gardens=[]
  function hillsideTerrace(w,h,storey,lod) {
    const saved=seed
    // Cut into the incline so the upper houses have a level garden and
    // a small stone parapet instead of a bare plaster foundation.
    const depth=range(.82,1.39),wall=pick([0xb69f81,0xb19c7e,0xa5967d,0xb6a894])
    const width=w+range(.22,.55)
    kind=7
    box(0,-3.17,depth*.5,width,3.187,depth,wall,.36,.98)
    panel(.05,-.388,depth+.015,width-.15,.39,wall,.97,.41)
    kind=1
    box(0,-.097,depth,width+.16,.128,.25,plaster,.57,.91)
    if(lod===1||rnd()>.27) {
      const center=width*.165,length=width*.606
      box(center,.043,depth-.035,length,.43,.191,wall,.73,1)
      box(center,.477,depth-.035,length+.095,.079,.24,plaster,.56,.91)
      const leaf=pick(leafy),bloom=pick(flowers)
      for(let j=0;j<6;j++){
        const x=center+length*range(-.43,.43),p=pt(x,.37,depth-.283)
        trees.thicket(...p,range(.29,.57))
        if(lod===1 && j%2===0)clump(x,.818,depth-.064,.195,.111,.154,bloom,0,.23)
      }
      clump(center+length*.44,.49,depth-.257,.406,.65,.37,leaf,0,.16)
    }
    if(sin(bx*1.43)>.01) {
      const center=range(-.22,.21)*w
      const length=w*range(.365,.637)
      const y=h-.528
      const cloth=pick([0x91654d,0x3d6e62,0xb15336,0xa3643c,0x617368])
      for(let j=0;j<9;j++) {
        const a=center+length*(j/9-.5),b=a+length/9
        const shade=j%2?0xe8ddbb:cloth
        quad(pt(a,y-.425,.91),pt(b,y-.425,.91),pt(b,y,.09),pt(a,y,.09),shade,.98,.72)
        panel(.5*(a+b),y-.56,.911,b-a,.141,shade,.77,.94)
      }
      panel(center-.085,y-.966,.007,length+.214,.923,wall,.85,.48)
    }
    if(lod===1 && cos(bx*.43)<.54) {
      const span=range(.42,.67)*w,y=storey+.285
      const center=w*range(-.131,.112)
      box(center,y,.442,span,.109,.85,plaster,.57,.94)
      panel(center-.14,y-.474,.006,span,.487,wall,.92,.46)
      box(center,y+.79,.83,span,.052,.053,iron)
      const count=Math.ceil(span/.24)
      for(let i=0;i<=count;i++)panel(center+span*(i/count-.5),y,.83,.039,.79,iron)
      const bloom=pick(flowers)
      box(center,y+.54,.853,span*.6,.22,.207,0xac522f,.63,.91)
      for(let j=0;j<6;j++){
        const x=center+span*(j-2.5)*.104
        clump(x,y+.797,.82,.236,.202,.184,pick(leafy),0,.23)
        if(j%2)clump(x,y+.96,.921,.16,.14,.142,bloom)
      }
    }
    seed=saved
  }
  function villa(x,d,w,depth,floors,yaw,lod) {
    if(lod===0) gardens.push([x,w])
    const y=elevation(x,d-depth*.5)+.12
    chunk(x,d)
    local(x,y,-d,yaw)
    const f=range(2.85,3.3), h=floors*f
    const paint=pick(stucco), tile=pick(brick), green=pick(shutters)
    box(0,-3.6,0,w,3.7,depth,0xc9a282,.57,.97)
    box(0,0,0,w,h,depth,paint,.79,1)
    const W=w/2+.32, D=depth/2+.27
    const ridge=range(.06,.85)*W, lift=D*range(.31,.52)
    field.stamp(x,y+h,-d,W-.21,D-.19,true,yaw,lift)
    const a=pt(-W,h,D), b=pt(W,h,D), c=pt(W,h,-D), e=pt(-W,h,-D)
    const left=pt(-ridge,h+lift,0),right=pt(ridge,h+lift,0)
    if(lod===2) {
      box(0,h-.173,0,w+.49,.177,depth+.48,tile,.38,.73)
      panel(0,h-.567,depth*.5+.013,w,.418,paint,.91,.42)
      if(sin(3.21*x)>.13) {
        const u=ridge*.8*sin(x*7.53)
        box(u,h+lift-.73,-.27,.56,1.42,.6,paint,.44,.99)
        box(u,h+lift+.67,-.27,.77,.195,.76,tile,.54,1.)
      }
    }
    if(lod<2) {
      box(0,h-.38,0,w+.17,.32,depth+.17,plaster,.7,1)
      box(0,h-.17,0,w+.64,.17,depth+.54,tile,.49,.84)
      box(0,h+lift-.07,0,ridge*2+.1,.135,.22,tile)
      const u=w*range(-.38,.38)
      box(u,h-.35,-.62,.5,lift+1.08,.59,paint)
      box(u,h+lift+.59,-.62,.69,.18,.74,tile,.7,.95)
    }
    if(lod===0) {
      kind=2
      // Subtle terra-cotta ribs run down the front pitch.
      const n=Math.ceil(w/.22)
      for(let i=0;i<n;i++) {
        const u=(i/n-.5)*2,v=((i+1)/n-.5)*2
        quad(pt(u*W,h,D),pt(v*W,h,D),pt(v*ridge,h+lift,0),pt(u*ridge,h+lift,0),tile,range(.82,.96),range(.96,1.08))
      }
      kind=1
      box(0,0,0,w+.18,.28,depth+.18,plaster,.82,1)
      for(let i=1;i<floors;i++) box(0,i*f-.12,0,w+.13,.1,depth+.14,plaster)
    } else {kind=2; quad(a,b,right,left,tile,.86,1.08)}
    kind=2
    tri(b,c,right,tile,.82,.82,1)
    quad(c,e,left,right,tile,.8,1)
    tri(e,a,left,tile,.82,.82,1)
    kind=1
    const front=pt(0,0,depth/2), sideA=pt(w/2,0,0), sideB=pt(-w/2,0,0)
    local(...front,yaw)
    facade(w,h,floors,paint,green,lod,true,rnd()<.35)
    if(lod>0&&x>-91&&x<342) hillsideTerrace(w,h,f,lod)
    if(lod===1) {
      for(let i=1;i<floors;i++) {
        panel(-.032,i*f-.174,.015,w,.132,paint,.94,.62)
        panel(0,i*f-.086,.043,w,.097,plaster,.67,1.)
      }
    }
    if(lod===0) {
      box(0,-3,.92,w+.44,3.06,1.9,0xdcb891,.47,.95)
      box(0,-3,2,w+.7,2.83,.24,0xeed0a4,.57,1)
      box(0,-3,2.24,w+.85,2.65,.24,0xdab690,.57,.84)
      box(0,-.4,2.24,w+.89,.066,.295,plaster)
      // Thin mortar joints divide the broad limestone treads.
      for(let j=0;j<3;j++) {
        const count=Math.round(w/.89)
        const width=w+.46+j*.17
        for(let i=1;i<count;i++) {
          const u=((i+.39*(j%2))/count-.5)*width
          const y=[.064,-.15,-.332][j],z=[1.907,2.15,2.388][j]
          quad(pt(u-.005,y,z),pt(u+.005,y,z),pt(u+.005,y,z-.247),pt(u-.005,y,z-.247),0xb8977b)
        }
      }
      box(0,-.21,2,w+.74,.058,.299,plaster)
      box(0,-.04,1.76,w+.57,.102,.29,plaster)
      // Narrow bands under the nosings let the steps read at riding speed.
      for(let k=0;k<3;k++) {
        panel(0,-.12-k*.18,1.882+.245*k,w+.38+.18*k,.087,0xc89c7c,1,.48)
      }
      const which=sin(x)>.15 ? 1 : -1
      const vineSeed=seed
      if(sin(.61*x)<.14) {
        vine(w*which*.49,f-.23,2.3,w*range(.44,.88))
      }
      if(cos(.81*x)<-.34) {
        vine(-w*which*.49,h-.37,range(2.8,4.2),w*range(.23,.65))
      }
      seed=vineSeed
      for(const u of [-1,1]) {
        if(sin(x*1.66+u)<-.5) continue
        const px=u*(w/2-.09)
        box(px,.06,1.2,.515,.56,.55,0xc96137,.6,.97)
        const spot=pt(px,.061,1.2)
        for(let i=0;i<12;i++) {
          const a=-i*PI/6,b=a-PI/6
          tri(spot,pt(px+.71*cos(a),.061,1.2+.48*sin(a)),pt(px+.71*cos(b),.061,1.2+.48*sin(b)),0xdcb891,.14,.95,.95)
        }
        box(px,.53,1.2,.599,.13,.632,0xc96137,.78,1.04)
        panel(px,.47,1.48,.515,.07,0xc96137,.85,.46)
        panel(px,.577,1.519,.598,.022,0xffc898)
        const rseed=seed
        const size=u===which?.94:.43
        clump(px,.62+size*.94,1.2,.425,size,.441,0x467137,1)
        if(u!==which) for(let i=0;i<14;i++) clump(px+range(-.36,.34),range(.9,1.29),1.2+range(.15,.37),.11,.13,.116,0xf54a5a)
        seed=rseed
      }
    }
    const sideLod=min(2,lod+1)
    if(lod<2 || yaw<-.1) {
      local(...sideA,yaw+PI*.5)
      facade(depth,h,floors,paint,green,sideLod,false,false)
    }
    if(lod<2 || yaw>.1) {
      local(...sideB,yaw-PI*.5)
      facade(depth,h,floors,paint,green,sideLod,false,false)
    }
    local()
  }
  // Stone flights run between the seafront houses. Their landings follow
  // the actual hillside triangles rather than the analytic height function.
  const walks=[]
  function gardenSteps(cx,d,w) {
    const restore=seed
    const side=sin(cx*2.93)>.05?1:-1, x=cx+side*w*.28
    const width=range(1.08,1.46)
    walks.push([x,width])
    const first=d-4.78
    let base=ground(x,first)
    for(let j=0;j<21;j++) {
      const t=first+j*.408
      const top=max(base+.022,ground(x,t)+.115)
      const col=pick([0xcab294,0xe6ceaa,0xcfb594,0xe1c9a7,0xd3bd9c])
      box(x,base-.34,-t,width,top-base+.34,.41,col,.36,.93)
      panel(x,top-.057,-t+.207,width,.041,plaster,.61,.93)
      if(j<17) {
        box(x-side*(width*.5+.093),top-.67,-t,.193,.883,.41,0xa48c72,.42,.76)
        box(x-side*(width*.5+.093),top+.205,-t,.246,.068,.423,col,.49,1.)
      }
      base=top
    }
    for(const dz of [-3.62,.85,3.97]) {
      const z=d+dz,y=ground(cx,z),span=w*.576
      const center=x-side*(span*.5+width*.5+.22)
      box(center,y-.97,-z,span,1.45,.35,0x957c62,.31,.83)
      box(center,y+.46,-z,span+.047,.105,.42,0xcbaf8c,.51,.96)
      for(let j=0;j<5;j++) {
        const u=center+span*range(-.45,.45),t=z+range(.39,.88)
        const h=range(.29,.59)
        clump(u,ground(u,t)+h*.61,-t,h*1.32,h,h*1.16,pick(leafy),0,.16)
      }
    }
    seed=restore
  }
  // Vary lots by terrace and leave open groves between the clusters.
  for(let row=0;row<9;row++) {
    const D=10.9+row*10.3, lod=row<1?0:row<3?1:2
    for(let x=-114+range(0,7);x<390;) {
      const w=range(5.85,9.4), depth=range(5.3,7.1),cx=x+w*.5
      const d=D+range(-.47,.89), yaw=range(-.125,.125)*(1+row*.16)
      x+=w+range(1.3,3.2)
      const center=cx>93&&cx<166
      const edgeAtCorner=max(edge(cx-6),edge(cx+6),edge(cx))
      if(d<edgeAtCorner+6.7 || edgeAtCorner-edge(cx)>2.1) continue
      const distance=min(abs(cx-12),abs(cx-232),abs(cx-320),abs(cx+83),center?0:90)
      const p=(row===0?.60:row<5?.995:.8)*(1-smooth(17,53,distance)*.84)*(1-smooth(3,9,row)*.73)
      if (rnd()<p) {
        const floors=pick(row===0?[2,2,2,3]:[2,2,3,3,4])
        villa(cx,d,w,depth,floors,yaw,lod)
      } else {
        chunk(cx,d)
        const y=ground(cx,d)-.16
        if(row===0 || rnd()<.38) pine(cx,y,d,range(6,10),row===0&&cx>-23&&cx<290)
        else if(rnd()<.7) {
          for(let i=-1;i<2;i++) {
            const px=cx+i*range(1.4,2.3)
            cypress(px,ground(px,d)-.23,d,range(5.2,11))
          }
        } else clump(cx,y+1,-d,3.7,2.7,3,pick(leafy),1)
        if(row===0&&distance<42&&cx>-28&&cx<287) gardenSteps(cx,d,w)
      }
    }
  }
  // A small belfry marks the centre of each settlement.
  function belfry(x,d,high) {
    const y=elevation(x,d),yaw=.11
    chunk(x,d)
    local(x,y,-d,yaw)
    const sand=0xfad59d
    field.stamp(x,y+high,-d,2.39,2.39,true,yaw,3.8)
    box(0,-4,0,4.8,high+4,4.8,sand,.78,1)
    for(const k of [high-6,high-4,high-.33]) box(0,k,0,5.16,.32,5.16,plaster)
    for(const i of [-1,1]) for(const j of [-1,1]) {
      box(i*2.24,-1,j*2.24,.49,high+1,.49,plaster)
    }
    for(let side=0;side<4;side++) {
      local(x,y,-d,yaw+PI*.5*side)
      for(const sign of [-1,1]) {
        const X=sign*.92
        kind=5; glow=120
        panel(X,high-3.71,2.42,1.38,2.28,0x3e4a46,.9,.49)
        for(let i=0;i<9;i++) {
          const a=i*PI/9,b=(i+1)*PI/9
          tri(pt(X,high-1.43,2.42),pt(X+.69*cos(a),high-1.43+.69*sin(a),2.42),pt(X+.69*cos(b),high-1.43+.69*sin(b),2.42),0x26363a)
        }
        panel(sign*.98,high-11,2.42,.51,3.5,0x634942)
        kind=1; glow=0
      }
    }
    local(x,y,-d,yaw)
    const top=pt(0,high+6.8,0)
    for(let i=0;i<8;i++) {
      const a=i*PI/4,b=(i+1)*PI/4
      tri(pt(2.56*cos(a),high,-2.56*sin(a)),pt(2.56*cos(b),high,-2.56*sin(b)),top,0x5c9184,.83,1,1.23)
    }
    clump(0,high+6.85,0,.31,.31,.31,0xffce56)
    box(0,high+6.85,0,.098,1.32,.098,iron)
    local()
  }
  belfry(24,32,19)
  belfry(230,46,20)
  belfry(123,88,21)
  for(let j=0;j<3;j++) {
    for(let x=84;x<175;x+=10.8) {
      const center=x+range(-1,1)
      if(j===0 && abs(center-123)<7 || rnd()<.24) continue
      const d=max(94+j*8,edge(center)+10)
      villa(center,d,range(6,9),6.3,pick([2,3,3,3,4]),range(-.3,.3),j===0?1:2)
    }
  }
  // Close hedges and drifts of pink bougainvillea along the garden walls.
  for(let x=-95;x<365;x+=range(1.5,3.6)) {
    if(gardens.some(([cx,w])=>abs(cx-x)<w*.5+1.16)) continue
    const d=edge(x)+range(2.3,3.45)
    // Leave the entrance at the bottom of each stone flight open.
    const walk=walks.find(([center,width])=>abs(x-center)<width*.5+1.73)
    const hedge=walk?walk[0]+(x<walk[0]?-1:1)*(walk[1]*.5+1.75):x
    chunk(hedge,d)
    const y=elevation(hedge,d)
    if(rnd()<.14) {
      cypress(hedge,y,d+.87,range(3.6,7.2))
      continue
    }
    if(d<8 && rnd()<.26) continue
    const h=range(.78,1.85), leafyColor=pick(leafy)
    const near=d<10&&x>-23&&x<290
    clump(hedge,y+.18,-d,1.68,h,1.01,leafyColor,near?1:0,.14)
    const bloom=rnd()<.43, shadeOfBloom=pick(flowers)
    if (near) for(let j=0;j<9;j++) {
      const k=range(-1,1),s=h*(1-k*k*.57)
      const px=hedge+1.43*k, py=y+s*range(.36,.98),pz=-d+range(.31,.72)
      clump(px,py,pz,.43,.31,.39,shade(leafyColor,range(.81,1.35)))
      if(bloom) for(let f=0;f<3;f++) clump(px+range(-.21,.21),py+range(.07,.29),pz+range(.09,.26),.13,.122,.14,shade(shadeOfBloom,range(.8,1.32)))
    }
  }
  for(let i=0;i<590;i++) {
    const x=range(-147,435),d=edge(x)+range(12,90)
    if(x<65&&x>-7&&d<60 || x>195&&x<265&&d<58) continue
    const y=ground(x,d)
    if(d>90||y>34) continue
    chunk(x,d)
    if(rnd()<.31) cypress(x,y-.75,d,range(4,9))
    else clump(x,y-.48,-d,range(1.4,4.2),range(1.5,3.7),range(1.8,4.1),pick(canopy),0,.14)
  }

  // Tilt the lots and tree lines around the back of the inlet.
  for (let x=74;x<180;x+=range(2.6,4.3)) {
    const angle=Math.atan((edge(x+1)-edge(x-1))/2)
    chunk(x,26)
    local(x,0,-edge(x),angle)
    for(let j=0;j<3;j++) {
      clump(range(-1.6,1.6),range(-6,-2.1),range(-1,.21),
        range(1.2,4.3),range(2.6,4.4),range(1,2.6),pick([0xffdcab,0xc99471,0xeab784,0xdfa174]),1,.163)
    }
    local()
    const d=edge(x)+range(3,7)
    if(rnd()<.54) pine(x,elevation(x,d),d,range(5.8,8.8),false)
    else cypress(x,elevation(x,d),d,range(5.4,10))
  }
  for(let i=0;i<1050;i++) {
    const x=range(58,186),d=edge(x)+range(2,48),y=ground(x,d)
    if (d<11) continue
    chunk(x,d)
    const r=range(.9,3.5)
    if(rnd()<.103) cypress(x,y-.44,d,range(4,11))
    else clump(x,y+.1,-d,r,r*range(.7,1.4),r*1.05,pick(leafy),0,.19)
  }

  for(const [cx,w] of gardens) {
    if(cx<-26 || cx>285) continue
    const x=cx+w*.5+.88
    const open=!gardens.some(([a,b])=>a!==cx && abs(a-x)<b*.5+.5)
    if(open && sin(x*1.9)<.58) {
      chunk(x)
      const d=8.2
      cypress(x,elevation(x,d),d,range(4.7,7.1))
      for(let j=0;j<12;j++) {
        const px=x+range(-.56,.51),z=range(5.1,7.7)
        const r=range(.42,.85)
        clump(px,elevation(px,z)+.14,-z,r,r*1.25,r,pick(leafy),1,.16)
      }
    }
  }

  sites.clear()
  const mat=coastalMaterial(field.tex,scene.userData.limestone,atmosphere)
  // Share vertices across the back slopes so their ridgelines stay broken
  // while the lit and shaded sides of each spur roll continuously.
  const ranges=new THREE.BufferGeometry()
  subdivideRidges(highlands.pos,highlands.index)
  ranges.setAttribute('position',new THREE.Float32BufferAttribute(highlands.pos,3))
  ranges.setIndex(highlands.index)
  ranges.computeVertexNormals()
  const gradients=ranges.attributes.normal, rockTags=[],rockTones=[]
  for(let i=0;i<gradients.count;i++) {
    const x=highlands.pos[i*3],y=highlands.pos[i*3+1],z=highlands.pos[i*3+2]
    const scrub=noise(x*.079,z*.066), hollow=noise(x*.036,z*.052)
    const lime=clamp((.85-gradients.getY(i))*1.85+.24*scrub+.15*hollow)
    const base=mix(0x375839,0xb59d83,lime)
    if(x>-95&&x<365&&z>-218&&y>6&&y<65&&lime<.61&&hash(floor(x*3),i)<-.23+.72*scrub) {
      const size=1.61+.79*noise(x*.13,z*.071)
      trees.thicket(x,y,z,size)
      trees.thicket(x+size*.51,y-size*.093,z,size*.81)
    }
    rockTags.push(6,lime*255)
    const light=.81+.22*hollow+.12*scrub
    rockTones.push(base[0]*light,base[1]*light,base[2]*light)
  }
  ranges.setAttribute('color',new THREE.Float32BufferAttribute(rockTones,3))
  trees.finish()
  ranges.setAttribute('estate',new THREE.Uint8BufferAttribute(rockTags,2))
  soften(ranges,[])
  const rangeMesh=new THREE.Mesh(ranges,mat)
  rangeMesh.name='Riviera highlands'
  root.add(rangeMesh)
  root.userData.setLight=(level,w)=>{
    mat.userData.lamps.value=clamp(level)
    if(w) {
      const {cover=0,storm=0,rain=0,fog=0,dusk=0,night=0}=w
      atmosphere.value.set(cover,storm,rain,fog)
      mat.userData.sunSlope.value.set((.061-.133*dusk-.058*night)/.93,
        (.384-.211*dusk+.34*rain+.12*cover-.207*night)/.93)
    }
  }
  for(const [id,data] of batches) {
    if(!data.pos.length) continue
    if(!data.near) carveStone(data.pos,data.rgb,data.tags,true)
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.pos,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(data.rgb,3))
    geometry.setAttribute('estate',new THREE.Uint8BufferAttribute(data.tags,2))
    geometry.computeVertexNormals()
    soften(geometry,data.rounds)
    geometry.computeBoundingSphere()
    const mesh = new THREE.Mesh(geometry,mat)
    mesh.name='Riviera '+id
    mesh.castShadow=mesh.receiveShadow=data.near
    root.add(mesh)
    data.pos=data.rgb=data.tags=data.rounds=null
  }
  return root
}

// The distant skyline used to follow the long edges between contour lines.
// Split indexed edges once and displace their shared points across the
// prevailing fold direction. The near seam stays on the surveyed contour.
function subdivideRidges(pos,index) {
  const cache=new Map(), stride=pos.length
  function midpoint(a,b) {
    const key=Math.min(a,b)*stride+Math.max(a,b)
    if(cache.has(key))return cache.get(key)
    const i=a*3,j=b*3
    const x=(pos[i]+pos[j])*.5,y=(pos[i+1]+pos[j+1])*.5,z=(pos[i+2]+pos[j+2])*.5
    const dist=Math.hypot(pos[i]-pos[j],pos[i+2]-pos[j+2])
    const h=Math.min(4.6,.17*dist)*Math.min(1,Math.max(0,(-z-105)*.027))
    const ridge=Math.abs(Math.sin(.36*x+.196*z+Math.sin(.09*x-.113*z)))-.44
    const r=pos.length/3
    pos.push(x+.36*h*Math.cos(z*4.1),y+h*(1.39*ridge+.43*Math.sin(16*x+3.33*z)),z)
    cache.set(key,r)
    return r
  }
  const end=index.length
  for(let i=0;i<end;i+=3) {
    const a=index[i],b=index[i+1],c=index[i+2],u=midpoint(a,b),v=midpoint(b,c),w=midpoint(c,a)
    index[i+1]=u;index[i+2]=w
    index.push(u,b,v,w,v,c,u,v,w)
  }
}

// Shared world-space fracturing keeps the two sides of a new edge joined.
// Projecting ribs are bleached while the crevices retain darker minerals.
export function carveStone(pos,rgb,tags,bay=false) {
  const p=(i)=>[pos[i],pos[i+1],pos[i+2],1]
  function split(a,b) {
    const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5
    const r=Math.min(.387,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])*.19)
    const fault=y*.61+x*.094-z*.18
    const ledge=Math.sin(fault*5.28+.63*Math.cos(2*x+z))
    const fluting=Math.sin(2.17*x+1.42*z-.34*y)
    const dx=r*(.53*fluting+.49*ledge+.43*Math.sin(8.4*z+3.16*x))
    const dz=r*(.61*fluting-.59*ledge+.42*Math.cos(6.73*x-8.19*z))
    return [x+dx,y+.53*r*Math.sin(4.61*x+3.2*z-2.96*y),z+dz,.86+.26*fluting+.11*ledge]
  }
  const end=pos.length
  for(let i=0;i<end;i+=9) {
    if(tags[i/3*2]!==4 || (bay&&(pos[i]<64||pos[i]>190))) continue
    const a=p(i),b=p(i+3),c=p(i+6)
    const u=split(a,b),v=split(b,c),w=split(c,a)
    const red=(rgb[i]+rgb[i+3]+rgb[i+6])/3
    const green=(rgb[i+1]+rgb[i+4]+rgb[i+7])/3
    const blue=(rgb[i+2]+rgb[i+5]+rgb[i+8])/3
    function emit(k,q) {
      pos[k]=q[0];pos[k+1]=q[1];pos[k+2]=q[2]
      rgb[k]=red*q[3];rgb[k+1]=green*q[3];rgb[k+2]=blue*q[3]
    }
    emit(i+3,u);emit(i+6,w)
    for(const q of [u,b,v,w,v,c,u,v,w]){emit(pos.length,q);tags.push(4,0)}
  }
}

// One tileable field supplies the granular plaster, eroded limestone and
// overlapping olive leaves. Mipmaps keep these details stable in long shots.
let detailField
function detailTexture() {
  if(detailField) return detailField
  const n=256, data=new Uint8Array(n*n*4), white=new Float32Array(n*n)
  let seed=932
  for(let i=0;i<white.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    white[i]=seed/4294967296
  }
  function field(x,y,s) {
    const i=Math.floor(x/s),j=Math.floor(y/s),mask=n/s-1
    const a=256*j,b=256*((j+1)&mask),k=(i+1)&mask
    let u=x/s-i,v=y/s-j
    u*=u*(3-2*u)
    v*=v*(3-2*v)
    return (white[a+i]*(1-u)+white[a+k]*u)*(1-v)+(white[b+i]*(1-u)+white[b+k]*u)*v
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=(i+n*j)*4
    const a=field(i,j,32),b=field(i,j,16),c=field(i,j,8),d=field(i,j,4),e=field(i,j,2)
    data[k]=a*93+b*62+c*54+d*31+e*15
    data[k+1]=c*26+d*61+e*82+white[k>>2]*86
    data[k+2]=Math.max(0,255-520*Math.abs(.52-(c*.38+d*.44+e*.18)))
    data[k+3]=255
  }
  // A tile of overlapping oval leaves. The subtly raised vein and overlapping
  // shadows break up the smooth crown without a forest of alpha cards.
  let j=0
  const r=()=>white[j++]
  for(let i=0;i<n*n;i++) data[i*4+3]=61
  for(let i=0;i<2300;i++) {
    const px=r()*n,py=r()*n,t=r()*6.283185
    const w=2.71+r()*3.2,h=w*(.34+r()*.24)
    const sx=Math.sin(t),cx=Math.cos(t),l=115+96*r()
    for(let y=Math.floor(py-w);y<=py+w;y++) for(let x=Math.floor(px-w);x<=px+w;x++) {
      const u=((x-px)*cx+(y-py)*sx)/w,v=((y-py)*cx-(x-px)*sx)/h
      if(u*u+v*v<1) data[4*((x&255)+256*(y&255))+3]=l-v*43-Math.abs(u)*19+(Math.abs(v)<.18?29:0)
    }
  }
  const tex=new THREE.DataTexture(data,n,n)
  tex.generateMipmaps=true
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.magFilter=THREE.LinearFilter
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.needsUpdate=true
  return detailField=tex
}

// The footprint field records the height of nearby structures and crowns.
// Its samples follow the original world-space layout regardless of the camera.
function gardenMap() {
  const w=1536,h=384, pixels=new Uint8Array(w*h*4)
  // Store the warm pool below entrances and windows in the spare channels.
  // Premultiplying its source height keeps the projection smooth at dusk.
  function light([x,y,z],reach,brightness) {
    const cx=(x+128)*3,cy=-z*3,r=reach*3
    for(let i=Math.max(0,Math.floor(cy-r));i<Math.min(h,cy+r);i++) {
      for(let j=Math.max(0,Math.floor(cx-r));j<Math.min(w,cx+r);j++) {
        const q=((j+.5-cx)**2+(i+.5-cy)**2)/(r*r)
        const k=(i*w+j)*4,level=brightness*(1-q)**2/(1+q*3.11)
        if(q<1&&level*255>pixels[k+1]) {
          pixels[k+1]=255*level
          pixels[k+2]=Math.min(255,(y+2)*4)*level
        }
      }
    }
  }
  function stamp(x,y,z,r,d,roof=false,yaw=0,pitch=0) {
    if(z>0||z<-130||x<-130||x>385||r<.27) return
    const cx=(x+128)*3,cy=-z*3,u=Math.max(.5,r*3),v=Math.max(.5,d*3)
    const cs=Math.cos(yaw),sn=Math.sin(yaw),du=u+v*Math.abs(sn),dv=v+u*Math.abs(sn)
    const ax=Math.max(0,Math.floor(cx-du)),bx=Math.min(w,Math.ceil(cx+du))
    const ay=Math.max(0,Math.floor(cy-dv)),by=Math.min(h,Math.ceil(cy+dv))
    for(let i=ay;i<by;i++) for(let j=ax;j<bx;j++) {
      const dx=j+.5-cx,dz=i+.5-cy
      const tx=Math.abs((dx*cs+dz*sn)/u),tz=Math.abs((-dx*sn+dz*cs)/v)
      const fall=roof?Math.max(tx,tz):tx*tx+tz*tz
      if(fall<1) {
        const limit=roof?y+pitch*(1-Math.max(tz,tx*tx)):y-r*fall*.42
        const k=4*(i*w+j)
        pixels[k]=Math.min(255,Math.max(pixels[k],(limit+2)*4))
      }
    }
  }
  const tex=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat)
  tex.magFilter=THREE.LinearFilter
  tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return {tex,stamp,light}
}

// Surface IDs in vEstate.x distinguish landscape, plaster, roof tiles,
// foliage, rock and glass. The second component is the light in each room.
export function coastalMaterial(footprints=null,limestone=null,atmosphere={value:new THREE.Vector4()}) {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true})
  const lamps={value:0}
  mat.userData.lamps=lamps
  mat.userData.terrainField={footprints,detail:detailTexture}
  mat.userData.sunSlope={value:new THREE.Vector2(.066,.413)}
  mat.customProgramCacheKey=()=>footprints?'village':'cliffs'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.townLamps=lamps
    shader.uniforms.terrainWeather=atmosphere
    shader.uniforms.limeField={value:detailTexture()}
    shader.uniforms.rockFace={value:limestone||detailTexture()}
    if(footprints) {
      shader.uniforms.crownHeights={value:footprints}
      shader.uniforms.sunSlope=mat.userData.sunSlope
    }
    const globals='varying vec3 vSite; varying vec3 vSlope; varying vec2 vEstate;\n'
    shader.vertexShader='attribute vec2 estate;\n'+globals+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSite=position; vSlope=normal; vEstate=estate;')
    shader.fragmentShader=globals+
      'uniform vec4 terrainWeather;uniform sampler2D limeField;uniform sampler2D rockFace;uniform sampler2D crownHeights;uniform float townLamps;uniform vec2 sunSlope;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 surfaceUV=vSite.xz+vec2(.41,.86)*vSite.y;
      vec3 fiber=texture2D(limeField,surfaceUV*.132).rgb;
      vec3 wash=texture2D(limeField,(surfaceUV.yx+vec2(vSite.y*.43,0.))*.037).rgb;
      float grain=fiber.g-.5;
      float variation=wash.r-.5;
      float form=vEstate.x;
      float occlusion=0.;
      float sunOcclusion=0.;
      float relief=0.;
      ${footprints?`
      if(form<3.5 || abs(form-5.)<.5 || form>6.5) {
      vec2 siteUV=vec2(vSite.x+128.,-vSite.z)/vec2(512.,128.);
      vec2 metre=1./vec2(512.,128.);
      vec2 outer=vec2(vSlope.x,-vSlope.z)*.83;
      float receiver=(vSite.y+2.)/63.75;
      float a=texture2D(crownHeights,siteUV+metre*(outer+vec2(.64,-.37))).r;
      float b=texture2D(crownHeights,siteUV+metre*(outer+vec2(-.65,-.29))).r;
      float c=texture2D(crownHeights,siteUV+metre*(outer+vec2(.02,.74))).r;
      float d=texture2D(crownHeights,siteUV+metre*vec2(.43,-2.9)).r;
      vec4 shade=smoothstep(vec4(.001,.001,.001,.02),vec4(.051,.051,.051,.104),vec4(a,b,c,d)-receiver);
      float inField=smoothstep(-2.,.1,vSite.y)*(1.-smoothstep(104.,124.,-vSite.z));
      occlusion=dot(shade,vec4(.173,.169,.185,.125))*inField;
      // The bike's shadow camera cannot cover this whole hillside. Trace
      // towards the light in the height field of trees, roofs and steeples.
      float horizon=0.;
      for(int k=0;k<7;k++) {
        float j=float(k);
        float dist=1.14+j*(.93+.36*j);
        vec2 uv=siteUV+metre*(vec2(sunSlope.x,-1.)*dist+outer*.34);
        float height=texture2DLodEXT(crownHeights,uv,.84+.336*j).r*63.75-2.;
        float block=height-(vSite.y+sunSlope.y*dist+.21);
        horizon=max(horizon,smoothstep(-.092*dist,.61+.29*dist,block));
      }
      sunOcclusion=inField*horizon*(1.-.84*terrainWeather.x-.13*terrainWeather.w);
      if(townLamps>.01 && form<3.5) {
        vec2 source=texture2D(crownHeights,siteUV).gb;
        float distanceY=(source.y/max(.021,source.x)-receiver)*63.75;
        float windowPool=townLamps*source.x/(1.+.79*distanceY*distanceY);
        totalEmissiveRadiance+=windowPool*vec3(.95,.373,.078)*diffuseColor.rgb;
      }
      }
      `:''}
      float shadeFactor=1.+.23*variation+.19*grain;
      if(form<.5) {
        float moss=texture2D(limeField,vSite.xz*.049).a;
        shadeFactor=.845+variation*.68+grain*.53+(fiber.b-.71)*.31+.73*(moss-.49);
        diffuseColor.rgb*=vec3(.85,.928,.832);
      } else if(form<1.5) {
        vec2 wallUV=vec2(vSite.x+.891*vSite.z,vSite.y);
        float streak=texture2D(limeField,wallUV*vec2(.189,.023)).r;
        float plaster=texture2D(rockFace,wallUV*.175).r;
        shadeFactor+=.3*grain+.48*(streak-.49)+.37*(plaster-.5);
        diffuseColor.rgb*=mix(vec3(.89,.83,.77),vec3(1.),smoothstep(.13,.56,streak));
        relief=.013*plaster+.008*grain;
      } else if(form<2.5) {
        vec2 axis=normalize(vSlope.xz+vec2(.0001));
        vec2 tiles=vec2(dot(vSite.xz,vec2(axis.y,-axis.x))/.218, vSite.y/.127);
        vec2 fade=vec2(1.)-smoothstep(vec2(.17),vec2(.64),fwidth(tiles));
        vec2 wave=cos(tiles*6.283185);
        float tile=texture2D(limeField,floor(tiles)*.031).g;
        shadeFactor+=dot(wave*fade,vec2(.23,.16))+.172*grain+.39*variation+.37*(tile-.5);
        relief=.013*dot(wave*fade,vec2(.92,.53));
      } else if(form<3.5) {
        vec2 leafUV=vec2(vSite.x-vSite.z*.63,vSite.y+.45*vSite.z);
        vec4 sprig=texture2D(limeField,leafUV*.192);
        float speck=texture2D(limeField,(vSite.yz+vec2(.83,.28)*vSite.x)*.074).a;
        float needles=texture2D(limeField,leafUV*.056).r;
        float cluster=.523*sprig.a+.284*speck+.193*needles;
        float perimeter=abs(dot(normalize(vSlope),normalize(cameraPosition-vSite)));
        if(cluster<.423-.174*perimeter-.28*smoothstep(32.,77.,length(cameraPosition-vSite))) discard;
        shadeFactor=.88+.47*variation+.41*grain+.44*(fiber.b-.68)+1.68*(cluster-.47);
        diffuseColor.rgb*=mix(vec3(.55,.68,.76),vec3(1.19,1.12,.91),smoothstep(-.62,.86,vSlope.y+grain*.84));
        occlusion*=.52;
        sunOcclusion*=.63;
        relief=.168*cluster+.085*sprig.r;
      } else if(form>6.5) {
        vec2 blockUV=vec2((vSite.x-.71*vSite.z)*1.85,vSite.y*4.);
        float stoneTone=texture2D(rockFace,blockUV*.198).r;
        vec2 width=fwidth(blockUV);
        blockUV.x+=.49*mod(floor(blockUV.y),2.);
        vec2 joints=abs(fract(blockUV+.065*grain)-.5);
        vec2 mortar=smoothstep(vec2(.453)-width*.37,vec2(.49)+width*.37,joints);
        float flush=max(mortar.x,mortar.y)*(1.-smoothstep(.43,.95,width.y));
        shadeFactor=.88+.68*(stoneTone-.5)+.36*variation+.29*grain-.33*flush;
        relief=.034*(stoneTone-flush);
      } else if(form<4.5 || form>5.5) {
        // Three projections carry the photographed stone across steep faces
        // and flat ledges, without a seam on the arch or the water line.
        bool rangeRock=form>5.5;
        vec3 axis=vSlope*vSlope;
        axis*=axis;
        axis/=max(.001,axis.x+axis.y+axis.z);
        vec3 p=vSite*(rangeRock?.028:.073);
        float rock=dot(axis,vec3(texture2D(rockFace,p.zy).r,
                    texture2D(rockFace,p.xz).r,texture2D(rockFace,p.xy).r));
        vec2 plane=vec2(.73*p.x-.86*p.z,p.y+.13*p.x);
        float strata=texture2D(rockFace,plane*2.628+vec2(.372,.794)).r;
        float ridge=vSite.y-.108*vSite.x+.087*vSite.z;
        float layers=ridge+.53*wash.r+.29*fiber.r+.43*sin(.17*vSite.x+.095*vSite.z);
        vec2 lines=vec2(.024*vSite.x-.036*vSite.z,.113*layers);
        vec3 vein=texture2D(limeField,lines).rgb;
        vec2 fractures=vec2(.073*vSite.x-.079*vSite.z+.008*vSite.y,.012*vSite.y);
        vec3 cleft=texture2D(limeField,fractures+vec2(.025*fiber.r,.07*wash.g)).rgb;
        float gap=1.-smoothstep(.014,.123,abs(cleft.r-.31)+.069*rock);
        float split=1.-smoothstep(.027,.126,abs(vein.r-.41)+.036*strata);
        float thin=1.-smoothstep(.026,.107,abs(fract(layers*.923+.086*rock)-.53));
        thin*=1.-smoothstep(.091,.39,fwidth(layers));
        float fissure=smoothstep(.11,.52,.77*rock+.23*strata+.068*(vein.b-.68));
        float roughness=clamp(1.05+(rock-.5)*1.71+(strata-.5)*.97+.47*variation+.32*grain,.22,1.98);
        roughness*=(.63+.37*fissure)*(1.-.56*gap)*(1.-.256*split-.23*thin);
        // Vertical joints are cut by shallow beds. Vary the bed height and
        // direction in world space to break up otherwise even strata.
        float sediment=layers*.271+.21*sin(.32*vSite.x+.17*vSite.z)+.13*vein.g;
        float seam=abs(fract(sediment)-.5);
        float bedrock=1.-smoothstep(.012,.078+fwidth(sediment),seam);
        vec2 scarUV=vec2(.078*vSite.x-.055*vSite.z,.009*layers);
        float grooves=texture2D(limeField,scarUV+vec2(.022*variation+.007*vein.g,0.)).r;
        float gulley=smoothstep(.528,.772,grooves-.072*vein.r+.061*grain);
        float linesVisible=1.-smoothstep(.135,.278,fwidth(sediment));
        roughness*=1.-(.27+.23*grooves)*bedrock*linesVisible;
        roughness*=1.079-.53*gulley;
        float stain=smoothstep(.433,.753,.77*grooves+.33*vein.r);
        diffuseColor.rgb*=mix(vec3(1.068,1.036,1.),vec3(.78,.81,.86),stain);
        float vegetation=rangeRock ? 1.-vEstate.y/255. : .74*smoothstep(.72,.98,vSlope.y+variation*.45);
        float thicket=.96+1.24*(fiber.b-.70)+.83*variation+.44*grain;
        shadeFactor=mix(roughness,thicket,vegetation);
        float spray=1.-smoothstep(-9.53,-7.41,vSite.y+.67*variation+.48*grain);
        float tide=1.-smoothstep(-9.92,-9.37,vSite.y+.24*variation+.29*grain);
        if(!rangeRock) {
          vec3 chalk=mix(vec3(.405,.278,.19),vec3(.773,.612,.453),smoothstep(.34,.7,vein.r+.11*grain));
          diffuseColor.rgb=mix(diffuseColor.rgb,chalk,.397);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.086,.144,.049),vegetation);
          diffuseColor.rgb*=mix(vec3(.68,.74,.83),vec3(1.063,1.035,1.),smoothstep(-.462,.28,vSlope.y));
        }
        diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.51,.55),spray);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.063,.085,.073),tide*.82);
        float weathered=.51*rock+.21*strata+.145*vein.r-.075*split-.062*gap-.029*thin-.084*bedrock*linesVisible-.115*gulley;
        relief=mix(weathered,.13*thicket,vegetation)*(rangeRock?1.39:.53);
      } else {
        float room=vEstate.y/255.;
        float curtain=.74+.21*fiber.r+.097*sin(vSite.x*13.+vSite.z*7.);
        float drape=.5+.5*cos(vSite.x*4.1+vSite.z*5.2);
        curtain*=1.-smoothstep(.81,.98,drape)*.27;
        totalEmissiveRadiance+=townLamps*pow(room,1.57)*vec3(2.76,1.19,.29)*curtain;
        float glint=smoothstep(-.37,.27,normalize(cameraPosition-vSite).y+.22*wash.r);
        diffuseColor.rgb+=vec3(.019,.044,.073)*glint*(1.-.88*townLamps);
        shadeFactor+=.27*sin(vSite.y*1.71+vSite.x*.24);
      }
      diffuseColor.rgb*=max(.17,shadeFactor)*(vec3(1.)-occlusion*vec3(.84,.76,.61));
      diffuseColor.rgb*=1.-sunOcclusion*vec3(.624,.554,.453);
      `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Derivative bump mapping. Relief is expressed in scene metres.
      vec3 dp1=-dFdx(vViewPosition),dp2=-dFdy(vViewPosition);
      vec3 dr1=cross(dp2,normal),dr2=cross(normal,dp1);
      float det=dot(dp1,dr1);
      vec3 gradient=dFdx(relief)*dr1+dFdy(relief)*dr2;
      if(form>.5 && (form<4.5||form>5.5)) {
        vec3 bevel=sign(det)*gradient/max(abs(det),.0000001);
        normal=normalize(normal-bevel*inversesqrt(1.+dot(bevel,bevel)*.68));
      }
      `)
    coastHaze(shader,!!footprints)
  }
  return mat
}

export function coastHaze(shader,mainland) {
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #if defined(USE_FOG) && defined(FOG_EXP2)
        // Marine haze hugs the water. Higher ranges catch clearer air.
        float altitude=smoothstep(-6.,34.,vSite.y+variation*4.);
        float depth=fogDensity*vFogDepth*${mainland?'(.942-.236*altitude)':'(.897-.348*altitude)'};
        // Keep the last ridgeline legible through the high-altitude haze.
        depth*=1.-.22*altitude*smoothstep(155.,285.,vFogDepth)*(1.-terrainWeather.w);
        float marine=1.-exp(-depth*depth);
        float mistLayer=smoothstep(65.,221.,vFogDepth)*(1.-terrainWeather.w);
        marine*=1.-.149*mistLayer*smoothstep(-4.,25.,vSite.y+variation*8.);
        float elevation=max(0.,normalize(vSite-cameraPosition).y);
        float deck=1.-exp(-elevation*7.8);
        float storm=max(terrainWeather.y,1.-smoothstep(.08,.22,fogColor.g));
        float cover=max(terrainWeather.x,storm)*(1.-terrainWeather.w);
        float damp=deck*cover;
        vec3 air=mix(fogColor,fogColor*vec3(.92,.955,1.045),altitude*(1.-cover));
        air*=1.-damp*mix(vec3(.36,.295,.20),vec3(.55,.535,.503),storm);
        air*=1.-.19*altitude*(1.-cover)*smoothstep(210.,340.,vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,air,marine);
      #else
        #include <fog_fragment>
      #endif
      `)
}

// Blend analytical crown normals into the faceted mesh. Keep the irregular
// silhouette and the fine facets that catch light near the edge.
export function soften(geometry,records) {
  const P=geometry.attributes.position.array,N=geometry.attributes.normal.array
  if(!geometry.index) blendStoneFacets(geometry)
  for(const [first,n,x,y,z,rx,ry,rz,w] of records) {
    const sx=w/rx,sy=w/ry,sz=w/rz
    for(let j=first;j<first+n;j+=3) {
      const a=N[j]*(1-w)+(P[j]-x)*sx
      const b=N[j+1]*(1-w)+(P[j+1]-y)*sy
      const c=N[j+2]*(1-w)+(P[j+2]-z)*sz
      const f=1/Math.sqrt(a*a+b*b+c*c+.0000001)
      N[j]=a*f; N[j+1]=b*f; N[j+2]=c*f
    }
  }
  // Keep metre positions in full precision. Half floats are ample for
  // unit normals and paint, even after repeated reflection passes.
  for(const name of ['normal','color']) {
    const data=geometry.attributes[name].array
    const packed=new THREE.Float16BufferAttribute(data.length,3)
    for(let i=0;i<data.length;i++) packed.array[i]=THREE.DataUtils.toHalfFloat(data[i])
    geometry.setAttribute(name,packed)
  }
}

// Coincident limestone corners belong to separate shaded faces. Blend the
// faces on broad surfaces while keeping the sharp lip of an undercut intact.
function blendStoneFacets(geometry) {
  const tags=geometry.attributes.estate.array
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array
  const c=geometry.attributes.color.array
  const groups=new Map()
  for(let j=0;j<tags.length;j+=2) {
    if(tags[j]!==4)continue
    const i=j*1.5
    const key=(Math.round(p[i]*512)*65536+Math.round(p[i+1]*512))*524288+Math.round(p[i+2]*512)
    let s=groups.get(key)
    if(!s) {
      s=[0,0,0,0,0,0]
      groups.set(key,s)
    }
    s[0]+=n[i];s[1]+=n[i+1];s[2]+=n[i+2]
    s[3]+=c[i];s[4]+=c[i+1];s[5]+=c[i+2]
    s.push(i)
  }
  for(const s of groups.values()) {
    const count=s.length-6
    if(count<2)continue
    const len=Math.sqrt(s[0]*s[0]+s[1]*s[1]+s[2]*s[2])+.000001
    const x=s[0]/len,y=s[1]/len,z=s[2]/len
    for(let j=6;j<s.length;j++){
      const i=s[j],dot=x*n[i]+y*n[i+1]+z*n[i+2]
      const t=.83*Math.max(0,dot)
      n[i]=n[i]*(1-t)+x*t
      n[i+1]=n[i+1]*(1-t)+y*t
      n[i+2]=n[i+2]*(1-t)+z*t
      for(let k=0;k<3;k++)c[i+k]=c[i+k]*(1-.72*t)+s[k+3]/count*.72*t
    }
  }
}
