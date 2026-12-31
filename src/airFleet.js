import * as T from 'three';
import {shenzhou,starship as buildStarship} from './orbiterArt.js';

const {sin,cos,PI,sqrt,abs}=Math,TAU=2*PI, sides=[-1,1];
const V=p=>new T.Vector3(...p),Y=V([0,1,0]);
const lerp=(a,b,t)=>a+(b-a)*t;
const limit=x=>Math.min(1,Math.max(0,x));
const row=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
const paint=0,metal=1,rubber=2,glass=3,lamps=4,rotor=5,flame=6,plume=7,cone=8;
const ink=0x11202c, carbon=0x14191e, seam=0x374451, rim=0xc2d0d1, steel=0x738491,
  ivory=0xfff6d9, white=0xf5f6ef, brass=0xe8b356, amber=0xff9b17, scarlet=0xef3025, blue=0x198bb6;

// One indexed geometry per finish on each mechanical joint. Colours, markings
// and flush metal panels share the same draw even on the movable surfaces.
function workshop(){
 const group=new T.Group(),joints=[],updates=[];
 const coat=(roughness,metalness,extra={})=>new T.MeshStandardMaterial({
   vertexColors:true,roughness,metalness,side:T.DoubleSide,...extra
 });
 const glow=(color,opacity,blending=T.AdditiveBlending)=>new T.MeshBasicMaterial({
   vertexColors:true,color,transparent:true,opacity,blending,depthWrite:false,side:T.DoubleSide,toneMapped:false
 });
 const finishes=[coat(.31,.26),coat(.265,.73),coat(.69,.07),
   coat(.086,.26,{transparent:true,opacity:.38,depthWrite:false,envMapIntensity:1.4}),
   new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),
   glow(0xffffff,.095,T.NormalBlending),glow(0xfffbf0,.94),glow(0xffffff,.27),glow(0xffffce,.08)];
 for(const m of finishes)if(m.transparent)m.forceSinglePass=true;
 const colors=new Map();
 function rgb(c){
   if(!colors.has(c))colors.set(c,new T.Color(c));
   return colors.get(c);
 }
 function joint(name,origin=[0,0,0],parent=group){
   const node=new T.Group(),buckets=new Map();
   node.position.set(...origin);node.name=name;parent.add(node);
   joints.push({node,buckets});
   function add(g,c,f=paint,alpha){
     if(!buckets.has(f))buckets.set(f,{v:[],n:[],k:[],i:[]});
     const {v,n,k,i}=buckets.get(f),start=v.length/3;
     const a=g.attributes.position,b=g.attributes.normal;
     const fixed=typeof c!=='function'&&rgb(c);
     for(let j=0;j<a.count;j++){
       const x=a.getX(j),y=a.getY(j),z=a.getZ(j);
       const col=fixed||rgb(c(x,y,z,j));
       // Soft underside occlusion and fine rolled-metal grain. Bake both in
       // linear light so the WebGPU and WebGL finishes share identical maps.
       const shade=f>rubber?1:1-.14*Math.max(0,-b.getY(j))+(f===metal?.037:.015)*sin(x*124.18+y*13.9+z*34.7);
       v.push(x,y,z);n.push(b.getX(j),b.getY(j),b.getZ(j));k.push(shade*col.r,shade*col.g,shade*col.b);
       if(f>=flame)k.push(alpha?alpha(j):1);
     }
     if(g.index)for(const j of g.index.array)i.push(start+j);
     else for(let j=0;j<a.count;j++)i.push(start+j);
     g.dispose();
   }
   function oval(p,r,c,f=paint,n=16){
     add(new T.SphereGeometry(1,n,Math.max(5,n*.625|0)).scale(...r).translate(...p),c,f);
   }
   function box(p,size,c,f=paint,roll=0){
     add(new T.BoxGeometry(...size).rotateZ(roll).translate(...p),c,f);
   }
   function rod(a,b,r,c,f=metal,r2=r,n=12){
     const d=V(b).sub(V(a)),g=new T.CylinderGeometry(r2,r,d.length(),n);
     g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,d.normalize()));
     add(g.translate(...V(a).lerp(V(b),.5).toArray()),c,f);
   }
   function tube(pts,r,c,f=metal,n=18){
     add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)),n,r,6,false),c,f);
   }
   function ring(p,r,w,c,f=metal,axis='x',count=32){
     const g=new T.TorusGeometry(r,w,8,count);
     if(axis==='x')g.rotateY(PI/2);
     if(axis==='y')g.rotateX(PI/2);
     add(g.translate(...p),c,f);
   }
   function grid(w,h,point,c,f=paint,reverse=false,alpha){
     const v=[],idx=[];
     for(let j=0;j<=w;j++)for(let k=0;k<=h;k++){
       v.push(...point(j/w,k/h));
       if(j&&k){
         const q=j*(h+1)+k,l=q-h-1;
         if(reverse)idx.push(l-1,q-1,l,l,q-1,q);else idx.push(l-1,l,q-1,l,q,q-1);
       }
     }
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
     g.setIndex(idx);g.computeVertexNormals();add(g,c,f,alpha?(j=>alpha(Math.floor(j/(h+1))/w,(j%(h+1))/h)):null);
   }
   // [station, centreline height, vertical radius, beam radius]
   function hull(rows,c,z=0,f=paint,n=44){
     const at=(x,a,e=0)=>{
       const [y,h,d]=between(rows,x,true);
       return [x,y+(h+e)*cos(a),z+(d+e)*sin(a)];
     };
     const a=rows[0][0],b=rows.at(-1)[0];
     grid(Math.max(24,rows.length*6),n,(u,v)=>at(lerp(a,b,u),TAU*v),c,f);
     at.band=(x1,x2,col,s=0,t=TAU,e=.008,finish=paint)=>{
       const edges=Math.max(5,Math.ceil((t-s)*n/TAU));
       grid(Math.max(1,Math.ceil((x2-x1)*7)),edges,(u,v)=>at(lerp(x1,x2,u),lerp(s,t,v),e),col,finish);
     };
     at.stripe=(x1,x2,theta,width,col,e=.011,finish=paint)=>{
       grid(Math.max(5,Math.ceil((x2-x1)*12)),5,(u,v)=>at(lerp(x1,x2,u),theta(u)+(v-.5)*width,e),col,finish);
     };
     return at;
   }
   // A cambered airfoil bent along span stations [span, trailing, leading,
   // elevation, half-thickness]. Return a surface sampler for flush markings.
   function wing(rows,s,c,vertical=false,f=paint){
     const a=rows[0][0],b=rows.at(-1)[0];
     function sample(d,u,lift=0,side=1){
       const [trail,lead,h,r]=between(rows,d);
       const y=h+side*(2*sqrt(Math.max(0,u*(1-u)))*r*(.71+.56*u)+lift)+r*.122*sin(PI*u);
       return vertical?[lerp(trail,lead,u),d,y]:[lerp(trail,lead,u),y,s*d];
     }
     const sections=rows.length;
     grid((sections-1)*5,36,(u,v)=>{
       const j=Math.min(sections-2,Math.floor(u*(sections-1)));
       return sample(lerp(rows[j][0],rows[j+1][0],u*(sections-1)-j),.5+.5*cos(v*TAU),0,v<=.5?1:-1);
     },c,f,vertical||s<0);
     sample.band=(d1,d2,k,u1=0,u2=1)=>{
       for(const face of sides)grid(5,14,(i,j)=>sample(lerp(d1,d2,i),lerp(u1,u2,.5-.5*cos(PI*j)),.006,face),k,paint,(vertical||s<0)!==(face>0));
     };
     sample.seam=(d1,d2,u=.204)=>tube(row(9,j=>sample(lerp(d1,d2,j),u,.003)),.008,seam,paint,14);
     return sample;
   }
   // Press a continuous tub into the fuselage where the seat enters
   // the hull. Skin markings in the same batch follow the cut.
   function well(x,y,k,length,width){
     for(const {v} of buckets.values())for(let i=0;i<v.length;i+=3){
       const h=v[i+1]-y
       if(h<=0||h>1.18*k)continue
       const dx=(v[i]-x)/length,dz=v[i+2]/width,r=dx*dx+dz*dz
       if(r<1){
         const t=limit((1-r)*1.9)
         v[i+1]-=h*t*t*(3-2*t)
       }
     }
   }
   return {node,add,oval,box,rod,tube,ring,grid,hull,wing,well};
 }
 function finish(seat,size,center=[0,0,0]){
   const gearInfo=runway({group,joint,updates});
   for(const {node,buckets} of joints)for(const [f,{v,n,k,i}] of buckets){
     const g=new T.BufferGeometry();
     for(const [key,arr] of [['position',v],['normal',n],['color',k]])g.setAttribute(key,new T.Float32BufferAttribute(arr,f>=flame&&key==='color'?4:3));
     g.setIndex(i);g.computeBoundingSphere();
     const mesh=new T.Mesh(g,finishes[f]);mesh.name=node.name;
     mesh.castShadow=f<=rubber;mesh.receiveShadow=f<=glass;
     if(f>=flame)mesh.renderOrder=4;
     node.add(mesh);
   }
   joints.length=0;
   let phase=0,lastTime;
   const update=({t=0,dt=0,speed=0,travel=0,steer=0,boost=0,action=0,pulse=1,night=0,wet=0,climb=0,brake=0,throttle=limit(abs(speed)/32),rpm=throttle,gear=1,grounded=false,gearDown=0,flaps=0,flightMode=0,rudder=0,speedBrake=0,gearManual=false,launch=null,orbital=null,returnFlight=null,deck=null,vtol=0,airLanding=null}={})=>{
     const power=limit(.49*boost+.6*action+.34*rpm+.16*throttle-.15*brake);
     const delta=t===lastTime?0:dt||t-(lastTime??t);
     phase=(phase+Math.min(.08,Math.max(0,delta))*(22+power*49+20*rpm+1.16*gear)*(airLanding?.windDown??1))%TAU;lastTime=t;
     finishes[paint].roughness=.285-.137*wet;
     finishes[paint].envMapIntensity=1.04+.48*wet;
     finishes[metal].envMapIntensity=1.15+.44*wet;
     finishes[glass].envMapIntensity=1.53+.47*wet;
     finishes[glass].roughness=.074+.092*wet;
     finishes[metal].roughness=.265-.083*wet;
     finishes[glass].opacity=.32+.085*wet-.068*night;
     const beaconFlash=(.5+.5*cos(t*5.03))**40;
     finishes[lamps].color.setScalar(1.09+.56*night+.29*action+.53*beaconFlash);
     finishes[flame].opacity=.74+.17*power+.08*sin(t*51);
     finishes[plume].opacity=.26+.253*power+.047*sin(46*t);
     // The control signal is immediate but a hydraulic actuator takes time
     // to travel. Match both ends of its stroke to the course action clock.
     const u=limit(pulse/.323),button=Math.max(action*u*u*(3-2*u),airLanding?.hydraulics||0);
     const lift=Number.isFinite(vtol)?vtol:vtol===true?1:0;
     const stroke=group.name==='f35'||group.name==='tiltrotor'?Math.max(button,limit(deck?.fan??lift)):
       group.name==='flyingwing'||group.name==='glider'?Math.max(button,flightMode):button;
     const state={t,dt,speed,travel,steer:Math.max(-1,Math.min(1,steer+rudder*.45)),flaps,speedBrake,gearManual,rudder,boost,action,stroke,night,wet,climb,power,phase,pulse,throttle,brake,rpm,gear,grounded,launch,orbital,returnFlight,deck,gearDown:grounded?1:limit(gearDown)};
     for(const fn of updates)fn(state);
     if(airLanding)finishes[rotor].opacity*=airLanding.windDown;
   };
   update();return {group,seat,size,center,update,...gearInfo};
 }
 return {joint,updates,finishes,finish,group};
}
function between(rows,x,round=false){
 let i=0;
 while(i<rows.length-2&&x>rows[i+1][0])i++;
 const a=rows[i],b=rows[i+1],span=b[0]-a[0],u=limit((x-a[0])/span);
 const m=rows[Math.max(0,i-1)],p=rows[Math.min(rows.length-1,i+2)];
 return a.slice(1).map((v,j)=>{
   const w=b[j+1];
   if(!round)return lerp(v,w,u);
   const v0=(w-m[j+1])*span/(b[0]-m[0]),v1=(p[j+1]-v)*span/(p[0]-a[0]);
   return lerp(v,w,u*u*(3-2*u))+u*(1-u)*((1-u)*v0-u*v1);
 });
}

// The original anchor is the top of the fuselage at the cockpit rim.
// Recess the hip below it and size the canopy from the seated head envelope.
// Cockpit, avatar, face view and flight instruments all use the same anchor.
function cockpit(m,seat,accent,classic=false){
 const [cx,cy,,unit]=seat,id=m.node.parent.name;
 const transport=['airliner','cargojet','shuttle','starliner'].includes(id);
 const rescue=['tiltrotor','heli','rescue','blimp'].includes(id);
 const supersonic=['j35','f35','jet','interceptor','canard','flyingwing'].includes(id);
 const cabin=transport||rescue;
 const size=transport?.439:rescue?.604:supersonic?.583:id==='saucer'?.56:classic?.643:.595;
 const x=cx,y=cy-unit*(transport?.33:cabin?.32:.247),k=unit*size;
 seat[1]=y;seat[3]=k;
 const frame=classic?brass:cabin?rim:seam;
 const lift=(transport?.48:rescue?.79:supersonic?.888:classic?1:.923)*unit;
 const width=unit*(transport?.92:rescue?.824:classic?.636:.667);
 const length=unit*(transport?1.451:rescue?1.328:supersonic?1.484:1.282);
 const offset=unit*(transport?.28:rescue?.17:.111);
 m.well(x+offset,y-.104*k,unit,length*.966,width*.98);
 const power=cabin?.62:.971;
 const shape=n=>Math.sign(n)*abs(n)**power;
 const hood=(u,v)=>{
   const a=TAU*u,b=PI*.5*v,r=shape(cos(b));
   return [x+offset*(1-.66*v)+length*r*shape(cos(a)),
     cy+lift*shape(sin(b))-.068*unit*cos(a)*r,
     width*r*shape(sin(a))];
 };
 const floor=(u,h)=>{
   const [a,b,c]=hood(u,0),t=1-.24*h;
   return [x+(a-x)*t,b-unit*h*(cabin?.715:.495),c*t];
 };
 // Upper fairing, sill gasket, bucket, harness guides, glareshield and yoke.
 m.grid(48,4,floor,cabin?accent:seam,paint,true);
 m.grid(48,4,(u,h)=>{const [a,b,c]=floor(u,h);return [x+.94*(a-x),b,.94*c]},carbon,rubber);
 m.tube(row(50,u=>hood(u,0)),unit*.043,carbon,rubber,52);
 m.tube(row(50,u=>floor(u,.102)),unit*.018,frame,metal,52);
 m.oval([x+.12*unit,y-.11*unit,0],[length*.864,unit*.18,width*.923],ink,rubber,24);
 m.box([x-.07*k,y-.066*k,0],[.98*k,.203*k,1.11*k],carbon,rubber);
 m.box([x-.672*k,y+.511*k,0],[.288*k,1.23*k,1.01*k],carbon,rubber,.16);
 m.box([x-.715*k,y+1.085*k,0],[.309*k,.41*k,.628*k],seam,rubber);
 for(const s of sides){
   m.rod([x-.611*k,y+.794*k,s*.295*k],[x-.621*k,y+1.03*k,s*.295*k],.034*k,accent);
   m.box([x+.198*k,y+.11*k,s*.646*k],[1.63*k,.32*k,.182*k],carbon,rubber);
   m.rod([x+.33*k,y+.127*k,s*.383*k],[x+.417*k,y+.326*k,s*.391*k],.043*k,steel);
   m.oval([x+.429*k,y+.322*k,s*.39*k],[.071*k,.079*k,.063*k],accent,rubber);
 }
 m.oval([x+1.01*k,y+.284*k,0],[.37*k,.42*k,.803*k],carbon,rubber);
 for(const s of sides)m.box([x+.65*k,y+.183*k,s*.74*k],[1.388*k,.309*k,.28*k],ink,rubber);
 for(const j of [-2,-1,0,1,2]){
   const z=j*.196*k;
   m.rod([x+.574*k,y+.475*k,z],[x+.874*k,y+.475*k,z],.088*k,frame);
   m.rod([x+.568*k,y+.475*k,z],[x+.586*k,y+.475*k,z],.067*k,j===0?0x56d8fa:ink,j===0?lamps:rubber);
 }
 if(id==='saucer')return;
 // A closed bubble for trainers and jets, an opaque crown and mullioned
 // front and rear glazing for side-by-side flight decks.
 const cap=cabin?.565:1;
 m.grid(48,14,(u,v)=>hood(u,v*cap),cabin?0x5587a0:0x80b8d7,glass);
 if(cabin){
   m.grid(48,8,(u,v)=>hood(u,lerp(cap,1,v)),transport?rim:accent);
   m.tube(row(48,u=>hood(u,cap)),.023*unit,frame,metal,52);
   for(const a of [.071,.194,.346,.46])for(const s of sides)
     m.tube(row(10,v=>hood(s*a,cap*v)),.026*unit,frame,metal,10);
 }else{
   const arch=(a,b)=>row(28,u=>hood(u<.5?a:b,1-abs(2*u-1)));
   m.tube(arch(.352,-.352),unit*.034,frame,metal,30);
   if(!supersonic)m.tube(arch(.147,-.147),unit*.019,frame,metal,30);
   else m.tube(arch(0,.5),unit*.012,ink,metal,36);
 }
}
function beacon(m,p,s,r=.062){
 m.oval(p,[1.53*r,r,r],s>0?0x44ff9f:0xff2533,lamps,12);
}
// Spanwise painted rondel with the twin sweep of a bird's wings.
function badge(m,w,d,k,r,s){
 const at=(a,b,h)=>w(d+b*r,k+a*.168,h);
 for(const [n,c] of [[1,ink],[.86,ivory],[.68,scarlet]]){
   m.grid(2,30,(u,v)=>at(cos(TAU*v)*u*n,sin(TAU*v)*u*n,.021-.009*n),c,paint,s<0);
 }
 for(const f of sides)m.grid(1,2,(u,v)=>at(.4*u-.24*v,f*v*.77,.023),ivory,paint);
}
function stripe(m,hull,a,b,s,angle,width,c,r=.015){
 hull.stripe(a,b,u=>s*angle(u),width,c,r);
}
// Geometric tail codes are actual raised paint. No fonts, images or logos.
function code(m,text,at,size,col){
 const lines=[[0,1,1,1],[1,1,1,.5],[1,.5,1,0],[1,0,0,0],[0,0,0,.5],[0,.5,0,1],[0,.5,1,.5]];
 const mask=[63,6,91,79,102,109,125,7,127,111];
 for(let i=0;i<text.length;i++)lines.forEach(([x,y,u,v],bit)=>{
   if(!(mask[Number(text[i])]&(1<<bit)))return;
   const p=(a,b)=>at((a*.57+i*.916-.75)*size,(b-.5)*size);
   m.rod(p(x,y),p(u,v),size*.053,col,paint,size*.053,6);
 });
}
function skinSeams(m,hull,xs,n=14){
 for(const x of xs){
   m.tube(row(28,u=>hull(x,u*TAU,.005)),.006,steel,metal,32);
   for(let j=0;j<n;j++){
     const p=hull(x+.033,(j+.5)*TAU/n,.008);
     m.oval(p,[.011,.011,.011],rim,metal,7);
   }
 }
}
function exhaust(m,x,y,z,r){
 const p=(u,v=0)=>[x+u*r,y+v*r,z];
 m.rod(p(.11),p(.92),.97*r,steel,metal,1.18*r,32);
 m.rod(p(.08),p(.26),.87*r,carbon,rubber,.91*r,32);
 m.ring(p(.04),.909*r,.069*r,rim,metal);
 for(let j=0;j<16;j++){
   const a=TAU*j/16;
   m.grid(4,3,(u,v)=>{
     const b=a+TAU/16*v*.91,rad=r*(.96+.207*u);
     return [x+r*(.69*u+.046*(v-.5)),y+cos(b)*rad,z+sin(b)*rad];
   },j%2===0?0x84929c:0x5a626b,metal);
 }
 m.ring(p(.64),1.102*r,.055*r,steel);
}
function thrust(w,x,y,z,r,color,length,mode=0,parent=w.group){
 const g=w.joint('Thrust',[x,y,z],parent);
 for(const [f,d,span,c] of [[flame,.613,.43,0xffefc4],[plume,.906,1,color]]){
   const single=w.group.name==='f35'&&f===plume;
   g.grid(22,18,(u,v)=>{
     const a=v*TAU,tip=1-u;
     const width=r*d*Math.pow(tip,.573)*(1+.151*sin(29*u)+.053*sin(43*u+3*a));
     return [-length*span*(u+.03*sin(3*a)*u),width*cos(a),width*sin(a)];
   },c,single?flame:f,true,(u,v)=>(single?.494:1)*Math.pow(1.-u,f===flame?2.38:1.36)*(.369+.091*cos(29*u)+.06*cos(3*v*TAU+8*u)));
 }
 g.oval([.026,0,0],[.052,r*.721,r*.721],color,flame,18);
 w.updates.push(({t,boost,action,power,climb,launch,orbital,returnFlight,grounded,throttle})=>{
   if(mode===3||returnFlight||orbital){
     const vertical=mode===3;
     const flow=vertical?returnFlight?.landingBurn:orbital?.thrust??
       (returnFlight?.entered?0:returnFlight?.retro||returnFlight?.thrust);
     g.node.visible=!!flow&&flow>.004&&!grounded;
     if(!g.node.visible)return;
     const shorten=vertical?Math.max(.03,((returnFlight.height??length)+(returnFlight.clearance??-x)+parent.position.y+x-.014)/length):1;
     const flicker=.98+.077*sin(51*t+13*parent.position.z)+.043*cos(79*t);
     const intensity=w.group.name==='starship'?Math.sqrt(flow):flow;
     g.node.scale.set(Math.min(shorten,flicker*intensity),.76+.24*intensity,.76+.24*intensity);
     return;
   }
   g.node.visible=!launch&&(!grounded||throttle>.13);
   const intensity=mode===2?.43+.57*Math.max(action,boost,.29*climb):mode===1?.13+.76*action+.55*boost:.185+.79*power;
   const a=.97+.057*cos(t*51+z*3.1)+.019*sin(t*103);
   g.node.scale.set(Math.max(.02,a*intensity),.97+.041*a,.97+.03*a);
 });
}
function propeller(w,p,r,count,axis='x',tail=false,parent=w.group,direction=1){
 const base=w.joint('Bearing',p,parent);
 if(axis==='y')base.node.rotation.z=PI/2;
 if(axis==='z')base.node.rotation.y=-PI/2;
 const hub=w.joint('Spinning rotor',[0,0,0],base.node);
 const width=tail?.095:axis==='x'?.156:.191;
 for(let j=0;j<count;j++){
   const a=TAU*j/count,at=(u,v)=>{
     const az=cos(v*TAU),height=r*(.072+.928*u);
     const twist=axis==='x'?.16+.56*(1-u):.12;
     const chord=width*(axis==='x'?(.44+.57*sin(PI*u))*(1-.99*u**14):1-.51*u**15);
     const d=chord*az-.37*width*u**5;
     return [chord*.127*sin(v*TAU)+d*sin(twist)+.027*height*u,height*cos(a)-d*sin(a),height*sin(a)+d*cos(a)];
   };
   hub.grid(54,12,at,(x,y,z,i)=>{
     const u=Math.floor(i/13)/54;
     return u>.922?amber:u>.86?ivory:u<.144?rim:axis==='x'?0x562c1b:0x172735;
   },paint);
   const a0=a-TAU/(count*2.56);
   hub.grid(18,5,(u,v)=>[0,r*(.24+v*.752)*cos(a0+u*(a-a0)),r*(.24+v*.752)*sin(a0+u*(a-a0))],0x96adbd,rotor);
 }
 hub.ring([0,0,0],r*.961,tail?.011:.023,ivory,rotor,'x',92);
 w.updates.push(({phase,t,dt,action,steer,climb,boost,rpm,stroke,brake})=>{
   hub.node.rotation.x=direction*(tail?-3:1)*phase;
   if(axis==='y'){
     base.node.rotation.x=.078*steer;
     base.node.rotation.z=PI/2-.038-.066*boost+.038*climb+.052*brake+(w.group.name==='autogyro'?.17*stroke:0);
   }
   w.finishes[rotor].opacity=.042+.048*rpm+.043*boost+.031*action;
 });
}
function plane(w){
 const m=w.joint('Aurelia 07'),seat=[-.547,.445,0,.861],red=0xd3171d;
 const skin=m.hull([[-3.72,.066,.021,.021],[-3.58,.079,.117,.114],[-2.81,.077,.217,.213],[-1.5,.023,.366,.362],[-.46,-.019,.476,.489],[.83,-.026,.558,.551],[1.89,0,.605,.611],[2.59,.018,.618,.632],[2.76,.021,.573,.601]],red);
 skinSeams(m,skin,[-2.62,-1.23,1.21,2.26],16);
 for(const s of sides){
   const sweep=u=>1.54+.355*sin(PI*u)-.401*u;
   stripe(m,skin,-3.47,2.49,s,sweep,.372,ivory);
   stripe(m,skin,-3.47,2.49,s,u=>sweep(u)+.254,.061,brass,.017);
   stripe(m,skin,-3.47,2.49,s,u=>sweep(u)-.228,.05,ink,.018);
   for(let i=0;i<5;i++){
     const x=1.55+.14*i;
     m.oval(skin(x,s*1.718,.02),[.045,.11,.021],ink,rubber);
   }
   const wing=m.wing([[.21,-.823,1.46,-.317,.153],[.67,-.766,1.521,-.329,.169],[1.42,-.551,1.443,-.29,.142],[3.41,-.315,1.145,-.115,.091],[4.16,-.16,.972,-.022,.063],[4.53,.011,.716,.029,.041],[4.65,.275,.521,.05,.019],[4.68,.379,.394,.058,.002]],s,red);
   wing.band(1,1.205,brass);wing.band(1.31,1.42,ivory);
   wing.band(3.823,4.17,ivory);wing.band(4.21,4.28,brass);
   wing.seam(1.44,4.15,.19);
   for(const d of [1.81,2.21,2.62,3.12,3.55]){
     m.tube(row(9,u=>wing(d,u,.002)),.005,0x8e1919,paint,13);
   }
   badge(m,wing,3.09,.58,.352,s);
   beacon(m,wing(4.573,.603,.019),s,.049);
   const tab=w.joint('Aileron',[-.502,-.251,s*1.822]);
   tab.wing([[0,-.216,.048,.0,.024],[1.01,-.092,.176,.092,.027],[2.16,.154,.351,.207,.021]],s,red);
   w.updates.push(({steer,stroke,brake,climb,flaps})=>tab.node.rotation.z=.36*flaps+.41*brake+.16*climb-s*(.229*steer+.304*stroke));
   const tail=m.wing([[.01,-3.586,-2.46,.08,.058],[.69,-3.62,-2.612,.094,.054],[1.27,-3.47,-2.85,.15,.034],[1.471,-3.236,-3.16,.185,.004]],s,red);
   tail.band(.936,1.036,ivory);tail.seam(.08,1.28,.244);
   // Faired sprung legs, rubber tyres, hub rings and the streamlined spats.
   m.rod([1.11,-.324,.576*s],[1.48,-1.108,1.094*s],.085,rim,metal,.06);
   m.rod([.48,-.317,.671*s],[1.48,-1.154,1.094*s],.041,steel);
   m.oval([1.476,-1.088,1.113*s],[.501,.186,.181],red,paint,24);
   m.oval([1.47,-1.106,1.113*s],[.47,.051,.185],ivory);

   m.rod([1.47,-1.209,s*1.045],[1.47,-1.209,s*1.193],.135,rim);
   m.oval([1.47,-1.209,s*1.192],[.069,.069,.029],brass,metal);
 }
 const fin=m.wing([[.064,-3.665,-2.373,0,.096],[.521,-3.667,-2.687,0,.067],[1.061,-3.626,-3.041,0,.043],[1.24,-3.535,-3.176,0,.03],[1.296,-3.411,-3.302,0,.005]],1,ivory,true);
 fin.band(.945,1.3,red);fin.band(.826,.9,brass);
 for(const side of sides)code(m,'07',(a,b)=>[-3.151+a*side,.61+b,.079*side],.321,ink);

 m.rod([-3.01,-.001,0],[-3.18,-.32,0],.041,steel);
 cockpit(m,seat,red,true);
 const cow=m.hull([[2.416,.0,.629,.635],[2.53,0,.66,.66],[2.926,0,.674,.674],[3.056,0,.624,.624],[3.085,0,.551,.551]],red);
 cow.band(2.522,2.613,ivory);cow.band(2.655,2.711,brass);
 m.rod([2.82,0,0],[3.036,0,0],.621,carbon,rubber,.588,48);
 m.ring([3.067,0,0],.59,.043,rim);
 for(let j=0;j<9;j++){
   const a=j*TAU/9,p=(x,r)=>[x,cos(a)*r,sin(a)*r];
   m.rod(p(3.065,.215),p(3.054,.476),.071,steel,metal,.096);
   for(let i=0;i<4;i++)m.rod(p(3.062,.295+i*.048),p(3.062,.314+i*.048),.101,rim);
   m.rod(p(3.144,.151),p(3.151,.43),.014,brass);
 }
 m.rod([3.023,0,0],[3.341,0,0],.164,steel);
 m.oval([3.365,0,0],[.346,.214,.214],brass,metal,26);
 propeller(w,[3.272,0,0],1.31,2);
 return w.finish(seat,[7.45,2.81,9.37],[0,-.08,0]);
}
function jet(w){
 const m=w.joint('Storm Petrel'),seat=[1.98,.498,0,.765],navy=0x374e67,top=0x8396ab;
 const skin=m.hull([[-5.41,.177,.171,.48],[-4.72,.08,.442,.936],[-3.04,.012,.587,1.304],[-1,0,.646,1.034],[.52,.061,.61,.707],[1.81,.044,.47,.56],[2.9,.052,.401,.473],[3.91,.021,.322,.364],[4.66,-.005,.208,.226],[5.71,-.09,.002,.003]],navy);
 skin.band(3.922,5.68,ink);skin.band(3.891,3.925,amber);skin.band(3.821,3.858,white);
 skinSeams(m,skin,[-3.84,-1.03,.693,3.62],12);
 cockpit(m,seat,amber);
 m.rod([5.31,-.064,0],[5.975,-.112,0],.049,steel,metal,.011);
 for(const s of sides){
   stripe(m,skin,-3.44,3.811,s,t=>1.427+.294*cos(5.5*t),.17,amber);
   stripe(m,skin,-3.44,3.811,s,t=>1.59+.294*cos(5.5*t),.074,white);
   const duct=m.hull([[-4.621,-.154,.45,.489],[-3.567,-.126,.542,.556],[-1.116,-.135,.62,.646],[.409,-.174,.471,.514],[1.116,-.213,.363,.377]],navy,s*.674);
   duct.band(-4.47,-4.12,seam);duct.band(-3.572,-3.474,steel);
   m.rod([1.042,-.21,.715*s],[1.147,-.202,.715*s],.399,ink,rubber,.344,20);
   m.ring([1.147,-.202,.715*s],.352,.026,rim);
   for(let j=-3;j<=3;j++)m.box([1.156,-.214+.072*j,.714*s],[.02,.016,.515-.024*abs(j)],seam,metal);
   m.wing([[.314,-4.66,2.39,.048,.107],[.936,-4.4,1.62,-.017,.114],[1.417,-3.33,.433,-.026,.089],[2.278,-1.66,-.647,-.036,.065]],s,navy);
   const outer=w.joint('Variable sweep',[-.835,-.045,s*1.214]);
   const wing=outer.wing([[0,-2.282,1.29,0,.081],[1.322,-2.206,-.316,-.016,.071],[3.25,-2.201,-1.707,.071,.033],[3.45,-2.205,-1.94,.096,.011]],s,top);
   wing.band(.226,3.43,navy,.711,1);
   wing.band(.251,3.4,amber,.607,.699);
   wing.band(2.864,3.069,white);wing.band(3.07,3.46,amber);wing.seam(.38,3.41);
   outer.rod([-2.44,.082,3.37*s],[-1.644,.082,3.37*s],.051,steel);
   beacon(outer,[-1.699,.085,s*3.382],s,.056);
   w.updates.push(({stroke,boost,steer,brake,rpm})=>outer.node.rotation.y=-s*(.036+.368*stroke+.067*boost+.033*s*steer+.05*rpm-.054*brake));
   const stabilizer=w.joint('Tailplane',[-4.18,-.157,1.081*s]);
   const tail=stabilizer.wing([[0,-1.21,1.566,0,.091],[1.394,-1.37,.007,-.13,.049],[1.848,-1.325,-.588,-.17,.024]],s,navy);
   tail.band(1.647,1.816,amber);
   w.updates.push(({climb,steer})=>stabilizer.node.rotation.z=.249*(climb+s*steer*.72));
   const fin=m.wing([[.084,-5.028,-2.122,s*.869,.141],[.659,-4.948,-2.866,1.085*s,.082],[1.915,-5.214,-4.232,1.512*s,.038],[2.002,-5.201,-4.326,1.541*s,.009]],1,navy,true);
   fin.band(1.716,1.955,amber);fin.band(1.621,1.69,white);
   code(m,'12',(x,y)=>[-4.13+s*x,1.23+y,s*(1.358+.346*y)],.42,ivory);
   exhaust(m,-5.332,-.155,s*.637,.558);
   thrust(w,-5.394,-.155,s*.637,.557,0x198bff,3.57);
 }
 return w.finish(seat,[11.54,2.83,9.19],[.21,.59,0]);
}
function heli(w){
 const m=w.joint('Guardia 31'),seat=[1.112,.308,0,.771],rescue=0xf74615;
 const shell=m.hull([[-2.237,.053,.246,.281],[-1.794,-.079,.65,.697],[-1.08,-.103,.963,.876],[.22,-.148,.959,.921],[.96,-.191,.607,.809],[1.672,-.233,.52,.714],[2.382,-.338,.388,.651],[2.774,-.389,.247,.426],[2.929,-.427,.025,.062]],rescue);
 const boom=m.hull([[-5.379,.575,.089,.079],[-5.141,.533,.174,.152],[-3.921,.409,.208,.218],[-2.27,.093,.274,.331],[-1.112,.02,.423,.476]],amber);
 for(let i=0;i<3;i++)boom.band(-4.847+.331*i,-4.696+.331*i,ink);
 skinSeams(m,shell,[-1.352,-.574,.76],14);
 const tail=m.wing([[.33,-5.169,-4.21,0,.118],[1.046,-5.302,-4.584,0,.085],[1.644,-5.473,-5.032,0,.028]],1,rescue,true);
 tail.band(1.379,1.57,white);
 cockpit(m,seat,amber);
 // Turboshaft cowls, glazed sliding doors, skid tubes and boarding steps.
 for(const s of sides){
   const pod=m.hull([[-1.686,.789,.178,.179],[-1.241,.878,.289,.261],[-.311,.894,.298,.254],[.229,.794,.217,.229]],ink,.373*s);
   pod.band(-.481,-.236,amber);
   exhaust(m,-1.882,.793,.366*s,.22);
   stripe(m,shell,-1.76,2.737,s,u=>1.873+.157*sin(5.25*u),.377,white);
   stripe(m,shell,-1.76,2.737,s,u=>2.197+.159*sin(5.25*u),.145,ink);
   for(const [l,r] of [[-1.374,-.714],[-.64,.164],[.278,.839],[.97,1.726],[1.808,2.36]]){
     const theta=1.5;
     const pane=(u,v)=>shell(lerp(l,r,u)+v*.115,s*(theta-.846*v+.123*(1-u)),.022);
     m.grid(9,10,pane,(x,y,z)=>y>.29?0x598493:0x163f51,paint);
     for(const edge of [0,1]){
       m.tube(row(8,j=>pane(edge,j)),.024,ink,paint,10);
       m.tube(row(8,j=>pane(j,edge)),.024,ink,paint,10);
     }
   }
   m.rod([-.574,-.22,.935*s],[-.365,-.22,.935*s],.023,rim);
   m.wing([[.046,-4.59,-3.802,.442,.054],[1.071,-4.611,-4.14,.49,.033]],s,white);
   m.tube([[-1.64,-1.29,s*.93],[-1.26,-1.396,s*.93],[1.763,-1.396,s*.93],[2.204,-1.267,s*.93],[2.32,-1.116,s*.93]],.065,seam,metal);
   for(const x of [-.884,1.181]){
     m.tube([[x,-.61,.542*s],[x,-.699,.757*s],[x,-1.373,.939*s]],.061,rim);
   }
   m.rod([-.893,-1.093,s*.892],[1.208,-1.093,s*.892],.041,carbon);
   beacon(m,[-4.301,.5,s*1.053],s);
 }
 m.rod([-.207,.67,0],[-.207,1.996,0],.108,steel);
 for(let i=0;i<4;i++)m.rod([-.207,1.31+.166*i,0],[-.207,1.419+.166*i,0],.226-.022*i,i%2?seam:rim);
 m.oval([-.207,2.021,0],[.31,.141,.31],rescue);
 propeller(w,[-.207,1.961,0],4.921,4,'y');
 m.rod([-5.089,.706,-.277],[-5.089,.706,.277],.124,steel);
 propeller(w,[-5.089,.706,-.294],.875,3,'z',true);
 const spot=w.joint('Rescue searchlight',[1.72,-.857,0]);
 spot.oval([0,0,0],[.264,.247,.25],ink);
 spot.rod([.137,0,0],[.249,0,0],.21,rim);
 spot.rod([.24,0,0],[.26,0,0],.18,white,lamps);
 const beam=w.joint('Search beam',[.234,0,0],spot.node);
 for(const r of [.55,.96])beam.grid(12,20,(u,v)=>{
   const radius=lerp(.151,r,u);
   return [6.71*u,radius*cos(TAU*v),radius*sin(TAU*v)];
 },ivory,cone,false,u=>(1-u)**2);
 w.updates.push(({t,night,action,stroke,steer})=>{
   spot.node.rotation.set(0,.39*steer+stroke*.622*sin(t*4.24),-.36-stroke*.49-.12*night,'YXZ');
   beam.node.visible=stroke+night>.033;
   w.finishes[cone].opacity=.129*stroke+.052*night;
 });
 return w.finish(seat,[10.67,4.2,9.86],[-.62,.59,0]);
}
function shuttle(w){
 const m=w.joint('Alba orbiter'),seat=[2.498,.793,0,.846];
 const hull=m.hull([[-5.651,0,.676,.749],[-5.065,0,.948,1.087],[-4.21,.018,.997,1.129],[-2.96,-.158,.792,1.093],[.75,-.138,.797,1.093],[1.83,.02,.929,1.064],[2.57,-.038,.795,1.026],[3.918,-.141,.601,.899],[4.936,-.237,.486,.729],[5.62,-.321,.357,.439],[5.962,-.318,.082,.151],[6.013,-.31,.01,.009]],white);
 hull.band(-5.55,5.972,carbon,2.213,4.07,.018);
 hull.band(5.39,5.98,carbon,0,TAU,.021);
 skinSeams(m,hull,[-4.25,-3.532,.855,1.689,4.761],19);
 cockpit(m,seat,blue);
 const tail=m.wing([[.49,-5.716,-2.384,0,.166],[1.24,-5.612,-3.623,0,.114],[2.74,-5.921,-4.971,0,.051],[2.858,-5.91,-5.116,0,.03]],1,white,true);
 tail.band(.61,2.81,ink,.823,1);tail.band(2.374,2.647,blue);
 for(const s of sides){
   code(m,'21',(a,b)=>[-4.987+a*s,1.91+b,(.133-.037*b)*s],.49,ink);
   hull.band(2.82,4.209,ink,s>0?.53:TAU-1.537,s>0?1.537:TAU-.53,.023);
   for(const x of [2.927,3.699,4.11])m.tube(row(8,u=>hull(x,s*(.527+1.026*u),.033)),.031,rim,metal,11);
   stripe(m,hull,-5,2.83,s,u=>1.676-.071*u,.11,blue);
   const wing=m.wing([[.66,-5.361,3.41,-.403,.227],[1.407,-5.323,1.106,-.466,.167],[2.14,-5.239,-.924,-.491,.144],[4.6,-5.169,-3.742,-.364,.064],[4.893,-5.17,-4.121,-.31,.036]],s,white);
   wing.band(1.041,4.9,carbon,.883,1);wing.band(4.476,4.784,blue);wing.band(1.935,4.877,ink,0,.124);
   wing.seam(1.45,4.75,.216);badge(m,wing,3.241,.47,.502,s);
   beacon(m,wing(4.86,.47,.03),s);
   m.hull([[-5.627,.689,.273,.331],[-4.964,.776,.427,.388],[-4.056,.633,.296,.339],[-3.224,.465,.105,.153]],white,.85*s);
   exhaust(m,-5.825,.706,s*.841,.292);thrust(w,-5.864,.706,s*.841,.293,0x38adff,1.83);
   const bay=w.joint('Photovoltaic radiator',[-1.204,.619,.937*s]);
   // The two bay leaves roll outward about their long hinges, exposing
   // foil-backed collectors assembled from individually framed cell strings.
   bay.box([0,0,-.456*s],[4.117,.099,.928],white);
   bay.box([0,-.065,-.46*s],[3.894,.052,.824],ink);
   for(let j=0;j<12;j++)for(let k=0;k<3;k++)
     bay.box([-1.758+j*.32,-.101,-(.194+k*.268)*s],[.305,.022,.246],(j+k)%3?0x334496:0x356bb5,paint);
   for(let j=-2;j<=2;j++)bay.box([j*.818,.057,-.476*s],[.038,.028,.893],rim,metal);
   w.updates.push(({stroke,launch,returnFlight,gearDown})=>bay.node.rotation.x=s*(.04+(launch||returnFlight||gearDown?0:2.772*stroke)));
 }
 m.box([-1.14,.534,0],[4.04,.123,1.881],carbon,rubber);
 for(let i=0;i<7;i++)m.rod([-2.775+.514*i,.603,-.775],[-2.775+.514*i,.603,.775],.061,brass);
 for(const [y,z] of [[.272,0],[-.476,.491],[-.476,-.491]]){
   exhaust(m,-6.129,y,z,.454);thrust(w,-6.169,y,z,.444,0x74cfff,3.18);
 }
 return w.finish(seat,[12.19,3.91,9.84],[-.06,.92,0]);
}
function rocket(w){return shenzhou(w,thrust)}
function starship(w){return buildStarship(w,thrust)}
function balloon(w){
 const m=w.joint('Festival aerostat'),seat=[-.098,-.085,0,.693];
 // Each gore is a separate curved fabric panel pulled tight at both seams.
 const shape=[[2.827,.554],[3.214,.79],[4.134,1.601],[5.34,2.817],[6.799,3.532],[7.794,3.681],[8.858,3.461],[9.944,2.798],[10.639,1.646],[10.93,.717],[11.038,.011]];
 const colors=[0xbe2439,0xef6240,0xffba46,0xffefbf,0x159f94,0x0a5566];
 const gore=(i,u,h,extra=0)=>{
   const a=(i+u)*TAU/24,y=lerp(2.827,11.038,h);
   const r=between(shape,y,true)[0]*(.973+.04*sin(PI*u)**.54)+extra;
   return [cos(a)*r,y,sin(a)*r];
 };
 for(let i=0;i<24;i++){
   const c=colors[i%6],panel=(u,h)=>gore(i,u,h);
   m.grid(9,38,panel,c,rubber);
   m.tube(row(24,h=>gore(i,0,h,.012)),.012,0x925a31,rubber,34);
   for(const [h1,h2,col] of [[.018,.078,ink],[.085,.099,ivory],[.248,.273,brass],[.628,.677,ivory],[.68,.693,brass],[.946,.986,ink]]){
     m.grid(9,5,(u,v)=>gore(i,u,lerp(h1,h2,v),.021),col,rubber);
   }
   for(const s of sides)m.grid(6,3,(u,v)=>gore(i,.5+s*u*.5,.605-.071*u+.034*v,.034),ivory,rubber);
   if([6,8,10,14,16,18].includes(i)){
     const a=i*TAU/24;
     const p=[cos(a)*.813,.307,sin(a)*.632];
     m.tube([p,[.851*cos(a),1.784,.678*sin(a)],gore(i,0,.133,.069),gore(i,0,.294,.046),gore(i,0,.488,.012)],.018,0x593c21,rubber,24);
   }
 }
 m.ring([0,2.846,0],.553,.047,brass,metal,'y',48);
 m.ring([0,10.986,0],.479,.035,brass,metal,'y');
 // A wicker basket with woven willow bands and stitched leather padding.
 for(let j=0;j<18;j++){
   const y=-.597+j*.054;
   const path=row(44,(u,k)=>{
     const a=u*TAU,rx=cos(a),rz=sin(a);
     const q=(v)=>Math.sign(v)*abs(v)**.62;
     return [q(rx)*(.757+j*.0065),y+.007*sin(22*a+j*PI),q(rz)*(.57+j*.0049)];
   });
   m.tube(path,.036,[0xcc8643,0x995726,0xbd6c29,0xe69f4a][j%4],rubber,62);
 }
 m.oval([0,-.607,0],[.811,.086,.606],0x543526,rubber);
 for(let j=0;j<16;j++){
   const a=TAU*j/16,fn=v=>Math.sign(v)*abs(v)**.62;
   m.rod([.753*fn(cos(a)),-.6,.571*fn(sin(a))],[.861*fn(cos(a)),.313,.657*fn(sin(a))],.03,0x6a3613,rubber);
 }
 for(const y of [-.531,.311])m.tube(row(48,u=>{
   const a=u*TAU,fn=v=>Math.sign(v)*abs(v)**.62;
   return [fn(cos(a))*(y>0?.889:.793),y,fn(sin(a))*(y>0?.67:.61)];
 }),.062,0x5e2919,rubber,56);
 for(const s of sides)for(const l of sides){
   // Splay the front burner supports around the pilot's sight line.
   if(s>0){
     m.tube([[.714,.311,l*.541],[.419,.576,l*.69],[.113,.883,l*.766],
       [.054,1.475,l*.766],[.18,1.842,l*.686],[.613,2.186,l*.513]],.024,brass,metal,24);
   }else m.rod([-.711,.311,l*.548],[-.613,2.186,l*.513],.034,brass);
   m.oval([s*.71,-.084,l*.626],[.144,.227,.116],0xe3b875,rubber);
 }
 m.ring([0,2.189,0],.783,.032,ink,metal,'y');
 m.rod([0,2.06,0],[0,2.398,0],.217,steel,metal,.151);
 for(let i=0;i<4;i++)m.ring([0,2.144+.06*i,0],.204,.026,brass,metal,'y');
 const fire=w.joint('Propane burner',[0,2.376,0]);
 fire.rod([0,0,0],[0,1.396,0],.182,0xff881d,plume,.011,20);
 fire.rod([0,0,0],[0,.896,0],.107,0xffdf79,flame,.022,20);
 fire.rod([0,0,0],[0,.287,0],.121,0x27a9ff,flame,.013,16);
 w.updates.push(({action,boost,t,climb,throttle,steer,grounded})=>{
   const fireOn=Math.max(action,boost,.64*climb,.39*throttle);
   fire.node.visible=!grounded||fireOn>.02;
   fire.node.rotation.x=.116*steer;
   fire.node.scale.set(.53+fireOn,.148+fireOn*(1.415+.171*sin(t*36)),.53+fireOn);
   fire.node.rotation.z=.067*sin(14*t);
 });
 return w.finish(seat,[7.49,11.75,7.49],[0,5.18,0]);
}
function blimp(w){
 const m=w.joint('Ligurian courier'),seat=[2.186,-.246,0,.764];
 const y=2.917,skin=m.hull([[-6.47,y,.018,.023],[-5.91,y,.454,.426],[-4.6,y,.927,.939],[-2.925,y,1.341,1.311],[-1.112,y,1.639,1.621],[1.313,y,1.714,1.683],[3.717,y,1.526,1.502],[5.24,y,1.127,1.139],[6.108,y,.581,.528],[6.31,y,.172,.144],[6.347,y,.005,.005]],0xe3bf82);
 for(let i=0;i<20;i++){
   const a=i*TAU/20;
   if(i%2===0)skin.stripe(-6.37,6.31,()=>a+.147,.303,0xfbe4ae,.008);
   m.tube(row(31,t=>skin(lerp(-6.37,6.31,t),a,.013)),.015,0x80522b,metal,42);
 }
 for(const x of [-5.211,-2.958,.003,3.774,5.52])skin.band(x,x+.085,brass,0,TAU,.034,metal);
 skin.band(5.783,6.32,0x91582c,0,TAU,.041,metal);
 for(const s of sides){
   stripe(m,skin,-6.32,5.781,s,u=>1.59+.031*sin(PI*u),.393,0x07494b,.035);
   stripe(m,skin,-6.011,5.715,s,u=>1.61+.031*sin(PI*u),.049,brass,.047);
   const fin=m.wing([[.47,-6.411,-4.079,y,.111],[1.733,-6.311,-4.658,y,.088],[2.29,-6.047,-5.387,y,.016]],s,0x185552);
   fin.band(1.601,1.821,brass);
   const upper=w.joint('Rudder',[0,y,0]);
   if(s===-1)upper.node.rotation.x=PI;
   const rudder=upper.wing([[.309,-6.232,-4.136,0,.148],[1.78,-6.191,-4.774,0,.072],[2.411,-6.086,-5.521,0,.025]],1,0x13504f,true);
   rudder.band(1.531,1.714,brass);
   w.updates.push(({steer,brake})=>upper.node.rotation.x=(s<0?PI:0)+.22*steer+s*.178*brake);
 }
 const cab=m.hull([[-2.433,.116,.019,.012],[-1.761,-.163,.411,.407],[.039,-.432,.473,.532],[2.27,-.609,.364,.53],[3.263,-.551,.299,.428],[3.741,-.429,.042,.034]],0x6b3215);
 cockpit(m,seat,brass,true);
 for(const s of sides){
   for(const angle of [1.059,1.35,1.71,2.112])stripe(m,cab,-2.296,3.58,s,()=>angle,.062,brass,.011);
   for(let j=0;j<6;j++){
     const p=cab(-1.329+j*.482,s*1.526,.033);
     m.ring(p,.146,.029,brass,metal,'z',20);m.oval(p,[.122,.122,.042],0x50bfc3,paint);
   }
   for(const a of [-1.455,.025,.823,3.453]){
     const p=cab(a,s*.66,.02);
     for(const offset of a>1?[.38,1.161]:[-.75,.75])m.rod(p,skin(a+offset,s*2.559),.016,brass);
   }
   m.rod([-.447,-.164,.322*s],[-.259,.079,1.431*s],.113,0x50311c);
   const pod=m.hull([[-1.014,.038,.041,.038],[-.684,.038,.239,.226],[.121,.038,.242,.229],[.302,.038,.112,.119]],0x834221,1.47*s,metal);
   for(let i=0;i<8;i++)pod.band(-.703+i*.112,-.676+i*.112,brass,0,TAU,.016,metal);
   propeller(w,[.326,.038,1.47*s],.924,3);
   m.oval([.373,.038,1.47*s],[.177,.137,.134],brass,metal);
   beacon(m,[.031,.211,1.595*s],s);
   thrust(w,-1.026,.038,1.47*s,.164,0xff9827,1.939,1);
 }
 return w.finish(seat,[12.83,6.32,4.79],[-.06,2.17,0]);
}
function glider(w){
 const m=w.joint('Emerald swift'),seat=[1.052,.286,0,.761],jade=0x008577,teal=0x20dbc4;
 const skin=m.hull([[-4.225,.168,.021,.031],[-3.994,.153,.098,.093],[-2.34,.079,.111,.12],[-.926,.04,.18,.185],[.252,-.021,.31,.341],[1.022,-.068,.366,.383],[2.092,-.096,.334,.348],[3.012,-.078,.251,.286],[3.77,-.046,.093,.099],[3.902,-.027,.007,.007]],white);
 cockpit(m,seat,jade);
 skin.band(3.052,3.876,jade);
 skin.band(2.923,3.014,brass);
 const tail=m.wing([[.094,-4.217,-3.036,0,.075],[1.373,-4.269,-3.826,0,.028]],1,jade,true);
 tail.band(.863,.982,teal);
 for(const s of sides){
   stripe(m,skin,-4.065,3.089,s,t=>1.01+.84*sin(PI*t),.52,jade);
   stripe(m,skin,-4.065,3.089,s,t=>1.411+.84*sin(PI*t),.164,ink,.013);
   const wing=m.wing([[.017,-.844,.696,-.051,.117],[1.413,-.624,.663,.123,.084],[3.717,-.601,.318,.164,.063],[4.671,-.567,.014,.219,.031]],s,white);
   wing.band(.836,4.23,jade,.774,1);wing.band(3.211,3.579,teal);wing.band(3.593,3.692,ink);
   wing.seam(1.013,4.322,.162);
   const winglet=w.joint('Extending wingtip',[-.297,.191,4.36*s]);
   const tip=winglet.wing([[.012,-.275,.277,0,.057],[1.275,-.417,.041,.179,.038],[2.496,-.598,-.282,.329,.024],[2.726,-.683,-.411,.423,.021],[2.891,-.774,-.538,.687,.014],[2.931,-.87,-.718,.871,.006]],s,jade);
   tip.band(.672,.833,white);tip.band(2.42,2.631,teal);beacon(winglet,[-.796,.876,2.935*s],s,.04);
   w.updates.push(({steer,climb,stroke,brake})=>{
     winglet.node.scale.z=.682+.321*stroke;
     winglet.node.rotation.x=s*(-.031*climb-.147*stroke-.224*brake)+.112*steer;
   });
   m.wing([[0,-4.373,-3.638,1.314,.041],[1.128,-4.289,-3.957,1.406,.021]],s,jade);
 }
 return w.finish(seat,[8.31,2.31,14.73],[-.24,.71,0]);
}
// The second hangar. Systems shared by multiple airframes are modelled in
// their own local frames, including landing bogies, fans and deployment rigs.
// Runway kit. Use the same local coordinate system for the suspension,
// the measured contact point and the camera. A wheel rolls in world metres.
function wheels(w,parent,p,r,hub=rim,paired=false){
 const m=w.joint('Tyre and brake drum',p,parent);
 for(const s of paired?sides:[0]){
   const z=s*r*.455;
   m.ring([0,0,z],r*.734,r*.266,0x1b2027,rubber,'z',32);
   m.rod([0,0,z-r*.222],[0,0,z+r*.222],.574*r,steel,metal,.574*r,20);
   for(const k of paired?[s]:sides){
     const at=(a,d,h)=>[r*d*cos(a),r*d*sin(a),z+k*h*r];
     m.ring(at(0,0,.229),r*.482,r*.062,hub,metal,'z',24);
     m.rod(at(0,0,.206),at(0,0,.296),.284*r,hub,metal,.178*r,16);
     for(let i=0;i<8;i++){
       const a=TAU*i/8;
       m.rod(at(a,.346,.211),at(a,.346,.236),.076*r,ink,rubber,.076*r,7);
     }
     m.box([.667*r,0,z+k*r*.248],[r*.249,r*.086,r*.034],ivory,metal);
   }
 }
 w.updates.push(({travel})=>m.node.rotation.z=-(travel/r)%TAU);
}
function runway(w){
 const {group,updates}=w;
 const id=group.name;
 function undercarriage(height,x,y,z,r,nose,bogies=1,pair=false,fixed=false){
   const side=Math.sign(z)||1;
   const root=w.joint(nose?'Steering yoke':'Landing strut',[x,y,z]);
   const L=height+y-r,spread=r*.296;
   const foot=(t=0)=>[t,-L,0];
   root.rod([0,0,0],foot(),r*.21,rim);
   root.rod([0,-.016,0],[0,-L*.613,0],r*.298,steel);
   root.rod([0,-L*.492,0],[0,-L*.586,0],r*.321,rim);
   root.rod([0,-L*.723,0],[-L*.17,-L*.787,0],r*.078,steel);
   root.rod([-L*.17,-L*.787,0],[0,-L*.891,0],r*.078,steel);
   root.rod([-.313*L,0,0],[0,-L*.594,0],r*.105,rim);
   root.rod([0,-L,-spread],[0,-L,spread],r*.234,steel);
   if(bogies>1)root.rod(foot((1-bogies)*r),foot((bogies-1)*r),r*.313,steel);
   for(let i=0;i<bogies;i++)wheels(w,root.node,foot((i-(bogies-1)/2)*2.179*r),r,rim,pair);
   if(nose){
     root.rod([0,-L*.418,0],[r*.396,-L*.418,0],r*.336,ink);
     root.oval([r*.409,-L*.418,0],[r*.106,r*.248,r*.249],ivory,lamps,10);
   }else if(!fixed){
     const pos=[0,-L*.339,side*r*.313];
     root.box(pos,[r*2.246,L*.565,.035],railMat(id),metal);
     root.box([0,pos[1],pos[2]+side*.025],[r*1.748,L*.386,.025],0x717d87,metal);
   }
   if(id==='shuttle'){
     // Both heat-shield doors have to swing clear before the oleo rotates.
     for(const sign of sides){
       const width=r*.89,span=L+r*1.7;
       const door=w.joint('Thermal gear door',[x-L*.5,y-.033,z+sign*width]);
       door.box([0,0,-sign*width*.5],[span,.045,width*.975],carbon,rubber);
       door.box([0,.032,-sign*width*.5],[span*.96,.027,width*.91],steel,metal);
       for(let j=-2;j<=2;j++)door.box([j*span*.188,.052,-sign*width*.5],[.018,.022,width*.9],rim,metal);
       updates.push(({gearDown})=>{
         const a=limit(gearDown*4.1);
         door.node.rotation.x=-sign*1.77*a*a*(3-2*a);
       });
     }
   }
   updates.push(({gearDown,steer,stroke,grounded,gearManual})=>{
     const request=id==='shuttle'?limit((gearDown-.21)/.79):fixed?1:id==='airliner'&&!gearManual?Math.max(gearDown,stroke):gearDown;
     const a=limit(nose?request*1.097:(request-.045)*1.048);
     const open=a*a*(3-2*a);
     root.node.visible=open>.003;
     root.node.position.y=y+Math.min(.233,L*.533)*(1-open);
     const foreAft=nose||id==='shuttle';
     root.node.rotation.set(foreAft?0:side*(1-open)*PI*.5,
       nose?-steer*.318*(grounded?1:.218)*open:0,foreAft?-(1-open)*PI*.5:0,'YXZ');
   });
 }
 function triple(h,nose,main,config={}){
   const [x,y,z,r]=main;
   undercarriage(h,nose[0],nose[1],0,nose[2],true,1,config.nosePair,config.fixed);
   for(const s of sides)undercarriage(h,x,y,z*s,r,false,config.axles,config.twin,config.fixed);
   return {groundHeight:h};
 }
 if(id==='plane'||id==='biplane'){
   const vintage=id==='biplane';
   const [x,y,z,r,x2,y2,r2]=vintage?[1.02,-1.152,1.011,.322,-3.19,-.247,.122]:[1.47,-1.209,1.113,.267,-3.18,-.321,.12];
   for(const s of sides)wheels(w,group,[x,y,z*s],r,vintage?0xad1928:brass);
   wheels(w,group,[x2,y2,0],r2);
   const angle=Math.atan2(y2-y,x-x2)+Math.asin((r-r2)/Math.hypot(x-x2,y2-y));
   return {groundHeight:r-y*cos(angle)-x*sin(angle),groundPitch:angle};
 }
 if(id==='rescue'||id==='autogyro'){
   if(id==='rescue'){
     for(const s of sides)for(const x of [-2.406,2.406])wheels(w,group,[x,-1.076,.941*s],.228);
     return {groundHeight:1.304};
   }
   for(const s of sides)wheels(w,group,[-.119,-1.034,1.023*s],.215,0xd7e41a);
   wheels(w,group,[1.691,-1.072,0],.177,0xd7e41a);
   return {groundHeight:1.249};
 }
 if(id==='floatplane'){
   for(const s of sides)for(const x of [-.604,2.248])
     undercarriage(2.178,x,-1.491,s*1.013,.224,x>0);
   return {groundHeight:2.178};
 }
 if(id==='solar'||id==='glider'){
   const h=id==='solar'?1.036:.671;
   const x=id==='solar'?1.041:1.192;
   undercarriage(h,x,-.223,0,.184,false);
   undercarriage(h,-2.879,.126,0,.107,true);
   if(id==='solar')for(const s of sides)undercarriage(h,.027,.154,4.168*s,.139,false);
   return {groundHeight:h};
 }
 switch(id){
   case 'heli':return {groundHeight:1.509};
   case 'balloon':return {groundHeight:.693};
   case 'interceptor':return triple(1.39,[2.145,-.343,.169],[-1.73,-.405,1.02,.216],{twin:true});
   case 'shuttle':return triple(2.05,[3.044,-.815,.225],[-2.109,-.618,1.303,.295],{twin:true,nosePair:true});
   case 'jet':return triple(1.751,[2.889,-.244,.213],[-1.262,-.431,1.027,.286],{nosePair:true});
   case 'airliner':return triple(2.123,[4.216,-.393,.196],[-.864,-.393,1.189,.258],{axles:2,twin:true,nosePair:true});
   case 'cargojet':return triple(2.007,[4.132,-.682,.226],[-1.135,-.637,1.013,.26],{axles:3,twin:true,nosePair:true});
   case 'tiltrotor':return triple(1.666,[2.492,-.391,.175],[-1.265,-.482,.737,.234],{twin:true});
   case 'canard':return triple(1.536,[2.253,-.239,.151],[-1.632,-.029,1.052,.213]);
   case 'flyingwing':return triple(1.218,[2.231,-.182,.176],[-.884,-.184,1.924,.211],{twin:true});
   case 'blimp':return triple(1.513,[2.877,-.763,.131],[-.869,-.458,.339,.182]);
   case 'j35':return triple(1.856,[3.337,-.411,.204],[-1.423,-.422,1.273,.279],{nosePair:true});
   case 'f35':return triple(1.763,[2.853,-.383,.205],[-1.271,-.511,1.146,.274]);
   default:return {};
 }
}
function railMat(id){return id==='cargojet'?0x6b715d:id==='j35'||id==='f35'?0x99a2aa:rim}
function tipSmoke(w,p,c,s){
 const v=w.joint('Ribbon of airshow smoke',p);
 for(let i=0;i<3;i++)v.grid(40,8,(u,q)=>{
   const a=TAU*q+u*12+i*2.09,r=(.041+.248*u)*(1+.36*cos(17*u+i));
   return [-8*u,sin(a)*r+u*.32*sin(i+12*u),r*cos(a)+s*u*.49];
 },c,plume,false,u=>.407*(1-u)**1.4);
 w.updates.push(({t,action,stroke,steer})=>{
   v.node.visible=action>.001;
   v.node.rotation.set(t*1.53,.116*steer,.04*sin(2*t));
   v.node.scale.set(.021+stroke,.56+.45*action,.56+.45*action);
 });
}
function biplane(w){
 const m=w.joint('Sunbird barnstormer'),seat=[-.91,.416,0,.827],gold=0xffb207,red=0xad1928;
 const fus=m.hull([[-3.814,.11,.033,.024],[-3.261,.126,.183,.129],[-1.75,.069,.231,.291],[-.91,.018,.415,.439],[.171,0,.493,.517],[1.895,0,.548,.55],[2.46,0,.538,.54]],gold);
 skinSeams(m,fus,[-2.36,-.054,1.966]);
 cockpit(m,seat,gold,true);
 const cow=m.hull([[2.24,0,.551,.551],[2.43,0,.604,.604],[2.818,0,.61,.61],[2.99,0,.579,.579]],red);
 for(let j=0;j<16;j++){
   const a=j*TAU/16;
   for(const k of [0,1])if((j+k)%2)cow.band(2.467+.218*k,2.687+.218*k,ivory,a,a+TAU/16);
   m.rod([3.023,.103*cos(a),.103*sin(a)],[3.024,.501*cos(a),.501*sin(a)],.049,rim);
 }
 m.rod([2.923,0,0],[3.005,0,0],.57,ink,rubber,.57,38);
 m.ring([3,0,0],.555,.041,brass);
 m.oval([3.172,0,0],[.341,.21,.21],red);
 propeller(w,[3.187,0,0],1.343,2);
 const tail=m.wing([[.071,-3.77,-2.284,0,.08],[.748,-3.774,-2.852,0,.064],[1.152,-3.601,-3.093,0,.034],[1.251,-3.343,-3.258,0,.009]],1,red,true);
 tail.band(.783,.905,ivory);tail.band(.952,1.194,gold);
 for(const s of sides){
   stripe(m,fus,-3.511,2.3,s,u=>1.31+.84*u,.359,red);
   stripe(m,fus,-3.511,2.3,s,u=>1.573+.84*u,.103,ivory);
   code(m,'38',(x,y)=>[-3.242+s*x,.517+y,.078*s],.255,white);
   const stab=m.wing([[0,-3.72,-2.41,.155,.057],[1.126,-3.576,-2.698,.177,.033],[1.39,-3.222,-3.018,.182,.01]],s,gold);
   stab.band(.81,1,red);
   for(const level of [0,1]){
     const h=level?1.118:-.381,a=level?.801:-.293,d=level?4.372:4.08;
     const foil=m.wing([[0,a,a+1.58,h,.124],[d-.42,a+.049,a+1.503,h+.071,.092],[d-.11,a+.182,a+1.345,h+.081,.06],[d,a+.513,a+1.135,h+.086,.016]],s,gold);
     foil.band(d-.48,d-.106,red);foil.band(d-.688,d-.553,white);foil.seam(1.085,d-.42);
     badge(m,foil,d-1.387,.594,.319,s);
     for(let k=0;k<11;k++)m.tube(row(9,u=>foil(.534+k*.288,u,.004)),.006,0xe29909,paint,10);
     if(!level){beacon(m,foil(d,.51),s);tipSmoke(w,foil(d-.153,0),s>0?0x3ba9ff:0xff4256,s)}
   }
   for(const z of [.531,3.222]){
     const at=(i,k)=>[(i?.949:-.166)+k*1.085,i?1.122+z*.014:-.377+z*.019,(z+.172*i)*s];
     for(const [i,k] of [[0,0],[1,1],[1,0]])m.rod(at(0,i),at(1,k),.038,ink,paint);
     for(const i of [0,1])m.rod(at(1,i),[(i-.17),-.351,(3.75-z)*s],.011,steel);
   }
   const p=[1.02,-1.152,1.011*s];
   for(const x of [.031,1.378])m.rod([x,-.382,.418*s],p,.057,ink,paint);

 }
 m.rod([1.02,-1.152,-1.09],[1.02,-1.152,1.09],.05,rim);
 m.rod([-3.19,-.247,0],[-3.026,.057,0],.038,ink);
 return w.finish(seat,[7.35,2.95,8.79],[-.13,-.042,0]);
}
function floatplane(w){
 const m=w.joint('Tidepool mailplane'),seat=[1.012,.483,0,.783],teal=0x078681,navy=0x0d3b52;
 const fus=m.hull([[-4.4,.342,.029,.03],[-3.683,.298,.141,.131],[-1.546,.161,.424,.378],[-.594,.104,.638,.61],[.065,.068,.619,.619],[1.033,-.038,.538,.582],[2.421,-.069,.504,.511],[3.268,-.048,.433,.424]],ivory);
 fus.band(2.635,3.249,teal);fus.band(2.525,2.61,amber);
 skinSeams(m,fus,[-2.55,-1.033,.342,2.351]);
 cockpit(m,seat,teal,true);
 m.oval([3.234,-.048,0],[.188,.43,.43],ink);m.oval([3.474,-.048,0],[.352,.209,.209],amber);
 propeller(w,[3.484,-.048,0],1.394,3);
 const fin=m.wing([[.271,-4.342,-2.397,0,.111],[1.428,-4.374,-3.626,0,.043],[1.664,-4.403,-3.793,0,.021]],1,teal,true);
 fin.band(1.231,1.428,amber);fin.band(1.498,1.653,ivory);
 for(const s of sides){
   stripe(m,fus,-4.103,2.553,s,t=>1.301+.581*t,.352,teal);
   stripe(m,fus,-4.103,2.553,s,t=>1.576+.581*t,.094,amber);
   for(const x of [-1.39,-.945,-.5,-.055])fus.band(x,x+.336,navy,s>0?.507:TAU-1.303,s>0?1.303:TAU-.507,.016);
   const wing=m.wing([[0,-1.379,.313,.648,.129],[3,-1.472,.249,.779,.106],[5,-1.24,.152,.879,.066],[5.34,-1.033,-.098,.935,.014]],s,teal);
   wing.band(.709,5.2,ivory,.837,1);wing.band(4.37,4.67,amber);wing.band(4.71,4.839,white);
   wing.seam(1.097,4.956);beacon(m,wing(5.311,.417),s);
   m.wing([[0,-4.327,-3.147,.414,.057],[1.614,-4.372,-3.684,.536,.024]],s,teal);
   for(const k of [.14,.821])m.rod([.046,-.318,.372*s],wing(3.606,k),.039,rim);
   const z=s*1.013;
   const float=m.hull([[-2.476,-1.388,.085,.066],[-1.95,-1.428,.188,.162],[.626,-1.521,.294,.28],[2.399,-1.401,.262,.225],[3.238,-1.221,.163,.118],[3.632,-1.075,.015,.009]],ivory,z);
   float.band(-2.471,3.617,teal,1.432,TAU-1.432,.014);float.band(-2.425,3.585,navy,2.157,TAU-2.157,.031);
   float.band(2.821,3.37,amber,0,TAU,.042);
   for(const x of [-.943,1.592]){
     m.rod([x,-.296,.256*s],[x+.165,-1.381,z],.061,navy,paint);
     m.rod([x,-.284,.261*s],[-.105,-1.322,z],.031,rim);
     m.box([x+.159,-1.181,z],[.355,.041,.18],steel,metal);
   }
   for(const x of [-1.504,-.213,.332,1.961])float.band(x,x+.036,steel,0,TAU,.044,metal);
   const rud=w.joint('Kick-up water rudder',[-2.383,-1.375,z]);
   rud.wing([[-.652,-.516,-.092,0,.027],[-.426,-.516,.032,0,.034],[.095,-.173,.082,0,.038]],1,amber,true);
   rud.rod([0,-.281,0],[0,.139,0],.056,steel);
   w.updates.push(({stroke,steer})=>rud.node.rotation.set(0,.43*steer,-1.83*stroke,'YZX'));
 }
 return w.finish(seat,[8.25,3.71,10.73],[-.28,-.09,0]);
}
function fanjet(w,m,x,y,z,r,c){
 const p=(a,b=0,d=0)=>[x+r*a,y+r*b,z+r*d];
 const cow=m.hull([[-2.35,.53],[-1.428,.756],[-1.321,.892],[-.531,.986],[.328,.968],[.764,.879],[.798,.793]].map(([a,b])=>[x+a*r,y,r*b,r*b]),c,z,paint,28);
 cow.band(x-1.409*r,x-1.256*r,steel,0,TAU,.011,metal);
 m.ring(p(.764),.841*r,.062*r,rim);
 m.rod(p(.569),p(.697),.953*r,ink,rubber,.837*r,32);
 m.rod(p(-2.482),p(-2.132),.378*r,carbon,rubber,.521*r,24);
 m.ring(p(-2.376),.434*r,.052*r,steel);
 m.oval(p(-2.383),[.496*r,.215*r,.215*r],steel,metal);
 const fan=w.joint('High-bypass fan',p(.709));
 for(let j=0;j<19;j++)fan.grid(4,2,(u,v)=>{
   const a=(j+v*.827)*TAU/19-.56*u*u,d=r*(.136+.667*u);
   return [r*(.014+.107*v),d*cos(a),d*sin(a)];
 },j%2?0x627888:0x8394a2,metal);
 fan.oval([.026,0,0],[r*.286,r*.203,r*.203],steel,metal);
 w.updates.push(({phase})=>fan.node.rotation.x=phase);
}
function cabins(m,body,a,b,n,s,r,c=ink,h=1.442){
 for(let j=0;j<n;j++){
   const x=lerp(a,b,j/(n-1));
   const p=body(x,h*s,.023);
   m.oval(p,[r,r*1.27,r*.543],rim,metal,10);
   p[2]+=.019*s;
   m.oval(p,[r*.821,r*1.063,r*.562],c,paint,10);
 }
}
function airliner(w){
 const m=w.joint('Riviera 720'),seat=[4.346,.703,0,.718],navy=0x103c73,sky=0x00baca;
 const body=m.hull([[-6.81,.438,.06,.066],[-6.26,.396,.158,.14],[-4.632,.15,.52,.627],[-3.168,0,.794,.777],[3.841,0,.814,.811],[4.903,-.085,.667,.719],[5.917,-.201,.452,.537],[6.444,-.239,.255,.31],[6.59,-.252,.048,.042]],white);
 body.band(-6.434,6.397,navy,2.028,TAU-2.028,.017);
 skinSeams(m,body,[-4.242,-2.506,2.606,4.261,5.887],13);
 cockpit(m,seat,navy);
 const tail=m.wing([[.369,-6.397,-3.43,0,.139],[.966,-6.506,-4.652,0,.106],[2.485,-6.774,-5.907,0,.048],[2.611,-6.829,-6.038,0,.016]],1,navy,true);
 tail.band(1.264,1.493,sky);tail.band(1.541,1.633,white);
 for(const s of sides){
   stripe(m,body,-6.501,6.448,s,u=>1.91-.923*(1-u)**4-.21*u**6,.166,sky);
   stripe(m,body,-6.467,6.373,s,u=>1.781-.936*(1-u)**4-.21*u**6,.047,navy);
   cabins(m,body,-3.716,3.629,26,s,.078,0x10243c);
   for(const x of [-3.981,1.529,4.03])m.tube(row(22,u=>body(x+.189*Math.sign(sin(TAU*u))*abs(sin(TAU*u))**.41,s*(1.602+.483*Math.sign(cos(TAU*u))*abs(cos(TAU*u))**.476),.036)),.012,steel,metal,24);
   for(const x of [5.095,5.464]){
     const lo=s>0?.858:TAU-1.589;
     body.band(x,x+.312,ink,lo,lo+.731,.026);
   }
   code(m,'72',(x,y)=>[-6.105+x*s,1.966+y,s*.104],.348,white);
   const wing=m.wing([[.406,-2.01,1.991,-.372,.181],[2.56,-2.22,.666,-.205,.144],[4.136,-2.413,-.632,-.011,.098],[6.286,-2.787,-2.014,.287,.051],[6.513,-2.943,-2.258,.41,.04],[6.781,-3.265,-2.791,1.112,.021]],s,0xe3e9ed);
   wing.band(6.335,6.512,sky);wing.band(6.516,6.781,navy);
   wing.band(.849,6.285,rim,.868,1);wing.seam(.918,6.312,.216);wing.seam(1.676,6.212,.815);
   for(const z of [1.44,2.538,3.496,4.579,5.362])m.oval(wing(z,.129,.093,-1),[.651,.096,.079],white);
   const flap=w.joint('Fowler flap',[-1.64,-.33,s*1.05]);
   flap.wing([[0,-.50,.04,0,.065],[1.51,-.59,-.06,.125,.047],[2.99,-.77,-.38,.31,.031]],s,0xced5dd);
   const spoiler=w.joint('Flight spoiler',[-1.29,-.185,s*1.22]);
   spoiler.wing([[0,-.22,.02,0,.021],[1.34,-.48,-.25,.108,.019],[2.88,-.76,-.56,.28,.018]],s,0x9eaebb);
   w.updates.push(({flaps,steer,speedBrake})=>{
     flap.node.rotation.z=.59*flaps;flap.node.position.x=-1.64-.11*flaps;
     spoiler.node.rotation.z=-.66*speedBrake-.34*Math.max(0,s*steer);
   });
   beacon(m,wing(6.755,.612),s);
   const stab=m.wing([[0,-6.382,-4.661,.437,.098],[2.65,-6.839,-6.125,.931,.042]],s,white);
   stab.band(2.247,2.634,navy);stab.seam(.519,2.493);
   const z=s*2.879;
   m.box([.36,-.409,z],[1.338,.535,.174],rim,metal,.029);
   fanjet(w,m,.913,-1.021,z,.616,navy);
   m.oval([-.864,-.398,1.189*s],[.77,.212,.416],0xd4dde6);
 }
 return w.finish(seat,[13.47,4.77,13.61],[-.117,.213,0]);
}
// Lobed ram-air recovery canopy with suspension lines threaded to each seam.
function canopy(m,r,length,c){
 for(let i=0;i<16;i++){
   const at=(u,v)=>{
     const theta=(i+u)*TAU/16,q=v*1.396+.118,rad=sin(q)*r*(1+.052*sin(PI*u));
     return [-length-r*(.858*cos(q)+.076*sin(PI*u)),cos(theta)*rad,sin(theta)*rad];
   };
   m.grid(6,13,at,i%4<2?c:ivory,rubber);
   m.rod([0,0,0],at(0,1),r*.007,rim,rubber);
   m.tube(row(9,v=>at(0,v)),r*.007,white,rubber,13);
 }
 m.ring([-length-r*.85,0,0],.119*r,.01*r,ivory,rubber);
}
function cargojet(w){
 const m=w.joint('Atlas heavy lift'),seat=[4.174,.902,0,.749],green=0x68715c,olive=0x474f45;
 const fus=m.hull([[-6.312,.827,.091,.139],[-5.061,.708,.386,.589],[-3.264,.214,.864,.942],[-2.063,.025,1.038,1.022],[3.424,0,1.111,1.093],[4.43,-.095,.904,1.017],[4.941,-.202,.683,.936],[5.691,-.298,.558,.669],[6.044,-.313,.233,.371],[6.105,-.339,.022,.031]],green);
 fus.band(5.615,6.102,ink);fus.band(-5.975,5.62,olive,2.061,TAU-2.061,.025);
 skinSeams(m,fus,[-4.531,-2.539,-1.751,-.081,1.49,3.33,4.899],16);
 cockpit(m,seat,amber);
 const tail=m.wing([[.521,-6.106,-2.854,0,.181],[1.39,-6.156,-4.166,0,.148],[2.959,-6.333,-5.115,0,.093]],1,olive,true);
 tail.band(2.423,2.628,amber);
 for(const s of sides){
   stripe(m,fus,-5.64,5.131,s,u=>1.721-.316*(1-u)**3,.105,amber);
   for(const x of [4.39,4.839,5.284])fus.band(x,x+.389,0x142833,s>0?.649:TAU-1.536,s>0?1.536:TAU-.649,.034);
   cabins(m,fus,-2.019,3.089,9,s,.097,ink);
   code(m,'44',(x,y)=>[-5.313+x*s,1.961+y,s*.154],.452,ivory);
   const wing=m.wing([[0,-2.122,2.096,.917,.198],[1.781,-2.227,1.352,.891,.183],[3.427,-2.34,.436,.764,.12],[6.257,-2.91,-1.749,.344,.065]],s,green);
   wing.band(.751,6.25,olive,.851,1);wing.band(5.72,5.931,amber);
   wing.seam(1.322,6.221);badge(m,wing,4.21,.542,.378,s);beacon(m,wing(6.251,.613),s);
   m.wing([[0,-6.405,-5.065,2.881,.098],[2.76,-6.711,-6.061,2.967,.044]],s,green);
   for(const [d,x,y] of [[2.269,1.061,.031],[4.673,-.396,-.181]]){
     m.box([x-.393,y+.475,d*s],[1.097,.572,.167],olive);
     fanjet(w,m,x,y,d*s,.512,olive);
   }
   m.oval([-.921,-.594,.827*s],[2.173,.431,.381],olive,paint,24);

 }
 // Cargo ramp is attached under the raised tail cone. The pallet moves
 // independently in the slipstream and deploys its drogue after release.
 m.box([-3.737,-.252,0],[2.091,.156,1.561],ink,rubber,-.496);
 const ramp=w.joint('Rear loading ramp',[-2.661,-.836,0]);
 ramp.box([-1.22,0,0],[2.522,.108,1.572],olive);
 for(const s of sides)ramp.box([-1.228,.046,.718*s],[2.466,.056,.078],amber);
 for(let i=0;i<10;i++)ramp.rod([-i*.248,.052,-.621],[-i*.248,.052,.621],.053,steel);
 const crate=w.joint('Airdrop pallet');
 crate.box([0,0,0],[1.125,.818,1.155],0xeb8617);
 for(const s of sides){
   crate.box([.312*s,0,0],[.087,.844,1.181],ink);
   crate.box([0,0,.311*s],[1.15,.855,.082],ink);
   crate.box([0,-.476,.437*s],[1.247,.111,.142],brass);
 }
 const chute=w.joint('Drogue',[-.349,.212,0],crate.node);canopy(chute,1.218,2.397,scarlet);
 const attitude=new T.Quaternion(),inverse=new T.Quaternion(),attDrop=new T.Quaternion();
 const offset=new T.Vector3(),down=new T.Vector3();
 let lastAge=-1;
 w.updates.push(({stroke,pulse,action,grounded,speed})=>{
   ramp.node.rotation.z=-.508+.856*stroke;
   const u=limit((pulse-.294)/.151),age=(pulse-.445)*4.9;
   crate.node.visible=!grounded&&action>.001&&u>0&&pulse<1;
   if(!crate.node.visible){lastAge=-1;return}
   // Rotate along the rollers. The pallet clears the trailing edge before
   // the risers extend. After release the aircraft can bank independently.
   const a=ramp.node.rotation.z,slide=2.85*u*u;
   crate.node.position.set(-2.661-slide*cos(a)-.59*sin(a),-.836-slide*sin(a)+.59*cos(a),0);
   crate.node.rotation.z=a;
   chute.node.visible=age>.071;
   w.group.getWorldQuaternion(inverse);
   if(age<=0||lastAge<=0||age<lastAge)attitude.copy(inverse);
   lastAge=age;
   if(age<0)return;
   inverse.invert();
   attDrop.copy(inverse).multiply(attitude);
   const deployment=limit((age-.071)/.39),inflation=limit((age-.45)/.438);
   const drag=Math.max(0,age-.55),lag=drag-.58*(1-Math.exp(-drag/.58));
   const dx=7.24*age+limit(abs(speed)/55)*28.9*lag;
   const fall=2.64*age+4.9*(age*age-drag*drag)-2.45*lag;
   offset.set(-5.542-dx,-1.253,0).applyQuaternion(attDrop);
   down.set(0,-fall,0).applyQuaternion(inverse);
   crate.node.position.copy(offset).add(down);
   crate.node.quaternion.copy(attDrop);
   crate.node.rotateZ(.348*Math.exp(-age*2)+.136*sin(7*drag)*Math.exp(-drag));
   chute.node.scale.set(.012+deployment,.014+inflation,.014+inflation);
   chute.node.rotation.z=-.51-.92*(1-Math.exp(-drag*1.72));
 });
 return w.finish(seat,[12.92,4.93,12.62],[-.28,.891,0]);
}
function tiltrotor(w){
 const m=w.joint('Conversion flight'),seat=[2.066,.514,0,.766],navy=0x24394d,cyan=0x38b5bc;
 const fus=m.hull([[-4.642,.374,.141,.143],[-3.455,.276,.27,.325],[-2.139,.147,.642,.681],[-1.101,0,.871,.827],[.875,0,.858,.782],[2.166,-.083,.584,.75],[3.198,-.171,.452,.574],[3.827,-.22,.304,.411],[4.045,-.194,.029,.044]],navy);
 fus.band(3.51,4.034,cyan);skinSeams(m,fus,[-1.762,.201,1.577,3.133]);
 cockpit(m,seat,cyan);
 for(const s of sides){
   stripe(m,fus,-4.349,3.619,s,u=>1.127+.851*u,.241,cyan);
   stripe(m,fus,-4.348,3.611,s,u=>1.373+.851*u,.078,ivory);
   for(const x of [-1.621,-1.028,-.435,.158,.751,1.796,2.371,2.946]){
     fus.band(x,x+.49,ink,s>0?.694:TAU-1.441,s>0?1.441:TAU-.694,.019);
     fus.band(x+.044,x+.391,0x2e7379,s>0?.77:TAU-1.347,s>0?1.347:TAU-.77,.036);
   }
   const foil=m.wing([[0,-1.141,.806,.753,.147],[1.156,-1.242,.757,.815,.146],[3.971,-1.07,.55,.691,.093]],s,navy);
   foil.band(.672,3.492,cyan,.776,1);foil.seam(.932,3.461);
   m.wing([[0,-4.719,-3.456,.326,.075],[1.95,-4.686,-3.594,.263,.055]],s,navy);
   const rud=m.wing([[-.164,-4.558,-4.119,1.81*s,.026],[.412,-4.747,-3.274,1.842*s,.081],[1.763,-4.857,-4.211,1.952*s,.042]],1,navy,true);
   rud.band(1.04,1.321,cyan);rud.band(1.361,1.459,white);
   m.oval([-.488,-.496,.716*s],[1.42,.328,.243],0x395267);
   m.rod([-.252,.707,3.284*s],[-.252,.707,4.24*s],.326,rim,metal,.326,28);
   const q=w.joint('Tilting nacelle',[-.252,.707,3.94*s]);
   const nac=q.hull([[-1.281,-.068,.201,.216],[-.764,-.049,.402,.314],[.117,-.022,.459,.427],[.949,0,.361,.345],[1.35,0,.186,.188]],navy);
   nac.band(.566,.879,cyan);nac.band(.463,.536,white);nac.band(-1.212,-.919,steel);
   exhaust(q,-1.408,-.074,0,.216);
   q.rod([1.146,0,0],[1.539,0,0],.153,steel);
   q.oval([1.598,0,0],[.293,.19,.191],cyan);beacon(q,[0,.165,.406*s],s);
   propeller(w,[1.54,0,0],2.394,3,'x',false,q.node,s);
   w.updates.push(({stroke,steer,climb,brake,rpm,gearDown})=>{
     const angle=.167+.064*(1-rpm)+1.349*stroke+.073*climb-.138*s*steer+.318*brake*(1-stroke);
     q.node.rotation.z=lerp(angle,PI*.5,gearDown);
   });
 }
 return w.finish(seat,[9.25,6.15,12.72],[-.334,.766,0]);
}
function autogyro(w){
 const m=w.joint('Windmill skiff'),seat=[.938,.023,0,.797],lime=0xd7e41a,purple=0x47255d;
 const pod=m.hull([[-.716,-.037,.31,.288],[-.053,-.097,.479,.611],[.913,-.282,.353,.655],[1.822,-.266,.345,.514],[2.388,-.176,.22,.36],[2.621,-.153,.028,.022]],lime);
 pod.band(2.225,2.607,purple);pod.band(-.634,2.297,purple,1.935,TAU-1.935,.023);
 cockpit(m,seat,lime,true);
 m.box([-.687,.064,0],[.829,.557,.717],seam,metal);
 for(const s of sides){
   stripe(m,pod,-.439,2.313,s,u=>1.724-.58*sin(u*PI),.185,purple);
   for(let j=0;j<3;j++){
     const x=-.947+.216*j;
     m.rod([x,.142,.257*s],[x,.346,.444*s],.121,steel);
     m.tube([[x,.271,.438*s],[x,-.141,.486*s],[-1.011,-.242,.315*s]],.034,brass,metal,9);
   }
   m.rod([-.233,.086,.259*s],[-.419,1.976,.066*s],.064,steel);
   m.rod([.541,-.411,.323*s],[-.419,1.592,.06*s],.029,purple);
   m.rod([-.112,-.084,.264*s],[-.119,-1.034,.987*s],.048,steel);
   m.rod([.829,-.344,.26*s],[-.119,-1.034,.987*s],.037,steel);

   m.rod([-.462,-.114,.325*s],[-.826,-1.111,.073*s],.062,purple,paint);
   const stab=m.wing([[0,-3.559,-2.59,-.575,.061],[1.121,-3.68,-3.087,-.62,.036]],s,purple);
   stab.band(.727,.94,lime);
   const rud=m.wing([[-.653,-3.638,-2.681,s*1.017,.068],[.416,-3.791,-3.187,s*1.019,.046],[.634,-3.79,-3.506,s*1.036,.014]],1,lime,true);
   rud.band(.239,.37,purple);
   beacon(m,rud(.534,.525),s);
 }
 m.tube([[-.419,-.712,0],[-.793,-1.098,0],[-1.884,-1.065,0],[-3.373,-.527,0]],.092,purple,paint);
 m.rod([1.811,-.273,0],[1.691,-1.072,0],.052,steel);
 m.rod([-1.338,.041,0],[-.632,.041,0],.129,steel);
 m.oval([-1.352,.041,0],[.182,.172,.167],purple);
 propeller(w,[-1.282,.041,0],.987,3);
 m.rod([-.419,1.761,0],[-.419,2.051,0],.152,steel);
 m.rod([-.419,1.716,0],[-.419,1.878,0],.222,lime,paint);
 m.oval([-.419,2.063,0],[.25,.131,.25],lime);
 propeller(w,[-.419,2.016,0],3.81,2,'y');
 return w.finish(seat,[7.81,3.91,7.72],[-.417,.499,0]);
}
function canard(w){
 const m=w.joint('Kingfisher X'),seat=[1.477,.431,0,.842],purple=0x3b207e,pink=0xfa376c;
 const fus=m.hull([[-3.886,.139,.222,.233],[-3.036,.059,.403,.448],[-1.063,0,.521,.65],[.639,0,.487,.519],[1.783,-.02,.442,.479],[3.333,-.025,.278,.299],[4.127,.062,.035,.029]],purple);
 fus.band(3.413,4.119,pink);fus.band(3.307,3.391,brass);
 skinSeams(m,fus,[-2.541,-.761,1.024,2.957]);cockpit(m,seat,pink);
 for(const s of sides){
   stripe(m,fus,-3.786,3.721,s,t=>1.691+.424*cos(t*6),.442,pink);
   stripe(m,fus,-3.795,3.723,s,t=>1.393+.424*cos(t*6),.114,brass);
   const wing=m.wing([[.126,-3.503,.878,-.136,.136],[.875,-3.263,.238,-.119,.12],[2.593,-2.325,-.931,.023,.091],[4.058,-1.937,-1.463,.183,.032],[4.231,-2.013,-1.635,.304,.014]],s,ivory);
   wing.band(.385,4.047,purple,.564,1);wing.band(.552,4.061,pink,.651,.879);
   wing.band(.961,4.08,brass,.498,.545);wing.band(3.483,4.053,purple);wing.seam(1.134,3.839);
   const rud=m.wing([[.131,-2.072,-1.346,4.039*s,.043],[1.137,-2.473,-2.058,4.278*s,.023]],1,purple,true);
   rud.band(.705,.991,pink);beacon(m,rud(1.11,.55),s);
   const fore=w.joint('All-moving canard',[2.701,-.037,.203*s]);
   const foil=fore.wing([[0,-.939,.482,0,.082],[1.833,-.048,.545,.054,.051],[2.17,.212,.578,.089,.016]],s,pink);
   foil.band(1.43,1.693,brass);foil.band(1.706,2.15,purple);
   w.updates.push(({stroke,steer,climb,brake,pulse})=>fore.node.rotation.z=.24*climb-.27*brake+s*(.263*steer+.626*stroke*cos(3*PI*pulse)));
   code(m,'05',(x,y)=>[-.854+s*x,.075+y,s*.656],.316,white);
 }
 m.rod([-4.243,.115,0],[-3.181,.115,0],.189,steel);
 m.oval([-4.315,.115,0],[.376,.238,.237],pink);
 propeller(w,[-4.192,.115,0],1.132,4);
 return w.finish(seat,[8.87,2.38,8.61],[-.274,.01,0]);
}
function flyingwing(w){
 const m=w.joint('Nocturne'),seat=[1.855,.499,0,.78],slate=0x354251,edge=0x667586,red=0xff4e38;
 const fus=m.hull([[-3.268,-.09,.039,.156],[-2.611,-.051,.203,.611],[-.236,0,.394,1.191],[1.419,.063,.5,.899],[2.235,.056,.401,.65],[3.813,.008,.093,.212],[4.041,0,.007,.02]],slate);
 fus.band(3.291,4.017,ink);
 cockpit(m,seat,red);
 for(const s of sides){
   const wing=m.wing([[0,-3.412,4.038,-.077,.268],[1.39,-1.924,2.734,-.036,.319],[2.381,-2.929,1.872,-.059,.238],[3.659,-1.89,.695,-.053,.146],[4.825,-2.861,-.408,-.017,.119],[6.933,-2.877,-2.372,.084,.031],[7.097,-2.824,-2.551,.091,.011]],s,slate);
   for(const [a,b] of [[.043,1.385],[1.4,2.379],[2.386,3.657],[3.66,4.814],[4.828,6.931]]){
     wing.band(a,b,ink,.918,1);wing.band(a,b,edge,.888,.913);
     wing.band(a,b,ink,.02,.064);wing.seam(a,b,.32);
     m.tube(row(15,u=>wing(b,u,.014)),.01,ink,paint,17);
   }
   wing.band(6.42,6.593,red);wing.band(6.621,6.96,ink);
   beacon(m,wing(6.977,.637),s);
   const duct=m.hull([[-2.301,.11,.089,.283],[-1.692,.154,.16,.443],[.219,.242,.226,.426],[1.326,.228,.184,.398]],ink,s*1.468);
   duct.band(1.197,1.326,edge);duct.band(-2.18,-2.037,red);
   m.oval([1.312,.236,1.468*s],[.056,.146,.349],carbon,rubber);
   for(let i=-2;i<=2;i++)m.box([1.369,.221+i*.048,s*1.468],[.024,.014,.58-abs(i)*.077],seam,metal);
   m.box([-2.29,.116,1.473*s],[.072,.136,.548],0x78a2f5,lamps);
   for(const d of [2.706,4.977]){
     const q=wing(d,.496,.031);
     const spoiler=w.joint('Split drag rudder',q);
     const tab=spoiler.wing([[0,-.941,.076,0,.038],[.429,-.835,.04,-.012,.032],[1.228,-.649,-.101,-.029,.029]],s,edge);
     tab.band(.091,1.139,red,.017,.127);
     w.updates.push(({stroke,brake,steer})=>spoiler.node.rotation.z=-.027-1.047*Math.max(brake,.935*stroke,s*steer*.7));
   }
 }
 return w.finish(seat,[7.46,2.242,14.21],[.29,.428,0]);
}
function rescue(w){
 const m=w.joint('Alpine tandem'),seat=[2.775,.449,0,.73],red=0xe73418;
 const fus=m.hull([[-4.356,.312,.246,.371],[-3.856,.198,.614,.773],[-2.579,0,.951,.951],[1.403,0,.94,.931],[2.305,-.106,.721,.848],[3.391,-.202,.617,.769],[4.184,-.311,.462,.553],[4.472,-.339,.053,.153]],amber);
 fus.band(2.462,4.451,red);fus.band(-4.233,-3.213,red);
 fus.band(-4.211,4.414,ink,2.317,TAU-2.317,.034);
 skinSeams(m,fus,[-3.294,-1.078,.536,2.195]);
 cockpit(m,seat,amber);
 for(const s of sides){
   stripe(m,fus,-4.212,4.408,s,u=>1.742+.151*sin(u*PI),.248,ivory,.046);
   cabins(m,fus,-2.621,1.984,8,s,.169,0x162833,1.312);
   for(const x of [2.512,3.098,3.702])fus.band(x,x+.511,ink,s>0?.731:TAU-1.593,s>0?1.593:TAU-.731,.044);
   const pod=m.hull([[-3.958,.848,.167,.154],[-3.046,.877,.331,.33],[-2.144,.794,.245,.237]],red,.676*s);
   pod.band(-2.53,-2.291,ivory);
   exhaust(m,-4.101,.84,.681*s,.202);
   m.oval([-.364,-.593,.806*s],[2.968,.263,.295],red,paint,24);
   for(const x of [-2.406,2.406]){
     m.rod([x,-.454,.561*s],[x,-1.069,.931*s],.076,steel);

   }
   beacon(m,[-3.037,1.042,.931*s],s);
 }
 for(const [x,y,d] of [[-3.231,2.622,1],[1.119,2.107,-1]]){
   const tower=m.wing([[.653,x-1.02,x+1.393,0,.49],[y-.531,x-.476,x+.476,0,.282],[y-.25,x-.25,x+.18,0,.15]],1,red,true);
   tower.band(y-.513,y-.353,white);
   m.rod([x,y-.687,0],[x,y,0],.107,steel);
   m.oval([x,y,0],[.339,.153,.334],ink);
   propeller(w,[x,y,0],3.341,3,'y',false,w.group,d);
 }
 const p=[1.845,.572,-1.433];
 m.rod([1.845,.572,-.321],p,.126,steel);
 m.oval(p,[.236,.19,.252],red);
 const cable=w.joint('Suspended winch',p),drum=w.joint('Hoist cable',[0,0,0],cable.node),lifeline=w.joint('Flotation collar',[0,0,0],cable.node);
 drum.rod([0,0,0],[0,-1,0],.024,carbon,rubber);
 lifeline.ring([0,-.376,0],.327,.085,scarlet,rubber,'z');
 for(const s of sides)for(const k of sides)lifeline.oval([s*.229,-.376+.229*k,0],[.099,.099,.091],white,rubber);
 w.updates.push(({t,steer,stroke,grounded,gearDown})=>{
   cable.node.rotation.set(.13*steer+.03*sin(t*3),0,-.119-.08*sin(t*2.303));
   drum.node.scale.y=.234+3.319*stroke*(grounded?.193:1-.807*gearDown);
   lifeline.node.position.y=-drum.node.scale.y;
   lifeline.node.rotation.y=.413*sin(2.1*t);
 });
 return w.finish(seat,[11.09,4.433,6.75],[-1.074,.631,0]);
}
function cells(m,sample,count,columns=4){
 for(let i=0;i<count;i++)for(let j=0;j<columns;j++){
   const c=[0x103b88,0x142864,0x1e419c,0x2457c7][(i+7*j)%4];
   m.grid(2,4,(u,v)=>sample((i+.024+.952*u)/count,(j+.024+.952*v)/columns),c,metal);
 }
}
function solar(w){
 const m=w.joint('Heliotrope'),seat=[1.608,.27,0,.712],sun=0xffba1b;
 const fus=m.hull([[-4.037,.218,.038,.038],[-3.421,.211,.092,.086],[-1.221,.078,.176,.189],[.614,-.043,.301,.322],[1.33,-.092,.391,.392],[2.257,-.087,.312,.372],[3.441,.119,.029,.039]],white);
 fus.band(2.773,3.42,sun);cockpit(m,seat,sun);
 const fin=m.wing([[.114,-4.055,-2.683,0,.069],[1.345,-4.27,-3.697,0,.029]],1,white,true);
 fin.band(1.081,1.327,sun);
 for(const s of sides){
   stripe(m,fus,-3.911,3.34,s,u=>1.547+.282*cos(8*u),.315,ink);
   const wing=m.wing([[0,-1.374,.673,.181,.104],[3,-1.299,.55,.357,.102],[5.224,-1.221,.453,.514,.081]],s,white);
   cells(m,(u,v)=>wing(.047+5.123*u,.054+.9*v,.015),15,5);
   const ext=w.joint('Sliding solar array',[-.422,.512,s*5.214]);
   const edge=ext.wing([[0,-.812,.831,0,.074],[2.933,-.675,.692,.314,.053],[3.414,-.636,.529,.576,.031]],s,white);
   edge.band(3.064,3.39,sun);beacon(ext,edge(3.371,.483),s);
   cells(ext,(u,v)=>edge(.03+2.948*u,.049+.887*v,.012),10,4);
   w.updates.push(({stroke,steer,climb})=>{
     ext.node.scale.z=.348+.652*stroke;
     ext.node.rotation.x=.103*steer-s*(.048*climb+.06*stroke);
   });
   const tail=m.wing([[0,-4.284,-3.286,1.264,.046],[1.871,-4.138,-3.629,1.384,.031]],s,white);
   cells(m,(u,v)=>tail(.046+1.771*u,.077+.838*v,.011),7,2);
   for(const d of [1.689,4.186]){
     const y=.061*d-.023,z=d*s;
     m.rod([0,y,z],[0,y+.251,z],.065,steel);
     m.oval([.176,y,z],[.756,.153,.155],white);
     m.oval([.927,y,z],[.18,.118,.117],sun);
     propeller(w,[.889,y,z],.771,2,'x',false,w.group,s);
   }
 }
 return w.finish(seat,[7.78,2.27,17.29],[-.44,.392,0]);
}

function capsule(w){
 const m=w.joint('Return capsule'),seat=[.188,1.177,0,.874],copper=0xb46a3c;
 const body=m.hull([[-2.537,0,.301,.301],[-2.448,0,1.208,1.208],[-2.159,0,1.662,1.662],[-1.967,0,1.788,1.788],[-1.616,0,1.787,1.787],[.282,0,1.159,1.159],[1.92,0,.687,.687],[2.247,0,.51,.51],[2.324,0,.196,.196]],white);
 body.band(-2.515,-1.896,carbon,0,TAU,.032);body.band(-1.958,-1.783,copper,0,TAU,.037);
 body.band(-1.741,-1.553,scarlet);body.band(1.677,2.413,ink);
 skinSeams(m,body,[-1.34,-.731,.826,1.513],18);
 for(let j=0;j<18;j++){
   const a=j*TAU/18;
   body.stripe(-1.492,1.541,()=>a,.016,steel,.014,metal);
   if(j%3===1)body.band(-.82,-.061,ink,a-.134,a+.134,.04);
   m.oval(body(-1.21,a,.029),[.099,.087,.086],j%6?steel:scarlet,metal);
 }
 m.rod([2.175,0,0],[2.531,0,0],.483,steel,metal,.427,32);
 m.ring([2.543,0,0],.439,.056,rim);
 m.rod([2.539,0,0],[2.566,0,0],.379,ink,rubber,.379,32);
 for(const s of sides){
   const p=body(.683,s*1.469,.047);
   m.oval(p,[.273,.273,.097],ink);m.ring(p,.251,.036,rim,metal,'z');
   m.oval([.661,p[1],p[2]+s*.057],[.211,.211,.056],0x356583,metal);
   code(m,'03',(a,b)=>[-.369+a*s,.644+b,(1.249-.393*b-.331*a*s)*s],.267,ink);
   const q=w.joint('Reentry parachute',[-2.511,.365,.582*s]);
   canopy(q,1.632,3.737,0xf0441f);
   w.updates.push(({stroke,steer,t})=>{
     const length=limit(stroke*2.34);
     const reef=limit((stroke-.36)*1.5625);
     const width=.051*length+.946*reef*reef*(3-2*reef);
     q.node.visible=length>.005;
     q.node.rotation.set(.089*sin(t*1.48+s),(.304+.088*reef)*s+.057*steer,-.321-.058*sin(t*2.476+s),'YZX');
     q.node.scale.set(length,width,width);
   });
 }
 cockpit(m,seat,scarlet);
 return w.finish(seat,[7.81,5.076,6.779],[0,.395,0]);
}
// Four vertical engines share the landing frame with telescopic hydraulic
// footpads. The horizontal propulsion system is only active on deorbit.
function landingEngines(w,m,disc){
 const height=disc?1.68:3.23,cyan=disc?0x6ffff3:0x42b8ff;
 const legs=w.joint('Landing legs'),pads=w.joint('Landing shoes');
 for(const side of sides)for(const sign of sides){
   const fore=sign>0;
   const x=disc?sign*1.507:fore?2.453:-4.334;
   const z=side*(disc?1.507:fore?.638:3.178);
   const y=disc?-.467:fore?-.476:-.839;
   const bell=w.joint('Vertical descent motor',[x,y,z]);
   bell.node.rotation.z=PI/2;
   const length=disc?.413:.554,r=disc?.226:.294;
   bell.rod([-.107,0,0],[.23,0,0],r*.91,steel,metal,r*1.144,28);
   bell.rod([-.24,0,0],[-.088,0,0],r*.647,brass,metal,r*.72,26);
   exhaust(bell,-length,0,0,r);
   thrust(w,-length-.02,0,0,r,cyan,r*18,3,bell.node);
   const X=x+sign*(disc?.474:.741),Z=z+(disc?.474*side:0);
   const top=disc?-.232:fore?-.374:-.791;
   m.rod([X,top+.149,Z],[X,top-.179,Z],.203,steel,metal,.154,22);
   m.ring([X,top-.152,Z],.161,.025,brass,metal,'y');
   const foot=[X+(disc?.097:.367)*sign,-height+.104,Z+(disc?.097:.464)*side];
   const a=[X,top-.069,Z];
   const along=k=>foot.map((v,i)=>lerp(a[i],v,k));
   legs.rod(a,along(.63),.126,steel,metal,.099,16);
   legs.rod(along(.58),along(.641),.124,brass);
   legs.rod(along(.64),foot,.068,rim,metal,.068,16);
   legs.rod([X-sign*.225,top+.08,Z-side*.186],along(.73),.051,steel);
   legs.rod([X+sign*.192,top+.08,Z-side*.128],along(.393),.043,steel);
   const [fx,,fz]=foot;
   pads.rod([fx,0,fz],[fx,.077,fz],.337,carbon,rubber,.317,20);
   pads.rod([fx,.076,fz],[fx,.161,fz],.322,steel,metal,.147,20);
   pads.ring([fx,.08,fz],.288,.031,brass,metal,'y');
 }
 w.updates.push(({gearDown})=>{
   legs.node.visible=pads.node.visible=gearDown>.006;
   legs.node.scale.y=gearDown;
   pads.node.position.y=-height*gearDown;
 });
}
function starliner(w){
 const m=w.joint('Luminous packet'),seat=[3.664,.817,0,.839],cyan=0x29ddfc,marine=0x153155;
 const body=m.hull([[-5.709,.128,.411,.412],[-4.454,.114,.719,.897],[-1.731,.003,.654,.802],[.931,.021,.793,.98],[2.628,.084,.949,1.151],[4.193,.024,.693,.997],[5.759,-.179,.323,.54],[6.444,-.213,.029,.032]],ivory);
 body.band(-5.606,6.091,marine,1.828,TAU-1.828,.029);
 body.band(5.498,6.439,brass,0,TAU,.04,metal);
 skinSeams(m,body,[-4.721,-1.643,.941,4.454]);cockpit(m,seat,cyan);
 exhaust(m,-5.972,.146,0,.452);thrust(w,-6.003,.146,0,.455,cyan,3.706);
 for(const s of sides){
   stripe(m,body,-5.193,5.868,s,u=>1.708+.112*sin(PI*u),.129,brass,.056);
   stripe(m,body,-5.193,5.47,s,u=>.873-.246*cos(TAU*u),.049,marine,.036);
   cabins(m,body,-4.283,3.883,22,s,.101,marine,1.36);
   const foil=m.wing([[.446,-2.066,3.107,-.16,.176],[1.736,-3.63,1.307,-.322,.129],[2.857,-4.348,-1.915,-.535,.113],[3.216,-4.448,-2.773,-.432,.068]],s,ivory);
   foil.band(.867,2.884,marine,.368,.742);foil.band(.851,3.182,brass,.747,.798);
   const pod=m.hull([[-5.833,-.415,.323,.314],[-4.651,-.427,.525,.514],[-2.17,-.389,.441,.434],[.343,-.26,.226,.229],[1.316,-.101,.026,.025]],marine,3.178*s);
   pod.band(-5.344,-5.166,brass);pod.band(-1.175,.621,ivory);
   pod.band(.457,1.22,brass,0,TAU,.025);
   pod.stripe(-5.006,.278,()=>s*1.49,.29,cyan,.035,lamps);
   exhaust(m,-6.122,-.414,3.189*s,.398);thrust(w,-6.16,-.414,3.189*s,.411,cyan,4.082,1);
   for(const x of [-2.863,-2.357])m.rod([x,-.317,2.755*s],[x,-.396,3.185*s],.157,rim);
 }
 const halo=w.joint('Jump field');
 for(const s of sides){
   const q=w.joint('Rotating field generator',[-2.629+.244*s,0,0]);
   q.ring([0,0,0],2.734,.156,marine,paint,'x',72);
   q.ring([.079*s,0,0],2.669,.082,brass,metal,'x',72);
   for(let i=0;i<28;i++){
     const a=TAU*i/28;
     q.box([0,2.768*cos(a),2.768*sin(a)],[.384,.187,.331],rim,metal);
     q.box([.196*s,2.768*cos(a),2.768*sin(a)],[.027,.163,.177],cyan,lamps);
   }
   w.updates.push(({t,stroke,returnFlight:r})=>{
     const tm=r?.entered?r.entryClock:t
     const u=Math.max(0,r?.contactAge||0)
     q.node.rotation.x=s*((tm-u)*.244+stroke*2.186+(r?.entered?.94:0)*(tm-u)+1.184*(1-Math.exp(-u)))
   });
 }
 for(let j=0;j<5;j++)halo.ring([-2.571+.213*(j-2),0,0],2.631-.036*j,.051,cyan,flame,'x',72);
 halo.grid(22,48,(u,v)=>[-2.628-u*9.668,(2.625-.677*u)*cos(TAU*v),(2.625-.677*u)*sin(TAU*v)],cyan,plume,false,u=>(1-u)**2*.452);
 w.updates.push(({t,stroke})=>{
   halo.node.visible=stroke>.001;halo.node.scale.x=.025+1.032*stroke;halo.node.position.x=-2.628*(1-halo.node.scale.x);
   halo.node.rotation.x=t*4.5;
 });
 landingEngines(w,m,false);
 return w.finish(seat,[12.64,6.079,7.468],[.14,0,0]);
}
function probe(w){
 const m=w.joint('Surveyor'),seat=[1.238,.759,0,.778],gold=0xf0a63e;
 m.rod([-1.64,0,0],[.751,0,0],1.02,gold,metal,1.02,8);
 for(let j=0;j<8;j++){
   const a=j*PI/4;
   m.rod([-1.671,cos(a),sin(a)],[.747,cos(a),sin(a)],.051,rim);
   for(let k=0;k<4;k++){
     const x=-1.552+.566*k;
     m.grid(6,7,(u,v)=>{
       const b=lerp(a,a+PI/4,v),r=1.028+.024*sin(12*u+cos(18*v));
       return [x+.52*u,cos(b)*r,sin(b)*r];
     },(x,y,z,i)=>i%3===0?0xfcb341:0xc88932,metal);
   }
 }
 for(const x of [-1.643,-.588,.723])m.ring([x,0,0],1.024,.065,steel,metal,'x',16);
 const bow=m.hull([[.572,0,.765,.731],[1.208,0,.797,.723],[2.234,-.067,.419,.574],[2.942,-.126,.164,.157]],white);
 bow.band(1.849,2.009,ink);cockpit(m,seat,gold);
 m.rod([-2.683,0,0],[-1.583,0,0],.186,steel);
 const dish=w.joint('Tracking dish',[-2.226,0,0]);
 const parabolic=(u,v)=>[-.814*u*u,1.874*u*cos(TAU*v),1.874*u*sin(TAU*v)];
 dish.grid(22,54,parabolic,white);dish.ring([-.814,0,0],1.874,.058,rim,metal,'x',72);
 for(let j=0;j<16;j++){
   dish.tube(row(13,u=>parabolic(u,j/16)),.019,steel,metal,15);
   if(j%4===0)dish.rod(parabolic(1,j/16),[-1.684,0,0],.027,steel);
 }
 dish.rod([-1.914,0,0],[-1.559,0,0],.128,gold);
 for(const s of sides){
   const hinge=w.joint('Array hinge',[0,0,.97*s]);
   const panel=w.joint('Folding cells',[0,0,-.97*s],hinge.node)
   w.updates.push(({returnFlight:r})=>{
     const stow=r?limit((r.elapsed-(r.returnStart??r.elapsed-9))/9):0
     hinge.node.rotation.y=-s*1.531*stow*(2-stow)
     hinge.node.scale.z=1-.729*stow
   })
   const z=s*3.161;
   panel.rod([-.053,0,.765*s],[-.053,0,5.243*s],.087,steel);
   panel.box([-.053,.079,z],[2.127,.081,4.05],rim,metal);
   for(const face of sides)cells(panel,(u,v)=>[-1.058+v*2.015,.079+.046*face,s*(1.181+3.951*u)],15,6);
   for(const d of [1.222,3.154,5.131])panel.box([-.053,.079,s*d],[2.126,.144,.054],brass,metal);
   const boom=w.joint('Spectrometer booms',[.001,.063,.936*s]);
   boom.node.rotation.x=.596*s;
   boom.rod([0,0,0],[2.046,0,3.737*s],.061,brass,metal,.031);
   for(let j=0;j<8;j++)boom.rod([.255*j,0,.462*j*s],[.255*j+.078,0,(.462*j+.131)*s],.078,rim,metal);
   boom.oval([2.046,0,3.737*s],[.18,.176,.177],gold);
   beacon(boom,[2.105,-.105,3.812*s],s);
   w.updates.push(({stroke,steer,returnFlight:r})=>{
     boom.node.scale.setScalar(r?.021:.24+.76*stroke);boom.node.rotation.x=s*(.724+.117*steer);
   });
 }
 w.updates.push(({stroke,t,steer})=>dish.node.rotation.set(t*.138,.293*steer+.433*stroke,-.104+.313*stroke));
 return w.finish(seat,[7.21,4.99,10.59],[-.642,-.275,0]);
}
function sailship(w){
 const m=w.joint('Light weaver'),seat=[1.671,.422,0,.822],teal=0x067b8c,gold=0xeeb044;
 const hull=m.hull([[-4.685,.38,.028,.022],[-3.451,.161,.151,.149],[-.639,.014,.389,.433],[.487,0,.463,.496],[1.374,-.027,.474,.546],[2.475,-.062,.31,.367],[3.803,.059,.094,.137],[4.291,.242,.021,.013]],teal);
 hull.band(-4.62,-3.532,gold);hull.band(3.116,4.276,gold);cockpit(m,seat,gold,true);
 for(const x of [-1.151,-.638,-.076])hull.band(x,x+.146,gold,0,TAU,.023,metal);
 for(const s of sides)stripe(m,hull,-3.571,3.312,s,t=>1.487+.431*sin(2.5*PI*t),.368,ivory);
 // Four tensioned membranes bow aft between carbon spars. Each is attached
 // at two sliding tips and a common keel, leaving the forward helm clear.
 const silk=[0x4bc5d3,0xfdd889,0x78a1ec,0xff8b6a,0xfcf3db];
 for(const s of sides)for(const side of sides){
   const sail=w.joint('Photon sail',[-.722,.026,0]);
   const point=(u,v)=>{
     const r=u*(1-.041*sin(PI*v)),fold=sin(PI*v)*sin(u*PI);
     return [-1.313*u-.943*fold+.083*sin(v*29+3*u)*fold,side*(.084+r*3.872*(1-v)),s*(.092+5.139*r*v)];
   };
   for(let j=0;j<9;j++)sail.grid(18,6,(u,v)=>point(.068+.932*u,(j+.018+.963*v)/9),silk[(j+3+(side===s?0:2))%5],metal);
   for(let j=0;j<=9;j++)sail.tube(row(13,u=>point(u,j/9)),j===0||j===9?.054:.013,j===0||j===9?gold:rim,metal,18);
   sail.tube(row(22,u=>point(1,u)),.029,ivory,paint,22);
   for(const k of [0,1]){
     const p=point(1,k);sail.rod([-.392,0,0],p,.042,steel);
     sail.oval(p,[.118,.106,.122],gold);beacon(sail,[p[0]+.107,p[1],p[2]],s,.07);
   }
   w.updates.push(({t,steer,stroke,climb,returnFlight:r})=>{
     const furl=r?limit((r.elapsed-(r.returnStart??r.elapsed-15))/14):0
     const d=lerp(.548+.452*stroke,.081,furl*(2-furl));
     sail.node.scale.set(1.226-.314*stroke+.024*sin(t*2.1),d,d);
     sail.node.rotation.set(.047*sin(.629*t),steer*.263,.132*climb);
   });
 }
 return w.finish(seat,[9.07,8.21,10.79],[-.206,.088,0]);
}
function interceptor(w){
 const m=w.joint('Periapsis'),seat=[1.611,.554,0,.781],red=0xb60f2f,black=0x23202b,cyan=0x68f5ff;
 const fus=m.hull([[-4.587,0,.244,.449],[-3.329,0,.54,.838],[-1.106,-.075,.606,.989],[.593,.036,.582,.634],[2.113,.066,.439,.521],[3.793,-.139,.236,.272],[5.252,-.232,.024,.033]],black);
 fus.band(3.516,5.231,red);fus.band(3.286,3.461,white);skinSeams(m,fus,[-2.099,.386,2.976]);cockpit(m,seat,red);
 for(const s of sides){
   stripe(m,fus,-3.733,4.462,s,u=>1.566-.565*cos(5*u),.417,red);
   stripe(m,fus,-3.385,3.528,s,u=>1.862-.565*cos(5*u),.076,cyan);
   const pod=m.hull([[-4.126,0,.384,.421],[-3.122,0,.486,.492],[-1.941,0,.483,.486],[.376,0,.327,.324],[1.047,0,.051,.119]],red,1.008*s);
   pod.band(-3.941,-3.377,steel);pod.band(-.341,.021,ivory);
   exhaust(m,-4.466,0,1.011*s,.459);thrust(w,-4.517,0,1.011*s,.486,cyan,4.21,1);
   for(const k of sides){
     const wing=w.joint('Scissor foil',[-1.797,.253*k,1.117*s]);
     const blade=wing.wing([[0,-1.728,1.584,0,.136],[1.019,-1.509,1.974,0,.096],[2.634,.716,2.83,0,.077],[3.923,2.865,3.542,0,.045],[4.19,3.498,3.624,0,.008]],s,k>0?red:steel);
     blade.band(.336,4.016,black,.034,.337);blade.band(1.216,3.736,white,.765,.836);
     blade.seam(.986,3.429,.429);
     wing.tube(row(18,u=>blade(1.231+2.631*u,.376,.011)),.027,cyan,lamps);
     wing.rod([1.65,0,3.728*s],[4.378,0,3.728*s],.112,black,paint,.048);
     wing.oval([4.41,0,3.728*s],[.098,.067,.067],cyan,lamps);
     w.updates.push(({stroke,brake,steer,climb,returnFlight:r})=>{
       if(r?.entered){
         const spread=limit((520-(r.airSpeed||0))/291),fold=limit((r.filmTime||0)/2.19)
         stroke=spread*(1-fold*fold*(3-2*fold))
         brake=r.brakePanel||0
       }
       wing.node.rotation.set(-s*k*(.081+.398*stroke+.112*brake)+.122*steer,-s*(.622-.595*stroke),.113*climb,'YXZ');
     });
   }
 }
 exhaust(m,-4.861,0,0,.389);thrust(w,-4.91,0,0,.412,0xff4c68,3.228);
 return w.finish(seat,[10.25,5.32,13.57],[.211,0,0]);
}
function saucer(w){
 const m=w.joint('Aurora disc'),seat=[.143,1.022,0,.931],aqua=0x53ffe1,purple=0x603990;
 const profile=[[0,1.017],[.945,.932],[1.688,.666],[2.479,.478],[3.681,.229],[4.089,.037],[4.087,-.08],[3.656,-.243],[2.458,-.519],[1.701,-.661],[1.421,-.827],[.931,-.988],[0,-1.028]];
 const disk=w.joint('Rotating torus');
 const shell=(i,u,v)=>{
   const r=lerp(profile[i][0],profile[i+1][0],u),h=lerp(profile[i][1],profile[i+1][1],u);
   return [r*cos(v*TAU),h,r*sin(v*TAU)];
 };
 for(let j=0;j<profile.length-1;j++)disk.grid(3,80,(u,v)=>shell(j,u,v),[steel,ink,steel,rim,purple,ink,purple,steel,rim,ink,purple,steel][j],metal);
 for(const [r,y,c,f] of [[3.69,.228,steel,metal],[4.064,.043,aqua,lamps],[4.071,-.069,aqua,lamps],[2.458,-.539,brass,metal],[1.719,.677,aqua,lamps],[.819,-1.045,aqua,lamps]])disk.ring([0,y,0],r,.049,c,f,'y',96);
 for(let j=0;j<36;j++){
   const a=TAU*j/36,at=(r,h)=>[cos(a)*r,h,sin(a)*r];
   disk.rod(at(1.681,.671),at(3.668,.219),.031,steel);
   disk.oval(at(3.076,.351),[.171,.083,.171],ink,paint,10);
   disk.oval(at(3.076,.402),[.111,.074,.111],j%3?aqua:0xc276ff,lamps,10);
   disk.oval(at(3.381,-.309),[.127,.067,.127],aqua,lamps,10);
   if(j%2===0)disk.oval(at(1.286,.794),[.124,.104,.129],aqua,lamps,12);
 }
 cockpit(m,seat,aqua);
 m.ring([0,.945,0],1.106,.07,rim,metal,'y',64);
 m.grid(52,14,(u,v)=>{
   const a=(u-.5)*TAU;
   return [1.162*cos(a)*cos(PI*.5*v),.903+.968*sin(PI*.5*v),1.162*sin(a)*cos(PI*.5*v)];
 },0x67cde1,glass);
 const beam=w.joint('Tractor beam',[0,-.982,0]);
 for(const d of [.71,1.426,2.193])beam.grid(19,52,(u,v)=>{
   const r=.641+(d-.641)*u;
   return [r*cos(TAU*v),-5.817*u,r*sin(TAU*v)];
 },aqua,plume,false,u=>.586*(1-u)**1.5);
 const rings=Array.from({length:5},(_,j)=>{
   const q=w.joint('Collector wave',[0,0,0],beam.node);q.ring([0,0,0],1,.016,aqua,flame,'y',42);
   return q.node;
 });
 w.updates.push(({t,steer,stroke,returnFlight:r})=>{
   const age=Math.max(0,r?.contactAge||0)
   disk.node.rotation.y=r?.entered?.74*(r.entryClock-age+1-Math.exp(-age)):.45*t+.072*steer;
   if(r?.entered)stroke=limit(r.landingBurn*1.64)*limit((144-r.height)/117)
   beam.node.visible=stroke>.001;beam.node.scale.y=r?.entered?Math.min(1,(r.height+1.48)/5.817)*stroke:.013+.987*stroke;
   for(let j=0;j<5;j++){
     const u=(.2*j+1-(.553*t)%1)%1,r=.671+u*1.122;
     rings[j].position.y=-4.122*u;rings[j].scale.set(r,.048+sin(PI*u),r);
   }
 });
 landingEngines(w,m,true);
 return w.finish(seat,[8.327,4.27,8.327],[0,.195,0]);
}

// The fast jets have distinct lofts. The faceted shoulder, inlet ramp,
// dielectric panels and forward cabin are sampled from those surfaces.
// A slanted quadrilateral inlet with a recessed fan screen and a rolled lip.
function intake(m,s,x,y,z,r,c){
 const p=(i,j,inset=0)=>{
   const v=lerp(-1,1,j),d=lerp(.354,.609,j);
   return [x+r*(.387*v+.213*i-.427*inset),y+r*v*.629,
     s*(z+(2*i-1)*d*r*(1-.16*inset))];
 };
 m.grid(4,4,(u,v)=>p(u,v,.057),0x060c14,rubber);
 for(const k of [0,1]){
   m.grid(4,6,(u,v)=>p(k,v,.06+u*1.689),c);
   m.grid(4,6,(u,v)=>p(v,k,.06+u*1.689),c);
   m.rod(p(k,0),p(k,1),r*.045,rim);
   m.rod(p(0,k),p(1,k),r*.046,steel);
 }
 for(let j=1;j<7;j++)m.rod(p(.127,j/7,.021),p(.89,j/7,.021),r*.012,0x283440,paint);
}
function radarSeam(m,wing,d1,d2,k,col,zags=4){
 const n=zags*2,points=row(n,(v,i)=>wing(lerp(d1,d2,v),k+(i%2?.023:-.013),.014));
 for(let i=0;i<n;i++)m.rod(points[i],points[i+1],.0121,col,paint,.0121,5);
}
function insignia(m,w,d,k,r,s,carrier){
 const point=(a,b,h)=>w(d+b*r,k+a*.162,h);
 if(carrier){
   // A five-point star and the paired bars of a naval service insignia.
   for(let j=0;j<10;j++){
     const corner=i=>{
       const a=TAU*i/10,v=i%2?.336:.891;
       return [v*cos(a),v*sin(a)];
     };
     const [x,y]=corner(j),[a,b]=corner(j+1);
     m.grid(2,2,(u,v)=>point(u*lerp(x,a,v),u*lerp(y,b,v),.033),0xc41e28);
   }
   for(const sign of sides)m.grid(1,3,(u,v)=>point((u-.5)*.281,sign*(.336+v*1.017),.022),0xc41e28);
 }else{
   m.grid(3,28,(u,v)=>point(u*.877*cos(v*TAU),u*sin(v*TAU),.019),0x23303f);
   for(let j=0;j<5;j++){
     const a=j*TAU/5;
     m.grid(1,2,(u,v)=>point(.662*u*cos(a)+.13*v,.76*u*sin(a)+.104*v,.03),0x8b949e);
   }
   for(const sign of sides)m.grid(1,3,(u,v)=>point((u-.49)*.411,sign*(.777+v*.865),.021),ink);
 }
}
function j35(w){
 const m=w.joint('Carrier demonstrator 35'),seat=[2.719,.552,0,.755];
 const ice=0x8797a7,pearl=0xabb4ba,edge=0x485769,low=0x63707d;
 const fus=m.hull([[-5.664,.097,.161,.371],[-4.668,.139,.331,.744],[-3.554,.093,.361,.934],[-1.92,.071,.451,1.123],[.375,.061,.562,.918],[1.685,.085,.587,.779],[2.685,.072,.476,.653],[3.492,.019,.417,.553],[4.541,-.044,.314,.433],[5.564,-.094,.179,.238],[6.537,-.173,.007,.005]],ice,0,paint,48);
 fus.band(4.672,6.534,edge);fus.band(4.594,4.649,pearl);fus.band(-4.482,-4.173,low);
 fus.band(-4.916,4.536,low,1.956,TAU-1.956,.017);
 skinSeams(m,fus,[-3.285,.299,1.621,3.911],12);
 cockpit(m,seat,edge);
 m.rod([6.269,-.155,0],[6.763,-.189,0],.029,steel,metal,.007);
 m.oval([-.154,.578,0],[1.851,.147,.411],ice,paint,27);
 m.oval([-2.342,.439,0],[.829,.103,.153],low,paint,18);
 for(const s of sides){
   const z=.729*s;
   stripe(m,fus,-1.117,5.447,s,t=>1.524+.158*t,.063,edge);
   stripe(m,fus,-.863,4.401,s,t=>1.446+.162*t,.059,pearl);
   // Two full-length engine tunnels leave a shallow valley in the spine.
   const duct=m.hull([[-5.312,-.067,.456,.464],[-4.281,-.018,.552,.564],[-2.339,-.029,.584,.614],[-.314,-.093,.549,.613],[1.253,-.132,.477,.554],[1.893,-.123,.267,.282]],ice,z);
   duct.band(-5.254,-4.89,steel,0,TAU,.011,metal);duct.band(-4.851,-4.667,edge);
   duct.band(-4.408,1.461,low,2.047,4.236,.011);
   intake(m,s,1.74,-.169,1.042,.677,ice);
   const strake=m.wing([[.319,-5.013,3.956,.038,.119],[.873,-4.634,2.933,.084,.142],[1.344,-4.393,1.989,.08,.113],[1.666,-3.198,1.337,.059,.092]],s,ice);
   strake.band(.567,1.581,pearl,.833,.918);strake.seam(.695,1.526,.791);
   const inner=m.wing([[.974,-3.87,1.819,.05,.139],[1.712,-3.044,1.312,.044,.136],[2.881,-2.683,.031,.038,.104]],s,ice);
   inner.band(1.048,2.878,pearl,.879,1);inner.band(1.706,2.867,edge,.041,.072);
   radarSeam(m,inner,1.446,2.874,.734,low);
   inner.seam(1.707,2.877,.217);
   for(const x of [-2.312,-1.271,-.327]){
     m.rod([x,.044,s*2.789],[x,.044,s*2.977],.124,edge,paint);
     m.rod([x,.044,s*2.878],[x,.044,s*2.911],.133,rim);
   }
   const inboard=w.joint('Carrier flaperon',[-2.451,.048,s*1.738]);
   inboard.wing([[0,-.649,.048,0,.052],[1.105,-.297,.03,-.015,.037]],s,edge);
   w.updates.push(({flaps,steer,speedBrake})=>{
     inboard.node.rotation.z=.48*flaps-.191*s*steer-.24*speedBrake;
   });
   const fold=w.joint('Carrier wing hinge',[0,.04,s*2.879]);
   const outer=fold.wing([[0,-2.686,.029,0,.099],[1.477,-2.611,-1.673,.054,.062],[1.78,-2.667,-2.033,.071,.048],[1.884,-2.715,-2.294,.073,.016]],s,ice);
   outer.band(.021,1.775,pearl,.883,1);outer.band(.021,1.74,edge,.042,.072);
   outer.band(1.602,1.783,edge);outer.band(1.429,1.517,pearl);
   outer.seam(.037,1.712,.229);radarSeam(fold,outer,.119,1.191,.753,low,3);
   insignia(fold,outer,.64,.494,.317,s,true);beacon(fold,outer(1.842,.732,.021),s);
   fold.rod([-3.017,.079,1.832*s],[-1.945,.079,1.832*s],.045,edge);
   w.updates.push(({stroke,steer})=>fold.node.rotation.x=-s*1.462*stroke+.021*steer*(1-stroke));
   const stab=w.joint('Stabilator',[-4.773,-.033,1.044*s]);
   const tail=stab.wing([[0,-1.539,1.755,0,.104],[1.726,-.984,.467,-.106,.064],[2.421,-.658,-.218,-.186,.021]],s,ice);
   tail.band(.143,2.384,pearl,.862,1);tail.seam(.184,2.243,.169);
   w.updates.push(({climb,steer,brake})=>stab.node.rotation.z=.217*climb+.204*s*steer+.201*brake);
   const rud=m.wing([[.048,-5.432,-2.083,.983*s,.127],[.572,-5.334,-2.849,1.193*s,.091],[1.946,-5.529,-4.514,1.802*s,.037],[2.059,-5.477,-4.643,1.846*s,.018]],1,ice,true);
   rud.band(.612,2.051,edge,.858,1);rud.band(1.951,2.045,scarlet);rud.band(1.807,1.883,ivory);rud.seam(.591,1.876,.191);
   code(m,'35',(x,y)=>[-4.57+x*s,1.297+y,s*(1.587+.438*y)],.341,ink);
   code(m,'35',(x,y)=>[2.898+x*s,.027+y,s*(.645-.117*x*s)],.224,ink);
   exhaust(m,-5.683,-.049,z,.513);
   thrust(w,-5.761,-.049,z,.526,0x6cb1ff,2.923);
 }
 // Deck cable and shank share the exact same local contact point.
 const anchor=[-3.98,-.428,0],hook=w.joint('Arrestor shank',anchor),hookPoint=[0,0,0];
 m.box([-4.617,-.327,0],[1.683,.201,.238],edge);
 m.rod([anchor[0],anchor[1],-.197],[anchor[0],anchor[1],.197],.113,steel);
 hook.rod([0,0,0],[-2.051,0,0],.071,steel,metal,.043);
 for(let j=0;j<6;j++){
   const x=-.21-.293*j;
   hook.rod([x,0,0],[x-.288,0,0],.075-.004*j,j%2?ivory:ink,paint,.073-.004*j);
 }
 hook.tube([[-1.951,0,0],[-2.113,.017,0],[-2.211,.019,0],[-2.191,-.043,0],[-2.072,-.067,0]],.041,ink,metal,13);
 hook.rod([-2.211,-.039,-.065],[-2.211,-.039,.065],.03,rim);
 w.updates.push(({deck})=>{
   const a=.688*limit(deck?.hook??0);
   hook.node.rotation.z=a;
   hookPoint[0]=anchor[0]-2.211*cos(a)+.039*sin(a);
   hookPoint[1]=anchor[1]-2.211*sin(a)-.039*cos(a);
 });
 return {...w.finish(seat,[13.157,3.912,9.54],[.199,.281,0]),hookPoint};
}
function liftFan(w,m){
 const origin=[.201,.673,0];
 const duct=w.joint('Lift fan well',origin);
 duct.rod([0,-.027,0],[0,.016,0],.766,carbon,rubber,.766,48);
 duct.ring([0,.037,0],.724,.041,steel,metal,'y',56);
 const fan=w.joint('Vertical fan rotor',[0,.072,0],duct.node);
 for(let i=0;i<21;i++){
   const theta=i*TAU/21;
   fan.grid(7,4,(u,v)=>{
     const a=theta-.58*u*u+v*.257,r=.133+.55*u;
     return [cos(a)*r,.045*v-.018*u,sin(a)*r];
   },i%2?steel:rim,metal);
 }
 fan.oval([0,.029,0],[.183,.098,.183],edgeTone,metal);
 const door=w.joint('Fan intake door',[-.697,.694,0]);
 const cover=(u,v,h)=>{
   const z=(2*v-1)*.837;
   return [u*(1.833-.222*z*z),.035*sin(u*PI)-.087*z*z+h,z];
 };
 door.grid(15,12,(u,v)=>cover(u,v,.061),0x657282);
 door.grid(15,12,(u,v)=>cover(u,v,-.025),0x313e49);
 for(const i of [0,1]){
   door.grid(12,1,(u,v)=>cover(u,i,-.025+.086*v),steel);
   door.grid(12,1,(u,v)=>cover(i,u,-.025+.086*v),steel);
   door.rod(cover(.014,i,-.044),cover(.941,i,-.044),.041,steel);
 }
 for(let j=1;j<6;j++)door.tube(row(9,v=>cover(j/6,v,-.035)),.028,rim,metal,11);
 door.ring([.944,-.061,0],.625,.052,steel,metal,'y',44);
 m.rod([-.692,.698,-.903],[-.692,.698,.903],.071,ink);
 for(const s of sides){
   const gate=w.joint('Auxiliary louvre',[.192,.433,.88*s]);
   for(let i=0;i<4;i++)gate.box([.23*i-.433,0,.194*s],[.206,.049,.371],0x616d7c);
   const vent=w.joint('Lower outlet door',[.181,-.696,.73*s]);
   vent.box([0,0,-.364*s],[1.471,.073,.742],edgeTone);
   vent.box([0,.051,-.364*s],[1.324,.038,.624],ink);
   w.updates.push(({stroke})=>{
     gate.node.rotation.x=-s*(.023+1.153*stroke);
     vent.node.rotation.x=-s*1.395*stroke;
   });
 }
 const wash=w.joint('Fan downwash',[.137,-.738,0]);
 for(let i=0;i<3;i++)wash.grid(10,32,(u,v)=>{
   const a=TAU*v,r=.396+.114*i+u*.311;
   return [r*cos(a),-3.001*u,r*sin(a)];
 },0xc9ecff,cone,false,(u,v)=>.514*(1-u)**2*(1+.46*sin(v*12*TAU)));
 w.updates.push(({t,phase,stroke})=>{
   duct.node.visible=stroke>.047;
   fan.node.rotation.y=phase;
   door.node.rotation.z=1.406*stroke;
   wash.node.visible=stroke>.09;wash.node.rotation.y=t*1.468;wash.node.scale.y=stroke+.001;
 });
}
const edgeTone=0x414d5b;
function f35(w){
 const m=w.joint('Lift demonstrator 35B'),seat=[2.246,.64,0,.766];
 const main=0x5c6879,panels=0x8b96a1,low=0x46525f;
 const fus=m.hull([[-4.672,.035,.598,.651],[-3.443,0,.713,.972],[-1.491,0,.734,1.167],[.001,-.032,.701,1.135],[1.254,-.012,.71,.977],[2.334,.015,.619,.787],[3.427,-.045,.471,.656],[4.569,-.167,.348,.463],[5.248,-.214,.207,.276],[5.891,-.248,.012,.019]],main,0,paint,52);
 fus.band(-4.479,4.198,low,2.074,TAU-2.074,.022);
 fus.band(4.153,5.885,edgeTone);fus.band(4.087,4.154,panels);
 fus.band(-4.557,-4.179,edgeTone);skinSeams(m,fus,[-3.541,-1.514,1.245,3.761],15);
 cockpit(m,seat,low);
 m.oval([3.409,-.493,0],[.5,.215,.323],ink);
 m.oval([3.733,-.549,0],[.168,.123,.232],0x385068,metal);
 m.oval([-2.239,.671,0],[1.554,.159,.394],main,paint,21);
 liftFan(w,m);
 for(const s of sides){
   stripe(m,fus,-3.949,4.948,s,t=>1.435+.272*t,.104,panels);
   stripe(m,fus,-3.94,4.907,s,t=>1.563+.267*t,.067,ink);
   const duct=m.hull([[-4.399,.018,.139,.261],[-3.541,-.032,.297,.408],[-2.531,-.137,.418,.532],[.067,-.123,.524,.571],[1.515,-.166,.472,.437],[1.982,-.133,.148,.239]],main,.868*s);
   duct.band(-3.137,1.534,low,1.955,TAU-1.955,.028);
   intake(m,s,1.924,-.158,1.176,.628,main);
   m.oval([2.037,-.196,.741*s],[.563,.309,.168],main);
   // Flush, saw-tooth edged panels follow the shoulders of the short wing.
   const strake=m.wing([[.643,-4.717,3.588,.097,.147],[1.012,-4.759,2.747,.106,.133],[1.519,-4.823,1.837,.066,.127],[1.896,-2.478,1.079,.044,.092]],s,main);
   strake.band(.757,1.51,panels,.843,.884);strake.seam(.889,1.464,.533);
   const wing=m.wing([[1.061,-3.081,1.641,.021,.164],[1.756,-2.864,1.109,.057,.128],[3.863,-2.473,-1.024,.119,.086],[4.439,-2.325,-1.59,.126,.041]],s,main);
   wing.band(1.206,4.419,panels,.891,1);wing.band(1.213,4.401,low,.022,.166);
   wing.band(4.337,4.428,panels);wing.seam(1.733,4.398,.211);
   radarSeam(m,wing,1.419,4.36,.824,panels,6);
   radarSeam(m,wing,1.757,4.31,.264,panels,5);
   insignia(m,wing,3.148,.55,.312,s,false);
   m.rod([-2.436,.126,4.414*s],[-1.359,.126,4.414*s],.065,low,paint,.049);
   beacon(m,wing(4.411,.743),s);
   for(let i=0;i<6;i++){
     const p=wing(1.887+.048*i,.431,.007);
     m.rod(p,[p[0]+.382,p[1]+.014,p[2]],.018,ink,paint);
   }
   const tail=w.joint('Pitch control',[-4.663,.043,1.087*s]);
   const foil=tail.wing([[0,-1.217,1.639,0,.108],[1.962,-.861,.172,-.198,.052],[2.37,-.829,-.113,-.282,.028]],s,main);
   foil.band(.183,2.35,panels,.929,1);
   radarSeam(tail,foil,.103,2.267,.176,panels);
   w.updates.push(({stroke,brake,climb,steer})=>tail.node.rotation.z=.278*climb+.121*steer*s+.29*stroke+.116*brake);
   const rud=m.wing([[.112,-5.161,-1.844,1.204*s,.119],[.892,-5.419,-2.937,1.537*s,.082],[1.877,-5.539,-4.119,1.998*s,.044],[2.034,-5.463,-4.331,2.071*s,.018]],1,main,true);
   rud.band(.903,2.028,low,.014,.143);rud.band(1.799,1.861,panels);rud.band(1.873,2.01,edgeTone);
   rud.seam(.389,1.916,.193);
   code(m,'35',(x,y)=>[-4.509+x*s,1.314+y,s*(1.827+.463*y)],.368,pearlTone);
   code(m,'07',(x,y)=>[2.953+x*s,.02+y,s*(.725-.11*x*s)],.214,ink);
 }
 // Swivel the entire aft display pod. The two sleeves stay concentric
 // around its bearing while the outlet moves from level to vertical.
 m.oval([-4.642,-.012,0],[.657,.63,.633],low,metal,24);
 const pod=w.joint('Variable attitude outlet',[-4.695,-.034,0]);
 pod.rod([-.919,0,0],[0,0,0],.581,edgeTone,metal,.63,36);
 for(let j=0;j<6;j++)pod.ring([-.159*j,0,0],.639-.009*j,.037,steel);
 exhaust(pod,-1.127,0,0,.625);
 thrust(w,-1.195,0,0,.641,0x74adff,3.881,0,pod.node);
 w.updates.push(({stroke})=>pod.node.rotation.z=1.555*stroke);
 return w.finish(seat,[11.816,3.899,8.998],[0,.236,0]);
}
const pearlTone=0xb4c5d5;

const builders={j35,f35,plane,jet,heli,shuttle,rocket,starship,balloon,blimp,glider,biplane,floatplane,airliner,cargojet,tiltrotor,autogyro,canard,flyingwing,rescue,solar,capsule,starliner,probe,sailship,interceptor,saucer};
export function airFleet(id){
 const craft=builders[id];
 if(!craft)throw new RangeError('Unknown aircraft '+id);
 const w=workshop();w.group.name=id;
 return craft(w);
}

// Reuse the same surfaces, moving gear and seat envelope in the military hangar.
export {workshop, cockpit, beacon, code, skinSeams, exhaust, thrust, propeller, wheels, intake, radarSeam, insignia, j35, f35}
