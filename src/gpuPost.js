import {shaft} from './shaft.js'
import {wetFilm,bloomKnee} from './wetFilm.js'
import {sensorGPU,setSensor} from './sensor.js';
import {dissolve} from './dissolve.js';
import {postSource} from './shaderSources.js';
import {opticsOf,frameHistory,motionBounds} from './opticSettings.js';
import {rayShader,lightingResolve,fxaa} from './opticShaders.js';
import {waterLight} from './waterLight.js';
import * as T from 'three/webgpu';
import {photographicGPU,stockGPU} from './photographic.js';

// Linear HDR, z buffer and native WGSL passes. No CPU read-back during
// playback. All surface and history buffers keep the drawing buffer size.
const common=`
struct Params{
 size:vec4f, weather:vec4f, misc:vec4f, lens:vec4f,
 eye:vec4f, sun:vec4f, air:vec4f, glint:vec4f, sampling:vec4f,
 rays:mat4x4f, lightVP:mat4x4f, oldVP:mat4x4f, toBike:mat4x4f, riderVP:mat4x4f,
 film:vec4f, tune:vec4f, probe:vec4f, upView:vec4f, vehicle:vec4f, shutter:vec4f, optics:vec4f,
 colorBalance:vec4f, zoneCurve:vec4f, budget:vec4f,
 mirrorVP:mat4x4f, surface:vec4f, scattering:vec4f
}
@group(0) @binding(0) var<uniform> u:Params;
@group(0) @binding(1) var linearSampler:sampler;
@group(0) @binding(2) var sourceMap:texture_2d<f32>;
@group(0) @binding(3) var zMap:Z_FORMAT;
@group(0) @binding(4) var extraMap:texture_2d<f32>;
@group(0) @binding(5) var bloom:texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
 return vec4f(vec2f(f32((id<<1u)&2u),f32(id&2u))*2.-1.,0.,1.);
}
fn zRead(uv:vec2f)->f32{
 let p=vec2i(clamp(uv*u.size.xy,vec2f(0.),u.size.xy-1.));
 return textureLoad(zMap,p,0);
}
fn meters(z:f32)->f32{return u.glint.w/((1.-z)+z*u.glint.w/u.air.w);}
fn fetch(p:vec2f)->vec3f{return textureSampleLevel(sourceMap,linearSampler,p,0.).rgb;}
fn gradNoise(p:vec2f)->f32{return fract(52.982*fract(dot(p,vec2f(.06711056,.00583715))));}
fn direction(p:vec2f)->vec3f{
 return (u.rays*vec4f(p*vec2f(2.,-2.)+vec2f(-1.,1.),-1.,0.)).xyz;
}
fn sceneZ(p:vec2f)->f32{return meters(zRead(p));}
fn sceneRGB(p:vec2f)->vec3f{return fetch(p);}
fn depthScale()->f32{return 1./max(10.,log2(1.+u.air.w));}
const rec=vec3f(.2126,.7152,.0722);
struct Output{@location(0) color:vec4f,@location(1) secondary:vec4f}
`;

const trace=()=>`
${rayShader(true)}
@fragment fn fs(@builtin(position) pix:vec4f)->@location(0) vec4f{
 let st=pix.xy/ceil(u.size.xy*.5);
 let uv=(floor(st*u.size.xy)+.5)/u.size.xy;
 return rayLighting(uv,1./u.size.xy,u.probe.xy,u.upView.xyz,u.probe.z,u.tune.x,u.tune.y,gradNoise(pix.xy+u.sampling.x));
}`;

const scatter=()=>`
${bloomKnee(true)}
${shaft(true)}
fn fogNoise(p:vec2f)->f32{
 let f=fract(p);
 let i=dot(floor(p),vec2f(1.,237.));
 let s=fract(sin(vec4f(i,i+1.,i+237.,i+238.)*.473)*1784.18);
 let q=f*f*(3.-2.*f);
 return mix(mix(s.x,s.y,q.x),mix(s.z,s.w,q.x),q.y);
}
@fragment fn fs(@builtin(position) pix:vec4f)->Output{
 let st=pix.xy/u.size.zw;
 let z=meters(zRead(st));
 let ray=direction(st);let len=min(235.,z*length(ray));let d=normalize(ray);
 let sun=u.sun.xyz;let t=u.misc.x;let fog=u.weather.x;let rain=u.weather.z;
 let offset=(u.lightVP*vec4f(u.eye.xyz,1.)).xyz;
 let stepL=(u.lightVP*vec4f(d,0.)).xyz;
 let motion=t*vec2f(.024,.009)*(1.+.81*rain);
 let origin=(u.eye.xz-sun.xz*u.eye.y/max(sun.y,.2))*.034+motion+vec2f(8.31,1.74);
 let rate=(d.xz-sun.xz*d.y/max(sun.y,.2))*.034;
 let cloud=origin+rate*len;
 let shade=smoothstep(.41,.76,fogNoise(cloud)*.66+fogNoise(cloud*2.65+motion)*.34);
 let seed=gradNoise(pix.xy+u.sampling.x);
 var trans=1.;var light=0.;var start=0.;
 let sight=normalize(vec3f((st*2.-1.)*u.probe.xy,-1.));
 let slices=select(0,i32(u.budget.z),u.surface.w>0.);
 for(var i=1;i<=slices;i++){
   let f=f32(i)/u.budget.z;let end=len*f*(.26+.74*f);
   let s=mix(start,end,seed);
   let p=u.eye.xyz+s*d;let uvw=offset+stepL*s;
   var sunlit=1.;
   if(u.scattering.w>.5&&min(uvw.x,uvw.y)>0.&&max(uvw.x,uvw.y)<1.){
     let rg=textureSampleLevel(extraMap,linearSampler,uvw.xy,0.).rg;
     let depth=dot(rg,vec2f(256.,1.))/257.;
     sunlit=smoothstep(-.00036,.0011,depth-uvw.z+.00036);
   }
   if(s<110.&&u.weather.w<.96){sunlit*=sunVisibility(sight*s,u.scattering.xyz,u.probe.xy,seed,u.budget.z);}
   let loc=origin+rate*s;
   let beam=1.-.84*smoothstep(.33,.74,.66*fogNoise(loc)+.34*fogNoise(loc*2.65+motion));
   let bank=fogNoise(p.xz*.057+t*vec2f(.034,.021)+p.y*.019);
   let h=p.y-u.surface.z;
   let low=exp(-max(0.,h+select(5.,10.,u.scattering.w>.5))*(.172-.086*fog));
   let spray=low*(.41+1.52*bank*bank);
   let density=(.00039+.00169*spray+.00045*rain+.0025*fog+.009*fog*spray)*exp(-.022*max(0.,h-2.))*(1.-.31*u.weather.w)*u.surface.w;
   let amount=1.-exp(-density*(end-start));
   light+=trans*amount*sunlit*beam;
   trans*=1.-amount;start=end;
 }
 let dx=vec2f(1.,1.)/u.size.xy;
 let sample4=fetch(st+dx)+fetch(st-dx)+fetch(st+dx*vec2f(1.,-1.))+fetch(st+dx*vec2f(-1.,1.));
 let highlights=emitLight(sample4*.25,u.budget.w);
 return Output(vec4f(1.-trans,light,shade*min(1.,u.surface.w),log2(z+1.)*.1),vec4f(highlights,1.));
}`;

// Blur kernels are spatially broad. Gather them on a two-pixel grid
// using full-resolution geometry depth. Sharp, in-focus pixels are always
// read directly from the original HDR target by the compositing pass.
const softLight=()=>`
@fragment fn fs(@builtin(position) p:vec4f)->Output{
 let st=p.xy/ceil(u.size.xy*.5);let depth=zRead(st);let z=meters(depth);
 let angle=gradNoise(p.xy+u.sampling.x)*1.57;
 let aspect=vec2f(u.size.y/u.size.x,1.);
 let focal=select(u.lens.x,min(200.,meters(zRead(u.lens.zw))),u.lens.z>=0.);
 let aperture=u.lens.y;
 let coc=min(1.68,max(0.,abs(1.-focal/z)-mix(.209,.297,smoothstep(.86,1.62,aperture))));
 let radius=coc*aspect*aperture*.00451;
 let rotate=mat2x2f(-.73737,-.67549,.67549,-.73737);
 let phase=vec2f(cos(angle),sin(angle));
 var col=fetch(st);
 if(radius.y>.52/u.size.y){
    var v=phase;var amount=.91;col*=amount;
    let taps=i32(select(max(6.,u.budget.y*.625),u.budget.y,aperture>1.));
    for(var i=0;i<taps;i++){
       let k=st+v*radius*sqrt((f32(i)+.8)/f32(taps));
       let sampleZ=meters(zRead(k));
       let c=fetch(k);
       let ok=select(1.-smoothstep(.89,1.16,sampleZ/focal),smoothstep(.81,1.55,sampleZ/focal),z>focal);
       let weight=ok*(1.+.28*smoothstep(.89,2.6,c.g));
       col+=c*weight;amount+=weight;v=rotate*v;
    }
    col/=amount;
 }
 var occlusion=0.;
 if(z<52.&&u.tune.x<.5&&u.tune.y>.001){
   let r=min(.86,z*.073);var ao=0.;var d=phase;
   for(var j=0;j<6;j++){
     let f=(f32(j)+.84)/6.;
     let a=d*aspect*r*f*f/(z*.86);
     let h=(vec2f(z)-vec2f(meters(zRead(st+a)),meters(zRead(st-a))))/r;
     let v=clamp(h/(f*f+.013),vec2f(-1.),vec2f(1.))*(1.-smoothstep(vec2f(.18),vec2f(1.23),abs(h)));
     ao+=max(0.,v.x+v.y-.059);
     d=rotate*d;
   }
   occlusion=min(.71,ao*.172)*(1.-smoothstep(34.,52.,z));
 }
 let grid=1./u.size.zw;
 let dx=vec2f(1.,0.)*grid;let dy=vec2f(0.,1.)*grid;
 var halo=textureSampleLevel(extraMap,linearSampler,st,0.).rgb*.052;
 for(var j=0;j<3;j++){
   let r=exp2(f32(j)*1.61+.5);
   let b=textureSampleLevel(extraMap,linearSampler,st+dx*r,0.).rgb+textureSampleLevel(extraMap,linearSampler,st-dx*r,0.).rgb+
         textureSampleLevel(extraMap,linearSampler,st+dy*r,0.).rgb+textureSampleLevel(extraMap,linearSampler,st-dy*r,0.).rgb;
   halo+=b*.016;
 }
 return Output(vec4f(col,log2(1.+z)*.1),vec4f(halo,occlusion));
}`;

const optics=()=>`
${wetFilm(true)}
@group(0) @binding(6) var softImage:texture_2d<f32>;
@group(0) @binding(7) var rayField:texture_2d<f32>;
fn fieldSample(st:vec2f)->vec4f{
 let dims=textureDimensions(rayField);
 return textureLoad(rayField,min(vec2i(st*vec2f(dims)),vec2i(dims)-1),0);
}
${lightingResolve(true)}
${sensorGPU}
${photographicGPU}
fn atmosphereTap(uv:vec2f,z:f32,weight:f32)->vec4f{
 let a=textureSampleLevel(extraMap,linearSampler,uv,0.);
 let dz=a.a-z;
 let k=weight/(.0013+dz*dz*48.);
 return vec4f(a.rgb*k,k);
}
fn fcurve(x:vec3f)->vec3f{return (x*(2.51*x+.046))/(x*(2.43*x+.59)+.158);}
fn grade(c:vec3f)->vec3f{
 let src=max(vec3f(0.),c);
 let night=u.weather.w;
 let v=src*vec3f(.751+.032*night,.748,.763-.016*night)*(1.+.43*night+.12*u.weather.z);
 let l=max(.0001,dot(v,rec));
 var col=mix(fcurve(v),fcurve(vec3f(l))*v/l,.399/(1.+l*.81));
 let hot=u.upView.w*smoothstep(.39,2.5,l);
 col=mix(col,fcurve(vec3f(l*.86))*(.72+.28*v/l),.36*hot);
 col*=1.-.059*hot/(1.+.41*l);
 col/=1.+.91*max(0.,max(max(col.r,col.g),col.b)-1.);
 col+=vec3f(.0024,.0059,.0106)/(1.+dot(src,rec)*19.);
 col=chroma(col);
 col=pow(max(col,vec3f(0.)),vec3f(1.059,1.047,1.049));
 return select(col*12.92,1.055*pow(col,vec3f(.41666667))-.055,col>vec3f(.0031308));
}
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f{
 let st=p.xy/u.size.xy;let depth=zRead(st);let z=meters(depth);
 let focal=select(u.lens.x,min(200.,meters(zRead(u.lens.zw))),u.lens.z>=0.);
 let aperture=u.lens.y;
 let coc=min(1.68,max(0.,abs(1.-focal/z)-mix(.209,.297,smoothstep(.86,1.62,aperture))));
 let radius=coc*aperture*.00451*u.size.y;
 var col=textureLoad(sourceMap,vec2i(p.xy),0).rgb;
 let light=textureSampleLevel(bloom,linearSampler,st,0.);
 let halo=light.rgb;
 let blur=textureSampleLevel(softImage,linearSampler,st,0.);
 let diff=abs(log2(1.+z)*.1-blur.a);
 let trust=1.-smoothstep(.003,.028,diff);
 var occlusion=light.a*(.31+.69*trust);
 if(radius>.48){
   let strength=smoothstep(.48,1.88,radius);
   if(trust>.96){
     col=mix(col,blur.rgb,strength);
   }else{
     // At a silhouette choose the sample in the same depth layer.
     let coord=st*ceil(u.size.xy*.5)-.5;
     let lim=vec2i(ceil(u.size.xy*.5))-1;
     var closest=diff;var choice=blur.rgb;
     for(var k=0;k<4;k++){
       let tc=clamp(vec2i(floor(coord))+vec2i(k&1,k>>1u),vec2i(0),lim);
       let v=textureLoad(softImage,tc,0);
       let error=abs(log2(1.+z)*.1-v.a);
       if(error<closest){closest=error;choice=v.rgb;}
     }
     col=mix(col,mix(choice,blur.rgb,trust),strength*(1.-smoothstep(.014,.067,closest)));
   }
 }
 col=surfaceTexture(col,st,z,radius);
 col=surfaceFilm(col,direction(st)*z,u.eye.xyz,u.misc.x,u.weather.z);
 if(u.tune.x>.5&&z<231.){
   let bounce=gatherLight(st,u.size.xy,z);
   col=max(vec3f(0.),col+bounce.rgb*(1.-smoothstep(.001,.009,radius/u.size.y)));
   occlusion=bounce.a;
 }
 col*=1.-vec3f(.92,.86,.79)*min(.86,u.tune.y*occlusion)*(.81+.25/(1.+dot(col,rec)));
 let zlog=log2(1.+z)*.1;
 if(u.sun.w<.5){
 let base=st*u.size.zw-.5;let f=fract(base);
 let s=(floor(base)+.5)/u.size.zw;let grid=1./u.size.zw;
 let a=atmosphereTap(s,zlog,(1.-f.x)*(1.-f.y))+atmosphereTap(s+vec2f(grid.x,0.),zlog,f.x*(1.-f.y))
       +atmosphereTap(s+vec2f(0.,grid.y),zlog,(1.-f.x)*f.y)+atmosphereTap(s+grid,zlog,f.x*f.y);
 let air=a.rgb/max(.00001,a.a);
 let sky=smoothstep(382.,720.,z);
 let day=u.misc.w;let gain=1.-.76*sky;
 let shade=day*air.b*(1.-sky)*(.092+.408*smoothstep(6.,37.,z))*(1.-smoothstep(123.,265.,z));
 col*=1.-vec3f(1.13,.97,.71)*shade;
 col=mix(col,u.air.rgb,min(air.r,z*.032)*gain);
 let mu=clamp(dot(normalize(direction(st)),u.sun.xyz),0.,1.);
 let mie=.49+1.26*pow(mu,6.)+3.48*pow(mu,31.)+3.7*pow(mu,196.);
 col+=u.glint.rgb*min(air.g,.0026*z)*gain*mie*smoothstep(.85,3.8,z);
 col=daylight(col,st,z);
 }
 if(u.sun.w>1.5){
   let trace=direction(st);let origin=u.eye.xyz;let waterDepth=u.sun.w-2.;
   let waterColor=u.air.rgb;let clock=u.misc.x;
   ${waterLight(true)}
 }
 col+=u.film.x*halo*vec3f(1.,.94,.87)*(.32+.68*smoothstep(.04,.87,dot(col,rec)));
 let edge=(st-.5)*1.42;
 col+=sunFlare(st);
 let graded=grade(exposeFilm(col*u.misc.z*(1.029-.223*u.film.z*dot(edge,edge))));
 return vec4f(graded+(gradNoise(p.xy+floor(u.misc.x*24.)*74.228)-.5)*.0078*u.film.y,zlog*10.*depthScale());
}`;

const temporal=()=>`
${fxaa(true)}
@fragment fn fs(@builtin(position) pix:vec4f)->Output{
 let uv=pix.xy/u.size.xy;
 let texel=1./u.size.xy;
 let c=textureLoad(sourceMap,vec2i(pix.xy),0);
 var rgb=c.rgb;let weight=u.sampling.y;
 let dx=vec2f(texel.x,0.);let dy=vec2f(0.,texel.y);
 let l=fetch(uv-dx);let r=fetch(uv+dx);let b=fetch(uv-dy);let t=fetch(uv+dy);
 if(weight>0.||u.sampling.z>.001){
   if(u.sampling.w>.5){
     rgb=mix(rgb,textureLoad(extraMap,vec2i(pix.xy),0).rgb,weight);
   }else{
     let ndc=vec4f(uv*vec2f(2.,-2.)+vec2f(-1.,1.),zRead(uv),1.);
     let q=u.toBike*ndc;let a=abs(q.xyz/q.w-vec3f(.31,1.365,0.));
     var rider=a.y<1.35 && a.x<1.64 && (a.z<.48 || (a.z<2.94 && a.y<.99 && a.x<1.34));
     if(u.vehicle.w>1.5){
       let b=abs(q.xyz/q.w-vec3f(.06,u.vehicle.y*.5,0.));
       let d=vec3f(b.x/u.vehicle.x,max(0.,b.y-u.vehicle.y*.5+.29)/.29,b.z/u.vehicle.z);
       rider=dot(d*d,d*d)<1.;
     }else if(u.vehicle.w< -1.5){rider=false;}
     else if(u.vehicle.w>.5){rider=length(q.xyz/q.w/max(u.vehicle.xyz,vec3f(.1)))<1.09;}
     let z=meters(ndc.z);
     let panel=u.vehicle.w< -.5&&z<select(1.78,u.vehicle.x,u.vehicle.w< -1.5);
     var prev=select(u.oldVP*ndc,u.riderVP*ndc,rider);
     if(panel){prev=ndc;}
     let oldUV=prev.xy/max(.00001,prev.w)*vec2f(.5,-.5)+.5;
     let vel=oldUV-uv-u.shutter.xy*texel;let speed=length(vel*u.size.xy);
     if(weight>0.&&prev.w>.0001 && all(abs(oldUV-.5)<vec2f(.5))){
       let old=textureSampleLevel(extraMap,linearSampler,oldUV,0.);
       var lower=min(rgb,min(min(l,r),min(t,b)));var upper=max(rgb,max(max(l,r),max(t,b)));
       var m=(l+r+t+b+rgb)*.2;
       var second=(l*l+r*r+t*t+b*b+rgb*rgb)*.2;
       if(u.tune.w>.5){
         let a0=fetch(uv+dx+dy);let a1=fetch(uv-dx-dy);
         let a2=fetch(uv+dx-dy);let a3=fetch(uv-dx+dy);
         m=(m*5.+a0+a1+a2+a3)/9.;
         second=(second*5.+a0*a0+a1*a1+a2*a2+a3*a3)/9.;
         lower=min(lower,min(min(a0,a1),min(a2,a3)));
         upper=max(upper,max(max(a0,a1),max(a2,a3)));
       }
       let dev=1.25*sqrt(max(vec3f(0.),second-m*m))+.008;
       let hist=clamp(old.rgb,max(m-dev,lower-.009),min(m+dev,upper+.009));
       let trust=(1.-smoothstep(.0035,.028,abs(log2(1.+meters(clamp(prev.z/prev.w,0.,1.)))*depthScale()-old.a)))*(1.-smoothstep(.09,.32,abs(dot(hist-rgb,rec))));
       let limb=select(0.,max(0.,abs(u.vehicle.w)-2.),rider||panel);
       rgb=mix(rgb,hist,weight*trust*(1.-.72*limb));
     }
     if(!rider&&!panel&&prev.w>.0001&&u.sampling.z>.001&&speed>1.8&&z<.96*u.air.w){
       let arc=clamp(max(u.size.x,u.size.y)/271.,5.5,14.);
       let dir=vel*min(.5*u.sampling.z,arc*u.shutter.z/max(1.,speed));
       var sum=rgb*2.;var total=2.;
       let taps=select(6,12,u.shutter.z>1.05||length(dir*u.size.xy)>5.5);
       for(var i=0;i<taps;i++){
         let phase=2.*f32(i)/f32(taps-1)-1.;
         let h=textureSampleLevel(sourceMap,linearSampler,uv+dir*phase,0.);
         let k=(1.-.37*phase*phase)*(1.-smoothstep(.003,.012,abs(h.a-c.a)));
         sum+=h.rgb*k;total+=k;
       }
       rgb=mix(rgb,sum/total,min(.86,.66*u.shutter.z)*smoothstep(1.8,6.,speed));
     }
   }
 }
 // In small windows a single physical pixel spans multiple rendered
 // samples. Avoid flicker on spokes before the compositor scales to fit.
 let detail=c.rgb-(l+r+t+b)*.25;
 let sharp=clamp(detail,vec3f(-.08),vec3f(.08));
 var correction=mix(sharp*(.24*u.film.w),-detail*.55,u.eye.w*u.shutter.w);
 if(u.tune.z>.001){
   // Apply edge reconstruction to the display only; feeding it back blurs
   // stationary thin detail with each consecutive history sample.
   correction+=(fxEdge(uv,texel,c.rgb)-c.rgb)*u.tune.z*(1.-.64*u.eye.w);
 }
 var display=rgb+correction;
 if(u.probe.w<1.){
   display=mix(textureSampleLevel(bloom,linearSampler,uv,0.).rgb,display,u.probe.w);
 }
 ${stockGPU}
 return Output(vec4f(rgb,c.a),vec4f(display,1.));
}`;

// Native depth bindings differ for a multisampled scene. The shader code
// itself is independent of the output format, resolution and quality sliders.
const variants=new Map();
for(const samples of [0,4]){
 const depth=samples?'texture_depth_multisampled_2d':'texture_depth_2d';
 const entries={};
 for(const [id,body] of Object.entries({scatter,softLight,optics,temporal,trace})){
   entries[id]=postSource('gpu.'+(samples||1)+'x.'+id,()=>common.replace('Z_FORMAT',depth)+body());
 }
 variants.set(samples,entries);
}

export function gpuCinema(r,scene,camera,terrain,field,hero){
 const backend=r.backend,device=backend.device;
 const format=backend.utils.getPreferredCanvasFormat();
 const s=device.createSampler({magFilter:'linear',minFilter:'linear'});
 const buffer=device.createBuffer({label:'Frame matrices and light',size:180*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
 const data=new Float32Array(180);
 const roadSampler=device.createSampler({magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'});
 const chart=device.createTexture({size:[1536,768],format:'rgba8unorm',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
 device.queue.writeTexture({texture:chart},terrain.depth.image.data,{bytesPerRow:1536*4},[1536,768]);
 const mask=chart.createView();
 const hdr='rgba16float',color='rgba8unorm';
 let target,air,light,blurred,spill,now,past,flop=0,W,H,S,vw,vh,passes,rayBuffer,rayView;
 const programs=new Map(),tools=[];
 const alloc=(name,w,h,format)=>{
   const result=device.createTexture({label:name,size:[w,h],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
   tools.push(result);return result.createView();
 };
 function pipeline(name,recipe,formats){
    const module=device.createShaderModule({label:name,code:recipe.read()});
    return device.createRenderPipeline({label:name,layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:formats.map(format=>({format}))}});
 }
 function size(w,h,samples){
   // WebGPU exposes 1x or 4x samples. Auto mode preserves the 4K memory
   // budget; explicit 4x is also available at the full drawing-buffer size.
   const aa=samples>=4||samples>0&&w*h<5000000?4:0;
   if(w===W&&h===H&&aa===S)return;
   W=w;H=h;S=aa;history.reset();cut.reset();
   rayBuffer?.destroy();rayBuffer=rayView=undefined;
   target?.dispose();for(const texture of tools)texture.destroy();tools.length=0;
   const k=Math.min(.39,990/Math.max(w,h));vw=Math.max(1,Math.round(w*k));vh=Math.max(1,Math.round(h*k));
   target=new T.RenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),samples:S});
   target.texture.name='Native scene HDR';target.depthTexture.name='Native scene Z';
   air=alloc('Volumetric scatter',vw,vh,hdr);light=alloc('Bloom',vw,vh,hdr);
   const bw=Math.ceil(w/2),bh=Math.ceil(h/2);
   blurred=alloc('Lens defocus',bw,bh,hdr);spill=alloc('Local light',bw,bh,hdr);
   now=alloc('Full resolution optical pass',W,H,color);
   past=[alloc('History A',W,H,color),alloc('History B',W,H,color)];
   const sources=variants.get(S);
   if(!programs.has(S))programs.set(S,[
     pipeline('Sun visibility and low fog',sources.scatter,[hdr,hdr]),
     pipeline('Defocus and bounce',sources.softLight,[hdr,hdr]),
     pipeline('Optics and tone mapping',sources.optics,[color]),
     pipeline('Motion resolve and display',sources.temporal,[color,format]),
     pipeline('Screen-space rays and horizon visibility',sources.trace,[hdr])
   ]);
   passes=programs.get(S);
 }
 const matrix=()=>new T.Matrix4();
 const pv=matrix(),inv=matrix(),old=matrix(),oldBike=matrix(),rays=matrix(),local=matrix(),tmp=matrix();
 const cut=dissolve(),history=frameHistory(camera),vehicle=new T.Vector4(),up=new T.Vector3();
 function pass(encoder,program,textures,outputs){
   const bind=device.createBindGroup({layout:program.getBindGroupLayout(0),entries:[{buffer},s,...textures].map((resource,binding)=>({binding,resource}))});
   const p=encoder.beginRenderPass({colorAttachments:outputs.map(view=>({view,loadOp:'clear',storeOp:'store'}))});
   p.setPipeline(program);p.setBindGroup(0,bind);p.draw(3);p.end();
 }
 function draw(t,focal,aperture,ev,w,sun,pick,play,still){
   const settings=opticsOf(w);
   const count=still&&settings.taa?4:1;
   if(settings.rt&&!rayBuffer){
     rayBuffer=device.createTexture({label:'View-dependent reflection and occlusion',
       size:[Math.ceil(W/2),Math.ceil(H/2)],format:hdr,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
     rayView=rayBuffer.createView();
   }else if(!settings.rt&&rayBuffer){
     rayBuffer.destroy();rayBuffer=rayView=undefined;
   }
   const {cover=0,rain=0,fog=0,night=0,dusk=0,bow=0}=w;
   const day=(1.-cover*.97)*(1.-night*.91)*(1.-fog*.83);
   const strength=day*(.848+.68*bow-.355*dusk);
   data.set([W,H,vw,vh,fog,cover,rain,night,t,dusk,ev*settings.exposure,day,focal,aperture*settings.dof,pick?.[0]??-1,1-(pick?.[1]??0)]);
   camera.position.toArray(data,16);sun.toArray(data,20);data[23]=w.submerged?2+w.submerged:w.vacuum?1:0;
   const ratio=Math.max(W,H)/(Math.max(innerWidth,innerHeight)*(devicePixelRatio||1));
   data[19]=still?0:T.MathUtils.smoothstep(ratio,1.24,2.7);
   const col=scene.fog.color;
   data.set([col.r*.83,col.g*.83,col.b*.83,camera.far,(1.42+dusk*.38)*strength,(1.074-dusk*.44)*strength,(.695-dusk*.515)*strength,camera.near],24);
   terrain.project.toArray(data,52);
   const proj=camera.projectionMatrix,p=proj.elements;
   rays.copy(camera.matrixWorld).scale(new T.Vector3(1/p[0],1/p[5],1)).toArray(data,36);
   setSensor(data,144,w.graphics);
   if(w.puddle)w.puddle.matrix.toArray(data,156);
   data.set([w.puddleLevel||0,w.puddle?w.puddleGain:0,w.floorLevel||0,w.volumeGain??1],172);
   data.set([w.graphics?.sunContacts??0,w.graphics?.scatter??0,w.graphics?.stock??0,Math.max(rain,night)],140)
   data.set([settings.bloom,settings.grain,settings.vignette,settings.sharp,
     settings.rt,settings.ao,settings.fxaa,settings.plus?1:0,
     1/p[0],-1/p[5],w.wet??w.rain??0,0],116);
   up.set(0,1,0).transformDirection(camera.matrixWorldInverse).toArray(data,128);
   motionBounds(vehicle,w).toArray(data,132);
   up.copy(sun).transformDirection(camera.matrixWorldInverse).toArray(data,176);
   data[179]=w.coastalSky?1:0;
   data[131]=w.graphics?.shoulder??.85;
   const blend=cut.update(w,history,past,flop,()=>alloc('Previous view',W,H,color));
   data[127]=blend.mix;
   const screen=backend.context.getCurrentTexture().createView();
   for(let k=0;k<count;k++){
     const frame=history.start(t,play,still,k,settings);
     if(frame.x||frame.y){
       p[8]=2*frame.x/W;p[9]=2*frame.y/H;
       camera.projectionMatrixInverse.copy(proj).invert();
     }
     r.setRenderTarget(target);r.render(scene,camera);r.setRenderTarget(null);
     inv.copy(pv.multiplyMatrices(proj,camera.matrixWorldInverse)).invert();
     tmp.multiplyMatrices(old,inv).toArray(data,68);
     local.copy(hero.matrixWorld).invert().multiply(inv).toArray(data,84);
     tmp.multiplyMatrices(old,oldBike).multiply(local).toArray(data,100);
     old.copy(pv);oldBike.copy(hero.matrixWorld);
     data.set([frame.noise,frame.weight,frame.shutter,frame.photo?1:0],32);
     data.set([frame.shiftX,-frame.shiftY,settings.motion,settings.aa==='off'?0:1],136);
     device.queue.writeBuffer(buffer,0,data);
     const enc=device.createCommandEncoder({label:'WebGPU real-time optics'});
     const sceneTexture=backend.get(target.texture).texture,depth=backend.get(target.depthTexture).texture;
     const depthView=depth.createView(),sceneView=sceneTexture.createView();
     pass(enc,passes[0],[sceneView,depthView,mask],[air,light]);
     pass(enc,passes[1],[sceneView,depthView,light],[blurred,spill]);
     if(rayView)pass(enc,passes[4],[sceneView,depthView],[rayView]);
     pass(enc,passes[2],[sceneView,depthView,air,spill,blurred,rayView??blurred,w.puddle?backend.get(w.puddle.map).texture.createView():sceneView,roadSampler],[now]);
     pass(enc,passes[3],[now,depthView,past[flop],blend.image??now],[past[1-flop],screen]);
     flop=1-flop;device.queue.submit([enc.finish()]);
     const sources=variants.get(S);
     sources.scatter.drawn();sources.softLight.drawn();sources.optics.drawn();sources.temporal.drawn();
     if(rayView)sources.trace.drawn();
     camera.updateProjectionMatrix();
   }
 }
 return {size,draw,get target(){return target}};
}
