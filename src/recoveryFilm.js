// Recovery is a continuation of the landing in the same world and renderer.
// All distances are metres from the actual stopped vehicle, never a screen-space
// replacement. The service side is +Z and the landing surface is at world Y=0.
import * as T from 'three'
import {PI,tau,sin,cos,group,mat,mesh,ball,line,rod,smooth,windowAt,mix} from './model.js'
import {walkScale,solePlane} from './frogMotion.js'
import {createFrog} from './frog.js'
import {combine} from './frogStyle.js'

import {recoveryDuration} from './recoveryDuration.js'
export {recoveryDuration}
export {directRecovery} from './recoveryDirection.js'
import {filmActive} from './recoveryDirection.js'
import {shotAt,blocking,missions} from './recoveryScript.js'
import {settledHeight} from './orbitalFlight.js'
import {recoveryHardware} from './recoveryHardware.js'

const white=mat(0xe4e9ee,.44,.17),alloy=mat(0xa0b4c0,.29,.68),rubber=mat(0x142433,.78)
const navy=mat(0x263850,.44,.22),orange=mat(0xed5722,.43,.25),yellow=mat(0xffb225,.38,.31)
const black=mat(0x08121c,.83),gold=mat(0xebaa50,.23,.76),red=mat(0xbc2e27)
const mint=mat(0x8efce9,.28,.08,{emissive:0x2acf98,emissiveIntensity:1.1})
const cube=new T.BoxGeometry()
function block(parent,m,x,y,z,w,h,d){
  const o=mesh(parent,cube,m,x,y,z);o.scale.set(w,h,d);return o
}
function ring(parent,m,x,y,z,r,b=.02){
  return mesh(parent,new T.TorusGeometry(r,b,8,48),m,x,y,z)
}
function pad(parent,m,x,y,z,r,thick){
  return rod(parent,m,[x,y,z-thick/2],[x,y,z+thick/2],r,r,48)
}
function shadow(parent,rx,rz,opacity=.31){
  const o=mesh(parent,new T.CircleGeometry(1,32).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:0x111526,transparent:true,opacity,depthWrite:false}),0,.009,0,false)
  o.scale.set(rx,1,rz);return o
}

// A full hinged pressure door with an independently rotating wheel, six
// radial dogs, inspection glass and an interlock. Unit radius, facing +Z.
function pressureDoor(root){
  const collar=group(root),pivot=group(collar,1.068,0,.093),leaf=group(pivot,-1.068)
  collar.name='Egress port';pivot.name='Pressure hatch'
  pad(collar,black,0,0,-.039,.997,.105)
  ring(collar,navy,0,0,-.062,1.024,.122)
  ring(collar,alloy,0,0,.016,1.039,.058)
  ring(collar,rubber,0,0,.028,.938,.036)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    pad(collar,i%6?white:yellow,1.065*cos(a),1.065*sin(a),.049,.025,.034)
  }
  for(const sign of [-1,1]){
    block(collar,navy,1.091,sign*.36,.076,.315,.263,.18)
    rod(collar,alloy,[1.064,sign*.36-.162,.106],[1.064,sign*.36+.162,.106],.063)
    block(leaf,alloy,.875,sign*.36,.061,.359,.158,.113)
  }
  pad(leaf,white,0,0,0,.929,.103)
  ring(leaf,alloy,0,0,.05,.849,.047)
  ring(leaf,orange,0,0,.046,.758,.028)
  pad(leaf,navy,0,.521,.062,.145,.018)
  ring(leaf,gold,0,.521,.068,.141,.013)
  pad(leaf,rubber,0,0,-.06,.763,.043)
  ring(leaf,alloy,0,0,-.08,.59,.047)
  const wheel=group(leaf,0,0,.175)
  pad(wheel,alloy,0,0,-.03,.142,.127)
  ring(wheel,orange,0,0,0,.324,.034)
  const dogs=[]
  for(let i=0;i<6;i++){
    const a=i*PI/3
    rod(wheel,alloy,[0,0,0],[.313*cos(a),.313*sin(a),0],.021)
    const lug=block(leaf,navy,0,0,.096,.22,.092,.067);lug.rotation.z=a;dogs.push(lug)
  }
  block(wheel,yellow,.324,0,.017,.075,.084,.087)
  const signal=block(collar,red,-.28,1.06,.07,.26,.073,.082)
  combine(wheel)
  const conduit=group(root)
  block(conduit,navy,.375,0,-.415,.848,.791,.604)
  block(conduit,alloy,.071,0,-.217,.666,.738,.312)
  combine(conduit)
  return b=>{
    conduit.visible=b.id==='probe';conduit.position.y=b.h
    collar.position.y=b.h;collar.scale.setScalar(b.r)
    const release=smooth(b.unlock+.07,mix(b.unlock,b.exit,.44),b.t)
    signal.material=release>.98?mint:red
    wheel.rotation.z=-PI*1.44*release
    dogs.forEach((o,i)=>o.position.set((.747-.157*release)*cos(i*PI/3),(.747-.157*release)*sin(i*PI/3),.096))
    pivot.rotation.y=2.17*smooth(mix(b.unlock,b.exit,.44),b.exit-.12,b.t)
  }
}


// Flight suits use the existing skinned jacket, trousers, deforming sleeves,
// palms and limb IK. No separate human animation or stand-in silhouette.
function tailor(frog,role){
  const suit=new T.Color([0xf1f1e6,0xf47326,0x338b9a][role])
  const trim=new T.Color([0xd95524,0xefe6bf,0xffbb31][role]),seal=navy.color
  frog.root.traverseVisible(o=>{
    if(!o.geometry?.attributes.color||!o.parent.name.startsWith('Wardrobe '))return
    // This actor owns its wardrobe. Suppress the everyday printed fabric
    // but retain the garment mesh, skinning, hem and gender-specific cut.
    if(o.material.map){o.material.map=null;o.material.needsUpdate=true}
    const {color,position}=o.geometry.attributes
    for(let j=0;j<color.count;j++){
      const y=position.getY(j),x=position.getX(j),z=position.getZ(j)
      const band=y>1.15&&y<1.25||(!frog.female&&Math.abs(z)<.023&&x>.15)
      const dye=band?seal:y>1.267&&y<1.31?trim:role&&y<1.19?seal:suit
      const light=.91+.06*sin(z*23+y*49)+.031*cos(x*42)
      color.setXYZ(j,dye.r*light,dye.g*light,dye.b*light)
    }
    color.needsUpdate=true
  })
  for(const part of [...frog.rig.arms,...frog.rig.legs]){
    const {uv,color}=part.web.geometry.attributes
    for(let i=0;i<color.count;i++){
      const u=uv.getY(i),v=uv.getX(i)
      const dye=u>.91||u>.45&&u<.54?seal:u>.79&&u<.86||u>.18&&u<.244?trim:suit
      const f=.92+.054*cos(u*84+sin(v*tau))
      color.setXYZ(i,dye.r*f,dye.g*f,dye.b*f)
    }
    color.needsUpdate=true
    if(frog.rig.legs.includes(part))part.sole.children[0].material=rubber
    else if(!role)part.pad.traverse(o=>{if(o.isMesh)o.material=alloy})
  }
}
function helmet(frog,role){
  const cap=group(frog.head,-.058,-.043,0)
  if(!role){
    const shell=mesh(cap,new T.SphereGeometry(.412,36,16,0,tau,1.21,PI-1.21),white)
    shell.rotation.z=-PI/2
    const visor=mesh(cap,new T.SphereGeometry(.406,36,18),
      mat(0xb2eafb,.18,.2,{transparent:true,opacity:.119,depthWrite:false}),0,0,0,false)
    visor.renderOrder=3
    for(const [x,r,m] of [[.126,.387,navy],[.157,.377,gold],[.168,.37,white]]){
      ring(cap,m,x,0,0,r,.013).rotation.y=PI/2
    }
    const neck=group(frog.rig.base,-.073,-.048,0)
    for(const [y,r,m] of [[-.093,.339,rubber],[-.061,.363,white],[-.007,.357,orange]]){
      ring(neck,m,0,y,0,r,.036).rotation.x=PI/2
    }
    const pack=group(frog.rig.chest,-.493,-.182,0)
    block(pack,white,-.034,0,0,.206,.585,.566)
    block(pack,navy,-.152,.051,0,.065,.178,.466)
    block(pack,alloy,-.148,-.139,0,.064,.087,.426)
    for(const sign of [-1,1]){
      const z=sign*.273
      rod(pack,alloy,[-.057,-.26,z],[-.057,.248,z],.077)
      line(pack,white,[[-.061,.256,z],[.071,.36,z*1.26],[.298,.32,z*1.45],[.456,.195,z*1.326]],.04)
    }
    combine(pack);combine(neck)
  }else{
    const m=role===1?yellow:white
    mesh(cap,new T.SphereGeometry(.354,32,15,0,tau,0,1.24),m,0,.009,0)
    ball(cap,m,.102,.145,0,.358,.026,.366,true)
    for(const side of [-1,1])block(cap,role===1?navy:orange,.021,.321,side*.085,.28,.039,.031)
  }
  for(const s of [-1,1]){
    pad(cap,rubber,-.024,-.014,s*(role?.283:.399),.12,.052)
    pad(cap,role?navy:orange,-.024,-.014,s*(role?.323:.431),.093,.046)
    pad(cap,alloy,-.024,-.014,s*(role?.349:.455),.058,.016)
  }
  if(role){
    line(cap,navy,[[.018,-.019,.334],[.135,-.118,.339],[.31,-.129,.191]],.014)
    ball(cap,rubber,.309,-.13,.19,.071,.033,.033,true)
  }
  const chest=group(frog.rig.chest,.425,-.097,.003)
  block(chest,navy,0,0,0,.102,.169,.285)
  block(chest,white,.059,.004,0,.035,.138,.238)
  block(chest,mint,.081,.022,.034,.012,.041,.114)
  for(let i=0;i<3;i++)block(chest,[navy,orange,rubber][i],.081,-.041,-.062+i*.062,.014,.028,.036)
  if(!role)line(chest,rubber,[[.013,-.041,.144],[-.02,-.116,.277],[-.19,-.26,.434],[-.487,-.228,.497],[-.9,.038,.319]],.021)
  combine(chest)
  // A visor has independent translucency and draw order. Only batch opaque
  // fittings on the hard hats, leaving the helmet glass separate.
  if(role)combine(cap)
  return chest
}
function performer(root,role){
  const actor=group(root),figure=group(actor),frog=createFrog(figure,{female:role===2})
  const shade=shadow(actor,.422,.304)
  actor.name=['Flight crew · EVA','Recovery lead','Flight medic'][role]
  const size=[.789,.784,.744][role]
  figure.scale.setScalar(size)
  const consoleBox=helmet(frog,role)
  let dressed
  function pose(t,x,y,z,a,pace,distance,{female=role===2,nod=0,gesture=0,wave=0,crouch=0,hold=0,sign='wave',airborne=0,materialize=1}={}){
    if(dressed!==female){
      frog.setFemale(female)
      consoleBox.position.x=female?.519:.438
      frog.setOutfit({top:'zip',bottom:'cargo',hat:'none',accessory:'none'})
      tailor(frog,role);dressed=female
    }
    actor.position.set(x,y,z);figure.rotation.y=-a
    figure.scale.set(size*materialize,size,size*materialize)
    const stride=distance*3.96/size
    const w={foot:true,weapon:-1,time:t,a,x:x/size,z:z/size,y:0,crouch,
      moveVX:cos(a)*pace/size,moveVZ:sin(a)*pace/size,pace:pace*.34,stride}
    frog(t,stride,0,sin(1.59*t+role)*.11,.17+.43*gesture,pace,-1,{wet:.01},{course:{world:w}})
    const {arms,atlas,gait}=frog.rig
    atlas.rotation.z+=nod
    shade.visible=z>0&&airborne<.02
    if(hold){
      for(let i=0;i<2;i++){
        const arm=arms[i],p=arm.target,side=i?1:-1
        // Keep the left palm on the running rail as the body moves through
        // the hatch. The other arm stays free for balance.
        if(!airborne&&i===1)continue
        const reach=airborne?.29:.214
        if(!airborne&&hold>.66)arm.hand.userData.pose('bicycle',0,undefined,hold*.56)
        arm(mix(p.x,reach,hold),mix(p.y,solePlane+.75/(size*walkScale),hold),
          mix(p.z,side*(airborne?.78:.548/(size*walkScale)),hold),-.17*hold,-side*.115,-side*.17,gait)
      }
    }
    if(gesture>0)frog.gesture(sign,gesture,wave)
  }
  return {actor,pose}
}
function cast(root){
  const pilot=performer(root,0),staff=[performer(root,1),performer(root,2)]
  return (b,female)=>{
    const {t,deck,forward,side,pace,step,kind,exit,lower,cross,beat,last}=b
    const v=t-beat,board=kind==='gallery',hover=kind==='beam',winch=kind==='hoist'
    const greet=windowAt(-.07,.89,2.62,3.36,v),wave=sin(5.25*v)
    pilot.actor.visible=t>exit-.16
    if(pilot.actor.visible){
      const walkYaw=kind==='stairs'?-.417:kind==='vault'?.267:0
      const turn={stairs:.93,step:0,raft:1.03,tower:1.8,hoist:.8,beam:-.54,sample:-1.25,vault:-.5,gallery:-1.2}[kind]
      const look=windowAt(-.24,.92,3.2,4.86,v)
      const saluting=kind==='step'||kind==='vault',still=kind==='sample'||kind==='raft'||kind==='tower'
      const a=PI/2+turn*look+(hover?1.78*(1-b.down):0)+walkYaw*windowAt(cross-.37,cross+.39,beat-.48,beat+.07,t)
      const nod=-.22*windowAt(exit,exit+.57,exit+1.44,exit+2.08,t)+.024*sin(t*2.53)
        +(kind==='tower'?.34:kind==='sample'?-.27:kind==='raft'?-.16:kind==='vault'?.13:-.06)*look
      // Room for the pilot's feet until he clears the threshold. The light
      // column, in contrast, carries the whole upright body above the pad.
      const airborne=hover?1-smooth(cross-.43,cross+.26,t):0
      pilot.pose(t,side,b.feet+.012,forward,a,pace,forward+.39,{
        female,materialize:hover?.001+.999*smooth(exit-.15,exit+.89,t):1,crouch:hover?0:Math.max(b.lean,1-smooth(.17,.63,step)),airborne,
        gesture:still?0:greet,sign:saluting?'salute':'wave',wave,nod,
        hold:hover?.64*airborne:kind==='vault'?0:
          windowAt(exit+.56,exit+(lower-exit)*.72,winch||kind==='tower'?cross-.6:lower-.67,winch||kind==='tower'?cross:lower-.06,t)
      })
    }
    staff.forEach(({pose,actor},i)=>{
      const s=i?1:-1
      if(board){
        // Two travellers follow at separate distances along the sloping bridge.
        const start=exit+2.47+i*2.1,end=start+8.65,k=smooth(start,end,t)
        actor.visible=t>=start
        if(!actor.visible)return
        const z=-.18+k*(last-.84-i*1.09)
        const dy=mix(b.floor,deck,Math.min(1,Math.max(0,(z-1.18)/(b.span-1.18))))
        const w=(t-start)/8.65
        pose(t+1.31*i,s*.8*smooth(4.37,5.9,z),dy+.01,z,PI/2-.23*smooth(4.37,5.9,z),
          w<1?6*w*(1-w)*(last-.84-i*1.09)/8.65:0,z+.18,{crouch:1-smooth(.14,1.22,z),nod:-.11})
        return
      }
      actor.visible=true
      const u=t-.42*i,start=cross-1.57,duration=3.24,q=(u-start)/duration
      const enter=smooth(start,start+duration,u),turn=smooth(beat-1.64,beat+.32,u)
      const speed=q>0&&q<1?1.32*6*q*(1-q)/duration:0
      let x=s*(1.39+turn*.14),z=last-.83+1.32*(1-enter)
      let gesture=0,sign='wave',nod=.087*(1-turn),crouch=0
      let a=mix(-PI/2-s*.26,PI/2+s*.19,turn)
      if(kind==='step'){sign='salute';gesture=windowAt(.36,1.07,2.99,3.87,v-.28*i)}
      else if(kind==='tower'){x*=1.35;a+=1.74*turn;nod+=.33*turn}
      else if(kind==='raft'){
        x=s*(1.33-.4*turn);z+=.99*turn;a+=s*1.84*turn
        crouch=windowAt(-.38,.71,1.94,3.32,v);nod-=.16*crouch
      }else if(kind==='sample'){
        x=s*1.68;z-=.5;a+=s*1.51*turn;nod-=.19*turn
      }else if(kind==='beam'){
        x*=1.81-.53*turn;a+=s*1.32*turn;gesture=windowAt(.67,1.64,3.26,4.1,v-.37*i)
      }else if(kind==='vault'){x=x*1.43+.38;z-=.89;nod+=.16*turn}
      else if(kind==='stairs'){x*=1.63;a+=s*.84*turn;z-=1}
      else if(winch)gesture=windowAt(-1.63,-.4,1.37,2.28,v)
      pose(t+2*i,x,deck+.012,z,a,speed,enter*1.32,{gesture,sign,wave:sin(6*t+.41*i),nod,crouch})
    })
  }
}

// The active set stays in the landing frame. All props share the scene's
// lighting, weather and origin rebasing and are evicted with the orbit region.
export function recoveryFilm(scene){
  let root,port,door,players,oldHatch,activeSet
  const sets=new Map()
  function prepare(id){
    if(!root){
      root=group(scene);root.name='Mission recovery · service side';root.visible=false
      port=group(root);door=pressureDoor(port);players=cast(root)
    }
    if(Object.hasOwn(missions,id)&&!sets.has(id)){
      // Preload without switching the currently playing set. Build sea
      // equipment at the settled freeboard, never the crest of the splash.
      const set=recoveryHardware(root,blocking(id,settledHeight(id),0))
      set.root.visible=false
      sets.set(id,set)
    }
    return root
  }
  function evict(keep,trees){
    if(keep.has('orbit')||!root)return
    if(oldHatch)oldHatch.visible=true
    trees.add(root);sets.clear()
    root=port=door=players=oldHatch=activeSet=null
  }
  return Object.assign(function celebrate(course,hero,vehicle,female=false){
    const s=course?.returnFlight
    const active=filmActive(s)
    const hatch=active?vehicle?.group?.userData.egressHatch:null
    if(oldHatch&&oldHatch!==hatch)oldHatch.visible=true
    oldHatch=hatch
    if(!active){if(root)root.visible=false;return}
    prepare(s.id)
    if(hatch)hatch.visible=false
    root.visible=true
    const b=blocking(s.id,hero.position.y,Math.min(s.filmTime,recoveryDuration)),a=hero.rotation.y
    root.position.set(hero.position.x+b.x*cos(a)+b.z*sin(a),0,hero.position.z+b.z*cos(a)-b.x*sin(a))
    root.rotation.y=a
    const set=sets.get(b.id)
    if(activeSet!==set){
      if(activeSet)activeSet.root.visible=false
      activeSet=set;set.root.visible=true
    }
    port.visible=b.kind!=='beam'&&!b.story.lock
    if(port.visible)door(b)
    set.update(b);players(b,!!female)
  },{prepare,evict})
}


export function recoveryTitles(skip){
  const overlay=document.createElement('section')
  overlay.id='recoveryFilm';overlay.hidden=true;overlay.setAttribute('aria-label','任务回收')
  overlay.innerHTML=`
    <div class="rf-title"><small>WATA6 &nbsp; / &nbsp; MISSION COMPLETE</small>
      <strong>任务成功</strong><span></span></div>
    <div class="rf-caption" aria-live="polite"><b></b><span></span></div>
    <button id="skipRecovery" type="button" title="空格跳过">跳过 <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 3l7 5-7 5z" fill="currentColor"/><path d="M12 3v10" stroke="currentColor" stroke-width="2"/></svg></button>`
  document.body.appendChild(overlay)
  const title=overlay.querySelector('.rf-title'),caption=overlay.querySelector('.rf-caption')
  const finish=title.querySelector('span'),speaker=caption.querySelector('b'),subtitle=caption.querySelector('span')
  overlay.querySelector('button').onclick=e=>{e.currentTarget.blur();skip()}
  let last=-1
  return function titles(s){
    const active=filmActive(s)&&s.filmTime<recoveryDuration
    if(active===overlay.hidden){
      overlay.hidden=!active;document.body.classList.toggle('recovering-film',active)
      last=-1
    }
    if(!active)return
    const t=s.filmTime,n=shotAt(s.id,t),story=missions[s.id],shots=story.cuts
    if(last!==n||overlay.dataset.craft!==s.id){
      overlay.dataset.craft=s.id
      overlay.dataset.shot=['arrival','unlock','egress','lift','greeting','salute','success'][n]
      last=n
      title.hidden=n!==6
      title.querySelector('strong').textContent=story.ending
      if(n===6){
        const seconds=Math.floor(s.stoppedAt??s.elapsed??0)
        const clock=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,'0')).join(':')
        finish.textContent=story.name+'  ·  飞行时间 '+clock
      }else{
        const [name,line]=story.radio[n].split(':')
        speaker.textContent=name
        subtitle.textContent=line
      }
    }
    caption.hidden=n===6||t<shots[n]+.18||t>shots[n+1]-.17
  }
}
