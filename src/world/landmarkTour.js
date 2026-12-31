import {publishedMarks} from './citySurvey.js'
import {coordinates} from './geoid.js'

const {PI,sin,cos,atan2,hypot,min,max,abs}=Math
const west=new Set(['potala','jokhang','panda','aperture','raffles','gates','wheel'])
// View from the decorated face. Approach the Shanghai cluster from outside,
// keeping the intervening towers out of each sightline.
const flight={terrace:-1.07,pearl:2.69,twist:.87,aperture:-2.06,jinmao:-.36}
export function landmarkVisit(site,idx=0,air=false){
 const list=publishedMarks(site)
 const mark=list[idx]||list[0],{x:X,z:Z,h,kind}=mark
 const front=west.has(kind)?PI:PI*.5
 const bearing=air?(flight[kind]??front-.29):front
 const roof=max(...list.map(v=>v.h))
 const agl=air?max(404,roof+83):0
 const reach=air?max(274,h*1.12,agl*.52):50
 const roadX=X+Math.round(cos(front))*50,roadZ=Z+Math.round(sin(front))*50
 const boulevard=(west.has(kind)?roadX:roadZ)%400===0
 // Stand parallel to traffic, midway between crossings. The curb lane is
 // reserved at spawn by metroFlow's moving and parked vehicle exclusion.
 const side=air?reach:reach-(boulevard?6.8:5.93)
 const skew=air?0:kind==='potala'?-8.3:5
 const x=X+cos(bearing)*side-sin(bearing)*skew
 const z=Z+sin(bearing)*side+cos(bearing)*skew
 const a=air?atan2(Z-z,X-x):front+PI*.5
 const landmark={...mark,idx:mark.idx??list.indexOf(mark),dx:X-x,dz:Z-z,air}
 return {...site,...coordinates(site.ref,x,z),landmark,land:!air,mode:air?'air':'drive',
   exact:true,strip:false,craft:air?'heli':'roadster',alt:site.level+agl,a}
}

export function beginLandmarkVisit(d,site){
 if(!site.landmark||!d?.world)return
 const {air,dx,dz,h}=site.landmark
 const w=d.world
 w.started=true;w.intro=0
 d.view=1;d.wide=air
 d.el=d.target[1]=air?.205:.273
 d.zoom=d.target[2]=air?1.55:1.13
 d.landmarkLens={air,h,level:site.level,x:w.x+dx,z:w.z+dz,start:d.t,heading:w.a}
}

// An ordinary chase camera always centres the car, obscuring the skyline.
// Take the first shot across the carriageway, then return to the normal
// collision-tested camera when driving, looking around or switching view.
export function applyLandmarkLens(d,f){
 const lens=d?.landmarkLens,w=d?.world
 if(!lens||!w||!f?.course?.world)return
 if(w.foot||d.view!==1||d.watch||d.manual||w.boarding){delete d.landmarkLens;return}
 const {air,h,level,x,z,start,heading}=lens
 const elapsed=d.t-start
 if(air?(elapsed>9||abs(d.steer)>.06||abs(d.climb)>.06):abs(d.speed)>.14)lens.release??=d.t
 const t=min(1,max(0,(d.t-(lens.release??d.t))/(air?1.35:.86)))
 if(t>=1){delete d.landmarkLens;return}
 const blend=1-t*t*(3-2*t)
 const back=air?42:6,left=air?17:10.9
 const cx=-cos(heading)*back+sin(heading)*left
 const cz=-sin(heading)*back-cos(heading)*left
 const cy=air?26:level+3.4-f.y
 const dx=x-f.x-cx,dz=z-f.z-cz,dist=hypot(dx,dz)
 const feet=atan2(level-f.y-cy,dist),tip=atan2(level+h-f.y-cy,dist)
 const aim=(feet+tip)*.5-(air?.035:0)
 const span=(tip-feet)*180/PI
 // Keep a small pavilion legible at the 400 m flight ceiling clearance.
 const fov=air?max(16,span+12,360/PI*atan2(76,hypot(dist,level-f.y-cy))):min(102,max(64,span+18))
 const at=[cx+dx*12/dist,cy+Math.tan(aim)*12,cz+dz*12/dist]
 const cam=[cx,cy,cz]
 for(let i=0;i<3;i++){
   f.at[i]+=(at[i]-f.at[i])*blend
   f.cam[i]+=(cam[i]-f.cam[i])*blend
 }
 f.fov+=(fov-f.fov)*blend
}
