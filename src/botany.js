import * as T from 'three'
import { PI, tau, cos, sin, V, seedRandom, smooth } from './model.js'

// Each plant is built twice at the same scale. Distant versions keep the same
// branch points, bend and flower locations, with fewer cross sections.
function specimen(kind,near){
 const pos=[],rgb=[],traits=[],index=[]
 const rand=seedRandom(7025+731*kind)
 const range=(lo,hi)=>lo+(hi-lo)*rand()
 const tint=hex=>new T.Color(hex)
 function point(x,y,z,c,k,u=0,v=0,part=0){
   pos.push(x,y,z)
   rgb.push(c.r*k,c.g*k,c.b*k)
   traits.push(u,v,part)
 }
 function strip(n,m,f){
   const start=pos.length/3
   for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
     f(i/n,j/m)
     const a=start+i*(m+1)+j,b=a+m+1
     if(i<n&&j<m)index.push(a,a+1,b,a+1,b+1,b)
   }
 }
 function stem(path,r,c){
   strip(near?4:2,near?4:3,(u,v)=>{
     const [x,y,z]=path(u),a=v*tau,h=r*(1-.53*u)
     point(x+h*cos(a),y,z+h*sin(a),c,.48+.51*u,0,u)
   })
 }
 function blade(root,theta,height,reach,width,arch,twist,c,sage=false){
   const a=cos(theta),b=sin(theta)
   strip(near?(sage?6:4):2,near&&sage?2:1,(t,v)=>{
     // Keep extra stations at the curved tip, where the silhouette changes fastest.
     const u=sage&&near?t+.139*sin(t*PI):t
     const q=2*v-1
     const widthAt=width*(sage?.018+Math.pow(Math.max(0,sin(PI*u)),.661):(.054+.96*(1-u)**.715))
     const roll=.25+twist*u,edge=q*widthAt
     const sweep=reach*(.245*u+.755*u*u)
     const distance=sweep+edge*sin(roll)
     const lateral=edge*cos(roll)+twist*.056*height*sin(PI*u)
     const lift=u*height+arch*sin(PI*u)+Math.abs(edge)*.24+edge*.38*sin(roll)
     const value=(.27+.83*smooth(0,.85,u))*(1+.127*q+.083*(1-Math.abs(q)))
     point(root[0]+a*distance-b*lateral,root[1]+lift,root[2]+b*distance+a*lateral,
       c,value,q,u,sage?2:1)
   })
 }
 function bead(center,r,h,c,part=0){
   strip(near?4:2,near?7:4,(u,v)=>{
     const a=tau*v,rad=r*(.022+.978*sin(u*PI))
     point(center[0]+rad*cos(a),center[1]-h*cos(u*PI),center[2]+rad*sin(a),c,.44+.62*u,0,u,part)
   })
 }
 function stemmed(x,z,h,dx,dz,c,bow){
   const path=u=>[x+dx*u*u+bow*sin(PI*u),u*h,z+dz*u]
   stem(path,.00465,c)
   return path
 }
 function flower(head,r,tilt,rotation,poppy){
   const ct=cos(tilt),st=sin(tilt)
   function world(x,y,z,c,k,u,v,part){
     point(head[0]+x,head[1]+y*ct+z*st,head[2]+z*ct-y*st,c,k,u,v,part)
   }
   const count=poppy?5:12
   const petals=poppy?[0xf44921,0xee381e,0xed301b,0xff511f,0xe7391d]:
     kind===5?[0xfac739,0xffc22e,0xffad15]:[0xfff9db,0xfffce9,0xfff7da,0xfffdee]
   for(let i=0;i<count;i++){
     const a=rotation+tau*i/count+.069*sin(i*2.16),m=cos(a),n=sin(a)
     const length=r*range(.864,1.05),tip=range(-.16,.14),c=tint(petals[i%petals.length])
     const width=poppy?.725:.204
     strip(near?(poppy?5:3):2,near?(poppy?5:2):1,(u,v)=>{
       const q=v*2-1
       const outline=poppy?.069+.953*sin(PI*(.783*u+.028))**.836:
         .139+.861*Math.max(0,sin((.794*u+.065)*PI))**.531
       const across=q*width*outline
       const reach=.096+u*(poppy?.855-.125*q*q:.944-.117*q*q)
       const crinkle=poppy?.054*sin(9*q+3*i)*u*u+.045*q*q:.024*q*q
       const curl=poppy?.133*u+.316*u*u+.064*(i%2)*u:.128*sin(PI*u)-.041*u
       const y=length*(curl+crinkle+tip*u*u+.043*q)
       const base=poppy?.114+.913*smooth(.055,.43,u):.737+.36*smooth(0,.371,u)
       world(length*(m*reach-n*across),y,length*(n*reach+m*across),c,base*(1-.07*q*q),q,u,3)
     })
   }
   const cone=poppy?.218:.289
   strip(near?4:2,near?12:6,(u,v)=>{
     const a=v*tau,d=cone*r*(.03+.973*sin(PI*u))
     const col=poppy?(u>.73?0x757139:0x381d24):(u>.37?0xffb223:0xa45a0d)
     world(d*cos(a),r*(.073-.165*cos(PI*u)),d*sin(a),tint(col),.81+.23*u,cos(a)*u,sin(a)*u,4)
   })
   if(near&&poppy)for(let i=0;i<13;i++){
     const a=i*tau/13,d=.248*r
     const x=cos(a)*d,z=sin(a)*d
     const stigma=tint(i%4===1?0x9f6121:0x391825)
     strip(1,1,(u,v)=>world(x*(.54+.54*u)+.071*r*(v-.5),u*.257*r,z*(.54+.54*u)-.058*r*(v-.5),
        stigma,1,0,0,4))
   }
 }
 const green=tint(0x617a3b),olive=tint(0x889951),grey=tint(0x839d6d)
 if(kind===0||kind===1){
   const sage=kind===1,leaves=sage?13:19
   for(let i=0;i<leaves;i++){
     const a=i*2.399+range(-.33,.33),distance=range(.006,sage?.048:.071)
     const h=range(.067,sage?.203:.274)*(1-.23*distance/.071)
     const reach=range(.064,sage?.178:.165),w=range(.68,1.28)*(sage?.024:.0062)
     const shape=range(.11,.44),twist=range(-1.48,1.48)
     const c=sage?[green,grey,olive,grey][i%4]:[green,olive,tint(0x8b943e),tint(0xac9d55)][i%4]
     if(near||i%2===0)blade([cos(a)*distance,0,sin(a)*distance],a,h,reach,w,h*shape,twist,c,sage)
   }
 }else if(kind===2){
   // Wild oat panicles hang from short, arched pedicels.
   const straw=tint(0xc4a258),glume=tint(0xe1bd73)
   for(let j=0;j<3;j++){
     const h=[.298,.401,.33][j],dx=[-.091,.041,.105][j],z=(j-1)*.041
     const path=stemmed((j-1)*.031,z,h,dx,.023,olive,.013)
     for(let b=0;b<2;b++)blade(path(.1+.19*b),2.47*b+j,.094,.091,.0059,.031,.6,green)
     for(let i=0;i<7;i++){
       const p=path(.678+i*.05),a=i*2.42+j*.57
       const len=.061-i*.006,tx=len*cos(a),tz=len*sin(a)
       const y=.044-i*.003
       if(!near&&i%2)continue
       strip(near?3:1,1,(u,v)=>{
         const w=(v-.5)*.0031
         point(p[0]+u*tx+w*sin(a),p[1]+u*y+.009*sin(PI*u),p[2]+u*tz+w*cos(a),straw,.85,0,u)
       })
       const q=[p[0]+tx,p[1]+y,p[2]+tz]
       for(let k=0;k<(near?2:1);k++){
         const f=a+k*1.21
         strip(near?3:2,1,(u,v)=>{
           const w=(v-.5)*(.002+.01*sin(PI*u))
           point(q[0]+.022*u*cos(f)-w*sin(f),q[1]-.026*u,q[2]+.022*u*sin(f)+w*cos(f),
             glume,.847+.245*u,2*v-1,u,5)
         })
       }
     }
   }
 }else{
   const poppy=kind===3
   for(let i=0;i<2;i++){
     const h=(poppy?.361:.288)*(i?.762:1),x=i?.043:-.027,dx=i?.049:-.037
     const path=stemmed(x,.016*i,h,dx,i?.039:-.013,green,.019)
     for(let j=0;j<(near?3:1);j++)blade(path(.17+j*.185),j*2.33+.9*i,.068,.059,.009,.013,.45,green,true)
     if(i&&poppy){
       const tip=path(1)
       bead(tip,.013,.018,tint(0x778339))
     }else flower(path(1),poppy?.055:i?.032:.041,i?.44:poppy?.942:.733,i*1.18,poppy)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('plant',new T.Float32BufferAttribute(traits,3))
 g.setIndex(index)
 g.computeVertexNormals()
 return g
}

function plantMaterial(){
 const u={gustTime:{value:0},breeze:{value:.22},sunTint:{value:new T.Color()},sunFacing:{value:V()},dew:{value:0}}
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 function bend(shader){
   Object.assign(shader.uniforms,u)
   shader.vertexShader='uniform float gustTime,breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 root=instanceMatrix[3].xyz;
     mat3 basis=mat3(instanceMatrix);
     vec3 h=basis*position;
     float height=max(.0,h.y);
     float phase=root.x*1.157+root.z*.742;
     float wave=.546*sin(phase+gustTime*2.16)+.27*sin(root.x*2.58+gustTime*3.58);
     wave+=.23*sin(phase*3.07+gustTime*6.23+h.y*2.7+h.x*8.);
     float lean=height*height*breeze*(1.338+1.076*wave);
     vec3 flow=vec3(-lean,-lean*(.031+.212*breeze),-.275*lean+.28*lean*wave);
     // Curl blades along the masonry face, releasing them above the curb.
     float side=sign(root.z);
     float excess=side*(root.z+h.z+flow.z)-(2.819+.187*smoothstep(.188,.342,height+flow.y));
     flow.z-=side*.5*(excess+sqrt(excess*excess+.00026));
     vec3 scaleSq=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
     transformed+=(flow*basis)/scaleSq;
   `)
 }
 shadow.onBeforeCompile=bend
 m.onBeforeCompile=shader=>{
   bend(shader)
   shader.vertexShader='attribute vec3 plant; varying vec3 detail;\n'+shader.vertexShader.replace(
     '#include <color_vertex>','#include <color_vertex>\n detail=plant;')
   shader.fragmentShader='varying vec3 detail; uniform vec3 sunTint,sunFacing;uniform float dew;\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
      float part=detail.z;
      vec2 st=detail.xy;
      float resolve=1.-smoothstep(.17,.68,fwidth(st.x));
      float rib=exp(-abs(st.x)*24.);
      float vein=cos(48.*(st.y-abs(st.x)*(.154-.048*st.y))+.7*sin(st.y*18.));
      float leaf=1.-step(2.5,part),petal=step(2.5,part)*(1.-step(3.5,part));
      float line=step(.5,part)*leaf*(rib*.372+.091*vein-.04);
      line+=step(1.5,part)*leaf*(.092*step(.85,abs(st.x))+.085*cos(8.5*st.x-4.*st.y));
      line+=petal*.088*cos(15.31*st.x+2.6*st.y)*st.y;
      line+=step(3.5,part)*(1.-step(4.5,part))*.113*sin(st.x*32.)*cos(st.y*32.);
      outgoingLight*=1.+resolve*line;
      vec3 L=mat3(viewMatrix)*sunFacing;
      vec3 eyeDir=normalize(vViewPosition);
      float through=max(0.,-dot(normal,L));
      float forward=pow(max(0.,-dot(eyeDir,L)),3.);
      float transmit=(.104+.49*through+.36*forward)*(.77+.56*petal+.25*st.y);
      outgoingLight+=sunTint*diffuseColor.rgb*transmit;
      outgoingLight*=1.-.231*dew;
      outgoingLight+=sunTint*pow(max(0.,dot(normal,normalize(eyeDir+L))),25.)*(.014+.077*dew);
      #include <opaque_fragment>
    `)
 }
 function update(t,w){
   const {wind=.22,dusk=0,cover=0,rain=0,wet=0,fog=0,flash=0,night=0}=w
   u.gustTime.value=t
   u.breeze.value=wind
   u.dew.value=wet
   u.sunFacing.value.set(.061-.133*dusk-.058*night,.384-.211*dusk+.34*rain+.12*cover-.207*night,.93).normalize()
   u.sunTint.value.setRGB(1-.691*night,.883-.418*dusk-.293*night,.596-.41*dusk+.404*night)
     .multiplyScalar((1-.942*cover)*(1-.735*fog)*(.93+.41*dusk-.694*night)+flash*.83)
 }
 return {m,shadow,update}
}

// Draw the same patches in the main and reflected views. The instance lists
// change only at metre boundaries, leaving wind and light to the GPU.
export function createVerge(scene){
 const meadow=new T.Group()
 meadow.name='Coastal sage, poppies and wild oats'
 scene.add(meadow)
 const rand=seedRandom(815739),range=(lo,hi)=>lo+rand()*(hi-lo)
 const mat=plantMaterial(),plants=Array.from({length:6},()=>[])
 const object=new T.Object3D()
 function put(k,x,z,scale,side){
   const flower=k>=3
   object.position.set(x,-.004,side*z)
   object.rotation.set(0,(side<0?PI:0)+range(-1,1)*(flower?1.16:PI),0)
   object.scale.set(scale*range(.84,1.17),scale*range(.81,1.17),scale*range(.83,1.18))
   object.updateMatrix()
   const tint=range(.786,1.135)
   const hue=flower?new T.Color().setRGB(tint,tint*range(.81,1.11),tint*range(.85,1.18)):
     new T.Color().setRGB(tint*range(.8,1.07),tint,tint*range(.836,1.21))
   plants[k].push({x,matrix:object.matrix.clone(),hue})
 }
 for(const s of [-1,1]){
   const density=x=>.552+.186*sin(.891*x+s*.84)+.153*cos(1.582*x+s*1.421)+.129*sin(3.833*x)
   for(let x=-108;x<363;x+=range(.109,.207)){
     const bridge=x>72&&x<192, d=density(x)
     const height=(bridge?.831:1)*(.799+.498*d)
     const z=range(2.643,2.805)
     put(rand()<.54?0:1,x,z,height*range(.812,1.21),s)
     if(rand()<d*.71)put(rand()<.71?0:1,x+range(-.069,.111),range(2.578,2.634),height*.558,s)
     if(rand()<d*.306)put(2,x,range(2.672,2.77),height*range(.731,1.13),s)
   }
   // Red corn poppies form distinct drifts between the pale composites.
   for(let x=-108;x<361;x+=range(.64,1.39)){
     const bridge=x>72&&x<192,d=density(x)
     const kind=rand()<.457?3:rand()<.59?4:5
     const count=1+Math.floor(range(1.9,5.6)*d)
     const height=(bridge?.798:1)*(.827+.33*d)
     for(let j=0;j<count;j++){
       const a=x+range(-.461,.461),h=range(.704,1.167)*height
       put(j&&rand()<.134?(kind===3?4:3):kind,a,range(2.606,2.774),h,s)
     }
   }
 }
 // A few taller blooms break through the grass in the sheltered bends.
 for(const x of [16.61,19.3,22.8,25.4,27.6,29.1,32.4,36.3,47.1,61.8,82.2,196.4,246.8,257.5]){
   for(let i=0;i<3;i++)put(i===0?3:4,x+i*.17,range(2.618,2.754),range(.76,1.19),1)
 }
 const spans=[{range:31,limit:8.75},{range:81,limit:6.5}]
 // Reserve only the densest visible interval for each species. The rail
 // follows X, so this also bounds the work for reversed or scrubbed shots.
 function capacity(cluster,radius){
   let first=0,max=0
   for(let i=0;i<cluster.length;i++){
     while(cluster[i].x-cluster[first].x>2*radius)first++
     max=Math.max(max,i-first+1)
   }
   return max
 }
 function startIndex(cluster,x){
   let i=0,j=cluster.length
   while(i<j){
     const mid=(i+j)>>>1
     if(cluster[mid].x<x)i=mid+1
     else j=mid
   }
   return i
 }
 let current=Number.NaN
 const beds=[]
 for(let k=0;k<plants.length;k++){
   const cluster=plants[k].sort((a,b)=>a.x-b.x)
   for(const near of [true,false]){
     const geometry=specimen(k,near)
     const radius=near?spans[0].limit:spans[1].range
     const o=new T.InstancedMesh(geometry,mat.m,capacity(cluster,radius))
     o.visible=false
     o.instanceMatrix.setUsage(T.DynamicDrawUsage)
     o.customDepthMaterial=mat.shadow
     o.castShadow=near
     o.receiveShadow=true
     o.name=['Fescue','Coastal sage','Wild oats','Corn poppies','White daisies','Crown daisies'][k]+(near?'':' · distance')
     meadow.add(o)
     beds.push({o,cluster,near})
   }
 }
 return (x,wide,weather={},t=0)=>{
   mat.update(t,weather)
   const key=Math.floor(x)+(wide?2000:0)
   if(current===key)return
   current=key
   const center=Math.floor(x)+.5,{range,limit}=spans[wide?1:0]
   for(const {o,cluster,near} of beds){
     const radius=near?limit:range
     let n=0
     for(let i=startIndex(cluster,center-radius);i<cluster.length;i++){
       const p=cluster[i]
       if(p.x>center+radius)break
       if((Math.abs(p.x-center)<limit)!==near)continue
       o.setMatrixAt(n,p.matrix)
       o.setColorAt(n++,p.hue)
     }
     o.count=n
     o.visible=n>0
     if(n){
       o.instanceMatrix.needsUpdate=true
       o.instanceColor.needsUpdate=true
       o.computeBoundingSphere()
       o.boundingSphere.radius+=.48
     }
   }
 }
}
