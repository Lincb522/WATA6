import {seedRandom} from './model.js'
import {throat,width,runout,fade} from './caldera.js'

const {sin,cos,max,min,hypot,abs,sqrt,floor,ceil,exp}=Math
const cycle=x=>x-floor(x)
// The moving part of the volcano. The crater is always part of the island
// mesh. Particle coordinates are relative to its floor, in the spillway frame.
export function eruptionArt(root,small,{puff,patch,block,plume,fall,Y}){
 const random=seedRandom(93297),v=Float32Array.from({length:4096},random)
 const noise=i=>v[i&4095],tau=Math.PI*2
 function draw(e){
   const t=e.age,p=e.power,hot=sqrt(p),force=.53+.094*e.level
   const quality=(.35+.65*(e.quality??1))*(small?.72:1)
   const pulse=.82+.16*sin(t*2.89)+.12*cos(t*.94)
   const cap=9.6+hot*7.5,level=p*(5.9+.78*pulse)
   // A roiling lake inside the existing crater. Clip the edges against the
   // actual wall rather than extruding a second mountain at event start.
   if(p>.003){
     let left
     for(let j=0;j<=58;j++){
       const a=j/58*tau
       const row=[]
       for(let k=0;k<=6;k++){
         const r=cap*k/6,s=r*cos(a),u=r*sin(a)
         const wave=.55*sin(.7*s+.42*u-t*2)+.45*cos(1.07*u+t*.79)+.41*sin(.78*r-1.17*t)
         const c=(.21+fade(-.12,.55,wave))*p
         row.push([s,level+wave*.52,u,.61+c*6,.047+c*.86,.008+c*.063])
         if(j&&k)patch(left[k-1],left[k],row[k-1],row[k])
       }
       left=row
     }
   }
   // The coloured skin cools first, splitting under shear. Both relief and
   // damage use the same centreline and local width as the old scoria beds.
   for(let j=0;j<3;j++){
     const end=runout(j,e.phase,e.level)
     if(end<9)continue
     const rows=ceil((end-8)/(j?1.35:1.05)),cols=j?5:8
     let prev
     for(let k=0;k<=rows;k++){
       const s=8+min(end-8,k*(j?1.35:1.05)),u=throat(s,j)
       const w=width(s,j)*(.89+.18*noise(k*29+j))*(.11+.89*fade(0,4,end-s)),rind=fade(0,17,end-s)
       const flow=s-t*(2.54-.69*rind)+sin(s*.32)
       const row=[]
       for(let m=0;m<=cols;m++){
         const a=m*2/cols-1,b=abs(a),z=u+a*w
         const brittle=sin(flow*1.07+a*7.3)+cos(.65*flow-a*4.23)+.72*sin(.337*s+z*2.8+.82*t)
         const crack=fade(.68,.075,abs(brittle))*.79+noise((k*13+m)*19)*.28
         const bank=fade(1.03,.62,b)
         const split=fade(.31,.7,crack+.115*sin(flow*2.23+z))
         const brightness=(.22+.78*bank)*(.68+.27*split+.14*(1-rind))+.057*crack
         const f=brightness*p*(.97+.135*sin(s*.45-t*2.4+a*1.07))
         const h=max(s<18?level-.11:-500,Y(s,z)+.11+(.64+.19*brittle)*(1-a*a)*p)
         row.push([s,h,z,.039+6.78*f*f,.024+1.56*f**3,.017+.125*f**4])
         if(m&&k)patch(prev[m-1],prev[m],row[m-1],row[m])
       }
       prev=row
       if(k%3===0){
         const m=noise(k*13+7)>.5?1:cols-1
         const [x,y,z]=row[m]
         block(x,y-.017,z,.19+.39*noise(k*21),k*.46,.113,.046,.028,.58)
         puff(3,s,row[cols>>1][1]+.37,u,w*1.7,w*.72,s*.1,3.7,.458,.046,.102*p)
         if(k%6===0){
           const f=cycle(noise(k*11)+t*.141),x=s+f*5.2,c=width(x,j)*(.65*noise(k*9)-.32)+throat(x,j)
           block(x,Y(x,c)+.61,c,.27+.73*noise(k*7),k+f,.082,.038,.028,.27)
         }
       }
       if(k%7===0){
         const rise=cycle(noise(k*11)+t*.27)
         puff(k%3,s+rise*2,Y(s,u)+1+rise*7,u+rise*3,5+rise*8,6+rise*7,k+rise*.7,.45,.335,.289,p*.39*sin(rise*Math.PI))
       }
     }
   }
   // Incandescent core and convecting ash column. Heights build from the
   // vent, then the upper lobes peel off downwind.
   const jet=hot*force
   plume(0,level+8,0,153*force,10.8,22,162,.75,.057)
   for(let i=0;i<ceil(103*quality);i++){
     const a=noise(i*19+1)*tau,age=cycle(noise(i*7)+t*(.27+.13*noise(i*37)))
     const r=(3.3+age*8)*noise(i*9+4),y=level+(6+age*51)*jet
     const k=(4+9*noise(i*11+4))*(1.33-age*.76)
     puff(8+i%4,cos(a)*r,y,sin(a)*r,k,k*1.52,sin(a)*.43,6.85,.61+.77*(1-age),.096,jet*(1-age)*.87)
   }
   puff(3,0,level+17,0,50,44,0,7.74,1.035,.125,.72*p*pulse)
   // Ballistic ejecta with an individual launch velocity and a terrain
   // intersection on descent, rather than a circular sheet of sparks.
   for(let i=0;i<ceil(253*quality);i++){
     const a=noise(17*i+9)*tau,vy=jet*(20+21*noise(i*17+1)),vx=1.1+noise(i*13+5)**2*12
     const life=max(1,(vy+sqrt(vy*vy+1160))/9.81),age=cycle(noise(11*i+4)+t/life)*life
     if(age>t||jet<.1)continue
     const r=2.85+vx*age,x=cos(a)*r,z=sin(a)*r+age*age*.081
     const y=level+vy*age-4.905*age*age
     if(y<Y(x,z))continue
     const size=.136+noise(13*i+3)**3*.576
     const k=age/life
     puff(6,x,y,z,size*3,size*(4+8*abs(.48-k)),.42*sin(a),8.47,1.64,.12,hot*.96)
     if(i%3===0)puff(3,x,y,z,size*6,size*6,a,6.77,.75,.039,.33*p)
     if(i%4===0)block(x,y,z,size,t*2+a,.82,.141,.017)
   }
   if(e.distance<330)fall(false)
 }
 return {draw}
}
