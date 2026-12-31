import * as T from 'three';
import {V,group,mat,mesh,ball,line,loft,seedRandom,mix,PI,tau,smooth,clamp,sin,cos} from './model.js';
import {coat,nape} from './plumes.js';
import {bone} from './rig.js';
import {eyeSocket} from './eye.js';
import {aviator,moisture} from './detail.js';

function grain(seed,amount,long){
 const n=512,bytes=new Uint8Array(n*n*4),r=seedRandom(seed);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   let a=i*tau/n,b=j*tau/n,x=long?a:b,y=long?b:a;
   let striation=sin(78*y+4*sin(x*2+y*5)+2.5*cos(4*x-y))+.69*cos(138*y+3*cos(4*x-9*y));
   let stain=sin(x*5+y*7+sin(y*18))*cos(y*11+x*3)+.48*cos(x*8-y*23+3*sin(x*3+y*9));
   let v=241+amount*(11*(r()-.5)+6*striation+6*stain);
   let p=(j*n+i)*4;
   bytes[p]=bytes[p+1]=bytes[p+2]=clamp(v/255)*255;bytes[p+3]=255;
 }
 const t=new T.DataTexture(bytes,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;
 return t;
}
const tissue=grain(830,1.39,true),grainHorn=grain(219,1.57,true);
const living=(map,rough,bump)=>mat(0xffffff,rough,0,{vertexColors:true,map,bumpMap:map,bumpScale:bump});
const horny=living(grainHorn,.471,.00136),flesh=living(tissue,.624,.00145),membrane=living(tissue,.671,.00161);
membrane.userData.transmission=.143;
flesh.userData.transmission=.055;
flesh.transparent=true;flesh.depthWrite=false;
horny.userData.transmission=.078;
// A second, redder layer runs along the elastic folds of the pouch.
function vellum(){
 const w=1536,h=512,raw=new Uint8Array(w*h*4),random=seedRandom(2297);
 const clampByte=x=>Math.min(255,Math.max(0,x));
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const u=i/w,v=j/h,k=4*(j*w+i);
   const dy=.041*sin(5.21*u+v*6)+.009*cos(13*u-29*v)+.003*sin(103*v+5.*u)+.00086*cos(163*u+41*v);
   const y=v+dy;
   const streak=sin(y*166+sin(y*51+4*u)+.46*cos(15*u))+.57*cos(y*374+1.7*sin(7*u+44*v));
   const cloud=sin(24*u+12*y+cos(44*y+22*u))*sin(15*y+4*u)+.45*sin(85*u+143*y+.7*cos(u*30));
   const creases=sin(73*y+4.5*u+1.43*cos(7*u+16*y));
   const micro=sin(y*609+2.1*sin(71*u+14*y)+cos(4*u))+cos(y*994+1.27*sin(113*u));
   const relief=streak*7.8+cloud*9.4+micro*4.9+7.23*creases-19*creases**16+(random()-.5)*29;
   raw[k]=clampByte(234+relief);raw[k+1]=clampByte(229+relief*1.43);raw[k+2]=clampByte(217+relief*1.78);raw[k+3]=255;
 }
 for(let i=0;i<76;i++){
   const x0=random()*.92,y0=.491-.361*random(),d=.039+.186*random(),a=4*random(),m=i%3?1:-1;
   for(let j=0;j<340;j++){
     const f=j/340,x=Math.floor((x0+m*f*d)*w);
     const y=(y0-f*(.058+.049*cos(a))+.011*sin(8*f+a)+.003*cos(f*31+a)+.001*sin(98*f))*h;
     if(x<0||x>=w)continue;
     for(let yj=Math.floor(y)-2;yj<=Math.floor(y)+2;yj++){
       const delta=sin(PI*f)*Math.exp(-((y-yj)**2)*.71);
       const k=4*(x+w*yj);
       raw[k+1]*=1.-.109*delta;raw[k+2]*=1.-.174*delta;
     }
   }
 }
 const map=new T.DataTexture(raw,w,h);map.generateMipmaps=true;map.wrapS=map.wrapT=T.RepeatWrapping;
 map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true;
 return map;
}
membrane.map=vellum();membrane.bumpMap=membrane.map;
function color(hex){return new T.Color(hex)}
function uv(o,scale=1){
 const p=o.geometry.attributes.position,uv=[];
 for(let i=0;i<p.count;i++)uv.push(p.getX(i)*scale,(p.getY(i)+p.getZ(i)*.46)*1.8);
 o.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 return o
}
// Upper and lower rami have the very same profile at the rictus. The flexible
// gular skin is suspended from the lower rim and folds into the base of the neck.
function bill(h,dew){
 const g=bone(h,'Maxilla'),lower=bone(g,'Mandible');
 const width=new T.CatmullRomCurve3([
   V(-.118,.005,-.143),V(-.075,.084,-.099),V(.003,.129,-.047),V(.071,.151,-.018),
   V(.17,.146,-.015),V(.263,.126,-.038),V(.365,.113,-.067),V(.55,.096,-.117),
   V(.762,.083,-.177),V(.983,.071,-.234),V(1.137,.062,-.273),V(1.248,.047,-.302),
   V(1.288,.028,-.318),V(1.298,.002,-.322)
 ],false,'catmullrom',.49);
 function jaw(t){return width.getPoint(t)}
 function along(x){
  let a=0,b=1;
  for(let i=0;i<17;i++){let mid=(a+b)/2;if(jaw(mid).x<x)a=mid;else b=mid}
  return (a+b)*.5;
 }
 let sections=106,start=along(.059);
 function thickness(x){return (.051+.052*Math.exp(-((x-.113)**2)*78)+.009*(1.-x))*smooth(.043,.146,x)*(1.-.69*smooth(1.228,1.31,x))}
 const faint=mat(0x652d25,.48);
 const maxilla=uv(loft(g,horny,'x',[[0,0,0,1,1],[1,0,0,1,1]],sections,72,(q,f,a)=>{
   const {x,y:w,z:y}=jaw(mix(start,1,f));
   let v=cos(a),s=sin(a),top=Math.max(0,v);
   const groove=top-.48-.031*sin(8*x);
   const ridge=(.0077+.007*(1.-smooth(.18,.665,x)))*top**29
      -.0042*Math.exp(-((groove*7)**2))+.0028*Math.exp(-(((top-.28)*14)**2));
   const h=thickness(x)*top**1.23+.0012*sin(29*x+3*a)*top+.0014*cos(19*a+1.5*x)*top;
   q[0]=x;q[1]=y+.006+h+ridge+.004*Math.min(v,0);q[2]=s*w*(.986+.006*cos(x*20));
   const c=color(0xff8231).lerp(color(0xe0a097),smooth(.16,1.14,x));
   c.lerp(color(0xffc372),.52*top).lerp(color(0xfff0c0),.49*top**23);
   c.lerp(color(0xbc442c),.82*Math.exp(-groove*groove*142));
   c.lerp(color(0xac4923),1.-smooth(.01,.136,v));
   c.lerp(color(0xffe3c4),.848*smooth(.151,.572,x)*smooth(.37,.88,v));
   c.lerp(color(0xf39c53),.92*(1.-smooth(.16,.28,x)));
   c.lerp(color(0xedc584),.46*smooth(.5,.93,top));
   c.lerp(color(0xffddb4),.64*smooth(.38,.87,top)*(1-smooth(.177,.268,x)));
   c.lerp(color(0xe47049),smooth(1.117,1.29,x));
   return c.multiplyScalar(.96+.049*sin(a*6+x*.52)+.036*cos(x*83+a*2)+.035*sin(x*12+a*13)+.025*cos(27*a+4*x+sin(19*x)));
 }),1.84);
 loft(g,faint,'x',[[0,0,0,1,1],[1,0,0,1,1]],100,36,(q,f,a)=>{
   const {x,y:w,z:y}=jaw(mix(start,1,f));
   q[0]=x;q[1]=y-.003+.006*cos(a);q[2]=w*sin(a)*.986
 });
 const sag=new T.CatmullRomCurve3([V(0,0,0),V(.092,.092,0),V(.19,.168,0),V(.33,.183,0),V(.51,.194,0),V(.67,.146,0),V(.786,.086,0),V(.903,.047,0),V(1,0,0)]);
 const rings=120,sides=168;
 const sac=uv(loft(lower,membrane,'x',[[0,0,0,1,1],[1,0,0,1,1]],rings,sides,(q,f,a)=>{
   const {x,y:w,z:y}=jaw(f);
   const v=cos(a),s=sin(a),down=Math.max(0,-v);
   const h=sag.getPoint(f).y,dist=smooth(.13,.48,f)*(1.-smooth(.72,.98,f));
   // The compliant throat hangs from the two lower rami. Pleats run
   // the length of the pouch and gather towards its narrow forward end.
   const phase=a+.043*sin(x*5+2*a)+.013*cos(8*x-5*a);
   const fold=sin(19*phase+1.3*x)+.51*cos(36*phase+.9*x+sin(3*a+2*x))+.28*sin(52*phase-3*x);
   const seam=Math.exp(-((sin(14*phase+1.88*x+.39*cos(6*x+4*a))*.3/.088)**2));
   const ripple=(.0032*fold-.0023*seam+.003*sin(10*phase-3*x))*(.49+.51*dist);
   const tension=smooth(.028,.41,down)*(1.-smooth(1.196,1.29,x));
   const skin=ripple*tension*smooth(-.05,.205,x)*(1.-.56*smooth(.76,.99,down));
   const belly=h+.057*sin(f*PI)**1.81+.009*sin(2*PI*f);
   q[0]=x;
   q[1]=y-.0116-(belly+skin)*down**.91+Math.max(0,v)*.006;
   q[2]=s*(w*(.97+.147*down-.151*down*down)+.85*skin)*(1.-.144*(1.-smooth(.012,.193,x)));
   const shadow=smooth(-.073,.232,x);
   const c=color(0xd58044).lerp(color(0xffc558),.847*shadow).lerp(color(0xed9674),smooth(.57,1.221,x));
   c.lerp(color(0xc84928),.76*down**1.23);
   c.lerp(color(0xe37859),.181*(.5+.5*sin(19*a+7*x+2.4*cos(x*13+a*2)))*down);
   c.lerp(color(0xab3413),.57*(1-smooth(0,.18,down)));
   c.lerp(color(0xa24038),smooth(.0,.47,v)*.73);
   c.lerp(color(0xaf4928),.168*seam*tension).lerp(color(0xffde8b),.31*smooth(.02,.24,down)*(1.-smooth(.27,.57,down)));
   return c.multiplyScalar((.84+.15*shadow)*(.97+.09*fold*tension+.032*cos(x*98+a)+.047*sin(36*a+4*x)-.063*seam*tension));
 }),2.3);
 // Long ridges of horn and a folded lip define the edge of the pouch.
 for(const side of [-1,1]){
   for(let j=0;j<2;j++){
    let path=[];
    for(let i=0;i<=60;i++){
     let {x,y:w,z:y}=jaw(mix(along(j?.088:.052),along(1.287),i/60));
     path.push([x,y+[ -.011,.007 ][j]+.00082*sin(x*24+j*5),(w*(j===2?.963:.985))*side])
    }
    const lip=mat([0xdc9664,0xeab786][j],.72);lip.userData.edge=true;
    line(j?g:lower,lip,path,[.0055,.0033][j],136,10);
   }
 }
 uv(loft(g,horny,'x',[[1.191,-.259,0,.003,.003],[1.228,-.265,0,.013,.029],[1.265,-.277,0,.022,.041],[1.29,-.299,0,.028,.034],[1.303,-.332,0,.018,.024],[1.293,-.356,0,.007,.013],[1.278,-.366,0,.001,.001]],36,36,(q,t,a)=>color(0xc64e2b).lerp(color(0xff9662),.53+.32*cos(a)+.059*sin(13*a+t*4)).lerp(color(0xb55532),smooth(.48,1,t))));
 const droplets=[],random=seedRandom(5327);
 for(let i=0;i<67;i++){
   const k=(18+Math.floor(random()*82))*72+(72+Math.floor(random()*32-16))%72;
   const p=V().fromBufferAttribute(maxilla.geometry.attributes.position,k);
   droplets.push([...p.toArray(),.0009+.0034*random()**2]);
 }
 dew.add(g,droplets);
 // Texture coordinates follow the changing arc of the suspended throat.
 const arc=sac.geometry.attributes.uv;
 for(let i=0;i<arc.count;i++){
   const a=i%sides*tau/sides;
   arc.setXY(i,sac.geometry.attributes.position.getX(i)*.66+.088,.53+.454*cos(a)+.006*sin(7*a+.06*(i/sides)));
 }
 // Stretch both cheeks between the moving jaw and the upper palate.
 const webs=[];
 for(const side of [-1,1]){
   const geo=new T.PlaneGeometry(1,1,36,8),p=geo.attributes.position;
   const col=[],edge=[];
   for(let j=0;j<=8;j++)for(let i=0;i<=36;i++){
     const u=i/36,v=j/8;
     const {x,y:w,z:y}=jaw(mix(along(.083),along(.562),u-.37*u*sin(v*PI)));
     const z=w*(.946-.123*sin(v*PI))*side;
     edge.push([x,y-.006,z,v]);
     const c=color(0x411622).lerp(color(0xb74a41),.79*u**2+.16*cos(v*PI*2));
     col.push(c.r,c.g,c.b);
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
   const web=mesh(g,geo,mat(0xffffff,.64,0,{vertexColors:true,side:T.DoubleSide}));
   web.frustumCulled=false;webs.push({geo,p,edge});
 }
 const skin=sac.geometry.attributes.position;
 const relaxed=skin.array.slice();
 const fibres=Float32Array.from({length:sides},(_,i)=>Math.max(0,-cos(i*tau/sides)));
 const pulse=new Float32Array(sides);
 skin.setUsage(T.DynamicDrawUsage);
 lower.userData.pulse=(t,joy)=>{
   for(const {geo,p,edge} of webs){
    for(let i=0;i<edge.length;i++){
     const [x,y,z,v]=edge[i],a=lower.rotation.z*v;
     p.setXYZ(i,x*cos(a)-y*sin(a),y*cos(a)+x*sin(a)+.007-.014*v,z);
    }
    p.needsUpdate=true;geo.computeVertexNormals();
   }
   const breath=.043*sin(t*3.81)+.019*sin(t*6.14)+.116*joy;
   for(let i=0;i<sides;i++)pulse[i]=.011*sin(6*i*tau/sides+t*4);
   for(let j=0;j<=rings;j++){
    const u=j/rings,base=breath+.016*sin(12*u-7*t),travel=.154*sin(PI*u);
    for(let i=sides/4+1;i<3*sides/4;i++){
     const k=3*(i+j*sides),pressure=(base+pulse[i])*fibres[i];
     skin.array[k+1]=relaxed[k+1]-travel*pressure;
     skin.array[k+2]=relaxed[k+2]*(1.+.57*pressure);
    }
   }
   skin.needsUpdate=true;
 };
 return lower;
}
function orbital(h,s,head){
 const P=head.geometry.attributes.position;
 const g=new T.BufferGeometry(),pos=[],col=[],idx=[],tex=[];
 const n=132,m=28;
 for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
   const a=i*tau/n,v=j/m,dx=cos(a),dy=sin(a);
   const f=1.+.048*sin(5*a+.5)+.034*sin(11*a)+.022*cos(37*a)+.018*cos(59*a);
   const len=v*(dx>0?.154+.002*dx**4:.107)*f;
   const x=.086+dx*len,y=.036+(dy>0?.061:.066)*dy*v*(1.-.263*dx)*f-.037*Math.max(0,dx)**2*v*v+.007*dx*v;
   let k=0;
   while(k<115&&P.getY(56*(k+1))<y)k++;
   const w=(y-P.getY(56*k))/(P.getY(56*(k+1))-P.getY(56*k));
   const surface=row=>{
     const l=P.getX(row*56+42),r=P.getX(row*56+14);
     const u=clamp((x-l)/(r-l));
     return P.getZ(row*56)*2*Math.sqrt(u*(1-u));
   };
   const skin=mix(surface(k),surface(k+1),w);
   const d=Math.hypot(x-.086,y-.036);
   const pleat=.00069*sin(521*d+.68*sin(7*a)+.75*sin(19*a))+.00039*cos(37*a+v*3)+.00038*sin(26*a+v*12.5);
   const eye=.167-(x-.086)*.403-.45*(y-.036)**2;
   const rim=smooth(.029,.082,d);
   const z=mix(eye,skin-.003,rim)+.002+.0024*sin(a)*sin(v*PI)+pleat;
   const z2=z-.014*smooth(.661,1,v)-.029*smooth(.146,.214,x);
   // Sink the leading edge under the keratin and feather the exposed skin.
   const tone=(.948+pleat*49+.031*cos(28*a+v*5.))*(1.-.138*smooth(.047,.093,y));
   const c=color(0xffbc66).lerp(color(0xc0543e),.234+.238*sin(a*2+.4)+.101*cos(9*a+v*1.1));
   c.lerp(color(0xf5a044),smooth(.102,.231,x)).lerp(color(0x973b27),1.-smooth(.017,.052,d)).multiplyScalar(tone);
   const down=smooth(.407,.812,v+.051*sin(a*15)+.027*cos(42*a))*(1.-smooth(.116,.178,x));
   c.lerp(color(0xffe6c8),.692*down).lerp(color(0xf4b37e),.91*smooth(.123,.187,x));
   // Bare skin grades into the feather tract in the last few millimetres.
   const border=Math.max(smooth(.481,.831,v),smooth(.115,.182,x),smooth(.048,.076,d));
   const alpha=1.-border*smooth(.031,.057,d);
   pos.push(x,y,z2*s);tex.push(x*6,y*5);col.push(...c.toArray(),alpha);
   if(j){let p=j*n+i,q=j*n+(i+1)%n;if(s>0)idx.push(p-n,p,q,p-n,q,q-n);else idx.push(p-n,q,p,p-n,q-n,q)}
 }
 g.setIndex(idx);
 for(const [name,data,size] of [['position',pos,3],['color',col,4],['uv',tex,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 g.computeVertexNormals();mesh(h,g,flesh,0,0,0,false);
 return eyeSocket(h,s);
}
export function makeHead(root){
 const h=bone(root,'Skull',.103,2.334,0);
 const head=coat(h,[
  [-.617,0,-.104,.124,.142],[-.559,0,-.1,.145,.174],[-.486,0,-.116,.136,.161],[-.391,0,-.164,.124,.144],
  [-.298,0,-.207,.121,.149],[-.231,0,-.203,.126,.164],[-.178,0,-.161,.135,.182],[-.132,0,-.104,.142,.202],[-.085,0,-.059,.156,.22],[-.033,0,-.015,.169,.232],[.028,0,-.014,.18,.248],[.084,0,-.022,.165,.223],[.139,0,-.044,.134,.177],[.182,0,-.067,.086,.11],[.199,0,-.074,.003,.004]
 ],true);
 const dew=moisture(),crest=nape(h);
 const goggles=group(h);
 aviator(goggles,head,dew);
 // Seat the leather eyecups in the crown. Replace the white paint strokes
 // with a broad sky reflection over the two moving, convex lenses.
 goggles.traverse(o=>{
   if(o.name==='Goggle lens'){
     o.position.y-=.009;
     o.scale.set(1.02,1.015,.96);
   }
   if(!o.isMesh)return;
   if(o.material.isMeshBasicMaterial)o.visible=false;
   if(!o.material.isMeshPhysicalMaterial)return;
   const m=o.material;
   m.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
       float horizon=smoothstep(-.10,.09,skyRay.y);
       float fade=1.-smoothstep(.0,.87,skyRay.y);
       float cloud=smoothstep(.3,.69,skyRay.y+.065*sin(skyRay.x*9.));
       vec3 sea=mix(vec3(.004,.013,.018),vec3(.13,.284,.387),horizon*fade);
       outgoingLight+=sea*(.49+.51*cloud)*min(1.,diffuseColor.b*9.);
       #include <opaque_fragment>`);
   };
 });
 // The narrow belt follows the skull around the high brow.
 const strap=goggles.children[0];
 for(const piece of strap.children.slice(0,3)){
   const attr=piece.geometry.attributes.position;
   for(let i=0;i<attr.count;i++){
     const x=attr.getX(i),z=attr.getZ(i),front=clamp((x+.11)/.456);
     const middle=.169+.064*x/Math.max(.1,Math.hypot(x,z));
     attr.setY(i,mix(attr.getY(i),middle,.17)+.002*front);
   }
   piece.geometry.computeVertexNormals();
 }
 const lower=bill(h,dew);
 const eyes=[orbital(h,-1,head),orbital(h,1,head)];
 return {h,crest,lower,eyes,dew,head,materials:[horny,flesh,membrane]};
}
