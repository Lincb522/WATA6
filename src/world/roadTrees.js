import * as T from 'three'
import {foliageMaterial} from '../surfaceLight.js'
import {foliageAtlas} from './foliageAtlas.js'
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'

const {cos,sin}=Math
let material
const swatch=new Map()
function rgb(hex){
 if(!swatch.has(hex))swatch.set(hex,new T.Color(hex))
 return swatch.get(hex)
}

// One alpha-tested botanical batch per road tile. Each spray is attached
// to a branch in local coordinates; none of the foliage faces the camera.
export function makeRoadTrees(close=false){
 const batch=new Stonework(),fallback=seedRandom(3647)
 function branch(a,b,r,R,n=4){
   const start=batch.uv.length
   batch.rod(0x998674,a,b,r,R,n,false)
   for(let k=start;k<batch.uv.length;k+=8){
     batch.uv[k]=batch.uv[k+6]=.025
     batch.uv[k+2]=batch.uv[k+4]=.218
     batch.uv[k+1]=batch.uv[k+3]=.018
     batch.uv[k+5]=batch.uv[k+7]=.222
   }
 }
 function spray(x,y,z,a,w,h,out,tile,hex,shine){
   const dx=cos(a),dz=sin(a),u=x+out*dx,v=z+out*dz
   const p=batch.p.length/3,g=rgb(hex),q=w*.86
   batch.p.push(x-w*dz,y,z+w*dx,x+w*dz,y,z-w*dx,u+q*dz,y+h,v-q*dx,u-q*dz,y+h,v+q*dx)
   const left=(tile%4)*.25+.005,bottom=(tile>>2)*.25+.005
   batch.uv.push(left,bottom,left+.24,bottom,left+.24,bottom+.24,left,bottom+.24)
   batch.i.push(p,p+1,p+2,p,p+2,p+3)
   for(const k of [.56,.68,1.14,1.04])batch.c.push(g.r*shine*k,g.g*shine*k,g.b*shine*k)
 }
 function add(x,y,z,h,alpine,r=fallback){
   const start=r()*6.28,sun=.84+r()*.28
   const species=r()
   const color=alpine?(species>.33?0x70977a:0x799683):
     species<.19?0xdcb258:species<.49?0x8db164:species<.74?0x9cba7e:0x74a26b
   const trunk=h*(alpine?.019:.027)
   const dx=cos(start)*h*.031,dz=sin(start)*h*.031
   branch([x,y-1.3,z],[x+dx,y+h*.86,z+dz],trunk,.026,close?7:5)
   const count=alpine?(close?34:22):(close?23:13)
   for(let i=0;i<count;i++){
     const a=start+i*2.39996+.21*r(),k=(i+.5)/count
     const b=x+dx*k,f=z+dz*k
     if(alpine){
       const Y=y+h*(.22+.72*k),radius=h*(.056+.244*(1-k)**.84)*(.8+r()*.37)
       if(close&&i%4===0)branch([b,Y,f],[b+cos(a)*radius*.73,Y-.08*h,f+sin(a)*radius*.73],.044,.011)
       spray(b,Y+.031*h,f,a,radius*.77,-.145*h,radius,8,color,sun*(.59+.45*k))
       spray(b,Y-.09*h,f,a+.76,radius*.73,h*.19,radius*.46,9,color,sun*(.64+.32*k))
       if(close)spray(b,Y-.041*h,f,a,radius*.58,h*.092,radius*.9,3,color,sun)
     }else{
       const Y=y+h*(.44+.39*k),radius=h*(.19+.127*r())*(1-.76*k**3)
       const u=b+cos(a)*radius*.73,v=f+sin(a)*radius*.73
       if(i%3===0)branch([b,Y-h*.19,f],[u,Y,v],trunk*.43,.024)
       const w=h*(.11+r()*.12),light=sun*(.67+.37*k)
       spray(u,Y-h*.122,v,a+1.07,w,h*.32,-radius*.27,8,color,light)
       spray(u,Y-h*.128,v,a-.51,w*1.1,h*.299,radius*.39,8,color,light)
       if(close){
         spray(u,Y-.094*h,v,a+.36,w*.97,h*.27,radius*.54,i%2?1:7,color,light*1.06)
         spray(u,Y+.082*h,v,a-1.4,w*.72,h*.09,radius*.76,8,color,light)
       }
     }
   }
 }
 function finish(root){
   if(!batch.i.length)return
   if(!material){
     material=foliageMaterial({map:foliageAtlas(),vertexColors:true,alphaTest:.26,roughness:.94,side:T.DoubleSide})
     material.emissive.setRGB(.005,.011,.003)
   }
   return batch.finish(root,material,'沿途林带 · 枝叶',close)
 }
 return {add,finish}
}
