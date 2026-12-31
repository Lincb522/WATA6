
import * as T from 'three'
import {assembly} from './airHardware.js'
import {service} from './airService.js'
const {min,max,sin,cos,PI,exp}=Math,ivory=0xf3eee3
const smooth=(a,b,x)=>{const u=max(0,min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
import {serviceTrack} from './airLandings.js'

// Ribbon chute inflated by forward flow, not a sprite facing the viewer.
function dragChute(parent){
 const canopy=new T.Group();parent.add(canopy)
 canopy.name='Drag chute / 16 gores'
 const points=[],tones=[],indices=[]
 for(let j=0;j<16;j++)for(let i=0;i<9;i++)for(let t=0;t<6;t++){
   const angle=PI*(.5+2*(j+t/5)/16),v=i/8,r=.13+.87*cos(v*1.51)
   const lobe=1-.057*cos(t/5*2*PI)
   points.push(-.792*sin(v*1.57)-.047*lobe,r*cos(angle)*lobe,r*sin(angle)*lobe)
   tones.push(...(j%2?[.96,.163,.034]:[.974,.933,.844]))
   if(t&&i){const a=points.length/3-1;indices.push(a-7,a-1,a,a-7,a,a-6)}
 }
 const g=new T.BufferGeometry()
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 g.computeVertexNormals()
 const cloth=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91}))
 const cord=assembly(canopy,'Reinforced risers')
 for(let j=0;j<16;j++){
   const a=2*j*PI/16
   cord.rod(ivory,[3.2,0,0],[0,.976*cos(a),.976*sin(a)],.0075)
 }
 cord.finish();canopy.add(cloth)
 return canopy
}

// Soft instanced puffs from one generated RGBA falloff. Billboards stay
// parallel to the sensor. Positions are in the local runway tangent plane.
function mist(parent){
 const n=48,texels=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
   const u=(i%n+.5)/n*2-1,v=(Math.floor(i/n)+.5)/n*2-1
   const detail=.78+.11*sin(18*u-11*v)+.075*cos(23*u+6*v)+.04*sin(67*v-3*u)
   texels.fill(255,4*i,4*i+3)
   texels[4*i+3]=Math.round(255*detail*max(0,1-u*u-v*v)**2)
 }
 const map=new T.DataTexture(texels,n,n)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const mat=new T.MeshBasicMaterial({map,color:0xfffff3,depthWrite:false,transparent:true})
 const o=new T.InstancedMesh(new T.PlaneGeometry(),mat,64)
 o.name='Contact / downwash';o.frustumCulled=false;parent.add(o)
 const temp=new T.Object3D(),view=new T.Quaternion(),rgb=new T.Color()
 function draw(a,d,cam,w){
   const {roll:v,agl:h,ground:y,spinning,span:[L,H,B],spec:{action}}=a
   const above=h>0&&v<0,deck=action==='deckfan',wet=w.wet>.27||deck
   const tyre=v>=0&&v<2.06&&!spinning&&!['moor','burner'].includes(action)&&a.touchdownSpeed>.4
   const smoke=action==='smoke'&&above
   const fan=action==='fan'||deck
   const vortex=above&&!spinning&&!smoke&&a.sweep&&d.speed>15&&h<21
   const wash=spinning&&action!=='gyro'&&h<11
   o.visible=!!(w.graphics.particles&&(!a.gate)&&(wash||tyre||smoke||vortex))
   if(!o.visible)return
   const count=o.count=min(64,max(12,Math.floor(.64*w.graphics.particles))&~1)
   view.copy(parent.quaternion).invert().multiply(cam.quaternion)
   const wind=d.wind||0
   const kick=smooth(.01,.147,v)*exp(-max(0,v-.13)*1.87)
   const dense=wash?(1-smooth(.16,11,h))*a.windDown*(wet?.29:.16):
     tyre?kick*(wet?.59:.43):smoke?.32:.18*smooth(.6,6,h)*(1-smooth(14,21,h))
   mat.opacity=dense
   if(dense<.002){o.visible=false;return}
   for(let i=0;i<count;i++){
     const side=i%2?1:-1,j=i>>1,k=j/(.5*count),t=d.t
     let x,up,z,width,height,col=0xe4e7e1
     const seed=sin(j*135.123)
     if(wash){
       const dual=action==='hoist',tilt=action==='tilt'
       const l=(k+t*(fan?.98:.66))%1,angle=2*PI*(j*.618+.05*t)*side
       const r=(.098+l*.57)*min(17,max(B,L))*(tilt||dual?.67:1)
       x=(dual?.266*L*side:fan?-.211*L:0)+r*cos(angle)
       z=(tilt?.31*B*side:0)+r*sin(angle)+wind*l
       up=y-h+.17+l*l*(.8+.5*seed)
       width=(.45+l)*max(1.65,3.72-.34*h);height=width*(.26+.3*l)
       col=wet?0xdce6ea:0xd3c4ab
     }else if(tyre){
       x=-.091*L-.5*(a.touchdownSpeed+d.speed)*v+min(.37*L,5)*k+v*(1+seed)
       up=y+.16+v*(.41+.32*seed)
       z=side*(B*.114+sin(832.12*j)*.5*v)+wind*v
       width=.51+v*2.86+.5*k;height=width*(.49+.21*k)
     }else{
       const t2=(k+t*.66)%1
       x=-.092*L-t2*min(32,d.speed*1.26)
       z=side*B*(.472+.073*t2*sin(7*t2+.38*t))
       up=.038*H+t2*(.243+1.43*seed*t2)+t2*h*.26
       width=2.29+1.31*t2;height=.21+t2*.83
       col=smoke?(side<0?0xf38579:0x5aace7):0xffffff
     }
     temp.position.set(x,up,z);temp.scale.set(width,height,1)
     temp.quaternion.copy(view);temp.rotateZ(.15*seed);temp.updateMatrix()
     o.setMatrixAt(i,temp.matrix);o.setColorAt(i,rgb.setHex(col))
   }
   o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
 }
 return draw
}

export function airLandingArt(scene){
 let root,canopy,wake
 const vehicles=new Map()
 return (d,hero,cam,w)=>{
   const a=d?.airLanding
   const visible=a&&(!d.arrivalShot||a.gate)&&!d.world?.foot
   if(!visible){if(root)root.visible=false;return}
   if(!root){
     root=new T.Group();root.name='Airfield / after landing';scene.add(root)
     wake=mist(root)
   }
   root.visible=true;root.position.copy(hero.position)
   // Follow the deck's heave and inclination. Elsewhere, pitch follows
   // the airframe alone; the ground crew do not tilt with a taildragger.
   if(d.deck)root.quaternion.copy(hero.quaternion)
   else root.rotation.set(0,-(d.world?.a??d.airReturn?.heading??0),0)
   const {spec:{truck:kind,action},span:[L,H],park,ground,roll:v}=a
   wake(a,d,cam,w)
   if(canopy)canopy.visible=false
   if(action==='chute'&&v>=0&&v<7&&d.speed>2.6){
     canopy??=dragChute(root);canopy.visible=true
     const size=min(2.23,.14*L)
     const bloom=smooth(.16,.91,v)*smooth(2.6,9,d.speed)
     const l=size*smooth(.05,.53,v),r=size*bloom
     canopy.scale.set(l,r,r)
     canopy.position.set(-.45*L-3.2*l,.047*H+.052*sin(13*v),0)
     canopy.rotation.x=.32*sin(.84*v)
   }
   for(const unit of vehicles.values())unit.truck.visible=false
   if(!a.support)return
   if(!vehicles.has(kind))vehicles.set(kind,service(root,kind))
   const {truck,beacon,flap,tug,guide}=vehicles.get(kind)
   const pose=serviceTrack(a)
   truck.visible=true
   truck.position.set(pose.x,ground,pose.z)
   truck.rotation.y=pose.heading
   beacon.material.color.setScalar(.46+2.09*(.5+.5*sin(park*15.1))**4)
   if(kind==='rescue'){beacon.material.color.r*=.15;beacon.material.color.g*=.54}
   else{beacon.material.color.g*=.65;beacon.material.color.b*=.19}
   flap.rotation.x=tug?-.47*(1-pose.stop):guide?1.45*(1-smooth(0,2.5,park)):-1.27*pose.stop
 }
}
