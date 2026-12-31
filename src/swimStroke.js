// One stroke clock feeds propulsion, both cameras, the rig and water contacts.
// Frog model coordinates: +X forward, +Z right, 1 unit = .855 m. The neutral
// waterline is 1.605 in this space. Depth is handled by the physics controller.
const {sin,cos,PI,min,max,hypot,abs,floor}=Math
const cycle=x=>x-floor(x),tau=2*PI
const mix=(a,b,k)=>a+(b-a)*k
const unit=x=>max(0,min(1,x))
function ramp(a,b,x){const t=unit((x-a)/(b-a));return t*t*(3-2*t)}
const peak=(p,a,b,c,d)=>ramp(a,b,p)*ramp(d,c,p)

// Periodic Hermite interpolation through timed contact poses. Tangents are
// shared on both sides of a knot, including across the glide / catch seam.
function channel(keys,i,u){
 const n=keys.length
 let j=0
 while(j+1<n&&keys[j+1][0]<=u)j++
 const a=keys[(j+n-1)%n],b=keys[j],c=keys[(j+1)%n],d=keys[(j+2)%n]
 const left=cycle(b[0]-a[0]),span=cycle(c[0]-b[0]),right=cycle(d[0]-c[0])
 const t=(u-b[0])/span
 const m=(c[i]-a[i])*span/(span+left),k=(d[i]-b[i])*span/(span+right)
 return mix(b[i],c[i],t*t*(3-2*t))+t*(1-t)*((1-t)*m-t*k)
}

// X reach, height and lateral extension of the wrist relative to the pelvis.
// Hands stay on their own side during the insweep and glide.
const breast=[
 [0,1.306,.206,.202],[.116,1.295,.167,.246],[.226,1.077,.076,.625],
 [.325,.778,-.012,.927],[.409,.648,-.103,.744],[.493,.705,-.063,.403],
 [.562,.817,.011,.229],[.681,1.162,.156,.196],[.806,1.301,.211,.202]
]
const crawl=[
 [0,1.319,.168,.293],[.128,1.259,-.041,.356],[.252,.99,-.368,.422],
 [.355,.651,-.527,.464],[.455,.309,-.427,.526],[.553,.014,-.103,.547],
 [.617,.023,.185,.61],[.713,.342,.46,.698],[.785,.738,.606,.679],
 [.875,1.142,.47,.475],[.953,1.296,.233,.332]
]
// Heel recovery, outward rotation, whip, then a long neutral ankle line.
const breastFoot=[
 [0,-.776,-.112,.17,-2.88,-.079],[.304,-.746,-.167,.184,-2.72,-.117],
 [.438,-.594,-.135,.288,-2.31,-.244],[.557,-.338,.039,.489,-1.787,-.629],
 [.638,-.39,.071,.645,-1.93,-.766],[.723,-.655,-.087,.614,-2.44,-.518],
 [.834,-.773,-.161,.255,-2.811,-.132],[.922,-.784,-.108,.158,-2.885,-.075]
]

export function sampleSwim(w,a={}){
 const phi=a.phi=w.swimPhase??(w.time||0)*4.05,u=a.u=cycle(phi/tau)
 const dip=a.dive=unit(w.aqua?.dip||0)
 const up=a.climb=max(-1,min(1,w.swimVertical??w.aqua?.effort??0))
 const effort=a.effort=unit(w.swimEffort??hypot(w.vx??0,w.vz??0)/1.36)
 const submerged=dip*(1-ramp(.07,.91,abs(up)))
 const drive=a.drive=1-(1-ramp(.015,.944,effort))*(1-.84*submerged)*(1-ramp(.035,.68,abs(up)))
 const fast=a.crawl=drive*unit(w.swimFast??w.sprint??0)
 a.tread=sin(phi*2)
 a.out=peak(u,.078,.322,.328,.556)
 const pull=a.pull=peak(u,.16,.454,.51,.725)
 a.kick=peak(u,.507,.642,.679,.849)
 const side=peak(u,.475,.652,.756,.946)
 const breath=a.breath=drive*(1-dip)*mix(pull,side,fast)
 const angle=a.pitch=w.swimPitch??up*1.07
 a.cos=cos(angle);a.sin=sin(angle)
 const roll=sin(phi-.107)
 a.bank=drive*(.037*sin(2*phi)+.468*fast*roll)-.16*(w.swimTurn||0)
 a.hipRoll=.56*a.bank+(1-drive)*.067*cos(phi)
 a.hipYaw=.061*sin(phi+.69)*(1-.67*drive)-.09*(w.swimTurn||0)
 const streamline=drive*(1-.121*pull*(1-fast))
 a.tilt=mix(-.182,-1.332-.174*dip-.039*fast+.129*breath*fast,streamline)
 a.arch=drive*(.103+.198*pull*(1-fast)+.056*breath)*(1-.636*dip)
 a.nod=mix(.116,.773-.464*dip+.159*breath-.119*fast,drive)
 a.look=-.791*side*fast*(1-dip)
 a.x=-.076-.27*drive*cos(angle)+.028*pull*(1-fast)
 a.y=mix(1.028+.022*sin(2*phi-.63),1.31+.026*sin(2*phi-.33)-.098*pull*(1-fast)+.037*breath-.091*dip+.099*fast*(1-dip),drive)
 a.z=(1-drive)*.023*sin(phi)+fast*.031*cos(phi)
 return a
}

// Rotate the entire swimming frame into the direction of vertical travel,
// rather than applying a height offset to the hands and feet separately.
function place(a,o,x,y,z){
 o.x=a.x+x*a.cos-y*a.sin
 o.y=a.y+y*a.cos+x*a.sin
 o.z=a.z+z
 return o
}
export function swimHand(a,s,o={}){
 const {phi,u,drive,bank}=a
 const v=o.phase=cycle(u+(s<0?.5:0)),fast=a.crawl
 const up=o.recovery=peak(v,.52,.719,.808,.998)
 const beat=sin(phi*2+s*.372),scull=cos(phi*2+s*.372)
 const x=mix(.316+.139*scull,channel(breast,1,u),drive)
 const y=mix(.388+.067*beat,channel(breast,2,u),drive)
 const z=mix(.722+.157*beat,channel(breast,3,u),drive)
 const reach=mix(x,channel(crawl,1,v),fast)
 const height=mix(y,channel(crawl,2,v),fast)-s*bank*.175
 // Cross-fade on a curved path. The recovering arm and forward glide
 // can lie on opposite sides of the shoulder. A straight interpolation
 // passes through the armpit and flips the two-link elbow solution.
 const detour=4*fast*(1-fast)*peak(v,.262,.501,.677,.902)
 const spread=mix(z,channel(crawl,3,v),fast)+detour*(.23+.173*ramp(.65,.16,z))
 o.sweep=mix(a.pull,peak(v,.053,.325,.503,.676),fast)*drive
 o.cup=.08+.36*o.sweep+.14*(1-drive)
 // The sculpted fingers extend medially (-sZ) in bind pose.
 o.yaw=-s*mix(.82+.55*scull,1.571+.891*a.out*(1-fast)-.4*o.sweep,drive)
 o.roll=s*(-.21-.673*o.sweep-.21*fast*up-.089*beat*(1-drive))
 o.tilt=-1.434+.74*o.sweep+.21*up*fast
 return place(a,o,reach,height,s*spread)
}
export function swimFoot(a,s,o={}){
 const {phi,u,drive,crawl:fast}=a
 const beat=phi*2+(s<0?PI:0),flutter=phi*3+(s<0?PI:0)
 const egg=sin(beat),lift=cos(beat)
 const x=mix(-.105+.172*egg,channel(breastFoot,1,u),drive)
 const y=mix(-.578+.137*lift,channel(breastFoot,2,u),drive)
 const z=mix(.376+.092*egg,channel(breastFoot,3,u),drive)
 o.pitch=a.pitch+mix(mix(-.843+.32*egg,channel(breastFoot,4,u),drive),-2.789+.218*sin(flutter-.94),fast)
 o.yaw=s*mix(mix(-.409-.34*lift,channel(breastFoot,5,u),drive),-.124,fast)
 o.roll=s*(.181*lift*(1-drive)+.145*a.kick*drive*(1-fast))
 return place(a,o,mix(x,-.772+.045*cos(flutter),fast),
   mix(y,-.125+.212*sin(flutter-.416),fast)-s*.213*a.hipRoll,
   s*mix(z,.19+.019*cos(flutter),fast))
}

// Bend in a frame transported from the swimmer's outward side to the
// current reach direction. A constant world pole can cross that direction
// in the middle of a stroke transfer and flip the elbow by half a turn.
export function elbowPlane(a,h,s,dir){
 const x=dir.x*a.cos+dir.y*a.sin,y=dir.y*a.cos-dir.x*a.sin,z=dir.z*s
 const theta=mix(3.69,2.98-.98*a.pull,a.drive)
 const catchAngle=peak(h.phase,.084,.426,.604,.84)
 const angle=mix(theta,3.06-2.16*catchAngle+.41*h.recovery,a.crawl)
 const i=cos(angle),j=sin(angle),dot=x*i+y*j,w=dot/max(.001,1+z)
 const u=i-w*x,v=j-w*y
 return dir.set(u*a.cos-v*a.sin,v*a.cos+u*a.sin,-s*dot)
}
