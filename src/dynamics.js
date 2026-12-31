// Each live traveller owns an isolated rigid-body world. Coordinates are local
// to the road / wave datum (X along the route, Y up, Z across). Only plain
// numeric telemetry goes into the rewind buffer, never solver objects.
import {World,Body,Box,Vec3,Plane,Spring} from 'cannon-es';
import {wavePoint} from './water.js';
import {clamp,cos,sin,mix} from './model.js';

const worlds=new WeakMap();
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
// Game-scale sprung mass, wheelbase / waterline, effective track.
const chassis={
 bike:[95,1.48,.19],chopper:[375,1.79,.32],superbike:[246,1.47,.31],vespa:[165,1.31,.29],
 roadster:[1410,2.73,1.67],rally:[1790,2.8,1.71],formula:[802,3.33,1.8],sidecar:[435,1.6,1.3],
 quad:[325,1.55,1.19],buggy:[700,2.45,1.55],muscle:[1725,2.78,1.65],pickup:[2280,3,1.82],
 van:[2190,3.1,1.79],semi:[7400,5.1,2],kart:[162,1.12,.95],vintage:[811,2.52,1.41],
 rover:[435,2.1,1.58],moonbuggy:[349,2.36,1.6],crawler:[3400,2.9,1.98],hopper:[925,1.47,1.47],drill:[1405,2.56,1.7],
 speedboat:[1290,4.5,1.46],jetski:[322,2.1,.92],carrier:[89000,25,6.8],liner:[59000,21,5],
 sail:[1872,5.7,1.62],clipper:[16500,10.5,2.94],tug:[7410,6.2,2.74],destroyer:[30300,14.7,3.24],
 ferry:[11700,9,3.2],kayak:[103,2.6,.54],hover:[2990,4.4,2.33],cargo:[42700,16.5,3.73],
 catamaran:[2910,5.4,3.25],trimaran:[1077,6.2,3.3],paddle:[14700,9.4,2.86],sub:[8500,6,1.7],
 lifeboat:[1910,5.1,1.83],trawler:[7840,7,2.81],icebreaker:[34750,13.32,3.8],
 plane:[1120,3.2,4],jet:[8400,5.12,4.9],j35:[14500,5.32,4.2],f35:[13460,4.69,3.8],
 blimp:[2200,11,4.22],balloon:[896,2.5,2.5],heli:[3800,4,2.34],glider:[355,3.21,5],
 biplane:[805,2.9,3.64],cargojet:[38600,9.23,6.42],airliner:[41200,9.91,7.21],floatplane:[1360,3.9,3.56],
 autogyro:[553,2.2,1.8],canard:[6200,4.16,3.3],solar:[920,5.5,8.7],flyingwing:[12400,3.8,7.1],
 tiltrotor:[12300,5.37,5.5],rescue:[9850,5.32,2.74],shuttle:[19400,8,4.52],rocket:[8200,5.32,1.65],starship:[183000,11.4,4.15],
 capsule:[5340,3.2,2.9],starliner:[37000,8.4,5.58],probe:[1330,2.1,3.23],interceptor:[9050,4.2,3.9],
 saucer:[4520,4.34,4.34],sailship:[1570,3.2,6.1]
};
export function physicalProfile(id){return chassis[id]}
function plane(world,axis,degrees,distance){
 const body=new Body({mass:0,shape:new Plane()});
 body.quaternion.setFromAxisAngle(new Vec3(...axis),degrees*Math.PI/180);
 body.position.y=distance;world.addBody(body);return body;
}
export class MotorWorld{
 constructor(d,mode,bound){
   const [mass,length,width]=chassis[d.id];
   const water=mode==='reef',surface=['mesa','moon','bike'].includes(mode),deck=mode==='deck';
   const gravity=mode==='moon'?1.62:mode==='orbit'?0:9.81;
   this.mode=mode;this.mass=mass;this.width=width;this.length=length;this.g=gravity;
   const world=this.world=new World({gravity:new Vec3(0,-gravity,0),allowSleep:false});
   world.solver.iterations=10;world.solver.tolerance=1e-6;
   const c=world.defaultContactMaterial;c.friction=0;c.restitution=0;c.contactEquationStiffness=8e8;c.contactEquationRelaxation=4;
   const clearance=deck?.34:surface?.175:water?.31:.48;
   this.height=clearance;
   const hull=new Box(new Vec3(length*.49,clearance,width*.49));
   const body=this.body=new Body({mass,shape:hull,linearDamping:0,angularDamping:.05});
   body.angularFactor.set(1,0,1);
   const level=water?(d.id==='sub'&&d.depth>0?-d.depth:wavePoint(d.start||0,342+(d.lane||0),d.t,d.wind).y+10):surface?0:d.alt||0;
   body.position.set(d.travel||0,clearance+level,mode==='bike'?d.z||0:d.lane||0);
   body.velocity.set((d.reverse?-1:1)*(d.speed??d.velocity??0),0,mode==='bike'?d.vz||0:d.drift||0);
   world.addBody(body);
   if(surface||deck)this.floor=plane(world,[1,0,0],-90,deck?0:-.043);
   if(surface){
     this.rails=[-1,1].map(s=>{
       const rail=new Body({mass:0,shape:new Plane()});
       if(s===1)rail.quaternion.setFromAxisAngle(new Vec3(0,1,0),Math.PI);
       rail.position.z=s*(bound+width*.49+.009);world.addBody(rail);return rail;
     });
   }
   this.points=[];
   for(const x of [-1,1])for(const z of [-1,1])this.points.push(new Vec3(length*.419*x,0,width*.42*z));
   this.tmp=new Vec3();this.force=new Vec3();this.angles=new Vec3();
   this.report={mass,ax:0,ay:0,az:0,impact:0,roll:0,pitch:0,heave:0,contacts:0,load:1,compression:[0,0,0,0]};
   this.struck=0;
   body.addEventListener('collide',ev=>{this.struck=Math.max(this.struck,Math.abs(ev.contact.getImpactVelocityAlongNormal()))});
 }
 // Four independent spring/damper supports, with preload balancing the weight.
 support(d,h){
   const b=this.body,water=this.mode==='reef',moon=this.mode==='moon',out=this.report;
   const f=water?Math.max(3.25,8.1-this.length*.22):moon?8.81:14.52;
   const damping=water?1.44:1.55;
   if(!water&&d.trigger!==undefined&&this.trigger!==d.trigger){
     this.trigger=d.trigger;
     const impulse={rally:4.81,rover:3.13,moonbuggy:2.74,hopper:4.29}[d.id];
     if(impulse&&d.trigger>=0&&d.t-d.trigger<.16&&b.position.y<this.height+.2){
       b.applyImpulse(new Vec3(0,this.mass*impulse,0));
     }
   }
   let contact=0;
   for(let i=0;i<4;i++){
     const pt=this.points[i],v=b.quaternion.vmult(pt,this.tmp);
     const x=b.position.x+v.x,z=b.position.z+v.z;
     const ground=water?wavePoint((d.start||0)+x,342+z,d.t,d.wind).y+10:
       (moon?.017:.005)*(.65*sin(x*2.35+z)+.4*sin(x*6.15-z*2)+.19*sin(11.81*x));
     const compression=ground+this.height-(b.position.y+v.y);
     const speed=b.velocity.y+b.angularVelocity.z*v.x-b.angularVelocity.x*v.z;
     const push=limit(this.g+f*f*compression-f*damping*speed,0,water?26:47);
     out.compression[i]=compression;
     if(push>0)contact++;
     this.force.set(0,push*this.mass*.25,0);b.applyForce(this.force,v);
   }
   if(!out.contacts&&contact&&b.velocity.y<-.67)this.struck=Math.max(this.struck,-b.velocity.y);
   out.contacts=contact;
 }
 // In a route frame, yaw follows the tangent while roll and pitch arise from
 // tire loads, buoyancy and stabilizer torques. Aerodynamic controls command lift.
 integrate(d,h,ax,az,ay,bound){
   const b=this.body,m=this.mass,p=this.report,air=this.mode==='alps'||this.mode==='orbit',boat=this.mode==='reef';
   const oldY=b.velocity.y,oldZ=b.velocity.z,oldX=b.velocity.x;
   if(d.id==='sub'&&(d.targetDepth>.002||d.depth>.002)){
     // Neutrally buoyant hull. Ballast pumps change trim until the requested
     // pressure depth is reached. Limit vertical thrust, retaining momentum.
     const err=this.height-d.targetDepth-b.position.y;
     const goal=limit(1.58*err,-10.5,10.5);
     const vertical=limit(3.88*(goal-oldY),-7.9,8.7);
     b.force.y+=m*(this.g+vertical);
     p.compression.fill(0);p.contacts=0;
   }else if(air)b.force.y+=m*(ay+this.g);else this.support(d,h);
   const contact=air||boat||p.contacts>0;
   b.force.x+=m*ax*(contact?1:.12);b.force.z+=m*az*(contact?1:.09);
   const rate=air?7.7:boat?3.1:10;
   const roll=air?d.bank:limit(-(az*.005+(d.turn||0)*.11),-.23,.23);
   const pitch=air?.184*d.climb:limit(ax*.009,-.086,.084);
   b.torque.x+=b.inertia.x*(rate*rate*(roll-p.roll)-rate*1.67*b.angularVelocity.x);
   b.torque.z+=b.inertia.z*(rate*rate*(pitch-p.pitch)-rate*1.67*b.angularVelocity.z);
   this.world.step(h);
   if(Math.abs(b.position.z)>=bound-.0005){
     if(b.position.z*b.velocity.z>0){this.struck=Math.max(this.struck,Math.abs(b.velocity.z)*.28);b.velocity.z=0}
     b.position.z=Math.sign(b.position.z)*bound;
   }
   if(d.id==='sub'&&(d.targetDepth||d.depth)){
     const depth=this.height-b.position.y;
     if(depth>260||depth<=.012&&!d.targetDepth&&oldY>=0){
       b.position.y=this.height-(depth>260?260:0);b.velocity.y=0;
     }
     d.depth=limit(this.height-b.position.y,0,260);
     d.vertical=b.velocity.y;
   }
   const ceiling=d.wide&&this.mode==='alps'?1647:32;
   if(air&& (b.position.y>this.height+ceiling||b.position.y<this.height-23)){
     b.position.y=limit(b.position.y,this.height-23,this.height+ceiling);b.velocity.y=0;
   }
   return this.sense(h,oldX,oldY,oldZ)
 }
 sense(h,vx,vy,vz){
   const b=this.body,p=this.report,blend=1-Math.exp(-10*h);
   b.quaternion.toEuler(this.angles,'YZX');
   p.roll=this.angles.x;p.pitch=this.angles.z;p.heave=b.position.y-this.height;
   p.ax=mix(p.ax,(b.velocity.x-vx)/h,blend);p.ay=mix(p.ay,(b.velocity.y-vy)/h,blend);
   p.az=mix(p.az,(b.velocity.z-vz)/h,blend);p.load=limit((this.g+p.ay)/9.81,-2,5);
   p.impact=Math.max(p.impact*Math.exp(-6.81*h),clamp(this.struck/3.8));this.struck=0;
   p.vx=b.velocity.x;p.vy=b.velocity.y;p.vz=b.velocity.z;
   return p;
 }
 // Deck anchor is a fixed piston in the moving carrier reference frame.
 latch(wire){
   const point=new Body({mass:0,position:new Vec3(wire,.34,0)});
   this.world.addBody(point);
   this.cable=new Spring(this.body,point,{restLength:4.86,stiffness:this.mass*.125,damping:this.mass*.33});
 }
}
export function clearMotor(d){worlds.delete(d);delete d.physics}
export function getMotor(d,mode,bound){
 let e=worlds.get(d);
 if(!e||e.mode!==mode){e=new MotorWorld(d,mode,bound);worlds.set(d,e)}
 return e;
}
export function snapshot(p){return p&&{...p,compression:p.compression.slice()}}
export function cycleStep(q,dt,acceleration,side,bound){
 if(dt<=0)return;
 const temp=getMotor(q,'bike',bound),b=temp.body;
 if(Math.abs(b.position.x-q.travel)>.1||Math.abs(q.velocity-b.velocity.x)>.05||Math.abs(b.position.z-q.z)>.03){
   b.position.set(q.travel,temp.height,q.z);b.velocity.set(q.velocity,0,q.vz)
 }
 const n=Math.ceil(dt*120),h=dt/n;
 for(let i=0;i<n;i++){
   const az=(side-b.velocity.z)*(1-Math.exp(-h*6.4))/h;
   q.physics=temp.integrate(q,h,limit(acceleration,-b.velocity.x/h,(12.25-b.velocity.x)/h),az,0,bound);
 }
 q.velocity=limit(b.velocity.x,0,12.25);q.z=b.position.z;q.vz=b.velocity.z;
}
