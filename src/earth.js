import * as T from 'three'
import {requestOrbitalMaps,scans} from './media.js'

// These fragments run in linear light after sRGB texture decoding. Keep the
// orbital BRDF, cloud attenuation and limb profile identical on both backends.
// The native WebGPU wrapper is imported only in the WebGPU renderer chunk.
export const earthRadiance=`
 vec3 n=normalize(radial);
 vec3 eye=normalize(sight);
 vec3 sun=normalize(vec3(.92,.135,-.29));
 float cosine=clamp(dot(n,eye),0.,1.);
 float incidence=dot(n,sun);
 float day=smoothstep(-.113,.124,incidence);
 float light=pow(max(0.,incidence),.64);
 float drift=phase*.000128;
 vec2 flow=st+vec2(.16+drift,.00051*sin(phase*.024));
 vec3 base=readEarth(land,st).rgb;
 vec3 lamps=readEarth(cities,st).rgb;
 float clouds=readEarth(vapour,flow).r;
 float occlusion=readEarth(vapour,flow+vec2(.0018,.0011)).r;
 float wisps=readEarth(vapour,vec2(flow.x*5.-drift,.08+.84*abs(fract(flow.y*2.63)*2.-1.))).r;
 float fine=readEarth(vapour,vec2(flow.x*17.+drift,.12+.76*abs(fract(flow.y*9.32)*2.-1.))).r;
 float cloudDensity=clamp(clouds*(.59+.59*wisps+.44*fine),0.,1.);
 float coverage=smoothstep(.109,.913,cloudDensity)*.93;
 float ocean=smoothstep(.003,.046,base.b-max(base.g,base.r)*1.14);
 vec3 sea=vec3(.003,.02,.073)+base*vec3(.14,.73,.65);
 vec3 rock=base*vec3(1.31,1.25,1.23);
 vec3 landLight=mix(rock,sea,ocean);
 float mask=smoothstep(.125,.797,occlusion);
 vec3 dayColor=landLight*(.38+1.16*light)*(1.-.41*mask);
 vec3 bisector=normalize(sun+eye+vec3(.00001));
 float reflection=pow(max(0.,dot(bisector,n)),96.)*ocean;
 vec3 glint=vec3(1.,.88,.64)*reflection*(.48+.78*(1.-cosine));
 float urban=max(0.,lamps.r-.008);
 vec3 dark=vec3(.0013,.0032,.008)+landLight*vec3(.017,.028,.076)+urban*vec3(2.48,1.42,.57);
 vec3 ground=mix(dark,dayColor+glint,day);
 vec3 high=mix(vec3(.011,.019,.034),vec3(.83,.915,1.)*(.39+1.03*light),smoothstep(-.144,.139,incidence));
 vec3 overcast=high*(.73+.4*cloudDensity+.16*(clouds-occlusion));
 vec3 surface=mix(ground,overcast,coverage);
 float grazing=1.-cosine;
 float air=pow(grazing,3.1);
 float dawn=exp(-abs(incidence)*21.);
 vec3 scattering=mix(vec3(.005,.034,.12),vec3(.11,.42,1.01),day);
 vec3 haze=scattering*(.043+air*.61)+dawn*vec3(.31,.093,.026)*(.1+.46*air);
 vec3 rim=vec3(.23,.68,1.38)*pow(grazing,19.)*(.31+.83*day);
 return vec4(surface*(1.-.41*air)+haze+rim,1.);
`

// On the back face of a sphere slightly larger than Earth, the closest
// approach of the eye ray, measured in Earth radii, gives altitude. A
// continuous falloff avoids the visible concentric rings of stacked shells.
export const limbRadiance=`
 vec3 n=normalize(radial);
 vec3 eye=normalize(sight);
 float closest=length(cross(n,eye))*1.017;
 float altitude=max(0.,closest-1.);
 vec3 tangent=normalize(n-eye*dot(n,eye)+vec3(.00001));
 float incidence=dot(tangent,normalize(vec3(.92,.135,-.29)));
 float day=smoothstep(-.16,.142,incidence);
 float blue=exp(-altitude*319.)*(1.-smoothstep(.011,.017,altitude));
 float edge=exp(-altitude*1140.);
 vec3 light=vec3(.062,.306,1.07)*blue+vec3(.25,.48,.49)*edge;
 vec3 sunset=vec3(.75,.205,.03)*blue*exp(-abs(incidence)*16.);
 return vec4(light*(.22+.95*day)+sunset,1.);
`

const vertexShader=`
 varying vec3 radial,sight;
 varying vec2 st;
 void main(){
   radial=mat3(modelMatrix)*position;
   sight=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
   st=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`

function glEarth(initial,phase){
  const prefix='varying vec3 radial,sight;varying vec2 st;\n'
  const slots=initial.map(value=>({value}))
  const ground=new T.ShaderMaterial({
    name:'Earth • satellite surface',vertexShader,fog:false,
    uniforms:{land:slots[0],vapour:slots[1],cities:slots[2],phase},
    fragmentShader:prefix+`
      uniform float phase;
      uniform sampler2D land,vapour,cities;
      vec4 readEarth(sampler2D tex,vec2 p){return texture2D(tex,p);}
      void main(){${earthRadiance.replace('return vec4(','gl_FragColor=vec4(')}
        #include <colorspace_fragment>
      }
    `
  })
  const rim=new T.ShaderMaterial({
    name:'Earth • atmospheric limb',vertexShader,fog:false,
    fragmentShader:prefix+'void main(){'+limbRadiance.replace('return vec4(','gl_FragColor=vec4(')+'\n#include <colorspace_fragment>\n}'
  })
  return {ground,rim,set:(i,map)=>{slots[i].value=map}}
}

function emptyMap(){
  const map=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
  map.needsUpdate=true;map.wrapS=T.RepeatWrapping
  return map
}
let fallback
export function makeEarth(globe,radius,lunar,gpuEarth){
  if(!fallback){
    fallback=scans.earth.clone()
    fallback.colorSpace=T.SRGBColorSpace
    fallback.needsUpdate=true
  }
  const phase={value:0},maps=[fallback,emptyMap(),emptyMap()]
  const {ground,rim,set}=(gpuEarth||glEarth)(maps,phase)
  Object.assign(rim,{side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const compact=lunar||globalThis.navigator?.maxTouchPoints>1
  const sphere=new T.SphereGeometry(radius,compact?192:320,compact?112:180)
  const planet=new T.Mesh(sphere,ground),atmosphere=new T.Mesh(sphere,rim)
  planet.name='Earth • Blue Marble'
  atmosphere.name='Earth • limb'
  atmosphere.scale.setScalar(1.017)
  globe.add(planet,atmosphere)
  const axis=new T.Group()
  globe.add(axis);axis.add(planet)
  axis.rotation.x=lunar?-.13:.426
  let requested=false,shown=false
  planet.onBeforeRender=renderer=>{
    if(requested||!shown)return
    requested=true
    requestOrbitalMaps(renderer).forEach((promise,i)=>promise.then(map=>{
      if(!map)return
      set(i,map)
      if(i)maps[i].dispose()
      if(i===0)planet.userData.surface=map.name
    }))
  }
  return (t,flight)=>{
    shown=true
    phase.value=t
    planet.rotation.y=(lunar?.61:1.62)+(flight?-flight.longitude:t*.0098)
  }
}
