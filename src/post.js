import {wetFilm,bloomKnee} from './wetFilm.js'
import {sensorGL,setSensor} from './sensor.js';
import {postSource} from './shaderSources.js';
import {photographicGL} from './photographic.js';
import {waterLight} from './waterLight.js';
import * as T from 'three';
import {resolve} from './resolve.js';
import {opticsOf} from './opticSettings.js';
import {rayShader,lightingResolve} from './opticShaders.js';
import {atmosphere,compositeAir} from './air.js';
import {V} from './model.js';
const vs=postSource('gl.postVertex',()=>'varying vec2 st; void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }');
const geometry=`
 float sceneZ(vec2 uv){
   float deviceZ=textureLod(depth,uv,0.).x;
   return near/((1.-deviceZ)+deviceZ*near/far);
 }`;
const traceSource=postSource('gl.trace',()=>`
  varying vec2 st;
  uniform sampler2D frame,depth;
  uniform vec4 effects,probe,profile;
  uniform vec3 upView;
  uniform vec2 px;
  uniform float near,far,sampleOffset;
  ${geometry}
  vec3 sceneRGB(vec2 coord){return textureLod(frame,coord,0.).rgb;}
  ${rayShader(false)}
  void main(){
    vec2 uv=(floor(st/px)+.5)*px;
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy+sampleOffset,vec2(.06711056,.00583715))));
    gl_FragColor=rayLighting(uv,px,probe.xy,upView,probe.z,profile.x,effects.x,noise);
  }`);
const scatterSource=postSource('gl.scatter',()=>atmosphere);
const brightSource=postSource('gl.bright',()=>`
 varying vec2 st; uniform sampler2D frame,depth;uniform vec2 px;uniform vec4 budget;
 ${bloomKnee(false)}
 void main(){
 vec2 p=px; vec3 a=texture2D(frame,st+p).rgb+texture2D(frame,st-p).rgb+texture2D(frame,st+vec2(p.x,-p.y)).rgb+texture2D(frame,st+vec2(-p.x,p.y)).rgb;
 gl_FragColor=vec4(emitLight(a*.25,budget.w),step(.999998,texture2D(depth,st).r)*smoothstep(2.4,9.1,a.g));
 
 }`);
const opticsSource=postSource('gl.optics',()=>`
 varying vec2 st;
 uniform float vacuum;uniform vec3 lensOrigin;
 uniform vec2 source,focusUV;uniform vec3 sunTint;uniform sampler2D frame,glow,depth; uniform float sampleOffset;uniform float near,far,aspect,focal,aperture,exposure,t;uniform vec2 px;
 uniform vec4 effects,profile;
 uniform sampler2D rayField;
 ${geometry}
 vec4 fieldSample(vec2 coord){return textureLod(rayField,coord,0.);}
 ${lightingResolve(false)}
 ${compositeAir}
 float grain(vec2 p){return fract(52.982*.999998*fract(dot(p,vec2(.06711056,.00583715))));}
 uniform vec4 probe;
 // Film shoulder, with partial chroma retention in bright fabric and a
 // continuous transition to paper white at specular peaks.
 const vec3 rec709=vec3(.2126,.7152,.0722);
 ${wetFilm(false)}
 ${sensorGL}
 ${photographicGL}
 vec3 film(vec3 x){
   return (x*(2.51*x+.046))/(x*(2.43*x+.59)+.158);
 }
 vec3 tone(vec3 x){
   x=max(vec3(0.),x);
   float lum=dot(x,rec709);
   vec3 toe=vec3(.751+.032*climate.w,.748,.763-.016*climate.w);
   x*=toe*(1.+.43*climate.w+.12*climate.z);
   vec3 y=film(x);
   float l=max(.0001,dot(x,rec709));
   vec3 preserved=film(vec3(l))*x/l;
   vec3 mapped=mix(y,preserved,.399/(1.+l*.81));
   // Ease saturated highlights toward the luminance shoulder, avoiding
   // flat white snow and channel clipping at bright paint edges.
   float hot=profile.w*smoothstep(.39,2.5,l);
   mapped=mix(mapped,film(vec3(l*.86))*(.72+.28*x/l),.36*hot);
   mapped*=1.-.059*hot/(1.+.41*l);
   float peak=max(max(mapped.r,mapped.g),mapped.b);
   mapped/=1.+.91*max(0.,peak-1.);
   // Soft blue-green ambient in deep shade. Film stock rolls off
   // towards neutral beyond the range of the display.
   mapped+=vec3(.0024,.0059,.0106)/(1.+lum*19.);
   return mapped;
 }
 float zAt(vec2 st2){return sceneZ(st2);}
 float ao(vec2 P,float z){
    float radius=min(.86,z*.073);
    float occlusion=0.;
    float a0=.37+grain(gl_FragCoord.xy+sampleOffset)*1.39;
    vec2 v=vec2(cos(a0),sin(a0));
    for(int i=0;i<8;i++){
       float r=(float(i)*.125+.108);
       vec2 d=v*vec2(1./aspect,1.)*radius*r*r/(z*.86);
       float dz1=(z-zAt(P+d))/radius;
       float dz2=(z-zAt(P-d))/radius;
       float a=clamp(dz1/(r*r+.013),-1.,1.);
       float b=clamp(dz2/(r*r+.013),-1.,1.);
       occlusion+=max(0.,a*(1.-smoothstep(.18,1.23,abs(dz1)))+b*(1.-smoothstep(.18,1.23,abs(dz2)))-.059);
       v=mat2(-.73737,-.67549,.67549,-.73737)*v;
    }
    return 1.-min(.71,occlusion*.135);
 }
 void main(){
   float dist=sceneZ(st);
   float lens=focusUV.x<0.?focal:min(200.,zAt(focusUV));
   float coc=min(1.68,max(0.,abs(1.-lens/dist)-mix(.209,.297,smoothstep(.86,1.62,aperture))));
   vec2 radius=coc*vec2(1./aspect,1.)*aperture*.00451;
   vec3 col=texture2D(frame,st).rgb;
   if(radius.y>px.y*.49){
     // Reject in-focus silhouettes when integrating the distant blur disk.
     float amount=.84;col*=amount;
     int taps=int(aperture>1.?budget.y:max(6.,budget.y*.625));
     float theta=.68+grain(gl_FragCoord.xy)*1.45;
     vec2 d=vec2(cos(theta),sin(theta));
     for(int i=0;i<48;i++){
       if(i>=taps)break;
       float r=sqrt((float(i)+.8)/float(taps));
       vec2 k=st+d*radius*r;
       float z=zAt(k);
       vec3 c=texture2D(frame,k).rgb;
       float visibility=dist>lens?smoothstep(.81,1.55,z/lens):1.-smoothstep(.89,1.16,z/lens);
       float weight=visibility*(1.+.28*smoothstep(.89,2.6,c.g));
       col+=c*weight;amount+=weight;
       d=mat2(-.73737,-.67549,.67549,-.73737)*d;
     }col/=amount;
   }else if(profile.y>.5){
     // Short, edge-limited reconstruction on in-focus geometry. Keep
     // filaments crisp and take the staircase off chrome and wire spokes.
     vec3 l=texture2D(frame,st-vec2(px.x,0.)).rgb,r=texture2D(frame,st+vec2(px.x,0.)).rgb;
     vec3 u=texture2D(frame,st-vec2(0.,px.y)).rgb,v=texture2D(frame,st+vec2(0.,px.y)).rgb;
     vec2 g=vec2(dot(l-r,rec709),dot(u-v,rec709));
     float strength=length(g),y=dot(col,rec709);
     float edge=smoothstep(.134,.82,strength/(.098+y));
     vec2 d=vec2(g.y,-g.x)/max(strength,.0001)*px*.605;
     vec3 recon=(texture2D(frame,st+d).rgb+texture2D(frame,st-d).rgb)*.5;
     vec3 detail=clamp(col-.25*(l+r+u+v),-.16*col,.21*col);
     col=mix(col+.34*detail*profile.z,recon,edge*.58);
   }
   col=surfaceTexture(col,st,dist,radius.y/px.y);
   col=surfaceFilm(col,(viewRays*vec3(st*2.-1.,1.))*dist,lensOrigin,t,climate.z);
   float shadow=0.;
   if(profile.x>.5&&dist<231.){
     vec4 light=gatherLight(st,1./px,dist);
     col=max(vec3(0.),col+light.rgb*(1.-smoothstep(.001,.009,radius.y)));
     shadow=light.a;
   }else if(effects.x>.001&&dist<57.){
     shadow=(1.-ao(st,dist))*(1.-smoothstep(37.,57.,dist));
   }
   col*=1.-vec3(.92,.86,.79)*min(.86,shadow*effects.x)*(.81+.25/(1.+dot(col,rec709)));
   if(vacuum<.5)col=daylight(atmosphere(col,dist),st,dist);
   if(vacuum>1.5){
     vec3 trace=viewRays*vec3(st*2.-1.,1.),origin=lensOrigin,waterColor=airColor;
     float waterDepth=vacuum-2.,clock=t,z=dist;
     ${waterLight(false)}
   }
   vec3 glowBlur=textureLod(glow,st,1.18).rgb*.058+textureLod(glow,st,2.62).rgb*.061+textureLod(glow,st,4.26).rgb*.098+textureLod(glow,st,5.43).rgb*.126;
   col+=effects.y*glowBlur*vec3(1.,.94,.87)*(.32+.68*smoothstep(.04,.87,dot(col,rec709)));
   if(sunTint.r>.0008){
     // Depth-tested sky visibility, integrated along the projected solar ray.
     vec2 ray=source-st;
     float distanceSun=length(ray*vec2(aspect,1.));
     vec2 v=ray*vec2(aspect,1.);
     float transmission=textureLod(glow,source,2.52).a;
     float height=abs(v.y+.037*v.x);
     float halo=exp(-distanceSun*5.34)*.53+.19*exp(-distanceSun*1.9);
     float star=exp(-height*192.)*exp(-abs(v.x)*6.1)*.64;
     // Diffraction close to the sun, occulted by solid geometry.
     vec2 a=vec2(.6*v.x-.8*v.y,.8*v.x+.6*v.y);
     star+=exp(-min(abs(a.x),abs(a.y))*513.)*exp(-distanceSun*16.)*1.1;
     vec2 axis=(source-.5)*vec2(aspect,1.);
     vec2 pupil=v-1.62*axis;
     float r=length(pupil);
     vec3 ghost=vec3(.007,.064,.058)*exp(-r*r*133.);
     ghost+=vec3(.036,.016,.007)*exp(-dot(v-.68*axis,v-.68*axis)*87.);
     ghost+=vec3(.005,.024,.031)*exp(-abs(length(v-2.26*axis)-.112)*78.);
     col+=sunTint*(star+halo+ghost)*transmission*zoneCurve.w;
   }
   vec2 edge=(st-.5)*1.42;
   col*=exposure*(1.029-.223*effects.z*dot(edge,edge));
   col=chroma(tone(exposeFilm(col)));
   col=pow(max(col,vec3(0.)),vec3(1.059,1.047,1.049));

   gl_FragColor=vec4(col,1.);
   gl_FragColor=sRGBTransferOETF(gl_FragColor);
   gl_FragColor.rgb+=(grain(gl_FragCoord.xy+floor(t*24.)*74.228)-.5)*.0078*effects.w;
 }`);

export function cinema(r,scene,camera,terrain,windField,hero){
 const hdr=r.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(4,4,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  depthTexture:new T.DepthTexture(4,4,T.UnsignedIntType),samples:2
 });
 const bloom=new T.WebGLRenderTarget(2,2,{type:target.texture.type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter});
 const volume=new T.WebGLRenderTarget(4,4,{type:target.texture.type,depthBuffer:false});
 // No extra render pass and no full-sized reflection texture when RT is off.
 const field=new T.WebGLRenderTarget(2,2,{type:target.texture.type,depthBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const post=new T.Scene(),c=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const sensor=new Float32Array(12);
 const u={
   colorBalance:{value:new T.Vector4()},zoneCurve:{value:new T.Vector4()},budget:{value:new T.Vector4()},
   scattering:{value:new T.Vector4()},mirrorVP:{value:new T.Matrix4()},surface:{value:new T.Vector4()},wetMirror:{value:target.texture},
   eyeSun:{value:V()},optics:{value:V()},
   rayField:{value:target.texture},upView:{value:V()},probe:{value:new T.Vector4()},
   effects:{value:new T.Vector4()},profile:{value:new T.Vector4()},
   vacuum:{value:0},occMap:{value:terrain.depth},lightView:{value:terrain.project},
   viewRays:{value:new T.Matrix3()},lensOrigin:{value:camera.position},solar:{value:V()},
   climate:{value:new T.Vector4()},windField,aerosol:{value:volume.texture},dayPower:{value:0},
   airColor:{value:V()},airSun:{value:V()},invGrid:{value:new T.Vector2()},
 sampleOffset:{value:0},source:{value:new T.Vector2()},sunTint:{value:V()},
 frame:{value:target.texture},depth:{value:target.depthTexture},glow:{value:bloom.texture},
 focusUV:{value:new T.Vector2(-1,-1)},px:{value:new T.Vector2()},aspect:{value:1},focal:{value:4},near:{value:camera.near},far:{value:camera.far},aperture:{value:1},t:{value:0},exposure:{value:1}
 };
 const material=source=>new T.ShaderMaterial({uniforms:u,vertexShader:vs.read(),fragmentShader:source.read()});
 const trace=material(traceSource),scatter=material(scatterSource),bright=material(brightSource),m=material(opticsSource);
 const rays=new T.Matrix3();
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);post.add(quad);
 const aa=resolve(r,camera,hero,post,c,quad,target.depthTexture);
 return {target,size(w,h,samples=2){
   aa.size(w,h);
   if(target.samples!==samples){target.dispose();target.samples=samples;}
   target.setSize(w,h);bloom.setSize(Math.floor(w/4),Math.floor(h/4));
   const scale=Math.min(.375,926/Math.max(w,h));
   const vw=Math.max(2,Math.round(w*scale)),vh=Math.max(2,Math.round(h*scale));
   volume.setSize(vw,vh);u.invGrid.value.set(1/vw,1/vh);
   u.px.value.set(1/w,1/h);u.aspect.value=w/h;
 },draw(t,focal,aperture,exposure=1,w,sun,pick,temporal,still){
   const settings=opticsOf(w);
   if(w.puddle)u.mirrorVP.value.copy(w.puddle.matrix);
   u.wetMirror.value=w.puddle?.map??target.texture;
   u.surface.value.set(w.puddleLevel||0,w.puddle?w.puddleGain:0,w.floorLevel||0,w.volumeGain??1);
   setSensor(sensor,0,w.graphics);
   u.colorBalance.value.fromArray(sensor,0);u.zoneCurve.value.fromArray(sensor,4);u.budget.value.fromArray(sensor,8);
   const {rt,ao,bloom:glow,dof,sharp,vignette,grain}=settings;
   if(rt)field.setSize(Math.ceil(target.width*.5),Math.ceil(target.height*.5));
   else if(field.width>2)field.setSize(2,2);
   u.rayField.value=rt?field.texture:target.texture;
   u.effects.value.set(ao,glow,vignette,grain);
   u.profile.value.set(rt,settings.taa?1:0,sharp,w.graphics?.shoulder??.85);
   u.near.value=camera.near;u.far.value=camera.far;
   u.vacuum.value=w.submerged?2+w.submerged:w.vacuum?1:0;
   u.focusUV.value.set(pick?.[0]??-1,pick?.[1]??-1);
   const eye=u.eyeSun.value.copy(sun).transformDirection(camera.matrixWorldInverse);
   u.scattering.value.set(eye.x,eye.y,eye.z,w.coastalSky?1:0);
   u.optics.value.set(w.graphics?.sunContacts??0,w.graphics?.scatter??0,w.graphics?.stock??0);
   const p=camera.projectionMatrix.elements;
   u.probe.value.set(1/p[0],1/p[5],w.wet??w.rain??0,0);
   u.upView.value.set(0,1,0).transformDirection(camera.matrixWorldInverse);
   u.source.value.set(.5-.5*p[0]*eye.x/eye.z,.5-.5*p[5]*eye.y/eye.z);
   const {cover=0,night=0,rain=0,fog=0,dusk=0,bow=0}=w;
   u.viewRays.value.setFromMatrix4(camera.matrixWorld).multiply(rays.set(1/p[0],0,0,0,1/p[5],0,0,0,-1));
   u.solar.value.copy(sun);u.climate.value.set(fog,cover,rain,night);
   const power=(1.-cover*.97)*(1.-night*.91)*(1.-fog*.83);
   u.dayPower.value=power;
   const air=scene.fog.color;
   u.airColor.value.set(air.r,air.g,air.b).multiplyScalar(.83);
   u.airSun.value.set(1.42+dusk*.38,1.074-dusk*.44,.695-dusk*.515).multiplyScalar(power*(.848+.68*bow-.355*dusk));
   const margin=Math.max(Math.abs(u.source.value.x-.5),Math.abs(u.source.value.y-.5));
   const brightness=w.submerged||w.vacuum||eye.z>=-.05?0:(1.-T.MathUtils.smoothstep(margin,.49,.687))*(1.-w.cover)*(1.-w.fog)*(1.-.968*(w.night||0));
   u.sunTint.value.set(.104+.174*w.dusk,.089+.032*w.dusk,.052-.021*w.dusk).multiplyScalar(brightness);

   u.t.value=t;u.focal.value=focal;u.aperture.value=aperture*dof;u.exposure.value=exposure*settings.exposure;
   const count=still&&settings.taa?4:1;
   for(let k=0;k<count;k++){
   u.sampleOffset.value=aa.start(t,temporal,still,k,settings,w);
   r.setRenderTarget(target);r.render(scene,camera);
   if(rt){quad.material=trace;r.setRenderTarget(field);r.render(post,c);}
   if(!w.submerged&&!w.vacuum){quad.material=scatter;r.setRenderTarget(volume);r.render(post,c);}
   quad.material=bright;r.setRenderTarget(bloom);r.render(post,c);
   quad.material=m;r.setRenderTarget(aa.current);r.render(post,c);
   aa.finish(k===count-1,w);
   if(rt)traceSource.linked(r,trace,vs);
   if(!w.submerged&&!w.vacuum)scatterSource.linked(r,scatter,vs);
   brightSource.linked(r,bright,vs);opticsSource.linked(r,m,vs);
   }
 }};
}
