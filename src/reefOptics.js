// The same optical path feeds WGSL and GLSL. All texture reads inside a
// variable-length ray path use explicit levels, including on mobile GPUs.
// Rays are in metres, air above -10 m and salt water below it.
const syntax=(source,gpu)=>{
 if(!gpu)return source
 return source
   .replace(/\b(?:float|vec[234]) (\w+)=/g,'var $1=')
   .replace(/\bvec([234])\(/g,'vec$1f(')
   .replace('for(int fishIndex','for(var fishIndex')
   .replace('float(fishIndex)','f32(fishIndex)')
   .replace(/textureLod\(bay,/g,'textureSampleLevel(bay,baySampler,')
   .replace(/textureLod\(reef,/g,'textureSampleLevel(reef,reefSampler,')
   .replace(/textureLod\(benthic,/g,'textureSampleLevel(benthic,bedSampler,')
}
export function seafloorRay(gpu=false){
 return syntax(`
  // A 4 m bathymetry chart is shared with the triangle renderer. In the
  // separate coast ride only, reconstruct a shelf from its shoreline SDF.
  vec2 uvChart=(p+vec2(3584.,2880.))/vec2(7168.,6144.);
  vec2 limits=abs(uvChart-vec2(.5));
  float usingChart=islands*below(max(limits.x,limits.y),.493,.498);
  vec2 measured=textureLod(bay,uvChart,0.).ba;
  float shoalDistance=.78+C.x*(.121+.0062*C.x);
  float ridge=3.13+.168*abs(p.y);
  float coastDepth=1.037*min(shoalDistance,ridge)-.67*pow(max(0.,1.-.37*abs(shoalDistance-ridge)),2.);
  float datum=mix(mix(coastDepth,32.,islands),measured.x*32.,usingChart);
  float turbidity=clamp(.5*rain+.37*storm+.094*cover,0.,1.);
  float clearSea=below(datum,6.,20.)*(1.-turbidity);
  vec2 bendNormal=primary*(.93-.29*clearSea)+(.63-.45*clearSea)*ripples+(.074+.201*rain)*cap.xy;
  vec3 ray=refract(-view,normalize(vec3(-bendNormal.x,1.,-bendNormal.y)),.7502);
  vec2 descent=ray.xz/max(.47,-ray.y);
  float surfaceLift=wp.y+10.;
  float depth=max(.04,datum+surfaceLift);
  vec2 first=p+descent*depth;
  vec2 projected=(first+vec2(3584.,2880.))/vec2(7168.,6144.);
  float second=32.*textureLod(bay,projected,0.).b;
  // Bound a first estimate on the far side of an escarpment. Otherwise
  // a ripple on a grazing ray can alternate between land and deep water.
  float reachLimit=max(1.4,.48*datum);
  depth=max(.06,depth+clamp(second-datum,-reachLimit,reachLimit)*usingChart*.84);
  vec2 bed=p+descent*depth;

  float reliefMip=clamp(log2(max(1.,radius*11.55))+.54*rain,.0,5.4);
  vec4 geology=textureLod(benthic,bed*.0073+vec2(.145),max(0.,reliefMip-3.1));
  vec2 strata=textureLod(benthic,rot*bed*.019+geology.ag*.153,max(0.,reliefMip-1.3)).ga;
  float stone=smoothstep(.394,.686,.58*geology.g+.28*strata.x+.19*strata.y);
  vec2 warp=(strata-vec2(.5))*.04+(geology.ag-vec2(.5))*.226;
  vec2 reefUV=bed/30.+warp;
  vec4 garden=textureLod(reef,reefUV,reliefMip);
  // Trace a second scale of patch reef across the raised terraces.
  // A height lookup parallax-corrects the view of coral above the sand.
  float shoalHabitat=smoothstep(.43,1.61,depth)*below(depth,15.,27.);
  float relief=min(depth*.61,1.315*garden.a*shoalHabitat);
  bed-=descent*relief*.84;
  depth-=relief*.84;
  reefUV=bed/30.+warp;
  garden=textureLod(reef,reefUV,reliefMip);
  vec4 bankRock=textureLod(reef,rot*bed*.0171+geology.ga*.156,max(.0,reliefMip-.82));
  float shallow=exp(-.091*depth);
  float illum=max(.02,1.-.46*cover-.23*rain-.084*dusk)*(1.-.95*night);
 `,gpu)
}
export function seafloorLight(gpu=false){
 return syntax(`
  // Single scattering in shallow water. Red is absorbed faster than
  // green or blue, along both the incident shaft and the return path.
  vec3 shaft=refract(-sun,vec3(0.,1.,0.),.7502);
  float optical=depth*(1./max(.49,-ray.y)+1./max(.47,-shaft.y));
  vec3 absorption=vec3(.178,.058,.047)+turbidity*vec3(.193,.176,.148);
  vec3 trans=exp(-optical*absorption);
  vec3 deep=mix(vec3(.0017,.056,.127),vec3(.003,.092,.193),geology.a);
  vec3 upwelling=deep+shallow*vec3(.005,.347,.347);
  vec4 grit=textureLod(benthic,bed*.149+.063*strata,reliefMip+.36);
  float dunes=sin(13.3*dot(bed,vec2(.382,.924))+14.6*grit.a+9.14*strata.x);
  float rippleShade=1.+.067*dunes*below(radius,.012,.122)+.29*(grit.g-.49);
  vec3 sand=vec3(.95,.875,.692)*rippleShade*(.91+.197*strata.x);
  float colony=shoalHabitat*(.25+.75*stone);
  vec3 pigment=garden.rgb*vec3(1.12,1.08,1.13);
  float polyp=smoothstep(.165,.39,garden.r-garden.g)*smoothstep(.07,.22,garden.a);
  pigment+=polyp*vec3(.79,.095,.042);
  vec3 floorColor=mix(sand,pigment,colony);
  float heads=clamp(2.81*bankRock.a+.38*stone,.0,.86)*shoalHabitat*(.58+.42*stone);
  floorColor=mix(floorColor,bankRock.rgb,heads);
  float habitat=max(garden.a,bankRock.a*heads);
  floorColor*=1.-.22*stone*shoalHabitat;
  // Two independently advected caustic sheets. Bending uses the wave
  // slopes at the surface entry point, not screen-space coordinates.
  vec2 caustic=(bed+shaft.xz*(depth/shaft.y))*.147;
  vec2 bend=.019*(A.xy+rot*B.xy)+.157*strata+.008*primary;
  float beamMip=clamp(log2(max(1.,radius*24.))+.05*depth,.0,5.5);
  vec4 cu=textureLod(benthic,caustic+drift*.052+bend,beamMip);
  vec4 cv=textureLod(benthic,rot*caustic*1.22-drift*.041-bend*.61,beamMip);
  float focus=cu.r+cv.r;
  float filaments=max(cu.b,cv.b);
  float irradiance=(focus-.495)*1.34+.41*(filaments-.244);
  float beams=irradiance*beam*below(depth,5.,17.)*below(radius,.05,.49);
  // Intersect the inverse light ray with the hull at the waterline. Its
  // dimensions come from the active boat, so a kayak shades a narrow strip
  // while a liner eclipses an entire caustic patch. The contact term stays
  // under the keel as the projected shadow moves over the seabed.
  float umbra=0.;
  float contact=0.;
  if(hullSize.y>.0){
    vec2 atHull=bed+shaft.xz*(depth/shaft.y)-riderTrail.xy;
    vec2 localHull=vec2(dot(atHull,forwardWake),dot(atHull,sideWake));
    vec2 profile=vec2(.49,.493)*hullSize;
    vec2 normalizedHull=localHull/profile;
    float taper=.59+.46*below(abs(normalizedHull.x),.46,1.09);
    normalizedHull.y/=taper;
    float penumbra=.21+depth*.076/profile.y;
    umbra=below(length(normalizedHull),1.-min(.77,penumbra),1.+penumbra)*below(depth,6.,17.);
    vec2 keel=behindR/(profile+vec2(.19,.089));
    contact=below(length(keel),.70,1.42);
  }
  vec3 floorLight=floorColor*trans*(.227+.805*beam)*max(.26,1.+beams);
  floorLight*=1.-.78*umbra*beam;
  floorLight+=vec3(.086,.145,.13)*max(.0,beams-.34)*shallow;
  vec3 volume=upwelling*(vec3(1.)-trans)*(1.-.25*habitat*shallow);
  volume*=.753+.247*beam-.389*shade*(1.-.56*cover);
  volume+=floorLight;
  volume*=1.-contact*.47-.12*umbra*beam;
  // Small shoals of surface feeders. Intersect the refracted ray with a
  // second stratum 1.1 m below the swells. A repeating, current-driven
  // grid only assigns schools; strokes and tail phase differ per fish.
  if(radius<.081 && depth>1.5 && dist<55. && depth<23.){
    vec2 current=vec2(.82,.572);
    vec2 crossFlow=vec2(-current.y,current.x);
    vec2 feeding=p+descent*(1.14+surfaceLift);
    vec2 oceanGrid=vec2(dot(current,feeding),dot(crossFlow,feeding))-vec2(t*.88,0.);
    vec2 pitch=vec2(17.,11.);
    vec2 tile=floor(oceanGrid/pitch);
    vec2 offset=fract(oceanGrid/pitch)-vec2(.5);
    vec4 randomFish=textureLod(benthic,(tile+vec2(.5))/256.,0.);
    float driftPhase=randomFish.g*8.1;
    vec2 q=offset*pitch-vec2(1.2*sin(t*.27+driftPhase),1.07*sin(t*.6+driftPhase));
    if(abs(q.x)<4. && abs(q.y)<2.7){
      float aa=.016+radius*.99;
      float groupFade=below(depth,11.,23.)*below(dist,21.,55.)*below(radius,.035,.081)*smoothstep(1.5,2.16,depth);
      float fleck=0.;
      float scaleFlash=0.;
      for(int fishIndex=0;fishIndex<8;fishIndex++){
        float j=float(fishIndex);
        float phi=j*8.41+driftPhase;
        float wander=.16*sin(t*.7+phi);
        vec2 fish=q-vec2(.83*(fract(j*.753)*7.-3.)+wander,1.37*sin(phi)+wander+.12*sin(t+phi));
        float size=.13+.13*fract(j*.37+randomFish.g);
        float s=fish.x/size;
        float flick=sin(t*(8.2+.33*j)+phi+1.42*s);
        float d=abs(fish.y-size*(.13*flick-.22*s*cos(.6*t+driftPhase)))/size;
        float torso=length(vec2(s,d*2.86))-.96;
        float fork=max(max(-1.51-s,s+.79),d-.07-.43*max(.0,-s-.88));
        float ink=below(min(torso*.48,fork)*size,-aa,aa);
        fleck=max(fleck,ink);
        scaleFlash=max(scaleFlash,ink*smoothstep(.43,.99,flick)*below(abs(s-.16),.11,.46));
      }
      volume*=1.-.68*fleck*groupFade;
      volume+=beam*vec3(.146,.213,.172)*scaleFlash*groupFade;
    }
  }
  volume*=mix(vec3(1.),vec3(.71,.75,.847),dusk);
  volume=mix(volume,vec3(.022,.089,.128)+shallow*vec3(.061,.15,.136),cover*.43);
  volume*=(.232+.749*illum)*mix(vec3(1.),vec3(.141,.223,.487),night)*coastAO;
 `,gpu)
}
export function seaTransparency(gpu=false){
 return syntax(`
  // The refracted substrate above supplies most of the transmission.
  // Leave a smaller, depth-tested fraction for real immersed geometry
  // such as mooring posts, hulls, rocks and wading feet. The open sea
  // has no receiver geometry and must never reveal the sky below it.
  float through=measured.y*usingChart*below(datum,5.,11.)*(1.-reflWeight);
  through*=below(dist,32.,112.)*smoothstep(.075,.49,view.y)*(1.-clamp(foam,0.,1.));
  float alpha=1.-.212*through*illum*(1.-turbidity);
 `,gpu)
}
