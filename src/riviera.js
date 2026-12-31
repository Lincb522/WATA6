import * as T from 'three'
import {atelier} from './roadFleet.js'
import {wavePoint} from './water.js'
import {group,seedRandom,sin,cos,tau,PI,smooth} from './model.js'

// The small harbour occupies the sheltered inlet behind the viaduct. All
// motion is evaluated from scene time so a paused frame can be revisited.
export function riviera(scene){
  const root=group(scene),rand=seedRandom(1956)
  root.name='Porto di levante'
  const wood='wood',light='light',iron=0x40464a,teak=0x935737,cream=0xffefc9,red=0xc94728,blue=0x1a777f
  const base={vertexColors:true,side:T.DoubleSide}
  const mats={wood:new T.MeshStandardMaterial({...base,roughness:.743}),
    light:new T.MeshStandardMaterial({...base,emissive:0xffb64b,roughness:.174,emissiveIntensity:.36})}
  const dock=group(root,132,-10,-56),b=atelier(dock,mats)
  const {rod,box,ball,ring,path,sheet}=b
  const floating=[]
  function launch(label,x,z,yaw,phase){
    const g=group(root)
    g.name=label
    g.rotation.order='YXZ'
    floating.push({g,x,z,yaw,phase})
    return g
  }
  function pier(x,z,n,cross=false){
    const p=(i,h,w=0)=>cross?[x+i,h,z+w]:[x+w,h,z+i]
    const span=(a,b,c)=>cross?[a,b,c]:[c,b,a]
    for(let i=0;i<n;i++){
      const tone=[0x926042,0xa76d4b,0xa97554,0xb68863,0x85583d][i%5]
      box(wood,tone,p(i*.29,.69),span(.28,.128,2.284+.09*rand()))
      if(!(i%10))for(const side of [-1,1]){
        const f=w=>p(i*.29,w,side*1.118)
        rod(wood,0x4d3728,f(-1.363),f(1.318),.131,.117,9)
        rod(wood,cream,f(1.129),f(1.329),.123,.122,9)
        rod(wood,iron,f(.862),f(.979),.138,.14,10)
        if(i+10<n)rod(wood,teak,p(i*.29,.554,.913*side),p((i+10)*.29,.554,.913*side),.11)
        if(cross)ring(wood,iron,p(i*.29,.367,1.248*side),.308,.072,null,18,6)
      }
    }
  }
  pier(0,-20,65)
  pier(-9.34,0,64,true)
  for(const s of [-1,1]){
    const q=7.92*s
    rod(wood,iron,[q,.7,.67],[q,2.771,.67],.069)
    rod(wood,teak,[q,2.38,.67],[q,2.674,.67],.154,.188)
    ball(light,cream,[q,2.762,.67],[.156,.211,.156],null,10)
    rod(wood,iron,[q,2.953,.67],[q,3.131,.67],.232,.018)
    for(let j=0;j<5;j++){
      const x=s*(1.381+j*.911),z=.172+.42*rand()
      const c=j%2?0x428287:0xba7d41
      box(wood,c,[x,.987,z],[.764,.412,.667])
      for(let i=0;i<=3;i++)box(wood,0xd69c6e,[x,.837+i*.115,z+.339],[.744,.027,.047])
      box(wood,0x764836,[x,1.196,z],[.703,.026,.538])
      for(let i=0;i<6;i++)ball(wood,[0xc14826,0xffaa31,cream][i%3],[x+(rand()-.5)*.561,1.247,z+(rand()-.5)*.361],[.101,.107,.103],null,8)
    }
  }
  // Narrow flights lead from the stone parapet down the face of the inlet.
  for(let j=0;j<40;j++){
    const y=9.929-.229*j
    box(wood,j%2?0xb58861:0xbd976b,[0,y,-19.196+j*.339],[1.726,.23,.367])
    if(j%5===0)for(const s of [-1,1])rod(wood,iron,[s*.794,y,-19.196+j*.339],[s*.794,y+.919,-19.196+j*.339],.032)
  }
  for(const s of [-1,1])rod(wood,teak,[s*.794,10.848,-19.196],[s*.794,2.084,-6.112],.05)
  // Working boathouse with slatted shutters, roof battens and a shaded awning.
  box(wood,0xe9d4a7,[2.084,1.784,-10.325],[3.144,2.114,3.524])
  for(const s of [-1,1]){
    const a=PI*.111*s
    box(wood,0x9a4429,[2.084+.875*s,3.012,-10.325],[1.934,.153,3.896],.036,[0,0,-a])
    for(let j=0;j<24;j++)rod(wood,j%4===0?0xaa563f:0xb85c39,[2.084,3.391,-12.222+j*.164],[2.084+1.808*s,2.726,-12.222+j*.164],.074,.071,6)
    box(wood,blue,[2.084+.462*s,1.741,-8.534],[.859,1.89,.1])
    for(let j=0;j<6;j++)box(wood,0x0e5055,[2.162+.132*s*j,1.727,-8.476],[.017,1.818,.03])
  }
  for(let i=0;i<10;i++)box(wood,i%2?cream:red,[.828+i*.281,2.437,-7.886],[.282,.066,1.489],0,[.259,0,0])
  for(const x of [.622,3.624])rod(wood,teak,[x,-1,-7.23],[x,2.31,-7.23],.082)
  box(wood,teak,[2.119,.671,-9.62],[3.416,.149,5.413])
  for(const z of [-11.813,-10.214,-8.831])rod(wood,iron,[3.616,-1.141,z],[3.616,.739,z],.139)
  b.finish()
  function gozzo(x,z,yaw,hue,phase){
    const g=launch('Gozzo',x,z,yaw,phase)
    const a=atelier(g,mats)
    function side(u,v,s,extra=0){
      const q=2*u-1,k=Math.sin(PI*u)**.569
      return [q*(2.693+.23*v),-.572+1.207*v+.287*q*q,s*((.684+.246*v)*k*(1-.114*q)+extra)]
    }
    for(const s of [-1,1]){
      a.sheet(wood,hue,35,9,(u,v)=>side(u,v,s))
      for(const [r,c,t] of [[.526,0x804429,.037],[.851,cream,.039],[1,teak,.063]])
        a.path(wood,c,Array.from({length:19},(_,i)=>side(i/18,r,s,.011)),t,23,6)
      for(const u of [.261,.428,.701]){
        const [x,y,z]=side(u,.97,s)
        a.path(wood,iron,[[x,y-.026,z],[x,y+.118,z+s*.086],[x,y-.177,z+s*.123]],.017,9,4)
        a.ball(wood,cream,[x,y-.203,z+s*.114],[.111,.226,.109],null,9)
      }
      a.rod(wood,cream,[-1.29,.676,s*.628],[-1.29,1.603,s*.631],.036)
      a.rod(wood,cream,[.417,.644,s*.727],[.417,1.633,s*.611],.041)
      a.path(wood,iron,[[-2.138,.786,s*.533],[-1.27,1.598,s*.638],[.449,1.633,s*.611],[1.521,.631,s*.742]],.016,9,4)
    }
    a.sheet(wood,0x7e5435,27,6,(u,v)=>{
      const [x,y,z]=side(u,.712,1)
      return [x,y,z*(2*v-1)]
    })
    for(let j=0;j<4;j++)a.box(wood,0xd79c66,[-1.59+j*.871,.514,0],[.222,.079,1.382])
    for(let j=0;j<8;j++)a.box(wood,j%2?cream:hue,[-.417,1.629+.061*sin(j*PI/7),-.691+.19*j],[1.929,.055,.194])
    a.rod(wood,teak,[.819,.329,0],[.819,2.731,0],.038)
    a.sheet(wood,red,7,2,(u,v)=>[.81-.686*u,2.721-.328*v*(1-u),.107*sin(u*6)])
    a.box(wood,iron,[-2.593,.444,0],[.422,.592,.454],.091)
    a.finish()
  }
  gozzo(126.6,-53.838,-.095,0x007271,.338)
  gozzo(138.39,-53.593,.082,0xbe4631,2.037)
  gozzo(128.52,-60.687,1.484,0x114d72,3.819)
  // Alternating glass floats drift on the same wave solution as the boats.
  const buoy=launch('Moorings',123.27,-50.717,-.25,1.191),a=atelier(buoy,mats)
  for(let j=0;j<9;j++){
    const z=.169*sin(j)
    a.ball(wood,j%2?red:cream,[j*.941,.063,z],[.159,.152,.152],null,9)
    if(j)a.rod(wood,teak,[j*.941-.941,0,.169*sin(j-1)],[j*.941,0,z],.013)
  }
  a.finish()
  // Enameled distance stones stand outside the paved shoulder. A shallow
  // relief of two flying wings identifies the route without a billboard.
  const posts=group(root),marks=atelier(posts,mats)
  for(const x of [-4,38,63,198,236,279]){
    const z=-3.418
    marks.box(wood,0xac8868,[x,.077,z],[.517,.212,.437],.047)
    marks.box(wood,0xe6d3ad,[x,.498,z],[.372,.714,.345],.049)
    marks.box(wood,blue,[x,.842,z],[.394,.173,.364],.044)
    for(const s of [-1,1]){
      marks.box(wood,cream,[x,.504,z+s*.171],[.304,.269,.02],.01)
      for(const q of [-1,1])marks.path(wood,blue,[[x,.456,z+s*.193],[x+.052*q,.532,z+s*.193],[x+.125*q,.547,z+s*.193]],.014,9,5)
    }
  }
  marks.finish()
  root.traverse(o=>{if(o.isMesh)o.castShadow=false})
  return (x,t,w={})=>{
    const close=Math.abs(x-132)<205
    dock.visible=close
    mats.light.emissiveIntensity=.19+5.1*(w.night||0)+2.29*(w.dusk||0)
    for(const f of floating){
      const {g,x:X,z:Z,yaw,phase}=f
      g.visible=close
      if(!close)continue
      const tide=wavePoint(X,Z,t,w.wind??.23)
      g.position.set(X+.134*sin(.62*t+phase),tide.y+.012,Z+.091*cos(.792*t+phase))
      const heading=yaw+.022*sin(.614*t+phase)
      g.rotation.y=heading
      g.rotation.z=(tide.dx*cos(heading)-tide.dz*sin(heading))*.697
      g.rotation.x=-(tide.dx*sin(heading)+tide.dz*cos(heading))*.79+.023*sin(t*1.164+phase)
    }
  }
}
