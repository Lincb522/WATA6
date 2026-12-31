import * as T from 'three'

// Four seed-grown leaf sprays. RG contain light on each side of the veins
// and twigs, A is coverage. The geometry sits on the branches in world space.
const {PI,sin,cos,sqrt,abs,min,max,floor}=Math
const TAU=2*PI
function randomStream(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
let leafAtlas
function leafTexture(){
  if(leafAtlas)return leafAtlas
  const size=512,pixels=new Uint8Array(size*size*4),r=randomStream(52711)
  for(let tile=0;tile<4;tile++){
    const ox=(tile&1)*256,oy=(tile>>1)*256
    function oval(x,y,a,l,w,light,wood=false){
      const u=cos(a),v=sin(a),extX=abs(u)*l+abs(v)*w,extY=abs(v)*l+abs(u)*w
      for(let j=max(5,floor(y-extY));j<min(251,y+extY);j++)for(let i=max(5,floor(x-extX));i<min(251,x+extX);i++){
        const dx=i-x,dy=j-y,p=(dx*u+dy*v)/l,q=(dy*u-dx*v)/w
        if(p*p+q*q+.26*abs(p*q)>1)continue
        const k=((j+oy)*size+i+ox)*4
        const value=min(255,max(13,light*(1.+.19*q+.15*p+(abs(q)<.14?.21:0))))
        pixels[k]=min(255,value*(wood?1.19:1.02))
        pixels[k+1]=value
        pixels[k+2]=value*(wood?.7:.84)
        pixels[k+3]=255
      }
    }
    // A dense heart with a broken, backlit outer fringe. No cutout touches
    // the atlas seam, so mipmaps progressively merge isolated leaflets.
    const thin=tile===2,pine=tile===1
    for(let j=0;j<24;j++){
      const side=j%2===0?-1:1
      const level=.17+.785*r()
      const x=128+side*(.38+.61*r())*(thin?68:106)*sqrt(1-level*level)
      const y=22+level*205
      const dx=x-128,dy=y-14,a=Math.atan2(dy,dx)
      oval(128+dx*.5,14+dy*.5,a,Math.hypot(dx,dy)*.504,1.67,72,true)
      for(let b=0;b<7;b++) {
        const f=.33+.68*r(),dir=a+(b%2===0?1:-1)*(.6+.86*r())
        const u=128+dx*f,v=14+dy*f
        const span=7+14*r()
        oval(u+cos(dir)*span*.5,v+sin(dir)*span*.5,dir,span*.58,1.41,86,true)
        const shine=61+88*r()+54*v/255
        for(let k=0;k<9;k++){
          const side=dir+r()*3-1.5,t=span*(.3+.74*r())
          oval(u+t*cos(dir)+6*cos(side),v+t*sin(dir)+6*sin(side),
            side,4+r()*(pine?12:8),pine?1.2+r()*1.6:2.1+r()*(thin?1.9:3.8),shine*(.78+.42*r()))
        }
      }
    }
  }
  const tex=new T.DataTexture(pixels,size,size)
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return leafAtlas=tex
}

export function createCanopies(root,mainland,weather,haze) {
  const r=randomStream(mainland?518493:332611)
  const batches=new Map()
  const material=new T.MeshLambertMaterial({
    vertexColors:true,map:leafTexture(),alphaTest:.395,side:T.DoubleSide
  })
  material.userData.terrainCanopy=mainland?'village':'islands'
  material.customProgramCacheKey=()=>mainland?'coastal foliage':'island foliage'
  material.onBeforeCompile=shader=>{
    shader.uniforms.terrainWeather=weather
    shader.vertexShader='varying vec3 vSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSite=position;')
    shader.fragmentShader='varying vec3 vSite;uniform vec4 terrainWeather;\n'+shader.fragmentShader
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal*=faceDirection;
        float variation=.0;
      `).replace('#include <opaque_fragment>',`
        // A fraction of light through the underside of each spray.
        outgoingLight+=diffuseColor.rgb*irradiance*vec3(.029,.037,.019);
        float grove=smoothstep(44.,147.,length(cameraPosition-vSite));
        float rim=smoothstep(.38,.96,fract(vMapUv.y*2.));
        outgoingLight+=irradiance*diffuseColor.rgb*(.24*grove+.095*rim);
        #include <opaque_fragment>
      `)
    haze(shader,mainland)
  }
  const leaves=[0x466333,0x47673a,0x395c37,0x465f2e,0x4f6632,0x586832,0x324c30].map(x=>new T.Color(x).toArray())
  function spray(x,y,z,a,w,h,lean,col,gain,tile,tilt) {
    const key=mainland?floor(x/112):floor(x/146)
    if(!batches.has(key))batches.set(key,{p:[],uv:[],n:[],c:[],index:[]})
    const {p,uv,n,c,index}=batches.get(key)
    const i=p.length/3,m=cos(a),s=sin(a)
    const tx=tile&1,ty=tile>>1
    for(let j=0;j<4;j++){
      const t=j>>1,q=(j&1)*2-1
      const lateral=q*w*(.78+.22*t)
      p.push(x+lean*m*t-lateral*s,y+t*h+q*tilt,z+lean*s*t+lateral*m)
      const light=gain*(.658+.57*t+.13*q)
      c.push(min(255,col[0]*light*255),min(255,col[1]*light*255),min(255,col[2]*light*255))
      n.push((m-q*.26*s)*28672,(.06+t*.92)*30512,(s+q*.26*m)*28672)
      uv.push((tx+(q>0?.997:.003))*32767,(ty+(t?.997:.003))*32767)
    }
    index.push(i,i+2,i+1,i+1,i+2,i+3)
  }
  function crown(x,y,z,w,h,d,color,close=false,spear=false){
    if(x< -165||x>418||z< -135)return
    const col=color||leaves[floor(r()*leaves.length)],a0=r()*TAU
    const n=spear?(close?41:9):close?(w>.92?38:17):w>1.9?10:5
    for(let j=0;j<n;j++){
      const f=(j+.5)/n,az=a0+j*2.39996
      const level=spear?f*1.65-.82:f*1.27-.57
      const radius=spear?1.02-.64*f*f:sqrt(1-level*level)
      const xx=x+w*(radius*.673*cos(az)+level*.132)
      const zz=z+d*radius*.673*sin(az)
      const size=(.664+r()*.58)*(close?.61:.835)
      const height=spear?h*size*.45:h*size
      const width=spear?w*radius*size:w*size*.843
      const lean=radius*w*(.234+.331*r())*(spear?.51:1)
      const illumination=(.85+.47*r())*(1.08+.412*level)
      spray(xx,y+level*h,zz,az,width,height,lean,col,illumination,spear?2:floor(r()*4),width*(r()-.47)*.465)
    }
  }
  function thicket(x,y,z,radius){
    const col=leaves[floor(r()*leaves.length)],a=r()*TAU
    for(let j=0;j<2;j++) {
      const scale=radius*(.903+r()*.461)
      spray(x,y-.42*scale,z,a+j*1.58,scale,scale*1.32,scale*.271,col,1.19+.31*r(),j?3:1,.17*scale)
    }
  }
  function finish(){
    for(const [id,{p,uv,n,c,index}] of batches){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setAttribute('normal',new T.Int16BufferAttribute(n,3,true))
      g.setAttribute('uv',new T.Uint16BufferAttribute(uv,2,true))
      g.setAttribute('color',new T.Uint8BufferAttribute(c,3,true))
      g.setIndex(index)
      g.computeBoundingSphere()
      const tree=new T.Mesh(g,material)
      tree.name='Evergreen branches '+id
      tree.receiveShadow=mainland
      root.add(tree)
    }
    batches.clear()
  }
  return {crown,thicket,finish}
}
