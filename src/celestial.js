import {buildSteps,consumeArt,saveArt} from './regionPrep.js';
import * as T from 'three';
import {group,seedRandom,clamp,tau,cos,sin} from './model.js';

let dustMap,starField;
// A repeating equatorial strip in Galactic coordinates. Successive octaves
// share the same longitude period so there is no seam when looking behind.
function* dust(){
 const rnd=seedRandom(77146),noise=Float32Array.from({length:65536},()=>2*rnd()-1);
 function cloud(u,v,n){
   const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);
   let p=x-i,q=y-j;
   p*=p*(3-2*p);q*=q*(3-2*q);
   const a=(i&(n-1))&255,b=((i+1)&(n-1))&255,c=(j&255)*256,d=((j+1)&255)*256;
   return (noise[c+a]*(1-p)+noise[c+b]*p)*(1-q)+(noise[d+a]*(1-p)+noise[d+b]*p)*q;
 }
 const w=1536,h=200,key='galaxy-v1',saved=consumeArt(key,Uint8Array,w*h*4);
 const pixels=saved||new Uint8Array(w*h*4);
 if(!saved)for(let j=0,index=0;j<h;j++)for(let i=0;i<w;i++){
   if(!i&&!(j%4))yield;
   const u=(i+.5)/w,v=(j+.5)/h-.5;
   const x=u+.008*cloud(u,v*.132,16),y=v+.069*cloud(u,v*.081,32)+.024*cloud(u,v*.118,128);
   const a=cloud(x,y*.134,32),b=cloud(x,y*.146,64),c=cloud(x,y*.146,128);
   const d=cloud(u,y*.112,256),e=cloud(u,y*.158,512);
   const gas=a*.47+b*.29+c*.23+d*.148+e*.131;
   const knot=clamp(.45+.72*gas);
   const center=1/(1+43*(1-cos((u-.241)*tau)));
   const core=1/(1+71*y*y),veil=1/(1+52*v*v);
   const lane=y+.026*cos(tau*u*9)+.077*gas-.024;
   const absorption=1-.922/(1+1224*lane*lane);
   const falloff=clamp((.5-Math.abs(v))*6);
   const gain=falloff*(.88+.23*rnd())*(.39+.85*center);
   const light=gain*core*absorption*(.14+1.19*knot*knot);
   const blue=gain*veil*(.29+.81*knot)*(.63-.21*b);
   const glow=gain*core*clamp(.21+gas+.362*c)**3;
   pixels[index++]=Math.min(255,184*light+31*blue+172*glow);
   pixels[index++]=Math.min(255,147*light+58*blue+34*glow);
   pixels[index++]=Math.min(255,136*light+159*blue+97*glow);
   pixels[index++]=255;
 }
 if(!saved)saveArt(key,pixels);
 const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat);
 tex.wrapS=T.RepeatWrapping;tex.generateMipmaps=true;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
 return tex;
}
// Tiny radial fans taper to zero in linear light. Unlike point primitives
// these have the same angular size on WebGPU, WebGL and retina canvases.
function* dustStars(){
 const rnd=seedRandom(94131),pos=[],col=[],idx=[];
 const colors=[0xffd8aa,0xafcaff,0xfff3ec,0x9abaff,0xaebfff,0xf9cfce].map(c=>new T.Color(c));
 for(let i=0;i<8230;i++){
   if(!(i%512))yield;
   const a=tau*rnd(),b=(rnd()+rnd()+rnd()-1.5)*(i%6?.161:.57);
   const x=-cos(a),z=sin(a),cb=cos(b),sb=sin(b),r=547;
   const size=.282+.473*rnd()**4,center=pos.length/3;
   const k=colors[(rnd()*colors.length)|0],brightness=.024+.271*rnd()**4;
   pos.push(r*x*cb,r*sb,r*z*cb);col.push(k.r*brightness,k.g*brightness,k.b*brightness);
   for(let j=0;j<4;j++){
     const u=size*cos(j*tau/4),v=size*sin(j*tau/4);
     pos.push(x*(r*cb-v*sb)+z*u,r*sb+v*cb,z*(r*cb-v*sb)-x*u);col.push(0,0,0);
     idx.push(center,center+1+j,center+1+(j+1)%4);
   }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));geometry.setIndex(idx);
 geometry.computeVertexNormals();
 return geometry;
}
const galaxy=buildSteps(function*(){
 dustMap=yield* dust();
 starField=yield* dustStars();
});
export function* milkyWay(sky,lunar){
 while(!galaxy.step())yield;
 const base=group(sky);
 base.rotation.set(lunar?-.029:.048,lunar?.215:0,lunar?-.251:-.347,'YXZ');
 const options={side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false};
 const band=new T.Mesh(new T.SphereGeometry(548,128,23,0,tau,Math.PI*.37,Math.PI*.26),
   new T.MeshBasicMaterial({...options,map:dustMap,color:new T.Color(.25,.246,.32)}));
 const specks=new T.Mesh(starField,
   new T.MeshBasicMaterial({...options,vertexColors:true,opacity:lunar?.94:1}));
 for(const o of [band,specks]){
   o.material.forceSinglePass=true;o.renderOrder=-65;o.frustumCulled=false;base.add(o);
 }
}
