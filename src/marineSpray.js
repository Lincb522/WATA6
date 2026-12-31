import * as T from 'three'
import {swells,wavePoint} from './water.js'
import {seedRandom} from './model.js'

const {PI,sin,cos,abs,hypot,min,max,sqrt,exp}=Math,tau=PI*2
const sat=x=>min(1,max(0,x))
let foamTexture,sprayTexture
// Evaluate the same wave field as wavePoint. Cache the phase and amplitude
// once per frame and only compute slopes for foam resting on the water.
function waterSampler(){
 const phase=swells.map(([x,z,period,h,p])=>{
   const k=tau/period
   return {x:x*k,z:z*k,h,p,frequency:sqrt(9.81*k),angle:0,amplitude:0}
 })
 return {
   begin(time,wind){
     for(const v of phase){
       v.angle=v.p-v.frequency*time;v.amplitude=v.h*(.61+wind*1.37)
     }
   },
   height(x,z,gradient){
     let y=-10,dx=0,dz=0
     for(let i=0;i<phase.length;i++){
       const v=phase[i],a=x*v.x+z*v.z+v.angle
       y+=sin(a)*v.amplitude
       if(gradient){
         const slope=cos(a)*v.amplitude
         dx+=v.x*slope;dz+=v.z*slope
       }
     }
     if(gradient){gradient.dx=dx;gradient.dz=dz}
     return y
   }
 }
}
// Waterline offsets are fractions of moulded beam. A racing jet leaves
// a tight central wash. Displacement ships push a wider bow wave and
// multihulls drive a pair of distinct screw streams.
function hull(id){
 const twin=['catamaran','trimaran','ferry'].includes(id)
 const jet=id==='jetski'||id==='speedboat'||id==='lifeboat'
 const sailing=id==='sail'||id==='clipper'||id==='kayak'
 const heavy=['liner','carrier','cargo','icebreaker','destroyer'].includes(id)
 return {twin,jet,sailing,heavy,hover:id==='hover',paddle:id==='paddle',
   outer:twin?.44:id==='hover'?.47:heavy?.32:.34,
   screw:twin?.36:id==='paddle'?.425:heavy?.18:jet?.044:.112,
   force:id==='kayak'?.35:sailing?.63:jet?1.26:heavy?1.12:id==='sub'?.54:1}
}

// Tileable foam: warped turbulent wisps with small bubbles on the cell
// boundaries. Coverage is stored in alpha, leaving linear colour to the mesh.
function wakeMap(){
  const n=192,N=n*n,rgba=new Uint8Array(4*N)
  let seed=346123
  const hash=Float32Array.from({length:256*256},()=>{
    seed=Math.imul(seed,1664525)+1013904223|0
    return (seed>>>0)/4294967296
  })
  const random=(i,j,w,h)=>hash[((i+w*4)%w)+256*((j+h*4)%h)]
  const noise=(u,v,w,h)=>{
    const x=u*w,z=v*h,i=Math.floor(x),j=Math.floor(z)
    const p=x-i,q=z-j,a=p*p*(3-2*p),b=q*q*(3-2*q)
    return (1-a)*((1-b)*random(i,j,w,h)+b*random(i,j+1,w,h))+
      a*((1-b)*random(i+1,j,w,h)+b*random(i+1,j+1,w,h))
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,t=u+.122*noise(u,v,3,5),s=v+.194*noise(u+.241,v,5,7)
    const base=.47*noise(t,s,6,11)+.307*noise(t,s,13,24)+.153*noise(t,s,27,49)+.073*noise(u,v,79,119)
    const x=t*16,y=s*22,a=Math.floor(x),b=Math.floor(y)
    let first=9,second=9
    for(let k=a-1;k<=a+1;k++)for(let l=b-1;l<=b+1;l++){
      const d=(x-k-random(k,l,16,22))**2+(y-l-random(k+7,l+5,16,22))**2
      if(d<first){second=first;first=d}else if(d<second)second=d
    }
    const cells=Math.max(0,1-8.12*(second-first))
    const foam=Math.min(1,Math.max(0,3.14*(base-.396)+.493*cells+.125*hash[i+n*j]))
    const idx=4*(i+j*n)
    rgba[idx]=rgba[idx+1]=rgba[idx+2]=255
    rgba[idx+3]=255*foam
  }
  const map=new T.DataTexture(rgba,n,n)
  map.generateMipmaps=true
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

function sternWake(root,ocean){
  // Two bow waves and two screw washes, sharing the same draw call.
  const rows=37,cols=7,count=4*rows*cols
  const attr=n=>new T.BufferAttribute(new Float32Array(n*count),n).setUsage(T.DynamicDrawUsage)
  const pos=attr(3),uv=attr(2),color=attr(4),idx=[]
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',pos)
  geo.setAttribute('uv',uv)
  geo.setAttribute('color',color)
  const normals=new Float32Array(3*count)
  for(let i=0;i<count;i++){
    normals[3*i+1]=1
    if(i%cols<cols-1&&Math.floor(i/cols)%rows<rows-1){
      idx.push(i,i+cols,i+1,i+1,i+cols,i+cols+1)
    }
  }
  geo.setAttribute('normal',new T.BufferAttribute(normals,3))
  geo.setIndex(idx)
  const material=new T.MeshBasicMaterial({vertexColors:true,map:foamTexture??=wakeMap(),side:T.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true})
  const wake=new T.Mesh(geo,material)
  wake.name='Kelvin crests and propeller wash'
  wake.frustumCulled=false
  wake.visible=false
  wake.renderOrder=1
  root.add(wake)
  const trail=[]
  let momentum=0
  return (d,dimensions,hero,weather,shape,dt,contact,reset,shift)=>{
    if(reset){trail.length=0;momentum=0}
    if(shift)for(const p of trail)p.x+=shift
    const speed=abs(d.speed)
    momentum=max(speed*contact,momentum*exp(-dt*1.44))
    wake.visible=momentum>.18
    if(!wake.visible){trail.length=0;return}
    const [length,,width]=dimensions
    const {t,steer=0,boost=0}=d
    const {wind=.32,night=0,wet=0}=weather
    const {x,z}=hero.position,heading=hero.rotation.y
    const sign=d.reverse||d.speed<0?-1:1
    // Store the distance sailed rather than frame count. Slow and fast
    // vessels then leave the same continuous curved trail at different FPS.
    const last=trail[0]
    const current={x,z,t,yaw:heading,run:0}
    if(trail.length){
      const delta=Math.hypot(x-last.x,z-last.z)
      current.run=last.run+delta
      if(delta>.279){
        trail.unshift(current)
        if(trail.length>153)trail.pop()
      }
    }else trail.push(current)
    const energy=sat(momentum/13),size=Math.sqrt(width)
    const gain=sat((momentum-.18)*.49)*(.426+.461*energy+.089*boost)*shape.force
    material.color.setRGB(.676,.946,.99).multiplyScalar(1-.828*night-.179*wet)
    const range=Math.min(38,4.4+momentum*1.32+length*.51)
    const deck=.696*length
    const flow=sign*(d.travel??x)
    let index=0
    for(let plume=0;plume<4;plume++){
      const side=plume%2?1:-1,bow=plume<2,under=bow?deck:0
      let step=0
      for(let j=0;j<rows;j++){
        const p=j/(rows-1),d0=(under+range*(bow?1:.86))*p
        const aft=Math.max(0,d0-under),f=sat(aft/range),along=sign*(Math.max(0,under-d0)-length*.402)
        const wanted=current.run-aft
        while(step<trail.length-1&&trail[step].run>wanted)step++
        const a=step===0?current:trail[step-1],b=trail[step]
        const mix=sat((a.run-wanted)/Math.max(.0001,a.run-b.run))
        const delta=b.yaw-a.yaw,yaw=a.yaw+Math.atan2(sin(delta),cos(delta))*mix
        const l=along-sign*Math.max(0,b.run-wanted)
        const ux=cos(yaw),uz=-sin(yaw)
        const px=a.x+(b.x-a.x)*mix+l*ux
        const pz=a.z+(b.z-a.z)*mix+l*uz
        const underHull=sat(d0/(.481*length))
        const track=flow-d0+t*.376
        const sway=(.079+.156*f)*sin(track*.94+side*2.174)+.054*sin(track*1.756-side)+.173*steer*(1-f)
        const spread=bow?width*(shape.outer-.099+(.615-shape.outer)*underHull)+aft*(.177+.131*energy):width*shape.screw+aft*.067
        const width0=bow?(.256+.221*size+.103*aft):(.287+.29*size+.143*aft)
        const amp=width0*(.773+.157*sin(.765*track+side)+.181*sin(.384*track+.9))
        const curl=1+.31*steer*side*sign
        const force=bow?.85*curl:shape.sailing?.19:shape.jet?.77:.58
        const alpha=gain*sat(p*15)*(1-f)**1.3*force*(.929+.131*sin(track*1.43+side))
        for(let i=0;i<cols;i++,index++){
          const q=i/(cols-1),e=2*q-1,offset=side*(spread+amp*e+sway)
          const X=px-uz*offset,Z=pz+ux*offset
          const waterY=ocean.height(X,Z)
          const crest=.038+.014*wind+.011*sin(.78*track+q*1.774)+(bow?.12:.045)*alpha*(1-e*e)*energy
          pos.setXYZ(index,X,waterY+crest,Z)
          uv.setXY(index,track/(3.823+.689*size)+.081*e+.37*plume,
            q*(.758+.19*amp)+.189*sin(track*.537+q)+.11*t+.31*plume)
          color.setXYZW(index,1,1,1,alpha*(1-e*e)**1.63*(.898+.084*sin(q*5+track*1.723)))
        }
      }
    }
    pos.needsUpdate=uv.needsUpdate=color.needsUpdate=true
  }
}

// Four procedural tiles: a refracting bead, broken spume, a collapsing
// splash ring and sunlit haze. All share the same transparent draw call.
function dropletAtlas(){
 const n=192,h=n/2,data=new Uint8Array(4*n*n),rng=seedRandom(7309)
 const gauss=x=>exp(-x*x)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=2*((i%h+.5)/h)-1,y=2*((j%h+.5)/h)-1
   const k=(i>=h?1:0)+(j>=h?2:0),r=hypot(x,y),a=Math.atan2(y,x)
   const coarse=.45*sin(17*x-8*y)+.23*sin(28*y+cos(13*x))+.32*sin(54*x+14*y)
   const noise=rng(),warp=.065*coarse+.028*sin(8*a)+.025*sin(19*a)
   let alpha
   if(k===0)alpha=.59*gauss(r*1.72)+.57*gauss((x+.2)*5)*gauss((y-.18)*6)+.46*gauss((r-.59)*9)
   if(k===1)alpha=(.25+.68*sat(coarse+.43)+noise*.58)*gauss((r+warp)*1.52)
   if(k===2)alpha=(gauss((r-.64+warp)*9)+.44*gauss(r*2.3))*(.35+.7*noise+coarse*.38)
   if(k===3)alpha=(.69+.15*coarse+noise*.19)*gauss((r+warp)*2.01)
   const offset=(i+j*n)*4
   data[offset]=data[offset+1]=data[offset+2]=255
   data[offset+3]=255*sat(alpha)*sat((1-r)*6)
 }
 const map=new T.DataTexture(data,n,n)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

function sprayBatch(root,maxCount){
 const attr=n=>new T.BufferAttribute(new Float32Array(maxCount*4*n),n).setUsage(T.DynamicDrawUsage)
 const pos=attr(3),color=attr(4),uv=attr(2),g=new T.BufferGeometry()
 const idx=[],normal=new Float32Array(maxCount*12)
 for(let i=0;i<maxCount*4;i+=4){
   idx.push(i,i+1,i+2,i+2,i+3,i)
   for(let k=0;k<4;k++)normal[3*(i+k)+1]=1
 }
 g.setAttribute('position',pos);g.setAttribute('uv',uv);g.setAttribute('color',color)
 g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setIndex(idx)
 const mat=new T.MeshBasicMaterial({map:sprayTexture??=dropletAtlas(),side:T.DoubleSide,forceSinglePass:true,
   vertexColors:true,transparent:true,depthWrite:false})
 const mesh=new T.Mesh(g,mat)
 mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false
 mesh.name='Bow spray · droplets, vapour and impact rings'
 root.add(mesh)
 let n=0
 function quad(x,y,z,ax,ay,az,bx,by,bz,tile,tint,alpha){
   const u=(tile%2)*.5+.004,v=(tile>>1)*.5+.004
   pos.setXYZ(n,x-ax-bx,y-ay-by,z-az-bz);uv.setXY(n,u,v)
   pos.setXYZ(n+1,x+ax-bx,y+ay-by,z+az-bz);uv.setXY(n+1,u+.492,v)
   pos.setXYZ(n+2,x+ax+bx,y+ay+by,z+az+bz);uv.setXY(n+2,u+.492,v+.492)
   pos.setXYZ(n+3,x-ax+bx,y-ay+by,z-az+bz);uv.setXY(n+3,u,v+.492)
   for(let k=0;k<4;k++,n++)color.setXYZW(n,tint*.81,tint*.954,tint,alpha)
 }
 function commit(light){
   mat.color.setScalar(light)
   mesh.visible=n>0;g.setDrawRange(0,n*1.5)
   if(n>0)pos.needsUpdate=uv.needsUpdate=color.needsUpdate=true
   n=0
 }
 return {quad,commit}
}

// Independent of the chosen backend. Positions remain in sea coordinates
// after emission. In particular, turning never rotates an existing splash.
export function marineSpray(parent){
 const root=new T.Group()
 root.name='Waterline';root.visible=false;parent.add(root)
 const ocean=waterSampler(),normal={dx:0,dz:0}
 const wake=sternWake(root,ocean),capacity=1472,draw=sprayBatch(root,capacity)
 const pool=Array.from({length:capacity},()=>({})),rnd=seedRandom(93461)
 let count=0,credit=0,last=-1,lastX=0,lastZ=0,lastY=0,lastSign=0,id,shape,landing=0
 return (d,size,hero,camera,weather={})=>{
   const {t,steer=0,boost=0,depth=0}=d
   const wind=weather.wind??d.wind??.24,night=weather.night??d.night??0
   const level=sat((d.particles??100)/100),surface=d.id==='sub'?sat(1-depth/.74):1
   if(d.region!=='reef'||!size||weather.submerged||!surface){
     root.visible=false;last=-1;id=undefined
     return
   }
   const speed=abs(d.speed),sign=d.reverse||d.speed<0?-1:1
   const [L,,W]=size,{x,y,z}=hero.position,yaw=hero.rotation.y
   const u=sign*cos(yaw),v=-sign*sin(yaw)
   const shift=!d.world&&abs(x-lastX)>1100?Math.sign(x-lastX)*1280:0
   const delta=t-last,step=hypot(x-lastX-shift,z-lastZ)
   const reset=!root.visible||d.id!==id||sign!==lastSign||delta<0||delta>.33||step>max(8,delta*speed*3)
   root.visible=true
   if(reset){
     id=d.id;shape=hull(id);credit=count=landing=0
     lastY=y;lastX=x-shift;lastZ=z
   }
   const dt=reset?0:min(.1,delta)
   ocean.begin(t,wind)
   const center=wavePoint(x,z,t,wind)
   const contact=surface*(1-sat((y-center.y-(shape.jet?.34:.54))/.52))
   wake(d,size,hero,weather,shape,dt,contact,reset,shift)
   if(shift)for(let i=0;i<count;i++)pool[i].x+=shift
   const energy=sat(speed/14),sizeFactor=min(1.88,max(.66,sqrt(W*.47)))
   const bow=wavePoint(x+u*L*.31,z+v*L*.31,t,wind)
   const slope=sat((u*bow.dx+v*bow.dz)*2.4)
   const impact=dt>0?sat(((lastY-y)/dt-1.25)/4)*contact:0
   landing=max(landing*exp(-dt*7.7),impact)
   const lift=sat((speed-.32)/4)*contact
   const punch=lift*(.31+.64*energy+.18*wind+.5*slope+.25*boost+.79*landing)
   const distance=camera.position.distanceTo(hero.position)
   const detail=min(1,(L+27)/max(1,distance))
   const rate=level*detail*min(1530,(220+690*energy)*punch*sizeFactor*shape.force)
   credit+=rate*dt
   const updateCount=min(capacity-count,Math.floor(credit))
   credit-=Math.floor(credit)
   const grav=9.81
   for(let j=0;j<updateCount;j++){
     const p=pool[count++],side=rnd()>.5?1:-1
     const head=rnd()<(shape.sailing?.81:shape.jet?.53:.63)
     const curl=1+side*sign*steer*.36
     const longitudinal=head?.36-rnd()*.21:shape.paddle?-.12:-.446-rnd()*.058
     const offset=side*W*(head?shape.outer+.136*rnd():shape.screw+.088*rnd())
     const delay=dt*(1-(j+rnd())/updateCount)
     const x0=x-(x-lastX-shift)*delay/dt,z0=z-(z-lastZ)*delay/dt
     p.x=x0+u*L*longitudinal-v*offset
     p.z=z0+v*L*longitudinal+u*offset
     p.y=ocean.height(p.x,p.z)+.044
     const r=rnd()
     p.tile=r<.48?0:r<.79?1:r<.91?2:3
     const lateral=side*(.56+1.74*rnd()+energy*1.7)*curl*max(.62,punch)
     const forward=speed*(head?.22+.42*rnd():shape.jet?-.23*rnd():.13*rnd())
     p.dx=u*forward-v*lateral;p.dz=v*forward+u*lateral
     p.dy=(.86+2.52*rnd()**1.65)*(head?1.27:.91)*curl*min(1.85,punch)*min(1.27,shape.force)
     if(!head&&shape.jet)p.dy*=1.32
     if(shape.hover)p.dy*=.68
     p.age=0;p.delay=delay
     p.size=(.66+.7*rnd())*sizeFactor*(.59+.53*energy)
     p.tint=.9+rnd()*.43;p.angle=tau*rnd()
     p.life=(p.tile===2?.57:p.tile===3?.92:1.56)*(.67+.57*rnd())
   }
   last=t;lastX=x;lastZ=z;lastY=y;lastSign=sign
   if(level===0)count=0
   const m=camera.matrixWorld.elements
   for(let i=0;i<count;){
     const p=pool[i],step=p.delay||dt
     p.delay=0;p.age+=step
     if(p.age>p.life){
       pool[i]=pool[--count];pool[count]=p
       continue
     }
     i++
     const foam=p.tile===2,mist=p.tile===3
     const drag=1-exp(-(foam?3.55:mist?3:1.21)*step)
     p.dx+=(-wind*(mist?5.2:1.86)-p.dx)*drag
     p.dz+=(wind*(mist?3.42:1.28)-p.dz)*drag
     p.x+=p.dx*step;p.z+=p.dz*step
     if(!foam){
       const g=mist?2.68:grav
       p.y+=(p.dy-.5*g*step)*step;p.dy-=g*step
       if(mist)p.dy*=1-drag
     }
     const waterY=foam||p.dy<=0&&p.y<-9?ocean.height(p.x,p.z,normal):-Infinity
     if(!foam&&p.y<=waterY+.035){
       p.tile=2;p.age=0;p.life=.22+.36*rnd();p.dx*=.38;p.dz*=.38
     }
     const a=p.age/p.life
     if(p.tile===2){
       const r=p.size*(.071+.27*sqrt(a)),cs=cos(p.angle)*r,sn=sin(p.angle)*r
       p.y=waterY+.043
       draw.quad(p.x,p.y,p.z,cs,cs*normal.dx+sn*normal.dz,sn,-sn,cs*normal.dz-sn*normal.dx,cs,
         2,p.tint,.85*(1-a)**1.44*surface)
       continue
     }
     const fine=p.tile===0
     const radius=p.size*(fine?.023:mist?.15+.43*a:.082+.084*a)
     const vx=m[0]*p.dx+m[1]*p.dy+m[2]*p.dz,vy=m[4]*p.dx+m[5]*p.dy+m[6]*p.dz
     const angle=fine?Math.atan2(vy,vx):p.angle+a
     const c=cos(angle),s=sin(angle)
     const wide=radius*(fine?1+min(2,hypot(vx,vy)*.15):1)
     const alpha=(fine?.96:mist?.255:.81)*(1-a*a)*surface
     draw.quad(p.x,p.y,p.z,(m[0]*c+m[4]*s)*wide,(m[1]*c+m[5]*s)*wide,(m[2]*c+m[6]*s)*wide,
       (m[4]*c-m[0]*s)*radius,(m[5]*c-m[1]*s)*radius,(m[6]*c-m[2]*s)*radius,p.tile,p.tint,alpha)
   }
   draw.commit(1.07-.78*night-.17*(weather.storm||0)+.27*(weather.flash||0))
 }
}
