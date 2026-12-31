// World units are metres. Event durations and spatial scales are compressed
// for play. The player, the spray and the mesh sample the same moving front.
const {exp,min,max,sin,cos,hypot,PI}=Math
const clamp=x=>min(1,max(0,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const bell=x=>exp(-x*x)
export const seaLevel=-10
export function waveHeight(e,x,z){
 const u=x-e.x,v=z-e.z
 const f=u*e.dx+v*e.dz,side=u*e.dz-v*e.dx
 const t=e.age??e.t,level=e.level||3
 const s=f+sin(side*.017+t*.32)*2+sin(side*.071-t*.56)*.83
 const n=clamp((e.power??1))*(.28+level*.144)
 if(e.id==='surge')return n*smooth((780-Math.abs(side))/330)*smooth((625-Math.abs(f))/180)*(9.5+2.65*sin(t*.63+s*.033)+1.37*cos(s*.092+t*1.05))
 if(e.id==='rogue')return n*bell(side/139)*(16*bell(s/(s>0?9:24))-3*bell((s-20)/15)-1.4*bell((s+49)/28))
 if(e.id!=='tsunami')return 0
 const rise=p=>smooth((15-p)/24)*smooth((p+112)/98)
 return n*bell(side/840)*smooth((880-Math.abs(side))/289)*(12*rise(s)+6*bell(s/14)-3*bell((s-57)/38)+15*rise(s+176)+5*bell((s+176)/17)+10*rise(s+315))
}
const floods=new Set(['flood','flashflood'])
const waves=new Set(['tsunami','surge','rogue'])
export function hazardWater(e,x,z){
 if(waves.has(e.id))return seaLevel+waveHeight(e,x,z)
 if(floods.has(e.id)){
   const u=x-e.x,v=z-e.z
   const head=u*e.dx+v*e.dz
   const flow=e.id==='flashflood'?smooth((16-head)/34)*bell((u*e.dz-v*e.dx)/44):bell(hypot(u,v)/240)
   // Outside the wetted footprint a distant valley must not inherit
   // the elevation of the original flood plain.
   const edge=e.id==='flashflood'?smooth((184+head)/54):smooth((399-hypot(u,v))/126)
   const wet=flow*edge*e.power
   if(wet<=0)return seaLevel
   const level=(e.base??0)-.21+wet*(.4+.61*e.level)
   return seaLevel+(level-seaLevel)*smooth(wet/.055)
 }
 return seaLevel
}
export function waterMotion(e,x,z,heading){
 const a=cos(heading),b=sin(heading),y=hazardWater(e,x,z)
 return {y,pitch:Math.atan((hazardWater(e,x+a,z+b)-hazardWater(e,x-a,z-b))*.5),
   roll:Math.atan((hazardWater(e,x-b,z+a)-hazardWater(e,x+b,z-a))*.5)}
}
export const profiles={
 // forward distance at spawn, drift speed, effective width, lifetime in game seconds, gust
 typhoon:[144,5,510,80,48],hurricane:[144,5,510,80,48],cyclone:[144,5,510,80,48],
 tornado:[124,8.5,73,49,79],waterspout:[114,5.6,46,48,62],dustdevil:[34,2.2,19,30,21],
 tsunami:[99,8,560,66,8],surge:[38,1.5,640,62,38],rogue:[94,9,136,27,16],
 blizzard:[92,5,640,64,29],sandstorm:[103,6.2,600,71,32],hail:[7,0,460,40,14],
 flood:[26,.44,230,72,7],flashflood:[59,4,78,39,12],cloudburst:[23,.84,760,60,9],
 lightning:[55,1,390,47,20],fog:[8,.63,860,67,3],squall:[92,5.2,630,45,42],icestorm:[26,1,490,59,12],
 fire:[12,.35,8,53,4],wildfire:[26,.86,29,65,9],industrial:[22,0,15,49,2.3],
 earthquake:[8,0,580,33,0],sinkhole:[12,0,8,51,0],meteor:[36,0,28,35,1.7],
 avalanche:[93,10,36,30,12],landslide:[59,6,20,31,3.6],rockfall:[49,5,14,26,3.8],mudslide:[56,5.3,21,30,3.1],
 volcano:[0,0,206,80,9],ashfall:[24,.69,330,65,6]
}
export const stormIds=new Set(Object.keys(profiles).slice(0,Object.keys(profiles).indexOf('fire')))
export const groundIds=new Set(Object.keys(profiles).filter(id=>!stormIds.has(id)))
const winds=new Set(['tornado','typhoon','hurricane','cyclone','waterspout','dustdevil'])
import {vent,lavaRisk} from './caldera.js'
export function locate(e,w,facing,ground){
 const [distance,speed,radius,duration,gust]=e.template||profiles[e.id]||[23,.19,110,56,0]
 if(e.id==='tornado'||e.id==='waterspout')facing+=.118
 let facingX=cos(facing),facingZ=sin(facing)
 const h=ground(w.x,w.z),base=max(seaLevel,Number.isFinite(h)?h:0)
 // Offshore scenarios start on the water side of the coastline.
 if(waves.has(e.id)||e.id==='waterspout'){
   let score=-Infinity
   for(let i=0;i<24;i++){
     const a=facing+i*PI/12,x=cos(a),z=sin(a)
     const y=ground(w.x+x*distance,w.z+z*distance)
     const rating=(y<seaLevel?6:0)+cos(a-facing)-max(0,y-seaLevel)*.028
     if(rating>score){score=rating;facingX=x;facingZ=z}
   }
 }else if(['avalanche','landslide','rockfall','mudslide','flashflood'].includes(e.id)){
   let score=-Infinity
   for(let i=-4;i<=4;i++){
     const a=facing+i*.35,x=cos(a),z=sin(a)
     const elevation=ground(w.x+x*distance,w.z+z*distance)
     const rating=elevation-base+cos(a-facing)*4
     if(rating>score){score=rating;facingX=x;facingZ=z}
   }
 }
 Object.assign(e,{ground,base,radius,speed,gust,duration,dx:-facingX,dz:-facingZ,
    startX:w.x+facingX*distance,startZ:w.z+facingZ*distance,originX:w.x,originZ:w.z})
 if(e.id==='volcano'){
   const {x,z}=vent
   Object.assign(e,{startX:x,startZ:z,originX:x,originZ:z,dx:0,dz:1,speed:0,base:ground(x,z)})
 }
 return e
}
export function evolve(e,w,elapsed){
 const dt=elapsed-(e.t||0)
 const t=e.age=e.t=elapsed
 const p=e.phase=clamp(t/e.duration),n=.32+.136*e.level
 // Moving mass coasts more slowly on the runout than on the descent.
 const travel=slopes.has(e.id)&&t>11?11+8*(1-exp(-(t-11)/8)):t
 const x=e.x=e.startX+e.dx*e.speed*travel,z=e.z=e.startZ+e.dz*e.speed*travel
 e.px=w.x;e.pz=w.z;e.py=w.y
 e.y=max(seaLevel,e.ground(x,z))
 const u=w.x-x,v=w.z-z,r=e.distance=hypot(u,v),a=r/max(.1,e.radius)
 let weight=e.power=smooth(p/.107)*smooth((1-p)/.245)
 if(e.id==='earthquake')weight=e.power=smooth(t/1.65)*(.93*bell((p-.204)/.171)+.49*bell((p-.663)/.061)+.19*bell((p-.825)/.049))
 if(e.id==='meteor')weight*=smooth((p-.18)/.018)
 const broad=a<.68?1:smooth((1.33-a)/.65)
 const alt=max(0,w.y-max(seaLevel,w.floor||0))
 e.aloft=1-smooth((alt-(stormIds.has(e.id)?1100:10))/(stormIds.has(e.id)?9200:140))
 e.exposure=weight*n*broad*e.aloft
 const gust=1+.089*sin(2.74*t)+.063*sin(5.41*t-.16*(u+v))
 let speed=e.gust*weight*n*gust*broad*e.aloft,wx=e.dx,wz=e.dz
 if(winds.has(e.id)){
   const cyclone=['typhoon','hurricane','cyclone'].includes(e.id)
   const eye=cyclone?(e.eyeRadius||52):e.radius*.166
   const f=r/eye,edge=min(1,f)*(f<=1?1:1/Math.pow(f,.68))
   const swirl=e.southern?-1:1
   speed*=edge
   if(!cyclone)speed+=weight*n*e.aloft*min(9,e.gust*.14)*(1-broad)*smooth((4-a)/2)
   wx=(-.244*u+swirl*v)/max(r,1);wz=(-.244*v-swirl*u)/max(r,1)
   if(cyclone)e.exposure*=.19+.81*smooth((r-15)/34)
 }
 if(e.effect==='downburst'){
   wx=u/max(1,r);wz=v/max(1,r)
   speed*=min(1,r/36)*bell((r-60)/112)
 }
 // Integrate the gust. Multiplying a changing velocity by total age causes
 // impossible reversals and kilometre-long jumps as the eyewall passes.
 if(dt<=0||dt>.6){e.driftX=wx*speed*t;e.driftZ=wz*speed*t}
 else{
   e.driftX=(e.driftX||0)+((e.windX||0)+wx*speed)*.5*dt
   e.driftZ=(e.driftZ||0)+((e.windZ||0)+wz*speed)*.5*dt
 }
 e.windX=wx*speed;e.windZ=wz*speed
 e.waterLevel=hazardWater(e,w.x,w.z)
 e.wash=floods.has(e.id)||waves.has(e.id)
 strike(e)
 e.contact=localRisk(e,w.x,w.z)*e.aloft
 return e
}

// Point samples share the moving front used for visuals. An effect's ambient
// reach (weather) can be far greater than the strip of direct contact.
// Callers can do broad-phase rejection without evaluating expensive terrain.
const slopes=new Set(['avalanche','mudslide','landslide','rockfall'])
const cells=new Set(['fire','wildfire','industrial'])
const cyclones=new Set(['typhoon','hurricane','cyclone'])
const bolts=new Set(['lightning','cloudburst','squall','typhoon','hurricane','cyclone','tornado'])
export function fireWidth(e){
 const span=e.id==='wildfire'?25:e.id==='industrial'?11:4.15
 return span*(.54+.092*e.level)*(.28+.72*smooth(e.phase/.14))
}
export function fireFront(z,t){
 return .79*sin(1.1*z+.6)+1.12*cos(.58*z+.41*t)
}
export function localRisk(e,x,z){
 if(!e||e.power<=0)return 0
 const u=x-e.x,v=z-e.z,r=hypot(u,v),a=r/e.radius
 const along=u*e.dx+v*e.dz,side=v*e.dx-u*e.dz
 const {id,effect,age:t}=e
 const n=e.power*(.32+.136*e.level)
 let f=smooth((1.33-a)/.65)
 if(e.wash){
   if(a>2.68)return 0
   const water=hazardWater(e,x,z),g=max(seaLevel,e.ground(x,z)),depth=max(0,water-g)
   // Water already carries the ramp and the selected intensity.
   return clamp(depth/(g>seaLevel?.98:6))
 }
 if(slopes.has(id)){
   const width=e.radius*(.69+.062*e.level)
   const tail=min(62,t*e.speed+3)
   const head=.971*sin(side*.64+t*.831)+.641*cos(side*1.17-t*.694)-5.23*(side/width)**2
   f=smooth((width+3-Math.abs(side))/7)*smooth((head+5-along)/6)*smooth((along+tail+3)/9)
 }else if(cells.has(id)){
   const edge=fireWidth(e),width=id==='industrial'?10:id==='fire'?5:8
   const distance=along-fireFront(side,t)
   // Thermal core, leeward smoke and a narrow strip of burning residue.
   const core=bell(distance/width)*smooth((edge+3-Math.abs(side))/5)
   const wake=distance<0?.46*smooth((along+t*e.speed+2)/4)*bell(side/max(2,edge)):0
   const smoke=distance>0?.34*bell(distance/(width*3))*bell(side/(edge+3)):0
   f=max(core,wake,smoke)
 }else if(cyclones.has(id)){
   const eye=e.eyeRadius||52
   f*=.09+.91*smooth((r-.29*eye)/(.65*eye))
 }else if(winds.has(id)){
   f*=.25+.75*bell((a-.156)/.327)
 }else if(id==='earthquake'){
   f*=smooth((t-r/108)/.61)
   if(effect==='liquefaction'||effect==='rupture')f*=.28+.72*bell((side-along*.17)/10)
 }else if(id==='meteor'){
   const elapsed=t-e.duration*.18
   if(elapsed<0)return 0
   f=max(effect==='airburst'?0:f*.52, smooth((elapsed+.19)/.38)*bell((r-elapsed*17)/11)*bell(elapsed/5))
 }else if(id==='volcano'){
   f=lavaRisk(e,along,side)
 }else if(id==='sinkhole'){
   f=smooth((e.radius*smooth(t/8)+3-r)/4)
 }else if(id==='plume'||effect==='pyroclastic'){
   f*=bell(side/(e.radius*.58))*(.22+.78*smooth((along+e.radius*.41)/(e.radius*.68)))
 }else if(effect==='downburst')f*=bell(a*2)
 else if(id==='squall'||id==='sandstorm')f*=.23+.77*bell(along/72)
 else if(id==='lightning')f*=.38
 else if(id==='rubble'||id==='rescue'||id==='closure')f*=bell(r/(.63*e.radius))
 const flash=e.flash?e.flash*bell(hypot(x-e.boltX,z-e.boltZ)/9):0
 return clamp(max(n*f,flash))
}

// Strike coordinates and intensity drive the bolt, point illumination,
// audible arrival and local impulse. Do not reseed from the render clock.
function strike(e){
 e.flash=0
 if(!bolts.has(e.id))return
 const interval=e.id==='lightning'?1.92:4.622,step=Math.floor(e.age/interval),s=e.age-step*interval
 const a=step*2.39996+1.8+(e.serial||0)*.433
 if(e.stroke!==step){
   const radius=8+54*(.5+.5*sin(step*14.71+1.46))
   // A return stroke occasionally hits the forward storm cell. Other
   // leaders sample both flanks or strike behind the observer.
   const lead=e.id==='lightning'&&step%3!==2
   const along=step%3===0?35:8,side=step%3===0?12:-10
   e.boltX=e.x-e.dx*s*e.speed+(lead?e.dx*along-e.dz*side:radius*cos(a))
   e.boltZ=e.z-e.dz*s*e.speed+(lead?e.dz*along+e.dx*side:radius*sin(a))
   e.boltY=max(seaLevel,e.ground(e.boltX,e.boltZ))
   e.stroke=step
 }
 e.flash=e.power*(exp(-s*9)+.656*exp(-Math.abs(s-.17)*26)+.43*exp(-Math.abs(s-.342)*34))
}
