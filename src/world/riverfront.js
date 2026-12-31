import * as T from 'three'
import {Stonework} from './settlements.js'
import {seedRandom} from '../model.js'
import {bankProfile,riverZ,riverHalf,reach} from './riverBend.js'
const {sin,cos,abs,PI,round,min,max}=Math

function ripples(){
 const n=128,d=new Uint8Array(n*n*4),r=seedRandom(425)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=2*PI*i/n,v=2*PI*j/n,k=(j*n+i)*4
   d[k]=126+16*sin(u*4+v*7)+12*sin(u*13+v*5)+12*(r()-.5)
   d[k+1]=126+31*cos(v*14+.83*sin(3*u))+13*sin(32*v+u*2)+15*(r()-.5)
   d[k+2]=245;d[k+3]=255
 }
 const map=new T.DataTexture(d,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true
 return map
}
export function riverfront(parent,site,obstacles){
 const profile=bankProfile(site)
 if(!profile)return
 const shore=new Stonework(),span=new Stonework(),surface=new Stonework()
 const stone=0x939083,steel=0xc3cbcf,light=0xfde7bc
 const deckColor=site.id==='shanghai'?0xe7e5d2:site.id==='chongqing'?0xe64d33:0x45677a
 const sections=316
 const pt=(x,u,y=0)=>[x,y,riverZ(profile,x)+u*riverHalf(profile,x)]
 // Turbid shallows move from one bank to the other in meanders. Taper
 // into shaded reed beds so the ends do not read as luminous ribbons.
 const waterTone=site.id==='shanghai'||site.id==='wuhan'||site.id==='chongqing'
 const deep=new T.Color(waterTone?0x285064:0x1b5266),shallow=new T.Color(waterTone?0x63847a:0x478985)
 const silt=new T.Color(waterTone?0x77765c:0x647968),reed=new T.Color(0x354837)
 const soft=(x,u)=>{
   const tide=sin(x*.0053+profile[4])+.48*sin(x*.012+u*3.14)+.29*cos(x*.036+u*1.4)
   const shelf=min(1,abs(u+.158*tide))
   const fringe=max(0,min(1,(abs(x)-reach+690)/670))
   return deep.clone().lerp(shallow,.08+shelf*shelf*.73+.063*tide)
     .lerp(silt,max(0,abs(u)-.88)*4.8).lerp(reed,fringe*fringe*.91)
 }
 const lanes=[-1,-.91,-.69,-.35,0,.37,.69,.91,1]
 for(let i=0;i<sections;i++){
   const x=reach*(2*i/sections-1),X=x+reach*2/sections
   for(let j=0;j<lanes.length-1;j++){
     const u=lanes[j],v=lanes[j+1],n=surface.uv.length
     surface.face(0xffffff,pt(x,u,-1.49),pt(x,v,-1.49),pt(X,v,-1.49),pt(X,u,-1.49))
     const a=pt(x,u),b=pt(x,v),c=pt(X,v),d=pt(X,u)
     surface.uv.splice(n,8,...[a,b,c,d].flatMap(([x,,z])=>[x/46,z/46]))
     const colors=[soft(x,u),soft(x,v),soft(X,v),soft(X,u)]
     for(let k=0;k<4;k++)colors[k].toArray(surface.c,surface.c.length-12+k*3)
   }
   for(const dir of [-1,1]){
     const u=pt(x,dir),v=pt(X,dir)
     const a=(p,y,off=0)=>[p[0],y,p[2]+off*dir]
     shore.face(0x777769,a(u,-6,-.6),a(v,-6,-.6),a(v,.03),a(u,.03))
     shore.face(stone,a(u,.03),a(v,.03),a(v,.09,9),a(u,.09,9))
     if(abs(x)<20)continue
     shore.rod(0x626e72,a(u,.09,1),a(u,1.33,1),.11)
     shore.rod(steel,a(u,1.23,1),a(v,1.23,1),.09)
     if(i%3===0){
       shore.rod(0x3c5361,a(u,0,3),a(u,7.25,3),.18,.09,6)
       shore.box(light,x,7.33,u[2]+3*dir,.8,.46,.8)
     }
   }
 }
 // Stay cables and a twin pylon frame clear of the carriageway.
 const mid=riverZ(profile,0),half=riverHalf(profile,0)+26
 span.box(stone,0,-.93,mid,24,1.83,half*2)
 for(const side of [-1,1]){
   const x=side*11.52
   span.box(steel,x,.61,mid,.47,1.32,half*2)
   obstacles.push({kind:'bridgeRail',x,y:.74,z:mid,w:.5,h:1.49,d:half*2})
   for(const sign of [-1,1]){
     const z=mid+half*.51*sign,h=site.id==='lhacity'?22:half*.295
     span.column(stone,x,-9,z,9,2.82,2.46,8)
     span.rod(deckColor,[x,0,z],[x*1.3,h,z],1.9,1.31,8)
     if(side>0)span.rod(deckColor,[-x*1.28,h*.88,z],[x*1.28,h*.88,z],1.18,1.18,6)
     for(const dir of [-1,1])for(let k=1;k<=10;k++)
       span.rod(steel,[x*1.24,h*(.4+k*.055),z],[x,1,z+dir*k*half*.048],.119,.119,5)
   }
 }
 // A low electric ferry follows the channel, leaving room under the span.
 const ship=new Stonework(),vessel=new T.Group()
 ship.box(0x214462,0,.37,0,19,1.86,5.2)
 ship.box(0xf3eee3,0,1.51,0,18,.55,5.41)
 ship.box(0x245267,-1,2.55,0,14,1.69,4.34)
 for(let i=-7;i<=6;i++)ship.box(0xfbf3dc,i,2.57,0,.14,1.67,4.49)
 ship.box(0xfff3ce,-1,3.49,0,15,.38,4.9)
 ship.box(0xdb6143,-4,4.02,0,6,.79,3.9)
 const map=ripples()
 const water=new T.MeshStandardMaterial({vertexColors:true,roughness:.308,metalness:.13,normalMap:map,normalScale:new T.Vector2(.56,.66),transparent:true,opacity:.91})
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide})
 const root=new T.Group();parent.add(root);root.name=site.name+' · 滨水区'
 surface.finish(root,water,'近岸浅水',false)
 shore.finish(root,mat,'石驳岸',false)
 span.finish(root,mat,'滨江桥',true)
 ship.finish(vessel,mat,'渡船');root.add(vessel)
 return {update(t){
   map.offset.set((t*.007)%1,(t*.016)%1)
   const x=(t*5.1+site.variant*1145)%5300-2650
   vessel.visible=abs(x)>38
   vessel.position.set(x,-1.49+.086*sin(t*1.67),riverZ(profile,x)+.25*riverHalf(profile,x))
   vessel.rotation.set(.028*sin(t),-Math.atan2(riverZ(profile,x+10)-riverZ(profile,x-10),20),0)
 },dispose(){water.dispose();map.dispose();mat.dispose()}}
}
