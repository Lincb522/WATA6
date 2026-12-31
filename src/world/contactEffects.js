import {swimWake} from './swimWake.js'

const {min,max,sin,cos}=Math

export function stepShadows(root,shade){
 const ripple=swimWake(root)
 const patches=[0,1,2].map(i=>{
   const o=shade.clone()
   o.material=shade.material.clone()
   o.name=i===2?'Body contact':'Sole contact '+i
   root.add(o)
   return o
 })
 return (w,weather,rig)=>{
   ripple(w,weather,rig)
   const active=w.foot&&weather.graphics.ao>0&&!w.swimming&&w.y-w.floor<2
   const sx=w.slopeX||0,sz=w.slopeZ||0,c=cos(w.a),s=sin(w.a)
   for(let i=0;i<3;i++){
     const o=patches[i]
     o.visible=!!active
     if(!active)continue
     const sole=i!==2&&rig?.legs[i]?.sole
     if(sole)sole.getWorldPosition(o.position)
     else o.position.set(w.x,w.y,w.z)
     const dx=o.position.x-w.x,dz=o.position.z-w.z
     const floor=w.floor+sx*(c*dx+s*dz)+sz*(c*dz-s*dx)
     const air=max(0,o.position.y-floor)
     o.position.y=floor+.012
     o.rotation.set(-Math.atan(sz),-w.a,Math.atan(sx),'YXZ')
     const spread=1+min(.6,air)
     o.scale.set((sole?.57:1.42)*spread,1,(sole?.32:1.11)*spread)
     o.material.opacity=min(1,weather.graphics.ao)*(sole?.54:.29)*Math.exp(-air*(sole?6.7:1.83))
   }
 }
}
