// Fixed-size, shared parameter block. All values are uniforms; changing a
// look or a sampling budget does not invalidate the device's shader cache.
export const sensorDefaults={
 temperature:0,contrast:1.025,saturation:1,vibrance:.085,
 highlight:-.08,lift:.055,clarity:.25,flare:.75,
 contactSamples:12,lensSamples:24,airSamples:16,threshold:.8
}
export function setSensor(data,index,settings=sensorDefaults){
 const ref=sensorDefaults
 data[index]=settings.temperature??ref.temperature
 data[index+1]=settings.contrast??ref.contrast
 data[index+2]=settings.saturation??ref.saturation
 data[index+3]=settings.vibrance??ref.vibrance
 data[index+4]=settings.highlight??ref.highlight
 data[index+5]=settings.lift??ref.lift
 data[index+6]=settings.clarity??ref.clarity
 data[index+7]=settings.flare??ref.flare
 data[index+8]=settings.contactSamples??ref.contactSamples
 data[index+9]=settings.lensSamples??ref.lensSamples
 data[index+10]=settings.airSamples??ref.airSamples
 data[index+11]=settings.threshold??ref.threshold
}

// Derive a log-luminance residual from samples on the same visible
// surface. Suppress sky, severe luminance edges and out-of-focus pixels.
// A 4K frame uses a wider footprint than a 720p frame.
export const sensorGL=`
 uniform vec4 colorBalance,zoneCurve,budget;
 vec2 surfaceTap(vec2 uv,float z,float l){
   float rel=(sceneZ(uv)-z)/(.038+.029*z);
   float q=dot(textureLod(frame,uv,0.).rgb,rec709);
   float w=max(0.,1.-rel*rel)*(1.-smoothstep(.36,.85,abs(l-q)/(.08+l+q)));
   return vec2(q*w,w);
 }
 vec3 surfaceTexture(vec3 c,vec2 uv,float z,float blur){
   if(zoneCurve.z<=.001||z>=far*.992||blur>1.25)return c;
   float l=dot(c,rec709);
   vec2 d=px*clamp(.0032/px.y,2.,8.);
   vec2 taps=surfaceTap(uv+d,z,l)+surfaceTap(uv-d,z,l)+
     surfaceTap(uv+vec2(-d.x,d.y),z,l)+surfaceTap(uv+vec2(d.x,-d.y),z,l);
   float residual=(l*taps.y-taps.x)/(.09+l*(1.+taps.y)+taps.x);
   float strength=zoneCurve.z*(1.-smoothstep(.4,1.25,blur));
   return c*(1.+strength*clamp(residual,-.28,.31));
 }
 vec3 exposeFilm(vec3 c){
   vec3 gain=exp2(colorBalance.x*vec3(.322,.005,-.417));
   c=max(c,vec3(0.))*gain/dot(gain,rec709);
   float l=dot(c,rec709);
   float ev=zoneCurve.x*smoothstep(.42,2.68,l)+zoneCurve.y*(1.-smoothstep(.03,.46,l));
   c*=exp2(ev)*pow(clamp(l/.225,.033,7.),colorBalance.y-1.);
   return c;
 }
 vec3 chroma(vec3 c){
   float l=dot(c,rec709);
   float sat=(max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b))/(.15+l);
   return max(vec3(0.),mix(vec3(l),c,1.104*colorBalance.z*(1.+colorBalance.w*(1.-smoothstep(.08,.86,sat)))));
 }
`

export const sensorGPU=`
fn surfaceTap(uv:vec2f,z:f32,l:f32)->vec2f{
 let rel=(sceneZ(uv)-z)/(.038+.029*z);
 let q=dot(fetch(uv),rec);
 let w=max(0.,1.-rel*rel)*(1.-smoothstep(.36,.85,abs(l-q)/(.08+l+q)));
 return vec2f(q*w,w);
}
fn surfaceTexture(c:vec3f,uv:vec2f,z:f32,blur:f32)->vec3f{
 if(u.zoneCurve.z<=.001||z>=u.air.w*.992||blur>1.25){return c;}
 let l=dot(c,rec);
 let d=clamp(.0032*u.size.y,2.,8.)/u.size.xy;
 let taps=surfaceTap(uv+d,z,l)+surfaceTap(uv-d,z,l)+
   surfaceTap(uv+vec2f(-d.x,d.y),z,l)+surfaceTap(uv+vec2f(d.x,-d.y),z,l);
 let residual=(l*taps.y-taps.x)/(.09+l*(1.+taps.y)+taps.x);
 let strength=u.zoneCurve.z*(1.-smoothstep(.4,1.25,blur));
 return c*(1.+strength*clamp(residual,-.28,.31));
}
fn exposeFilm(src:vec3f)->vec3f{
 let gain=exp2(u.colorBalance.x*vec3f(.322,.005,-.417));
 let c=max(src,vec3f(0.))*gain/dot(gain,rec);
 let l=dot(c,rec);
 let ev=u.zoneCurve.x*smoothstep(.42,2.68,l)+u.zoneCurve.y*(1.-smoothstep(.03,.46,l));
 return c*(exp2(ev)*pow(clamp(l/.225,.033,7.),u.colorBalance.y-1.));
}
fn chroma(c:vec3f)->vec3f{
 let l=dot(c,rec);
 let sat=(max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b))/(.15+l);
 return max(vec3f(0.),mix(vec3f(l),c,1.104*u.colorBalance.z*(1.+u.colorBalance.w*(1.-smoothstep(.08,.86,sat)))));
}
// Project the sun into the same image plane as direction(). A depth
// probe occludes the flare behind buildings, cockpits and mountains.
fn sunFlare(st:vec2f)->vec3f{
 let forward=-dot(u.sun.xyz,u.rays[2].xyz);
 if(u.sun.w>.5||u.zoneCurve.w<.001||forward<.05){return vec3f(0.);}
 let xy=vec2f(dot(u.sun.xyz,normalize(u.rays[0].xyz)),dot(u.sun.xyz,normalize(u.rays[1].xyz)));
 let source=.5+xy/(u.probe.xy*forward)*.5;
 let margin=max(abs(source.x-.5),abs(source.y-.5));
 if(margin>.515||zRead(source)<.99998){return vec3f(0.);}
 let v=(source-st)*vec2f(u.size.x/u.size.y,1.);
 let r=length(v);
 let a=vec2f(.6*v.x+.8*v.y,-.8*v.x+.6*v.y);
 let core=exp(-r*5.34)*.53+.19*exp(-r*1.9);
 let star=exp(-abs(v.y-.037*v.x)*192.)*exp(-abs(v.x)*6.1)*.64+
   exp(-min(abs(a.x),abs(a.y))*513.)*exp(-r*16.)*1.1;
 let axis=(source-.5)*vec2f(u.size.x/u.size.y,1.);
 let pupil=v-1.62*axis;
 let ghost=vec3f(.007,.064,.058)*exp(-dot(pupil,pupil)*133.)+
   vec3f(.005,.024,.031)*exp(-abs(length(v-2.26*axis)-.112)*78.);
 let tint=vec3f(.104+.174*u.misc.y,.089+.032*u.misc.y,.052-.021*u.misc.y);
 return tint*(core+star+ghost)*(u.zoneCurve.w*u.misc.w*(1.-smoothstep(.46,.515,margin)));
}
`
