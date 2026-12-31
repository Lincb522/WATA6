import * as T from 'three/webgpu'
import {gpuStation} from './gpuBeacon.js'
import {
  Fn,If,attribute,varyingProperty,uniform,texture,float,vec2,vec3,vec4,
  positionGeometry,cameraProjectionMatrix as projection,cameraViewMatrix as view,
  cameraPosition,modelViewMatrix,modelWorldMatrixInverse,viewportSize,
  smoothstep,sin,cos,max,min,abs,length,dot,exp,pow,fract,normalize,mix,sqrt,clamp
} from 'three/tsl'

// TSL versions of the transparent passes. Timing, seeded sites and velocities
// belong to the same simulation as the GL renderer. No simulation is replayed.
function material(source,vertex,fragment){
  const result=new T.NodeMaterial()
  result.name=source.name
  result.fog=false
  result.transparent=true
  result.depthWrite=false
  result.side=source.side
  result.blending=source.blending
  result.forceSinglePass=true
  result.vertexNode=Fn(vertex)()
  result.fragmentNode=Fn(fragment)()
  return result
}

const offscreen=vec4(2,2,2,1)
const lensScale=projection.element(1).y

function dropLight(u){
  return mix(vec3(.78,.91,1.12),vec3(.54,.733,.96),u.storm).mul(u.dusk.mul(.46).oneMinus())
}

// Wrap the rain in three world-space boxes. Transform displacement as a
// direction: the camera translation was already subtracted in the wrap.
function rain(source,u){
  const seed=attribute('seed','vec4'),params=attribute('params','vec4')
  const shape=varyingProperty('vec2'),rgba=varyingProperty('vec4')
  return material(source,()=>{
    const clip=offscreen.toVar()
    shape.assign(positionGeometry.xy)
    rgba.assign(vec4(0))
    const active=smoothstep(0,.21,u.rain.mul(1.21).sub(params.z))
    If(active.greaterThanEqual(.002),()=>{
      const size=vec3(1,.84,1).mul(params.w)
      const speed=params.y.mul(3.97).add(5.55)
      const slip=params.x.mul(.49).add(.64)
      const phase=seed.w.mul(6.283185).add(u.clockTime.mul(1.86))
      const drift=vec3(u.drift.x.mul(slip).add(sin(phase).mul(.093)),
        u.clockTime.mul(speed).negate(),u.drift.y.mul(slip).add(cos(phase).mul(.066)))
      const cell=seed.xyz.mul(size).add(drift).sub(cameraPosition)
      const rel=fract(cell.div(size).add(.5)).sub(.5).mul(size)
      const p=view.mul(vec4(rel,0)).xyz
      const depth=p.z.negate()
      If(depth.greaterThanEqual(.38),()=>{
        const wind=u.wind.mul(slip)
        const velocity=vec3(wind.mul(-3.47).add(cos(phase).mul(.173)),
          speed.negate(),wind.mul(-1.29).sub(sin(phase).mul(.123)))
        const turn=p.sub(u.oldBasis.mul(rel)).mul(u.inverseDt)
        const screenV=view.mul(vec4(velocity.sub(u.cameraV),0)).xyz.add(turn)
        const travel=screenV.mul(seed.x.mul(.014).add(.015))
        const trail=travel.mul(min(1,float(.475).div(max(.0001,length(travel)))))
        const projected=trail.xy.sub(p.xy.mul(trail.z.div(p.z)))
        const across=normalize(vec2(projected.y.negate().add(.000001),projected.x))
        const soft=smoothstep(.36,2.17,depth).oneMinus()
        const radius=seed.w.mul(seed.w).mul(.00303).add(.00132).add(soft.mul(.0027))
        const width=max(radius,depth.mul(.00114).div(lensScale))
        const along=trail.mul(positionGeometry.y.mul(.5))
        const edgeOffset=across.mul(positionGeometry.x).mul(width)
        clip.assign(projection.mul(vec4(p.add(along).add(vec3(edgeOffset,0)),1)))
        const outer=abs(rel.div(size))
        const edge=max(outer.x,max(outer.y,outer.z))
        const fade=smoothstep(.411,.5,edge).oneMinus().mul(smoothstep(.38,1.32,depth))
          .mul(exp(depth.mul(u.veil.mul(-.018).sub(.019))))
        const alpha=seed.w.mul(.376).add(.183).mul(u.rain.mul(.23).add(.77))
          .mul(mix(1,.49,soft)).mul(active).mul(sqrt(radius.div(width))).mul(fade)
        rgba.assign(vec4(dropLight(u).mul(seed.x.mul(.46).add(.74)),alpha))
      })
    })
    return clip
  },()=>{
    const fade=smoothstep(0,.36,abs(shape.y).oneMinus())
    const profile=abs(shape.x).oneMinus().mul(fade).mul(shape.y.mul(.25).add(.75))
    return vec4(rgba.rgb,rgba.a.mul(profile))
  })
}

function pavement(source,u){
  const site=attribute('site','vec4'),seed=attribute('seed','vec4'),params=attribute('params','vec3')
  const shape=varyingProperty('vec2'),rgba=varyingProperty('vec4')
  return material(source,()=>{
    const clip=offscreen.toVar(),center=vec3(0).toVar()
    const alpha=float(0).toVar(),radius=float(0).toVar()
    shape.assign(positionGeometry.xy)
    rgba.assign(vec4(0))
    If(params.z.lessThan(.5),()=>{
      // Same 24 m repeat, byte-exact offsets and age as the wet-road map.
      const power=smoothstep(0,.17,u.rain.mul(1.17).sub(seed.w))
      const rate=seed.y.mul(.87).add(1.35)
      const age=fract(u.clockTime.mul(rate).add(seed.z)).div(rate)
      const duration=params.y.mul(.13).add(.135)
      If(power.greaterThanEqual(.01).and(age.lessThanEqual(duration)),()=>{
        const h=site.xy.add(seed.xy.sub(.5).mul(.304).add(.5)).mul(.375)
        const wrap=fract(h.x.sub(u.rider.x).add(12).div(24)).mul(24).sub(12).add(u.rider.x)
        const distance=site.w.mul(.39).add(.16).mul(age)
        const height=age.mul(4.905).mul(duration.sub(age)).add(.006)
        center.assign(vec3(wrap.add(cos(site.z).mul(distance)),height,h.y.add(sin(site.z).mul(distance))))
        alpha.assign(params.x.mul(.4).add(.31).mul(power)
          .mul(smoothstep(.41,1,age.div(duration)).oneMinus()))
        radius.assign(params.x.mul(.006).add(.0028))
      })
    }).Else(()=>{
      const gain=clamp(u.speed.mul(.185),0,1.32)
      const power=u.wet.mul(smoothstep(.3,2,u.speed))
      const age=fract(u.clockTime.mul(site.w.add(2.91)).add(seed.z))
      If(seed.w.lessThanEqual(power).and(age.lessThanEqual(.91)),()=>{
        const sx=site.x.sub(seed.x.mul(.116).add(.031)).sub(age.mul(seed.x.mul(.396).add(.17)).mul(gain))
        const sz=site.y.mul(age.mul(seed.y.mul(.194).add(.052)).add(.021))
        const height=age.mul(float(.91).sub(age)).mul(params.y.mul(.39).add(.086)).mul(gain).add(.008)
        center.assign(vec3(u.rider.x.add(sx),height,u.rider.y.add(sz)))
        alpha.assign(params.x.mul(.43).add(.23).mul(smoothstep(.18,.91,age).oneMinus()).mul(power))
        radius.assign(params.x.mul(.0048).add(.0021))
      })
    })
    const eye=view.mul(vec4(center,1))
    const depth=eye.z.negate()
    If(alpha.greaterThan(0).and(depth.greaterThanEqual(.14)).and(depth.lessThanEqual(14)),()=>{
      const width=max(radius,depth.mul(.00114))
      const offset=positionGeometry.xy.mul(width).mul(vec2(.84,params.y.mul(.52).add(1.15)))
      clip.assign(projection.mul(eye.add(vec4(offset,0,0))))
      const fade=alpha.mul(radius).div(width).mul(smoothstep(6,14,depth).oneMinus())
      rgba.assign(vec4(dropLight(u).mul(1.38),fade))
    })
    return clip
  },()=>{
    const d=dot(shape,shape)
    const ring=smoothstep(.1,.51,d).mul(smoothstep(.54,.94,d).oneMinus())
    const offset=shape.sub(vec2(-.19,.25))
    const glint=smoothstep(.02,.461,dot(offset,offset)).oneMinus()
    return vec4(rgba.rgb,rgba.a.mul(ring.mul(.31).add(glint.mul(.96))))
  })
}

// The breaking sheet follows the same launch times as the detached droplets.
function curtain(source,u){
  const velocity=attribute('velocity','vec3'),pulse=attribute('pulse','vec3')
  const uv=attribute('uv','vec2')
  const foamUV=varyingProperty('vec2'),fill=varyingProperty('float'),seed=varyingProperty('float')
  return material(source,()=>{
    const t=max(0,u.age.sub(pulse.x)),h=uv.y
    const y=t.mul(velocity.y.sub(pulse.y.mul(.5).mul(t)))
    const reach=t.mul(pow(h,1.96).mul(.87).add(.13))
    const rise=max(0,y).mul(h).mul(pulse.z.mul(.18).add(.91))
    const p=positionGeometry.add(vec3(velocity.x.mul(reach),rise,velocity.z.mul(reach)))
    foamUV.assign(vec2(uv.x.mul(9),h.mul(1.3).sub(t.mul(.27))))
    fill.assign(smoothstep(.01,.31,y).mul(smoothstep(.48,1.81,t).oneMinus())
      .mul(smoothstep(.32,.996,h).oneMinus()))
    seed.assign(pulse.z)
    return projection.mul(modelViewMatrix.mul(vec4(p,1)))
  },()=>{
    const foam=texture(u.noiseMap,foamUV).a.mul(.72)
      .add(texture(u.noiseMap,foamUV.mul(3.8)).a.mul(.28))
    const density=smoothstep(.372,.654,foam.add(seed.mul(.12)).sub(.073)).mul(fill)
    const tint=mix(vec3(.34,.73,.81),vec3(1.33),smoothstep(.22,.72,foam))
    return vec4(u.light.mul(tint),density.mul(.65))
  })
}

// WebGPU points are a single pixel. Reuse the ballistic particle buffers as
// instance attributes on one indexed quad, sized against the active viewport.
function whaleSpray(points,u){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const data=points.geometry.attributes
  for(const key of ['position','motion','velocity','mist']){
    const a=data[key]
    g.setAttribute(key==='position'?'launch':key,new T.InstancedBufferAttribute(a.array,a.itemSize))
  }
  g.instanceCount=data.position.count
  const launch=attribute('launch','vec3'),motion=attribute('motion','vec4')
  const velocity=attribute('velocity','vec3'),mist=attribute('mist','float')
  const coord=varyingProperty('vec2'),haze=varyingProperty('float'),opacity=varyingProperty('float')
  const m=material(points.material,()=>{
    const clip=offscreen.toVar()
    const t=u.age.sub(motion.x)
    const gravity=motion.y.mul(.5).mul(t).mul(t)
    const p=launch.add(velocity.mul(t)).sub(vec3(0,gravity,0))
    coord.assign(positionGeometry.xy.mul(vec2(.5,-.5)))
    haze.assign(mist)
    opacity.assign(0)
    If(t.greaterThanEqual(0).and(t.lessThanEqual(motion.w)).and(p.y.greaterThanEqual(-.32)),()=>{
      const eye=modelViewMatrix.mul(vec4(p,1))
      const projected=projection.mul(eye)
      const size=motion.z.mul(.5).mul(viewportSize.y).mul(lensScale).div(max(1,eye.z.negate()))
      const offset=positionGeometry.xy.mul(clamp(size,1,121)).mul(projected.w).div(viewportSize)
      clip.assign(projected.add(vec4(offset,0,0)))
      opacity.assign(smoothstep(-.31,.12,p.y).mul(smoothstep(0,mist.mul(.36).add(.064),t))
        .mul(smoothstep(.51,1,t.div(motion.w)).oneMinus()).mul(mix(.936,.057,mist)).mul(clamp(size,.38,1)))
    })
    return clip
  },()=>{
    const coverage=smoothstep(haze.oneMinus().mul(.205),.5,length(coord)).oneMinus()
    const value=float(1.41).sub(haze.mul(.36)).sub(coord.y.add(.5).mul(.38))
    return vec4(u.light.mul(value),opacity.mul(coverage))
  })
  const sprite=new T.Mesh(g,m)
  sprite.name='Whale spray and mist'
  sprite.renderOrder=points.renderOrder
  sprite.frustumCulled=false
  sprite.visible=points.visible
  // Keep the original visibility control in the breach timeline. Its Points
  // callback queries a GL viewport, so the points never enter the GPU scene.
  const root=points.parent
  root.remove(points)
  root.add(sprite)
  return ()=>{sprite.visible=points.visible}
}

function beacon(source,u){
  const point=varyingProperty('vec3'),eye=varyingProperty('vec3')
  return material(source,()=>{
    point.assign(positionGeometry)
    eye.assign(modelWorldMatrixInverse.mul(vec4(cameraPosition,1)).xyz)
    return projection.mul(modelViewMatrix.mul(vec4(positionGeometry,1)))
  },()=>{
    const path=point.sub(eye),depth=length(path)
    const ray=path.div(max(.01,depth))
    const across=max(.05,length(ray.xy))
    const radius=point.z.mul(.069).add(.545)
    const offset=abs(dot(point.xy,vec2(ray.y.negate(),ray.x))).div(across.mul(radius))
    const closest=point.z.sub(dot(point.xy,ray.xy).mul(ray.z).div(across.mul(across)))
    const q=offset.mul(offset)
    const chord=pow(max(0,q.oneMinus()),1.22).mul(exp(q.mul(-21)).mul(.9).add(1))
    const distance=max(.1,mix(point.z,closest,smoothstep(.18,.61,across)))
    const scale=chord.mul(smoothstep(56,101,distance).oneMinus()).div(distance.mul(.074).add(1))
    const phase=pow(max(0,ray.z.negate()),6).mul(1.23).add(.71)
    const air=exp(pow(u.mist.mul(depth),2).mul(-.59))
    return vec4(vec3(1,.693,.317).mul(u.power),air.mul(scale).mul(phase))
  })
}

export function gpuEffects(scene){
  const sources=new Map(),changes=[]
  function bindings(source){
    const entries=source.uniforms
    if(sources.has(entries))return sources.get(entries)
    const nodes={}
    for(const [key,slot] of Object.entries(entries)){
      if(slot.value?.isTexture){nodes[key]=slot.value;continue}
      const target=uniform(slot.value)
      nodes[key]=target
      changes.push(()=>{target.value=slot.value})
    }
    sources.set(entries,nodes)
    return nodes
  }
  function convert(mesh,factory){
    if(!mesh?.material?.isShaderMaterial)return
    const previous=mesh.material
    mesh.material=factory(previous,bindings(previous))
  }
  convert(scene.getObjectByName('Windblown rain'),rain)
  convert(scene.getObjectByName('Raindrop impacts and tyre spray'),pavement)
  const tower=scene.getObjectByName('Faro di Levante')
  // The unlit contact patches were authored as a flat color-only mesh.
  // The native basic material still reads normalLocal during vertex setup.
  for(const o of tower?.children??[]){
    if(o.isMesh&&o.material.isMeshBasicMaterial&&!o.geometry.hasAttribute('normal')){
      o.geometry.computeVertexNormals()
    }
  }
  const station=tower?.getObjectByName('Islet and light station')
  if(station?.material.userData.fields)changes.push(gpuStation(station))
  convert(tower?.children.find(o=>o.material?.uniforms?.power&&o.material.uniforms.mist),beacon)
  const whale=scene.getObjectByName('Humpback breach')
  convert(whale?.children.find(o=>o.geometry?.hasAttribute('pulse')),curtain)
  const points=whale?.children.find(o=>o.isPoints&&o.geometry.hasAttribute('motion'))
  if(points?.material?.isShaderMaterial)changes.push(whaleSpray(points,bindings(points.material)))
  // Invoke once after the GL-compatible animation callbacks and before the
  // first pass. Camera, viewport and model matrices are render-time TSL nodes.
  return function updateEffects(t,w,pass,camera){
    for(const update of changes)update()
  }
}
