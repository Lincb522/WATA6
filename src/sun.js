import * as T from 'three'
import {seedRandom,group,tau,sin,cos} from './model.js'

// Two coherent 3-D noise fields packed into one wrapping RGBA tile. Adjacent
// Z slices live 37 columns and 17 rows apart. Evaluate in local sphere space
// to avoid skin seams and polar stretching as the photosphere rotates.
let tile
function convection(){
 if(tile)return tile
 const r=seedRandom(83742),data=new Uint8Array(256*256*4)
 for(let k=0;k<data.length;k+=4){
   data[k]=Math.floor(256*r());data[k+1]=Math.floor(256*r())
 }
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=(y*256+x)*4,n=(((y+17)&255)*256+((x+37)&255))*4
   data[k+2]=data[n];data[k+3]=data[n+1]
 }
 tile=new T.DataTexture(data,256,256)
 tile.wrapS=tile.wrapT=T.RepeatWrapping
 tile.minFilter=tile.magFilter=T.LinearFilter
 tile.needsUpdate=true
 tile.name='Helios / convection'
 return tile
}
// Emit the same expression in GLSL and WGSL. An explicit base LOD keeps
// the Z-slice packing intact. Each frequency is limited by pixel footprint.
function gas(name,point){
 const u=name+'Cell',f=name+'Frac',w=name+'Curve',raw=name+'Texel'
 return `
 vec3 ${u}=floor(${point});
 vec3 ${f}=fract(${point});
 vec3 ${w}=${f}*${f}*(vec3(3.)-2.*${f});
 vec4 ${raw}=readGas((${u}.xy+vec2(37.,17.)*${u}.z+${w}.xy+vec2(.5))/256.);
 vec2 ${name}=mix(${raw}.xy,${raw}.zw,${w}.z)-vec2(.5);
 `
}
export const photosphere=`
 vec3 n=normalize(localPos);
 vec3 lookRay=normalize(sight);
 float mu=clamp(dot(normalize(radial),lookRay),0.,1.);
 float pix=length(fwidth(n));
 float t=phase*.041;
 vec3 phaseVec=vec3(t,-t,t*.71);
 vec3 zone=n*5.2+phaseVec*.13;
 ${gas('a','zone')}
 vec3 vortex=n*13.1+vec3(a,a.x)*2.84+phaseVec*.63;
 ${gas('b','vortex')}
 vec3 flows=n*26.+vec3(a.y,a.x,a.x)*5.16+vec3(b,b.y)*2.11+phaseVec;
 ${gas('c','flows')}
 vec3 wisps=n*69.+vec3(c.y,b.x,c.x)*2.8+vec3(b,b.y)*4.7-phaseVec*2.12;
 ${gas('d','wisps')}
 vec3 plasma=n*166.+vec3(c,d.x)*1.32+vec3(b,a.x)*3.85+phaseVec*3.07;
 ${gas('e','plasma')}
 vec3 granules=n*353.+vec3(e,e.x)*1.32-phaseVec*3.17;
 ${gas('h','granules')}
 float medium=1.-smoothstep(.012,.071,pix);
 float fine=1.-smoothstep(.004,.022,pix);
 float small=1.-smoothstep(.002,.011,pix);
 float belt=1.-smoothstep(.37,.93,abs(n.y));
 float flux=(a.x*.65-b.y*.39+c.y*.3+d.x*.21*medium);
 float field=smoothstep(.037,.50,flux)*belt;
 float freckles=(a.y*.16-b.x*.21+c.y*.26+d.y*.32*medium+e.y*.21*fine+h.x*.24*small);
 float dark=smoothstep(.245,.407,flux+b.x*.11+freckles*.29)*smoothstep(.064,.26,a.y-c.x*.2)*belt;
 float fibres=(1.-smoothstep(.014,.137,abs(d.x*.94+c.y*.25+e.x*.19)))*medium;
 float ribbon=(1.-smoothstep(.013,.097,abs(c.x+b.x*.31+d.y*.18)))*medium;
 float cell=(.205-abs(e.y))*fine+(.19-abs(h.y))*.97*small;
 float limb=.36+.69*pow(mu,.57);
 float filament=smoothstep(.09,.27,a.y-.32*c.y)*smoothstep(.046,.23,b.x-.36*c.x);
 float channel=1.-smoothstep(.004,.078,abs(c.x+.26*d.x-.37*b.y));
 float heat=clamp(.49+flux*.59+freckles*1.21+cell*.96+field*.22-.87*dark,.02,1.28);
 float flares=(fibres*.72+ribbon*.75)*(.123+field*1.61)*(1.-dark);
 float veins=1.-.74*filament*channel*medium;
 vec3 amber=(vec3(.265,.026,.002)+vec3(1.93,.39,.027)*heat*heat+vec3(.88,.206,.019)*heat)*veins;
 vec3 fire=(amber*(1.-.92*dark)+vec3(2.86,1.04,.22)*flares)*limb;
 vec3 edge=vec3(2.32,.50,.056)*exp(-mu*16.);
 vec3 naked=vec3(3.74,2.87,1.24)*(.64+.6*mu)+fire*2.4;
 return vec4(mix(fire+edge,naked,glare),1.);
`
// Ray impact parameter above the photosphere, in stellar radii. The halo
// is drawn on the back of a larger volume, naturally masked by solid bodies.
export const corona=`
 vec3 viewDir=normalize(sight);
 vec3 ray=normalize(radial);
 float h=max(0.,(2.12+glare*5.88)*length(cross(viewDir,ray))-1.);
 vec3 axis=normalize(ray-dot(viewDir,ray)*viewDir+vec3(.00001));
 float t=phase*.074;
 vec3 winds=axis*5.31+vec3(t*.085,h*.71,.35*h);
 ${gas('wind','winds')}
 vec3 fan=axis*22.36+vec3(wind,wind.x)*1.82+vec3(t*.36,h*2.4,-t*.27);
 ${gas('wisp','fan')}
 vec3 threads=axis*124.2+vec3(wind,wisp.x)*3.2+vec3(t*.9,h*4.5,t*.31);
 ${gas('thread','threads')}
 float depth=clamp(.56+wind.x*.69+wisp.x*.44+thread.x*.29,.05,1.07);
 float surge=1.+wind.y*.54+wisp.y*.67+thread.y*.44;
 float rayleigh=exp(-h*(9.8-8.26*depth));
 float fine=exp(-h*(52.-38.*depth));
 float rim=exp(-h*(155.-105.*depth));
 float sparks=(.56+.68*depth)*surge;
 vec3 halo=vec3(.25,.077,.021)*rayleigh*depth+vec3(.92,.127,.021)*fine+vec3(1.73,.54,.086)*rim;
 vec2 p=normalize(localPos.xy+vec2(.00001));
 float thin=min(abs(p.x*.67-p.y*.742),abs(p.y*.67+p.x*.742));
 float diffraction=exp(-abs(p.y)*39.)*.57+exp(-thin*86.)*.33;
 float glow=(1.21+.29*depth)*exp(-h*1.39)+(.18+diffraction)*exp(-h*.53);
 vec3 white=glow*vec3(.84,.53,.233)+halo*sparks*1.9;
 vec3 radiance=mix(halo*sparks*(1.-smoothstep(.68,1.115,h)),white,glare);
 return vec4(radiance*(1.-smoothstep(5.,6.9,h)),1.);
`
function glSun(map,clock,glare){
 const vertexShader=`
 varying vec3 radial,sight,localPos;
 void main(){
   localPos=position;
   radial=mat3(modelMatrix)*position;
   sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
 function layer(s){
   const m=new T.ShaderMaterial({vertexShader,fog:false,
     uniforms:{gasMap:{value:map},phase:clock,glare},
     fragmentShader:`
       varying vec3 radial,sight,localPos;
       uniform float phase,glare;
       uniform sampler2D gasMap;
       vec4 readGas(vec2 st){return textureLod(gasMap,st,0.);}
       void main(){${s.replace('return vec4(','gl_FragColor=vec4(')}
         #include <colorspace_fragment>
       }
     `})
   return m
 }
 return [layer(photosphere),layer(corona)]
}

// Bundles of luminous magnetic loops, anchored a little inside the surface.
// Individual ribbons vary in arc, thickness, depth and inclination. The
// brighter spine fades to black on both edges for additive anti-aliasing.
function prominence(root,angle,length,height,tilt,count,rng){
 const pivot=group(root)
 pivot.rotation.z=angle
 const geo=new T.BufferGeometry(),p=[],c=[],idx=[]
 const segments=43
 for(let strand=0;strand<count;strand++){
   const u=rng(),z=rng(),shape=rng()*tau
   const lift=height*(.58+.42*u)
   const bend=tilt+.26*(rng()-.5),skew=.08*(rng()-.5)
   const w=(strand%5?.0028:.012)*(.76+.38*rng())
   const glow=(.44+.97*rng())*(strand%5?.88:.15)
   for(let j=0;j<=segments;j++){
     const s=j/segments,phase=s*Math.PI,arch=sin(phase)
     const curl=shape+phase*6+sin(phase*3+z*2)
     const a=length*(s-.5)*(.69+.45*u)+bend*lift*arch+skew+.009*arch*sin(curl)
     const depth=(z-.5)*.16+.047*arch*sin(curl*.59)
     const radius=.963+arch*lift+.012*arch*cos(curl)
     const thick=w*(.88+.38*cos(curl))
     const light=glow*(.64+.26*cos(curl*2-z*2)+.35*absCos(phase))
     const n=p.length/3
     for(let k=-1;k<=1;k++){
       p.push(cos(a)*(radius+k*thick),sin(a)*(radius+k*thick),depth)
       if(k)c.push(0,0,0)
       else c.push(light*2.4,light*.48,light*.073)
     }
     if(j)idx.push(n-3,n-2,n,n,n-2,n+1,n-2,n-1,n+1,n+1,n-1,n+2)
   }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 geo.setIndex(idx);geo.computeVertexNormals()
 const m=new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,depthWrite:false,
   blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true})
 const plume=new T.Mesh(geo,m)
 plume.name='Solar prominence'
 pivot.add(plume)
 return t=>{
   plume.scale.x=.994+.015*sin(t*.63+angle)+.012*cos(t*.8+tilt)
   plume.rotation.x=.2*sin(t*.57+angle)
   plume.rotation.z=.014*cos(t*.45+tilt)
   m.opacity=.73+.23*sin(t*1.6+angle)+.04*cos(t*5.65+tilt)
 }
}
const absCos=x=>Math.abs(cos(x))
export function* solarPhotosphere(root,gpuSun){
 const timer={value:0},glare={value:0},[face,rim]=(gpuSun||glSun)(convection(),timer,glare)
 face.name='Sun / photosphere';rim.name='Sun / corona'
 Object.assign(rim,{side:T.BackSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending})
 const sphere=new T.SphereGeometry(1,156,90)
 const orb=new T.Mesh(sphere,face),halo=new T.Mesh(sphere,rim)
 halo.scale.setScalar(2.12)
 root.add(orb,halo)
 const rng=seedRandom(21371),loops=[]
 for(const params of [[.47,.34,.285,.39,44],[.86,.23,.143,-.48,23],[2.64,.29,.192,-.51,34],
   [3.83,.27,.269,.51,35],[4.05,.2,.139,-.18,18],[5.62,.19,.146,.1,17],[1.85,.15,.13,.62,15]]){
   yield
   loops.push(prominence(root,...params,rng))
 }
 return (t,selected)=>{
   timer.value=t
   glare.value=selected?0:1
   halo.scale.setScalar(selected?2.12:8)
   orb.rotation.set(.11,.46+t*.031,-.22)
   for(const tick of loops)tick(t)
   for(let i=2;i<root.children.length;i++)root.children[i].visible=selected
 }
}
