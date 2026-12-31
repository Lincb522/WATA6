// Fine ground cover. Small details in the turf are generated in linear
// space and mipmapped, so the field remains readable beyond blade range.
import * as T from 'three'
import {foliageMaterial} from '../surfaceLight.js'
import {seedRandom,smooth,tau} from '../model.js'
import {vent} from '../caldera.js'
import {roadDistance,reserved,airPavement} from './geo.js'
const {sin,cos,sqrt,floor,abs,max,min}=Math
const ramp=x=>min(1,max(0,x))

// Seamless 7.8 m relief tile. Each blade has a raised lip and a shadow
// in the litter below it. Codes are independent of the current renderer.
export function turfRelief(material){
 const size=512,mask=size-1,r=seedRandom(42362)
 const height=new Float32Array(size*size),normals=new Uint8ClampedArray(size*size*4)
 const pod=new Uint8ClampedArray(normals.length)
 const at=(x,z)=>(x&mask)+((z&mask)<<9)
 for(let i=0;i<height.length;i++)height[i]=.16*(r()+r()-1)
 for(let i=0;i<4400;i++){
   const x=r()*size,z=r()*size,w=1.5+r()*5.8,b=.29*(r()-.38)
   for(let j=floor(z-w);j<z+w;j++)for(let k=floor(x-w);k<x+w;k++){
     height[at(k,j)]+=b*max(0,1-((x-k)**2+(z-j)**2)/(w*w))
   }
 }
 for(let i=0;i<5400;i++){
   const x=r()*size,z=r()*size,a=tau*r(),spread=2+r()*7
   for(let j=0;j<7;j++){
     const angle=a+(r()-.5)*2.97,length=1.4+spread*r()
     const dx=cos(angle),dz=sin(angle),rise=.15+r()*.42
     for(let k=0;k<length;k++){
       const X=floor(x+dx*k),Z=floor(z+dz*k)
       height[at(X,Z)]+=rise*(1-k*.48/length)
       height[at(X+1,Z+1)]-=rise*.35
     }
   }
 }
 for(let z=0,i=0;z<size;z++)for(let x=0;x<size;x++,i+=4){
   const a=height[at(x-1,z)]-height[at(x+1,z)]
   const b=height[at(x,z-1)]-height[at(x,z+1)]
   const f=127/sqrt(1+a*a+b*b)
   normals[i]=128+f*a;normals[i+1]=128+f*b;normals[i+2]=128+f;normals[i+3]=255
   pod[i]=154+height[at(x,z)]*280
   pod[i+1]=237-height[at(x,z)]*93;pod[i+2]=pod[i+3]=255
 }
 function map(bytes,name){
   const texture=new T.DataTexture(new Uint8Array(bytes.buffer),size,size)
   texture.name=name
   texture.wrapS=texture.wrapT=T.RepeatWrapping
   texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
   texture.anisotropy=4;texture.generateMipmaps=true;texture.needsUpdate=true
   return texture
 }
 material.roughnessMap=material.aoMap=map(pod,'Meadow · thatch and gravel')
 material.aoMapIntensity=.86
 material.bumpMap=null
 material.normalMap=map(normals,'Meadow · turf relief')
 material.normalScale.set(1.04,1.04)
}

// Four narrow, independently leaning fans per mid-distance clump. The
// cutout carries the fine silhouettes of many stems at the same eight
// triangles per patch as the old single-blade geometry.
function fescueMap(){
 const n=128,data=new Uint8Array(n*n*4),rand=seedRandom(3231)
 for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=195
 for(let j=0;j<19;j++){
   const x0=21+rand()*86,lean=(x0-64)*.38+rand()*24-12
   const h=52+rand()*74,width=1.7+rand()*2.8,phase=rand()*tau
   const gain=.75+.42*rand()
   for(let y=0;y<h;y++){
     const t=y/h,x=x0+lean*t*t+3.4*sin(phase+t*4)*t
     const half=width*(1-.88*t)
     for(let k=max(1,floor(x-half));k<=min(126,x+half);k++){
       const i=4*(y*n+k),lit=gain*(k<x?.81:1)*(.8+.2*t)
       data[i]=min(255,213*lit);data[i+1]=min(255,243*lit);data[i+2]=min(255,187*lit)
       data[i+3]=max(data[i+3],255*ramp(half+.7-abs(k-x)))
     }
   }
 }
 const map=new T.DataTexture(data,n,n)
 map.name='Meadow · fescue silhouettes'
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}

// A seed head and the individual blades are tapered ribbons with roots
// below grade, rotating and bending independently around the same crown.
function specimen(kind){
 const p=[],colors=[],normal=[],index=[],mobility=[],uv=[]
 const r=seedRandom(12403+kind*173)
 function point(x,y,z,R,G,B,nx,ny,nz,w){
   p.push(x,y,z);colors.push(R,G,B);normal.push(nx,ny,nz);mobility.push(w)
   return mobility.length-1
 }
 const close=kind===0,flower=kind===2,stone=kind===3
 if(stone){
   for(let j=0;j<6;j++){
     const x=r()-.5,z=r()-.5,d=.019+r()*.067,l=.105+r()*.23
     const a=point(x,d*.51,z,l,l*.84,l*.64,0,1,0,0)
     for(let i=0;i<5;i++){
       const u=i*tau/5,v=d*(.64+r()*.55)
       point(x+cos(u)*v,-.012,z+sin(u)*v*.73,l*.38,l*.36,l*.28,cos(u),.74,sin(u),0)
       index.push(a,a+1+(i+1)%5,a+1+i)
     }
   }
 }else if(kind===1){
   for(let j=0;j<4;j++){
     const a=j*2.4,c=cos(a),s=sin(a),dist=.09+.29*r()
     const width=.187+.106*r(),bend=.038+.112*r(),h=.205+.204*r()
     const u=c*dist,v=s*dist,gain=.82+.33*r()
     const start=mobility.length
     for(const top of [0,1])for(const side of [-1,1]){
       const w=width*side*(top?1:.72)
       const L=gain*(top?1.11:.34)
       point(u-s*w+c*bend*top,top?h:-.058,v+c*w+s*bend*top,.25*L,.41*L,.081*L,
         c*.31,.95,s*.31,top)
       uv.push((side+1)*.5,top)
     }
     index.push(start,start+1,start+2,start+2,start+1,start+3)
   }
 }else for(let j=0;j<(close?14:4);j++){
   const angle=r()*tau,u=cos(angle),v=sin(angle),radius=sqrt(r())*(close?.153:flower?.19:.37)
   const x=radius*u,z=radius*v,a=r()*1.91+angle-.956,c=cos(a),s=sin(a)
   const rye=close&&j===2,stalk=rye||flower
   const h=stalk?.31+.16*r():.112+.208*r(),b=stalk?.04+.065*r():.037+.157*r()
   const width=(stalk?.0052:close?.008+r()*.012:.017+.016*r())
   const l=.74+.57*r(),red=(.17+.13*r())*l,green=(.32+.14*r())*l,blue=(.052+.09*r())*l
   const steps=close&&!stalk&&j%3===0?3:close||flower?2:1
   const bottom=mobility.length
   for(let k=0;k<=steps;k++){
     const t=k/steps,w=width*(1-t*.71),light=.16+.94*t
     const turn=stalk?0:sin(6.3*a+4.9*h)*t*1.13
     const C=cos(a+turn),S=sin(a+turn)
     const X=x+c*b*t*t,Z=z+s*b*t*t,Y=h*t-.045*(1-t)
     const R=red*light+.056*t*t,G=green*light+.035*t*t,B=blue*light
     const i=point(X-S*w,Y,Z+C*w,R,G,B,C*.52,.75,S*.56,t*t)
     if(k>0)index.push(i-2,i-1,i)
     if(k===steps)break
     point(X+S*w,Y,Z-C*w,R*.81,G*.86,B*.87,C*.42,.78,S*.49,t*t)
     if(k)index.push(i-1,i+1,i)
   }
   const X=p[(bottom+2*steps)*3],Y=h,Z=p[(bottom+2*steps)*3+2]
   if(rye){
     for(let k=0;k<4;k++){
       const f=k%2===0?1:-1,w=.018*f,t=.015*k
       const i=point(X+t*c*.29,Y+t-.012,Z+t*s*.29,.36,.26,.088,c,.68,s,1)
       point(X-s*w+c*t*.29,Y+t+.025,Z+c*w+s*t*.29,.79,.62,.22,c,.68,s,1)
       point(X+c*(t*.29+.014),Y+t+.044,Z+s*(t*.29+.014),.89,.76,.38,c,.68,s,1)
       index.push(i,i+1,i+2)
     }
   }else if(flower){
     // Two opposite leaves emerge from the actual stem anchor. Blade
     // bases share its wind weight, tips have their own slight recoil.
     for(const side of [-1,1]){
       const u=side*c,v=side*s,px=x+.25*c*b,pz=z+.25*s*b,py=h*.5-.0225
       const i=point(px,py,pz,.074,.155,.029,0,1,0,.25)
       point(px+.04*u-.016*v,py+.025,pz+.04*v+.016*u,.165,.295,.054,.25,.9,.18,.37)
       point(px+.096*u,py+.045,pz+.096*v,.245,.391,.084,.25,.82,.3,.46)
       point(px+.04*u+.016*v,py+.02,pz+.04*v-.016*u,.118,.23,.043,-.25,.9,-.18,.37)
       index.push(i,i+1,i+2,i+2,i+3,i)
     }
     for(let k=0;k<7;k++){
       const t=k*tau/7+a,g=.021+r()*.017
       const i=point(X,Y,Z,.81,.4,.026,0,1,0,1)
       for(const b of [-.38,.38])
         point(X+cos(t+b)*g,Y+.007+.009*r(),Z+sin(t+b)*g,.97,.82,.65,0,1,0,1)
       index.push(i,i+1,i+2)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setIndex(index)
 if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('position',new T.Float32BufferAttribute(p,3).setUsage(T.DynamicDrawUsage))
 g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const pos=g.attributes.position,phase=mobility.map((_,i)=>p[i*3]*3.94+p[i*3+2]*4.6)
 function wind(t,strength){
   if(stone)return
   const gust=(.014+.069*strength)*(.82+.35*cos(t*1.53))
   for(let k=0;k<mobility.length;k++){
     const deflect=gust*mobility[k]
     pos.array[k*3]=p[k*3]+deflect*sin(t*3.27+phase[k])
     pos.array[k*3+2]=p[k*3+2]+deflect*.57*cos(t*2.7+phase[k]*.67)
   }
   pos.needsUpdate=true
 }
 return {geometry:g,wind}
}

// Limit turf to exposed ground. The whole airport has been levelled by
// the survey, including large grass safety strips on both runway edges.
function openGround(x,z,farms,road){
 if(z>=-1332&&z<=-838&&x>=-1500&&x<=1550){
   if(airPavement(x,z)||airPavement(x-.43,z)||airPavement(x+.43,z)||
      airPavement(x,z-.43)||airPavement(x,z+.43))return false
 }else if(reserved(x,z))return false
 if(road&&roadDistance(x,z,7)<6.72)return false
 for(const f of farms)if(abs(x-f[0])<f[3]*.5+1&&abs(z-f[2])<5.2)return false
 return true
}

// Cells stay anchored in survey coordinates. Only the visible instances are
// submitted, and the last few metres of each tier lie down into the turf.
// Each tier contributes a different plant, not a duplicate LOD silhouette.
export function meadow(parent,sample,farms){
 const options={vertexColors:true,side:T.DoubleSide,emissive:0x516b23}
 const mat=foliageMaterial(options,true)
 const direction=new T.Vector3(),last=new T.Vector3(),matrix=new T.Matrix4(),tint=new T.Color()
 const field=foliageMaterial(options,true)
 field.map=fescueMap();field.alphaTest=.23
 const layers=[
   ['Fescue · blades & oats',32,9.4,1650],
   ['Fescue · meadow',10,61,4250],
   ['Meadow · chamomile',3,23,180],
   ['Meadow · limestone gravel',3,19,130]
 ].map(([name,n,radius,limit],kind)=>{
   const {geometry,wind}=specimen(kind),mesh=new T.InstancedMesh(geometry,kind===1?field:mat,limit)
   mesh.name=name;mesh.frustumCulled=false;mesh.receiveShadow=true
   mesh.setColorAt(0,tint);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.instanceColor.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.visible=false
   parent.add(mesh)
   return {n,radius,limit,mesh,wind,cells:new Map(),kind}
 })
 const side=8
 function plant(layer,i,j){
   const {n,kind}=layer,step=side/n,stone=kind===3
   const seed=Math.imul(i,17754321)^Math.imul(j,9162717)^Math.imul(kind+1,754334481)
   const rand=seedRandom(seed^(seed>>>16))
   const points=[]
   const road=roadDistance((i+.5)*side,(j+.5)*side,13)<12.45
   const flat=i*side<1522&&j*side> -1312&&((i*side> -691&&j*side< -864)||(i*side> -1480&&j*side< -1002))
   for(let k=0;k<n*n;k++){
     const x=(k%n+rand())*step+i*side,z=(floor(k/n)+rand())*step+j*side
     const patch=.51+.24*sin(.7*x+.8*z+1.21*cos(x*1.27))+.13*cos(z*1.25-x*.27)+.12*sin(x*2.57-z*2.1)
     const air=x>-1500&&x<1550&&z>-1332&&z<-838
     const shore=z>6&&z<60&&abs(x)<1750
     const density=stone?(shore?.94:air?.07:.36):kind===2?(air?.08:.2)*patch:
       air?.46+.64*patch:shore?.08+.16*patch:.43+.56*patch
     if(!stone&&z>vent.z-176&&Math.hypot(x-vent.x,z-vent.z)<154+18*patch)continue
     if(rand()>density||!openGround(x,z,farms,road))continue
     const y=flat?0:sample(x,z)
     if(y==null||y<-.14||y>175)continue
     if(y>0&&(abs(y-sample(x+.31,z))>.142||abs(y-sample(x,z+.31))>.142))continue
     const angle=rand()*tau,w=.74+rand()*.69
     const dry=ramp(.67-patch*.64+.19*sin(z*.29+x*.14)+rand()*.21+(shore?.31:0))
     const L=.71+rand()*.46
     const height=stone?w:(air?.64:.99)*(.53+rand()*.67)*(.61+.69*patch)
     points.push(x,y,z,cos(angle)*w,sin(angle)*w,height,
       stone?L:L*(.49+.95*dry),stone?L:L*(.92-.26*dry),stone?L:L*(.78-.08*dry))
   }
   return new Float32Array(points)
 }
 let px=Infinity,pz=Infinity,py=Infinity,lastScale=-1,refresh=0
 return function update(x,z,t,weather,y,camera){
   const X=camera?.position.x??x,Z=camera?.position.z??z,Y=camera?.position.y??y
   const scale=(weather.graphics?.trees??2000)<1500?.74:1
   if(camera)camera.getWorldDirection(direction)
   else direction.set(0,1,0)
   // The back of a thin blade transmits skylight. A low diffuse floor
   // avoids turning sun-facing turf into black spikes against pale ground.
   mat.emissiveIntensity=.38*(1-.87*(weather.night||0))*(1-.18*(weather.cover||0))
   field.emissiveIntensity=mat.emissiveIntensity*1.06
   for(const layer of layers)if(layer.mesh.visible)layer.wind(t,weather.wind||.1)
   if((px-X)**2+(pz-Z)**2+(py-Y)**2<.33&&last.distanceToSquared(direction)<.009&&scale===lastScale)return
   px=X;pz=Z;py=Y;last.copy(direction);lastScale=scale;refresh++
   const slope=abs(direction.y),inv=1/max(.001,Math.hypot(direction.x,direction.z))
   const near=sample(X,Z)??-10,altitude=max(0,Y-near)
   const cone=camera&&slope<.83?cos(Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)+.24+slope*.88):-1
   const dx=direction.x*inv,dz=direction.z*inv
   for(const layer of layers){
     const {mesh,limit,cells}=layer
     const radius=layer.radius*scale*(1-.36*smooth(.38,.97,slope)),rr=radius*radius
     let count=0
     if(altitude<radius*1.45&&Y> -7){
       const range=Math.ceil(radius/side)
       // Visit nearest tiles first in wide-FOV overhead views.
       const ix=floor(X/side),iz=floor(Z/side)
       outer:for(let ring=0;ring<=range;ring++)
       for(let i=ix-ring;i<=ix+ring;i++)for(let j=iz-ring;j<=iz+ring;j+=abs(i-ix)===ring?1:2*ring){
         const a=(i+.5)*side-X,b=(j+.5)*side-Z,d=sqrt(a*a+b*b)
         if(d>radius+5.7||a*dx+b*dz<d*cone-7.6)continue
         const key=i+j*4096
         let tile=cells.get(key)
         if(!tile){tile={points:plant(layer,i,j)};cells.set(key,tile)}
         tile.last=refresh
         const q=tile.points
         for(let k=0;k<q.length;k+=9){
           const x=q[k],z=q[k+2],u=x-X,v=z-Z,ds=u*u+v*v
           if(ds>rr||u*dx+v*dz<sqrt(ds)*cone-1.23)continue
           const y=q[k+1],D=(ds+(Y-y)**2)/rr
           if(D>=1)continue
           const mid=layer.kind===1
           // Let distant clumps thin out at different distances. Keep the
           // breakup fixed to world coordinates to avoid flicker on turns.
           const scatter=mid?.5+.5*cos(q[k+4]*25+q[k+3]*42):0
           if(mid&&D>.24+scatter*.76)continue
           const fade=mid?smooth(.24+scatter*.76,.08+scatter*.23,D):smooth(1,.43,D)
           const c=q[k+3],s=q[k+4]
           matrix.set(c,0,s,x,0,q[k+5]*fade,0,y-.008,-s,0,c,z,0,0,0,1)
           mesh.setMatrixAt(count,matrix)
           mesh.setColorAt(count,tint.setRGB(q[k+6],q[k+7],q[k+8]))
           if(++count===limit)break outer
         }
       }
     }
     if(cells.size>160||refresh%16===0)for(const [id,tile] of cells)if(tile.last<refresh-5)cells.delete(id)
     mesh.count=count;mesh.visible=count>0
     if(count){
       mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16)
       mesh.instanceColor.clearUpdateRanges();mesh.instanceColor.addUpdateRange(0,count*3)
       mesh.instanceMatrix.needsUpdate=true
       mesh.instanceColor.needsUpdate=true
     }
   }
 }
}
