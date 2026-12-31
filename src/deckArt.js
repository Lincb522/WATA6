import {buildSteps} from './regionPrep.js'
import * as T from 'three'
import {handheld} from './handheld.js'
import {builder} from './expeditionArt.js'
import {plate,preparePlates} from './topography.js'
import {seaFleet} from './seaFleet.js'
import {seedRandom} from './model.js'

const {sin,cos,PI,min,max,abs}=Math,tau=2*PI,signs=[-1,1]
const white=0xf1f3ec,ice=0xbfe9ff,amber=0xffb61e,red=0xef4327,green=0x42ca81,
  slate=0x586d7b,grey=0x8598a2,silver=0xb4c7ce,steel=0x71818c,iron=0x394852,
  coal=0x17232b,glass=0x1c4357,nightGlass=0x386e85
const wires=[38,48,58,68]
const rim=[[0,20],[9,26],[24,26],[31,29],[67,29],[72,30],[129,30],
  [140,29],[177,29],[182,27],[210,27],[227,24],[245,19],[260,16]]
const outline=[...rim.map(([x,z])=>[x,-z]),...rim.slice().reverse()]
const parked=[[18,20,.56],[32,21,.56],[45,21,.56],[58,21,.56],[71,21,.56],
  [36,-22,-.42],[49,-22,-.42],[62,-22,-.42],[154,21,.45],[168,21,.45],
  [184,21,.45],[197,21,.45],[191,-21,-.47],[204,-21,-.47]]
const deckhands=[[100,15.54,amber],[131,15.56,amber],[123,-16.3,amber],[72,-16.8,green],
    [128,17.33,green],[131.26,18,white],[122.61,17.61,red],[115,17,green],
    [95.6,16,white],[93,16.78,red],[89,-16.3,0x197dbc],[79,18,0x297fb3],
    [32,-16.89,white],[48,17,green],[53,17.6,white],[82,-17,red],[171,16,0x197dbc],
    [157,-18,red],[145,-17,0x197dbc],[181,-17.1,white],[208,17,green]]
const cap=x=>min(1,max(0,x))
function child(parent,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name;g.position.set(x,y,z);parent.add(g);return g
}
function oval(b,c,x,y,z,w,h,d){
  b.add(new T.SphereGeometry(1,14,8).scale(w,h,d).translate(x,y,z),c)
}
function face(b,c,...points){
  const g=new T.BufferGeometry(),p=[]
  for(let i=2;i<points.length;i++)p.push(...points[0],...points[i-1],...points[i])
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(2*p.length/3),2))
  g.computeVertexNormals();b.add(g,c)
}

// Artwork is in metres. The landing path and the launch track share a centreline.
function* paint(){
  const c=document.createElement('canvas'),r=seedRandom(3817)
  c.width=handheld?2048:4096;c.height=handheld?480:960
  const p=c.getContext('2d',{alpha:false})
  p.scale(c.width/260,c.height/60);p.translate(0,30)
  const chalk='#e0e2cf',gold='#efb535',scarlet='#c95444',ink='#202930'
  function line(c,w,a,b,x,z,d=[]){
    p.beginPath();p.moveTo(a,b);p.lineTo(x,z)
    p.setLineDash(d);p.lineWidth=w;p.strokeStyle=c;p.stroke()
  }
  function rect(c,x,z,w,h){p.fillStyle=c;p.fillRect(x,z,w,h)}
  function text(s,x,z,h,c=chalk){
    p.save();p.translate(x,z);p.rotate(-PI/2)
    p.fillStyle=c;p.font='900 '+h+'px Arial';p.textAlign='center';p.textBaseline='middle'
    p.fillText(s,0,0);p.restore()
  }
  function shade(x,z,rx,rz,alpha){
    p.save();p.translate(x,z);p.scale(rx,rz)
    const g=p.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(7,12,17,'+alpha+')');g.addColorStop(1,'rgba(8,16,22,0)')
    rect(g,-1,-1,2,2);p.restore()
  }
  rect('#505f69',0,-30,260,60)
  for(let j=-10;j<10;j++)for(let i=-1;i<25;i++){
    const x=11.8*i+(j%2?6:0),z=j*3
    rect(r()>.51?'#070c1211':'#d8e9ef09',x,z,11.8,3)
    line('#2637426e',.037,x,z,x+11.8,z)
    line('#2637426e',.033,x,z,x,z+3)
  }
  for(let i=0;i<840;i++){
    if(!(i%160))yield
    const x=r()*260,z=60*r()-30
    line(r()>.32?'#15212812':'#e7f0ee0c',.015+.123*r(),x,z,x+24*r(),z+.04*r())
  }
  for(const s of signs){
    for(let i=1;i<rim.length;i++){
      const [x,z]=rim[i-1],[a,b]=rim[i]
      line(chalk,.19,x,(z-.52)*s,a,(b-.52)*s)
    }
    line(chalk,.34,0,s*11.9,260,s*11.9)
    line(gold,.19,0,s*12.57,260,s*12.57)
    line('#f3ede0',.29,0,s*14.16,260,s*14.16)
    line(scarlet,.31,0,s*14.16,260,s*14.16,[1.8,1.8])
    line(gold,.17,73,s*14.76,119,s*9.2)
    line(gold,.17,119,s*9.2,186,s*15.8)
    for(let j=0;j<7;j++)rect(chalk,3.2,s*(2.6+j*1.33)-.38,7.2,.76)
    for(const x of [15,23,74,81])rect(chalk,x,5.8*s-.29,4.2,.58)
    for(const x of [13,79,124,245])rect(chalk,x,6*s-5.68,.38,11.36)
    for(let j=0;j<10;j++)text(String(j+1).padStart(2,'0'),19+j*23,13.39*s,1.14)
    for(const x of [79,141,212]){
      rect(ink,x,16*s-(s<0?9:0),13,9)
      rect('#596871',x+.13,16*s-(s<0?9:0)+.13,12.74,8.74)
      for(const a of [0,13])line(gold,.22,x+a,16*s,x+a,25*s,[.49,.29])
    }
  }
  for(const x of wires){
    rect('#222d37b2',x-.23,-15,.46,30)
    for(const s of signs){
      line(gold,.16,x,11*s,x,15*s)
      text('0'+(wires.indexOf(x)+1),x+1.32,10.35*s,1.51,gold)
    }
  }
  for(const [x,z,a] of parked){
    line('#e1be65',.11,x-5*cos(a),z+5*sin(a),x+7*cos(a),z-7*sin(a))
    line(chalk,.12,x+4*cos(a)-sin(a),z-4*sin(a)-cos(a),x+4*cos(a)+sin(a),z-4*sin(a)+cos(a))
  }
  for(const [a,b] of [[.8,90],[114,135],[247,260]])line(chalk,.36,a,0,b,0,[4,2.28])
  for(const s of signs){
    line(chalk,.29,134,s*.96,246,s*.96,[3.35,1.73])
    line(gold,.14,136.7,s*.59,245,s*.59)
    text('35',249,6.47*s,7.3)
    text('01',135,3.23*s,2.55,gold)
    for(let i=0;i<8;i++){
      const x=136+i*15.3
      line(gold,.24,x,9*s,x+3,4.27*s);line(gold,.24,x+1.16,9*s,x+4.16,4.27*s)
    }
  }
  rect('#283540',136,-.41,110,.82)
  rect('#929b9e',136,-.31,110,.62)
  rect('#101d27',136,-.12,110,.24)
  for(let i=0;i<175;i++)line('#19232bcf',.052,136+i*.63,-.36,136+i*.63,.36)
  for(const [rad,width,c,d] of [[10,.22,chalk,[]],[8.55,.27,gold,[1.03,.49]],[4.3,.27,chalk,[]]]){
    p.beginPath();p.arc(102,0,rad,0,tau);p.lineWidth=width;p.setLineDash(d);p.strokeStyle=c;p.stroke()
  }
  text('V',102,0,6.83);text('02',102,6.39,2,gold)
  for(let i=0;i<4;i++){
    const a=i*PI/2
    line(chalk,.45,102+cos(a)*7,sin(a)*7,102+cos(a)*11,sin(a)*11)
  }
  // Broad tyre haze, individual skids, tie-down cups, contact occlusion.
  for(let j=0;j<430;j++){
    const x=j<277?14+r()*68:127+r()*85,z=(j%2?1:-1)*(.97+r()**2*2.6)
    line('rgba(9,12,15,'+(.027+.115*r())+')',.027+.23*r(),x,z,x+2+r()**2*57,z+.63*r()-.31)
  }
  for(let j=-14;j<=14;j++)for(let i=0;i<121;i++){
    if(!i&&!(j%3))yield
    const x=1.2+i*2.16+(j%2?1.08:0),z=2.1*j
    if(abs(z)<1||abs(z)>29)continue
    p.beginPath();p.arc(x,z,.099,0,tau);p.fillStyle='#26323c';p.fill()
    line('#839098',.041,x-.067,z,x+.067,z)
  }
  for(const [x,z,a] of parked){
    shade(x,z-.5,7.4,5,.74)
    p.save();p.translate(x,z);p.rotate(-a)
    shade(.4,-.96,6.24,1.55,.57)
    shade(-1.12,-1.27,3.39,3.7,.51)
    for(const s of signs)shade(-1.11,s*1.43,.61,.52,.74)
    shade(3.33,0,.55,.52,.72)
    p.restore()
  }
  for(const [x,z] of deckhands){
    shade(x,z-.13,.49,.56,.9)
    shade(x+.11,z-.89,.35,1.25,.57)
  }
  for(const [x,z] of [[126,23],[26,-19],[179,-19]]){
    shade(x,z,3.07,1.91,.91)
    shade(x,z-.87,2.81,1.69,.61)
  }
  for(const x of [95,103,111,119])shade(x,22,16,8.5,.74)
  for(let i=0;i<9500;i++){
    if(!(i%1000))yield
    rect(r()>.5?'#1e2b3375':'#babcbb49',260*r(),60*r()-30,.025+r()*.22,.03+r()*.046)
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  return tex
}
function* flightDeck(g,b,lights){
  const plane=new T.ShapeGeometry(new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))).rotateX(-PI/2)
  const {position:p,uv}=plane.attributes,uv1=uv.clone()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    uv.setXY(i,x/260,.5-z/60);uv1.setXY(i,x/5,z/5)
  }
  plane.setAttribute('uv1',uv1)
  const fine=plate('grit').clone()
  fine.channel=1;fine.needsUpdate=true
  const mat=new T.MeshStandardMaterial({map:yield* paint(),bumpMap:fine,bumpScale:.024,
    roughnessMap:fine,roughness:.94,metalness:.14})
  const deck=new T.Mesh(plane,mat)
  deck.receiveShadow=true;deck.name='Non-skid flight deck';g.add(deck)
  // Transition from the angular sponsons to the much narrower waterline.
  const hull=(i,row)=>{
    const [x,z]=outline[i],s=Math.sign(z),w=min(1,(260-x)/73),a=abs(z)
    const n=16.7*w**.49*(.892+.108*min(1,x/27))
    return [
      [x,0,z],[x,-.48,z],[x,-.64,z*.989],[x,-1.4,z*.989],
      [x+.54,-2.1,z*.918],[x*.99+1.3,-4.75,s*min(a*.86,n+3.1)],
      [x*.968+3,-8.87,s*n],[x*.966+3,-9.71,s*n*.99],[x*.963+3,-14.16,s*n*.87]
    ][row]
  }
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length
    ;[grey,iron,slate,steel,slate,grey,coal,0x903e38].forEach((c,k)=>{
      face(b,c,hull(i,k),hull(j,k),hull(j,k+1),hull(i,k+1))
    })
    const [x,z]=outline[i],[a,v]=outline[j],n=max(1,Math.round(Math.hypot(x-a,z-v)/5))
    for(let m=0;m<n;m++){
      const t=m/n
      lights.box(x===0&&a===0?red:ice,x+(a-x)*t,.012,z+(v-z)*t,.27,.064,.15)
    }
  }
  for(const s of signs){
    for(let i=1;i<rim.length;i++){
      const [x,z]=rim[i-1],[u,q]=rim[i],width=u-x
      const point=(t,h,off)=>[x+t*width,h,(z+t*(q-z)+off)*s]
      for(const h of [-.77,-.49,-.23])b.rod(silver,point(0,h,1.05),point(1,h,1.05),.032)
      face(b,slate,point(0,-.98,-.6),point(1,-.98,-.6),point(1,-.98,1.11),point(0,-.98,1.11))
      for(let j=0;j<width;j+=2.8){
        const t=j/width
        b.rod(grey,point(t,-.97,1.05),point(t,-.2,1.05),.047)
        b.rod(slate,point(t,-.98,1.05),point(t,-2.74,-3.9),.16)
        if(j>2.7&&width-j>2.7){
          b.rod(iron,point(t,-1.64,-.94),point(t+.64/width,-1.64,-.94),.48,.48,10,true)
          b.rod(silver,point(t,-1.64,-.54),point(t+.67/width,-1.64,-.54),.36,.36,10,true)
        }
      }
    }
    for(const [x,z] of [[37,28],[84,29],[121,29],[160,28],[191,26]]){
      b.box(steel,x,-3.84,z*s,15,.41,3.8)
      for(let j=-2;j<=2;j++){
        const a=x+j*3
        b.box(iron,a,-2.35,(z-.7)*s,2.82,2.67,1.33)
        for(let i=0;i<5;i++)b.box(steel,a,-3.08+i*.31,(z+.04)*s,2.58,.11,.21)
        b.rod(slate,[a,-4,z*s],[a,-6,14*s],.38,.72)
      }
    }
    for(let j=0;j<18;j++){
      const x=29+j*9.12
      b.rod(slate,[x,-6.1,s*18.1],[x,-6.15,s*19.03],.55,.55,10,true)
      b.rod(coal,[x,-6.15,s*19.03],[x,-6.15,s*19.07],.37,.37,10,true)
      b.rod(steel,[x+1.17,-4.36,s*20.4],[x+1.17,-8.43,s*17.09],.099)
    }
    for(let j=0;j<49;j++){
      const x=3+j*5.3,z=11.44*s
      b.box(iron,x,.012,z,.54,.023,.217)
      lights.box(j<2?red:j>43?amber:ice,x,.026,z,.31,.023,.116)
    }
    for(const x of wires){
      b.box(iron,x,.04,15*s,1.9,.08,1.84)
      for(const i of [-1,1]){
        b.box(amber,x+i*.87,.093,15*s,.137,.051,1.84)
        b.rod(steel,[x+i*.46,.05,15*s],[x+i*.46,.33,15*s],.31,.33,13,true)
        b.rod(coal,[x+i*.46,.33,15*s],[x+i*.46,.37,15*s],.19,.19,13,true)
      }
    }
    b.box(silver,191,.009,.316*s,108,.017,.07)
    for(let j=0;j<54;j++)lights.box(0x85ffe1,138+j*2,.018,.456*s,.18,.031,.065)
  }
  // Stern gate, hangar door and landing lights.
  b.box(steel,1.86,-4.32,0,2,6.1,29)
  b.box(iron,.73,-4.11,0,.36,4.42,16)
  for(let j=0;j<9;j++)b.box(slate,.47,-5.88+.44*j,0,.3,.25,15.8)
  for(const s of signs){
    b.box(iron,.21,-4.23,10.8*s,1.51,4.71,4.52)
    b.box(steel,-.62,-6.28,10.8*s,2.31,.34,4.93)
    for(const i of signs){
      b.box(silver,-.38,-4.2,(10.8+i*2.2)*s,.53,4.25,.34)
      b.rod(slate,[-1.74,-6.45,(10.8+i*1.72)*s],[2.63,-8.27,(10.8+i*1.72)*s],.28)
      b.rod(silver,[-1.62,-6.16,(10.8+i*2.2)*s],[-1.62,-5.31,(10.8+i*2.2)*s],.064)
    }
    b.rod(silver,[-1.62,-5.34,8.61*s],[-1.62,-5.34,13.01*s],.055)
    lights.box(0xffc475,-.62,-2.46,10.8*s,.19,.104,2.75)
    for(let j=0;j<3;j++){
      b.rod(steel,[-.44,-3.21-j*.66,9.75*s],[-.44,-3.21-j*.66,11.85*s],.233,.233,12,true)
      b.box(amber,-.727,-3.21-j*.66,10.8*s,.068,.12,1.55)
    }
  }
  for(let j=-18;j<=18;j++)lights.box(abs(j)<8?green:red,-.04,-.28,j,.14,.17,.47)
  return mat
}

function island(g,b,m,lights){
  // Faceted bridge with outward leaning tinted windows and continuous catwalks.
  function level(x,y,w,h,d,c,taper=0,windows=false){
    const a=w/2,l=d/2,k=min(l*.52,1.55)
    const corners=[[-a,-l+k],[-a+k,-l],[a-k,-l],[a,-l+k],[a,l-k],[a-k,l],[-a+k,l],[-a,l-k]]
    const ring=(j,up)=>[x+corners[j][0]*(up?1+taper:1),y+h*up,23+corners[j][1]*(up?1+taper*2:1)]
    for(let i=0;i<8;i++){
      const j=(i+1)%8,A=ring(i,0),B=ring(j,0),C=ring(j,1),D=ring(i,1)
      face(b,c,A,B,C,D)
      if(!windows)continue
      const n=Math.ceil(Math.hypot(A[0]-B[0],A[2]-B[2])/1.12)
      for(let t=0;t<n;t++){
        const u=t/n
        b.rod(silver,[A[0]+(B[0]-A[0])*u,y,A[2]+(B[2]-A[2])*u],
          [D[0]+(C[0]-D[0])*u,y+h,D[2]+(C[2]-D[2])*u],.066)
      }
    }
    face(b,c,...corners.map((_,j)=>ring(j,1)))
    if(!windows)face(b,slate,...corners.map((_,j)=>ring(j,0)))
  }
  level(105,0,35,5.83,11.45,grey,-.021)
  level(106,5.83,29,3.56,10.42,steel,-.03)
  level(106,9.39,32,.46,11.79,silver)
  level(106,9.85,30,.7,10.68,grey)
  level(106,10.55,30,1.76,10.68,glass,.042,true)
  level(106,12.31,32,.54,12.13,silver)
  level(108,12.85,22,1.16,10.43,grey)
  level(108,14.01,22,1.98,10.43,nightGlass,.064,true)
  level(108,15.99,24.1,.56,12.23,silver)
  level(104,16.55,10,7.21,7.31,grey,-.27)
  for(const s of signs){
    const z=23+s*5.75
    for(const [x,y,l] of [[106,5.5,33],[106,8.96,31],[108,16.61,21]]){
      b.box(slate,x,y,z,l,.14,1.08)
      for(const h of [.46,.9])b.rod(silver,[x-l*.5,y+h,z+s*.5],[x+l*.5,y+h,z+s*.5],.033)
      for(let j=0;j<=l;j+=1.5)b.box(silver,x-l*.5+j,y+.46,z+s*.5,.057,.93,.054)
    }
    for(const x of [91,95,97.6,115,119]){
      b.box(slate,x,2,z,3.1,3.65,.39)
      for(let j=0;j<8;j++)b.box(iron,x,.8+j*.35,z+s*.22,2.74,.174,.11)
      b.box(iron,x,4.64,z,2.18,.32,.64)
      lights.box(0xffe7ae,x,4.67,z+.329*s,1.76,.16,.08)
    }
    for(let i=0;i<19;i++)b.box(glass,95+i*1.19,7.43,23+5.08*s,.84,.67,.19)
    for(const x of [93,109,116]){
      b.box(steel,x,4.4,z+s*.44,.39,8.83,.37)
      b.rod(silver,[x,13.08,z+s*.52],[x,19+2*sin(x),z+s*.52],.091,.045)
      b.rod(iron,[x,17+2*sin(x),z+s*.52],[104,28.51,23],.029)
    }
    for(let i=0;i<5;i++)b.box(iron,101.86+1.04*i,19.46,23+s*3.15,.66,3.38,.29)
  }
  for(const q of [87.44,122.56]){
    const s=q<100?-1:1
    for(const z of [20.3,25.7]){
      b.box(slate,q,1.51,z,.34,2.91,1.43)
      b.box(steel,q+s*.175,1.45,z,.141,2.55,1.22)
      b.box(glass,q+s*.286,1.8,z,.086,.48,.59)
      b.box(silver,q+s*.286,1.23,z-.33,.082,.085,.43)
    }
    for(let i=0;i<8;i++)b.box(iron,q+s*.13,3.38+i*.245,23,.55,.133,6.43)
    for(const z of [22.2,22.87])b.box(silver,q+s*.23,2.68,z,.111,5.31,.089)
    for(let i=0;i<13;i++)b.box(silver,q+s*.28,.38+i*.37,22.52,.081,.05,.69)
  }
  for(const x of [99.61,112.13]){
    b.box(slate,x,2.55,17.05,1.84,5,.15)
    for(const a of signs)b.box(silver,x+a*.4,2.55,16.805,.11,5.1,.11)
    for(let i=0;i<13;i++)b.box(silver,x,.394+i*.353,16.796,.83,.048,.09)
  }
  // Stencilled island number visible on the flight-deck side.
  for(const [x,d] of [[106.94,3],[103.47,5]]){
    for(let i=-1;i<=1;i++)b.box(white,x,2.81+1.53*i,17.23,2.64,.386,.34)
    for(const s of signs)b.box(white,x+(d===5&&s>0?1:-1)*1.13,2.81+.744*s,17.23,.395,1.63,.34)
  }
  for(const [x,y,z,r] of [[96,12.85,23,1.59],[114,16.55,21,1.49],[114,16.55,25,1.49],[104,23.76,23,1.82],[91.6,9.85,23,1.4]]){
    b.rod(slate,[x,y-.3,z],[x,y+.79,z],r*.92,r*.81,12,true)
    oval(b,white,x,y+.78,z,r,1.05*r,r)
  }
  b.rod(steel,[104,23.62,23],[104,34,23],.46,.095,12)
  for(const s of signs){
    b.rod(steel,[104,26,23],[104,28.52,23+3.69*s],.15)
    b.rod(steel,[104,28.52,23+3.69*s],[104,28.52,23],.15)
    b.rod(coal,[104,28.52,23+3.69*s],[104,32.26,23+3.69*s],.047,.018)
    lights.gem(s>0?green:red,104,28.76,23+3.69*s,.19,.19,.19)
    b.rod(silver,[104,23.64,23+1.94*s],[95,17.19,23+4*s],.067)
  }
  lights.gem(red,104,34.13,23,.18,.21,.18)
  const radar=child(g,'Rotating array',104,30.61,23),q=builder(radar,m)
  q.box(slate,0,0,0,6,1.33,.49)
  for(let i=0;i<14;i++)q.box(silver,i*.42-2.73,0,0,.338,1.13,.61)
  q.done()
  return radar
}
function flightLine(g,material){
  // Build one closed-canopy aircraft, including the wing-fold hinge and chocks.
  const b=builder(new T.Group(),material),pale=0xadb9c5,blue=0x627e95
  for(const [x,y,u,h,r,d,c] of [[-5.3,1.74,-3.96,1.74,.22,.56,steel],
    [-3.96,1.74,-1.56,1.71,.56,.72,grey],[-1.56,1.71,1.41,1.68,.72,.76,pale],
    [1.41,1.68,3.57,1.64,.76,.55,pale],[3.57,1.64,4.35,1.56,.55,.36,grey],
    [4.35,1.56,6.52,1.41,.36,.016,slate]]){
    b.rod(c,[x,y,0],[u,h,0],r,d,16)
  }
  oval(b,grey,1.31,2.12,0,2.65,.41,.53)
  oval(b,glass,2.19,2.19,0,1.4,.587,.488)
  oval(b,blue,2.24,2.339,0,1.16,.454,.449)
  for(const s of signs){
    const z=.74*s
    b.rod(grey,[-4.45,1.71,z],[1.71,1.64,z],.519,.61,12,true)
    b.rod(iron,[-4.44,1.71,z],[-5.45,1.71,z],.518,.439,12,true)
    b.rod(coal,[-5.45,1.71,z],[-5.48,1.71,z],.371,.382,12,true)
    b.rod(coal,[1.71,1.64,z],[1.74,1.64,z],.49,.48,12,true)
    face(b,pale,[-4,1.98,z],[-2.63,1.87,3.38*s],[.2,1.87,3.38*s],[2.86,1.95,.45*s])
    face(b,grey,[-2.63,1.87,3.38*s],[-2.31,3.5,3.7*s],[-1.32,3.5,3.7*s],[.2,1.87,3.38*s])
    b.rod(slate,[-2.63,1.87,3.38*s],[.2,1.87,3.38*s],.049)
    b.rod(steel,[-2.31,3.5,3.7*s],[-1.32,3.5,3.7*s],.049)
    face(b,grey,[-5.6,1.86,z],[-5.39,1.79,2.78*s],[-4.16,1.79,2.78*s],[-2.54,1.98,z])
    b.rod(slate,[-5.39,1.79,2.78*s],[-4.16,1.79,2.78*s],.052)
    for(let j=0;j<3;j++)b.rod(iron,[-2.4+.21*j,1.978,1.84*s],[-2.31+.214*j,1.978,2.36*s],.022)
    face(b,pale,[-5.12,2.09,z],[-5.23,4.08,1.97*s],[-4.27,4.06,1.97*s],[-2.13,2.02,z])
    b.rod(blue,[-5.19,3.89,1.864*s],[-4.11,3.89,1.864*s],.095)
    b.rod(steel,[-5.21,3.64,1.721*s],[-3.84,3.64,1.721*s],.061)
    b.rod(white,[-5.21,3.38,1.572*s],[-4.85,3.38,1.572*s],.048)
    b.rod(amber,[-4.84,3.38,1.572*s],[-4.55,3.38,1.572*s],.048)
    b.rod(iron,[-1.8,1.52,z],[-1.12,.363,1.43*s],.088)
    b.rod(silver,[-.8,1.53,z],[-1.12,.363,1.43*s],.07)
    for(const [x,q,r] of [[-1.12,1.43,.365],[3.33,.12,.274]]){
      b.rod(coal,[x,r,(q-.087)*s],[x,r,(q+.087)*s],r,r,11,true)
      b.rod(grey,[x,r,(q+.089)*s],[x,r,(q+.12)*s],r*.48,r*.48,9,true)
      b.box(amber,x-.35,.077,q*s,.18,.151,.34)
    }
  }
  b.rod(silver,[3.09,1.31,0],[3.33,.264,0],.087)
  const aircraft=new T.InstancedMesh(b.done().geometry,material,parked.length)
  parked.forEach(([x,z,angle],i)=>aircraft.setMatrixAt(i,new T.Matrix4().makeRotationY(angle).setPosition(x,0,z)))
  aircraft.castShadow=aircraft.receiveShadow=true
  aircraft.name='Folded wings';g.add(aircraft)
}

function service(g,m,c,x,z){
  const truck=child(g,'Deck tractor',x,0,z),b=builder(truck,m)
  b.box(iron,0,.457,0,3.84,.37,1.79)
  b.box(c,0,.798,0,4.01,.53,1.69)
  b.box(slate,-.79,1.23,0,1.63,.49,1.56)
  b.box(c,-.79,1.49,0,1.68,.09,1.59)
  b.box(glass,.69,1.49,0,1.14,.91,1.53)
  b.box(c,.69,1.94,0,1.34,.14,1.69)
  b.box(amber,.69,2.074,0,.237,.179,.74)
  for(const s of signs){
    b.box(white,0,.84,s*.86,3.95,.11,.031)
    b.box(white,2.021,.871,.56*s,.088,.15,.41)
    for(const i of signs){
      b.box(c,.69+.538*i,1.47,s*.736,.09,.95,.09)
      b.rod(coal,[1.19*i,.389,.73*s],[1.19*i,.389,1.01*s],.385,.385,12,true)
      b.rod(silver,[1.19*i,.389,1.01*s],[1.19*i,.389,1.051*s],.237,.237,10,true)
    }
  }
  for(let i=0;i<5;i++)b.box(iron,2.01,.6+.069*i,0,.053,.042,.534)
  b.done();return truck
}

function crew(g,m,light,x,z,c,signal=false){
  const crew=child(g,'Flight deck crew',x,0,z),b=builder(crew,m)
  crew.rotation.y=(z>0?1:-1)*(signal?1.34:1.69+.47*sin(x))
  const bend=signal?.29:0,y=1-bend
  for(const s of signs){
    const a=.13*s
    b.rod(slate,[0,y,a],[bend+.07*s,.47-bend*.58,a],.125,.11,8,true)
    b.rod(iron,[bend+.07*s,.47-bend*.58,a],[.13*s,.087,a*1.32],.109,.091,8,true)
    b.box(coal,.13*s+.041,.079,a*1.32,.3,.149,.164)
  }
  b.rod(c,[0,y-.077,0],[bend*.67,y+.51,0],.202,.24,10,true)
  b.rod(white,[.034,y+.149,0],[.056,y+.211,0],.227,.231,10)
  b.rod(iron,[0,y-.045,0],[0,y+.046,0],.216,.219,10)
  for(const s of signs){
    b.rod(white,[.169,y+.1,s*.132],[bend*.65+.19,y+.499,s*.144],.031)
    b.rod(white,[-.17,y+.08,s*.116],[bend*.67-.189,y+.51,s*.136],.031)
  }
  const h=bend*.77
  oval(b,0xa47252,h,y+.637,0,.133,.17,.143)
  oval(b,c,h-.014,y+.706,0,.175,.161,.179)
  oval(b,coal,h+.104,y+.662,0,.093,.08,.151)
  for(const s of signs){
    b.rod(iron,[h,y+.651,s*.128],[h,y+.651,s*.201],.087,.087,8,true)
    b.rod(c,[h,y+.651,s*.201],[h,y+.651,s*.211],.064,.064,8,true)
    if(!signal){
      b.rod(c,[h,y+.413,.21*s],[.042,y+.122,.312*s],.092,.074,8,true)
      b.rod(c,[.042,y+.122,.312*s],[.246,y+.01,.264*s],.078,.069)
      oval(b,coal,.246,y+.01,.264*s,.074,.083,.072)
    }
  }
  b.done()
  if(!signal)return
  const arms=signs.map(s=>{
    const arm=child(crew,'Marshal signal',h,y+.408,.212*s),q=builder(arm,m)
    q.rod(c,[0,0,0],[.083,.061,.248*s],.098,.076,9,true)
    q.rod(c,[.083,.061,.248*s],[.156,.194,.489*s],.077,.061,9,true)
    q.rod(white,[.135,.154,.402*s],[.149,.176,.435*s],.083,.078)
    oval(q,coal,.151,.197,.49*s,.074,.079,.079)
    q.done()
    const wand=builder(arm,light,false)
    wand.rod(0xff7336,[.158,.227,.541*s],[.16,.43,.877*s],.042,.036,7,true)
    wand.done()
    return arm
  })
  return (t,active)=>{
    arms.forEach((arm,i)=>{
      arm.rotation.x=(i?1:-1)*(active?.35+.6*sin(6*t+x):-.62-.25*sin(t*2+x))
      arm.rotation.y=(i?1:-1)*(active?.72:.07)
    })
  }
}
// Solve in the tilted deck plane. Keep hook and shuttle aligned even with a list.
function equipment(g,m,light){
  const runner=child(g,'Catapult shuttle'),b=builder(runner,m)
  b.box(iron,0,.057,0,1.65,.104,.53)
  for(const s of signs){
    b.box(silver,.285,.131,s*.211,.64,.094,.119,0,0,.133)
    b.box(amber,.531,.241,s*.196,.16,.198,.139)
  }
  b.box(steel,.519,.281,0,.103,.096,.351)
  b.done()
  const flash=child(g,'Sequenced path lights'),l=builder(flash,light,false)
  for(const s of signs)for(let i=0;i<4;i++)l.box(0xffce62,i*.38,.041,11.46*s,.31,.054,.156)
  l.done()
  const ropes=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,12),
    new T.MeshStandardMaterial({color:0x39414a,metalness:.47,roughness:.47}),8)
  ropes.name='Four arresting wires';ropes.frustumCulled=false
  ropes.castShadow=ropes.receiveShadow=true;g.add(ropes)
  const axis=new T.Vector3(0,1,0),v=new T.Vector3(),obj=new T.Object3D()
  const a=new T.Vector3(),h=new T.Vector3()
  const start=new T.Vector3()
  return (p,pos,t,jet)=>{
    const phase=p.phase,clock=p.clock||0
    g.updateWorldMatrix(true,false)
    const e=g.matrixWorld.elements
    function onto(out,x,z,y){
      const u=x-e[12]-y*e[4],w=z-e[14]-y*e[6],det=e[0]*e[10]-e[2]*e[8]
      return out.set((e[10]*u-e[8]*w)/det,y,(e[0]*w-e[2]*u)/det)
    }
    runner.visible=jet&&['ready','spool','catapult','climb'].includes(phase)&&!(phase==='climb'&&clock>1.27)
    if(runner.visible){
      onto(start,pos.x,pos.z,0)
      runner.position.x=min(245,max(137,start.x+3.337))
      runner.position.y=phase==='climb'?-.36*cap(clock*1.3):0
    }
    flash.position.x=1+255*((.456*t)%1)
    for(let i=0;i<4;i++){
      const x=wires[i]
      const rate=phase==='parked'?cap((clock-.08)/1.16):0
      const pull=Number(p.wire)===x?1-rate*rate*(3-2*rate):0
      h.set(x,.109,0)
      if(pull){
        onto(start,p.hookX??pos.x-5.663,p.hookZ??pos.z,.135)
        h.lerp(start,pull)
      }
      for(let j=0;j<2;j++){
        a.set(x,.184,15*signs[j])
        obj.position.lerpVectors(a,h,.5);v.subVectors(h,a)
        obj.scale.set(.047,v.length()+.027,.047)
        obj.quaternion.setFromUnitVectors(axis,v.normalize());obj.updateMatrix()
        ropes.setMatrixAt(2*i+j,obj.matrix)
      }
    }
    ropes.instanceMatrix.needsUpdate=true
  }
}

function vapour(g){
  const c=document.createElement('canvas'),r=seedRandom(11912)
  c.width=c.height=128
  const ctx=c.getContext('2d')
  for(let i=0;i<114;i++){
    const a=r()*tau,d=r()**.65*41,x=64+cos(a)*d,y=64+sin(a)*d
    const gradient=ctx.createRadialGradient(x,y,0,x,y,10+r()*13)
    gradient.addColorStop(0,'rgba(255,255,255,.58)');gradient.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
  }
  const smoke=new T.CanvasTexture(c)
  const clouds=Array.from({length:32},(_,i)=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:smoke,transparent:true,opacity:.13,
      depthWrite:false,rotation:i*4.129,color:0xe6edee}))
    s.name='Deck wash';g.add(s);return s
  })
  const shade=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),
    new T.MeshBasicMaterial({map:smoke,color:0x0e1822,transparent:true,depthWrite:false}))
  shade.name='Soft contact';g.add(shade)
  return (p,pos,t,jet)=>{
    const x=pos.x,z=pos.z-342,phase=p.phase,clock=p.clock||0,lift=p.lift||0
    const wash=!jet?cap(p.fan||0)*cap(1-lift/21):0
    const launch=!jet?0:phase==='spool'?cap(clock):phase==='catapult'?1:phase==='climb'?cap(1-clock*2.2):0
    const smoke=jet?cap(p.contact||0):0
    const near=x>0&&x<260&&abs(z)<14
    shade.visible=near&&lift<10
    if(shade.visible){
      shade.position.set(x-.5,.036,z-.4-.75*lift)
      shade.scale.set(17+lift*.64,11+lift*.6,1)
      shade.material.opacity=.38*cap(1-lift/10)*cap(x/7)*cap((260-x)/7)
    }
    clouds.forEach((s,i)=>{
      s.visible=near&&(wash>.02||launch>.02||smoke>.02)
      if(!s.visible)return
      const u=(i*.618034+t*(wash?1.33:1.73))%1,side=i%2?1:-1
      const fade=sin(PI*u)
      if(wash){
        const a=i*2.39996+.42*u,q=1.87+u*(7.16+sin(i)*1.65)
        s.position.set(x-1.17+cos(a)*q,.31+u*u*1.16,z+sin(a)*q*.87)
        s.scale.set(1.8+4.4*u,.83+u*2.04,1)
        s.material.opacity=.145*fade*wash
      }else if(launch>.02){
        const rail=i<15&&phase==='catapult'
        s.position.set(rail?x+3.36-u*min(32,max(.1,x-133.6)):x-5.7-13*u,
          rail?.19+u*.81:.83+u*.33,side*(rail?.45+.53*u:.73+1.56*u)+u*.77*sin(i*8))
        s.scale.set(1.3+u*5,.58+u*2,1);s.material.opacity=fade*launch*(rail?.16:.074)
      }else{
        s.position.set(x-1.2-u*8,.22+u*.47,z+side*(1.29+.4*u*sin(i)))
        s.scale.set(1+3*u,.7+u,1);s.material.opacity=.29*fade*smoke
      }
    })
  }
}

function* build(scene){
  yield* preparePlates(['grit'])
  const root=child(scene,'Carrier operations'),pivot=child(root,'Swell centre',130,0,342)
  const ship=child(pivot,'Flight deck 35',-130)
  const steelMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.64,side:T.DoubleSide})
  const lampMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const hull=builder(ship,steelMat,false),lamps=builder(ship,lampMat,false)
  const top=yield* flightDeck(ship,hull,lamps)
  hull.done()
  yield
  const b=builder(ship,steelMat)
  const scanner=island(ship,b,steelMat,lamps)
  b.done();lamps.done()
  yield
  flightLine(ship,steelMat)
  yield
  const truck=service(ship,steelMat,amber,94,-20)
  service(ship,steelMat,red,126,23)
  service(ship,steelMat,amber,26,-19)
  service(ship,steelMat,white,179,-19)
  const marshal=[]
  for(const [x,z,c] of deckhands){
    yield
    const motion=crew(ship,steelMat,lampMat,x,z,c,c===amber)
    if(motion)marshal.push(motion)
  }
  const move=equipment(ship,steelMat,lampMat),wash=vapour(ship)
  yield
  const shipmate=seaFleet('destroyer')
  const convoy=[shipmate.group,shipmate.group.clone()]
  convoy.forEach((o,i)=>{
    root.add(o);o.scale.setScalar(i?3.65:4.38)
    o.position.set(i?228:40,-10,i?236:440)
  })
  return {root,draw(d,hero,w){
    const p=d.deck,t=d.t||0,pos=hero.position,jet=p.jet??(d.id==='j35')
    pivot.position.y=p.surface||0;pivot.rotation.set(p.roll||0,0,p.pitch||0)
    const wet=w?.wet??w?.rain??0,night=w?.night||0
    top.roughness=.96-.34*wet;steelMat.roughness=.64-.2*wet
    scanner.rotation.y=-t*2.06
    truck.position.x=105+19*sin(.188*t)
    truck.rotation.y=.04*sin(.269*t)
    move(p,pos,t,jet);wash(p,pos,t,jet)
    for(const wave of marshal)wave(t,['spool','catapult','rise','arrest','sink'].includes(p.phase))
    shipmate.update({t,dt:d.dt||0,night,wet,speed:4,travel:t*4})
    convoy.forEach((o,i)=>{
      const k=t*.86+i*4
      o.position.y=-10+.32*sin(k)
      o.rotation.set(.024*sin(k*.67),i?.27:-.276,.013*cos(k))
    })
  }}
}

export function deckArt(scene){
  let holder=new T.Group()
  const job=buildSteps(()=>build(holder))
  function show(d,hero,w){
    if(!d?.deck){holder.removeFromParent();return}
    const view=job.take()
    if(!holder.parent)scene.add(holder)
    view.draw(d,hero,w)
  }
  show.prepare=key=>key!=='deck'||job.step()
  show.peek=key=>key==='deck'&&job.ready?[holder]:[]
  show.evict=(keep,trees)=>{
    if(keep.has('deck')||!job.reset())return
    trees.add(holder);holder=new T.Group()
  }
  return show
}
