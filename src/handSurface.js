import {Vector3,Matrix4,Euler,CatmullRomCurve3,BufferGeometry,Float32BufferAttribute} from 'three'

// Sculpt a single skin in grip-local space. Each digit is a tapered sweep.
// Union the whole sweep once so adding extra bend samples never swells a joint.
const {min,max,sqrt,abs,ceil,floor}=Math
const cache=new Map()
export function handSurface({pads=[],digits=[],blend=.009,resolution=46}){
 const key=JSON.stringify([pads,digits,blend,resolution])
 const known=cache.get(key)
 if(known)return known.clone()
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
 function box(x,y,z,a,b=a,c=a){
   x0=min(x-a,x0);x1=max(x+a,x1)
   y0=min(y-b,y0);y1=max(y+b,y1)
   z0=min(z-c,z0);z1=max(z+c,z1)
 }
 const ellipsoids=pads.map(([x,y,z,a,b,c,rz=0,ry=0,rx=0])=>{
   const e=new Matrix4().makeRotationFromEuler(new Euler(rx,ry,rz)).elements
   const span=i=>Math.hypot(e[i]*a,e[i+4]*b,e[i+8]*c)
   const w=span(0),h=span(1),d=span(2)
   box(x,y,z,w,h,d)
   return {x,y,z,a,b,c,w,h,d,e}
 })
 const sweeps=digits.map(path=>{
   if(path.length<2)throw Error('A digit requires two or more samples')
   const curve=new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z)))
   const points=[],n=(path.length-1)*4
   for(let i=0;i<=n;i++){
     const {x,y,z}=curve.getPoint(i/n),k=min(floor(i/4),path.length-2)
     const r=path[k][3]+(path[k+1][3]-path[k][3])*(i/4-k)
     points.push([x,y,z,r]);box(x,y,z,r)
   }
   return points
 })
 const extent=max(x1-x0,y1-y0,z1-z0),step=extent/resolution
 if(!(step>0))throw Error('Empty grip surface')
 const margin=blend*1.45+step*3
 const nx=ceil((x1-x0+2*margin)/step)+1,ny=ceil((y1-y0+2*margin)/step)+1,nz=ceil((z1-z0+2*margin)/step)+1
 x0-=margin;y0-=margin;z0-=margin
 const plane=nx*ny,count=plane*nz,field=new Float32Array(count).fill(margin)
 function join(i,d){
   const q=field[i],f=max(0,blend-abs(d-q))
   field[i]=min(d,q)-(f?f*f*.25/blend:0)
 }
 function raster(x,y,z,w,h,d,fn){
   const l=max(0,floor((x-w-margin-x0)/step)),r=min(nx-1,ceil((x+w+margin-x0)/step))
   const b=max(0,floor((y-h-margin-y0)/step)),t=min(ny-1,ceil((y+h+margin-y0)/step))
   const u=max(0,floor((z-d-margin-z0)/step)),v=min(nz-1,ceil((z+d+margin-z0)/step))
   for(let k=u;k<=v;k++)for(let j=b;j<=t;j++)for(let i=l;i<=r;i++)
     fn(i+j*nx+k*plane,x0+step*i-x,y0+step*j-y,z0+step*k-z)
 }
 for(const {x,y,z,a,b,c,w,h,d,e} of ellipsoids){
   raster(x,y,z,w,h,d,(i,X,Y,Z)=>{
     const A=(X*e[0]+Y*e[1]+Z*e[2])/a,B=(X*e[4]+Y*e[5]+Z*e[6])/b,C=(X*e[8]+Y*e[9]+Z*e[10])/c
     const len=sqrt(A*A+B*B+C*C)
     const grad=sqrt(A*A/(a*a)+B*B/(b*b)+C*C/(c*c))
     join(i,grad?(len-1)*len/grad:-min(a,b,c))
   })
 }
 const scratch=new Float32Array(count)
 for(const path of sweeps){
   scratch.fill(margin)
   for(let j=1;j<path.length;j++){
     const [x,y,z,r]=path[j-1],[X,Y,Z,R]=path[j]
     const a=X-x,b=Y-y,c=Z-z,dr=R-r,v=1/max(a*a+b*b+c*c,1e-9),radius=max(r,R)
     raster(x+a/2,y+b/2,z+c/2,radius+abs(a)*.5,radius+abs(b)*.5,radius+abs(c)*.5,(i,U,V,W)=>{
       const u=U+a*.5,t=V+b*.5,s=W+c*.5
       const f=min(1,max(0,(a*u+b*t+c*s)*v)),dx=u-f*a,dy=t-f*b,dz=s-f*c
       scratch[i]=min(scratch[i],sqrt(dx*dx+dy*dy+dz*dz)-r-dr*f)
     })
   }
   for(let k=0;k<count;k++)if(scratch[k]<margin)join(k,scratch[k])
 }

 // Surface nets: one shared vertex per crossing cell. Average edge roots
 // and interpolate field gradients instead of exposing tessellation normals.
 const vertices=[],normals=[],uv=[],faces=[],indices=new Int32Array(count)
 const stride=[1,nx,plane],offset=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
 for(let z=1;z<nz-2;z++)for(let y=1;y<ny-2;y++)for(let x=1;x<nx-2;x++){
   const k=x+y*nx+z*plane
   let mask=0
   for(let n=0;n<8;n++)if(field[k+offset[n]]<0)mask|=1<<n
   if(!mask||mask===255)continue
   let px=0,py=0,pz=0,ax=0,ay=0,az=0,roots=0
   for(let n=0;n<8;n++){
     const i=k+offset[n]
     for(let j=0;j<3;j++){
       if(n&(1<<j))continue
       const q=i+stride[j]
       if((field[i]<0)===(field[q]<0))continue
       const t=field[i]/(field[i]-field[q])
       px+=(n&1)+(j===0?t:0);py+=((n>>1)&1)+(j===1?t:0);pz+=(n>>2)+(j===2?t:0)
       ax+=(field[i+1]-field[i-1])*(1-t)+(field[q+1]-field[q-1])*t
       ay+=(field[i+nx]-field[i-nx])*(1-t)+(field[q+nx]-field[q-nx])*t
       az+=(field[i+plane]-field[i-plane])*(1-t)+(field[q+plane]-field[q-plane])*t
       roots++
     }
   }
   const id=vertices.length/3,len=sqrt(ax*ax+ay*ay+az*az)||1
   indices[k]=id
   vertices.push(x0+(x+px/roots)*step,y0+(y+py/roots)*step,z0+(z+pz/roots)*step)
   normals.push(ax/len,ay/len,az/len)
   uv.push((x+px/roots)/nx,(y+py/roots)/ny)
   for(let j=0;j<3;j++){
     if((field[k]<0)===(field[k+stride[j]]<0))continue
     const u=stride[(j+1)%3],v=stride[(j+2)%3]
     const b=indices[k-u],c=indices[k-u-v],d=indices[k-v]
     if(field[k]<0)faces.push(id,b,c,id,c,d)
     else faces.push(id,d,c,id,c,b)
   }
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(vertices,3))
 g.setAttribute('normal',new Float32BufferAttribute(normals,3))
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.setIndex(faces)
 cache.set(key,g)
 return g.clone()
}
