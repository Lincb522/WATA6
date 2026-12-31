import * as T from 'three'

// Shared world-space sun. Light is measured *after* the stage applies its
// weather/time attenuation. These values are updated in place, so the GPU
// backends keep a single stable uniform binding even during preheating.
export const surfaceSun=new T.Vector3(-.091,.246,.946).normalize()
export const surfaceFlux=new T.Vector3(.93,.8,.62)
export const surfaceAir=new T.Vector2(0,0)
let nativeLeaf
export function surfaceBackend(leafFactory){nativeLeaf=leafFactory}
export function updateSurfaceLight(direction,sun,weather){
 surfaceSun.copy(direction)
 const gain=Math.min(1.6,sun.intensity/7.63)
 surfaceFlux.set(sun.color.r,sun.color.g,sun.color.b).multiplyScalar(gain)
 surfaceAir.set(weather.wet||0,weather.wind||0)
}

// Thin, back-lit vegetation. Green chroma and the albedo of the atlas
// isolate laminae from brown bark, dark woody veins and bare stones. The
// shading normal is flipped toward the camera on double-sided plant cards.
export function leafKernel(gpu){
 const source=`
  vec3 n=normal*(step(0.,dot(normal,eye))*2.-1.);
  float grass=smoothstep(.001,.077,min(albedo.g-.78*albedo.r,albedo.g-.88*albedo.b));
  float through=clamp(.09-.91*dot(n,L),0.,1.);
  float phase=pow(max(0.,-dot(eye,L)),4.);
  float rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
  float forward=through*(.43+.85*phase)+phase*.21;
  vec3 transmission=vec3(.96,1.12,.48)*albedo*forward*(1.-.31*air.x);
  vec3 wax=vec3(.19,.26,.145)*rim*(.13+.34*through+.25*phase)*(.45+.72*air.x);
  return (transmission+wax)*flux*grass;
 `
 if(!gpu)return 'vec3 lamina(vec3 albedo,vec3 normal,vec3 eye,vec3 L,vec3 flux,vec2 air){'+source+'}'
 return 'fn lamina(albedo:vec3f,normal:vec3f,eye:vec3f,L:vec3f,flux:vec3f,air:vec2f)->vec3f{'+
  source.replace(/\b(?:vec3|float) (\w+)=/g,'let $1=').replaceAll('vec3(','vec3f(')+'}'
}
export function foliageMaterial(options,matte=false){
 return (nativeLeaf||glFoliageMaterial)(options,matte)
}
// The police cutscene uses a separate WebGL canvas, including on a WebGPU
// main stage. Never pass node materials from one renderer to the other.
export function glFoliageMaterial(options,matte=false){
 const m=matte?new T.MeshLambertMaterial(options):new T.MeshStandardMaterial(options)
 m.customProgramCacheKey=()=>'wata-lamina-1'
 m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{leafSun:{value:surfaceSun},leafFlux:{value:surfaceFlux},leafAir:{value:surfaceAir}})
   shader.fragmentShader='uniform vec3 leafSun,leafFlux;uniform vec2 leafAir;\n'+leafKernel(false)+'\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=lamina(diffuseColor.rgb,normal,normalize(vViewPosition),mat3(viewMatrix)*leafSun,leafFlux,leafAir);
      #include <opaque_fragment>`)
 }
 return m
}
