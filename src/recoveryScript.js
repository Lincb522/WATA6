// A shot boundary is also the cue for subtitles, foley and the ground crew.
// Coordinates are in the local frame of the side port, looking out along +Z.
import {PI,sin,cos,smooth,mix,windowAt} from './model.js'
import {recoveryDuration} from './recoveryDuration.js'

export const missions={
 rocket:{
  name:'神舟返回舱',ending:'神舟归来',port:[0,.06,.695,.403],transfer:'step',
  cuts:[0,2.4,4.95,8.45,13,17.55,20.65],
  radio:['东风:落点确认，搜索队已抵达。','搜救队:外舱压差归零，可以开舱。','航天员:能听见，感觉良好。','医监:先在舱口停一下，慢慢站直。','搜救队:前方是安全通道。','航天员:报告，任务完成！'],
  sound:['thump','hiss','clack','servo','rope','ping','ping']
 },
 starship:{
  name:'星舰',ending:'高塔之下',port:[0,2,1.285,.52],lock:true,transfer:'tower',
  cuts:[0,3.4,5.72,8.9,14.38,18.53,21.25],
  radio:['塔台:发动机关闭，机械臂开始合拢。','平台:检修桥已对正，准备接人。','飞行员:九米平台，已走出气闸。','平台:安全门关闭，升降笼下行。','地勤:请沿黄线离开塔架。','飞行员:从下面看，它真高。'],
  sound:['jet','clack','hiss','servo','clack','puff','ping']
 },
 shuttle:{
  name:'航天飞机',ending:'无动力归航',port:[2.54,.13,1.053,.54],lock:true,transfer:'stairs',
  cuts:[0,2.76,5.3,8,12.3,16.55,20.82],
  radio:['跑道:轮速归零，减速伞已脱离。','地勤:登机梯已固定，注意扶手。','机长:最后一次检查机翼。','地勤:小心台阶。','机长:左翼隔热瓦，交给你们了。','地勤:收到，准备拖回机库。'],
  sound:['rush','servo','hiss','clack','thump','servo','ping']
 },
 interceptor:{
  name:'截击机',ending:'利刃入鞘',port:[1.83,.07,.635,.436],lock:true,transfer:'vault',
  cuts:[0,1.95,4.2,6.82,9.64,14.32,19.8],
  radio:['领航:跑道净空，开始收翼。','飞行员:解除座舱锁定。','机务:踏板就位。','飞行员:我下来了。','机务:放飞巡检机，检查翼尖。','飞行员:数据收到，确认封存。'],
  sound:['servo','hiss','clack','thump','rush','ping','clack']
 },
 starliner:{
  name:'星际客船',ending:'终点站 · 地球',port:[3.18,.02,1.16,.54],lock:true,transfer:'gallery',
  cuts:[0,3.2,5.9,8.65,13.65,17.24,20.18],
  radio:['星港:着陆支架已承重，欢迎抵达地球。','乘务长:廊桥灯已亮，请携带好随身物品。','船长:我先去接站口。','乘务长:请跟随光带依次下船。','星港:接驳车正在进站。','船长:感谢各位与我们同行。'],
  sound:['puff','servo','ping','clack','servo','ping','ping']
 },
 capsule:{
  name:'返回舱',ending:'碧海重逢',port:[0,.32,1.252,.493],transfer:'raft',sea:true,
  cuts:[0,3,5.51,8.22,11.59,16.51,20.48],
  radio:['救生艇:浮圈充气，舱体已扶正。','潜水组:侧舷接通，打开舱门。','航天员:我看见救生艇了。','潜水组:低头，跨过浮筒。','医护:慢一点，到我这边来。','航天员:身体状态良好，可以转运。'],
  sound:['splash','puff','hiss','splash','rope','ping','splash']
 },
 probe:{
  name:'深空探测器',ending:'深空来样',port:[-1.13,.37,.614,.46],transfer:'sample',sea:true,
  cuts:[0,2.25,4.98,7.9,11.43,15.8,20.43],
  radio:['科考船:信标锁定，采样器就在右舷。','科学员:保持密封，准备转移样本。','回收组:人员先出舱。','科考船:取样臂向下放。','科学员:密封筒进入运输轨道。','回收组:接收完毕，封存样本。'],
  sound:['ping','servo','clack','servo','rope','clack','ping']
 },
 sailship:{
  name:'太阳帆船',ending:'追光归港',port:[0,1.24,.577,.426],transfer:'hoist',sea:true,
  cuts:[0,3.46,6.01,8.15,14.27,17.83,21.39],
  radio:['引航船:双伞脱离，确认帆桁收拢。','吊机:吊篮锁定在舱口。','航海员:安全索已扣上。','吊机:起吊！向甲板回转。','水手:安全着船，松开挂钩。','航海员:在太空追着太阳，在这里追着风。'],
  sound:['rope','clack','rope','servo','thump','rope','ping']
 },
 saucer:{
  name:'飞碟',ending:'第三类接触',port:[0,.055,4.103,.49],transfer:'beam',
  cuts:[0,2.67,5.05,8.57,12.77,16.62,20.4],
  radio:['观测站:圆盘已静止。地面没有热源。','观测员:光环正在向外移动。','观测站:里面有东西。','观测员:它在下降。先别靠近。','访客:……你们好。','观测员:你好，欢迎来到地球。'],
  sound:['rush','ping','hiss','servo','puff','ping','ping']
 }
}
export const shotAt=(id,t)=>missions[id].cuts.findLastIndex(n=>n<=t)
const velocity=(start,end,t)=>{
 const u=(t-start)/(end-start)
 return u>0&&u<1?6*u*(1-u)/(end-start):0
}
export function blocking(id,y,t){
 const story=missions[id],{port:[x,offset,z,r],transfer:kind,sea:water=false,cuts}=story
 const [,unlock,exit,lower,cross,beat]=cuts
 const h=y+offset,deck=water?.62:kind==='step'?.11:.035
 const floor=Math.max(h-r*.91,deck+.14)
 const moveEnd=lower-.32,step=smooth(exit-.16,moveEnd,t),emerge=smooth(.24,.68,step)
 const walk=smooth(cross,beat,t),down=smooth(lower,cross-.24,t)
 const stairs=kind==='stairs'||kind==='gallery'
 const span=kind==='gallery'?4.75:kind==='stairs'?3.58:kind==='hoist'?2.56:kind==='vault'?1.94:1.18
 const last={tower:5.37,stairs:5.82,sample:4.94,beam:5.23,gallery:7.05,hoist:5.12,raft:4.3,vault:5.67,step:4.82}[kind]
 let forward=mix(-.39,1.18,step)+(span-1.18)*down+(last-span)*walk
 let pace=1.57*velocity(exit-.16,moveEnd,t)+(last-span)*velocity(cross,beat,t)
 let lift=mix(floor,deck,down),side=0,lean=0
 if(stairs){
   pace+=(span-1.18)*velocity(lower,cross-.24,t)
   if(kind==='stairs'){
     const u=down*7,step=Math.floor(u)
     lift=mix(floor,deck,(step+smooth(.34,.94,u-step))/7)
   }
 }else if(kind==='hoist'){
   lift+=1.24*sin(PI*down)
 }else if(kind==='vault'){
   const spring=smooth(lower+.25,cross-1.1,t)
   lift=mix(floor,deck,spring)+.26*sin(PI*spring)
   forward+=(span-1.18)*(spring-down)
   lean=.56*windowAt(lower-.42,lower+.15,lower+.24,lower+.67,t)+.68*windowAt(cross-1.42,cross-1.07,cross-.93,cross-.38,t)
 }else if(kind==='beam'){
   forward=1.56+walk*(last-1.56)
   lift=mix(3.8,deck,down)+(.12+.1*sin(t*3.1))*(1-down)
   pace=(last-1.56)*velocity(cross,beat,t)
 }else if(kind==='step'||kind==='raft'||kind==='sample'){
   const offset=kind==='step'?.84:.57
   lift=mix(floor,deck,smooth(lower+.14,cross-offset,t))
   forward+=.76*down-.76*walk
   pace+=.76*(velocity(lower,cross-.24,t)-velocity(cross,beat,t))
 }
 if(kind==='raft')lean=.49*windowAt(beat-.8,beat+.62,beat+1.55,beat+2.9,t)
 if(kind==='sample')side=-.68*smooth(lower,cross,t)
 if(kind==='stairs')side=1.06*walk
 if(kind==='vault')side=-1.2*walk
 const feet=kind==='beam'?lift:lift-Math.max(0,.982-.91*r)*(1-emerge)
 return {id,story,kind,x,z,r,h,deck,floor,lift,water,forward,pace,side,step,walk,emerge,feet,t,exit,unlock,lower,cross,beat,down,span,last,lean}
}
