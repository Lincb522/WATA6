// Fixed island survey, in metres. Local +s points south through the breach,
// +u points west. Terrain, lava ribbons, navigation and contact sample this
// same set of gullies, including when no emergency is active.
const {sin,cos,abs,hypot,min,max,exp,atan2}=Math
export const vent={x:1044,z:1068}
export const overlook={id:'caldera',x:1044,z:1248,a:-Math.PI/2,name:'南岬火山',tag:'08',kind:'观测点'}
const bell=x=>exp(-x*x)
export function fade(lo,hi,x){
 const f=min(1,max(0,(x-lo)/(hi-lo)))
 return f*f*(3-2*f)
}
export function throat(s,j){
 const a=j===1?.445:j===2?-.613:0
 return a*s+(sin(.071*s+1.87*j)*3.94+sin(.163*s+.43*j)*1.37+sin(.314*s+j)*.44)*fade(0,52,s)+
    (j?0:7.6*fade(85,137,s))
}
export function width(s,j){
 return (j?3.4:5.05)*(.93+.15*cos(.16*s+j)+.088*sin(.34*s-j)+.46*fade(103,156,s))
}
export function runout(j,phase,level){
 return [197,128,114][j]*(.63+.074*level)*fade(.045+j*.038,.64+j*.078,phase)
}
export function lavaRisk(e,s,u){
 const r=hypot(s,u)
 let v=max(.14*fade(194,51,r),fade(35,12,r))
 if(s>0&&s<202)for(let j=0;j<3;j++){
   const d=abs(u-throat(s,j))/width(s,j)
   v=max(v,(.85*fade(1.19,.66,d)+.15*fade(3.65,.96,d))*fade(-2,4,runout(j,e.phase,e.level)-s))
 }
 return v
}
export function basaltHeight(s,u,base){
 if(abs(s)>194||abs(u)>194)return base
 const r=hypot(u,s)
 if(r>=194)return base
 const a=atan2(u,s),v=a+.092*sin(.055*r+3*a)+.017*sin(r*.202-7*a)
 const fold=sin(v*13+.63*cos(a*9))+.46*cos(v*34+.017*r)+.28*sin(v*59)
 const crags=sin(u*.21-s*.172)*cos(s*.128+u*.071)+.49*sin(.46*u+.256*s)+.28*cos(s*1.07-u*.72)
 const shoulder=.9+sin(5*a+1.3)*.104+cos(3*a)*.103+sin(9*a)*.067
 const rim=23.5+sin(a*3+.7)*3.1+cos(a*8)*1.62
 const rimY=90+sin(a*4+.73)*3.7+cos(7*a)*2.4+fold*2.52-10*bell(a*4.2)
 const b=fade(8,rim,r),k=max(0,1-(r-rim)/(152*shoulder))
 const skirt=88*k**1.56+(rimY-88)*bell((r-rim)/19)+fade(20,52,r)*fade(152,78,r)*fold*4.32
 let h=(r<rim?63.4+b*(rimY-63.4):skirt)+crags*fade(6,20,r)*(1.21+1.27*fade(19,50,r))*fade(168,91,r)
 // Old flows stripped the south flank. A spillway falls continuously from
 // the vent to the road. Do not allow the relief noise to create uphill lava.
 if(s>0&&s<177)for(let j=0;j<3;j++){
   const d=abs(u-throat(s,j)),w=width(s,j)
   if(d>w*2.85)continue
   const m=fade(2.85*w,.75*w,d)*fade(2,17,s)
   const bed=(j?76:70)*max(0,1-(s-13)/(j?129:153))**1.47
   h+=(bed+.043*d*d+.17*crags-h)*m
 }
 const ring=fade(194,138,r)
 return max(0,base+(max(.06,h)-base)*ring)
}
