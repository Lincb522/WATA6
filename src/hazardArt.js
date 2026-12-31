import {eruptionArt} from './eruptionArt.js'
import {handheld} from './handheld.js'
import * as T from 'three'
import {seedRandom,clamp,smooth} from './model.js'
import {hazardShapes} from './hazardShapes.js'
import {groundIds,fireFront,fireWidth} from './hazardMath.js'

const {PI,cos,sin,abs,floor,exp,min,max,hypot,sqrt}=Math
const tau=PI*2,cycle=x=>x-floor(x)


// Snow and debris follow a slope sampled in world coordinates. Cache lattice
// heights across frames so a dense cloud needn't call the terrain code per mote.
function heights(){
 const n=16384,xs=new Float64Array(n),zs=new Float64Array(n),ys=new Float64Array(n)
 let event
 xs.fill(NaN)
 function sample(x,z){
   const i=(x&127)+((z&127)<<7)
   if(xs[i]!==x||zs[i]!==z){
     xs[i]=x;zs[i]=z
     const h=event.ground(x,z)
     ys[i]=Number.isFinite(h)?h:event.y
   }
   return ys[i]
 }
 return {
   begin(e,changed){if(changed)xs.fill(NaN);event=e},
   at(s,u){
     const {x,y,z,dx,dz}=event
     const fx=x+dx*s-dz*u,fz=z+dz*s+dx*u,ix=floor(fx),iz=floor(fz)
     const a=fx-ix,b=fz-iz
     return (sample(ix,iz)*(1-a)+sample(ix+1,iz)*a)*(1-b)+(sample(ix,iz+1)*(1-a)+sample(ix+1,iz+1)*a)*b-y
   }
 }
}

export function hazardArt(parent){
 const root=new T.Group()
 root.name='Ground hazards · physical field';root.visible=false;parent.add(root)
 const terrain=heights(),Y=terrain.at
 const rng=seedRandom(936528),v=Float32Array.from({length:4096},()=>rng())
 const rand=i=>v[i&4095]
 let volcano,shapes,puff,block,patch,last='',before=-1
 let id,t,p,P,level,quality,phase,duration,wx,wz,cx,cy,cz,event
 function begin(e,camera){
   if(!shapes){
     shapes=hazardShapes(root)
     ;({puff,block,patch}=shapes)
   }
   event=e;id=e.id;t=e.age;phase=e.phase;duration=e.duration
   terrain.begin(e,id!==last||t<before);last=id;before=t
   level=clamp(e.level/5)
   p=clamp(e.power);P=sqrt(p);quality=clamp(e.quality??1)
   root.position.set(e.x,e.y,e.z);root.rotation.y=-Math.atan2(e.dz,e.dx)
   root.visible=true
   wx=e.windX*e.dx+e.windZ*e.dz;wz=e.windZ*e.dx-e.windX*e.dz
   const x=e.px-e.x,z=e.pz-e.z
   cx=x*e.dx+z*e.dz;cy=e.py-e.y;cz=z*e.dx-x*e.dz
   shapes.start(camera,e)
 }
 function count(n){return Math.ceil(n*(.29+.71*quality))}
 // Buoyant plumes use increasing cross-wind entrainment at height. Young
 // smoke near the plume base receives warm light from the combustion front.
 function plume(x,y,z,reach,radius,speed,n,coal,dark,offset=0){
   const age=t-offset
   if(age<0)return
   const drift=min(1.2,4.6/max(1,hypot(wx,wz))),life=reach/speed
   for(let i=0;i<count(n);i++){
     const r=rand(i*7+15),s=rand(i*7+17),u=cycle(age/life*(.82+r*.38)+rand(i*7))
     if(u*life>age+.21)continue
     const ht=reach*u*(1.1-u*.18),swirl=r*tau+u*(4+3*s)+sin(t*.81+u*8)
     const span=radius*(.88+2.43*u)+u*reach*.12
     const advect=drift*life*(u*u*.65+.13*u)
     const px=x+wx*advect+cos(swirl)*span*s*.76+sin(u*11+t*.26)*u*radius
     const pz=z+wz*advect+sin(swirl)*span*s+cos(u*12-t*.5)*span*.205
     const rad=span*(1.14+rand(i*7+5)*1.45)
     const glow=(1-smooth(.023,.197,u))*coal*(.41+.58*rand(i*7+9))
     const lit=dark+.031*rand(i*7+4)+u*u*.26
     const a=(.57+.39*rand(i*7+3))*(1-smooth(.55,1,u))*smooth(0,.08,u)*P
     puff(i%2,px,y+ht,pz,rad*1.16,rad,swirl*.38,lit+glow*.87,lit*.94+glow*.232,lit*.96+glow*.067,a)
   }
 }
 function cinders(width,height,n){
   for(let i=0;i<count(n);i++){
     const u=cycle(t*(.27+.49*rand(i*9+4))+rand(i*9+1))
     const a=rand(i*9+5)*tau+t*2.54
     const s=(rand(i*9)-.5)*width*.24+u*(wx*.56+sin(a)*2.17)
     const z=(rand(i*9+2)-.5)*width+u*(wz*.56+cos(a)*1.71)
     const h=Y(s,z)+.12+height*u*(.32+rand(i*9+3)*.95)
     const r=.019+.069*rand(i*9+6)
     puff(6,s,h,z,r,r*5.9,.3*sin(a),6,1.97,.18,(1-u)*p)
   }
 }
 function burn(){
   const forest=id==='wildfire',factory=id==='industrial'
   const half=fireWidth(event)
   const rise=(forest?7.1:factory?8.9:4.15)*(.47+level*.71)*P
   // Hold the ignition site in world space behind the advancing front.
   // A collapsing stack of timber slats, char and localized embers gives
   // the fire fuel during its initial flare, before spot fires spread.
   if(id==='fire'){
     const x=-t*event.speed,z=1.43,h=Y(x,z)
     const fuel=P*(1-smooth(.28,.68,phase))
     for(let j=0;j<18;j++){
       const q=j%6,a=x+(q-2.5)*.276,b=z+(rand(j*13)-.5)*.51
       const y=h+.16+floor(j/6)*(.07+.21*fuel)
       const k=.024+.087*fuel*rand(j),r=.18+rand(j)*.051
       const plank=(s,u,v)=>[a+u+.29*s,y+v+.094*s*sin(j),b+s,k,k*.49,k*.21]
       patch(plank(-.9,0,0),plank(-.9,r,0),plank(.9,0,0),plank(.9,r,0))
       patch(plank(-.9,0,0),plank(-.9,0,-.116),plank(.9,0,0),plank(.9,0,-.116))
       const size=.39+fuel*(1+1.3*rand(j+6))*(.74+.29*sin(t*5+j))
       puff(4+j%2,a,y+size*.39,b+.69*sin(j*4),size*.62,size*1.47,sin(t*3+j)*.17,4.17,1.19,.211,fuel)
     }
     plume(x,h+.24,z,23,2.51,5.6,93,.57,.016)
   }
   const fronts=forest?5:factory?3:2
   for(let i=0;i<fronts;i++){
     const z=half*(2*(i+.5)/fronts-1),s=sin(z*.67+t*.22)*.84
     const h=Y(s,z)
     // Heavy soot remains after suppression. New dark pockets detach
     // between flame tongues and advect toward the upper plume.
     for(let j=0;j<count(31);j++){
       const r=rand(i*79+j),u=cycle(t*(.31+r*.19)+rand(i*51+j+134))
       const span=rise*(.31+.61*u+.59*r)
       const X=s+wx*u*u+.74*cos(t+r*9),Z=z+wz*u*u+1.91*sin(r*31+u*4)
       const tint=.015+.046*r+.043*u,light=(1-u)**3*(.88+.12*sin(t*5+r))*P
       puff(j%2,X,h+rise*(.29+1.39*u),Z,span,span*1.22,r*6+t*.37,
         tint+.39*light,tint*.81+.081*light,tint*.72+.031*light,P*.88*sin(PI*u))
     }
     puff(3,s,h+.08,z,rise*2.54,half*1.95/fronts,0,.046,.018,.009,p*.69,true)
     plume(s,h+rise*.26,z,factory?68:forest?44:30,forest?4.9:factory?5.9:3.26,factory?7.44:5.6,forest?53:72,1,factory?.021:.078,i*.17)
   }
   // The leading edge propagates in the moving event frame. Separate flame
   // packets curl and lift off with convection, followed by a bank of sparks.
   const n=count(forest?97:57)
   for(let i=0;i<n;i++){
     const u=i/n,z=(u*2-1)*half
     const s=fireFront(z,t)+(rand(13*i+3)-.52)*rise*.86
     const h=Y(s,z)
     const gust=.82+.121*sin(t*5.3-z*.47)+.14*sin(t*9.61+z*3.7)
     const island=.55+.32*sin(z*1.381+t*.61)+.14*cos(z*4.1+t*1.85)+.17*sin(z*.89-t*.83)
     const douse=event.team==='brigade'?smooth(.81,1,event.aid):0
     const damp=1-.87*douse*exp(-((z-half*.39*sin(t*1.4))**2)/16)
     const a=rand(13*i+7),span=rise*gust*(.29+1.09*a)*(1-.4*abs(u*2-1))*max(.1,island)*damp
     const sway=(sin(t*5.1+z)+sin(t*8.52+z*3.23))*.095
     const lean=clamp(.5+.039*wz)-.5
     const wx0=span*wx*.024,wz0=span*wz*.024
     if(i%2===0)puff(3,s,h+.084,z,span*2.13,span*1.8,0,3.56,.389,.014,.38*p,true)
     // As each packet rolls into the updraft its hot yellow core gives
     // way to translucent tails, then a short-lived knot of illuminated soot.
     const cell=8+floor(rand(29*i+5)*4),sway2=.23*sin(z+t*6.82)+lean
     puff(cell,s+wx0*.42,h+span*.431,z+wz0*.57,span*(.69+.24*a),span*1.223,sway+lean,4.21,1.63,.59,.89*P)
     const f=cycle(rand(19*i+3)+t*(1.06+rand(19*i+6)*.77))
     puff(4+(i+1)%2,s+wx0*f+.11,h+span*(.26+.94*f),z+wz0*f+.17*sin(t*4.7+z),
       span*(.55-.24*f),span*(.81-.41*f),sway2,4.32,.83+1.21*(1-f),.26+.33*(1-f),sin(PI*f)*P)
     if(i%2===0){
       const u=cycle(f+.5),k=span*(.31+.56*u),hot=(1-u)**3
       puff(i%3,s+wx0*u+.13,h+span*(.55+.91*u),z+wz0*u+.41*sin(z+5*u),k,k*1.44,u*2+z,
         .043+1.11*hot,.036+.236*hot,.034+.053*hot,P*.62*sin(PI*u))
     }
     if(i%3===0)puff(3,s,h+span*.27,z,span*1.26,span*1.01,0,4.1,.86,.097,.117*p)
   }
   // A burnt path stays behind the moving front, glowing briefly before
   // cooling to charcoal. Spot fires start downwind where embers land.
   for(let i=0;i<count(forest?94:49);i++){
     const age=cycle(rand(i*7)+t*.083),z=half*(2*rand(i*7+1)-1)
     const back=-min(t,12)*event.speed*age,s=back+fireFront(z,t-12*age)
     const h=Y(s,z),r=.07+.31*rand(i*5+4),glow=(1-age)**2
     block(s,h+r*.33,z,r,rand(i*7+1)*PI,.032+.43*glow,.016+.042*glow,.01,.51)
     puff(3,s,h+.114,z,r*3.1,r*2.6,i,3.9,.43,.05,p*glow,true)
     if(i%6===0&&!factory){
       const age=cycle(t*.21+rand(i*3)),X=1.76+rand(i*3+3)*2.61
       const w=1.46*P*sin(PI*age),ground=Y(X,z)
       const ember=.059+.092*rand(i*9)
       block(X,ground+.074,z,ember,i,.093,.043,.013,.61)
       puff(3,X,ground+.097,z,1.37,1.02,i,.019,.011,.007,.88*p,true)
       puff(4,X,ground+.28*w,z,.77*w,w,.12*sin(t*3+i),3.12,.79,.09,.86*P)
     }
   }
   cinders(half*2,rise*2,forest?157:104)
   if(factory){
     // Short pressure pulses followed by darker unburned smoke.
     const u=cycle(t/5.49)
     for(let i=0;i<count(39);i++){
       const a=i*2.39996,r=min(1,u*3.9)*rise*(.3+.65*rand(i*11))
       const x=r*cos(a),z=r*sin(a),y=Y(x,z)+r+rise*(.37+.49*rand(i*11+6))+u*19
       const k=rise*(.33+u*.89)
       const fire=1-smooth(.039,.23,u)
       puff(i%2,x,y,z,k,k,i+t*.42,.077+fire*6,.059+fire*1.66,.044+.12*fire,P*(1-u))
     }
   }
 }
 // Fractures are topology, not a projected decal. The two lifted rims,
 // dark aperture and tapered branch cracks conform to the sampled surface.
 function seam(x,z,angle,length,width,key,progress){
   const n=max(5,Math.ceil(length/.83)),fx=cos(angle),fz=sin(angle)
   let a
   for(let j=0;j<=n;j++){
     const u=j/n,s=length*u
     if(u>progress&&j>1)break
     const k=key*23+j,r=width*(.41+.63*rand(k+6))*(1-u*u)*(id==='earthquake'?smooth(0,.048,phase):P)
     const side=width*(.51*sin(.97*s)+.68*sin(.381*s)+.8*(rand(k)-.5))
     const x0=x+fx*s-fz*side,z0=z+fz*s+fx*side
     const edge=f=>{
       const q=x0-fz*r*f,v=z0+fx*r*f,y=Y(q,v)
       // Dark split at road height, flanked by raised broken edges.
       const u=abs(f),grain=.45+.55*rand(k+(f>0?46:138))
       const m=grain*(u<.35?.014:u<.5?.108:u<1?.244:.076)
       const h=u<.35?.01:u<.5?.24:u<1?.17:.001
       return [q,y+.063+h*r*grain,v,m,m*.861,m*.703]
     }
     const row=[edge(-1.35),edge(-.72),edge(-.45),edge(-.276),edge(.226),edge(.46),edge(.78),edge(1.31)]
     if(a)for(let h=1;h<row.length;h++)patch(a[h-1],a[h],row[h-1],row[h])
     a=row
     if(width>.19&&rand(k+74)>.33){
       const f=rand(k+107)>.47?1:-1,h=r*(.131+.277*rand(k+1))
       block(x0-fz*r*f,Y(x0,z0)+h*.42,z0+fx*r*f,h,k,.24,.183,.14)
     }
   }
 }
 function quake(){
   const progress=smooth(.013,.21,phase),Q=progress*P
   const dir=.17
   const aperture=(event.effect==='rupture'?.61:.28)+.39*level
   for(let i=0;i<2;i++)seam(0,0,dir+i*PI,43,aperture,824+i,progress)
   for(let i=0;i<14;i++){
     const d=(rand(i*13)-.5)*49,u=max(0,progress-abs(d)/59)
     seam(d*cos(dir),d*sin(dir),dir+i*PI+rand(i*19)*1.14+.51,5+13*rand(i*18),.064+rand(i*21)*.112,i,u*1.75)
   }
   for(let i=0;i<count(187);i++){
     const a=rand(i*17),b=rand(i*17+2),u=cycle(t*(.27+.28*a)+rand(i*17+3))
     const d=(b-.47)*66
     if(abs(d)>progress*44)continue
     const x=d*cos(dir)+(rand(i*17+4)-.5)*u*6
     const z=d*sin(dir)+(rand(i*17+5)-.5)*(2+u*13),h=Y(x,z)
     const pulse=.45+.53*(.5+.5*sin(t*2.1+d*.33)),w=(1+u*4.894)*(.7+a)
     puff(i%3,x+wx*u*.32,h+.28+u*(1.2+a*4.29),z+wz*u*.32,w,w*.87,i-u,.62,.49,.32,Q*.52*pulse*sin(PI*u))
     if(i<82){
       const size=(.048+.29*a*a)*P
       const y=h+max(0,sin(PI*min(1,u*1.629)))*a*1.681*pulse
       block(x,y,z,size,u*6.3+i,.296,.229,.177)
     }
   }
 }

 // A tapered scalloped perimeter follows the road surface. The central
 // depth is represented by an occlusion gradient over the existing terrain;
 // the ridges and ejected stones are above it in world space.
 function crater(age,impact){
   if(age<0)return
   const growth=smooth(0,impact?1.21:8,age),size=(impact?12:7.9)*(.63+.37*level)*growth
   if(size<.031)return
   const n=82,w=impact?1:.77
   let prior
   for(let i=0;i<=n;i++){
     const a=(i%n)*tau/n,len=size*(.944+.065*sin(11*a)+.066*sin(5*a)+.158*(rand(i%n)-.5))
     const x=len*cos(a)*w,z=len*sin(a),tone=.52+rand(i%n+108)*.48,rows=[]
     // More interior samples near the stepped edge to follow convex pavement.
     for(let j=0;j<=13;j++){
       const u=j<=9?j*.096:j===10?.906:j===11?.985:j===12?1.059:1.219
       const x1=x*u,z1=z*u,lip=j===11?.076:j===12?.098*rand(i%n+23):0
       const h=Y(x1,z1)+.083+.327*(1-smooth(.88,1.13,u))+lip*size
       const shade=(j<9?.005+.011*u:j===9?.029:j===10?.065:j===11?.188:j===12?.336:.185)*tone*(impact?.41:1)
       rows.push([x1,h,z1,shade,shade*.777,shade*.565])
       if(prior&&j)patch(prior[j-1],prior[j],rows[j-1],rows[j])
     }
     prior=rows
     const f=rand(i*71),k=(.067+.55*f)*growth
     block(x*1.164,Y(x*1.164,z*1.164)+k*.67,z*1.164,k,i,.206,.159,.121)
     if(i%7===0)seam(x,z,a,2.4+rand(i+59)*4,.18,i,1)
   }
   const dusty=(impact?.82:.53)*(1-smooth(impact?.37:5,impact?5.7:13.61,age))
   for(let i=0;i<count(89);i++){
     const a=i*2.39996,u=cycle(rand(i*17)+age*.344),d=size*(.807+.47*u)
     const x=d*cos(a)*w,z=d*sin(a)
     const r=1.6+4.2*u
     puff(i%3,x,Y(x,z)+u*4.87,z,r,r,1.39*u+i,.511,.436,.329,P*sin(PI*u)*max(.047,dusty))
   }
 }
 function bolide(){
   const age=t-duration*.18
   if(age<0){
     const air=-age,dist=10*air+2.37*air*air
     // Parabolic entry. The trail spans several scene depths and remains
     // in place until the bow-shock reaches the ground.
     for(let i=0;i<count(102);i++){
       const u=i/101,s=dist+u*62,rot=i+u*2+t*.86
       const x=-s*.778+sin(rot)*u*3,h=(event.effect==='airburst'?32:0)+.316*s+.00039*s*s,z=-s*.577+cos(rot)*u*3.5,k=(4.35+9.5*u)
       puff(i%2,x,h,z,k,k,rot*.4,1.652-1.353*u,.421,.125+.204*u,.794*(1-u))
       if(i%4===0)puff(3,x,h,z,k*2,k*2,0,5.33,.653,.096,.36*(1-u))
     }
     const head=(event.effect==='airburst'?32:0)+.316*dist+.00039*dist*dist
     puff(3,-dist*.778,head,-dist*.577,14,14,0,9,3.9,.612,1)
     puff(6,-dist*.778,head,-dist*.577,5.87,5.87,0,12,11,4,1)
     return
   }
   if(event.effect==='airburst'){
     const shock=17*age
     for(let i=0;i<count(174);i++){
       const a=i*2.39996,r=shock*(.94+.14*rand(i)),x=cos(a)*r,z=sin(a)*r
       const size=2+age*4
       if(age<8)puff(i%2,x,Y(x,z)+.6+2*rand(i+7),z,size,size,i,.69,.62,.48,P*.71*exp(-age*.4))
     }
     plume(0,32,0,97,13,12,120,exp(-age),.164,duration*.18)
     puff(3,0,32,0,114,114,0,9,6,3,P*exp(-age*1.71))
     return
   }
   crater(age,true)
   const flash=(1-smooth(.15,2.73,age)),rise=1-exp(-1.139*age)
   puff(3,0,6*rise,0,42*rise+7,37*rise+9,.31,6.5,3.84,.571,flash)
   plume(0,0,0,67,8.803,9.2,118,flash,.041,duration*.18)
   for(let i=0;i<count(102);i++){
     const a=i*2.39996,b=rand(i*9+6),v=rand(i*9+3)
     const r=age*(16+3*b),x=cos(a)*r,z=sin(a)*r,sz=5.5+2.841*age
     if(age<4.39)puff(i%3,x,Y(x,z)+2*v,z,sz,sz*(.7+b),a-.33*age,.77,.607,.43,.657*(1-smooth(1.47,4.38,age)))
     const d=(4.6+16.7*b)*min(age,2.96),px=d*cos(a),pz=d*sin(a)
     const yy=age*((11+12*v)-4.9*age)
     if(age<4.71&&yy>0){
       const k=.068+.439*b
       block(px,yy,pz,k,i+age*9.1,.19,.136,.091)
       puff(6,px,yy,pz,k*3.073,k*4.692,a,4.9,.972,.14,.691)
     }
     const xx=cos(a)*10.294*b,zz=sin(a)*10.294*b
     puff(3,xx,Y(xx,zz)+.164,zz,3,3,a,4,.513,.034,p*(.4+.291*sin(a+t*2.47)))
   }
   cinders(21,10,105)
 }
 function fall(ash){
   if(event.effect==='pyroclastic'){
     for(let i=0;i<count(243);i++){
       const u=cycle(rand(i*5)+t*.19),z=(rand(i*9+1)-.5)*69
       const x=-16*u+6*sin(i+u*3)-z*z*.01,h=Y(x,z)
       const k=(7+14*rand(i*7))*(.43+u)
       puff(i%2,x,h+k*.38,z,k*1.4,k,i-u,.274,.198,.157,P*sin(PI*u))
       if(i%4===0)puff(6,x,h+.48+u*3,z,.18,.31,i,4.9,.97,.076,p*(1-u))
     }
   }
   // Each ash flake advects in world space. Fold the edges of the
   // sampling domain around the observer without pinning flakes to them.
   const intensity=ash?.77:.91,span=ash?32:47
   for(let i=0;i<count(ash?518:146);i++){
     const c=rand(i*7+99),q=rand(i*3+173)
     const roll=i+t*(1.33+q*4.46)
     const x=cx+(cycle(rand(i*3+703)+(wx*t*.41+.28*sin(roll)-cx)/span)-.5)*span
     const z=cz+(cycle(rand(i*5)+(wz*t*.41+.25*cos(roll)-cz)/span)-.5)*span
     const r=cycle(rand(i*3+175)-t*(.058+.101*c)-cy/29)
     const y=cy+(r-.4)*29
     const w=(ash?.044:.023)+.106*q*q
     const v=i%7===0?.857:.021+.108*c
     const edge=1-smooth(.39,.5,hypot(x-cx,z-cz)/span)
     puff(7,x,y,z,w*(.31+.69*abs(cos(roll))),w*1.573,roll,v,v*.942,v*.856,p*intensity*edge)
   }
   if(ash)for(let i=0;i<count(73);i++){
     const a=i*2.39996,u=cycle(rand(i*19)+t*.041),d=31+59*rand(i*21)
     const px=cx+d*cos(a)+wx*u*1.44,pz=cz+d*sin(a)+wz*u*1.44
     const k=17+54*rand(i*28)
     puff(i%3,px,cy+u*39,pz,k,k,u*1.51+i,.39,.341,.288,p*.679*sin(PI*u))
   }
 }
 function gravityFlow(){
   const snow=id==='avalanche',mud=id==='mudslide',fall=id==='rockfall'
   const wide=(snow?34:fall?12:mud?17:19)*(.69+.31*level)
   const deep=(snow?1.95:mud?2.07:2.21)*P
   const tail=min(62,t*(snow?10:fall?5:6)+3)
   const baseR=snow?.841:mud?.196:.227,baseG=snow?.914:mud?.093:.171,baseB=snow?.987:mud?.046:.129
   // The leading edge is scalloped across the valley. Faster material in
   // the centre overtakes the sides and leaves two raised lateral levees.
   const head=z=>.971*sin(z*.64+t*.831)+.641*cos(z*1.17-t*.694)-5.23*(z/wide)**2
   if(!fall){
     let prior
     const n=42,depth=28
     for(let j=0;j<=n;j++){
       const rows=[],q=j*2/n-1,z=wide*q,edge=smooth(1.043,.72,abs(q))
       for(let k=0;k<=depth;k++){
         const u=k/depth,front=head(z),d=u*tail,x=front-d
         const pulse=.741+.187*cos(d*.59-z*.74+t*.917)+.13*sin(d*2.08+z*.42+t*1.86)
         const r=deep*pulse*smooth(-.1,4.47,d)*edge*(1-.497*u)*smooth(1.04,.81,u)
         const h=Y(x,z)+.052+r
         const tint=.874+.081*(rand(j*47+k)-.5)+.14*sin(d*1.06+z*.47+t*1.13)+.16*cos(d*.64+z*.529)
         const glint=mud?.379*smooth(.741,.97,tint)*(1-abs(q)):0
         rows.push([x,h,z,baseR*tint+glint*.421,baseG*tint+glint*.473,baseB*tint+glint*.591])
         if(prior&&k)patch(prior[k-1],prior[k],rows[k-1],rows[k])
       }
       prior=rows
     }
   }
   for(let i=0;i<count(fall?126:263);i++){
     const a=rand(i*21),b=rand(i*21+1),u=cycle(rand(i*21+2)+t*(fall?.366:.216))
     const z=(a*2-1)*wide+.949*sin(b*7+t*.341+u)
     const x=head(z)+(fall?5:.95)-u*min(tail,fall?26:42)
     const bounce=abs(sin(PI*(u*3.73+.186*b)))*(1-u)
     const k=(.058+(fall?1.19:snow?.71:mud?.52:1.001)*b*b)*P
     const bed=fall?k*.27:deep*min(.868,u*14.292)*smooth(1.08,.69,abs(z)/wide)
     const y=Y(x,z)+bed+(fall?3.54:mud?.43:1.66)*bounce*b*b+.27*k
     const stain=.383+.673*rand(i*13)
     block(x,y,z,k,i+u*(4.2+8.7*a)*PI,baseR*stain,baseG*stain,baseB*stain)
     if(fall&&i%2===0)puff(2,x,y-k*.33,z,3*b,3*b,i+u,.491,.384,.283,(1-u)*P*.659)
   }
   if(snow||mud||id==='landslide'){
     const m=count(snow?103:72)
     for(let i=0;i<m;i++){
       const a=rand(i*13),age=cycle(rand(i*13+5)+(.24+.39*a)*t)
       const z=wide*(2*i/m-1),x=head(z)+1.42-age*2.61
       const h=Y(x,z)+.223+age*deep*1.086
       const r=(snow?5.82:mud?2.31:4.03)*(.693+.69*a)*P
       puff(i%3,x,h,z,r*1.43,r,1.14*age+i,snow?1.43:.491,snow?1.58:.331,snow?1.77:.193,
         P*sin(PI*age)*(snow?.837:mud?.391:.559))
     }
   }
   const n=count(snow?171:mud?62:114)
   for(let i=0;i<n;i++){
     const u=cycle(rand(i*17)+t*(.124+.16*rand(i*17+5)))
     const v=rand(i*17+1),a=rand(i*17+2),z=(v*2-1)*wide*1.13
     const x=head(z)-u*min(tail,32)+.74*sin(u*11+i)
     const r=(snow?17.72:mud?4.18:7.81)*(.36+.73*a+.47*u)*P
     const lift=(snow?13.38:mud?2.16:8.49)*u*(a+.69)*P
     const y=Y(x,z)+lift+(fall?.37:deep*.383)
     puff(i%3,x,y,z,r,r*(.86+.43*a),.076*sin(i)+.36*u,
       snow?1.73:.506,snow?1.88:.392,snow?2.01:.257,(snow?.884:mud?.376:.663)*sin(PI*(.089+.91*u))*P)
   }
   if(snow||mud)for(let i=0;i<count(154);i++){
     const b=rand(i*9+7),u=cycle(rand(i*9)+t*(.47+.67*b)),z=(rand(i*9+5)*2-1)*wide
     const x=head(z)+2.682*b*sin(PI*u)-1.48
     const y=Y(x,z)+.088+4*(snow?6.55:3.17)*b*u*(1-u)
     const rad=.052+.144*rand(i*9+2)
     puff(6,x,y,z,rad,rad*2.416,i+u,snow?2.41:.512,snow?2.68:.361,snow?3.16:.157,P*sin(PI*u))
   }
 }
 function clear(){root.visible=false;last='';before=-1}
 function update(e,camera){
   if(!e||!groundIds.has(e.id)){clear();return}
   begin(e,camera)
   switch(id){
     case 'fire':case 'wildfire':case 'industrial':burn();break
     case 'earthquake':quake();break
     case 'sinkhole':crater(t,false);break
     case 'meteor':bolide();break
     case 'volcano':
       volcano??=eruptionArt(root,handheld,{puff,patch,block,plume,fall,Y})
       volcano.draw(e,camera);break
     case 'ashfall':fall(true);break
     default:gravityFlow()
   }
   shapes.commit()
 }
 return {update,clear,dispose(){
   clear();shapes?.dispose();volcano=shapes=null;root.clear();root.removeFromParent()
 }}
}
