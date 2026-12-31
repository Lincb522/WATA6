// Select scenic starts offline. A north-clockwise bearing points from
// summit to camera; the player then looks directly towards the summit.
// Usage: node tools/plateau-views.mjs > /tmp/wata-views.json
import {readFile} from 'node:fs/promises'
import {peaks,xAt,yAt,key,out,decode} from './plateau-dem.mjs'
import {origin,viewSite} from '../src/world/geoid.js'

const {cos,sin,abs,floor,round,min,max,atan,hypot,PI}=Math
const degree=PI/180
const extra=[
  ['kailash','冈仁波齐',81.3119,31.0675],['namcha','南迦巴瓦峰',95.06521,29.63915],
  ['gongga','贡嘎山',101.87904,29.59478]
]
async function scene(lon,lat){
  // Five-by-five region of 1-arcsecond source tiles in a local metre frame.
  const z=12,n=5*256,h=new Float32Array(n*n),x=xAt(lon,z),y=yAt(lat,z)
  const l=floor(x)-2,t=floor(y)-2
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const a=decode(await readFile(out+key(l+i,t+j,z)+'.png'))
    for(let k=0;k<256;k++)h.set(a.subarray(256*k,256*k+256),n*(256*j+k)+i*256)
  }
  const op=origin(lon,lat),unit=360/(2**z*256)
  const dx=unit*op.east,dy=unit*op.north*cos(lat*degree),cx=(x-l)*256-.5,cy=(y-t)*256-.5
  function at(u,v){
    const a=round(cx+u/dx),b=round(cy+v/dy)
    if(a<0||b<0||a>=n||b>=n)return -10000
    return h[b*n+a]
  }
  // Use the local DEM maximum for the eye height, not the surveyed summit
  // height. The raster can displace a narrow crest by one or more cells.
  let crest=-1
  for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
    if(hypot(i,j)<=9)crest=max(crest,at(dx*i,dy*j))
  }
  const eye=round((crest-500)/10)*10
  function ray(ax,az,a,stop){
    const u=cos(a),v=sin(a)
    let slope=-99
    for(let d=20;d<=stop;d+=25)slope=max(slope,(at(ax+u*d,az+v*d)-eye)/d)
    return atan(slope)/degree
  }
  function survey(bearing,distance){
    const a=bearing+PI/2,px=distance*sin(bearing),pz=-distance*cos(bearing)
    let nearest=Infinity
    for(let d=-150;d<2100;d+=40)for(let offset=-120;offset<=120;offset+=40)
      nearest=min(nearest,eye-at(px+d*cos(a)-offset*sin(a),pz+d*sin(a)+offset*cos(a)))
    if(nearest<540)return
    const theta=atan((crest-eye)/distance)/degree
    const visible=theta-ray(px,pz,a,distance-1100)
    if(visible<2.1)return
    const centre=ray(px,pz,a,distance+280)
    if(theta-centre>1.55)return
    const miss=ray(px,pz,a,distance-290)
    if(miss>centre-.3)return
    let ridges=0,dip=0,diff=0
    for(const angle of [8,14,21,29]){
      const left=ray(px,pz,a-angle*degree,distance+10000)
      const right=ray(px,pz,a+angle*degree,distance+10000)
      ridges+=min(10,centre-max(left,right))
      diff+=abs(left-right)
      dip+=max(0,centre-min(left,right)-16)
    }
    const score=min(visible,16)*.6+ridges*.84-dip-.13*diff
      -.0015*abs(distance-7450)-.0005*abs(nearest-2050)
    return {score,bearing:+bearing.toFixed(6),distance,eye,nearest,crest,visible}
  }
  let best
  for(let i=0;i<180;i++)for(const r of [6200,6900,7500,8200,8900,9500]){
    const q=survey(i*degree*2,r)
    if(q&&(!best||q.score>best.score))best=q
  }
  return best
}
const result=[]
for(const [id,name,lon,lat] of [...peaks,...extra]){
  const q=await scene(lon,lat)
  if(!q){console.error('No visible ray:',id); continue}
  const {bearing,distance,eye}=q
  const camera=viewSite({lon,lat,bearing,distance})
  console.error(id,'camera',camera.lon.toFixed(5),camera.lat.toFixed(5),'eye',eye,'crest',q.crest,'clearance',q.nearest,'visible',q.visible.toFixed(1))
  result.push([id,name,lon,lat,bearing,distance,eye])
}
console.log('[\n'+result.map(a=>'  '+JSON.stringify(a)).join(',\n')+'\n]')
