import * as T from 'three';
import {seedRandom,smooth,clamp,PI,sin,cos} from './model.js';

// A pair of slipstreams sits on the rear contact patches. In vacuum the
// particles follow independent low-gravity arcs rather than forming mist.
export function tractionFX(root){
 const rng=seedRandom(51420),n=264,transform=new T.Object3D();
 const seeds=Array.from({length:n},()=>[rng(),rng(),rng(),rng()]);
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({transparent:true,opacity:.31,depthWrite:false}),n);
 dust.frustumCulled=false;root.add(dust);
 return (d,craft,hero)=>{
   const moon=d.region==='moon',road=d.region==='mesa',wheels=!['vespa','chopper','superbike'].includes(d.id);
   const water=d.wet,energy=clamp((d.speed-.5)/12),offset=Math.abs(d.steer||0);
   const intensity=moon?energy:water*energy+.69*d.slip+.16*energy*offset;
   dust.visible=(moon||road)&&!d.preview&&intensity>.03&&d.speed>.42&&(d.lunar?(d.physics?.heave||0)<.33:hero.position.y<.33);
   if(!dust.visible)return;
   const [len,,width]=craft.size,yaw=hero.rotation.y;
   dust.material.color.set(moon?0xa9a5a4:water>.13?0xd5e3eb:0xbc8b68).multiplyScalar(.97-.68*d.night);
   dust.material.opacity=clamp(intensity)*(moon?.42:.25);
   for(let i=0;i<n;i++){
     const [a,b,c,f]=seeds[i],side=i%2===0?1:-1,u=(d.t*(moon?.68:1.95)+a)%1;
     const ty=u*(moon?1.25:.47),v=(.61+.76*b)*energy;
     const x=(d.reverse?1:-1)*(len*.28+ty*d.speed*(moon?.79:.41));
     const z=side*((wheels?.36:0)*width+.12*c+ty*(.23+f)*1.73);
     const y=.035+(moon?Math.max(0,ty*(v-.81*ty)):.73*v*sin(u*PI));
     const radius=(moon?.012:.018)*(.56+1.3*c)*(.39+intensity)*(1-smooth(.63,1,u));
     transform.position.set(hero.position.x+cos(yaw)*x+sin(yaw)*z,y+(d.lunar?hero.position.y-(d.physics?.heave||0):0),hero.position.z+cos(yaw)*z-sin(yaw)*x);
     transform.scale.set(radius*(moon?1:2.7),radius,radius);
     transform.rotation.set(0,yaw,-.41*cos(PI*u));transform.updateMatrix();
     dust.setMatrixAt(i,transform.matrix);
   }
   dust.instanceMatrix.needsUpdate=true;
 };
}
