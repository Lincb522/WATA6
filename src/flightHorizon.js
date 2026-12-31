// One geocentric projection for pad, coast, orbital manoeuvres and landing.
// The visible shell is only a raster carrier. All distances in the shader
// are derived from the actual eye altitude, not the compressed scene graph.
import * as T from 'three'
import {clamp,mix,seedRandom,smooth} from './model.js'
import {scans,requestOrbitalMaps} from './media.js'
import {radius} from './spacePhysics.js'

export function missionEarth(d){
 if(!d||d.region!=='orbit')return null
 return d.launch||d.returnFlight||(!d.survey&&!d.astrolabe?.target&&d.orbital)||null
}

// Independent scales for local relief, cloud filaments, and their gradients.
// One small tileable texture, generated once and mipmapped for grazing views.
function relief(){
 const n=512,rnd=seedRandom(31124),a=new Float32Array(n*n),data=new Uint8Array(n*n*4)
 for(let m=4;m<=n;m*=2){
   const noise=Float32Array.from({length:m*m},()=>rnd()-.5)
   for(let y=0,i=0;y<n;y++){
     const v=y*m/n,j=Math.floor(v),b=(j+1)%m,p=smooth(0,1,v-j)
     for(let x=0;x<n;x++,i++){
       const u=x*m/n,c=Math.floor(u),d=(c+1)%m,q=smooth(0,1,u-c)
       a[i]+=mix(mix(noise[j*m+c],noise[j*m+d],q),mix(noise[b*m+c],noise[b*m+d],q),p)*(4/m)**.51
     }
   }
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   const dx=a[y*n+(x+1)%n]-a[y*n+(x+n-1)%n],dz=a[((y+2)%n)*n+x]-a[((y+n-2)%n)*n+x]
   data.set([255*clamp(.5+.77*a[i]),255*clamp(.5+2.5*dx),255*clamp(.5+1.9*dz),255],i*4)
 }
 const map=new T.DataTexture(data,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}

// Shared GLSL/WGSL body. Solve |eye + t ray|² = 1 in Earth radii using
// the conjugate root at low height. No near-surface sphere tessellation,
// inside-out atmosphere, depth precision fight, or altitude-triggered swap.
export const flightRadiance=`
 vec3 dir=normalize(radial);
 float h=observer.x;
 float q=h/${radius}.;
 float r=1.+q;
 float c=q*(2.+q);
 float b=-r*dir.y;
 float dip=sqrt(c)/r;
 float edge=dir.y+dip;
 float shellDist=c/max(.000001,b+sqrt(max(0.,b*b-c)));
 float reach=min(sqrt(c),shellDist);
 vec3 normal=normalize(vec3(0.,r,0.)+dir*reach);
 float mu=clamp(dot(normal,-dir),0.,1.);
 float south=normal.z;
 float up=normal.y;
 float polar=up*sin(observer.z)-south*cos(observer.z);
 float axisPlane=up*cos(observer.z)+south*sin(observer.z);
 float lon=observer.y+atan(normal.x,axisPlane);
 vec2 st=vec2(.5+lon*.159154943,.5+asin(clamp(polar,-1.,1.))*.318309886);
 vec2 km=normal.xz*6371.+site.xy;
 vec2 wind=vec2(.00008,.000015)*observer.w;
 vec3 large=readEarth(noiseMap,km/146.+.23).rgb;
 vec3 hills=readEarth(noiseMap,km/21.+large.r*.081).rgb;
 vec3 ridges=readEarth(noiseMap,km/3.95+hills.r*.085).rgb;
 float slope=dot(vec3(large.b,hills.b,ridges.b)-.5,vec3(.56,.64,.4));
 float green=smoothstep(.3,.84,.46*large.r+.37*hills.r+.17*ridges.r);
 float dry=site.w;
 vec3 loam=mix(vec3(.24,.173,.089),vec3(.056,.139,.074),green);
 vec3 basin=mix(loam,vec3(.27,.209,.135)*(.59+.51*hills.r+.31*large.r),dry);
 vec3 ground=basin*max(.25,1.+slope+.14*(ridges.r-.5));
 float widening=smoothstep(1.,34.,abs(km.x));
 float coast=.081+widening*(5.1*(hills.r-.5)+21.*(large.r-.5))+1.2*(ridges.r-.5);
 float shore=mix(km.y-coast,site.z,step(.5,abs(site.z)));
 float sea=smoothstep(-.12,.15,shore);
 vec3 bay=mix(vec3(.018,.196,.226),vec3(.006,.054,.113),smoothstep(0.,6.,shore));
 vec3 apron=mix(ground,bay*(.68+.52*large.r+.19*hills.r),sea);
 vec3 base=mix(readEarth(fallback,st).rgb,readEarth(land,st).rgb,loaded.x);
 float ocean=smoothstep(.002,.048,base.b-1.06*max(base.g,base.r));
 vec3 oceanLight=vec3(.001,.019,.071)+base*vec3(.14,.73,.65);
 vec3 marble=mix(base*vec3(1.38,1.31,1.25)*(.91+.18*hills.r+.13*slope),oceanLight,ocean);
 float high=smoothstep(7500.,54000.,h+length(km)*108.);
 vec3 surface=mix(apron,marble,high);
 float sunward=clamp(dot(dir,sun),0.,1.);
 float incidence=dot(normal,sun);
 float day=smoothstep(-.12,.09,incidence);
 float light=pow(max(0.,incidence),.56);
 vec3 bounce=normalize(sun-dir+vec3(.00001));
 float shine=pow(max(0.,dot(bounce,normal)),96.)*mix(sea,ocean,high);
 vec2 waveUV=km*vec2(.34,1.49)+wind*.71;
 vec3 wave=readEarth(noiseMap,waveUV+.045*ridges.gb).rgb;
 float sparkle=clamp(.28+.67*wave.b+.34*wave.r+.61*(hills.r-.5),.18,1.15);
 vec3 sunlit=surface*mix(1.15,.43+1.58*light,high)+vec3(1.,.868,.659)*shine*sparkle*.57;
 float urban=readEarth(cities,st).r*loaded.z;
 vec3 nightside=vec3(.001,.003,.011)+surface*.04+urban*vec3(2.5,1.48,.53);
 vec3 crust=mix(nightside,sunlit,day);
 // Advect an Earth-fixed satellite cloud field with smaller turbulent
 // structures. The close 3D cloud pass remains in front of this deck.
 vec2 flow=st+vec2(.16,.003)+wind*.12;
 vec2 cell=vec2(st.x*104.,st.y*52.)+wind;
 vec3 filaments=readEarth(noiseMap,cell*3.28).rgb;
 vec3 tuft=readEarth(noiseMap,cell*16.3+filaments.r*.091).rgb;
 float haze=readEarth(noiseMap,cell+filaments.r*.065).r;
 float survey=readEarth(vapour,flow).r;
 float coverage=mix(.33*haze,survey,loaded.y);
 float bank=coverage*(.62+.73*filaments.r+.53*tuft.r)+.34*haze+.32*filaments.r+.22*tuft.r;
 float density=smoothstep(.465,1.13,bank);
 float shadow=readEarth(vapour,flow+vec2(-.00014,.00046)).r*loaded.y;
 float veil=smoothstep(5750.,21300.,h+length(km)*71.)*loaded.w;
 float frost=clamp(.76+.31*density+.24*(survey-shadow)+.43*(tuft.b-.5)+.31*(filaments.b-.5),.36,1.45);
 vec3 cloud=mix(vec3(.015,.03,.069),vec3(.845,.931,1.)*(.62+.95*light),day)*frost;
 vec3 terrain=mix(crust*(1.-.43*shadow*veil),cloud,veil*density*.95);
 // Optical columns for the view ray above/below the geometric tangent.
 // Tangent altitude is evaluated on a sphere, independent of FOV or bank.
 float rare=smoothstep(6000.,52000.,h);
 float tangent=max(0.,(r*sqrt(max(0.,1.-pow(max(0.,-dir.y),2.)))-1.)*6371.);
 float horizon=exp(-max(0.,edge)*(6.9+rare*36.));
 float sunGlow=pow(sunward,12.);
 float mie=pow(sunward,320.);
 float airMass=exp(-h/9250.);
 float blue=exp(-tangent/9.7);
 float rim=mix(horizon,blue,rare);
 float trans=exp(-mu*(4.7+rare*6.8));
 vec3 bright=vec3(.56,.787,1.04)+vec3(1.,.76,.53)*sunGlow*.26;
 vec3 band=mix(bright,vec3(.175,.51,1.28)*(.45+.55*day),rare);
 vec3 skyline=band+rare*vec3(.26,.36,.35)*exp(-tangent/2.);
 vec3 air=vec3(.032,.201,.537)*airMass*(.64+.74*sunGlow)+vec3(.21,.13,.072)*sunGlow*airMass;
 vec3 solar=vec3(1.1,.88,.58)*(sunGlow*.47+mie*1.67+pow(sunward,3000.)*3.3)*airMass;
 float disk=smoothstep(.99981,.99987,sunward);
 vec3 sunny=air+solar+vec3(5.6,4.65,3.43)*disk;
 vec3 sky=mix(sunny,skyline,rim);
 float alpha=mix(1.,smoothstep(.001,.38,blue),smoothstep(21900.,54500.,h));
 float grazing=pow(1.-mu,2.8);
 vec3 scatter=mix(vec3(.092,.227,.414),vec3(.009,.057,.142),rare);
 vec3 tinted=terrain*(1.-.45*grazing)+scatter*(.31+.58*grazing)*(.43+.57*day);
 vec3 lower=mix(tinted,skyline,trans);
 float inner=1.-smoothstep(-.00078,.00078,edge);
 return vec4(mix(sky,lower,inner),mix(alpha,1.,inner));
`

function glHorizon(maps,u){
 const uniforms={}
 for(const [key,m] of Object.entries({...u,...maps}))uniforms[key]={value:m}
 const material=new T.ShaderMaterial({
   uniforms,fog:false,
   vertexShader:`varying vec3 radial;
   void main(){radial=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 radial;
   uniform vec4 observer,site;
   uniform vec3 sun;uniform vec4 loaded;
   uniform sampler2D fallback,land,vapour,cities,noiseMap;
   vec4 readEarth(sampler2D tex,vec2 p){return texture2D(tex,p);}
   void main(){${flightRadiance.replace('return vec4(','gl_FragColor=vec4(')}
   #include <colorspace_fragment>
   }`
 })
 return {material,set:(key,map)=>{uniforms[key].value=map}}
}

export function flightHorizon(scene,gpuEarth){
 const fallback=scans.earth.clone()
 fallback.colorSpace=T.SRGBColorSpace;fallback.needsUpdate=true
 // A separate initial UUID per texture prevents TSL coalescing uniform slots
 // when the GPU pipeline compiles before the high resolution images arrive.
 function empty(){
   const map=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
   map.wrapS=T.RepeatWrapping;map.needsUpdate=true
   return map
 }
 const maps={fallback,land:empty(),vapour:empty(),cities:empty(),noiseMap:relief()}
 const u={observer:new T.Vector4(),site:new T.Vector4(),loaded:new T.Vector4(),sun:new T.Vector3()}
 const {material,set}=(gpuEarth?.flight||glHorizon)(maps,u,flightRadiance)
 Object.assign(material,{name:'Flight • atmosphere and Earth',side:T.BackSide,transparent:true,depthWrite:false})
 const sky=new T.Mesh(new T.SphereGeometry(16500,44,28),material)
 sky.name='Flight / Earth';sky.visible=false;sky.renderOrder=-48;sky.frustumCulled=false
 scene.add(sky)
 const ready=[Infinity,Infinity,Infinity]
 let requested=false
 sky.onBeforeRender=renderer=>{
   if(requested)return
   requested=true
   requestOrbitalMaps(renderer).forEach((promise,i)=>promise.then(map=>{
     if(!map)return
     const key=['land','vapour','cities'][i]
     set(key,map)
     maps[key].dispose()
     maps[key]=map
     ready[i]=performance.now()
   }))
 }
 return (d,cam,sun,altitude,amount=100)=>{
   const f=missionEarth(d)
   sky.visible=!!f
   if(!f)return
   sky.position.copy(cam.position)
   u.sun.copy(sun)
   // The crewed rocket and its recovery field share the inland ground
   // frame. Keep a fixed site origin throughout the mission to avoid
   // displacing the Earth texture during ascent or reentry.
   const inland=d.id==='rocket'
   u.observer.set(Math.max(.25,altitude),(inland?1.7501:1.912)+(f.longitude||0),
     (inland?.7146:.3185)+(f.latitude||0),f.elapsed??d.t)
   const ocean=d.returnFlight&&f.type==='chute'&&d.id!=='rocket'
   const airfield=d.returnFlight&&f.type==='wing'
   u.site.set(cam.position.x*.001,cam.position.z*.001,inland?-15:d.launch?0:ocean?15:-15,inland?1:airfield?.36:0)
   u.loaded.w=smooth(0,40,amount)*mix(.79,1,clamp(amount/100))
   const now=performance.now()
   for(let i=0;i<3;i++)u.loaded.setComponent(i,smooth(0,1050,now-ready[i]))
 }
}
