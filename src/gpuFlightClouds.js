// Keep the WebGPU material in the optional GPU chunk. The integration kernel
// lives beside its WebGL variant and receives the very same density texture.
import {MeshBasicNodeMaterial} from 'three/webgpu'
import {wgslFn,positionLocal,uniform,varying,vec4,texture3D,texture,sampler} from 'three/tsl'

export function gpuClouds(u,source){
 const m=new MeshBasicNodeMaterial({depthTest:false,depthWrite:false,fog:false})
 const march=wgslFn(source)
 const xy=varying(positionLocal.xy)
 const vol=texture3D(u.field)
 m.vertexNode=vec4(positionLocal.xy,0,1)
 // WebGPU render-target UVs point down in the final material.
 m.fragmentNode=march(uniform(u.rays).mul(vec4(xy.x,xy.y.negate(),1,1)).xyz,xy,uniform(u.eye),uniform(u.sun),
   uniform(u.budget),vol,sampler(vol))
 return m
}

gpuClouds.resolve=(source,pixel)=>{
 const filter=wgslFn(`
 fn resolveClouds(p:vec2f,delta:vec2f,light:texture_2d<f32>,linearClamp:sampler)->vec4f{
   let st=p*vec2f(.5,-.5)+vec2f(.5);
   let d=vec2f(delta.x,-delta.y);
   let v=(textureSampleLevel(light,linearClamp,st-delta,0.)+textureSampleLevel(light,linearClamp,st+delta,0.)+
          textureSampleLevel(light,linearClamp,st-d,0.)+textureSampleLevel(light,linearClamp,st+d,0.))*.25;
   return vec4f(v.rgb/max(.0001,v.a),v.a);
 }`)
 const m=new MeshBasicNodeMaterial({depthTest:false,depthWrite:false,fog:false})
 const map=texture(source)
 m.vertexNode=vec4(positionLocal.xy,0,1)
 m.fragmentNode=filter(varying(positionLocal.xy),uniform(pixel),map,sampler(map))
 return m
}
