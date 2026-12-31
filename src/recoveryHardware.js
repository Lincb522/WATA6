import * as T from 'three'
import {PI,tau,sin,cos,smooth,windowAt,mix,group,mesh,mat,rod,ball,line} from './model.js'
import {combine} from './frogStyle.js'

const base=mat(0x253245,.53,.46),seal=mat(0x111923,.83),ice=mat(0xd3dee4,.38,.45)
const metal=mat(0x8eacbc,.31,.72),amber=mat(0xffb329,.42,.25),rescue=mat(0xe9541c,.51)
const lamp=mat(0xbafffb,.25,.1,{emissive:0x5ddfeb,emissiveIntensity:1.5})
const azure=mat(0x123963,.32,.37),foil=mat(0xe79e3f,.28,.78)
const cube=new T.BoxGeometry(),both=[-1,1]
function box(root,m,x,y,z,w,h,d){const o=mesh(root,cube,m,x,y,z);o.scale.set(w,h,d);return o}
function torus(root,m,x,y,z,r,w){
 const o=mesh(root,new T.TorusGeometry(r,w,8,56),m,x,y,z)
 o.rotation.x=PI/2;return o
}
function strip(o,x,z,w,y,l){
 for(let i=0;i<12;i++)box(o,i%2?amber:seal,x+w*((i+.5)/12-.5),y,z,w/12,.056,l)
}
function rail(g,x,z,end,h,drop,m=amber){
 const n=Math.ceil((end-z)/.91)
 for(let i=0;i<=n;i++){
  const y=h-drop*i/n,p=mix(z,end,i/n)
  rod(g,metal,[x,y,p],[x,y+.87,p],.025)
  box(g,base,x,y+.058,p,.074,.116,.085)
 }
 for(const d of [.4,.87])rod(g,m,[x,h+d,z],[x,h+d-drop,end],d>.5?.033:.017)
}
function handrail(g,x,y,z){
 const grip=.548,h=y+.762
 for(const p of [z,z+.995])rod(g,metal,[x,y+.87,p],[grip,h,p],.019)
 rod(g,amber,[grip,h,z],[grip,h,z+.995],.021)
 rod(g,seal,[grip,h,z+.12],[grip,h,z+.885],.023)
}
function platform(root,{floor,deck,span,kind}){
 const g=group(root),height=floor-deck
 const extend=kind==='step'||kind==='raft'||kind==='sample'
 const end=extend?1.94:span
 box(g,base,0,floor-.06,.65,1.66,.111,1.16)
 strip(g,0,1.18,1.66,floor-.048,.081)
 if(kind==='vault'){
  for(let i=0;i<4;i++)box(g,seal,0,floor+.006,.22+i*.26,1.5,.012,.057)
  for(const s of both){
   rod(g,metal,[s*.552,0,.348],[s*.552,floor,1.16],.048)
   rod(g,amber,[s*.552,0,1.16],[s*.552,floor,.348],.033)
  }
 }else{
  handrail(g,.794,floor,.55)
  const stairs=kind!=='gallery',n=extend?kind==='step'?2:3:7
  const dz=(end-1.18)/n
  if(stairs)for(let j=0;j<n;j++){
   const y=floor-height*j/n,z=1.18+(j+.5)*dz
   box(g,metal,0,y-.043,z,1.66,.086,dz)
   box(g,amber,0,y+.002,z+dz*.39,1.58,.009,.031)
   box(g,base,0,y-height/n/2,z+dz*.5,1.6,height/n,.042)
  }
  if(!stairs){
   box(g,azure,0,(floor+deck)/2-.075,(1.18+span)/2,2.03,.137,Math.hypot(height,span-1.18)).rotation.x=Math.atan2(height,span-1.18)
   for(let i=0;i<=4;i++){
    const z=1.18+(span-1.18)*i/4,y=floor-height*i/4
    for(const s of both)rod(g,ice,[s*.981,y,z],[s*.981,y+2.67,z],.053)
    box(g,azure,0,y+2.68,z,2.11,.125,.12)
    box(g,lamp,0,y+2.61,z,1.76,.018,.086)
   }
   for(const s of both)for(const d of [.06,2.69])rod(g,azure,[s,floor+d,1.18],[s,deck+d,span],.075)
  }
  for(const s of both){
   rail(g,s*.794,.34,1.18,floor,0)
   rail(g,s*.794,1.18,end,floor,height,stairs?amber:lamp)
   rod(g,base,[s*.72,floor-.072,.27],[s*.72,deck,.27],.061)
   rod(g,base,[s*.72,floor-.099,1.18],[s*.72,deck-.05,end],.061)
   if(!extend){
    box(g,base,s*.72,.16,1.08,.19,.19,2.03)
    for(const z of [.38,1.91]){
     rod(g,seal,[s*.67,.17,z],[s*.85,.17,z],.17,.17,20)
     rod(g,ice,[s*.83,.17,z],[s*.86,.17,z],.095,.095,16)
    }
    rod(g,metal,[s*.72,.22,1.92],[s*.72,floor-.069,.31],.046)
   }
  }
 }
 combine(g)
}
function raft(root,b){
 const g=group(root,0,b.deck,0)
 box(g,base,0,-.36,3.48,4.35,.65,6.74)
 for(let i=0;i<30;i++)box(g,metal,0,-.028,.24+i*.222,4.19,.046,.214)
 for(const s of both){
  const x=2.163*s
  rod(g,rescue,[x,-.264,.37],[x,-.264,6.43],.364,.364,24)
  for(const z of [.37,6.43])ball(g,rescue,x,-.264,z,.364,.364,.475,true)
  for(let j=0;j<7;j++)rod(g,seal,[x,-.264,.59+j*.906],[x,-.264,.688+j*.906],.369)
  rail(g,x*.957,2.02,6.39,0,0,ice)
  box(g,amber,s*1.937,.007,3.54,.081,.014,6.08)
  for(let i=0;i<3;i++)box(g,seal,s*1.937,.016,3.2+.55*i,.085,.012,.25)
 }
 strip(g,0,6.76,4.19,-.03,.129)
 combine(g)
}
function tower(root,b){
 const g=group(root),car=group(root)
 for(const s of both){
  const x=s*1.03
  for(const z of [.47,1.96]){
   box(g,base,x,5.62,z,.153,11.24,.167)
   box(g,metal,x+s*.081,5.62,z,.04,11.24,.174)
   rod(g,metal,[x,0,z+.114],[x,11.24,z+.114],.027)
   box(car,amber,x,0,z,.215,.42,.24)
  }
  for(let i=0;i<8;i++){
   rod(g,i%4===0?rescue:ice,[x,i*1.29,.47],[x,(i+1)*1.29,1.96],.048)
   rod(g,metal,[x,i*1.29,1.96],[x,(i+1)*1.29,.47],.029)
  }
 }
 box(g,base,0,11.29,1.2,2.36,.297,1.91)
 strip(g,0,2.18,2.17,11.25,.08)
 box(car,metal,0,-.079,1.14,1.873,.158,2)
 strip(car,0,2.143,1.84,-.066,.06)
 for(const s of both){
  rail(car,s*.833,.533,1.943,0,0)
  box(car,lamp,s*.787,.17,2,.12,.34,.085)
 }
 handrail(car,.833,0,.55)
 combine(g);combine(car)
 return b=>car.position.y=b.lift
}
function davit(root,b){
 const g=group(root),sling=group(root),rope=group(root)
 for(const s of both){
  const x=s*1.68
  rod(g,base,[x,.62,.77],[x,6.54,2],.092)
  rod(g,amber,[x,.62,3.55],[x,6.54,2],.086)
  rod(g,amber,[x,6.54,2],[s*.88,6.54,2],.126)
  rod(g,base,[s*.88,6.54,.76],[s*.88,6.54,3],.096)
  rod(rope,seal,[s*.88,0,0],[s*.88,1,0],.021)
  for(const z of [-.65,.65])rod(sling,metal,[s*.77,0,z],[s*.88,1.98,0],.028)
  rail(sling,s*.76,-.62,.62,0,0)
 }
 box(sling,rescue,0,-.07,0,1.71,.142,1.79)
 strip(sling,0,.897,1.64,-.068,.05)
 handrail(sling,.76,0,-.59)
 combine(g);combine(rope);combine(sling)
 return b=>{
  const retract=smooth(b.cross+1.96,b.beat+1.25,b.t)
  const z=1.18+(b.span-1.18)*b.down,y=b.lift+3.25*retract
  sling.position.set(0,y,z);rope.position.set(0,y+1.98,z);rope.scale.y=Math.max(.03,6.54-y-1.98)
 }
}
function lab(root){
 const rail=group(root),pod=group(root),arm=group(root)
 for(const x of [.75,1.23]){
  rod(rail,metal,[x,1.42,1.46],[x,1.42,5.2],.035)
  for(const z of [1.46,2.8,4.45,5.2])rod(rail,base,[x,.62,z],[x,1.42,z],.044)
 }
 box(rail,amber,.99,1.213,4.95,.96,.4,.795)
 box(rail,azure,.99,1.177,5.357,.673,.234,.024)
 for(let i=0;i<4;i++)box(rail,lamp,.842+i*.106,1.17,5.386,.071,.07,.018)
 box(arm,base,.99,0,1.46,.69,1,.598)
 rod(pod,foil,[0,0,0],[0,.69,0],.293,.293,24)
 for(const h of [0,.11,.58,.69])rod(pod,base,[0,h-.037,0],[0,h+.037,0],.32,.32,24)
 torus(pod,lamp,0,.553,0,.29,.014)
 for(let i=0;i<8;i++)box(pod,ice,.29*cos(i*PI/4),.34,.29*sin(i*PI/4),.053,.52,.055)
 box(pod,ice,0,-.078,0,.778,.105,.778)
 combine(rail);combine(pod);combine(arm)
 return b=>{
  const y=mix(b.h-.18,1.54,smooth(b.lower,b.cross,b.t))
  arm.position.y=(y+1.304)/2;arm.scale.y=y-1.304
  pod.position.set(.99,y,mix(1.46,4.91,smooth(b.cross,b.beat,b.t)))
 }
}
function inspector(root){
 const g=group(root)
 ball(g,ice,0,0,0,.267,.114,.204,true);ball(g,azure,0,-.082,.084,.144,.134,.131,true)
 for(const x of both)for(const z of both){
  rod(g,base,[0,0,0],[x*.33,0,z*.28],.038)
  torus(g,amber,x*.33,0,z*.28,.168,.024)
  rod(g,seal,[x*.33,-.043,z*.28],[x*.33,.05,z*.28],.044)
  ball(g,lamp,x*.33,-.061,z*.28,.026,.026,.026,true)
 }
 combine(g)
 return b=>{
  const rise=smooth(b.cross-1,b.cross+1,b.t),turn=smooth(b.cross+1,b.beat+3,b.t)
  g.position.set(1.44-2.17*turn,.25+rise*(1.75+.19*sin(b.t*2.5)),3.9+.79*cos(turn*PI*2))
  g.rotation.y=-2*turn;g.rotation.z=.16*sin(b.t*2)*rise
 }
}
function transit(root){
 const g=group(root)
 box(g,azure,0,.763,0,3.91,1.187,1.608)
 box(g,ice,0,.664,0,3.996,.46,1.673)
 box(g,azure,0,1.795,0,3.88,.18,1.63)
 for(const s of both){
  for(let j=0;j<5;j++)box(g,metal,-1.94+j*.97,1.56,s*.746,.091,.409,.082)
  for(const x of [-1.4,1.4])rod(g,seal,[x,.32,.69*s],[x,.32,.879*s],.32,.32,20)
  box(g,lamp,s*1.93,1.01,0,.124,.086,1.338)
 }
 combine(g)
 return b=>g.position.set(4.34+19*(1-smooth(11.12,18.65,b.t)),0,6.9)
}
function transport(root,b){
 const beam=group(root,0,0,1.56)
 const rings=Array.from({length:8},(_,i)=>{
  const c=new T.MeshBasicMaterial({transparent:true,color:i%2?0x68edff:0xf5acff,opacity:.65,depthWrite:false,blending:T.AdditiveBlending})
  return torus(beam,c,0,0,0,.96,.018)
 })
 const column=mesh(beam,new T.CylinderGeometry(.78,1.14,6,36,1,true),new T.MeshBasicMaterial({
  color:0x70edff,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
 }),0,3,0,false)
 return b=>{
  const signal=windowAt(2.12,4.79,12.33,14.87,b.t)
  beam.visible=signal>0;column.material.opacity=.136*signal
  rings.forEach((r,i)=>{
   const s=(b.t*.43+i/8)%1
   r.position.y=(1-s)*6;r.scale.setScalar((.94+.22*s)*signal)
   r.material.opacity=.78*signal*sin(PI*s)
  })
 }
}
function inflatable(root,b){
 const g=group(root,0,.15,-b.z)
 for(let i=0;i<12;i++){
  const a=i*PI/6
  const ring=mesh(g,new T.TorusGeometry(1.66,.29,10,8,.506),i%3?rescue:ice)
  ring.rotation.set(PI/2,0,a)
 }
 combine(g)
 return b=>g.scale.y=.02+.98*smooth(.29,2.65,b.t)
}
// Top-hinged access cover on the interceptor. The other tall hatches have
// an outward plug motion before the leaves can slide clear of the gasket.
function airlock(root,b){
 const cover=b.kind==='vault',cargo=b.kind==='tower',twin=b.kind==='gallery'
 const frame=group(root,0,b.h,0),width=cover?.47:cargo?.56:.571,height=cover?.49:cargo?.74:.68
 const leaves=[]
 frame.name='Airlock · '+b.kind
 box(frame,seal,0,0,.045,2*width,2*height,.14)
 for(const side of both){
  box(frame,metal,side*width,0,.098,.071,2*height,.091)
  box(frame,cargo?amber:ice,0,height*side,.101,2*width+.081,.049,.098)
  for(let i=0;i<9;i++)ball(frame,base,side*width,height*(i-4)*.22,.147,.012,.012,.008,true)
 }
 combine(frame)
 for(const side of twin?both:[-1]){
  const l=group(frame),m=group(l,0,cover?-height:0,0),w=twin?width*.5:width
  l.name='Pressure door actuator'
  const color=cover?rescue:cargo?metal:ice
  box(m,color,0,0,.01,w*1.878,height*1.88,.061)
  box(m,base,0,height*.31,.047,w*1.46,height*.69,.046)
  box(m,azure,0,height*.31,.073,w*1.36,height*.588,.034)
  box(m,twin?lamp:cargo?amber:base,0,-height*.6,.046,w*1.904,.065,.011)
  for(const x of both)box(m,seal,w*.28*x,-.141,.092,.029,.073,.075)
  rod(m,ice,[-w*.32,-.141,.141],[w*.32,-.141,.141],.02)
  if(cargo)for(let i=0;i<5;i++)box(m,base,-.38+i*.193,-height*.6,.058,.082,.071,.012).rotation.z=-.41
  combine(m);leaves.push([l,side])
 }
 return b=>{
  const progress=smooth(b.unlock+.16,b.exit-.163,b.t)
  for(const [l,s] of leaves){
   l.position.set((twin?s*width*.5:0)+(cover?0:(twin?width:2*width)*s*progress),cover?height:0,
    .151+.087*smooth(b.unlock,b.unlock+.44,b.t))
   l.rotation.x=cover?-2.934*progress:0
  }
 }
}

// Build only the chosen set. The enclosing recovery root owns its resources.
export function recoveryHardware(parent,b){
 const root=group(parent);root.name='Recovery set · '+b.kind
 const parts=[]
 if(b.story.lock)parts.push(airlock(root,b))
 if(b.water)raft(root,b)
 if(b.kind==='tower')parts.push(tower(root,b))
 else if(b.kind==='beam')parts.push(transport(root,b))
 else if(b.kind==='hoist')parts.push(davit(root,b))
 else platform(root,b)
 if(b.kind==='raft')parts.push(inflatable(root,b))
 if(b.kind==='sample')parts.push(lab(root))
 if(b.kind==='vault')parts.push(inspector(root))
 if(b.kind==='gallery')parts.push(transit(root))
 return {root,update(b){for(const update of parts)update(b)}}
}
