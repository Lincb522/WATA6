import * as T from 'three';
import {bone} from './rig.js';
import {V,sin,cos,PI,seedRandom,mat,loft,mesh,group,mix,smooth,clamp} from './model.js';
// A field of interlocking barbs in the direction of the feather tract, at two lengths.
const fluff=(()=>{
 const n=512,b=new Uint8Array(n*n*4),rand=seedRandom(5527);
 const seeds=Float32Array.from({length:16384},()=>rand());
 function fb(x,y){
   const i=Math.floor(x),j=Math.floor(y),a=smooth(0,1,x-i),c=smooth(0,1,y-j);
   const h=(x,y)=>seeds[((y&127)<<7)+(x&127)];
   return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),c)-.5
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=2*PI*x/n,v=2*PI*y/n;
   const f=2.6*sin(4*u+sin(3*v))+sin(5*v+2*u)+1.4*sin(7*u-4*v);
   const bend=cos(2*v+3*u)+.42*sin(u*4+7*v);
   let g=fb(x*.22,y*.037)*.63+fb(x*.37+f,y*.072)*.37;
   let a=sin(79*u+f*1.3+bend*2)*.47+cos(163*u+f*4.1+2.7*bend)*.31+g*.45;
   let broad=sin(13*u+cos(5*v+u)+sin(7*v))*sin(v*4+2*u);
   let k=(y*n+x)*4;
   const strand=fb(.58*x+.27*f+.8*bend,.018*y+.043*bend);
   const loft=fb(.121*x+.42*bend,.031*y+.144*f);
   let lum=235+12*a+19*g+7*broad+24*strand+22*loft+11*(rand()-.5);
   b[k]=b[k+1]=b[k+2]=Math.min(255,lum);b[k+3]=255;
 }
 const t=new T.DataTexture(b,n,n);t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true;
 return t;
})();
const tract=mat(0xffffff,.91,0,{vertexColors:true,map:fluff,bumpMap:fluff,bumpScale:.00346});
export function coat(root,rows,isHead=false){
 const n=isHead?56:64,segments=isHead?116:74;
 const o=loft(root,tract,'y',rows,segments,n,(p,t,a)=>{
    let x=p[0],y=p[1],z=p[2],k=.00094*(sin(13*a+t*13)+.51*cos(23*a-8*t));
    p[0]+=k*sin(a);p[2]+=k*cos(a);
    let shade=isHead?.955+.072*smooth(-.15,.137,y):.822+.196*smooth(1.118,1.41,y);
    const plume=sin(22*a+6*t+sin(4*a+11*t))+.49*cos(39*a-9*t);
    shade*=1.+.014*plume;
    if(isHead)shade*=1.-.074*smooth(-.31,-.138,y)*smooth(.024,.142,x);
    if(!isHead)shade*=1.-.11*Math.exp(-((y-1.78)**2)*188.);
    const c=new T.Color(0xfffdf6).lerp(new T.Color(0xffe4af),isHead?smooth(.065,.23,y)*.52:.16*smooth(1.8,2.33,y));
    if(isHead){
      const edge=Math.hypot((x-.092)/.119,(y-.028)/.081);
      c.lerp(new T.Color(0xf6b96f),.69*(1.-smooth(.63,1.184,edge)));
      shade*=1.-.34*smooth(.098,.142,y)*smooth(-.169,.013,x);
    }
    return c.multiplyScalar(shade);
 });
 const p=o.geometry.attributes.position,ns=o.geometry.attributes.normal;
 const uv=[];
 for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const sweep=isHead?1.22*smooth(-.31,-.06,y)-.39*smooth(.02,.17,y):.129+1.14*(1-smooth(1.46,1.98,y));
   const a=cos(sweep),b=sin(sweep);
   uv.push((x*a-y*b+z*.41)*3.45,(x*b+y*a+z*.43)*1.86);
 }
 o.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 // Fine tapered down follows the tangent plane of the skin. The plumes keep
 // their roots under the coat and project only a few millimetres at the edge.
 const pos=[],norm=[],col=[],idx=[],random=seedRandom(isHead?41565:93754);
 const count=isHead?21300:15100;
 for(let i=0;i<count;i++){
   const h=1+random()*(segments-2.1),k=random()*n;
   const j=h|0,l=k|0;
   function partial(attr){
    const v=row=>V().fromBufferAttribute(attr,n*row+l).lerp(V().fromBufferAttribute(attr,n*row+(l+1)%n),k-l);
    return v(j).lerp(v(j+1),h-j);
   }
   const v=partial(p),N=partial(ns).normalize(),s=v.z>0?1:-1;
   const {x,y,z}=v;
   if(isHead&&x>.014&&y<.062&&y>-.19){
     if(Math.hypot((x-.093)/.069,(y-.028)/.047)<.995 || x>.157 || y<-.083)continue;
   }
   const swept=isHead?smooth(-.239,.012,y):1.-smooth(1.456,1.92,y);
   const back=isHead?1-smooth(-.28,-.071,x):0;
   const flow=V(-.09-1.14*swept+.069*sin(y*19),-.94+.845*swept+back*.35,.081*(random()-.5)*s);
   const L=flow.addScaledVector(N,-N.dot(flow)).normalize();
   const cross=V().crossVectors(N,L).normalize();
   L.addScaledVector(cross,.136*(random()-.5)+.081*sin(22*x-6*y)+.051*sin(64*z+41*y)).normalize();
   const brow=isHead?smooth(.005,.064,x)*smooth(-.21,-.083,y):0;
   const length=(1.-.56*brow)*(isHead?(y>-.108?.013:.02):.024)*(1.+.823*random())*(1.+back*.29);
   const lift=(.0013+.00261*random())*(1.+back*.32)*(1.-.38*brow);
   const width=(.00049+random()**2*(isHead?.00169:.00239))*(1.-.55*brow);
   const tint=(.833+.152*random())*(isHead?.986:.975+.046*smooth(1.1,1.4,y));
   const off=pos.length/3;
   for(const [a,b,c,r] of [[-.09,-.6,-.51,.76],[.36,-1,.64,.919],[.36,1,.65,.993],[1,0,1,1.10]]){
     const tmp=v.clone().addScaledVector(L,a*length).addScaledVector(cross,b*width).addScaledVector(N,lift*c-a*a*length*length*(isHead?1.44:.97));
     const normal=N.clone().addScaledVector(cross,.096*b).addScaledVector(L,.12*a).normalize();
     pos.push(...tmp.toArray());norm.push(...normal.toArray());
     col.push(tint*r,tint*r*.971,tint*r*(isHead?.895:.917));
   }
   idx.push(off,off+1,off+2,off+1,off+3,off+2);
 }
 const g=new T.BufferGeometry();g.setIndex(idx);
 for(const [key,data] of [['position',pos],['normal',norm],['color',col]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
 const down=mesh(o,g,mat(0xffffff,.96,0,{vertexColors:true}),0,0,0,false);down.name='Contour feathers';
 return o;
}
export function bodyShape(body){
 return coat(body,[
   [.978,0,-.294,.007,.003],[1.021,0,-.299,.161,.205],[1.109,0,-.345,.258,.398],
   [1.238,0,-.365,.321,.514],[1.354,0,-.354,.334,.542],[1.471,0,-.294,.302,.479],
   [1.571,0,-.173,.239,.376],[1.669,0,-.048,.181,.248],[1.769,0,.002,.147,.184],
   [1.805,0,-.008,.132,.143],[1.819,0,-.012,.067,.061],[1.823,0,-.012,.003,.004]
 ]);
}
export function nape(h){
 const crest=bone(h,'Crest',-.051,.116,0);
 const pos=[],norm=[],col=[],idx=[],r=seedRandom(9832);
 for(let i=0;i<640;i++){
   const a=(r()-.5)*2, b=r(),s=Math.sqrt(1-a*a),u=.033+.116*b;
   const spread=s*(.041+.081*b);
   const x0=-.032-.069*b,y0=-.079+.025*r()+spread,z0=a*(.155-.062*b);
   const len=.117+(.056+.051*r())*s;
   let k=pos.length/3;
   let breadth=.00137+.008*r()**3,turn=.11+.14*b+.21*r();
   const hue=.824+.151*r(), puff=(.15+.78*r())*(.44+.56*b);
   for(let j=0;j<=6;j++){
     const t=j/6;
     for(let sign of [-1,1]){
       let w=sign*breadth*(1.-t**1.32);
       let flutter=.0021*sin(12*t+b*71.+18*a);
       pos.push(x0-t*len,y0+.026*sin(t*PI*.88)*s+.025*puff*t-turn*t*t*.244+.335*flutter-w*a,
                z0*(1.-.37*t*t)+s*w+.006*t*sin(6*a+11*b));
       const N=V(-t*.23,s+.038*sign*a,a-.083*sign).normalize();
       norm.push(...N.toArray());
       let c=hue*(.79+.24*t);col.push(c,c*(.894+.08*t),c*(.704+.15*t));
     }
     if(j){let q=k+2*j;idx.push(q-2,q,q+1,q-2,q+1,q-1)}
   }
 }
 const g=new T.BufferGeometry();g.setIndex(idx);
 for(const [key,data] of [['position',pos],['normal',norm],['color',col]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
 const m=mat(0xffffff,.94,0,{vertexColors:true});
 mesh(crest,g,m,0,0,0,false);
 return crest;
}
