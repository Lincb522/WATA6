// Source data contains centre lines, not traffic light assignments or lane
// counts. Derive a shared game junction plan for paint, signals and drivers.
const {min,max,abs,hypot,floor,round}=Math
const plans=new WeakMap()
function approach(e,dir,links){
 if(links.length<3||e.length<22||e.k<2)return null
 const X=dir>0?e.X:e.x,Z=dir>0?e.Z:e.z
 let span=0,priority=e,goesThrough=false
 for(const {e:f,dir:q} of links){
   if(f===e)continue
   if(f.k<priority.k||f.k===priority.k&&f.id<priority.id)priority=f
   const dot=e.u*f.u+e.v*f.v,sine=abs(e.u*f.v-e.v*f.u)
   if(dot*q*dir>.8)goesThrough=true
   if(sine<.42)continue
   span=max(span,min(17,(f.half+abs(dot)*e.half)/sine))
 }
 if(!span||e.length<span+13)return null
 const axis=abs(e.u*priority.u+e.v*priority.v)<.707?1:0
 const origin=links.find(link=>link.e===priority)
 const x=origin.dir===1?priority.x:priority.X,z=origin.dir===1?priority.z:priority.Z
 const phase=((round(x)*13+round(z)*3)%36+36)%36
 const secondary=links.some(({e:f})=>f.k<=4&&abs(f.u*priority.v-f.v*priority.u)>.42)
 const stop=span+5.4
 return {X,Z,dir,span,stop,phase,axis,goesThrough,
   light:priority.k>=2&&priority.k<=4&&links.length>=3&&e.half>=5.25&&secondary,
   key:round(x)*100000+round(z)}
}
export function trafficLane(e,pair){
 if(!pair)return e.half*(e.half>=6.5?.25:.48)
 const edge=e.half-.38,halfGap=pair.gap*.5
 return edge+halfGap>6.06?edge*.75-halfGap*.25:(edge-halfGap)*.5
}
export function lightState(a,t){
 // Three seconds of clearance between conflicting streams. The four values
 // here are gameplay timing, not real signal timings for a named intersection.
 const phase=(t+a.phase+a.axis*18)%36
 return phase<12?0:phase<15?1:2
}
export function streetPlan(network,e){
 let res=plans.get(e)
 if(res)return res
 const first=approach(e,-1,network.junction(e.x,e.z))
 const last=approach(e,1,network.junction(e.X,e.Z))
 const L=e.length,cuts=[],pairs=[]
 // Clip paint where *any* other road crosses this surface. A crossing that
 // lacks a connected endpoint must not become a routing or traffic node.
 for(const other of network.nearby((e.x+e.X)/2,(e.z+e.Z)/2,L*.5+24)){
   if(other===e)continue
   const cross=e.u*other.v-e.v*other.u,dot=e.u*other.u+e.v*other.v
   const x=other.x-e.x,z=other.z-e.z
   if(abs(cross)<.28){
     // Adjacent carriageways of a divided avenue can be closer together
     // than their estimated widths. Never print two complete median stripes.
     const start=x*e.u+z*e.v,end=start+dot*other.length
     const lo=max(0,min(start,end)),hi=min(L,max(start,end))
     if(hi-lo<8)continue
     const d=(z*e.u-x*e.v)+cross*((hi+lo)*.5-start)/dot
     if(abs(d)<e.half+other.half-.4){
       if(other.k===e.k&&e.k<=4&&abs(cross)<.105&&abs(d)>2.5&&hi-lo>16){
         pairs.push({lo,hi,dir:d<0?1:-1,gap:abs(d),sign:d<0?-1:1,master:e.id<other.id})
       }else if(other.k<e.k||other.k===e.k&&other.id<e.id)cuts.push([lo,hi])
     }
     continue
   }
   const s=(x*other.v-z*other.u)/cross,q=(x*e.v-z*e.u)/cross
   if(s< -3||s>L+3||q< -3||q>other.length+3)continue
   const gap=min(23,(other.half+abs(dot)*e.half)/abs(cross))+.36
   cuts.push([s-gap,s+gap])
 }
 // Keep a full gap until the stop line. Omit cramped or overlapping
 // crosswalks on short connectors and channelising islands.
 const used=[]
 for(const a of [first,last]){
   if(!a)continue
   const from=a.dir<0?0:L
   a.bar=from-a.dir*a.stop
   const free=from-a.dir*(a.stop+2)
   if(cuts.some(([lo,hi])=>lo<=free&&hi>=free)||used.some(b=>abs(a.bar-b)<8)){
     a.omit=true;a.light=false;continue
   }
   used.push(a.bar)
   cuts.push([min(from,a.bar)-.2,max(from,a.bar)+.2])
 }
 cuts.sort((a,b)=>a[0]-b[0])
 const runs=[]
 let next=0
 for(const [lo,hi] of cuts){
   if(lo>next+.46)runs.push([next,min(lo,L)])
   next=max(next,hi)
 }
 if(next<L-.46)runs.push([next,L])
 // Where a divided avenue is mapped as parallel centrelines, reserve
 // one carriageway for each direction and keep the pavement on the outside.
 const segments=[]
 pairs.sort((a,b)=>a.gap-b.gap)
 if(pairs.length)for(const [a,b] of runs){
   const points=[a,b]
   for(const {lo,hi} of pairs){
     if(lo>a&&lo<b)points.push(lo)
     if(hi>a&&hi<b)points.push(hi)
   }
   points.sort((x,y)=>x-y)
   for(let i=1;i<points.length;i++){
     const l=points[i-1],r=points[i]
     if(r-l<.05)continue
     const mid=(r+l)*.5
     segments.push([l,r,pairs.find(p=>p.lo<mid&&p.hi>mid)])
   }
 }
 res={runs,first,last,pairs,segments:pairs.length?segments:runs}
 plans.set(e,res)
 return res
}
// Painted strips are clipped before tessellation and anchored to map metres.
// A change in the local draw radius cannot reset the cadence of lane dashes.
export function roadPaint(plan,e,start,end,strip){
 const w=e.half,white=0xeeeede,yellow=0xf2b64e
 for(const [lo,hi,pair] of plan.segments){
   const a=max(lo,start),b=min(hi,end)
   if(b<=a)continue
   if(pair){
     const outer=pair.dir*(w-.38),median=pair.sign*pair.gap*.5
     strip(a,b,outer,.135,white)
     if(pair.master)for(const side of [-1,1])strip(a,b,median+side*.14,.125,yellow)
     if(w+pair.gap*.5>6.44)for(let d=floor(a/8)*8;d<b;d+=8){
       if(d+3.6>a)strip(max(a,d),min(b,d+3.6),(outer+median)*.5,.14,white)
     }
     continue
   }
   for(const side of [-1,1]){
     if(e.k!==5)strip(a,b,side*(w-.38),.135,white)
     if(w>=6.5){
       strip(a,b,side*.14,.125,yellow)
       for(let d=floor(a/8)*8;d<b;d+=8)if(d+3.6>a)
         strip(max(a,d),min(b,d+3.6),side*w*.5,.14,white)
     }
   }
   if(w<6.5)strip(a,b,0,e.k===5?.115:.16,yellow)
 }
 for(const a of [plan.first,plan.last]){
   if(!a||a.omit||a.bar<start||a.bar>end)continue
   const dir=a.dir,d=a.bar
   const n=floor((w-.36)/.92)
   for(let i=-n;i<=n;i++){
     const lo=d+dir*1.18,hi=d+dir*4.38
     strip(min(lo,hi),max(lo,hi),i*.92,.47,white)
   }
   strip(d-.17,d+.17,dir*(w*.5+.02),w-.54,white)
   // Straight guide arrows are only drawn on an actual through approach.
   if(!a.goesThrough||!plan.runs.some(([l,r])=>l<=d-7*dir&&r>=d-7*dir&&l<=d-12*dir&&r>=d-12*dir))continue
   const centre=dir*(w>=6.5?w*.26:w*.49)
   const base=d-11.6*dir,tip=d-7.2*dir
   strip(min(base,tip),max(base,tip),centre,.27,white)
   for(const s of [-1,1])strip(min(tip,tip-1.55*dir),max(tip,tip-1.55*dir),centre,.26,white,dir>0?s*.82:0,dir<0?s*.82:0)
 }
}

// Ignore the lateral correction from the player's lane to the centre line.
// In world space +z points south, so a positive angle is a right turn.
export function nextTurn(path,yaw){
 if(!path?.length)return '道路未连通'
 let prior,metres=0
 for(let i=2;i<path.length;i++){
   const dx=path[i][0]-path[i-1][0],dz=path[i][1]-path[i-1][1]
   const length=hypot(dx,dz)
   if(length<1){metres+=length;continue}
   const heading=Math.atan2(dz,dx)
   if(prior==null){
     if(Math.cos(heading-yaw)<-.8&&length>12)return '请掉头'
   }else{
     const delta=heading-prior
     const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
     if(abs(turn)>.60){
       const act=abs(turn)>2.56?'掉头':turn>0?'右转':'左转'
       return (metres<15?'前方':round(metres)+' m 后')+act
     }
   }
   prior=heading
   metres+=length
 }
 return metres<42?'即将到达':'沿路直行'
}
