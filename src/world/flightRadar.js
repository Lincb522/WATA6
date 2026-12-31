import {surveyFor,cityVectors} from './citySurvey.js'
// Sample a small north-up ground plate. Rotations and short movements do
// not force another DEM traversal. Keep all route points geographical so
// a physics-origin change never breaks the displayed flight history.
import {viewport} from '../viewport.js'
import {origin,offset,home} from './geoid.js'
import {roads} from './geo.js'
import {cities} from './continent.js'
import {causewayRoute} from './causeway.js'
import {urbanForm} from './urbanForm.js'
import {forNearby} from './roadGraph.js'
import {cityChannel} from './riverBend.js'
import {mesaRoute} from './mesaPark.js'
import {mesaSite} from './continent.js'

const {min,max,PI,sin,cos,round,hypot,abs}=Math
const N=52
let plate
function relief(high,w,radius){
 const newPlate=!plate||plate.ref!==high.ref||plate.version!==high.version||
   hypot(w.x-plate.x,w.z-plate.z)>radius*.18||plate.r!==radius
 if(newPlate){
   const tile=plate?.tile||document.createElement('canvas')
   tile.width=tile.height=N
   const c=tile.getContext('2d'),im=c.createImageData(N,N),step=radius*2/N
   const samples=new Float32Array(N*N)
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){
     const k=j*N+i,y=samples[k]=high.ground(w.x+(i+.5-N/2)*step,w.z+(j+.5-N/2)*step)
     const color=y< -16?[18,46,82]:y<0?[27,78,107]:y<120?[48,89,83]:
       y<720?[68,107,82]:y<1600?[86,112,85]:y<3200?[117,119,91]:
       y<4400?[145,126,105]:y<5400?[139,144,151]:[195,202,211]
     const gain=min(1.39,max(.57,1+1.15*((i?y-samples[k-1]:0)+(j?y-samples[k-N]:0))/step))
     for(let u=0;u<3;u++)im.data[4*k+u]=gain*color[u]
     im.data[4*k+3]=255
   }
   c.putImageData(im,0,0)
   plate={tile,x:w.x,z:w.z,r:radius,ref:high.ref,version:high.version}
 }
 return plate
}

export function flightRadar(high,d){
 const radar=document.getElementById('radar'),r=viewport.rect(radar)
 if(!r.width||!r.height)return
 const scale=min(2,devicePixelRatio||1),width=round(scale*r.width),height=round(scale*r.height)
 if(radar.width!==width||radar.height!==height){radar.width=width;radar.height=height}
 const g=radar.getContext('2d'),w=d.world,flight=high.flight,loc=high.pos(w),ref=origin(loc.lon,loc.lat)
 const alt=w.y-high.ground(w.x,w.z),reach=alt>1750?18000:alt>740?9200:alt>210?5900:3200
 const step=reach/(r.width*.66),heading=w.a,plan=d.navigator||flight?.destination
 const C=r.width*.5,D=r.height*.60
 const gps=p=>offset(ref,p.lon,p.lat)
 function line(c,k){g.strokeStyle=c;g.lineWidth=step*k;g.stroke()}
 function path(points){g.beginPath();for(const p of points)g.lineTo(...p)}
 const labels=[]
 const map=relief(high,w,reach)
 g.setTransform(scale,0,0,scale,0,0)
 g.fillStyle='#14354a';g.fillRect(0,0,r.width,r.height)
 g.save();g.translate(C,D);g.rotate(-PI/2-heading);g.scale(1/step,1/step)
 g.drawImage(map.tile,map.x-w.x-reach,map.z-w.z-reach,2*reach,2*reach)
 g.lineJoin='round';g.lineCap='round'
 const [ox,oz]=gps(home)
 if(hypot(ox,oz)<reach+14300){
   g.save();g.translate(ox,oz)
   for(const a of roads){path(a);line('#edebd9',1.55)}
   path(causewayRoute);line('#253246',4);line('#ffbd70',2)
   for(const i of [-1270,-1040]){
     path([[-1350,i],[1480,i]]);line('#162738',3.5);line('#d4ecff',1)
   }
   if(hypot(ox,oz)<reach)labels.push(['群岛',ox,oz])
   g.restore()
 }
 const [mx,mz]=gps(mesaSite)
 if(hypot(mx,mz)<reach+1900){g.save();g.translate(mx,mz);path(mesaRoute);line('#fff2da',2);g.restore()}
 g.beginPath()
 forNearby(ref,reach+1300,b=>{
   const a=b.road
   for(let i=b.i;i<=b.end;i++){
     const x=(a.lon[i]-ref.lon)*ref.east,z=(ref.lat-a.lat[i])*ref.north
     if(i===b.i)g.moveTo(x,z)
     else g.lineTo(x,z)
   }
 })
 line('#142033d1',3.6);line('#e9d296',1.55)
 for(const city of cities){
   const [x,z]=gps(city)
   if(hypot(x,z)>reach+2500)continue
   g.save();g.translate(x,z)
   const survey=high.airSurvey===city&&surveyFor(city)
   if(survey){
     const {water,roads,parks}=cityVectors(survey)
     g.fillStyle='#234938';g.fill(parks)
     g.fillStyle='#176589';g.fill(water,'evenodd')
     for(let i=2;i>=0;i--){
       g.strokeStyle=['#e0b978','#ced0b2','#a7aec4'][i]
       g.lineWidth=step*(1-i*.32);g.stroke(roads[i])
     }
   }else{
   const form=urbanForm(city)
   g.beginPath();form.fill(g);g.fillStyle='#303b55';g.fill();cityChannel(g,city)
   if(reach<4500){g.beginPath();form.stroke(g,false);line('#627687',.65)}
   g.beginPath();form.stroke(g,true);line('#d4ddd1',1.02)
   }
   path([[-1570,-1970],[1570,-1970]]);line('#101629',4);line('#ffdb8c',1.4)
   g.restore();labels.push([city.name,x,z])
 }
 if(flight?.trail?.length){
   g.beginPath()
   const pts=flight.trail
   for(let i=max(0,pts.length-300);i<pts.length;i++)g.lineTo(...gps(pts[i]))
   g.lineTo(0,0);line('#102032',4);line('#69f6d5',2.15)
 }
 if(plan){
   path([[0,0],gps(plan)]);line('#36182a',3.7)
   g.setLineDash([5*step,3*step]);line('#ff76ae',2.35);g.setLineDash([])
 }
 g.restore()
 g.save();g.translate(C,D)
 g.font='bold '+(r.width<120?8:10)+'px system-ui';g.textAlign='center'
 for(const [name,a,b] of labels){
   const x=(b*cos(heading)-a*sin(heading))/step,y=(-a*cos(heading)-b*sin(heading))/step
   if(abs(x)>C-12||y< -D+9||y>r.height-D-8)continue
   const top=y+(y>0||y< -D+16?10:-8)
   g.lineWidth=3;g.strokeStyle='#0a1427';g.strokeText(name,x,top)
   g.fillStyle='#f8f9ff';g.fillText(name,x,top)
 }
 g.beginPath();g.arc(0,0,r.height*.39,0,PI*2)
 g.strokeStyle='#efffff52';g.lineWidth=.8;g.stroke()
 g.fillStyle='white';g.fillText('N',-cos(heading)*r.height*.37,sin(heading)*r.height*.37+2)
 g.scale(min(1,r.width/140),min(1,r.width/140))
 path([[0,-11],[2,-8],[2,-3],[10,3],[10,5],[2,3],[1,7],[4,10],[-4,10],[-1,7],[-2,3],[-10,5],[-10,3],[-2,-3],[-2,-8]])
 g.closePath();g.strokeStyle='#10122a';g.lineJoin='round';g.lineWidth=3;g.stroke();g.fillStyle='#f9fcff';g.fill();g.restore()
 g.font='bold 9px system-ui'
 const metres=reach>10000?5000:reach>4000?2000:1000
 const y=r.height-5
 g.fillStyle='#f0f8ff';g.fillRect(5,y,metres/step,1.5)
 g.fillText(metres/1000+' km',8+metres/step,y+1)
 radar.dataset.range=String(reach)
}
