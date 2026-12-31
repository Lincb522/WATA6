import * as T from 'three'
import {seedRandom} from '../model.js'
const {sin,cos,min,max,sqrt}=Math

// The particle and stain budgets are fixed. Each new hit reuses the oldest
// slots and no texture or GPU resource is allocated during an impact.
export function impacts(parent,floor){
 const rng=seedRandom(421766)
 const n=96,data=new Uint8Array(n*n*4)
 const spots=Array.from({length:52},()=>[(rng()-.5)*1.72,(rng()-.5)*1.72,.018+.102*rng()**3])
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i/48-1,z=j/48-1,a=Math.atan2(z,x),r=sqrt(x*x+z*z)
   const edge=.56+.077*sin(a*8)+.071*cos(a*5)+.041*sin(a*19)+.024*rng()
   let alpha=(edge-r)*29
   if(alpha<1)for(const [u,v,s] of spots)alpha=max(alpha,(1-((x-u)**2+(z-v)**2)/(s*s))*5)
   const p=(i+n*j)*4
   data[p]=138+35*rng();data[p+1]=5;data[p+2]=10;data[p+3]=255*min(1,max(0,alpha))
 }
 const map=new T.DataTexture(data,n,n)
 map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
 const dots=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x991114,roughness:.31}),288)
 const stains=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
   color:0x980518,map,transparent:true,depthWrite:false,opacity:.89,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
 }),108)
 for(const m of [dots,stains]){m.frustumCulled=false;m.count=0;m.visible=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)}
 dots.name='Impact · droplets';stains.name='Impact · surface marks';stains.renderOrder=2
 parent.add(stains,dots)
 const obj=new T.Object3D(),drops=[],pools=[]
 function pool(x,z,r){
   const y=floor(x,z)
   if(y<-.7)return
   if(pools.length>=108)pools.shift()
   pools.push({x,y:y+.013,z,r,age:0,a:rng()*6.28,s:.61+.48*rng()})
 }
 function burst(point,impulse,power){
   const factor=min(1.45,.22+power/110),f=.95/max(1,impulse.length())
   for(let i=0;i<26*factor;i++){
     if(drops.length>=288)drops.shift()
     const k=.51+2.09*rng(),a=rng()*6.28
     drops.push({x:point.x,y:point.y,z:point.z,r:(.008+.023*rng())*factor,age:0,
       vx:impulse.x*f+k*cos(a),vy:.08+2.48*rng()+impulse.y*f,vz:impulse.z*f+k*sin(a)})
   }
 }
 function clear(){drops.length=pools.length=0;stains.visible=dots.visible=false}
 function update(dt){
   let d=0
   for(let j=drops.length-1;j>=0;j--){
     const p=drops[j]
     p.x+=p.vx*dt;p.y+=(p.vy-4.905*dt)*dt;p.vy-=9.81*dt;p.z+=p.vz*dt;p.age+=dt
     if(p.y<=floor(p.x,p.z)+.012||p.age>2){
       if(p.age<2&&rng()<.29)pool(p.x,p.z,p.r*7)
       drops.splice(j,1);continue
     }
     obj.position.set(p.x,p.y,p.z)
     obj.rotation.set(0,Math.atan2(-p.vz,p.vx),Math.atan2(p.vy,Math.hypot(p.vx,p.vz)),'YXZ')
     obj.scale.set(p.r*1.92,p.r*.68,p.r*.68);obj.updateMatrix();dots.setMatrixAt(d++,obj.matrix)
   }
   let k=0
   for(let j=pools.length-1;j>=0;j--){
     const p=pools[j];p.age+=dt
     if(p.age>47){pools.splice(j,1);continue}
     const r=p.r*(.49+.51*min(1,p.age/.46))*min(1,(47-p.age)*.42)
     obj.position.set(p.x,p.y,p.z);obj.rotation.set(0,p.a,0)
     obj.scale.set(r,1,r*p.s);obj.updateMatrix()
     stains.setMatrixAt(k++,obj.matrix)
   }
   dots.count=d;stains.count=k
   for(const m of [dots,stains]){m.visible=m.count>0;if(m.visible)m.instanceMatrix.needsUpdate=true}
 }
 function warm(w,stage){
   const x=w.x+6,z=w.z-1,y=floor(x,z)
   stage.instance(stains,x,y+.012,z,.38,1,.31)
   stage.instance(dots,x,y+.95,z,.037,.022,.028)
 }
 return {pool,burst,clear,update,warm}
}
