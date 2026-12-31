// Distances are measured downwards from the local moving waterline.
// goal is the extra depth below the floating pose, not global altitude.
const {min,max,exp,hypot,cos,sin}=Math
const clip=(x,a,b)=>min(b,max(a,x))
export const floating=1.17
export const maxDive=16

export function lungs(w){
 return w.aqua??={air:1,stamina:1,goal:0,axis:0,depth:0,dip:0,effort:0,rest:false,returning:false}
}
export function swimOrder(w,axis,short=false){
 if(!w?.swimming||w.boarding)return
 const s=lungs(w)
 if(axis>0&&(s.returning||s.air<.29||s.stamina<.15)){
   s.alert='请在水面休息后再下潜'
   return
 }
 s.axis=axis;s.pressed=w.time
 if(!axis){s.goal=0;return}
 if(short)s.goal=clip(s.goal+axis*(axis>0&&s.goal<.18?1.45:.92),0,maxDive)
}
export function releaseSwim(w,axis){
 const s=w?.aqua
 if(s?.axis!==axis)return
 if(w.time-s.pressed>.31){
   // A held control trims at release. Taps leave a short stroke queued.
   s.goal=clip(-10-w.y-floating,0,maxDive)
   if(s.goal<.42)s.goal=0
 }
 s.axis=0
}

// A bilinear sample of the same bathymetry texels as the surface rays.
// Prevent a free diver crossing the visible mesh; the deep submersible has
// its own trench simulation. No sample is taken during ordinary street play.
export function shoalFloor(map,x,z){
 if(!map||x< -3580||x>3580||z< -2876||z>3260)return -90
 const {data,width}=map.image
 const u=x*.25+895.5,v=z*.25+719.5,i=Math.floor(u),j=Math.floor(v)
 const a=u-i,b=v-j,o=(i+width*j)*4+2,r=o+width*4
 const d=(1-b)*(data[o]*(1-a)+data[o+4]*a)+b*(data[r]*(1-a)+data[r+4]*a)
 return -10-d*32/255
}

export function waterStep(w,dt,sea,bottom){
 const s=lungs(w)
 s.clearX=s.clearZ=0
 const extra=sea-w.y-floating
 const depth=max(0,extra-.31)
 const effort=min(1,hypot(w.vx,w.vz)*.57)
 const boost=effort*w.sprint
 const airBefore=s.air
 const submerged=s.breathHeld?extra>.24:extra>.40
 s.breathHeld=submerged
 const work=(.027+.023*effort+.038*boost+.018*min(1,Math.abs(w.vy)))
 s.air=clip(s.air+dt*(submerged?-work:.187),0,1)
 s.stamina=clip(s.stamina+dt*(.107-.079*effort-.135*boost-.029*submerged),0,1)
 if(s.stamina<.025)s.rest=true
 else if(s.stamina>.36)s.rest=false
 // Start ascent with the oxygen needed for the distance back, allowing
 // another breath of margin even when swimming against the hull.
 if(!s.returning&&submerged&&(s.air<.145+.027*depth||s.stamina<.025)){
   s.returning=true;s.goal=0;s.axis=0;s.alert=(s.stamina<.025?'体力不足':'氧气不足')+' · 正在安全上浮'
 }
 if(s.returning&&s.air>.39&&!submerged&&s.stamina>.19)s.returning=false
 if(airBefore>=.34&&s.air<.34&&!s.returning)s.alert='氧气偏低 · 注意上浮'
 const maxDepth=s.room=clip(-10-bottom-floating-.2,0,maxDive)
 if(!s.returning&&s.axis)s.goal+=dt*s.axis*(s.axis>0?1.93:2.28)
 s.goal=clip(s.goal,0,maxDepth)
 if(s.returning||w.boarding)s.goal=s.axis=0
 if(s.goal<.41&&s.axis<=0)s.goal=0
 s.shallow=s.axis>0&&maxDepth<.64
 s.depth=depth
 // At depth the long-period heave decays. The surface state is a
 // damped spring with drag-limited propulsion on both vertical strokes.
 const sub=clip(max(0,extra)*.61,0,1)
 const desired=extra-s.goal-sub*clip(s.goal,0,1)*(sea+10.)
 const velocity=clip(5.5*desired,-1.84,s.returning?2.69:2.12)
 w.vy=clip(w.vy,-3.2,3.2)
 w.vy+=(velocity-w.vy)*(1-exp(-dt*10.4))
 s.dip+=(clip((extra-.21)*1.46,0,1)-s.dip)*(1-exp(-9*dt))
 s.effort+=(clip(w.vy/1.82,-1,1)*s.dip-s.effort)*(1-exp(-7*dt))
 // A safety ascent that starts underneath a parked hull first clears
 // the shortest edge of the hull. Normal strokes remain player driven.
 if(s.returning&&w.tender){
   const {park:p,tender:t}=w,dx=w.x-p.x,dz=w.z-p.z
   const c=cos(p.a),v=sin(p.a),beam=dz*c-dx*v,bow=dx*c+dz*v
   if(Math.abs(beam)<t.beam+.45&&Math.abs(bow)<t.length+.45){
     const away=beam<0?-1:1
     s.clearX=-v*away;s.clearZ=c*away
   }
 }
}

// Boat re-entry is permitted at either side, anywhere along the reachable
// rail. Measure distance to the waterline, including the vertical gap.
export function relativeBearing(w,point){
 const dir=Math.atan2(point.z-w.z,point.x-w.x)-(w.viewYaw??w.a)
 return '↑↗→↘↓↙←↖'[(Math.round(dir*4/Math.PI)%8+8)%8]
}
export function tenderReach(w){
 const p=w.park,t=w.tender
 const c=cos(p.a),s=sin(p.a),u=w.x-p.x,v=w.z-p.z
 const offset=u*c+v*s,lateral=v*c-u*s
 const side=lateral>=0?-1:1
 const x=clip(offset,-t.length*.83,t.length*.71),z=-side*t.beam
 const dx=p.x+c*x-s*z,dz=p.z+s*x+c*z
 const depth=Math.max(0,(w.aqua?.depth||0)-.16)
 return {x:dx,z:dz,a:p.a,side,distance:hypot(w.x-dx,w.z-dz,depth),
   centerX:p.x,centerZ:p.z,water:true,seat:t.seat}
}
