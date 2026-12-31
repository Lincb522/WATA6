// Each step has a fixed long edge. The display aspect is preserved at every
// resolution. The cap uses actual backing pixels, never a particular GPU name.
export const steps=[
 {edge:960,name:'节能',shadow:512,reflection:480,far:4500,trees:900,clouds:35,particles:22,texture:1,aa:'fxaa'},
 {edge:1280,name:'流畅',shadow:512,reflection:640,far:7200,trees:1300,clouds:56,particles:42,texture:2,aa:'fxaa'},
 {edge:1600,name:'均衡',shadow:1024,reflection:900,far:9600,trees:2000,clouds:73,particles:60,texture:2,aa:'taa'},
 {edge:1920,name:'高清',shadow:1024,reflection:1180,far:12500,trees:2800,clouds:88,particles:85,texture:4,aa:'taa+'},
 {edge:2560,name:'超高',shadow:2048,reflection:1640,far:18000,trees:3400,clouds:100,particles:100,texture:8,aa:'taa+'},
 {edge:3200,name:'精细',shadow:2048,reflection:1640,far:18000,trees:3700,clouds:100,particles:100,texture:8,aa:'taa+'},
 {edge:3840,name:'原生 4K',shadow:2048,reflection:2048,far:22000,trees:4600,clouds:115,particles:100,texture:8,aa:'taa+'}
]
export function displayProfile(index,initial=index){
  // Shadows and sampler layouts were compiled for the initial tier. Preserve
  // their cache keys when load fluctuates. The other controls can change live.
  const s=steps[index],base=steps[initial]
  return {resolution:0,aa:s.aa,msaa:0,rt:0,shadows:base.shadow,reflections:s.reflection,
    range:s.far,trees:s.trees,clouds:s.clouds,texture:base.texture,particles:s.particles,
    clarity:index<2?0:index<4?.18:.33,
    sunContacts:index<2?0:1,contactSamples:index<2?6:index<4?10:16,
    lensSamples:index<2?12:index<4?24:32,airSamples:index<2?8:index<4?14:20,
    ao:index<2?0:1,motionBlur:index<1?0:1,bloom:index<1?.6:1,dof:index<2?0:1,
    grain:index<2?0:1,rain:true,road:index>0}
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function deviceBudget({cores=0,ram=0,maxTexture=4096,touch=false,ios=false}={}){
  const small=(ram>0&&ram<=2)||(cores>0&&cores<=2)
  const light=small||(ram>0&&ram<=4)||(cores>0&&cores<=4)
  const cap=small||ios?1:touch?2:light?3:6
  const maxIndex=Math.max(0,steps.findLastIndex(s=>s.edge<=maxTexture))
  return {ios,low:light||touch,max:Math.min(cap,maxIndex),fps:light||touch?30:48,
    cabins:touch?(small?3:5):small?8:light?14:67}
}
export function displayLimit(budget,width,height,dpr){
  const edge=Math.max(width,height)
  const pixels=Math.max(1280,edge*clamp(dpr||1,1,4)*1.42)
  const ceiling=steps.findLastIndex(s=>s.edge<=pixels)
  return Math.min(budget.max,Math.max(1,ceiling))
}
export function median(samples){
  const sorted=samples.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b)
  return sorted.length?sorted[sorted.length>>1]:40
}
// Estimate fixed scene work and pixel cost separately from two timed sizes.
// Absolute FPS is checked with live frames once gameplay has started.
export function recommend(small,large,target=48){
  const lo=Math.min(small,large),hi=Math.max(large,lo*1.12)
  const slope=(hi-lo)/(1600*900-960*540)
  const base=Math.max(0,lo-slope*960*540)
  const ms=1000/target
  const best=steps.findLastIndex(s=>base+slope*s.edge*s.edge*9/16<=ms)
  return clamp(best,0,steps.length-1)
}
export function controller(budget,recommended,max){
  const goal=budget.fps
  let index=clamp(recommended,0,max),up=0,down=0,settle=0,locked=0
  const initial=index
  function reset(){up=down=0;settle=1}
  function move(next){
    next=clamp(next,0,max)
    if(next===index)return false
    if(next<index)locked=5
    index=next;reset();return true
  }
  return {
    initial,goal,get index(){return index},get name(){return steps[index].name},
    get edge(){return steps[index].edge},get max(){return max},
    get settings(){
      const p=displayProfile(index,initial)
      if(budget.ios)p.fps=30
      return p
    },
    reset,limit(n){max=n;return move(Math.min(index,n))},
    sample(fps,cap=0){
      if(!Number.isFinite(fps)||fps<=0)return false
      const target=cap?Math.min(goal,cap):goal
      if(locked>0)locked--
      if(settle>0){settle--;return false}
      if(fps<target*.75){
        up=0;down++
        if(down>=2||fps<target*.49)return move(index-(fps<target*.41?2:1))
      }else if(fps>=target*1.12&&!locked){
        down=0
        if(++up>=4)return move(index+1)
      }else up=down=0
      return false
    }
  }
}
