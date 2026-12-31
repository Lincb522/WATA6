import {reefRelief} from './reefRelief.js'
import {seafloorRay,seafloorLight,seaTransparency} from './reefOptics.js'
import * as T from 'three/webgpu';
import {Fn,attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,
  positionGeometry,texture,uniform,uv,varyingProperty,vec3,vec4,wgslFn} from 'three/tsl';
import {spectrum,littoral,swells} from './water.js';
import {seedRandom} from './model.js';

// Both backends and the rider sample the same six travelling wind waves.
// A compact pair of columns carries world position and the analytic slope
// plus crest steepness. Pressure fronts move the surface as the whale lands.
const displace=wgslFn(`
fn displaceOcean(vertex: vec3f, eye: vec3f, t: f32, wind: f32, breach: vec3f) -> mat3x3f {
  let base=vertex.xz+eye.xz;
  let distanceXZ=length(vertex.xz);
  var p=vec3f(base.x,vertex.y,base.y);
  var form=vec3f(0.);
  ${swells.map(([x,z,len,amp,phase])=>`
  {
    let axis=vec2f(${x},${z});
    let k=6.2831853/${len};
    let a=k*dot(base,axis)-sqrt(9.81*k)*t+${phase};
    let fade=1.-smoothstep(${len}*10.,${len}*28.,distanceXZ);
    let cs=vec2f(cos(a),sin(a))*${amp}*(.61+wind*1.37)*fade;
    p+=vec3f(axis.x*.68*cs.x,cs.y,axis.y*.68*cs.x);
    form+=vec3f(axis*cs.x,cs.y)*k;
  }`).join('')}
  if(breach.z>=0.){
    let a=wavePressure(base-breach.xy-vec2f(-4.3,1.2),breach.z-.76,.183,.74);
    let b=wavePressure(base-breach.xy-vec2f(4.9,-1.35),breach.z-4.65,.41,4.14);
    p.y+=a.w+b.w;
    form+=a.xyz+b.xyz;
  }
  return mat3x3f(p,form,vec3f(0.));
}
fn wavePressure(delta: vec2f, age: f32, energy: f32, width: f32) -> vec4f {
  if(age<0.||age>5.){return vec4f(0.);}
  let basis=mat2x2f(.967,.255,-.255,.967);
  var offset=basis*delta;
  offset.x-=clamp(offset.x,-width,width);
  let d=length(offset);
  let front=d-(1.28+3.13*age);
  let envelope=exp(-.55*front*front)*smoothstep(0.,.34,age)*(1.-smoothstep(1.,4.3,age));
  let phi=front*2.38;
  let a=energy*envelope;
  let h=a*cos(phi);
  let g=(offset/max(d,.001))*basis;
  return vec4f(-a*g*(2.38*sin(phi)+1.1*front*cos(phi)),h*.72,h);
}
`);

// WGSL receives raw texture/sampler bindings. Data textures are indexed in
// chart coordinates. Only the reflected render target needs a vertical flip.
const shadeOcean=wgslFn(`
fn oceanLight(wp: vec3f, form: vec3f, cameraPosition: vec3f, viewMatrix: mat4x4f,
  reflected: mat4x4f, sun: vec3f, lightCol: vec3f, mist: vec3f,
  state: vec4f, skyState: vec4f, airState: vec2f, islands: f32, clipSea: f32, basin: vec3f, riderTrail: vec4f, hullSize: vec2f, breach: vec3f,
  spectra: texture_2d<f32>, surfaceSampler: sampler, benthic: texture_2d<f32>, bedSampler: sampler,
  reef: texture_2d<f32>, reefSampler: sampler, bay: texture_2d<f32>, baySampler: sampler, mirrorMap: texture_2d<f32>, mirrorSampler: sampler,
  boat0: vec4f, boat1: vec4f, boat2: vec4f, boat3: vec4f, boat4: vec4f,
  boat5: vec4f, boat6: vec4f, boat7: vec4f, boat8: vec4f, boat9: vec4f) -> vec4f {
  let t=state.x; let wind=state.y; let rain=state.z; let storm=state.w;
  let cover=skyState.x; let dusk=skyState.y; let night=skyState.z; let fog=skyState.w;
  let flash=airState.x; let haze=airState.y;
  let peak=form.z;
  let p=wp.xz;var view=cameraPosition-wp;let dist=length(view);view/=dist;
  let C=depthChart(bay,baySampler,p,.0,islands);
  let pierLocal=vec2f(abs(positiveMod(p.x+6.,12.)-6.)-1.25,abs(p.y)-3.43);
  let pier=length(max(pierLocal,vec2f(0.)));
  let bank=mix(min(pier,C.x),C.x,islands);
  let radius=length(fwidth(p));
  let drift=vec2f(-.61,-.33)*t;
  let rot=mat2x2f(.743,.669,-.669,.743);
  // Tilt the wave facets coherently. Let the footprint filter the waves below
  // pixel size; their remaining energy feeds the width of the specular lobe.
  let A=textureSampleBias(spectra, surfaceSampler,(p+drift)*vec2f(.034,.051),-.43).xyz-vec3f(.5);
  let B=textureSampleBias(spectra, surfaceSampler,(rot*p+drift*.75)*.089,-.64).xyz-vec3f(.5);
  let D=textureSampleBias(spectra, surfaceSampler,((p*rot)+drift*.43)*vec2f(.17,.241),-.77).xyz-vec3f(.5);
  let E=textureSampleBias(spectra, surfaceSampler,(p-drift*.35)*vec2f(.45,.84),-.46).xyz-vec3f(.5);
  let whiteWind=.395+1.57*wind;
  let nearWater=1.-smoothstep(14.,62.,dist);
  let F=textureSample(spectra,surfaceSampler,(rot*p-drift*.42)*vec2f(.111,.191)).rgb-vec3f(.5);
  let ripples=A.xy*.194+(B.xy*rot)*.112+rot*D.xy*.087+E.xy*(.065+.136*rain);
  let primary=form.xy/max(.58,1.-.697*peak);
  // Capillaries elongated along the wind roughen the otherwise glossy
  // faces. Use the local footprint to keep them coherent at grazing angles.
  let microLOD=clamp(log2(max(1.,radius*33.)),.56,3.78);
  let micro=textureSampleLevel(spectra,surfaceSampler,(p+drift*.413+A.xy*.064)*vec2f(.354,.51),microLOD).rgb-vec3f(.5);
  let gust=.952+.35*A.z+.21*B.z;
  let fines=F.xy*.114+micro.xy*vec2f(.149,.172)*(.45+.55*nearWater);
  let lowAngle=below(view.y,.172,.638);
  let ruffle=(.93+.206*nearWater+.58*lowAngle)*(1.-.142*storm);
  var slope=primary*(1.+.139*lowAngle)+(ripples+fines)*whiteWind*gust*ruffle;
  // A cross wind ruffles the very top of the swells. The two short trains
  // meet at a skew angle and shear against the direction of the longer waves.
  let detail=below(dist,5.91,26.)*below(radius,.043,.23);
  var cap=vec3f(0.);
  if(detail>.0){
    let s=p+.128*A.xy+.076*B.xy+.028*D.xy;
    let along=mat2x2f(.933,.36,-.36,.933)*s;
    let u=textureSampleLevel(spectra,surfaceSampler,along*vec2f(.49,.823)+drift*.325,1.+microLOD).rgb-vec3f(.5);
    let v=textureSampleLevel(spectra,surfaceSampler,s*vec2f(.937,.713)-drift*.271,.71+microLOD).rgb-vec3f(.5);
    cap=(u+.636*v)*detail*gust;
    slope+=cap.xy*(.174+.151*lowAngle)*(.79+.86*wind);
  }
  var impact=0.;
  if(rain>.05 && dist < 34.){
    let cell=p*5.27;
    let seed=textureSampleLevel(spectra,surfaceSampler,(floor(cell)+vec2f(.5))/256.,0.);
    let r=fract(cell)-vec2f(.5)+(seed.xy-vec2f(.5))*.37;
    let age=fract(seed.w*73.+t*(2.31+seed.z));
    let rr=length(r)-.31*age;
    impact=exp(-893.*rr*rr)*(1.-age)*rain*(.24+seed.z)*smoothstep(.17,.84,seed.w);
    slope+=.18*impact*normalize(r+vec2f(.0001));
  }
  // Streaming wake of the wheels and downwash over a very low pass.
  let forwardWake=vec2f(cos(riderTrail.w),sin(riderTrail.w));
  let sideWake=vec2f(-forwardWake.y,forwardWake.x);
  let behindR=vec2f(dot(riderTrail.xy-p,forwardWake),dot(riderTrail.xy-p,sideWake));
  let len=behindR.x;
  var wake=0.;
  if(riderTrail.z>.01&&abs(behindR.y)<5.&&len>-.74&&len < 15.){
    let aft=max(0.,len);
    let lateral=abs(behindR.y+.07*sin(len*3.1-t*4.82));
    let wakePhase=lateral-.125-aft*.235;
    wake=smoothstep(-.72,.43,len)*(1.-smoothstep(1.7,12.7,aft))*riderTrail.z;
    let swell=exp(-5.*wakePhase*wakePhase);
    slope+=(forwardWake*.038-sideWake*sign(behindR.y)*.145)*sin(18.*wakePhase)*swell*wake;
    wake*=clamp(.85*swell+.46*exp(-1.57*lateral*lateral)+.31*exp(-2.*abs(wakePhase-.72)),0.,1.);
  }
  let normal=normalize(vec3f(-slope.x,1.,-slope.y));
  let ct=max(dot(view,normal),.001);
  let refl=reflect(-view,normal);
  ${seafloorRay(true)}
  // Shadows from headlands, piers and the bridge deck in the incident light direction.
  var occult=0.;
  let shadowOrigin=p+.397*ripples+primary*.183;
  let advance=.8*C.x;
  for(var i=0;i<6;i++){
    let gap=1.41+f32(i*i)*1.077+min(16.,advance);
    let h=depthChart(bay,baySampler,shadowOrigin+sun.xz*gap,min(3.92,.85+gap*.108),islands).y;
    occult=max(occult,smoothstep(-.18,1.3+gap*.244,h-sun.y*gap));
  }
  let hit=p.y+10.*sun.z/max(.08,sun.y);
  var bridge=below(abs(hit),2.6,4.18);
  let l=clamp(-p.y/max(.01,sun.z),0.,8.9/max(.03,sun.y));
  let intoArch=abs(positiveMod(p.x+sun.x*l+6.,12.)-6.);
  let cutout=sqrt(max(0.,28.-pow(max(0.,6.-intoArch),2.)));
  let pierHit=1.-smoothstep(.31,1.53,cutout-(l*sun.y-3.22));
  let behind=below(abs(p.y+l*sun.z),3.,4.6);
  bridge=max(bridge,pierHit*behind);
  bridge=max(bridge,below(abs(p.y),2.3,4.74)*.75);
  
  // Project the island suspension deck onto the surface.
  let underSpan=p.x+10.*sun.x/max(.08,sun.y);
  let bridgeFoot=below(abs(underSpan-770.),6.1,8.7)*smoothstep(8.,50.,hit)*below(hit,795.,900.);
  bridge=mix(bridge,bridgeFoot,islands);
  let shade=max(occult,bridge*.93);
  let coastAO=1.-.52*exp(-bank*.93);
  let beam=(1.-shade)*(1.-.99*smoothstep(.04,.85,cover))*(1.-.78*fog);
  ${seafloorLight(true)}
  let H=normalize(view+sun);
  let cosH=clamp(dot(normal,H),0.,1.);
  let width=.018+.027*wind+.026*smoothstep(.052,.597,radius);
  let lobe=width*width/(1.-cosH*cosH+width*width);
  let path=pow(max(0.,dot(normalize(sun.xz),-normalize(view.xz))),33.);
  var glint=(lobe*lobe*(.0208/(width*width+.00097))+pow(cosH,92.)*.156)*beam;
  let glitter=pow(max(0.,dot(sun,refl)),57.);
  glint+=glitter*beam*(.164+.081*gust);
  let pos=reflected*vec4f(p.x,-10.,p.y,1.);
  var uv=pos.xy/pos.w;
  let chop=(viewMatrix*vec4f(slope.x,0.,slope.y,0.)).xy;
  let smear=vec2f(-chop.x*.129,dot(slope,view.xz)*.529+chop.y*.084+.016*(wp.y+10.));
  uv+=smear*(.43+nearWater*.37+.18*wind);
  // Smoothly compress the border instead of stretching the outermost reflected pixel.
  uv=mix(uv,clamp(uv,vec2f(.041),vec2f(.959)),smoothstep(vec2f(.42),vec2f(.53),abs(uv-vec2f(.5))));
  let reflectionLod=1.01+1.67*wind+.79*rain+clamp(radius*1.74,0.,2.)+lowAngle*.916;
  var mirror=textureSampleLevel(mirrorMap,mirrorSampler,clamp(vec2f(uv.x,1.-uv.y),vec2f(.002),vec2f(.998)),reflectionLod).rgb;
  // The direct solar lobe is resolved above with finer normals than the
  // planar reflection. Suppress a second smeared disk in the reflected sky.
  let brilliance=max(mirror.r,max(mirror.g,mirror.b));
  mirror/=1.+.39*max(0.,brilliance-1.11);
  // Fresnel over a wind-broken surface, with a pale upwelling on the crests.
  let fres=.022+.80*pow(1.-min(ct,1.),4.8);
  let grazing=pow(1.-max(.001,view.y),3.);
  var reflWeight=clamp(.026+.038*grazing+.821*fres,.034,.824);
  reflWeight*=.97-.099*max(0.,peak*2.8);
  let crest=max(0.,peak+.182*A.z+.094*B.z+.078*micro.z);
  let forward=.46+.54*max(0.,dot(-view.xz,normalize(sun.xz)));
  let facet=clamp(dot(slope,view.xz)*5.13,-1.,1.);
  let waveGlow=clamp(.52*micro.z+.55*D.z+.518*cap.z+.298*E.z,-.63,.63);
  volume*=1.+(1.-clearSea*.4)*.352*nearWater*facet+(1.-clearSea*.45)*.461*nearWater*waveGlow;
  volume+=vec3f(.008,.096,.091)*max(0.,waveGlow)*illum*nearWater;
  volume*=mix(.864,1.,smoothstep(.056,.291,view.y));
  // Thin crests light up when viewed into the sun, with the same broad
  // shape as the displaced swells, rather than isolated white speckles.
  volume+=vec3f(.009,.327,.271)*crest*illum*forward*(.21+1.08*beam);
  var color=mix(volume,mirror*vec3f(.886,.967,1.),reflWeight);
  color+=lightCol*(glint+path*beam*.066*(.41+A.z))*(1.-.84*night);
  if(night>.001){
    color*=mix(vec3f(1.),vec3f(.71,.876,1.08),night);
    // Warm broken glints in line with the lantern room, distorted by individual slopes.
    let lamp=vec3f(210.62,11.55,36.21)-wp;
    let gleam=pow(max(0.,dot(normalize(lamp),refl)),91.);
    color+=vec3f(1.,.39,.085)*gleam*night*(.38+.49*sin(t*.965+1.12)*sin(t*.965+1.12))*exp(-.022*length(lamp));
  }
  // Receding wash clings to the waterline and stretches in the current.
  // The cell walls break the foam into holes and lace.
  let frothNoise=A.z*.77+B.z*.45+D.z*.37+E.z*.16;
  let tide=bank+frothNoise*1.19+sin(t*1.62+.23*p.x+.77*p.y)*.31;
  let lace=smoothstep(.027,.317,frothNoise+.126*sin(3.8*tide-t*1.65));
  let lip=(p+drift*1.158+.283*vec2f(A.g,B.g)+.146*D.xy);
  let bubbles=textureSample(spectra,surfaceSampler,lip*vec2f(.247,.414));
  var cells=textureSampleBias(benthic, bedSampler,lip*vec2f(.192,.287),-.32).b;
  let vein=textureSample(benthic,bedSampler,(rot*lip+.09*E.xy)*.065).b;
  cells=mix(cells,vein,.39);
  let froth=bubbles.z-.5+.61*F.z+.434*D.z+.29*E.z+.45*(cells-.26);
  let holes=smoothstep(-.096,.188,froth+.296*abs(B.x));
  let aerated=clamp(.121+.62*holes+.229*lace+.312*frothNoise+.41*cells,0.,1.);
  let front=peak+.073*frothNoise+.059*froth;
  let breaking=smoothstep(.221,.356,front)*smoothstep(-.13,.17,.83*form.x+form.y+.34*F.z+.094);
  var streaks=smoothstep(.107,.259,front)*smoothstep(.116,.326,froth+.386*frothNoise)*.246;
  streaks+=detail*.18*smoothstep(.083,.266,front)*smoothstep(.26,.55,froth+.72*cap.z)*vein;
  let swash=cos(tide*3.91+1.82*t+.92*frothNoise);
  var foam=below(tide,-.13,.67+wind*.57)*(.54+.41*lace)+below(tide,.53,2.57+wind*1.8)*lace*.72;
  foam+=.381*below(tide,.16,2.+wind)*smoothstep(.096,.918,swash+.81*frothNoise);
  foam=foam*(.34+.67*aerated)+(breaking*(.32+.56*wind)+streaks)*aerated;
  foam+=.049*below(tide,.83,3.68)*vein;
  // Long swells steepen in the shoals. The leading white lip moves
  // shoreward, the porous foam field lags and is sheared by the current.
  let shoal=below(bank,1.4,10.+wind*3.);
  let pulse=bank*1.21+t*(1.31+.42*wind)+.47*sin(.071*p.x+.05*p.y+t*.29)+.82*frothNoise;
  let breaker=smoothstep(.66,.98,cos(pulse))*(.59+.41*sin(pulse+.9));
  let tail=below(sin(pulse-.18),-.82,.48)*(.39+.61*vein);
  let line=(breaker+.52*tail)*(.24+.8*aerated)*shoal;
  foam+=line*(.59+.61*wind)*(.74+.26*lace);
  foam+=smoothstep(.132,.307,front+.056*frothNoise)*(.126+.32*wind)*(.36+.64*holes);
  foam+=.18*impact;
  var waterEnergy=wake*clamp(.6+frothNoise*1.11+.47*froth+.4*lace,0.,1.);
  if(breach.z > 0.){
    let sea=p-breach.xy;
    if(dot(sea,sea)<1184.){
      waterEnergy+=rippleFoam(sea-vec2f(-4.3,1.2),breach.z-.76,.74,.86,frothNoise,froth);
      waterEnergy+=rippleFoam(sea-vec2f(4.9,-1.35),breach.z-4.65,4.14,1.66,frothNoise,froth);
      let footprint=length((sea+vec2f(4.17-1.84*breach.z,.86))/vec2f(6.31,2.38));
      color*=1.-.4*exp(-footprint*footprint)*smoothstep(0.,.56,breach.z)*(1.-smoothstep(4.24,6.17,breach.z));
    }
  }
  foam+=waterEnergy*(.31+.84*aerated);
  var trail=waterEnergy;
  if(dist < 155.){
    let vessels=array<vec4f,10>(boat0,boat1,boat2,boat3,boat4,boat5,boat6,boat7,boat8,boat9);
    for(var i=0;i<10;i++){
      let boat=vessels[i]; let d=p-boat.xy;
      if(dot(d,d)>256.){continue;}
      let st=vec2f(dot(d,boat.zw),dot(d,vec2f(-boat.w,boat.z)))/dot(boat.zw,boat.zw);
      let aftSpan=2.8-st.x;
      let bow=abs(abs(st.y)-.31*aftSpan-.26*frothNoise);
      let boatWake=below(bow,.035,.49)*smoothstep(.0,1.,aftSpan)*below(aftSpan,2.,11.);
      foam+=boatWake*(.35+lace*.47);trail+=.25*boatWake;
      color*=1.-.48*below(length(st*vec2f(.41,1.)),.8,2.3);
    }
  }
  var spume=mix(vec3f(.42,.606,.682),vec3f(.923,1.096,1.138),beam)*(.74+.25*illum);
  spume*=.862+.213*holes+.119*cells;
  spume*=(1.-.43*dusk-.34*storm)*mix(vec3f(1.),vec3f(.048,.115,.208),night);
  color=mix(color,spume,clamp(foam,0.,.92));
  if(night>.001){
    // Stimulated plankton glow follows aerated water and dies away between crests.
    let speck=smoothstep(.47,.97,bubbles.w+.46*froth);
    let churn=clamp(trail+.139*foam,.0,1.);
    let biolum=churn*(.123+.19*holes+.86*speck+1.37*pow(speck,7.));
    color+=vec3f(.003,.631,.783)*night*biolum;
  }
  color+=flash*vec3f(.13,.168,.26);
  let air=1.-exp(-pow(max(0.,dist-7.)*haze*.57,2.));
  color=mix(color,mist,air*.98);
  // Dissolve the ocean skirt into the exact below-horizon sky colour.
  let reach=-(viewMatrix*vec4f(wp,1.)).z/clipSea;
  let distantSea=mix(mist,vec3f(.045,.181,.235),clamp(view.y*2.1,0.,1.));
  color=mix(color,distantSea,smoothstep(.48,.958,reach)*islands);
  ${seaTransparency(true)}
  let margin=abs(p-basin.xy);
  if(max(margin.x*.79,margin.y)>basin.z){discard;}
  return vec4f(color,alpha);
}
fn positiveMod(x: f32,y: f32) -> f32 {
  return x-y*floor(x/y);
}
fn below(x: f32,a: f32,b: f32) -> f32 {
  return 1.-smoothstep(a,b,x);
}
fn depthChart(bay: texture_2d<f32>, baySampler: sampler, p: vec2f, level: f32, islands: f32) -> vec2f {
  let uv=mix((p-vec2f(136.,45.))*vec2f(1./512.,-1./365.714286)+vec2f(.5),(p+vec2f(3584.,2880.))/vec2f(7168.,6144.),islands);
  if(any(abs(uv-vec2f(.5))>vec2f(.498))){return vec2f(40.,0.);}
  return textureSampleLevel(bay,baySampler,uv,level).rg*vec2f(40.,96.);
}
fn rippleFoam(d: vec2f,age: f32,span: f32,ox: f32,frothNoise: f32,bubbles: f32) -> f32 {
  if(age<0.||age>5.){return 0.;}
  let offset=mat2x2f(.967,.255,-.255,.967)*d;
  let bow=length(vec2f(offset.x-clamp(offset.x,-span,span),offset.y));
  let edge=bow-1.28-3.13*age+1.55*frothNoise;
  let fade=smoothstep(.0,.27,age)*(1.-smoothstep(1.25,4.32,age));
  let head=exp(-.87*edge*edge)*(1.7+.89*bubbles);
  let inside=1.-smoothstep(1.,2.47,length(offset/vec2f(span+1.31+age*.42,ox+.41*age))+frothNoise*.89);
  return (head+inside*(1.-smoothstep(.1,3.95,age))*(.62+1.1*bubbles))*fade;
}
`);

// Portable instanced billboards replace point-size state. Each drop samples
// the source wave at its own birth time and then follows a ballistic arc.
const loftDrop=wgslFn(`
fn loftDrop(seed: vec4f, eye: vec3f, state: vec4f) -> vec4f {
  let wind=state.y;
  var p=eye.xz+fract(seed.xy+vec2f(.5)-eye.xz/42.)*42.-vec2f(21.);
  let age=fract(seed.w+state.x*1.82);
  let releaseTime=state.x-age/1.82;
  var peak=0.;
  var y=-10.;
  ${swells.map(([x,z,len,amp,phase])=>`
  {
    let k=6.2831853/${len};
    let h=sin(dot(p,vec2f(${x},${z}))*k-sqrt(9.81*k)*releaseTime+${phase})*${amp}*(.61+wind*1.37);
    peak+=h*k;
    y+=h;
  }`).join('')}
  let fade=1.-smoothstep(12.,21.,length(eye.xz-p));
  let power=smoothstep(.175,.362,peak);
  y+=age*(1.-age)*(.31+1.53*seed.z)*power;
  p+=vec2f(.73,.42)*age*(.9+seed.x);
  let opacity=fade*power*(1.-age)*(.24+.53*seed.z)*smoothstep(.23,.67,wind);
  return vec4f(p.x,y,p.y,opacity);
}
`);
function spray(water,state){
 const count=18000,rnd=seedRandom(901);
 const plane=new T.PlaneGeometry(1,1);
 const geom=new T.InstancedBufferGeometry();
 geom.setIndex(plane.index);
 geom.setAttribute('position',plane.attributes.position);
 geom.setAttribute('uv',plane.attributes.uv);
 geom.setAttribute('dropSeed',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},rnd),4));
 geom.instanceCount=count;
 const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false});
 const alpha=varyingProperty('float','saltAlpha');
 material.vertexNode=Fn(()=>{
   const seed=attribute('dropSeed','vec4');
   const drop=loftDrop(seed,cameraPosition,state).toVar();
   alpha.assign(drop.w);
   const center=cameraViewMatrix.mul(vec4(drop.xyz,1)).toVar();
   const width=seed.z.mul(.034).add(.0068).mul(drop.w.smoothstep(0,.024));
   return cameraProjectionMatrix.mul(center.add(vec4(positionGeometry.xy.mul(width),0,0)));
 })();
 const radial=uv().sub(.5).length().smoothstep(.04,.48).oneMinus();
 material.fragmentNode=vec4(vec3(.77,.93,1).mul(state.w.mul(.53).oneMinus()),alpha.mul(radial));
 const drops=new T.Mesh(geom,material);
 drops.frustumCulled=false;drops.renderOrder=2;drops.name='Spindrift';
 water.add(drops);
 return drops;
}

export function gpuOcean(scene,chart,mirror,sky){
 chart.minFilter=T.LinearMipmapLinearFilter;chart.generateMipmaps=true;chart.needsUpdate=true;
 const geo=new T.PlaneGeometry(2,2,358,358).rotateX(-Math.PI/2);
 const a=geo.attributes.position;
 const stretch=x=>17*x+162*x**3+674*x**11+19400*x**39;
 for(let i=0;i<a.count;i++)a.setXYZ(i,stretch(a.getX(i)),-10,stretch(a.getZ(i)));
 const vessels=Array.from({length:10},()=>new T.Vector4(999,999,1,0));
 const islandMode=uniform(0),clipSea=uniform(10000),basin=uniform(new T.Vector3(0,0,1e8)),state=uniform(new T.Vector4()),skyState=uniform(new T.Vector4()),air=uniform(new T.Vector2());
 const riderTrail=uniform(new T.Vector4()),hullSize=uniform(new T.Vector2()),breach=uniform(new T.Vector3(0,0,-1));
 const sun=uniform(new T.Vector3()),light=uniform(new T.Color()),mist=uniform(new T.Color());
 const spectra=texture(spectrum()),benthic=texture(littoral()),reef=texture(reefRelief()),bay=texture(chart),reflection=texture(mirror.map);
 const material=new T.MeshBasicNodeMaterial({fog:false,transparent:true,depthWrite:true});
 const world=varyingProperty('vec3','seaWorld'),form=varyingProperty('vec3','seaSlope');
 material.vertexNode=Fn(()=>{
   const shape=displace(positionGeometry,cameraPosition,state.x,state.y,breach).toVar();
   const point=shape.element(0);
   world.assign(point);
   form.assign(shape.element(1));
   return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(point,1)));
 })();
 material.fragmentNode=shadeOcean(world,form,cameraPosition,cameraViewMatrix,uniform(mirror.matrix),
   sun,light,mist,state,skyState,air,islandMode,clipSea,basin,riderTrail,hullSize,breach,
   spectra,spectra,benthic,benthic,reef,reef,bay,bay,reflection,reflection,...vessels.map(v=>uniform(v)));
 const water=new T.Mesh(geo,material);
 water.frustumCulled=false;water.name='Gulf';water.renderOrder=-1;
 scene.add(water);
 water.userData.effects=(rider,skim,pass,speed,heading=0,archipelago=false,far=10000,hull=null)=>{
   clipSea.value=far;
   if(water.userData.basin)basin.value.copy(water.userData.basin);
   else basin.value.set(0,0,1e8);
   const coast=archipelago&&scene.userData.soundings;
   bay.value=coast||chart;
   islandMode.value=coast?1:0;
   state.value.set(sky.t.value,sky.wind.value,sky.rain.value,sky.storm.value);
   skyState.value.set(sky.cover.value,sky.dusk.value,sky.night.value,sky.fog.value);
   air.value.set(sky.flash.value,sky.haze.value);
   sun.value.copy(sky.sun.value);light.value.copy(sky.lightCol.value);mist.value.copy(sky.mist.value);
   riderTrail.value.set(rider.x,rider.z,skim,heading);
   if(hull)hullSize.value.set(hull[0],hull[2]);
   else hullSize.value.set(0,0);
   if(pass)breach.value.set(pass.centerX,pass.centerZ,pass.age);
   else breach.value.z=-1;
 };
 return {water,vessels,spindrift:spray(water,state)};
}
