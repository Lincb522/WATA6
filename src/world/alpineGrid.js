import {mercator,regions,offset} from './geoid.js'
const {abs,min,max,floor}=Math
export const gridEdge=mobile=>mobile?176:284
// A smooth band of full DEM samples surrounds the walker. The former
// power curve stretched even the first kilometre of the valley walls.
export function alpineAxis(close,mobile){
 const edge=gridEdge(mobile),axis=new Float32Array(2*edge+1)
 const near=mobile?24:40,ramp=mobile?16:24
 const step=mobile?55:34
 const shoulder=mobile?78:126
 const mid=i=>{
   const u=max(0,i-near),t=min(ramp,u)
   const inner=close?3*i+(step-3)*(t*t/(2*ramp)+u-t):step*i
   const r=max(0,i-shoulder),h=mobile?32:52,m=min(r,h)
   return inner+(mobile?69:43)*(m*m/(2*h)+r-m)
 }
 const outer=120000-mid(edge)
 for(let i=1;i<=edge;i++){
   // Keep the summit grid dense out to 12 km and ease off the growth
   // near the horizon so the last row doesn't span a whole mountain.
   const t=(i/edge)**39
   const radius=mid(i)+outer*t/(.44+.56*t)
   axis[edge+i]=radius;axis[edge-i]=-radius
 }
 return axis
}
// Move a sample to the measured summit, without altering its elevation.
// Spread the horizontal correction to keep the triangles well conditioned.
export function lockCrest(axis,target){
 if(abs(target)<450||abs(target)>14200)return
 let j=1
 while(axis[j]<target)j++
 if(abs(axis[j-1]-target)<abs(axis[j]-target))j--
 const delta=target-axis[j]
 for(let k=-2;k<=2;k++)axis[j+k]+=delta*(1-abs(k)/3)
}
export function alignSummits(ref,tiles,x,z){
 const crests=[]
 for(const s of regions){
   if(!s.alt)continue
   const [dx,dz]=offset(ref,s.lon,s.lat)
   if(max(abs(dx),abs(dz))>14000)continue
   const [a,b]=mercator(s.lon,s.lat,12)
   let top=-Infinity,ix,iz
   for(let j=floor(256*b)-6;j<=floor(256*b)+6;j++)for(let i=floor(256*a)-6;i<=floor(256*a)+6;i++){
     const tile=tiles.get('12/'+(i>>8)+'/'+(j>>8))
     const h=tile?.[(j&255)*256+(i&255)]
     if(h>top){top=h;ix=i;iz=j}
   }
   if(!Number.isFinite(top))continue
   const lon=((ix+.5)/(256*4096))*360-180
   const lat=Math.atan(Math.sinh(Math.PI*(1-2*(iz+.5)/(256*4096))))*180/Math.PI
   crests.push({top,point:offset(ref,lon,lat)})
 }
 const used=[[],[]]
 for(const c of crests.sort((a,b)=>b.top-a.top))c.point.forEach((p,i)=>{
   if(!used[i].some(a=>abs(p-a)<480)){
     lockCrest(i?z:x,p);used[i].push(p)
   }
 })
}
