// A reversible banked path crosses the balustrade above its highest lantern.
// All local camera poses are relative to the tire contact point, not the sea.
import {sin,cos,mix,smooth,clamp,windowAt,PI} from './model.js';
const blend=(a,b,u)=>a.map((v,i)=>mix(v,b[i],u));
const fit=(fov,k)=>Math.min(115,360/PI*Math.atan(Math.tan(fov*PI/360)*Math.max(1,k)));
const offset=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>v.map(n=>n/Math.hypot(...v));

// Two-subject tracking keeps both the rider and the animal in the frame.
// Take the bisector of their view directions so that parallax is preserved.
function rendezvous(frame,pass,amount,aspect,film){
 if(amount<=0)return;
 const {x,z,y}=frame,{age,centerX,centerZ}=pass;
 const crest=windowAt(.58,2.5,3.1,4.74,age);
 const focus=[centerX-x+(age-2.8)*1.74,-9.23-y+7.43*crest,centerZ-z+.42*(2.8-age)];
 const polar=Math.atan2(focus[0],focus[2]);
 const bearing=polar-(film?.852:.922)*mix(.65,1,smooth(.42,2.31,age));
 const radius=film?7.14+1.19*smooth(3.23,5.5,age):7.42;
 const portrait=1-smooth(.49,1.28,aspect);
 const cam=[-radius*sin(bearing),mix(2.81,1.73,crest)+.93*portrait+.65*smooth(3.25,5,age),-radius*cos(bearing)];
 const a=norm(offset([.09,1.37,0],cam)),b=norm(offset(focus,cam));
 const direction=norm(blend(a,b,.446));
 direction[1]+=.033*crest;
 const wide=1.+.36*(1.-smooth(6.,15.,Math.hypot(focus[2],focus[0])));
 const aim=cam.map((v,i)=>v+direction[i]*radius);
 frame.cam=blend(frame.cam,cam,amount);
 frame.at=blend(frame.at,aim,amount);
 frame.fov=mix(frame.fov,fit((film?55.95:55.8)+1.7*(1-crest),wide*Math.max(1.,1.41/aspect)),amount);
 frame.roll=mix(frame.roll,.037*sin((age-1)*1.14),amount);
 frame.aperture=mix(frame.aperture,.064,amount);
 frame.look=mix(frame.look,-.39+.078*cos(2*age),amount);
 frame.joy+=.27*crest*amount;
}
function trajectory(frame,u,returning,altitude,lateral,climb,energy){
 const {t}=frame,pm=returning?-1:1;
 const away=smooth(.157,.944,u),lift=smooth(.095,.37,u),drop=smooth(.358,1,u);
 const across=windowAt(.136,.36,.61,.929,u);
 const tilt=windowAt(.102,.198,.249,.451,u)*.246-windowAt(.36,.53,.819,.993,u)*.338;
 const flight=smooth(.044,.216,u);
 const power=flight*Math.max(1.-smooth(.32,.7,u),energy*(1.-.51*drop*(1.-smooth(.54,1.7,altitude))));
 const beat=sin(t*5.55)*power,offset=cos(t*5.55)*power;
 frame.flight=flight;frame.beat=beat;frame.offset=offset;frame.progress=u;
 frame.z=mix(frame.z||0,13.8+lateral,away);
 frame.y=3.28*lift-(13.28-altitude)*drop+
    (.127*sin(t*2.31)+.072*cos(t*3.23)-.127*beat)*lift*(.71+.29*smooth(.45,1.15,altitude));
 frame.pitch=pm*tilt+.032*offset*flight+.041*climb*drop;
 frame.yaw=(frame.yaw||0)-pm*.704*across;
 frame.lean=(frame.lean||0)+pm*(.248*windowAt(.09,.242,.338,.56,u)-.236*windowAt(.49,.65,.83,.97,u))+.066*sin(1.12*t)*flight;
 frame.open=Math.max(frame.open,smooth(0,.19,u));
 frame.look=(frame.look||0)-.086*across*pm;
 // Wheels coast while the crank relaxes in flight.
 frame.liftShadow=smooth(0,.58,frame.y);
 frame.skim=drop*(1.-smooth(.39,1.45,altitude));
}
export function skyRide(frame,q,aspect){
 const u=q.route||0;
 if(u<=0)return frame;
 const altitude=q.height??.72;
 trajectory(frame,u,!q.air,altitude,q.lane||0,q.vertical||0,q.stroke??0);
 const k=smooth(.014,.282,u),follow=(1-frame.watch)*k;
 const a=q.angle+.142*sin(q.t*.51)+(q.manual?0:.19);
 const elev=q.tilt+.107+.193*windowAt(.13,.3,.67,.973,u);
 const h=q.dist*(1.46+.49*smooth(9,66,altitude))+.8*windowAt(.1,.34,.63,.98,u);
 const chase=[h*sin(a)*cos(elev),1.32+h*sin(elev),-h*cos(a)*cos(elev)];
 frame.cam=blend(frame.cam,chase,follow);
 frame.at=blend(frame.at,[.182,1.33,0],follow);
 frame.fov=mix(frame.fov,fit(q.fov*.991+7*smooth(12,60,altitude),1.15/aspect),follow);
 frame.roll=mix(frame.roll,-.26*frame.lean,follow);
 frame.aperture=mix(frame.aperture,.164,follow);
 if(q.pass){
   const pass={...q.pass,age:q.t-q.pass.start};
   frame.pass=pass;
   const weight=windowAt(.05,1.74,4.98,7.16,pass.age)*smooth(.763,.997,u)*(1-frame.watch)*(q.direct??1);
   rendezvous(frame,pass,weight,aspect,false);
 }
 return frame;
}
export const movieBreach=31.35;
export function skyFilm(frame,aspect){
 const {t}=frame;
 if(t<28.5||t>=41.5)return frame;
 const u=clamp((t-29.59)/3.39)-clamp((t-36.84)/4.12);
 const age=t-movieBreach;
 const pass={age,centerX:188,centerZ:29.7};
 const glide=windowAt(31.3,32.29,36.23,37.61,t);
 const altitude=.43+1.34*windowAt(33.05,34.51,35.45,36.67,t);
 trajectory(frame,u,t>=36.84,altitude,0,0,1-.946*glide);
 if(age>=0&&age<=9)frame.pass=pass;
 if(t<32.19){
   const f=smooth(28.63,31.76,t),d=3.92+3.05*f;
   const a=.617+1.42*f;
   frame.cam=[d*sin(a),1.29+.9*f+1.91*windowAt(29.46,30.56,30.81,32.2,t),-d*cos(a)];
   frame.at=[.09,1.29,0];frame.fov=fit(48.8,(.83+.477*frame.open)/aspect);
   frame.aperture=.71-.55*f;frame.roll=-.043*sin(f*PI);
 }else if(t<36.92){
   rendezvous(frame,pass,1,aspect,true);
   // Drift back from the spray on impact.
   const j=.031*windowAt(4.58,4.74,4.87,5.54,age);
   frame.cam[1]+=j*sin(48*t);frame.roll+=j*.33*cos(39*t);
 }else{
   const p=smooth(36.92,41.68,t);
   frame.cam=blend([-6.94,3.06,2.084],[-24.8,15.63,3.65],p);
   frame.at=blend([2.8,1.44,2.14],[-6.1,1.2,13.53],p);
   frame.fov=fit(54+7*p,1.03/aspect);frame.roll=.031*sin(PI*p);frame.aperture=.167;
 }
 return frame;
}
