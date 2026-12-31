import {skyWeights} from './lightClimate.js'
import {scans} from './media.js';
import * as T from 'three';
import {V,PI,seedRandom,group,mesh} from './model.js';
const vs=`varying vec3 ray;
void main(){
 ray=position;
 vec4 pos=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=pos.xyww;
}`;
const noise=`uniform sampler2D field;
float n3(vec3 p){
 vec3 a=floor(p),d=fract(p);
 d=d*d*(3.-2.*d);
 vec2 uv=a.xy+d.xy+a.z*vec2(37.,81.);
 vec2 r=texture2D(field,(uv+.5)/256.).rg;
 return mix(r.x,r.y,d.z);
}
float noise2(vec2 p){
 vec2 a=floor(p),d=fract(p);
 d=d*d*(3.-2.*d);
 return texture2D(field,(a+d+.5)/256.).r;
}`;
function cloudAtlas(renderer,field){
 // Render the density and self-shadowing of the cloud sea once, into a spherical atlas.
 const target=new T.WebGLRenderTarget(3072,704,{depthBuffer:false,wrapS:T.RepeatWrapping});
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const m=new T.ShaderMaterial({uniforms:{field:{value:field}},vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:noise+`
 varying vec2 st;
 float mass(vec3 p){
    float height=(p.y-1.)*1.53;
    vec3 u=p*vec3(.92,1.2,.92);
    float wave=n3(u)*.56+n3(u*2.17)*.25+n3(u*4.31)*.119+n3(u*8.63)*.071+n3(u*19.1)*.032;
    return max(0.,(wave-.515-height*height*.21)*4.);
 }
 void main(){
   float ang=6.2831853*st.x;
   float alt=st.y*1.570796;
   vec3 D=vec3(sin(ang)*cos(alt),sin(alt),cos(ang)*cos(alt));
   vec3 L=normalize(vec3(-.091,.246,.946));
   vec3 p=D*(.36/(D.y+.062));vec3 dp=D*(.042/(D.y+.044));
   float opacity=0.,light=0.,thickness=0.,silver=0.;
   for(int i=0;i<34;i++){
    float layer=mass(p);
    float density=max(0.,layer-.222);
    float w=(1.-exp(-layer*.38))*(1.-thickness);
    thickness+=w;silver+=w*clamp(.4+.61*p.y-layer*.56,0.,1.);
    if(density>.001){
      float shadow=mass(p+L*.21)*.96+mass(p+L*.59)*.65;
      float bright=exp(-shadow*1.42)*.97+.16+.25*(p.y-.8);
      float a=(1.-exp(-density*.65))*(1.-opacity);
      opacity+=a;light+=a*bright;
    }
    if(opacity>.992)break;
    p+=dp;
   }
   gl_FragColor=vec4(opacity,light,thickness,silver);
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),m);screen.add(quad);renderer.setRenderTarget(target);renderer.render(screen,ortho);renderer.setRenderTarget(null);quad.geometry.dispose();m.dispose();
 return target.texture;
}
export function createSky(renderer,scene,sunDir){
 const rnd=seedRandom(3232),d=new Uint8Array(256*256*4);
 for(let i=0;i<65536;i++)d[4*i]=rnd()*256;
 for(let i=0;i<65536;i++)d[4*i+1]=d[4*((((i>>8)+81)&255)*256+((i+37)&255))];
 const field=new T.DataTexture(d,256,256);field.wrapS=field.wrapT=T.RepeatWrapping;field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
 const cloud=cloudAtlas(renderer,field);
 const uniforms={day:{value:scans.day},grey:{value:scans.grey},amberSky:{value:scans.amber},field:{value:field},sun:{value:sunDir},cloud:{value:cloud},
   t:{value:0},mist:{value:new T.Color(0xb4d4ef)},lightCol:{value:new T.Color(0xffdb9d)},
   wind:{value:.2},cover:{value:0},rain:{value:0},dusk:{value:0},fog:{value:0},storm:{value:0},
   continentHaze:{value:0},night:{value:0},bow:{value:0},flash:{value:0},haze:{value:.007},drift:{value:0}};
 const m=new T.ShaderMaterial({depthWrite:false,side:T.BackSide,uniforms,vertexShader:vs,fragmentShader:noise+`
  varying vec3 ray;
  uniform sampler2D cloud;uniform vec3 sun,mist,lightCol;
  uniform float t,drift,wind,cover,rain,dusk,fog,storm,flash,night,bow,continentHaze;
  uniform sampler2D day,grey,amberSky;
  vec3 radiance(sampler2D env,vec2 uv){
    return (exp2(textureLod(env,uv,0.).rgb*8.644068)-1.)/18.;
  }
  // Project a fixed star field onto the sky, antialiasing each point in screen space.
  float stars(vec2 uv,float scale){
    vec2 cells=uv*scale,idx=floor(cells);
    vec2 r=textureLod(field,(idx+.5)/256.,0.).rg;
    vec2 pos=fract(cells)-.18-.64*fract(r*38.7);
    float mag=smoothstep(.923,1.,r.x);
    float width=clamp(.51*length(fwidth(cells)),.047,.4);
    float k=exp(-dot(pos,pos)/(width*width));
    return k*mag*mag*min(1.4,.012/(width*width))*(.91+.09*sin(t*2.7+r.y*300.));
  }
  vec3 moonlight(vec3 d,float e,float mu,vec2 q,vec4 tower,float silk,vec4 upper){
    float low=exp(-e*7.94);
    vec3 sky=vec3(.003,.012,.044)+vec3(.014,.082,.184)*exp(-e*3.44)
                +vec3(.097,.082,.113)*low+vec3(.11,.026,.011)*exp(-e*15.8);
    float halo=pow(mu,27.)*.078+pow(mu,226.)*.214+pow(mu,958.)*.206;
    sky+=vec3(.45,.74,1.1)*halo;
    vec2 uv=vec2(q.x*4.,q.y);
    float starsA=stars(uv,33.)*.82+stars(uv+vec2(.18,.91),73.)*.37;
    float galaxy=pow(max(0.,1.-abs(d.x*.53+d.y*.78-d.z*.28)),11.);
    sky+=vec3(.86,.9,1.)*(starsA*smoothstep(.064,.304,e)*(1.58+1.57*galaxy)+.061*galaxy*silk);
    vec3 side=normalize(cross(sun,vec3(0.,1.,0.)));
    vec2 v=vec2(dot(side,d),dot(d,cross(side,sun)))/.029;
    float r=length(v),edge=max(fwidth(r),.008);
    if(mu>.99&&r<1.12){
      float z=sqrt(max(0.,1.-r*r));
      vec2 coord=vec2(7.,5.)+v*4.7+.46*z+.38;
      float maria=.43*noise2(coord)+.24*noise2(coord*2.39)+.19*noise2(coord*4.2)+.14*noise2(coord*11.);
      float regolith=(1.-.54*smoothstep(.44,.69,maria))*(.81+.37*noise2(coord*21.));
      float lit=smoothstep(-.09,.28,.84*z-.63*v.x+.18*v.y);
      vec3 disc=vec3(.15,.26,.43)+vec3(1.53,1.68,1.88)*lit*regolith;
      sky=mix(sky,disc,1.-smoothstep(1.-edge,1.+edge,r));
    }
    float cloud=tower.z*(.69+.24*tower.r)+.28*upper.z;
    vec3 clouds=vec3(.027,.064,.157)*(.37+tower.g*.84+.41*silk)+vec3(.26,.59,1.)*halo*(.83+tower.a);
    sky=mix(sky,clouds,clamp(cloud*.63,0.,.92)*smoothstep(.021,.24,e));
    return mix(sky,mist,exp(-e*21.)*.84);
  }
  void main(){
   vec3 d=normalize(ray);float e=max(0.,d.y);
   float mu=clamp(dot(d,sun),0.,1.);
   float altitude=asin(e)/1.570796;
   float az=atan(d.x,d.z)/6.283185;
   vec2 q=vec2(az,altitude);
   vec4 tower=texture2D(cloud,q+vec2(.081+drift,0.));
   vec4 upper=texture2D(cloud,vec2(.276-az+drift*.51,altitude*1.38+.061));
   vec2 a=d.xz/(e+.091)*vec2(4.7,13.5)+vec2(2.,.87)*drift*74.;
   float silk=noise2(a)*.48+noise2(a*2.+3.)*.24+noise2(a*4.2)*.16+noise2(a*8.41)*.12;
   float along=az-atan(sun.x,sun.z)*.15915494;
   float flow=sin(drift*8.)*.021;
   float varyAltitude=.12*(silk-.46)*smoothstep(0.,.5,e);
   vec2 hot=vec2(.595-along+flow*.52,altitude*3.69/(1.+altitude*2.69)+varyAltitude*.08);
   vec3 hdri=radiance(day,hot);
   float luma=dot(hdri,vec3(.23,.7,.07));
   vec3 blue=mix(vec3(luma),hdri,1.12)*vec3(.452,.834,1.27);
   blue=blue/(1.+.178*luma);
   blue+=vec3(.001,.021,.061)+vec3(.067,.107,.113)*exp(-e*4.);
   blue+=vec3(.039,.046,.057)*pow(mu,9.);
   float low=abs(altitude-.096)*1.41+.016;
   vec3 pink=radiance(amberSky,vec2(.605-along+flow,low));
   vec3 amber=pink*vec3(1.61,.842,.727)*.79;
   amber=amber/(1.+.23*dot(amber,vec3(.26,.65,.09)));
   amber+=vec3(.29,.085,.048)*exp(-e*6.)+vec3(.021,.051,.173)*smoothstep(.22,.79,e);
   amber+=vec3(.71,.247,.056)*pow(mu,14.);
   amber=mix(amber,vec3(.092,.151,.321)+.21*amber,smoothstep(.118,.392,e)*.89);
   // Keep the high-altitude vault deep blue under the edge of the clouds.
   blue=mix(blue,vec3(.051,.242,.517)+.36*blue,smoothstep(.068,.427,e)*.32*(1.-.68*pow(mu,34.)));
   vec3 sky=mix(blue,amber,dusk);
   float band=.47*upper.r+.43*tower.z+.22*silk;
   vec3 gray=radiance(grey,vec2(.582-along+drift*1.31,altitude*1.63+band*.022));
   float luminosity=dot(gray,vec3(.25,.65,.10));
   vec3 overcast=mix(gray,luminosity*vec3(.65,.82,1.06),.69);
   overcast*=1.15+.48*band-.47*storm;
   overcast*=mix(vec3(1.),vec3(.25,.397,.59),storm);
   overcast*=mix(1.,.59+.56*tower.a+.27*silk,cover);
   sky=mix(sky,overcast,smoothstep(.0,.945,cover));
   // Scattered light from the sunward edge and a cooler, optically
   // denser base. Two wind layers shear past one another.
   float skyLift=smoothstep(.048,.217,e);
   vec2 nudge=vec2(.023*(silk-.5),.018*(silk-.5)+sin(t*.096)*.004);
   vec4 bank=texture2D(cloud,vec2(az-.031+drift*1.7,altitude*1.17+.009)+nudge);
   float density=clamp(.67*bank.z+.57*bank.r+.13*upper.a,0.,1.);
   float edgeWhite=pow(max(0.,1.-abs(bank.z-.58)*1.81),2.)*pow(mu,7.);
   float direct=clamp(.82*bank.g+.48*bank.w+.49*(silk-.5),0.,1.);
   vec3 shade=mix(vec3(.196,.288,.432),vec3(1.49,1.44,1.36),direct);
   shade=mix(shade,mix(vec3(.111,.087,.178),vec3(1.48,.612,.217),direct),dusk);
   shade+=lightCol*(edgeWhite*1.05+pow(mu,18.)*.16);
   vec3 rainCloud=mix(vec3(.178,.254,.346),vec3(.62,.761,.91),direct)*(1.-.81*storm);
   shade=mix(shade,rainCloud,smoothstep(.27,.93,cover));
   sky=mix(sky,shade,skyLift*density*(.23+.55*cover-.035*dusk));
   float beam=(1.-.994*smoothstep(.1,.87,cover))*(1.-.82*fog);
   float disk=smoothstep(.999862-.000071*dusk,.999918-.000071*dusk,mu);
   sky+=lightCol*beam*(.069*pow(mu,8.)+.46*pow(mu,196.)+1.97*pow(mu,1330.)+disk*52.);
   float clearAir=continentHaze*(1.-cover)*(1.-dusk);
   sky=mix(sky,sky*vec3(.47,.81,1.08),.65*clearAir*smoothstep(.0,.21,e));
   sky=mix(sky,mist,clamp(fog*(1.-smoothstep(.0,.61,e)*.73)+exp(-e*(10.4+8.*continentHaze-6.41*rain))*(.69+.28*rain-.28*clearAir),0.,1.));
   sky+=flash*vec3(.29,.397,.648)*(.54+upper.a)*(.51+.75*pow(max(0.,d.z),5.));
   if(flash>.012&&d.z>0.&&e>.024){
     // A broken channel seen through several kilometres of maritime haze.
     float seed=floor(mod(t+7.12,24.7)/8.);
     float x=d.x+.38+.18*seed;
     float h=d.y;
     float r=noise2(vec2(7.*seed,h*16.))-.5;
     x+=.079*r+.038*(noise2(vec2(38.,h*46.))-.5)+.019*(noise2(vec2(3.,h*125.))-.5)+.012*(noise2(vec2(13.,h*338.))-.5);
     float side=abs(x-.44*(.322-h)+.021*r);
     float y=smoothstep(.04,.17,h)*(1.-smoothstep(.42,.62,h));
     float wire=exp(-abs(x)*522.)+exp(-abs(x)*38.)*.162+.43*exp(-side*745.)*step(h,.32);
     sky+=vec3(.59,.74,1.)*flash*y*(wire*5.2+exp(-x*x*30.)*.76);
   }
   if(bow>.001){
     // Backscattered spectrum of a second shaft of light through the rain curtain.
     float theta=acos(clamp(dot(d,normalize(vec3(-.48,-.305,.88))),-1.,1.));
     float rainBand=clamp(.66+silk*.47-.29*tower.z,0.,1.)*bow*smoothstep(.045,.155,e);
     vec3 spectral=(theta-vec3(.739,.718,.693))*68.;
     vec3 outer=(theta-vec3(.886,.905,.931))*52.;
     sky*=1.-.132*rainBand*smoothstep(.732,.775,theta)*(1.-smoothstep(.836,.912,theta));
     sky+=rainBand*(vec3(.46,.316,.43)*exp(-spectral*spectral)+vec3(.071,.065,.09)*exp(-outer*outer)+.042*(1.-smoothstep(.692,.746,theta)));
   }
   if(night>.0001)sky=mix(sky,moonlight(d,e,mu,q,tower,silk,upper),night);
   if(d.y<0.)sky=mix(mist,vec3(.045,.181,.235),min(1.,-d.y*2.1));
   gl_FragColor=vec4(mix(sky,mist,continentHaze*(1.-smoothstep(-.052,.065,d.y))),1.);
  }`});
 const sky=mesh(scene,new T.SphereGeometry(620,48,20),m,0,0,0,false);
 sky.frustumCulled=false;sky.userData.skyDome=true;sky.renderOrder=-10000;sky.receiveShadow=false;
 // A filtered HDR probe of this sky puts the same sun and skyline onto lacquer, brass and glass.
 const probe=new T.Scene(),gen=new T.PMREMGenerator(renderer);
 const globe=sky.clone();globe.scale.setScalar(.004);probe.add(globe);
 // Prefilter four radiance fields once. Blend them in linear light in a
 // compact CubeUV atlas, keeping reflections continuous during a sky change.
 const original=sunDir.clone();
 function bake(daylight,cover,dusk,night,skyColor,lightColor){
   sunDir.set(...daylight).normalize();uniforms.cover.value=cover;
   uniforms.dusk.value=dusk;uniforms.night.value=night;
   uniforms.mist.value.set(skyColor);uniforms.lightCol.value.set(lightColor);
   return gen.fromScene(probe,.012,.1,20,{size:128});
 }
 const day=bake([-.091,.246,.946],0,0,0,0xb4d4ef,0xffefd0);
 const grey=bake([-.091,.67,.946],.964,0,0,0x9bb9d2,0xc4d9ff);
 const amber=bake([-.072,.18,.93],.04,1,0,0xffb08a,0xffab56);
 const blue=bake([-.05,.17,.93],.065,0,1,0x395378,0x84b9ff);
 gen.dispose();sunDir.copy(original);
 const atlas=new T.WebGLRenderTarget(day.width,day.height,{depthBuffer:false,type:day.texture.type,colorSpace:day.texture.colorSpace});
 atlas.texture.mapping=T.CubeUVReflectionMapping;scene.environment=atlas.texture;
 const blend=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const sum={value:new T.Vector4()},prev=new T.Vector4(-1,0,0,0);
 blend.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{sunny:{value:day.texture},gray:{value:grey.texture},evening:{value:amber.texture},moon:{value:blue.texture},strength:sum},
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 coord;
    uniform vec4 strength;uniform sampler2D sunny,gray,evening,moon;
    void main(){
       vec3 color=texture2D(sunny,coord).rgb*strength.x+texture2D(gray,coord).rgb*strength.y
         +texture2D(evening,coord).rgb*strength.z+texture2D(moon,coord).rgb*strength.w;
       gl_FragColor=vec4(color,1.);
    }`
 })));
 function relight(w){
   skyWeights(sum.value,w);
   if(sum.value.equals(prev))return;
   const old=renderer.getRenderTarget();renderer.setRenderTarget(atlas);renderer.render(blend,ortho);
   renderer.setRenderTarget(old);prev.copy(sum.value);
 }
 return {uniforms,update(t,w){
   relight(w);
   for(const key of ['cover','rain','storm','wind','dusk','flash','fog','night','bow'])uniforms[key].value=w[key]||0;
   uniforms.continentHaze.value=w.continentHaze||0;uniforms.t.value=t;uniforms.drift.value=w.drift??t*.00065;
   uniforms.mist.value.copy(scene.fog.color);uniforms.haze.value=scene.fog.density;
   uniforms.lightCol.value.set(0xffefd0).lerp(new T.Color(0xffab56),w.dusk).lerp(new T.Color(0x84b9ff),w.night||0);
 }};
}
