// The same analytic volume is composed over linear scene depth on both
// backends, before the film curve. Each beam is integrated along the eye ray.
export function waterLight(wgsl){
 let code=`
 if(z>.56){
   float immersion=smoothstep(.56,1.87,z);
   vec3 sight=normalize(trace);
   float up=sight.y;
   float travel=min(410.,z*length(trace));
   float surface=waterDepth/max(.01,up);
   float above=smoothstep(.01,.13,up)*smoothstep(surface-.17,surface+.24,travel);
   float reach=mix(travel,surface,above);
   float fade=1.-smoothstep(8.,235.,waterDepth);
   vec3 point=origin+sight*reach;
   vec2 p=point.xz+vec2(.14,.42)*point.y;
   float swell=sin(.69*p.x+.41*p.y+clock*.74)+sin(.31*p.x-.88*p.y-clock*.47);
   vec2 v=p+vec2(.52*swell,.31*cos(p.x*.65+p.y+clock*.37));
   float lip=sin(3.7*v.x+.91*v.y+clock*.81)+sin(3.38*v.y-.76*v.x-clock*.36)+sin(2.51*v.x-2.9*v.y+clock*.91);
   float ripple=.8*swell+.43*lip+.31*sin(8.22*v.x+7.2*v.y+clock*1.24);
   float lens=max(0.,1.-5.2*abs(lip*.48));
   float rays=0.;
   for(int j=0;j<6;j++){
     float h=(float(j)+.47)/6.;
     vec3 scan=origin+sight*(h*min(reach,52.));
     vec2 b=scan.xz+vec2(.14,.42)*scan.y;
     float bands=sin(.55*b.x+.122*b.y+sin(.44*b.y+clock*.124))+.73*sin(b.x*.941+.65*b.y+clock*.169)+.37*cos(2.77*b.x-.62*b.y-clock*.41);
     rays+=pow(max(.0,.47+.25*bands),4.);
   }
   float shaft=rays*.071*(1.-exp(-reach*.044))*(.21+.79*fade);
   float radiance=pow(max(0.,dot(sight,normalize(vec3(-.14,.86,.47)))),5.);
   vec3 field=vec3(.023,.63,.71)*(.087+.913*fade);
   float lightCone=smoothstep(.178,.92,up);
   vec3 scattered=waterColor*(.28+.37*up)+field*(.26*lightCone+.51*radiance)+vec3(.001,.011,.022);
   vec3 absorb=exp(-reach*vec3(.022,.013,.008));
   vec3 result=col*absorb+scattered*(vec3(1.)-absorb);
   result+=col*vec3(.33,.88,1.)*lens*lens*fade*absorb*1.11*(1.-smoothstep(27.,67.,reach));
   if(above>.001){
     float window=smoothstep(.63,.745,up+.067*ripple);
     float sheen=clamp(.46+.214*ripple,.0,1.);
     float glitter=pow(max(0.,sheen),5.);
     vec3 surfaceGlow=mix(vec3(.021,.18,.23),vec3(.54,1.38,1.48),window);
     surfaceGlow*=.41+.57*sheen+1.7*glitter+1.6*radiance;
     result=mix(result,scattered+surfaceGlow*exp(-vec3(.058,.021,.016)*reach),above);
   }
   result+=vec3(.24,.92,1.)*shaft*(.44+.63*lightCone+1.51*radiance);
   col=mix(col,result,immersion);
 }`;
 if(!wgsl)return code.replace(/\bwindow\b/g,'refractedWindow');
 return code.replace(/(float|vec[23]) (\w+)=/g,'var $2=').replaceAll('vec2(','vec2f(').replaceAll('vec3(','vec3f(')
   .replaceAll('float(j)','f32(j)').replaceAll('int j=0','var j=0');
}
