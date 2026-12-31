import * as T from 'three'
import {seedRandom,tau} from '../model.js'
import {foliageAtlas} from './foliageAtlas.js'
import {foliageMaterial} from '../surfaceLight.js'

const {cos,sin}=Math
const greens=[0x9fbc75,0x809754,0x9eac59,0x91a85a,0x719a5d,0xaeaf61]
export function streetCanopy(){
 return foliageMaterial({map:foliageAtlas(),side:T.DoubleSide,vertexColors:true,alphaTest:.25},true)
}

// All the crown lobes and the forked trunk share one stream, including the
// far trees. Keep the seed and branch positions stable as street tiles move.
export function streetTree(out,shade,base,x,y,z,h,near){
 const rand=seedRandom((x*811|0)^(z*3137|0)^737)
 const phase=rand()*tau,spread=.29+rand()*.09,palette=Math.floor(rand()*greens.length)
 const count=5+Math.floor(rand()*3),wood=rand()>.5?0x78624e:0x645344
 const foot=[x,y+.14,z],fork=[x+.17*cos(phase),y+h*.38,z+.17*sin(phase)]
 function stem(a,b,r,R,n){
   let p,q
   for(let i=0;i<=n;i++){
     const t=phase-tau*i/n,u=cos(t),v=sin(t)
     const A=[a[0]+r*u,a[1],a[2]+r*v],B=[b[0]+R*u,b[1],b[2]+R*v]
     if(i)out.face(p,A,B,q,wood,.505+.24*(i-1)/n,.755,.505+.24*i/n,.995,.58,.88)
     p=A;q=B
   }
 }
 function tuft(c,yaw,lean,r,l,color,cell=8){
   const u=cos(yaw),v=sin(yaw),w=cos(lean)*l
   const a=u*r,b=v*r,dx=-v*w,dz=u*w,dy=sin(lean)*l
   const [x,y,z]=c,U=cell%4*.25,V=(cell>>2)*.25
   // A rounded lobe casts a shadow even when it is seen edge-on. Four
   // facets keep the silhouette open without a full spherical billow.
   if(near&&cell===8){
     function bend(i,j){
       const q=i||j?0:r*.49
       return [x+a*i+dx*j+q*v*sin(lean),y+dy*j-q*cos(lean),z+b*i+dz*j-q*u*sin(lean)]
     }
     const mid=bend(0,0),edge=[bend(-1,0),bend(0,-1),bend(1,0),bend(0,1)]
     const M=U+.125,N=V+.125
     out.face(bend(-1,-1),edge[1],mid,edge[0],color,U+.002,V+.002,M,N,.65,.91)
     out.face(edge[1],bend(1,-1),edge[2],mid,color,M,V+.002,U+.248,N,.65,.91)
     out.face(edge[0],mid,edge[3],bend(-1,1),color,U+.002,N,M,V+.248,.91,1.18)
     out.face(mid,edge[2],bend(1,1),edge[3],color,M,N,U+.248,V+.248,.91,1.18)
   }else out.face([x-a-dx,y-dy,z-b-dz],[x+a-dx,y-dy,z+b-dz],
            [x+a+dx,y+dy,z+b+dz],[x-a+dx,y+dy,z-b+dz],color,
            U+.002,V+.002,U+.248,V+.248,.63,1.16)
 }
 stem(foot,fork,h*.022,h*.013,near?7:4)
 const tint=greens[palette]
 for(let i=0;i<count;i++){
   const a=phase+i*2.39996+.35*rand(),d=h*spread*(.36+rand()*.33)
   const r=h*(.14+rand()*.087),b=y+h*(.55+rand()*.16)
   const c=[x+d*cos(a),b,z+d*sin(a)]
   const col=i%2?tint:greens[(palette+i+2)%greens.length]
   if(near)stem(fork,c,h*.011,h*.003,4)
   tuft(c,a+1.57,.85,r*1.3,r*1.15,col)
   tuft(c,a,1.72,r,r*.95,col)
   if(near){
     tuft(c,a-.79,.35,r*1.26,r,col)
     for(let j=0;j<14;j++){
       const k=a+(j-7)*2.4
       tuft([c[0]+r*.81*cos(k),b+r*(.65*sin(j*1.9)),c[2]+r*.81*sin(k)],
         k+1.57,.56+.63*sin(k),r*.38,r*.31,col,1)
     }
   }
 }
 const top=[fork[0],y+h*.797,fork[2]]
 for(let i=0;i<4;i++)tuft(top,phase+i*1.96,.67+i*.46,h*.225,h*.22,tint)
 if(near)for(let i=0;i<24;i++){
   const k=phase+i*2.4
   tuft([top[0]+h*.17*cos(k),top[1]+h*(.065+.07*sin(k*4)),top[2]+h*.17*sin(k)],
     k+1.57,.72+.61*sin(k),h*.063,h*.056,tint,1)
 }
 // Recessed loam surrounded by a narrow stone edge. The soft shadow also
 // survives the far cascade and the mobile shadow budget.
 base.box(0x918879,x,y,z,1.36,.123,1.36)
 base.flat(0x433630,x,y+.125,z,1.12,1.12)
 shade.flat(0x25252d,x,y+.071,z,h*.83,h*.79)
 if(near)shade.flat(0x171315,x,y+.131,z,1.4,1.4)
}

// Three-quarter-metre plantings outside the walkway. Seeded shadows and
// branch cards are emitted to the same streams as the street trees.
export function streetVerge(out,shade,x,y,z,u,v,span){
 const rand=seedRandom((x*2917|0)^(z*31609|0)^5938)
 if(rand()<.06)return
 const height=.49+.46*rand(),tint=greens[Math.floor(rand()*greens.length)]
 const blossom=rand()>.74
 const count=Math.ceil(span/.42)
 for(let i=0;i<count;i++){
   const s=((i+rand()*.6)/count-.5)*span,r=rand()-.5
   const m=x+u*s-v*r,n=z+v*s+u*r,h=height*(.69+.58*rand())
   if(i%2===0)shade.flat(0x172114,m,y+.032,n,2.36,2.19)
   const a=rand()*tau
   for(let j=0;j<3;j++){
     const tile=blossom&&j===2?(i%2?5:13):j===1?7:1
     const U=(tile%4)*.25,V=(tile>>2)*.25
     const yaw=a+j*1.09,w=h*(.65+rand()*.54),dx=w*cos(yaw),dz=w*sin(yaw)
     const A=m+.39*dz,B=n-.39*dx,Y=y+h*(j===2?1.16:1)
     out.face([m-dx,y-.032,n-dz],[m+dx,y-.032,n+dz],[A+dx,Y,B+dz],[A-dx,Y,B-dz],
       tile>3&&tile!==7?0xe8e5bd:tint,U+.002,V+.002,U+.248,V+.248,.38,1.46)
   }
 }
}
