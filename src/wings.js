import {gripTargets} from './wardrobe.js'
import {bone,skin,weights,sideName,solve,align,limit,bearing,forkAxis,forkAngle} from './rig.js'
import * as T from 'three'
import {PI,cos,sin,clamp,mix,smooth,mesh,group,windowAt,seedRandom} from './model.js'

const widths=[-1,-.81,-.51,-.21,-.045,0,.045,.21,.51,.81,1]
const {abs,sqrt,pow,exp}=Math
const palette=new Map()
function tint(hex) {
 if(!palette.has(hex)) palette.set(hex,new T.Color(hex))
 return palette.get(hex)
}
// A pair of feather webs. Sampling noise along the curved barbs rather than
// across the image gives each strand a continuous path out from the rachis.
function featherMap(){
 const n=256,h=768,rgba=new Uint8Array(n*h*4),rnd=seedRandom(1637)
 const noise=Float32Array.from({length:2048},()=>rnd()-.5)
 function fiber(t){
   const i=Math.floor(t)
   return mix(noise[i&2047],noise[(i+1)&2047],smooth(0,1,t-i))
 }
 for(let j=0;j<h;j++)for(let i=0;i<n;i++){
   const t=j/h,x=i/n*2-1,w=abs(x)
   const sweep=t-(.476-.108*t)*w+.084*w*w+.022*sin(9*t+w)+.006*sin(30*t+2*x)
   const phase=sweep+(x<0?2.88:0)+.0018*noise[(j>>2)&2047]*w
   const grain=.28*fiber(phase*103)+.54*fiber(phase*274)+.97*fiber(phase*581)
   const slit=Math.max(0,-fiber(phase*96)-.32)*w*w
   const shaft=x+.013*sin(t*11)
   const rachis=exp(-shaft*shaft*2460)*(1-t*t)
   const k=(j*n+i)*4
   // Fine down follows a more longitudinal grain along the shoulder.
   const strand=x+.101*sin(6*t+2*x)+.026*sin(t*17+3*x)-.22*t*x
   const down=.6*fiber(strand*23.86)+.89*fiber(strand*63.1)+.55*fiber(strand*142.7)
   const crack=Math.max(0,-fiber((sweep-.047*w)*43)-.365)*w
   const value=215+47*grain+24*down+16*(rnd()-.5)+38*rachis-11*w*w-93*slit-136*crack
   rgba[k]=rgba[k+1]=rgba[k+2]=Math.min(255,value)
   rgba[k+3]=255
 }
 const tex=new T.DataTexture(rgba,n,h)
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
const feather=featherMap()
const enamel=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91,
 map:feather,bumpMap:feather,bumpScale:.00051})
const ivory=0xfffdf6, chalk=0xf6f5f0, ink=0x33363f,slate=0x424449

// One mesh per wing. The extended pose and its flexed outer primaries have
// their own normals and share the same vane coordinates as the folded pose.
function surface(animated){
 const pos=[],opened=[],flexed=[],pitched=[],lifted=[],col=[],uv=[],indices=[],vanes=[]
 const skinIndex=[],skinWeight=[]
 function put(a,b,c,value,u,v,ripple=0,primary=-1) {
   pos.push(...a)
   if(animated) {
     // Skin by span in the unfolded pose. The coverts and their backing
     // share the same weights so the sheets stay together around a joint.
     const z=b[2]
     const joint=z<.32?0:z<.807?1:z<1.217?2:z<1.49||primary<.5?3:4
     const next=joint===4?Math.round(primary*9):joint+1
     const blend=joint===0?smooth(-.025,.224,z):joint===1?smooth(.328,.773,z)
       :joint===2?smooth(.819,1.211,z):joint===3?smooth(1.22,1.48,z):smooth(1.5,1.713,z)
     skinIndex.push(joint,next,0,0)
     skinWeight.push(1-blend,blend,0,0)
     opened.push(...b)
     // In flight the pectoral muscles fill out the root while the
     // leading edge is drawn back into the shoulder, close to the neck.
     const root=1-smooth(.024,.537,z)
     if(root>0){
       const k=clamp((z+.043)/1.377)
       const fore=shape(k,0,0,true)[0],aft=shape(k,1,0,true)[0]
       const chord=clamp((b[0]-fore)/(aft-fore))
       const mid=shape(k,chord,0,true)[1]
       const thickness=(b[1]-mid)*.887*root
       lifted.push(b[0]*(1-.334*root),b[1]+thickness-.021*root,z-.053*root)
     }else lifted.push(...b)
     const w=smooth(.92,2.08,b[2])
     flexed.push(b[0]-.076*w,b[1]+.067*w+.171*w*w,b[2]-.057*w)
     // The trailing edge responds after the wrist. Pitch around the
     // leading third of the chord and allow each primary some torsion.
     const pitch=.132*smooth(.22,1.64,b[2])
     pitched.push(b[0]-.024*w,b[1]+(b[0]-.026)*pitch+ripple,b[2]+ripple*.61)
   }
   const k=tint(c)
   col.push(k.r*value,k.g*value,k.b*value)
   uv.push(u,v)
 }
 function patch(across,along,f,flip=false){
   const base=pos.length/3
   if(across===widths.length-1)vanes.push([base,along])
   for(let j=0;j<=along;j++)for(let i=0;i<=across;i++){
     f(i,j/along)
     if(i&&j) {
       const d=base+i+j*(across+1),a=d-across-2,b=a+1,c=d-1
       if(flip)indices.push(a,c,b,c,d,b)
       else indices.push(a,b,c,c,b,d)
     }
   }
 }
 function soften(g){
   // At the end of each narrow vane, blend the edge normals towards the
   // shaft. This removes glints from the nearly degenerate closing faces.
   g.computeVertexNormals()
   const ns=g.attributes.normal
   const center=new T.Vector3(),edge=new T.Vector3()
   for(const [base,rows] of vanes){
     for(let i=0;i<=rows;i++){
       const j=base+i*widths.length
       const shaft=base+Math.max(1,Math.min(rows-1,i))*widths.length+5
       center.fromBufferAttribute(ns,shaft)
       for(let k=0;k<widths.length;k++){
         edge.fromBufferAttribute(ns,j+k)
         const smooth=i<1||i>=rows-1?.96:.28+.24*widths[k]**2
         edge.lerp(center,smooth).normalize()
         ns.setXYZ(j+k,edge.x,edge.y,edge.z)
       }
     }
   }
 }
 function build(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(col,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.setIndex(indices);soften(g)
   if(animated){
     g.setAttribute('skinIndex',new T.Uint8BufferAttribute(skinIndex,4))
     g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4))
     g.morphAttributes.position=[];g.morphAttributes.normal=[]
     for(const p of [opened,flexed,pitched,lifted]){
       const pose=new T.BufferGeometry()
       pose.setAttribute('position',new T.Float32BufferAttribute(p,3))
       pose.setIndex(g.index);soften(pose)
       g.morphAttributes.position.push(pose.attributes.position)
       g.morphAttributes.normal.push(pose.attributes.normal)
     }
   }
   g.computeBoundingSphere()
   return g
 }
 return {put,patch,build}
}
const cx=-.226,cy=1.535,cz=.214
const relative=(x,y,z)=>[x-cx,y-cy,z-cz]

// u runs from the shoulder around the wrist. Chord v runs back to the
// feather tips. Both poses share the same airfoil and overlap coordinates.
function shape(u,v,h,open){
 const k=clamp(u),d=clamp(v)
 const radius=pow(sin(PI*k),.55)*pow(sin(PI*pow(d,.72)),.81)
 if(!open){
   const front=-.17+.515*pow(k,.749)+.072*sin(PI*k)
   const back=-.617-.403*sin(1.434*k)
   const x=mix(front,back,v)
   const y=mix(1.626-.364*u+.046*sin(PI*k),1.511-.183*u,d)-.094*sin(PI*d)+.024*sin(PI*d*2)
   const z=.197+.113*k+.042*sin(PI*k)+.031*sin(PI*d)-(.102+.062*k)*pow(d,3)
   return relative(x,y,z+h*(.008+.143*radius))
 }
 const front=-.02-.094*sin(PI*2*k)+.178*sin(k*PI*.88)
 const back=-.58-.162*sin(k*PI*.94)
 const x=mix(front,back,v)
 const z=.171+1.302*u+.166*d*k
 // Close the upper and lower coverts on either side of the flight
 // feathers. Beyond the elbow the arm narrows as it approaches the hand.
 const sweep=smooth(.3,.98,k)
 const thin=smooth(.224,.794-.136*sweep,d)
 const y=1.524+.14*sin(k*PI)+.102*k-.133*v+.061*sin(PI*d)+h*(.012+.11*radius)*(1-.858*thin)
 return relative(x,y,z)
}
// Broadly elliptical ends with a late taper. Cosine sampling reserves
// more cross sections for the densely curved shoulders and tips.
function profile(t,round){
 const end=Math.max(0,1-(1-t)/round)
 return (.35+.65*smooth(0,.42,t))*sqrt(Math.max(.0003,1-end*end))
}
function wingGeometry(){
 const {put,patch,build}=surface(true)
 const rnd=seedRandom(3731)
 // A continuous down-covered leading edge beneath the contour feathers.
 for(const top of [-1,1]) {
   patch(36,22,(i,t)=>{
     const u=i/36,v=t*.598
     const h=top*.92*sqrt(1-(2*t-1)**44)*sqrt(1-(2*u-1)**22)
     put(shape(u,v,h,false),shape(u,t*(.673-.148*smooth(.24,1,u)-.102*smooth(.738,1,u)),h,true),ivory,
         .881+.202*sin(t*PI)+.037*top,.44*u+.109*t+.02*sin(u*6),.21+.037*u+.019*cos(u*6)+.89*t)
   },top>0)
 }
 function vane(u,v0,v1,width,layer,color,opts={}){
   const {fan=-1,side=1,shift=0,steps=14,curl=0,long=false}=opts
   const gap=rnd()*.011, split=rnd()*.235+.586
   const dim=.954+.084*rnd(),bulge=(rnd()-.5)*.008
   const round=(long?.117:.176)+.107*rnd()+.052*Math.max(0,fan),offset=.11*rnd(),scale=.84-.136*rnd()
   const bend=fan>=0?.063*fan*fan:0
   const start=shape(u,v0,1,true)
   patch(widths.length-1,steps,(i,s)=>{
     const t=.5-.5*cos(s*PI),x=widths[i],e=abs(x)
     const arch=sin(t*PI)
     const cut=gap*exp(-((t-split)**2)/.0014)*e**8
     const plume=profile(t,round)
     const edge=x*width*plume*(x<0?.906:1.066)
     const v=mix(v0,v1,t)-cut
     const base=u+curl*arch+shift*t
     const skirt=edge*Math.min(1,(x<0?base:1-base)/(width*1.1))
     const span=base+skirt
     const cover=smooth(.01,.32,t)
     const raised=.004*exp(-x*x*839)*(1-.65*t)
     const loft=(.018*(1-e*e)+raised+.019*x+bulge)*plume
     const height=side*(layer+loft-.254*(1-cover))
     const folded=shape(base+skirt*(long?1-.78*smooth(.64,1,t):1),v,height,false)
     const swept=long?0:smooth(.732,1,span)*.316*v*v
     const openChord=v+(side<0?.088*t:0)-swept
     const ext=shape(span,openChord,long?.088*height:height,true)
     if(!long&&side>0)ext[1]+=.074*(layer-.981)*cover
     if(long){
       // At rest the dark webs lie flush, stacked along the tail. The
       // visible width is measured across each web, not down the sweep.
       const fold=smooth(.582,.902,t),edgeWidth=edge*(1+.19*arch)
       const tip=shape(base,v,height,false)
       folded[0]=mix(folded[0],tip[0]-.229*edgeWidth,fold)
       folded[1]=mix(folded[1],tip[1]-.396*edgeWidth-.074+.085*base,fold)
       folded[2]=mix(folded[2],.132+.226*(1-v)+.248*(1-v)**2+.051*base+.172*edgeWidth-cz,fold)
     }
     if(fan>=0){
       // The primaries rotate around the hand as they open. Rotate each
       // entire cross section too, so its width survives the wrist turn.
       const turn=smooth(.14,.82,t)
       const X=-.728+.816*pow(fan,2.32)-.068*sin(fan*PI)*fan-cx
       const Z=1.084+1.047*fan+.053*sin(PI*fan)+.018*sin(3*PI*fan)-cz
       const theta=turn*pow(fan,1.5)*1.669
       const notch=smooth(.37,.777,t)*smooth(.237,.856,fan)
       const web=edge*1.454*(1-(x<0?.396:.599)*notch)
       ext[0]=mix(start[0],X,t)-bend*arch+web*sin(theta)
       ext[2]=mix(start[2],Z,t)-bend*.382*arch+web*cos(theta)
       // Inboard remiges sit in the airfoil. Project the rotated
       // section back to the camber line before the fingers separate.
       const along=ext[2]+cz-.171
       let chord=v
       for(let n=0;n<2;n++){
         const span=clamp(along/(1.302+.166*chord))
         const nose=shape(span,0,0,true)[0],back=shape(span,1,0,true)[0]
         chord=clamp((ext[0]-nose)/(back-nose))
       }
       const hand=shape(along/(1.302+.166*chord),chord,0,true)
       const free=smooth(1.329,1.803,along)
       const curl=(.086*fan-.037+.019*sin(fan*12))*t*t
       ext[1]=mix(hand[1]+.004*x*plume,ext[1]+curl+(.011*e*e+.012*x)*plume*turn,free)
       folded[1]+=(.026*fan-.009)*pow(t,2.42)
       folded[2]+=.014*arch*t+.009*fan*turn
     }
     const shaft=(long?.584:.059)*exp(-x*x*684)*(1-.44*t)
     const shade=dim*(.946+.191*cover-(long?.267:.079)*e**4+shaft-.038*x-.042*arch+(long?.087*t-.074*x:0))
     const spring=fan<0?0:.024*fan*t*t*(sin(24*fan)+x*plume*.44)
     put(folded,ext,color,shade,(x+1)*.5,offset+t*scale,spring,fan)
   },side>0)
 }
 // Dark secondaries and ten primary quills tucked beneath pale coverts.
 for(let i=0;i<14;i++) {
   const u=.029+i*.044
   vane(u,.188,.852+.099*sin(u*PI)+.006*sin(i*1.56),.045,.918, i<3?slate:ink,
        {steps:18,long:true,curl:-.011,shift:-.007})
 }
 for(let i=0;i<10;i++){
   const f=i/9,u=.618+i*.0397
   const l=.947+.055*sin(2.01*f)+.004*sin(10.42*f)
   vane(u,.184,l,.064,.922+.029*f,i<7?ink:0x2a2d33,{fan:f,steps:23,long:true,curl:-.016})
 }
 for(let i=0;i<14;i++){
   const u=.038+.071*i+.004*sin(i*2.03)
   const length=.806-.192*smooth(.313,1,u)+.011*cos(i*2.91)+.018*sin(i*.81)
   vane(u,.13,length,.061+.008*rnd(),.981,i%3?chalk:ivory,
        {steps:17,shift:-.012*sin(3.13*u),curl:.04*sin(4.3*u)})
 }
 for(let i=0;i<15;i++){
   const u=.033+.066*i+.007*sin(i*2.1)
   vane(u,.051,.54-.158*u+.029*sin(i*1.18)+.014*cos(i*2.74),.057+.012*rnd(),1.019,i%3?ivory:chalk,
        {steps:15,curl:.056*sin(PI*u),shift:.013*sin(i*.97)})
 }
 for(let i=0;i<17;i++){
   const u=.031+.0587*i
   vane(u,.024,.328-.081*u+.036*sin(i*2.32)+.019*cos(i*1.3),.053+.01*rnd(),1.046,ivory,
        {steps:12,curl:.036*sin(PI*u),shift:.012*sin(i*1.56)})
 }
 for(let i=0;i<14;i++){
   const u=.034+.0717*i
   vane(u,.024,.708-.212*smooth(.32,1,u)+.009*sin(i*2.12),.067,.973,ivory,{side:-1,steps:13,curl:-.006})
 }
 // Folded alula bears on the leather grip. During takeoff it lies against
 // the leading edge at the wrist, leaving the outer primaries free to open.
 function wrist(t,a,r){
   const arch=pow(Math.max(.00001,sin(t*PI)),.37)
   const w=(.102-.061*t)*arch*r
   const x=mix(.089,.493,t)
   const y=mix(1.394,1.246,t)+.011*sin(2*PI*t)+w*cos(a)
   const z=mix(.331,.296,t)+w*.88*sin(a)
   const folded=relative(x,y,z)
   const u=.691+.259*t, v=.132-.043*t+.043*arch*sin(a)
   const ext=shape(u,v,.36+.192*arch*cos(a),true)
   return [folded,ext]
 }
 patch(28,28,(i,t)=>{
   const [a,b]=wrist(t,i*PI/14,1)
   put(a,b,t<.392?chalk:ink,.87+.114*sin(PI*t),i/28,t)
 })
 // Remiges curl over a single supported wrist. Shorter pale feathers
 // overlap their roots to give a soft edge to the dark alula.
 for(let j=0;j<11;j++){
   const start=j*.5712-.913
   const offset=rnd()*.118
   const end=.607+.044*sin(j*2.12)+.064*sin(start*2)
   for(const pale of [false,true]){
     patch(widths.length-1,pale?12:17,(i,s)=>{
       const t=.5-.5*cos(PI*s),k=widths[i], arc=sin(PI*t)
       const plume=profile(t,pale?.285:.223)
       const a=start+.456*k*plume+.19*arc
       const q=pale?mix(.152,end,t):mix(.277,.962+.027*cos(j*2.74),t)
       const relief=(.028*(1-k*k)+.013*k)*plume
       const [p,b]=wrist(q,a,(pale?1.079:1.042)+relief-.13*(1-smooth(0,.4,t)))
       b[1]+=.0055*arc
       if(!pale)p[1]-=.006*t*t
       put(p,b,pale?ivory:ink,(.91+.16*t)*(1-.091*k**4),(k+1)*.5,offset+t*.83)
     },true)
   }
 }
 return build()
}
// Share within a single pelican only. WebGPU can widen joint index
// attributes, while the GL shader expects the original packed indices.
const wingPairs=new WeakMap()
// Contact coordinates in rider space. Keep the shoulder and the primaries
// stationary while the leading edge bends up to each grip or instrument.
const helm=[.482,1.236,.282],flightStick=[.38,1.236,.424]
const controls={
  ...gripTargets,
  chopper:[.5,1.426,.429],roadster:[.455,1.572,.231],
  rally:[.44,1.463,.215],formula:[.565,1.604,.225],vespa:[.497,1.414,.371],
  speedboat:helm,catamaran:helm,tug:helm,sub:helm,sail:helm,carrier:helm,
  liner:helm,destroyer:helm,jetski:[.434,1.245,.301],
  glider:flightStick,heli:flightStick,blimp:flightStick,plane:flightStick,
  starship:flightStick,rocket:flightStick,shuttle:flightStick,jet:flightStick,rover:[.42,1.382,.302]
}
const steeringRims=new Set(['buggy','muscle','pickup','van','semi','kart','vintage'])
const neutral=[.39,1.23,.305]
function foldedGrip(geometry){
  const {position,skinIndex,skinWeight}=geometry.attributes
  const subset=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)+cx
    if(x<-.185)continue
    const grip=smooth(-.185,.373,x)
    const mid=.172*4*grip*(1-grip)
    const a=skinWeight.getX(i)
    subset.push([i,a,mid,grip])
    skinIndex.setZ(i,11)
    skinIndex.setW(i,12)
  }
  let previous
  return spread=>{
    if(previous===spread)return
    previous=spread
    const folded=1-smooth(0,.786,spread)
    // Blend out the folded IK chain while the primaries unfold. Both
    // sides share the weight buffer but have independent joint matrices.
    for(const [i,a,mid,grip] of subset){
      const remain=1-folded*(mid+grip)
      skinWeight.setXYZW(i,a*remain,(1-a)*remain,mid*folded,grip*folded)
    }
    skinWeight.needsUpdate=true
  }
}
export function wing(root,s,chest){
 const suffix=sideName(s)
 const pivot=bone(chest,'Shoulder'+suffix,cx+.162,cy-1.513,cz*s)
 pivot.rotation.order='YXZ'
 pivot.scale.z=s
 if(!wingPairs.has(root)){
   const geometry=wingGeometry()
   wingPairs.set(root,{geometry,grip:foldedGrip(geometry)})
 }
 const {geometry,grip}=wingPairs.get(root)
 const web=new T.SkinnedMesh(geometry,enamel)
 web.castShadow=web.receiveShadow=true
 web.name='Pelican remiges'
 // Bone offsets follow the leading third of the airfoil, from the body
 // to the manus. The outer five remiges can then separate at their tips.
 const bones=[]
 function link(parent,name,x,y,z){
   const b=new T.Bone()
   b.position.set(x,y,z)
   b.name=name+suffix
   b.rotation.order='XYZ'
   parent.add(b);bones.push(b)
   return b
 }
 const anchor=link(web,'Scapula',0,0,0)
 const arm=link(anchor,'Humerus',0,.012,.035)
 const elbow=link(arm,'Elbow',-.025,.131,.51)
 const wrist=link(elbow,'Carpus',.163,.015,.496)
 const hand=link(wrist,'Manus',-.027,-.068,.319)
 const tips=[]
 for(let j=0;j<5;j++)tips.push(link(hand,'Primary '+(j+6),-.269+.095*j,-.036,.113))
 // A second, folded chain bears the grip load in the riding morph.
 // Unlike the spread arm it is solved in 3D from the actual handle target.
 const A=.504,B=.493
 const reach=link(anchor,'FoldedHumerus',0,0,0)
 const forearm=link(reach,'FoldedUlna',0,-A,0)
 const pad=link(forearm,'Alula',0,-B,0)
 const local=new T.Vector3(...relative(...neutral)),target=new T.Vector3()
 const origin=new T.Vector3(),joint=new T.Vector3(),pole=new T.Vector3(-.436,-.736,.427)
 const matrix=new T.Matrix4(),qa=new T.Quaternion(),qb=new T.Quaternion()
 function contact(){
   solve(origin,local,pole,A,B,joint)
   align(qa,origin,joint);align(qb,joint,local)
   reach.quaternion.copy(qa)
   forearm.quaternion.multiplyQuaternions(qa.invert(),qb)
   pad.quaternion.copy(qb).invert()
 }
 contact()
 web.updateWorldMatrix(true,true)
 web.bind(new T.Skeleton(bones))
 web.boundingSphere=new T.Sphere(new T.Vector3(),2.43)
 pivot.add(web)
 function pose(spread,t,dy,tap,flight=0,beat=0,offset=0,id,motion){
   const press=s>0?(windowAt(-.094,.069,.123,.229,tap)+windowAt(.251,.402,.459,.622,tap))*(1-spread):0
   const air=clamp(flight)*spread
   const bank=.012*sin(2.11*t+s*.6)
   const up=Math.max(0,beat),down=Math.max(0,-beat),rising=Math.max(0,offset)
   const rise=beat*.731+.098*offset
   const glide=.043+.016*sin(2.19*t+s*.19)
   pivot.position.y=cy-1.513-.014*(1-spread)
   pivot.position.x=cx+.162+.026*press
   pivot.rotation.z=(-dy/.65+.102*press)*(1-spread)
   pivot.rotation.y=-s*mix(-.126*press+.226*sin(spread*PI)-spread*(.045+.043*sin(t*3.3)),.039-.034*beat,air)
   pivot.rotation.x=-s*spread*(.103+.12*sin(4.32*t)+.066*sin(t*2.11)*s)*(1-air)
   web.scale.set(1+.254*air,1+.296*air,1+.359*air)
   grip(spread)
   const [x,y,z]=motion.hand?(s>0?motion.hand:[.02,1.04,.49]):controls[id]||neutral
   const turn=steeringRims.has(id)?-.85*motion.steer:0
   const riseAtRim=-s*z*sin(turn)
   target.set(x+riseAtRim*sin(.423)+.036*press,y+riseAtRim*cos(.423)+.025*press,s*z*cos(turn))
   if(!id)target.sub(bearing).applyAxisAngle(forkAxis,forkAngle(motion.steer)).add(bearing)
   if(spread<.786){
     web.updateWorldMatrix(true,false)
     matrix.copy(web.matrixWorld).invert().multiply(root.matrixWorld)
     local.copy(target).applyMatrix4(matrix)
     contact()
   }

   // Positive offset is the recovery stroke. Raise the elbow first and
   // fold the hand aft. The hand lags behind the loaded downstroke.
   arm.rotation.set(-air*(glide+rise+bank),air*(-.068-.108*rising-.074*up),air*(.026+.059*offset))
   elbow.rotation.set(air*(.043+.127*offset-.106*beat),air*(.143+.232*rising+.08*up),air*(.056*offset-.024*beat))
   wrist.rotation.set(air*(.006+.334*offset+.266*up+.106*beat),-air*(.124+.516*rising+.182*up),air*(.023+.138*offset-.043*up-.124*down))
   hand.rotation.set(air*(.106*offset+.115*beat-.047),-air*(.051+.135*rising),air*(.016+.124*offset-.027*up-.146*down))
   for(let j=0;j<tips.length;j++){
     const twist=.026*sin(t*8.3-1.53*j+s*.2)+.015*sin(t*3.18+j*.85)
     tips[j].rotation.set(air*(.087*offset+twist-.039*beat),air*(j-1.6)*(.053+.039*rising-.011*beat),air*(.019+.11*offset-.086*down+twist))
   }
   const impulse=spread*motion.flightFlex
   arm.rotation.x=limit(arm.rotation.x-.58*impulse,-1.06,.965)
   elbow.rotation.x=limit(elbow.rotation.x-.318*impulse,-.422,.413)
   wrist.rotation.x=limit(wrist.rotation.x+.647*impulse,-.742,.926)
   hand.rotation.z=limit(hand.rotation.z+.363*impulse,-.34,.34)
   const flex=mix(.47+.454*sin(t*4.32-.91+.06*s),.326-.305*offset-.143*beat+.049*sin(4.6*t),air)
   const pitch=mix(.87*sin(t*4.32-1.72)+.113*sin(t*9.99+s),.074+.631*offset-.295*beat+.092*sin(6.38*t+s),air)
   const weights=web.morphTargetInfluences
   weights[1]=spread*flex
   weights[2]=spread*pitch
   weights[3]=air
   weights[0]=spread-weights[1]-weights[2]-air
 }
 pose.pad=pad;pose.target=target;pose.web=web
 return pose
}

export function train(tail){
 const {put,patch,build}=surface(false)
 const rnd=seedRandom(23)
 // Broad ivory rectrices follow a shallow dished fan. The shorter upper
 // and lower coverts follow the same envelope at the base of the fan.
 for(let layer=0;layer<3;layer++){
   const count=layer===0?6:5,side=layer===2?-1:1
   for(let i=-count;i<=count;i++){
     const a=i/count,k=abs(a),offset=rnd()*.115
     const length=(layer?.397:.468)-(layer?.089:.086)*k**1.8+.008*(rnd()-.5)
     patch(widths.length-1,layer?12:17,(j,s)=>{
       const t=.5-.5*cos(s*PI),v=widths[j],arc=sin(PI*t)
       const span=profile(t,layer?.282:.176),edge=.041*v*span
       const x=.081-length*t
       const z=(a*(.071+.103*t)+edge)*(layer===2?.741:1)
       const y=.01+.044*t+.014*arc-.033*k*k*t+side*(
         (layer?.011+.013*arc:0)+(.0026*(1-v*v)+.0006*exp(-890*v*v)+.0023*v)*span)
       put([x,y,z],null,i%3?chalk:ivory,.932+.166*t-.112*v**4+.022*arc,(v+1)*.5,offset+t*.82)
     },side>0)
   }
 }
 const fan=bone(tail,'Rectrices',-.136)
 const web=mesh(tail,build(),enamel)
 web.name='Pelican tail fan'
 weights(web.geometry,(_,i,p)=>[0,1,smooth(.035,.292,-p.getX(i))])
 tail.updateWorldMatrix(true,true)
 skin(web,new T.Skeleton([tail,fan]))
 return motion=>{
   fan.rotation.set(motion.flutter*.229,motion.flutter*.576,motion.fan)
 }
}
