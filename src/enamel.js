// Materials for the painted steel frame, chain and the pressed headlight
// lens. Local coordinates keep droplets and tool marks attached to moving parts.
export function finishCycle(finishes){
 const wet={value:0},power={value:0};
 for(const [kind,m] of Object.entries(finishes)){
   m.userData.cycleFinish=kind;
   m.customProgramCacheKey=()=>'riviera-'+kind;
   m.onBeforeCompile=s=>{
     s.uniforms.damp=wet;s.uniforms.bulb=power;
     const common='varying vec3 stock;\n';
     s.vertexShader=common+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       stock=position;
     `);
     s.fragmentShader=common+`
       uniform float damp,bulb;
       float flaw(vec3 p){
         p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
       }
     `+s.fragmentShader;
     if(kind==='glass'){
       s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 lens=vec2(stock.z,stock.y-1.008)/.064;
          float radius=length(lens);
          float rings=sin(radius*32.)*smoothstep(.0,.81,radius);
          float reed=sin(lens.x*43.+rings*.47)*.5+.5;
          vec3 filament=vec3(1.,.694,.325)*(3.6*exp(-4.24*radius*radius)+.52);
          outgoingLight=outgoingLight*.36+filament*(.36+bulb*2.23)*(.693+.23*reed+.086*rings);
          #include <opaque_fragment>
       `);
       return;
     }
     const metal=kind==='metal',paint=kind==='paint';
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       float microsurface=max(length(dFdx(stock)),length(dFdy(stock)));
       float nearPart=1.-smoothstep(.002,.009,microsurface);
       float abrasion=flaw(floor(stock*vec3(630.,1610.,571.)));
       float age=.47*flaw(floor(stock*57.))+.53*abrasion;
       float bead=0.;
       if(damp>.001){
         vec3 p=stock*119.;
         float phase=flaw(floor(p));
         vec3 q=fract(p)-.5;
         q.y*=.71;
         bead=damp*smoothstep(.47,.8,phase)*(1.-smoothstep(.104,.258,length(q)))*nearPart;
       }
       roughnessFactor=clamp(roughnessFactor+nearPart*(age-.5)*${metal?'.132':paint?'.081':'.14'}-
          damp*${metal?'.062':paint?'.073':'.177'}-.106*bead,.108,.91);
       diffuseColor.rgb*=1.+(age-.5)*nearPart*${metal?'.071':paint?'.046':'.215'}-damp*${metal?'.014':paint?'.063':'.234'};
     `).replace('#include <opaque_fragment>',`
       vec3 eyeCycle=normalize(vViewPosition);
       float fresnel=pow(1.-max(0.,dot(normal,eyeCycle)),4.);
       outgoingLight+=vec3(.72,.84,1.)*fresnel*(${metal?'.175':paint?'.085':'.008'}+damp*.035);
       outgoingLight+=vec3(.37,.59,.69)*bead*(.52+.65*fresnel);
       #include <opaque_fragment>
     `);
   };
 }
 return w=>{
   wet.value=w.wet||0;
   power.value=Math.max(w.night||0,.81*w.storm,.54*w.fog,.44*w.dusk,.36*w.rain);
 };
}
