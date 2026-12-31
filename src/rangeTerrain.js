// Tangent-plane scenery around the launch pad and the return corridor.
// Tree crowns have a physically open outline. No transparency or cutout atlas
// is required, even when the whole local scene fades into the orbital shell.
import * as T from 'three'
import {group,seedRandom,smooth,clamp,cos,sin,tau} from './model.js'
import {builder,fBm} from './expeditionArt.js'
import {groundRings,landGrain} from './groundBlend.js'
import {metricUV,reliefMaterial} from './surfaceDetail.js'
import {handheld} from './handheld.js'
const {abs,max,min,hypot,exp,pow}=Math

function elm(seed,compact){
 const rng=seedRandom(seed),model=builder(group(),null,false)
 const brown=0x503729,leaf=0xa4ba71
 model.rod(brown,[0,-.09,0],[0,.74,0],.024,.006,6)
 const pos=[],cols=[],indices=[]
 // Branched bast, drooping short shoots, leaves gathered at the tips.
 // The tips split in multiple directions, so even the view from above
 // resolves irregular clumps separated by skylight.
 const c=new T.Color()
 for(let i=0;i<13;i++){
   const t=i/13,a=tau*i*.38197+.5*rng()
   const h=.38+.49*t+.17*rng(),l=(.135+.17*rng())*(1-.46*pow(t,2))
   const x=l*cos(a),z=l*sin(a)
   model.rod(brown,[0,.17+.51*t,0],[x,h,z],.009,.002,3)
   for(let j=0;j<(compact?4:10);j++){
     const u=a+tau*rng(),v=j%2?.65:.94
     const w=(.035+.051*rng())*(compact?1.36:1.02)
     const px=v*x+.086*cos(u),py=h+.13*(rng()-.47),pz=v*z+.086*sin(u)
     const k=pos.length/3
     const shade=(.26+.46*rng()+.56*t)*(.61+.49*v)
     for(let l=0;l<6;l++){
       const b=u+l*1.0472,r=w*(.68+.65*rng()),up=rng()-.6
       pos.push(px+r*cos(b),py+w*up,pz+r*sin(b))
       c.set(leaf).multiplyScalar(shade*(1+up*.8)).toArray(cols,3*(l+k))
       indices.push(k+6,k+(l+1)%6,k+l)
     }
     pos.push(px+w*(rng()-.5),py+w*(.21+.73*rng()),pz+w*(rng()-.5))
     c.set(0xcdd881).multiplyScalar(shade).toArray(cols,3*(6+k))
   }
 }
 const crown=new T.BufferGeometry()
 crown.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 crown.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 crown.setIndex(indices);crown.computeVertexNormals()
 return [model.done().geometry,crown]
}
export function shelter(root,points,compact=false){
 const rng=seedRandom(73018),o=new T.Object3D(),tint=new T.Color()
 const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
 const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x090e03})
 const geo=elm(compact?9043:6328,compact)
 const wood=new T.InstancedMesh(geo[0],bark,points.length)
 const grove=new T.InstancedMesh(geo[1],leaves,points.length)
 for(const [i,[x,y,z,h]] of points.entries()){
   const w=h*(.76+.63*rng())
   o.position.set(x,y,z)
   o.scale.set(w,h,w*(.73+.41*rng()))
   o.rotation.set((rng()-.4)*.14,tau*rng(),(rng()-.5)*.14)
   o.updateMatrix()
   for(const mesh of [wood,grove])mesh.setMatrixAt(i,o.matrix)
   grove.setColorAt(i,tint.setHex([0x9abb69,0x659052,0x79904f,0x70864d,0xbdb060][i%5]))
 }
 grove.name='Shelter belt · branching foliage'
 wood.name='Shelter belt · branching trunks'
 grove.castShadow=wood.castShadow=true
 grove.receiveShadow=wood.receiveShadow=true
 root.add(grove,wood)
}

export function* basin(root,base,m){
 const random=seedRandom(99071)
 const terrain=reliefMaterial(new T.MeshStandardMaterial({
   map:m.land.map,aoMap:landGrain(41),vertexColors:true,roughness:1
 }),'silt',.71)
 // Sloping alluvial fans on the desert margin, tilted hogbacks on the horizon
 // and small gravel washes. Constrain roads and the pad to a surveyed bench.
 const flats=new T.Color(0x9f7556),sand=new T.Color(0xc4a17c),pale=new T.Color(0xd6bb94)
 const rock=new T.Color(0x805845),far=new T.Color(0x9b9da6)
 const tilt=sin(.42)
 yield* groundRings(root,terrain,1.89,.024,(x,z)=>{
   const d=hypot(x,z),dx=x*.93-z*tilt,dz=z*.93+x*tilt
   const broad=fBm(dx/834,dz/1162),surface=fBm(dx/114+1.7*broad,dz/183)
   const scarp=abs(fBm(dx/207+surface*.54,dz/61+.72*broad))
   const ridges=fBm(.00071*dx,.0023*dz+surface*.11)
   const floor=smooth(136,450,d),range=smooth(420,2270,d)
   const near=1-smooth(550,1500,d)
   const wind=fBm(.044*dx,.103*dz)
   const wash=abs(sin(dz*.021+broad*5.7+surface*2.08+.281*wind))
   const albedo=flats.clone().lerp(sand,clamp(.49+surface*.69+broad*.37))
   albedo.lerp(pale,.63*(1-smooth(.02,.19,wash))*floor)
   albedo.lerp(rock,range*clamp(.57+.63*scarp-.6*ridges))
   albedo.multiplyScalar(.96+.17*surface+near*.31*wind+.35*scarp)
   albedo.lerp(far,.77*smooth(440,3600,d))
   const belt=Math.min(1,Math.abs(z-86)/14)
   if(d<153&&z>65)albedo.multiplyScalar(.56+.44*belt+.17*wind)
   const h=base-.31+.15*near*wind+.18*surface+
      floor*(5+12*surface+6*scarp)+range*(154+212*broad+216*ridges+148*scarp+51*surface)
   return [h,albedo,x/17+.18*surface,(z+.46*h)/14+.23*surface]
 })
 yield
 const trees=[],buffer=group(root,0,base,0)
 // Two discontinuous belts of poplars with clear breaks at the road.
 for(let i=0;i<180;i++){
   const x=(random()-.5)*209,z=80+(i%2)*8+random()*5
   if(abs(x)<8||abs(x-52)<9||abs(x+67)<12)continue
   trees.push([x,-.48,z,3.1+random()*6.2])
 }
 shelter(buffer,trees,true)
 const sparse=[]
 for(let i=0;i<31;i++){
   const side=i%2?1:-1
   sparse.push([side*(39+random()*48),-.33,-52+random()*7,3+random()*4.8])
 }
 shelter(buffer,sparse)
 // Gravel fan edge with scrub. Individual rocks and stems at the perimeter.
 const scrub=builder(buffer,m.plain,false)
 for(let i=0;i<(handheld?820:1660);i++){
   const x=random()*180-90,z=-41-random()*28
   if(abs(x)<6||abs(z+61)<4)continue
   const w=.16+random()**3*.68
   scrub.gem(i%3?0x997251:0xc0a078,x,-.28,z,w,w*.49,w*.8,.1,random()*tau)
   if(i%7===1)for(let j=0;j<9;j++){
     const a=tau*random(),h=.22+random()*.52
     scrub.rod(j%2?0x958047:0x626035,[x,-.29,z],[x+cos(a)*.39,h-.29,z+sin(a)*.39],.069,.004,3)
   }
 }
 scrub.done()
}

export function groundDetail(mesh,type='asphalt',scale=3.76,strength=.57){
 metricUV(mesh.geometry,scale)
 reliefMaterial(mesh.material,type,strength,1)
 return mesh
}
