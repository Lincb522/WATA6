import {
  materialColor, materialEmissive, materialRoughness, normalView, positionGeometry,
  positionViewDirection, uniform, vec3, vec4, wgslFn
} from 'three/tsl'

// Work in the part's original coordinates, before wheel and chain transforms.
const flaw=wgslFn(`
fn cycleFlaw(cell:vec3f)->f32{
  var p=fract(cell*.1031);
  p+=vec3f(dot(p,p.yzx+vec3f(33.33)));
  return fract((p.x+p.y)*p.z);
}`)

// One shared evaluation per fragment for albedo, roughness and bead highlights.
const finish=wgslFn(`
fn cycleSurface(stock:vec3f, damp:f32, response:vec4f)->vec3f{
  let footprint=max(length(dpdx(stock)),length(dpdy(stock)));
  let detail=1.-smoothstep(.002,.009,footprint);
  let abrasion=cycleFlaw(floor(stock*vec3f(630.,1610.,571.)));
  let age=(.47*cycleFlaw(floor(stock*57.))+.53*abrasion-.5)*detail;
  var bead=0.;
  if(damp>.001){
    let p=stock*119.;
    let phase=cycleFlaw(floor(p));
    let q=(fract(p)-vec3f(.5))*vec3f(1.,.71,1.);
    bead=damp*smoothstep(.47,.8,phase)*(1.-smoothstep(.104,.258,length(q)))*detail;
  }
  let albedo=1.+age*response.x-damp*response.y;
  let roughness=age*response.z-damp*response.w-.106*bead;
  return vec3f(albedo,roughness,bead);
}`,[flaw])

const headlight=wgslFn(`
fn cycleLamp(stock:vec3f, bulb:f32)->vec3f{
  let lens=vec2f(stock.z,stock.y-1.008)/.064;
  let radius=length(lens);
  let rings=sin(radius*32.)*smoothstep(0.,.81,radius);
  let reed=sin(lens.x*43.+rings*.47)*.5+.5;
  let filament=vec3f(1.,.694,.325)*(3.6*exp(-4.24*radius*radius)+.52);
  return filament*(.36+bulb*2.23)*(.693+.23*reed+.086*rings);
}`)

export function gpuCycle(renderer,bike){
  const wet=uniform(0),power=uniform(0),converted=new Map()
  const fresnel=normalView.dot(positionViewDirection).clamp(0,1).oneMinus().pow(4)
  bike.traverse(o=>{
    const src=o.material,kind=src?.userData?.cycleFinish
    if(!kind)return
    if(converted.has(src)){o.material=converted.get(src);return}
    const m=renderer.library.fromMaterial(src)
    // Restore the node graph cache key after the legacy properties were copied.
    delete m.customProgramCacheKey
    delete m.onBeforeCompile
    if(kind==='glass'){
      // Attenuate both specular reflections and the stock emissive colour
      // through the pressed glass, before fog and tone mapping.
      const lighting=m.setupLighting.bind(m)
      m.lensNode=headlight(positionGeometry,power)
      m.setupLighting=builder=>lighting(builder).mul(.36).add(m.lensNode)
    }else{
      const metal=kind==='metal',paint=kind==='paint'
      const response=metal?vec4(.071,.014,.132,.062):
                     paint?vec4(.046,.063,.081,.073):vec4(.215,.234,.14,.177)
      const surface=finish(positionGeometry,wet,response).toVar()
      m.colorNode=materialColor.rgb.mul(surface.x)
      m.roughnessNode=materialRoughness.add(surface.y).clamp(.108,.91)
      const rim=vec3(.72,.84,1).mul(fresnel).mul(wet.mul(.035).add(metal?.175:paint?.085:.008))
      const glint=vec3(.37,.59,.69).mul(surface.z).mul(fresnel.mul(.65).add(.52))
      m.emissiveNode=materialEmissive.add(rim).add(glint)
    }
    o.material=m
    converted.set(src,m)
  })
  return (w={})=>{
    wet.value=w.wet||0
    power.value=Math.max(w.night||0,.81*(w.storm||0),.54*(w.fog||0),.44*(w.dusk||0),.36*(w.rain||0))
  }
}
