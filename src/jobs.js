import {roadJobs,spaceJobs} from './jobsLand.js'
import {seaJobs} from './jobsSea.js'
import {airJobs} from './jobsAir.js'
export const jobs={...roadJobs,...spaceJobs,...seaJobs,...airJobs}
export const scoreKey='tailwind.operations.11'
export const jobFor=d=>jobs[d.id]
export function beginJob(d){
 const job=jobFor(d)
 if(!job)throw new Error('未设置载具任务 '+d.id)
 d.job=true
 const j={job,id:d.id,i:0,status:'playing',note:'',points:0,elapsed:0,bag:{},faults:0,attempts:0,hit:d.collision?.seq}
 return j
}
export function retryStage(j,d){
 if(j.status!=='failed')return
 j.status='playing';j.note='';j.c=null;j.attempts++
 j.bag={...j.snapshot};j.hit=d.collision?.seq
}
export function stepJob(j,d,dt,input={},w={wind:.22,night:0,wet:0}){
 if(j.status!=='playing')return
 const st=j.job.stages[j.i]
 if(!j.c||j.c.stage!==st){
   j.snapshot={...j.bag}
   j.c={s:{},stage:st,bag:j.bag,t:0,start:d.travel,progress:0,read:'',hint:st.hint,
     target:{dx:35,lane:0,dy:0},d,limit:st.time||60}
 }
 const c=j.c
 const fresh=d.collision?.seq!==j.hit
 const hit=fresh?d.collision?.strength||0:0
 if(fresh){j.hit=d.collision?.seq;if(hit>.03)j.faults++}
 Object.assign(c,{d,dt,w,hit,travel:d.travel-c.start,drive:input.drive||new Set(),act:input.act||(()=>{})})
 for(const k of ['A','B','a','b','skill','horn'])c[k]=!!input[k]
 let result=null
 c.fail=note=>{result??={ok:false,note}}
 c.pass=note=>{result??={ok:true,note}}
 if(!c.started){c.started=true;st.init?.(c)}
 c.t+=dt;j.elapsed+=dt
 st.tick(c)
 c.progress=Math.min(1,Math.max(0,c.progress||0))
 if(c.t>=c.limit)c.fail('超过本段时限')
 if(d.damage>=1)c.fail('载具受损，请救援后重试')
 if(result){
   j.note=result.note||(result.ok?'阶段完成':'本段失败')
   if(!result.ok){j.status='failed';return}
   j.points+=Math.max(100,Math.round(1000-325*c.t/c.limit-50*j.faults-35*j.attempts))
   j.i++
   if(j.i>=j.job.stages.length)j.status='won'
 }
}
