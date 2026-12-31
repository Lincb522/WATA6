import {createVerge} from './botany.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {V,mat,mesh,group,ball,PI,tau,cos,sin,mix,seedRandom} from './model.js';
import {impactMap,impactGLSL} from './rain.js';
function surface(){
 const rand=seedRandom(92819);
 const side=1024,can=document.createElement('canvas');can.height=can.width=side;
 const c=can.getContext('2d'),img=c.createImageData(side,side);
 const field=Float32Array.from({length:side*side},()=>rand()-.5);
 function noise(x,y,f){
   x=x/f;y=y/f;let a=x|0,b=y|0,u=x-a,v=y-b;let row=t=>mix(field[((t*f)&1023)*side+((a*f)&1023)],field[((t*f)&1023)*side+(((a+1)*f)&1023)],u);
   return mix(row(b),row(b+1),v)
 }
 for(let i=0;i<field.length;i++){
  let x=i&1023,y=i>>10;
  let p=10*noise(x,y,128)+9*noise(x,y,32)+8*noise(x,y,8)+23*noise(x,y,2)+28*field[i];
  let margin=Math.min(y,1024-y);
  let dirt=Math.max(0,(70-margin+noise(x,y,32)*28)/68);
  let paint=Math.abs(margin-100)<6.6+field[i]*2+noise(x,y,8)*3;
  let marking=paint&&p+noise(x,y,32)*34>-13;
  let v=marking?187+p*.77:128+p*.86-47*dirt;
  const k=i*4;img.data[k]=v+(marking?14:6);img.data[k+1]=v+3;img.data[k+2]=v-(marking?14:1);img.data[k+3]=255;
 }
 c.putImageData(img,0,0);
 for(let i=0;i<3300;i++){
   c.fillStyle=rand()>.45?'rgba(24,12,4,.23)':'rgba(255,233,186,.21)';
   c.beginPath();c.ellipse(rand()*1024,rand()*1024,rand()*2.75,rand()*1.65,rand()*PI,0,7);c.fill();
 }
 // Thin fatigue cracks feather out of the shoulder. The scan supplies the
 // smaller aggregate, while these lines stay fixed to the painted margins.
 for(const edge of [0,1024])for(let j=0;j<6;j++){
   let x=rand()*864+80,y=edge,side=edge===0 ? 1:-1,angle=(rand()-.5)*1.63;
   const n=12+Math.floor(57*rand());
   c.lineJoin='round';
   c.beginPath();c.moveTo(x,y);
   for(let k=0;k<n;k++){
     const length=2+4*rand(),a=angle+(rand()-.5)*1.88;
     x+=sin(a)*length;y+=side*cos(a)*length;
     c.lineTo(x,y);
     if(rand()<.1){
      c.lineTo(x+11*sin(a+1),y+side*9*cos(a+1));c.moveTo(x,y);
     }
   }
   c.lineWidth=2.9;c.strokeStyle='rgba(62,38,23,.09)';c.stroke();
   c.lineWidth=.81;c.strokeStyle='rgba(28,25,21,.34)';c.stroke();
 }
 const texture=new T.CanvasTexture(can);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(75,1);texture.anisotropy=8;texture.colorSpace=T.SRGBColorSpace;
 return texture;
}

// Periodic, multi-scale variations in the road bed determine where water
// collects. G and B store small irregular slopes for the reflected image.
function waterTable(){
 const random=seedRandom(9683),size=256;
 const noise=Float32Array.from({length:size*size},()=>random()-.5);
 const read=(x,y)=>noise[(x&255)+256*(y&255)];
 function sample(x,y,s){
   let a=x-x%s,b=y-y%s,u=(x-a)/s,v=(y-b)/s;
   u=u*u*(3-2*u);v=v*v*(3-2*v);
   return mix(mix(read(a,b),read(a+s,b),u),mix(read(a,b+s),read(a+s,b+s),u),v);
 }
 const rgba=new Uint8ClampedArray(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  const n=.66*sample(x,y,32)+.48*sample(x,y,16)+.26*sample(x,y,8)+.151*sample(x,y,4)+.088*sample(x,y,2);
  rgba[i]=255*(.5+n);
  rgba[i+1]=255*random();
  rgba[i+2]=255*random();
  rgba[i+3]=255*(.5+read(x,y));
 }
 const map=new T.DataTexture(new Uint8Array(rgba.buffer),size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 return map;
}

function sharedSurface(scene){
 const sheet=waterTable(),u={
   sheet:{value:sheet},wetness:{value:0},
   paving:{value:sheet},limestone:{value:sheet},hasPaving:{value:0},hasStone:{value:0}
 };
 function update(){
   const {paving,limestone}=scene.userData;
   u.hasPaving.value=paving?.isTexture&&paving.image?.width>0 ? 1:0;
   u.hasStone.value=limestone?.isTexture&&limestone.image?.width>0 ? 1:0;
   u.paving.value=u.hasPaving.value?paving:sheet;
   u.limestone.value=u.hasStone.value?limestone:sheet;
 }
 update();
 return {u,update};
}
// Search for blockers above the asphalt. Widen the filter with their height so
// the bicycle contact patch stays sharp and the high wings cast softer shadows.
const softSun=T.ShaderChunk.shadowmap_pars_fragment.replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/,`
   #elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec2 texel=1./shadowMapSize;
    vec2 uv=shadowCoord.xy;
    float z=shadowCoord.z;
    float a=fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)));
    float theta=fract(52.982*a)*6.283185;
    vec2 d=vec2(cos(theta),sin(theta));
    mat2 rotate=mat2(-.73737,-.67549,.67549,-.73737);
    float total=0.,blockers=0.;
    for(int i=0;i<8;i++){
      vec2 off=d*(.23+float(i)*.694)*texel;
      float dz=z-unpackRGBAToDepth(texture2D(shadowMap,uv+off));
      float valid=step(.0021,dz);
      total+=dz*valid;blockers+=valid;
      d=rotate*d;
    }
    float rad=clamp(1.12+93.*total/max(1.,blockers),1.12,6.55);
    float visibility=0.;
    for(int i=0;i<20;i++){
       vec2 offset=texel*d*rad*sqrt((float(i)+.5)*.05);
       visibility+=texture2DCompare(shadowMap,uv+offset,z-.000193*rad);
       d=rotate*d;
    }
    shadow=mix(visibility*.05,1.,smoothstep(.406,.499,max(abs(uv.x-.5),abs(uv.y-.5))));
   #elif defined( SHADOWMAP_TYPE_VSM )`);
function roadShader(material,shared){
 const u={...shared.u,
   mirrorMap:{value:null},mirrorMatrix:{value:new T.Matrix4()},useMirror:{value:0},
   pathGlow:{value:0},impactMap:{value:impactMap},rainTime:{value:0},roadRain:{value:0}
 };
 material.userData.terrainSurface={sheet:u.sheet,paving:u.paving,limestone:u.limestone,
   impactMap:u.impactMap,pathGlow:u.pathGlow,useMirror:u.useMirror};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,u);
  shader.vertexShader='varying vec3 pavement;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    pavement=(modelMatrix*vec4(transformed,1.)).xyz;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',softSun);
  shader.fragmentShader=`
   varying vec3 pavement;
   uniform float roadRain,rainTime,wetness,useMirror,pathGlow;
   uniform sampler2D mirrorMap,sheet,impactMap,paving;
   uniform float hasPaving;
   uniform mat4 mirrorMatrix;
   ${impactGLSL}
   // The first crest and its smaller trailing wave travel out from a drop.
   vec3 ripple(vec2 p,float footprint){
     vec2 cell=p/.375;
     vec4 seed=texture2D(impactMap,(floor(cell)+.5)/vec2(64.,16.));
     float age=siteAge(rainTime,seed),weight=sitePower(roadRain,seed);
     vec2 d=(fract(cell)-siteOffset(seed))*.375;
     float r=length(d);
     float f=r-.011-.129*age;
     float w=.005+.004*age+min(.015,.46*footprint);
     vec2 q=vec2(f,f+.019)/w;
     vec2 wave=exp(-q*q);
     float fade=weight*(1.-smoothstep(.035,.94,age))*(1.-smoothstep(.004,.042,footprint));
     float slope=dot(q*wave,vec2(1.,-.53))*fade;
     float shine=dot(wave,vec2(.55,.23))*fade;
     return vec3(d/max(.001,r)*slope,shine);
   }
   vec3 puddleColor(vec3 eye,vec3 n,float blur){
     vec3 bounce=reflect(eye,n)-reflect(eye,vec3(0.,1.,0.));
     vec4 projected=mirrorMatrix*vec4(pavement+bounce*min(4.,.59*distance(cameraPosition,pavement)),1.);
     vec2 uv=projected.xy/max(.0001,projected.w);
     vec2 texel=1./vec2(textureSize(mirrorMap,0));
     uv=clamp(uv,texel,1.-texel);
     return textureLod(mirrorMap,uv,.32+blur*2.31).rgb;
   }
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 ground=pavement.xz;
    float footprint=length(fwidth(ground));
    vec4 basin=texture2D(sheet,ground*vec2(.032,.107)+vec2(.35,.721));
    float wheelOffset=abs(ground.y)-.871;
    float tracks=exp(-5.8*wheelOffset*wheelOffset);
    float shoulder=smoothstep(1.8,2.64,abs(ground.y));
    // Two scales, with an independent heading on the coarse pass, break up
    // the scan repeat. Compute slopes in the same metre-based UVs.
    vec2 pavingUV=ground*.408;
    vec2 stepUV=1./vec2(textureSize(paving,0));
    float grain=texture2D(paving,pavingUV).r;
    vec2 slopeRock=vec2(texture2D(paving,pavingUV+vec2(stepUV.x,0.)).r,
                        texture2D(paving,pavingUV+vec2(0.,stepUV.y)).r)-grain;
    float coarse=texture2D(paving,mat2(.8,.6,-.6,.8)*ground*.137+.315).r;
    float mineral=clamp((grain-.5)*1.77+(coarse-.5)*.65,-.47,.51)*hasPaving;
    float shoulderShade=1.-.37*smoothstep(2.42,2.85,abs(ground.y)+.053*(basin.r-.5));
    float mark=smoothstep(.384,.57,diffuseColor.r);
    diffuseColor.rgb*=.979-.09*tracks-.11*shoulder+.176*(basin.r-.5);
    diffuseColor.rgb*=shoulderShade*(1.+mineral*(1.-.46*mark));
    float glossMineral=mineral*.124+.049*tracks;
    roughnessFactor=clamp(roughnessFactor-glossMineral,.64,1.);
    float pool=0.;
    vec3 rippleN=vec3(0.);
    vec3 waterN=vec3(0.,1.,0.);
    if(wetness>.0001){
      vec4 grains=texture2D(sheet,ground*vec2(.132,.287));
      float detail=texture2D(sheet,ground*vec2(.372,.47)+.354).r;
      float fill=basin.r+.29*(grains.r-.5)+.144*(detail-.5)+.077*tracks+.064*shoulder+.108*(basin.a-.5)-.069*mineral;
      pool=smoothstep(.642,.793,fill+wetness*.21);
      vec3 r=ripple(ground,footprint);
      rippleN=r*mix(.22,1.,pool);
      vec2 slope=((basin.gb-.5)*.026+(grains.gb-.5)*.038)*mix(1.,.128,pool);
      slope+=rippleN.xy*.088;
      waterN=normalize(vec3(slope.x,1.,slope.y));
      float damp=wetness*(.92+.08*pool);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.435,.499,.568)-.161*pool,damp);
      roughnessFactor=mix(roughnessFactor,.46-.296*pool-glossMineral*(1.-pool),damp);
    }
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 facets=clamp(slopeRock*1.06,-.216,.216)*hasPaving*(1.-smoothstep(.009,.038,footprint));
    normal=normalize(normal-mat3(viewMatrix)*vec3(facets.x,0.,facets.y));
    normal=normalize(mix(normal,mat3(viewMatrix)*waterN,wetness*(.45+.53*pool)));
  `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    reflectedLight.indirectSpecular*=1.-wetness*useMirror*(.57+.395*pool);
  `).replace('#include <opaque_fragment>',`
    if(wetness>.0001){
      vec3 ray=normalize(pavement-cameraPosition);
      float grazing=pow(1.-clamp(dot(waterN,-ray),0.,1.),3.);
      if(useMirror>.5){
        vec3 reflected=puddleColor(ray,waterN,1.-pool);
        float strength=mix(.164+.286*grazing,.398+.453*grazing,pool);
        float w=wetness*strength;
        outgoingLight=mix(outgoingLight,reflected*vec3(.891,.951,1.),w);
      }
      outgoingLight+=wetness*rippleN.z*vec3(.096,.129,.149);
    }
    if(pathGlow>.001){
      float dx=mod(ground.x+6.,12.)-6.;
      vec3 emitter=vec3(-dx,.951,3.-ground.y);
      float dist2=dot(emitter,emitter);
      float light=exp(-.059*dist2)/dist2;
      vec3 tint=vec3(1.,.438,.122);
      vec3 halfway=normalize(normalize(emitter)+normalize(cameraPosition-pavement));
      float hi=pow(max(0.,dot(halfway,waterN)),86.)*wetness;
      outgoingLight+=tint*(2.34*diffuseColor.rgb+.35*hi)*light*pathGlow;
    }
    #include <opaque_fragment>
  `);
 };
 return (weather={},t=0,reflection)=>{
   shared.update();
   u.wetness.value=weather.wet??weather.rain??0;
   u.pathGlow.value=guideLight(weather);
   u.roadRain.value=weather.rain??0;
   u.rainTime.value=t;
   u.useMirror.value=reflection?.map&&reflection?.matrix?1:0;
   u.mirrorMap.value=reflection?.map||null;
   if(reflection?.matrix)u.mirrorMatrix.value=reflection.matrix;
 };
}
// The deck, voussoirs, piers and curbs share a program. Work in world metres
// so a small cap, a pier and the face of an arch have the same grain scale.
function masonryMaterial(shared){
 const m=new T.MeshStandardMaterial({roughness:.885,metalness:0});
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,shared.u);
  shader.vertexShader=`
    attribute float stoneKind;
    varying vec3 blockPos,stonePos,stoneFace;
    varying float role;
  `+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    stonePos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    blockPos=position;
    role=stoneKind;
    stoneFace=inverseTransformDirection(transformedNormal,viewMatrix);
  `);
  shader.fragmentShader=`
    varying vec3 blockPos,stonePos,stoneFace;
    varying float role;
    uniform float wetness,hasStone;
    uniform sampler2D limestone,sheet;
    float blockHash(vec2 p){
      vec3 s=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      s+=dot(s,s.yzx+33.33);
      return fract((s.x+s.y)*s.z);
    }
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 stoneN=normalize(stoneFace);
    vec3 axes=abs(stoneN);
    vec3 world=stonePos;
    bool archFace=role<1.5;
    bool wedge=role>1.5&&role<2.5;
    bool cap=role>2.5&&role<3.5;
    bool edging=role>3.5;
    bool facade=axes.z>=max(axes.x,axes.y);
    vec2 at=facade?world.xy:(axes.y>axes.x?world.xz:world.zy);
    float span=mod(world.x,12.)-6.;
    float arc=length(vec2(span,world.y+6.78));
    float reveal=1.-smoothstep(2.17,3.16,abs(world.z));
    float under=1.-smoothstep(2.07,3.16,abs(world.z));
    if(wedge&&!facade){
      at=vec2(world.z,atan(max(.0001,world.y+6.78),span)*5.27);
    }
    float px=max(length(dFdx(at)),length(dFdy(at)));
    float nearMask=1.-smoothstep(.045,.192,px);
    vec2 stoneUV=at*(edging ? 1.43:.562);
    vec4 field=texture2D(sheet,at*vec2(.058,.135)+.217);
    float cloud=texture2D(sheet,at*vec2(.31,.188)).r;
    float grain=texture2D(limestone,stoneUV).r;
    float bedding=texture2D(limestone,mat2(.956,.29,-.29,.956)*stoneUV*.422+.694).r;
    float topo=mix(.46*(field.a-.5),grain-.5,hasStone);
    float strata=mix(cloud-.5,bedding-.5,hasStone);
    float stain=texture2D(sheet,vec2(world.x*.596,world.y*.046)+.53).r;
    float weathering=clamp(.46+.67*topo+.76*strata+.35*(cloud-.5),0.,1.);
    float shade=1.;
    float bumpHeight=(.71*topo+.24*strata)*nearMask;
    float fracture=0.;
    // Each course has an independently staggered bond and differently
    // oxidised stones. Trace the curved underside in arc-length coordinates.
    if(archFace||cap||(wedge&&!facade)){
      float courseH=cap?.619:.344;
      vec2 q=at+vec2(.026*topo+.012*strata,.022*topo+.024*(field.r-.5));
      if(cap)q.y=0.;
      q.y+=.173;
      float row=floor(q.y/courseH);
      float lengthX=cap?1.34:mix(.548,.874,blockHash(vec2(row,4.67)));
      q.x+=lengthX*blockHash(vec2(row,7.46));
      vec2 dim=vec2(lengthX,courseH);
      vec2 cell=floor(q/dim);
      vec2 edges=(.5-abs(fract(q/dim)-.5))*dim;
      float distJoint=min(edges.x,edges.y);
      float aa=clamp(px*.39,.001,.058);
      float joint=(1.-smoothstep(.002,.012+aa,distJoint))*nearMask;
      float lip=(1.-smoothstep(.007,.025+aa,distJoint))*nearMask;
      float variation=blockHash(cell);
      vec3 hue=mix(vec3(.759,.714,.688),vec3(1.093,1.062,1.025),variation);
      hue+=vec3(-.062,.012,.103)*(blockHash(cell+18.)-.44);
      diffuseColor.rgb*=mix(vec3(.935),hue,nearMask);
      shade*=1.-.35*joint-.113*lip;
      bumpHeight+=.219*variation-.386*joint-.13*lip;
      fracture=joint;
    }
    if(!edging){
      // Sea salt, weathered runoffs, courses under the arch and the splash zone.
      float top=world.y;
      float soot=smoothstep(.0,.38,top+.94)*smoothstep(-.57,-.515,top);
      float capShadow=exp(-max(0.,-.54-top)*7.3)*step(top,-.537);
      float ledgeShadow=exp(-max(0.,-6.64-top)*9.7)*step(top,-6.635);
      float border=exp(-abs(arc-5.946)*13.)*step(-6.735,top);
      float streaks=smoothstep(.49,.818,stain+.195*(field.r-.5));
      float salt=smoothstep(.46,.78,weathering+stain*.12);
      float splash=1.-smoothstep(-9.66,-8.08,top+.543*(field.r-.5)+.386*topo+.27*(cloud-.5));
      float algae=smoothstep(.22,.94,splash)*smoothstep(.22,.67,stain+.37*cloud);
      float recess=under*(.35+.354*max(0.,-stoneN.y));
      shade*=max(.25,1.-recess-.242*capShadow-.204*ledgeShadow);
      shade*=1.-.245*border*float(archFace);
      shade*=1.-.20*streaks*(.35+.65*exp(min(0.,top+.33)*.49));
      shade*=1.-.075*soot;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.67,.68),splash);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.61,.512),algae);
      diffuseColor.rgb+=vec3(.023,.033,.026)*salt*(1.-algae);
      if(wedge)shade*=1.-.185*reveal;
    }else if(role>4.5){
      // Grit and darker, mossy pockets along the bedding strip at the curb.
      float dust=texture2D(limestone,world.xz*3.81).r-.5;
      float loam=smoothstep(.395,.69,field.r*.81+cloud*.31+.294*topo);
      diffuseColor.rgb=mix(vec3(.114,.068,.037),vec3(.069,.089,.024),loam);
      diffuseColor.rgb*=clamp(.78+.82*dust+.43*strata,.26,1.21);
      float gravel=smoothstep(.063,.212,dust-.452*topo);
      diffuseColor.rgb+=vec3(.11,.087,.065)*gravel;
      bumpHeight+=.62*dust+.19*gravel;
      shade*=.749+.263*smoothstep(.004,.027,world.y);
    }else{
      // Pale abraded arrises, dirt packed into joints and rust below rail sockets.
      vec3 edge=.5-abs(blockPos);
      float lipDist=facade ? min(edge.x,edge.y) : (axes.x>axes.y? min(edge.z,edge.y):min(edge.x,edge.z));
      float chipped=(1.-smoothstep(.014,.103,lipDist+topo*.123))*nearMask;
      float scuff=1.-smoothstep(.0,.231,world.y+.109*(field.r-.5));
      float moss=smoothstep(.47,.746,.312*cloud+.597*field.r+.293*strata)*scuff;
      float rust=exp(-abs(world.y-.568)*13.)*smoothstep(.28,.79,stain);
      shade*=1.-.27*scuff-.242*chipped*(1.-weathering);
      shade*=1.-.256*smoothstep(.548,.71,world.y)*(1.-smoothstep(.718,.738,world.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.633,.783,.527),moss);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.846,.514,.296),rust);
      float ironOxide=exp(-abs(world.y-.476)*7.9)*smoothstep(.27,.623,stain+.21*topo);
      float edgeWeather=smoothstep(.14,.338,world.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.89,.76,.63),ironOxide*edgeWeather);
      shade*=1.-.176*exp(-abs(world.y-.714)*16.4)*edgeWeather;
      diffuseColor.rgb+=.074*chipped*weathering;
      bumpHeight-=.23*chipped*(1.-weathering);
    }
    float patina=clamp(1.+1.17*topo+.636*strata+.29*(field.r-.5),.523,1.352);
    diffuseColor.rgb*=shade*patina*(1.-wetness*(.143+.164*max(stoneN.y,0.)));
    roughnessFactor=clamp(.852+.173*topo+.144*fracture-wetness*(.19+.29*max(stoneN.y,0.)),.28,1.);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 relief=vec3(clamp(dFdx(bumpHeight),-.224,.224),clamp(dFdy(bumpHeight),-.224,.224),0.);
    normal=normalize(normal-relief*nearMask*.81);
  `);
 };
 return m;
}
function masonry(geometry,kind){
 geometry.setAttribute('stoneKind',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(kind),1));
 return geometry;
}
// The raised soil runs back into the foot of the kerbstones. Join each
// four-metre section with identical end profiles so the inner edge stays sealed.
function shoulder(){
 const pos=[],idx=[],r=seedRandom(742623);
 const edge=[[-.196,-.004],[-.144,.011],[-.056,.025],[.052,.028],[.16,.045]];
 for(let i=0;i<=32;i++)for(let j=0;j<5;j++){
   const [z,y]=edge[j],t=i/32,p=i*5+j,seam=i===0||i===32;
   const height=j===0?y:y+(seam?0:.013*(r()-.5)+.004*sin(4*PI*t));
   pos.push(4*t-2,height,z+(seam?0:(r()-.5)*.057+.022*sin(t*tau*3)));
   if(i<32&&j<4)idx.push(p,p+1,p+5,p+5,p+1,p+6);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setIndex(idx);g.computeVertexNormals();
 return masonry(g,5);
}

function marineEnamel(shared){
 const m=new T.MeshStandardMaterial({roughness:.36,metalness:.32});
 m.userData.terrainRail=true;
 m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,shared.u);
   const vary='varying vec3 railPos,railNormal,railLocal;\n';
   shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     railPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
     railNormal=inverseTransformDirection(transformedNormal,viewMatrix);
     railLocal=position;
   `);
   shader.fragmentShader=vary+'uniform sampler2D sheet,limestone;uniform float wetness,hasStone;\n'+
     shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     vec3 eyeNormal=normalize(railNormal);
     vec2 paintUV=vec2(railPos.x+.44*railPos.z,railPos.y-.624*railPos.z);
     float grit=texture2D(limestone,paintUV*3.73).r-.5;
     float scale=texture2D(sheet,paintUV*vec2(.67,1.51)).r;
     float exposure=clamp(.5+.5*eyeNormal.y,0.,1.);
     float junction=abs(mod(railPos.x+2.,4.)-2.);
     float joint=1.-smoothstep(.142,.304,junction);
     float age=scale*.76+grit*.681*hasStone+.094*exposure+.139*joint;
     float chip=smoothstep(.763,.853,age);
     float edge=smoothstep(.713,.77,age)*(1.-chip);
     bool reflector=diffuseColor.r>.77&&diffuseColor.b<.121;
     if(reflector){
       // Prismatic amber glass with an inset, darker rim.
       vec2 uv=railLocal.xz;
       vec2 tile=uv*8.;
       tile.x+=.5*mod(floor(tile.y),2.);
       vec2 m=fract(tile)-.5;
       float bead=mix(1.-smoothstep(.16,.535,length(m)),.385,smoothstep(.27,.94,fwidth(tile.x)));
       float edgeLight=.58+.42*(1.-smoothstep(.769,.971,length(uv)));
       diffuseColor.rgb*=edgeLight*(.64+.48*bead);
       totalEmissiveRadiance+=edgeLight*vec3(.252,.074,.005)*(.43+.75*bead);
       metalnessFactor=.25;roughnessFactor=.193;
     }else{
       vec3 oxide=mix(vec3(.065,.025,.013),vec3(.25,.115,.038),scale);
       diffuseColor.rgb*=.806+.248*exposure+.196*grit;
       diffuseColor.rgb=mix(diffuseColor.rgb,oxide,chip);
       diffuseColor.rgb+=vec3(.086,.077,.057)*edge;
       diffuseColor.rgb*=1.-.254*joint;
       roughnessFactor=clamp(.334+.34*chip+.131*grit-.135*wetness,.153,.85);
       metalnessFactor=.219+.344*edge+.125*(1.-exposure);
     }
     float railBump=.109*grit-.181*chip+.084*edge;
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     normal=normalize(normal-vec3(dFdx(railBump),dFdy(railBump),0.));
   `);
 };
 return m;
}
// Tapered voussoirs have a small chamfer on both visible edges and meet
// radially around the arch. The central keystone uses the same profile.
function voussoir(){
 const v=[];
 function ring(z,ratio){
   const radius=5.59, angle=PI/54-.0013;
   return [[-.5,-1],[.5,-1],[.5,1],[-.5,1]].map(([x,y])=>
     [x*ratio,y*(radius+.706*x)*Math.tan(angle)*ratio,z]);
 }
 const rings=[ring(-3.118,.922),ring(-3.091,1),ring(3.091,1),ring(3.118,.922)];
 for(let j=1;j<4;j++){
   const a=rings[j-1],b=rings[j];
   for(let i=0;i<4;i++){
     const k=(i+1)%4;
     v.push(...a[i],...a[k],...b[k],...a[i],...b[k],...b[i]);
   }
 }
 const a=rings[0],b=rings[3];
 v.push(...a[0],...a[2],...a[1],...a[0],...a[3],...a[2],
   ...b[0],...b[1],...b[2],...b[0],...b[2],...b[3]);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.computeVertexNormals();
 return masonry(g,2);
}

function underWheels(hero){
 const c=document.createElement('canvas');c.width=c.height=128;let g=c.getContext('2d'),gradient=g.createRadialGradient(64,64,0,64,64,63);
 for(let [i,a] of [[0,1],[.22,.63],[.52,.24],[.84,.036],[1,0]])gradient.addColorStop(i,'rgba(255,255,255,'+a+')');
 g.fillStyle=gradient;g.fillRect(0,0,128,128);const map=new T.CanvasTexture(c);
 for(let [x,l,w,o] of [[0,3.15,1.38,.4],[-.64,.7,.25,.68],[.64,.7,.25,.68],[-.64,.35,.081,.88],[.64,.35,.081,.88]]){
  const q=mesh(hero,new T.PlaneGeometry(l,w),new T.MeshBasicMaterial({map,color:0x251726,transparent:true,opacity:o,depthWrite:false}),x,.002,0,false);q.rotation.x=-PI/2;q.userData.contactShadow=o;
 }
}
function guideLight({night=0,dusk=0,fog=0,storm=0}){
 return Math.max(night,.37*dusk,.21*fog,.29*storm);
}
export function createRoad(scene,hero,shadows=hero){
 const tex=surface();const asphalt=mat(0xfaf4ed,.96,0,{map:tex,bumpMap:tex,bumpScale:.008});
 const shared=sharedSurface(scene),weatherRoad=roadShader(asphalt,shared);
 const blocks=masonryMaterial(shared);
 const pavement=mesh(scene,new T.PlaneGeometry(471,6.28),asphalt,126,0,0,false);
 pavement.name='Asphalt';
 pavement.rotation.x=-PI/2;
 underWheels(shadows);
 const rand=seedRandom(163785),wear=seedRandom(45627);
 const chunks=[];
 const unit=new T.BoxGeometry(1,1,1),stone=masonry(new RoundedBoxGeometry(1,1,1,1,.053),4);
 const pebble=new T.IcosahedronGeometry(1,0),pier=masonry(new T.BoxGeometry(1,1,1),1);
 const ledge=masonry(new T.BoxGeometry(1,1,1),3),wedge=voussoir();
 const railing=new T.CylinderGeometry(1,1,1,16),soil=shoulder();
 const iron=marineEnamel(shared);
 const globe=new T.CylinderGeometry(.083,.083,1,18);
 const glass=mat(0xffe6b8,.32,.053,{emissive:0xff9842,emissiveIntensity:0});
 const white=0xffecbf;
 const groups=new Map();
 const lambert=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
 const matrix=new T.Object3D();
 function put(geo,color,x,y,z,w,h,d,a=0,b=0,c=0,cast=true){
  if(!groups.has(geo))groups.set(geo,[]);
  matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(a,b,c);matrix.updateMatrix();
  groups.get(geo).push([matrix.matrix.clone(),new T.Color(color),cast]);
 }
 function finish(){
  let container=group(scene);
  for(const [geo,arr] of groups){
   const material=geo.attributes.stoneKind?blocks:geo===railing?iron:geo===globe?glass:lambert;
   const inst=new T.InstancedMesh(geo,material,arr.length);
   arr.forEach(([m,c],i)=>{inst.setMatrixAt(i,m);inst.setColorAt(i,c)});
   inst.castShadow=arr.some(a=>a[2]);inst.receiveShadow=true;
   inst.computeBoundingSphere();container.add(inst);
  }
  groups.clear();return container;
 }
 // Limestone arches, trim that follows the intrados, masonry pillars and dark waterline.
 const span=12;
 let arch=new T.Shape();
 arch.moveTo(-6,-11);arch.lineTo(-6,-.28);arch.lineTo(6,-.28);arch.lineTo(6,-11);arch.lineTo(5.29,-11);
 arch.absarc(0,-6.78,5.29,0,PI,false);arch.lineTo(-5.29,-11);arch.closePath();
 const ag=masonry(new T.ExtrudeGeometry(arch,{depth:6.05,bevelEnabled:false,curveSegments:26}),1);ag.translate(0,0,-3.025);
 const voussoirs=[0xd3bc98,0xd6c4a5,0xe0caac,0xdbc6a3,0xc9ac89,0xe1c8a0];
 for(let i=-9;i<30;i++){
  const x=span*i;
  put(ag,0xc4aa8d,x+6,0,0,1,1,1);
  put(ledge,0x917b64,x+6,-.292,0,12,.52,6.24);
  put(ledge,0xd1b898,x+6,-.18,0,12,.197,6.41);
  put(ledge,0xc7ab86,x+6,-.403,0,12,.093,6.36);
  put(ledge,0x66584c,x+6,-.514,0,12,.087,6.295);
  put(pier,0xab9580,x,-8.85,0,2.21,5.25,6.56);
  put(pier,0x867561,x,-10,0,2.51,1.63,6.91);
  put(ledge,0xa1876b,x,-9.214,0,2.585,.166,6.97);
  put(ledge,0xe0c4a1,x,-6.42,0,2.4,.44,6.88);
  put(ledge,0x9a866d,x,-6.712,0,2.306,.152,6.718);
  put(ledge,0xcab597,x,-6.23,0,2.518,.124,6.96);
  for(const side of [-1,1])for(const dx of [2,10]){
    put(ledge,0x978671,x+dx,-.753,side*3.044,.335,.256,.191,0,0,0,false);
    put(unit,0x302a25,x+dx,-.741,side*3.148,.219,.11,.025,0,0,0,false);
    put(ledge,0xb2a08c,x+dx,-.834,side*3.195,.335,.057,.272,0,0,0,false);
  }
  for(let j=0;j<27;j++){
    const k=(j+.5)*PI/27,key=j===13;
    const shade=key?0xe8d3af:voussoirs[Math.floor(wear()*voussoirs.length)];
    put(wedge,shade,x+6+5.59*cos(k),-6.78+5.59*sin(k),0,
      key?.939:.681+.04*wear(),1,key?1.036:.994+.011*wear(),0,0,k,false);
  }
 }
 finish();
 const verge=createVerge(scene);
 const palette=[0xe9cd9f,0xefd6ac,0xdcc29f,0xd4b38c,0xa48b76,0xebc790,0xf2d1a3];
 for(let start=-108;start<360;start+=24){
  for(let s of [-1,1]){
   for(let j=0;j<24;j++){
    let x=start+j+.5;
    put(stone,palette[Math.floor(rand()*7)],x,.074+.008*wear(),(3.003+wear()*.011)*s,
      .982+.009*wear(),.166+.011*wear(),.33+.016*wear(),0,wear()*.008-.004,wear()*.009-.004,false);
    if(j%4===0)put(soil,0x927557,start+j+2,0,2.716*s,1,1,1,0,s>0?0:PI,0,false);
   }
   if(s===1||start>=72&&start<192)for(let j=0;j<6;j++){
    const x=start+j*4,z=s*3;
    put(stone,0xd9c6a6,x,.436,z,.236,.681,.241);
    put(stone,0xafa084,x,.194,z,.288,.079,.289);
    put(stone,0x976946,x,.707,z,.245,.074,.25);
    put(stone,0x78543e,x,.747,z,.266,.021,.267);
    put(stone,white,x,.787,z,.286,.068,.288);
    // Shielded brass guide lights follow the seaward piers.
    if(s===1&&x%12===0){
      put(railing,0x393932,x,.844,z,.112,.051,.112);
      put(railing,0x986835,x,.873,z,.094,.012,.094);
      put(globe,0xffffff,x,.951,z,1,.148,1,0,0,0,false);
      for(let k=0;k<6;k++){
        const a=k*PI/3;
        put(railing,0x6b4d2b,x+.084*cos(a),.951,z+.084*sin(a),.005,.163,.005,0,0,0,false);
      }
      put(railing,0x49392a,x,1.037,z,.117,.032,.117);
      put(railing,0x805632,x,1.061,z,.092,.022,.092);
      put(railing,0x52321b,x,1.083,z,.037,.025,.037);
    }
    // Small reflector housed in a cast bronze bezel, bolted into the pier.
    put(unit,0x655446,x,.542,z-s*.124,.099,.134,.013,0,0,0,false);
    put(railing,0x7d7257,x,.542,z-s*.133,.048,.011,.048,PI/2,0,0,false);
    put(railing,0xffa12f,x,.542,z-s*.141,.039,.009,.039,PI/2,0,0,false);
    put(railing,0x347767,x+2,.621,z,.041,4,.041,0,0,PI/2);
    put(railing,0x2f504d,x+2,.347,z,.023,4,.023,0,0,PI/2);
    for(const q of [-1,1]){
      put(railing,0xb9ac8a,x,.542+q*.056,z-s*.133,.0059,.007,.0059,PI/2,0,0,false);
      put(railing,0x594b37,x+.139*q,.621,z,.06,.061,.06,0,0,PI/2,false);
      put(railing,0x886441,x+.153*q,.621,z,.063,.013,.063,0,0,PI/2,false);
      put(railing,0x554438,x+.136*q,.347,z,.038,.052,.038,0,0,PI/2,false);
      put(railing,0x887454,x+.155*q,.347,z,.041,.009,.041,0,0,PI/2,false);
    }
   }
   if(s===-1&&!(start>=72&&start<192))put(unit,0x838638,start+12,-.133,-3.74,24,.26,1.36);
  }
  finish();
  for(let s of [-1,1]){
   for(let i=0;i<86;i++){
    let x=start+24*rand(),z=s*(2.692-rand()**3*.317);
    let v=.006+rand()*.019;
    let elevation=.001+.113*Math.max(0,Math.abs(z)-2.49);
    put(pebble,rand()>.43?0xac906f:0x76634f,x,elevation,z,.008+v,.004+v*.42,v,0,rand()*3,0,false);
   }
  }
  chunks.push([finish(),start+12]);
 }
 return (x,wide,weather,t,reflection)=>{
   glass.emissiveIntensity=.013+guideLight(weather)*6.87;
   const fade=1-Math.min(1,Math.abs(hero.position.y)*1.92);
   for(const item of shadows.children)if(item.userData.contactShadow){
     item.visible=fade>.003;item.material.opacity=item.userData.contactShadow*fade;
   }
   weatherRoad(weather,t,reflection);
   verge(x,wide,weather,t);
   for(const [gravel,cx] of chunks)gravel.visible=Math.abs(x-cx)<(wide?88:34);
 };
}
