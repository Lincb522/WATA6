import {finishCycle} from './enamel.js'
import {finish as finishMetalwork} from './finish.js'
import {bearing,forkAxis,forkAngle} from './rig.js'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI = Math.PI, TAU = PI * 2
const { sin, cos, hypot } = Math
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const yAxis = V(0, 1)
const sides = [-1, 1]
const celeste = 0x089f91, aqua = 0x15b8a3, deep = 0x006860, cream = 0xffedc3
const chrome = 0xd1d9d9, steel = 0x849194, gunmetal = 0x404a4b, brass = 0xe8ad54
const leather = 0x9b4021, suede = 0x622a18, honey = 0xd57d3a, rubber = 0x1d2023

// Pack each moving assembly by finish. Keep the original indices and smooth normals.
function batch(parent, finishes, name, x = 0, y = 0, z = 0) {
  const group = new THREE.Group()
  group.name = name
  group.position.set(x, y, z)
  parent.add(group)
  const buckets = new Map()
  function add(geometry, finish, hex, origin = null) {
    if (origin) geometry.translate(origin.x, origin.y, origin.z)
    if (!buckets.has(finish)) buckets.set(finish, { v: [], n: [], c: [], i: [] })
    const { v, n, c, i } = buckets.get(finish)
    const { position, normal } = geometry.attributes
    const offset = v.length / 3
    const { r, g, b } = new THREE.Color(hex)
    for (let j = 0; j < position.count; j++) {
      v.push(position.getX(j), position.getY(j), position.getZ(j))
      n.push(normal.getX(j), normal.getY(j), normal.getZ(j))
      c.push(r, g, b)
    }
    const indices = geometry.index?.array
    if (indices) for (const k of indices) i.push(offset + k)
    else for (let k = 0; k < position.count; k++) i.push(offset + k)
    geometry.dispose()
  }
  function finish() {
    for (const [key, { v, n, c, i }] of buckets) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
      geometry.setIndex(i)
      const mesh = new THREE.Mesh(geometry, finishes[key])
      mesh.castShadow = key !== 'glass'
      mesh.receiveShadow = true
      group.add(mesh)
    }
    buckets.clear()
    return group
  }
  function rod(a, b, r, finish, hex, endRadius = r, n = 12) {
    const d = b.clone().sub(a)
    const g = new THREE.CylinderGeometry(endRadius, r, d.length(), n)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(yAxis, d.normalize()))
    add(g, finish, hex, a.clone().lerp(b, 0.5))
  }
  function band(a, b, u, v, r, finish, hex, endRadius = r) {
    rod(a.clone().lerp(b, u), a.clone().lerp(b, v), r, finish, hex, endRadius, 16)
  }
  function curve(points, r, finish, hex, n = 20, radial = 8) {
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n, r, radial, false), finish, hex)
  }
  function oval(p, a, b, c, finish, hex, n = 12) {
    add(new THREE.SphereGeometry(1, n, n * .625 | 0).scale(a, b, c), finish, hex, p)
  }
  function box(p, a, b, c, r, finish, hex, rot = 0) {
    add(new RoundedBoxGeometry(a, b, c, 1, r).rotateZ(rot), finish, hex, p)
  }
  function turn(p, profile, finish, hex, axis = 'z', n = 24, start = -PI/2, sweep = TAU) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), n, start + PI/2, sweep)
    if (axis === 'z') g.rotateX(PI/2)
    if (axis === 'x') g.rotateZ(-PI/2)
    add(g, finish, hex, p)
  }
  return { add, finish, rod, band, curve, oval, box, turn }
}

function wheel(parent, finishes, x) {
  const w = batch(parent, finishes, x > 0 ? 'Front wheel' : 'Rear wheel', x, .42)
  const zero = V(0, 0)
  const tread = [[.387,-.034], [.398,-.032], [.406,-.027], [.415,-.018], [.418,-.011],
    [.42,0], [.418,.011], [.415,.018], [.406,.027], [.398,.032], [.387,.034]]
  const wall = [[.35,-.021], [.356,-.028], [.363,-.0325], [.377,-.0348], [.387,-.034]]
  const rim = [[.331,-.008], [.334,-.017], [.35,-.019], [.352,-.021], [.356,-.021],
    [.356,.021], [.352,.021], [.35,.019], [.334,.017], [.331,.008], [.331,-.008]]
  w.turn(zero, tread, 'matte', rubber, 'z', 96)
  w.turn(zero, rim, 'metal', chrome, 'z', 96)
  w.turn(zero, [[.3308,.005],[.3308,-.005]], 'metal', brass, 'z', 96)
  for (const s of sides) {
    const sidewall = s < 0 ? wall : wall.map(([r,z])=>[r,-z]).reverse()
    w.turn(zero, sidewall, 'matte', 0xffe7b5, 'z', 96)
    w.add(new THREE.TorusGeometry(.381, .00105, 5, 96), 'matte', 0x975935, V(0,0,s*.0345))
    w.add(new THREE.TorusGeometry(.3525, .0016, 5, 96), 'matte', 0x353130, V(0,0,s*.0225))
    w.rod(V(0,0,.034*s),V(0,0,.046*s),.037,'metal',chrome,.037,24)
    w.rod(V(0,0,.046*s),V(0,0,.057*s),.022,'metal',brass,.019,18)
    // Opposite tangents on alternate spokes, staggered across the flanges.
    for (let i = 0; i < 16; i++) {
      const angle = (i * 2 + (s > 0 ? 0 : 1)) * TAU / 32
      const start = angle + (i%2===0 ? 1 : -1) * 1.02
      const a = V(.030*cos(start), .030*sin(start), s*(i%2===0 ? .034 : .046))
      const b = V(.333*cos(angle), .333*sin(angle), .003*s)
      w.rod(a,b,.0017,'metal',i%2===0 ? steel : chrome,.0017,5)
      w.rod(a.clone().lerp(b,.953),b,.0036,'metal',brass,.004,6)
    }
  }
  // Shallow chevrons are individual grooves in the rotating tyre. A pair of
  // amber spoke prisms passes the wheel fork twice on every revolution.
  for(const s of sides) {
    for(let j=0;j<52;j++){
      const a=(j+(s>0?.317:0))*TAU/52
      const p=(r,q,z)=>V(r*cos(a+q),r*sin(a+q),s*z)
      w.rod(p(.42,0,.003),p(.416,.034,.017),.00128,'matte',0x0b0e10,.001,4)
      w.rod(p(.416,.034,.017),p(.406,.043,.027),.001,'matte',0x131517,.0017,4)
    }
    w.box(V(0,s*.247,0),.083,.025,.014,.006,'metal',brass)
    for(let j=-4;j<=4;j++)w.box(V(.0083*j,s*.247,s*.008),.007,.021,.004,.001,'paint',j%2?0xff830e:0xef5016,-.135)
  }
  w.rod(V(0,0,-.036),V(0,0,.036),.023,'metal',steel)
  w.rod(V(0,-.33),V(0,-.306),.0045,'metal',brass)
  w.rod(V(0,-.306),V(0,-.299),.005,'matte',rubber)
  return w.finish()
}

function mudguards(f,front) {
  const guards = [[-.64,.79,3.41],[.64,.46,2.98]]
  for (const [x, a, b] of guards) {
    const rim=x>0?front:f
    const p = V(x,.42)
    // Rolled edges, cream enamel and a narrow center racing stripe.
    rim.turn(p, [[.429,-.048],[.436,-.043],[.443,-.029],[.447,-.01],[.447,.01],
      [.443,.029],[.436,.043],[.429,.048],[.428,.044],[.44,.025],[.443,0],
      [.44,-.025],[.428,-.044],[.429,-.048]], 'paint', cream, 'z', 48, a,b-a)
    rim.turn(p, [[.4476,-.009],[.4476,.009]], 'paint',celeste,'z',48,a,b-a)
    for (const end of [a,b]) {
      rim.curve([[-.046,.43],[-.035,.44],[0,.446],[.035,.44],[.046,.43]].map(([z,r])=>
        V(x+r*cos(end),.42+r*sin(end),z)),.0035,'metal',brass,12,6)
    }
    for (const s of sides) {
      const edge = angle => V(x+.43*cos(angle),.42+.43*sin(angle),.047*s)
      rim.curve(Array.from({length:21},(_,i) => edge(a+(b-a)*i/20)),.003,'metal',brass,44,6)
      const angle = x < 0 ? b-.16 : a+.12
      const anchor = edge(angle)
      rim.rod(V(x,.42,.063*s),anchor,.004,'metal',steel)
      rim.oval(anchor,.008,.008,.006,'metal',chrome)
    }
  }
  const tail = V(-1.092,.398)
  f.oval(tail,.021,.036,.026,'metal',brass)
  f.oval(V(-1.104,.398),.016,.027,.021,'paint',0xdb2413)
}

function frame(f,front) {
  const bb = V(-.07,.305)
  const post = V(-.263,.915), head = V(.424,1.045), lower = V(.482,.854)
  f.rod(bb,post,.028,'paint',celeste,.025,20)
  f.band(bb,post,.45,.72,.0282,'paint',cream)
  for (const h of [.43,.46,.694,.729,.904])
    f.band(bb,post,h,h+.014,.0286,'metal',brass)
  f.band(bb,post,.864,.96,.0295,'paint',deep)
  f.band(bb,post,.957,.987,.032,'metal',chrome)
  const a = bb.clone().lerp(post,.93), b = lower.clone().lerp(head,.79)
  const top = [a, V(-.108,.912), V(.103,.951), V(.311,.983), b]
  f.curve(top,.024,'paint',aqua,28,14)
  const end = lower.clone().lerp(head,.345)
  f.rod(bb,end,.031,'paint',celeste,.034,18)
  f.band(bb,end,.058,.132,.035,'paint',deep,.033)
  f.band(bb,end,.128,.144,.034,'metal',brass)
  f.band(bb,end,.86,.935,.036,'paint',cream)
  f.band(bb,end,.833,.847,.0353,'metal',brass)
  f.band(bb,end,.927,1,.038,'paint',deep)
  for (const s of sides) {
    f.curve(top.map(q=>q.clone().add(V(-.0005,.007,.0225*s))),.0023,'metal',brass)
    f.rod(bb.clone().lerp(end,.225).add(V(0,0,.031*s)),
      bb.clone().lerp(end,.795).add(V(0,0,.0337*s)),.003,'paint',cream)
    const hub = V(-.64,.42,.071*s)
    const stay = V(-.25,.868,.024*s)
    f.curve([bb.clone().add(V(0,0,s*.044)),V(-.19,.323,.062*s),V(-.47,.38,.076*s),hub],
      .014,'paint',deep)
    f.curve([stay,V(-.36,.759,.066*s),V(-.55,.53,.071*s),hub],.013,'paint',celeste)
    f.band(hub,V(-.55,.53,.071*s),0,.27,.015,'metal',brass)
    f.oval(hub,.028,.024,.011,'paint',deep)
    const fork = [V(.482,.853,s*.024),V(.502,.82,s*.064),V(.544,.65,s*.07),
      V(.586,.49,.071*s), V(.64,.42,.07*s)]
    front.curve(fork,.018,'paint',celeste,24,12)
    front.band(fork[1],fork[2],.05,.22,.0197,'paint',cream)
    front.band(fork[1],fork[2],.236,.27,.020,'metal',brass)
    for (const x of [-.64,.64]) {
      const hubTrim=x>0?front:f
      hubTrim.rod(V(x,.42,s*.055), V(x,.42,s*.079),.023,'metal',chrome)
      hubTrim.rod(V(x,.42,s*.079), V(x,.42,s*.089),.016,'metal',gunmetal,.016,6)
      hubTrim.oval(V(x,.42,s*.088),.009,.009,.005,'metal',brass)
    }
  }
  f.rod(lower,head,.04,'paint',celeste,.04,20)
  f.band(lower,head,-.05,.075,.046,'metal',chrome)
  f.band(lower,head,.075,.125,.044,'metal',brass)
  f.band(lower,head,.87,.92,.044,'metal',brass)
  f.band(lower,head,.92,1.015,.046,'metal',chrome)
  f.band(lower,head,1.015,1.08,.035,'metal',gunmetal,.027)
  f.oval(V(.493,.957),.015,.036,.027,'metal',brass)
  f.oval(V(.502,.959),.009,.024,.018,'paint',deep)
  f.rod(V(-.07,.305,-.055),V(-.07,.305,.055),.044,'paint',deep,.044,20)
  f.rod(V(-.07,.305,-.119),V(-.07,.305,.118),.022,'metal',steel)
}

function saddle(f) {
  const sections = [
    [-.15,.952,.977,.993,.005],[-.135,.948,.977,1.004,.081],[-.109,.943,.977,1.008,.111],
    [-.07,.947,.973,1.01,.119],[-.026,.95,.972,1.01,.11],[.012,.951,.971,1.009,.08],
    [.053,.954,.973,1.005,.052],[.099,.957,.977,1.002,.037],[.151,.956,.977,1.004,.035],
    [.17,.959,.977,1.001,.028],[.184,.972,.977,.991,.004]
  ]
  const v=[], indices=[], rings = 20
  for (let i=0;i<sections.length;i++) {
    const [x,bottom,mid,top,width] = sections[i]
    for (let j=0;j<rings;j++) {
      const theta = j*TAU/rings, u=cos(theta)
      v.push(x-.29, mid+(u>0 ? top-mid : mid-bottom)*u,width*sin(theta))
      if (i) {
        const a = i*rings+j, b = i*rings+(j+1)%rings
        indices.push(a-rings,b-rings,a, b-rings,b,a)
      }
    }
  }
  const skin = new THREE.BufferGeometry()
  skin.setAttribute('position', new THREE.Float32BufferAttribute(v,3))
  skin.setIndex(indices)
  skin.computeVertexNormals()
  f.add(skin,'matte',leather)
  for (const s of sides) {
    f.curve(sections.map(([x,l,m,h,r])=>V(x-.29,m-.002,r*s)),.0035,'matte',suede,32)
    for (const i of [1,2,3,4,8,9]) {
      const [x,l,m,h,r] = sections[i]
      f.oval(V(x-.29,m+.009,(r*.965)*s),.0045,.0045,.0045,'metal',brass,8)
    }
    f.curve([V(-.383,.881,.067*s), V(-.27,.903,.025*s), V(-.185,.93,.025*s),
      V(-.143,.964,.022*s)],.007,'metal',steel)
    const helix = Array.from({length:49},(_,i)=>V(-.383+.025*cos(i*PI/6), .881+i*.00153,
      .067*s+.025*sin(i*PI/6)))
    f.curve(helix,.005,'metal',chrome,48,6)
    f.rod(V(-.383,.874,.067*s),V(-.383,.885,.067*s),.023,'metal',brass)
  }
  f.rod(V(-.269,.902,-.041),V(-.269,.902,.041),.019,'metal',gunmetal)
}

function touringKit(f) {
  // A low nickel carrier clears the feather fan. Its stays bear on the
  // rear dropout, and the roll-top tool case hangs beside the mudguard.
  for(const s of sides) {
    const p=(x,y,z)=>V(x,y,z*s)
    f.curve([p(-.467,.794,.064),p(-.531,.901,.089),p(-.939,.906,.089),p(-1.001,.872,.069)],.008,'metal',chrome,22,7)
    for(const x of [-.914,-.615])f.rod(p(-.64,.42,.073),p(x,.90,.089),.006,'metal',steel)
    f.curve([p(-.932,.886,.064),p(-.948,.777,.136),p(-.887,.702,.182)],.006,'metal',steel,12,6)
    const cable=[p(.492,.823,.048),p(.566,.808,.069),p(.598,.772,.061),p(.641,.771,.037)]
    f.curve(cable,.005,'metal',chrome,12,5)
    f.box(p(.642,.769,.03),.049,.019,.019,.004,'matte',rubber)
    f.rod(p(.597,.771,.041),p(.597,.771,.073),.012,'metal',brass,.011,6)
  }
  for(const x of [-.545,-.654,-.757,-.855,-.94])
    f.rod(V(x,.901,-.089),V(x,.901,.089),.006,'metal',chrome)
  f.box(V(-.803,.773,.147),.287,.201,.113,.033,'matte',suede)
  f.box(V(-.803,.817,.158),.298,.118,.119,.029,'matte',leather)
  f.curve([V(-.938,.793,.214),V(-.874,.766,.217),V(-.786,.761,.219),V(-.682,.778,.214)],.002,'matte',honey,22,5)
  for(const x of [-.886,-.722]){
    f.box(V(x,.771,.219),.029,.169,.009,.004,'matte',suede)
    f.box(V(x,.747,.226),.041,.033,.009,.003,'metal',brass)
    f.box(V(x,.747,.23),.028,.021,.004,.002,'matte',leather)
    f.rod(V(x,.733,.235),V(x,.761,.235),.002,'metal',chrome)
    for(let j=0;j<3;j++)f.oval(V(x,.791+.014*j,.225),.002,.002,.001,'metal',brass,8)
    f.curve([V(x,.821,.221),V(x,.872,.199),V(x,.909,.104),V(x,.867,.064)],.008,'matte',leather,14,6)
  }
  for(let j=0;j<22;j++) {
    const x=-.932+j*.012
    f.rod(V(x,.847,.218),V(x+.007,.847,.218),.0011,'matte',cream,.0011,5)
  }
}

function steering(f,fixed) {
  const stemBase = V(.421,1.055), stemTop = V(.39,1.15)
  f.rod(stemBase,stemTop,.019,'metal',chrome)
  f.band(stemBase,stemTop,.03,.14,.024,'metal',brass)
  f.curve([stemTop,V(.41,1.165),V(.489,1.178)],.021,'metal',chrome)
  f.rod(V(.489,1.178,-.031),V(.489,1.178,.031),.029,'metal',brass)
  for (const s of sides) {
    const grip = V(.528,1.23,.288*s), tip = V(.39,1.23,.305*s)
    f.curve([V(.489,1.178),V(.535,1.213,.16*s),V(.556,1.23,.255*s),grip,tip],.014,'metal',chrome,30,12)
    f.band(grip,tip,-.04,.03,.025,'metal',brass)
    f.band(grip,tip,.03,1,.023,'matte',leather,.024)
    for(let j=0;j<7;j++) {
      const u = .067+j*.133
      f.band(grip,tip,u,u+.028,.0247,'matte',suede)
    }
    f.band(grip,tip,.95,1.014,.025,'metal',brass)
    f.oval(tip,.011,.023,.023,'matte',suede)
    f.curve([grip,V(.533,1.181,.288*s),V(.476,1.166,.299*s),V(.411,1.16,.308*s)],.006,'metal',chrome)
    f.oval(V(.411,1.16,.308*s),.009,.009,.009,'metal',chrome)
    const cable = [V(.533,1.181,.288*s),V(.644,1.128,.192*s),V(.611,.954,.109*s)]
    if (s===1) cable.push(V(.538,.869,.081),V(.494,.828,.073))
    else {
      // The line passes through a cable guide on the steering axis.
      const guide=V(.464,.913,0)
      cable.push(V(.521,.89,-.039),guide)
      fixed.curve([guide,V(.245,.933,-.027),V(-.23,.833,-.029),V(-.351,.767,-.067)],.0038,'matte',rubber,23,6)
    }
    f.curve(cable,.0038,'matte',rubber,36,6)
  }
  // Thumb bell and striker.
  const bell = V(.537,1.25,.209)
  f.turn(bell,[[.013,-.031],[.013,0],[.043,.002],[.043,.009],[.04,.024],[.033,.036],[.019,.043],[0,.045]],
    'metal',brass,'y',24)
  f.turn(bell,[[.044,0],[.044,.004]],'metal',gunmetal,'y')
  f.oval(V(.537,1.296,.209),.009,.005,.009,'metal',chrome)
  f.rod(V(.533,1.244,.226),V(.481,1.265,.245),.006,'metal',steel)
  f.oval(V(.481,1.265,.245),.011,.009,.008,'matte',rubber)
  // Bullet headlamp with a fluted reflector and a rolled brass bezel.
  f.curve([V(.485,.86),V(.551,.883),V(.61,.968)],.011,'metal',steel)
  const light = V(.628,1.008)
  f.turn(light,[[0,-.102],[.025,-.096],[.05,-.073],[.069,-.036],[.074,-.003],[.074,.016]],'paint',deep,'x',36)
  f.turn(light,[[.075,-.002],[.078,.003],[.078,.019],[.072,.027],[.064,.025]],'metal',brass,'x',36)
  f.turn(light,[[.064,.024],[.062,.031],[.05,.04],[.031,.046],[0,.049]],'glass',0xffefd2,'x',36)
  f.oval(V(.631,1.086),.012,.006,.009,'metal',gunmetal)
}

function transmission(parent, finishes) {
  const crank = batch(parent,finishes,'Crankset',-.07,.305)
  const drive = V(0,0,.103)
  crank.turn(drive,[[.104,-.005],[.124,-.005],[.124,.005],[.104,.005],[.104,-.005]],'metal',chrome,'z',56)
  crank.add(new THREE.TorusGeometry(.114,.0035,6,56),'metal',brass,V(0,0,.109))
  for (let i=0;i<5;i++) {
    const a = i*TAU/5 + .35
    crank.box(V(.066*cos(a),.066*sin(a),.103),.097,.022,.012,.004,'metal',chrome,a)
    crank.rod(V(.105*cos(a),.105*sin(a),.108),V(.105*cos(a),.105*sin(a),.116),.007,'metal',gunmetal,.007,6)
  }
  for (const s of sides) {
    crank.rod(V(0,0,.065*s),V(0,0,.13*s),.031,'metal',chrome,.028,20)
    crank.rod(V(0,0,.13*s),V(0,0,.136*s),.017,'metal',brass,.017,6)
    crank.box(V(.098*s,0,.122*s),.213,.032,.018,.008,'metal',chrome)
    crank.box(V(.092*s,0,.132*s),.114,.009,.003,.001,'paint',deep)
    crank.rod(V(.189*s,0,.115*s),V(.189*s,0,.219*s),.011,'metal',steel)
  }
  const pedals = sides.map(s=>{
    const p = batch(parent,finishes,s>0 ? 'Right pedal' : 'Left pedal')
    p.box(V(0,0),.126,.024,.09,.006,'metal',steel)
    for (const side of sides) {
      p.box(V(.045*side,0),.037,.036,.086,.005,'matte',rubber)
      p.box(V(.064*side,0),.003,.014,.062,.001,'paint',0xff8812)
    }
    p.rod(V(0,0,.041*s),V(0,0,.05*s),.0115,'metal',brass,.0115,6)
    return p.finish()
  })
  return { crank: crank.finish(), pedals }
}

// Common external tangents between the sprockets. Measure in metres along
// the closed pitch line, so the top run and bottom run move at equal speed.
function chain(parent, finishes, f) {
  const r=.056, R=.128, L=hypot(.57,.115), straight=Math.sqrt(L*L-(R-r)**2)
  const tilt = Math.atan2(-.115,.57), span = PI/2+Math.asin((R-r)/L)
  const upper=tilt+span, lower=tilt-span, frontLength = 2*span*R
  const length = 2*straight + frontLength + (TAU-2*span)*r
  const x1=-.64+r*cos(upper), y1=.42+r*sin(upper)
  const x2=-.07+R*cos(lower), y2=.305+R*sin(lower)
  f.rod(V(-.64,.42,.099),V(-.64,.42,.108),.055,'metal',gunmetal,.055,32)
  f.rod(V(-.64,.42,.108),V(-.64,.42,.112),.034,'metal',brass,.034,24)
  const count = 92, pitch=length/count
  const plate = batch(new THREE.Group(),finishes,'Chain link')
  plate.add(new THREE.BoxGeometry(pitch*1.045,.012,.011),'metal',0x535c61)
  plate.rod(V(-pitch*.48,0,-.0068),V(-pitch*.48,0,.0068),.0027,'metal',chrome,.0027,6)
  const geometry = plate.finish().children[0].geometry
  const mat = finishes.metal
  const links = new THREE.InstancedMesh(geometry, mat, count)
  links.name='Roller chain'
  links.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  links.boundingSphere = new THREE.Sphere(V(-.32,.37,.103),.53)
  for(let i=0;i<count;i++) links.setColorAt(i,new THREE.Color(i%2 ? 0xc4c7cc : 0xffffff))
  parent.add(links)
  const mat4 = new THREE.Matrix4()
  return phase => {
    const offset = ((phase*R)%(pitch*2)+pitch*2)%(pitch*2)
    for (let i=0;i<count;i++) {
      const d=(i*pitch+offset)%length
      let x, y, a
      if(d<straight) {
        a=upper
        x=x1+d*sin(a)
        y=y1-d*cos(a)
      } else if(d<straight+frontLength) {
        a=upper-(d-straight)/R
        x=-.07+R*cos(a)
        y=.305+R*sin(a)
      } else if(d<straight*2+frontLength) {
        a=lower
        x=x2+(d-straight-frontLength)*sin(a)
        y=y2-(d-straight-frontLength)*cos(a)
      } else {
        a=lower-(d-2*straight-frontLength)/r
        x=-.64+r*cos(a)
        y=.42+r*sin(a)
      }
      links.setMatrixAt(i,mat4.makeRotationZ(a-PI/2).setPosition(x,y,.103))
    }
    links.instanceMatrix.needsUpdate=true
  }
}

export function createBike() {
  const group = new THREE.Group()
  group.name = 'Riviera'
  const standard=(metalness,roughness,params={})=>new THREE.MeshStandardMaterial({
    vertexColors:true, metalness, roughness, ...params
  })
  const finishes = {
    paint:new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.37,roughness:.254,clearcoat:.81,clearcoatRoughness:.143}), matte:standard(.02,.64), metal:standard(.74,.265),
    glass:standard(.1,.105,{emissive:0xffdb87,emissiveIntensity:1.8})
  }
  const wetFinish=finishCycle(finishes)
  const f = batch(group,finishes,'Frame')
  const bearingJoint = new THREE.Group(), support=new THREE.Group()
  group.add(bearingJoint)
  bearingJoint.name='Steering bearing'
  bearingJoint.position.copy(bearing)
  support.position.copy(bearing).negate()
  bearingJoint.add(support)
  const front=batch(support,finishes,'Fork and handlebar')
  mudguards(f,front)
  frame(f,front)
  saddle(f)
  steering(front,f)
  front.finish()
  const grips=sides.map(s=>{
    const grip=new THREE.Object3D()
    grip.name=s<0?'Left grip':'Right grip'
    grip.position.set(.39,1.23,.305*s)
    support.add(grip)
    return grip
  })
  touringKit(f)
  const moveChain = chain(group,finishes,f)
  f.finish()
  const wheels = [wheel(group,finishes,-.64),wheel(support,finishes,.64)]
  const { crank,pedals }=transmission(group,finishes)
  function update(t,travel,phase,w,steer=0) {
    bearingJoint.quaternion.setFromAxisAngle(forkAxis,forkAngle(steer))
    if(w)wetFinish(w)
    wheels[0].rotation.z = -travel/.42
    wheels[1].rotation.z = -travel/.42 + .47
    crank.rotation.z = -phase
    for(let i=0;i<2;i++){
      const s = sides[i]
      pedals[i].position.set(-.07+s*.189*cos(phase),.305-s*.189*sin(phase),s*.181)
    }
    moveChain(phase)
  }
  finishMetalwork(group)
  update(0,0,0)
  return { group, update, grips, pedals }
}

// A separate, cache-owned assembly allows the open-world bike to remain
// parked under its own transform after the player dismounts.
export function createStreetBike(){
  const bike=createBike()
  return {...bike,seat:[0,1,0,1],size:[2.13,1.31,.785],
    update(course,weather,steer=course.steer||0){
      bike.update(course.t,course.travel,course.crank??0,weather,steer)
    }}
}
