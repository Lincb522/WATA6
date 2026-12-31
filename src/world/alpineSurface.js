// The native renderer and WebGL use the same material equations. Declarations
// and sampler bindings are the only differences in this shader subset.
export function alpineKernel(gpu){
 const surface=`
  vec4 survey=texture2D(field,grid.xy);
  vec2 border=min(grid.xy,vec2(1.)-grid.xy);
  vec2 slope=survey.rg*2.-vec2(1.);
  vec3 measured=vec3(slope.x,sqrt(max(.001,1.-dot(slope,slope))),slope.y);
  // A zeroed neighbour represents a missing DEM tile, not a steep wall.
  // Use mesh normals on the levelled city and runway aprons; the survey
  // reflects the unmodified mountain and can carry an obsolete shadow.
  float valid=smoothstep(.22,.55,max(length(survey.rg),survey.b));
  float grade=clamp(1.-facing.y,0.,1.);
  float graded=1.-(1.-smoothstep(.00001,.0022,grade))*smoothstep(.002,.028,1.-measured.y);
  float coverage=smoothstep(.001,.061,min(border.x,border.y))*valid*graded;
  vec3 n=normalize(mix(facing,measured,coverage));
  float concavity=mix(0.,survey.b-.5,coverage);
  float direct=mix(1.,survey.a,coverage);
  float rangeM=length(eye-world);
  float elevation=world.y;
  vec3 p=vec3(site.x,elevation,site.y);
  vec3 weights=n*n*n*n;
  vec3 blend=weights/max(.001,weights.x+weights.y+weights.z);
  // Oriented fault planes. The long vertical features stay at metre
  // scales on near-vertical walls and fade into moraine on shallow ground.
  // Absolute coordinates survive origin changes. Deform the bedrock chart
  // before sampling it so adjacent valleys never share the same ridges.
  vec2 valley=site+climate.yz;
  vec2 diagonal=vec2(.806*valley.x+.592*valley.y,.806*valley.y-.592*valley.x);
  vec3 landform=texture2D(folds,valley/35672.).rgb;
  vec3 watershed=texture2D(folds,diagonal/48501.+vec2(.227,.373)).rgb;
  vec2 bend=vec2(landform.b,watershed.b)-vec2(.51);
  vec3 stand=texture2D(folds,diagonal/12637.+.084*bend).rgb;
  vec3 copse=texture2D(folds,valley/8419.-.088*bend.yx).rgb;
  vec2 draw=vec2(stand.b,copse.b)-vec2(.51);
  vec2 contour=1360.*bend+369.*draw;
  vec2 bed=vec2(p.x+.25*p.z,p.z-.125*p.x)+contour;
  vec3 strata=texture2D(folds,bed/2048.).rgb;
  vec2 warp=(strata.rg-vec2(.5))*.089+draw*.187+bend*.706;
  vec2 a=vec2(p.z+.086*p.y,p.y+.1875*p.z)/512.;
  vec2 b=bed/512.;
  vec2 c=vec2(p.x-.092*p.y,p.y-.125*p.x)/512.;
  vec3 fissures=texture2D(folds,a+warp).rgb*blend.x+
    texture2D(folds,b+warp).rgb*blend.y+texture2D(folds,c+warp).rgb*blend.z;
  vec3 faults=texture2D(folds,a*4.+warp.yx).rgb*blend.x+
    texture2D(folds,b*4.+warp.yx).rgb*blend.y+texture2D(folds,c*4.+warp.yx).rgb*blend.z;
  float scaleRock=dot(blend,vec3(texture2D(scan,a*2.).r,texture2D(scan,b*2.).r,texture2D(scan,c*2.).r));
  float closeRock=dot(blend,vec3(texture2D(scan,a*64.).r,texture2D(scan,b*64.).r,texture2D(scan,c*64.).r));
  float gravel=texture2D(folds,site/2.).r+.098;
  float nearMix=1.-smoothstep(32.,220.,rangeM);
  float grain=scaleRock-.5+(closeRock-.5)*nearMix;
  float stratum=strata.r-.5+.19*draw.x-.145*draw.y;
  float crag=fissures.r-.5+.09*draw.y;
  float rubble=faults.r-.5;
  float joints=.49*fissures.g+.32*faults.g+.19*strata.g;
  // Tributary chutes cut down the fall line. Stretch joint detail in
  // elevation only; two projections meet gradually around a buttress.
  vec2 cutUV=vec2(1.75,.293);
  float lateral=n.x*n.x/(n.x*n.x+n.z*n.z+.0001);
  vec2 gully=mix(texture2D(folds,cutUV*c+warp).rg,texture2D(folds,cutUV*a+warp).rg,lateral);
  float chute=clamp((.48-gully.x)*1.61+(.52-gully.y)*.53,-.65,.84);
  float pocket=.63*stratum+.66*crag+.45*rubble+.63*grain;
  float rise=1.-n.y;
  float rockFace=smoothstep(.028,.37,rise);
  // Snow collects in gullies and on shelves, revealing strata on convex
  // wind-scoured ribs. All masks are evaluated per fragment.
  float cold=clamp((elevation-grid.z)/1024.,-.45,1.2);
  float drift=clamp(concavity*1.76,-.31,.32)-.265*n.z-.06*n.x;
  float runnel=rockFace*(chute+.94*concavity);
  // Stepped bands of broken bedding. Erosion follows the local fall
  // line, leaving intermittent snow on recessed shelves.
  vec2 layerUV=vec2(.5,3.);
  vec2 layer=mix(texture2D(folds,c*layerUV+warp).rg,texture2D(folds,a*layerUV+warp).rg,lateral);
  float seam=rockFace*clamp(.64*(layer.x-.5)+.49*(layer.y-.55),-.47,.47);
  float ice=cold-.579-.54*rise+.36*drift+.57*pocket+.57*runnel-.19*seam;
  float ledge=n.y-.857+.071*min(1.,cold)+.105*drift+.41*pocket+.4*(joints-.52)+.32*runnel-.135*seam;
  float shelter=min(ice,ledge*1.94+.1);
  float edge=max(.013,.24*fwidth(shelter));
  float snow=smoothstep(-edge-.017,edge+.017,shelter);
  float latitude=24.955-valley.y/110900.;
  float longitude=86.9253+valley.x/97800.;
  float inland=smoothstep(29.,44.,latitude)*(1.-smoothstep(91.,119.,longitude));
  float thermal=elevation+max(0.,latitude-29.)*79.+161.*n.z;
  float treeline=1.-smoothstep(2870.,4370.,thermal+920.*draw.y+536.*bend.x);
  float moss=smoothstep(0.,1500.,elevation)*treeline*(1.-.80*inland)*(1.-rockFace);
  float pits=clamp(.54+.96*(joints-.45)+.42*rubble+.59*grain,.08,1.);
  float mica=clamp(.97+.49*stratum+.82*crag+.71*rubble+1.06*grain+nearMix*.4*(gravel-.5),.19,1.8);
  vec3 sandstone=mix(vec3(.141,.136,.127),vec3(.268,.194,.142),clamp(.52+.88*bend.x+.62*draw.y,0.,1.));
  vec3 earth=mix(sandstone,vec3(.135,.135,.15),rockFace);
  vec3 dryRock=mix(earth,vec3(.075,.119,.054),moss)*mica*(.20+pits*1.24)*clamp(1.-.78*runnel+.38*rockFace,.45,1.65);
  float iceShade=clamp(.90+.31*crag+.18*rubble+.26*grain+.28*(joints-.55)-.088*runnel,.49,1.12);
  vec3 iceColor=mix(vec3(.60,.78,.98),vec3(.89,.942,.995),smoothstep(-.07,.3,shelter))*iceShade;
  float skyLight=(1.-smoothstep(.09,.51,concavity)*.41)*(.72+.28*n.y);
  float sunlit=mix(.56,1.,direct);
  vec3 light=mix(vec3(.67,.84,1.14),vec3(1.),direct);
  float grainShadow=clamp(.99+.70*(pits-.5)-.71*runnel+.67*crag+seam,.29,1.48);
  // Temperature, rain shadow and drainage vary smoothly across regions.
  // The river course is aligned with the flight corridor, then eroded
  // at successively smaller scales down to its gravel bars.
  float north=-valley.y;
  float basin=smoothstep(4100.,5400.,north)*(1.-smoothstep(199000.,218000.,north));
  float oxbow=6010.+1810.*sin(north*.00033)+720.*sin(north*.00093)+155.*sin(north*.003);
  float thalweg=oxbow-1610.*bend.y-534.*draw.y;
  // Keep both braids outside the surveyed towns' eastern buffer.
  float span=thalweg-3890.;
  float bedAxis=3890.+.5*(span+sqrt(span*span+249000.));
  float meander=valley.x-bedAxis+141.*stratum+54.*crag;
  float channel=abs(meander);
  float braid=abs(meander+min(bedAxis-3290.,693.*sin(north*.0011+draw.x*3.)+327.*draw.x+88.*stratum));
  float waterWidth=clamp(309.+405.*draw.x+198.*bend.x+109.*sin(north*.00077),142.,559.);
  float stream=min(channel-waterWidth,braid-89.);
  float bankPixel=min(131.,.51*fwidth(stream));
  float wetland=basin*(1.-smoothstep(-9.,97.+102.*stand.b+bankPixel,stream));
  float river=basin*(1.-smoothstep(-8.-bankPixel,7.+bankPixel,stream));
  float floodplain=basin*(1.-smoothstep(197.,1680.+1803.*bend.x,stream));
  vec3 climateBand=texture2D(folds,diagonal/736427.+.028*bend).rgb;
  vec3 cloudBank=texture2D(folds,valley/122583.+.11*draw).rgb;
  float rainfall=clamp(.71-.67*inland+.65*(climateBand.b-.5)+.46*bend.y+.37*draw.x+.23*floodplain,.02,1.);
  float rough=clamp(.54*stratum+.25*crag+.43*grain+.24*rubble,-.45,.46);
  float moisture=clamp(rainfall+.64*draw.y+.54*concavity-.16*n.z+.31*rough,0.,1.);
  // Two separately oriented catchments use a smooth local divide.
  // The canopy obscures their edges and follows hollows up the slopes.
  vec2 irrigated=valley+.82*contour+73.*draw.yx;
  vec2 terraces=diagonal+764.*bend.yx-264.*draw;
  float plotA=texture2D(folds,irrigated/vec2(4349.,3173.)).a;
  float plotB=texture2D(folds,terraces/vec2(2527.,3647.)).a;
  float parcel=mix(plotA,plotB,smoothstep(.31,.63,copse.b+.68*bend.y));
  float harvest=clamp(.415+1.11*(parcel-.46)+.74*bend.x+.45*draw.y+.49*(.54-moisture),.0,1.);
  vec3 fieldColor=mix(vec3(.048,.116,.044),vec3(.286,.224,.089),harvest);
  vec3 meadow=mix(vec3(.279,.214,.084),vec3(.074,.144,.064),moisture);
  float grass=clamp(.44+.51*draw.x+.39*bend.y+.36*stratum+.31*crag,0.,1.);
  vec3 heath=mix(meadow*.62,meadow*1.47,grass);
  float clearing=.61*stand.b+.39*landform.b-.21*draw.y-.18*rough+.18*floodplain;
  float farm=smoothstep(.26,.57,clearing)*smoothstep(.19,.43,rainfall)*(1.-smoothstep(.006,.087,rise))*(1.-smoothstep(1300.,3230.,thermal));
  float woodland=.46*copse.b+.34*watershed.b+.19*stand.b+.61*rough+.38*(moisture-.42)+.27*concavity;
  float forest=smoothstep(.418,.66,woodland+2.66*rise-.185*farm+.135*floodplain)*treeline;
  float foliage=clamp(.57+.88*rough+.24*draw.y+.37*bend.x-.39*rise,0.,1.);
  vec3 leaves=mix(vec3(.012,.033,.028),vec3(.082,.158,.067),foliage);
  vec3 prairies=mix(heath,fieldColor,farm);
  float crowns=clamp(.95+.42*rough+.41*grain+.38*(gravel-.5)*nearMix,.45,1.48);
  vec3 plain=mix(prairies,leaves,forest)*crowns;
  vec3 sand=mix(plain,vec3(.423,.351,.223),wetland*clamp(.61+.69*rough-.27*draw.y,.25,.86));
  // Aerial water inherits the same ground coordinates as the cut banks.
  // Bars in the outer bends show through the shallowest metres, the
  // centre of each channel recovers its suspended glacial silt colour.
  float slant=1.-clamp((eye.y-world.y)/max(1.,rangeM),.0,1.);
  float horizonLight=.019+.52*slant*slant*slant*slant;
  vec3 reflectedSky=mix(vec3(.134,.291,.437),vec3(.433,.616,.721),slant);
  float bar=clamp(-stream/max(80.,waterWidth)+.23*crag+.31*stratum,.0,1.);
  vec3 shoals=mix(vec3(.185,.342,.271),vec3(.033,.235,.244),smoothstep(.0,.24,bar));
  vec3 riverBed=mix(shoals,vec3(.011,.09,.143),smoothstep(.22,.88,bar));
  vec3 waterColor=mix(riverBed*(.94+.39*stratum+.32*crag),reflectedSky,horizonLight);
  vec3 delta=mix(sand,waterColor,river);
  float paved=abs(valley.x)*1.031;
  float pixel=min(64.,.42*fwidth(valley.x)+.06);
  float roadMask=basin*(1.-smoothstep(12.-pixel,14.+pixel,paved));
  float median=1.-smoothstep(.08,.19,abs(paved-1.32));
  float stripe=(1.-smoothstep(.07,.18,abs(paved-6.3)))*step(.56,fract(north/13.));
  vec3 asphalt=vec3(.067,.068,.068)*(.89+.51*gravel)+vec3(.53,.49,.36)*(stripe+median)*(1.-smoothstep(40.,300.,rangeM));
  vec3 low=mix(delta,asphalt,roadMask)*(.72+.38*smoothstep(.22,.72,cloudBank.b)+.22*bend.x);
  float lowland=(1.-smoothstep(1550.,4320.,thermal+603.*draw.x))*(1.-smoothstep(.095,.39,rise));
  vec3 bare=mix(dryRock*mix(grainShadow,1.,.28*(1.-rockFace)),iceColor,snow);
  float lake=smoothstep(.32,.7,grid.w+.18*stratum)*(1.-smoothstep(.008,.05,rise));
  // Only resolve capillary glints where they span multiple pixels. Far
  // inland water inherits the broad wind texture, without a regular grid.
  float phaseWave=.32*valley.x+.48*valley.y+stratum*4.+2.7*crag;
  float waves=sin(phaseWave)*(1.-smoothstep(.8,2.4,fwidth(phaseWave)));
  float gustBand=texture2D(folds,vec2(.74*bed.x-.67*bed.y,.67*bed.x+.74*bed.y)/vec2(1230.,325.)+warp).r-.5;
  // Distance through the mapped shoreline mask approximates a lake shelf.
  // Turquoise mineral-rich shallows fringe the blue high-altitude basins.
  float shelf=smoothstep(.46,1.01,grid.w+.126*stratum+.096*crag);
  float hazeUnder=clamp(.5+.84*(landform.r-.5)+.61*stratum+.22*crag,.0,1.);
  vec3 mineral=mix(vec3(.011,.068,.142),vec3(.021,.191,.236),hazeUnder);
  vec3 limnetic=mix(vec3(.108,.397,.345)*(.9+.19*stratum),mineral,shelf);
  float windLane=clamp(.016*waves+.09*crag+.07*stratum+.06*gustBand,-.06,.08);
  vec3 lakeWater=mix(limnetic,reflectedSky,clamp(horizonLight+windLane,.018,.65));
  vec3 shore=mix(mix(bare,low,lowland),waterColor,1.-smoothstep(-.6,1.6,elevation));
  vec3 base=mix(shore,lakeWater,lake)*skyLight;
  vec3 pigment=base*light*sunlit;
  // Physical surface gradients in world units. Small grains drop out
  // in mip levels before larger buttresses and gullies.
  float heightScale=mix(.36,1.,rockFace)*(1.-snow*.48)*(1.-lowland*(.89-.17*forest))*(1.-lake*.993);
  float fine=nearMix*(.079*(closeRock-.5)+.013*(gravel-.5));
  float mid=8.2*crag+1.91*rubble+2.5*(joints-.5)+2.21*(scaleRock-.5);
  float large=19.8*stratum+6.9*(strata.g-.5)-6.8*runnel;
  float relief=large+mid*(1.-nearMix*.91)+fine;
  vec3 dx=dFdx(p);
  vec3 dy=dFdy(p);
  vec3 axisX=cross(dy,n);
  vec3 axisY=cross(n,dx);
  float det=dot(dx,axisX);
  vec3 grad=(dFdx(relief)*axisX+dFdy(relief)*axisY)*sign(det)/max(.0000001,abs(det));
  // Differentiate only geometric relief, never the snow opacity. The
  // latter changes discontinuously at a lip and generates sparkling seams.
  vec3 displacement=grad*heightScale;
  vec3 micro=displacement*inversesqrt(1.+dot(displacement,displacement)*1.52);
  vec3 sun=normalize(sunVector);
  float lee=smoothstep(-.30,.32,dot(n,sun));
  vec3 snowGrain=texture2D(folds,site/3.34+.061*warp).rgb;
  vec2 ripple=(snowGrain.rg-vec2(.53))*(.43*nearMix);
  vec3 crystal=vec3(ripple.x,0.,ripple.y);
  float snowMask=snow*(1.-lowland)*(1.-lake);
  vec3 normalOut=normalize(n-micro*(.48+.52*lee*direct)+snowMask*crystal);
  // Ice and wet gravel catch the low sun. A distant photometric
  // footprint covers many rough facets; do not resolve pin-point flares.
  float iceGlint=1.-smoothstep(90.,910.,rangeM);
  float glaze=snowMask*smoothstep(.24,.76,.41+.51*rise-.65*pocket+.55*grain-.57*drift+.26*chute);
  float mineralRough=clamp(.81+.15*grain+.17*(joints-.51)-.17*wetness,.51,.97);
  float powderRough=clamp(.73+.23*(snowGrain.b-.49)+.06*crag,.58,.91);
  float facet=mix(.48,.23,iceGlint);
  float scatterRough=mix(mix(mineralRough,powderRough,snowMask),facet,glaze);
  float roughnessOut=mix(scatterRough,mix(.48,.28,iceGlint),max(lake,river*lowland));
  float gloss=mix(mix((.11+.62*iceGlint+.24*snowMask)*(1.-rockFace*.59),.14+.79*river,lowland),.83,lake);
  // Diffusion approximation for a thin snow mantle over opaque rock.
  // On a backlit ridge the shallow, forward lobe is strongest. A second
  // broad lobe samples light scattered through the deeper blue snowpack.
  vec3 toEye=(eye-world)/max(.001,rangeM);
  float faceV=clamp(dot(normalOut,toEye),0.,1.);
  float rimIce=pow(1.-faceV,5.);
  float backLight=pow(clamp(-dot(toEye,sun),0.,1.),3.);
  float softEdge=1.-smoothstep(.04,.34,shelter);
  float wrapLight=1.-smoothstep(-.68,.09,-dot(sun,n));
  float deep=(.06+.12*rimIce)*wrapLight*(1.-glaze*.75);
  float shallow=(.18*softEdge+.21*rimIce)*backLight*(1.-.6*glaze);
  vec3 diffuseSnow=vec3(.47,.77,1.)*deep+vec3(.81,.96,1.)*shallow;
  vec3 scatterSnow=(diffuseSnow*snowMask+vec3(.085,.151,.223)*glaze*rimIce)*sunFlux*sunlit;
  float shadow=1.-direct;
  float air=smoothstep(1400.,18700.,rangeM);
  vec3 bounce=scatterSnow+base*vec3(.098,.167,.255)*(.34+.66*shadow)*climate.x+vec3(.083,.12,.21)*air*climate.x*(1.-lowland*.65)+vec3(.042,.081,.126)*river+vec3(.025,.067,.106)*lake*climate.x;
 `
 if(!gpu)return `mat4 alpineFace(vec3 world,vec3 eye,vec3 facing,vec2 site,vec4 grid,vec4 climate,vec3 sunVector,vec3 sunFlux,float wetness,sampler2D field,sampler2D scan,sampler2D folds){
 ${surface}
 return mat4(vec4(pigment,gloss),vec4(normalOut,roughnessOut),vec4(bounce,0.),vec4(0.));
 }`
 const code=surface.replace(/\b(?:vec[234]|float) (\w+)=/g,'let $1=')
  .replace(/\bvec([234])\(/g,'vec$1f(')
  .replace(/texture2D\((\w+),/g,'textureSample($1,$1Sampler,')
  .replaceAll('dFdx','dpdx').replaceAll('dFdy','dpdy').replaceAll('inversesqrt','inverseSqrt')
 return `fn alpineFace(world:vec3f,eye:vec3f,facing:vec3f,site:vec2f,grid:vec4f,climate:vec4f,sunVector:vec3f,sunFlux:vec3f,wetness:f32,
 field:texture_2d<f32>,fieldSampler:sampler,scan:texture_2d<f32>,scanSampler:sampler,
 folds:texture_2d<f32>,foldsSampler:sampler)->mat4x4f{
 ${code}
 return mat4x4f(vec4f(pigment,gloss),vec4f(normalOut,roughnessOut),vec4f(bounce,0.),vec4f(0.));
 }`
}
