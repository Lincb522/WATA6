import * as T from 'three';
import {group,seedRandom,smooth,clamp,sin,cos,mix} from './model.js';
import {buildSteps,requestArt,consumeArt,saveArt} from './regionPrep.js';
import {highlands,n2,wrap,mapSteps,prefetchHeights} from './vistasTerrain.js';
import {archipelago,bayShore,shoreSources} from './vistasCoast.js';

// Backlit condensate with multiple lobes, turbulent edges and internal shadow.
function* condensate(seed){
 const r=seedRandom(seed),w=256,h=128,key='cloud-v1-'+seed;
 const saved=consumeArt(key,Uint8Array,w*h*4),data=saved||new Uint8Array(w*h*4),lobes=[];
 for(let i=0;i<22;i++){
   const x=r()*1.55-.775,h=(.24+.51*r())*(1-.86*x*x);
   lobes.push([x,h*.44-.259,.14+.21*r(),h*.83]);
 }
 if(!saved)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   if(!i&&!(j%8))yield;
   const x=i/w*2-1,y=j/h*2-1,off=(j*w+i)*4;
   const n=.6*n2(i*89,j*161,8)+.34*n2(i*89,j*161,16)+.23*n2(i*89,j*161,32)+.16*n2(i*89,j*161,64)+.085*n2(i*89,j*161,128);
   let field=-2;
   for(const [cx,cy,sx,sy] of lobes){
     const a=(x-cx)/sx,b=(y-cy)/sy;
     field=Math.max(field,1-a*a-b*b);
   }
   const alpha=smooth(-.81,1.09,field+n*1.3)*(1-smooth(.632,1,Math.abs(x)))*(1-smooth(.512,.987,Math.abs(y)));
   const light=.44+.5*smooth(-.52,.53,y-.296*n)-.094*n+.076*field;
   data[off]=255*clamp(light+.046);data[off+1]=255*clamp(light+.068);data[off+2]=255*clamp(light+.139);data[off+3]=alpha*255;
 }
 if(!saved)saveArt(key,data);
 const tex=new T.DataTexture(data,w,h);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
function clouds(root,atlas,land){
 const random=seedRandom(land?172698:235932),stacks=[];
 const palettes=atlas.map(map=>new T.SpriteMaterial({map,depthWrite:false,transparent:true}));
 for(let i=0;i<57;i++){
   const x=random()*32000,z=(i%2?1:-1)*(land?1240+4870*random():1800+6551*random());
   const y=land?339+1075*random():454+803*random();
   const width=798+2000*random();
   for(let k=0;k<3;k++){
     const p=new T.Sprite(palettes[(random()*3)|0]);
     const s=width*(.51+.81*random());
     p.scale.set(s,s*(.102+.169*random()),1);root.add(p);
     stacks.push({p,x:x+(random()-.5)*width*.9,y:y+random()*119,z:z+(random()-.5)*978,rate:1.2+3.64*random()});
   }
 }
 const sunset=new T.Color(0xffb891),night=new T.Color(0x314158),storm=new T.Color(0x7a889b);
 return (route,t,w)=>{
   for(const mat of palettes){
     mat.color.set(0xf9fbff).lerp(sunset,w.dusk||0).lerp(storm,w.cover||0).lerp(night,w.night||0);
     mat.opacity=Math.min(1,((land?.386:.51)+.294*(w.cover||0))*(w.graphics?.clouds??100)/100);
   }
   for(const {p,x,y,z,rate} of stacks){
     const dx=wrap(x-route+t*rate);
     p.visible=(w.graphics?.clouds??100)>0&&Math.abs(dx)<Math.min(w.graphics?.range??18000,13200);
     if(p.visible)p.position.set(dx,y+19*sin(.026*t+x),z+82*cos(.012*t+rate));
   }
 };
}

export function vistas(scene){
 let sea=group(),air=group(),bay=group();
 const seeds=[243211,54651,366344];
 if(!mapSteps.ready)requestArt(['mountain-textures-v1']);
 requestArt(seeds.map(n=>'cloud-v1-'+n));
 const textures=buildSteps(function*(){
   yield;
   const maps=[];
   for(const seed of seeds)maps.push(yield* condensate(seed));
   return maps;
 });
 const islands=buildSteps(function*(){
   while(!mapSteps.step())yield;
   const holder=group(sea),paint=yield* archipelago(holder);
   paint(0,0,{});
   return {paint,source:shoreSources(holder)};
 });
 const builds={
   bay:buildSteps(function*(){
     while(!islands.step())yield;
     const shared=islands.take();
     const update=yield* bayShore(bay,shared.source);
     shared.source=null;
     return update;
   }),
   reef:buildSteps(function*(){
     while(!textures.step())yield;
     const cloud=clouds(sea,textures.take(),false);
     while(!islands.step())yield;
     const {paint}=islands.take();
     return (x,t,w)=>{cloud(x,t,w);paint(x,t,w)};
   }),
   alps:buildSteps(function*(){
     prefetchHeights();
     while(!textures.step())yield;
     while(!mapSteps.step())yield;
     const atlas=textures.take(),cloud=clouds(air,atlas,true);
     const paint=yield* highlands(air,atlas[0]);
     return (x,t,w)=>{cloud(x,t,w);paint(x,t,w)};
   })
 };
 let active;
 function show(course,hero,camera,w={}){
   const next=course?.bay?bay:course?.region==='reef'||course?.deck?sea:course?.region==='alps'?air:null;
   if(active!==next){
     active?.removeFromParent();
     active=next;
     if(active)scene.add(active);
   }
   if(!next)return;
   if(next===bay){builds.bay.take()(w);return}
   const x=(course.start||0)+(course.travel||0),t=course.t||0;
   next.position.set(hero.position.x,0,next===sea?342:0);
   builds[next===sea?'reef':'alps'].take()(x,t,w);
 }
 const name=key=>key==='deck'?'reef':key==='runway'?'alps':key;
 const roots={bay,reef:sea,alps:air};
 show.evict=(keep,trees)=>{
   if(!keep.has('alps')&&builds.alps.reset()){
     if(active===air)active=null;
     trees.add(air);roots.alps=air=group();
   }
   // Bay geometry is derived from the reef survey. Rebuild them together.
   if(!keep.has('reef')&&!keep.has('bay')&&!keep.has('deck')&&islands.reset()){
     if(active===sea||active===bay)active=null;
     builds.bay.reset();builds.reef.reset();
     trees.add(sea);trees.add(bay);
     roots.reef=sea=group();roots.bay=bay=group();
   }
 };
 show.prepare=key=>builds[name(key)]?.step()??true;
 show.peek=key=>builds[name(key)]?.ready?[roots[name(key)]]:[];
 return show;
}
