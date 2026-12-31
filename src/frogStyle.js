import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {smoothRings} from './frogSurface.js'
import {modelCache} from './fleetCache.js'
import {group,mat,mesh,sin,cos,PI,tau} from './model.js'
import {defaults,pieces,materialCut,surfacePrint,makeAccessories} from './frogCloset.js'

// Small rigid details with the same finish share a drawable.
export function combine(group){
 const batches=new Map()
 for(const o of [...group.children]){
   if(!o.isMesh)continue
   if(!batches.has(o.material))batches.set(o.material,[])
   o.updateMatrix()
   const g=o.geometry.clone().applyMatrix4(o.matrix)
   g.clearGroups()
   batches.get(o.material).push(g)
   group.remove(o)
 }
 for(const [m,gs] of batches)mesh(group,mergeGeometries(gs),m)
}
function makeGeometry(points,idx,colors){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
// A screen-printed sunset, split sea reflections and a leaning palm.
// The high-frequency ink lives in the garment UVs, never the silhouette.
const prints=new Map()
function screenPrint(style,female,base,trim,light){
 const key=(female?':':'')+style
 if(prints.has(key))return prints.get(key)
 const n=512,m=144,pixels=new Uint8Array(n*m*4)
 const dye=base.getHex(),edge=trim.getHex(),thread=light.getHex()
 const sky=new T.Color(0xff3386),sun=new T.Color(0xffc963)
 const glow=new T.Color(0x9a50dd),ocean=new T.Color(0x48e8ee)
 const work=new T.Color(),ink=0x1b1530
 for(let j=0;j<m;j++){
   const v=j/m,y=v-.501
   const sunset=work.copy(sky).lerp(sun,Math.min(1,Math.max(0,y*2.81))).getHex()
   const sea=work.copy(glow).lerp(ocean,Math.min(1,Math.max(0,1+y*2.9))).getHex()
   for(let i=0;i<n;i++){
     const u=i/n,x=(u-.5)*3.16,f=Math.abs(x),hem=Math.min(v,1-v),e=Math.min(u,1-u)
     let color=dye
     if(style!=='classic')color=surfacePrint(style,female,x,y,u,v,dye,edge,thread)
     else{
     if(e<.018||hem<.034)color=female?thread:edge
     if(e<.008)color=j%4<2?0xe5c9ad:ink
     if(e>.022&&e<.027||hem>.047&&hem<.057)color=female?edge:thread
     if(hem<.022&&i%4===0)color=ink
     if(f<.71&&f>.371){
       const h=y-.47*(f-.39)+.043
       if(Math.abs(h)<.018||Math.abs(h+.059)<.009)color=edge
       if(f<.586&&Math.abs(h+.11)<.007)color=thread
     }
     if(f<.393&&Math.abs(y)<.39){
       const r=Math.hypot(x,y)
       if(r<.337){
         if(y>.012)color=sunset
         else if((j%6)>1)color=sea
       }
       if(r>.356&&r<.366&&Math.abs(y)>.048)color=edge
       const trunkX=.041-.215*y+.185*y*y
       if(Math.abs(x-trunkX)<(.014-.023*y)&&y<.12&&y>-.24)color=ink
       const dx=x-.017,dy=y-.116
       if(Math.abs(dx)<.225&&Math.abs(dy)<.179){
         const u=Math.abs(dx)
         for(const side of [1,-1]){
           if(dx*side<0)continue
           for(let k=0;k<4;k++){
             const span=[.103,.194,.212,.151][k]*(side===1?.96:1)
             const d=u/span
             if(d>1)continue
             const arch=[.143,.079,.011,-.088][k]+.014*side
             const h=arch*d+.058*sin(PI*d)-.052*d*d
             const thickness=(.011+.023*sin(d*PI))*(1-.81*d)
             if(Math.abs(h-dy)<thickness)color=ink
           }
         }
       }
       if(f>.156&&f<.232&&Math.abs(y-.191+.018*sin((f-.157)*84)**2)<.006)color=0xfff2cf
     }
     }
     const p=(j*n+i)*4
     pixels[p]=color>>16;pixels[p+1]=color>>8;pixels[p+2]=color;pixels[p+3]=255
   }
 }
 const tex=new T.DataTexture(pixels,n,m)
 tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true
 prints.set(key,tex)
 return tex
}
function jacket(key,sample,palette,bind){
 const [role,style,bottom,neck]=key.split('/')
 const female=role==='rose',fit={top:style,bottom}
 const kit=group(),points=[],idx=[],colors=[],uv=[]
 const [base,trim,light]=materialCut(fit,female).map(h=>new T.Color(h))
 const classic=style==='classic',shirt=style==='palm'
 const closed=!classic&&!shirt
 if(style!=='bare'){
 const n=98,m=44
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const t=i/n,u=t*t*(3-2*t)*.47+.53*t,v=j/m
   const gap=closed?0:shirt?(female?.218+.43*v:.077+.387*v*v):
     female?.647+.136*(1-v)-.091*Math.sin(v*PI):.512+.26*(1-v)+.095*Math.sin(v*PI)
   const a=gap+(tau-gap*2)*u+(female&&style==='zip'?.42*(1-v):0)
   const low=classic?(female?4.53:4.12):shirt?(female?4.56:3.21):female?4.29:2.68
   const drop=style==='court'?.92:style==='stripe'?.43:0
   const high=(style==='hood'?8.97:style==='zip'?8.83:8.48)-drop*Math.max(0,cos(a))**3
   const row=low+(high-low)*v+(closed?.074:.29)*cos(a)+.067*sin(a*2)
   const underarm=Math.sin(a)**6
   const fold=.0035*cos(a*12+v)+(.0019+.004*underarm)*sin(26*v+sin(7*a))+.006*Math.exp(-((v-.94)**2)*440)
     +.008*Math.exp(-(((v-.03)/.032)**2))
   const depth=style==='hood'?.061+.012*cos(5*v):female?.034:closed?.039:.026
   const p=sample(row,a,depth+fold,female)
   points.push(...p)
   uv.push(u,v)
   const ao=female?Math.exp(-((Math.atan2(sin(a),cos(a))/.179)**2)-(((row-5.88)/.89)**2)):0
   const f=(.956+.034*cos(103*a)+.032*sin(52*v))*(1-.25*ao)
   colors.push(f,f,f)
   if(i&&j){
     const d=j*(n+1)+i
     idx.push(d-n-2,d-1,d,d-n-2,d,d-n-1)
   }
 }
 // A rolled hem folds back toward the body. The inner return shares
 // weights with the shell, so it remains closed through crouches and turns.
 const rim=(start,step,count,flip)=>{
   const base=points.length/3
   for(let j=0;j<=count;j++){
     const i=start+j*step
     const [x,y,z]=points.slice(i*3,i*3+3)
     points.push(x*.966-.002,y+(start===0?.001:-.001),z*.966)
     colors.push(.55,.55,.55);uv.push(uv[2*i],uv[2*i+1])
     if(!j)continue
     const a=base+j
     if(flip)idx.push(i,i-step,a,a,i-step,a-1)
     else idx.push(i-step,i,a,a-1,i-step,a)
   }
 }
 rim(0,1,n,true);rim(m*(n+1),1,n,false)
 if(!closed){rim(0,n+1,m,false);rim(n,n+1,m,true)}
 const g=makeGeometry(points,idx,colors)
 if(closed)smoothRings(g,n,m)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const cloth=mat(0xffffff,classic&&!female?.439:.609,.055,{
   map:screenPrint(style,female,base,trim,light),vertexColors:true,side:T.DoubleSide})
 bind(kit,g,cloth,palette)
 if(female&&(classic||shirt)){
   const p=[],ix=[],col=[],n=52,m=34
   const cotton=new T.Color(0xffebcd),seam=new T.Color(0xffb4bf),band=new T.Color(0xe76188)
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const a=(i/n-.5)*1.94,v=j/m
     const row=4.36+(3.066+.477*Math.abs(a)**1.7)*v
     p.push(...sample(row,a,.015,true))
     const c=j===3||j===4||j===m?band:j===0||j===5||j>=m-2?seam:cotton
     // The ribbed knit falls into shadow where the two curved fronts meet.
     const middle=Math.exp(-((a/.142)**2)-(((v-.592)/.244)**2))
     const hem=Math.exp(-(((v-.298-.058*cos(a*7))/.091)**2))
     const sides=.175*Math.exp(-(((Math.abs(a)-.626)/.132)**2))
     const f=(.97+.059*cos(i*PI))*(1-.335*middle-.23*hem-sides+.064*cos((Math.abs(a)-.358)*7))
     col.push(c.r*f,c.g*f,c.b*f)
     if(i&&j){
       const q=j*(n+1)+i
       ix.push(q-n-2,q-1,q,q-n-2,q,q-n-1)
     }
   }
   bind(kit,makeGeometry(p,ix,col),mat(0xffffff,.81,0,{vertexColors:true,side:T.DoubleSide}),palette)
 }
 if(style==='hood'){
   const collar=new T.TorusGeometry(.294,.078,10,28)
   collar.rotateX(PI/2).scale(1,.927,1.208).translate(-.108,1.928,0)
   const cc=new Float32Array(collar.attributes.position.count*3)
   for(let i=0;i<cc.length;i+=3)light.toArray(cc,i)
   collar.setAttribute('color',new T.BufferAttribute(cc,3))
   bind(kit,collar,mat(0xffffff,.76,0,{vertexColors:true}),palette)
   const cords=[]
   for(const side of [-1,1]){
     const points=[]
     for(let i=0;i<12;i++){
       const a=(.272-.096*i/11+.016*sin(i*.7))*side
       points.push(new T.Vector3(...sample(7.74-i*(side===1?.146:.177),a,.105,female)))
     }
     cords.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.008,6,false))
     const tip=points.at(-1)
     cords.push(new T.SphereGeometry(.016,8,5).translate(tip.x,tip.y,tip.z))
   }
   const strings=mergeGeometries(cords)
   strings.setAttribute('color',new T.BufferAttribute(new Float32Array(strings.attributes.position.count*3).fill(1),3))
   bind(kit,strings,mat(trim,.59),palette)
 }
 }
 if(neck==='chain'){
   // Interlocking chain links follow the curve over the clavicles.
   const links=[],path=a=>new T.Vector3(...sample(6.47+.69*a*a,a,style==='hood'?.124:.047,female))
   const up=new T.Vector3(0,1,0)
   for(let i=0;i<=24;i++){
     const a=(i-12)*.074,p=path(a),x=path(a+.02).sub(path(a-.02)).normalize()
     const z=new T.Vector3().crossVectors(x,up).normalize()
     const y=new T.Vector3().crossVectors(z,x)
     const m=new T.Matrix4().makeBasis(x,y,z).setPosition(p)
     const link=new T.TorusGeometry(.0175,.0053,5,10)
     link.scale(1.26,.85,1);link.rotateX(i%2?.87:-.39);link.applyMatrix4(m)
     links.push(link)
   }
   const chain=mergeGeometries(links)
   const count=chain.attributes.position.count
   chain.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3).fill(1),3))
   bind(kit,chain,mat(0xffdeb1,.237,.737,{emissive:0x62300a,emissiveIntensity:.19}),palette)
 }else if(neck==='neck'){
   const p=[],ix=[],rgb=[]
   const c=new T.Color(female?0xf9486b:0x683c95),decor=new T.Color(0xffdda9)
   for(let j=0;j<=16;j++)for(let i=0;i<=64;i++){
     const u=i/64,v=j/16,a=(u-.5)*tau
     const row=8.68-(1-v)*(1.061+1.18*Math.max(0,1-Math.abs(a)))
     p.push(...sample(row,a,.059+.012*sin(v*PI),female))
     const color=j===1||j===13||(j%4===0&&i%3===0)?decor:c
     rgb.push(color.r,color.g,color.b)
     if(i&&j){const d=j*65+i;ix.push(d-66,d-1,d,d-66,d,d-65)}
   }
   bind(kit,makeGeometry(p,ix,rgb),mat(0xffffff,.71,0,{vertexColors:true,side:T.DoubleSide}),palette)
 }
 if(bottom!=='bare'){
   // Indigo shorts, pale topstitching, belt loops and rolled cuffs.
   const shorts=[],ind=[],dye=[]
   const [denim,edge,gold]=materialCut(fit,female,true).map(h=>new T.Color(h))
   for(let j=0;j<=18;j++)for(let i=0;i<=72;i++){
     const a=(i/72-.5)*tau
     const row=((female?3.67:2.91)+(bottom==='cargo'?.28:0)+.21*Math.sin(a)**2)*(j/18)
     shorts.push(...sample(row,a,.017+.003*sin(11*a),female))
     let c=j===18||j===15?edge:j===17&&i===36?gold:j>=15&&(i%10===2||i%10===3)?edge:denim
     if(bottom==='beach'&&j<15&&sin(a*17+j*.76)*cos(4*a-j)>.43)c=(i%3)?edge:gold
     if(bottom==='sport'&&j<15&&Math.abs(Math.cos(a))<.104)c=edge
     if(bottom==='cargo'&&Math.abs(sin(a))>.91&&j>3&&j<12)c=j===10?gold:edge
     const f=.927+.047*cos(29*a)+.04*sin(12*a+j*2)
     dye.push(c.r*f,c.g*f,c.b*f)
     if(i&&j){
       const q=j*73+i
       ind.push(q-74,q-1,q,q-74,q,q-73)
     }
   }
   const lower=makeGeometry(shorts,ind,dye)
   smoothRings(lower,72,18)
   bind(kit,lower,mat(0xffffff,.82,0,{vertexColors:true,side:T.DoubleSide}),palette)
 }
 return {group:kit}
}
function accessories(key){
 const [role,hat,item]=key.split('/')
 const kit=group()
 makeAccessories(kit,hat,item,role==='rose')
 combine(kit)
 for(const o of kit.children){
   const color=new Float32Array(o.geometry.attributes.position.count*3)
   for(let i=0;i<color.length;i+=3)o.material.color.toArray(color,i)
   o.geometry.setAttribute('color',new T.BufferAttribute(color,3))
 }
 return {group:kit}
}
export function frogStyle(root,head,sample,palette,bind,isFemale){
 const cache=fn=>modelCache(fn,.82,{maxEntries:10,canShare:()=>false})
 const coats=cache(key=>jacket(key,sample,palette,bind))
 const hats=cache(accessories)
 const outfits=[{...defaults},{...defaults}]
 let active='',lastId,lastWalk
 const band=group(root);band.name='Scarf'
 function keys(){
   const female=isFemale(),slot=female?'rose':'jet'
   const {top,bottom,hat,accessory}=outfits[+female]
   const neck=accessory==='signature'&&!female?'chain':accessory==='neck'?'neck':'-'
   const face=accessory==='signature'&&!female||accessory==='neck'?'none':accessory
   return [slot+'/'+top+'/'+bottom+'/'+neck,slot+'/'+hat+'/'+face]
 }
 function change(id,walking){
   const key=walking?'walk':id||'bike'
   const [coat,hat]=keys(),slot=key+':'+coat+':'+hat
   if(slot===active)return
   active=slot;lastId=id;lastWalk=walking;band.visible=key==='bike'
   for(const [rack,parent,name,k] of [[coats,root,'Wardrobe ',coat],[hats,head,'Headwear ',hat]]){
     const item=rack.get(k)
     rack.select(item)
     item.group.name=name+key
     if(item.group.parent!==parent)parent.add(item.group)
   }
 }
 change.current=()=>outfits[+isFemale()]
 change.get=(female=isFemale())=>({...outfits[+!!female]})
 change.set=(patch={},female=isFemale())=>{
   const idx=+!!female,fit={...outfits[idx]}
   for(const [slot,allowed] of Object.entries(pieces))if(allowed.includes(patch?.[slot]))fit[slot]=patch[slot]
   outfits[idx]=fit
   if(!!female===isFemale())change.refresh()
   return {...fit}
 }
 change.refresh=()=>change(lastId,lastWalk)
 change.prepare=()=>{const [a,b]=keys();return coats.prepare(a)&&hats.prepare(b)}
 change.peek=()=>{const [a,b]=keys();return [coats.peek(a),hats.peek(b)].filter(Boolean)}
 change.limit=n=>{coats.limit(n);hats.limit(n)}
 change.stats=()=>{
   const c=coats.stats(),h=hats.stats()
   return {count:c.count+h.count,bytes:c.bytes+h.bytes,budget:c.budget+h.budget,builds:c.builds+h.builds,evictions:c.evictions+h.evictions,coats:c,hats:h}
 }
 return change
}
