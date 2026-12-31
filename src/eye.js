import * as T from 'three';
import {bone,sideName} from './rig.js';
import {PI,tau,sin,cos,group,ball,mat,mesh,V,mix,smooth,clamp,line,seedRandom} from './model.js';

// Radial pigment fibres have two independent branching scales. The eye rotates
// beneath a stationary corneal dome, so its reflections stay with the world.
function pigment(){
 const n=512,d=new Uint8Array(n*n*4),r=seedRandom(4711);
 const nodes=Float32Array.from({length:256},r);
 const noise=x=>mix(nodes[Math.floor(x)&255],nodes[(Math.floor(x)+1)&255],smooth(0,1,x-Math.floor(x)));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i+.5)/256-1,y=(j+.5)/256-1,R=Math.hypot(x,y);
   const a=Math.atan2(y,x),f=a*40.743665+.98*sin(R*14+sin(34*a))+.57*sin(5*a);
   const rays=noise(f)*.42+noise(3*f+sin(71*a))*.18+noise(f*.25)*.32+.08*r();
   const burn=.86+.173*cos(6.3*R+sin(a*5))+.131*sin(a*9)+.08*sin(79*a+R*22);
   let c=new T.Color(0x856938).lerp(new T.Color(0xffde89),rays).lerp(new T.Color(0xdeddb7),clamp((R-.5)*2.55));
   c.multiplyScalar((.36+1.32*rays)*burn);
   c.lerp(new T.Color(0x473726),.84*(1-smooth(.52,.668,R+.06*rays)));
   c.lerp(new T.Color(0x2c211c),smooth(.78,.959,R-.04*rays));
   c.lerp(new T.Color(0x03070a),1-smooth(.552,.57,R+.004*sin(21*a)));
   c.convertLinearToSRGB();
   let k=(j*n+i)*4;d[k]=clamp(c.r)*255;d[k+1]=clamp(c.g)*255;d[k+2]=clamp(c.b)*255;d[k+3]=255;
 }
 const tex=new T.DataTexture(d,n,n);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
const iris=pigment();
export function eyeSocket(h,side){
 const eye=bone(h,'Orbit'+sideName(side),.086,.036,.168*side);
 eye.rotation.y=side*.378;eye.scale.set(.836,.808,.824*side);
 const shadow=mat(0x7a3f26,.53);
 ball(eye,shadow,0,0,-.004,.048,.043,.015);
 const gaze={value:new T.Vector2()},pupil={value:1};
 const clear=new T.MeshPhysicalMaterial({map:iris,roughness:.31,clearcoat:.62,clearcoatRoughness:.049,envMapIntensity:1.42});
 clear.userData.iris={gaze,pupil};
 clear.onBeforeCompile=s=>{
   s.uniforms.gaze=gaze;s.uniforms.pupil=pupil;
   s.fragmentShader='uniform vec2 gaze; uniform float pupil;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     vec2 uv=(vMapUv-.5)*2.;
     vec2 lens=uv-gaze*(1.-smoothstep(.48,1.,length(uv)));
     lens*=1.+(pupil-1.)*(1.-smoothstep(.54,.87,length(lens)));
     diffuseColor.rgb*=texture2D(map,lens*.5+.5).rgb*mix(.29,1.18,smoothstep(-.79,.23,-uv.y));
   `).replace('#include <opaque_fragment>',`
     vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float glint=smoothstep(.04,.42,reflection.y)*(1.-smoothstep(.71,.83,reflection.y));
     glint*=.19+.81*smoothstep(-.2,.6,reflection.x);
     float incandescence=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
     float cap=mix(.21,1.7,smoothstep(.51,.65,length(vMapUv*2.-1.-gaze)));
     outgoingLight*=cap/max(cap,incandescence);
     outgoingLight+=vec3(.23,.36,.55)*glint*.34;
     #include <opaque_fragment>`);
 };
 const lens=new T.SphereGeometry(1,60,36),p=lens.attributes.position;
 for(let i=0;i<p.count;i++)lens.attributes.uv.setXY(i,.5+.5*p.getX(i),.5+.5*p.getY(i));
 const cornea=mesh(eye,lens,clear,0,0,.008,false);cornea.scale.set(.0383,.0367,.0149);
 // A catchlight under the brow, with a much smaller secondary glint.
 const pin=new T.MeshBasicMaterial({color:new T.Color(2.3,2.19,1.99)});
 ball(eye,pin,.0101,.0167,.0205,.0035,.00316,.0011,true).castShadow=false;
 ball(eye,pin,.0163,.0128,.0209,.0013,.00124,.0007,true).castShadow=false;
 const rims=[];
 for(const sign of [-1,1]){
  const geo=new T.BufferGeometry(),steps=44,rows=7,idx=[],colors=[];
  for(let i=0;i<=steps;i++)for(let j=0;j<rows;j++){
    const k=i*rows+j;
    if(i&&j)idx.push(k-rows-1,k-1,k,k-rows-1,k,k-rows);
    const c=new T.Color([0x20181a,0x462219,0x884029,0xf9b669,0xe29b59,0xc77642,0xe79a58][j]);
    colors.push(...c.multiplyScalar((.83+.159*sin(PI*i/steps))*(.95+.052*sin(i*6.8))).toArray());
  }
  const pos=new T.BufferAttribute(new Float32Array((steps+1)*rows*3),3);
  geo.setIndex(idx);geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const lid=mesh(eye,geo,mat(0xffffff,.52,0,{side:T.DoubleSide,vertexColors:true}),0,0,0,false);
  lid.frustumCulled=false;
  rims.push(b=>{
    for(let i=0;i<=steps;i++){
     const x=i/steps*2-1,arc=Math.sqrt(Math.max(0,1-x*x));
     const opening=arc*(sign>0?.0321:-.0287)*(1.-b)*(1.-.096*x);
     for(let j=0;j<rows;j++){
       const v=[0,.064,.152,.32,.53,.81,1][j];
       const X=x*(.0387+.01*v);
       const Y=.0022*x+mix(opening+.0016*arc*b,arc*.043*sign,v);
       const z=.008+.015*Math.sqrt(Math.max(0,1.-(X/.039)**2-(Y/.037)**2));
       pos.setXYZ(i*rows+j,X,Y,z+.0029+.0019*sin(PI*v)-.008*v**6+(sign>0?.0006:0));
     }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  });
 }
 let last=-1;
 return (blink,look,t,focus=0,light=1,pitch=0)=>{
   const b=clamp(blink+.018*sin(1.5*t)+.024+.02*focus);
   if(Math.abs(b-last)>.001){for(const close of rims)close(b);last=b}
   const shift=sin(1.882*t+.41*sin(3.59*t));
   gaze.value.set(.091+.046*Math.tanh(5*shift)+.113*side*look+.135*focus,.018*sin(t*3.1)+.111*pitch);
   pupil.value=1.-.21*(1.-light)+.014*cos(t*2.34);
   pin.color.setRGB(2.3,2.19,1.99).multiplyScalar(.36+.64*light);
 };
}
