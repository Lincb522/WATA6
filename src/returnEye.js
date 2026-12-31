// Pilot frame inside a blunt-body entry vehicle. The body +X axis runs
// from the heat shield to the top hatch. The optical port looks out along
// -Z and cants toward the shield so the crew sees the terrain below the rim.
// Unlike the forward flight deck, the view cannot point up the risers.
import {clamp,smooth} from './model.js'
import {gfx} from './graphics.js'

const {PI,exp,sin,cos,min,max}=Math
function opening(age,period,decay){
 if(!(age>0))return 0
 return sin(age*2*PI/period)*exp(-age/decay)
}
export function returnEye(camera,hero,root,mount,d,s){
 const r=d.returnFlight
 const k=d.id==='rocket'?.565:d.id==='capsule'?.82:.72
 const contact=r.contactAge>=0
 const t=r.elapsed??d.t
 const jolt=opening(r.drogueAge,.74,1.45)+.76*opening(r.mainAge,1.23,2.84)
 const dock=r.moduleCut==null?0:opening(t-r.moduleCut,.51,.84)
 const landing=opening(r.contactAge,.456,.46)*clamp((r.touchSink||0)/2.6)
 const g=clamp(((r.load||1)-1)/4)
 const effort=min(1,gfx.shake??1)
 const settle=contact?1-smooth(.04,1.4,r.contactAge):1
 const idle=sin(t*1.65)*.0023
 // Frame movement belongs to the capsule. Compression and restraint motion
 // only move the eye, so hands, instruments and click targets remain aligned.
 root.position.set(-.071*k,0,.088*k).applyQuaternion(hero.quaternion).add(hero.position)
 root.quaternion.copy(hero.quaternion)
 root.rotateZ(-PI/2)
 root.rotateX(-.361)
 root.scale.setScalar(k)
 mount.scale.setScalar(1)
 mount.position.set(0,0,0)
 camera.position.copy(root.position)
 camera.quaternion.copy(root.quaternion)
 camera.fov=72+min(21,max(0,1.28-camera.aspect)*32)
 camera.near=.019*k
 camera.translateY(k*(idle-.024*g-.021*jolt*effort-.035*landing*effort))
 camera.translateZ(k*(.018*g+.023*landing*effort+.017*dock*effort))
 camera.translateX(k*.0022*cos(t*1.39))
 camera.rotateY(s.pan||0)
 camera.rotateX((s.tilt||0)-.044+effort*(.014*dock+.016*jolt+.032*landing+.003*sin(t*2.1)*settle))
 camera.rotateZ(effort*(.009*jolt-.013*landing))
 camera.updateProjectionMatrix()
 camera.updateMatrixWorld(true)
}
