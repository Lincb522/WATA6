import {cos,sin,mix,smooth} from './model.js'
import {recoveryDuration} from './recoveryDuration.js'
import {blocking,shotAt,missions} from './recoveryScript.js'

export const filmActive=s=>s?.phase==='landed'&&s.filmTime>=0&&Object.hasOwn(missions,s.id)
// Opening and closing crane paths are expressed in hatch space. The middle
// of each take tracks the same feet and deck used by the character controller.
const lenses={
 //            opening x/y/z   track side   finish x/y/z  (relative to pilot)
 rocket:     [ 6, 2.7, 8,    -.85,    -2.6,1.08, 4.7],
 starship:   [-15,17,29,       1,       9.8,2.8, 19],
 shuttle:    [-19,6,12,        1,       8.6,3.6, 10.4],
 interceptor:[ 13,1.3, 8,    -.94,    -5.1,1.37, 5.7],
 starliner:  [ 13,9,17,        1,      -5.6,3.5, 9.3],
 capsule:    [ -7,2.64, 7,      -.87,    -3.5,2.9, 6.2],
 probe:      [ 11,4.8,10,      1,       4.8,2.3, 5.8],
 sailship:   [-13,2.4,14,      1,      -7.7,5.1,10.6],
 saucer:     [  6,1.1,13,     -1,       6.7,1.46, 9.6]
}
export function directRecovery(f,ratio=16/9){
 const s=f.course?.returnFlight
 if(!filmActive(s)||s.filmTime>=recoveryDuration)return f
 const t=s.filmTime,b=blocking(s.id,f.y,t),n=shotAt(s.id,t)
 const {x,z,h,deck,feet,side:X,forward:Z,kind,story:{cuts}}=b
 const u=smooth(cuts[n],cuts[n+1]??recoveryDuration,t)
 const a=f.yaw||0,c=cos(a),k=sin(a)
 function offset(v){
  const X=x+v[0],Z=z+v[2]
  return [X*c+Z*k,v[1]-f.y,Z*c-X*k]
 }
 function take(eye,aim,lens,aspect=1.47){
  const scale=Math.max(1,(aspect/ratio)**.78)
  f.cam=offset(eye.map((v,i)=>mix(aim[i],v,scale)))
  f.at=offset(aim)
  f.fov=lens;f.focus=Math.hypot(...f.cam.map((v,i)=>v-f.at[i]))
 }
 const [ox,oy,oz,sign,ex,ey,ez]=lenses[s.id],high=kind==='tower'
 if(n===0){
  const v=1-.17*u
  take([ox*v,oy*(high?1-.4*u:1)+sign*.73*u,oz*v],[-x*.8,high?6.51:Math.max(1.24,h*.75),-z*.65],high?39:43,1.64)
 }else if(n===1){
  if(kind==='beam')take([-5+u*4,1.1+u*1.92,6],[0,2.47,1.12],52)
  else if(kind==='hoist')take([-.46+u*.47,h+.25,3.78-.7*u],[0,h+.07,.41],42)
  else if(high)take([.11,h+.41,3.29-.81*u],[0,h,.57],39)
  else if(kind==='gallery')take([.31-.29*u,h+.06-.24*u,2.61-u*.29],[0,h,.48],39)
  else take([sign*(.37-.47*u),h+.214-.37*u,1.98+.66*u],[0,h,.028],kind==='sample'?43:37)
 }else if(n===2){
  const wide=smooth(.33,.96,u),face=feet+1+.22*b.emerge
  if(kind==='gallery'||high)take([-.28+.34*u,face+.01,Z+2.08],[0,face-.07,Z],38)
  else if(kind==='beam')take([3-2*u,4.23,6.95-u],[0,4.55,1.56],41)
  else take([sign*(.21+.49*wide),mix(face+.145,feet+1.57,wide),mix(1.71+Math.max(0,Z),4.33,wide)],
   [0,mix(face,feet+.88,wide),Math.max(.073,Z+.05)],kind==='vault'?43:37,1.36)
 }else if(n===3){
  if(high)take([.29-.59*u,feet+1.84,6+1.9*u],[0,feet+1.09,1.23],37)
  else if(kind==='beam')take([-7+5.2*u,1.26+1.97*u,7.04-u],[0,feet+.86,Z],43)
  else if(kind==='sample')take([.45,3.44-u,5.16],[(X+.94)*.5,feet+.79,Z],42)
  else if(kind==='vault')take([-3.31+u,1.06+.31*u,3.8+.78*u],[0,feet+.89,Z],38)
  else if(kind==='hoist')take([-.34+u*.77,feet+1.52,7.78],[0,feet+1,Z],43)
  else if(kind==='gallery')take([.13-.35*u,feet+.91-u*.37,Z+2.42],[0,feet+.79,Z],45)
  else take([sign*(4.86+1.74*u),feet+2.17+(kind==='stairs'?-.95*u:1.42*u),Z+3.94-u],[X,feet+.84,Z],35)
 }else if(n===4){
  if(kind==='sample')take([-3.12,2.14+.47*u,Z+3.3],[.18,1.71,Z-.17],40)
  else if(kind==='beam')take([4.99-3.2*u,.75+.64*u,Z+4.07],[0,1.1,Z],33)
  else if(kind==='stairs')take([5.84-u,1.14+1.76*u,Z+2.84],[X,1.11,Z],35)
  else if(kind==='vault')take([-3.85+2.7*u,2.34-u,Z+4.8],[X+.41,1.19,Z],37)
  else take([X+sign*(.57-.96*u),deck+.88+.54*u,Z+3.95],[X,deck+.88,Z],35,1.34)
 }else if(n===5){
  const space=kind==='gallery'||kind==='sample'||kind==='vault'||kind==='raft'||kind==='beam'
  const gaze=kind==='sample'||kind==='gallery'?.68:kind==='raft'?-.4:0
  const focus=space?1:1.19
  take([X+sign*(space?1.27: .54)-u*sign*(space?1.71:1.08),deck+1.43-.34*u,Z+(space?4.86:2.82)-u*.28],
    [X+gaze,deck+focus,Z],space?34:32,1.34)
 }else{
  const range=.81+.19*u
  take([X+range*ex,deck+ey+(high?4.7:1.22)*u,Z+ez*range],
    [X+.08*ex,deck+1.05+(high?2.15:kind==='hoist'?.84:.34)*u,Z-.22*ez],high?44:41,1.58)
 }
 f.course.airCut='recovery/'+s.id+'/'+n
 f.roll=0;f.watch=0;f.hello=-1;f.film=true;f.seatView=null
 f.aperture=n===1||n===5?.039:.015
 return f
}
