import * as T from 'three'
import {builder,field,label} from './expeditionArt.js'

const {sin,cos,PI,abs,pow}=Math,tau=2*PI
const milk=0xfff4da,pine=0x946038,dark=0x41332d,gold=0xf4a72d,steel=0x869298,
      vermilion=0xcf4325,aqua=0x206a76,slate=0x47545a,glow=0xffc467
const colour=c=>new T.Color(c)

// Coral heads, canopy layers and palm leaflets share a small number of
// indexed buffers per sector. Vary crown outlines as well as the albedo.
function garden(parent,material,random){
  const verts=[],cols=[],uv=[],idx=[]
  function put(x,y,z,c,t,u=0,v=0){
    verts.push(x,y,z);cols.push(c.r*t,c.g*t,c.b*t);uv.push(u,v)
  }
  function crown(x,y,z,w,h,d,hex,layers=3,sides=7){
    let begin=verts.length/3
    const c=colour(hex),turn=random()*6
    for(let i=0;i<=layers;i++){
      const v=i/layers,phi=v*PI,r=.081+.943*sin(phi)
      for(let j=0;j<sides;j++){
        const a=tau*j/sides+turn+.231*v
        const s=r*(.882+.221*random()),u=cos(a)*s,f=sin(a)*s
        put(x+w*u,y-h*(cos(phi)+.16*(random()-.5)),z+d*f,c,
          (.38+.65*v+.09*random())*(.93+.084*cos(a*3+.35)),x*.19+u,y*.23+f)
        if(i===0)continue
        const p=begin+(i-1)*sides+j,q=begin+(i-1)*sides+(j+1)%sides
        idx.push(p,p+sides,q,q,p+sides,q+sides)
      }
    }
  }
  function palm(b,x,y,z,h){
    const dx=(random()-.5)*h*.453,dz=(random()-.5)*h*.35
    const trunk=i=>[x+dx*i*i,y+h*i,z+dz*i*i]
    for(let j=0;j<7;j++)b.rod(j%2?pine:0x88603a,trunk(j/7),trunk((j+1)/7),h*(.031-.0019*j),h*(.03-.0019*j),5)
    const top=trunk(1)
    for(let j=0;j<13;j++){
      const a=tau*j*.382,f=.358+random()*.216,s=sin(a),c=cos(a),arc=.191+random()*.129
      const dy=.275-.064*(j%5)
      const leaf=colour([0x408449,0x588f39,0x76a34a,0x3a763c,0x658735][j%5])
      for(let n=0;n<=7;n++){
        const t=n/7,r=h*f*t,w=h*(.003+.071*sin(PI*t))
        const flex=t*(dy-arc*t)
        for(let q=-1;q<=1;q++){
          const i=verts.length/3
          put(top[0]+r*c-q*s*w,top[1]+h*flex-abs(q)*w*(.55+.27*random()),top[2]+r*s+q*c*w,
              leaf,.72+.38*t-.2*abs(q)+.069*random())
          if(n&&q>-1)idx.push(i-4,i-1,i,i-4,i,i-3)
        }
      }
    }
    crown(top[0],top[1]-.069*h,top[2],.068*h,.083*h,.069*h,0x786235,2,5)
  }
  function done(){
    if(!verts.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    mesh.name='Palm crowns and coastal scrub'
    parent.add(mesh)
  }
  return {crown,palm,done}
}

// Recover points on the original shore directly from its surveyed rows.
// This keeps buildings, vegetation and tidal boulders registered without
// re-running or advancing the main island generator's random stream.
function surveyed(rock){
  const {position:p,uv}=rock.geometry.attributes
  let stride=1
  while(stride<p.count&&uv.getX(stride)>uv.getX(stride-1))stride++
  const n=p.count/stride
  const point=(angle,v)=>{
    const j=Math.round((angle-Math.floor(angle))*(stride-1))
    const i=Math.min(n-1,Math.round(v*(n-1)))*stride+j
    return [p.getX(i),p.getY(i),p.getZ(i)]
  }
  return {point,centre:point(0,1)}
}

function coast(g,m,r,k,s,rock,b,leaf){
  const {point,centre:[x,h,z]}=surveyed(rock)
  // Dense low salt-tolerant growth gives way to broadleaf trees at height.
  const palette=[0x698e40,0x447340,0x305d37,0x40773e,0x83a044,0x42713e,0x436837]
  for(let j=0;j<126;j++){
    const u=r(),v=.215+r()*.671
    if(v>.56&&sin(11*u+1.73*k)>.753)continue
    const [a,y,c]=point(u,v),w=1.071+2.364*r()
    const tree=j%4===0?1.47:1
    leaf.crown(a,y+.061*w,c,w,w*(.76+.233*r())*tree,w*.949,palette[j%palette.length],4,8)
    if(j%2===0)leaf.crown(a+w*.413,y+w*.557,c+w*.23,w*.688,w*.797*tree,w*.701,palette[(j+3)%7],2,6)
  }
  // Smaller shoots break up the rim against the sky.
  for(let j=0;j<45;j++){
    const u=j/45,v=.417+.249*cos(j*4.63+k)
    const [a,y,c]=point(u,v),w=.573+.77*abs(sin(j*2.29))
    leaf.crown(a+.554,y+1.306,c-.587,w*1.097,w*1.304,w,palette[(j+5)%7],3,6)
  }
  for(let j=0;j<34;j++){
    const [a,y,c]=point(r(),.155)
    const q=.294+r()**2*1.083
    leaf.crown(a,y-.159,c,q,.58*q,.834*q,r()>.49?0xa48263:0xcab089,2,6)
  }
  for(let j=0;j<3;j++){
    const [a,y,c]=point((j+.132)*.161+(s>0?.5:0),.188)
    leaf.palm(b,a,y-.23,c,5.046+3.163*r())
  }
  // A craggy ledge on the less sheltered flank of the island.
  const [a,,c]=point((s>0?.88:.145)+.088*sin(k*4),.314)
  crag(g,m,r,a,c,6.142+r()*3.48,3.491+h*.273)
  return {x,z,point}
}

function crag(g,m,r,x,z,w,h){
  const phase=r()*tau
  const rings=[[1.24,-3],[1.085,-.32],[1.073,.44],[1,.081*h+.31],[.963,h*.351],
    [.982,h*.393],[.872,h*.455],[.831,h*.769],[.744,h*.809],[.698,h*.951],[.314,h],[.004,h]]
  field(g,m.rock,32,rings.length-1,(u,v,i,j)=>{
    const a=tau*u,b=a+phase,crease=.104*sin(6*b)+.072*cos(3*b)+.054*sin(11*a+.55*phase)
    const radius=w*rings[j][0]*(1+crease+.061*cos(3*b+v*5.41))
    const dx=cos(a)*radius,dz=sin(a)*radius*.728
    const d=.107*h*sin(a*2+phase+v)*v+.079*h*cos(4*b)*v+.051*h*sin(b*8+v)*v
    const tint=j<2?0x56483e:j===2?0x9b8069:j===5?0x987153:j>=10?0x5d7a34:0xc9ae88
    const tone=1.27+.465*cos(b*8)+crease+.134*sin(17*a)
    return [x+dx+v*w*.163,rings[j][1]+d+.111*sin(a*3),z+dz,colour(tint).multiplyScalar(tone),u*w*1.075,v*h*.316]
  })
}

function foothills(g,m,k,s){
  // An outlying ridge behind the nearer islands creates a second shoreline
  // through the gaps between headlands, with haze supplied by scene fog.
  const phase=k*4.051+s*.427,z0=179+27*sin(phase)
  field(g,m.rock,61,13,(u,v)=>{
    const angle=u*tau
    const a=sin(1.939+phase+angle),f=sin(6*angle+phase)*.122+cos(11*angle)*.057+sin(23*angle)*.021
    const hill=21.2+11.79*sin(phase*1.183)+14.63*(1+a)
    const w=(1-v)*(1+f)
    const x=66+cos(angle)*w*109,z=s*(z0+w*46*sin(angle))
    const spine=sin(.147*x+.031*z)+.53*sin(.296*x+.33*phase)+.296*cos(x*.511-z*.11)+.106*sin(x*.91+z*.48)
    const height=-5+pow(sin(v*1.571),1.536)*(hill*(1+.49*f)*(1-v)+v*(31+11.92*sin(phase))+spine*4.97)
    const c=colour(v>.763?0x777b61:v<.143?0x887557:0x335840).multiplyScalar(1.28+f+.112*spine)
    return [x,height,z,c,u*24,v*5]
  })
}

function sandSpit(g,m,x,z,w,d,phase){
  const levels=[[-2.3,1.25],[-.23,1.075],[.31,.961],[.66,.892],[.908,.738],[1.184,.458],[1.259,.074],[1.275,0]]
  field(g,m.rock,49,levels.length-1,(u,v,i,j)=>{
    const a=u*tau,r=levels[j][1]*(1+.108*sin(3*a+phase)+.071*sin(7*a-.377))
    const dx=cos(a)*w*r,dz=sin(a)*d*r
    const c=colour(j<2?0x956e59:j===2?0xebc592:j<5?0xffe4a9:0x96ad55).multiplyScalar(1.71)
    return [x+dx,levels[j][0]+.109*sin(a*7)*r,z+dz,c,dx*.116,dz*.141]
  })
}

function hut(b,lights,r,x,y,z,width,floors,sign,paint,tile){
  const h=2.37*floors+.261,depth=3.943
  // Shelter side faces the navigable channel. A recessed portico carries
  // glazed shutters, painted balcony rails, a ridge cap and a chimney.
  b.box(0xb69369,x,(y-1)/2,z,width+.36,y+1.065,depth+.505)
  b.box(paint,x,y+h/2,z,width,h,depth)
  const front=z-sign*1.995
  b.box(tile,x,y+h+.106,z,width+.551,.24,4.82)
  for(const s of [-1,1]){
    b.box(tile,x,y+h+.779,z+s*1.139,width+.533,.214,2.649,s*.473)
    b.box(0x713e29,x,y+h-.017,z+s*2.318,width+.61,.17,.154)
  }
  b.box(0x965233,x,y+h+1.431,z,width+.624,.193,.224)
  b.box(paint,x+.284*width,y+h+1.026,z+.377,.535,1.197,.492)
  b.box(0x884531,x+.284*width,y+h+1.65,z+.377,.661,.166,.616)
  const shutters=r()>.43?aqua:0x3b7255
  const bays=Math.max(2,Math.floor(width/1.469))
  for(let floor=0;floor<floors;floor++){
    const f=y+floor*2.347
    b.box(0xf7dfb6,x,f+.17,front,width+.388,.224,.769)
    for(let j=0;j<bays;j++){
      const px=x-width*.5+width*(j+.5)/bays
      const door=floor===0&&j===0
      const ey=f+(door?1.048:1.302),height=door?1.946:1.155
      b.box(dark,px,ey,front,.812,height,.118)
      const luminous=r()>.765
      const panel=luminous?lights:b
      panel.box(luminous?0xc58c49:0x245163,px,ey+.061,front-sign*.069,.647,height-.223,.071)
      b.box(milk,px,ey,front-sign*.128,.046,height-.085,.041)
      for(const a of [-1,1])b.box(shutters,px+.502*a,ey,front-sign*.076,.24,height+.06,.078)
    }
    if(floor){
      b.box(0x76432e,x,f+.966,front-.678*sign,width+.161,.091,.093)
      for(let j=0;j<=6;j++)b.box(milk,x-width/2+j*width/6,f+.537,front-.687*sign,.071,.857,.094)
      b.box(pine,x,f+.194,front-.49*sign,width+.533,.141,.551)
      for(const u of [-1,1]){
        b.box(0x88472e,x+u*width*.316,f+.807,front-.748*sign,.879,.243,.331)
        b.gem(0x467725,x+u*width*.316,f+.964,front-.747*sign,.518,.238,.173)
        b.gem(0xc83546,x+u*width*.316+.136,f+1.088,front-.782*sign,.299,.179,.141)
      }
    }
  }
}

function sunshade(b,x,y,z,w,c){
  b.rod(pine,[x,y,z],[x,y+1.98*w,z],.037*w,.022*w,5)
  for(let j=0;j<10;j++){
    const a=tau*j/10,d=.457*w
    b.box(j%2?milk:c,x+cos(a)*d,y+1.871*w,z+sin(a)*d,.976*w,.052*w,.403*w,0,-a,-.332)
  }
  for(const s of [-1,1]){
    b.box(milk,x+s*.293*w,y+.197*w,z+.509*w,.486*w,.103*w,1.523*w)
    b.box(c,x+s*.293*w,y+.412*w,z-.136*w,.456*w,.088*w,.687*w,.48)
  }
}

function lighthouse(g,m,b,lights,x,z,w,tick){
  const post=(a,h,r,t,c)=>b.rod(c,[x,a*w,z],[x,h*w,z],r*w,t*w,22,true)
  post(-1,1.817,2.846,2.374,0x977554)
  post(1.818,2.104,2.466,2.456,milk)
  for(let j=0;j<5;j++)post(2.1+2.011*j,4.123+2.011*j,1.982-j*.134,1.848-j*.134,j%2?vermilion:milk)
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const a=i*PI/2,r=(1.923-j*.151)*w
    b.box(0x164354,x+r*sin(a),(3.086+j*2.183)*w,z+r*cos(a),.462*w,.936*w,.19*w,0,a)
  }
  post(12.105,12.522,1.388,1.893,slate)
  post(12.524,12.791,1.925,1.927,milk)
  post(12.797,14.415,1.056,1.052,0x154359)
  post(14.406,14.666,1.489,1.512,slate)
  post(14.658,15.803,1.557,.181,vermilion)
  post(15.79,16.579,.091,.067,steel)
  for(let j=0;j<14;j++){
    const p=(i,y,r=1.858)=>[x+r*w*sin(tau*i/14),y*w,z+r*w*cos(tau*i/14)]
    b.rod(steel,p(j,12.792),p(j,13.636),.031,.031,5)
    b.rod(steel,p(j,13.636),p(j+1,13.636),.041,.041,5)
    b.rod(dark,p(j,12.791,1.101),p(j,14.415,1.101),.052,.046,5)
  }
  lights.gem(glow,x,16.623*w,z,.097*w,.156*w,.091*w)
  const optic=new T.Group()
  optic.position.set(x,13.693*w,z)
  g.add(optic)
  const bulb=builder(optic,m.lamps,false)
  bulb.gem(0xffed9a,0,0,1.024*w,.719*w,.557*w,.636*w)
  bulb.done()
  tick.push(t=>{optic.rotation.y=t*.873+x})
}

// Settlements lie outside the wide-turn envelope, leaving the centre of the
// channel clear for a 28 m vessel crabbing across a swell.
function village(g,m,r,k,s,b,lights,leaf,tick){
  const x=115.637+4.25*sin(k*4.381),z=s*(52.5+5.503*cos(k*3.834))
  const signal=k===9||k===2
  sandSpit(g,m,x,z,27.5,13.87,k*.7)
  crag(g,m,r,x-4.38,z+(signal?11.081:16.071)*s,15.54,signal?7.486:12.126)
  crag(g,m,r,x+10.78,z+13.914*s,9.947,4.955)
  if(signal)lighthouse(g,m,b,lights,x-7.495,z+s*.393,1.114,tick)
  const colours=[0xfdc68c,0xfff5d9,0xda7851,0xf3cb75,0xbdd7ce,0xee9768]
  const row=(u,v,level,i,n)=>{
    const tile=[0xb7492b,0x9c482c,0xcb6238,0xa44d36][(i+k)%4]
    hut(b,lights,r,x+u,level,z+s*v,4.361+1.237*r(),n,s,colours[(i+k)%colours.length],tile)
  }
  for(let i=0;i<5;i++)if(!signal||i!==1)row(-12.024+i*6.076,-1.96+.697*sin(i*12),1.24,i,i%3?1:2)
  if(!signal){
    row(-6.41,3.323,5.241,2,2)
    row(1.31,4.027,4.564,3,2)
  }
  // Planted retaining walls separate the upper villas from the rock.
  for(let i=0;i<18;i++){
    const a=x-13.341+i*1.677
    const c=z+s*(signal?6.519:9.441)
    const h=(signal?4.783:6.723)+1.44*cos(i*.788)
    leaf.crown(a,h,c,2.143,2.362,2.377,i%3?0x49833d:0x689343,4,8)
    leaf.crown(a+.635,h-.141,c-1.118*s,1.571,1.937,1.785,i%2?0x4b713e:0x588442,4,7)
  }
  for(let i=0;i<5;i++)leaf.palm(b,x-15.917+7.633*i,.341,z-s*(5.661+2.069*r()),5.027+r()*4.559)
  for(let i=0;i<46;i++){
    const a=tau*r(),off=r()
    const px=x+cos(a)*(13.653+6.448*off),pz=z+sin(a)*7.383
    const h=.889+1.383*r()
    leaf.crown(px,.837,pz,h*1.115,h,h*.822,i%2?0x568534:0x306835)
  }
  for(let j=0;j<4;j++)sunshade(b,x-7.742+j*4.383,.697,z-s*(9.053+.579*sin(j*5)),.976,j%2?vermilion:aqua)
}

function dock(g,m,b,lights,r,cx,k){
  const z=-35
  // Refit the original fishermen's shacks, locating columns on the same
  // timber pier. Wide boarding steps, moorings and canvas shop awnings.
  for(let j=-6;j<=6;j+=2){
    const x=cx+j*4
    const trim=[aqua,vermilion,0xe99b27,0x356eb4][(j+6+k)%4]
    b.box(0x4e3829,x,1.469,z+.761,4.263,.182,.183)
    for(let i=-1;i<=1;i++){
      const dx=i*1.229
      b.box(0xf4deae,x+dx,2.378,z+.836,.072,1.989,.131)
      b.box(0x1a3341,x+dx+.607,2.371,z+.762,.963,1.39,.077)
    }
    for(let i=0;i<11;i++){
      const c=i%2?milk:trim,q=x-1.984+.397*i
      b.box(c,q,3.214,z+1.236,.398,.103,1.244,.454)
      b.box(c,q,2.923,z+1.793,.395,.233,.061)
    }
    b.box(0x80442e,x,4.936,z-1.704,5.069,.197,.221)
    b.box(0x95654a,x,.795,z-2.694,4.873,.357,3.377)
    for(const s of [-1,1]){
      b.rod(dark,[x+s*1.856,-1.483,z-3.793],[x+s*1.856,1.139,z-3.793],.166,.143,7)
      b.box(0x795139,x+s*2.358,1.921,z-1.808,.091,1.207,1.583)
    }
  }
  for(let j=-12;j<=12;j++){
    const x=cx+2*j
    b.rod(dark,[x-1.035,-.312,z+1.143],[x,1.001,z+1.143],.076,.079,5)
    b.rod(dark,[x+1.035,-.312,z+1.143],[x,1.001,z+1.143],.076,.079,5)
    if(j%4===1){
      b.gem(0xd76431,x,1.737,z+.891,.311,.44,.332)
      b.gem(0x468731,x,2.087,z+.891,.416,.378,.424)
    }
  }
  for(let j=-20;j<=20;j++)b.box(0xc08a4c,cx+j*1.231,1.304,z+1.109,1.196,.052,1.123)
  for(let j=-2;j<=2;j++){
    const x=cx+j*10
    b.box(pine,x,.832,z+3.702,2.147,.346,4.369)
    for(let i=0;i<11;i++)b.box(i%2?0xb9814c:0xac7541,x,1.028,z+1.693+i*.389,2.156,.095,.364)
    for(const s of [-1,1]){
      b.rod(dark,[x+s*.89,-1.5,z+5.651],[x+s*.89,1.465,z+5.651],.133,.129)
      b.rod(steel,[x+s*.89,1.462,z+5.651],[x+s*.89,1.516,z+5.651],.163,.161,8,true)
      lights.gem(glow,x+s*.89,1.611,z+5.651,.086,.153,.086)
    }
    b.rod(steel,[x,1.318,z+1.129],[x,4.428,z+1.129],.047,.033,6)
    for(let i=0;i<3;i++)b.box([aqua,milk,vermilion][i],x-.151-i*.301,4.136,z+1.129,.303,.581,.055)
  }
  for(let j=-2;j<2;j++){
    const p=u=>[cx+10*(j+u),4.369-.628*sin(u*PI),z+1.184]
    for(let i=0;i<9;i++)b.rod(dark,p(i/9),p((i+1)/9),.024,.021,4)
    for(let i=0;i<9;i++)lights.gem(i%3?glow:0x70d0d4,...p(i/9),.069,.096,.071)
  }
  const signs={1:'CORAL KEY',4:'WHITE SANDS',7:'SAIL CLUB'}
  b.box(pine,cx,5.341,z-1.513,6.51,1.836,.163)
  label(g,signs[k],cx,5.346,z-1.4,6.373,1.734,'#ffdf9e','#123f4b')
}

function bridge(g,m,b,lights,tick,r){
  const ox=62,brick=0xa23825,signal=0xeb502b,stone=0xb4ac95
  // The crossing ties into two stone abutments. Keep all piers beyond
  // the navigable channel and retain full clearance under the central span.
  for(const side of [-1,1]){
    crag(g,m,r,ox,side*192,31,20.7)
    b.box(stone,ox,16.812,side*188,14,5.851,9.14)
    for(const d of [53,106,143,175]){
      const z=d*side
      b.box(0x746b61,ox,-.542,z,13.017,4.451,6.274)
      b.box(stone,ox,1.783,z,12.441,.827,5.706)
      b.box(0x6b625c,ox,17.64,z,10.336,1.113,4.071)
      for(const s of [-1,1]){
        const x=ox+s*3.608
        b.box(d===53?brick:stone,x,9.978,z,1.458,15.916,2.687)
        b.box(0xe0d1b6,x,2.795,z,2.476,1.534,3.307)
        b.box(0x938877,x,3.725,z,2.113,.384,2.977)
        b.box(0x8b7e6c,x,16.719,z,2.041,.827,3.569)
        b.rod(stone,[x,12.643,z],[ox,16.773,z],.594,.641,5)
        lights.gem(s>0?0xf25328:0x68e78b,x+.827*s,3.306,z-1.478*side,.153,.181,.116)
      }
    }
    for(const sign of [-1,1]){
      const x=ox+sign*4.017,z=53*side
      for(const height of [21.916,26.091,34.01,43.092,46.921])
        b.box(signal,x,height,z,1.813,.476,2.324)
      for(const a of [-1,1])b.box(0xec5935,x+.708*sign,32.805,z+a*.923,.163,25.693,.152)
      for(const base of [25.9,35.883]){
        b.rod(brick,[x,base,z],[ox,base+4.217,z],.28,.23,6)
        b.rod(brick,[x,base+7.171,z],[ox,base+4.217,z],.28,.23,6)
      }
      for(let i=0;i<11;i++){
        const h=23.17+i*2.105
        lights.gem(i%3?glow:0xff6842,x+.831*sign,h,z,.087,.116,.077)
      }
      // Bolted panels, underslung inspection walkways and posts.
      const edge=ox+sign*3.952
      b.box(brick,edge,18.007,93*side,.237,.631,186.04)
      b.box(0xc75133,edge,16.923,93*side,.293,.217,186.03)
      b.box(0xefebe4,edge,20.45,93*side,.169,.116,185.066)
      for(let j=0;j<37;j++){
        const z=j*5*side
        b.box(0x6c6662,edge,19.996,z,.174,.821,.22)
        b.box(signal,edge+.113*sign,17.358,z,.219,1.236,.163)
        b.rod(brick,[edge,16.978,z],[edge,18.013,z+4.992*side],.084,.071,4)
        if(j%3===0){
          b.box(0xa79b7d,ox,17.831,z,7.97,.696,.442)
          b.rod(slate,[edge,20.026,z],[edge,22.484,z],.071,.044,5)
          b.rod(slate,[edge,22.451,z],[edge-sign*.955,22.676,z],.048,.047,5)
          lights.box(glow,edge-sign*1.121,22.681,z,.571,.146,.259)
        }
      }
    }
  }
  b.box(0x595961,ox,19.884,0,7.669,.108,383.409)
  for(let j=-28;j<=28;j++)b.box(milk,ox,19.944,j*6.377,.122,.031,3.246)
  for(const side of [-1,1]){
    const line=new T.Group()
    g.add(line)
    const vehicles=builder(line,m.plain,false)
    for(let j=0;j<7;j++){
      const z=j*41.214+4.864*r(),x=ox+side*1.783,bus=j%4===1
      const c=[aqua,milk,vermilion,0xd5a850,steel,0x839799,0x71443a][j]
      const d=bus?7.223:3.314
      vehicles.box(0x383a3b,x,20.146,z,1.583,.333,d*.808)
      vehicles.box(c,x,20.627,z,1.76,.762,d)
      vehicles.box(0x244350,x,bus?21.563:21.238,z,1.554,bus?1.175:.611,d*(bus?.958:.633))
      vehicles.box(c,x,bus?22.177:21.563,z,1.652,.156,d*(bus?1:.624))
      for(const s of [-1,1])vehicles.box(s===side?milk:vermilion,x,20.666,z+s*(d*.5+.019),1.244,.131,.053)
    }
    vehicles.done()
    tick.push(t=>{line.position.z=side*((t*5.27)%43-21)-132.717})
  }
}

function turbines(g,m,hubs,b,lights){
  for(const rotor of hubs){
    const {x,y}=rotor.position,h=y+1,z=rotor.position.z+h*.074
    const post=(a,d,r,c)=>b.rod(c,[x,a,z],[x,d,z],r,r,12,true)
    post(-1.793,2.395,h*.065,0x665c52)
    post(1.745,5.911,h*.053,gold)
    post(3.777,4.452,h*.055,0x28292b)
    post(5.847,6.057,h*.071,milk)
    post(6.041,7.013,h*.039,steel)
    for(let i=0;i<12;i++){
      const p=(j,k)=>[x+h*.065*sin(j*PI/6),k,z+h*.065*cos(j*PI/6)]
      b.rod(gold,p(i,6.056),p(i,6.983),.053,.049,4)
      b.rod(gold,p(i,6.991),p(i+1,6.991),.046,.043,4)
    }
    b.box(0xeae6d8,x,y,z,h*.062,h*.057,h*.13)
    lights.gem(0xff5241,x,y+h*.038,z,.166,.176,.169)
    const prop=builder(rotor,m.plain,false)
    prop.gem(milk,0,0,-.29,.038*h,.038*h,.042*h)
    for(let i=0;i<3;i++){
      const a=tau*i/3
      const p=(t,w)=>[h*(sin(a)*t-cos(a)*w),h*(cos(a)*t+sin(a)*w),.003*h]
      prop.rod(milk,p(.043,.001),p(.119,.012),.014*h,.017*h,6)
      prop.rod(milk,p(.119,.012),p(.393,.003),.017*h,.004*h,6)
      prop.rod(vermilion,p(.36,.004),p(.384,.003),.007*h,.005*h,6)
    }
    prop.done()
  }
}

function moor(g,m,tick,x,y,z,f,sign,c){
  const boat=new T.Group()
  boat.position.set(x,y,z)
  boat.scale.setScalar(f)
  g.add(boat)
  const hull=builder(boat,m.plain,false)
  hull.gem(0xf4f3df,0,.216,0,3.716,.557,1.094)
  hull.box(c,0,.243,0,4.388,.297,1.51)
  hull.box(pine,-.227,.578,0,4.626,.16,1.072)
  hull.box(milk,.41,.821,0,1.969,.396,1.169)
  hull.box(0x193a53,.419,.926,0,1.721,.206,1.198)
  hull.box(milk,.346,1.089,0,2.142,.151,1.288)
  hull.rod(milk,[.201,.619,0],[.186,6.818,0],.049,.027,6)
  hull.rod(dark,[-2.43,.523,0],[.186,6.76,0],.018,.014,4)
  hull.rod(dark,[2.78,.357,0],[.186,6.76,0],.018,.014,4)
  hull.rod(steel,[.164,1.47,0],[-1.962,1.418,.311],.043,.034,5)
  for(let i=0;i<6;i++){
    const q=1-i/6
    hull.rod(i===2?c:milk,[.166,1.539+i*.121,0],[-1.911+.173*i,1.465+i*.119,.284*q],.092,.062,6)
  }
  hull.done()
  tick.push(t=>{
    boat.position.y=y+.095*sin(t*1.73+x)
    boat.rotation.set(.051*sin(t*1.624+x),sign*.624+.091*cos(t*.702+x),.029*cos(t*1.897+z))
  })
}


export function* islandPort(g,m,r,k,tick){
  const shore=g.children.filter(o=>o.material===m.rock&&o.geometry?.attributes?.uv)
  const hubs=g.children.filter(o=>o.isGroup&&o.position.z>125)
  const b=builder(g,m.plain,false),lights=builder(g,m.lamps,false),leaf=garden(g,m.plain,r)
  const harbor=[1,4,7].includes(k)
  for(const source of shore){
    yield
    const side=Math.sign(source.geometry.attributes.position.getZ(0))
    const survey=coast(g,m,r,k,side,source,b,leaf)
    if(harbor&&side<0){
      dock(g,m,b,lights,r,survey.x,k)
      for(let i=0;i<3;i++)moor(g,m,tick,survey.x-25+20*i,.083,-32.716,.888+.183*r(),1,i===1?vermilion:aqua)
    }
  }
  yield
  if(k===1||k===4||k===8)foothills(g,m,k,k===4?1:-1)
  if(k===5||k===9)bridge(g,m,b,lights,tick,r)
  turbines(g,m,hubs,b,lights)
  if([0,2,4,6,9].includes(k)){
    const s=k===2?-1:1
    village(g,m,r,k,s,b,lights,leaf,tick)
    moor(g,m,tick,102,.076,s*(39.713+3.29*cos(k)),1.156,s,aqua)
  }
  yield
  leaf.done();b.done();lights.done()
}
