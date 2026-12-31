// Local chart of the LOLA reference sphere, metre units, east / south axes.
// Rebase on long treks so polar crossings never hit a longitude clamp.
export const radius=1737400
const {sin,cos,atan2,hypot,PI,floor,sqrt,abs,min,max}=Math
const deg=PI/180
export const landings=[
 ['静海',23.47,.67],['第谷坑',-11.36,-43.31],['哥白尼坑',-20.08,9.62],
 ['南极',-15,-89.82],['背面 · 冯卡门坑',177.59,-45.46],['雨海',-15.6,33.1]
]
let data,W,H
export function bindHeights(pixels,width,height){
 data=pixels;W=width;H=height
}
export function elevation(u,v){
 if(!data)return 0
 const a=(u-floor(u))*W-.5,b=max(0,min(H-1.001,v*H-.5))
 const x=floor(a),y=floor(b),fx=a-x,fy=b-y
 const j=y*W+(x<0?W-1:x),k=x===W-1?j+1-W:j+1
 const top=data[j]+fx*(data[k]-data[j]),low=data[j+W]+fx*(data[k+W]-data[j+W])
 // LOLA 16-bit unsigned half metres, resampled to 8-bit.
 return (top+(low-top)*fy)*128.5-10000
}
export function touchdown(index=0,coords){
 const [name,lng,lat]=coords||landings[index]
 const a=lng*deg,b=lat*deg,c=cos(a),s=sin(a),q=cos(b),r=sin(b)
 return {name,lng,lat,x:0,z:0,yaw:0,site:index,
   nx:c*q,ny:r,nz:-s*q,ex:-s,ez:-c,sx:c*r,sy:-q,sz:-s*r}
}
export function coordinates(g,x=g.x,z=g.z){
 const X=g.nx*radius+g.ex*x+g.sx*z,Y=g.ny*radius+g.sy*z,Z=g.nz*radius+g.ez*x+g.sz*z
 return [atan2(-Z,X)/deg,atan2(Y,hypot(X,Z))/deg]
}
function random(i,j){
 let n=Math.imul(i,374761393)+Math.imul(j,668265263)
 n=Math.imul(n^(n>>>13),1274126177)
 return ((n^(n>>>16))>>>0)/4294967296
}
function grain(x,z){
 const i=floor(x),j=floor(z),a=x-i,b=z-j,u=a*a*(3-2*a),v=b*b*(3-2*b)
 return (random(i,j)*(1-u)+random(i+1,j)*u)*(1-v)+(random(i,j+1)*(1-u)+random(i+1,j+1)*u)*v-.5
}
function impact(x,z,tile){
 const a=x/tile,b=z/tile,i=floor(a),j=floor(b)
 const size=.051+.29*random(i+69,j)**2
 const dx=a-i-.35-.3*random(i,j),dz=b-j-.35-.3*random(i,j+41)
 const q=(dx*dx+dz*dz)/(size*size)
 if(q>2.1)return 0
 const t=q-1
 return tile*size*(.065/(1+t*t*14)-.221*max(0,1-q)**2+.058*max(0,1-8*q))
}
export function surface(g,x,z,step=0){
 const X=g.nx*radius+g.ex*x+g.sx*z,Y=g.ny*radius+g.sy*z,Z=g.nz*radius+g.ez*x+g.sz*z
 const u=.5+atan2(-Z,X)/(2*PI),v=.5-atan2(Y,sqrt(X*X+Z*Z))/PI
 const base=elevation(u,v)-elevation(g.lng/360+.5,.5-g.lat/180)
 // Subpixel rocks and craters supplement the orbital data. Planet-centred
 // coordinates keep the noise continuous across the longitude wrap.
 const ax=X*.87-Y*.36+Z*.31,az=Y*.73+Z*.66-X*.36
 let h=base*.68-(x*x+z*z)/(2*radius)+grain(ax/651,az/651)*73+impact(ax,az,915)
 if(step<126)h+=grain(ax/166,az/166)*19+impact(ax,az,253)
 if(step<34)h+=grain(ax/34,az/34)*3.17+impact(ax,az,59)
 if(step<9)h+=grain(ax/8,az/8)*.6+impact(ax,az,13)
 if(step<2.1)h+=grain(ax/1.76,az/1.76)*.126+impact(ax,az,3.25)
 if(step<1)h+=grain(ax/.44,az/.44)*.045
 return h
}
export function wander(g,metres,turn){
 const yaw=g.yaw+turn*.5
 g.x+=cos(yaw)*metres;g.z+=sin(yaw)*metres;g.yaw+=turn
 if(g.x*g.x+g.z*g.z<12000**2)return
 const [lng,lat]=coordinates(g),future=coordinates(g,g.x+cos(g.yaw)*5,g.z+sin(g.yaw)*5)
 const dl=(future[0]-lng)*deg,b=lat*deg,k=future[1]*deg
 const north=cos(b)*sin(k)-sin(b)*cos(k)*cos(dl)
 Object.assign(g,touchdown(-1,[g.name,lng,lat]),{yaw:atan2(-north,sin(dl)*cos(k))})
}
export function rideHeight(g,length,width){
 const c=cos(g.yaw),s=sin(g.yaw),l=length*.326,w=width*.365
 const sample=(a,b)=>surface(g,g.x+c*a-s*b,g.z+s*a+c*b)
 const lf=sample(l,-w),rf=sample(l,w),lr=sample(-l,-w),rr=sample(-l,w)
 const center=sample(0,0)
 return [max(center-.035,(lf+rf+lr+rr)*.25)+.017,
   Math.atan((lf+rf-lr-rr)/(l*4)),Math.atan((lf+lr-rf-rr)/(w*4))]
}
