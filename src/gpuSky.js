import {skyWeights} from './lightClimate.js'
import * as T from 'three/webgpu';
import {wgslFn,positionLocal,uniform,varying,texture,sampler,vec4,cameraProjectionMatrixInverse,cameraWorldMatrix} from 'three/tsl';
import {scans} from './media.js';
import {seedRandom} from './model.js';

const shadeSky=wgslFn(`
fn oceanSky(ray:vec3f,sun:vec3f,solar:vec3f,haze:vec3f,air:vec4f,over:vec4f,wind:vec3f,
 days:texture_2d<f32>,duskMap:texture_2d<f32>,greyMap:texture_2d<f32>,bankMap:texture_2d<f32>,
 lin:sampler,field:texture_2d<f32>,rep:sampler)->vec4f{
 let d=normalize(ray);let e=max(0.,d.y);let mu=clamp(dot(d,sun),0.,1.);
 let t=air.x;let cover=air.y;let rain=air.z;let storm=air.w;
 let fog=over.x;let dusk=over.y;let night=over.z;let bow=over.w;
 let drift=wind.x; let flash=wind.y;
 let az=atan2(d.x,d.z)/6.283185; let elev=asin(e)/1.570796;
 let q=vec2f(az,elev);
 let tower=textureSampleLevel(bankMap,lin,q+vec2f(.081+drift,0),0.);
 let upper=textureSampleLevel(bankMap,lin,vec2f(.276-az+drift*.51,elev*1.38+.061),0.);
 let a=d.xz/(e+.091)*vec2f(4.7,13.5)+vec2f(2.,.87)*drift*74.;
 let silk=noiseSky(field,rep,a)*.48+noiseSky(field,rep,2.*a+3.)*.24+noiseSky(field,rep,4.2*a)*.16+noiseSky(field,rep,8.41*a)*.12;
 let along=az-atan2(sun.x,sun.z)*.15915494;
 let flow=sin(drift*8.)*.021;
 let hot=vec2f(.595-along+flow*.52,elev*3.69/(1.+elev*2.69)+.0096*(silk-.46)*smoothstep(0.,.5,e));
 let hdri=readSky(days,lin,hot);let luma=dot(hdri,vec3f(.23,.7,.07));
 var blue=mix(vec3f(luma),hdri,1.12)*vec3f(.452,.834,1.27)/(1.+.178*luma);
 blue+=vec3f(.001,.021,.061)+vec3f(.067,.107,.113)*exp(-e*4.)+vec3f(.039,.046,.057)*pow(mu,9.);
 blue=mix(blue,vec3f(.051,.242,.517)+.36*blue,smoothstep(.068,.427,e)*.32*(1.-.68*pow(mu,34.)));
 var amber=readSky(duskMap,lin,vec2f(.605-along+flow,abs(elev-.096)*1.41+.016))*vec3f(1.61,.842,.727)*.79;
 amber/=1.+.23*dot(amber,vec3f(.26,.65,.09));
 amber+=vec3f(.29,.085,.048)*exp(-e*6.)+vec3f(.021,.051,.173)*smoothstep(.22,.79,e)+vec3f(.71,.247,.056)*pow(mu,14.);
 amber=mix(amber,vec3f(.092,.151,.321)+.21*amber,smoothstep(.118,.392,e)*.89);
 var sky=mix(blue,amber,dusk);
 let band=.47*upper.r+.43*tower.z+.22*silk;
 let gray=readSky(greyMap,lin,vec2f(.582-along+drift*1.31,elev*1.63+band*.022));
 var graySky=mix(gray,dot(gray,vec3f(.25,.65,.10))*vec3f(.65,.82,1.06),.69);
 graySky*=vec3f(1.15+.48*band-.47*storm)*mix(vec3f(1.),vec3f(.25,.397,.59),storm)*mix(1.,.59+.56*tower.a+.27*silk,cover);
 sky=mix(sky,graySky,smoothstep(0.,.945,cover));
 let nudge=vec2f(.023*(silk-.5),.018*(silk-.5)+sin(t*.096)*.004);
 let bank=textureSampleLevel(bankMap,lin,vec2f(az-.031+drift*1.7,elev*1.17+.009)+nudge,0.);
 let density=clamp(.67*bank.z+.57*bank.r+.13*upper.a,0.,1.);
 let direct=clamp(.82*bank.g+.48*bank.w+.49*(silk-.5),0.,1.);
 var shade=mix(vec3f(.196,.288,.432),vec3f(1.49,1.44,1.36),direct);
 shade=mix(shade,mix(vec3f(.111,.087,.178),vec3f(1.48,.612,.217),direct),dusk);
 shade+=solar*(pow(max(0.,1.-abs(bank.z-.58)*1.81),2.)*pow(mu,7.)*1.05+pow(mu,18.)*.16);
 shade=mix(shade,mix(vec3f(.178,.254,.346),vec3f(.62,.761,.91),direct)*(1.-.81*storm),smoothstep(.27,.93,cover));
 sky=mix(sky,shade,smoothstep(.048,.217,e)*density*(.23+.55*cover-.035*dusk));
 let disk=smoothstep(.999862-.000071*dusk,.999918-.000071*dusk,mu);
 let beam=(1.-.994*smoothstep(.1,.87,cover))*(1.-.82*fog);
 sky+=solar*beam*(.069*pow(mu,8.)+.46*pow(mu,196.)+1.97*pow(mu,1330.)+disk*52.);
 let clearAir=wind.z*(1.-cover)*(1.-dusk);
 sky=mix(sky,sky*vec3f(.47,.81,1.08),.65*clearAir*smoothstep(.0,.21,e));
 sky=mix(sky,haze,clamp(fog*(1.-smoothstep(0.,.61,e)*.73)+exp(-e*(10.4+8.*wind.z-6.41*rain))*(.69+.28*rain-.28*clearAir),0.,1.));
 sky+=flash*vec3f(.29,.397,.648)*(.54+upper.a)*(.51+.75*pow(max(0.,d.z),5.));
 if(flash>.012 && d.z>0. && e>.024){
    let seed=floor(((t+7.12)%24.7)/8.);
    let r=noiseSky(field,rep,vec2f(7.*seed,e*16.))-.5;
    let dx=d.x+.38+.18*seed+.079*r+.038*(noiseSky(field,rep,vec2f(38.,e*46.))-.5)+.019*(noiseSky(field,rep,vec2f(13.,e*125.))-.5)+.012*(noiseSky(field,rep,vec2f(13.,e*338.))-.5);
    let line=exp(-abs(dx)*522.)+exp(-abs(dx)*38.)*.162+.43*exp(-abs(dx-.44*(.322-e)+.021*r)*745.)*step(e,.32);
    sky+=vec3f(.59,.74,1.)*flash*smoothstep(.04,.17,e)*(1.-smoothstep(.42,.62,e))*(line*5.2+exp(-dx*dx*30.)*.76);
 }
 if(bow>.001){
    let theta=acos(clamp(dot(d,normalize(vec3f(-.48,-.305,.88))),-1.,1.));
    let strength=clamp(.66+silk*.47-.29*tower.z,0.,1.)*bow*smoothstep(.045,.155,e);
    let spectral=(theta-vec3f(.739,.718,.693))*68.;
    let outer=(theta-vec3f(.886,.905,.931))*52.;
    sky*=1.-.132*strength*smoothstep(.732,.775,theta)*(1.-smoothstep(.836,.912,theta));
    sky+=strength*(vec3f(.46,.316,.43)*exp(-spectral*spectral)+vec3f(.071,.065,.09)*exp(-outer*outer)+.042*(1.-smoothstep(.692,.746,theta)));
 }
 if(night>.001){
    let halo=pow(mu,27.)*.078+pow(mu,226.)*.214+pow(mu,958.)*.206;
    var moon=vec3f(.003,.012,.044)+vec3f(.014,.082,.184)*exp(-e*3.44)+vec3f(.097,.082,.113)*exp(-e*7.94)+vec3f(.11,.026,.011)*exp(-e*15.8);
    let uv=q*vec2f(4.,1.);
    let glow=skyStars(field,rep,uv*33.,t)*.82+skyStars(field,rep,(uv+vec2f(.18,.91))*73.,t)*.37;
    let gal=pow(max(0.,1.-abs(d.x*.53+d.y*.78-d.z*.28)),11.);
    moon+=vec3f(.45,.74,1.1)*halo+vec3f(.86,.9,1.)*(glow*smoothstep(.064,.304,e)*(1.58+1.57*gal)+.061*gal*silk);
    let side=normalize(cross(sun,vec3f(0.,1.,0.)));
    let v=vec2f(dot(side,d),dot(d,cross(side,sun)))/.029;let r=length(v);
    if(mu>.99 && r<1.12){
       let z=sqrt(max(0.,1.-r*r));let coord=vec2f(7.,5.)+v*4.7+.46*z+.38;
       let rock=.49*noiseSky(field,rep,coord)+.25*noiseSky(field,rep,coord*2.39)+.18*noiseSky(field,rep,coord*4.2)+.08*noiseSky(field,rep,coord*11.);
       let lit=smoothstep(-.09,.28,.84*z-.63*v.x+.18*v.y);
       let disc=vec3f(.15,.26,.43)+vec3f(1.53,1.68,1.88)*lit*(1.-.54*smoothstep(.44,.69,rock))*(.81+.37*noiseSky(field,rep,coord*21.));
       moon=mix(moon,disc,1.-smoothstep(.975,1.025,r));
    }
    let clouds=vec3f(.027,.064,.157)*(.37+tower.g*.84+.41*silk)+vec3f(.26,.59,1.)*halo*(.83+tower.a);
    moon=mix(moon,clouds,clamp((tower.z*(.69+.24*tower.r)+.28*upper.z)*.63,0.,.92)*smoothstep(.021,.24,e));
    sky=mix(sky,mix(moon,haze,exp(-e*21.)*.84),night);
 }
 if(d.y<0.){sky=mix(haze,vec3f(.045,.181,.235),min(1.,-d.y*2.1));}
 return vec4f(mix(sky,haze,wind.z*(1.-smoothstep(-.052,.065,d.y))),1.);
}
fn readSky(tex:texture_2d<f32>,s:sampler,p:vec2f)->vec3f{
 return (exp2(textureSampleLevel(tex,s,p,0.).rgb*8.644068)-1.)/18.;
}
fn noiseSky(tex:texture_2d<f32>,s:sampler,p:vec2f)->f32{
 let f=fract(p);return textureSampleLevel(tex,s,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
fn skyStars(tex:texture_2d<f32>,s:sampler,p:vec2f,t:f32)->f32{
 let r=textureSampleLevel(tex,s,(floor(p)+.5)/256.,0.).rg;
 let pos=fract(p)-.18-.64*fract(r*38.7);
 let mag=smoothstep(.923,1.,r.x);
 return exp(-dot(pos,pos)*121.)*mag*mag*1.21*(.91+.09*sin(t*2.7+r.y*300.));
}
`);
// Bake the sky in linear half floats at each lighting extreme. All PBR
// materials sample one stable roughness mip chain, including in mirrors.
function skyProbe(renderer,scene,dome,sun,air,phase,mist,solar){
 const gen=new T.PMREMGenerator(renderer),probe=new T.Scene()
 const shell=dome.clone()
 shell.frustumCulled=false
 probe.add(shell)
 const original=sun.clone()
 function capture(dir,cloud,dusk,night,fog,light){
   sun.set(...dir).normalize()
   air.value.set(0,cloud,0,0);phase.value.set(0,dusk,night,0)
   mist.setHex(fog);solar.setHex(light)
   return gen.fromScene(probe,.012,.1,20,{size:128})
 }
 const day=capture([-.091,.246,.946],0,0,0,0xb4d4ef,0xffefd0)
 const grey=capture([-.091,.67,.946],.964,0,0,0x9bb9d2,0xc4d9ff)
 const dusk=capture([-.072,.18,.93],.04,1,0,0xffb08a,0xffab56)
 const night=capture([-.05,.17,.93],.065,0,1,0x395378,0x84b9ff)
 sun.copy(original);gen.dispose()
 const atlas=new T.RenderTarget(day.width,day.height,{depthBuffer:false,type:T.HalfFloatType})
 atlas.texture.mapping=T.CubeUVReflectionMapping
 atlas.texture.isPMREMTexture=true
 atlas.texture.name='Atmosphere · filtered HDR'
 const weights=uniform(new T.Vector4()),last=new T.Vector4(-1,0,0,0)
 const m=new T.MeshBasicNodeMaterial({depthWrite:false,depthTest:false,toneMapped:false})
 m.fragmentNode=texture(day.texture).mul(weights.x).add(texture(grey.texture).mul(weights.y))
   .add(texture(dusk.texture).mul(weights.z)).add(texture(night.texture).mul(weights.w))
 const blend=new T.QuadMesh(m)
 scene.environment=atlas.texture
 return w=>{
   skyWeights(weights.value,w)
   if(last.equals(weights.value))return
   const old=renderer.getRenderTarget()
   renderer.setRenderTarget(atlas);blend.render(renderer);renderer.setRenderTarget(old)
   last.copy(weights.value)
 }
}
export function skyFactory(bank){
 return function sky(scene,sun,renderer){
 const rnd=seedRandom(3232);
 const field=new T.DataTexture(Uint8Array.from({length:256*256*4},()=>rnd()*256),256,256);
 field.wrapS=field.wrapT=T.RepeatWrapping;field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
 const u={sun:{value:sun},field:{value:field},mist:{value:new T.Color()},lightCol:{value:new T.Color()},haze:{value:.005}};
 for(const id of ['t','rain','cover','dusk','storm','night','bow','wind','flash','fog'])u[id]={value:0};
 const m=new T.MeshBasicNodeMaterial({depthWrite:false,side:T.DoubleSide,fog:false});
 const a=uniform(new T.Vector4()),d=uniform(new T.Vector4()),b=uniform(new T.Vector3());
 const dir=cameraWorldMatrix.mul(vec4(cameraProjectionMatrixInverse.mul(vec4(varying(positionLocal.xy),1,1)).xyz,0)).xyz;
 m.vertexNode=vec4(positionLocal.xy,1,1);
 m.fragmentNode=shadeSky(dir,uniform(sun),uniform(u.lightCol.value),uniform(u.mist.value),a,d,b,
  texture(scans.day),texture(scans.amber),texture(scans.grey),texture(bank),sampler(scans.day),texture(field),sampler(field));
 const dome=new T.Mesh(new T.PlaneGeometry(2,2),m);dome.frustumCulled=false;dome.userData.skyDome=true;dome.renderOrder=-10000;scene.add(dome);
 const relight=skyProbe(renderer,scene,dome,sun,a,d,u.mist.value,u.lightCol.value);
 relight({});
 return {uniforms:u,update(t,w){
   relight(w);
   for(const key of ['cover','rain','storm','wind','dusk','flash','fog','night','bow'])u[key].value=w[key]||0;
   u.t.value=t;u.mist.value.copy(scene.fog.color);u.haze.value=scene.fog.density;
   u.lightCol.value.set(0xffefd0).lerp(new T.Color(0xffab56),w.dusk).lerp(new T.Color(0x84b9ff),w.night||0);
   a.value.set(t,w.cover,w.rain,w.storm);d.value.set(w.fog,w.dusk,w.night||0,w.bow||0);b.value.set(w.drift??t*.00065,w.flash||0,w.continentHaze||0);
 }};
 };
}
