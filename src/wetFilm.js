import {shader} from './opticShaders.js'

// The virtual camera clips below the local pavement. Reconstruct only the
// horizontal receiver in the original camera, never the sky, wheels or façades.
// Window-space derivatives are evaluated before the divergent early-outs.
export function wetFilm(gpu){
 const projection=gpu?'u.mirrorVP':'mirrorVP',plane=gpu?'u.surface':'surface'
 const sample=gpu?'textureSampleLevel(wetMirror,roadSampler,vec2(uv.x,1.-uv.y),lod)':'textureLod(wetMirror,uv,lod)'
 const header=gpu?`
@group(0) @binding(8) var wetMirror:texture_2d<f32>;
@group(0) @binding(9) var roadSampler:sampler;`:`
uniform sampler2D wetMirror;
uniform mat4 mirrorVP;
uniform vec4 surface;`
 return header+shader(`
float roadHash(vec2 p){
 vec3 r=fract(vec3(p.x,p.y,p.x)*vec3(.1031,.0973,.1099));
 r+=vec3(dot(r,r.yzx+33.33));
 return fract((r.x+r.y)*r.z);
}
float wetNoise(vec2 p){
 vec2 i=floor(p);
 vec2 f=fract(p);
 vec2 v=f*f*(3.-2.*f);
 return mix(mix(roadHash(i),roadHash(i+vec2(1.,0.)),v.x),
   mix(roadHash(i+vec2(0.,1.)),roadHash(i+vec2(1.)),v.x),v.y);
}
vec3 surfaceFilm(vec3 rgb,vec3 rel,vec3 cameraEye,float clock,float rain){
 vec3 n=cross(${gpu?'dpdx(rel),dpdy(rel)':'dFdx(rel),dFdy(rel)'});
 float height=cameraEye.y+rel.y-${plane}.x;
 float rangeZ=length(rel);
 float wet=${plane}.y;
 if(wet<.001||abs(height)>.17||rangeZ>92.||rel.y>=-.015){return rgb;}
 float up=abs(n.y)*inversesqrt(max(1.e-19,dot(n,n)));
 float levelMask=smoothstep(.908,.995,up)*(1.-smoothstep(.047,.17,abs(height)));
 float fade=levelMask*(1.-smoothstep(49.,92.,rangeZ));
 if(fade<.001){return rgb;}
 vec3 point=cameraEye+rel;
 vec2 place=point.xz;
 float wide=wetNoise(place*.73);
 float mid=wetNoise(place*2.8);
 float micro=wetNoise(place*18.6);
 float pool=smoothstep(.43,.64,.57*wide+.28*mid+.15*micro+.16*(wet-.81));
 float ripple=sin(length(fract(place*2.3)-.5)*33.-clock*18.)*rain;
 float grazing=pow(1.-clamp(-rel.y/rangeZ,0.,1.),5.);
 float depth=mix(.074+.29*grazing,.29+.535*grazing,pool);
 float blur=1.-pool;
 vec2 distortion=vec2(mid-.5,micro-.5+ripple*.165)*(.014+.029*blur)*min(3.4,rangeZ*.39);
 vec4 clip=${projection}*vec4(point.x+distortion.x,${plane}.x+.098,point.z+distortion.y,1.);
 vec2 uv=clip.xy/max(.001,clip.w);
 vec2 edge=min(uv,1.-uv);
 float lod=.42+blur*2.16+rain*.23+smoothstep(16.,70.,rangeZ);
 vec3 lit=${sample}.rgb;
 float alpha=clamp(wet*depth*fade*smoothstep(.01,.075,min(edge.x,edge.y)),0.,.865);
 return mix(rgb*(1.-.17*min(wet,1.)*levelMask),lit*vec3(.92,.97,1.),alpha);
}`,gpu).replaceAll('inversesqrt',gpu?'inverseSqrt':'inversesqrt')
}

// Luminance soft knee preserves saturated neon. Isolated HDR emitters get
// a bounded shoulder before the broad filter, limiting single-pixel flashes.
export function bloomKnee(gpu){
 return shader(`
vec3 emitLight(vec3 radiance,float cutoff){
 vec3 c=max(radiance,vec3(0.));
 float peak=max(c.r,max(c.g,c.b));
 float threshold=max(.1,cutoff);
 float knee=.41*threshold;
 float shoulder=clamp(peak-threshold+knee,0.,2.*knee);
 float power=max(peak-threshold,shoulder*shoulder/(4.*knee));
 return c*(power/max(.0001,peak))/(1.+power*.066);
}`,gpu)
}
