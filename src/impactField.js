// Impact response for open-world objects. Surface forces are sampled at
// each body, never at the camera. Lengths in m, velocities in m/s, a in m/s².
// Coefficients are game-scale approximations. Weak events don't move masonry.
import {localRisk,hazardWater,seaLevel} from './hazardMath.js'
const {abs,max,min,sin,cos,hypot,exp,sqrt,tanh}=Math
const sat=x=>max(0,min(1,x)),sq=x=>x*x
function ramp(x){const v=sat(x);return v*v*(3-2*v)}
const groups=new Map()
function register(kind,keys){
 for(const k of keys.split(' ')){
   if(groups.has(k))throw Error('Repeated impact type '+k)
   groups.set(k,kind)
 }
}
register('vortex','tornado waterspout dustdevil')
register('cyclone','typhoon cyclone hurricane')
register('wind','squall downburst wind sandstorm blizzard')
register('wave','tsunami surge rogue')
register('flood','flood flashflood thaw')
register('slide','mudslide landslide rockfall avalanche pyroclastic')
register('seismic','earthquake subsea liquefaction rupture')
register('hole','subsidence sinkhole')
register('blast','industrial airburst meteor')
register('burn','fire wildfire volcano')
register('strike','lightning')
register('chill','snow frost cold icestorm')
register('pellet','hail ashfall')
register('rain','cloudburst acid')
register('collapse','collapse bridge rubble')
register('wreck','aircrash shipwreck crash rail')
register('drift','flotsam spill seaice algae marineheat')
register('haze','fog smog smoke gas')
register('heat','heat uv drought')
register('outage','solar geomagnetic radio outage records blackout')
register('habitat','erosion ecology livestock wildlife crops pests locust')
register('track','asteroid debris')
register('cordon','closure cleanup exclusion crowd')
register('supply','medical recall drinking supply aid')
export const impactClass=key=>groups.get(key)
export function impactAt(e,x,y,z,out={}){
 const id=e.id,key=e.effect||id,kind=groups.get(key)||groups.get(id)
 const t=e.age??e.t??0,level=e.level||3,radius=e.radius||1,power=e.power||0
 const u=x-e.x,v=z-e.z,r=hypot(u,v),a=r/radius
 const nx=u/max(1,r),nz=v/max(1,r)
 const dx=e.dx||0,dz=e.dz||0,along=u*dx+v*dz,side=v*dx-u*dz
 const risk=localRisk(e,x,z),scale=power*(.32+.136*level)
 const gust=scale*(e.gust||0)*ramp((1.33-a)/.65)*(1+.089*sin(2.74*t)+.063*sin(5.41*t-.16*(u+v)))
 let wx=dx*gust,wz=dz*gust,swirl=0,lift=0,drag=0,fx=0,fz=0,water=seaLevel,depth=0
 let ax=0,az=0,shock=0,cut=0,quake=0,scour=0,heat=0,ice=0,strain=0,wear=0,systems=0,slow=0
 const bolt=e.flash?e.flash*exp(-sq(hypot(x-e.boltX,z-e.boltZ)/8)):0
 switch(kind){
 case 'vortex':
 case 'cyclone':{
   const tight=kind==='vortex',height=max(0,y-e.y)
   const eye=tight?radius*.17+min(height*.15,7):e.eyeRadius||52
   const spin=e.southern?-1:1
   const q=r/eye
   const tangential=gust*(q<1?q:Math.pow(q,-.68))
   const inlet=tight?.48:.19
   wx=(spin*nz-inlet*nx)*tangential
   wz=(-spin*nx-inlet*nz)*tangential
   if(tight){
     // Rotational drag and pressure falloff are independent. A parcel in
     // the centre of a funnel has almost no tangent speed but high lift.
     swirl=sat(scale*min(1,e.gust/68)*exp(-sq(q*.52))*(1-ramp((height-20)/43)))
     lift=swirl*swirl*47+swirl*5
     ax=-nx*34*swirl;az=-nz*34*swirl
   }else lift=sq(tangential)*.0028
   strain=max(swirl*1.15,ramp((abs(tangential)-26)/49))
   break
 }
 case 'wind':
   if(key==='downburst'){
     const v=gust*min(1,r/36)*exp(-sq((r-60)/112))
     wx=nx*v;wz=nz*v;lift=-21*risk
   }
   strain=ramp((abs(gust)-20)/42)
   ice=key==='blizzard'?risk*.92:0
   wear=key==='sandstorm'?risk*.14:0
   break
 case 'wave':
 case 'flood':{
   water=hazardWater(e,x,z)
   const bed=max(seaLevel,e.ground(x,z))
   depth=max(0,water-y)
   // Dry land outside the run-up, and a quiet sea outside a bore, have
   // no transport even if their absolute elevations happen to overlap.
   const head=max(0,water-bed),rise=kind==='wave'?water-seaLevel:head
   const tide=key==='tsunami'?tanh(((along+116+17600)%176-90)/10):1
   const front=key==='flashflood'?1.48:key==='flood'||key==='thaw'?.57:key==='surge'?.79:1.15
   const speed=front*tide*min(16,sqrt(9.81*abs(rise)))*ramp(head/.32)*ramp(scale/.29)
   const cross=sin(side*.21+t*.83)*.12*speed
   fx=dx*speed-dz*cross;fz=dz*speed+dx*cross
   drag=min(5.8,depth*3.8)*ramp(scale/.29)
   scour=sat(head*(.022+.0035*speed*speed))
   strain=scour*(kind==='wave'?1:.72)
   break
 }
 case 'slide':{
   const speed=risk*(key==='rockfall'?16:key==='pyroclastic'?24:key==='avalanche'?19:12)
   fx=dx*speed;fz=dz*speed;drag=risk*4.7
   ax=fx*1.45;az=fz*1.45
   shock=risk*(.57+.43*sin(t*7+side*1.74))
   lift=key==='rockfall'?shock*17:shock*8
   heat=key==='pyroclastic'?risk:0;strain=risk;break
 }
 case 'seismic':{
   const phase=17.81*(t-r/108)
   quake=risk
   cut=key==='earthquake'?0:risk*(key==='liquefaction'?.88:1)
   ax=(11*sin(phase)+4*sin(phase*2.19))*risk
   az=(9*cos(phase*1.17)+6*sin(phase*.56))*risk
   lift=15.1*risk*sin(phase*1.91);strain=max(risk,cut);break
 }
 case 'hole':
   cut=risk;ax=-nx*16*cut;az=-nz*16*cut;strain=cut;break
 case 'blast':{
   const age=key==='industrial'?(t%5.49)-r/68:t-e.duration*.18-r/17
   shock=risk*exp(-sq(age/(key==='industrial'?.23:.36)))
   ax=nx*shock*69;az=nz*shock*69;lift=shock*38
   heat=risk*(key==='industrial'?.88:.49)
   strain=max(risk*.57,shock);break
 }
 case 'burn':heat=risk;strain=sq(heat)*.86;break
 case 'strike':systems=bolt;heat=bolt;break
 case 'chill':ice=risk;strain=key==='icestorm'?.29*risk:0;break
 case 'pellet':wear=risk*(key==='hail'?.76:.16);ice=key==='hail'?risk*.39:0;break
 case 'rain':wear=key==='acid'?risk*.46:0;slow=risk*.21;break
 case 'collapse':
   cut=key==='rubble'?0:risk;strain=risk;slow=risk*.87;break
 case 'wreck':shock=risk*ramp((.22-e.phase)/.06);strain=shock*.67;slow=risk*.91;break
 case 'drift':slow=risk*(key==='seaice'?.93:key==='flotsam'?.62:.32);wear=key==='seaice'?risk*.27:0;break
 case 'haze':slow=risk*.54;break
 case 'heat':heat=key==='heat'?risk*.13:risk*.07;break
 case 'outage':systems=risk;break
 case 'habitat':wear=(key==='erosion'?.42:key==='locust'||key==='pests'?.17:.03)*risk;break
 case 'track':break // a tracked fly-by has no ground impulse
 case 'cordon':slow=risk*.88;break
 case 'supply':slow=risk*.19;break
 }
 if(bolt>.001){
   const bx=x-e.boltX,bz=z-e.boltZ,b=max(1,hypot(bx,bz))
   ax+=bx/b*bolt*41;az+=bz/b*bolt*41
   lift+=bolt*23;shock=max(shock,bolt);heat=max(heat,bolt)
   systems=max(systems,bolt);strain=max(strain,bolt*.67)
 }
 const wind=hypot(wx,wz)
 ax+=wx*wind*.0066;az+=wz*wind*.0066
 out.wx=wx;out.wz=wz;out.ax=ax;out.az=az;out.lift=lift;out.fx=fx;out.fz=fz;out.drag=drag
 out.wash=!!e.wash;out.depth=depth;out.water=water;out.risk=risk
 out.swirl=swirl;out.shock=shock;out.quake=quake;out.heat=heat;out.scour=scour;out.ice=ice;out.cut=cut
 out.structural=sat(strain);out.wear=wear;out.systems=systems;out.slow=slow;out.kind=kind
 out.force=sat(max(hypot(ax,az)/31,abs(lift)/25,scour,shock,quake,cut,drag*.17))
 return out
}
// Effective area/mass ratio is deliberately bounded. Light pieces entrain
// sooner than a steel body. Gravity is included once; Rapier callers add
// back g when applying the external impulse to a gravity-enabled body.
export function bodyForce(f,vx,vy,vz,mass,height,out={}){
 const ratio=max(.19,min(2.54,Math.pow(1320/max(1,mass),.246)))
 const drag=f.drag*min(1.54,ratio),wind=hypot(f.wx,f.wz)
 const damping=wind*.0066+.75*f.swirl
 const wet=f.wash&&f.depth>0
 const fraction=wet?sat(f.depth/max(.13,height)):0
 const buoyancy=wet?min(2.76,1.94*ratio)*fraction:0
 const k=ratio*(1-.32*f.quake)
 out.x=(f.ax-vx*damping)*k+(f.fx-vx)*drag
 out.z=(f.az-vz*damping)*k+(f.fz-vz)*drag
 out.y=-9.81+f.lift*k+buoyancy*9.81-vy*(min(4,drag*.83)+f.swirl*1.71+.032*abs(vy))
 return out
}
