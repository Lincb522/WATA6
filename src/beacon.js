import * as T from 'three'

const PI = Math.PI, TAU = PI*2, { sin,cos } = Math
const V = (x,y,z)=>new T.Vector3(x,y,z)
const red=0xe4291b, carmine=0xae241b, ivory=0xfff5db, limestone=0xd9b893
const brass=0xe2a447, iron=0x223840, blue=0x1c5261, seaGreen=0x197267
const towerPane=0x193446

// Keep the entire static station in a single draw. The same limestone survey
// used along the mainland is projected on the three axes of the island.
function stationMaterial(scene) {
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78})
  const u={
    stoneScan:{value:scene.userData.limestone||null},hasScan:{value:0},
    lamps:{value:0},damp:{value:0},beamDir:{value:new T.Vector2()}
  }
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,u)
    const varying='varying vec3 localP,localN; varying float finishId;\n'
    shader.vertexShader=varying+'attribute float surfaceId;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localP=position;localN=normal;finishId=surfaceId;
    `)
    shader.fragmentShader=varying+`
      uniform sampler2D stoneScan;
      uniform float hasScan,lamps,damp;
      uniform vec2 beamDir;
      float stone(vec2 uv){return (texture2D(stoneScan,uv).r-.5)*hasScan;}
    `+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      vec3 p=localP;
      vec3 localAxis=normalize(localN);
      vec2 offset=p.xz-vec2(-1.79,-.27);
      vec2 uv=vec2(p.x+.677*p.z,p.y-.38*p.z);
      float wash=stone(uv*.123+vec2(.781,.324));
      float fine=stone(uv*.54);
      float relief=0.;
      if(finishId<.5){
        // Bedding planes share the tilt of the geological shelves, even
        // across fissures and detached rocks down at the tide line.
        vec3 w=localAxis*localAxis;
        w*=w;
        w/=max(.0001,w.x+w.y+w.z);
        vec3 st=p*vec3(.142,.202,.142);
        float rock=dot(w,vec3(stone(st.zy),stone(st.xz),stone(st.xy)));
        float bedHeight=p.y+.107*p.x-.057*p.z+.16*sin(.83*p.x+.57*p.z)+wash*.61;
        float bedding=stone(vec2(p.x*.069-p.z*.058,bedHeight*.446)+vec2(.274,.853));
        float fissure=1.-smoothstep(.02,.142,abs(fract(bedHeight*.91+.076*fine)-.5));
        fissure*=1.-smoothstep(.06,.26,fwidth(bedHeight));
        float porous=clamp(1.+rock*1.92+wash*.62+fine*.38+bedding*.78,.34,1.91);
        float salt=smoothstep(.11,.31,wash+rock*.48+bedding*.35);
        float lichen=smoothstep(.36,.815,localAxis.y+wash*.96)*smoothstep(-5.9,-.2,p.y);
        float tide=1.-smoothstep(-8.57,-7.06,p.y+wash*1.93+rock);
        float wet=max(tide,damp*.74);
        diffuseColor.rgb*=porous*(1.-.278*fissure)*(1.-.21*wet);
        diffuseColor.rgb+=vec3(.058,.064,.041)*salt;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.109,.157,.046)*porous,lichen*.8);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.41,.62,.56),tide);
        roughnessFactor=clamp(.84-.432*wet+rock*.24,.19,1.);
        relief=.241*rock+.087*wash+.113*bedding+.049*fine-.031*fissure;
      }else if(finishId<1.5){
        // Plaster carries rain streaks from the metal gallery and sills.
        float height=p.y;
        float tower=1.-smoothstep(2.38,2.53,length(offset));
        float radial=atan(offset.x,offset.y);
        float run=stone(vec2(radial*1.64,height*.059));
        float lintel=exp(-max(0.,10.78-height)*2.27)*step(height,10.79);
        float seam=1.-smoothstep(.009,.039,abs(fract(height*2.94+fine*.116)-.5));
        seam*=1.-smoothstep(.035,.175,fwidth(height));
        float sills=exp(-min(abs(height-3.28),min(abs(height-5.52),abs(height-7.70)))*4.);
        sills*=1.-smoothstep(.081,.26,min(abs(offset.x),abs(offset.y)));
        float weather=tower*(lintel*(.232+.69*max(run,0.))+.225*sills+.067*seam);
        float eaves=(1.-tower)*smoothstep(2.16,2.87,height)*(1.-smoothstep(2.87,2.94,height));
        float base=1.-smoothstep(.13,1.05,height+fine*.31);
        float age=clamp(1.+.39*fine+.266*wash-weather-.267*base-.32*eaves,.38,1.3);
        diffuseColor.rgb*=age*(1.-damp*.16);
        roughnessFactor=.791-.21*damp;
        relief=.021*fine-.007*seam;
      }else if(finishId<2.5){
        float canopy=.91+.32*wash+.736*fine+.168*localAxis.y;
        diffuseColor.rgb*=canopy*(1.-.234*damp);
        relief=.053*fine;
      }else if(finishId<3.5){
        float windowLight=.88+.145*sin(p.x*8.+p.z*7.);
        float interior=1.-.59*smoothstep(2.79,3.28,p.y);
        totalEmissiveRadiance+=vec3(2.29,.98,.267)*lamps*windowLight*interior;
        roughnessFactor=.146;
        metalnessFactor=.223;
      }else{
        diffuseColor.rgb*=.973+fine*.36+wash*.29;
        roughnessFactor=.358-.113*damp;
        metalnessFactor=.53;
      }
      // Local bounce from the lantern lights its gallery and the underside
      // of the eaves. No extra lights or shadow passes are needed.
      float h=p.y-13.05;
      float distanceSq=dot(offset,offset)+h*h;
      float sweep=max(0.,dot(beamDir,offset/max(.01,length(offset))));
      float light=exp(-distanceSq*.62)*(.46+1.53*sweep*sweep);
      totalEmissiveRadiance+=vec3(.96,.456,.083)*light*(.46+.96*lamps);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
      vec3 sx=cross(dy,normal),sy=cross(normal,dx);
      float det=dot(dx,sx);
      vec3 grad=(dFdx(relief)*sx+dFdy(relief)*sy)*sign(det)/max(abs(det),.0000001);
      normal=normalize(normal-grad*min(1.,.938/max(.001,length(grad))));
    `)
  }
  material.userData.fields=u
  return material
}

export function createBeacon(scene) {
  const island = new T.Group()
  island.name = 'Faro di Levante'
  island.position.set(209,-1.5,37)
  island.rotation.y = -2.54
  scene.add(island)
  let seed=45817
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const rand=(lo,hi)=>lo+(hi-lo)*rnd()
  const pick=arr=>arr[Math.floor(arr.length*rnd())]

  // Static stonework, plants, house and tower share a vertex-coloured mesh.
  const pos=[],normal=[],colors=[],index=[],kinds=[]
  let geology=true
  function bake(g,x,y,z,hex,lo=1,hi=lo) {
    const {position:p,normal:n}=g.attributes, offset=pos.length/3
    const c = new T.Color(hex)
    let kind=geology?0:1
    if(!geology){
      if(hex===blue||hex===towerPane)kind=3
      else if(hex===iron||hex===brass)kind=4
      else if(c.g>c.r*1.08&&c.g>c.b*1.12)kind=2
    }
    let ymin=Infinity,ymax=-Infinity
    if(lo!==hi) {
      g.computeBoundingBox()
      ymin=g.boundingBox.min.y
      ymax=g.boundingBox.max.y
    }
    for(let i=0;i<p.count;i++){
      pos.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z)
      normal.push(n.getX(i),n.getY(i),n.getZ(i))
      const amp=lo===hi ? lo : lo+(hi-lo)*(p.getY(i)-ymin)/Math.max(.001,ymax-ymin)
      colors.push(c.r*amp,c.g*amp,c.b*amp)
      kinds.push(kind)
    }
    if(g.index) for (const k of g.index.array) index.push(k+offset)
    else for(let i=0;i<p.count;i++) index.push(i+offset)
    g.dispose()
  }
  function box(x,y,z,w,h,d,c,yaw=0,pitch=0){
    bake(new T.BoxGeometry(w,h,d).rotateX(pitch).rotateY(yaw),x,y,z,c,.87,1)
  }
  function tube(a,b,r,c,n=8){
    const d=V(...b).sub(V(...a))
    const geom=new T.CylinderGeometry(r,r,d.length(),n)
    geom.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
    bake(geom,...V(...a).lerp(V(...b),.5).toArray(),c)
  }
  function cone(x,z,y0,y1,r0,r1,c,n=24,lo=.91,hi=1,open=false){
    bake(new T.CylinderGeometry(r1,r0,y1-y0,n,1,open),x,(y0+y1)/2,z,c,lo,hi)
  }
  function lump(x,y,z,w,h,d,c,detail=0,jag=.08){
    const geo=new T.IcosahedronGeometry(1,detail), p=geo.attributes.position
    geo.rotateY(rnd()*PI)
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),q=p.getZ(i)
      const f=1+jag*sin(7*u+5*v-8*q)
      p.setXYZ(i,u*w*f,v*h*f,q*d*f)
    }
    geo.computeVertexNormals()
    // Soften only the clumps of leaves and flowers, keeping their silhouette.
    const n=geo.attributes.normal,q=V(0,0,0)
    for(let i=0;i<p.count;i++){
      q.set(p.getX(i)/w,p.getY(i)/h,p.getZ(i)/d).normalize()
      q.set(q.x+.19*n.getX(i),q.y+.19*n.getY(i),q.z+.19*n.getZ(i)).normalize()
      n.setXYZ(i,q.x,q.y,q.z)
    }
    bake(geo,x,y,z,c,.52,1.07)
  }

  // A limestone outcrop with an uneven rim, eroded lower strata and a tidal strip.
  const outline=a=>1+.061*cos(3*a+1)+.041*sin(5*a-.36)+.032*sin(7*a-1)+.024*cos(13*a+.25)
  const flat=(pts,c,low=.82,high=1)=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
    g.computeVertexNormals()
    bake(g,0,0,0,c,low,high)
  }
  // Shared vertices carry smooth normals round the coves. Small variations in
  // the angle of each joint preserve the steeper chipped edges of the shelves.
  function bed(rings,tones,exposure) {
    const n=rings[0].length,xyz=[],indices=[]
    for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){
      xyz.push(...rings[j][i])
      if(j===0)continue
      const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
      if((i+j)%2)indices.push(a,b,b+n,a,b+n,a+n)
      else indices.push(a,b,a+n,a+n,b,b+n)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const start=colors.length
    bake(g,0,0,0,0xffffff)
    for(let j=0;j<rings.length;j++){
      const c=new T.Color(tones[Math.min(tones.length-1,j)])
      for(let i=0;i<n;i++){
        const k=start+(j*n+i)*3
        const amp=exposure[j]*(.93+.106*sin(i*5.12+j*.84))
        colors[k]=c.r*amp
        colors[k+1]=c.g*amp
        colors[k+2]=c.b*amp
      }
    }
  }
  const levels=[
    [6.83,0],[7.32,-.067],[7.77,-.27],[8.16,-.76],[8.18,-1.21],
    [8.61,-1.52],[8.78,-1.91],[8.63,-2.64],[8.97,-2.83],[9.01,-3.34],
    [8.98,-4.36],[9.41,-4.71],[9.53,-5.33],[9.43,-6.31],[9.95,-6.96],
    [10.19,-7.71],[10.55,-8.58],[10.63,-10.51]]
  const N=103
  const rings=levels.map(([radius,y],j)=>Array.from({length:N},(_,i)=>{
    const a=TAU*i/N+.009*cos(27*i)
    const f=Math.min(1,-y*.76)
    const section=sin(11*a+y*.28)*.281+cos(23*a-y*.11)*.241+.117*cos(37*a+y*.61)
    const joint=Math.max(0,sin(17*a+y*.14))**7
    const r=radius*outline(a)+f*(section-.461*joint+rand(-.124,.187))+.13*cos(29*a)
    const u=r*cos(a),v=.88*r*sin(a)
    const tilt=Math.min(1,-y*.37)*(-.094*u+.047*v-.144*sin(.83*u+.57*v))
    const height=y+tilt+f*(rand(-.139,.114)+.135*cos(8*a))
    return [u,height,v]
  }))
  bed(rings,[0x9b974b,0x9a8c52,0xebc098,0xe7c29a,0xdfbd9a,0xf0d1ad,0xddaf87,
    0xcaa485,0xf0c89e,0xe7c296,0xc39878,0xe5c4a1,0xd5ae8b,0xc29c81,0xd7b491,0xa88a6e,0x85735e,0x615e51],
    [1,.88,.98,1,.78,1.02,.97,.71,.99,.92,.71,1,.98,.76,.92,.83,.76,.61])

  // Jointed buttresses, half-submerged ledges and smaller blocks in the surf.
  function outcrop(a,r,width,depth,y,h,sea){
    const x=r*cos(a),z=.88*r*sin(a)
    const n=sea?8:10,turn=rand(-.71,.71),ca=cos(a+turn),sa=sin(a+turn)
    const rim=Array.from({length:n},(_,i)=>{
      const b=TAU*i/n+rand(-.16,.16),v=rand(.828,1.17)
      return [v*cos(b),v*sin(b)]
    })
    const ledge=.49+.158*sin(a*8.76)
    const profile=sea ? [[.0001,1],[.726,.912],[.94,.72],[1,.34],[.91,-.31]]
      : [[.0001,1],[.83,.976],[.994,.911],[.92,ledge+.18],[.867,ledge],[1.173,ledge-.046],[1.11,.14],[.87,-.46]]
    const shelves=profile.map(([s,v])=>rim.map(([u,q])=>{
      const across=u*depth*s*(1+rand(-.113,.162))+depth*(sea?.21:.635)*(.56-v)
      const along=q*width*s*rand(.91,1.08)
      const xx=x+ca*across-sa*along,zz=z+sa*across+ca*along
      return [xx,y+h*v-.107*(xx-x)+.057*(zz-z)+s*rand(-.109,.119),zz]
    }))
    const c=pick(sea?[0xa18b78,0xb79a7a,0x938976,0xbfa994]:[0xd5af87,0xd9b68f,0xeac7a6,0xc69c79,0xd1ad8c])
    bed(shelves,[c],sea?[1.02,.96,.82,.67,.43]:[1,1.02,.96,.803,.73,1,.84,.48])
  }
  for(let i=0;i<26;i++){
    const a=TAU*(i+rnd()*.77)/26
    outcrop(a,rand(8.03,9.11)*outline(a),rand(1.14,2.47),rand(.956,1.72),-7.97,rand(2.82,7.16),false)
  }
  for(let i=0;i<64;i++){
    const a=TAU*i/64
    outcrop(a,rand(9.88,11.24)*outline(a),rand(.586,1.64),rand(.71,1.68),-8.96,rand(.73,2.16),true)
  }
  for(let i=0;i<24;i++){
    const a=rand(0,TAU)
    outcrop(a,rand(11.28,12.37)*outline(a),rand(.32,.87),rand(.35,.85),-8.92,rand(.45,1.16),true)
  }
  geology=false
  for(let i=0;i<N;i++)flat([[0,0,0],rings[0][(i+1)%N],rings[0][i]],0x9ca54b,.97,.97)
  for(let i=0;i<34;i++){
    const a=rand(0,TAU),r=rand(7.07,7.76)*outline(a)
    lump(r*cos(a),rand(-.32,-.178),.88*r*sin(a),rand(.22,.81),rand(.18,.47),rand(.39,.97),
      pick([0x516927,0x687b31,0x6f873a]),0,.13)
  }
  for(let i=0;i<60;i++){
    const a=TAU*i/60,r=rand(6.18,7.35)*outline(a)
    if(sin(a)>.84 && cos(a)>-.33 && cos(a)<.35) continue
    const x=r*cos(a),z=.88*r*sin(a),h=rand(.37,.833)
    lump(x,-.11,z,rand(.52,1.01),h,rand(.66,1.02),pick([0x5d873e,0x7f953b,0x4d7736,0x909b46]))
    for(let j=0;j<2;j++){
      const b=rand(0,TAU),v=rand(.26,.49)
      lump(x+v*cos(b),h*.49-.16,z+v*sin(b),v,.47*h,v,pick([0x54752e,0x758e39,0x739442]),0,.172)
    }
  }
  for(const [x,z] of [[-4.82,2.83],[-4.26,3.97],[3.62,4.53],[4.11,4.12],[5.62,2.33]]){
    for(let i=0;i<16;i++){
      const a=TAU*i/16, r=rand(.06,.74)
      lump(x+r*cos(a),.27-.13*r,z+r*sin(a),.25,.32,.25,pick([0x37672f,0x6b8527,0x57782c]))
      lump(x+r*cos(a),.61-.13*r,z+r*sin(a),.138,.119,.143,pick([0xff3863,0xff5572,0xeb2152]))
    }
  }

  // Stone path, low wall and posts across the front of the keeper's garden.
  box(.6,.022,2.49,6.5,.06,1.55,0xe1bc83)
  box(.65,.024,4.17,1.31,.061,2.73,0xe1bc83)
  for(let k=0;k<2;k++) {
    const x=k ? 3.25:-2.37, w=4.19, yaw=k?.37:-.37
    box(x,.27,4.23,w,.69,.33,0xd69760,yaw)
    box(x,.65,4.23,w+.08,.14,.43,0xffddab,yaw)
    for(const s of [-1,0,1]){
      const xx=x+s*w*.49*cos(yaw),zz=4.23-s*w*.49*sin(yaw)
      box(xx,.46,zz,.48,.96,.47,0xf0c68f)
      box(xx,.965,zz,.58,.12,.57,ivory)
    }
  }
  for(const [x,z,h] of [[-4.35,-1.48,5.54],[-5.31,-.71,4.24],[5.89,-1.56,5.41],[5.75,-.13,4.52],
      [4.8,-3.33,6.28],[-2.84,-4.16,4.07]]) {
    cone(x,z,-.3,h*.45,.119,.09,0x6b4626,6)
    const c=pick([0x25593d,0x206341,0x296342,0x315b2a])
    lump(x,h*.53,z,h*.108,h*.437,h*.106,c,1)
    lump(x+.05,h*.77,z,h*.072,h*.25,h*.073,c,1)
    for(let i=0;i<6;i++) lump(x+.25*sin(i),rand(.27,.67)*h,z+.225*cos(i),.31,h*.17,.3,c)
  }

  // Keeper's cottage. Roof rolls and the two gables are real geometry.
  const cottage=3.13
  box(cottage,.23,-.57,4.97,.58,3.93,0xb78a62)
  box(cottage,1.56,-.57,4.84,2.58,3.8,0xffdba0)
  box(cottage,2.69,-.57,4.89,.21,3.94,0xbf8759)
  box(cottage,2.84,-.57,5.08,.15,4.15,ivory)
  const roofAngle=Math.atan2(1.17,2.22)
  for(const s of [-1,1]){
    const x=cottage+2.418*s
    const gable=[[x,2.85,1.33],[x,2.85,-2.47],[x,4.02,-.57]]
    flat(s===1 ? gable : gable.reverse(),0xffdba0)
    box(cottage,3.372,-.57+1.11*s,5.47,.17,2.53,0xb13b22,0,roofAngle*s)
    for(let i=0;i<27;i++){
      const xx=cottage-2.63+i*.202
      tube([xx,4.066,-.57],[xx,2.9,-.57+2.235*s],.102,
        pick([0xcb4f27,0xe4612e,0xde5628,0xf07635]),7)
    }
    for(let j=0;j<5;j++){
      const u=(j+1)/5
      tube([cottage-2.71,4.12-1.17*u,-.57+2.22*u*s],[cottage+2.71,4.12-1.17*u,-.57+2.22*u*s],.031,0xd64c24,6)
    }
    const wx=cottage+s*1.58
    box(wx,1.54,1.347,.95,1.27,.111,ivory)
    box(wx,1.54,1.432,.71,1.07,.083,blue)
    box(wx,1.54,1.483,.045,1.08,.032,ivory)
    box(wx,1.53,1.483,.72,.05,.032,ivory)
    for(const q of [-1,1]){
      box(wx+.621*q,1.54,1.387,.342,1.167,.13,seaGreen)
      for(let i=0;i<8;i++)box(wx+.621*q,1.065+.135*i,1.452,.291,.044,.046,0x124f45,0,.45)
    }
    box(wx,.919,1.442,1.06,.115,.24,ivory)
    box(wx,.779,1.49,.91,.21,.23,0xc85031)
    for(let i=0;i<8;i++) lump(wx+rand(-.43,.43),rand(.81,.97),1.62,.104,.093,.106,
      pick([0xff2e4a,0xf25246,0xf23148,0x667737]),0)
  }
  tube([.35,4.12,-.57],[5.91,4.12,-.57],.145,0xe05b29)
  box(cottage+1.66,3.99,-1.13,.575,1.61,.54,ivory)
  box(cottage+1.66,4.74,-1.13,.756,.22,.72,0xc44b2d)
  box(cottage,1.13,1.34,1.22,2.32,.22,ivory)
  box(cottage,1.04,1.49,.94,2.08,.13,seaGreen)
  box(cottage,1.656,1.561,.674,.486,.07,blue)
  box(cottage,.096,1.755,1.41,.215,.64,limestone)
  box(cottage,2.35,1.58,1.524,.105,.69,0xb44427,0,.24)
  tube([.43,2.821,1.637],[5.83,2.821,1.637],.056,0x785742)
  tube([5.422,2.796,1.625],[5.422,2.569,1.431],.057,0x614637)
  tube([5.422,2.57,1.431],[5.422,.27,1.431],.057,0x785742)
  for(const h of [.47,1.31,2.31])box(5.422,h,1.428,.174,.045,.139,iron)
  box(cottage,1.178,1.561,.52,.073,.04,0x13534a)
  box(cottage,.618,1.561,.52,.073,.04,0x13534a)
  bake(new T.SphereGeometry(.055,8,5),cottage+.315,1.054,1.582,brass)
  for(const s of [-1,1]){
    box(cottage-2.461*s,1.495,-.67,.12,1.32,1.22,ivory)
    box(cottage-2.538*s,1.495,-.67,.067,1.127,1.015,blue)
  }

  const tx=-1.79,tz=-.27
  const tower=(y0,y1,r0,r1,c,n=44,lo=.93,hi=1,open=false)=>cone(tx,tz,y0,y1,r0,r1,c,n,lo,hi,open)
  tower(-.31,.45,2.41,2.38,limestone)
  tower(.45,.69,2.45,2.22,ivory)
  tower(.37,.449,2.433,2.434,0x957d68)
  const radius=y=>2.228-y*.078
  const sections=[.66,2.77,4.97,7.21,9.39,10.79]
  for(let i=0;i<sections.length-1;i++) {
    const a=sections[i],b=sections[i+1]
    tower(a,b,radius(a),radius(b),i%2 ? red:ivory,48,i===0?.81:.98,i===4?.64:1,true)
  }
  for(const a of [0,1.57,-1.57,PI]){
    for(const y of [3.85,6.09,8.27]){
      const r=radius(y)
      function detail(d,dy,w,h,depth,c){
        box(tx+sin(a)*(r+d),y+dy,tz+cos(a)*(r+d),w,h,depth,c,a,-.078)
      }
      detail(.018,0,.62,1.014,.159,y===6.09 ? limestone:ivory)
      detail(.107,0,.42,.812,.072,towerPane)
      detail(.148,0,.45,.065,.07,ivory)
      detail(.145,.39,.49,.05,.055,0x433b32)
      detail(.125,.515,.698,.083,.209,ivory)
      detail(.159,-.512,.731,.114,.33,ivory)
      detail(.107,-.59,.644,.05,.121,0x956b52)
    }
  }
  box(tx,1.411,tz+2.11,1.236,2.17,.285,limestone)
  box(tx,1.371,tz+2.273,.935,1.998,.14,seaGreen)
  box(tx,1.927,tz+2.372,.566,.467,.08,blue)
  box(tx,1.927,tz+2.414,.043,.472,.021,ivory)
  box(tx,1.261,tz+2.342,.673,.055,.036,0x15594e)
  bake(new T.SphereGeometry(.061,8,5),tx+.314,1.451,tz+2.356,brass)
  box(tx,2.539,tz+2.146,1.496,.165,.546,ivory)
  for(let i=0;i<3;i++) box(tx,.445-i*.174,tz+2.426+.24*i,1.45,.184,.345,ivory)

  // Contact shade for the terrace beyond the moving camera's shadow frustum.
  const shadows=[],shadeColor=[],shadeIndex=[]
  for(const [x,z,w,d,alpha] of [[tx,tz+.41,3.27,3.18,.61],[tx,2.46,2.226,2.86,.3],
    [cottage,-.14,3.45,3.26,.53],[-4.69,-.21,1.58,2.27,.53],[5.13,-1.46,1.72,2.35,.5],
    [-5.04,1.54,.87,.87,.46]]) {
    const offset=shadows.length/3
    for(const [radius,opacity] of [[0,alpha],[.67,alpha*.77],[1,0]]) {
      for(let i=0;i<24;i++){
        const a=i*TAU/24
        shadows.push(x+radius*w*cos(a),.067,z+radius*d*sin(a))
        shadeColor.push(.046,.042,.061,opacity)
        const q=shadows.length/3-1, next= q + (i===23 ? -23:1)
        if(q>=offset+24) shadeIndex.push(q-24,next,q,next-24,next,q-24)
      }
    }
  }
  const shadeGeo=new T.BufferGeometry()
  shadeGeo.setAttribute('position',new T.Float32BufferAttribute(shadows,3))
  shadeGeo.setAttribute('color',new T.Float32BufferAttribute(shadeColor,4))
  shadeGeo.setIndex(shadeIndex)
  island.add(new T.Mesh(shadeGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})))
  tower(10.74,10.865,1.477,1.482,limestone)
  tower(10.855,11.315,1.394,2.037,ivory)
  tower(11.31,11.509,2.08,2.08,red)
  tower(11.505,11.632,2.135,2.135,ivory)
  tower(11.63,12.233,1.272,1.226,iron)
  tower(11.695,11.748,1.32,1.32,brass)
  tower(12.22,12.336,1.345,1.345,brass)
  tower(13.779,13.984,1.345,1.465,iron)
  for(let i=0;i<20;i++){
    const a=i*TAU/20
    const at=(r,y)=>[tx+r*sin(a),y,tz+r*cos(a)]
    tube(at(2.02,11.623),at(2.02,12.586),.037,iron,7)
    if(i%2===0){
      tube(at(1.275,10.455),at(1.89,11.339),.085,limestone,7)
      tube(at(1.215,12.27),at(1.215,13.856),.056,iron,8)
    }
  }
  for(const y of [11.846,12.186,12.574])
    bake(new T.TorusGeometry(2.02,y>12.5?.05:.031,6,40).rotateX(PI/2),tx,y,tz,iron)
  tower(13.96,14.115,1.63,1.63,carmine)
  tower(14.11,14.644,1.635,1.04,red,44,.93,1,true)
  tower(14.638,15.022,1.046,.216,red,44,.93,1,true)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    const rib=(r,h)=>[tx+sin(a)*r,h,tz+cos(a)*r]
    tube(rib(1.629,14.124),rib(1.046,14.652),.021,carmine,5)
    tube(rib(1.046,14.652),rib(.217,15.03),.019,carmine,5)
  }
  tower(15.015,15.262,.244,.122,iron)
  tower(15.21,16.15,.059,.033,iron,10)
  bake(new T.SphereGeometry(.142,12,8),tx,15.425,tz,brass)
  bake(new T.SphereGeometry(.087,10,6),tx,16.17,tz,brass)

  // Fresnel glass and the rotating bronze sector behind it.
  const lampY=13.05
  const optic=new T.Mesh(new T.LatheGeometry(
    [[.29,-.73],[.463,-.614],[.532,-.545],[.497,-.481],[.617,-.36],[.568,-.316],
      [.694,-.225],[.627,-.183],[.713,-.086],[.723,0],[.713,.086],[.627,.183],[.694,.225],
      [.568,.316],[.617,.36],[.497,.481],[.532,.545],[.463,.614],[.29,.73]].map(
        ([r,y])=>new T.Vector2(r,y)),28),
    new T.MeshStandardMaterial({color:0xffdf7a,emissive:0xffb235,emissiveIntensity:3.1,roughness:.13}))
  optic.position.set(tx,lampY,tz)
  island.add(optic)
  const shade=new T.Mesh(new T.CylinderGeometry(.899,.899,1.432,24,1,true,PI*.61,PI*.78),
    new T.MeshStandardMaterial({color:brass,metalness:.63,roughness:.23,side:T.DoubleSide}))
  shade.position.copy(optic.position)
  island.add(shade)
  const glass=new T.Mesh(new T.CylinderGeometry(1.217,1.217,1.48,30,1,true),
    new T.MeshStandardMaterial({color:0x9fefff,metalness:.35,roughness:.09,transparent:true,opacity:.186,depthWrite:false}))
  glass.position.copy(optic.position)
  island.add(glass)

  const size=128, rgba=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const u=(x+.5)*2/size-1,v=(y+.5)*2/size-1,d=u*u+v*v
    const value=(.85*Math.exp(-7*d)+.56*Math.exp(-48*d)+.27*Math.exp(-3*u*u-900*v*v))*(1-Math.min(1,d))
    rgba.set([255,255,255,Math.round(255*Math.min(1,value))],4*(x+y*size))
  }
  const glowMap=new T.DataTexture(rgba,size,size,T.RGBAFormat)
  glowMap.magFilter=T.LinearFilter
  glowMap.needsUpdate=true
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffb952,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false}))
  glow.position.copy(optic.position)
  glow.scale.set(9,6.4,1)
  glow.renderOrder=4
  optic.onBeforeRender=(_renderer,_scene,camera)=>{
    const eye=camera.matrixWorld.elements,center=optic.matrixWorld.elements
    const dx=eye[12]-center[12],dz=eye[14]-center[14]
    const a=shade.rotation.y+island.rotation.y
    const facing=(dx*sin(a)+dz*cos(a))/Math.max(.01,Math.hypot(dx,dz))
    const pulse=Math.max(0,facing)**14
    const radius=Math.hypot(dx,eye[13]-center[13],dz)
    const falloff=Math.exp(-(((scene.fog?.density||0)*radius)**2))
    glow.material.opacity=(.099+.766*pulse+.226*fields.lamps.value)*falloff
    optic.material.emissiveIntensity=2.55+3.6*pulse+1.87*fields.lamps.value
  }
  glow.onBeforeRender=(_renderer,_scene,camera)=>{
    const eye=camera.matrixWorld.elements, center=optic.matrixWorld.elements
    const dx=eye[12]-center[12],dy=eye[13]-center[13],dz=eye[14]-center[14]
    const dist=Math.max(.01,Math.hypot(dx,dy,dz))
    // Place the halo just in front of the glass so nearer objects still mask it.
    for(let i=12;i<=14;i++)glow.matrixWorld.elements[i]=center[i]+1.36*(eye[i]-center[i])/dist
  }
  island.add(glow)

  // Approximate the optical depth through the rotating cone by the chord
  // of its cross-section at each view ray. No beam is drawn through terrain.
  const power={value:0},mist={value:0}
  const shaft=new T.CylinderGeometry(7.64,.63,102,48,1,true)
  shaft.translate(0,52.15,0)
  shaft.rotateX(PI/2)
  const light=new T.Mesh(shaft,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power,mist},
    vertexShader:`
      varying vec3 point,eye;
      void main(){
        point=position;
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point,eye;
      uniform float power,mist;
      void main(){
        vec3 path=point-eye;
        float depth=length(path);
        vec3 d=path/max(.01,depth);
        float transverse=max(.05,length(d.xy));
        float radius=.545+.069*point.z;
        float offset=abs(dot(point.xy,vec2(-d.y,d.x)))/(transverse*radius);
        float closest=point.z-dot(point.xy,d.xy)*d.z/(transverse*transverse);
        float chord=pow(max(0.,1.-offset*offset),1.22)*(1.+.9*exp(-offset*offset*21.));
        float x=max(.1,mix(point.z,closest,smoothstep(.18,.61,transverse)));
        float scale=chord*(1.-smoothstep(56.,101.,x))/(1.+.074*x);
        float phase=.71+1.23*pow(max(0.,-d.z),6.);
        float air=exp(-.59*pow(mist*depth,2.));
        gl_FragColor=vec4(vec3(1.,.693,.317)*power,air*scale*phase);
      }`
  }))
  light.position.copy(optic.position)
  light.renderOrder=3
  island.add(light)
  // A swallowtail pennant with its luff pinned to the mast.
  const px=-5.04,pz=1.54
  cone(px,pz,-.12,.47,.37,.32,limestone,12)
  cone(px,pz,.47,7.37,.088,.05,ivory,10)
  bake(new T.SphereGeometry(.128,10,6),px,7.412,pz,brass)
  const flag=new T.PlaneGeometry(3.14,1.24,22,8)
  const fpos=flag.attributes.position, fuv=flag.attributes.uv, fcol=[]
  for(let i=0;i<fpos.count;i++){
    const u=fuv.getX(i),v=fuv.getY(i)
    const c=new T.Color(u<.05 ? brass : Math.abs(v-.5)<.084 ? ivory:red)
    fcol.push(c.r,c.g,c.b)
  }
  flag.setAttribute('color',new T.Float32BufferAttribute(fcol,3))
  const pennant=new T.Mesh(flag,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.83}))
  pennant.position.set(px,6.519,pz)
  pennant.frustumCulled=false
  island.add(pennant)

  // The surveyed rock silhouette drives the ocean shader's breaking surf.
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.setAttribute('surfaceId',new T.Uint8BufferAttribute(kinds,1))
  const fixed=new T.Mesh(g,stationMaterial(scene))
  fixed.name='Islet and light station'
  island.add(fixed)
  const fields=fixed.material.userData.fields
  function update(t,weather={}) {
    const {night=0,dusk=0,storm=0,rain=0,wet=0,fog=0,wind=.22}=weather
    fields.lamps.value=Math.max(night,.009,.96*dusk,.59*storm,.347*rain,.347*fog)
    fields.damp.value=wet
    const scan=scene.userData.limestone
    fields.hasScan.value=scan?.image?.width>0 ? 1:0
    fields.stoneScan.value=fields.hasScan.value?scan:null
    shade.rotation.y=.965*t-.23
    light.rotation.set(.041,shade.rotation.y,0,'YXZ')
    power.value=.37*night+.12*dusk+.29*fog+.156*storm+.084*rain
    mist.value=scene.fog?.density||.007
    light.visible=power.value>.002
    fields.beamDir.value.set(sin(shade.rotation.y),cos(shade.rotation.y))
    for(let i=0;i<fpos.count;i++){
      const u=fuv.getX(i),v=fuv.getY(i)-.5
      const h=1-Math.abs(v*2), f=sin(8*u-6*t+v*.8)
      fpos.setXYZ(i,-u*(3.18-.894*h*u*u),v*1.347+u*(.133*f+.11*sin(3*t+u)-.161),
        u*(.45+(.25+.146*wind)*f+.132*sin(u*14-8.5*t+v)))
    }
    fpos.needsUpdate=true
    flag.computeVertexNormals()
  }
  update(0)
  return update
}
