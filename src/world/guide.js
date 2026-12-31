import {origin,offset} from './geoid.js'
const {max,min,abs,sin,cos,atan2,hypot}=Math
const clamp=x=>max(-1,min(1,x))
// Feed the same throttle and stick as a human pilot. No position or
// simulation-clock writes: all airspeed, climb and bank limits still apply.
export function courseInputs(d,input,geo,report=()=>{}){
 const goal=d.navigator,w=d.world
 if(!goal||w.foot||d.airReturn)return input
 if(d.manualControl||['faster','slower','left','right','yawLeft','yawRight'].some(k=>input.has(k))||abs(input.pull||0)>.13||abs(input.wheel||0)>.13||abs(input.analog?.steer||0)>.13||abs(input.analog?.lift||0)>.13){
   d.manualControl=false;d.navigator=null;report('手动接管')
   return input
 }
 const [x,z]=offset(origin(geo.lon,geo.lat),goal.lon,goal.lat)
 const gap=hypot(x,z),home=goal.id==='island'
 if((home&&!w.highland&&gap<4200)||(!home&&gap<1100)){
   d.navigator=null
   report(home?'进入海风机场进近区':'已飞抵 '+goal.name+'　·　手动接管',home,true)
   return input
 }
 const delta=atan2(z,x)-w.a
 const angle=atan2(sin(delta),cos(delta))
 const height=home?min(9850,960+gap*.164):max(9550,(goal.alt??0)+670)
 const servo=clamp(angle*max(1.3,min(5,d.speed*.022)))
 const analog={...input.analog,steer:w.ground||w.y-(w.aglBase??0)<52?0:servo,
    lift:w.ground?1:clamp((height-w.y-(d.vertical||0)*1.32)/176),
    thrust:w.ground||abs(angle)>.22||gap<15600?.54:1}
 return {has:k=>input.has(k),analog}
}
