import {shader} from './opticShaders.js'

// Sample visibility along the sunward ray of a low-resolution volume slice.
// Samples outside the view stay lit. The depth window avoids treating the
// reverse side of a distant building as a solid wall to infinity.
export function shaft(gpu){
 const sample=gpu?'sceneZ(uv)':'unpackZ(textureLod(depth,uv,0.).r)'
 return shader(`
float sunVisibility(vec3 p,vec3 sunView,vec2 scale,float jitter,float quality){
 float occlusion=0.;
 for(int j=0;j<3;j++){
   if(j==1&&quality<13.){break;}
   if(j==2&&quality<21.){break;}
   float distanceL=(.8+jitter)*(.56+min(4.8,-p.z*.126))*pow(3.2,float(j));
   vec3 testPoint=p+sunView*distanceL;
   if(testPoint.z>-.12){break;}
   vec2 uv=.5-.5*testPoint.xy/(scale*testPoint.z);
   vec2 bounds=min(uv,1.-uv);
   if(min(bounds.x,bounds.y)<.001){break;}
   float along=-testPoint.z-${sample};
   float width=1.5+.59*distanceL-.025*p.z;
   float inside=smoothstep(.015,.18,along)*(1.-smoothstep(width,3.*width,along));
   occlusion=max(occlusion,inside);
 }
 return 1.-.92*occlusion;
}`,gpu)
}
