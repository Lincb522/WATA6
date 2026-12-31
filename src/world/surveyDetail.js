import {capture} from './buildingParts.js'
import * as T from 'three'
import {streetPlan,roadPaint} from './surveyJunction.js'
import {streetCanopy,streetTree,streetVerge} from './streetTrees.js'
import {roadPaintMaterial,roadSkin,sidewalkMaterial} from './streetSurface.js'
import {Batch} from './metropolis.js'
import {apron} from './surveyRoads.js'

const {min,max,abs,hypot,floor,ceil}=Math
const white=0xffffff
// Surface detail is regenerated in the coordinate system of the same survey
// that supplies the 3D building outlines. The asphalt texture survives
// local rebuilds. Each city only owns its material instances.
export function surveyDetail(parent,network,mats,surface,mobile){
 const root=new T.Group()
 parent.add(root)
 root.name='实景道路 · 车道标线与沿街设施'
 let x0=Infinity,z0=Infinity
 function clear(){
   for(const m of root.children)m.geometry.dispose()
   root.clear()
 }
 const material=mats.road.clone()
 material.map=roadSkin(true)
 const paint=roadPaintMaterial(),slabs=sidewalkMaterial(),canopy=streetCanopy()
 paint.side=T.DoubleSide;paint.polygonOffset=true;paint.polygonOffsetFactor=-3;paint.polygonOffsetUnits=-3
 for(const m of [material,mats.sign,mats.foliage,mats.paving])m.side=T.DoubleSide
 material.polygonOffset=true;material.polygonOffsetFactor=-2;material.polygonOffsetUnits=-2
 function update(x,z,high){
   const wet=max(0,min(1,(.91-mats.road.roughness)/.56))
   material.roughness=mats.road.roughness
   material.color.setRGB(.196,.217,.233).multiplyScalar(1-.27*wet)
   slabs.roughness=.91-.45*wet;slabs.color.setScalar(1-.18*wet)
   paint.roughness=.79-.41*wet;paint.color.setScalar(1-.16*wet)
   root.visible=!high
   if(high||hypot(x-x0,z-z0)<(mobile?70:83))return
   clear();x0=x;z0=z
   const shadows=new Batch(),asphalt=new Batch(),marking=new Batch(),base=new Batch(),wood=new Batch(),light=new Batch(),glass=new Batch(),pave=new Batch()
   const radius=mobile?285:416
   for(const e of network.nearby(x,z,radius)){
     const {u,v,half:w,length:L}=e
     let start=max(0,(x-e.x)*u+(z-e.z)*v-radius),end=min(L,start+radius*2)
     if(end<=start||abs((x-e.x)*v-(z-e.z)*u)>radius)continue
     const coord=(d,b=0,h=0)=>[e.x+u*d-v*b,h,e.z+v*d+u*b]
     const y=d=>surface(e.x+u*d,e.z+v*d)
     const plan=streetPlan(network,e)
     const steps=ceil((end-start)/16)
     for(let j=0;j<steps;j++){
       const a=start+(end-start)*j/steps,b=start+(end-start)*(j+1)/steps
       const ax=e.x+(a+b)*u*.5,az=e.z+(a+b)*v*.5
       if(apron(ax,az))continue
       const A=y(a),B=y(b)
       const cut=(n,h,tint,out,U=0,V=0,M=1,N=1)=>{
         out.face(coord(a-.03,n,A+h),coord(b+.03,n,B+h),coord(b+.03,-n,B+h),coord(a-.03,-n,A+h),tint,U,V,M,N)
       }
       cut(w+2.55,.022,0xc0b8a5,pave)
       const extend=min(w*.45,1.9)
       const bias=.044+(5-e.k)*.001
       asphalt.face(coord(a-extend,w,A+bias),coord(b+extend,w,B+bias),coord(b+extend,-w,B+bias),coord(a-extend,-w,A+bias),
         white,(a-extend)/23,0,(b+extend)/23,1)
     }
     roadPaint(plan,e,start,end,(a,b,side,width,color,da=0,db=0)=>{
       if(apron(e.x+u*(a+b)*.5,e.z+v*(a+b)*.5))return
       const n=ceil((b-a)/12)
       for(let k=0;k<n;k++){
         const p=a+(b-a)*k/n,q=a+(b-a)*(k+1)/n
         const l=y(p)+.064,r=y(q)+.064
         const h=width*.5,S=side+da+(db-da)*k/n,T=side+da+(db-da)*(k+1)/n
         marking.face(coord(p,S+h,l),coord(q,T+h,r),coord(q,T-h,r),coord(p,S-h,l),color)
       }
     })
     if(L<8)continue
     // A fragmented verge runs outside the pedestrian corridor. Never plant
     // in a mapped structure, turnout, junction or airfield approach.
     const reach=mobile?74:146
     if(abs((x-e.x)*v-(z-e.z)*u)<reach){
       const n=ceil(L/4.8)
       for(let i=0;i<n;i++){
         const d=(i+.5)*L/n
         if(d<start||d>end||!plan.runs.some(([a,b])=>d>a+1.1&&d<b-1.1))continue
         for(const side of [-1,1]){
           const [a,,b]=coord(d,side*(w+3.71))
           if(hypot(x-a,z-b)>reach||apron(a,b)||network.onRoad(a,b)||network.contains(a,b,1.2))continue
           streetVerge(wood,shadows,a,surface(a,b),b,u,v,L/n)
         }
       }
     }
     for(let i=0;i<ceil(L/23);i++){
       const d=(i+.5)*L/ceil(L/23)
       if(d<start||d>end||!plan.runs.some(([a,b])=>d>a+4&&d<b-4))continue
       for(const side of [-1,1]){
         const [a,,b]=coord(d,side*(w+1.39))
         if(hypot(a-x,b-z)>radius*.75||apron(a,b)||network.onRoad(a,b)||network.contains(a,b,.6))continue
         const y=surface(a,b)
         if((i+e.id)%3===0){
           base.box(0x657484,a,y,b,.155,7.61,.155)
           base.box(0x394861,a,y,b,.4,.62,.4)
           const X=a+side*v*1.2,Z=b-side*u*1.2
           base.box(0x515a64,(a+X)/2,y+7.57,(b+Z)/2,abs(X-a)+.11,.13,abs(Z-b)+.11)
           light.box(0xffe4b4,X,y+7.46,Z,.57,.12,.39)
         }else{
           const h=5.2+((i+e.id)%8)*.56
           streetTree(wood,shadows,base,a,y,b,h,hypot(a-x,b-z)<(mobile?66:128))
         }
       }
     }
   }
   // Add a retail frontage only on those actual polygon edges which face a road.
   for(const lot of network.nearby(x,z,mobile?112:179,'blocks')){
     if(lot.omit||hypot(lot.x-x,lot.z-z)>(mobile?150:238))continue
     const collect=capture(glass,base)
     const p=lot.row,h=surface(lot.x,lot.z)
     for(let i=1,j=p.length-2;i<p.length;j=i,i+=2){
       const dx=p[i]-p[j],dz=p[i+1]-p[j+1],L=hypot(dx,dz)
       if(L<6)continue
       const tx=(p[i]+p[j])*.5,tz=(p[i+1]+p[j+1])*.5
       const street=network.nearest(tx,tz,34)
       if(!street||abs(dx*street.edge.u+dz*street.edge.v)<L*.58)continue
       const sign=((street.z-tz)*dx-(street.x-tx)*dz)>0?1:-1
       const u=sign*dx/L,v=sign*dz/L,n=min(12,ceil(L/10)),span=(L-.52)/n
       for(let q=0;q<n;q++){
         const d=(q+.5-n*.5)*span
         const A=tx+u*d-v*.09,Z=tz+v*d+u*.09
         const style=(i+lot.id+floor(q*.7))%8
         glass.sign(8+style%4,A,h+.12,Z,u*(span-.09),3.08,v*(span-.09))
         glass.sign(style,A,h+3.22,Z,u*(span-.21),1.19,v*(span-.21))
         base.box(0xb6ac99,A+u*span*.5,h,Z+v*span*.5,.26,4.59,.26)
       }
     }
     collect(lot)
   }
   marking.flush(root,paint,'交叉口 · 停止线、斑马线与分道')
   pave.flush(root,slabs,'人行道');asphalt.flush(root,material,'实测路网')
   base.flush(root,mats.solid,'灯杆与立柱',true);wood.flush(root,canopy,'沿街绿化',true)
   shadows.flush(root,mats.ao,'沿街绿化 · 近地阴影')
   light.flush(root,mats.light,'道路照明');glass.flush(root,mats.sign,'店面')
 }
 return {update,dispose(){clear();canopy.dispose();slabs.dispose();material.dispose();paint.dispose();root.removeFromParent()}}
}
