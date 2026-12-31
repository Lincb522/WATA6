import {dissolve} from './dissolve.js';
import {postSource} from './shaderSources.js';
import * as T from 'three';
import {frameHistory,motionBounds} from './opticSettings.js';
import {fxaa} from './opticShaders.js';

// Reprojection in two coordinate systems. The bike and bird travel with
// the tracking camera while the road, rock and village pass behind them.
const vs=postSource('gl.resolveVertex',()=>'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}');
const fs=postSource('gl.accumulate',()=>`
 varying vec2 st;
 uniform sampler2D colorNow,previous,depth;
 uniform vec2 texel,phaseDelta;
 uniform vec4 vehicle;
 uniform mat4 toBike,staticUV,riderUV;
 uniform float near,far,weight,shutter,blurGain;
 uniform bool photograph,enhanced;
 float y(vec3 rgb){return dot(rgb,vec3(.226,.703,.071));}
 float meters(float z){return near/((1.-z)+z*near/far);}
 float logZ(float z){return log2(1.+meters(clamp(z,0.,1.)))/max(10.,log2(1.+far));}
 void main(){
   vec3 rgb=texture2D(colorNow,st).rgb;
   float z=texture2D(depth,st).r,d=logZ(z);
   if(photograph){
      if(weight>0.)rgb=mix(rgb,texture2D(previous,st).rgb,weight);
   }else if(weight>0.||shutter>.001){
      vec4 clip=vec4(st*2.-1.,2.*z-1.,1.);
      vec4 q=toBike*clip;
      vec3 local=q.xyz/q.w;
      vec3 a=abs(local-vec3(.31,1.365,0.));
      bool rider=a.y<1.35 && a.x<1.64 && (a.z<.48 || (a.z<2.94 && a.y<.99 && a.x<1.34));
      if(vehicle.w>1.5){
        // Rounded upright volume, centred above the feet. Taper at
        // the crown and soles to keep the ground in the static pass.
        vec3 a=abs(local-vec3(.06,vehicle.y*.5,0.));
        vec3 d=vec3(a.x/vehicle.x,max(0.,a.y-vehicle.y*.5+.29)/.29,a.z/vehicle.z);
        rider=dot(d*d,d*d)<1.;
      }else if(vehicle.w< -1.5)rider=false;
      else if(vehicle.w>.5)rider=length(local/max(vec3(.1),vehicle.xyz))<1.09;
      bool fixedPanel=vehicle.w<-.5&&meters(z)<(vehicle.w< -1.5?vehicle.x:1.78);
      vec4 last=rider?riderUV*clip:staticUV*clip;
      if(fixedPanel)last=clip;
      vec3 prev=.5+.5*last.xyz/max(last.w,.00001);
      vec2 uv=prev.xy;
      vec2 velocity=uv-st-phaseDelta*texel;
      if(weight>0. && last.w>.001 && max(abs(uv.x-.5),abs(uv.y-.5))<.5){
        vec4 old=texture2D(previous,uv);
        vec2 x=vec2(texel.x,0.),v=vec2(0.,texel.y);
        vec3 l=texture2D(colorNow,st-x).rgb,r=texture2D(colorNow,st+x).rgb;
        vec3 t=texture2D(colorNow,st+v).rgb,b=texture2D(colorNow,st-v).rgb;
        vec3 lower=min(rgb,min(min(l,r),min(t,b)));
        vec3 upper=max(rgb,max(max(l,r),max(t,b)));
        vec3 m=(l+r+t+b+rgb)*.2;
        vec3 second=(l*l+r*r+t*t+b*b+rgb*rgb)*.2;
        if(enhanced){
          vec3 a0=texture2D(colorNow,st+x+v).rgb,a1=texture2D(colorNow,st-x-v).rgb;
          vec3 a2=texture2D(colorNow,st+x-v).rgb,a3=texture2D(colorNow,st-x+v).rgb;
          m=(m*5.+a0+a1+a2+a3)/9.;
          second=(second*5.+a0*a0+a1*a1+a2*a2+a3*a3)/9.;
          lower=min(lower,min(min(a0,a1),min(a2,a3)));
          upper=max(upper,max(max(a0,a1),max(a2,a3)));
        }
        vec3 dev=1.25*sqrt(max(vec3(0.),second-m*m))+.008;
        vec3 hist=clamp(old.rgb,max(m-dev,lower-.009),min(m+dev,upper+.009));
        float rejection=abs(logZ(prev.z)-old.a);
        float trust=(1.-smoothstep(.0035,.028,rejection))*(1.-smoothstep(.09,.32,abs(y(hist-rgb))));
        // Root motion cannot describe an independently swinging limb.
        if(rider||fixedPanel)trust*=1.-.72*max(0.,abs(vehicle.w)-2.);
        rgb=mix(rgb,hist,trust*weight);
      }
      // Symmetric, depth-aware shutter over the measured screen velocity.
      // No history blending is required to produce motion blur.
      float speed=length(velocity/texel);
      if(!rider&&!fixedPanel&&last.w>.001&&speed>1.8&&shutter>.001&&meters(z)<far*.96){
        float arc=clamp(1./(271.*min(texel.x,texel.y)),5.5,14.);
        vec2 dir=velocity*min(.5*shutter,arc*blurGain/max(1.,speed));
        vec3 sum=rgb*2.;float total=2.;
        int taps=blurGain>1.05||length(dir/texel)>5.5?12:6;
        for(int i=0;i<12;i++){
          if(i>=taps)break;
          float phase=2.*float(i)/float(taps-1)-1.;
          vec2 uv2=st+dir*phase;
          float delta=abs(logZ(texture2D(depth,uv2).r)-d);
          float k=(1.-.37*phase*phase)*(1.-smoothstep(.002,.011,delta));
          sum+=texture2D(colorNow,uv2).rgb*k;total+=k;
        }
        rgb=mix(rgb,sum/total,min(.86,.66*blurGain)*smoothstep(1.8,6.,speed));
      }
   }
   gl_FragColor=vec4(rgb,d);
 }`);
const finalFs=postSource('gl.display',()=>`
 uniform sampler2D finalMap,priorMap;
 uniform float reveal;
 uniform vec2 texel;
 uniform float sharpness,edgeFilter;
 varying vec2 st;
 vec3 sceneRGB(vec2 p){return textureLod(finalMap,p,0.).rgb;}
 ${fxaa(false)}
 void main(){
    vec3 col=sceneRGB(st);
    vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
    vec3 around=(sceneRGB(st+dx)+sceneRGB(st-dx)+sceneRGB(st+dy)+sceneRGB(st-dy))*.25;
    vec3 detail=clamp(col-around,vec3(-.081),vec3(.081));
    if(edgeFilter>.001)col=mix(col,fxEdge(st,texel,col),edgeFilter);
    col+=detail*(.21*sharpness);
    if(reveal<1.)col=mix(textureLod(priorMap,st,0.).rgb,col,reveal);
    gl_FragColor=vec4(col,1.);
 }`);

export function resolve(r,camera,hero,post,ortho,quad,depth){
 const make=()=>new T.WebGLRenderTarget(2,2,{depthBuffer:false});
 const cut=dissolve(),current=make(),ab=[make(),make()];
 const texel={value:new T.Vector2()},matrix=()=>new T.Matrix4();
 const u={texel,near:{value:camera.near},far:{value:camera.far},depth:{value:depth},
    staticUV:{value:matrix()},riderUV:{value:matrix()},toBike:{value:matrix()},
    previous:{value:ab[0].texture},colorNow:{value:current.texture},photograph:{value:false},
    phaseDelta:{value:new T.Vector2()},vehicle:{value:new T.Vector4()},blurGain:{value:1},
    sharpness:{value:1},edgeFilter:{value:0},enhanced:{value:false},
    priorMap:{value:null},reveal:{value:1},weight:{value:0},shutter:{value:0},finalMap:{value:null}};
 const accum=new T.ShaderMaterial({vertexShader:vs.read(),fragmentShader:fs.read(),uniforms:u});
 const display=new T.ShaderMaterial({vertexShader:vs.read(),fragmentShader:finalFs.read(),uniforms:u});
 const pv=matrix(),inv=matrix(),old=matrix(),oldBike=matrix(),history=frameHistory(camera);
 let index=0,spare;
 function size(w,h){
   for(const surface of [current,...ab])surface.setSize(w,h);
   spare?.dispose();spare=undefined;cut.reset();
   texel.value.set(1/w,1/h);history.reset();
 }
 function start(t,temporal,still,k,settings,w){
   u.near.value=camera.near;u.far.value=camera.far;
   if(!k){
     const blend=cut.update(w,history,ab,index,()=>{
       const target=make();target.setSize(current.width,current.height);return target;
     });
     spare=blend.image;
     u.reveal.value=blend.mix;
   }
   const state=history.start(t,temporal,still,k,settings);
   if(state.x||state.y){
     const p=camera.projectionMatrix;
     p.elements[8]=2*state.x*texel.value.x;p.elements[9]=2*state.y*texel.value.y;
     camera.projectionMatrixInverse.copy(p).invert();
   }
   pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   inv.copy(pv).invert();hero.updateWorldMatrix(true,false);
   u.toBike.value.copy(hero.matrixWorld).invert().multiply(inv);
   u.staticUV.value.multiplyMatrices(old,inv);
   u.riderUV.value.multiplyMatrices(old,oldBike).multiply(u.toBike.value);
   old.copy(pv);oldBike.copy(hero.matrixWorld);
   u.photograph.value=state.photo;u.weight.value=state.weight;u.shutter.value=state.shutter;
   u.phaseDelta.value.set(state.shiftX,state.shiftY);u.blurGain.value=settings.motion;
   u.sharpness.value=settings.sharp;u.edgeFilter.value=settings.fxaa;
   u.enhanced.value=settings.plus;motionBounds(u.vehicle.value,w);
   return state.noise;
 }
 function finish(last,weather){
    camera.updateProjectionMatrix();
    u.previous.value=ab[index].texture;index=1-index;
    quad.material=accum;r.setRenderTarget(ab[index]);r.render(post,ortho);
    fs.linked(r,accum,vs);
    if(last){
      u.finalMap.value=ab[index].texture;
      u.priorMap.value=spare?.texture??u.finalMap.value;
      quad.material=display
      if(weather?.gradePass)weather.gradePass(post,ortho,weather)
      else {r.setRenderTarget(null);r.render(post,ortho)}
      finalFs.linked(r,display,vs);
    }
 }
 return {start,size,finish,current};
}
