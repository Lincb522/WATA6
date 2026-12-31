import {reefRelief} from './reefRelief.js'
import {seafloorRay,seafloorLight,seaTransparency} from './reefOptics.js'
import * as T from 'three';
import {PI,tau,cos,sin,seedRandom,V,mesh} from './model.js';

// Four bands of directional wind waves. The repeatable slope field uses integral
// wave vectors, so mip filtering remains continuous even at extreme grazing angles.
export function spectrum(){
 const n=256,N=n*n,slope=new Float32Array(N*3),bytes=new Uint8Array(N*4);
 const rand=seedRandom(7295),s=Float32Array.from({length:n},(_,i)=>sin(i*tau/n));
 for(let j=0;j<112;j++){
   const phi=rand()*tau,k=3+rand()**1.89*48;
   const a=Math.round(k*cos(phi)),b=Math.round(k*sin(phi)),start=rand()*n|0;
   const amplitude=1./(1+k*.07),ax=amplitude*a/k,az=amplitude*b/k;
   for(let y=0;y<n;y++){
     let q=start+b*y;
     for(let i=3*y*n,end=i+3*n;i<end;i+=3,q+=a){
       let v=s[q&255];slope[i]+=v*ax;slope[i+1]+=v*az;slope[i+2]+=s[(q+64)&255]*amplitude;
     }
   }
 }
 for(let i=0;i<N;i++){
  bytes[i*4]=127+126*Math.tanh(slope[i*3]*.126);
  bytes[i*4+1]=127+126*Math.tanh(slope[i*3+1]*.126);
  bytes[i*4+2]=127+126*Math.tanh(slope[i*3+2]*.124);
  bytes[i*4+3]=rand()*255;
 }
 const tex=new T.DataTexture(bytes,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
 return tex;
}
// Bake a tile of bent sun rays once. Focusing emerges where refracted rays
// converge on the sand. Other channels store reef relief and foam cell walls.
export function littoral(){
 const size=256,count=size*size,rand=seedRandom(347),rgba=new Uint8Array(4*count);
 const hash=Float32Array.from({length:count},rand),flux=new Float32Array(count);
 const field=(x,y,n)=>{
   const i=Math.floor(x),j=Math.floor(y),m=n-1,a=x-i,b=y-j;
   const u=a*a*(3-2*a),v=b*b*(3-2*b);
   const at=(x,y)=>hash[(x&m)+((y&m)<<8)];
   return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
 };
 const idx=(x,y)=>(x&255)+((y&255)<<8);
 const waves=Array.from({length:22},()=>{
   const a=rand()*tau,k=3+rand()*11;
   return [Math.round(k*cos(a)),Math.round(k*sin(a)),rand()*512|0,6/(k*k)];
 });
 const sine=Float32Array.from({length:512},(_,i)=>sin(i*tau/512));
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
   let x=i*.5,y=j*.5;
   for(let k=0;k<waves.length;k++){
     const w=waves[k],q=sine[(i*w[0]+j*w[1]+w[2])&511]*w[3];
     x+=q*w[0];y+=q*w[1];
   }
   const a=Math.floor(x),b=Math.floor(y),r=x-a,s=y-b;
   flux[idx(a,b)]+=(1-r)*(1-s);flux[idx(a+1,b)]+=r*(1-s);
   flux[idx(a,b+1)]+=(1-r)*s;flux[idx(a+1,b+1)]+=r*s;
 }
 for(let j=0;j<256;j++)for(let i=0;i<256;i++){
   const u=i/256,v=j/256,k=idx(i,j);
   const x=u+.083*field(5+u*4,v*4,4),y=v+.072*field(u*8,3+v*8,8);
   let rock=.0,amp=.368;
   for(let f=4;f<=128;f*=2){
     rock+=amp*field(f*x,f*y,f);amp*=.684;
   }
   const a=i/8,b=j/8;let d=4,e=4;
   for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++){
     const p=(i>>3)+m,q=(j>>3)+n,z=idx(p&31,q&31);
     const r=(p+hash[z]-a)**2+(q+hash[z+38]-b)**2;
     e=Math.min(e,Math.max(d,r));d=Math.min(d,r);
   }
   const light=.68*flux[k]+.08*(flux[idx(i+1,j)]+flux[idx(i-1,j)]+flux[idx(i,j-1)]+flux[idx(i,j+1)]);
   rgba[k*4]=Math.min(255,light*17);
   rgba[k*4+1]=Math.min(255,rock*255);
   rgba[k*4+2]=255*Math.exp(-8.3*(Math.sqrt(e)-Math.sqrt(d)));
   rgba[k*4+3]=255*field(u*4+2,v*4+1,4);
 }
 const map=new T.DataTexture(rgba,size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
 map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
export const swells=[
 [.91,.424,16.1,.141,1.2],[.39,.921,10.65,.103,4.4],[-.51,.86,7.12,.079,2.1],
 [.944,-.33,4.88,.043,3.53],[.04,.999,3.17,.026,4.1],[-.88,.475,2.18,.014,.761]
];
export function wavePoint(x,z,t,wind){
 let y=-10,dx=0,dz=0;
 for(const [a,b,len,height,phase] of swells){
  const k=tau/len,s=k*(a*x+b*z)-Math.sqrt(9.81*k)*t+phase,A=height*(.61+wind*1.37);
  y+=sin(s)*A;dx+=a*k*cos(s)*A;dz+=b*k*cos(s)*A;
 }
 return {y,dx,dz};
}
const vs=`
 varying vec3 wp;varying vec3 grad;varying float peak;
 uniform float t,wind;
 uniform vec3 breach;
 // Displaced, decaying pressure fronts. Remove the normal component of
 // the displacement in a separate pass so that specular light travels with it.
 void pressure(inout vec3 p,vec2 delta,float age,float energy,float width){
   if(age<0.||age>5.)return;
   vec2 local=mat2(.967,.255,-.255,.967)*delta;
   local.x-=clamp(local.x,-width,width);
   float d=length(local);
   float front=d-(1.28+3.13*age);
   float envelope=exp(-.55*front*front)*smoothstep(0.,.34,age)*(1.-smoothstep(1.,4.3,age));
   float phi=front*2.38;
   float a=energy*envelope;
   p.y+=a*cos(phi);
   vec2 g=(local/max(d,.001))*mat2(.967,.255,-.255,.967);
   grad.xz-=a*g*(2.38*sin(phi)+1.1*front*cos(phi));
   peak+=a*cos(phi)*.72;
 }
 void swell(vec2 axis,float len,float amp,float offset,vec2 base,inout vec3 p){
   float k=6.2831853/len;
   float phase=k*dot(base,axis)-sqrt(9.81*k)*t+offset;
   float fade=1.-smoothstep(len*10.,len*28.,length(base-cameraPosition.xz));
   float A=amp*(.61+wind*1.37)*fade;
   vec2 cs=vec2(cos(phase),sin(phase))*A;
   p.xz+=.68*axis*cs.x;p.y+=cs.y;
   grad.xz+=k*axis*cs.x;peak+=cs.y*k;
 }
 void main(){
   vec3 p=position;
   vec2 center=cameraPosition.xz;
   p.xz+=center;
   vec2 base=p.xz;grad=vec3(0.);peak=0.;
   ${swells.map(([a,b,l,h,ph])=>'swell(vec2('+a+','+b+'),'+l+','+h+','+ph+',base,p);').join('\n')}
   if(breach.z>=0.){
      pressure(p,base-breach.xy-vec2(-4.3,1.2),breach.z-.76,.183,.74);
      pressure(p,base-breach.xy-vec2(4.9,-1.35),breach.z-4.65,.41,4.14);
   }
   wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`;
const fs=`
 varying vec3 wp,grad;varying float peak;
 uniform sampler2D spectra,bay,mirrorMap,benthic,reef;
 uniform float islands,clipSea;
 uniform vec3 basin;
 uniform mat4 reflected;
 uniform vec3 sun,lightCol,mist;
 uniform float t,wind,cover,rain,storm,dusk,fog,flash,haze,night;
 uniform vec4 vessels[10],riderTrail;
 uniform vec2 hullSize;
 uniform vec3 breach;
 float rippleFoam(vec2 d,float age,float span,float ox,float noise,float bubbles){
   if(age<0.||age>5.)return 0.;
   vec2 local=mat2(.967,.255,-.255,.967)*d;
   float bow=length(vec2(local.x-clamp(local.x,-span,span),local.y));
   float edge=bow-1.28-3.13*age+1.55*noise;
   float fade=smoothstep(.0,.27,age)*(1.-smoothstep(1.25,4.32,age));
   float head=exp(-.87*edge*edge)*(1.7+.89*bubbles);
   float inside=(1.-smoothstep(1.,2.47,length(local/vec2(span+1.31+age*.42,ox+.41*age))+noise*.89));
   return (head+inside*(1.-smoothstep(.1,3.95,age))*(.62+1.1*bubbles))*fade;
 }
 vec2 chart(vec2 p,float level){
   vec2 uv=mix((p-vec2(136.,45.))*vec2(1./512.,-1./365.714286)+.5,(p+vec2(3584.,2880.))/vec2(7168.,6144.),islands);
   if(any(greaterThan(abs(uv-.5),vec2(.498))))return vec2(40.,0.);
   return textureLod(bay,uv,level).rg*vec2(40.,96.);
 }
 float below(float x,float a,float b){return 1.-smoothstep(a,b,x);}
 void main(){
  vec2 p=wp.xz;vec3 view=cameraPosition-wp;float dist=length(view);view/=dist;
  vec2 C=chart(p,.0);
  vec2 pierLocal=vec2(abs(mod(p.x+6.,12.)-6.)-1.25,abs(p.y)-3.43);
  float pier=length(max(pierLocal,0.));
  float bank=mix(min(pier,C.x),C.x,islands);
  float radius=length(fwidth(p));
  vec2 drift=vec2(-.61,-.33)*t;
  mat2 rot=mat2(.743,.669,-.669,.743);
  // Tilt the wave facets coherently. Let the footprint filter the waves below
  // pixel size; their remaining energy feeds the width of the specular lobe.
  vec3 A=texture2D(spectra,(p+drift)*vec2(.034,.051),-.43).xyz-.5;
  vec3 B=texture2D(spectra,(rot*p+drift*.75)*.089,-.64).xyz-.5;
  vec3 D=texture2D(spectra,((p*rot)+drift*.43)*vec2(.17,.241),-.77).xyz-.5;
  vec3 E=texture2D(spectra,(p-drift*.35)*vec2(.45,.84),-.46).xyz-.5;
  float whiteWind=.395+1.57*wind;
  float close=1.-smoothstep(14.,62.,dist);
  vec3 F=texture2D(spectra,(rot*p-drift*.42)*vec2(.111,.191)).rgb-.5;
  vec2 ripples=A.xy*.194+(B.xy*rot)*.112+rot*D.xy*.087+E.xy*(.065+.136*rain);
  vec2 primary=grad.xz/max(.58,1.-.697*peak);
  // Capillaries elongated along the wind roughen the otherwise glossy
  // faces. Use the local footprint to keep them coherent at grazing angles.
  float microLOD=clamp(log2(max(1.,radius*33.)),.56,3.78);
  vec3 micro=textureLod(spectra,(p+drift*.413+A.xy*.064)*vec2(.354,.51),microLOD).rgb-.5;
  float gust=.952+.35*A.z+.21*B.z;
  vec2 fines=F.xy*.114+micro.xy*vec2(.149,.172)*(.45+.55*close);
  float lowAngle=below(view.y,.172,.638);
  float ruffle=(.93+.206*close+.58*lowAngle)*(1.-.142*storm);
  vec2 slope=primary*(1.+.139*lowAngle)+(ripples+fines)*whiteWind*gust*ruffle;
  // A cross wind ruffles the very top of the swells. The two short trains
  // meet at a skew angle and shear against the direction of the longer waves.
  float detail=below(dist,5.91,26.)*below(radius,.043,.23);
  vec3 cap=vec3(0.);
  if(detail>.0){
    vec2 s=p+.128*A.xy+.076*B.xy+.028*D.xy;
    vec2 along=mat2(.933,.36,-.36,.933)*s;
    vec3 u=textureLod(spectra,along*vec2(.49,.823)+drift*.325,1.+microLOD).rgb-.5;
    vec3 v=textureLod(spectra,s*vec2(.937,.713)-drift*.271,.71+microLOD).rgb-.5;
    cap=(u+.636*v)*detail*gust;
    slope+=cap.xy*(.174+.151*lowAngle)*(.79+.86*wind);
  }
  float impact=0.;
  if(rain>.05 && dist<34.){
    vec2 cell=p*5.27;
    vec4 seed=textureLod(spectra,(floor(cell)+.5)/256.,0.);
    vec2 r=fract(cell)-.5+(seed.xy-.5)*.37;
    float age=fract(seed.w*73.+t*(2.31+seed.z));
    float rr=length(r)-.31*age;
    impact=exp(-893.*rr*rr)*(1.-age)*rain*(.24+seed.z)*smoothstep(.17,.84,seed.w);
    slope+=.18*impact*normalize(r+.0001);
  }
  // Streaming wake of the wheels and downwash over a very low pass.
  vec2 forwardWake=vec2(cos(riderTrail.w),sin(riderTrail.w));
  vec2 sideWake=vec2(-forwardWake.y,forwardWake.x);
  vec2 behindR=vec2(dot(riderTrail.xy-p,forwardWake),dot(riderTrail.xy-p,sideWake));
  float len=behindR.x;
  float wake=0.;
  if(riderTrail.z>.01&&abs(behindR.y)<5.&&len>-.74&&len<15.){
    float aft=max(0.,len);
    float lateral=abs(behindR.y+.07*sin(len*3.1-t*4.82));
    float lambda=lateral-.125-aft*.235;
    wake=smoothstep(-.72,.43,len)*(1.-smoothstep(1.7,12.7,aft))*riderTrail.z;
    float swell=exp(-5.*lambda*lambda);
    slope+=(forwardWake*.038-sideWake*sign(behindR.y)*.145)*sin(18.*lambda)*swell*wake;
    wake*=clamp(.85*swell+.46*exp(-1.57*lateral*lateral)+.31*exp(-2.*abs(lambda-.72)),0.,1.);
  }
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  float ct=max(dot(view,normal),.001);
  vec3 refl=reflect(-view,normal);
  ${seafloorRay(false)}
  // Shadows from headlands, piers and the bridge deck in the incident light direction.
  float occult=0.;
  vec2 shadowOrigin=p+.397*ripples+primary*.183;
  float advance=.8*C.x;
  for(int i=0;i<6;i++){
    float l=1.41+float(i*i)*1.077+min(16.,advance);
    float h=chart(shadowOrigin+sun.xz*l,min(3.92,.85+l*.108)).y;
    occult=max(occult,smoothstep(-.18,1.3+l*.244,h-sun.y*l));
  }
  float hit=p.y+10.*sun.z/max(.08,sun.y);
  float bridge=below(abs(hit),2.6,4.18);
  float l=clamp(-p.y/max(.01,sun.z),0.,8.9/max(.03,sun.y));
  float intoArch=abs(mod(p.x+sun.x*l+6.,12.)-6.);
  float cutout=sqrt(max(0.,28.-pow(max(0.,6.-intoArch),2.)));
  float pierHit=1.-smoothstep(.31,1.53,cutout-(l*sun.y-3.22));
  float behind=below(abs(p.y+l*sun.z),3.,4.6);
  bridge=max(bridge,pierHit*behind);
  bridge=max(bridge,below(abs(p.y),2.3,4.74)*.75);
  
  // Project the island suspension deck onto the surface.
  float underSpan=p.x+10.*sun.x/max(.08,sun.y);
  float bridgeFoot=below(abs(underSpan-770.),6.1,8.7)*smoothstep(8.,50.,hit)*below(hit,795.,900.);
  bridge=mix(bridge,bridgeFoot,islands);
  float shade=max(occult,bridge*.93);
  float coastAO=1.-.52*exp(-bank*.93);
  float beam=(1.-shade)*(1.-.99*smoothstep(.04,.85,cover))*(1.-.78*fog);
  ${seafloorLight(false)}
  vec3 H=normalize(view+sun);
  float cosH=clamp(dot(normal,H),0.,1.);
  float width=.018+.027*wind+.026*smoothstep(.052,.597,radius);
  float lobe=width*width/(1.-cosH*cosH+width*width);
  float path=pow(max(0.,dot(normalize(sun.xz),-normalize(view.xz))),33.);
  float glint=(lobe*lobe*(.0208/(width*width+.00097))+pow(cosH,92.)*.156)*beam;
  float glitter=pow(max(0.,dot(sun,refl)),57.);
  glint+=glitter*beam*(.164+.081*gust);
  vec4 pos=reflected*vec4(p.x,-10.,p.y,1.);
  vec2 uv=pos.xy/pos.w;
  vec2 chop=(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy;
  vec2 smear=vec2(-chop.x*.129,dot(slope,view.xz)*.529+chop.y*.084+.016*(wp.y+10.));
  uv+=smear*(.43+close*.37+.18*wind);
  // Smoothly compress the border instead of stretching the outermost reflected pixel.
  uv=mix(uv,clamp(uv,.041,.959),smoothstep(.42,.53,abs(uv-.5)));
  float level=1.01+1.67*wind+.79*rain+clamp(radius*1.74,0.,2.)+lowAngle*.916;
  vec3 mirror=textureLod(mirrorMap,clamp(uv,.002,.998),level).rgb;
  // The direct solar lobe is resolved above with finer normals than the
  // planar reflection. Suppress a second smeared disk in the reflected sky.
  float brilliance=max(mirror.r,max(mirror.g,mirror.b));
  mirror/=1.+.39*max(0.,brilliance-1.11);
  // Fresnel over a wind-broken surface, with a pale upwelling on the crests.
  float fres=.022+.80*pow(1.-min(ct,1.),4.8);
  float grazing=pow(1.-max(.001,view.y),3.);
  float reflWeight=clamp(.026+.038*grazing+.821*fres,.034,.824);
  reflWeight*=.97-.099*max(0.,peak*2.8);
  float crest=max(0.,peak+.182*A.z+.094*B.z+.078*micro.z);
  float forward=.46+.54*max(0.,dot(-view.xz,normalize(sun.xz)));
  float facet=clamp(dot(slope,view.xz)*5.13,-1.,1.);
  float waveGlow=clamp(.52*micro.z+.55*D.z+.518*cap.z+.298*E.z,-.63,.63);
  volume*=1.+(1.-clearSea*.4)*.352*close*facet+(1.-clearSea*.45)*.461*close*waveGlow;
  volume+=vec3(.008,.096,.091)*max(0.,waveGlow)*illum*close;
  volume*=mix(.864,1.,smoothstep(.056,.291,view.y));
  // Thin crests light up when viewed into the sun, with the same broad
  // shape as the displaced swells, rather than isolated white speckles.
  volume+=vec3(.009,.327,.271)*crest*illum*forward*(.21+1.08*beam);
  vec3 color=mix(volume,mirror*vec3(.886,.967,1.),reflWeight);
  color+=lightCol*(glint+path*beam*.066*(.41+A.z))*(1.-.84*night);
  if(night>.001){
    color*=mix(vec3(1.),vec3(.71,.876,1.08),night);
    // Warm broken glints in line with the lantern room, distorted by individual slopes.
    vec3 lamp=vec3(210.62,11.55,36.21)-wp;
    float gleam=pow(max(0.,dot(normalize(lamp),refl)),91.);
    color+=vec3(1.,.39,.085)*gleam*night*(.38+.49*sin(t*.965+1.12)*sin(t*.965+1.12))*exp(-.022*length(lamp));
  }
  // Receding wash clings to the waterline and stretches in the current.
  // The cell walls break the foam into holes and lace.
  float noise=A.z*.77+B.z*.45+D.z*.37+E.z*.16;
  float tide=bank+noise*1.19+sin(t*1.62+.23*p.x+.77*p.y)*.31;
  float lace=smoothstep(.027,.317,noise+.126*sin(3.8*tide-t*1.65));
  vec2 lip=(p+drift*1.158+.283*vec2(A.g,B.g)+.146*D.xy);
  vec4 bubbles=texture2D(spectra,lip*vec2(.247,.414));
  float cells=texture2D(benthic,lip*vec2(.192,.287),-.32).b;
  float vein=texture2D(benthic,(rot*lip+.09*E.xy)*.065).b;
  cells=mix(cells,vein,.39);
  float froth=bubbles.z-.5+.61*F.z+.434*D.z+.29*E.z+.45*(cells-.26);
  float holes=smoothstep(-.096,.188,froth+.296*abs(B.x));
  float aerated=clamp(.121+.62*holes+.229*lace+.312*noise+.41*cells,0.,1.);
  float front=peak+.073*noise+.059*froth;
  float breaking=smoothstep(.221,.356,front)*smoothstep(-.13,.17,.83*grad.x+grad.z+.34*F.z+.094);
  float streaks=smoothstep(.107,.259,front)*smoothstep(.116,.326,froth+.386*noise)*.246;
  streaks+=detail*.18*smoothstep(.083,.266,front)*smoothstep(.26,.55,froth+.72*cap.z)*vein;
  float swash=cos(tide*3.91+1.82*t+.92*noise);
  float foam=below(tide,-.13,.67+wind*.57)*(.54+.41*lace)+below(tide,.53,2.57+wind*1.8)*lace*.72;
  foam+=.381*below(tide,.16,2.+wind)*smoothstep(.096,.918,swash+.81*noise);
  foam=foam*(.34+.67*aerated)+(breaking*(.32+.56*wind)+streaks)*aerated;
  foam+=.049*below(tide,.83,3.68)*vein;
  // Long swells steepen in the shoals. The leading white lip moves
  // shoreward, the porous foam field lags and is sheared by the current.
  float shoal=below(bank,1.4,10.+wind*3.);
  float pulse=bank*1.21+t*(1.31+.42*wind)+.47*sin(.071*p.x+.05*p.y+t*.29)+.82*noise;
  float breaker=smoothstep(.66,.98,cos(pulse))*(.59+.41*sin(pulse+.9));
  float tail=below(sin(pulse-.18),-.82,.48)*(.39+.61*vein);
  float line=(breaker+.52*tail)*(.24+.8*aerated)*shoal;
  foam+=line*(.59+.61*wind)*(.74+.26*lace);
  foam+=smoothstep(.132,.307,front+.056*noise)*(.126+.32*wind)*(.36+.64*holes);
  foam+=.18*impact;
  float waterEnergy=wake*clamp(.6+noise*1.11+.47*froth+.4*lace,0.,1.);
  if(breach.z>0.){
    vec2 sea=p-breach.xy;
    if(dot(sea,sea)<1184.){
      waterEnergy+=rippleFoam(sea-vec2(-4.3,1.2),breach.z-.76,.74,.86,noise,froth);
      waterEnergy+=rippleFoam(sea-vec2(4.9,-1.35),breach.z-4.65,4.14,1.66,noise,froth);
      float shade=length((sea+vec2(4.17-1.84*breach.z,.86))/vec2(6.31,2.38));
      color*=1.-.4*exp(-shade*shade)*smoothstep(0.,.56,breach.z)*(1.-smoothstep(4.24,6.17,breach.z));
    }
  }
  foam+=waterEnergy*(.31+.84*aerated);
  float trail=waterEnergy;
  if(dist<155.){
    for(int i=0;i<10;i++){
      vec4 boat=vessels[i]; vec2 d=p-boat.xy;
      if(dot(d,d)>256.)continue;
      vec2 st=vec2(dot(d,boat.zw),dot(d,vec2(-boat.w,boat.z)))/dot(boat.zw,boat.zw);
      float along=2.8-st.x;
      float bow=abs(abs(st.y)-.31*along-.26*noise);
      float wake=below(bow,.035,.49)*smoothstep(.0,1.,along)*below(along,2.,11.);
      foam+=wake*(.35+lace*.47);trail+=.25*wake;
      color*=1.-.48*below(length(st*vec2(.41,1.)),.8,2.3);
    }
  }
  vec3 spume=mix(vec3(.42,.606,.682),vec3(.923,1.096,1.138),beam)*(.74+.25*illum);
  spume*=.862+.213*holes+.119*cells;
  spume*=(1.-.43*dusk-.34*storm)*mix(vec3(1.),vec3(.048,.115,.208),night);
  color=mix(color,spume,clamp(foam,0.,.92));
  if(night>.001){
    // Stimulated plankton glow follows aerated water and dies away between crests.
    float speck=smoothstep(.47,.97,bubbles.w+.46*froth);
    float churn=clamp(trail+.139*foam,.0,1.);
    float biolum=churn*(.123+.19*holes+.86*speck+1.37*pow(speck,7.));
    color+=vec3(.003,.631,.783)*night*biolum;
  }
  color+=flash*vec3(.13,.168,.26);
  float air=1.-exp(-pow(max(0.,dist-7.)*haze*.57,2.));
  color=mix(color,mist,air*.98);
  // Dissolve the ocean skirt into the exact below-horizon sky colour.
  float reach=-(viewMatrix*vec4(wp,1.)).z/clipSea;
  vec3 distantSea=mix(mist,vec3(.045,.181,.235),clamp(view.y*2.1,0.,1.));
  color=mix(color,distantSea,smoothstep(.48,.958,reach)*islands);
  ${seaTransparency(false)}
  vec2 margin=abs(p-basin.xy);
  if(max(margin.x*.79,margin.y)>basin.z)discard;
  gl_FragColor=vec4(color,alpha);
 }`;
// Ballistic spindrift is emitted at wave crests. Use world coordinates for the
// particle seeds so the droplets keep their course while the camera moves past.
function spray(water,uniforms){
 const count=18000,seed=new Float32Array(count*4),rnd=seedRandom(901);
 for(let i=0;i<seed.length;i++)seed[i]=rnd();
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3));
 geo.setAttribute('seed',new T.BufferAttribute(seed,4));
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:`
   attribute vec4 seed;
   uniform float t,wind,storm;
   varying float opacity;
   void main(){
    vec2 p=cameraPosition.xz+mod((seed.xy+.5)*42.-cameraPosition.xz,42.)-21.;
    float age=fract(seed.w+t*1.82),tau=t-age/1.82;
    float peak=0.,y=-10.;
    ${swells.map(([a,b,l,h,ph])=>'{float k=6.283185/'+l+';float h=sin(dot(p,vec2('+a+','+b+'))*k-sqrt(9.81*k)*tau+'+ph+')*'+h+'*(.61+wind*1.37);peak+=h*k;y+=h;}').join('\n')}
    float fade=1.-smoothstep(12.,21.,length(cameraPosition.xz-p));
    float power=smoothstep(.175,.362,peak);
    float size=.31+1.53*seed.z;
    y+=age*(1.-age)*size*power;
    p+=vec2(.73,.42)*age*(.9+seed.x);
    vec4 v=viewMatrix*vec4(p.x,y,p.y,1.);
    opacity=fade*power*(1.-age)*(.24+.53*seed.z)*smoothstep(.23,.67,wind);
    gl_PointSize=clamp(16.*size/max(1.,-v.z),.8,5.);
    gl_Position=projectionMatrix*v;
   }`,fragmentShader:`
   varying float opacity;uniform float storm;
   void main(){
    gl_FragColor=vec4(vec3(.77,.93,1.)*(1.-storm*.53),opacity*(1.-smoothstep(.04,.48,length(gl_PointCoord-.5))));
   }`});
 const points=new T.Points(geo,material);points.frustumCulled=false;points.renderOrder=2;water.add(points);
 return points;
}
export function createWater(scene,chart,mirror,uniforms){
 // Filter the chart over the solar penumbra, avoiding hard overlapping
 // stripes in the lee of the island when the sun hangs low.
 chart.minFilter=T.LinearMipmapLinearFilter;chart.generateMipmaps=true;chart.needsUpdate=true;
 const geo=new T.PlaneGeometry(2,2,358,358);geo.rotateX(-PI/2);
 const a=geo.attributes.position;
 // Dense near the camera, a coarse skirt extends to the horizon.
 function coord(x){return 17*x+162*x**3+674*x**11+19400*x**39}
 for(let i=0;i<a.count;i++)a.setXYZ(i,coord(a.getX(i)),-10,coord(a.getZ(i)));
 const vessels=Array.from({length:10},()=>new T.Vector4(999,999,1,0));
 const riderTrail={value:new T.Vector4()},hullSize={value:new T.Vector2()},breach={value:new T.Vector3(0,0,-1)};
 const m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,transparent:true,depthWrite:true,uniforms:{riderTrail,hullSize,breach,
   ...uniforms,islands:{value:0},clipSea:{value:10000},basin:{value:new T.Vector3(0,0,1e8)},mirrorMap:{value:mirror.map},reflected:{value:mirror.matrix},bay:{value:chart},spectra:{value:spectrum()},benthic:{value:littoral()},reef:{value:reefRelief()},vessels:{value:vessels}
 }});
 const water=mesh(scene,geo,m,0,0,0,false);water.frustumCulled=false;water.name='Gulf';
 water.renderOrder=-1;
 water.userData.effects=(rider,skim,pass,speed,heading=0,archipelago=false,far=10000,hull=null)=>{
   m.uniforms.clipSea.value=far;
   if(water.userData.basin)m.uniforms.basin.value.copy(water.userData.basin);
   else m.uniforms.basin.value.set(0,0,1e8);
   const coast=archipelago&&scene.userData.soundings;
   m.uniforms.bay.value=coast||chart;
   m.uniforms.islands.value=coast?1:0;
   riderTrail.value.set(rider.x,rider.z,skim,heading);
   if(hull)hullSize.value.set(hull[0],hull[2]);
   else hullSize.value.set(0,0);
   if(pass)breach.value.set(pass.centerX,pass.centerZ,pass.age);
   else breach.value.z=-1;
 };
 return {water,vessels,spindrift:spray(water,uniforms)};
}
