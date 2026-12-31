import * as T from 'three'
import {surface,enrichAirfield,verticalField,grassField,rescuePort,windbreak} from './recoveryWorks.js'
import {builder, field, fBm} from './expeditionArt.js'
import {localCeiling,groundBlend,terrain,groundDisc,chopMap,landGrain} from './groundBlend.js'
import {group, seedRandom, tau, sin, cos, smooth, clamp} from './model.js'

// Coordinates are metres, +X is runway heading, with nominal touchdown at 0.
const grey=0xa9b5bc, white=0xeee9d8, orange=0xf85a1f, glass=0x17324a, gold=0xfdb243
const batch=parent=>builder(parent,new T.MeshStandardMaterial({vertexColors:true,roughness:.75}),false)
function canvasMap(size,draw,repeat=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  draw(canvas.getContext('2d'),size)
  const tex=new T.CanvasTexture(canvas)
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
// Tileable multi-scale ground mottling shared by valley floor and hills.
function scrub(){
  const rand=seedRandom(9391)
  return canvasMap(512,(c,n)=>{
    c.fillStyle='#f2f2e8';c.fillRect(0,0,n,n)
    for(const k of [4,8,18,43,107,220,501]){
      const tile=document.createElement('canvas')
      tile.width=tile.height=k+2
      const ctx=tile.getContext('2d'),img=ctx.createImageData(k+2,k+2)
      const cells=Array.from({length:k*k},()=>Math.floor(62+193*rand()))
      for(let y=0;y<k+2;y++)for(let x=0;x<k+2;x++){
        const v=cells[y%k*k+x%k]
        img.data.set([v*.91,v,v*.77,255],4*(y*(k+2)+x))
      }
      ctx.putImageData(img,0,0)
      c.globalAlpha=.21
      c.drawImage(tile,1,1,k,k,0,0,n,n)
    }
  },true)
}
function pavement(root,map,x,z,width,length,y,tint){
  const plane=new T.Mesh(new T.PlaneGeometry(width,length),new T.MeshStandardMaterial({map,color:tint,roughness:.89}))
  plane.rotation.x=-Math.PI/2
  plane.position.set(x,y,z)
  plane.receiveShadow=true
  root.add(plane)
  return plane
}
function padMap(){
  const rand=seedRandom(841)
  return canvasMap(1024,(c,s)=>{
    c.translate(s/2,s/2)
    c.fillStyle='#8d9191';c.fillRect(-512,-512,s,s)
    c.strokeStyle='#353a3c';c.lineWidth=2
    for(let x=-512;x<512;x+=64)for(let z=-512;z<512;z+=64)c.strokeRect(x,z,64,64)
    const ring=(r,color,w)=>{
      c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    c.fillStyle='#393d42';c.beginPath();c.arc(0,0,466,0,tau);c.fill()
    ring(468,'#f7b337',15);ring(420,'#dddcca',4);ring(228,'#eda646',18)
    for(let i=0;i<72;i++){
      c.fillStyle=i%6?'#c9cabc':'#fed67a'
      c.fillRect(-3,365,6,i%6?17:42)
      if(i%18===0){c.fillRect(-8,204,16,126);c.fillRect(-70,336,140,7)}
      c.rotate(tau/72)
    }
    c.fillStyle='#efe7d1';c.font='bold 270px sans-serif';c.textAlign='center';c.fillText('W',0,93)
    const burn=c.createRadialGradient(0,0,0,0,0,285)
    burn.addColorStop(0,'#0b0c0ed6');burn.addColorStop(1,'#15151000')
    c.fillStyle=burn;c.fillRect(-300,-300,600,600)
    for(let i=0;i<29000;i++){
      c.fillStyle=i%2?'#16161635':'#ffffff1d'
      c.fillRect(rand()*1024-512,rand()*1024-512,1+rand()*4,1+rand())
    }
  })
}

// Persistent, camera-facing quads. Tyre puffs stay behind at the spot
// each wheel spun up. The VTOL plume pushes dust radially away instead.
function groundBlast(root){
  const rand=seedRandom(8908),p=new T.Object3D()
  const haze=canvasMap(128,(c,n)=>{
    const img=c.createImageData(n,n)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const mask=1-smooth(.07,.49,Math.hypot(i/n-.5,j/n-.5))
      const alpha=255*mask*(.69+.57*fBm(i*.049,j*.049))
      img.data.set([255,255,255,alpha],(j*n+i)*4)
    }
    c.putImageData(img,0,0)
  })
  const mist=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:haze,transparent:true,depthWrite:false
  }),68)
  root.add(mist);mist.frustumCulled=false
  const seeds=Array.from({length:mist.count},(_,i)=>[rand(),rand(),rand()*tau,i%2?1:-1])
  return (r,t,hero,camera)=>{
    const wing=r.type==='wing',a=r.contactAge
    const payload=r.id==='starliner',disc=r.id==='saucer',grass=r.id==='rocket'
    const hull=r.id==='interceptor'?.68:disc?.56:grass?.7:payload?.61:1
    const momentum=wing?clamp((r.touchSpeed||89)/91):Math.sqrt(clamp((r.landingBurn||0)*1.54))
    const force=wing?momentum:a<0?momentum:grass?1:disc?.33:.72
    mist.visible=wing?a>=0&&a<3.1:r.height<23&&a<1.9&&(a>=0||r.landingBurn>.01)
    if(!mist.visible)return
    mist.material.color.set(wing?0xdee4e9:grass?0xb49260:disc?0x81dada:0xdde0df)
    mist.material.opacity=force*(wing?.18*(1-smooth(.4,3.1,a)):
      .24*(1-smooth(0,1.9,a))*(1-smooth(0,23,r.height)))
    let n=0
    for(const [offset,k,angle,side] of seeds){
      const dt=wing?a-offset*.49:grass?Math.max(0,a)+offset*.16:(offset+t*.68)%1
      if(dt<0)continue
      const d=(1+dt*(9+8*k))*hull,s=(wing?.42+(1.7+k*2)*dt:1.3+8*dt)*hull
      if(wing)p.position.set((r.touchX||0)+offset*.49*(r.touchSpeed||89)-1+dt*k*4,.36+dt*(.3+k),
        (r.touchZ||0)+side*((r.id==='interceptor'?1.02:1.303)+dt*k))
      else{
        // Plume origins follow the four liner nozzles, not the centre of the fuselage.
        const fore=angle<Math.PI
        const dx=payload?(fore?2.453:-4.334):0,dz=payload?side*(fore?.638:3.178):0
        p.position.set(hero.position.x+dx+d*cos(angle*2),.23+k*dt*(disc?.39:1.6),hero.position.z+dz+d*sin(angle*2))
      }
      p.scale.set(s*1.41,s*.84,1)
      p.quaternion.copy(camera.quaternion);p.rotateZ(angle+dt)
      p.updateMatrix()
      mist.setMatrixAt(n++,p.matrix)
    }
    mist.count=n;mist.instanceMatrix.needsUpdate=true
  }
}

function spaceport(root){
  const rand=seedRandom(913)
  const a=new T.Color(0x6b773d), b=new T.Color(0xd8c588), ridge=new T.Color(0x48594d)
  terrain(field(root,new T.MeshStandardMaterial({map:scrub(),aoMap:landGrain(494),vertexColors:true}),156,140,(u,v)=>{
    const x=(u-.6)*32000,z=(v-.5)*30000
    const k=fBm(x*.001,z*.001),q=fBm(x*.005,z*.005)
    const hill=smooth(400,2600,Math.hypot(Math.max(0,Math.abs(x-500)-2300),z))
    const y=-.35+hill*(300*(1+k)+260*k+90*q)
    const color=a.clone().lerp(b,clamp(.55+q)).lerp(ridge,hill*.75).multiplyScalar(.9+k*.36)
    return [x,y,z,color,x/494,z/494]
  }),12750)
  const m=batch(root),lights=builder(root,new T.MeshBasicMaterial({vertexColors:true}),false)
  surface(root,800,0,2800,55,0,'road',0x565963,13)
  surface(root,800,98,2800,29,-.031,'road',0x646769,14)
  surface(root,146,174,580,190,-.049,'slab',0xa6aaa4,17)
  m.box(0x887d6b,800,-.25,0,2800,.35,67)
  m.box(0x646465,800,-.22,98,2800,.32,29)
  m.box(0x999999,146,-.24,174,580,.28,190)
  m.box(gold,800,-.05,98,2800,.02,.32)
  for(let i=-465;i<2090;i+=45)m.box(white,i,.015,0,22,.035,.92)
  for(const s of [-1,1]){
    m.box(white,800,.014,26*s,2796,.025,.5)
    for(let x=-590;x<2200;x+=30){
      lights.gem(0xffefbd,x,.19,28*s,.26,.18,.26)
    }
    for(let i=0;i<7;i++){
      m.box(white,-572,.012,s*(3+i*3.4),36,.02,2)
      m.box(white,2172,.012,s*(3+i*3.4),36,.02,2)
      for(let j=0;j<3;j++)m.box(white,-390+i*145,.008,s*(12+j*2.1),23,.025,1.4)
    }
    m.box(white,-25,.023,s*10,44,.021,6)
    for(let j=0;j<54;j++)m.box(0x323539,rand()*320,.014,s*(2+rand()*5),15+rand()*160,.009,.04+rand()*.2,0,(rand()-.5)*.007)
    for(let j=0;j<27;j++){
      const x=-609-j*24
      lights.box(j<2?0x35ffac:0xffedbc,x,.34,s*(j%6?2:12),.93,.51,j%6?4:17)
    }
  }
  for(let x=-530;x<2200;x+=300){
    m.box(0x595c5b,x,-.12,58,17,.21,61)
    m.box(gold,x,.002,58,.31,.009,61)
    m.box(white,x,.005,41,11,.01,.28)
  }
  // Runway numbers painted in approach orientation.
  for(const [x,id,angle] of [[-518,'09',Math.PI/2],[2118,'27',-Math.PI/2]]){
    const number=canvasMap(256,(c,n)=>{
      c.translate(n/2,n/2);c.rotate(angle)
      c.fillStyle='#fbf9ef';c.font='bold 186px sans-serif';c.textAlign='center'
      c.fillText(id,0,72)
    })
    const stripe=pavement(root,number,x,0,34,20,.056,0xffffff)
    stripe.material.alphaTest=.45
  }
  // Outlying service road and storage yards connect the approach to the port.
  for(const z of [-180,313])m.box(0x676456,600,-.265,z,4520,.12,8)
  for(const x of [-780,-252,482,1510]){
    m.box(0x66675f,x,-.24,206,11,.1,226)
    m.box(0x656760,x,-.25,378,197,.14,110)
    for(let j=0;j<5;j++){
      m.box(j%2?grey:0x889087,x+j*36-73,4,370,29,8,53)
      m.box(j%2?0x668094:white,x+j*36-73,8,370,30,1,54)
      m.box(glass,x+j*36-73,3,343,19,6,.92)
    }
  }
  // Terminal, control tower, fuel farm and hangar bays on the far apron.
  m.rod(grey,[48,0,113],[48,31,113],4.8,2.7,12)
  for(const [y,r,h,c] of [[30,7,2,grey],[33,6.5,4,glass],[35,7.3,.8,white],[37,2,3,grey],[43,.13,10,white]])
    m.rod(c,[48,y-h/2,113],[48,y+h/2,113],r,r,12,true)
  lights.gem(orange,48,48,113,.4,.6,.4)
  for(let j=0;j<4;j++){
    const x=114+j*85
    m.box(grey,x,9,184,76,18,82)
    m.box(0xdee2df,x,18,184,78,1.2,84)
    m.box(0x344255,x,7,142,60,14,3)
    m.box(orange,x,16,142,76,.9,1)
    for(let k=-32;k<=32;k+=8)m.box(white,x+k,8,140.6,.55,16,.56)
  }
  for(let j=0;j<9;j++){
    const x=-98+25*(j%3),z=158+25*Math.floor(j/3)
    m.rod(white,[x,0,z],[x,12,z],9,9,20,true)
    m.rod(orange,[x,9,z],[x,10,z],9.12,9.12,20)
  }
  for(let j=0;j<21;j++){
    const x=-100+rand()*510,z=111+rand()*24
    m.box(j%3?white:orange,x,1,z,6,2.2,2.6)
    m.box(glass,x-2.4,2,z,1.7,1.2,2.5)
    for(const k of [-2,2])m.rod(0x252830,[x+k,.44,z-1.36],[x+k,.44,z+1.36],.51,.51,9,true)
  }
  for(const x of [-115,-28,112,260,374]){
    m.rod(grey,[x,0,78],[x,23,78],.32,.15)
    m.box(0x24303b,x,23,78,6,2,.7)
    for(let j=-2;j<=2;j++)lights.box(0xffedbb,x+j,23,77.6,.8,1.5,.1)
  }
  windbreak(root)
  m.done();lights.done()
  const blast=groundBlast(root),apron=enrichAirfield(root)
  return (r,t,hero,camera)=>{
    apron(t)
    blast(r,t,hero,camera)
  }
}

function water(root){
  const chop=chopMap()
  const sky=canvasMap(256,(c,n)=>{
    const g=c.createLinearGradient(0,0,0,n)
    for(const [h,k] of [[0,'#205380'],[.32,'#8ac5ef'],[.49,'#efeee0'],[.53,'#6a989f'],[1,'#102734']])g.addColorStop(h,k)
    c.fillStyle=g;c.fillRect(0,0,n,n)
    const sun=c.createRadialGradient(78,85,2,78,85,42)
    sun.addColorStop(0,'#fffbe0');sun.addColorStop(.24,'#fff3dca0');sun.addColorStop(1,'#ffffff00')
    c.fillStyle=sun;c.fillRect(0,0,n,n)
  })
  sky.mapping=T.EquirectangularReflectionMapping
  const mat=new T.MeshStandardMaterial({vertexColors:true,normalMap:chop,normalScale:new T.Vector2(.41,.43),
    roughness:.19,metalness:.14,emissive:0x031525,envMap:sky,envMapIntensity:1.2})
  const deep=new T.Color(0x0b4662),shore=new T.Color(0x248e9c)
  const points=[]
  const ocean=groundDisc(root,mat,1.08,.046,(x,z,index)=>{
    const d=Math.hypot(x,z)
    const k=fBm(x/280,z/280)
    if(d<490)points.push([index,x*.27+z*.56,z*1.2-x*.74,1-smooth(35,490,d),d])
    const tint=deep.clone().lerp(shore,clamp(.34+k*.6+smooth(1100,0,Math.hypot(x-570,z-320))*.4))
    return [0,tint,x/21+.24*sin(x/11+z/13),z/21+.17*cos(x/10-z/12)]
  })
  const {position,normal}=ocean.geometry.attributes
  return (t,a)=>{
    chop.offset.set(t*.023,t*.059)
    const ring=a>=0&&a<6
    for(const [i,p,q,k,d] of points){
      const s=p+t*1.6,v=q+t*2.1
      const c=.157*cos(s),b=.056*cos(v)
      const shock=ring?(d-1.3-a*4.7):0
      const splash=ring&&Math.abs(shock)<3?.35*cos(shock*2)*Math.exp(-shock*shock-a*.59):0
      position.setY(i,k*(.157*sin(s)+.056*sin(v)+splash))
      normal.setXYZ(i,-k*(.27*c-.74*b+.085*sin(v+p)),1,-k*(.56*c+1.2*b+.049*sin(v-q+p)))
    }
    position.needsUpdate=normal.needsUpdate=true
  }
}

function islands(root){
  const green=new T.Color(0x285443),sand=new T.Color(0xdac59d),stone=new T.Color(0x7b8c77)
  const mat=new T.MeshStandardMaterial({map:scrub(),vertexColors:true})
  for(const [x0,z0,sx,sz,h] of [[1120,320,660,490,140],[170,1600,2430,840,370],[4300,-1400,2540,2410,540],[-1700,-610,670,1140,210]]){
    terrain(field(root,mat,58,47,(u,v)=>{
      const a=2*u-1,b=2*v-1,x=x0+a*sx,z=z0+b*sz
      const k=fBm(x*.004,z*.004),n=fBm(x*.023,z*.023)
      const height=Math.max(-.09,.82-Math.hypot(a,b)+.26*k+.146*n)*h
      const tint=sand.clone().lerp(green,smooth(1,19,height)).lerp(stone,smooth(.17,.58,n))
      return [x,height,z,tint.multiplyScalar(1.44+k*.42+n*.42),x/182,z/182]
    }),13000,0)
  }
}

function vessel(root,small=false){
  const ship=group(root),m=batch(ship)
  // Taper each station from keel to gunwale, leaving the aft working deck clear.
  const sections=[[-13,2.6],[-11,3.6],[4,3.6],[9,2.6],[12,1.15],[14,.02]]
  for(let j=1;j<sections.length;j++){
    const [x0,w0]=sections[j-1],[x1,w1]=sections[j]
    const x=(x0+x1)/2,w=(w0+w1)/2
    m.box(grey,x,1.23,0,x1-x0,.42,w*1.83)
    for(const s of [-1,1]){
      const yaw=-s*Math.atan2(w1-w0,x1-x0)
      const l=Math.hypot(w1-w0,x1-x0)
      m.box(small?glass:orange,x,.14,s*w,l+.24,2.4,.34,0,yaw)
      m.box(small?orange:glass,x,1.33,s*w,l+.21,.4,.48,0,yaw)
      m.rod(white,[x0,2.23,s*w0],[x1,2.23,s*w1],.061)
      for(let k=0;k<3;k++)m.box(white,x0+(x1-x0)*k/3,1.8,s*(w0+(w1-w0)*k/3),.079,.9,.079)
    }
  }
  if(!small){
    for(let i=0;i<5;i++)m.box(white,5.1,5.3,-2.6+i*1.3,.14,1.51,.1)
    m.box(glass,6.55,3,0,.14,1.03,4.8)
    m.box(orange,6.55,2.07,0,.14,.54,4.8)
    m.box(orange,-13,.15,0,.36,2.5,5.3)
    m.box(white,1,2.72,0,11,3,5.4)
    m.box(white,2,5.12,0,6,2.6,5.8)
    m.box(glass,2,5.33,0,6.12,1.43,5.89)
    m.box(white,2,6.35,0,6.96,.27,6.42)
    m.box(orange,2,6.6,0,6.96,.18,6.42)
    for(const s of [-1,1]){
      for(let k=0;k<5;k++){
        m.box(glass,k*1.9-3,3,s*2.74,1.32,.94,.15)
        m.box(white,k*1.45-.94,5.37,s*2.97,.11,1.56,.12)
      }
      m.rod(orange,[-4,4.2,2*s],[-4,5.4,2*s],.51,.51,9,true)
      m.rod(glass,[-4,5.4,2*s],[-4,5.8,2*s],.51,.51,9,true)
      m.gem(s<0?0xd72d15:0x24f469,2,6.8,3*s,.2,.31,.2)
    }
    m.rod(grey,[1,6.4,0],[1,12,0],.2,.07)
    m.box(white,1,9.5,0,.61,.42,4)
    m.gem(white,4,7.42,0,.85,.94,.85)
    m.rod(gold,[-9,1,1],[-9,5,1],.38)
    m.rod(gold,[-9,5,1],[-12,6,-1],.33)
    m.rod(glass,[-12,6,-1],[-12,3.8,-1],.043)
  }else{
    // Fast launch with inflatable gunwales, twin outboards and a roll bar.
    m.box(orange,-13,.09,0,.31,2.5,5.2)
    for(const s of [-1,1]){
      m.rod(orange,[-12,1.27,3.54*s],[4,1.27,3.54*s],.73,.73,10,true)
      m.box(glass,-14,.82,1.55*s,2.1,3.1,1.81)
      m.box(white,-14,1.49,1.55*s,2.16,.35,1.88)
      m.box(white,-4.9,3.55,2.5*s,.33,5,.33)
      m.box(glass,-.6,3,1.37*s,3.48,2.6,1.58)
    }
    m.box(white,-4.9,6,0,.33,.33,5.3)
    m.box(orange,-4.9,6.43,0,.63,.53,2.4)
    m.box(white,3.9,2.38,0,3.71,2.42,4.28)
    m.box(glass,3.9,4.27,0,.23,2.72,4.28,0,0,.36)
    m.box(white,3.37,5.58,0,.3,.3,4.35)
  }
  m.done()
  const shade=new T.Mesh(new T.PlaneGeometry(35,14),new T.MeshBasicMaterial({
    map:shadowMap(),transparent:true,opacity:.57,depthWrite:false
  }))
  shade.rotation.x=-Math.PI/2
  shade.position.set(.6,small?.57:.18,0)
  ship.add(shade)
  if(small)ship.scale.set(.36,.31,.38)
  const trail=batch(ship),rand=seedRandom(814)
  for(let i=0;i<138;i++){
    const x=rand()*35
    trail.gem(i%4?0x90c5ce:0xe4ffff,7-x,.02,(i%2?-1:1)*(3.5+x*.13+rand()*2),.7+rand()*1.7,.09+rand()*.16,.2+rand()*.43,0,rand()*.32)
  }
  const wake=trail.done()
  ship.rotation.y=small?3.24:3.08
  return (t,age)=>{
    const approach=smooth(-7,11,age)
    ship.position.set(small?38-approach*28:43-18*approach,.13*sin(t*1.45),small?-5:26-approach*8)
    ship.rotation.z=.013*sin(2*t);ship.rotation.x=.036*cos(t*1.2)
    wake.scale.z=.98+.07*sin(t*3)
    wake.visible=approach>0&&approach<1
  }
}

function spray(root){
  const rand=seedRandom(944),m=new T.Matrix4()
  const particles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial({color:0xd2f4ff,transparent:true,opacity:.75,depthWrite:false}),290)
  particles.frustumCulled=false
  root.add(particles)
  const entries=Array.from({length:particles.count},(_,i)=>{
    const a=rand()*tau
    return [cos(a),sin(a),rand(),rand(),rand()*.21,i<156]
  })
  return (age,t,x0,z0,r)=>{
    const keel=r.id==='sailship',probe=r.id==='probe'
    const impact=Math.min(1.24,Math.max(.57,(r.touchSink||7.8)/7.8))
    const radius=keel?.74:probe?.89:1.2
    particles.position.set(x0,0,z0)
    particles.visible=age>=0&&age<9
    if(!particles.visible)return
    let n=0
    for(const [x,z,l,b,start,jet] of entries){
      const a=age-start
      if(a<0)continue
      const h=jet?a*((3+6*l)*(keel?1.13:probe?.86:1)*impact-4.905*a):.13+.045*cos(6*t+b*50)
      if(h<0)continue
      const d=jet?radius+a*(1+b*4)*radius:radius+a*(4.1+.65*l)+b
      const s=jet?(.035+.187*b)*Math.max(.01,1-.44*a):(.22+.46*b)*(1-age/9)
      m.makeScale(s,jet?s*2.1:.13,s).setPosition(d*x*(keel?1.29:1),h,d*z)
      particles.setMatrixAt(n++,m)
    }
    particles.count=n;particles.instanceMatrix.needsUpdate=true
    particles.material.opacity=.78*(1-smooth(1,9,age))
  }
}

function recoveryBay(root){
  const port=rescuePort(root),waves=water(root),launch=vessel(root,true),cutter=vessel(root),foam=spray(root)
  islands(root)
  const beacon=batch(root)
  for(let i=0;i<29;i++){
    const a=i*2.17,r=9+i*.9
    beacon.gem(i%2?0x645348:0x6c6862,94+r*cos(a),-.68,236+r*sin(a),13,4+3*sin(i*.13),13)
  }
  beacon.rod(grey,[94,-1,236],[94,6,236],18,12,18,true)
  for(let i=0;i<5;i++)beacon.rod(i%2?orange:white,[94,6+i*5,236],[94,11+i*5,236],6-i*.56,5.44-i*.56,18,true)
  beacon.rod(glass,[94,31,236],[94,32,236],5,5,18,true)
  beacon.rod(gold,[94,32,236],[94,36,236],3.5,3.5,14,true)
  beacon.rod(orange,[94,36,236],[94,40,236],4,.4,14)
  beacon.done()
  const buoys=Array.from({length:8},(_,i)=>{
    const a=(i+.33)*tau/8,buoy=group(root,cos(a)*19,0,sin(a)*19),m=batch(buoy)
    m.rod(orange,[0,-.4,0],[0,.65,0],.74,.47,10,true)
    m.rod(white,[0,.63,0],[0,1.58,0],.17,.17)
    m.gem(gold,0,1.6,0,.32,.34,.32)
    m.done()
    return buoy
  })
  return (r,t)=>{
    const age=r.contactAge,approach=age>=0?age:-r.height/6
    port(r,t);waves(t,age);launch(t,approach);cutter(t*.72,approach);foam(age,t,r.touchX??r.x,r.touchZ??r.z,r)
    buoys.forEach((b,i)=>{b.position.y=.15*sin(t*1.5+i);b.rotation.x=.14*sin(t*1.3+i)})
  }
}

function shadowMap(){
  return canvasMap(128,(c,n)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#010916f0');g.addColorStop(.48,'#07112093');g.addColorStop(1,'#07142000')
    c.fillStyle=g;c.fillRect(0,0,n,n)
  })
}
function contact(root,ocean){
  const penumbra=shadowMap()
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:penumbra,transparent:true,depthWrite:false
  }))
  shadow.rotation.x=-Math.PI/2;root.add(shadow)
  return (r,hero)=>{
    const wing=r.type==='wing',h=r.height
    shadow.visible=h<84
    if(!shadow.visible)return
    shadow.position.set(hero.position.x,ocean?.225:.14,hero.position.z)
    const size=(wing?18:ocean?7:r.id==='rocket'?4.3:r.id==='starship'?8:13)+h*.42
    shadow.scale.set(size,wing?size*.71:size,1)
    shadow.material.opacity=(ocean?.43:.72)*Math.exp(-h*.074)
  }
}

export function recoverySite(scene){
  const bays=new Map()
  const prepare=(type,id)=>{
    const key=id==='rocket'?'grass':id==='starship'?'tower':type==='powered'?'vtol':type==='chute'?'chute':'port'
    if(!bays.has(key)){
      const root=group(scene)
      root.name='Recovery · '+key
      root.visible=false
      let tick
      if(key==='chute')tick=recoveryBay(root)
      else if(key==='port')tick=spaceport(root)
      else{
        const facility=key==='grass'?grassField(root):verticalField(root,key==='tower',padMap)
        const blast=groundBlast(root)
        tick=(r,t,hero,camera)=>{facility(r,t);blast(r,t,hero,camera)}
      }
      bays.set(key,{root,tick,shadow:contact(root,key==='chute'),blend:groundBlend(root)})
    }
    return bays.get(key).root
  }
  function update(course,hero,camera,weather){
    const r=course?.returnFlight
    const active=r&&r.height<localCeiling?prepare(r.type,r.id||course.id):null
    for(const {root,tick,shadow,blend} of bays.values()){
      root.visible=root===active
      if(root.visible)blend(r.height,hero.position.x,hero.position.z,()=>{
        tick(r,course.t??r.elapsed,hero,camera)
        shadow(r,hero)
      })
    }
  }
  function evict(keep,trees){
    if(keep.has('orbit'))return
    for(const {root} of bays.values())trees.add(root)
    bays.clear()
  }
  return Object.assign(update,{prepare,evict})
}
