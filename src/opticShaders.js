// A shared subset of vector arithmetic generates the same ray test and
// edge reconstruction for native WebGPU + WebGL 2. All texture reads are
// explicit LOD, including those in divergent ray and early-out paths.
export function shader(code,gpu){
 if(!gpu)return code;
 const type=t=>t==='float'?'f32':t==='int'?'i32':t+'f';
 return code
   .replace(/^(float|vec[234]) (\w+)\(([^()]*)\)\{/gm,(_,ret,name,args)=>{
     const list=args.split(',').map(s=>{const [t,v]=s.trim().split(' ');return v+':'+type(t)});
     return 'fn '+name+'('+list.join(',')+')->'+type(ret)+'{';
   })
   .replace(/\b(?:float|int|bool|vec[234]) (\w+)=/g,'var $1=')
   .replace(/\b(float|vec[234])\(/g,(_,t)=>type(t)+'(');
}

// Position and normal from the depth buffer. Use the shorter one-sided
// derivative on either axis to avoid reflecting the background at a cutout.
const tracing=`
vec3 opticalPoint(vec2 coord,vec2 lens,float z){
 return vec3((coord*2.-1.)*lens*z,-z);
}
vec4 neighborDelta(vec2 coord,vec2 du,vec3 origin,vec2 lens){
 vec3 a=opticalPoint(coord+du,lens,sceneZ(coord+du))-origin;
 vec3 b=origin-opticalPoint(coord-du,lens,sceneZ(coord-du));
 // At micro-geometry such as feathers, avoid using a single fibre
 // normal to gather the reflection and ambient light for a whole patch.
 float jump=abs(a.z-b.z)/max(.00001,-origin.z*length(du*lens)*2.);
 float coherence=1.-smoothstep(.067,.934,jump);
 vec3 t=a;
 if(dot(a,a)>dot(b,b)){t=b;}
 return vec4(mix(t,(a+b)*.5,coherence),coherence);
}
// Horizon-angle visibility. Probe in progressively larger shells; a nearer
// barrier occludes any shallower angles in that same azimuth.
float horizonOcclusion(vec2 uv,vec3 p,vec3 n,vec2 lens,float quality,float noise){
 float directions=5.;
 float rings=3.;
 if(quality>1.5){directions=8.;rings=4.;}
 float radius=min(6.8,-p.z*.108);
 vec2 extent=(-.5*radius/p.z)/abs(lens);
 float angle=noise*6.2831853/directions;
 vec2 axis=vec2(cos(angle),sin(angle));
 float stepAngle=6.2831853/directions;
 vec2 rot=vec2(cos(stepAngle),sin(stepAngle));
 float coverage=0.;
 for(int i=0;i<8;i++){
   if(float(i)>=directions){break;}
   float horizon=0.;
   for(int j=0;j<4;j++){
     if(float(j)>=rings){break;}
     float f=(float(j)+.58+.34*noise)/rings;
     vec2 q=uv+axis*extent*(f*f+.042);
     if(min(q.x,q.y)<=.0||max(q.x,q.y)>=1.){break;}
     vec3 d=opticalPoint(q,lens,sceneZ(q))-p;
     float len=max(.00001,length(d));
     float elevation=dot(n,d)/len-.069;
     float falloff=1.-smoothstep(.137,1.12,len/radius);
     horizon=max(horizon,elevation*falloff);
   }
   coverage+=horizon;
   axis=vec2(axis.x*rot.x-axis.y*rot.y,axis.y*rot.x+axis.x*rot.y);
 }
 return min(.764,coverage*1.68/directions)*(1.-smoothstep(69.,231.,-p.z));
}
// March in projected pixel space, interpolating reciprocal view depth.
// Stop at the first crossing, then bisect against the original, full-sized
// depth buffer. A miss retains the native material / planar reflection.
vec3 reflectedLight(vec2 uv,vec3 p,vec3 n,vec2 px,vec2 lens,vec3 up,float quality,float wet,float noise){
 vec3 view=normalize(p);
 float cosine=clamp(-dot(view,n),0.,1.);
 vec3 ray=reflect(view,n);
 float front=dot(n,up);
 float horizontal=smoothstep(.52,.94,front);
 float fresnel=pow(1.-cosine,3.);
 float z=-p.z;
 float gain=.025+.067*fresnel+horizontal*(.075+.182*wet+.111*fresnel)+.027*wet;
 gain*=.42+.58*smoothstep(.8,4.,z);
 gain*=1.-smoothstep(38.,154.,z);
 if(gain<.01||ray.z>.955||cosine<.017){return vec3(0.);}
 float bias=max(.0023,z*abs(lens.y)*px.y*2.31);
 float reach=min(72.,3.6+z*1.81);
 if(ray.z>.0){reach=min(reach,z*.88/ray.z);}
 vec3 start=p+n*bias+ray*bias;
 vec3 end=p+n*bias+ray*reach;
 vec2 a=-.5*(start.xy/start.z)/lens+.5;
 vec2 b=-.5*(end.xy/end.z)/lens+.5;
 vec2 run=b-a;
 vec2 lim=(vec2(.498)-sign(run)*(a-.5))/max(abs(run),vec2(.000001));
 float span=clamp(min(lim.x,lim.y),0.,1.);
 float pixels=length(run*span/px);
 if(pixels<3.){return vec3(0.);}
 float count=min(16.,pixels);
 if(quality>1.5){count=min(34.,pixels);}
 float depthA=-1./start.z;
 float depthB=-1./end.z;
 float previous=0.;
 float prevGap=-bias;
 float prevZ=-start.z;
 for(int i=0;i<34;i++){
   if(float(i)>=count){break;}
   float f=(float(i)+.57+.35*noise)/count;
   float s=span*f*(.283+.717*f);
   vec2 probe=a+run*s;
   float distanceZ=1./mix(depthA,depthB,s);
   float gap=distanceZ-sceneZ(probe);
   if(gap>.0&&prevGap<.0){
     float lo=previous;
     float hi=s;
     for(int j=0;j<5;j++){
       if(j>=3&&quality<1.5){break;}
       float middle=(lo+hi)*.5;
       float delta=1./mix(depthA,depthB,middle)-sceneZ(a+run*middle);
       if(delta>0.){hi=middle;}else{lo=middle;}
     }
     vec2 hit=a+run*hi;
     float hitZ=sceneZ(hit);
     float hitGap=1./mix(depthA,depthB,hi)-hitZ;
     float thickness=.017+hitZ*.019+min(hitZ*.058,.19*abs(distanceZ-prevZ));
     float travel=length((hit-uv)/px);
     float support=smoothstep(2.,10.,travel)*(1.-smoothstep(.16*thickness,thickness,hitGap));
     support*=smoothstep(0.,.071,.5-max(abs(hit.x-.5),abs(hit.y-.5)));
     support*=1.-smoothstep(.55,1.,hi/span);
     support*=smoothstep(.009,.061,length(opticalPoint(hit,lens,hitZ)-p)/z);
     if(support<.001){return vec3(0.);}
     vec2 footprint=px*min(3.5,.46+travel*.006);
     vec3 reflected=sceneRGB(hit)*.5+.125*(sceneRGB(hit+footprint)+sceneRGB(hit-footprint)+
       sceneRGB(hit+vec2(footprint.x,-footprint.y))+sceneRGB(hit+vec2(-footprint.x,footprint.y)));
     vec3 original=sceneRGB(uv);
     return (min(reflected,vec3(4.7))-original)*(gain*support);
   }
   previous=s;
   prevGap=gap;
   prevZ=distanceZ;
 }
 return vec3(0.);
}
vec4 rayLighting(vec2 uv,vec2 px,vec2 lens,vec3 up,float wet,float quality,float aoGain,float noise){
 float z=sceneZ(uv);
 if(z>231.||z<.094){return vec4(.5,.5,.5,0.);}
 vec3 p=opticalPoint(uv,lens,z);
 vec4 dx=neighborDelta(uv,vec2(px.x*2.,0.),p,lens);
 vec4 dy=neighborDelta(uv,vec2(0.,px.y*2.),p,lens);
 vec3 ortho=cross(dx.xyz,dy.xyz);
 float coherence=min(dx.w,dy.w);
 float magnitude=length(ortho);
 if(magnitude<.00000000001||max(abs(dx.z),abs(dy.z))>.086*z){return vec4(.5,.5,.5,0.);}
 vec3 normal=ortho/magnitude;
 if(dot(normal,p)>0.){normal=-normal;}
 float ao=0.;
 if(aoGain>0.){ao=horizonOcclusion(uv,p,normal,lens,quality,noise);}
 vec3 delta=reflectedLight(uv,p,normal,px,lens,up,quality,wet,noise);
 return vec4(.5+clamp(delta,vec3(-1.),vec3(1.))*(.5*coherence),ao*(.093+.907*coherence));
}
`;

// Joint bilateral reconstruction of the half-resolution field. The centre
// texel in each 2x2 footprint matches the position used when tracing rays.
const reconstruction=`
vec4 gatherLight(vec2 uv,vec2 size,float z){
 vec2 dims=ceil(size*.5);
 vec2 grid=uv*dims-.5;
 vec2 low=floor(grid);
 vec2 f=fract(grid);
 vec4 sum=vec4(0.);
 float amount=.072;
 for(int i=0;i<4;i++){
   vec2 shift=vec2(float(i%2),float(i/2));
   vec2 hit=(clamp(low+shift,vec2(0.),dims-1.)+.5)/dims;
   vec2 weight=mix(1.-f,f,shift);
   float w=weight.x*weight.y;
   float delta=(sceneZ(hit)-z)/max(.04,z);
   w/=1.+991.*delta*delta;
   sum+=(fieldSample(hit)-vec4(.5,.5,.5,0.))*w;
   amount+=w;
 }
 return sum*vec4(2.,2.,2.,1.)/amount;
}
`;

const edges=`
vec3 fxEdge(vec2 uv,vec2 px,vec3 color){
 vec3 luma=vec3(.299,.587,.114);
 float m=dot(color,luma);
 float nw=dot(sceneRGB(uv-px),luma);
 float se=dot(sceneRGB(uv+px),luma);
 float ne=dot(sceneRGB(uv+vec2(px.x,-px.y)),luma);
 float sw=dot(sceneRGB(uv-vec2(px.x,-px.y)),luma);
 float lo=min(m,min(min(nw,ne),min(sw,se)));
 float hi=max(m,max(max(nw,ne),max(sw,se)));
 if(hi-lo<max(.028,hi*.091)){return color;}
 vec2 dir=vec2(sw+se-nw-ne,nw+sw-ne-se);
 float reduce=max((nw+se+ne+sw)*.03125,.0078125);
 float span=1./(min(abs(dir.x),abs(dir.y))+reduce);
 dir=clamp(dir*span,vec2(-8.),vec2(8.))*px;
 vec3 a=(sceneRGB(uv-dir*.16666667)+sceneRGB(uv+dir*.16666667))*.5;
 vec3 b=a*.5+(sceneRGB(uv-dir*.5)+sceneRGB(uv+dir*.5))*.25;
 float l=dot(b,luma);
 if(l<lo||l>hi){return a;}
 return b;
}
`;

export function rayShader(gpu){
 return shader(tracing,gpu);
}
export function lightingResolve(gpu){
 return shader(reconstruction,gpu);
}
export function fxaa(gpu){
 return shader(edges,gpu);
}
