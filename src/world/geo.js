// Metres. +X east, +Z south, +Y up. This is the shared survey for the
// renderer, the route planner, terrain contacts and the chart.
import {vent,overlook,basaltHeight} from '../caldera.js'
export const hubs=[
 {id:'village',x:-600,z:0,name:'蔚蓝小镇',tag:'01',kind:'车库'},
 {id:'port',x:-160,z:0,name:'白帆港',tag:'02',kind:'码头'},
 {id:'airfield',x:450,z:-880,name:'海风机场',tag:'03',kind:'机库'},
 {id:'lighthouse',x:770,z:985,name:'南岬灯塔',tag:'04',kind:'渡口'},
 {id:'observatory',x:-1250,z:-730,name:'星海天文台',tag:'05',kind:'观测点'},
 {id:'wind',x:1430,z:-630,name:'东岭风场',tag:'06',kind:'观测点'},
 {id:'arch',x:-1180,z:0,name:'金岩拱门',tag:'07',kind:'观测点'},
 overlook
]
export const crossings=[-643,-586,-405,-179,-141]
export const roads=[
 [[-1500,0],[-1180,0],[-600,0],[-160,0],[450,0],[770,0],[1560,0]],
 [[-1500,0],[-1550,-65],[-1590,-280],[-1460,-455],[-1470,-604],[-1250,-730],[-942,-750],[-800,-620],[-610,-555],[-315,-674],[0,-660],[450,-880]],
 [[-160,0],[-160,-180],[-388,-336],[-455,-481],[-610,-555]],
 [[450,0],[450,-350],[450,-880],[450,-1040]],
 [[1560,0],[1620,-104],[1650,-310],[1430,-630],[1220,-740],[865,-680],[450,-880]],
 [[770,0],[770,985],[770,1120],[889,1240],[overlook.x,overlook.z],[1180,1255],[1310,1100],[1296,962],[1090,885],[885,885],[770,985]],
 [[450,-350],[720,-252],[1030,-314],[1200,-464],[1430,-630]],
 [[-1180,0],[-1200,-312],[-1070,-492],[-1250,-730]]
]
export const runway=(x,z)=>(x>=-685&&x<=1540&&Math.abs(z+1040)<40)||(x>=-1450&&x<=1520&&Math.abs(z+1270)<30)
// Surface offsets are separate from runway(), which includes a clearway for
// approach and touchdown logic. Pavements include tyre clearance for paint.
export const taxiLinks=[-590,-343,47,450,855,1220,1440]
export function airPavement(x,z){
 if(z<= -1080){
   if(x>=-1450&&x<=1520&&Math.abs(z+1270)<=27)return .108
   if(x>=-1344&&x<=701&&Math.abs(z+1194)<=13)return .089
   if(z> -1243&&z< -1207&&((x>=-1344&&x<=-1290)||(x>=647&&x<=701)))return .09
   if(x>=-255&&x<=495&&z>=-1186)return .079
   return 0
 }
 // A11 arrivals hardstand and the screened transfer walk to T1.
 if(x>=700&&x<=815&&z>=-988&&z<=-881||x>=662&&x<700&&z>=-904&&z<=-881)return .078
 if(x>=-650&&x<=1500&&z>=-1071&&z< -1064)return .066
 if(z< -1064||z> -890||x< -650||x>1500)return 0
 if(z<= -1016)return .108
 if(z<= -999.6){
   const width=z< -1013.7?13+(-1013.7-z)*4/2.3:z< -1010?11+(-1010-z)*2/3.7:11.4
   for(const u of taxiLinks)if(Math.abs(x-u)<=Math.max(width,u>=855?15:11.4))return .093
 }
 if(z<= -1009&&(z< -1014||x< -631||x>1481))return .066
 if(x>=-631&&x<=1481&&Math.abs(z+1001)<=13)return Math.abs(z+1001)<=9.75?.089:.087
 if(x>=220&&x<=700&&z>=-1000&&z<=-904)return .079
 if(z>=-992&&z<=-908&&((x>=-520&&x<=-291)||(x>=815&&x<=1188)))return .076
 if(x>=-172&&x<=-56&&z>=-986)return .081
 if(x>=-122.5&&x<=-101.5&&z>=-988.5&&z<=-985.5)return .079
 return 0
}
export const bridge=(x,z)=>z>0&&z<900&&Math.abs(x-770)<6.6
const segments=roads.flatMap(r=>r.slice(1).map(([x,z],i)=>{
 const [a,b]=r[i],dx=x-a,dz=z-b
 return {a,b,dx,dz,inv:1/(dx*dx+dz*dz),minX:Math.min(x,a),maxX:Math.max(x,a),minZ:Math.min(b,z),maxZ:Math.max(b,z)}
}))
export function roadDistance(x,z,cutoff=Infinity){
 let near=cutoff*cutoff
 for(const s of segments){
   if(x<s.minX-cutoff||x>s.maxX+cutoff||z<s.minZ-cutoff||z>s.maxZ+cutoff)continue
   const u=x-s.a,v=z-s.b,f=Math.max(0,Math.min(1,(u*s.dx+v*s.dz)*s.inv))
   const d=(u-f*s.dx)**2+(v-f*s.dz)**2
   if(d<near){near=d;cutoff=Math.sqrt(d)}
 }
 return Math.sqrt(near)
}
const flat=(x,z)=>Math.min(
 Math.max(-740-x,x+82,-92-z,z-10),
 Math.max(-708-x,x-1550,-1115-z,z+838),
 Math.max(-1500-x,x-1560,-1332-z,z+984),
 ...hubs.map(h=>h===overlook?Infinity:Math.hypot(h.x-x,h.z-z)-(h.id==='lighthouse'?80:h.id==='port'?20:68)))
export function reserved(x,z){
 return (x>=-1870&&x<=1870&&z>=-1332&&z<=-980)||(x>=-735&&x<=-85&&z<=-6&&z>=-85)||(x>=-245&&x<=-85&&z>=-80&&z<=95)||
 (x>=-708&&x<=1550&&z>=-1115&&z<=-838)||hubs.some(h=>h!==overlook&&h.id!=='village'&&h.id!=='port'&&Math.hypot(h.x-x,h.z-z)<(h.id==='lighthouse'?80:68))
}
const {sin,cos,exp}=Math
function fade(l,r,n){const t=Math.max(0,Math.min(1,(n-l)/(r-l)));return t*t*(3-2*t)}
function peak(x,z,r){return exp(-(x*x+z*z)/(r*r))}
export const islets=[[1040,1100,480,362,92],[-1240,1510,302,186,155],[-2340,-200,205,420,327],[2370,825,324,485,285],[3030,-1760,470,700,635],[-570,2440,195,157,94],[1920,2120,220,294,242],[-2310,2300,630,482,372],[-1660,-2250,502,292,223],[-75,-2330,602,232,156],[1690,-2150,335,274,188],[2840,2230,506,392,247],[523,2650,387,224,118],[-2955,946,322,461,309]]
export function heightAt(x,z){
 const rough=sin(.023*x+.013*z)*cos(.017*z-.004*x)+.36*sin(x*.051+z*.028)+.18*cos(.117*x-.062*z)
 let land=-90
 if(Math.abs(x)<2220&&z<80&&z> -2070){
   const south=22+fade(0,235,Math.max(-730-x,x+85))*(10+10*sin(.021*x)+5*rough)+3*sin(x*.026)
   const shore=Math.min(south-z,1850-Math.abs(x)+40*sin(z*.012)+22*rough,z+1660+112*cos(x*.006)+63*rough)
   const ridge=36+320*peak(x+861,z+1186,290)+237*peak(x-81,z+1410,310)+220*peak(x-1150,z+1390,380)+105*peak(x+881,z+345,156)+81*peak(x-153,z+421,186)+98*peak(x-1127,z+457,224)
   land=shore<0?Math.max(-82,shore*.70):fade(5,273,shore)*ridge*(.84+.14*rough+.15*sin(x*.014-z*.012))
 }
 for(const [a,b,w,h,amp] of islets){
   if(Math.abs(x-a)>w*1.6||Math.abs(z-b)>h*1.6)continue
   const s=1-Math.hypot((x-a)/w,(z-b)/h)+.038*rough
   land=Math.max(land,s<0?s*160:amp*s*(.87+.14*rough))
 }
 if(land<=0)return land
 const f=Math.min(flat(x,z)+14,roadDistance(x,z,287))
 const terrain=land*fade(10,282,f)
 if(Math.abs(x-vent.x)<194&&Math.abs(z-vent.z)<194)return basaltHeight(z-vent.z,vent.x-x,terrain)*fade(16,39,f)
 // Protect the approach over the coast and outlying islands, with a
 // graduated lateral transition into the mountain slopes.
 const offset=Math.min(Math.abs(z+1270),Math.abs(z+1040))
 if(offset>=255)return terrain
 const range=Math.max(0,-1450-x,x-1520)
 return Math.min(terrain,4+.035*range+terrain*fade(58,255,offset))
}
export function ground(x,z){return bridge(x,z)?0:heightAt(x,z)}
