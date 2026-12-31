import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,sin,cos,max,min,round}=Math,white=0xf5f8fc,blue=0x152a4e,ink=0x0b1b2e,rose=0xe5466d,alloy=0x91acbb,grey=0xced9df
const sides=[-1,1]
// The L1 opening is cut along the same 44 longitudinal strips as the
// pressure hull. All heights are relative to the aircraft origin, in metres.
export function civilDoor(m){
 const {radius:r,length:L,code}=m
 const swell=code==='A388'?1.18:code.startsWith('B74')?1.31:1
 const k=r>3?2:r>2.5?3:r>1.8?4:r>1.5?5:r>1.1?6:7
 const lo=33-(r>2.5&&r<3||r>1.5&&r<1.8?k-1:k),hi=33+k
 const y=j=>r*sin((j-33)*PI/22)*(j>33?swell:1)
 return {x:L*.302,w:min(.075*L,max(.93,.35*r)),lo,hi,y:y(lo),height:y(hi)-y(lo),swell}
}
// Local coordinates are metres, nose along +X. Shared sections are resized
// from the actual airframe's length & span; moving parts are separate batches.
export function buildCivil(m){
 const {length:L,span:B,radius:R,style,clearance:H,code}=m
 const prop=style==='prop',aft=style==='aft',high=prop||/^RJ|^B46/.test(code)
 const double=code==='A388',hump=code.startsWith('B74')
 const group=new T.Group(),paint=new T.MeshStandardMaterial({roughness:.32,metalness:.23,vertexColors:true,side:T.DoubleSide})
 const glass=new T.MeshStandardMaterial({color:0x336686,transparent:true,opacity:.58,depthWrite:false,roughness:.15,side:T.DoubleSide})
 let prevTime,propSpin=0
 const batches=new Map(),props=[],gear=[],flaps=[],wheelsMoving=[],panels=[],reversers=[]
 group.name='WATA AIR / '+code
 function add(g,color,parent=group){
   const a=g.index?g.toNonIndexed():g
   if(g!==a)g.dispose()
   for(const name in a.attributes)if(name!=='normal'&&name!=='position')a.deleteAttribute(name)
   if(!a.attributes.normal)a.computeVertexNormals()
   const rgb=new T.Color(color),v=new Float32Array(a.attributes.position.count*3)
   for(let i=0;i<v.length;i+=3)rgb.toArray(v,i)
   a.setAttribute('color',new T.BufferAttribute(v,3))
   if(!batches.has(parent))batches.set(parent,[])
   batches.get(parent).push(a)
 }
 function axis(x,y,z,parent=group){
   const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
 }
 function box(c,x,y,z,l,h,w,parent,roll=0,sweep=0){
   add(new T.BoxGeometry(l,h,w).rotateZ(roll).rotateY(sweep).translate(x,y,z),c,parent)
 }
 function oval(c,x,y,z,l,h,w,n=10){
   add(new T.SphereGeometry(1,n,7).scale(l,h,w).translate(x,y,z),c)
 }
 function drum(c,x,y,z,r,l,r2=r,parent){
   add(new T.CylinderGeometry(r2,r,l,26).rotateZ(-PI/2).translate(x,y,z),c,parent)
 }
 function surface(coords,tri){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setIndex(tri);g.computeVertexNormals()
   return g
 }
 // Loft a pressure hull with an actual cutout for the windshield.
 const sections=[[-.5,.04,.42],[-.468,.27,.36],[-.40,.64,.15],[-.336,.89,.04],[-.278,1,0],[0,1,0],[.144,1,0],[.26,1,0],[.34,1,0],[.385,.97,0],[.418,.91,-.05],[.449,.78,-.14],[.47,.62,-.19],[.49,.37,-.23],[.5,.06,-.235]]
 const door=civilDoor(m),edge=door.w/(2*L)
 sections.splice(8,0,[.302-edge,1,0],[.302+edge,1,0])
 const vertices=[],closed=[],clear=[],opening=[]
 const N=44
 sections.forEach(([px,r,b],i)=>{
   const swell=double?1.18:hump&&i>5&&i<13?i===6?1.14:1.31:1
   for(let j=0;j<N;j++){
     const a=2*PI*j/N,up=cos(a),side=sin(a)
     vertices.push(px*L,R*(b+r*up*(up>0?swell:1)),R*r*side)
     if(!i)continue
     const k=(i-1)*N+j,q=(i-1)*N+(j+1)%N
     const panel=i>=12&&i<=13&&((j>=5&&j<=9)||(j>=34&&j<=38))
     const hatch=i===9&&j>=door.lo&&j<door.hi
     ;(panel?clear:hatch?opening:closed).push(k,q,q+N,k,q+N,k+N)
   }
 })
 add(surface(vertices,closed),white)
 const pane=new T.Mesh(surface(vertices,clear),glass);group.add(pane)
 const plug=axis(0,0,0),x1=door.x-door.w/2,x2=x1+door.w
 const edgeAt=j=>[vertices[(8*N+j)*3+1],vertices[(8*N+j)*3+2]]
 const ceiling=door.y+door.height
 // A curved plug with a bevelled reveal and a floor recessed into the
 // fuselage. On arrival the outer panel moves clear before sliding forward.
 add(surface(vertices,opening),white,plug)
 for(let i=door.lo;i<door.hi;i++){
   const [a,z]=edgeAt(i),[b,t]=edgeAt(i+1)
   const roll=Math.atan2(t-z,b-a),h=Math.hypot(t-z,b-a)
   for(const x of [x1,x2]){
     add(new T.BoxGeometry(.043,h+.005,.035).rotateX(roll).translate(x,(a+b)/2,(z+t)/2),alloy)
     box(ink,x,(a+b)/2,(z+t)/4,.042,h,( -z-t )/2)
   }
 }
 for(const j of [door.lo,door.hi]){
   const [y,z]=edgeAt(j)
   box(alloy,door.x,y,z,door.w,.044,.074)
   box(j===door.lo?0x334764:0xb5d2d9,door.x,y,z*.5,door.w,.055,-z)
 }
 box(ink,door.x,door.y+door.height*.5,0,door.w,door.height,.025)
 const stripe=(x,y,w,h,c,d=.025)=>{
   const z=-Math.sqrt(max(0,R*R-(y/(y>0?door.swell:1))**2))
   box(c,door.x+x,y,z-.008,w,h,d,plug)
 }
 stripe(0,.14*R,door.w*.19,.12*R,ink)
 stripe(0,.027*R,door.w*.225,.033*R,rose)
 stripe(0,-.015*R,door.w*.15,.013*R,alloy)
 stripe(.34*door.w,.025*R,.043*door.w,.14*R,grey)
 stripe(.34*door.w,.025*R,.025*door.w,.10*R,ink,.042)
 const k=min(.92,R*.54),seat=[.391*L,.31*R-1.13*k,-.31*R,k]
 for(const side of sides){
   box(blue,seat[0],seat[1],side*.31*R,k*.65,k*.18,k*.57)
   box(ink,.423*L,.05*R,side*.26*R,.025*L,.15*R,.51*R)
   for(const j of [5,8,10]){
     const p=i=>new T.Vector3().fromArray(vertices,(i*N+(side>0?j:N-j))*3)
     add(new T.TubeGeometry(new T.CatmullRomCurve3([p(11),p(12),p(13)]),6,.02*R,5),white)
   }
   const rows=double?[.03,.52]:[.18],n=min(78,max(5,round(.58*L/.78)))
   for(const y of rows)for(let i=0;i<n;i++){
     if(n>16&&(i===1||i===n-2||i===round(n*.56)))continue
     const x=(-.264+i*.588/n)*L
     if(side<0&&x>x1-.22&&x<x2+.22)continue
     oval(ink,x,R*y,side*R*Math.sqrt(1-(y/(double?1.18:1))**2),min(.17,L/n*.19),min(.215,.165*R),.041,8)
   }
   for(const x of [-.27,.323]){
     if(side<0&&x>0)continue
     box(alloy,x*L,.036*R,side*.993*R,.39*R,.91*R,.028)
     box(white,x*L,.035*R,side*1.002*R,.35*R,.863*R,.032)
     box(rose,x*L,.135*R,side*1.014*R,.19*R,.046*R,.024)
   }
   const end=side<0?x1-.025:.36*L
   box(blue,(end-.286*L)/2,-.226*R,side*.97*R,end+.286*L,.152*R,.04*R)
   box(rose,(end-.287*L)/2,-.33*R,side*.941*R,end+.287*L,.045*R,.032*R)
   if(side<0){
     stripe(0,-.226*R,door.w-.045,.152*R,blue,.04*R)
     if(door.y<-.36*R)stripe(0,-.33*R,door.w-.045,.045*R,rose,.032*R)
   }
 }
 function wing(start,end,x1,x2,y,chord,tip,rise,colour){
   const data=[],idx=[]
   for(const [x,z,h,c] of [[x1,start,y,chord],[x2,end,y+rise,tip]]){
     for(const [u,v] of [[.36,0],[.23,.053],[-.12,.057],[-.64,.006],[-.16,-.031],[.23,-.028]])data.push(x+c*u,h+c*v,z)
   }
   for(let i=0;i<6;i++){const j=(i+1)%6;idx.push(i,j,i+6,i+6,j,j+6)}
   idx.push(6,7,8,6,8,9,6,9,10,6,10,11)
   add(surface(data,idx),colour)
 }
 const sweep=prop?.047:aft?.155:.21,base=high?.76*R:-.38*R,c0=min(.246*L,.242*B)
 for(const s of sides){
   wing(0,s*.5*B,0,-L*sweep,base,c0,c0*.2,B*.026,grey)
   if(!prop&&!/^A3(06|10)|^B73[2-5]/.test(code)){
     const t=.5*s*B
     wing(t,t+s*.012*B,-sweep*L,-sweep*L-.03*L,base+B*.026,.192*c0,.06*c0,B*.046,rose)
   }
   // Upward hinged ground spoilers, following local sweep and dihedral.
   for(let j=0;j<4;j++){
     const section=.12+.069*j,k=section*2
     const chord=c0*(1-.8*k),width=.065*B
     const hinge=axis(-sweep*L*k-.18*chord,base+B*.026*k+.057*chord,s*section*B)
     hinge.rotation.order='YXZ'
     hinge.rotation.y=s*Math.atan(2*(L*sweep-.144*c0)/B)
     box(0x788f9e,-chord*.132,0,0,.272*chord,.03,width,hinge)
     box(0xc1d1d9,-chord*.14,.018,0,.201*chord,.011,width*.96,hinge)
     panels.push(hinge)
   }
   const flap=axis(-.118*L,base+.006*B,s*R)
   flaps.push(flap)
   wing(0,s*B*.155,0,-L*sweep*.23,0,.064*L,.041*L,B*.008,alloy)
   const parts=batches.get(group)
   batches.set(flap,[parts.pop()])
   wing(0,s*.191*B,-.365*L,-.46*L,(aft||prop?2.06:.34)*R,.132*L,.035*L,B*.018,white)
   oval(s<0?0xff2631:0x01cd8a,-L*sweep,base+B*.027,s*.499*B,.14,.068,.083)
 }
 const fin=.235*L,topY=max(2.23*R,.73*fin)
 const finShape=new T.Shape()
 finShape.moveTo(-L*.475,.34*R);finShape.lineTo(-L*.496,topY)
 finShape.lineTo(-L*.452,topY);finShape.lineTo(-L*.323,.8*R);finShape.lineTo(-L*.28,.45*R)
 add(new T.ExtrudeGeometry(finShape,{depth:.11*R,bevelEnabled:false}).translate(0,0,-.055*R),blue)
 for(const s of sides){
   box(rose,-.424*L,.63*topY,.058*s*R,.077*L,.034*L,.022)
   box(white,-.447*L,.74*topY,.058*s*R,.065*L,.009*L,.027)
 }
 const er=min(.63*R,.042*B)*(m.engines===4?.81:prop?.55:1)
 for(let i=0;i<m.engines;i++){
   const n=i>>1,s=i%2?1:-1,ex=m.engines===1?.5*L:aft?-.333*L:(.079-sweep*(.3+n*.33))*L
   const z=m.engines===1?0:s*(aft?R+er*.84:(.161+n*.152)*B),ey=m.engines===1?-.18*R:aft?.05*R:base-er*.85+B*(.01+n*.009)
   if(m.engines>1)box(alloy,ex-er*.52,ey+.63*er,z,2.44*er,1.17*er,.32*er)
   drum(blue,ex,ey,z,er*.86,2.35*er,er)
   if(!prop&&!aft){
     const sleeve=axis(ex-.61*er,ey,z)
     drum(0x43586c,ex-.395*er,ey,z,.934*er,.59*er,.964*er)
     for(let j=0;j<6;j++)drum(alloy,ex-(.108+.095*j)*er,ey,z,(.968-.005*j)*er,.021*er)
     drum(blue,.21*er,0,0,.952*er,.677*er,.979*er,sleeve)
     drum(alloy,-.097*er,0,0,.96*er,.05*er,.966*er,sleeve)
     reversers.push({sleeve,er,x:sleeve.position.x})
   }
   drum(alloy,ex+er*1.18,ey,z,er,.11*er)
   drum(ink,ex+er*1.245,ey,z,.88*er,.05*er)
   drum(ink,ex-er*1.41,ey,z,er*.58,.71*er,er*.75)
   drum(grey,ex+er*1.31,ey,z,.23*er,.36*er,.081*er)
   const fan=prop?axis(ex+1.46*er,ey,z):null
   if(prop)props.push(fan)
   const count=prop?6:20
   for(let j=0;j<count;j++){
     const a=j*2*PI/count
     if(prop)add(new T.BoxGeometry(.073,.134,er*2.21).translate(0,0,er*1.15).rotateX(a),ink,fan)
     else add(new T.BoxGeometry(.048,.065*er,.72*er).rotateX(.31).translate(0,0,.5*er).rotateX(a).translate(ex+er*1.28,ey,z),0x466079)
   }
 }
 for(const i of [0,-1,1]){
   const wheel=min(R*.195,.51)*(i===0?.78:1),h=H-R*.7,leg=axis((i?-.053:.316)*L,-R*.7,i*min(B*.097,R*1.62))
   gear.push(leg)
   box(alloy,0,-h*.5,0,wheel*.55,h,wheel*.55,leg)
   const wheels=i&&B>30?2:1
   for(let j=0;j<wheels;j++)for(const s of sides){
     const rim=axis((j-(wheels-1)/2)*wheel*2.19,-h+wheel,s*wheel*.59,leg)
     wheelsMoving.push({rim,wheel,main:!!i})
     add(new T.CylinderGeometry(wheel,wheel,.69*wheel,24).rotateX(PI/2),0x1e212b,rim)
     for(const q of [-1,1])add(new T.TorusGeometry(.89*wheel,.109*wheel,6,24).translate(0,0,q*wheel*.304),0x262a31,rim)
     add(new T.CylinderGeometry(.57*wheel,.57*wheel,.754*wheel,19).rotateX(PI/2),alloy,rim)
     add(new T.CylinderGeometry(.37*wheel,.37*wheel,.766*wheel,16).rotateX(PI/2),0x273341,rim)
     for(let k=0;k<7;k++){
       const a=k*2*PI/7
       box(0x95abb9,.241*wheel*cos(a),.241*wheel*sin(a),s*.393*wheel,.36*wheel,.058*wheel,.042*wheel,rim,a)
     }
     add(new T.CylinderGeometry(.17*wheel,.17*wheel,.86*wheel,9).rotateX(PI/2),alloy,rim)
   }
 }
 if(typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=1024;cv.height=160
   const ctx=cv.getContext('2d')
   ctx.fillStyle='#102751';ctx.font='900 104px system-ui';ctx.fillText('奶蛙航空   WATA AIR',8,119,1007)
   const decal=new T.CanvasTexture(cv);decal.colorSpace=T.SRGBColorSpace
   const mat=new T.MeshBasicMaterial({map:decal,transparent:true,depthWrite:false})
   for(const s of sides){
     const label=new T.Mesh(new T.PlaneGeometry(min(.21*L,4.3*R),.45*R),mat)
     label.position.set(.156*L,.598*R,s*(double?.89:.827)*R)
     label.rotation.order='YXZ';label.rotation.y=s>0?0:PI;label.rotation.x=-.65;group.add(label)
   }
 }
 for(const [parent,pieces] of batches){
   const mesh=new T.Mesh(mergeGeometries(pieces),paint)
   for(const p of pieces)p.dispose()
   mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh)
 }
 // A bevelled inner wall and the outer reveal surround the view of the
 // same moving wing and landscape. The cabin camera rides the airframe.
 const windowBay=axis(0,0,0)
 windowBay.visible=false
 function frame(w,h,depth,tint){
   const border=new T.Shape()
   border.moveTo(-2,-2);border.lineTo(2,-2);border.lineTo(2,2);border.lineTo(-2,2);border.closePath()
   const oval=new T.Path()
   for(let i=0;i<=72;i++){
     const a=i*2*PI/72,u=cos(a),v=sin(a),f=t=>Math.sign(t)*Math.pow(Math.abs(t),.66)
     const pt=[w*f(u),h*f(v)]
     if(!i)oval.moveTo(...pt);else oval.lineTo(...pt)
   }
   border.holes.push(oval)
   const surface=new T.Mesh(new T.ExtrudeGeometry(border,{depth:.014,bevelSize:.011,bevelThickness:.017,bevelSegments:5}),new T.MeshStandardMaterial({color:tint,roughness:.43}))
   surface.position.z=-depth;windowBay.add(surface)
 }
 frame(.242,.181,.265,0xb9bdc3);frame(.239,.179,.291,0x607079);frame(.248,.185,.308,0x203343)
 return {group,code,seat,airframe:m,door:plug,groundHeight:H,size:[L,topY+H,B],windowView(camera,hero,s){
   const x=L*(high?.171:.16),y=R*(high?-.033:.49)
   const direction=new T.Vector3(-.35,high?-.13:-.24,s).normalize()
   windowBay.position.set(x,y,s*(R+.055))
   // Preserve the horizon even on the starboard side.
   windowBay.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(),direction,group.up))
   windowBay.visible=true
   camera.position.copy(windowBay.position).applyQuaternion(hero.quaternion).add(hero.position)
   camera.quaternion.copy(hero.quaternion).multiply(windowBay.quaternion)
   camera.near=.028;camera.fov=74;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 },update(c){
   windowBay.visible=false
   const t=c.arrival?.t??0
   const ease=u=>u<0?0:u>1?1:u*u*(3-2*u)
   plug.position.set((door.w+.1)*ease((t-2.75)/1.03),.044*ease((t-2.55)/.38),-.167*ease((t-2.45)/.38))
   if(props.length){
     const dt=prevTime==null?0:max(0,min(.25,c.t-prevTime))
     const spin=c.arrival?1-ease(c.arrival.t/2.64):c.airLanding?.windDown??1
     propSpin=(propSpin+dt*(12+70*(c.throttle||0))*spin)%(2*PI)
     prevTime=c.t
     for(const v of props)v.rotation.x=propSpin
   }
   const state=c.landingState
   gear.forEach((leg,i)=>{
     const squat=(i?state?.mainSquat:state?.noseSquat)||0
     leg.scale.y=(.01+.99*(c.gearDown??1))*(1-squat)
     if(i===0)leg.rotation.y=-(c.grounded?c.steer||0:0)*.46
   })
   for(const {rim,wheel,main} of wheelsMoving){
     const turning=(state?(main?state.main:state.nose):c.grounded)
     rim.rotation.z=turning?-(c.travel||0)/wheel:0
   }
   for(const panel of panels)panel.rotation.z=-(state?.spoiler||c.speedBrake||0)*.94
   for(const {sleeve,er,x} of reversers)sleeve.position.x=x-er*.508*(state?.reverse||0)
   for(const f of flaps)f.rotation.z=(c.flaps||0)*.52
 },dispose(){
   const mats=new Set()
   group.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}})
   for(const mat of mats){mat.map?.dispose();mat.dispose()}
 }}
}
