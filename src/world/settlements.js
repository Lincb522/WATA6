import * as THREE from 'three'
import {capture,bindRanges,connectPart} from './buildingParts.js'
import {coastalFinish,roadSkin} from './streetSurface.js'
import {reliefMaterial} from '../surfaceDetail.js'
import { seedRandom } from '../model.js'
import { heightAt, roadDistance } from './geo.js'
import {rampDetail} from './airportRamp.js'
import {airportFacade} from './airportFacade.js'
import {northTerminal} from './airTraffic.js'
import {airside,links,sheds} from './aerodrome.js'
import {avenuePalms,boulevard} from './boulevard.js'

const pi=Math.PI, tau=pi*2, {sin,cos,hypot}=Math
const plaster=1, tiles=2, blocks=3, pane=4, arch=5, blinds=6, timber=7
const ivory=0xffedce,white=0xfff9eb,stone=0xb5a18b,slate=0x445662,iron=0x273844,
      glass=0x345667,teal=0x216960,rust=0xb14d36,brass=0xe1ab4d,ink=0x27323a
const shops=['BISTRO','MARCHÉ','LA VOILE','CAFÉ','GELATO','CÔTE BLEUE']

// A single local atlas, with gutters for mip filtering. All relief (including
// balcony rails, awning folds, window reveals and the roof ridge) is geometry.
function makeAtlas(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=c.height=1536
  const ctx=c.getContext('2d'),random=seedRandom(231)
  if(!ctx)return null
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  for(let i=0;i<16;i++){
    ctx.save()
    ctx.translate(i%4*384,Math.floor(i/4)*384)
    rect(0,0,384,384,'white')
    const grad=(x,y,dx,dy,a,b)=>{
      const g=ctx.createLinearGradient(x,y,dx,dy)
      g.addColorStop(0,a);g.addColorStop(1,b);return g
    }
    if(i===plaster){
      rect(0,0,384,384,grad(0,292,0,387,'#fff','#d6c9b7'))
      rect(0,0,384,45,grad(0,0,0,45,'#0005','#0000'))
      for(let q=0;q<340;q++){
        const x=random()*384,y=random()*384
        rect(x,y,1+random()*3,random()*19,'#8b6d4c0a')
      }
    }else if(i===tiles){
      for(let y=-4;y<384;y+=28)for(let x=0;x<384;x+=16){
        const k=Math.floor(206+random()*49)
        rect(x,y,16,28,grad(x,y,x+16,y,'#888','rgb('+k+','+k+','+k+')'))
        rect(x,y+24,16,3,'#0004')
        rect(x+12,y+1,2,24,'#fff4')
      }
    }else if(i===blocks||i===timber){
      rect(0,0,384,384,'#8f9090')
      const h=i===blocks?41:24
      for(let y=-4;y<384;y+=h){
        let x=-random()*90
        while(x<384){
          const w=(i===blocks?51:118)+random()*60,k=Math.floor(200+random()*55)
          rect(x,y,w-1,h-1,'rgb('+k+','+k+','+k+')')
          rect(x,y,w,2,'#fff6')
          if(i===timber)rect(x+5,y+9,4,4,'#0007')
          x+=w
        }
      }
    }else if(i===pane||i===arch){
      rect(0,0,384,384,'#56473a')
      if(i===arch){
        ctx.beginPath();ctx.arc(192,126,177,pi,tau);ctx.lineTo(369,384);ctx.lineTo(15,384);ctx.clip()
      }
      // Sky tint at the top and a darker shop interior below the horizon.
      rect(14,14,356,356,grad(0,48,0,327,'#324956','#14252d'))
      rect(16,96,350,108,grad(0,97,0,205,'#45718c00','#85acc478'))
      rect(16,204,350,113,grad(0,204,0,317,'#44627090','#222b3540'))
      rect(14,23,356,84,'#0004')
      for(const x of [24,327])rect(x,23,32,322,'#ffdfaf39')
      if(i===arch){
        rect(21,293,338,17,'#785038')
        rect(21,310,338,31,grad(0,310,0,341,'#493426','#2f2c26'))
        for(const x of [79,280]){
          rect(x,8,3,123,'#1c2428');rect(x-15,131,32,8,'#6c4a25')
          rect(x-24,138,50,11,'#ecad57');rect(x-13,149,29,6,'#ffdc94')
          const lamp=ctx.createRadialGradient(x,149,0,x,149,67)
          lamp.addColorStop(0,'#ffba5688');lamp.addColorStop(1,'#ffc36c00')
          rect(x-70,79,140,140,lamp)
        }
        for(let k=0;k<14;k++){
          const x=32+k*23,y=258+13*sin(k*4.6)
          rect(x,y,12,293-y,k%3?'#674738':'#5d7051')
          rect(x+3,y-9,6,10,'#9b764a')
        }
      }
      for(const y of [10,129,252,358])rect(13,y,358,10,'#cabb9d')
      for(const x of [13,185,356])rect(x,9,14,359,'#d9c9aa')
    }else if(i===blinds){
      for(let y=24;y<367;y+=13)rect(30,y,324,13,grad(0,y,0,y+13,'#777','#fff'))
      rect(21,171,342,21,'#ddd')
    }else if(i>=8){
      if(i<14){rect(0,0,384,384,['#214c4b','#903b28','#245377','#1c5350','#9a4d44','#334f66'][i-8]);ctx.strokeStyle='#f1d8a3';ctx.lineWidth=6;ctx.strokeRect(15,28,354,328)}
      else rect(0,0,384,384,'#45484a')
      ctx.translate(192,195);ctx.scale(1,i<14?3.6:1.25)
      ctx.font=i<14?'bold 73px Georgia, serif':'bold 261px sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=i<14?'#fff3d8':'#f5f1df'
      ctx.fillText(i<14?shops[i-8]:i===14?'09':'27',0,333)
    }
    if(i!==0)for(let q=0;q<7000;q++)rect(random()*384,random()*384,2,2,'#2a190e0d')
    ctx.restore()
  }
  const map=new THREE.CanvasTexture(c)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return map
}

const colors=new Map()
function dye(c){
  if(!colors.has(c))colors.set(c,new THREE.Color(c))
  return colors.get(c)
}
const UV=Array.from({length:16},(_,i)=>{
  const x=i%4*.25,y=.75-Math.floor(i/4)*.25,d=i===0?.1:.006
  return [x+d,y+d,x+.25-d,y+.25-d]
})
// Indexed, flat-shaded architecture. Faces carry their own color, contact
// darkening and atlas cell. One draw per visible neighborhood and detail tier.
export class Stonework{
  constructor(){this.p=[];this.c=[];this.uv=[];this.i=[]}
  face(color,a,b,c,d,cell=0,shade=1){
    const n=this.p.length/3,C=dye(color),[u,v,w,t]=UV[cell]
    this.p.push(...a,...b,...c);this.uv.push(u,v,w,v,w,t);this.i.push(n,n+1,n+2)
    if(d){this.p.push(...d);this.uv.push(u,t);this.i.push(n,n+2,n+3)}
    for(let j=0;j<(d?4:3);j++){
      const ambient=cell===plaster||cell===blocks?j<2?.68:.95:cell===pane||cell===arch?j<2?.7:.85:1
      const k=ambient*shade
      this.c.push(C.r*k,C.g*k,C.b*k)
    }
  }
  box(color,x,y,z,w,h,d,cell=0){
    const l=x-w/2,r=x+w/2,u=y+h/2,b=y-h/2,f=z+d/2,k=z-d/2
    const a=[l,b,f],e=[r,b,f],q=[r,u,f],v=[l,u,f],a1=[l,b,k],e1=[r,b,k],q1=[r,u,k],v1=[l,u,k]
    this.face(color,a,e,q,v,cell)
    this.face(color,e1,a1,v1,q1,cell,.9)
    this.face(color,a1,a,v,v1,cell,.93)
    this.face(color,e,e1,q1,q,cell,.92)
    this.face(color,v,q,q1,v1,cell)
    this.face(color,a1,e1,e,a,cell,.65)
  }
  front(c,x,y,z,w,h,cell=0){
    this.face(c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],cell)
  }
  floor(c,x,y,z,w,d,cell=0){
    this.face(c,[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],cell)
  }
  rod(c,a,b,r,s=r,count=8,cap=true){
    const u=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize()
    const e=new THREE.Vector3(...(Math.abs(u.y)>.94?[1,0,0]:[0,1,0])).cross(u).normalize()
    const f=new THREE.Vector3().crossVectors(u,e)
    let p,q
    for(let i=0;i<=count;i++){
      const t=tau*i/count,v=e.clone().multiplyScalar(cos(t)).addScaledVector(f,sin(t))
      const j=[a[0]+r*v.x,a[1]+r*v.y,a[2]+r*v.z],k=[b[0]+s*v.x,b[1]+s*v.y,b[2]+s*v.z]
      if(i){
        this.face(c,p,j,k,s?q:null)
        if(cap&&s)this.face(c,b,q,k)
        if(cap&&r)this.face(c,a,j,p)
      }
      p=j;q=k
    }
  }
  column(c,x,y,z,h,r,s=r,n=12){this.rod(c,[x,y,z],[x,y+h,z],r,s,n)}
  // Irregular foliage, domes, floats and mountain boulders.
  oval(c,x,y,z,w,h,d=w,n=7,rows=5,lower=-pi/2,upper=pi/2){
    const pt=(a,t)=>[x+w*cos(a)*cos(t),y+h*sin(t),z+d*sin(a)*cos(t)]
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const a=tau*i/n,b=tau*(i+1)/n,u=lower+(upper-lower)*j/rows,v=lower+(upper-lower)*(j+1)/rows
      this.face(c,pt(b,u),pt(a,u),pt(a,v),pt(b,v),0,.79+.21*j/rows)
    }
  }
  finish(parent,mat,name,shadow=true){
    if(!this.i.length)return
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3))
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere()
    const mesh=new THREE.Mesh(g,mat)
    mesh.castShadow=shadow;mesh.receiveShadow=true
    mesh.name=name;parent.add(mesh);bindRanges(this,mesh)
    return mesh
  }
}


function roof(m,c,x,y,z,w,h,d){
  const a=[x-w/2,y,z+d/2],b=[x+w/2,y,z+d/2],e=[x+w/2,y,z-d/2],f=[x-w/2,y,z-d/2]
  const l=[x-w*.33,y+h,z],r=[x+w*.33,y+h,z]
  m.face(c,a,b,r,l,tiles);m.face(c,e,f,l,r,tiles,.87)
  m.face(c,b,e,r,null,tiles,.92);m.face(c,f,a,l,null,tiles)
  m.box(0x9d432b,x,y+h,z,w*.69,.18,.23)
  m.box(0xa06d4e,x,y-.14,z,w,.25,d)
}
function palm(m,x,y,z,h,side){
  const X=x+side*.52,top=y+h
  for(let j=0;j<10;j++){
    const a=j/10,b=(j+1)/10
    m.rod(j%2?0x745239:0x845d44,[x+side*.52*a,y+h*a,z],[x+side*.52*b,y+h*b,z],.242-.078*a,.212-.077*b,7,false)
  }
  m.oval(0x6d5833,X,top-.38,z,.45,.71,.43)
  for(let k=0;k<13;k++){
    const a=k*2.399,t=k/13,l=1.73+t*2.03,f=1.58-t*3.24
    const at=(s,q)=>[X+cos(a)*l*s-sin(a)*q,top+f*s+sin(s*pi)*1.11-Math.abs(q)*.71,z+sin(a)*l*s+cos(a)*q]
    const c=[0x45613c,0x49633b,0x687738,0x687c46,0x486d46][k%5]
    for(let i=0;i<9;i++){
      const u=i/9,v=(i+1)/9
      for(const s of [-1,1]){
        const w=s*.44*Math.sqrt(sin(pi*(u+v)*.5))
        m.face(c,at(u,0),at(v,0),at(v+.049,w*.67),at(u+.075,w),0,.72+.3*u+.08*s)
      }
    }
  }
}
function lantern(m,lights,x,z){
  m.column(iron,x,.06,z,3.67,.073,.046,7)
  m.column(iron,x,.07,z,.61,.17,.1,7)
  m.column(iron,x,3.68,z,.14,.09,.22,6)
  lights.column(0xffd998,x,3.82,z,.54,.16,.24,6)
  m.column(iron,x,4.36,z,.28,.35,.06,6)
  m.column(brass,x,4.64,z,.11,.046,.015,6)
}
function parasol(m,c,x,z){
  m.column(0x9c6337,x,.16,z,2.62,.039,.036,6)
  const p=[x,2.87,z],v=(i,y)=>[x+cos(i*pi/6)*1.54,y,z+sin(i*pi/6)*1.54]
  for(let i=0;i<12;i++){
    const cloth=i%2?ivory:c
    m.face(cloth,p,v(i+1,2.43),v(i,2.43))
    m.face(cloth,v(i,2.24),v(i+1,2.24),v(i+1,2.43),v(i,2.43))
  }
  m.column(iron,x,.14,z,.062,.28,.24,10)
  m.column(0xbd814b,x,.87,z,.068,.54,.54,13)
  m.column(ivory,x,.938,z,.035,.54,.54,13)
  for(const s of [-1,1]){
    const u=x+.82*s
    m.box(0x966e4b,u,.58,z,.45,.063,.45)
    for(const q of [-1,1]){
      m.box(iron,u+.18*s,.58,z+.17*q,.025,.88,.029)
      m.box(iron,u-.18*s,.36,z+.17*q,.025,.434,.029)
      m.box(c,u+s*.188,.889+q*.057,z,.032,.093,.398)
    }
    m.column(white,x+s*.29,.957,z+.072,.021,.112,.112,8)
    m.column(white,x+s*.29,.976,z+.072,.102,.054,.079,8)
  }
}
// A flowering vine follows the stucco corner and runs across the cornice.
// Irregular clusters break the silhouette above the painted shop fronts.
function floweringVine(f,x,z,k){
  const rand=seedRandom(146+k)
  const leaf=[0x27502b,0x355d29,0x60762e]
  const bloom=[0xb71f54,0xef5572,0xd62b6f,0xff7b85]
  const p=(i,d)=>[x+Math.sin(i*.73)*.13+Math.max(0,i-8)*.386*d,
    1.23+Math.min(i,8)*.687+.21*cos(i*1.245),z+.56+sin(i*.77)*.14]
  f.column(0xaf5e3d,x,.14,z+.54,.87,.32,.48,8)
  f.column(0xe39363,x,.91,z+.54,.162,.53,.53,8)
  for(let i=0;i<17;i++)for(const d of i>8?[-1,1]:[1]){
    const a=p(i,d)
    if(i<16)f.rod(0x613c2a,a,p(i+1,d),.071,.053,5,false)
    const r=i<6?.28:.51
    f.oval(leaf[i%3],...a,r,r*1.18,r*.67,5,3)
    for(let j=0;j<(i<4?1:4);j++){
      const b=a[0]+(rand()-.5)*r*1.47,h=a[1]+(rand()-.5)*r*1.62,v=a[2]+r*.53
      f.oval(bloom[(j+i)%4],b,h,v,.139,.146,.117,4,3)
    }
  }
}

function fruitStand(f,x,z){
  f.box(0xc28a51,x,.64,z,2.9,.85,.92,timber)
  for(let i=0;i<3;i++){
    const u=x+(i-1)*.95
    f.box(0xd4a369,u,1.13,z,.87,.23,.84,timber)
    for(let k=0;k<9;k++){
      const a=u+(k%3-1)*.262,h=1.26+.037*cos(i+k*3),b=z+(Math.floor(k/3)-1)*.241
      f.oval([0xdb4724,0xffab16,0x9ba442][i],a,h,b,.122,.127,.116,5,3)
    }
    f.front(ivory,u,1.13,z+.431,.23,.136)
  }
}
function facade(m,f,light,x,z,w,d,n,j,rand,shop){
  const col=[0xffdeb9,0xa6e0d9,0xf4a1ac,0xf7d39a,0xffe2bd,0xea7e88,0x91c8dc,0xffe6c8,0xdeaaa9][j%9]
  const paint=[teal,0x377391,0x267e78,0xc34a6b,0x3b657c,0x21887b][j%6]
  const h=3.42+(n-1)*3.03,bays=Math.max(3,Math.round(w/3.1)),front=z+d/2
  m.box(col,x,h/2-.14,z,w,h+.28,d,plaster)
  m.box(0xffd9aa,x,h-.04,z,w+.42,.34,d+.42)
  if(!shop||j%3===0)roof(m,[0xbc5034,0xca663b,0xab5036,0xb95935][j%4],x,h+.31,z,w+.79,1.46+w*.053,d+.75)
  else{
    m.box(ivory,x,h+.27,z,w+.69,.41,d+.77)
    m.box(col,x,h+.77,front-.29,w-.22,.84,.91)
    m.box(paint,x,h+1.21,front-.29,w+.087,.13,.98)
    m.box(col,x-w*.2,h+.88,z,w*.34,1.59,d*.36)
  }
  m.box(col,x+w*.25,h+1.48,z-1.12,.87,2.65,.86)
  m.box(rust,x+w*.25,h+2.75,z-1.12,1.05,.19,1.05)
  for(let k=0;k<bays;k++){
    const u=x+w*((k+.5)/bays-.5)
    for(let floor=0;floor<n;floor++){
      const v=floor?2.18+floor*3.03:1.53
      if(!floor){
        m.front(white,u,v+.039,front+.032,shop?2.43:1.79,2.92,arch)
        continue
      }
      m.front(ivory,u,v,front+.018,1.45,2.12)
      m.front(white,u,v,front+.029,1.21,1.92,pane)
      if((j*11+floor*3+k)%7===0){
        for(const a of [-1,1])light.front(0x67442e,u+a*.27,v-.271,front+.041,.45,1.011)
      }
      if(!shop)continue
      for(const s of [-1,1])f.box(paint,u+.927*s,v,front+.079,.476,1.98,.11,blinds)
      f.box(ivory,u,v-1.06,front+.104,1.67,.15,.32)
      if((j+floor+k)%4===0){
        f.box(0x945333,u,v-.91,front+.23,.98,.24,.26)
        for(let b=0;b<5;b++)f.oval(b%2?0xcf3347:0x456332,u-.38+b*.19,v-.72+rand()*.11,front+.32,.19,.186,.16,5,3)
      }
    }
  }
  // Corner reveals seen while approaching on the coastal road.
  for(const s of [-1,1])for(let floor=0;floor<n;floor++)for(let k=0;k<3;k++){
    const a=x+s*(w/2+.025),b=front-2.2-k*(d-4.4)/2,v=1.95+floor*3.03
    m.face(white,[a,v-1,b-.66],[a,v-1,b+.66],[a,v+1,b+.66],[a,v+1,b-.66],pane)
    if(shop&&s<0)for(const sign of [-1,1])f.box(paint,a-.05,v,b+sign*.94,.09,1.91,.43,blinds)
  }
  if(!shop)return h
  m.box(ivory,x,3.41,z,w+.28,.23,d+.26)
  for(const side of [-1,1]){
    f.box(ivory,x+side*(w/2-.225),1.69,front+.106,.45,3.3,.31)
    f.box(stone,x+side*(w/2-.225),.43,front+.13,.58,.63,.44)
  }
  if(j%4!==1){
    const width=w*.74,bal=front+1.04
    f.box(ivory,x,4.03,front+.56,width,.2,1.35)
    f.box(iron,x,5.03,bal,width,.074,.067)
    f.box(iron,x,4.32,bal,width,.044,.05)
    for(let q=0;q<=width/.25;q++)f.box(iron,x-width/2+.25*q,4.56,bal,.035,.93,.036)
    for(let q=0;q<4;q++)f.box(ivory,x+width*(q/3-.5),3.79,front+.344,.235,.35,.65)
  }
  const stripes=2*bays*2+1,cloth=[0xc4422e,0x256564,0x206982,0xbc5c2a][j%4]
  for(let k=0;k<stripes;k++){
    const a=x+(w-.96)*(k/stripes-.5),b=a+(w-.96)/stripes,c=k%2?ivory:cloth
    f.face(c,[a,2.83,front+1.89],[b,2.83,front+1.89],[b,3.352,front+.16],[a,3.352,front+.16])
    f.front(c,(a+b)/2,2.72,front+1.89,b-a,.22)
  }
  f.box(paint,x,3.61,front+.22,4.13,.71,.19)
  f.front(white,x,3.61,front+.321,4,.66,8+j%6)
  // Projecting enamel sign facing the opening camera.
  const a=x-w*.398,b=front+2.25
  f.box(iron,a,4.56,front+1.62,.081,.075,3.22)
  f.rod(iron,[a,5.23,front],[a,4.55,b-.23],.034,.034,5)
  for(const side of [-1,1])f.column(brass,a,4.22,b+.63*side,.34,.031,.031,5)
  f.box(0x614128,a,3.84,b,.11,.834,1.87)
  f.face(white,[a-.084,3.46,b-.9],[a-.084,3.46,b+.9],[a-.084,4.22,b+.9],[a-.084,4.22,b-.9],8+j%6)
  f.face(white,[a+.084,3.46,b+.9],[a+.084,3.46,b-.9],[a+.084,4.22,b-.9],[a+.084,4.22,b+.9],8+j%6)
  if(j%3===0)light.front(0xffc489,x,1.54,front+.044,.66,1.82)
  if(j%6===1||Math.abs(x+642)<2)fruitStand(f,x-1.17,front+1.15)
  if(j%7===0||Math.abs(x+629)<2)floweringVine(f,x+w/2-.49,front,j)
  return h
}

function clockTower(m,l,x,y,z){
  m.box(0xf4bc79,x,y+10,z,6.2,20,6.2,blocks)
  for(const t of [1.2,13.3,18.8,20.2,25.2])m.box(ivory,x,y+t,z,6.88,.38,6.88)
  for(const a of [-1,1])for(const b of [-1,1])m.box(ivory,x+2.56*a,y+22.68,z+2.56*b,1.04,5.01,1.04)
  m.column(brass,x,y+21.4,z,2.43,1.07,.41)
  m.column(0x40635c,x,y+25.3,z,4.8,4.54,.39,4)
  m.column(brass,x,y+30,z,1,.164,.031,7)
  for(const v of [[0,1],[-1,0]]){
    const p=(a,b,d)=>[x+v[0]*d+v[1]*a,y+16+b,z+v[1]*d-v[0]*a]
    m.rod(iron,p(0,0,3.11),p(0,0,3.21),2.06,2.06,24)
    l.rod(white,p(0,0,3.21),p(0,0,3.24),1.86,1.86,24)
    for(let i=0;i<12;i++)m.rod(iron,p(sin(i*pi/6)*1.52,cos(i*pi/6)*1.52,3.27),p(sin(i*pi/6)*1.78,cos(i*pi/6)*1.78,3.27),.064,.064,4)
    m.rod(iron,p(0,0,3.28),p(-1.11,.72,3.28),.086,.086,5)
    m.rod(iron,p(0,0,3.28),p(.68,.54,3.28),.113,.113,5)
  }
}


function marina(root,mat,lit,block,anim,range,plant){
  const m=new Stonework(),f=new Stonework(),lights=new Stonework()
  const floating=Array.from({length:3},()=>new Stonework())
  // The seafront and its stairway are built down to low tide.
  for(let x=-237;x<=-89;x+=9){
    m.box(0xcbb69b,x,.024,10.98,8.991,.21,7.6,blocks)
    if((x+219)%54!==0){
      m.box(0xb5997c,x,.39,14.56,8.88,.62,.61,blocks)
      m.box(ivory,x,.76,14.56,8.96,.13,.78)
    }
    if((x+237)%18===0){
      plant(m,x,0,10.41,6.83+.67*cos(x),1)
      lantern(f,lights,x+3.2,8.73)
    }
  }
  for(const x of [-219,-165,-111]){
    for(const s of [-1,1])m.rod(0x83644d,[x+1.62*s,-.56,22.3],[x+1.62*s,-9.74,47.4],.33,.33,7)
    for(let i=0;i<53;i++){
      const z=14+i*.636,y=Math.max(-9.08,.242-Math.max(0,i-13)*.239)
      f.box(i%2?0xc9ae8d:0xddc6a6,x,y-.4,z,4.5,.8,.65,blocks)
      if(!(i%4))for(const q of [-1,1]){
        const xu=x+2.19*q
        f.column(iron,xu,y,z,.97,.059)
        f.rod(iron,[xu,y+.97,z],[xu,Math.max(-9.08,.242-Math.max(0,i-9)*.239)+.97,z+2.544],.058)
      }
    }
  }
  m.box(0xb08a61,-165,-9.62,48,144,1.48,5.5,timber)
  block(-165,-9.62,48,144,1.48,5.5)
  for(let a=0;a<7;a++){
    const x=-231+22*a
    m.box(0x977050,x,-9.52,65,2.91,1.03,29,timber)
    block(x,-10.09,65,2.91,2.45,29)
    for(let j=0;j<8;j++)for(const s of [-1,1]){
      const u=x+1.41*s,v=50.6+4.08*j
      m.column(0x74503b,u,-12.17,v,4.01,.17,.14,7)
      f.column(ivory,u,-8.16,v,.2,.15,.15,7)
      if(j===7)lights.column(0xffce8e,u,-8.01,v,.27,.14)
      else if(j%2===0)f.rod(ink,[u,-8.88,v],[u,-9.67,v],.19,.211,7)
    }
    for(let j=0;j<66;j++)f.box(0xc79b70,x,-8.991,50.6+j*.44,2.93,.062,.384,timber)
    for(const s of [-1,1])for(let k=0;k<2;k++){
      if((a*3+k+s)%7===0)continue
      const u=x+5.35*s,z=58.1+13.49*k,phase=a*3+s+k
      const sail=(phase+3)%3!==0
      boat(floating[(a+k+(s+1)/2)%3],u,z,sail,phase)
      block(u,-9.92,z,3.45,2.76,10.89)
      for(const sign of [-1,1]){
        const p=[x+s*1.41,-8.45,z+sign*5.1]
        f.rod(0xc9ad7a,p,[u-s*1.09,-8.83,z+sign*4.12],.035,.035,5)
      }
    }
  }
  for(let k=0;k<floating.length;k++){
    const boats=floating[k].finish(root,mat,'Port • amarrages '+k)
    range(boats,1150)
    anim.push((t,w)=>{boats.position.y=-10+.14*sin(t*1.16+k*2)+w*.19*cos(t*2+k)})
  }
  range(m.finish(root,mat,'Quai de la Marine'),1650)
  range(f.finish(root,mat,'Jetées • bois et cordages'),320)
  range(lights.finish(root,lit,'Feux de port',false),720)

  function boat(b,x,z,sail,i){
    const paint=[0x1d5366,0x237470,0xa6492d,0x265c8d,0x8b3437,0xe1b678][Math.abs(i)%6]
    const p=(u,h,s)=>[x+s*(1.27+Math.max(h,0)*.39)*Math.max(.019,1-.27*u*u-.72*Math.max(0,u)**3),h+.31*u*u,z+u*5.25]
    for(const s of [-1,1]){
      for(let j=0;j<10;j++){
        const a=j*.2-1,d=a+.2
        for(const [lo,hi,c] of [[-.78,.37,paint],[.37,.49,ivory],[.49,.92,paint],[.92,1.05,ivory]]){
          b.face(c,p(a,lo,s),p(d,lo,s),p(d,hi,s),p(a,hi,s))
        }
        if(s===1)b.face(0xecc797,p(a,1.05,-1),p(d,1.05,-1),p(d,1.05,1),p(a,1.05,1),timber)
      }
      for(let j=-1;j<=1;j++){
        const a=p(j*.37,1,s)
        b.rod(white,a,[a[0],.42,a[2]],.124,.12,5)
      }
    }
    b.face(paint,p(-1,-.78,-1),p(-1,-.78,1),p(-1,1.05,1),p(-1,1.05,-1))
    b.box(ivory,x,1.44,z-.1,2.31,.76,4.76)
    b.box(glass,x,1.79,z-.12,2.36,.34,4.37)
    b.box(white,x,2.04,z-.11,2.56,.22,4.82)
    if(sail){
      const h=11+1.89*sin(i*7),top=[x,h,z+.49]
      b.rod(ivory,[x,2,z+.49],top,.078,.058,6)
      b.rod(iron,top,[x,1.4,z+5.12],.023,.023,4)
      b.rod(iron,top,[x,1.42,z-5.1],.023,.023,4)
      b.rod(white,[x,2.65,z+.49],[x,2.65,z-3.98],.08)
      b.face(rust,top,[x,h-.86,z+.49],[x+.48,h-.43,z-1.28])
      if(i%4===0)b.face(ivory,[x,2.72,z+.48],[x+.55,2.72,z-3.79],[x,h-.42,z+.48])
      else b.rod(paint,[x,2.81,z+.48],[x,2.81,z-3.7],.174,.103,6)
    }else{
      b.box(glass,x,2.41,z-.49,1.78,.63,2.11)
      b.box(white,x,2.81,z-.48,2.19,.23,2.66)
      b.column(iron,x,2.91,z-.55,1.24,.048)
    }
  }
}

function archRock(m,block){
  const x=-1173,z=69
  // Buttresses around an open span. The opening is broadside to the road.
  const rand=seedRandom(4853)
  const loops=[]
  for(let i=0;i<=25;i++){
    const a=i*pi/25,r=18+rand()*2.2,inset=rand()*1.1
    const g=[[-9,0],[-11,4.75],[-6,10],[3,11],[9,7],[10,0],[4,-1],[-4,-1]]
    const loop=g.map(([dz,k])=>{
      const R=r+k+.55*rand()
      return [x+cos(a)*R,-13+sin(a)*R*1.21,z+dz+cos(a)*10+inset]
    })
    if(i)for(let j=0;j<8;j++){
      const p=loops.at(-1),l=(j+1)%8
      m.face([0xd1a071,0xcb8c4e,0xe0aa72,0xb68452,0xce8d56,0xa8714b,0x896245,0xab7949][j],
        p[j],p[l],loop[l],loop[j],0,.81+rand()*.19)
    }
    loops.push(loop)
  }
  for(const s of [-1,1]){
    block(x+s*23,-6,z+s*10,12,27,19)
    for(let i=0;i<7;i++)m.oval(0xac754b,x+s*(23+rand()*8),-10,z+10*s+rand()*12,4+rand()*4,7+rand()*5,4,6,4)
  }
  block(x,13,z,39,12,17)
  for(let i=10;i<=15;i++){
    const [a,b,c]=loops[i][3]
    m.oval(0x69783c,a,b-.23,c,3.48,1.08,3.72)
  }
}


function beacon(root,mat,lit,block,anim){
  const m=new Stonework(),l=new Stonework()
  const x=733,z=1015
  m.column(stone,x,-1,z,3.3,12.3,11.76,28)
  m.column(ivory,x,2.2,z,.34,12.03,12,28)
  for(let i=0;i<5;i++){
    const a=6.1-.51*i
    m.column(i%2?rust:white,x,2.54+6.46*i,z,6.46,a,a-.51,30)
    for(let k=0;k<4;k++){
      const point=(q,r,h)=>[x+cos(k*pi/2)*r-sin(k*pi/2)*q,h,z+sin(k*pi/2)*r+cos(k*pi/2)*q]
      const h=5.1+6.46*i
      m.face(iron,point(-.455,a-.06,h-1),point(.455,a-.06,h-1),point(.455,a-.2,h+1),point(-.455,a-.2,h+1))
    }
  }
  for(const h of [3.11,33.74,35.14])m.column(ivory,x,h,z,.49,h<30?6.51:4.38,h<30?6.51:4.53,32)
  m.column(slate,x,35.58,z,.45,5.33,5.33,30)
  m.column(iron,x,36,z,1.81,3.69,3.31,22)
  m.column(rust,x,42.21,z,2.54,4.44,.31,20)
  m.column(iron,x,44.64,z,3.38,.11,.061,10)
  l.oval(0xffbd42,x,40,z,1.66,1.36,1.66,20,9)
  for(let i=0;i<24;i++){
    const p=(n,r,y)=>[x+cos(n*tau/24)*r,y,z+sin(n*tau/24)*r]
    m.rod(iron,p(i,5,36),p(i,5,37.35),.045,.047,5)
    for(const h of [36.59,37.36])m.rod(iron,p(i,5,h),p(i+1,5,h),.065,.064,6)
    if(i%2===0)m.rod(iron,p(i,3.22,37.71),p(i,3.22,42.2),.13,.13,7)
  }
  m.box(0xf3d5a2,x+1,3.34,z-13,13,6.94,9.52,plaster)
  roof(m,rust,x+1,6.86,z-13,14,2.77,10.15)
  for(let j=0;j<3;j++)m.front(white,x-3+4*j,3.51,z-8.216,1.78,2.4,pane)
  block(x,17.6,z,9.7,35.2,9.7)
  block(x,40,z,7.61,8.74,7.61)
  block(x+1,3.5,z-13,13,7,9.52)
  const r=new Stonework()
  r.rod(0xffde8c,[0,0,0],[3.34,0,0],.77,1.43,14)
  r.rod(white,[3.34,0,0],[3.39,0,0],1.32,1.32,20)
  const fresnel=r.finish(root,lit,'Fresnel',false)
  fresnel.position.set(x,40,z)
  anim.push(t=>{fresnel.rotation.y=.785*t})
  m.finish(root,mat,'Phare du cap')
  l.finish(root,lit,'Lanterne',false)
}

function observatory(root,mat,block,anim){
  const x=-1250,z=-765,m=new Stonework(),dome=new Stonework()
  m.column(0xe2d2ac,x,-1,z,3.54,19.62,19.49,40)
  m.column(0xf6e7ca,x,2.45,z,11.22,15.29,15.29,42)
  for(const y of [3.5,9.47,13.68])m.column(slate,x,y,z,.62,15.63,15.63,42)
  m.column(glass,x,10.09,z,3.44,15.34,15.34,42)
  for(let j=0;j<24;j++){
    const a=tau*j/24
    m.column(ivory,x+cos(a)*15.32,9.64,z+sin(a)*15.32,4.31,.134,.134,6)
  }
  m.box(0xe9d6b9,x-24,4.63,z,24,9.36,13,plaster)
  m.box(glass,x-24,5.86,z,24.4,4.63,13.2)
  m.box(ivory,x-24,9.31,z,24.8,.51,13.76)
  block(x,13.9,z,26,27.8,26)
  block(x-24,4.8,z,24,9.6,13)
  for(const s of [-1,1]){
    function pt(a,b){return [s*(2.58+12.69*sin(b)),13.7*cos(b)*cos(a),13.73*cos(b)*sin(a)]}
    for(let i=0;i<24;i++)for(let k=0;k<10;k++){
      const a=-pi/2+i*pi/24,b=k*pi/20
      dome.face(i%6===5?0xc2c8c9:white,pt(a,b),pt(a+pi/24,b),pt(a+pi/24,b+pi/20),pt(a,b+pi/20))
      if(!k)dome.rod(slate,pt(a,b),pt(a+pi/24,b),.24,.28,8)
    }
  }
  dome.oval(ink,0,0,0,13,12.86,12.86,32,12,0)
  const aim=d=>[0,d*.64,d*.768]
  dome.rod(white,aim(8),aim(18.1),2.03,2.03,20)
  dome.rod(ink,aim(17.89),aim(19.12),2.19,2.19,20)
  dome.rod(0x30618b,aim(19.1),aim(19.14),1.89,1.89,20)
  const telescope=dome.finish(root,mat,'Observatoire • coupole')
  telescope.position.set(x,14.21,z)
  anim.push(t=>{telescope.rotation.y=.82*sin(.036*t)})
  m.finish(root,mat,'Observatoire')
}

function windfarm(root,mat,block,anim){
  const m=new Stonework()
  const rotor=new Stonework()
  rotor.rod(white,[0,0,-1],[0,0,2.1],1.61,.54,15)
  for(let i=0;i<3;i++){
    const a=tau*i/3
    const pt=(r,w,z)=>[r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),z]
    const stations=[[.63,.71],[4.3,1.11],[7.21,1.82],[21.1,.92],[24.2,.62],[29,.21]]
    for(let j=1;j<stations.length;j++){
      const [r,w]=stations[j-1],[r2,w2]=stations[j]
      rotor.face(j===4?rust:white,pt(r,-w,-.31),pt(r2,-w2,-.28),pt(r2,w2,.3),pt(r,w,.31))
    }
  }
  const base=rotor.finish(root,mat,'Éolienne')
  let i=0
  for(const [x,z] of [[1472,-656],[1410,-597],[1370,-639],[1492,-583],[1471,-735],[1387,-742],[1560,-674]]){
    const y=heightAt(x,z),h=53+cos(i*4)*3
    m.column(stone,x,y-3.5,z,4.8,4.11,4.05)
    m.column(white,x,y+1.2,z,h-1.21,2.33,1.05,16)
    m.box(white,x,y+h,z-1.12,3.26,3.7,9.11)
    m.box(rust,x,y+h+.28,z-5.74,2.9,1.32,.23)
    const r=i?base.clone():base,offset=i++*1.33
    r.position.set(x,y+h,z+4.33)
    if(r!==base)root.add(r)
    anim.push((t,w)=>{r.rotation.z=offset+t*(.66+.05*sin(offset))+.27*w*sin(t*.11)})
    block(x,y+h/2,z,3.98,h+2.14,3.98)
  }
  m.finish(root,mat,'Parc éolien')
}


function airfield(root,mat,lit,block,anim,range){
  const m=new Stonework(),g=new Stonework(),lines=new Stonework(),l=new Stonework()
  const z=-1040,mark=0xf3f1e0
  let owner=root
  while(owner.parent)owner=owner.parent
  const paving=owner.userData.paving||null
  const asphalt=paving?0x787878:0x45484a
  const tarmac=new THREE.MeshStandardMaterial({
    vertexColors:true,map:paving?roadSkin():null,roughness:.94,
    polygonOffset:true,polygonOffsetFactor:-1.25,polygonOffsetUnits:-2
  })
  reliefMaterial(tarmac,'asphalt',.47)
  const paint=mat.clone()
  paint.polygonOffset=true;paint.polygonOffsetFactor=-1.51;paint.polygonOffsetUnits=-4
  // An uninterrupted 2150 m strip. Approach 09 reads from above when
  // flying east. The 27 at the other end is turned through half a circle.
  const bands=[-24,-7,-4.34,-3.46,-2.36,-1.67,1.67,2.36,3.46,4.34,7,24]
  for(let i=1;i<bands.length;i++){
    const a=bands[i-1],b=bands[i],v=Math.abs((a+b)*.5)
    const col=dye(asphalt).clone().multiplyScalar(v<1.7?1:v<2.2?.66:v<3.46?.79:v<4?.58:v<7?.87:1.05).getHex()
    g.floor(col,425,.09,z+(a+b)*.5,2150,b-a)
  }
  for(const dir of [-1,1]){
    const start=dir===1?-650:1500
    const p=(u,v)=>[start+dir*u,.109,z+dir*v]
    lines.face(white,p(37,-5),p(37,5),p(57,5),p(57,-5),dir===1?14:15)
    for(let j=0;j<12;j++)lines.floor(mark,start+dir*16,.108,z+(j-5.5)*3.28+(j<6?-1:1),22,1.69)
    for(const s of [-1,1]){
      lines.floor(mark,start+dir*303,.108,z+s*11,38,6)
      for(let i=0;i<3;i++)for(let k=0;k<3-i;k++)lines.floor(mark,start+dir*[151,443,589][i],.108,z+s*(8+k*2.92),23,1.47)
      for(let j=0;j<8;j++)l.box(0xff764f,start+dir*2,.147,z+s*(2+j*2.8),.69,.14,.31)
    }
  }
  for(let x=-571;x<1430;x+=45)lines.floor(mark,x,.108,z,23,.97)
  for(const s of [-1,1]){
    lines.floor(mark,425,.109,z+s*22.36,2142,.59)
    for(let i=0;i<=86;i++){
      const x=-650+25*i
      if(s===1&&links.some(k=>Math.abs(x-k)<17))continue
      const v=z+s*24.59
      m.column(slate,x,.015,v,.072,.293,.226,8)
      m.column(brass,x,.087,v,.144,.063,.054,7)
      l.column(i<11||i>75?0xffcb49:0xe1f3ff,x,.231,v,.108,.13,.086,8)
    }
  }
  g.floor(paving?0xb1adab:0x777575,460,.064,-952,480,96)
  northTerminal({root,mat,lit,m,g,lines,l,anim,block,Stonework,Shade,asphalt})
  airside({root,Stonework,Shade,m,g,lines,l,block,range,mat,anim,paving})
  for(let i=0;i<g.p.length/3;i++){
    g.uv[i*2]=g.p[i*3]/5.4
    g.uv[i*2+1]=g.p[i*3+2]/5.4
  }
  for(let j=0;j<11;j++){
    const x=240+j*42
    if(Math.abs(x-450)<26)continue
    lines.floor(0xffcb58,x,.086,-986,.42,23)
    lines.floor(0xffcb58,x,.086,-974,15,.43)
  }
  lines.floor(0xffd260,450,.103,-1000,.61,39)
  for(const x of [294,609]){
    const w=x===294?114:106
    block(x,6.72,-939,w,13.44,37)
  }
  const halls=airportFacade(root,null,Stonework,block)
  const apron=rampDetail(root,null,Stonework,block)
  anim.push((time,wind,wet,night)=>{halls.update(night,wet);apron.update(night,wet)})
  // Slanted glass control tower and rotating airport radar.
  const x=386,k=-965
  m.column(ivory,x,0,k,29,5.26,3.46,12)
  m.column(slate,x,26.71,k,2.73,4.06,7.31,12)
  m.column(glass,x,29.41,k,5.39,7.28,9.28,12)
  m.column(white,x,34.76,k,1.27,9.63,9.19,12)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    m.rod(slate,[x+sin(a)*7.23,29.42,k+cos(a)*7.23],[x+sin(a)*9.34,34.8,k+cos(a)*9.34],.17,.17,6)
  }
  m.column(slate,x,35,k,6.82,.56,.49,9)
  const radar=new Stonework()
  radar.box(white,0,0,0,8.72,2.06,.42)
  radar.box(rust,0,0,.244,7.38,.52,.27)
  const mesh=radar.finish(root,mat,'Radar')
  mesh.position.set(x,42,k)
  anim.push(t=>{mesh.rotation.y=t*1.6})
  block(x,17.67,k,10.49,35.34,10.49)
  // Hangars and a parked pair of twin-engined commuter planes.
  for(const x of sheds){
    m.box(0xd1d3cb,x,8,-933,75,16,45)
    m.box(slate,x,7.3,-955.59,66,14.33,.61)
    for(let i=0;i<=4;i++)m.box(0x849195,x-34+i*17,7.52,-956,.45,14.72,.45)
    block(x,9.58,-933,75,19.16,45)
  }
  for(const x of [281,637]){
    const p=-974.4
    // Cylindrical pressure hull with a lifted tail cone and rounded radome.
    const station=[[-13.8,.13,4.44],[-11.7,.61,4.14],[-8,.99,3.73],[-5.4,1.53,3.17],
      [8.91,1.53,3.17],[10.7,1.47,3.19],[12.14,1.08,3.02],[13.24,.67,2.87],[13.78,.05,2.77]]
    function hull(i,j){
      const [z,r,y]=station[i],a=j*pi/10
      return [x+r*cos(a),y+r*sin(a),p+z]
    }
    for(let i=0;i<station.length-1;i++)for(let j=0;j<20;j++){
      let tone=j===18||j===11?teal:j>11&&j<18?0xc4ccca:white
      if(i===5&&j<10&&j>0&&j!==5)tone=glass
      m.face(tone,hull(i,j),hull(i,j+1),hull(i+1,j+1),hull(i+1,j))
    }
    for(const s of [-1,1]){
      const wing=(w,y,z)=>[x+s*w,y,p+z]
      const front=wing(14,3.84,-2.13),back=wing(14,3.84,-4.2)
      m.face(white,wing(0,3.07,3.41),front,back,wing(0,3.07,-2.2))
      m.face(slate,wing(0,3.07,-2.2),back,wing(14,3.68,-4.18),wing(0,2.78,-2.1))
      m.face(teal,front,wing(14.32,5.32,-3.39),wing(14.29,5.34,-4.05),back)
      l.box(s===1?0xff3834:0x3fc795,x+14*s,3.91,p-2.23,.18,.2,.32)
      m.rod(0x2b7392,wing(4.47,2.24,2.19),wing(4.47,2.24,-2.48),1.11,.75,14)
      m.rod(ink,wing(4.47,2.24,2.29),wing(4.47,2.24,2.18),.87,.87,12)
      m.rod(iron,wing(4.47,2.24,-2.49),wing(4.47,2.24,-2.89),.71,.65,12)
      m.rod(ink,wing(4.47,2.24,-2.87),wing(4.47,2.24,-2.92),.55,.51,12)
      for(let k=0;k<12;k++)m.box(glass,x+s*1.478,3.58,p+7.79-1.14*k,.113,.42,.49)
      m.rod(iron,wing(2.56,.53,-1.2),wing(2.34,2.79,-.33),.129,.129,6)
      m.rod(ink,wing(2.33,.61,-1.2),wing(2.8,.61,-1.2),.54,.54,8)
      m.rod(slate,wing(2.74,.61,-1.2),wing(2.83,.61,-1.2),.26,.26,8)
      m.face(white,wing(.033,5.4,-9.04),wing(5.24,5.57,-11.8),wing(5.23,5.58,-12.86),wing(.033,5.4,-12.37))
      m.face(teal,wing(.065,3.67,-5.92),wing(.065,9.02,-10.8),wing(.065,9.22,-13.5),wing(.065,3.43,-12.55))
      m.face(white,wing(.07,6.83,-9.94),wing(.07,7.91,-11.16),wing(.07,6.81,-12.84),wing(.07,7.4,-11.15))
    }
    m.rod(teal,[x,9.02,p-10.8],[x,9.22,p-13.5],.089,.089,6)
    l.box(0xff3c29,x,9.29,p-13.44,.19,.16,.16)
    m.column(iron,x,.52,p+8.65,2.11,.11)
    m.rod(ink,[x-.19,.48,p+8.65],[x+.19,.48,p+8.65],.41,.41,8)
    block(x,2.42,p,3.3,4.84,26.5)
    block(x,3.31,p-1,28.2,1.31,5.2)
    block(x,6.61,p-11.29,.59,5.2,4.31)
  }
  // Parked wind sock and distance lights sit beyond the clearway.
  m.column(ivory,-523,0,z-41,7.2,.079,.05)
  const sock=new Stonework()
  for(let j=0;j<5;j++)sock.rod(j%2?ivory:rust,[j*.9,-j*.23,0],[(j+1)*.9,-j*.23-.23,0],.63-.081*j,.549-.081*j,10,false)
  const fabric=sock.finish(root,mat,'Manche à air')
  fabric.position.set(-523,7.2,z-41)
  anim.push((t,w)=>{fabric.rotation.set(0,.37+.19*sin(t*.68),-.54+.59*w+.05*sin(3.16*t),'YXZ')})
  m.finish(root,mat,'Aérogare')
  g.finish(root,tarmac,'Piste 09 • 27',false)
  lines.finish(root,paint,'Marquage de piste',false)
  anim.push((t,w,wet)=>{tarmac.roughness=.94-.54*wet;tarmac.color.setScalar(1-.24*wet)})
  range(l.finish(root,lit,'Balisage lumineux',false),3100)
}


// Contact and low-angle sunlight are separate, feathered layers. One batch
// each, projected onto the promenade, the ground or the wall receiving it.
// The ambient layer remains visible on cloudy days, cast shadows fade out.
class Shade {
  constructor(){
    this.p=[];this.c=[];this.idx=[]
  }
  strip(p,q,r,s,a,b){
    const n=this.p.length/3
    this.p.push(...p,...q,...r,...s)
    this.idx.push(n,n+1,n+2,n,n+2,n+3)
    for(const k of [a,b,b,a])this.c.push(.009,.014,.024,k)
  }
  cast(x,y,z,w,length,dx,opacity,blur){
    const a=w/2
    for(const [l,r,k,m] of [[-a-blur,-a,0,1],[-a,a,1,1],[a,a+blur,1,0]]){
      this.strip([x+l,y,z],[x+r,y,z],[x+r+dx,y,z-length],[x+l+dx,y,z-length],k*opacity,m*opacity)
    }
    this.strip([x-a+dx,y,z-length],[x-a-blur+dx,y,z-length-blur],[x+a+blur+dx,y,z-length-blur],[x+a+dx,y,z-length],opacity,0)
  }
  spot(x,z,rx,rz,y=.15,opacity=.62){
    const p=(i,f)=>[x+rx*f*cos(i*pi*.25),y,z+rz*f*sin(i*pi*.25)]
    for(let i=0;i<8;i++){
      this.strip(p(i,0),p(i,.38),p(i+1,.38),p(i+1,0),opacity,opacity*.69)
      this.strip(p(i,.38),p(i,1),p(i+1,1),p(i+1,.38),opacity*.69,0)
    }
  }
  facade(x,z,w){
    const l=x-w/2,r=x+w/2
    // Soft penumbra under the projecting awnings, and a tight floor joint.
    this.strip([l,.15,z],[l-.16,.15,z+1.34],[r+.16,.15,z+1.34],[r,.15,z],.69,0)
    this.strip([l,.15,z+.058],[l,.845,z+.058],[r,.845,z+.058],[r,.15,z+.058],.44,0)
    this.strip([l+.32,3.31,z+.061],[l+.32,1.63,z+.061],[r-.32,1.63,z+.061],[r-.32,3.31,z+.061],.62,0)
  }
  finish(root,label){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,4))
    g.setIndex(this.idx);g.computeVertexNormals()
    const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
      vertexColors:true,polygonOffset:true,polygonOffsetFactor:-.32,polygonOffsetUnits:-1,forceSinglePass:true})
    const mesh=new THREE.Mesh(g,m)
    mesh.name=label
    root.add(mesh)
    return m
  }
}

function town(root,mat,lit,block,range,ao,sun,plant){
  const rand=seedRandom(3928),fronts=[]
  let j=0
  // Side streets break up the frontage. A small piazza opens at the campanile.
  for(const [start,end] of [[-734,-622],[-621,-520],[-519,-411],[-410,-301],[-300,-174],[-146,-87]]){
    const m=new Stonework(),f=new Stonework(),l=new Stonework()
    for(let row=0;row<3;row++){
      let u=start
      while(u+8.91<end){
        const w=Math.min(9.61+rand()*4.61,end-u-.48),x=u+w/2,d=10.91+rand()*3.42
        u+=w+(rand()>.75?4.84:.88)
        if(Math.abs(x+586)<10.82&&row<2)continue
        const z=-12.96-row*23-d/2-rand()*1.61
        const n=(row?3:2)+Math.floor(rand()*(row?4:3))
        if(roadDistance(x,z)<7+w/2)continue
        const collect=capture(m,f,l)
        const h=facade(m,f,l,x,z,w,d,n,j++,rand,row===0)
        const house=block(x,h/2,z,w,h,d)
        collect(house)
        if(!row){
          const face=z+d/2
          fronts.push({x,z:face,w,h})
          connectPart(fronts.at(-1),house)
          ao.facade(x,face,w)
          if(j%3===0){
            parasol(f,j%2?teal:rust,x,-10.71)
            ao.spot(x,-10.71,1.75,1.04)
            for(const s of [-1,1])ao.spot(x+s*.82,-10.71,.51,.53,.151,.58)
            sun.cast(x,.15,-10.28,1.96,3.11,.31,.29,.22)
          }
          if(j%6===2||Math.abs(x+642)<2)ao.spot(x-1.17,face+1.14,2.32,1.17)
          if(j%7===1||Math.abs(x+629)<2)ao.spot(x+w/2-.49,face+.54,1.27,.88)
        }
        if(row){
          const a=x-w/2-.47
          m.oval(0x365a35,a,5.11,z+6.75,1.05,6.82+2*rand(),1.12,6,4)
        }
      }
    }
    for(let u=start;u<end;u+=12){
      const w=Math.min(12,end-u)
      m.box(0xc5b098,u+w/2,.037,-11.33,w-.022,.211,8.24,blocks)
      m.box(ivory,u+w/2,.15,-7.34,w-.03,.148,.28)
      if(w>5.1){
        lantern(f,l,u+3.71,-8.17)
        ao.spot(u+3.71,-8.17,.62,.55)
        sun.cast(u+3.71,.15,-8.17,.135,6.36,.61,.4,.087)
      }
      if(w>9.4&&rand()>.29){
        const x=u+9.32
        ao.spot(x,-8.97,1.39,1.37)
        sun.cast(x,.15,-8.96,.37,5.86,.55,.34,.16)
        sun.cast(x,.15,-8.96,1.12,2.99,.28,.32,.18)
        plant(m,x,.15,-8.97,6.65+rand()*2.99,j%2?1:-1)
        f.column(0x98674a,x,.14,-8.97,.76,.53,.72,8)
        f.column(0xc18255,x,.86,-8.97,.16,.79,.79,8)
      }
      for(let i=0;i<w-2;i+=2.8){
        f.column(iron,u+i+1,.138,-7.61,.76,.073,.083,7)
        f.column(brass,u+i+1,.797,-7.61,.042,.086,.086,7)
        ao.spot(u+i+1,-7.61,.31,.29)
        sun.cast(u+i+1,.15,-7.61,.128,2.8,.27,.3,.072)
      }
    }
    if(start===-621){
      const collect=capture(m,l)
      clockTower(m,l,-586,0,-27)
      collect(block(-586,13,-27,6.29,26,6.29))
      m.box(0xd8b993,-586,.038,-24,18.16,.13,25,blocks)
      for(const x of [-591,-581]){
        parasol(f,teal,x,-18)
        ao.spot(x,-18,1.79,1.26,.11)
        sun.cast(x+.9,.112,-25.84,2.93,2.87,.25,.37,.28)
      }
      for(let k=0;k<=12;k++){
        const a=-597+k*1.74,b=a+1.74,y=6.29-.89*sin(k*pi/13),h=6.29-.89*sin((k+1)*pi/13)
        f.rod(ink,[a,y,-12.02],[b,h,-12.02],.019,.019,4)
        f.face([0xb94034,ivory,0x1c596b,0xe4a838][k%4],[a+.16,y,-12.02],[b-.16,h,-12.02],[a+.82,(y+h)/2-.95,-11.9])
      }
    }
    range(m.finish(root,mat,'Corniche • '+start),1650)
    range(f.finish(root,mat,'Terrasses • '+start),155)
    range(l.finish(root,lit,'Réverbères • '+start,false),585)
  }
  return fronts
}

export function createSettlements(parent){
  const root=new THREE.Group()
  root.name='Côte • bâtiments et points de repère'
  parent.add(root)
  const map=makeAtlas()
  const mat=coastalFinish(new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:.82}))
  const lit=new THREE.MeshStandardMaterial({vertexColors:true,emissive:0xffac54,emissiveIntensity:.24,roughness:.4,side:THREE.DoubleSide})
  const obstacles=[],anim=[],lod=[]
  const block=(x,y,z,w,h,d)=>{const o={x,y,z,w,h,d};obstacles.push(o);return o}
  const range=(mesh,max)=>{
    if(!mesh)return
    const {center,radius}=mesh.geometry.boundingSphere
    lod.push({mesh,c:center,max:max+radius})
  }
  const ao=new Shade(),sun=new Shade()
  const plant=avenuePalms(root,anim,palm)
  const fronts=town(root,mat,lit,block,range,ao,sun,plant)
  boulevard({root,Stonework,mat,anim,range,block,ao,fronts,plant})
  marina(root,mat,lit,block,anim,range,plant)
  beacon(root,mat,lit,block,anim)
  observatory(root,mat,block,anim)
  windfarm(root,mat,block,anim)
  airfield(root,mat,lit,block,anim,range)
  const archMesh=new Stonework()
  archRock(archMesh,block)
  archMesh.finish(root,mat,'Arche dorée')
  for(let x=-237;x<=-89;x+=9){
    if((x+219)%54!==0)sun.cast(x,.137,14.41,8.77,2.47,.24,.34,.17)
    if((x+237)%18===0){
      ao.spot(x,10.41,.94,.87,.139)
      ao.spot(x+3.2,8.73,.59,.55,.14)
      sun.cast(x,.14,10.41,.38,3.11,.29,.38,.12)
    }
  }
  for(const o of obstacles){
    const {x,y,z,w,h,d}=o
    if(y<0||h<3)continue
    if(z>-86&&z<0&&x>=-735&&x<=-85){
      const behind=z-d/2
      const extent=Math.min(3.85*h,Math.max(0,behind+86))
      sun.cast(x,.028,behind,w,extent,.096*extent,.27,.79)
      if(z<-29)ao.spot(x,z,w*.75,d*.73,.031)
    }else if(x>1300&&z<-510&&z>-800){
      const v=heightAt(x,z)+.053
      ao.spot(x,z,6.65,6.62,v)
      if(v<.15)sun.cast(x,v,z,3.8,48,4.6,.37,.57)
    }
  }
  for(const [x,z,rx,rz,w,span,y] of [
    [-1250,-765,26,25,30.7,34,.034],[-1274,-765,17,11,24,29,.034],
    [733,1015,16.4,16.4,10.9,68,.036],[734,1002,9.2,8.3,13,23,.03],
    [-586,-27,5.1,4.94,6.35,9.6,.115]
  ]){
    ao.spot(x,z,rx,rz,y)
    sun.cast(x,y,z,w,span,span*.096,.41,.67)
  }
  const shade=ao.finish(root,'Occlusion • pierre et terrasses')
  const shadow=sun.finish(root,'Ombres • soleil rasant')
  function update(x,z,t,weather={},y=0){
    const w=weather?.wind??.24,wet=weather?.wet??0
    const night=weather?.night??0,cloud=weather?.cover??0
    shade.opacity=.84-.22*night-.08*cloud
    shadow.opacity=.87*(1-.88*night)*(1-.82*cloud)
    mat.roughness=.82-.19*wet
    mat.color.setScalar(1-.13*wet)
    lit.emissiveIntensity=weather?.outage ? .018 : .25+.43*(weather?.dusk??0)+1.07*(weather?.night??0)+.29*(weather?.storm??0)
    for(const move of anim)move(t,w,wet,night,cloud,weather?.dusk??0,x,y,z)
    for(const {mesh,c,max} of lod)mesh.visible=hypot(x-c.x,z-c.z,y-c.y)<max
  }
  update(-650,0,0)
  return {update,obstacles,fronts,root}
}
