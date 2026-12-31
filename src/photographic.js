// The HDR passes use the same camera-space rays on both backends. Depth is
// measured along the optical axis; UV origin is at the top on WebGPU.
export const photographicGL=`
 uniform vec3 eyeSun;
 uniform vec3 optics;
 float contactLight(vec2 uv,float z){
   vec3 point=vec3((uv*2.-1.)*probe.xy,-1.)*z;
   float fade=0.,jitter=grain(gl_FragCoord.xy+sampleOffset)*.76;
   float reach=min(4.,.23+z*.079);
   for(int i=0;i<int(budget.x);i++){
     float q=(float(i)+.56+jitter)/(budget.x+.5);
     float along=reach*q*q;
     vec3 p=point+eyeSun*along;
     vec2 tc=.5-.5*p.xy/(p.z*probe.xy);
     if(p.z>-.04||any(lessThan(tc,vec2(.001)))||any(greaterThan(tc,vec2(.999))))break;
     float gap=-p.z-sceneZ(tc);
     float bias=.008+.00093*z+.012*along;
     float thickness=.065+.17*along+.0018*z;
     float hit=smoothstep(bias,bias*2.,gap)*(1.-smoothstep(thickness,thickness*1.85,gap));
     fade=max(fade,hit*(1.-q*q));
   }
   return fade*(1.-smoothstep(42.,98.,z));
 }
 vec3 daylight(vec3 color,vec2 uv,float z){
   if(optics.x>.001&&dayPower>.04&&z<98.)
     color*=1.-vec3(.36,.31,.245)*dayPower*optics.x*contactLight(uv,z);
   if(optics.y>.001&&z>14.&&z<far*.98){
     vec3 ray=viewRays*vec3(uv*2.-1.,1.);
     float km=min(5.,length(ray)*z*.001);
     float mist=(1.+.64*climate.x+.34*climate.z)*exp(-max(0.,lensOrigin.y+.48*ray.y*z)*.0017);
     vec3 transmission=exp(-vec3(.128,.177,.235)*km*mist*optics.y*(1.-smoothstep(.64,.97,z/far)));
     float forward=pow(max(0.,dot(normalize(ray),solar)),6.);
     vec3 horizon=airColor*vec3(.83,1.,1.27)+airSun*(.124+.42*forward);
     color=mix(horizon,color,transmission);
   }
   return color;
 }
`
export const photographicGPU=`
fn contactLight(uv:vec2f,z:f32)->f32{
 let point=vec3f((uv*2.-1.)*u.probe.xy,-1.)*z;
 let light=vec3f(dot(u.sun.xyz,normalize(u.rays[0].xyz)),dot(u.sun.xyz,normalize(u.rays[1].xyz)),dot(u.sun.xyz,u.rays[2].xyz));
 let jitter=gradNoise(uv*u.size.xy+u.sampling.x)*.76;
 let reach=min(4.,.23+z*.079);
 var fade=0.;
 for(var i=0;i<i32(u.budget.x);i++){
   let q=(f32(i)+.56+jitter)/(u.budget.x+.5);
   let along=reach*q*q;
   let p=point+light*along;
   let tc=.5-.5*p.xy/(p.z*u.probe.xy);
   if(p.z>-.04||any(tc<vec2f(.001))||any(tc>vec2f(.999))){break;}
   let gap=-p.z-sceneZ(tc);
   let bias=.008+.00093*z+.012*along;
   let thickness=.065+.17*along+.0018*z;
   let hit=smoothstep(bias,bias*2.,gap)*(1.-smoothstep(thickness,thickness*1.85,gap));
   fade=max(fade,hit*(1.-q*q));
 }
 return fade*(1.-smoothstep(42.,98.,z));
}
fn daylight(rgb:vec3f,uv:vec2f,z:f32)->vec3f{
 var color=rgb;
 if(u.optics.x>.001&&u.misc.w>.04&&z<98.){
   color*=1.-vec3f(.36,.31,.245)*u.misc.w*u.optics.x*contactLight(uv,z);
 }
 if(u.optics.y>.001&&z>14.&&z<u.air.w*.98){
   let ray=direction(uv);
   let km=min(5.,length(ray)*z*.001);
   let mist=(1.+.64*u.weather.x+.34*u.weather.z)*exp(-max(0.,u.eye.y+.48*ray.y*z)*.0017);
   let transmission=exp(-vec3f(.128,.177,.235)*km*mist*u.optics.y*(1.-smoothstep(.64,.97,z/u.air.w)));
   let forward=pow(max(0.,dot(normalize(ray),u.sun.xyz)),6.);
   let horizon=u.air.rgb*vec3f(.83,1.,1.27)+u.glint.rgb*(.124+.42*forward);
   color=mix(horizon,color,transmission);
 }
 return color;
}
`
// Filmic toe, luminance-dependent chroma compression and a softer shoulder.
export const stockGL=`
 uniform vec2 stock;
 void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
   vec3 c=clamp(inputColor.rgb,0.,1.);
   float l=dot(c,vec3(.2126,.7152,.0722));
   float h=smoothstep(.57,1.,l);
   vec3 split=vec3(-.018,.006,.019)*(1.-smoothstep(.04,.52,l))+vec3(.022,.004,-.021)*h;
   vec3 film=mix(vec3(l),c,1.-.19*h-.11*stock.y);
   film+=.21*(film-.50)*film*(1.-film)+split*(1.-h*.6);
   film+=.012*(1.-smoothstep(.0,.105,l))-.028*h*h;
   outputColor=vec4(mix(c,film,stock.x),1.);
 }
`
export const stockGPU=`
 let filmInput=clamp(display,vec3f(0.),vec3f(1.));
 let filmL=dot(filmInput,vec3f(.2126,.7152,.0722));
 let filmH=smoothstep(.57,1.,filmL);
 let split=vec3f(-.018,.006,.019)*(1.-smoothstep(.04,.52,filmL))+vec3f(.022,.004,-.021)*filmH;
 var film=mix(vec3f(filmL),filmInput,1.-.19*filmH-.11*u.optics.w);
 film+=.21*(film-.50)*film*(1.-film)+split*(1.-filmH*.6);
 film+=.012*(1.-smoothstep(.0,.105,filmL))-.028*filmH*filmH;
 display=mix(display,film,u.optics.z);
`
