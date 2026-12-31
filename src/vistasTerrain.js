import {pineStand} from './alpineForest.js';
import {buildSteps,requestArt,saveArt,consumeArt} from './regionPrep.js';
import * as T from 'three'
import {reliefMaterial} from './surfaceDetail.js';
import {group,tau,seedRandom,smooth,clamp,mix,cos,sin} from './model.js';

const {abs,min,max,floor,sqrt,pow}=Math;
export const circumference=32000,span=1280;
export const wrap=x=>x-circumference*floor(x/circumference+.5);
const seed=seedRandom(371521),table=Float32Array.from({length:65536},()=>seed()*2-1);
const fade=t=>t*t*(3-2*t);
// Longitude noise is periodic only after 32 km. A warped erosion field
// breaks up long contours without moving any vertex under a moving camera.
export function n2(x,z,f=32){
 x*=f/32000;z*=f/32000;
 const i=floor(x),j=floor(z),u=fade(x-i),v=fade(z-j);
 const a=(i&(f-1))&255,b=((i+1)&(f-1))&255,c=(j&255)*256,d=((j+1)&255)*256;
 return mix(mix(table[c+a],table[c+b],u),mix(table[d+a],table[d+b],u),v);
}
const detailKey='mountain-textures-v1';
const tileKey=(slot,side)=>'alps-v2-'+slot+'-'+side;
export function prefetchHeights(){
 const keys=[];
 for(let i=0;i<circumference/span;i++)for(const s of [1,-1])keys.push(tileKey(i,s));
 requestArt(keys);
}
export const mapSteps=buildSteps(makeMaps);
export const detailMaps=()=>mapSteps.take();
function* makeMaps(){
 requestArt([detailKey]);yield;
 const length=4*(512*512+256*256+128*128);
 const saved=consumeArt(detailKey,Uint8Array,length);
 const packed=saved||new Uint8Array(length);
 let offset=0;
 const rng=seedRandom(54417);
 function* texture(n,sample){
   const a=packed.subarray(offset,offset+n*n*4);offset+=n*n*4;
   if(!saved)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     if(!i&&!(j%16))yield;
     const q=(i+j*n)*4,t=clamp(sample(i/n,j/n))*255;
     a[q]=a[q+1]=a[q+2]=t;a[q+3]=255;
   }
   const tex=new T.DataTexture(a,n,n,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
   return tex;
 }
 const stone=yield* texture(512,(u,v)=>{
   const x=u*32000,z=v*32000;
   const warp=n2(x,z,4)*2571+953*n2(x,z,16)+202*n2(x,z,64);
   const seam=abs(n2(x,z+warp,32)+.295*n2(x,z,128));
   return .867-.311*seam+.151*n2(x,z,16)+.129*n2(x,z,64)+.117*n2(x,z,128)+.098*n2(x,z,256)+.128*(rng()-.5);
 });
 const current=yield* texture(256,(u,v)=>{
   const x=u*32000,y=v*32000;
   return .832+.076*n2(x,y,8)+.139*n2(x,y*4,32)+.16*n2(x,y*4,64)+.097*(rng()-.5);
 });
 const mist=yield* texture(128,(u,v)=>.533+.343*n2(u*32000,v*32000,8)+.293*n2(u*32000,v*32000,16)+.127*n2(u*32000,v*32000,32));
 if(!saved)saveArt(detailKey,packed);
 return {stone,current,mist};
}

const lakeLevel=59, fallScale=.447;
// Foreground waterfall lips omit the coldest, glaciated quadrant.
const falls=[
 [-606,1,328,98], [1840,-1,246,69], [7409,1,424,121], [12131,-1,365,75],
 [16743,-1,583,104], [23259,1,478,158], [26910,-1,338,101], [30207,1,208,65]
];
// Each entry is a massif centre, two half-widths, relief and ridge slant.
const ranges=[
 [-2370,5210,3640,3550,2260,-.251],[355,3860,2120,2360,1250,.138],
 [1873,8115,5750,4390,2750,.213],[2114,2640,1670,1330,960,-.463],
 [5192,5464,2359,2530,1460,-.31],[8142,7076,4200,3024,2480,.109],
 [9100,3113,1762,2180,1105,.81],[11981,4993,3183,2938,2389,.24],
 [14300,6401,4150,3620,3186,.271],[15784,3340,2110,2194,1747,-.36],
 [18202,5171,2884,2391,2643,.11],[21370,5290,4960,2790,2201,.29],
 [21709,2517,1690,1360,1172,.28],[25451,3973,2382,2203,1331,-.36],
 [24490,8191,4614,4574,2408,.46],[28810,6329,3462,4680,2104,-.1],
 [29170,2411,1340,1110,866,.64],
 [312,-4475,3640,2110,1886,.064],[2500,-7323,4138,5011,2602,-.068],
 [4610,-2910,2150,1960,1541,-.326],[7543,-3910,2855,2280,1814,-.455],
 [9740,-8500,3710,4200,3075,.211],[11710,-3937,3190,3120,1515,.571],
 [14580,-5845,4326,3517,2970,-.271],[16780,-3039,2627,2114,1314,.67],
 [20332,-7071,5480,4930,2664,.05],[23301,-4213,2216,3098,1801,-.076],
 [26571,-5382,4066,4011,2356,.073],[29112,-3043,2412,2096,1491,.62],
 [30604,-7366,4187,4432,2441,-.42]
];
// Let the high divide recede toward the skyline, leaving open air over the
// lake at low approach height.
for(const c of ranges){
 c[1]*=1.49;c[3]*=1.159;c[4]*=.91;
}
const rows=[];
function band(lo,hi,n,w){
 for(let i=0;i<n;i++)rows.push({d:mix(lo,hi,i/n),w});
}
band(0,324,8,16);
band(324,420,7,32);
band(420,1380,50,64);
band(1380,2390,33,32);
band(2390,4380,28,32);
band(4380,8620,39,16);
band(8620,16190,36,8);
rows.push({d:16190,w:8});
let count=0;
for(const p of rows){p.start=count;count+=p.w+1}
// Stitch rows with different vertex densities. All sector ends retain the
// same vertices at every LOD, so distant meshes cannot open cracks.
function strip(stride,side){
 const ids=[];
 for(let j=1;j<rows.length;j++){
   const a=rows[j-1],b=rows[j];
   let u=0,v=0;
   while(u<a.w||v<b.w){
     const i=a.start+u,k=b.start+v;
     if(u<a.w&&(v===b.w||(u+stride)*b.w<=(v+stride)*a.w)){
       ids.push(i,k,i+stride);u+=stride;
     }else{ids.push(i,k,k+stride);v+=stride}
   }
 }
 if(side<0)ids.reverse();
 return new T.Uint16BufferAttribute(ids,1);
}
const indices=[1,-1].map(s=>[1,2,4,8].map(d=>strip(d,s)));
const colors=[0x1b4542,0x527b50,0x97a561,0x886b52,0x58616a,0x888998,0x9faeb9,0xd6ebfb,0xf4f6fb,0x629897,0x488bb9,0x8fc4de,0x204647].map(v=>new T.Color(v));
function alpine(x,d,s,list,waterfalls,detail){
 const z=d*s;
 if(d<325){
   detail[0]=detail[1]=detail[2]=detail[3]=0;
   return -72+8*n2(x,z,256)+7*n2(x,z,128);
 }
 const wx=n2(x,z,16),wy=n2(x,z,32),local=n2(x,z,128);
 const a=x+344*wx+121*wy+49*local,b=z+355*n2(x,z+824,16)+96*n2(x,z+165,64);
 const A=n2(a,b,16),B=n2(a,b,32),C=n2(a,b,64),D=n2(a,b,128),E=n2(x,z,256),F=n2(x,z,512),G=n2(x,z,1024);
 const fold=1-abs(B+.363*C+.194*D);
 const seam=1-abs(C+.266*D);
 const ribs=.376*(1-abs(D))+.251*(1-abs(E))+.167*(1-abs(F))+.114*(1-abs(G));
 const area=x*tau/circumference,cold=smooth(-.16,.92,-cos(area)),loess=smooth(.34,.934,-sin(area));
 detail[0]=D+.418*E+.22*F;
 detail[1]=E+.494*F+.247*G;
 detail[2]=cold;detail[3]=loess;
 let ridge=0;
 for(let i=0;i<list.length;i++){
   const c=list[i],dz=(b-c[1]),dx=(a-c[0]+dz*c[5]);
   const u=dx/c[2],v=dz/c[3],q=u*u+v*v;
   if(q<1.08)ridge=max(ridge,c[4]*(1-.96*pow(q,.429)));
 }
 const base=112+smooth(1225,8420,d)*(1038+739*A+321*fold+86*B)+smooth(7350,12950,d)*(1191+821*B);
 const teeth=clamp((d-260)/2783);
 const tectonic=(.744+.22*fold+.18*seam+.27*(ribs-.514))*ridge;
 const h=base+tectonic+(332*(fold-.598)+182*(seam-.629)+178*(ribs-.513))*teeth+71*local+39*E+16*F+10*G;
 // Layered glacial shelves, sediment fans and broad valley floors. The
 // large lateral offsets keep sightlines open down the runway corridor.
 const canyon=1-smooth(780,3543,d);
 let height=h;
 if(canyon>0){
   const spill=1-smooth(2190,2750,d);
   const meander=1187+423*wx+255*wy+77*D;
   const lake=1-smooth(.148,.65,abs(d-meander)/749+.371*A+.223*local+.095*E);
   const tile=clamp(n2(x+877,z,8)*.726+.549);
   const walls=smooth(1584,1850,d+266*B+136*C+44*F);
   height+=spill*(187*walls+87*tile+.41*loess*145*seam);
   height=mix(height,2+local*69+E*41+G*12,lake*canyon);
   for(const f of waterfalls){
     const delta=abs(x-f[0]);
     if(delta>1530)continue;
     const pool=smooth(537,850,d)*(1-smooth(1264,1530,d))*(1-smooth(219,1001,delta+95*C+154*B));
     height=mix(height,23+33*local+12*F,pool);
     const edge=1-smooth(165,978,delta);
     const face=smooth(1307,1427,d+66*E*(1-edge));
     const cliff=face*(f[2]+76+63*E+33*G);
     height=mix(height,cliff+13+.347*(17*D+11*F),edge*smooth(1013,1194,d)*(1-smooth(1553,2230,d)));
     // Fixed crest and wet chute at each actual spillway.
     const lip=(1-smooth(f[3]*.618,f[3]*1.97,delta))*smooth(1235,1320,d)*(1-smooth(1451,1541,d));
     height=mix(height,14+(f[2]+40)*face,lip);
   }
 }
 const elevation=max(-102,height);
 const scaled=elevation<lakeLevel?elevation:lakeLevel+(elevation-lakeLevel)*(fallScale+.091*smooth(2975,8561,d));
 const summit=scaled<1460?scaled:1460+438*Math.tanh((scaled-1460)/444);
 const shore=107+10*D+6*F+4*G;
 return mix(-65,shore,smooth(326,394,d))+smooth(403,688,d)*(summit-shore);
}
function regional(list,mid,side,margin){
 const selected=[];
 for(const c of list){
   if(c[1]*side<0)continue;
   const x=mid+wrap(c[0]-mid);
   if(abs(x-mid)<margin+(c.length===6?c[2]+c[3]*abs(c[5]):1510))selected.push([x,...c.slice(1)]);
 }
 return selected;
}
function* terrain(root,slot,side,material){
 const base=slot*span,center=base+span*.5;
 const masses=regional(ranges,center,side,1631),waterfalls=regional(falls,center,side,780);
 const key=tileKey(slot,side),saved=consumeArt(key,Float32Array,11*count);
 const data=saved||new Float32Array(11*count);
 const y=new Float32Array(count),pos=data.subarray(0,3*count),tint=data.subarray(3*count,6*count);
 const uv=data.subarray(6*count,8*count),normal=data.subarray(8*count);
 const detail=new Float32Array(4),climate=saved?null:new Float32Array(4*count);
 const g=new T.BufferGeometry();
 if(saved)for(let i=0;i<count;i++)y[i]=pos[i*3+1];
 else for(const {start,d,w} of rows)for(let i=0;i<=w;i++){
   if(!i&&!(start%8))yield;
   const px=i*span/w,x=px+base,id=start+i,k=3*id,z=side*d;
   const h=alpine(x,d,side,masses,waterfalls,detail);
   pos[k]=px;pos[k+1]=y[id]=h;pos[k+2]=z;climate.set(detail,id*4);
   uv[id*2]=(x+.276*z)*150/32000;uv[id*2+1]=(z*.794+h*.966)/214;
 }
 const sample=(j,u)=>{
   const {start,w}=rows[j],k=u*w,i=min(w-1,floor(k));
   return mix(y[start+i],y[start+i+1],k-i);
 };
 const col=new T.Color();
 if(!saved)for(let j=0;j<rows.length;j++){
   if(!(j%32))yield;
   const {start,d,w}=rows[j],j0=max(0,j-1),j1=min(rows.length-1,j+1);
   for(let i=0;i<=w;i++){
     const id=start+i,k=id*3,h=y[id],u=i/w;
     const slopeX=(y[start+min(w,i+1)]-y[start+max(0,i-1)])*w/(span*(i===0||i===w?1:2));
     const slopeZ=(sample(j1,u)-sample(j0,u))/(rows[j1].d-rows[j0].d)*side;
     const up=1/sqrt(1+slopeX*slopeX+slopeZ*slopeZ);
     normal[k]=-slopeX*up;normal[k+1]=up;normal[k+2]=-slopeZ*up;
     const n=climate[4*id],fine=climate[4*id+1],cold=climate[4*id+2],loess=climate[4*id+3];
     const treeline=473-192*cold+141*n;
     const rocky=max(smooth(treeline-72,treeline+131,h),1-smooth(.416,.848,up+.096*fine));
     col.copy(colors[0]).lerp(colors[1],smooth(-.58,.521,n+.367*fine)).lerp(colors[2],smooth(.201,.959,n+.34*fine)*.921);
     if(d<322)col.copy(colors[12]);
     if(loess>.05)col.lerp(colors[3],loess*.714);
     col.lerp(colors[4],rocky);
     col.lerp(colors[5],rocky*smooth(-.52,.858,n+.28*fine));
     const snowline=946-495*cold+143*loess+118*n+71*fine;
     const snow=smooth(snowline-137,snowline+69,h)*smooth(.306,.783,up+.244*fine+.2*min(1,h/2150));
     if(h>628&&h<snowline+187)col.lerp(colors[6],.276*rocky*max(0,n));
     if(cold>.13&&h>302)col.lerp(colors[11],.61*cold*smooth(.634,1,up)*smooth(345,764,h));
     col.lerp(colors[7],snow).lerp(colors[8],snow*clamp(.181+n+.3*fine));
     if(h<lakeLevel+19&&d>491)col.lerp(colors[9],.572*smooth(85,38,h));
     // Break up broad, even valley sides with small stands, exposed scree
     // and tilted strata. This paint is stored with the alpine height tiles.
     if(h>lakeLevel+4&&h<1350){
       const x=base+u*span,z=side*d
       const seams=.56*n2(x,z,512)+.29*n2(x,z,1024)+.15*n2(x,z,2048)
       const forest=smooth(.49,.92,up)*(1-smooth(treeline-108,treeline+69,h))
       col.lerp(colors[0],forest*.61*smooth(-.3,.37,seams))
       const ledges=.5+.5*sin(.079*h+.006*x+.019*z+seams*3.9)
       col.multiplyScalar(1+(.29*seams+.39*rocky*(ledges-.48))*(1-snow))
     }
     const horizon=sample(min(rows.length-1,j+5),u)-h;
     const occlusion=clamp(horizon/(rows[min(rows.length-1,j+5)].d-d+5)-.26);
     col.multiplyScalar((1.28+.31*fine+.141*n)*(1-.271*occlusion)*(1-.412*(1-up)));
     col.toArray(tint,k);
   }
 }
 if(!saved)saveArt(key,data);
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));
 g.setAttribute('color',new T.BufferAttribute(tint,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.computeBoundingSphere();
 const ix=indices[side>0?0:1];
 g.setIndex(ix[0]);
 const sheet=new T.Mesh(g,material);root.add(sheet);
 function ground(u,d){
   let j=0;
   while(j<rows.length-2&&rows[j+1].d<=d)j++;
   const h=sample(j,u),next=sample(j+1,u);
   return mix(h,next,(d-rows[j].d)/(rows[j+1].d-rows[j].d));
 }
 return {ground,lod(i){if(g.index!==ix[i])g.setIndex(ix[i])}};
}

// Real shorelines follow the terrain intersection. Depth tint is sampled once,
// allowing the ripple texture to slide independently of the lake bed.
function reservoir(root,base,side,ground,material){
 const nx=40,nz=64,g=new T.BufferGeometry(),pos=[],uv=[],tint=[],ix=[];
 const deep=new T.Color(0x12647d),shallows=new T.Color(0x63cabc),ice=new T.Color(0x5fb5ce),col=new T.Color(),d=[];
 for(let j=0;j<=nz;j++){
   const v=427+j*44,s=v*side;
   for(let i=0;i<=nx;i++){
     const u=i/nx,x=u*span,q=x+base,z=s;
     pos.push(x,lakeLevel,z);uv.push((q+.38*z)/160,z/94);
     const h=lakeLevel-ground(u,v);d.push(h);
     const cold=1-smooth(0,5132,abs(wrap(q-16000)));
     col.copy(deep).lerp(ice,cold*.59).lerp(shallows,1-smooth(-1,39,h));
     col.multiplyScalar(1.16+.29*n2(q,z,128)+.18*n2(q,z,512));
     tint.push(col.r,col.g,col.b);
     if(j>0&&i>0){
       const k=i+j*(nx+1),a=k-nx-2,b=a+1,c=k-1;
       if(max(d[k],d[a],d[b],d[c])>=-48)ix.push(a,c,b,c,k,b);
     }
   }
 }
 if(!ix.length)return;
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(side<0?ix.reverse():ix);g.computeVertexNormals();
 root.add(new T.Mesh(g,material));
}

function taiga(root,base,side,ground,r){
 const mx=1430,trees=pineStand(mx,true);
 const dummy=new T.Object3D(),col=new T.Color(),pine=new T.Color(0x63847a),fir=new T.Color(0x9fc77b),gold=new T.Color(0xeeb750);
 let count=0;
 for(let i=0;i<mx*2&&count<mx;i++){
   const u=r(),x=u*span,q=x+base,d=440+1802*pow(r(),1.58),z=d*side;
   const h=ground(u,d),patch=n2(q,z,128)+.67*n2(q,z,256);
   if(h<65||h>415+106*patch||patch<-.179||abs(ground(u,d+10)-h)>13)continue;
   const H=(9.3+18*r())*(1+.271*patch),W=H*(.139+.117*r());
   dummy.position.set(x,h-H*.235,z);dummy.rotation.set(0,tau*r(),.083*(r()-.5));dummy.scale.set(W,H,W);
   dummy.updateMatrix();trees.setMatrixAt(count,dummy.matrix);
   col.copy(pine).lerp(fir,.47*r()+.31*n2(q,z,64));
   if(q>19500&&q<26400)col.lerp(gold,.243+.739*r()*smooth(.12,.69,patch));
   trees.setColorAt(count,col.multiplyScalar(.733+.773*r()));count++;
 }
 trees.count=count;
 root.add(trees);return trees;
}

function cascade(root,f,river,veil,haze,r){
 const [x,side,drop,w]=f,h=drop*fallScale;
 const base=group(root);
 for(let layer=0;layer<2;layer++){
   const g=new T.PlaneGeometry(1,1,44,16),p=g.attributes.position,uv=g.attributes.uv;
   for(let i=0;i<p.count;i++){
     const u=uv.getX(i)-.5,v=1-uv.getY(i),edge=pow(abs(2*u),4);
     const channel=sin(u*41)+.61*sin(u*57.74)+.43*cos(u*33)+.811*sin(u*78);
     const z=1454-137*v-72*sin(v*1.91)+edge*35+channel*4.3-9*layer;
     const y=h+lakeLevel-(h+26)*v*v-11*edge-(layer?4:0);
     p.setXYZ(i,w*(u*(.886+.421*v+.18*layer)+v*.04*sin(12*u)),y,side*z);
     uv.setXY(i,u*3.4,1-v*1.64+channel*.044);
   }
   g.computeVertexNormals();base.add(new T.Mesh(g,layer?veil:river));
 }
 const vapor=[];
 for(let i=0;i<9;i++){
   const sp=new T.Sprite(haze);base.add(sp);
   const a=(r()-.5)*w*1.44,b=1168+r()*104,delay=r(),size=w*(.632+.66*r());
   vapor.push({sp,a,b,delay,size});
 }
 return (route,t)=>{
   const delta=wrap(x-route);
   base.visible=abs(delta)<8400;
   if(!base.visible)return;
   base.position.x=delta;
   for(const {sp,a,b,delay,size} of vapor){
     const k=t*.079+delay;
     sp.scale.set(size*(1+.176*sin(6*k)),size*.581,1);
     sp.position.set(a+13*sin(5*k),lakeLevel+5+21*sin(4*k),side*(b+19*cos(8*k)));
   }
 };
}
export function* highlands(root,cloud){
 const {stone,current,mist}=detailMaps(),r=seedRandom(832425);
 const mat=reliefMaterial(new T.MeshStandardMaterial({map:stone,vertexColors:true,roughness:.88}),'granite',.62);
 const lake=new T.MeshStandardMaterial({map:current,bumpMap:current,bumpScale:.271,vertexColors:true,metalness:.058,roughness:.247});
 const river=new T.MeshStandardMaterial({color:0xa5d7e6,map:mist,roughness:.43,side:T.DoubleSide});
 const veil=new T.MeshLambertMaterial({color:0xeeffff,alphaMap:mist,transparent:true,depthWrite:false,side:T.DoubleSide});
 const haze=new T.SpriteMaterial({color:0xcbe2e8,map:cloud,opacity:.38,depthWrite:false});
 const drops=[];
 for(const f of falls){drops.push(cascade(root,f,river,veil,haze,r));yield;}
 const channel=new T.PlaneGeometry(circumference,748,1250,40).rotateX(-Math.PI*.5);
 yield;
 const coords=channel.attributes.uv,points=channel.attributes.position,shades=new Float32Array(coords.count*3);
 const shoal=new T.Color(0x6fdfcb),deep=new T.Color(0x0c4b70),tint=new T.Color();
 for(let i=0;i<coords.count;i++){
   if(!(i%4096))yield;
   const x=points.getX(i),z=points.getZ(i);
   const axis=158*n2(x,177,32)+117*n2(x,285,64)+27*n2(x,668,128);
   const bank=abs(z-axis)+43*n2(x,z,128)+17*n2(x,z,256);
   tint.copy(deep).lerp(shoal,smooth(8,129,bank)*.87).multiplyScalar(1.37+.34*n2(x,z,128)+.26*n2(x,z,512));
   tint.toArray(shades,3*i);coords.setXY(i,(x+.267*z)/137,z/94);
 }
 channel.setAttribute('color',new T.BufferAttribute(shades,3));
 const stream=new T.Mesh(channel,new T.MeshStandardMaterial({vertexColors:true,map:current,bumpMap:current,bumpScale:.292,roughness:.312,metalness:.058}));
 stream.position.y=-54.45;const twin=stream.clone();root.add(stream,twin);
 const chunks=[];
 for(let i=0;i<circumference/span;i++){
   const sector=group(root),sides=[];
   for(const s of [1,-1]){
     const {ground,lod}=yield* terrain(sector,i,s,mat);yield;
     reservoir(sector,i*span,s,ground,lake);
     const trees=taiga(sector,i*span,s,ground,r);
     sides.push({tree:trees,lod});yield;
   }
   const closure=valley(sector,i*span,mat),center=(i+.5)*span;
   closure(wrap(center-19));
   chunks.push({sector,sides,closure,center});yield;
 }
 return (route,t,w)=>{
   for(const {sector,sides,closure,center} of chunks){
     const dx=wrap(center-route),d=abs(dx);
     sector.position.x=dx-span*.5;closure(dx);
     for(const {tree,lod} of sides){
       lod(d<2410?0:d<5250?1:d<9910?2:3);
       tree.visible=d<(w.graphics?.trees??3400);
     }
   }
   stream.position.x=wrap(-route);
   twin.position.x=stream.position.x+(stream.position.x>0?-circumference:circumference);
   current.offset.set(.037*t,.022*t);mist.offset.y=.731*t;
   haze.color.set(0xcbe2e8).multiplyScalar(1-.79*(w.night||0)-.139*(w.cover||0));
   for(const drop of drops)drop(route,t);
 };
}

// Valley heights morph continuously while the aircraft moves. The area
// weighting is identical to BufferGeometry.computeVertexNormals(), using
// existing typed arrays instead of visiting each vertex via Vector3 wrappers.
function valleyNormals(g){
 const cells=g.index.array,p=g.attributes.position.array,a=g.attributes.normal.array;
 a.fill(0);
 for(let i=0;i<cells.length;i+=3){
   const x=cells[i]*3,y=cells[i+1]*3,z=cells[i+2]*3;
   const u=p[z]-p[y],v=p[z+1]-p[y+1],w=p[z+2]-p[y+2];
   const r=p[x]-p[y],s=p[x+1]-p[y+1],t=p[x+2]-p[y+2];
   const nx=v*t-w*s,ny=w*r-u*t,nz=u*s-v*r;
   a[x]+=nx;a[x+1]+=ny;a[x+2]+=nz;
   a[y]+=nx;a[y+1]+=ny;a[y+2]+=nz;
   a[z]+=nx;a[z+1]+=ny;a[z+2]+=nz;
 }
 for(let j=0;j<a.length;j+=3){
   const x=a[j],y=a[j+1],z=a[j+2],inv=1/(sqrt(x*x+y*y+z*z)||1);
   a[j]=x*inv;a[j+1]=y*inv;a[j+2]=z*inv;
 }
 g.attributes.normal.needsUpdate=true;
}

// Beyond the local airfield tiles the two valley walls close around a
// meandering river, then rise into the foothills. The moving LOD blend only
// raises the bed outside the approach corridor, in route-space metres.
function valley(sector,base,material){
 const n=42,nz=54,positions=[],uv=[],tint=[],height=[],peaks=[],ix=[],slope=[];
 const green=new T.Color(0x295044),rock=new T.Color(0x636778),col=new T.Color(),moss=new T.Color(0x769055),cliff=new T.Color(0xb4b09c);
 for(let i=0;i<=n;i++)for(let j=0;j<=nz;j++){
   const px=span*i/n,x=base+px,row=j-nz*.5,z=row*(16+1.231*abs(row));
   const meander=158*n2(x,177,32)+117*n2(x,285,64)+27*n2(x,668,128);
   const bank=abs(z-meander)+41*n2(x,z,128)+17*n2(x,z,256);
   const edge=1-smooth(686,1256,abs(z)+118*n2(x,z,64)+86*n2(x,z,32));
   const flank=smooth(54,325,abs(z))*(101+58*n2(x,z,32)+37*n2(x,z,128)+17*n2(x,z,256));
   const scree=n2(x,z,256)+.681*n2(x,z,512),erosion=1-abs(n2(x,z,64)+.28*scree);
   const y=mix(-142,-112+flank+smooth(16,154,bank)*(127+41*n2(x,z,32)+51*n2(x,z,128)+52*erosion+44*scree),edge);
   const ridge=smooth(1183,581,abs(z)+136*n2(x,z,64))*(89+82*n2(x,z,16)+81*n2(x,z,32)+41*n2(x,z,128)+smooth(391,156,abs(z))*133);
   // Let the outlying spurs break up the corridor without blocking the airfield.
   const apron=smooth(116,403,abs(z)+79*n2(x,z,64)+51*n2(x,z,128));
   slope.push(148*Math.tanh(y/194)*apron-91*(1-apron));
   positions.push(px,y,z);height.push(y);peaks.push(max(8,ridge));uv.push(x/218,z/151);
   col.copy(green).lerp(moss,smooth(-.43,.961,n2(x,z,128)+.239*scree));
   col.lerp(rock,smooth(42,158,y+39*scree)).lerp(cliff,smooth(142,237,y)*smooth(.084,.691,scree));
   col.multiplyScalar(1.18+.319*scree);
   tint.push(col.r,col.g,col.b);
   const k=i*(nz+1)+j;
   if(i&&j)ix.push(k-nz-2,k-nz-1,k-1,k-nz-1,k,k-1);
 }
 const g=new T.BufferGeometry(),p=new T.Float32BufferAttribute(positions,3);
 g.setIndex(ix);g.setAttribute('position',p);g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('normal',new T.BufferAttribute(new Float32Array(p.array.length),3));
 g.boundingSphere=new T.Sphere(new T.Vector3(span*.5,153,0),1660);
 const valley=new T.Mesh(g,material);sector.add(valley);
 let far=false,last=Infinity;
 return dx=>{
   const d=abs(dx);
   valley.visible=true;
   if(!valley.visible||far&&d>7870||abs(dx-last)<.5)return;
   last=dx;
   far=d>7870;
   for(let i=0;i<=n;i++){
     const dist=abs(dx+span*(i/n-.5));
     const m=smooth(663,1690,dist),rise=smooth(3053,7180,dist);
     for(let j=0;j<=nz;j++){
       const k=i*(nz+1)+j;
       p.array[k*3+1]=mix(slope[k],height[k],m)+peaks[k]*rise;
     }
   }
   p.needsUpdate=true;valleyNormals(g);
 };
}
