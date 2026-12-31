import {wavePoint} from './water.js';
import * as T from 'three';
import {PI,tau,sin,cos,V,mix,smooth,windowAt,mesh,mat,rod,line,loft,seedRandom} from './model.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
function bake(g){
 let list=[];g.updateMatrixWorld(true);
 const inv=g.matrixWorld.clone().invert();
 g.traverse(o=>{
  if(!o.isMesh)return;
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  geo.applyMatrix4(o.matrixWorld.clone().premultiply(inv));
  const c=o.material.color,arr=[];
  for(let i=0;i<geo.attributes.position.count;i++)arr.push(c.r,c.g,c.b);
  geo.setAttribute('color',new T.Float32BufferAttribute(arr,3));geo.deleteAttribute('uv');list.push(geo);
 });
 const geo=mergeGeometries(list);g.clear();
 mesh(g,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0,false);
}
function boat(sail){
 const cache=boat.templates??=new Map();
 if(cache.has(sail))return cache.get(sail).clone();
 const g=new T.Group(), navy=mat(0x123b54),deep=mat(0x192e3a),gold=mat(0xe8b866),
       teak=mat(0xaa592b),oak=mat(0xd69146),canvas=mat(0xfff8dd),wire=mat(0x51423a),
       glass=mat(0x235464),rail=mat(0xd8d4bf),rust=mat(0xa7442f);
 const block=(m,x,y,z,w,h,d)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);
 const spar=(m,a,b,r,t=r,n=5)=>rod(g,m,a,b,r,t,n);
 const face=(m,a,b,c,d)=>{
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
   geo.computeVertexNormals();mesh(g,geo,m);
 };
 // Each station describes the gunwale position, sheer and half-beam.
 const sheer=new T.CatmullRomCurve3([
   V(-2.78,.68,.59),V(-2.37,.637,.824),V(-1.07,.586,1.006),
   V(.27,.592,.996),V(1.57,.645,.746),V(2.6,.734,.348),V(3.38,.84,.007)
 ]);
 const stations=sheer.getPoints(21);
 const at=(p,s,v=0,r=1)=>[p.x-.39*v,p.y-v,p.z*r*s];
 const section=[[0,.97,oak],[.066,1.01,canvas],[.165,.998,navy],[.224,.988,gold],[.26,.983,navy],
   [.49,.934,navy],[.587,.874,canvas],[.655,.816,rust],[.784,.703,deep],[1.03,.25,deep],[1.09,0]];
 for(let i=1;i<stations.length;i++){
   const a=stations[i-1],b=stations[i];
   face(oak,at(a,-1,0,.97),at(a,1,0,.97),at(b,1,0,.97),at(b,-1,0,.97));
   for(const s of [-1,1])for(let j=1;j<section.length;j++){
     const [v,r,m]=section[j-1],[u,f]=section[j];
     face(m,at(a,s,v,r),at(b,s,v,r),at(b,s,u,f),at(a,s,u,f));
   }
 }
 for(let j=1;j<section.length;j++){
   const [v,r,m]=section[j-1],[u,f]=section[j],p=stations[0];
   face(m,at(p,-1,v,r),at(p,1,v,r),at(p,1,u,f),at(p,-1,u,f));
 }
 block(deep,-.08,-.59,0,1.26,.64,.1);
 // Teak cockpit with coamings, companionway and a glazed coach roof.
 block(teak,-1.88,.63,0,1.58,.087,1.34);
 block(deep,-1.84,.678,0,1.32,.025,.92);
 block(canvas,.14,.744,0,2.34,.279,1.328);
 block(teak,.14,.913,0,2.12,.11,1.242);
 block(canvas,.14,.98,0,2.24,.096,1.346);
 block(oak,.55,1.049,0,.66,.069,.85);
 block(glass,.55,1.09,0,.557,.024,.728);
 block(teak,-1.043,.788,0,.052,.292,.465);
 for(const s of [-1,1]){
   block(canvas,-1.835,.724,s*.584,1.29,.155,.242);
   block(oak,-1.8,.828,s*.588,1.355,.054,.281);
   for(const [x,w] of [[-.584,.44],[.033,.59],[.727,.51]]){
     block(deep,x,.839,s*.671,w+.052,.212,.037);
     block(glass,x,.853,s*.693,w,.143,.019);
     block(rail,x,.895,s*.704,w*.83,.025,.012);
   }
   const stanchions=[];
   for(const i of [0,4,9,14,18,21]){
     const p=stations[i],b=at(p,s,0,.97),t=at(p,s,-.331,.98);t[0]=b[0];
     spar(rail,b,t,.019,.012,4); stanchions.push(t);
   }
   line(g,wire,stanchions,.012,11,4);
   spar(wire,[-.34,7.92,0],[-.53,.61,s*.94],.0135);
   spar(rail,[-.34,4.42,0],[-.42,4.32,s*.51],.031,.018);
   spar(teak,[-.42,4.32,s*.51],[-.59,.62,s*.87],.012);
   spar(rail,[-1.45,.845,s*.609],[-1.45,.936,s*.609],.052,.074,7);
 }
 spar(teak,[-.34,.77,0],[-.34,8.58,0],.079,.031,8);
 spar(gold,[-.34,8.492,0],[-.34,8.643,0],.063,.042,7);
 spar(teak,[-.34,1.32,0],[-2.77,1.223,.322],.057,.047);
 spar(wire,[-.34,8.31,0],[-2.69,.695,0],.018);
 spar(wire,[-.34,8.31,0],[3.36,.836,0],.018);
 spar(wire,[-2.73,1.226,.32],[-2.48,.68,.21],.023);
 spar(wire,[2.86,1.65,.19],[3.34,.81,0],.023);
 // A small tapering tricolour pennant at the masthead.
 const flag=(a,b)=>[-.343-.98*a,8.563-.082*a+.056*sin(7*a)-b*.367*(1-.88*a),.151*sin(6*a)];
 const stripes=[mat(0x118456),canvas,mat(0xdb3426)];
 for(let i=0;i<9;i++)face(stripes[Math.floor(i/3)],flag(i/9,0),flag((i+1)/9,0),flag((i+1)/9,1),flag(i/9,1));
 bake(g);
 // Shared normals across the narrow stitched panel edges keep the camber
 // continuous. Colour the seams in the same mesh as the woven fabric.
 const merged=[g.children[0].geometry];
 for(const s of [-1,1]){
   const dyed=s>0, pigment=new T.Color(dyed?sail:0xfff7df);
   const pos=[],colors=[],indices=[],rows=[],cols=17,N=dyed?7:8;
   for(let j=0;j<N;j++){
     if(j)rows.push([j/N-.003,.77]);
     rows.push([j/N,j?.66:.69],[j/N+.004,1.08],[(j+.31)/N,1.0],[(j+.68)/N,.975]);
   }
   rows.push([1,.77]);
   for(let row=0;row<rows.length;row++){
     const [a,stitch]=rows[row],u=1-a;
     for(let i=0;i<=cols;i++){
       const k=i/cols,camber=sin(PI*k);
       const x=-.34+s*(.086+(dyed?3.18:2.274)*k*u);
       const y=1.424+a*(dyed?6.50:6.826)+u*((dyed?.235:-.089)*k-.054*camber);
       const wrinkles=.022*sin(59*a+8*k)*Math.exp(-3.8*k)+.014*sin(21*k+6*a)*u;
       const z=u*((dyed?.19:.32)*k+.037+camber*((dyed?.83:.58)*(.69+.46*sin(PI*a))+.023*sin(a*N*tau))+wrinkles);
       pos.push(x,y,z);
       const wash=stitch*(.886+.132*a+.076*camber+.016*sin(38*k+9*a))*(i===0||i===cols?.69:1);
       colors.push(pigment.r*wash,pigment.g*wash,pigment.b*wash);
       const t=row*(cols+1)+i;
       if(row&&i)indices.push(t-cols-2,t-cols-1,t,t-cols-2,t,t-1);
     }
   }
   const cloth=new T.BufferGeometry();
   cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   cloth.setIndex(indices);cloth.computeVertexNormals();merged.push(cloth.toNonIndexed());
 }
 g.children[0].geometry=mergeGeometries(merged);
 cache.set(sail,g);return g.clone();
}
// Yaw, wing twist and wrist flex use separate bones. One draw per gull,
// including the independent primaries, with a lighter mesh for the distant flock.
const nearLevels=[0,7.74,1.34,.58,2.62,3.98];
const plumage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
function gullShape(detail){
 const hero=detail===2,near=detail>0,parts=[],g=new T.Group();
 const snow=new T.Color(0xfffef7),mantle=new T.Color(0x9eaebb),ink=new T.Color(0x171e2a);
 function skin(o,joint,tint){
   const geo=o.geometry.clone(),p=geo.attributes.position;
   o.updateMatrix();geo.applyMatrix4(o.matrix);geo.deleteAttribute('uv');
   const indices=[],weights=[],colors=[];
   for(let i=0;i<p.count;i++){
     let j=joint,k=j,f=0;
     if(j===0){
       k=1;f=smooth(.099,.187,p.getX(i));
     }else if(j>=4){
       const z=Math.abs(p.getZ(i));
       if(z<.09){k=j;j=0;f=smooth(.028,.088,z)}
       else if(z<.29){k=j+1;f=smooth(.115,.26,z)}
       else if(z<.46){j++;k=j+1;f=smooth(.298,.445,z)}
       else {j+=2;k=j+1;f=smooth(.509,.635,z)}
     }
     indices.push(j,k,0,0);weights.push(1-f,f,0,0);
     if(tint)colors.push(tint.r,tint.g,tint.b);
   }
   if(tint)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
   geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
   parts.push(geo);
 }
 function point(j,color,x,y,z,a,b,c) {
   const o=mesh(g,new T.SphereGeometry(1,hero?12:7,hero?8:5),plumage,x,y,z);
   o.scale.set(a,b,c);skin(o,j,new T.Color(color));
 }
 const form=(j,axis,rows,n,m,pattern)=>{
   const constant=typeof pattern!=='function';
   const o=loft(g,plumage,axis,rows,n,m,constant?null:pattern);
   skin(o,j,constant?new T.Color(pattern):null);
 };
 // Streamlined chest, upturned rump and pearl-grey mantle.
 form(0,'x',[[-.254,.016,0,.003,.009],[-.194,.011,0,.024,.043],[-.109,-.002,0,.047,.057],
   [-.021,-.004,0,.065,.065],[.061,-.002,0,.064,.063],[.126,.007,0,.047,.046],
   [.154,.019,0,.041,.039],[.182,.028,0,.049,.044],[.212,.034,0,.05,.046],
   [.241,.031,0,.04,.038],[.261,.024,0,.022,.022],[.27,.019,0,.004,.004]],
   hero?41:near?26:18,hero?20:near?16:9,
   (q,t,a)=>snow.clone().lerp(mantle,smooth(.16,.49,cos(a))*smooth(-.237,-.1,q[0])*(1-smooth(.049,.129,q[0]))));
 form(1,'x',[[.23,.023,0,.014,.018],[.261,.026,0,.013,.016],[.295,.023,0,.011,.012],
   [.317,.019,0,.012,.01],[.329,.012,0,.008,.006],[.333,.006,0,.001,.001]],near?12:6,8,0xf3b127);
 if(near){
   form(2,'x',[[.24,.013,0,.009,.014],[.268,.012,0,.006,.012],[.296,.01,0,.009,.009],
     [.313,.008,0,.007,.007],[.325,.008,0,.001,.001]],9,8,
     (q,t)=>new T.Color(t>.44&&t<.78?0xe64714:0xf6ac28));
   for(const s of [-1,1]){
     point(1,0xc08319,.22,.044,.043*s,.009,.008,.004);
     point(1,0x17151b,.221,.044,.045*s,.0065,.0065,.0038);
     if(hero){
       point(1,0xfffcee,.223,.046,.048*s,.0017,.0017,.0014);
       point(1,0x744523,.278,.027,.013*s,.006,.0017,.0015);
       // Feet lie against the belly with the web trailing aft.
       form(0,'x',[[-.231,-.014,.019*s,.001,.002],[-.202,-.018,.018*s,.003,.013],
         [-.168,-.027,.018*s,.005,.005],[-.107,-.048,.025*s,.006,.006]],9,6,0xb37025);
     }
   }
 }
 const fan=near?3:1;
 for(let i=-fan;i<=fan;i++){
   const f=i/fan, tip=-.333+.015*f*f, width=near?.022:.047;
   form(3,'x',[[tip,.021,.093*f,.001,.003],[tip+.018,.017,.088*f,.004,width],
    [-.24,.014,.054*f,.009,width*1.12],[-.139,.014,.019*f,.013,.018]],
    near?9:5,near?8:5,i%2?0xf4f5f1:0xfffdf8);
 }

 for(const side of [-1,1]){
   const j=side>0?4:8;
   const arc=z=>.014+.042*sin(PI*z/.78)-.049*smooth(.4,.78,z);
   // Shoulder, bent elbow, carpal point, swept hand. Each station is
   // [span, leading edge, trailing edge, half thickness].
   const wing=[[.026,.097,-.112,.009],[.087,.126,-.161,.019],
    [.194,.12,-.135,.022],[.293,.153,-.105,.018],[.365,.169,-.083,.016],
    [.425,.148,-.074,.013],[.493,.102,-.079,.01],[.556,.043,-.084,.008],
    [.615,-.027,-.099,.005],[.665,-.085,-.113,.002],
    ...(near?[[.678,-.108,-.109,.0003]]:[[.711,-.126,-.168,.002],[.768,-.185,-.186,.0003]])];
   const stations=wing.map(([z,a,b,h])=>[side*z,.5*(a+b),arc(z),.5*(a-b),h]);
   form(j,'z',stations,hero?68:near?34:18,hero?20:near?12:8,(q,t,a)=>{
     const z=Math.abs(q[2]),u=.5-.5*cos(a),edge=smooth(.865,.99,u);
     q[1]+=(.007*sin(PI*u)-.013*u)*(1-smooth(.35,.65,z));
     q[0]+=.0032*edge*cos(159*z);
     const topside=smooth(-.24,.24,sin(a)),black=smooth(.481,.602,z-.026*u);
     const c=snow.clone().lerp(mantle,topside*(1-edge));
     c.lerp(ink,black*(.84+.16*topside));
     return c.multiplyScalar(1-.096*smooth(.44,.95,u)*(.5+.5*cos(159*z)));
   });
   if(!near)continue;
   // Individually swept outer primaries, with the two white mirrors of
   // an adult yellow-legged gull. Tips fan apart in front of the sky.
   for(let n=0;n<7;n++){
     const [end,x]=[[.765,-.17],[.746,-.196],[.712,-.21],[.674,-.205],[.626,-.192],[.58,-.167],[.533,-.136]][n];
     const rows=[];
     for(let i=0;i<=7;i++){
       const f=i/7,z=mix(.403-.01*n,end,f),cx=mix(.129-.033*n,x,f)+.034*sin(PI*f);
       const h=Math.pow(Math.max(.0001,sin(PI*f)),.43);
       rows.push([side*z,cx,arc(z)-.0036-n*.0013,.034*h,.0053*h]);
     }
     form(j,'z',rows,hero?21:14,hero?10:7,(q,f,a)=>{
       const white=(n<2?windowAt(.73,.79,.848,.901,f):0)+smooth(.934,.983,f);
       return mantle.clone().lerp(ink,smooth(.15,.49,f)).lerp(snow,white).multiplyScalar(.95+.07*cos(a));
     });
   }
 }
 return mergeGeometries(parts);
}
function gull(geo) {
 const o=new T.SkinnedMesh(geo,plumage),bones=[];
 function joint(parent,x,y,z){
   const b=new T.Bone();
   b.position.set(x,y,z);parent.add(b);bones.push(b);return b;
 }
 const root=joint(o,0,0,0);
 const head=joint(root,.153,.024,0);
 const jaw=joint(head,.086,-.009,0),tail=joint(root,-.164,.011,0);
 const wings=[];
 for(const s of [1,-1]){
   const arm=joint(root,.056,.026,.04*s);
   const elbow=joint(arm,-.038,.021,.151*s);
   const wrist=joint(elbow,.077,.008,.175*s);
   const tip=joint(wrist,-.086,-.026,.193*s);
   wings.push({s,arm,elbow,wrist,tip});
 }
 o.bind(new T.Skeleton(bones));o.boundingSphere=new T.Sphere(V(),.96);
 function pose(t,f,wind,bank,answer,lead,facing) {
   // During a glide, the wrist can still flex in the wind. Short bursts of
   // power strokes are separated by long intervals of soaring.
   const drive=sin(t*(.76+.14*cos(f))+.85*f)+.18*cos(1.55*t+f);
   const effort=Math.max(answer,smooth(lead?.75:.57,1,drive)*(.72+.18*wind));
   const a=t*(13.78+1.25*cos(f))+f+.46*sin(1.16*t+f);
   const lift=sin(a)*effort,recovery=effort*(.5+.5*cos(a));
   head.rotation.set(-bank*.81,lead?facing*(.108+.088*sin(.77*t)+answer*.61):.12*sin(.64*t+f),-.044-.17*answer+.035*sin(1.63*t+f),'YXZ');
   jaw.rotation.z=-.38*answer;
   tail.rotation.set(bank*.23,-bank*.26,-.05+.121*lift+.22*answer);
   for(const {s,arm,elbow,wrist,tip} of wings){
     const trim=.048*sin(2.1*t+f+s)+bank*s*.17;
     arm.rotation.set(-s*(.104+trim+.66*lift),-s*(.052+.206*recovery),.032*lift,'YXZ');
     elbow.rotation.set(-s*(.075+.13*lift),s*.278*recovery,.043*sin(a)*effort);
     wrist.rotation.set(s*(.301+.49*effort*cos(a)+.06*sin(2.58*t+f+s)),
                        -s*(.043+.42*recovery),.074-.17*effort*cos(a));
     tip.rotation.set(s*(.04+.104*effort*cos(a-.46)),-s*.063*recovery,.046*sin(a)*effort);
   }
 }
 return {model:o,pose};
}
export function life(scene){
 const rand=seedRandom(9446),boats=[],birds=[],shapes=[0,1,2].map(gullShape);
 for(const [i,[x,z,k]] of [[-32,46,.92],[9,74,1.3],[33,47,1],[81,52,.76],[104,47,.69],[153,88,1.4],[182,54,1.05],[243,43,.8],[301,88,1.3],[113,-48,.79]].entries()){
   const b=boat([0xfff5c3,0xef5834,0xfff8df,0xe79432][i%4]);b.scale.setScalar(k);b.rotation.order='YXZ';b.rotation.y=rand()*1.7-.85+i%2*PI;scene.add(b);boats.push([b,x,z,k]);
 }
 for(let i=0;i<24;i++){
   const bird=gull(shapes[i===0?2:i<6?1:0]);
   bird.model.name=i===0?'Companion gull':'Coastal gull';
   bird.model.scale.setScalar(i===0?1.08:i<6?.98:1.01+rand()*.37);
   scene.add(bird.model);
   birds.push({...bird,dx:(rand()-.5)*52,pace:rand(),dy:rand()*8,f:rand()*tau});
 }
 return (t,x,film,spread,ring,w,vessels,bikeZ=0,bikeY=0,flight=0)=>{
  boats.forEach(([o,baseX,z,k],i)=>{
    const wave=36*sin(t/36);const dx=baseX+wave*cos(o.rotation.y)*.31;
    const dz=z-sin(o.rotation.y)*.32*wave;
    const a=cos(o.rotation.y),b=-sin(o.rotation.y);
    const sea=wavePoint(dx,dz,t,w.wind);
    o.position.set(dx,sea.y+.026,dz);
    o.rotation.z=(a*sea.dx+b*sea.dz)*.63;
    o.rotation.x=(b*sea.dx-a*sea.dz)*.75+.097*w.wind*sin(t*1.33+i);
    vessels[i].set(dx,dz,a*k,b*k);
  });
  const answer=film?windowAt(16.95,17.24,17.71,18.98,t):ring;
  const approach=film?windowAt(19,26,34,40,t):spread;
  birds.forEach(({model:o,pose,dx,pace,dy,f},i)=>{
    const v=t+f;
    let bank,yaw,pitch,facing=1;
    if(i===0){
      // The companion passes ahead across the road between the reverse
      // angles, turns to the bell, then rejoins the flock above the bay.
      const inland=film?windowAt(11.76,15.45,21,24.31,t):0;
      facing=1-2*inland;
      const across=4*inland*(1-inland);
      const climb=film?smooth(17.31,19.32,t):1;
      const bankOut=film?windowAt(28.5,32.05,37.38,41.36,t):spread;
      let lead=1.59+.24*sin(.49*t)+.36*sin(.7*t),altitude=2.84+.157*sin(.87*t);
      if(film){
        const advance=windowAt(1.42,6.69,10.8,15,t);
        const reverse=windowAt(14.47,15.45,21,22.84,t);
        const dive=smooth(25.11,28.48,t);
        const pass=windowAt(22.58,24.52,29.11,31.62,t);
        lead=mix(1.86+3.84*advance,.006+.254*smooth(15.5,17.7,t)+.71*climb,reverse);
        altitude=mix(2.69+1.28*advance,1.45+1.31*climb,reverse);
        lead=mix(lead,1.58-1.21*dive,pass);
        altitude=mix(altitude,3.08-.28*dive,pass);
        // Slip underneath the bill as the camera cuts to the spread wings.
        altitude-=.58*windowAt(27.78,28.77,29.16,30.66,t);
        lead+=.54*smooth(40.1,42.66,t)+1.12*smooth(42.4,44.5,t);
      }
      const lane=mix(2.72+.28*sin(.66*t),-2.27,inland);
      o.position.set(x+lead+2.1*across-(film?.06:.56)*answer+(film?1.88:-1.79)*bankOut,
        altitude+bikeY+.86*across+(film?.112:.181)*answer+(film?.91:.42)*bankOut,
        bikeZ+lane+flight*2.28+(film?.12:.217)*answer+bankOut*(film?5.72:.68));
      bank=facing*(-.415+.155*sin(1.14*t)+.73*answer+.247*bankOut);
      yaw=facing*(.341-.167*cos(.66*t)+.151*answer)+across*(t<17?.44:-.45);
      pitch=.019*cos(.87*t)+.085*answer-(film?.129*windowAt(27.63,28.12,28.48,28.9,t):0);
    }else if(i<6){
      const sweep=film?(t-26)*1.46:2.43*sin(t*.294+.21*i);
      const line=(i-3)*3.81,turn=.58*t+(film?f:.31*i);
      o.position.set(x+sweep+line+1.12*sin(.41*v),
        mix(4.96+dy*.28,nearLevels[i],approach)+bikeY*.56+.33*sin(.67*v),
        (film?5.43:6.82+bikeZ)+(i%3)*1.68+(i===2?2.9:0)+.84*sin(turn)+(1-approach)*(5.55+2.35*i));
      bank=.18*sin(turn)+.064*sin(1.71*v);yaw=-.102*cos(turn);
      pitch=.051*cos(.67*v);
    }else{
      // The offshore group shares a turning arc. Separate lanes keep the
      // wingtips clear when they catch each other along the coast.
      const lane=(i*13+7)%18,arc=.34*t+.08*lane;
      const drift=35+lane*2.02+4.1*sin(arc);
      o.position.set(x+dx+(i<12?-22:22)+8*sin(.23*v),1+dy+(1.27+pace)*sin(.47*v),drift);
      bank=-.252*sin(arc)+.11*sin(.93*v);
      yaw=-Math.atan2(1.394*cos(arc),4.8+1.84*cos(.23*v));
      pitch=.14*cos(.47*v);
    }
    o.rotation.set(bank,yaw,pitch,'YXZ');
    pose(t,f,w.wind,bank,i===0?answer:0,i===0,facing);
  });
 }
}
