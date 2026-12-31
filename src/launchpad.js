import {buildSteps} from './regionPrep.js';
// Cape launch complex. The spin axis of the umbilical carrier is local Y.
// Local +X points away from the launch vehicle into the service tower.
import {launchDistrict,launchRoads,inlandWorks} from './launchDistrict.js'
import {basin,shelter,groundDetail} from './rangeTerrain.js'
import {localCeiling,groundBlend,terrain,groundRings,chopMap,landGrain} from './groundBlend.js'
import * as T from 'three';
import {group,PI,tau,cos,sin,smooth,seedRandom,V} from './model.js';
import {builder,fieldSteps,label,fBm} from './expeditionArt.js';
import {plate,preparePlates} from './topography.js';


const ash=0x626e78,dark=0x253341,iron=0x384652,frost=0xe0e6e4,bone=0xece6d3,
      zinc=0x9caaac,rust=0xae351e,fire=0xec4e24,gold=0xfcb736,teal=0x206e82,
      black=0x16191f,base=-3.85,sea=-5.9,red=new T.Color(5.8,.072,.009),white=new T.Color(3.3,2.54,1.73);
const sides=[-1,1];
function oval(b,c,x,y,z,r,h=r,w=r){
  b.add(new T.SphereGeometry(1,24,12),c,new T.Matrix4().makeScale(r,h,w).setPosition(x,y,z));
}
function ring(b,c,x,y,z,r,t,n=36){
  b.add(new T.TorusGeometry(r,t,5,n),c,new T.Matrix4().makeRotationX(PI/2).setPosition(x,y,z));
}
function tube(b,c,r,points){
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),points.length*3,r,7),c);
}
function pipe(b,c,x,y,z,h,r,r2=r,n=16,caps=true){b.rod(c,[x,y,z],[x,y+h,z],r,r2,n,caps)}
function fence(b,a,d,n,h=.85,c=gold){
  const at=(u,v)=>[a[0]+(d[0]-a[0])*u,a[1]+(d[1]-a[1])*u+v,a[2]+(d[2]-a[2])*u];
  for(let j=0;j<=n;j++)b.rod(c,at(j/n,0),at(j/n,h),.024,.024,5);
  for(const y of [h*.51,h])b.rod(c,at(0,y),at(1,y),.026,.026,6);
}
function buildStand(root,m,tick){
  const b=builder(root,m.steel),s=builder(root,m.deck),e=builder(root,m.light,false);
  // The mount is open all the way through to a refractory-lined flame trench.
  for(const side of sides){
    s.box(ash,side*3.93,-2.03,0,2.45,3.65,10.47);
    s.box(iron,side*2.61,-2,0,.28,3.65,10.58);
    b.box(dark,side*4.73,-.57,0,1.16,1.05,10.5);
    for(const j of sides){
      const x=side*4.33,z=j*5.23;
      b.box(iron,x,-2.31,z,1.14,2.96,.24);
      b.box(black,x,-2.41,z*1.019,.9,1.95,.11);
      for(let k=0;k<9;k++)b.box(ash,x,-3.2+k*.2,z*1.036,.855,.083,.113,.24);
      for(const i of [-1,0,1])b.rod(zinc,[side*3.84,-1.05,3.46*i],[side*5.74,-.22,3.46*i+j*1.09],.106);
      fence(b,[side*5.87,-.01,j*1.4],[side*5.87,-.01,j*5.58],4);
      b.box(black,side*4.16,-.213,j*5.759,3.53,.39,.035);
      for(let k=-4;k<=4;k++)b.box(gold,side*4.16+k*.365,-.218,j*5.79,.19,.405,.027,0,0,-.43);
      e.box(white,side*5.64,-.112,j*5.816,.18,.083,.047);
    }
    b.box(iron,side*4.13,-.218,0,3.77,.396,11.5);
    b.box(ash,side*4.128,-.041,0,3.767,.082,11.49);
    for(let j=-6;j<=6;j++){
      b.box(zinc,side*5.458,-.341,j*.887,1.34,.58,.136);
      b.box(gold,side*5.581,.014,j*.887,.186,.019,.658);
    }
    for(let k=0;k<3;k++){
      const x=side*(5.46+k*.23),y=-1.25-k*.27;
      b.rod([zinc,rust,bone][k],[x,y,-5.43],[x,y,5.43],.11);
      for(let j=-3;j<=3;j++)b.rod(iron,[x,y,j*1.62],[x,y,j*1.62+.084],.14);
    }
    b.box(iron,0,-.29,side*4.01,4.55,.54,3.47);
    b.box(ash,0,-.034,side*4.014,4.55,.066,3.464);
    for(let k=0;k<12;k++)b.box(dark,0,-.31,side*(2.38+k*.28),4.64,.59,.09);
    b.box(zinc,0,-.3,side*5.762,4.59,.581,.055);
    for(let k=-8;k<=8;k++)b.box(iron,k*.26,-.31,side*5.798,.124,.362,.024,0,0,.28);
    s.box(iron,side*2.65,-3.37,0,.653,1.03,28);
    b.box(zinc,side*2.65,-2.84,0,.697,.075,27.98);
    for(const j of sides)b.rod(ash,[side*2.2,-3.51,j*13.87],[side*2.2,-3.51,j*4.15],.21);
  }
  s.box(black,0,-3.764,0,4.995,.204,27.9);
  for(let i=-18;i<=18;i++)s.box(i%3?0x272b2a:0x414345,0,-3.73+1.72*Math.exp(-i*i*.026),i*.55,4.657,.39,.58,.19*Math.sign(i));
  const annulus=new T.RingGeometry(2.105,3.31,72);
  b.add(annulus,dark,new T.Matrix4().makeRotationX(-PI/2).setPosition(0,.018,0));
  pipe(b,black,0,-1.06,0,1.046,2.11,2.105,72,false);
  for(let i=0;i<48;i++){
    const a=i*tau/48,at=(r,h)=>[r*cos(a),h,r*sin(a)];
    b.box(i%2?ash:iron,...at(2.342,.039),.419,.046,.291,0,-a);
    b.box(i%2?gold:black,...at(3.143,.031),.158,.019,.41,0,-a);
    pipe(b,zinc,...at(2.45,.059),.043,.051,.051,6);
    if(i%2===0)b.rod(zinc,at(2.284,.09),at(2.044,.065),.052,.035,7,true);
  }
  ring(b,ash,0,.048,0,2.11,.065,72);ring(b,rust,0,.087,0,2.646,.055,72);
  // Four independent hold-down shoes fold outwards into the exhaust deck.
  for(let j=0;j<4;j++){
    const a=j*PI/2+PI*.25,g=group(root);g.rotation.y=a;
    const u=builder(g,m.deck);
    u.box(iron,3.083,.29,0,1.371,.528,.94);
    for(const q of sides)u.box(zinc,2.94,.571,q*.38,.54,.76,.144);
    u.rod(black,[2.89,.862,-.484],[2.89,.862,.484],.174,.174,12,true);
    u.done();
    const hinge=group(g,2.89,.862,0),v=builder(hinge,m.steel);
    for(const q of sides){
      v.rod(rust,[0,0,q*.278],[-.58,1.048,q*.278],.175,.112,7);
      v.rod(fire,[0,0,q*.278],[.085,.892,q*.278],.109,.077,7);
      v.box(gold,-.265,.918,q*.278,.702,.191,.16,0,0,-.22);
    }
    v.rod(black,[-.7,1,-.2],[-.7,1,.2],.113);
    v.box(iron,-.793,1.075,0,.482,.392,.797);v.box(zinc,-1.018,1.111,0,.138,.313,.723);
    v.done();
    tick.push((t,w,clock,id)=>{
      const radius=id==='rocket'?.626:id==='starship'?-.58:0;
      g.position.set(radius*cos(a),0,-radius*sin(a));
      hinge.rotation.z=-1.33*smooth(-.13,.61,t);
    });
  }
  b.done();s.done();e.done();
}

function carrier(root,m,tick){
  const g=group(root);g.rotation.y=-.567;
  tick.push((t,w,clock,id)=>g.scale.y=id==='shuttle'?1:id==='starship'?1.26:1.194);
  const b=builder(g,m.steel),e=builder(g,m.light,false),r=builder(g,m.flash,false);
  const X=8.14,W=2.074,H=26.88;
  b.box(ash,X,-2.182,0,5.79,3.397,6.027);
  b.box(iron,X,-.264,0,5.788,.51,6.026);
  b.box(zinc,X,.017,0,5.903,.094,6.086);
  // Service lift, cable trays, liquid lines and the overhead hammerhead crane.
  b.box(iron,X+.648,13.22,.44,1.819,H,2.546);
  b.box(black,X+.513,13.22,-.89,.887,H,.115);
  for(let j=0;j<5;j++){
    const x=X-1.563+j*.272;
    pipe(b,[bone,frost,ash,rust,zinc][j],x,0,-1.235,H-.61,.104,.104,10);
    for(let i=0;i<10;i++)pipe(b,i%2?frost:iron,x,i*2.61+.36,-1.235,.086,.131,.131,8);
  }
  for(let k=0;k<9;k++){
    const y=k*2.94;
    b.box(iron,X,y+.026,0,4.47,.263,4.516);
    b.box(k%3?zinc:fire,X,y+.112,-2.29,4.58,.165,.132);
    b.box(frost,X+.712,y+1.39,-.89,1.604,2.294,.081);
    b.box(ash,X+.712,y+1.854,-.98,1.324,.588,.117);
    b.box(iron,X+.712,y+1.313,-.982,.036,2.288,.113);
    e.box(white,X+.642,y+2.631,-1.095,.651,.068,.113);
    fence(b,[X-W,y+.163,-2.21],[X+W,y+.163,-2.21],5,.683);
    for(const s of sides){
      const x=X+s*W;
      b.box(k>6?rust:ash,x,y+1.474,-W,.308,2.966,.316);
      b.box(k>6?rust:ash,x,y+1.474,W,.308,2.966,.316);
      for(const u of sides){
        b.rod(k>6?fire:zinc,[x,y+.145,W*u],[X,y+2.837,W*u],.094,.094,5);
        b.rod(ash,[x,y+.15,W*u],[x,y+2.82,0],.095,.095,5);
        b.box(k>6?fire:zinc,x,y+.183,W*u,.373,.365,.389);
      }
      if(k%2===0)e.box(white,x,y+.38,-W-.22,.194,.101,.068);
    }
    const x=X+W+.586,u=k%2?1:-1;
    for(let j=0;j<14;j++)b.box(zinc,x,y+.226+j*.21,(j-6.5)*u*.24,.919,.07,.271);
    for(const side of sides){
      const x1=x+.424*side,p=[x1,y+.123,-1.744*u],q=[x1,y+3.064,1.744*u];
      b.rod(iron,p,q,.091,.091,5);
      if(side===1)fence(b,p,q,4,.79);
      b.box(ash,x,y+.059,1.914*side,1.341,.18,.755);
    }
  }
  b.box(iron,X,H-.195,0,5.53,.531,5.687);
  for(const s of sides){
    fence(b,[X-2.656,H+.071,2.74*s],[X+2.656,H+.071,2.74*s],7);
    fence(b,[X+2.657*s,H+.071,-2.74],[X+2.657*s,H+.071,2.74],7);
    b.box(frost,X+s*1.593,H+.756,-1.47,.962,1.124,1.477);
    ring(b,ash,X+s*1.593,H+1.343,-1.47,.327,.043);
    r.gem(red,X+2.65*s,H+1.153,-2.735,.108,.196,.108);
  }
  pipe(b,zinc,X,H,0,2.042,.78,.78);
  pipe(b,rust,X,H+1.528,0,.223,.956);
  for(const z of [-.432,.432]){
    b.box(gold,X+1.14,H+2.12,z,9.076,.172,.156);
    b.box(gold,X+1.14,H+2.95,z,9.076,.128,.151);
    for(let j=0;j<12;j++){
      const x=X-3.37+j*.75;
      b.rod(gold,[x,H+2.534+(j%2?-.385:.385),z],[x+.75,H+2.534-(j%2?-.385:.385),z],.065);
    }
  }
  b.box(ash,X-2.885,H+2.472,0,1.269,1.298,1.186);
  for(const z of [-.162,.162])pipe(b,dark,X+5.37,H-1.192,z,3.265,.022);
  b.box(gold,X+5.367,H-1.136,0,.364,.536,.482);
  pipe(b,ash,X-.94,H+2.98,0,4.492,.182,.041);
  r.gem(red,X-.94,H+7.47,0,.118,.198,.118);
  b.box(iron,X,23.317,-2.43,4.05,1.541,.133);
  label(g,'LC   07',X,23.317,-2.519,3.97,1.398,'#ffefd0','#1a3948',PI);
  b.done();e.done();r.done();
  for(const [k,y,contact] of [[0,4.94,1.84],[1,10.052,1.58],[2,20.247,1.03],[3,24.1,1.19]]){
    const x=5.795,L=x-contact-.168,h=group(g,x,y,0),arm=builder(h,m.steel);
    const post=builder(g,m.steel);
    post.box(iron,x+.193,y-.196,0,1.144,1.452,1.85);
    pipe(post,zinc,x,y-1.35,0,2.69,.337);
    for(const t of [-1.21,-.84,.88,1.16])pipe(post,rust,x,y+t,0,.14,.425);
    post.done();
    arm.box(ash,-L*.5,0,0,L,.128,1.357);
    for(const sign of sides){
      const z=sign*.642;
      arm.box(k===2?fire:rust,-L*.5,-.569,z,L,.163,.125);
      arm.box(frost,-L*.5,-.046,z,L,.152,.125);
      fence(arm,[0,.066,z],[-L,.066,z],6,.729);
      for(let i=0;i<8;i++)arm.rod(zinc,[-L*i/8,i%2?-.07:-.56,z],[-L*(i+1)/8,i%2?-.56:-.07,z],.053);
      arm.rod(fire,[-.04,-1.151,z],[-L*.81,-.551,z],.081);
      tube(arm,sign>0?iron:bone,.088,[[0,-.19,z*.62],[-1,-.39,z*.57],[-L*.849,-.41,z*.57],[-L,-.19,z*.58]]);
    }
    arm.box(dark,-L,.004,0,.336,.866,1.091);
    arm.box(gold,-L+.057,.095,-.622,.381,.473,.193);
    for(const q of sides)arm.rod(frost,[-L+.048,.127,q*.228],[-L-.202,.127,q*.228],.137,.163,12,true);
    arm.done();
    if(k===3){
      arm.box(frost,-L*.63,.51,0,L*.73,1.072,1.382);
      for(const dir of sides){
        for(let i=0;i<5;i++)arm.box(dark,-L*.354-.616*i,.617,.697*dir,.44,.368,.037);
        arm.box(fire,-L*.616,.144,.709*dir,L*.72,.125,.036);
      }
      arm.box(iron,-L+.06,.55,0,.16,1.108,1.456);
    }
    tick.push((t,w,clock,id)=>{
      h.visible=k!==3||id==='rocket';
      const open=k===3?smooth(-4.8,-1.1,t):smooth(-.39-k*.23,.96-k*.31,t);
      h.rotation.y=1.461*open;
      const reach=id==='shuttle'?contact:id==='rocket'?(k===0?2.31:k===3?1.19:1.04):1.26;
      h.scale.x=(x-reach-.19)/L*(1-.184*smooth(-.785-k*.23,-.104,t));
    });
  }
  // Opposed trussed handling arms on the tall steel tower. Swing each
  // clear of the grid fins before the heavy booster leaves the mount.
  for(const side of sides){
    const hinge=group(g,5.86,13.4,side*1.825);
    const arm=builder(hinge,m.steel);
    pipe(arm,iron,0,-.98,0,2.32,.457,.457,18,true);
    for(const y of [-.32,.293])for(const z of [-.236,.236])
      arm.rod(iron,[-7.62,y,z],[0,y,z],.092,.114,6);
    for(let j=0;j<12;j++){
      const x=-.635*j;
      for(const z of [-.232,.232]){
        arm.rod(zinc,[x,-.301,z],[x-.635,.28,z],.048);
        arm.rod(zinc,[x,.28,z],[x-.635,-.301,z],.048);
      }
      arm.box(j%2?black:gold,x-.314,.361,0,.627,.083,.55);
    }
    arm.box(zinc,-5.94,-.043,-.34*side,2.17,.42,.263);
    arm.box(rust,-5.94,-.043,-.482*side,2.19,.316,.073);
    arm.done();
    tick.push((t,w,clock,id)=>{
      hinge.visible=id==='starship';
      hinge.rotation.y=side*1.165*smooth(-4.84,-.64,t);
    });
  }
}

function utilities(root,m,tick){
  const g=group(root,0,base,0),b=builder(g,m.steel,false),e=builder(g,m.light,false),r=builder(g,m.flash,false);
  // Deluge water reserve, annular maintenance catwalk and feed manifold.
  const x=-34,z=17;
  pipe(b,ash,x,0,z,.522,5.4,5.17,28);
  pipe(b,frost,x,0,z,18.951,1.84,1.339,26);
  for(let j=0;j<8;j++){
    const at=(h,i=j)=>[x+4.236*cos(i*PI/4),h,z+4.236*sin(i*PI/4)];
    b.rod(zinc,at(.22),at(18),.149);
    for(let k=0;k<4;k++){
      b.rod(ash,at(4.32*k+.51),at(k*4.32+4.8,j+1),.049);
      b.rod(zinc,at(k*4.32+4.81),at(k*4.32+4.81,j+1),.094);
    }
  }
  oval(b,frost,x,19.17,z,5.248,2.04);
  pipe(b,bone,x,19.21,z,4.512,5.24,5.24,40);
  pipe(b,teal,x,20.08,z,1.64,5.297,5.297,40);
  pipe(b,frost,x,23.73,z,.857,5.293,.892,40);
  pipe(b,zinc,x,24.593,z,.667,.465);
  for(const h of [18.921,19.41,20.016,21.807,23.687])ring(b,ash,x,h,z,5.264,.081);
  for(const h of [18.691,19.595])ring(b,zinc,x,h,z,5.787,.054);
  for(let j=0;j<26;j++){
    const a=tau*j/26,u=x+5.796*cos(a),v=z+5.796*sin(a);
    b.rod(zinc,[u,18.641,v],[u,19.61,v],.041);
    b.rod(zinc,[u,18.662,v],[x+4.811*cos(a),18.252,z+4.811*sin(a)],.061);
  }
  r.gem(red,x,25.326,z,.171,.254,.171);
  label(g,'H₂O',x,20.899,z-5.316,3.07,1.434,'#dcedf4','#206e82',PI);
  // Insulated oxidiser tank farm.
  for(let i=0;i<4;i++){
    const u=23.5+5.93*i,v=6.25,h=[8.64,11.4,9.126,6.6][i];
    pipe(b,ash,u,.04,v,.543,2.942);
    pipe(b,bone,u,.559,v,h,2.431,2.431,26);
    oval(b,bone,u,h+.56,v,2.432,1.13);
    for(const y of [.74,h-1,h+.42])ring(b,ash,u,y,v,2.444,.059);
    pipe(b,i===2?fire:teal,u,h-.861,v,.628,2.462,2.462,26);
    for(let k=0;k<2;k++)pipe(b,zinc,u-.38+k*.76,.5,v-2.495,h+.1,.056);
    for(let k=0;k<h*2.8;k++)b.rod(zinc,[u-.4,.6+k*.36,v-2.5],[u+.4,.6+k*.36,v-2.5],.03);
    tube(b,frost,.161,[[u+.988,h+1,v],[u+1.239,h+1.32,v-1],[u+1.33,h+.79,v-2.52],[u+1.355,1.61,v-2.772],[u+1.357,1.36,v-4.58]]);
  }
  for(let i=0;i<4;i++){
    const y=.751+i*.398;
    tube(b,[ash,bone,frost,rust][i],.142,[[43,y,1.44],[18,y,1.44],[12,y,1.44],[10.41,y,1.41],[8.66,y,.39],[7.71,y,-3.67],[6.75,y,-4.973],[5.784,y,-5.074]]);
    tube(b,[zinc,frost,iron,bone][i],.137,[[x+2.37,y,z],[x+4.704,y,z],[x+5.872,y,16.2],[-27.45,y,12.13],[-27.46,y,10],[-26.21,y,9.45],[-7.83,y,9.45],[-6.77,y,8.86],[-5.85,y,4.86]]);
    for(let j=0;j<9;j++){
      const u=12+j*3.73;
      b.rod(iron,[u,y,1.44],[u+.153,y,1.44],.211);
      if(i===0)b.box(ash,u,1,1.473,.14,2.161,.631);
      b.rod(ash,[-25+j*2.154,y,9.45],[-24.89+j*2.154,y,9.45],.19);
      if(i===0)b.box(ash,-25+j*2.154,1,9.45,.12,2.14,.651);
    }
  }
  // Lightning protection masts, suspended conductors and floodlight banks.
  const poles=[[11.35,14,40.34],[-19,14,40.72],[-29,-14.4,28.64],[22,-12.3,31.41]];
  for(const [i,[u,v,h]] of poles.entries()){
    const at=(y,a)=>[u+(1.49-.037*y)*cos(a),y,v+(1.49-.037*y)*sin(a)];
    for(let j=0;j<3;j++){
      const a=tau*j/3;
      b.rod(zinc,at(.14,a),at(h,a),.156,.071);
      pipe(b,ash,...at(.035,a),.805,.456,.311,7);
      for(let k=0;k<12;k++){
        const p=k*h/12,q=(k+1)*h/12,u=a+tau/3;
        b.rod(k>9?rust:ash,at(p,a),at(q,u),.051,.051,5);
        b.rod(k>9?fire:zinc,at(q,a),at(q,u),.063,.063,5);
      }
    }
    pipe(b,bone,u,h,v,3.582,.181,.055);
    pipe(b,fire,u,h+2.96,v,.441,.096);
    r.gem(red,u,h+3.581,v,.146,.263,.146);
    const [a,c,l]=poles[(i+1)%4];
    for(let k=0;k<15;k++){
      const pt=t=>[u+(a-u)*t,h+2.871+(l-h)*t-1.223*sin(PI*t),v+(c-v)*t];
      b.rod(iron,pt(k/15),pt((k+1)/15),.023,.023,4);
    }
    b.box(iron,u,14,v-1.12,2.57,.906,.467);
    for(let k=-2;k<=2;k++)for(const s of sides)e.box(white,u+k*.477,14+s*.199,v-1.372,.38,.286,.061);
  }
  // Heavy tracked transporter parked off the flame trench.
  const tx=9.44,tz=-10.87;
  b.box(ash,tx,1.213,tz,8.147,.731,4.21);
  b.box(gold,tx,1.72,tz,8.566,.297,4.778);
  b.box(iron,tx,1.927,tz,7.823,.154,4.585);
  for(const i of sides)for(const j of sides){
    const x=tx+2.17*i,z=tz+j*1.97;
    b.box(black,x,.713,z,3.88,1.338,.871);
    for(let k=-2;k<=2;k++){
      const p=x+k*.711;
      b.rod(ash,[p,.661,z+j*.382],[p,.661,z+j*.486],.431,.431,10,true);
      b.rod(zinc,[p,.661,z+j*.495],[p,.661,z+j*.541],.267,.267,10,true);
    }
    for(let k=-6;k<=6;k++)b.box(ash,x+.304*k,.144,z,.24,.19,.98);
    b.box(gold,x,2.159,z,1.269,.383,.764);
    e.box(white,x+i*1.851,1.638,z,.211,.157,.816);
  }
  b.box(bone,tx-3.266,2.751,tz-.91,1.625,1.553,1.933);
  b.box(0x20384a,tx-3.266,2.964,tz-.91,1.669,.743,1.963);
  pipe(b,fire,tx-3.162,3.527,tz-.924,.161,.135);
  r.gem(red,tx-3.162,3.71,tz-.924,.119,.139,.119);
  // Tracking dish, independently azimuth driven.
  pipe(b,bone,-24,.05,-2,5.227,1.488,.731);
  const az=group(g,-24,5.36,-2),dish=group(az),a=builder(dish,m.steel,false);
  dish.rotation.x=-.932;
  for(let j=0;j<3;j++)a.rod(frost,[0,.146*j*j,0],[0,.146*(j+1)**2,0],.12+1.268*j,1.386+1.268*j,34);
  for(let i=0;i<8;i++){
    const u=i*PI/4;
    a.rod(ash,[0,-.33,0],[3.95*cos(u),1.311,3.95*sin(u)],.046);
    if(i%2)a.rod(iron,[3.95*cos(u),1.311,3.95*sin(u)],[0,2.456,0],.034);
  }
  pipe(a,rust,0,2.291,0,.362,.245);
  a.done();b.done();r.done();e.done();
  tick.push((t,w,clock)=>az.rotation.y=-.522+.449*sin(.421*clock));
}

function* coast(root,m,tick){
  const r=seedRandom(813117),b=builder(root,m.plain,false),e=builder(root,m.light,false);
  // Match the high-altitude chart: the coastline crosses +Z = 81 m,
  // inland is -Z. Retain the harbour detail near the pad, and broaden
  // the wavelength of the shore as the sample spacing grows.
  const coastZ=x=>{
    const far=smooth(350,1050,Math.abs(x))
    return 81+(1-far)*(22*sin(x*.018)+7*sin(x*.079)+29*fBm(x*.018,5))
             +far*(126*sin(x*.0012)+61*fBm(x*.001,5))
  };
  // A low estuary with a separate industrial city across the shipping channel.
  // Preserve the dense near-field mesh and stretch only the outer
  // samples. The previous 1.44 km square was visible from above.
  terrain(yield* groundRings(root,m.land,2.2,.036,(x,z)=>{
    const f=fBm(.019*x,.019*z),s=fBm(.059*x,.071*z),n=fBm(.173*x,.164*z);
    const edge=coastZ(x)-z;
    const dist=Math.hypot(x*.64,z);
    const far=smooth(83,273,dist),beach=smooth(-8,11,edge);
    const spine=.58+.36*cos(.018*x+.008*z)+.19*cos(x*.073-z*.049);
    const high=far*(47+sin(z*.016)*23)*(.45+spine+f+.17*s);
    const outside=smooth(122,398,dist)
    const ridge=56+55*fBm(x*.00064,z*.00073)+19*sin(z*.0012)
    const rugged=smooth(5,37+outside*175,edge)*(high*(1-outside)+outside*ridge)
    const longWave=fBm(x*.00078,z*.00095)
    const y=sea-3.4+beach*(5.11+.66*f+.25*s)+rugged;
    const c=new T.Color(0xc4ae7f).lerp(new T.Color(0x689052),smooth(1,9,edge));
    c.lerp(new T.Color(0x305241),smooth(3,16,rugged)).lerp(new T.Color(0x767268),smooth(38,80,rugged+14*s));
    c.multiplyScalar(1.26+(1-outside)*(.51*s+.41*f+.22*n))
    if(outside)c.lerp(new T.Color(0x68865a).multiplyScalar(1+.64*longWave),outside*.98);
    return [Math.min(y,base-.06+smooth(49,79,dist)*130),c,x*.041,(z+y*.65)*.038];
  }),13000,sea);
  // Across the bay: several ridges with a low saddle on the flight line.
  terrain(yield* fieldSteps(root,m.land,168,64,(u,v)=>{
    const x=(u-.5)*1150,z=94+v*388;
    const f=fBm(.018*x,.017*z),n=fBm(.058*x,.058*z),a=sin(x*.012)+.3*sin(.028*x+2);
    const depth=z-173-29*a-32*f;
    // Resolve broad saddles in geometry. The shelf is sampled about every
    // seven metres, so the remaining crags belong in albedo and bump detail.
    const folds=fBm(.006*x+.17*a,.007*z-.11*a)
    const spine=.5+.5*cos(.022*z-.34*a+.26*folds)
    const hi=16+29*spine+13*a+28*folds+10*f+1.2*n;
    const outline=1-Math.hypot((u-.5)*1.98,(v-.52)*2.09)
    const rim=smooth(.02,.28,outline+.085*f+.049*sin(x*.047))
             *smooth(0,.085,Math.min(u,1-u,v,1-v))
    const y=sea-6+rim*(smooth(-3,20,depth)*7+smooth(8,94,depth)*(11+hi));
    const c=new T.Color(0xab9c74).lerp(new T.Color(0x356158),smooth(1,11,depth));
    c.lerp(new T.Color(0x757777),smooth(18,79,y+n*53)).lerp(new T.Color(0xb5b8ae),smooth(91,121,y+n*18));
    return [x,y,z,c.multiplyScalar(1.16+.421*n+.31*f),x*.036,(z+y*.68)*.039];
  }),13000,sea);
  yield* groundRings(root,m.ocean,6.2,.056,(x,z)=>{
    const d=z-coastZ(x),n=fBm(x*.079,z*.091),a=fBm(x*.014,z*.015);
    const outside=smooth(120,540,Math.hypot(x,z));
    const c=new T.Color(0x61b2a5).lerp(new T.Color(0x146c85),smooth(0,64+62*outside,d+a*20));
    c.lerp(new T.Color(0x11466c),smooth(84,1580,d)).multiplyScalar(1.27+(.38*n+.46*a)*(1-outside)+outside*.3*fBm(x*.00057,z*.00079));
    return [sea+.169*n,c,x/86,z/92];
  });
  tick.push((t,w,clock)=>m.ocean.normalMap.offset.set(.007*clock,.016*clock));
  for(let j=0;j<127;j++){
    const x=-241+135*r(),z=132+59*r();
    const h=4+35*r()**3+17*Math.exp(-((x+169)**2)/375),w=3+r()*4.12,d=3+r()*5.67;
    b.box([ash,zinc,bone,0x5e7d88,0x657284][j%5],x,sea+h*.5,z,w,h,d);
    for(let k=0;k<h-3;k+=2.1)b.box(iron,x,sea+1.11+k,z-d*.5,w*.974,.692,.105);
    if(j%4===0)b.box(zinc,x,sea+h,z,w*.53,1.71,d*.47);
    if(j%7===0)e.box(0xff9955,x,sea+h+1.255,z,.35,.45,.35);
  }
  // Reinforced quays link the container port with the hill suburbs.
  b.box(ash,-173,sea+.16,157,151,1,68);
  b.box(zinc,-109,sea+.14,128,47,1.06,14);
  b.box(iron,-111,sea+.5,127,48,.67,3.84);
  for(let j=0;j<28;j++){
    const x=-250+j*5.11,z=123+6*sin(j*.646);
    b.box(j%2?zinc:ash,x,sea+.458,z,5.122,.559,8.044);
    b.box(iron,x,sea+.584,162,.938,.234,69);
    if(j%4===0)b.box(iron,-174,sea+.571,130+j*2.174,146,.229,1.364);
  }
  for(let j=0;j<8;j++){
    const x=-128+j*6;
    b.box(ash,x,sea+2.237,134,1.007,5.61,22.5);
    b.rod(iron,[x,sea+3,127],[x,sea+12,131],.222);
    b.rod(gold,[x,sea+12,131],[x,sea+8.678,110.25],.323);
    b.rod(iron,[x,sea+12,131],[x,sea+3,141],.193);
  }
  // Island road, a concrete causeway, and a few ships moored in deep water.
  for(let j=-25;j<12;j++){
    const a=j=>[j*11,base+1.47,72+5*sin(j*.35)];
    const [x,y,z]=a(j),q=a(j+1);
    b.box(ash,x+5.5,y,(z+q[2])*.5,11.28,.931,4.87,0,-Math.atan((q[2]-z)/11));
    b.box(iron,x,sea+1.26,z,1.456,5.8,3.7);
    e.box(white,x,y+1,z-2.456,.143,.194,.168);
  }
  for(const [x,z] of [[-65,101],[-182,94],[41,115],[104,165]]){
    b.box(iron,x,sea+.289,z,19.5,1.36,4.483);
    b.box(frost,x+6,sea+2.27,z,4.2,3.37,3.6);
    for(let j=0;j<5;j++)b.box(j%2?rust:teal,x-8+j*2.65,sea+1.237,z,2.56,1,3.986);
    pipe(b,ash,x+6,sea+3,z,3.32,.125);
  }
  const grove=[];
  for(let j=0;j<770;j++){
    const x=r()*373-208,z=r()*195-126;
    if((Math.abs(x+8)<85&&Math.abs(z)<45)||coastZ(x)-z<6||Math.hypot(x*.64,z)>97||Math.abs(z-72-5*sin(x*.35/11))<4)continue;
    if(Math.abs(x)<24&&z<0)continue;
    grove.push([x,base-.4,z,2.67+5.92*r()]);
  }
  shelter(root,grove);
  b.done();e.done();
}

function* apron(root,m){
  const g=group(root,0,base,0),b=builder(g,m.plain,false),e=builder(g,m.light,false);
  const footprints=[[-24,-2,2.133,2.133],[-34,17,5.1,5.1],[-58,1,13.59,11.4],[-45,-20,11.621,6.19],
    [52,-12,14.51,8.1],[18,34,12.973,4.131],[9.44,-10.87,4.07,2.124],[22,-12.3,1.146,1.44],
    [11.35,14,1.654,1.476],[-19,14,1.563,1.642],[27,1.43,14.8,.238],[-16.78,9.45,10.31,.228]];
  for(let j=0;j<4;j++)footprints.push([23.5+j*5.93,6.25,2.91,2.91]);
  // Survey grid, concrete expansion joints, wheel ruts and circular safety line.
  groundDetail(yield* fieldSteps(g,m.paving,154,89,(u,v)=>{
    const x=u*142-78,z=v*79-41,n=fBm(x*.48,z*.48);
    const edge=Math.min(1-u,u,1-v,v);
    const radius=Math.hypot(x,z);
    const c=new T.Color(0xbdb7a9).lerp(new T.Color(0x555b5c),smooth(20,39,radius));
    const drive=Math.abs(Math.abs(z+18.5)-2);
    const shade=Math.min(1,Math.hypot((x-6.84)*.13,(z-4.37)*.158),Math.hypot(x*.129,z*.132));
    let nearest=10;
    for(const [a,d,w,h] of footprints)nearest=Math.min(nearest,Math.max(Math.abs(x-a)-w,Math.abs(z-d)-h));
    c.multiplyScalar(.467+.533*smooth(-.19,2.231,nearest));
    c.multiplyScalar((.31+.887*shade+.18*n-.39*Math.exp(-drive*drive))*(.69+.31*smooth(2.3,5.5,Math.abs(x))));
    return [x,-.31*(1-smooth(0,.018,edge)),z,c,x*.218,z*.218];
  }));
  for(let j=-8;j<=8;j++){
    b.box(ash,j*3.74,.008,0,.022,.013,56.461);
    b.box(ash,0,.008,j*3.74,67.33,.013,.023);
  }
  for(let j=0;j<125;j++){
    const a=tau*j/125,x=17.26*cos(a),z=17.26*sin(a);
    b.box(j%6?bone:gold,x,.031,z,.134,.024,.77,0,-a);
    if(j%4===0)e.box(0xffbd51,x*1.031,.07,z*1.031,.14,.088,.271,0,-a);
  }
  for(let j=-10;j<10;j++)b.box(bone,j*6.6,.043,-18.473,3.2,.015,.143);
  for(const s of sides){
    b.box(gold,-4,.034,-18.47+s*4.93,134,.027,.141);
    for(let j=0;j<7;j++){
      const x=j*18.381-62,z=s*25.963;
      b.box(ash,x,.31,z,1.252,.612,1.268);
      pipe(b,zinc,x,.61,z,8.216,.148,.075,7);
      b.rod(zinc,[x,8.616,z],[x,9.141,z-1.34*s],.071);
      b.box(ash,x,9.117,z-1.48*s,.784,.178,.518);
      e.box(white,x,9.027,z-1.48*s,.63,.074,.42);
    }
  }
  b.done();e.done();
}
// Keep the marked vertical landing spot and jet wash independent from the
// launch tower. They are only needed for the lift-fan aircraft on runway 09.
function landingCircle(scene){
  const pad=group(scene,100,0,0),flow=group(scene);
  pad.name='Vertical landing spot';flow.name='Lift fan wash';
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,transparent:true,
    depthWrite:false,side:T.DoubleSide});
  const lamps=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
  const b=builder(pad,material,false),l=builder(pad,lamps,false);
  for(const [r,w,c] of [[4,.19,bone],[9.8,.21,bone],[10.18,.108,gold]]){
    b.add(new T.RingGeometry(r-w/2,r+w/2,112).rotateX(-PI/2).translate(0,.035,0),c);
  }
  for(let j=0;j<40;j++){
    const a=j*tau/40,mark=j%10===0;
    b.box(gold,8.71*cos(a),.043,8.71*sin(a),mark?2.34:.179,.012,mark?.374:.819,0,-a);
    if(j%2===0)l.box(0x8fffd1,10.48*cos(a),.054,10.48*sin(a),.122,.027,.336,0,-a);
  }
  for(const s of sides){
    b.box(bone,-.04,.041,2.17*s,3.77,.012,.263);
    for(const t of sides)b.box(gold,1.85*t,.042,2.17*s,.211,.013,.96);
  }
  b.done();l.done();
  // Soft, irregular puffs driven only by the simulation clock for replay.
  const N=96,rgba=new Uint8Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=i*2/N-1,z=j*2/N-1;
    const alpha=1-smooth(.1,1,Math.hypot(x,z)+.105*sin(10*x+cos(13*z))*cos(7*z));
    rgba.set([255,255,255,Math.round(alpha*255)],(j*N+i)*4);
  }
  const map=new T.DataTexture(rgba,N,N);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const dust=Array.from({length:20},(_,i)=>{
    const o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,color:0xe0e3dd,depthWrite:false,rotation:i*3.13}));
    flow.add(o);return o;
  });
  return (d,hero,w)=>{
    pad.visible=!!(d?.id==='f35'&&d.runway&&!d.deck);
    flow.visible=false;
    if(!pad.visible)return;
    const {height}=d.runway;
    material.opacity=.92*(1-smooth(32,52,height));lamps.opacity=material.opacity;
    lamps.color.setScalar(.84+.5*(w.night||0));
    const power=d.vtol*d.throttle*(1-smooth(1,19,height));
    if(!(power>.015))return;
    flow.visible=true;
    flow.position.set(hero.position.x-1.1,0,hero.position.z);
    dust.forEach((o,i)=>{
      const u=(.618034*i+d.t*1.18)%1,a=i*2.4+.59*u,spread=1.41+u*(6.8+sin(17*i));
      o.position.set(cos(a)*spread+.98*u*(w.wind||0),.19+u*u*(.67+.39*sin(i)),sin(a)*spread);
      o.scale.set(1.52+u*5,.57+u*1.69,1);
      o.material.opacity=(.101+.09*(w.wet||0))*sin(PI*u)*power;
    });
  };
}
export function launchpad(scene){
  let root=group(),landing=group();
  const tick=[];
  root.name='Cape · LC 07';
  root.visible=false;
  let m,spot,blend;
  const job=buildSteps(function*(){
    yield* preparePlates(['strata','grit']);
    const metal=(extra={})=>new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.82,...extra});
    const glow=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const grit=plate('grit'),stone=scene.userData.limestone||grit;
    m={steel:metal({metalness:.419,roughness:.382}),deck:metal({metalness:.238,roughness:.547}),
       light:glow(),flash:glow(),plain:metal(),land:metal({map:plate('strata'),aoMap:landGrain(25),bumpMap:stone,bumpScale:.211}),
       paving:metal({map:grit,bumpMap:scene.userData.paving||grit,bumpScale:.065}),
       ocean:metal({map:landGrain(122),normalMap:chopMap(),normalScale:new T.Vector2(.61,.64),roughness:.556,metalness:.025})};
    buildStand(root,m,tick);yield;
    carrier(root,m,tick);yield;
    utilities(root,m,tick);yield;
    launchDistrict(root,base,m,tick);yield;
    launchRoads(root,base,m);yield;
    yield* apron(root,m);
    const bay=group(root),desert=group(root);
    bay.name='Cape · marine range';desert.name='Gobi · inland range';
    yield* coast(bay,m,tick);
    yield* basin(desert,base,m);
    inlandWorks(desert,base,m);
    tick.push((t,w,clock,id)=>{desert.visible=id==='rocket';bay.visible=!desert.visible});
    yield;
    blend=groundBlend(root);
  });
  function update(d,hero,w={}){
    if(d?.id==='f35'&&d.runway&&!d.deck){
      if(!landing.parent)scene.add(landing);
      spot??=landingCircle(landing);
      spot(d,hero,w);
    }else landing.removeFromParent();
    const flight=d?.launch;
    root.visible=!!flight&&flight.height<localCeiling;
    if(!root.visible){root.removeFromParent();return}
    job.take();
    if(!root.parent)scene.add(root);
    // A pilot can hold the stack on the pad by limiting thrust. Retract
    // umbilicals during countdown but keep the hold-down shoes engaged
    // until the stack can support its own weight.
    const clock=d.t??flight.elapsed;
    const t=flight.liftoff?flight.elapsed-(flight.liftoffAt||0):Math.min(-.13,flight.elapsed);
    blend(flight.height,hero.position.x,hero.position.z,()=>{
      for(const update of tick)update(t,w,clock,d.id);
    });
    m.flash.color.setScalar(.05+1.192*smooth(.51,.82,cos(5.62*clock)));
    m.light.color.setScalar(.78+.88*(w.night||0));
    m.paving.roughness=.81-.48*(w.wet||0);
    m.deck.emissive.setRGB(.934,.221,.034).multiplyScalar((flight.thrust||0)*(1-smooth(4,28,flight.height))*(.762+.229*cos(clock*80)));
  };
  update.prepare=key=>{
    if(key==='runway')spot??=landingCircle(landing);
    return key!=='launch'||job.step();
  };
  update.peek=key=>key==='launch'&&job.ready?[root]:key==='runway'&&spot?[landing]:[];
  update.evict=(keep,trees)=>{
    if(!keep.has('launch')&&job.reset()){
      trees.add(root);m=blend=null;tick.length=0;
      root=group();root.name='Cape · LC 07';root.visible=false;
    }
    if(!keep.has('runway')&&spot){trees.add(landing);spot=null;landing=group()}
  };
  return update;
}
