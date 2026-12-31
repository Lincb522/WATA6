import {PI,tau,sin,cos,clamp,smooth,windowAt,mix} from './model.js';
import {skyRide,skyFilm} from './flight.js';
const lerp=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u));
const fit=(v,f)=>Math.min(115,360/PI*Math.atan(Math.tan(v*PI/360)*f));
export const views=[
 [.506,.071,4.11,50.1],[-1.838,.223,5.25,45.5],[2.715,.108,4.22,51.7],[2.23,.853,8.89,48],[.61,.044,3.05,39.5],[0,.057,5,56],[3.66,.11,5,52]
];
export function rideCamera(q,aspect){
 const {t,travel,x,z,yaw,lean,spread:open,ring}=q;
 const near=1-smooth(3.1,3.7,q.dist);
 const preset=q.view===0&&!q.manual;
 const a=q.angle+q.wingCamera*.786+.033*sin(t*.57)+yaw*.34;
 const tilt=q.tilt+.012*sin(.63*t)+.005*sin(2.1*t);
 let d=q.dist*(1+open*.14);
 const center=mix(1.317,2.034,near);
 const dz=-cos(a)*cos(tilt),dx=sin(a)*cos(tilt);
 // Keep the orbit inside the coastal retaining walls. Use the lens to preserve framing near them.
 let max=dz<0?3.985:10;
 if(dz<0&&x>78&&x<175)max+=23*smooth(78,100,x)*smooth(175,160,x);
 max=mix(Math.min(max,2.69),max,smooth(-.141,.077,tilt));
 const safe=Math.min(d,(max-Math.sign(dz)*z)/Math.max(.001,Math.abs(dz)));
 let cam=[dx*safe,Math.max(.25,center+sin(tilt)*safe+.006*sin(t*2.08)),dz*safe];
 let at=[.121+near*.228,center,0];
 let fov=fit(q.fov,Math.max(1,(.824+.294*open)/aspect)*d/Math.max(.5,safe));
 if(q.ocean>.001){
   const u=smooth(0,1,q.ocean),v=smooth(.43,1,q.ocean);
   const surge=.21*sin(t*1.27)+.124*sin(t*2.11);
   const swell=1.23*sin(t*.264);
   // Climb over the railing before descending to the surface.
   const rise=4.42*windowAt(.0,.162,.28,.676,u);
   cam=lerp(cam,[-12.2+swell,2.78,20.6+.741*sin(t*.439)-z],u);
   cam[1]+=rise;cam[0]+=2.81*windowAt(0,.18,.275,.61,u);
   cam[1]=mix(cam[1],-8.08+surge,v);
   at=lerp(at,[1.6,-3.57+.25*surge,-z],v);
   fov=mix(fov,fit(54,Math.max(1,.765/aspect)),u);
   if(q.surf>.33&&v>0){
     // Ease down the seaward side of the bridge, then swing out across the bay.
     const a0=q.view===5?q.angle:0,tilt=q.view===5?q.tilt:.057;
     const k=smooth(.33,1,q.surf)*v;
     const to=1.21*smooth(165,194,x)*(1-smooth(194,219,x));
     const yaw=a0+.028*sin(.52*t)+to;
     const pos=[-3,-8.94+.64*surge,15.-z+.35*sin(.614*t)];
     cam=lerp(cam,pos,k);
     let turn=Math.atan2(at[0]-cam[0],at[2]-cam[2]);
     const shortest=yaw+Math.round((turn-yaw)/tau)*tau;
     const angle=mix(turn,shortest,k),pitch=mix(Math.atan2(at[1]-cam[1],Math.hypot(at[0]-cam[0],at[2]-cam[2])),tilt+.008*sin(t*.73),k);
     const depth=mix(Math.hypot(...cam.map((v,i)=>v-at[i])),24,k);
     at=[cam[0]+depth*sin(angle)*cos(pitch),cam[1]+depth*sin(pitch),cam[2]+depth*cos(angle)*cos(pitch)];
     fov=mix(fov,fit(56,Math.max(1,.76/aspect)*q.dist/5),k);
   }
 }
 const watch=smooth(0,1,q.portrait||0)*(1-smooth(.05,.55,q.ocean||0));
 let focus;
 if(watch>0){
   const r=clamp((q.dist-2.63)/5),range=2.19+1.65*r;
   const side=cos(a),swing=-Math.tanh(side*3)*watch*.185;
   const portrait=[.296-.06*sin(a),2.163+.021*sin(t*1.7),swing+lean*2.17];
   const up=tilt*.72-.066;
   const eye=[portrait[0]+sin(a)*cos(up)*range,portrait[1]+sin(up)*range,-side*cos(up)*range+lean*2.17];
   at=lerp(at,portrait,watch);cam=lerp(cam,eye,watch);
   fov=mix(fov,fit(27.4+4.4*r,Math.max(1,1.34/aspect)),watch);
   focus=mix(Math.hypot(...cam.map((v,i)=>v-at[i])),Math.hypot(cam[0]-.181,cam[1]-2.4,cam[2]+Math.tanh(3*side)*.162-lean*2.36),watch);
 }
 return skyRide({t,cam,at,focus,watch,hello:q.t-(q.notice??-10),cursorX:q.cursorX,cursorY:q.cursorY,speed:q.velocity,tap:q.t-q.bell,x,z,travel:q.wheel??travel,yaw,lean,phase:(q.crank??travel)/.96+1.63,fov,open,ring,look:.089*cos(a)+.083*sin(1.22*t)+.147*ring*cos(a),joy:ring*.72+open*.41,roll:-lean*.26,aperture:(.82+.49*near+1.66*watch)*(1-.96*(q.ocean||0))},q,aspect)
}
export function filmCamera(t,aspect){
 const travel=4.8*t,x=27+travel;
 // Smooth the onset of freewheeling. Accumulated rotations remain deterministic on seek.
 const coast=(start,duration)=>{
   const u=clamp((t-start)/duration);
   return duration*(u*u*u-.5*u**4)+Math.max(0,t-start-duration);
 };
 const free=coast(29.84,.78)-coast(39.44,1.23);
 const phase=travel/.96+1.63-free*4.77;
 const open=windowAt(28.51,29.91,38.6,41.46,t);
 const joy=.74*windowAt(16.72,17.1,17.59,18.41,t)+.94*windowAt(28.87,29.47,30.35,31.33,t)+.47*windowAt(41.97,42.54,43.51,44.18,t);
 let watch=0,hello=-1,cam,at,fov,roll=0,aperture=1,look=0,focus,exposure=1;
 function shot(a,b){
  let p=clamp((t-a)/(b-a));return p*.28+.72*p*p*(3-2*p);
 }
 if(t<6.5){
  const u=shot(0,6.5);
  cam=lerp([2.07,1.83,-3.58],[-.91,1.08,-3.28],u);at=lerp([.117,1.315,0],[.21,1.32,0],u);
  const pull=1-smooth(.38,4.37,t);
  cam=lerp(cam,[1.08+.31*u,2.38,-2.13-.23*u],pull);at=lerp(at,[.272,2.229,-.11],pull);
  hello=t-.28;watch=windowAt(.34,1.17,1.89,3.6,t);
  look=.055*windowAt(1.71,2.34,3.14,4.37,t);fov=mix(mix(49,52.6,u),24,pull);roll=-.017*sin(PI*u);
  aperture=.96+1.43*pull;
 }else if(t<11.5){
  const p=shot(6.5,11.5);
  const lift=smooth(.06,1,p);
  cam=lerp([-11.5,-8.6,21.9],[-16,13,28],p);cam[1]=mix(-8.6+.21*sin(2.1*t),13,lift);
  at=lerp([2.9,-3.71,0],[11,1,-3],lift);
  fov=mix(55,47,p);roll=.024*sin(p*PI);aperture=.055;
 }else if(t<15.5){
  let u=shot(11.5,15.5);
  cam=lerp([-.76,.35,1.28],[.92,.29,1.49],u);
  at=lerp([-.31,.422,0],[.27,.556,0],u);fov=40+3*u;aperture=1.5;roll=-.044;
 }else if(t<21){
  const u=shot(15.5,21),tilt=smooth(17.25,19.49,t);
  cam=lerp([1.52,1.49,1.25],[1.66,2.31,2.38],u);
  at=lerp([.395,1.309,.144],[.459,2.122,0],tilt);fov=mix(35,34,u);
  look=-.17*windowAt(16.46,16.97,17.54,18.45,t)-.272*smooth(18.61,20.85,t);
  aperture=1.6;focus=mix(1.6,2.27,u);
 }else if(t<22.92){
  const p=shot(21,22.92);
  cam=[-3,-8.94+.135*sin(t*2.24),15.+2.47*p];
  at=[8.1-6.31*p,-7.41+.51*p,43];fov=mix(56,50,p);aperture=.026;
  roll=.019*sin(t*1.55);
 }else if(t<25.15){
  let p=shot(22.92,25.15);
  cam=lerp([-3.23,2.25,-1.16],[-5.85,3.84,-2.98],p);
  at=lerp([.61,1.71,1],[2.1,1.58,1.52],p);
  fov=mix(49,57,p);look=-.281;aperture=.62;roll=-.022;
 }else if(t<28.5){
  const p=shot(25.15,28.5);cam=lerp([.87,2.03,-2.87],[1.78,2.31,-2.41],p);
  hello=t-25.43;watch=windowAt(25.48,26.32,27.38,28.56,t);
  at=[.305,2.148,-.135*watch];fov=mix(32,28,p);aperture=2.12;look=-.148+.24*p;
 }else if(t<35){
  const p=shot(28.5,35),a=mix(.64,2.38,p),r=3.64+1.84*smooth(28.5,31,t);
  cam=[r*sin(a),1.27+1.76*p,-r*cos(a)];at=[.093,1.32-.11*p,0];
  fov=48;look=.092*sin(t*2);roll=.048*sin(PI*p);aperture=.72;exposure=1+.05*sin(PI*p);
 }else if(t<41.5){
  const p=shot(35,41.5);
  cam=lerp([-5.53,2.35,-2.27],[-21.7,12.7,-2.7],p);
  at=lerp([1.78,1.92,1.95],[-7,2.52,12],p);
  fov=mix(56,63,p);aperture=.38;roll=-.029*sin(p*PI);
 }else if(t<44.14){
  const p=shot(41.5,47);
  let k=smooth(42.91,48.45,t);
  cam=[1.95-4.17*p,1.75+1.18*k,-3.12-.65*p];at=[.23,1.35-.22*p,.16*p];
  fov=49+24*k;look=.3*windowAt(41.6,42.65,43.08,44.6,t);aperture=1.16-.72*k;
 }else{
  const p=shot(44.14,48.37);
  cam=lerp([12.4,8.74,25.4],[26,34.3,67],p);
  at=lerp([-12,1.54,-7],[-44,3.6,4.8],p);
  fov=mix(46,57,p);aperture=.04;roll=.022*(1-p);
 }
 cam[1]+=.014*sin(t*2.6);roll+=.003*sin(1.81*t);
 const fix=aspect<1.1?Math.max(1,(open*.33+.968)/aspect):1;
 return skyFilm({t,z:0,film:true,hello,watch,tap:t-16.92,x,travel:travel-2.16*free,phase,open,look,joy,cam,at,fov:fit(fov,fix),roll,aperture,focus,exposure,lean:.022*cos(t*3.7)},aspect)
}
