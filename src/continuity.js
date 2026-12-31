import * as T from 'three';
import {group,smooth} from './model.js';

// Continue the exact near-terrain profile into lighter meshes. The first and
// last vertex columns retain the source heights, including the glacial river.
function strip(src,cols,rows){
 const mesh=src.geometry,indices=[],keys=[],ids=new Map();
 const tris=(a,b,c)=>indices.push(a,b,c);
 function ref(i,j){
   const q=j*(cols+1)+i;
   if(!ids.has(q)){ids.set(q,keys.length);keys.push(q)}
   return ids.get(q)
 }
 const step=cols>80?6:4;
 for(let x=0;x<cols;x+=step){
   const end=Math.min(x+step,cols);
   for(let y=0;y<rows;y+=4){
     const next=Math.min(y+4,rows);
     const low=ref(x,y),high=ref(end,next);
     if(x===0){for(let j=y;j<next;j++)tris(ref(0,j),ref(0,j+1),high)}
     else tris(low,ref(x,next),high);
     if(end===cols){for(let j=y;j<next;j++)tris(low,ref(end,j+1),ref(end,j))}
     else tris(low,high,ref(end,y));
   }
 }
 const geo=new T.BufferGeometry();
 for(const [name,a] of Object.entries(mesh.attributes)){
   const out=new Float32Array(keys.length*a.itemSize);
   keys.forEach((k,i)=>{for(let j=0;j<a.itemSize;j++)out[i*a.itemSize+j]=a.array[k*a.itemSize+j]});
   geo.setAttribute(name,new T.BufferAttribute(out,a.itemSize));
 }
 geo.setIndex(indices);return new T.Mesh(geo,src.material);
}
export function horizonTiles(world,g,m,region){
 const air=region==='alps';
 if(!air&&region!=='reef')return;
 const seed=group();
 for(const o of g.children){
   if(!o.isMesh||o.material!==m.rock)continue;
   const n=o.geometry.attributes.position.count;
   if(air&&n===103*102)seed.add(strip(o,102,101));
   if(air&&n===73*56)seed.add(strip(o,72,55));
   if(!air&&n===57*19)seed.add(strip(o,56,18));
 }
 const tiles=Array.from({length:air?6:2},()=>{const b=seed.clone();world.add(b);return b});
 return (x,delta,dist)=>{
   const half=tiles.length/2;
   let i=0;
   for(let offset=-half;offset<=half;offset++){
     if(!offset)continue;
     const obj=tiles[i++],dx=delta+offset*1280,r=Math.abs(dx);
     obj.visible=r<(air?4160:1260);
     if(!obj.visible)continue;
     const lower=air?smooth(705,1630,r)*206:smooth(710,1260,r)*22;
     obj.position.set(x+dx-64,g.position.y-lower,g.position.z);
   }
 };
}
