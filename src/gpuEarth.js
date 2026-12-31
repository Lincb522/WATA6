import * as T from 'three/webgpu'
import {wgslFn,varying,positionLocal,modelWorldMatrix,cameraPosition,positionWorld,uv,vec4,uniform,texture,sampler} from 'three/tsl'
import {earthRadiance,limbRadiance} from './earth.js'

// The equations use only immutable temporaries and the arithmetic shared by
// GLSL ES and WGSL. Texture sampling uses native derivatives on both paths.
function wgsl(source){
  return source
    .replace(/\b(?:float|vec[234]) (\w+)=/g,'let $1=')
    .replace(/\bvec([234])\(/g,'vec$1f(')
    .replace(/\breadEarth\((\w+),/g,'textureSample($1,linearSampler,')
}
const terrain=wgslFn(`
 fn blueMarble(radial:vec3f,sight:vec3f,st:vec2f,phase:f32,land:texture_2d<f32>,
   vapour:texture_2d<f32>,cities:texture_2d<f32>,linearSampler:sampler)->vec4f{
   ${wgsl(earthRadiance)}
 }
`)
const glow=wgslFn(`
 fn blueLimb(radial:vec3f,sight:vec3f)->vec4f{
   ${wgsl(limbRadiance)}
 }
`)

export function gpuEarth(initial,phase){
  const radial=varying(modelWorldMatrix.mul(vec4(positionLocal,0)).xyz)
  const sight=cameraPosition.sub(positionWorld)
  const slots=initial.map(map=>texture(map))
  const timer=uniform(0)
  timer.onFrameUpdate(()=>phase.value)
  const ground=new T.MeshBasicNodeMaterial({fog:false})
  ground.name='Earth • satellite surface'
  ground.fragmentNode=terrain(radial,sight,uv(),timer,...slots,sampler(slots[0]))
  const rim=new T.MeshBasicNodeMaterial({fog:false})
  rim.name='Earth • atmospheric limb'
  rim.fragmentNode=glow(radial,sight)
  return {ground,rim,set:(i,map)=>{slots[i].value=map}}
}

import {photosphere,corona} from './sun.js'

// Reuse the same sunlight model in the native WebGPU renderer without
// pulling its node compiler into WebGL-only installations.
function solarLayer(name,source){
 const code=wgsl(source).replace(/\breadGas\(/g,'textureSampleLevel(gasMap,linearSampler,')
   .replace(/(textureSampleLevel\(gasMap,linearSampler,.*)\);/g,'$1,0.);')
 return wgslFn(`fn ${name}(radial:vec3f,sight:vec3f,localPos:vec3f,phase:f32,glare:f32,gasMap:texture_2d<f32>,linearSampler:sampler)->vec4f{
   ${code}
 }`)
}
const photosphereLayer=solarLayer('photosphereLight',photosphere)
const coronaLayer=solarLayer('coronaLight',corona)
gpuEarth.sun=(map,clock,glare)=>{
 const radial=varying(modelWorldMatrix.mul(vec4(positionLocal,0)).xyz)
 const sight=cameraPosition.sub(positionWorld)
 const source=texture(map),timer=uniform(0),gain=uniform(0)
 gain.onFrameUpdate(()=>glare.value)
 timer.onFrameUpdate(()=>clock.value)
 return [photosphereLayer,coronaLayer].map(layer=>{
   const material=new T.MeshBasicNodeMaterial({fog:false})
   material.fragmentNode=layer(radial,sight,varying(positionLocal),timer,gain,source,sampler(source))
   return material
 })
}

// Flight shell shares exactly the same ray intersection, radiance and
// atmosphere as GL. The geographical and turbulence samplers have different
// wrap modes (a globe has poles, the noise field tiles in both directions).
gpuEarth.flight=(maps,u,source)=>{
 const slots=Object.fromEntries(Object.entries(maps).map(([k,v])=>[k,texture(v)]))
 const layer=wgslFn(`fn missionPlanet(radial:vec3f,observer:vec4f,site:vec4f,sun:vec3f,loaded:vec4f,
   fallback:texture_2d<f32>,land:texture_2d<f32>,vapour:texture_2d<f32>,cities:texture_2d<f32>,
   noiseMap:texture_2d<f32>,linearSampler:sampler,periodic:sampler)->vec4f{
    ${wgsl(source).replace('atan(normal.x,','atan2(normal.x,').replaceAll('noiseMap,linearSampler,','noiseMap,periodic,')}
 } `)
 const material=new T.MeshBasicNodeMaterial({fog:false})
 material.fragmentNode=layer(varying(positionLocal),uniform(u.observer),uniform(u.site),
   uniform(u.sun),uniform(u.loaded),slots.fallback,slots.land,slots.vapour,slots.cities,
   slots.noiseMap,sampler(slots.fallback),sampler(slots.noiseMap))
 return {material,set:(key,map)=>{slots[key].value=map}}
}
