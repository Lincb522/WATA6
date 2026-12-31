// The main runway and its approach lights stay clear of the urban street
// grid. Ground vehicles can reach the apron through the central service road.
export function airport(b,f,l,road,obstacles,paint=b){
 const steel=0x798696,white=0xf5f2e8,yellow=0xffc846,slate=0x455467,glass=0x305169
 const z=-1970
 const solid=(x,y,Z,w,h,d)=>obstacles.push({x,y:y+h/2,z:Z,w,h,d})
 // Road finish used for asphalt, sampling the centre between tyre tracks.
 const surface=(x,Z,w,d,y=.034)=>{
   for(let i=0,n=Math.ceil(w/28);i<n;i++){
     const a=x-w/2+i*w/n,e=a+w/n
     road.face([a,y,Z+d/2],[e,y,Z+d/2],[e,y,Z-d/2],[a,y,Z-d/2],white,.336,.537,.649,.697)
   }
 }
 // Keep the full platform visible on approach, including a cleared
 // threshold extension under the approach crossbars on each end.
 b.flat(0x778653,0,.009,z,3304,651)
 for(const q of [-1,1]){
   for(let i=0;i<14;i++)b.flat(i%2?0x8a975f:0x82915b,q*(1570+24+i*48),.019,z,48,392)
   b.flat(0x8e9384,q*1596,.023,z,52,87)
   for(let i=0;i<14;i++)for(const s of [-1,1]){
     const x=q*(1572+i*3.65)
     paint.flat(0xf0bf56,x,.06,z+s*(1.15+i*1.2),3.33,1.36)
   }
   for(let i=1;i<=26;i++){
     const u=q*(1570+21*i),wide=i===7||i===14||i===21
     const count=wide?7:i<12?3:1
     for(let j=-count;j<=count;j++){
       const col=i<7&&abs(j)>1?0xfa6742:0xffefc1
       l.box(col,u,.532,z+3.17*j,1.42,.423,1.39)
     }
   }
   for(let i=0;i<4;i++){
     const x=q*1235,Z=z-54-i*5
     b.box(white,x,.08,Z,1.37,.74,1.92)
     l.box(i<2?0xf65a44:0xfff8de,x+q*.776,.61,Z,.35,.4,1.94)
   }
 }
 surface(0,z,3140,76)
 surface(0,-1862,3140,33)
 // Disjoint pavement sections stop coplanar shimmer on a long final.
 b.flat(0x9b9b94,0,.034,-1823.5,2840,44)
 for(const q of [-1,1]){
   b.flat(0x9b9b94,q*714.5,.034,-1744,1411,81)
   b.flat(0x9b9b94,q*991,.034,-1793,858,17)
 }
 const exits=[-1534,-1040,-532,0,532,1040,1534]
 let start=-1570
 for(const q of [...exits,1589.5]){
   const end=q-19.5
   b.flat(0x808f59,(start+end)/2,.03,-1905.25,end-start,53.5)
   start=q+19.5
 }
 b.flat(0x7e8e56,0,.03,-2119,3140,222)
 // Centreline, touchdown zone, threshold piano keys and distance signs.
 for(const q of [-1,1]){
   paint.flat(white,0,.067,z+q*36,3138,.91)
   paint.flat(yellow,0,.067,-1862+q*15,3138,.24)
   for(let k=0;k<8;k++)paint.flat(white,q*1544,.07,z+(k-3.5)*8.15,28,4.93)
   paint.flat(white,q*1566,.074,z,2.5,74)
   for(const s of [-1,1]){
     paint.flat(white,q*1220,.071,z+s*17.5,48,7)
     for(let j=0;j<6;j++){
       if(j===1)continue
       for(let k=0;k<3-Math.floor(j/2);k++){
         paint.flat(white,q*(1400-j*154),.074,z+s*(13+k*3.43),23,1.83)
       }
     }
   }
   const code=q<0?'09':'27'
   for(let k=0;k<2;k++){
     const glyph=({'0':'111101101101111','9':'111101111001111','2':'111001111100111','7':'111001010010010'})[code[k]]
     for(let i=0;i<15;i++)if(glyph[i]==='1'){
       paint.flat(white,q*(1490+(Math.floor(i/3)-2)*4.3),.069,z+q*(6.6-k*13.2-(i%3-1)*3.64),4.31,3.65)
     }
   }
   for(let i=-52;i<=52;i++){
     const x=30*i
     l.box(abs(i)>44?0xff6256:0xfff3cc,x,.06,z+q*39,.74,.32,.53)
     l.box(0x6fbcff,x,.06,-1862+q*16,.53,.22,.51)
     if(q<0&&abs(i)<49&&i%2===0)paint.flat(white,x,.069,z,32,.89)
   }
   for(let j=-15;j<=15;j++)l.box(0x5bff9a,q*1571,.116,z+j*2.37,.612,.21,.614)
   for(const x of [1534,1040,532,0]){
     if(x===0&&q===1)continue
     b.flat(0x51565c,q*x,.034,-1905.25,39,53.5)
     b.flat(yellow,q*x,.076,-1900,.39,76)
   }
 }
 paint.flat(yellow,0,.079,-1862,3119,.36)
 road.face([-9,.036,-1700],[-9,.036,-1784.5],[9,.036,-1784.5],[9,.036,-1700],white,.048,.001,.95,.499)
 b.flat(0x515660,-22,.032,-1793,1080,17)
 b.flat(0x9b9b94,540,.032,-1793,44,17)
 b.flat(yellow,-22,.067,-1793,1077,.24)
 const X=649
 b.ring(white,X,.03,-1776,11,6.5,47,14)
 b.ring(steel,X,47,-1776,7,15,5,14)
 b.ring(0x335774,X,52,-1776,15,17,6,14)
 b.ring(white,X,58,-1776,17,18,1.8,14)
 b.ring(steel,X,59.8,-1776,18,3,3,14)
 b.ring(steel,X,62,-1776,1,.35,13,8)
 for(let j=0;j<14;j++){
   const a=j*2*Math.PI/14,u=cos(a),v=Math.sin(a)
   b.box(steel,X+u*17.441,58.32,-1776+v*17.441,.515,2.336,.515)
   if(j%2===0)l.box(0xff502e,X+u*17.441,60.69,-1776+v*17.441,.567,.431,.567)
   const point=(r,y,s)=>[X+r*u-s*v,y,-1776+r*v+s*u]
   b.face(point(15,51,-.174),point(15,51,.174),point(17.21,58,.174),point(17.21,58,-.174),steel)
 }
 b.box(white,X,66,-1776,12.7,1.498,.917)
 b.box(0xb94e43,X,66.26,-1775.461,11.12,.697,.249)
 l.box(0xff4338,X,75,-1776,1.3,1.3,1.3)
 solid(X,0,-1776,20,62,20)
 // Floors persist when the shell hides for a visit to the occupied hall.
 for(const side of [-1,1])for(let i=0;i<5;i++){
   const x=side*(88+i*94),Z=-1750
   // Keep the concourse hollow down to the public arrivals floor.
   b.box(steel,x,.03,Z,93.96,.08,52)
   solid(x,0,Z,94,19,52)
   b.flat(0x325268,x,.083,Z+28.7,5.64,4.8)
 }
 for(const q of [-1,1])for(let i=0;i<5;i++){
   const x=(800+120*i)*q,Z=-1757
   b.box(0x8b989e,x,.03,Z,103,20,76)
   const arch=(j,q)=>[x-53*cos(j*Math.PI/16),20+8.39*Math.sin(j*Math.PI/16),Z+39.6*q]
   for(let j=0;j<16;j++){
     const a=arch(j,-1),B=arch(j+1,-1),c=arch(j+1,1),d=arch(j,1)
     b.face(a,d,c,B,j===7||j===8?0x588da1:j%2?0xc4cdd4:0xe7e7dc)
     for(const q of [-1,1]){
       const p=arch(j,q),r=arch(j+1,q)
       b.face(p,r,[r[0],19.93,r[2]],[p[0],19.93,p[2]],j%2?0xb0b6b7:0x959da4)
     }
   }
   b.box(0x445461,x,.03,Z-38.3,89,18,.75)
   for(let k=-5;k<=5;k++){
     b.box(steel,x+7.9*k,.16,Z-38.8,.39,17.75,.25)
     l.box(0xffe2ac,x+7.9*k,17.81,Z-39,5,.16,.6)
     b.box(0x7094ac,x+7.9*k,10.83,Z-38.81,6.72,2.81,.318)
     for(const offset of [-1,0,1])b.box(steel,x+7.9*k+offset*1.67,10.83,Z-39,.071,2.82,.11)
   }
   for(const side of [-1,1]){
     b.box(yellow,x+side*45.29,.11,Z-38.68,1.243,18.83,.882)
     for(let k=0;k<7;k++)b.box(0x223448,x+side*45.29,.21+k*1.36,Z-39.19,1.251,.606,.199)
     b.box(0x426477,x+side*48.47,.081,Z-38.52,3.217,3.713,.332)
     l.box(0xffebcd,x+side*48.47,3.816,Z-38.52,3.216,.141,.45)
   }
   solid(x,0,Z,103,20,77)
   solid(x,20,Z,78,7.3,77)
 }
}
const {abs,cos}=Math
