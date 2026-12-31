import * as T from 'three/webgpu'
import {
  Fn, vec2, wgslFn, uniform, attribute, texture, sampler, cameraViewMatrix, cameraPosition, uv,
  vec3, vec4, normalViewGeometry, normalWorldGeometry, positionWorld, positionView,
  positionLocal, positionGeometry, output, varyingProperty, diffuseColor, mix
} from 'three/tsl'

// Native material kernels share their evaluated surface between the colour,
// normal and emission stages. Column 3 is reserved for the planar reflection.
function surface(material, kernel) {
  const value=kernel.toVar()
  material.colorNode=value[0].rgb
  material.normalNode=cameraViewMatrix.mul(vec4(value[1].xyz,0)).xyz.normalize()
  material.emissiveNode=value[2].rgb
  if(material.isMeshStandardNodeMaterial){
    material.roughnessNode=value[0].w
    material.metalnessNode=value[1].w
  }
  return value
}

const roadShading=wgslFn(`
fn asphaltSurface(world:vec3f, eye:vec3f, paint:vec3f, weather:vec4f, mirrorProj:mat4x4f, mirrorOn:f32,
  sheet:texture_2d<f32>, tile:sampler, scan:texture_2d<f32>, pavementSampler:sampler,
  impacts:texture_2d<f32>, planar:texture_2d<f32>, glass:sampler)->mat4x4f{
  let ground=world.xz;
  let wet=weather.x;
  let rain=weather.y;
  let clock=weather.z;
  let footprint=length(fwidth(ground));
  let basin=textureSample(sheet,tile,ground*vec2f(.032,.107)+vec2f(.35,.721));
  let offset=abs(ground.y)-.871;
  let tracks=exp(-5.8*offset*offset);
  let shoulder=smoothstep(1.8,2.64,abs(ground.y));
  let scanUV=ground*.408;
  let du=vec2f(1.)/vec2f(textureDimensions(scan));
  let grain=textureSample(scan,pavementSampler,scanUV).r;
  let slope=vec2f(textureSample(scan,pavementSampler,scanUV+vec2f(du.x,0.)).r,
                  textureSample(scan,pavementSampler,scanUV+vec2f(0.,du.y)).r)-vec2f(grain);
  let coarse=textureSample(scan,pavementSampler,mat2x2f(.8,.6,-.6,.8)*ground*.137+vec2f(.315)).r;
  let mineral=clamp((grain-.5)*1.77+(coarse-.5)*.65,-.47,.51);
  let margin=1.-.37*smoothstep(2.42,2.85,abs(ground.y)+.053*(basin.r-.5));
  let asphalt=paint*(.979-.09*tracks-.11*shoulder+.176*(basin.r-.5))*margin;
  var albedo=asphalt*(1.+mineral*(1.-.46*smoothstep(.384,.57,paint.r)));
  let gloss=mineral*.124+.049*tracks;
  var roughness=clamp(.96-gloss,.64,1.);
  let facets=clamp(slope*1.06,vec2f(-.216),vec2f(.216))*(1.-smoothstep(.009,.038,footprint));
  var normal=normalize(vec3f(-facets.x,1.,-facets.y));
  var water=vec3f(0.,1.,0.);
  var glow=vec3f(0.);
  var reflected=vec4f(0.);
  if(wet>.0001){
    let grains=textureSample(sheet,tile,ground*vec2f(.132,.287));
    let detail=textureSample(sheet,tile,ground*vec2f(.372,.47)+vec2f(.354)).r;
    let fill=basin.r+.29*(grains.r-.5)+.144*(detail-.5)+.077*tracks+.064*shoulder+.108*(basin.a-.5)-.069*mineral;
    let pool=smoothstep(.642,.793,fill+wet*.21);
    let cell=ground/.375;
    let seed=textureLoad(impacts,vec2i(floor(cell))&vec2i(63,15),0);
    let age=fract(clock*(1.35+.87*seed.y)+seed.z);
    let weight=smoothstep(0.,.17,1.17*rain-seed.w);
    let site=vec2f(.5)+.304*(seed.xy-vec2f(.5));
    let d=(fract(cell)-site)*.375;
    let r=length(d);
    let f=r-.011-.129*age;
    let width=.005+.004*age+min(.015,.46*footprint);
    let q=vec2f(f,f+.019)/width;
    let wave=exp(-q*q);
    let fade=weight*(1.-smoothstep(.035,.94,age))*(1.-smoothstep(.004,.042,footprint))*mix(.22,1.,pool);
    let ripple=d/max(.001,r)*dot(q*wave,vec2f(1.,-.53))*fade;
    glow=vec3f(.096,.129,.149)*wet*dot(wave,vec2f(.55,.23))*fade;
    let tilt=((basin.gb-vec2f(.5))*.026+(grains.gb-vec2f(.5))*.038)*mix(1.,.128,pool)+ripple*.088;
    water=normalize(vec3f(tilt.x,1.,tilt.y));
    let damp=wet*(.92+.08*pool);
    albedo*=mix(vec3f(1.),vec3f(.435,.499,.568)-vec3f(.161*pool),damp);
    roughness=mix(roughness,.46-.296*pool-gloss*(1.-pool),damp);
    normal=normalize(mix(normal,water,wet*(.45+.53*pool)));
    let ray=normalize(world-eye);
    let bounce=reflect(ray,water)-reflect(ray,vec3f(0.,1.,0.));
    let p=mirrorProj*vec4f(world+bounce*min(4.,.59*distance(eye,world)),1.);
    let projected=p.xy/max(.0001,p.w);
    let texel=vec2f(1.)/vec2f(textureDimensions(planar));
    let coords=clamp(vec2f(projected.x,1.-projected.y),texel,vec2f(1.)-texel);
    let image=textureSampleLevel(planar,glass,coords,.32+(1.-pool)*2.31).rgb;
    let grazing=pow(1.-clamp(dot(water,-ray),0.,1.),3.);
    let strength=mix(.164+.286*grazing,.398+.453*grazing,pool);
    reflected=vec4f(image*vec3f(.891,.951,1.),strength*wet*mirrorOn);
  }
  if(weather.w>.001){
    let dx=fract((ground.x+6.)/12.)*12.-6.;
    let emitter=vec3f(-dx,.951,3.-ground.y);
    let dist2=dot(emitter,emitter);
    let halfVector=normalize(normalize(emitter)+normalize(eye-world));
    let hi=pow(max(0.,dot(halfVector,water)),86.)*wet;
    glow+=vec3f(1.,.438,.122)*(2.34*albedo+vec3f(.35*hi))*exp(-.059*dist2)/dist2*weather.w;
  }
  return mat4x4f(vec4f(albedo,roughness),vec4f(normal,0.),vec4f(glow,0.),reflected);
}`)

function asphaltMaterial(src,field,pavement,u) {
  const m=new T.MeshStandardNodeMaterial()
  const paint=texture(src.map,uv().mul(src.map.repeat)).rgb.mul(vec3(src.color.r,src.color.g,src.color.b))
  const surfaceData=surface(m,roadShading(positionWorld,cameraPosition,paint,u.road,u.matrix,u.mirrorOn,
    ...u.sheet,...u.paving,texture(field.impactMap.value),...pair(pavement.map)))
  m.outputNode=vec4(mix(output.rgb,surfaceData[3].rgb,surfaceData[3].a),output.a)
  return m
}

function pair(map){
  const node=texture(map)
  return [node,sampler(node)]
}

// WebGPU vertex formats do not expose packed triples of 8- or 16-bit
// channels. Unpack only on this path, keeping the original stream layout.
function unpack(geometry) {
  for(const name of ['normal','color','estate']) {
    const a=geometry.attributes[name]
    if(!a||a.array instanceof Float32Array)continue
    const values=new Float32Array(a.array.length)
    if(a.isFloat16BufferAttribute) {
      for(let i=0;i<values.length;i++) values[i]=T.DataUtils.fromHalfFloat(a.array[i])
    } else {
      const scale=!a.normalized?1:a.array instanceof Int16Array?1/32767:1/255
      for(let i=0;i<values.length;i++)values[i]=a.array[i]*scale
    }
    geometry.setAttribute(name,new T.BufferAttribute(values,a.itemSize))
  }
}

export function gpuTerrain(scene,land,asphalt,pavement) {
  const field=asphalt.material.userData.terrainSurface
  const u={
    matrix:uniform(pavement.matrix),mirrorOn:uniform(0),road:uniform(new T.Vector4()),
    weather:uniform(new T.Vector4()),light:uniform(new T.Vector4()),sun:uniform(new T.Vector3()),
    sheet:pair(field.sheet.value),paving:pair(field.paving.value),stone:pair(field.limestone.value),
    fog:uniform(new T.Vector4()),tint:uniform(new T.Vector3())
  }
  asphalt.material=asphaltMaterial(asphalt.material,field,pavement,u)
  const replacements=new Map()
  const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
  if(sun) {
    // r180 calculates the light matrix before its first shadow-camera
    // render. Select the [0,1] clip volume ahead of that calculation.
    sun.shadow.camera.coordinateSystem=T.WebGPUCoordinateSystem
    sun.shadow.camera.updateProjectionMatrix()
    // The reflected and direct views share one light-space depth map.
    sun.shadow.autoUpdate=false
    // Four bilinear comparisons give a separable tent kernel for the
    // sunlight. Sub-texel phase keeps the contact edge steady in motion.
    sun.shadow.filterNode=Fn(({depthTexture,shadowCoord,shadow})=>{
      depthTexture.magFilter=depthTexture.minFilter=T.LinearFilter
      const scale=vec2(shadow.mapSize.x,shadow.mapSize.y)
      const uv=shadowCoord.xy.mul(scale).add(.5)
      const phase=uv.fract()
      const base=uv.floor().sub(.5)
      const lo=vec2(3).sub(phase.mul(2)),hi=phase.mul(2).add(1)
      const a=base.add(vec2(2).sub(phase).div(lo).sub(1)).div(scale)
      const b=base.add(phase.div(hi).add(1)).div(scale)
      const tap=(x,y)=>texture(depthTexture,vec2(x,y)).compare(shadowCoord.z)
      return tap(a.x,a.y).mul(lo.x.mul(lo.y))
        .add(tap(a.x,b.y).mul(lo.x.mul(hi.y)))
        .add(tap(b.x,a.y).mul(hi.x.mul(lo.y)))
        .add(tap(b.x,b.y).mul(hi.x.mul(hi.y))).mul(.0625)
    })
  }
  const roots=[]
  scene.traverse(o=>{
    if(!o.isMesh||!o.material.userData)return
    const src=o.material,attr=o.geometry.attributes
    if(attr.estate||src.userData.terrainCanopy)unpack(o.geometry)
    if(attr.plant&&o.isInstancedMesh)roots.push(rootStream(o))
    if(replacements.has(src)){o.material=replacements.get(src);return}
    let m
    if(src.userData.terrainField||src.userData.terrainCanopy)m=landscapes(src,u)
    else if(attr.stoneKind||src.userData.terrainRail)m=bridge(src.userData.terrainRail,u)
    else if(attr.plant&&o.isInstancedMesh)m=meadow(u)
    if(m){replacements.set(src,m);o.material=m}
  })
  return function update(t,w,x,z,sun) {
    const {wet=0,rain=0,cover=0,dusk=0,storm=0,fog=0,wind=.22,night=0,flash=0}=w
    for(const updateRoots of roots)updateRoots()
    u.mirrorOn.value=field.useMirror.value
    u.road.value.set(wet,rain,t,field.pathGlow.value)
    u.weather.value.set(cover,storm,fog,night)
    u.light.value.set(Math.max(night,dusk,storm,.51*rain,.31*fog),wind,dusk,flash)
    if(sun){
      sun.shadow.needsUpdate=true
      u.sun.value.subVectors(sun.position,sun.target.position).normalize()
    }
    else u.sun.value.set(-.091+.019*dusk+.041*night,.246-.076*dusk+.31*rain+.131*cover-.078*night,.946).normalize()
    u.tint.value.set(1-.691*night,.883-.418*dusk-.293*night,.596-.41*dusk+.404*night)
      .multiplyScalar((1-.942*cover)*(1-.735*fog)*(.93+.41*dusk-.694*night)+flash*.83)
    if(scene.fog){
      const c=scene.fog.color
      u.fog.value.set(c.r,c.g,c.b,scene.fog.density||0)
    }
  }
}

// The same height field both shades the buildings and locates the pools
// of warm light cast on the pavement and greenery below each terrace.
const coasts=wgslFn(`
fn coastSurface(site:vec3f,n:vec3f,base:vec3f,tag:vec2f,eye:vec3f,sun:vec3f,
  weather:vec4f,lighting:vec4f,mainland:f32,pattern:texture_2d<f32>,tile:sampler,
  rockMap:texture_2d<f32>,rockSampler:sampler,field:texture_2d<f32>,garden:sampler)->mat4x4f{
  let uv=site.xz+vec2f(.41,.86)*site.y;
  let fiber=textureSample(pattern,tile,uv*.132).rgb;
  let wash=textureSample(pattern,tile,(uv.yx+vec2f(site.y*.43,0.))*.037).rgb;
  let grain=fiber.g-.5;
  let variation=wash.r-.5;
  let form=tag.x;
  let lamp=lighting.x;
  var occlusion=0.;
  var penumbra=0.;
  var relief=0.;
  var glow=vec3f(0.);
  var albedo=base;
  var shade=1.+.23*variation+.19*grain;
  if(mainland>.5 && (form<3.5 || abs(form-5.)<.5 || form>6.5)){
    let metre=vec2f(1.)/vec2f(512.,128.);
    let siteUV=vec2f(site.x+128.,-site.z)*metre;
    let outer=vec2f(n.x,-n.z)*.83;
    let receiver=(site.y+2.)/63.75;
    let a=textureSample(field,garden,siteUV+metre*(outer+vec2f(.64,-.37))).r;
    let b=textureSample(field,garden,siteUV+metre*(outer+vec2f(-.65,-.29))).r;
    let c=textureSample(field,garden,siteUV+metre*(outer+vec2f(.02,.74))).r;
    let d=textureSample(field,garden,siteUV+metre*vec2f(.43,-2.9)).r;
    let shadow=smoothstep(vec4f(.001,.001,.001,.02),vec4f(.051,.051,.051,.104),vec4f(a,b,c,d)-vec4f(receiver));
    let rangeMask=smoothstep(-2.,.1,site.y)*(1.-smoothstep(104.,124.,-site.z));
    occlusion=dot(shadow,vec4f(.173,.169,.185,.125))*rangeMask;
    var horizon=0.;
    let slope=sun.xy/max(.001,sun.z);
    for(var k=0;k<7;k++){
      let j=f32(k);
      let dist=1.14+j*(.93+.36*j);
      let st=siteUV+metre*(vec2f(slope.x,-1.)*dist+outer*.34);
      let height=textureSampleLevel(field,garden,st,.84+.336*j).r*63.75-2.;
      let obstacle=height-(site.y+slope.y*dist+.21);
      horizon=max(horizon,smoothstep(-.092*dist,.61+.29*dist,obstacle));
    }
    penumbra=rangeMask*horizon*(1.-.84*weather.x-.13*weather.z);
    if(lamp>.01 && form<3.5){
      let source=textureSample(field,garden,siteUV).gb;
      let dy=(source.y/max(.021,source.x)-receiver)*63.75;
      glow+=lamp*source.x/(1.+.79*dy*dy)*vec3f(.95,.373,.078)*base;
    }
  }
  if(form<.5){
    let moss=textureSample(pattern,tile,site.xz*.049).a;
    shade=.845+variation*.68+grain*.53+(fiber.b-.71)*.31+.73*(moss-.49);
    albedo*=vec3f(.85,.928,.832);
  }else if(form<1.5){
    let wall=vec2f(site.x+.891*site.z,site.y);
    let streak=textureSample(pattern,tile,wall*vec2f(.189,.023)).r;
    let plaster=textureSample(rockMap,rockSampler,wall*.175).r;
    shade+=.3*grain+.48*(streak-.49)+.37*(plaster-.5);
    albedo*=mix(vec3f(.89,.83,.77),vec3f(1.),smoothstep(.13,.56,streak));
    relief=.013*plaster+.008*grain;
  }else if(form<2.5){
    let axis=normalize(n.xz+vec2f(.0001));
    let tiles=vec2f(dot(site.xz,vec2f(axis.y,-axis.x))/.218,site.y/.127);
    let fade=vec2f(1.)-smoothstep(vec2f(.17),vec2f(.64),fwidth(tiles));
    let wave=cos(tiles*6.283185);
    let ceramic=textureSample(pattern,tile,floor(tiles)*.031).g;
    shade+=dot(wave*fade,vec2f(.23,.16))+.172*grain+.39*variation+.37*(ceramic-.5);
    relief=.013*dot(wave*fade,vec2f(.92,.53));
  }else if(form<3.5){
    let leaf=vec2f(site.x-site.z*.63,site.y+.45*site.z);
    let spray=textureSample(pattern,tile,leaf*.192);
    let speck=textureSample(pattern,tile,(site.yz+vec2f(.83,.28)*site.x)*.074).a;
    let needles=textureSample(pattern,tile,leaf*.056).r;
    let cluster=.523*spray.a+.284*speck+.193*needles;
    let perimeter=abs(dot(n,normalize(eye-site)));
    if(cluster<.423-.174*perimeter-.28*smoothstep(32.,77.,length(eye-site))){discard;}
    shade=.88+.47*variation+.41*grain+.44*(fiber.b-.68)+1.68*(cluster-.47);
    albedo*=mix(vec3f(.55,.68,.76),vec3f(1.19,1.12,.91),smoothstep(-.62,.86,n.y+grain*.84));
    occlusion*=.52;
    penumbra*=.63;
    relief=.168*cluster+.085*spray.r;
  }else if(form>6.5){
    var blocks=vec2f((site.x-.71*site.z)*1.85,site.y*4.);
    let stone=textureSample(rockMap,rockSampler,blocks*.198).r;
    let width=fwidth(blocks);
    blocks.x+=.98*fract(floor(blocks.y)*.5);
    let joints=abs(fract(blocks+vec2f(.065*grain))-vec2f(.5));
    let mortar=smoothstep(vec2f(.453)-width*.37,vec2f(.49)+width*.37,joints);
    let gap=max(mortar.x,mortar.y)*(1.-smoothstep(.43,.95,width.y));
    shade=.88+.68*(stone-.5)+.36*variation+.29*grain-.33*gap;
    relief=.034*(stone-gap);
  }else if(form<4.5 || form>5.5){
    // Project the limestone scan across all three planes and add the
    // broad, oblique bedding and vertical joints of the eroded shoreline.
    let farRock=form>5.5;
    var axis=n*n*n*n;
    axis/=max(.001,axis.x+axis.y+axis.z);
    let p=site*select(.073,.028,farRock);
    let rock=dot(axis,vec3f(textureSample(rockMap,rockSampler,p.zy).r,
      textureSample(rockMap,rockSampler,p.xz).r,textureSample(rockMap,rockSampler,p.xy).r));
    let plane=vec2f(.73*p.x-.86*p.z,p.y+.13*p.x);
    let strata=textureSample(rockMap,rockSampler,plane*2.628+vec2f(.372,.794)).r;
    let ridge=site.y-.108*site.x+.087*site.z;
    let layers=ridge+.53*wash.r+.29*fiber.r+.43*sin(.17*site.x+.095*site.z);
    let lines=vec2f(.024*site.x-.036*site.z,.113*layers);
    let vein=textureSample(pattern,tile,lines).rgb;
    let fractures=vec2f(.073*site.x-.079*site.z+.008*site.y,.012*site.y);
    let cleft=textureSample(pattern,tile,fractures+vec2f(.025*fiber.r,.07*wash.g)).rgb;
    let gap=1.-smoothstep(.014,.123,abs(cleft.r-.31)+.069*rock);
    let split=1.-smoothstep(.027,.126,abs(vein.r-.41)+.036*strata);
    let thin=(1.-smoothstep(.026,.107,abs(fract(layers*.923+.086*rock)-.53)))*(1.-smoothstep(.091,.39,fwidth(layers)));
    let fissure=smoothstep(.11,.52,.77*rock+.23*strata+.068*(vein.b-.68));
    var rough=clamp(1.05+(rock-.5)*1.71+(strata-.5)*.97+.47*variation+.32*grain,.22,1.98);
    rough*=(.63+.37*fissure)*(1.-.56*gap)*(1.-.256*split-.23*thin);
    let sediment=layers*.271+.21*sin(.32*site.x+.17*site.z)+.13*vein.g;
    let seam=abs(fract(sediment)-.5);
    let bedrock=1.-smoothstep(.012,.078+fwidth(sediment),seam);
    let scar=vec2f(.078*site.x-.055*site.z,.009*layers);
    let grooves=textureSample(pattern,tile,scar+vec2f(.022*variation+.007*vein.g,0.)).r;
    let channel=smoothstep(.528,.772,grooves-.072*vein.r+.061*grain);
    let visibility=1.-smoothstep(.135,.278,fwidth(sediment));
    rough*=1.-(.27+.23*grooves)*bedrock*visibility;
    rough*=1.079-.53*channel;
    let stain=smoothstep(.433,.753,.77*grooves+.33*vein.r);
    albedo*=mix(vec3f(1.068,1.036,1.),vec3f(.78,.81,.86),stain);
    let vegetation=select(.74*smoothstep(.72,.98,n.y+variation*.45),1.-tag.y/255.,farRock);
    let thicket=.96+1.24*(fiber.b-.70)+.83*variation+.44*grain;
    shade=mix(rough,thicket,vegetation);
    let spray=1.-smoothstep(-9.53,-7.41,site.y+.67*variation+.48*grain);
    let tide=1.-smoothstep(-9.92,-9.37,site.y+.24*variation+.29*grain);
    if(!farRock){
      let chalk=mix(vec3f(.405,.278,.19),vec3f(.773,.612,.453),smoothstep(.34,.7,vein.r+.11*grain));
      albedo=mix(albedo,chalk,.397);
      albedo=mix(albedo,vec3f(.086,.144,.049),vegetation);
      albedo*=mix(vec3f(.68,.74,.83),vec3f(1.063,1.035,1.),smoothstep(-.462,.28,n.y));
    }
    albedo*=mix(vec3f(1.),vec3f(.47,.51,.55),spray);
    albedo=mix(albedo,vec3f(.063,.085,.073),tide*.82);
    let worn=.51*rock+.21*strata+.145*vein.r-.075*split-.062*gap-.029*thin-.084*bedrock*visibility-.115*channel;
    relief=mix(worn,.13*thicket,vegetation)*select(.53,1.39,farRock);
  }else{
    let room=tag.y/255.;
    let drape=.5+.5*cos(site.x*4.1+site.z*5.2);
    let curtain=(.74+.21*fiber.r+.097*sin(site.x*13.+site.z*7.))*(1.-smoothstep(.81,.98,drape)*.27);
    glow+=lamp*pow(room,1.57)*vec3f(2.76,1.19,.29)*curtain;
    let glint=smoothstep(-.37,.27,normalize(eye-site).y+.22*wash.r);
    albedo+=vec3f(.019,.044,.073)*glint*(1.-.88*lamp);
    shade+=.27*sin(site.y*1.71+site.x*.24);
  }
  albedo*=max(.17,shade)*(vec3f(1.)-occlusion*vec3f(.84,.76,.61));
  albedo*=vec3f(1.)-penumbra*vec3f(.624,.554,.453);
  let dx=dpdx(site);
  let dy=dpdy(site);
  let dr1=cross(dy,n);
  let dr2=cross(n,dx);
  let det=dot(dx,dr1);
  let gradient=dpdx(relief)*dr1+dpdy(relief)*dr2;
  let bevel=sign(det)*gradient/max(abs(det),.0000001);
  let normal=normalize(n-bevel*inverseSqrt(1.+dot(bevel,bevel)*.68));
  return mat4x4f(vec4f(albedo,1.),vec4f(normal,0.),vec4f(glow,0.),vec4f(0.));
}`)

const seaHaze=wgslFn(`
fn seaHaze(rgb:vec4f,p:vec3f,eye:vec3f,z:f32,fog:vec4f,weather:vec4f,mainland:f32)->vec4f{
  let altitude=smoothstep(-6.,34.,p.y);
  var d=fog.w*z*mix(.897-.348*altitude,.942-.236*altitude,mainland);
  d*=1.-.22*altitude*smoothstep(155.,285.,z)*(1.-weather.z);
  var haze=1.-exp(-d*d);
  haze*=1.-.149*smoothstep(65.,221.,z)*(1.-weather.z)*smoothstep(-4.,25.,p.y);
  let deck=1.-exp(-max(0.,normalize(p-eye).y)*7.8);
  let storm=max(weather.y,1.-smoothstep(.08,.22,fog.g));
  let cover=max(weather.x,storm)*(1.-weather.z);
  var air=mix(fog.rgb,fog.rgb*vec3f(.92,.955,1.045),altitude*(1.-cover));
  air*=vec3f(1.)-deck*cover*mix(vec3f(.36,.295,.2),vec3f(.55,.535,.503),storm);
  air*=1.-.19*altitude*(1.-cover)*smoothstep(210.,340.,z);
  return vec4f(mix(rgb.rgb,air,haze),rgb.a);
}`)

function landscapes(src,u){
  const m=new T.MeshLambertNodeMaterial()
  const field=src.userData.terrainField
  const mainland=field?.footprints || src.userData.terrainCanopy==='village'?1:0
  if(field){
    surface(m,coasts(positionWorld,normalWorldGeometry,attribute('color','vec3'),
      attribute('estate','vec2'),cameraPosition,u.sun,u.weather,u.light,mainland,
      ...pair(field.detail()),...u.stone,...pair(field.footprints||field.detail())))
  }else{
    m.map=src.map
    m.side=src.side
    m.vertexColors=true
    m.alphaTest=src.alphaTest
    m.normalNode=normalViewGeometry
    m.emissiveNode=diffuseColor.rgb.mul(u.weather.w.mul(-.11).add(.124))
  }
  m.fog=false
  m.outputNode=seaHaze(output,positionWorld,cameraPosition,positionView.z.negate(),u.fog,u.weather,mainland)
  return m
}

// All bridge parts are instanced. Keep the colour in the instance buffer
// and derive wear, seams and lichen in metre coordinates on each face.
const bond=wgslFn(`
fn masonryBond(p:vec2f)->f32 {
  var s=fract(p.xyx*vec3f(.1031,.103,.0973));
  s+=vec3f(dot(s,s.yzx+vec3f(33.33)));
  return fract((s.x+s.y)*s.z);
}`)

const masonry=wgslFn(`
fn bridgeFace(world:vec3f,local:vec3f,base:vec3f,n:vec3f,role:f32,wet:f32,
              sheet:texture_2d<f32>,tile:sampler,stone:texture_2d<f32>,scan:sampler)->mat4x4f{
  let axes=abs(n);
  let arch=role<1.5;
  let wedge=role>1.5&&role<2.5;
  let cap=role>2.5&&role<3.5;
  let edge=role>3.5;
  let front=axes.z>=max(axes.x,axes.y);
  var at=select(select(world.zy,world.xz,axes.y>axes.x),world.xy,front);
  let span=fract(world.x/12.)*12.-6.;
  let arc=length(vec2f(span,world.y+6.78));
  let reveal=1.-smoothstep(2.17,3.16,abs(world.z));
  let under=1.-smoothstep(2.07,3.16,abs(world.z));
  if(wedge&&!front) {
    at=vec2f(world.z,atan2(max(.0001,world.y+6.78),span)*5.27);
  }
  let px=max(length(dpdx(at)),length(dpdy(at)));
  let nearMask=1.-smoothstep(.045,.192,px);
  let st=at*select(.562,1.43,edge);
  let field=textureSample(sheet,tile,at*vec2f(.058,.135)+vec2f(.217));
  let cloud=textureSample(sheet,tile,at*vec2f(.31,.188)).r;
  let topo=textureSample(stone,scan,st).r-.5;
  let strata=textureSample(stone,scan,mat2x2f(.956,.29,-.29,.956)*st*.422+vec2f(.694)).r-.5;
  let stain=textureSample(sheet,tile,vec2f(world.x*.596,world.y*.046)+vec2f(.53)).r;
  let weathering=clamp(.46+.67*topo+.76*strata+.35*(cloud-.5),0.,1.);
  var albedo=base;
  var shade=1.;
  var bump=(.71*topo+.24*strata)*nearMask;
  var fracture=0.;
  if(arch || cap || (wedge&&!front)){
    let course=select(.344,.619,cap);
    var q=at+vec2f(.026*topo+.012*strata,.022*topo+.024*(field.r-.5));
    q.y=select(q.y,0.,cap)+.173;
    let row=floor(q.y/course);
    let brick=select(mix(.548,.874,masonryBond(vec2f(row,4.67))),1.34,cap);
    q.x+=brick*masonryBond(vec2f(row,7.46));
    let dim=vec2f(brick,course);
    let cell=floor(q/dim);
    let boundary=(vec2f(.5)-abs(fract(q/dim)-vec2f(.5)))*dim;
    let dist=min(boundary.x,boundary.y);
    let aa=clamp(px*.39,.001,.058);
    let joint=(1.-smoothstep(.002,.012+aa,dist))*nearMask;
    let lip=(1.-smoothstep(.007,.025+aa,dist))*nearMask;
    let variation=masonryBond(cell);
    var hue=mix(vec3f(.759,.714,.688),vec3f(1.093,1.062,1.025),variation);
    hue+=vec3f(-.062,.012,.103)*(masonryBond(cell+vec2f(18.))-.44);
    albedo*=mix(vec3f(.935),hue,nearMask);
    shade*=1.-.35*joint-.113*lip;
    bump+=.219*variation-.386*joint-.13*lip;
    fracture=joint;
  }
  if(!edge){
    let top=world.y;
    let soot=smoothstep(0.,.38,top+.94)*smoothstep(-.57,-.515,top);
    let capShadow=exp(-max(0.,-.54-top)*7.3)*step(top,-.537);
    let ledge=exp(-max(0.,-6.64-top)*9.7)*step(top,-6.635);
    let border=exp(-abs(arc-5.946)*13.)*step(-6.735,top);
    let streaks=smoothstep(.49,.818,stain+.195*(field.r-.5));
    let salt=smoothstep(.46,.78,weathering+stain*.12);
    let surf=1.-smoothstep(-9.66,-8.08,top+.543*(field.r-.5)+.386*topo+.27*(cloud-.5));
    let algae=smoothstep(.22,.94,surf)*smoothstep(.22,.67,stain+.37*cloud);
    let recess=under*(.35+.354*max(0.,-n.y));
    shade*=max(.25,1.-recess-.242*capShadow-.204*ledge);
    shade*=select(1.,1.-.245*border,arch);
    shade*=1.-.20*streaks*(.35+.65*exp(min(0.,top+.33)*.49));
    shade*=1.-.075*soot;
    albedo*=mix(vec3f(1.),vec3f(.62,.67,.68),surf);
    albedo*=mix(vec3f(1.),vec3f(.39,.61,.512),algae);
    albedo+=vec3f(.023,.033,.026)*salt*(1.-algae);
    if(wedge){shade*=1.-.185*reveal;}
  }else if(role>4.5){
    let dust=textureSample(stone,scan,world.xz*3.81).r-.5;
    let loam=smoothstep(.395,.69,field.r*.81+cloud*.31+.294*topo);
    albedo=mix(vec3f(.114,.068,.037),vec3f(.069,.089,.024),loam);
    albedo*=clamp(.78+.82*dust+.43*strata,.26,1.21);
    let gravel=smoothstep(.063,.212,dust-.452*topo);
    albedo+=vec3f(.11,.087,.065)*gravel;
    bump+=.62*dust+.19*gravel;
    shade*=.749+.263*smoothstep(.004,.027,world.y);
  }else{
    let lip=vec3f(.5)-abs(local);
    let dist=select(select(min(lip.x,lip.z),min(lip.z,lip.y),axes.x>axes.y),min(lip.x,lip.y),front);
    let chips=(1.-smoothstep(.014,.103,dist+topo*.123))*nearMask;
    let scuff=1.-smoothstep(0.,.231,world.y+.109*(field.r-.5));
    let moss=smoothstep(.47,.746,.312*cloud+.597*field.r+.293*strata)*scuff;
    let rust=exp(-abs(world.y-.568)*13.)*smoothstep(.28,.79,stain);
    shade*=1.-.27*scuff-.242*chips*(1.-weathering);
    shade*=1.-.256*smoothstep(.548,.71,world.y)*(1.-smoothstep(.718,.738,world.y));
    albedo*=mix(vec3f(1.),vec3f(.633,.783,.527),moss);
    albedo*=mix(vec3f(1.),vec3f(.846,.514,.296),rust);
    let oxide=exp(-abs(world.y-.476)*7.9)*smoothstep(.27,.623,stain+.21*topo);
    let wear=smoothstep(.14,.338,world.y);
    albedo*=mix(vec3f(1.),vec3f(.89,.76,.63),oxide*wear);
    shade*=1.-.176*exp(-abs(world.y-.714)*16.4)*wear;
    albedo+=vec3f(.074*chips*weathering);
    bump-=.23*chips*(1.-weathering);
  }
  let patina=clamp(1.+1.17*topo+.636*strata+.29*(field.r-.5),.523,1.352);
  albedo*=shade*patina*(1.-wet*(.143+.164*max(n.y,0.)));
  let rough=clamp(.852+.173*topo+.144*fracture-wet*(.19+.29*max(n.y,0.)),.28,1.);
  let delta=clamp(vec2f(dpdx(bump),dpdy(bump)),vec2f(-.224),vec2f(.224));
  let gradient=delta.x*dpdx(world)+delta.y*dpdy(world);
  let normal=normalize(n-gradient*(nearMask*.81/max(.003,px)));
  let tint=albedo/max(base,vec3f(.0001));
  return mat4x4f(vec4f(tint,rough),vec4f(normal,0.),vec4f(0.),vec4f(0.));
}`,[bond])

const enamel=wgslFn(`
fn bridgeRail(p:vec3f,local:vec3f,base:vec3f,n:vec3f,wet:f32,
              sheet:texture_2d<f32>,tile:sampler,stone:texture_2d<f32>,scan:sampler)->mat4x4f{
  let st=vec2f(p.x+.44*p.z,p.y-.624*p.z);
  let grit=textureSample(stone,scan,st*3.73).r-.5;
  let scale=textureSample(sheet,tile,st*vec2f(.67,1.51)).r;
  let exposure=clamp(.5+.5*n.y,0.,1.);
  let junction=abs(fract((p.x+2.)*.25)*4.-2.);
  let joint=1.-smoothstep(.142,.304,junction);
  let age=scale*.76+grit*.681+.094*exposure+.139*joint;
  let chip=smoothstep(.763,.853,age);
  let edge=smoothstep(.713,.77,age)*(1.-chip);
  var albedo=base;
  var glow=vec3f(0.);
  var rough=.193;
  var metal=.25;
  if(base.r>.77&&base.b<.121){
    let uv=local.xz;
    var prism=uv*8.;
    prism.x+=fract(floor(prism.y)*.5);
    let m=fract(prism)-vec2f(.5);
    let bead=mix(1.-smoothstep(.16,.535,length(m)),.385,smoothstep(.27,.94,fwidth(prism.x)));
    let rim=.58+.42*(1.-smoothstep(.769,.971,length(uv)));
    albedo*=rim*(.64+.48*bead);
    glow=rim*vec3f(.252,.074,.005)*(.43+.75*bead);
  }else{
    let oxide=mix(vec3f(.065,.025,.013),vec3f(.25,.115,.038),scale);
    albedo*=.806+.248*exposure+.196*grit;
    albedo=mix(albedo,oxide,chip)+vec3f(.086,.077,.057)*edge;
    albedo*=1.-.254*joint;
    rough=clamp(.334+.34*chip+.131*grit-.135*wet,.153,.85);
    metal=.219+.344*edge+.125*(1.-exposure);
  }
  let bump=.109*grit-.181*chip+.084*edge;
  let d1=dpdx(p);
  let d2=dpdy(p);
  let gradient=dpdx(bump)*d1+dpdy(bump)*d2;
  let normal=normalize(n-gradient/max(.001,max(length(d1),length(d2))));
  let tint=albedo/max(base,vec3f(.0001));
  return mat4x4f(vec4f(tint,rough),vec4f(normal,metal),vec4f(glow,0.),vec4f(0.));
}`)

function bridge(rail,u) {
  const m=new T.MeshStandardNodeMaterial()
  const instance=varyingProperty('vec3','vInstanceColor')
  const input=[positionWorld,positionGeometry,instance,normalWorldGeometry]
  const maps=[u.road.x,...u.sheet,...u.stone]
  surface(m,rail?enamel(...input,...maps):masonry(...input,attribute('stoneKind','float'),...maps))
  return m
}

// NodeMaterial applies the instance transform before positionNode. A tiny
// per-instance root stream keeps each plant moving as a single stalk, right
// down to the separately modelled oat husks, buds and petals.
const breeze=wgslFn(`
fn bendStalk(p:vec3f,root:vec2f,t:f32,wind:f32)->vec3f{
  let h=max(.0,p.y+.004);
  let phase=root.x*1.157+root.y*.742;
  let wave=.546*sin(phase+t*2.16)+.27*sin(root.x*2.58+t*3.58)
            +.23*sin(phase*3.07+t*6.23+h*2.7+(p.x-root.x)*8.);
  let lean=h*h*wind*(1.338+1.076*wave);
  var flow=vec3f(-lean,-lean*(.031+.212*wind),-.275*lean+.28*lean*wave);
  let side=sign(root.y);
  let excess=side*(p.z+flow.z)-(2.819+.187*smoothstep(.188,.342,h+flow.y));
  flow.z-=side*.5*(excess+sqrt(excess*excess+.00026));
  return p+flow;
}`)

const translucence=wgslFn(`
fn wildflower(detail:vec3f,n:vec3f,eye:vec3f,lightDir:vec3f,dew:f32)->vec3f {
  let part=detail.z;
  let st=detail.xy;
  let detailMask=1.-smoothstep(.17,.68,fwidth(st.x));
  let rib=exp(-abs(st.x)*24.);
  let vein=cos(48.*(st.y-abs(st.x)*(.154-.048*st.y))+.7*sin(st.y*18.));
  let leaf=1.-step(2.5,part);
  let petal=step(2.5,part)*(1.-step(3.5,part));
  var line=step(.5,part)*leaf*(rib*.372+.091*vein-.04);
  line+=step(1.5,part)*leaf*(.092*step(.85,abs(st.x))+.085*cos(8.5*st.x-4.*st.y));
  line+=petal*.088*cos(15.31*st.x+2.6*st.y)*st.y;
  line+=step(3.5,part)*(1.-step(4.5,part))*.113*sin(st.x*32.)*cos(st.y*32.);
  let normal=select(-n,n,dot(n,eye)>0.);
  let through=max(0.,-dot(normal,lightDir));
  let forward=pow(max(0.,-dot(eye,lightDir)),3.);
  let transmission=(.104+.49*through+.36*forward)*(.77+.56*petal+.25*st.y);
  let glint=pow(max(0.,dot(normal,normalize(eye+lightDir))),25.)*(.014+.077*dew);
  return vec3f((1.+detailMask*line)*(1.-.231*dew),transmission,glint);
}`)

function meadow(u){
  const m=new T.MeshLambertNodeMaterial()
  m.vertexColors=true
  m.side=T.DoubleSide
  m.positionNode=breeze(positionLocal,attribute('plantRoot','vec2'),u.road.z,u.light.y)
  const eye=cameraPosition.sub(positionWorld).normalize()
  const data=translucence(attribute('plant','vec3'),normalWorldGeometry,eye,u.sun,u.road.x).toVar()
  m.colorNode=vec3(data.x)
  m.emissiveNode=u.tint.mul(diffuseColor.rgb.mul(data.y).add(data.z))
  return m
}

function rootStream(mesh) {
  const transforms=mesh.instanceMatrix
  const root=new T.InstancedBufferAttribute(new Float32Array(transforms.count*2),2)
  root.setUsage(T.DynamicDrawUsage)
  mesh.geometry.setAttribute('plantRoot',root)
  let version=-1
  return ()=>{
    if(!mesh.visible || version===transforms.version)return
    const a=transforms.array
    for(let i=0;i<mesh.count;i++) root.setXY(i,a[i*16+12],a[i*16+14])
    root.needsUpdate=true
    version=transforms.version
  }
}
