// Return choreography. Geometry, wake and the director share the same aircraft
// profile. Distances in metres, durations in sim seconds. These are gameplay
// tunings, not operating limits. A military airframe's code overrides its base.
const shots={
 // signature, support vehicle, flare length or hover dwell, approach pitch
 // or sink speed, camera cuts (first-contact, detail, wide), service side.
 plane:     ['prop','tug',35,.126,'nose tyre orbit',-1],
 biplane:   ['smoke','guide',29,.151,'tail prop climb',1],
 floatplane:['floats','rescue',48,.096,'skid tail port',-1],
 glider:    ['sail','tug',67,.083,'wing nose soar',1],
 solar:     ['array','power',59,.064,'aft wing crane',-1],
 autogyro:  ['gyro','power',21,.113,'skid rotor orbit',1],
 jet:       ['sweep','guide',56,.162,'tyre aft pass',-1],
 canard:    ['canard','power',46,.149,'port nose climb',1],
 flyingwing:['split','tug',65,.114,'nose flap soar',-1],
 j35:       ['fold','tug',59,.155,'aft wing pass',1],
 f35:       ['fan','power',1.45,2.15,'skid fan crane',-1],
 cargojet:  ['ramp','freight',63,.107,'port ramp pull',1],
 airliner:  ['reverse','shuttle',70,.118,'tyre prop crane',-1],
 heli:      ['search','rescue',1.19,1.78,'rotor nose orbit',1],
 tiltrotor: ['tilt','tug',1.83,1.45,'nose rotor pass',-1],
 rescue:    ['hoist','rescue',1.64,1.54,'aft hoist climb',-1],
 balloon:   ['burner','guide',.57,.87,'basket burner soar',1],
 blimp:     ['moor','tug',2.23,.92,'nose tail port',-1],
 // The deck's approach and cable forces are integrated by deckOps.
 j35deck:   ['wire','tug',0,0,'hook wing climb',-1],
 f35deck:   ['deckfan','power',0,0,'fan skid pull',-1],
 j35patrol: ['fold','guide',58,.153,'nose wing crane',-1],
 f35patrol: ['fan','tug',1.71,2.05,'tail fan orbit',1],
 j20:       ['chute','power',66,.16,'tail nose crane',1],
 j10:       ['chute','tug',51,.152,'port aft pass',-1],
 z10:       ['turbine','power',1.56,1.88,'nose rotor climb',1],
 f22:       ['vector','guide',57,.165,'aft tail orbit',-1],
 f16:       ['brake','power',54,.171,'tyre tail soar',1],
 b2:        ['split','power',82,.117,'wing flap pull',1],
 apache:    ['longbow','rescue',1.91,1.66,'rotor tail pass',-1],
 v22:       ['tilt','freight',2.04,1.42,'port rotor soar',1],
 su57:      ['chute','guide',68,.144,'tail wing pull',1],
 su35:      ['chute','tug',61,.174,'tyre aft crane',1],
 ka52:      ['coax','guide',1.39,1.93,'skid rotor port',-1],
 typhoon:   ['delta','guide',49,.154,'nose aft orbit',1],
 rafale:    ['delta','tug',47,.159,'wing nose climb',-1],
 f2:        ['chute','power',58,.167,'aft tyre pull',1],
 gripen:    ['delta','power',37,.136,'skid nose pass',-1],
 tejas:     ['chute','guide',44,.142,'port tail crane',1],
 tucano:    ['prop','guide',38,.107,'tyre prop orbit',1],
 eagle:     ['brake','tug',60,.177,'nose flap pull',-1],
 hornet:    ['vector','power',39,.122,'tail tyre pass',-1],
 mirage:    ['chute','tug',52,.161,'aft nose climb',1],
 mig29:     ['chute','guide',46,.155,'tyre tail port',-1],
 p51:       ['prop','power',42,.135,'prop wing orbit',-1],
 spit9:     ['prop','tug',33,.143,'tail prop pass',1],
 corsair:   ['prop','guide',32,.157,'wing skid pull',-1],
}
const {sin,cos,min,max,hypot}=Math
const ease=(a,b,x)=>{const u=min(1,max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
const profiles=new Map()
for(const [key,[action,truck,flare,angle,script,side]] of Object.entries(shots)){
 profiles.set(key,{key,action,truck,flare,angle,beats:script.split(' '),side})
}

// Per-model boarding and runway shots. Each row gives the approach, detail
// and crane shots, the equipment dispatched, gate action, side and timing.
const sheets=`BCS1 wing prop crane power stairs -1 0
BCS3 prop wing crane shuttle bags 1 1
A306 aft tyre climb freight stairs -1 0
A310 tyre aft climb power bags 1 1
A318 nose prop pass guide stairs -1 0
A319 prop nose pass shuttle bags 1 1
A19N skid prop pass power crew -1 2
A320 aft prop pass freight arrival 1 3
A20N nose flap pass tug bus -1 4
A321 nose wing pass shuttle escort 1 5
A21N nose nose pass power ramp -1 6
A332 port wing orbit shuttle stairs -1 0
A333 wing port orbit freight bags 1 1
A338 skid wing orbit tug crew -1 2
A339 aft wing orbit power arrival 1 3
A342 tyre wing pull guide stairs -1 0
A343 wing tyre pull freight bags 1 1
A345 skid wing pull power crew -1 2
A346 aft wing pull shuttle arrival 1 3
A359 aft prop soar tug stairs -1 0
A35K prop aft soar power bags 1 1
A388 nose wing crane shuttle stairs -1 0
B712 aft tail port tug stairs -1 0
B732 tyre nose port guide stairs -1 0
B733 nose tyre port power bags 1 1
B734 skid nose port tug crew -1 2
B735 aft nose port shuttle arrival 1 3
B736 port tyre climb power stairs -1 0
B737 tyre port climb guide bags 1 1
B738 skid tyre climb shuttle crew -1 2
B739 port aft climb freight arrival 1 3
B38M wing tyre climb tug bus -1 4
B39M port wing climb guide escort 1 5
B744 wing tail soar freight stairs -1 0
B748 tail wing soar shuttle bags 1 1
B752 aft nose pass power stairs -1 0
B753 nose aft pass freight bags 1 1
B762 wing prop pull guide stairs -1 0
B763 prop wing pull freight bags 1 1
B764 skid prop pull tug crew -1 2
B772 nose tyre orbit power stairs -1 0
B77L tyre nose orbit tug bags 1 1
B773 skid tyre orbit shuttle crew -1 2
B77W aft tyre orbit freight arrival 1 3
B788 tyre prop crane shuttle stairs -1 0
B789 prop tyre crane power bags 1 1
B78X skid prop crane freight crew -1 2
E110 prop nose orbit tug stairs -1 0
E120 nose prop orbit guide bags 1 1
E135 tail aft pass power stairs -1 0
E145 aft tail pass shuttle bags 1 1
E170 nose wing climb guide stairs -1 0
E75L wing nose climb tug bags 1 1
E190 skid wing climb power crew -1 2
E195 aft wing climb shuttle arrival 1 3
E290 flap nose climb freight bus -1 4
E295 nose flap climb power escort 1 5
CRJ1 tyre tail pass tug stairs -1 0
CRJ2 tail tyre pass guide bags 1 1
CRJ7 skid tail pass power crew -1 2
CRJ9 tyre aft pass shuttle arrival 1 3
DH8A port prop soar guide stairs -1 0
DH8B prop port soar power bags 1 1
DH8C skid prop soar shuttle crew -1 2
DHC6 nose prop pull tug stairs -1 0
DHC7 prop nose pull freight bags 1 1
AT43 prop tyre climb power stairs -1 0
AT45 tyre prop climb guide bags 1 1
AT46 prop skid climb shuttle crew -1 2
AT72 port prop climb freight arrival 1 3
AT75 nose prop climb tug bus -1 4
AT76 prop wing climb power escort 1 5
B190 wing tyre orbit guide stairs -1 0
C208 aft prop orbit tug bags 1 1
PC12 skid prop orbit power crew -1 2
SF34 tail prop pass guide stairs -1 0
SB20 prop tail pass shuttle bags 1 1
SU95 tyre wing orbit tug stairs -1 0
RJ85 wing prop pass shuttle stairs -1 0
RJ1H prop wing pass freight bags 1 1
B462 flap wing pass power crew -1 2
D328 port tail climb guide stairs -1 0
J328 tail port climb power bags 1 1
JS31 aft prop crane guide stairs -1 0
JS41 nose tail crane tug bags 1 1
MD82 tail aft port guide bags 1 1
MD83 skid tail port freight crew -1 2
MD88 tyre flap port power arrival 1 3
C919 nose prop soar guide stairs -1 0
AJ27 aft tail crane shuttle stairs -1 0
DH8D prop skid soar freight arrival 1 3
CRJX nose tyre pass freight bus -1 4
F70 tail nose pull guide stairs -1 0
F100 nose tail pull freight bags 1 1
MA60 tyre prop pass power stairs -1 0
L410 wing prop orbit tug stairs -1 0`
const civil=new Map()
for(const row of sheets.split('\n')){
 const [key,first,detail,out,truck,stand,s,i]=row.split(' ')
 civil.set(key,{key,action:'civil',truck,beats:[first,detail,out],side:+s,
   stand,stagger:i*.145,flare:45+i*2,angle:.13})
}
export function airProfile(d){
 if(d.aircraft)return civil.get(d.aircraft.code)||profiles.get('airliner')
 const key=d.unit?.code||d.id
 if(d.deck)return profiles.get(key+'deck')||profiles.get(key)
 if(d.unit&&(key==='j35'||key==='f35'))return profiles.get(key+'patrol')
 return profiles.get(key)||profiles.get(d.id)
}
export function contact(d,offstrip=false){
 d.touchdown={at:d.t,speed:d.speed,offstrip,park:null}
}
export function parked(d){
 if(d.touchdown&&d.touchdown.park==null)d.touchdown={...d.touchdown,park:d.t}
}
export function skipAirFilm(d){
 if(d?.touchdown)d.touchdown={...d.touchdown,skip:true}
}

// Body-relative camera tracks: +X nose and +Z starboard. All aims are
// material points on the live aircraft, not an offline model on a fake pad.
export function airShot(tag,k,[L,H,B],ground,side=1){
 const D=max(L,B,H,4),h=max(.5,-ground),y=ground+.56*h
 const lift=D*.31,low=ground+max(.54,D*.064),s=side
 switch(tag){
   case 'prop':return [[.72*L+2,low+.18*D*k,s*B*(.38+.23*k)],[.28*L,.02*D,s*.085*B],37]
   case 'nose':return [[1.15*D,D*(.34-.22*k),s*D*(.44+.27*k)],[.12*L,0,0],39]
   case 'skid':return [[L*(.51-.8*k),low,s*(.72*B+1)],[0,y,0],40]
   case 'tyre':return [[L*(.57-.54*k),ground+.61+.89*k,s*(2+.62*B)],[.05*L,ground+.66*h,.09*s*B],38]
   case 'hook':return [[-.81*L,low+.12*k,s*(.41*B+2)],[-.28*L,ground+.63,0],37]
   case 'tail':return [[-.93*D,low+lift*k,s*D*(.41-.26*k)],[-.24*L,.08*H,0],39]
   case 'aft':return [[-1.35*D,lift*(1.33-k),s*(.45+.14*k)*D],[0,.05*H,0],42]
   case 'ramp':return [[-1.08*L,low+.109*D,s*L*(.49-.29*k)],[-.28*L,ground+.26*H,0],37]
   case 'rotor':return [[L*(.55-.72*k),.72*D,s*B*.54],[0,.28*H,0],45]
   case 'hoist':return [[L*(.69-.34*k),.57+k*.84,-1.24*B],[.14*L,.04,-.54],38]
   case 'basket':return [[6-3*k,ground+.52+k,s*5],[0,.88,0],43]
   case 'burner':return [[2+3*k,.4+.3*k,s*6],[0,1.94,0],45]
   case 'fan':return [[L*(.26-.42*k),.61*D,s*.47*B],[.08*L,.04*H,0],41]
   case 'flap':return [[-.7*L,.32*D,s*B*(.46+.27*k)],[-.09*L,0,s*.22*B],40]
   case 'wing':return [[L*(.62-.82*k),.326*B,s*B*.872],[0,.06*H,.28*s*B],40]
   case 'climb':return [[.67*D,(.25+.97*k)*D,s*D*(1.26-.37*k)],[.05*L,.07*H,0],41]
   case 'soar':return H>L
     ?[[D*(.84-.85*k),D*(.74+.58*k),s*1.42*D],[0,.47*H,0],42]
     :[[D*(.7-.94*k),D*(1.12+.56*k),s*.76*B],[0,.09*H,0],42]
   case 'crane':return [[D*(.99-.82*k),D*(.52+.18*k),s*(.88+.48*k)*D],[.1*L,.05*H,0],44]
   case 'orbit':return [[D*1.46*cos(.48+1.67*k),D*(.17+.29*k),D*s*1.46*sin(.48+1.67*k)],[0,.08*H,0],40]
   case 'pass':return [[D*(-.64+1.48*k),D*(.16+.12*k),s*D*1.31],[.05*L,0,0],43]
   case 'pull':return [[-D*(.66+.72*k),D*(.16+.39*k),s*D*.86],[.01*L,0,0],46]
   default:return [[D*(.14+.33*k),D*.17,s*D*(1.43-.22*k)],[0,.12*H,0],46]
 }
}

const rotor=new Set(['gyro','fan','deckfan','coax','longbow','turbine','hoist','search','tilt'])
export function airLandingFrame(d,f,craft,aspect){
 if(d.preview||d.world?.foot||d.world?.wreck||d.challenge||d.job)return f
 const p=d.deck||d.airReturn||d.runway,c=f.course
 const final=d.arrivalShot
 const hit=d.touchdown
 const approach=p&&['approach','flare','hover','sink'].includes(p.phase)
 const stopped=hit?.park!=null&&d.speed<.3
 const ground=-((d.world?.clearance||craft.groundHeight)||1.3)
 const height=max(0,p?.height??p?.lift??(f.y+ground-(d.world?.aglBase||0)-.09))
 const manual=!p&&d.world&&!d.world.ground&&height<35&&d.vertical<-.15
 if(!hit&&!approach&&!manual&&!final)return f
 const spec=airProfile(d)
 if(!spec)return f
 const {key,action,side,beats}=spec
 const park=stopped?max(0,d.t-hit.park):-1
 const roll=hit?max(0,d.t-hit.at):-1
 const gate=final?.part==='gate'
 const span=craft.size,end=7.28+min(2.43,span[0]*.091)+(spec.stagger||0)
 const spinning=rotor.has(action)
 const settle=park<0?0:ease(.18,spinning?4.85:3.33,park)
 const agl=c.landingState?.agl??height
 const a=c.airLanding={
   spec,park:gate?final.t:park,roll,ground,span,spinning,settle,agl,
   windDown:1-settle,gate,
   touchdownSpeed:hit?.speed||0,deck:!!d.deck,
   sweep:!!(d.unit&&d.id!=='plane')||['jet','flyingwing','canard','j35'].includes(d.id),
   support:gate||(park>=0&&!hit?.skip&&!hit?.offstrip&&park<end),
   side:gate?1:side
 }
 // Scheduled services have a separate film. Do not steal their approach
 // camera or replace the gear solution from the passenger-load integrator.
 if(final)return f
 if(!d.world||d.airReturn){
   c.flaps=approach?ease(42,13,agl):hit?1-ease(0,2.25,park):c.flaps
   if(hit)c.speedBrake=ease(0,.48,roll)*(1-ease(.88,3.55,park))
 }
 if(hit&&d.aircraft&&!d.landingState&&d.aircraft.style!=='prop'){
   c.landingState={main:true,nose:roll>1.2,rollTime:roll,
     mainSquat:.035,noseSquat:.018,spoiler:c.speedBrake||0,
     reverse:ease(.42,1.68,roll)*ease(3,13,d.speed)}
 }
 // Hydraulics are linked to weight-on-wheels. Do not trigger player skills
 // (e.g. an airdrop) just to lower a loading ramp.
 const latch=ease(.28,2.79,park)
 if(hit||approach){
   const unfold=ease(35,5,agl)*(1-ease(.66,3.71,park))
   a.hydraulics=({
     fold:latch,wire:ease(1.17,3.88,park),ramp:latch,fan:stopped?0:c.vtol,
     tilt:unfold,sweep:1-unfold,floats:unfold,search:unfold,hoist:1-unfold,
     array:unfold,sail:unfold,split:unfold,gyro:.75*unfold,
     canard:ease(.19,1.02,roll)*(1-ease(.37,2.5,park))
   })[action]||0
 }
 if(park<0||park>=end||hit.skip||d.watch||d.airReturn||d.serviceGoal)return f
 const t=park,cut1=1.79+min(.56,span[0]*.019),cut2=end*.615
 const n=t<cut1?0:t<cut2?1:2
 const k=ease([0,cut1,cut2][n],[cut1,cut2,end][n],t)
 const [eye,aim,fov]=airShot(beats[n],k,span,ground,side)
 const fit=max(1,(1.48/aspect)**.75)
 const local=([x,y,z])=>[x*cos(f.yaw)+z*sin(f.yaw),y,z*cos(f.yaw)-x*sin(f.yaw)]
 f.cam=local(eye.map((v,i)=>mix(aim[i],v,fit)))
 f.cam[1]=max(ground+.46,f.cam[1])
 f.at=local(aim);f.focus=hypot(...f.cam.map((v,i)=>v-f.at[i]))
 f.fov=fov;f.aperture=.024;f.watch=f.roll=0;f.film=true
 c.airCut=key+'/'+beats[n]
 c.windowSide=0
 return f
}


// Shared with the second-unit camera so it follows the moving vehicle.
// Coordinates stay in the aircraft's runway tangent frame.
export function serviceTrack(a){
 const {spec,park,side,gate,span:[L,,B]}=a,kind=spec.truck
 const t=park-(spec.stagger||0)
 const along=kind==='tug'||kind==='power'
 const rear=spec.action==='ramp'
 const pass=kind==='guide'
 const f=gate?1.85:1
 const speed=gate?min(27,L*.5):10
 const u=smoothDrive(t/f,pass),stop=ease(3.65,4.69,t/f)*(1-ease(5.47,6.42,t/f))
 const x=along?.51*L+(kind==='tug'?4.26:3.71)+u*speed:
    rear?-.52*L-2.72-u*speed:.236*L+u*(speed+.2*L)
 // Park support on the clear side of the ramp and winch, never across
 // the aircraft's active egress lane, approach camera or main rotor axis.
 const clearSide=gate?1:-side
 const z=along?-side*(kind==='tug'?.33:2.59):rear?-side*2.75:
   clearSide*(.52*B+(gate?2.2:1.83))
 return {x,z,heading:rear?1.570796:-1.570796,stop}
}
function smoothDrive(t,pass){
 return pass?1-2*ease(-.45,7.8,t):1-ease(-.8,3.62,t)+ease(6.38,9.23,t)
}
