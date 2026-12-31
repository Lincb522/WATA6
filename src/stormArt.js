// Weather phenomena in the game's shared metre frame. All layers use the
// regular Three materials on both renderers, including the sea reflection.
// Smoke, rain bands and spindrift are depth sorted against one another.
import * as T from 'three'
import {smooth,mix,clamp,seedRandom,tau} from './model.js'
import {hazardWater,seaLevel,stormIds} from './hazardMath.js'
import {handheld} from './handheld.js'
import {impactTexture} from './impactTexture.js'
import {reliefMap} from './surfaceDetail.js'

const {max,min,sin,cos,abs,floor,exp,pow,atan2,hypot}=Math
const fract=x=>x-floor(x)

const rgb=c=>new T.Color(c)
const warm=rgb(0xbb8253),ochre=rgb(0x91633c),clay=rgb(0x554332)
const slate=rgb(0x425568),dark=rgb(0x23303e),silver=rgb(0x90a5b4),ice=rgb(0xc7deec),foam=rgb(0xe1f6fa)
const low=rgb(0x194353),mid=rgb(0x348796),rise=rgb(0x75bdc6)
const knots=seedRandom(829143)
const seeds=Float32Array.from({length:256*256},knots)
function noise(u,v,n=256){
 const i=floor(u),j=floor(v),x=u-i,y=v-j
 const a=x*x*(3-2*x),b=y*y*(3-2*y)
 const t=(i+n*4)%n,r=(t+1)%n,l=(j+n*4)%n,h=(l+1)%n
 return mix(mix(seeds[t+l*256],seeds[r+l*256],a),mix(seeds[t+h*256],seeds[r+h*256],a),b)
}
function fbm(x,y,n){
 let f=0
 for(let k=0;k<5;k++)f+=noise(x*(n<<k),y*(n<<k),n<<k)*(.47*.556**k)
 return f
}
// Preheating releases all GPU resources. Retain just immutable byte
// arrays so that the first real event never rebakes the density maps.
const maps=new Map()
function image(key,size,draw){
 let buf=maps.get(key)
 if(!buf){
   buf=new Uint8Array(4*size*size)
   for(let i=0;i<size*size;i++)draw(buf,i*4,((i%size)+.5)/size,(floor(i/size)+.5)/size)
   maps.set(key,buf)
 }
 const map=new T.DataTexture(buf,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=map.needsUpdate=true
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 return map
}
// Four airy density/lighting lobes with different texture frequencies.
// The bright edge is built from the gradient of the integrated density.
function particleMap(){
 return image('puffs',handheld?224:384,(out,k,u,v)=>{
   const cloud=u<.5&&v<.5,fluff=u>=.5&&v<.5,spray=u<.5&&v>=.5
   const x=fract(u*2)-.5,y=fract(v*2)-.5,d=2*Math.sqrt(x*x+y*y)
   if(d>.982)return
   const ed=1-smooth(.651,.947,d)
   let opacity=0,luma=1
   if(cloud||fluff){
     const n=cloud?5:9
     const f=fbm(u+.038*noise(u*8,v*8),v+.055*noise(u*5,v*7),n)
     const air=fbm(u+.016*f,v+.027*f,min(n*2,16))
     const detail=noise(128*u+4*f,128*v+6*air)
     const diff=fbm(u+.012,v+.017,n)-f
     luma=clamp(.66+y*.46+diff*.95+(air-.5)*.42+(detail-.5)*.11)
     opacity=ed*smooth(.09,.81,1-d+(f-.5)*(cloud?1.71:1.28)+.57*(air-.5)+.21*(detail-.5))
   }else if(spray){
     const f=fbm(u,v,15),fleck=noise(u*134,v*128)
     const mist=fbm(u+.026*f,v-.043*f,12)
     const thin=smooth(.22,.64,.48*f+.36*mist+.16*fleck-d*.37)
     const drops=smooth(.68,.86,fleck+.18*mist-.17*d)
     opacity=ed*max(thin*(.38+.62*noise(u*234,v*238)),drops*.95)
     luma=.65+.35*max(drops,mist)
   }else opacity=(1-smooth(.26,.83,d))*(1-.32*d)
   out[k]=out[k+1]=out[k+2]=Math.round(255*luma)
   out[k+3]=Math.round(255*opacity)
 })
}
function texture(layer){
 return image(layer,handheld?160:256,(out,k,x,y)=>{
   const a=x+.073*noise(x*4,y*4,4),b=y+.058*noise(x*5,y*5,5)
   const f=fbm(a,b,6),v=noise(45*a,45*b,45)
   const detail=layer==='rain'?noise(x*159,y*3,3)*.26+.74*noise(x*159,y*159,159):fbm(a+.063*f,b+.051*f,13)
   const grey=clamp(.198+.69*f+.27*detail+.079*v)
   out[k]=out[k+1]=out[k+2]=Math.round(255*grey)
   out[k+3]=Math.floor(255*smooth(.13,.781,f+.12*v+.29*(detail-.5)))
 })
}
// Shared dynamic vertex buffers. Fixed capacity avoids replacing geometry or
// invalidating compiled pipelines when a density slider or event changes.
function layer(root,n,indices,map,order,name){
 const geo=new T.BufferGeometry()
 const attr=count=>new T.BufferAttribute(new Float32Array(n*count),count).setUsage(T.DynamicDrawUsage)
 const p=attr(3),uv=attr(2),c=attr(4),normal=new T.BufferAttribute(new Float32Array(3*n),3)
 for(let i=0;i<n;i++)normal.setXYZ(i,0,1,0)
 geo.setIndex(indices);geo.setAttribute('position',p);geo.setAttribute('uv',uv)
 geo.setAttribute('color',c);geo.setAttribute('normal',normal)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,map,transparent:true,opacity:1,
   forceSinglePass:true,depthWrite:false,vertexColors:true,fog:false})
 const mesh=new T.Mesh(geo,mat);mesh.visible=false
 mesh.renderOrder=order;mesh.name=name;mesh.frustumCulled=false;root.add(mesh)
 function submit(count=indices.length){
   mesh.visible=count!==0
   if(!count)return
   geo.setDrawRange(0,count)
   p.needsUpdate=uv.needsUpdate=c.needsUpdate=true
 }
 return {mesh,p,uv,c,submit}
}
function panel(root,n,m,map,order,name){
 const indices=[]
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const k=j*(n+1)+i
   indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
 }
 return layer(root,(n+1)*(m+1),indices,map,order,name)
}
function volume(root){
 const n=1450,indices=[],particles=Array.from({length:n},()=>({})),ordered=[]
 for(let j=0;j<n;j++){const k=j*4;indices.push(k,k+1,k+2,k,k+2,k+3)}
 const {mesh,p,uv,c,submit}=layer(root,n*4,indices,particleMap(),8,'Weather · droplets and suspended moisture')
 let cam,mat
 function begin(camera){
   mesh.visible=false;ordered.length=0
   cam=camera.position;mat=camera.matrixWorld.elements
 }
 function puff(x,y,z,w,h,color,alpha,angle=0,tile=0,light=1){
   if(ordered.length===n||alpha<.002||w<.001||h<.001)return
   const a=x-cam.x,b=y-cam.y,d=z-cam.z,depth=-(mat[8]*a+mat[9]*b+mat[10]*d)
   if(depth<.18)return
   // Fade sheets crossing the camera instead of filling the view with a quad.
   const fade=smooth(.07,.22,depth/max(w,h))
   if(fade===0)return
   const o=particles[ordered.length]
   o.x=x;o.y=y;o.z=z;o.w=w*.5;o.h=h*.5;o.a=angle;o.depth=depth
   o.r=color.r*light;o.g=color.g*light;o.b=color.b*light;o.alpha=alpha*fade
   o.u=tile%2*.5;o.v=floor(tile*.5)*.5
   ordered.push(o)
 }
 function draw(){
   ordered.sort((a,b)=>b.depth-a.depth)
   for(let i=0;i<ordered.length;i++){
     const o=ordered[i],j=i*4,u=o.u,v=o.v,f=sin(o.a),g=cos(o.a)
     const x1=(mat[0]*g+mat[4]*f)*o.w,x2=(mat[4]*g-mat[0]*f)*o.h
     const y1=(mat[1]*g+mat[5]*f)*o.w,y2=(mat[5]*g-mat[1]*f)*o.h
     const z1=(mat[2]*g+mat[6]*f)*o.w,z2=(mat[6]*g-mat[2]*f)*o.h
     p.setXYZ(j,o.x-x1-x2,o.y-y1-y2,o.z-z1-z2)
     p.setXYZ(j+1,o.x+x1-x2,o.y+y1-y2,o.z+z1-z2)
     p.setXYZ(j+2,o.x+x1+x2,o.y+y1+y2,o.z+z1+z2)
     p.setXYZ(j+3,o.x-x1+x2,o.y-y1+y2,o.z-z1+z2)
     uv.setXY(j,u,v);uv.setXY(j+1,u+.5,v);uv.setXY(j+2,u+.5,v+.5);uv.setXY(j+3,u,v+.5)
     for(let k=j;k<j+4;k++)c.setXYZW(k,o.r,o.g,o.b,o.alpha)
   }
   for(const attr of [p,c,uv]){
     attr.clearUpdateRanges();if(ordered.length)attr.addUpdateRange(0,ordered.length*4*attr.itemSize)
   }
   submit(6*ordered.length)
 }
 return {begin,puff,draw}
}
function driftwood(root){
 const count=118,mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.9}),count)
 const tmp=new T.Object3D(),rng=seedRandom(15391),palette=[0x64503b,0x422617,0xc1b38e,0x3a5629,0x7c6953]
 mesh.frustumCulled=false;mesh.name='Weather · suspended debris';root.add(mesh)
 for(let i=0;i<count;i++)mesh.setColorAt(i,rgb(palette[floor(rng()*palette.length)]))
 return {begin(){mesh.visible=false;mesh.count=0},
   add(x,y,z,l,angle,tilt,roll){
     if(l<.008||mesh.count===count)return
     tmp.position.set(x,y,z);tmp.rotation.set(tilt,angle,roll);tmp.scale.set(l,l*.133,l*(mesh.count%3?.244:.543))
     tmp.updateMatrix();mesh.setMatrixAt(mesh.count++,tmp.matrix)
     mesh.visible=mesh.instanceMatrix.needsUpdate=true
   }}
}

// Centreline leans with shear aloft. Rotation slows towards the spreading
// condensation skirt at cloud base. Dust, water spray and light debris
// orbit the low-level core on a different time scale.
function vortex(root,puff,wood){
 const n=38,m=37,core=panel(root,n,m,texture('vapour'),3,'Weather · cloudy vortex')
 const tint=rgb(0xffffff)
 return (e,camera)=>{
   const eye=camera.position
   const {id,t,level,power,x,y,z,dx,dz,quality:q}=e
   const dust=id==='dustdevil',water=id==='waterspout'
   const size=(.63+.13*level)*(dust?.27:water?.73:1)
   const wide=size*(.55+.45*power),h=size*(dust?83:water?73:96)
   const base=dust?y:water?-10:y,weight=power*(dust?.72:1)
   const weightLift=(1-smooth(.06,.56,power))*.66
   const X=v=>x+size*(sin(6*v+t*.71)*4*v+1.26*v*sin(v*13+1.66*t)-dx*19*v)
   const Z=v=>z+size*(sin(5*v+t*.42)*3.7*v+1.7*v*cos(v*12+t)-dz*15*v)
   const R=v=>wide*(4.39+8.33*v+(dust?6:48)*pow(v,3.81)+1.25*sin(v*7+t*.56))
   const {p,c,uv}=core
   for(let j=0;j<=m;j++){
     const v=j/m,tx=X(v),tz=Z(v),r=R(v)
     // Approximate optical path length through a turbulent volume. A
     // tangential ray only crosses wisps. Looking from inside the funnel,
     // the near face must dissolve before it cuts across the camera.
     const dv=.007,span=2*dv*h
     const gx=(X(v+dv)-X(v-dv))/span,gz=(Z(v+dv)-Z(v-dv))/span
     const gr=(R(v+dv)-R(max(0,v-dv)))/((v>0?2:1)*dv*h)
     const a0=-1.61*t-v*3.3+.5*sin(v*7+t)
     const f=(1-smooth(.76,1,v))*smooth(weightLift-.038,weightLift+.073,v)
     const alpha=clamp((.65*weight+.28)*f)*weight
     const hue=tint.copy(dust?warm:water?ice:slate).lerp(dust?ochre:water?slate:dark,smooth(.06,.428,v))
     for(let i=0;i<=n;i++){
       const a=tau*i/n,b=a+a0,index=i+j*(n+1)
       const rr=r*(1+.088*sin(4*a-v*11+t)+.037*cos(8*a-v*19)+.038*sin(13*a-v*19+2*t))
       const ca=cos(b),sa=sin(b)
       const light=(.72+.421*sa+.09*cos(a*6-v*14))*(.78+.31*sin(v*3.3))
       const px=tx+rr*ca,py=base+h*v,pz=tz+rr*sa
       const ex=eye.x-px,ey=eye.y-py,ez=eye.z-pz
       const range=max(.01,hypot(ex,ey,ez)),ny=-ca*gx-sa*gz-gr
       const coverage=abs(ex*ca+ey*ny+ez*sa)/(range*Math.sqrt(1+ny*ny))
       const soft=smooth(.04,.86,coverage)*smooth(.22,2.14,range/max(4,r))
       p.setXYZ(index,px,py,pz)
       c.setXYZW(index,hue.r*light,hue.g*light,hue.b*light,alpha*soft*.91)
       uv.setXY(index,(2*i/n)-.046*t,3.9*v-.27*t+sin(a*4+v*11)*.03)
     }
   }
   core.submit()
   const count=floor(111+177*q)
   for(let i=0;i<count;i++){
     const k=i*5,r0=seeds[k],r1=seeds[k+1],r2=seeds[k+2]
     const v=fract(r0+t*(.056+.012*r1)),a=tau*r1-(1.72+.26*r2)*t+7.5*v*v
     const r=R(v)*(.7+.42*r2)
     const s=r*(.77+.784*seeds[k+3]),l=.61+.38*sin(a)+.26*r2
     const color=dust?warm:water?silver:v<.16||i%4===0?slate:dark
     const a0=weight*(1-smooth(.78,1,v))*smooth(weightLift-.065,weightLift+.098,v)
     puff(X(v)+cos(a)*r,base+h*v,Z(v)+sin(a)*r,s,s*(.74+r2*.21),color,a0*(.29+.47*r0),sin(a+v)*.75,i%2,l)
   }
   // Fine condensation streamers break up the rotating silhouette,
   // especially when the player is lifted above the debris inflow.
   for(let i=0;i<floor(39+78*q);i++){
     const k=24051+6*i,v=fract(seeds[k]+t*(.079+.014*seeds[k+1]))
     const a=tau*seeds[k+2]+v*(6.7*v-5.1)-t*(1.68+.29*seeds[k+1])
     const r=R(v)*(.96+.245*seeds[k+3]),s=r*(.23+.36*seeds[k+5])
     const opacity=weight*smooth(weightLift-.02,weightLift+.16,v)*(1-smooth(.61,.98,v))
     const mist=dust?ochre:water?ice:i%3?slate:silver
     puff(X(v)+r*cos(a),base+h*v,Z(v)+r*sin(a),s,s*(1.28+seeds[k+4]),mist,
       opacity*(.19+.25*seeds[k+4]),sin(a+v)*.63+.22,i%2,.86+.46*sin(a))
   }
   // A ragged, rotating scud shelf at the top, not a cap on the funnel.
   if(!dust)for(let i=0;i<106;i++){
     const a=i*.618*tau+t*.122,r=wide*(28+seeds[i+2104]*114),w=wide*(47+seeds[i+2300]*57)
     puff(X(1)+r*cos(a),base+h*(1.036+.19*seeds[i+2100]),Z(1)+r*sin(a),w,w*.57,
       i%6===0?silver:i%5?slate:dark,power*.72,sin(a)*.2,0,.97+.38*sin(a))
   }
   // Narrow ropes orbit the parent circulation, wrapping cloud tags
   // into it at different rates. Debris starts in surface inflow, then
   // follows a helical path and finally ejects on a wide ballistic arc.
   if(!dust)for(let i=0;i<floor(124+q*163);i++){
     const k=11018+i*5,arm=i%4,v=fract(seeds[k]+t*(.088+.009*arm))
     const a=arm*tau*.25-t*.89-v*(4.1+arm*.79)+seeds[k+1]*.24
     const r=R(v)*(1.09+.23*seeds[k+3])+wide*(9.4-9.2*v)
     const s=wide*(1.6+2.6*seeds[k+2]+v*v*5.7)
     const fade=weight*Math.sin(v*Math.PI)*.65
     puff(X(v)+cos(a)*r,base+h*v,Z(v)+sin(a)*r,s,s*1.91,water?ice:arm%2?slate:silver,
       fade,.81*sin(a)+.28,i%2,.88+.37*sin(a))
   }
   if(!water)for(let i=0;i<floor(24+q*42);i++){
     const k=i*7+15212,age=fract(seeds[k]+t*(.22+.061*seeds[k+1]))
     const r=wide*(9+seeds[k+2]*15+32*(age-.49)**2),a=seeds[k+3]*tau-age*6.6
     const tx=x+r*cos(a),tz=z+r*sin(a),h0=e.ground(tx,tz)
     const lift=age*(1-age)*(5+19*seeds[k+4])*power
     const sz=(1.13+5.9*seeds[k+5])*wide
     puff(tx,h0+.35+lift,tz,sz*1.4,sz,clay,power*.73*sin(age*Math.PI),a,i%2,.83+.16*sin(a))
   }
   // Turbulent foot of the funnel.
   for(let i=0;i<39+q*48;i++){
     const k=i*7+3310,a=seeds[k]*tau-t*(1+.42*seeds[k+1])
     const v=fract(seeds[k+2]+t*(.21+.1*seeds[k+3])),r=wide*(4.31+v*seeds[k+4]*14)
     const s=wide*(3+11.3*seeds[k+6])*(.63+v*.46),alpha=weight*(1-v*v)
     const tx=x+cos(a)*r,tz=z+sin(a)*r
     puff(tx,base+v*v*wide*7.6,tz,s,s*(.63+.48*v),water?foam:dust?warm:i%3?clay:slate,
       alpha*.84,a,water?2:i%2,.72+.35*sin(a)+.32*v)
     if(!water&&i<42+q*53){
       const va=fract(t*(.15+.07*seeds[k+4])+seeds[k+2]),rr=r+wide*(6*va)
       wood.add(x+rr*cos(a),base+va*wide*47,z+rr*sin(a),
          (.16+.98*seeds[k+3])*power*size*(1-va),a,t*5+seeds[k+1]*9,a*1.31)
     }
   }
 }
}

function cyclone(root,puff){
 const n=78,m=10,sheet=panel(root,n,m,texture('rain'),3,'Weather · rotating rain shaft')
 return e=>{
   const {x,y,z,t,level,power,quality:q}=e
   const {p,c,uv}=sheet
   const eye=e.eyeRadius||52,rotation=t*(e.southern?.106:-.106),height=142+level*11
   const radius=(a,v)=>eye*(1+.287*v*v+.08*sin(3*a+t*.12-v)+.044*cos(9*a+v*4))
   for(let j=0;j<=m;j++){
     const v=j/m,center=y-16+height*v,a0=rotation+.132*v
     for(let i=0;i<=n;i++){
       const u=tau*i/n,a=u+a0,k=j*(n+1)+i
       const r=radius(u,v)+.06*eye*sin(u*17+v*.56)
       const l=1+.43*sin(a*7+.74*v)+.17*cos(a*13-v*.11)
       const alpha=power*(.044+.73*smooth(0,.66,v))*(1-smooth(.7,1,v))
       p.setXYZ(k,x+r*cos(a),center,z+r*sin(a));uv.setXY(k,11*i/n+v*.21,v*.76+t*.49)
       c.setXYZW(k,slate.r*l,slate.g*l,slate.b*l,alpha)
     }
   }
   sheet.submit()
   const count=108+floor(157*q)
   for(let i=0;i<count;i++){
     const k=i*6,v=seeds[k+1],u=tau*seeds[k+2],a=u+rotation+.12*v
     const r=radius(u,v)+seeds[k+3]*eye*.42
     const tx=x+cos(a)*r,tz=z+sin(a)*r,sz=eye*(.42+.83*seeds[k+4])
     const lift=24+v*height*.82+9*sin(3*a+t*.31)
     const rgb=v<.23?slate:v>.8?silver:dark
     const alpha=power*(.15+.82*smooth(.08,.55,v))
     puff(tx,y+lift,tz,sz,sz*(.57+.52*v),rgb,alpha,.12*sin(7*a+t*.12),i%2,.86+.38*sin(a))
     if(i%3===0)puff(tx,y+height*.24,tz,sz*.53,height*.77,silver,.26*power,-.19,1)
   }
   // Multiple curved bands leave gaps between the eye wall and squall lines.
   for(let i=0;i<194+q*92;i++){
     const k=i*4+3106,rel=seeds[k],a=(i%3)*tau/3+rel*3.69+rotation
     const r=eye*(1.56+4.71*rel+.53*seeds[k+2])
     const tx=x+cos(a)*r,tz=z+sin(a)*r,sz=eye*(1.06+1.17*seeds[k+1])
     const v=seeds[k+3]
     puff(tx,y+height*(.38+.58*v),tz,sz,sz*(.56+.16*rel),v>.62?silver:slate,.73*power,.14*sin(a),0)
     if(i%2===1)puff(tx,y+64,tz,eye*.53,219,slate,.49*power,.189,1)
   }
 }
}

function front(e,puff){
 const {x,y,z,dx,dz,t,power,quality:q,id}=e
 const sand=id==='sandstorm',mist=id==='fog',snow=id==='blizzard',rain=id==='cloudburst',squall=id==='squall'
 const h=mist?23:snow?46:sand?117:164,w=sand?208:302
 const dir=sin(t*.17)
 const count=floor(83+101*q)
 for(let i=0;i<count;i++){
   const k=7*i,f=seeds[k],v=fract(seeds[k+1]+t*.009)
   const cross=(f-.5)*w*2
   const distance=.57*h*(.46-seeds[k+2]*1.17)+h*(.17*cos(f*11)+.082*sin(f*36+dir))
   const tx=x+dx*distance+dz*cross,tz=z+dz*distance-dx*cross
   const py=y+h*(.879*v-.071+.07*cos(f*17+.37*t))
   const sz=h*(.59+.79*seeds[k+3])
   const tint=sand?v<.57?ochre:warm:snow||mist?ice:squall&&v>.43?dark:slate
   const dim=mist?.374:sand?.675:rain?.174:.43
   const alpha=power*dim*(1-smooth(.47,.997,v))*(1-smooth(.34,.51,abs(f-.5)))
   puff(tx,py,tz,sz*(mist?2:1),sz*(squall&&v<.25?1.61:.925),tint,alpha,v*dir*.61,i%2,.62+.84*v)
 }
}
// Gusts are anchored in the world and wrap about the camera on a torus.
// A violent gust bends the streaks in the direction of the simulated wind.
function precipitation(e,camera,puff,wood){
 const {id,t,py,windX,windZ,quality:q}=e
 const power=e.exposure??e.power
 if(power<.004)return
 const snow=id==='blizzard',icePellets=id==='hail'||id==='icestorm',dust=id==='sandstorm'||id==='dustdevil'
 const fog=id==='fog',cyclone=id==='typhoon'||id==='hurricane'||id==='cyclone'
 if(fog||snow||dust||cyclone||id==='squall'||icePellets){
   const offset=camera.position
   for(let i=0;i<42+83*q;i++){
     const k=i*6+6503,w=9+seeds[k+2]*26
     const x=offset.x+88*(fract((seeds[k]*88+e.driftX*.89-offset.x)/88)-.5)
     const z=offset.z+88*(fract((seeds[k+1]*88+e.driftZ*.89-offset.z)/88)-.5)
     const y=py-1+seeds[k+4]*(cyclone?15:8)+cos(i+t*.52)
     const alpha=fog?.51:snow?.52:dust?.48:.199
     puff(x,y,z,w,w*(.18+.36*seeds[k+3]),dust?warm:cyclone?slate:ice,power*alpha*(1-smooth(33,44,hypot(x-offset.x,z-offset.z))),.063*sin(i+t))
   }
 }
 if(fog)return
 const mat=camera.matrixWorld.elements,cp=camera.position
 if(dust||snow){
   // Low, streaming spindrift and saltating sand travel beneath the
   // taller squall. The closest grains bounce from the sampled surface.
   const cross=windX*mat[0]+windZ*mat[2],slope=windX*mat[4]+windZ*mat[6]
   const angle=atan2(slope,cross),radius=31
   for(let i=0;i<32+61*q;i++){
     const k=i*5+11070,age=fract(seeds[k]+t*(.57+seeds[k+1]))
     const x=cp.x+radius*(fract(seeds[k+2]+(.71*e.driftX-cp.x)/radius)-.5)
     const z=cp.z+radius*(fract(seeds[k+3]+(.71*e.driftZ-cp.z)/radius)-.5)
     const ground=e.ground(x,z)
     if(ground<seaLevel||abs(ground-cp.y)>14)continue
     const fade=(1-smooth(.35,.5,hypot(x-cp.x,z-cp.z)/radius))*sin(Math.PI*age)
     const size=.27+1.02*seeds[k+4],lift=.057+age*(1-age)*1.21*size
     puff(x,ground+lift,z,size*4.21,size*.72,snow?foam:ochre,fade*power*.61,angle,2,1.26)
     if(i%2===0)puff(x,ground+lift+.18*seeds[k+4],z,.12*size,.053,snow?ice:warm,fade*power,angle,3,1.41)
   }
 }
 const r=snow||icePellets?17:dust?21:22
 const count=floor((111+508*q)*(cyclone||dust?.49:1))
 const fall=icePellets?24:dust?1.31:snow?3:17
 for(let i=0;i<count;i++){
   const k=5*i+5138
   const vx=windX*(.5+.5*seeds[k]),vz=windZ*(.5+.5*seeds[k]),vy=-(fall*(.83+.37*seeds[k+1]))
   const fraction=.5+.5*seeds[k]
   const sway=snow?.27*sin(t*2.36+i*.58):0
   const x=cp.x+r*(fract(seeds[k+2]+(fraction*e.driftX+sway-cp.x)/r)-.5)
   const z=cp.z+r*(fract(seeds[k+3]+(fraction*e.driftZ-sway*.63-cp.z)/r)-.5)
   const y=cp.y+r*(fract(seeds[k+4]+(t*vy-cp.y)/r)-.5)
   const along=vx*mat[0]+vy*mat[1]+vz*mat[2],up=vx*mat[4]+vy*mat[5]+vz*mat[6]
   const size=(.6+.9*seeds[k])*(snow?.077:icePellets?.069:dust?.034:.017)
   const length=size+hypot(along,up)*(snow?.0031:icePellets?.0027:dust?.009:.023)
   const fade=1-smooth(.31,.5,hypot(x-cp.x,z-cp.z)/r)
   puff(x,y,z,size,length,dust?warm:snow?foam:ice,power*fade*(dust?.68:snow||icePellets?.93:.316),atan2(-along,up),3)
   if(icePellets&&i<58){
     const v=fract(t*3.12+seeds[k+2]),h=v*(1-v)*(.28+e.level*.06)
     puff(x+vx*.023*v,e.ground(x,z)+h+.019,z+vz*.023*v,.066,.061,ice,power*(1-v*v),0,3)
   }else if((cyclone||id==='squall'||dust)&&i<35){
     const age=fract(seeds[k+3]+t*.26)
     wood.add(x,py+.031+sin(age*Math.PI)*2.6,z,power*(.07+.142*seeds[k+2]),t*6+i,i+t*3,i)
   }
 }
}

// Repeated strokes follow the leader. This is an emissive, branched line
// in the world, so roofs, terrain and the flight deck all occlude it.
function discharge(root,puff){
 const maxSeg=194,idx=[]
 for(let i=0;i<maxSeg;i++){const j=i*4;idx.push(j,j+1,j+2,j,j+2,j+3)}
 const paths=layer(root,maxSeg*4,idx,null,10,'Weather · stepped leader and return stroke')
 const {p,c}=paths
 paths.mesh.material.blending=T.AdditiveBlending
 const flash=rgb(0xd7ecff)
 return (e,camera)=>{
   const {t,id,power,x,y,z}=e
   const pulse=e.flash||0
   if(pulse<.026||power<.015)return
   const seed=seedRandom(48139+e.stroke*791)
   const tx=e.boltX,tz=e.boltZ,ty=e.boltY
   const mat=camera.matrixWorld.elements,x0=mat[0],y0=mat[1],z0=mat[2]
   let n=0
   const branch=(X,Y,Z,start,length,dx,dz,scale)=>{
     for(let i=1;i<=length&&n<maxSeg;i++){
       const f=i/length,s=seed()-.5
       // Near the ground the final attachment channel is much finer
       // than the stepped leader. Taper subsidiary forks toward the soil.
       const detail=scale===1&&i<=13?.16:scale===1?1:.29
       const X2=X+(dx+(seed()-.5)*6.86)*detail,Y2=Y+start*(.7+.6*seed())*detail,Z2=Z+(dz+s*8.26)*detail
       const k=4*n++,w=(.071*(1-.46*f)+.035*seed())*scale
       p.setXYZ(k,X+x0*w,Y+y0*w,Z+z0*w);p.setXYZ(k+1,X2+x0*w,Y2+y0*w,Z2+z0*w)
       p.setXYZ(k+2,X2-x0*w,Y2-y0*w,Z2-z0*w);p.setXYZ(k+3,X-x0*w,Y-y0*w,Z-z0*w)
       const bright=pulse*scale
       for(let b=0;b<4;b++)c.setXYZW(k+b,3.61,5.1,8.61,bright)
       puff(X,Y,Z,w*20,w*21,flash,.41*bright,0,3,2.5)
       if(scale===1&&(i===5||i===11))branch(X,Y,Z,-.85,5+floor(seed()*7),seed()*4-2,seed()*3-1.5,.41)
       if(scale===1&&i>12&&i<53&&seed()<.132)branch(X,Y,Z,-1.427,5+floor(seed()*9),seed()*7-3.5,seed()*6-3,.48)
       X=X2;Y=Y2;Z=Z2
     }
     if(scale===1)puff(X,Y,Z,156,138,flash,.71*pulse*power,0,1,1.87)
   }
   branch(tx,ty-.15,tz,3.86,55,.96,-.77,1)
   paths.submit(n*6)
   puff(tx,ty,tz,9,11,flash,.42*pulse*power,0,2,1.68)
   const age=e.age%(id==='lightning'?1.92:4.622)
   if(age<.39)for(let j=0;j<31;j++){
     const a=j*2.39996,r=age*(1.7+seed()*6.1),h=age*(seed()*5.9-4.9*age)
     if(h>0)puff(tx+r*cos(a),ty+.14+h,tz+r*sin(a),.054,.127,foam,pulse,a,3,3.53)
   }
 }
}

// Long-wave displacement is identical to the vehicle force model. An
// irregular lattice gives the breaking face more detail than the offshore
// skirts. Crests carry entrained air, receding flotsam and overblown spray.
function heightCache(){
 const n=2048,keys=new Float64Array(n),heights=new Float64Array(n)
 let sampleHeight,lastSerial
 return {
   use(e){
     if(e.ground!==sampleHeight||e.serial!==lastSerial){
       keys.fill(NaN);sampleHeight=e.ground;lastSerial=e.serial
     }
   },
   sample(x,z){
     const a=floor(x*.31),b=floor(z*.31),key=a*11314157+b
     const i=(Math.imul(a,7951)+Math.imul(b,6301))&(n-1)
     if(keys[i]!==key){heights[i]=sampleHeight(x,z);keys[i]=key}
     return heights[i]
   }
 }
}
// Cluster vertices on each bore. Each segment resolves both trough
// and crest, so the foam stays attached even when the eye overtakes it.
function tsunamiAxis(u){
 const centre=u<.28?-315:u<.59?-176:0
 const a=u<.28?0:u<.59?.28:.59,b=u<.28?.28:u<.59?.59:1
 const lo=u<.28?-429:u<.59?-245:-88,hi=u<.28?-245:u<.59?-88:49
 const q=2*(u-a)/(b-a)-1
 return centre+q*(.28+.72*q*q)*(q<0?centre-lo:hi-centre)
}
function waveField(root,puff,wood,small){
 const n=small?44:76,m=small?78:132,count=(n+1)*(m+1)
 const fluid=panel(root,n,m,null,1,'Weather · moving flood surface')
 const froth=panel(root,n,m,impactTexture('froth'),2,'Weather · bore and foam')
 const detail=impactTexture('gradient')
 const runup=small?29:54,skirt=panel(root,2*runup,6,froth.mesh.material.map,3,'Weather · shore wash')
 const waterMat=new T.MeshStandardMaterial({map:impactTexture('ripple'),normalMap:reliefMap(detail),
   roughness:.246,envMapIntensity:.78,side:T.DoubleSide,transparent:true,
   opacity:1,forceSinglePass:true,depthWrite:false,vertexColors:true})
 const normal=fluid.mesh.geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
 const index=fluid.mesh.geometry.index.array
 // Lateral tangent x stream tangent points down. Reverse the winding to
 // light the sky-facing side with the upward physical normal.
 for(let j=0;j<index.length;j+=3){const a=index[j];index[j]=index[j+2];index[j+2]=a}
 fluid.mesh.material.dispose();fluid.mesh.material=waterMat
 fluid.mesh.receiveShadow=true
 const water=rgb(0x0),tint=rgb(0x0),terrain=heightCache()
 const A=new Float32Array(count),lateral=new Float32Array(n+1),axis=new Float32Array(m+1)
 return (e,camera)=>{
   const eye=camera.position
   const {id,t,level,x,z,dx,dz,quality:q,power}=e
   const tsunami=id==='tsunami',rogue=id==='rogue',surge=id==='surge',flash=id==='flashflood',river=flash||id==='flood'
   terrain.use(e)
   const width=tsunami?880:rogue?240:surge?780:flash?111:424
   const extent=tsunami?478:rogue?142:surge?1250:flash?231:802,offset=tsunami?429:rogue?99:flash?184:extent*.5
   const {p,c,uv}=fluid
   waterMat.roughness=river?.43:.212
   waterMat.normalScale.setScalar((river?.39:.69)*(.53+.47*power))
   const {p:foamP,uv:foamUV,c:foamC}=froth
   const strength=(.27+.146*level)*power
   const dir=e.px-x,across=dir*dz-(e.pz-z)*dx
   for(let i=0;i<=n;i++){
     const u=i*2/n-1
     lateral[i]=width*u*(.046+.954*u*u)
   }
   for(let j=0,k=0;j<=m;j++){
     const a0=extent*j/m-offset
     const along=axis[j]=tsunami?tsunamiAxis(j/m):river||surge?a0*(.158+.842*(a0/(a0<0?offset:extent-offset))**2):a0
     for(let i=0;i<=n;i++,k++){
       const side=lateral[i],tx=x+along*dx+side*dz,tz=z+along*dz-side*dx
       const h=hazardWater(e,tx,tz)
       const ripple=sin(tx*.624-t*1.47)*cos(tz*.84+t*1.85)+.56*sin(tx*1.54+tz*1.12-t*2.94)+.34*sin(.105*tx+tz*.82-t*1.03)
       const crest=river?1:smooth(.3,11,h-seaLevel)
       const sy=h+strength*(river?.087:.138+.335*crest)*ripple
       p.setXYZ(k,tx,sy,tz);foamP.setXYZ(k,tx,sy+.039,tz)
       const wobble=.35*sin(t*.71+side*.23+along*.17)+.18*cos(along*.59-t*.92+side*.33)
       uv.setXY(k,(side+wobble)*.108,(along+t*.586+.56*wobble)*.091)
       foamUV.setXY(k,(side+sin(t+along*.47)*.54+wobble)*.172,(along+t*1.15+wobble)*.141)
       A[k]=ripple
     }
   }
   for(let j=0,k=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
     const left=k-(i?1:0),right=k+(i<n?1:0),up=k+(j<m?n+1:0),down=k-(j?n+1:0)
     const dh=(p.getY(right)-p.getY(left))/(lateral[right-k+i]-lateral[left-k+i])
     const dv=(p.getY(up)-p.getY(down))/(axis[min(j+1,m)]-axis[max(j-1,0)])
     const h=p.getY(k),rel=river?h-e.base+.21:h-seaLevel,rough=clamp(abs(dh)*.56+abs(dv)*.82+.23*A[k])
     const opacity=(1-smooth(.56,.98,abs(lateral[i])/width))*(1-smooth(.82,.999,abs(2*(axis[j]+offset)/extent-1)))
     const strength=opacity*smooth(0,river?.21:1.02,rel)*smooth(.001,.26,power)
     const crest=river?smooth(0,2.23,rel):smooth(6.7,16.82,rel)
     const air=clamp(rough*.64+(flash?.31:river?.109:rogue?.31:.35)*crest)
     const brightness=clamp(.65+.29*A[k]+.36*rough)
     if(river)water.copy(clay).lerp(ochre,brightness)
     else water.copy(low).lerp(mid,.16+brightness*.64).lerp(rise,.42*crest)
     // Derive the optical normal directly from the non-uniform physical
     // grid. Grazing reflections brighten crests and shelter troughs.
     const vx=eye.x-p.getX(k),vy=eye.y-h,vz=eye.z-p.getZ(k)
     const nx=-dh*dz-dv*dx,nz=dh*dx-dv*dz
     const inv=1/Math.sqrt(1+nx*nx+nz*nz)
     normal.setXYZ(k,nx*inv,inv,nz*inv)
     const dot=clamp(abs(vx*nx+vy+vz*nz)/max(.001,Math.sqrt((vx*vx+vy*vy+vz*vz)*(1+nx*nx+nz*nz))))
     const shine=(river?.21:.58)*pow(1-dot,5)*(.61+.39*brightness)
     water.lerp(silver,shine).multiplyScalar(.83+.34*clamp(.5+nx*.69+nz*.45))
     // Floodwater picks up silt as it crosses a shallow shelf.
     if(!river&&rel>2&&abs(vx)+abs(vz)<141){
       const bed=terrain.sample(p.getX(k),p.getZ(k))
       water.lerp(clay,.32*smooth(-9,.3,bed)*(1-.67*crest))
     }
     // Subsurface scatter lights the lip through the steep face. River
     // sediment absorbs most of that light before it reaches the eye.
     if(!river)water.lerp(rise,.18*crest)
     water.lerp(foam,air*air*.176)
     c.setXYZW(k,water.r,water.g,water.b,strength*(.856+.128*rough))
     tint.copy(river?ice:foam).multiplyScalar(.65+brightness*.73)
     const streak=.81+.18*sin(lateral[i]*.36-t*.52+axis[j]*.63)
     foamC.setXYZW(k,tint.r,tint.g,tint.b,strength*streak*clamp((air-.129)*1.32))
   }
   normal.needsUpdate=true
   fluid.submit();froth.submit()
   // Local white water follows the actual submerged hulls. Relative
   // flow controls the two wakes and the ballistic spray off the bow.
   for(const o of e.wakes||[]){
     const surface=hazardWater(e,o.x,o.z),depth=surface-o.y+o.h*.5
     if(depth<.04||depth>o.h+1.35)continue
     const vx=dx*e.speed-o.vx,vz=dz*e.speed-o.vz
     const speed=hypot(vx,vz),k=clamp(speed*.145)*clamp(depth*2)
     if(k<.06)continue
     const l=clamp(speed/14),ax=vx/speed,az=vz/speed
     for(let j=0;j<7+q*14;j++){
       const seed=8000+4*j,a=fract(t*(1.13+.5*seeds[seed])+seeds[seed+1])
       const dir=j%2?1:-1,w=dir*(o.d*.39+.31*seeds[seed+3]+a*.66*k)
       const path=-o.w*.37+a*(o.w*.95+1.45)
       const x=o.x+path*ax-w*az,z=o.z+path*az+w*ax
       const h=hazardWater(e,x,z)
       const height=4*a*(1-a)*(.16+l*.87)*seeds[seed+2]
       const scale=(.21+seeds[seed]*.72)*(1.15+a)*k
       puff(x,h+.082+height,z,scale*1.4,scale*.81,foam,(1-a*a)*k*.82,dir*a,2,1.2)
     }
   }
   if(tsunami||flash){
     // A shallow, broken toe runs ahead of the bore. Locate its foot
     // against the local ground independently on each transverse slice.
     // The film meets the wave at the back and thins to scattered foam.
     const lead=dir*dx+(e.pz-z)*dz
     const crest=flash||lead>-88?0:lead>-245?-176:-315
     if(abs(lead-crest)<65){
       const {p,uv,c}=skirt
       for(let i=-runup;i<=runup;i++){
         const side=across+i*(small?.95:.64)
         const u=sin(side*.017+t*.32)*2+sin(side*.071-t*.56)*.83
         let a=crest-(tsunami?u:0)-12,b=a+30,h=0,tx=0,tz=0
         for(let step=0;step<7;step++){
           const m=(a+b)*.5
           tx=x+m*dx+side*dz;tz=z+m*dz-side*dx
           h=hazardWater(e,tx,tz)
           if(h>terrain.sample(tx,tz)+.18)a=m
           else b=m
         }
         const base=terrain.sample(tx,tz),fade=1-smooth(.78,.998,abs(i/runup))
         const k0=strength*fade*(1-smooth(.56,1.4,abs(base-h)))*smooth(seaLevel-.04,seaLevel+.74,base)
         const pulse=.54+.21*sin(side*1.73+t*3.56)+.17*cos(side*4.02-t*5.43)+.089*sin(side*7.31+t*6)
         for(let j=0;j<7;j++){
           const v=j/6,d=-.68+v*(1.46+2.53*pulse),X=tx+dx*d,Z=tz+dz*d
           const level=terrain.sample(X,Z)
           const k=j*(2*runup+1)+i+runup
           const swell=max(hazardWater(e,X,Z),level)+.063+(.166+.33*pulse)*(1-v)**2
           p.setXYZ(k,X,swell,Z)
           uv.setXY(k,side*.26+.04*pulse,d*.43+t*.45)
           const foaminess=.74+.21*pulse+.19*sin(t*4+j+side*2.6)
           const tint=1-smooth(.29,1,v)
           const mask=k0*(1-smooth(1,3,abs(level-base)))*(1-smooth(.51,1,v))
           c.setXYZW(k,foaminess*(.12+.93*tint),foaminess*(.26+.89*tint),foaminess*(.26+.98*tint),mask)
         }
         if(k0<.012)continue
         const k=5600+4*(runup+i),a0=fract(t*1.92+seeds[k])
         const w=.59+a0*1.42,reach=(1.17+1.14*pulse)*a0
         puff(tx+dx*reach,base+.141+2.74*a0*(1-a0)*pulse,tz+dz*reach,w*1.59,w*.94,river?ice:foam,
           (.84+.2*seeds[k+2])*k0*(1-a0*a0),a0-.5,2,1.23)
         const v=fract(t*1.13+seeds[k+1]),d=v*(1.34+1.13*pulse)
         puff(tx+dx*d,base+.22+4*v*(1-v)*pulse,tz+dz*d,1.67,1.06,river?ice:foam,
           .83*k0*(1-v*v),v-.7,2,1.23)
       }
       skirt.submit()
     }
   }
   if(tsunami||rogue||flash){
     // The foam head outruns the water below it. Spray blows forward,
     // falls under gravity, then vanishes into the same moving surface.
     for(let i=0;i<96+q*198;i++){
       const k=9100+i*8,lifetime=.8+.86*seeds[k],age=fract(t/lifetime+seeds[k+1])
       const sheet=tsunami?(i%5===0?-315:i%5===1?-176:0):0
       const side=(seeds[k+2]-.5)*(flash?70:242)+across*.87
       const along=sheet-(sin(side*.017+t*.32)*2+sin(side*.071-t*.56)*.83)
       const cx=x+along*dx+side*dz,cz=z+along*dz-side*dx
       const h=hazardWater(e,cx,cz),lift=clamp((h-(river?e.base:seaLevel))/(river?1.38:11))
       if(h<terrain.sample(cx,cz)||lift<.01)continue
       const reach=lift*age*(flash?3.5:7.7)*(.61+seeds[k+3])
       const up=lift*(flash?.48:1)*age*(7.92+seeds[k+4]*4.61-9.81*age)*lifetime
       const s=(.76+seeds[k+5]*2.44)*(1+.79*age)
       puff(cx+dx*reach,h+up-.13,cz+dz*reach,s*1.61,s*(.86+.59*age),foam,
         lift*power*(1-age*age)*.89,age-1,i%3?2:1,1.44)
     }
   }
   const total=floor(125+266*q)
   for(let i=0;i<total;i++){
     const k=7*i+1457,r1=seeds[k],r2=seeds[k+1],age=fract(t*(.66+seeds[k+3]*.27)+seeds[k+2])
     const sheet=tsunami?i%4<2?0:i%4===2?-176:-315:0
     const along=sheet+(surge||river&&!flash?122*(r2-.5):(r2-.81)*18)+age*3.65
     const side=(r1-.5)*(flash?88:372)+across*.61
     const tx=x+along*dx+side*dz,tz=z+along*dz-side*dx
     const h=hazardWater(e,tx,tz),rel=river?h-e.base+.21:h-seaLevel
     const fade=smooth(.27,river?1.3:7,rel)
     if(fade<.001||h<terrain.sample(tx,tz)-.07)continue
     const s=(river?.39:1.01)*(2.41+seeds[k+4]*7.2)
     const sy=h+age*(1-age)*s
     puff(tx,sy,tz,s,s*(.48+age*.36),foam,power*fade*(1-age*age)*.76,age*.49,i%4?2:1,1.3)
     if(i<75)wood.add(tx,h+.07,tz,power*fade*(.14+1.02*seeds[k+5]),seeds[k+6]*tau+.63*t,t+.15*i,.207*sin(t*2+i))
   }
 }
}
// When the bore passes the eye, tint the atmosphere and allow particles
// suspended under the surface to rise past the camera, even in a cockpit.
const mistColor=rgb(0xb4cad6),dustColor=rgb(0xbd8b54),blue=rgb(0x30475c)
function immersion(e,scene,camera,puff){
 const {x,y,z}=camera.position,t=e.t,fog=scene.fog
 const wet=hazardWater(e,x,z)-y
 if(wet<=0||!fog?.isFogExp2)return
 const amount=smooth(0,.74,wet)*smooth(0,.25,e.power)
 const river=e.id==='flood'||e.id==='flashflood'
 fog.density=max(fog.density,(river?.274:.172)*amount)
 fog.color.lerp(river?clay:low,amount*.97)
 for(let i=0;i<90;i++){
   const k=i*5,b=fract(seeds[k]+t*(.12+.252*seeds[k+1]))
   const scale=.018+.068*seeds[k+2],r=3.6*b
   const tx=x+10*seeds[k+3]-5+e.dx*r,tz=z+10*seeds[k+4]-5+e.dz*r
   const ty=y-1.93+b*min(3.97,wet+1.93)
   puff(tx,ty,tz,scale,scale*(1.1+.28*sin(t*3+i)),river?warm:foam,amount*4*b*(1-b),0,3)
 }
}
function airDensity(e,scene){
 const {id,power,level}=e,fog=scene.fog
 if(!fog?.isFogExp2)return
 const sand=id==='sandstorm',white=id==='blizzard'||id==='fog',thick=white||sand
 const alpha=e.exposure??power
 const rate=id==='fog'?.052:thick?.029:id==='tornado'?.002:.0073
 fog.density=max(fog.density,rate*alpha*(.48+.12*level))
 fog.color.lerp(white?mistColor:sand?dustColor:blue,(thick?.86:.26)*alpha)
}
export function stormArt(parent){
 const group=new T.Group()
 group.name='Dynamic weather and flooding';parent.add(group);group.visible=false
 const glass=volume(group),debris=driftwood(group)
 const {puff}=glass
 let tube,wall,flood,bolt,modified
 const initial=rgb(0),applied=rgb(0)
 let before,after
 function restore(){
   if(modified&&modified.density===after&&applied.equals(modified.color)){
     modified.color.copy(initial);modified.density=before
   }
   modified=null
 }
 function clear(){group.visible=false;restore()}
 function update(e,camera){
   if(!e||!stormIds.has(e.id)||!(e.power>.0001)||e.distance>max(4200,e.radius*13)){clear();return}
   restore()
   if(parent.fog?.isFogExp2){
     modified=parent.fog;initial.copy(modified.color);before=modified.density
   }
   group.visible=true
   for(const o of group.children)o.visible=false
   const {id}=e
   glass.begin(camera);debris.begin()
   if(id==='tornado'||id==='dustdevil'||id==='waterspout'){
     tube??=vortex(group,puff,debris)
     tube(e,camera)
     if(id!=='dustdevil')precipitation(e,camera,puff,debris)
   }else if(id==='tsunami'||id==='surge'||id==='rogue'||id==='flood'||id==='flashflood'){
     flood??=waveField(group,puff,debris,handheld||e.quality<=.56)
     flood(e,camera);immersion(e,parent,camera,puff)
   }else{
     if(id==='typhoon'||id==='hurricane'||id==='cyclone'){
       wall??=cyclone(group,puff)
       wall(e)
     }else if(id!=='hail'&&id!=='icestorm')front(e,puff)
     precipitation(e,camera,puff,debris)
   }
   if(id==='lightning'||id==='cloudburst'||id==='typhoon'||id==='hurricane'||id==='squall'||id==='cyclone'||id==='tornado'){
     bolt??=discharge(group,puff)
     bolt(e,camera)
   }
   if(!e.wash||id==='surge')airDensity(e,parent)
   if(modified){after=modified.density;applied.copy(modified.color)}
   glass.draw()
 }
 function dispose(){
   clear();group.removeFromParent()
   const maps=new Set()
   group.traverse(o=>{
     if(o.isInstancedMesh)o.dispose()
     o.geometry?.dispose()
     if(o.material?.map)maps.add(o.material.map)
     if(o.material?.normalMap)maps.add(o.material.normalMap)
     o.material?.dispose()
   })
   for(const map of maps)map.dispose()
 }
 return {update,clear,dispose}
}
