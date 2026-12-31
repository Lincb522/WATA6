// Keep both backends, the editor and offline renders on the same defaults.
// A missing graphics object preserves the original film settings.
export function opticsOf(w={}){
 const o=w.graphics||{};
 const level=(n,v=1,lo=0)=>Number.isFinite(n)?Math.min(2,Math.max(lo,n)):v;
 const aa=['off','fxaa','taa','taa+'].includes(o.aa)?o.aa:'taa';
 return {
   aa,taa:aa==='taa'||aa==='taa+',fxaa:aa==='fxaa'?1:aa==='taa+'?.53:0,plus:aa==='taa+',
   rt:Math.round(level(o.rt,0)),ao:level(o.ao),motion:level(o.motionBlur),bloom:level(o.bloom),
   persistence:level(o.persistence),angle:Math.min(360,Math.max(0,o.shutterAngle??90)),
   dof:level(o.dof),sharp:level(o.sharpness),grain:level(o.grain),vignette:level(o.vignette),
   exposure:level(o.exposure,1,.5)
 };
}

// Both sequences are centred over a complete cycle, including the wrap.
const original=[[.125,-.375],[.375,.125],[-.125,.375],[-.375,-.125],
 [.055,.193],[-.196,-.047],[.275,-.175],[-.255,.294]];
const halton=(n,base)=>{
 let sum=0,k=1;
 while(n>0){k/=base;sum+=k*(n%base);n=Math.floor(n/base)}
 return sum;
};
const extended=Array.from({length:16},(_,i)=>[halton(i+1,2),halton(i+1,3)]);
for(let i=0;i<2;i++){
 const mean=extended.reduce((s,a)=>s+a[i],0)/extended.length;
 for(const e of extended)e[i]-=mean;
}
export function phase(index,plus){
 const sequence=plus?extended:original;
 return sequence[index%sequence.length];
}

// A mode change, discontinuous seek or camera cut invalidates both velocity
// and colour history. Blur still uses the motion vectors with TAA disabled.
export function frameHistory(camera){
 const pos=camera.position.clone(),rot=camera.quaternion.clone();
 let lastTime,lastMode,angle,near,far,step=0,priorX=0,priorY=0;
 return {
   reset(){lastTime=undefined;step=0},
   start(t,play,still,k,settings){
     const dt=t-lastTime,aa=settings.aa;
     const valid=play&&!still&&lastMode===aa&&dt>0&&dt<.121&&
       camera.position.distanceToSquared(pos)<Math.max(7,(304*dt)**2)&&
       Math.abs(rot.dot(camera.quaternion))>.988&&Math.abs(angle-camera.fov)<5&&
       far===camera.far&&Math.abs(near-camera.near)<.01*near;
     const photo=still&&settings.taa;
     if(!valid)step=0;
     let x=0,y=0;
     if(settings.taa&&(play||photo)){
       [x,y]=phase(photo?k:step++,settings.plus);
     }
     const shiftX=x-priorX,shiftY=y-priorY;
     priorX=x;priorY=y;lastTime=play&&!still?t:undefined;lastMode=aa;
     pos.copy(camera.position);rot.copy(camera.quaternion);
     angle=camera.fov;near=camera.near;far=camera.far;
     return {x,y,shiftX,shiftY,photo,
       weight:photo?k/(k+1):valid&&settings.taa?Math.min(.95,(settings.plus?.865:.781)*(settings.persistence??1)):0,
       shutter:valid?settings.motion*Math.min(1.15,(settings.angle??90)/(8640*dt)):0,
       noise:photo?k*13.3:play&&settings.taa?step*27.143:0
     };
   }
 };
}

// Shader constants are populated from the visible vehicle, not a guessed
// object ID. Cycling retains the narrower head/wing and bicycle silhouette.
export function motionBounds(out,w){
 // Modes 0 and ±1 are the cycle, vehicle and cockpit. A walker is
 // anchored at the soles instead of the vehicle centre. In ±2 mode the
 // fractional part carries movement for the temporal history rejection.
 const actor=w.walker;
 if(actor){
   const {swimming,boarding,bodyImpact,holstered,weapon,crouch=0}=actor;
   const armed=!holstered&&weapon>=0&&!swimming&&!boarding&&!bodyImpact;
   const activity=Math.min(1,Math.max(actor.pace||0,Math.abs(actor.turnRate||0)*.46,
     actor.recoil||0,actor.swing||0,actor.loading||0,actor.land||0,
     boarding||bodyImpact||actor.airborne?1:swimming?.82:0));
   // The eye rig is scaled to 52% around the lens. Its near depth
   // interval is much smaller than the dashboard in a vehicle.
   if(w.eyeView)return out.set(armed?.73:.46,0,0,-2-activity);
   if(bodyImpact)return out.set(1.31,2.18,1.31,2+activity);
   const extent=swimming?1.18:armed&&weapon!==1?1.39:.9;
   const span=swimming?1.02:boarding||armed&&weapon===0?1.06:.714;
   return out.set(extent,2.15-.318*crouch,span,2+activity);
 }
 const dims=w.heroSize;
 if(!dims)return out.set(0,0,0,w.cockpit?-1:0);
 return out.set(.55*dims[0],.57*dims[1],.54*dims[2],w.cockpit?-1:1);
}
