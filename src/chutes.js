import * as T from 'three'
import {suspension} from './returnSignature.js'
import {group,PI,tau,cos,sin,smooth,clamp,mix} from './model.js'

// Geometry is in a local, upright frame. A panel is a three dimensional
// bulging gore with a vent at its crown and a reinforced hem at its skirt.
function fabric(count,main){
 const v=[],colors=[],index=[],tone=new T.Color()
 const steps=12,res=5
 for(let i=0;i<count;i++){
   const start=v.length/3
   for(let j=0;j<=steps;j++){
     const theta=mix(.098,1.547,j/steps)
     for(let k=0;k<=res;k++){
       const a=tau*(i+k/res)/count
       const lobe=sin(k*PI/res)*sin(theta)
       const radius=sin(theta)*(1+.055*lobe)
       v.push(radius*cos(a),.7*cos(theta)+.071*lobe,radius*sin(a))
       const stripe=main?i%6<3:i%4!==0
       tone.setHex(stripe?main?0xfe4c16:0xe52f0f:0xfff9ed)
       tone.multiplyScalar((k===0||k===res?.66:1)*(j===0||j===steps?.697:1))
       colors.push(tone.r,tone.g,tone.b)
       if(j<steps&&k<res){
         const m=start+j*(res+1)+k
         index.push(m,m+1,m+res+1,m+1,m+res+2,m+res+1)
       }
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

const fittings={capsule:[2.29,.452],rocket:[.86,.24],probe:[2.45,.41],sailship:[3.82,.48]}
// The orbiter braking chute feeds the same drag ramp as the wheel model.
// Stretch the risers aft, fill the gores, then let the canopy settle behind.
function runwayChute(rig,material,rope){
 const g=group(rig),dome=new T.Mesh(fabric(24,true),material)
 dome.rotation.z=PI/2;dome.name='Shuttle drag canopy';g.add(dome)
 const pos=new T.BufferAttribute(new Float32Array(24*6),3).setUsage(T.DynamicDrawUsage)
 const lines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',pos),rope)
 lines.frustumCulled=false;g.add(lines)
 return (r,hero)=>{
  const t=r.contactAge,k=r.dragChute||0,cut=r.chuteReleased
  g.visible=t>=0&&k>0
  if(!g.visible)return
  const release=cut==null?0:smooth(cut,cut+1.85,t)
  const length=12.2*smooth(.19,1.02,t)+release*21
  const radius=.13+2.02*k
  const y=1.22-.96*(1-k)-release*2.16
  g.rotation.y=hero.rotation.y
  dome.position.set(-5.71-length,y,.29*sin(t*3.26)*k)
  dome.scale.set(radius*(1-.39*release),radius,radius)
  for(let i=0;i<24;i++){
   const a=i*tau/24
   pos.setXYZ(2*i,-5.71-21*release,.8-release*2.7,0)
   pos.setXYZ(2*i+1,-5.71-length,y+cos(a)*dome.scale.x,dome.position.z+sin(a)*radius)
  }
  pos.needsUpdate=true
 }
}
export function chutes(scene){
 const rig=group(),up=new T.Vector3(0,1,0)
 const anchor=new T.Vector3(),direction=new T.Vector3(),p=new T.Vector3(),mid=new T.Vector3()
 const cloth=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
 const rope=new T.LineBasicMaterial({color:0xebe0c9,transparent:true,opacity:.77})
 const clusters=[],brake=runwayChute(rig,cloth,rope)
 for(const main of [false,true]){
   const count=main?24:16,n=main?3:2
   const geo=fabric(count,main)
   for(let i=0;i<n;i++){
     const dome=new T.Mesh(geo,cloth)
     dome.name=main?'Main parachute':'Drogue parachute'
     dome.receiveShadow=true
     const lines=new T.BufferGeometry()
     const points=new T.BufferAttribute(new Float32Array((count+2)*4*3),3).setUsage(T.DynamicDrawUsage)
     lines.setAttribute('position',points)
     const cords=new T.LineSegments(lines,rope)
     cords.frustumCulled=false
     rig.add(dome,cords)
     clusters.push({main,count,i,angle:(main?.43:1.26)+i*tau/n,dome,points,cords})
   }
 }
 function animate(course,hero){
   const r=course?.returnFlight
   const shuttle=r?.id==='shuttle'&&r.dragChute>0
   const cut=r?.mainAge>=0&&r.mainAge<9
   if(!shuttle&&(r?.type!=='chute'||!(r.main>0||r.drogue>0||cut))){
     rig.removeFromParent()
     return
   }
   if(!rig.parent)scene.add(rig)
   rig.position.copy(hero.position)
   brake(r,hero)
   if(shuttle){
    for(const {dome,cords} of clusters)dome.visible=cords.visible=false
    return
   }
   const [number,size,risers,scatter,rotation]=suspension[course.id]||suspension.capsule
   const [tip,offset]=fittings[course.id]||fittings.capsule
   const time=r.entryClock,land=r.contactAge>=0,soil=course.id==='rocket'
   const slack=smooth(0,3,r.contactAge)
   for(const {main,count,i,angle,dome,cords,points} of clusters){
     // Suspension lines straighten first, then the reefing bands release.
     // After release, the small drogues continue downwind on their own.
     const loose=!main&&cut
     const signal=main?(land&&r.contactMain>.88?1:r.main):loose?1:r.drogue
     const inflate=clamp((signal-.015*i)/(1-.015*i))
     dome.visible=inflate>.001&&i<(main?number:Math.min(2,number))
     cords.visible=dome.visible&&!loose
     if(!dome.visible)continue
     const rise=main?.48*smooth(0,.29,inflate)+.52*smooth(.27,.647,inflate):smooth(0,.405,inflate)
     const open=.185*smooth(.035,.27,inflate)+.815*smooth(.25,.993,inflate)
     const release=loose?r.mainAge:0
     const drape=land?1-r.main:0
     const breadth=main?size:(soil?2.44:1.88)
     const sway=.036*sin(time*.711+i)+.018*cos(1.18*time+i)
     const a=(main?rotation+i*tau/number:angle)+sway
     const x=cos(a),z=sin(a)
     const dist=main?scatter:number===1?.06:2.55
     const spread=(dist+release*1.47)*(.52*rise+.48*open)
     const length=(main?risers:7.76)*rise
     const drift=length*(.071*sin(time*.52)+.034*cos(.341*time))
     anchor.set(tip,offset*x,offset*z).applyQuaternion(hero.quaternion)
     dome.position.copy(anchor)
     dome.position.x+=spread*x+drift-release*1.32
     dome.position.y+=length+release*1.81
     dome.position.z+=spread*z+.48*drift
     direction.subVectors(dome.position,anchor)
     direction.y=Math.max(direction.y,.001)
     direction.normalize()
     dome.quaternion.setFromUnitVectors(up,direction)
     dome.rotateY(.135*sin(.48*time+i))
     if(land){
       // Relax each crown into the sea, retaining its windward momentum.
       dome.position.x+=slack*(soil?-21.4:2.6+1.55*x)
       dome.position.z+=slack*(soil?-6.3:-10.8+1.94*z)
       dome.position.y=mix(dome.position.y,.063-hero.position.y,smooth(0,2.81,r.contactAge))-.317*smooth(2.89,3.49,r.contactAge)
       dome.rotateZ((soil?.28:-.72)*sin(PI*slack))
     }
     const flutter=1+.019*sin(time*2.73+i)
     const collapse=1-smooth(4,9,release)
     const radius=breadth*(.023*rise+.977*open)*collapse*(1-.66*drape)
     dome.scale.set(radius*flutter,breadth*rise*collapse*(1-.982*drape),radius/flutter)
     if(loose)continue
     // Two bridle legs on the capsule lead to a common riser. Connect each
     // shroud to a skirt seam in the actual rotated canopy frame.
     const point=(j,v)=>points.setXYZ(j,v.x,v.y,v.z)
     direction.copy(anchor).lerp(dome.position,.148)
     direction.y-=slack*.88
     const releaseLines=smooth(1.7,3.24,r.contactAge)
     direction.lerp(dome.position,releaseLines)
     function connect(j){
       point(j,p)
       mid.lerpVectors(p,direction,.5)
       mid.y=Math.max(.026-hero.position.y,mid.y-slack*2.07)
       point(j+1,mid);point(j+2,mid);point(j+3,direction)
     }
     for(let k=0;k<count;k++){
       const theta=k*tau/count
       p.set(cos(theta),.0167,sin(theta)).multiply(dome.scale).applyQuaternion(dome.quaternion).add(dome.position)
       connect(4*k)
     }
     for(let k=0;k<2;k++){
       const b=a+(k===0?.37:-.37)
       p.set(tip,offset*cos(b),offset*sin(b)).applyQuaternion(hero.quaternion).lerp(direction,releaseLines)
       connect(4*(count+k))
     }
     points.needsUpdate=true
   }
 }
 return animate
}
