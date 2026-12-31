// The canyon meshes and survey camera share one catalogue of world coordinates.
export const span=160,loop=1280
export const sites=[
  [[19,-145,'wreck'],[79,-214,'temple'],[71,-60,'arch']],
  [[105,-123,'arch'],[65,-222,'arch'],[32,-82,'temple']],
  [[49,-91,'wreck'],[83,-188,'arch']],
  [[111,-169,'temple'],[41,-83,'arch']],
  [[114,-115,'arch'],[49,-223,'temple']],
  [[49,-147,'wreck'],[113,-69,'arch']],
  [[53,-61,'arch'],[86,-191,'temple']],
  [[77,-98,'temple'],[110,-204,'arch']]
]

export const labels={arch:'石拱',wreck:'沉船',temple:'遗迹'}
export const pointsFor=(i,s)=>sites[(i+(s<0?3:0))%8].map(([x,y,key])=>[s>0?x:span-x,y,key])
const landmarks=sites.flatMap((_,i)=>[-1,1].flatMap(s=>pointsFor(i,s).map(([x,y,key])=>({
  x:i*span+x,depth:-y-10-(key==='wreck'?16:key==='temple'?12:17),z:s*(key==='wreck'?46:key==='arch'?50:49),key
}))))
export function chooseSite(d,key){
 const x=d.start+d.travel,velocity=d.speed*(d.reverse?-1:1)
 let best,score=Infinity
 for(const p of landmarks){
   if(p.key!==key)continue
   // Allow time for the ballast tanks before the boat reaches the subject.
   const lead=velocity*(.85+Math.abs(p.depth-d.depth)/10)
   const target=p.x+loop*Math.round((x+lead-p.x)/loop)
   const diff=target-x-lead,rank=Math.abs(diff)*(diff*velocity<0?2.5:1)+Math.abs(p.depth-d.depth)*.25
   if(rank<score){best={...p,x:target};score=rank}
 }
 return best
}
export function trackSite(d){
 const p=d.site
 if(!p)return
 const dx=p.x-d.start-d.travel,dz=p.z-d.lane
 const az=Math.atan2(-dx,dz)+Math.sign(dz)*.285
 d.target[0]=az+Math.round((d.az-az)/(2*Math.PI))*2*Math.PI
 d.target[1]=Math.max(-.185,Math.min(.39,Math.atan2(p.depth-d.depth,Math.hypot(dx,dz))+.105))
 d.target[2]=1.72
}
