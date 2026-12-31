// Personal range. All dimensions are local scene units. Scoring uses the
// same moving plate centre as the Rapier collider and the display mesh.
const {min,max,hypot,floor,sin}=Math
export const labels=['定靶','移动靶','追光挑战']
export const seconds=45,goal=10,stageY=420
const order=[1,0,2,1,2,0,1,0,2,1]
export function lane(index,near,mode,time,reach){
 const sign=index-1
 const x=near?(sign?1.58:min(1.38,max(.84,reach*.74))):[6,10,16][index]
 const y=near?1.24:1.54
 const span=near?2.54:4.1
 const movement=!mode?0:near?.36:.98
 const speed=near?1.7:.92+.14*index
 return {x,y,z:sign*span+movement*sin(time*speed+sign*1.24),radius:near?.37:.61}
}
export function points(lane,point){
 const r=hypot(point.y-stageY-lane.y,point.z-lane.z)/lane.radius
 return r>1.005?0:max(1,10-floor(min(.999,r)*10))
}
export function createTrial(store){
 let s
 function reset(mode=0,near=false){
   const recordKey='wata6.plates.1.'+mode+'.'+Number(near)
   let best=0
   try{best=max(0,+store?.getItem(recordKey)||0)}catch{}
   s={mode,near,recordKey,best,clock:seconds,age:0,elapsed:0,shots:0,hits:0,tens:0,score:0,
      chain:0,top:0,last:-1,feedback:'',feedbackAt:-1,done:false,active:mode===2?order[0]:-1}
   return s
 }
 function end(){
   if(s.done)return
   s.done=true
   s.record=s.score>s.best
   if(s.record){
     s.best=s.score
     try{store?.setItem(s.recordKey,String(s.best))}catch{}
   }
 }
 function step(dt){
   if(s.done)return
   s.age+=dt
   if(s.shots){
     s.elapsed+=dt
     if(s.mode===2){
       s.clock=max(0,seconds-s.elapsed)
       if(s.clock===0)end()
     }
   }
 }
 function shot(){
   if(s.done)return
   if(s.shots!==s.last)s.chain=0
   s.shots++
 }
 function hit(index,ring){
   if(s.done||!s.shots||s.shots===s.last||!ring)return null
   s.last=s.shots
   if(s.active!==-1&&s.active!==index){
     s.chain=0;s.feedback='请击中亮靶';s.feedbackAt=s.age
     return {value:0,label:s.feedback}
   }
   s.hits++
   if(ring===10)s.tens++
   const chain=++s.chain
   s.top=max(s.top,chain)
   const value=ring+(s.mode===2?min(chain-1,5):0)
   s.score+=value
   s.feedback=(ring===10?'靶心':ring+' 环')+'　+'+value
   s.feedbackAt=s.age
   if(s.mode===2){
     if(s.hits===goal)end()
     else s.active=order[s.hits]
   }
   return {value,label:s.feedback}
 }
 reset()
 return {reset,step,shot,hit,get state(){return s}}
}
