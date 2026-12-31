import * as T from 'three';
import {shaft} from './shaft.js'
import {V} from './model.js';

// Bake visibility of the stone bridge, village and mountains from the clear
// sky key. This much larger frustum complements the rider's live shadow map.
export function horizonMap(r,scene,sun,omit){
 const eye=new T.OrthographicCamera(-228,228,114,-114,.5,730);
 const center=V(135,12,52);
 eye.position.copy(center).addScaledVector(sun,375);
 eye.lookAt(center);eye.updateMatrixWorld();
 const project=new T.Matrix4().makeScale(.5,.5,.5).setPosition(.5,.5,.5)
   .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
 const target=new T.WebGLRenderTarget(3072,1536,{depthTexture:new T.DepthTexture(3072,1536,T.UnsignedIntType)});
 const prev=r.getRenderTarget(),old=scene.overrideMaterial;
 const block=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
 const hidden=[omit];
 scene.traverse(o=>{if(o.visible&&(o.isSprite||o.isPoints||o.material?.transparent||o.material?.alphaTest>0))hidden.push(o)});
 for(const obj of hidden)obj.visible=false;
 scene.overrideMaterial=block;r.setRenderTarget(target);r.render(scene,eye);
 scene.overrideMaterial=old;r.setRenderTarget(prev);
 for(const obj of hidden)obj.visible=true;
 block.dispose();
 return {project,depth:target.depthTexture};
}

// Front-to-back integration, in metres. Store transmittance, single-scattered
// sunlight and distance separately for joint bilateral upsampling at edges.
export const atmosphere=`
 varying vec2 st;
 uniform sampler2D depth,occMap,windField;
 uniform vec4 budget,surface,probe,scattering;
 uniform mat4 lightView;
 uniform mat3 viewRays;
 uniform vec3 lensOrigin,solar;
 uniform float near,far,t;
 uniform vec4 climate;
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float windNoise(vec2 p){return textureLod(windField,(p+.5)/256.,0.).r;}
 float unpackZ(float v){return near*far/(far-(far-near)*v);}
 ${shaft(false)}
 void main(){
    float fog=climate.x,cover=climate.y,rain=climate.z,night=climate.w;
    vec3 ray=viewRays*vec3(st*2.-1.,1.);
    float depthZ=unpackZ(texture2D(depth,st).r);
    float distanceRay=min(depthZ*length(ray),236.);
    vec3 d=normalize(ray);
    // A broken cloud deck moves over the coast. Its shadows travel on
    // the same slanted lines in the mist and across the water and cliffs.
    vec3 foot=lensOrigin+d*distanceRay;
    vec3 lightOrigin=(lightView*vec4(lensOrigin,1.)).xyz;
    vec3 lightStep=mat3(lightView)*d;
    vec2 motion=t*vec2(.024,.009)*(1.+.81*rain);
    vec2 cloudOrigin=(lensOrigin.xz-solar.xz*lensOrigin.y/max(.2,solar.y))*.034+motion+vec2(8.31,1.74);
    vec2 cloudStep=(d.xz-solar.xz*d.y/max(solar.y,.2))*.034;
    vec2 c=cloudOrigin+cloudStep*distanceRay;
    float cloud=.64*windNoise(c)+.36*windNoise(c*2.65+motion);
    float shadow=smoothstep(.413,.72,cloud)*(.89+.11*windNoise(c*5.63));
    vec3 sight=normalize(vec3((st*2.-1.)*probe.xy,-1.));
    float dither=rand(gl_FragCoord.xy);
    float trans=1.,scatter=0.,minDepth=0.;
    int taps=surface.w>0.?int(budget.z):0;
    for(int j=0;j<taps;j++){
       float u=(float(j)+1.)/float(taps);
       float end=distanceRay*u*(.26+.74*u);
       float stepLen=end-minDepth;
       float s=minDepth+stepLen*dither;
       vec3 p=lensOrigin+s*d;
       vec3 lc=lightOrigin+lightStep*s;
       float lit=1.;
       if(scattering.w>.5&&min(lc.x,lc.y)>.0&&max(lc.x,lc.y)<1.)
         lit=smoothstep(-.00034,.00104,textureLod(occMap,lc.xy,0.).r-lc.z+.00037);
       if(s<110.&&night<.96)lit*=sunVisibility(sight*s,scattering.xyz,probe.xy,dither,budget.z);
       vec2 coord=cloudOrigin+cloudStep*s;
       float veil=windNoise(coord)*.66+windNoise(coord*2.65+motion)*.34;
       float beam=1.-.85*smoothstep(.35,.73,veil);
       // Pockets of spindrift accumulate below the deck and in the
       // lee of headlands. A falloff with height keeps the ridges crisp.
       float band=windNoise(p.xz*.057+t*vec2(.034,.021)+.019*p.y);
       float h=p.y-surface.z;
       float low=exp(-max(0.,h+(scattering.w>.5?10.:5.))*(.172-.086*fog));
       float spray=low*(.41+1.52*band*band);
       float density=(.00039+.00169*spray+.00045*rain+.0025*fog+.009*fog*spray)
                       *exp(-.022*max(0.,h-2.))*(1.-.31*night)*surface.w;
       float alpha=1.-exp(-density*stepLen);
       scatter+=trans*alpha*lit*beam;
       trans*=1.-alpha;
       minDepth=end;
    }
    gl_FragColor=vec4(1.-trans,scatter,shadow*min(1.,surface.w),log2(1.+depthZ)*.1);
 }`;

export const compositeAir=`
 uniform sampler2D aerosol;
 uniform mat3 viewRays;
 uniform vec3 solar,airColor,airSun;
 uniform vec4 climate;
 uniform vec2 invGrid;
 uniform float dayPower;
 vec4 fogTap(vec2 coord,float eyeDepth,float weight){
    vec4 m=texture2D(aerosol,coord);
    float delta=abs(eyeDepth-m.a);
    float w=weight/(.0013+delta*delta*48.);
    return vec4(m.rgb*w,w);
 }
 vec3 atmosphere(vec3 col,float eyeZ){
    vec3 D=normalize(viewRays*vec3(st*2.-1.,1.));
    float cosA=clamp(dot(D,solar),0.,1.);
    float z=log2(1.+eyeZ)*.1;
    vec2 p=st/invGrid-.5,f=fract(p),q=(floor(p)+.5)*invGrid;
    vec4 a=fogTap(q,z,(1.-f.x)*(1.-f.y))
          +fogTap(q+vec2(invGrid.x,0.),z,f.x*(1.-f.y))
          +fogTap(q+vec2(0.,invGrid.y),z,(1.-f.x)*f.y)
          +fogTap(q+invGrid,z,f.x*f.y);
    vec3 b=a.rgb/max(.0001,a.a);
    float sky=smoothstep(382.,720.,eyeZ);
    float gain=1.-.76*sky;
    float light=min(b.y,.0026*eyeZ)*gain;
    // Spectrally cooler areas under clouds. Keep the near fill and lights.
    float shade=dayPower*b.z*(1.-sky)*(.092+.408*smoothstep(6.,37.,eyeZ))*(1.-smoothstep(123.,265.,eyeZ));
    col*=1.-vec3(1.13,.97,.71)*shade;
    float haze=min(b.x,eyeZ*.032)*gain;
    col=mix(col,airColor,haze);
    float phase=.49+1.26*pow(cosA,6.)+3.48*pow(cosA,31.)+3.7*pow(cosA,196.);
    return col+airSun*light*phase*smoothstep(.85,3.8,eyeZ);
 }`;
