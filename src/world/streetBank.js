import * as T from 'three'
import {cityVectors} from './citySurvey.js'
import {seedRandom} from '../model.js'
import {reliefMap} from '../surfaceDetail.js'
import {sidewalkMaterial} from './streetSurface.js'

// A high resolution bank only around street level. Rasterize the original
// water polygons once per grid crossing. Road and airport masks keep bridges
// and approaches dry, including when the camera changes its floating origin.
export function streetBank(parent,data,ground,mobile){
 if(typeof document==='undefined'||typeof Path2D==='undefined'||!data.water?.length)return
 const n=mobile?512:1024,span=1024,grid=40
 const {water,roads,blocks}=cityVectors(data)
 const geometry=new T.PlaneGeometry(span,span,grid,grid)
 geometry.rotateX(-Math.PI*.5)
 function mask(){
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=n
   const t=new T.CanvasTexture(canvas)
   t.anisotropy=4
   return t
 }
 const wet=mask(),dry=mask()
 const size=128,r=seedRandom(1875)
 const pixels=new Uint8ClampedArray(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const a=x*Math.PI/64,b=y*Math.PI/64
   const p=4*(y*size+x)
   pixels[p]=128+29*Math.sin(9*b+3*Math.cos(3*a+b))+13*Math.sin(21*b-4*a+Math.sin(7*b+a))+12*Math.cos(8*a+15*b)+29*(r()-.5)
 }
 const wave=reliefMap(new T.DataTexture(pixels,size,size))
 wave.repeat.set(84,84)
 const ripple=new T.MeshStandardMaterial({color:0x307488,metalness:.12,roughness:.23,
   normalMap:wave,alphaMap:wet,transparent:true,depthWrite:false,normalScale:new T.Vector2(.29,.36)})
 const quay=sidewalkMaterial()
 quay.transparent=true;quay.depthWrite=false;quay.alphaMap=dry;quay.color.setHex(0xafa48e)
 // Shared UVs are projected in ground metres, independent of the water mask.
 const p=geometry.attributes.position
 const tex=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){tex[2*i]=p.getX(i)/3.84;tex[2*i+1]=p.getZ(i)/3.84}
 geometry.setAttribute('uv1',new T.BufferAttribute(tex,2))
 const river=new T.Mesh(geometry,ripple),bank=new T.Mesh(geometry,quay)
 river.name='城市河道 · 波纹';bank.name='驳岸 · 滨水步道'
 river.renderOrder=-45;bank.renderOrder=-46
 for(const m of [river,bank]){
   m.receiveShadow=true;m.visible=false
   m.material.polygonOffset=true;m.material.polygonOffsetFactor=-.37;m.material.polygonOffsetUnits=-1
   m.material.alphaTest=.04
   parent.add(m)
 }
 let cx=Infinity,cz=Infinity
 function draw(texture,blue){
   const g=texture.image.getContext('2d')
   g.save();g.fillStyle='black';g.fillRect(0,0,n,n)
   g.translate(n/2,n/2);g.scale(n/span,n/span);g.translate(-cx,-cz)
   if(!blue){
     g.lineWidth=114;g.lineJoin='round';g.strokeStyle='white';g.stroke(water)
   }
   g.fillStyle=blue?'white':'black';g.fill(water,'evenodd')
   g.fillStyle=g.strokeStyle='black';g.fill(blocks)
   g.fillRect(-2270,-2310,4540,680)
   for(let i=0;i<6;i++){
     g.lineWidth=[18.8,17.4,15.2,13.2,10.6,7.6][i]+5;g.stroke(roads[i])
   }
   const fade=g.createRadialGradient(cx,cz,span*.35,cx,cz,span*.5)
   fade.addColorStop(0,'#0000');fade.addColorStop(1,'black')
   g.fillStyle=fade;g.fillRect(cx-span*.5,cz-span*.5,span,span)
   g.restore();texture.needsUpdate=true
 }
 function update(x,z,alt,time,weather){
   bank.visible=river.visible=alt<240
   if(!river.visible)return
   if(Math.abs(cx-x)>213||Math.abs(cz-z)>213){
     cx=Math.round(x/192)*192;cz=Math.round(z/192)*192
     for(let i=0;i<p.count;i++)p.setY(i,ground(cx+p.getX(i),cz+p.getZ(i))+.016)
     p.needsUpdate=true;geometry.computeBoundingSphere()
     river.position.set(cx,0,cz);bank.position.copy(river.position)
     draw(wet,true);draw(dry,false)
   }
   wave.offset.set(time*.023,time*.041)
   quay.roughness=.89-.47*(weather.wet||0)
 }
 return {update,dispose(){wet.dispose();dry.dispose();wave.dispose()}}
}
