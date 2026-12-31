// Rebuild the shared animated surface from the original unscaled Z-up STL.
// Usage: node extractSculpt.mjs [path/to/烟小科.stl] [--check]
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync,gzipSync} from 'node:zlib'
const path=process.argv.slice(2).find(arg=>arg!=='--check')
const runtime=new URL('./textures/wata-figure.bin',import.meta.url)
const input=readFileSync(path||new URL('./models/烟小科.stl',import.meta.url))
const bytes=input[0]===31&&input[1]===139?gunzipSync(input):input
const digest=createHash('sha256').update(bytes).digest('hex')
if(digest!=='9cbc2bb8cfd71c6fa4083e8b225a08ef7aa9d292ca759e99bbf7b1cdca21b0b1')throw Error('Expected the original 烟小科.stl')
const {abs,sin,cos,PI,hypot,min,max}=Math
const triangles=[]
for(let i=84;i<bytes.length;i+=50){
 const read=j=>bytes.readFloatLE(i+12+j)
 const v=[0,12,24].map(j=>[-read(j+4),-read(j),read(j+8)])
 // Separate the circular printing plinth from the fused character.
 if(v.some(([x,z])=>hypot(x,z)>.39))continue
 const zs=v.map(p=>p[2])
 triangles.push({v,low:min(...zs),high:max(...zs)})
}
function slice(h){
 const lines=[]
 for(const {v,low,high} of triangles){
   if(h<low||h>=high)continue
   const ends=[]
   for(let j=0;j<3;j++){
     const a=v[j],b=v[(j+1)%3]
     if((a[2]<=h)===(b[2]<=h))continue
     const t=(h-a[2])/(b[2]-a[2])
     ends.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
   }
   if(ends.length===2)lines.push(ends)
 }
 return lines
}
function ray(lines,x,z,c,s){
 // First boundary, so disconnected arm sections don't widen the abdomen.
 let t=Infinity
 for(const [[a,b],[d,e]] of lines){
   const dx=d-a,dz=e-b,den=c*dz-s*dx
   if(abs(den)<1e-10)continue
   const u=((a-x)*s-(b-z)*c)/den
   if(u<0||u>1)continue
   const k=((a-x)*dz-(b-z)*dx)/den
   if(k>0)t=min(k,t)
 }
 return t
}
function ring(h,n=16){
 const lines=slice(h)
 const front=ray(lines,0,0,1,0),rear=-ray(lines,0,0,-1,0)
 const center=(front+rear)/2
 const r=[]
 for(let i=0;i<=n;i++){
   const a=PI*i/n,c=cos(a),s=sin(a)
   r.push((ray(lines,center,0,c,s)+ray(lines,center,0,c,-s))/2)
 }
 return {h,front,rear,center,r}
}
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const bell=x=>Math.exp(-x*x)
function spline(a,i){
 const j=min(a.length-2,Math.floor(i)),t=i-j
 const l=a[max(0,j-1)],p=a[j],q=a[j+1],r=a[min(a.length-1,j+2)]
 return p+.5*t*((q-l)+t*(2*l-5*p+4*q-r+t*(3*p-l-3*q+r)))
}
// Match the pelvis, chest, mouth and eye landmarks to the existing rig.
// The source is one fused piece. Reconstruct the surface beneath the arm
// attachments; detached limbs will be animated separately.
const planes=[.423,.435,.476,.552,.656,.751,.847,.928,.996,1.043,1.063,1.075,1.117,1.155,1.193,1.213,1.22]
const heights=[.951,.972,1.052,1.194,1.372,1.54,1.718,1.845,1.961,2.048,2.105,2.139,2.21,2.298,2.384,2.417,2.433]
const steps=48,count=128,scale=2.045
const rows=[]
for(let i=0;i<=count;i++){
 const h=spline(planes,i/8),y=spline(heights,i/8)
 const {center,r}=ring(h,steps)
 const side=1.01+.111*smooth(.752,.902,h)
 const profile=r.map((radius,j)=>{
   const a=j/steps*PI
   const torso=mix(r[0],radius,smooth(.433,.501,h))
   const shoulder=r[0]*side
   const excess=max(0,torso-shoulder)
   const trimmed=torso-excess*smooth(.548,.606,h)*(1-smooth(.938,.996,h))
   // The eyes are part of the sculpture. Keep the orbital contour, and
   // leave room for independent irises and eyelids.
   const orbit=.0123*bell((h-1.126)/.026)*bell((a-.611)/.206)
   return (trimmed-orbit)*scale
 })
 const radial=profile.map((v,j)=>{
   const r=k=>profile[k<0?-k:k>steps?2*steps-k:k]
   const u=(r(j-2)+4*r(j-1)+6*v+4*r(j+1)+r(j+2))/16
   return mix(v,u,h>.993?.35:.94)
 })
 if(i===count||i===0)radial.fill(.001)
 const offset=-.073+.131*smooth(.657,1.125,h)
 rows.push([y,offset+center*scale,...radial].map(v=>Math.round(v*100000)))
}
if(rows.flat().some(v=>!Number.isFinite(v)))throw Error('Incomplete horizontal contour')
// Forearm and thigh taper come from the span through each limb. During
// bending the centreline is reconstructed by the two-bone IK chain.
function limb(leg){
 const source=leg?[.406,.395,.382,.366,.351,.337,.318,.3,.286,.273,.26,.248,.238,.228,.218,.207,.196]:
   [.878,.857,.837,.815,.795,.771,.749,.728,.712,.69,.669,.648,.626,.603,.584,.566,.553]
 return source.map((h,j)=>{
   const lines=slice(h),points=lines.flat().filter(p=>p[1]>0)
   const [x0,z0]=points.sort((a,b)=>b[1]-a[1])[0]
   const narrow=points.filter(p=>p[1]>z0-.11)
   const x=leg?(min(...narrow.map(p=>p[0]))+max(...narrow.map(p=>p[0])))*.5:x0
   const z=leg?(min(...points.map(p=>p[1]))+z0)*.5:z0-(j<12?.035:.02)
   const fore=ray(lines,x,z,1,0),back=ray(lines,x,z,-1,0)
   const d=(fore+back)*.5
   if(!Number.isFinite(d)||d>.095)throw Error('Armature radius at '+h)
   return Math.round(d*scale*100000)
 })
}
// Preserve the original toe clefts and webbing. Crop one foot at the
// ankle, quantise it in the pedal's local frame, mirror it at runtime.
const vertices=[],indices=[],lookup=new Map()
const threshold=.207
function vertex(v){
 const [x,z,h]=v,c=cos(.399),s=sin(.399)
 const a=x+.042,b=z-.144
 const unit=[(a*c+b*s)*1.725-.041,(h-.142714)*1.99+.001,(-a*s+b*c)*1.884].map(n=>Math.round(n*10000))
 const key=unit.join(',')
 if(!lookup.has(key)){lookup.set(key,vertices.length/3);vertices.push(...unit)}
 return lookup.get(key)
}
for(const {v,low} of triangles){
 if(low>threshold||v[0][1]<0)continue
 const poly=[]
 for(let i=0;i<3;i++){
   const a=v[i],b=v[(i+1)%3]
   if(a[2]<=threshold)poly.push(a)
   if((a[2]<=threshold)!==(b[2]<=threshold)){
     const t=(threshold-a[2])/(b[2]-a[2])
     poly.push(a.map((val,j)=>mix(val,b[j],t)))
   }
 }
 for(let j=1;j<poly.length-1;j++){
   const face=[vertex(poly[0]),vertex(poly[j+1]),vertex(poly[j])]
   if(new Set(face).size===3)indices.push(...face)
 }
}
const data={source:digest,triangles:triangles.length,rows,arm:limb(false),leg:limb(true),vertices,indices}
const script='// Generated by extractSculpt.mjs from 烟小科.stl. Source coordinates are quantised.\n'+
 Object.entries(data).map(([k,v])=>'export const '+k+'='+JSON.stringify(v).replaceAll('],[','],\n[')).join('\n')+'\n'
const output=new URL('./src/frogSculptData.js',import.meta.url)
if(process.argv.includes('--check')){
 if(!gunzipSync(readFileSync(runtime)).equals(bytes))throw Error('STL runtime copy differs from source')
 if(readFileSync(output,'utf8')!==script)throw Error('Rebuild the animation bind surface with node extractSculpt.mjs')
}else{
 writeFileSync(output,script)
 writeFileSync(runtime,gzipSync(bytes,{level:9}))
}
console.log({triangles:triangles.length,rows:rows.length,arm:data.arm,leg:data.leg,foot:indices.length/3,bytes:script.length})
