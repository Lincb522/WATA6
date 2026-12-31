// Local artistic shorelines in district metres. The wet footprint is shared by
// the parcel mask, relief, the street map and the rendered shoreline.
const {sin,cos,abs,max,min,PI,sqrt}=Math
const shapes={
 shanghai:[1070,256,201,1.04, .28],wuhan:[1110,213,292,.78,-.87],
 guangzhou:[980,187,171,1.15,2.61],chongqing:[1090,268,214,1.46,2.69],
 chengdu:[1070,275,76,1.06,3.79],shenzhen:[1178,135,272,.71,2.1],
 lhacity:[1190,213,192,1.06,4.1],harbin:[1010,169,276,1.03,4.24],
 hangzhou:[1070,120,225,1.28,1.48],qingdao:[1310,160,284,.63,5.68],
 kunming:[1300,90,282,.59,4.43],valley1:[1270,83,145,1.01,.4],
 valley3:[1210,126,176,1.3,.42],city:[1220,84,132,1.38,.26]
}
export const bankProfile=site=>shapes[site.id]
export const reach=3160
export function riverZ(a,x){
 const wing=min(1,max(0,(abs(x)-1250)/1620))
 return a[0]+a[1]*(sin(a[3]*x*.00194+a[4])+.24*cos(.0037*x+a[4])+.045*sin(.0091*x-a[4]))+
  wing*wing*(245+525*cos(a[4]+.00067*x))
}
export function riverHalf(a,x){
 const rim=min(1,max(0,(reach-abs(x))/630))
 return a[2]*(1+.166*sin(.0037*x+a[4])+.081*cos(.0011*x-a[4])+.062*sin(.0104*x)*sin(.0041*x)+
   .33*min(1,abs(x)/1200)*sin(.0026*x+2.1*a[4]))*sqrt(rim)
}
export function bank(site,x,z){
 const a=shapes[site.id]
 if(!a||z<210||abs(x)>reach)return Infinity
 return abs(z-riverZ(a,x))-riverHalf(a,x)
}
export function riverHeight(site,x,z,h){
 const d=bank(site,x,z)
 if(d>179)return h
 const u=min(1,max(0,(d-25)/152))
 const grade=site.level+min(0,max(-6,d*.36-1.9))
 return grade+(h-grade)*(u*u*(3-2*u))
}
export function cityChannel(g,site){
 const a=shapes[site.id]
 if(!a)return
 g.beginPath()
 for(const dir of [-1,1])for(let i=0;i<=150;i++){
   const x=(1-i/75)*reach*dir
   g.lineTo(x,riverZ(a,x)+dir*riverHalf(a,x))
 }
 g.closePath();g.fillStyle='#197789';g.fill()
}
