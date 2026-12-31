// Alpine vegetation uses the island leaf atlas. Geometry, palettes and
// distribution are local to the mountain approach, never to the coast.
import * as T from 'three'
import {foliageMaterial} from './surfaceLight.js'
import {seedRandom,tau} from './model.js'
import {foliageAtlas} from './world/foliageAtlas.js'

const {cos,sin,PI}=Math,profiles=new Map()
let foliage
function material(){
 return foliage??=foliageMaterial({
   map:foliageAtlas(),side:T.DoubleSide,vertexColors:true,alphaTest:.26
 },true)
}
function profile(type){
 if(profiles.has(type))return profiles.get(type)
 const position=[],color=[],uv=[],index=[]
 function leaf(x,y,z,angle,w,h,length,tile,shade){
   const c=cos(angle),s=sin(angle),i=position.length/3
   const u=(tile%4)*.25,v=(tile>>2)*.25
   for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
     const side=(a*2-1)*w
     position.push(x+c*length*b-s*side,y+h*b,z+s*length*b+c*side)
     uv.push(u+.004+.242*a,v+.004+.242*b)
     const k=shade*(.49+.69*b+.09*a)
     color.push(k,k,k)
   }
   index.push(i,i+1,i+2,i,i+2,i+3)
 }
 if(type!=='grass'){
   // A ring of individual drooping spurs under a shaded central leader.
   // The high-valley LOD keeps only the eight-sided, notched silhouette.
   // Neither profile relies on alpha thresholding or crossed planes.
   const far=type==='distant',bands=far?2:5,steps=far?7:12,extent=far?1.24:.295
   const random=seedRandom(far?326:411)
   const point=(x,y,z,c)=>{
     position.push(x,y,z);color.push(...c);uv.push(.125,.125)
     return position.length/3-1
   }
   if(!far){
     const tip=point(0,.94,0,[.3,.21,.13])
     for(let i=0;i<5;i++){
       point(.021*cos(i*tau/5),-.11,.021*sin(i*tau/5),[.16,.12,.083])
       index.push(tip,1+(i+1)%5,1+i)
     }
   }
   for(let j=0;j<bands;j++){
     const t=j/bands,h=far?.12+.53*t:.19+.68*t
     const top=point(0,j+1===bands?(far?1.17:1.04):h+(far?.57:.368),0,[.52,.84,.39])
     for(let k=0;k<steps;k++){
       const a=tau*(k+random()*.36+j*.917)/steps
       const r=extent*(1-t*.85)*((k%2?.51:.85)+random()*.26)
       const v=.24+.29*t+.18*random()
       point(r*cos(a),h+.087*random()+(k%2?.099:.001),r*sin(a),[.61*v,v,.59*v])
       index.push(top,top+1+(k+1)%steps,top+1+k)
     }
   }
 }else{
   for(let j=0;j<4;j++)leaf(0,-.09,0,j*2.39,.64,.78+.07*j,.28,j===2?7:6,1.14)
 }
 const g=new T.BufferGeometry()
 for(const [name,values,size] of [['position',position,3],['color',color,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(values,size))
 g.setIndex(index);g.computeVertexNormals()
 profiles.set(type,g)
 return g
}
let bark
export function pineStand(count,distant=false){
 bark??=foliageMaterial({side:T.DoubleSide,vertexColors:true},true)
 const mesh=new T.InstancedMesh(profile(distant?'distant':'spruce'),bark,count)
 mesh.receiveShadow=true
 mesh.name=distant?'Taiga / high valleys':'Mountain spruce / cableway'
 return mesh
}
export function runwayGrass(parent,section,span){
 const rng=seedRandom(31017+section),mesh=new T.InstancedMesh(profile('grass'),material(),392)
 const pose=new T.Object3D(),tint=new T.Color(),green=new T.Color(0x9fca66),straw=new T.Color(0xe0bb76)
 const taxi=36.1+(section===0?8:section%2?9:0)
 let count=0
 for(let i=0;i<392;i++){
   const x=rng()*span,d=19.7+10.33*rng(),z=(i%2?1:-1)*d
   if(Math.abs(x-taxi)<10.9)continue
   const cluster=.51+.28*cos(.17*x+.69*z)+.21*sin(.71*x-.39*z)
   const width=.53+.91*rng(),height=.15+rng()*(.16+.34*cluster)
   pose.position.set(x,-.089,z)
   pose.scale.set(width,height,width);pose.rotation.y=tau*rng()
   pose.updateMatrix();mesh.setMatrixAt(count,pose.matrix)
   tint.copy(green).lerp(straw,cluster*.83).multiplyScalar(.75+.62*rng())
   mesh.setColorAt(count++,tint)
 }
 mesh.count=count;mesh.name='Runway verge / meadow grass'
 parent.add(mesh)
}
