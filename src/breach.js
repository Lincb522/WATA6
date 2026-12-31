import * as T from 'three';
import {PI,tau,cos,sin,V,mix,smooth,clamp,seedRandom,group,mat,ball,line,loft} from './model.js';

// One tile carries the broad pigmentation and the much finer salt scars.
// Its red channel also breaks up the specular layer on the wet skin.
function mottling(){
 const n=256,data=new Uint8Array(n*n*4),random=seedRandom(4676);
 const r=Float32Array.from({length:65536},random);
 function field(x,y,k){
   const i=x*k|0,j=y*k|0,mask=k-1;
   const get=(a,b)=>r[(a&mask)+((b&mask)<<8)];
   const u=smooth(0,1,x*k-i),v=smooth(0,1,y*k-j);
   return mix(mix(get(i,j),get(i+1,j),u),mix(get(i,j+1),get(i+1,j+1),u),v);
 }
 for(let j=0;j<n*n;j++){
    const x=(j%256)/n,y=(j>>8)/n;
    const a=field(x,y,8)*.31+field(x,y,16)*.22+field(x,y,32)*.19+field(x,y,64)*.14+field(x,y,128)*.09+random()*.05;
    const b=clamp(.47+.48*a+(random()-.5)*.083+.16*smooth(.578,.693,a));
    data.set([b*255,b*255,b*255,255*a],j*4);
 }
 const map=new T.DataTexture(data,n,n);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
function surfaceUV(o){
 const g=o.geometry,p=g.attributes.position,uv=[];
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   uv.push(.237*x+.12*z,.33*y-.21*z+.017*sin(7*x+5*z));
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.castShadow=false;
 return o;
}

function humpback(parent,map){
 const whale=group(parent),flippers=[],tail=group(whale);
 const random=seedRandom(8479);
 const black=mat(0x0b1218,.33),slate=mat(0x2b3941,.29);
 const skin=mat(0xffffff,.266,.036,{map,bumpMap:map,bumpScale:.014,vertexColors:true,envMapIntensity:1.33});
 const ice=new T.Color(0xf2efe1),charcoal=new T.Color(0x182532),blue=new T.Color(0x425961);
 const color=(x,y,z)=>{
   const base=.46+.19*sin(2*x+3*y)*cos(4*z-3*y)+.11*cos(17*x+11*z)*sin(14*y)+.14*sin(7*y-13*z);
   return charcoal.clone().lerp(blue,base);
 };
 // Length 13.65 m. The maxillary lip, rounded throat and tapering
 // peduncle are sections of the same continuous skin.
 const around=256,sections=112;
 const body=surfaceUV(loft(whale,skin,'x',[
   [-6.16,.066,0,.025,.058],[-5.91,.1,0,.165,.24],[-5.36,.033,0,.321,.296],
   [-4.39,-.052,0,.482,.437],[-3.35,-.021,0,.745,.659],[-2.68,.076,0,.952,.814],
   [-1.54,.042,0,1.185,1.083],[-.16,.012,0,1.414,1.258],[1.11,.011,0,1.467,1.38],
   [2.15,.104,0,1.354,1.304],[2.8,.182,0,1.21,1.186],[3.68,.226,0,1.047,1.074],
   [4.64,.23,0,.844,.939],[5.54,.207,0,.568,.731],[6.07,.17,0,.392,.544],
   [6.34,.155,0,.218,.364],[6.456,.153,0,.085,.168],[6.49,.152,0,.001,.002]
 ],sections,around,(p,u,a)=>{
   const x=p[0],v=cos(a),s=sin(a),theta=a-PI,lower=-v;
   const head=smooth(2.3,3.54,x);
   // Flatter upper rostrum, keeled centre and the wider, projecting lower lip.
   p[1]-=head*Math.max(0,v)*(.213+.15*sin(1.26*x+.95))*(1-smooth(5.4,6.44,x));
   p[1]+=.051*head*Math.max(0,v)**51*(1-smooth(5.79,6.4,x));
   p[2]*=1-.061*head*smooth(-.04,.13,v);
   const seam=Math.exp(-900*v*v)*head;
   p[2]*=1-.048*seam;
   // Longitudinal ventral pleats narrow into the rostrum and fade aft.
   const throat=smooth(-1.36,.46,x)*(1-smooth(5.97,6.49,x))*smooth(.083,.278,lower);
   const fold=(.5+.5*cos(49*theta+.79*sin(1.8*x+5*theta)+.47*sin(11*theta-.257*x)))**3;
   const dr=-.038*throat*fold*(1-.48*smooth(3,6.5,x));
   p[1]+=dr*v;p[2]+=dr*s;
   const c=color(...p);
   const marbling=.067*sin(5*x+6*a)+.054*cos(19*a-2.6*x)+.038*sin(18*x+28*a)+.027*sin(38*x+73*a);
   const rim=.83-.52*smooth(-1.7,2.1,x)+.32*smooth(5.24,6.44,x)+.158*sin(2.8*x+2*a);
   const belly=smooth(rim-.09,rim+.067,lower+marbling)*smooth(-5.28,-.85,x);
   const fleck=smooth(.149,.206,marbling)*smooth(-.12,.48,lower);
   c.lerp(ice,(.793+.064*cos(5*a-3.1*x))*belly+.11*fleck);
   return c.multiplyScalar((1-.519*throat*fold)*(1-.84*seam));
 }));
 const g=body.geometry,position=g.attributes.position,normal=g.attributes.normal;
 function at(x,a){
   let j=1;
   while(j<sections && position.getX(j*around)<x)j++;
   const v=(a/tau+1)*around,k=Math.floor(v);
   const ring=i=>V().fromBufferAttribute(position,i*around+k%around).lerp(V().fromBufferAttribute(position,i*around+(k+1)%around),v-k);
   const p=ring(j-1),q=ring(j);
   return p.lerp(q,(x-p.x)/(q.x-p.x));
 }
 // Tubercles in three rows along the head, fringed with little colonies
 // of acorn barnacles on the chin, the brow and the outer lips.
 const nodules=[],shells=[];
 function tubercle(x,a,r,cluster){
   const v=at(x,a),dir=V(.26*smooth(3,6.5,x),cos(a),sin(a)).normalize();
   nodules.push([v.clone().addScaledVector(dir,-.29*r),r,color(...v.toArray()).multiplyScalar(1.17)]);
   if(cluster)for(let j=0;j<10;j++){
     const k=r*(.095+.215*random()),az=random()*tau,dist=random()*.89*r;
     const p=v.clone().addScaledVector(dir,.64*r-.4*dist);
     p.x+=cos(az)*dist;p.y-=sin(a)*sin(az)*dist;p.z+=cos(a)*sin(az)*dist;
     const col=new T.Color(0xa6754a).lerp(new T.Color(0xf1dcac),random());
     shells.push([p,k,col]);
   }
 }
 for(let j=0;j<8;j++)tubercle(3.42+.367*j,0,.061+.045*random(),j%4===2);
 for(const s of [-1,1]){
   for(let j=0;j<11;j++){
     const x=2.98+j*.321;
     tubercle(x,s*(1.68+.084*random()),.062+.084*random(),random()>.43);
     tubercle(x,s*(.91+.26*random()),.042+.076*random(),random()>.76);
   }
   for(let j=0;j<11;j++)tubercle(5.37+.98*random(),s*(2.28+.79*random()),.046+.093*random(),true);
   const eye=at(2.33,s*1.474);
   const lid=group(whale,...eye.toArray());
   lid.rotation.y=.127*s;lid.rotation.x=-.108*s;
   ball(lid,slate,0,0,0,.203,.12,.061,true);
   ball(lid,black,.009,0,.016*s,.164,.091,.063,true);
   ball(lid,mat(0x98603a,.22),.023,0,.055*s,.071,.071,.034,true);
   ball(lid,mat(0x030708,.089),.027,.002,.075*s,.053,.053,.023,true);
   ball(lid,mat(0xc5dce2,.15),.046,.022,.096*s,.017,.016,.005,true);
   const lip=Array.from({length:31},(_,i)=>at(2.42+i*.1346,s*PI/2).toArray());
   line(whale,black,lip,.028,51,6);
   const blow=at(2.13,.095*s);
   ball(whale,black,...blow.toArray(),.157,.024,.043,true).rotation.y=-.24*s;

   const arm=group(whale,1.42,-.368,s*1.136);
   // Humpback pectorals are unusually long. Scallop only their leading edge.
   const fin=surfaceUV(loft(arm,skin,'z',[
     [-.097,0,0,.296,.091],[.163,-.044,-.066,.477,.206],
     [.693,-.176,-.104,.545,.149],[1.286,-.367,-.172,.452,.125],
     [2.114,-.543,-.247,.397,.088],[2.976,-.738,-.238,.328,.061],
     [3.53,-.985,-.146,.236,.044],[3.962,-1.227,-.025,.124,.025],[4.144,-1.377,.034,.002,.003]
   ].map(([z,...r])=>[z*s,...r]),84,34,(p,t,a)=>{
     const h=Math.abs(p[2]),b=cos(a);
     p[0]+=.067*Math.max(0,b)**4*cos(18*h+.79*sin(9*h))*sin(PI*t);
     const edge=.168*sin(7*h+12*a)+.086*cos(28*h-16*a);
     const patch=smooth(.38,.82,h+edge)*smooth(-.99,-.724,b+edge)*(1-smooth(3.71,4.16,h+edge));
     return color(...p).lerp(ice,patch*(.93+.07*cos(11*a)));
   }));
   flippers.push({arm,fin,s});
   // Split flukes with a deep notch, rough trailing edges and piebald undersides.
   surfaceUV(loft(tail,skin,'z',[
     [0,-.091,0,.217,.097],[.208,-.19,0,.432,.142],[.606,-.341,.017,.596,.14],
     [1.02,-.496,.036,.648,.106],[1.48,-.714,.077,.564,.072],
     [1.877,-1.034,.169,.376,.049],[2.176,-1.296,.254,.207,.027],
     [2.423,-1.508,.372,.001,.002]
   ].map(([z,...r])=>[z*s,...r]),65,24,(p,t,a)=>{
     p[0]+=.045*sin(31*p[2])*Math.max(0,-cos(a))**5*sin(PI*t);
     const pale=smooth(.19,.78,-sin(a)+.348*cos(p[2]*13+p[0]*17))*smooth(.26,.48,t)*(1-smooth(.8,.99,t));
     return color(...p).lerp(ice,pale*.82);
   }));
 }
 for(const [items,rough] of [[nodules,.312],[shells,.538]]){
   const o=new T.InstancedMesh(new T.SphereGeometry(1,9,6),mat(0xffffff,rough),items.length);
   const dummy=new T.Object3D();
   items.forEach(([p,r,c],i)=>{
     dummy.position.copy(p);dummy.scale.set(1.13*r,r,r);dummy.updateMatrix();
     o.setMatrixAt(i,dummy.matrix);o.setColorAt(i,c);
   });
   whale.add(o);
 }
 // Low falcate dorsal fin on the raised hump behind the midline.
 surfaceUV(loft(whale,skin,'y',[[.596,0,-2.75,.154,.66],[.838,0,-2.71,.168,.596],
   [1.023,0,-2.684,.13,.43],[1.16,0,-2.688,.073,.227],[1.325,0,-2.847,.027,.143],
   [1.397,0,-3.08,.002,.003]],24,16,p=>color(...p)));
 const p0=position.array.slice(),n0=normal.array.slice();
 function pose(age,deform=true) {
   const d=age-2.8,roll=-.54+.667*smooth(1.14,3.037,age)+2.079*smooth(2.88,4.87,age);
   const pitch=.976+.143*smooth(.74,2.25,age)-1.294*smooth(2.434,5.034,age);
   whale.position.set(2.651*d,7.97-(d<0?3.32:2.157)*d*d,-.724*d);
   whale.rotation.set(roll,.196+.065*smooth(2.85,4.83,age),pitch,'YZX');
   const flick=.43*sin(2.17*age-.77)-.21*cos(3.6*age);
   for(const {arm,s} of flippers){
     arm.rotation.set(-s*(.088+.317*cos(age*1.63+s*.52)),s*(-.43+.461*smooth(.91,2.64,age)-.173*smooth(3.52,4.62,age)),.21+.25*sin(1.29*age+s*.43),'YXZ');
   }
   // A travelling bend in the muscular tail stock. Use its final tangent to
   // orient the flukes, keeping their attachment continuous at every frame.
   tail.position.set(-5.94+.498*flick*flick,.096+1.557*flick,0);
   tail.rotation.set(.086*sin(2.43*age),.034*cos(1.5*age),-1.06*flick);
   if(!deform)return;
   for(let j=0;j<sections;j++){
     const x=p0[3*j*around];if(x>=-2.84)break;
     const f=clamp((-x-2.84)/3.1),a=-flick*f,c=cos(a),s=sin(a);
     for(let i=3*j*around,end=i+3*around;i<end;i+=3){
       position.array[i]=x+.498*f*f*f*flick*flick-s*p0[i+1];
       position.array[i+1]=1.557*f*f*flick+c*p0[i+1];
       normal.array[i]=c*n0[i]-s*n0[i+1];
       normal.array[i+1]=s*n0[i]+c*n0[i+1];
     }
   }
   position.needsUpdate=normal.needsUpdate=true;
 }
 return {whale,pose,flippers,position};
}

// Analytic ballistic trajectories keep the fan, detached spray and mist in
// sync during slow motion and after a seek, without stepping a particle sim.
function whitewater(root,model,map) {
 const random=seedRandom(527),uniforms={
   age:{value:0},light:{value:new T.Color()},noiseMap:{value:map},height:{value:1080}
 };
 const positions=[],motions=[],velocities=[],types=[];
 function emit(x,y,z,vx,vy,vz,birth,gravity,size,life,type=0){
   positions.push(x,y,z);velocities.push(vx,vy,vz);
   motions.push(birth,gravity,size,life);types.push(type);
 }
 const bp=[],bv=[],bq=[],uv=[],indices=[];
 const pulses=[
   // position, length/width, time, upward and outward speed, duration, density
   [-3.73,1.02,1.53,1.27,.816,8.55,2.56,.62,12500],
   [-4.95,1.33,1.21,1.18,1.58,6.71,2.08,.61,6700],
   [4.92,-1.34,5.45,1.32,4.403,12.23,4.52,.75,25600],
   [5.12,-1.61,5.64,1.63,4.792,7.32,5.4,.49,11000]
 ];
 for(const [cx,cz,length,width,begin,up,out,duration,count] of pulses){
   const phase=12*random(),impact=begin>4;
   function jet(a) {
     const c=cos(a),s=sin(a),jet=.51+.19*cos(7*a+phase)+.14*sin(13*a+phase)+.1*sin(29*a)+.06*cos(47*a);
     const r=.96+.076*sin(23*a+phase);
     const dx=.966*c+.258*s,dz=-.258*c+.966*s;
     const x=cx+r*(.966*c*length+.258*s*width),z=cz+r*(-.258*c*length+.966*s*width);
     const m=out*(.47+.74*jet);
     const birth=begin+.15*(1-jet)+.044*sin(5*a)+(impact?.103*c:0);
     return [x,z,dx*m,dz*m,up*(.48+.73*jet),birth];
   }
   const cols=456,rows=15;
   for(let i=0;i<=cols;i++){
     const [x,z,vx,vz,vy,birth]=jet(tau*i/cols);
     for(let j=0;j<=rows;j++){
       const k=bp.length/3,l=k-rows-1;
       bp.push(x,-.31,z);bv.push(vx,vy,vz);
       bq.push(birth,impact?11.89:10.4,random());
       uv.push(i/cols,j/rows);
       if(i&&j)indices.push(l-1,k-1,k,l-1,k,l);
     }
   }
   for(let i=0;i<count;i++){
     const a=tau*random(),[x,z,vx,vz,vy,birth]=jet(a);
     const k=.72+.47*random(),delay=duration*random()**2;
     const dx=x+.38*(random()-.5),dz=z+.38*(random()-.5);
     if(i%10===0) {
       // A slower veil of aerated water lingers above the breaking crest.
       emit(dx,.11,dz,vx*(.21+.46*random()),vy*(.16+.39*random()),vz*.57,
         birth+.26+delay,2.68,.23+random()*1.35,1.11+random()*1.62,1);
     }else{
       const v=vy*(.47+.86*random())*(1-.45*delay),h=k*(1+random()*.51);
       emit(dx,.027,dz,vx*h+random()-.31,v,vz*h+random()-.55,
         birth+delay,10.6+random()*2.1,.012+.072*random()**2,1.76+.73*random());
     }
   }
 }
 // Draining rivulets are emitted from actual fin, head and shoulder vertices
 // at their release time, then fall away under gravity in world space.
 const p=V(),q=V();
 for(let j=0;j<146;j++){
   const age=.883+j*.0243;
   model.pose(age,false);model.whale.updateMatrixWorld(true);
   for(let i=0;i<107;i++){
     const arm=model.flippers[i%2],flipper=i%5<2;
     const attr=flipper?arm.fin.geometry.attributes.position:model.position;
     const node=flipper?arm.fin:model.whale;
     const idx=Math.floor(random()*attr.count);
     q.fromBufferAttribute(attr,idx);
     if(!flipper&&q.x<-2.76)continue;
     p.copy(q).applyMatrix4(node.matrixWorld);
     if(p.y<.1)continue;
     const outward=flipper?arm.s:Math.sign(q.z);
     const vy=clamp((2.89-age)*.43)*4.57+random()-.84-Math.max(0,age-3)*3.04;
     emit(p.x,p.y,p.z,.43+random()*1.9,vy,outward*(.63+.94*random())-.62,
       age,8.91,.009+random()**2*.043,.58+random()*.94);
   }
 }
 const geo=new T.BufferGeometry(),curtain=new T.BufferGeometry();
 for(const [g,attributes] of [
   [geo,[['position',positions,3],['motion',motions,4],['velocity',velocities,3],['mist',types,1]]],
   [curtain,[['position',bp,3],['velocity',bv,3],['pulse',bq,3],['uv',uv,2]]]
 ])for(const [key,data,size] of attributes)g.setAttribute(key,new T.Float32BufferAttribute(data,size));
 curtain.setIndex(indices);
 const common={uniforms,transparent:true,depthWrite:false};
 const sheet=new T.Mesh(curtain,new T.ShaderMaterial({...common,side:T.DoubleSide,
 vertexShader:`
   attribute vec3 pulse,velocity;
   uniform float age;
   varying vec2 coord;
   varying float fill,seed;
   void main(){
     float t=max(0.,age-pulse.x),h=uv.y;
     float y=t*(velocity.y-.5*pulse.y*t);
     vec3 p=position;
     p.xz+=velocity.xz*t*(.13+.87*pow(h,1.96));
     p.y+=max(0.,y)*h*(.91+.18*pulse.z);
     coord=vec2(uv.x*9.,h*1.3-t*.27);
     fill=smoothstep(.01,.31,y)*(1.-smoothstep(.48,1.81,t));seed=pulse.z;fill*=1.-smoothstep(.32,.996,h);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,fragmentShader:`
   uniform sampler2D noiseMap;
   uniform vec3 light;
   varying vec2 coord;
   varying float fill,seed;
   void main(){
     float foam=texture2D(noiseMap,coord).a*.72+texture2D(noiseMap,coord*3.8).a*.28;
     float density=smoothstep(.372,.654,foam+.12*seed-.073)*fill;
     gl_FragColor=vec4(light*mix(vec3(.34,.73,.81),vec3(1.33),smoothstep(.22,.72,foam)),density*.65);
   }`}));
 sheet.frustumCulled=false;sheet.renderOrder=3;sheet.material.forceSinglePass=true;root.add(sheet);
 const spray=new T.Points(geo,new T.ShaderMaterial({...common,
 vertexShader:`
  attribute vec4 motion;attribute vec3 velocity;attribute float mist;
  uniform float age,height;
  varying float opacity,haze;
  void main(){
    float t=age-motion.x;
    vec3 p=position+velocity*t;
    p.y-=.5*motion.y*t*t;
    if(t<0.||t>motion.w||p.y<-.32){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
    }
    vec4 v=modelViewMatrix*vec4(p,1.);
    float size=.5*motion.z*height*projectionMatrix[1][1]/max(1.,-v.z);
    gl_PointSize=clamp(size,1.,121.);
    haze=mist;
    opacity=smoothstep(-.31,.12,p.y)*smoothstep(0.,.064+mist*.36,t)
       *(1.-smoothstep(.51,1.,t/motion.w))*mix(.936,.057,mist)*clamp(size,.38,1.);
    gl_Position=projectionMatrix*v;
  }`, fragmentShader:`
   uniform vec3 light; varying float opacity,haze;
   void main(){
     float d=distance(gl_PointCoord,vec2(.5));
     float a=1.-smoothstep(.205*(1.-haze),.5,d);
     gl_FragColor=vec4(light*(1.41-haze*.36-gl_PointCoord.y*.38),opacity*a);
   }`}));
 const viewport=new T.Vector4(),nightTint=new T.Color(.058,.139,.282);
 spray.onBeforeRender=r=>{uniforms.height.value=r.getCurrentViewport(viewport).w};
 spray.frustumCulled=false;spray.renderOrder=4;root.add(spray);
 return (age,w)=>{
   uniforms.age.value=age;
   const {dusk=0,storm=0,night=0,cover=0,flash=0}=w;
   uniforms.light.value.setRGB(.94+.25*dusk,.994-.33*dusk,1.08-.46*dusk)
    .multiplyScalar(1-.27*cover-.38*storm+flash*.89)
    .lerp(nightTint,night);
   sheet.visible=age<3.25||(age>=4.28&&age<6.72);
   spray.visible=age>=.71&&age<8.16;
 };
}

export function createWhale(scene) {
 const root=group(scene);root.name='Humpback breach';root.visible=false;
 const map=mottling(),animal=humpback(root,map),spray=whitewater(root,animal,map);
 animal.whale.traverse(o=>o.castShadow=false);
 return ({pass,weather={}})=>{
   root.visible=!!pass&&pass.age>=0&&pass.age<9;
   if(!root.visible)return;
   const {age,centerX,centerZ}=pass;
   root.position.set(centerX,-10,centerZ);
   animal.whale.visible=age>.67&&age<5.18;
   if(animal.whale.visible)animal.pose(age);
   spray(age,weather);
 };
}
