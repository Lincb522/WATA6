// A WGS84 local east/south tangent grid in metres, rebased before single
// precision collision and rendering coordinates become significant.
const {sin,cos,PI,floor,min,max,abs}=Math
const rad=PI/180,e2=.0066943799901413165
export const northCamp={id:'camp',name:'珠峰北坡营地',lon:86.865635,lat:28.069708,a:.992,land:true}
export const regions=[
  ["everest","珠穆朗玛峰",86.92521,27.98806,4.468043,6200,8250],
  ["k2","乔戈里峰",76.51333,35.88168,3.700098,7500,8070],
  ["kangchenjunga","干城章嘉峰",88.14748,27.70301,1.745329,6900,7870],
  ["lhotse","洛子峰",86.9325,27.96199,2.86234,6900,7930],
  ["makalu","马卡鲁峰",87.08844,27.89144,4.328417,6200,7750],
  ["chooyu","卓奥友峰",86.65963,28.09675,4.642576,6200,7670],
  ["dhaulagiri","道拉吉里峰",83.48949,28.69761,5.934119,7500,7640],
  ["manaslu","马纳斯鲁峰",84.55973,28.54998,2.408554,6200,7540],
  ["nanga","南迦帕尔巴特峰",74.58954,35.23846,3.316126,6200,7560],
  ["annapurna","安纳普尔纳Ⅰ峰",83.81992,28.59581,3.874631,6900,7420],
  ["gasherbrum1","加舒尔布鲁木Ⅰ峰",76.69762,35.72468,2.199115,6200,7470],
  ["broad","布洛阿特峰",76.56556,35.81369,2.583087,6200,7480],
  ["gasherbrum2","加舒尔布鲁木Ⅱ峰",76.65327,35.75773,0.977384,6200,7450],
  ["shishapangma","希夏邦马峰",85.78207,28.35176,1.954769,7500,7420],
  ["kailash","冈仁波齐",81.3119,31.0675,0.349066,6200,5960],
  ["namcha","南迦巴瓦峰",95.06521,29.63915,1.884956,7500,6820],
  ["gongga","贡嘎山",101.87904,29.59478,6.248279,6200,6940],
 ['namtso','纳木错',90.60,30.72,.72,9800],
 ['lhasa','拉萨河谷',91.13,29.65,1.48,8700]
].map(([id,name,lon,lat,bearing,distance,alt])=>({id,name,lon,lat,bearing,distance,alt}))
export const inSurvey=(lon,lat)=>lon>=67&&lon<=136&&lat>=18&&lat<=54
export function origin(lon,lat,x=0,z=0){
 const q=1-e2*sin(lat*rad)**2,r=6378137*rad/Math.sqrt(q)
 return {lon,lat,x,z,east:r*cos(lat*rad),north:r*(1-e2)/q,dn:.75*e2*sin(2*lat*rad)*rad/q}
}
export function coordinates(o,x,z){
 const dy=(o.z-z)/o.north
 return {lon:o.lon+(x-o.x)/o.east,lat:o.lat+dy/(1+dy*o.dn)}
}
export const offset=(o,lon,lat)=>[o.x+(lon-o.lon)*o.east,o.z-(lat-o.lat)*o.north*(1+(lat-o.lat)*o.dn)]
export const home=origin(86.9253,24.955)
export function plateauRoute(){
 let ref=home
 function reset(site){
   ref=site?origin(site.lon,site.lat,18000,-18000):home
   return ref
 }
 const coords=w=>coordinates(ref,w.x,w.z)
 function update(w){
   const p=coords(w)
   const [x,z]=offset(home,p.lon,p.lat)
   const span=Math.max(abs(x),abs(z))
   w.highland=abs(z)>4150||abs(x)>5100||ref!==home
   // The rig, mounted vehicle, heading, velocity, controls and game clock
   // stay live. Rebase together, so the distance to a parked car is stable.
   const back=ref!==home&&span<7700
   const shift=back||(ref===home?span>9100:
     Math.hypot(w.x-ref.x,w.z-ref.z)>5000)
   if(!shift)return
   const old=ref
   if(back)reset()
   else reset(p)
   for(const a of [w,w.park])if(a){
     const geo=coordinates(old,a.x,a.z)
     const [nx,nz]=offset(ref,geo.lon,geo.lat)
     if(a.doorX!=null){a.doorX+=nx-a.x;a.doorZ+=nz-a.z}
     a.x=nx;a.z=nz
   }
   return true
 }
 return {update,coords,reset,get ref(){return ref}}
}
export function mercator(lon,lat,z){
 const n=2**z
 return [(lon+180)/360*n,(1-Math.asinh(Math.tan(lat*rad))/PI)*.5*n]
}
export const decodeHeight=(r,g,b)=>r*256+g+b/256-32768
export function readGrid(a,x,y){
 x=max(0,min(254.999999,x));y=max(0,min(254.999999,y))
 const i=floor(x),j=floor(y),p=j*256+i,fx=x-i,fy=y-j
 return (a[p]*(1-fx)+a[p+1]*fx)*(1-fy)+(a[p+256]*(1-fx)+a[p+257]*fx)*fy
}
// Pixel centres lie half a cell inside a tile. Interpolate across the
// neighbouring row and column, including the diagonal at four-way joins.
function borderHeight(tiles,k,a,b,grid,i,j){
 const dx=i<0?-1:i>255?1:0,dy=j<0?-1:j>255?1:0
 const u=abs(i-(dx<0?0:255)),v=abs(j-(dy<0?0:255))
 const h=readGrid(grid,i,j)
 const side=dx&&tiles.get(k+'/'+(a+dx)+'/'+b)
 const row=dy&&tiles.get(k+'/'+a+'/'+(b+dy))
 const ix=dx<0?255:0,iy=dy<0?255:0
 const across=side?h+(readGrid(side,ix,j)-h)*u:h
 if(!row)return across
 let next=readGrid(row,i,iy)
 const corner=side&&tiles.get(k+'/'+(a+dx)+'/'+(b+dy))
 if(corner)next+=(corner[iy*256+ix]-next)*u
 return across+(next-across)*v
}
export function sampleDEM(tiles,lon,lat,level=12){
 const [u,v]=mercator(lon,lat,level)
 let blend=0,rest=1
 for(let k=level,x=u,y=v;k>=6;k--,x*=.5,y*=.5){
   const a=floor(x),b=floor(y),grid=tiles.get(k+'/'+a+'/'+b)
   if(!grid)continue
   const i=(x-a)*256-.5,j=(y-b)*256-.5
   const h=i<0||j<0||i>255||j>255?borderHeight(tiles,k,a,b,grid,i,j):readGrid(grid,i,j)
   // Feather only where a neighbouring tile has not arrived. A loaded
   // shared edge always keeps its full resolution.
   let opacity=1
   if(k>6){
     if(i<6&&!tiles.has(k+'/'+(a-1)+'/'+b))opacity=min(opacity,max(.001,i/6))
     if(i>249&&!tiles.has(k+'/'+(a+1)+'/'+b))opacity=min(opacity,max(.001,(255-i)/6))
     if(j<6&&!tiles.has(k+'/'+a+'/'+(b-1)))opacity=min(opacity,max(.001,j/6))
     if(j>249&&!tiles.has(k+'/'+a+'/'+(b+1)))opacity=min(opacity,max(.001,(255-j)/6))
   }
   blend+=rest*h*opacity
   if(opacity>=1)return blend
   rest*=1-opacity
 }
 return rest<1?blend/(1-rest):NaN
}
export function viewSite(site){
 if(!site.distance)return {...site,a:site.a??0}
 const {lon,lat,bearing:a,distance:r}=site,ref=origin(lon,lat)
 return {...coordinates(ref,r*sin(a),-r*cos(a)),a:a+PI/2}
}

// Find a staging point near a pin without flattening a ridge or moving the
// waypoint. Score a vehicle footprint, both dismounts and a short approach.
export function foothold(site,height){
 const ref=origin(site.lon,site.lat)
 let best,cost=Infinity
 const sample=(x,z)=>{
   const p=coordinates(ref,x,z)
   return inSurvey(p.lon,p.lat)?height(p.lon,p.lat):NaN
 }
 const levels=[0,55,125,230,385,560,840,1150,1560,2130,2890,3740,4810,6110,8070,9850]
 for(const r of levels){
   if(cost<r/1900)break
   const count=r?Math.min(138,24+Math.floor(r/38)):1
   for(let i=0;i<count;i++){
     const t=2*PI*(i/count+r*.00071),x=r*cos(t),z=r*sin(t)
     const h=sample(x,z)
     // Choose valley floors over isolated ledges and summit plateaux.
     if(!(h>0&&h<=5650))continue
     let grade=0
     for(const span of [4,22]){
       for(const s of [-span,span]){
         grade=max(grade,abs(sample(x+s,z)-h)/span,abs(sample(x,z+s)-h)/span)
       }
       if(grade>.245)break
     }
     if(!(grade<.245))continue
     const a=r?Math.atan2(-z,-x):site.a??0
     const exit=abs(sample(x+32*cos(a),z+32*sin(a))-h)/32
     if(!(exit<.41))continue
     let obscured=0
     if(r>550){
       const endpoint=sample(0,0)
       for(let j=1;j<10;j++){
         const f=j/10
         const ridge=sample(x*(1-f),z*(1-f))
         obscured=max(obscured,(ridge-h-f*(endpoint-h))/r)
       }
     }
     const c=grade*4.9+exit*1.1+r/1900+min(1.8,obscured*8)
     if(c<cost){
       best={...coordinates(ref,x,z),a,range:r}
       cost=c
     }
   }
 }
 return best
}
