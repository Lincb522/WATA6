import * as T from 'three';
export const PI=Math.PI, tau=PI*2, sin=Math.sin, cos=Math.cos;
export const V=(...p)=>new T.Vector3(...p);
export const mix=(a,b,k)=>a+k*(b-a);
export const clamp=x=>Math.min(1,Math.max(x,0));
export const smooth=(a,b,x)=>{let u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
export const windowAt=(a,b,c,d,x)=>smooth(a,b,x)-smooth(c,d,x);
export function seedRandom(n){return ()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296}}
export function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent?.add(g);return g}
export function mat(color,roughness=.68,metalness=0,other){return new T.MeshStandardMaterial({color,roughness,metalness,...other})}
const sphere=new T.SphereGeometry(1,32,22), small=new T.SphereGeometry(1,16,12);
export function mesh(parent,geo,m,x=0,y=0,z=0,cast=true){
 const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o;
}
export function ball(p,m,x,y,z,w,h=w,d=w,lo=false){
 const o=mesh(p,lo?small:sphere,m,x,y,z);o.scale.set(w,h,d);return o;
}
export function rod(p,m,a,b,r,r2=r,n=12){
 const u=V(...a),v=V(...b),l=v.distanceTo(u);let o=mesh(p,new T.CylinderGeometry(r2,r,l,n),m);o.position.lerpVectors(u,v,.5);o.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return o;
}
export function line(p,m,pts,r=.01,n=20,s=8){
 const c=new T.CatmullRomCurve3(pts.map(v=>V(...v)));return mesh(p,new T.TubeGeometry(c,n,r,s,false),m)
}
// Smooth rings perpendicular to the dominant local axis, with a deliberately shaped silhouette.
export function loft(p,m,axis,rows,ns=24,n=28,shape){
 const pos=[],idx=[],col=[];const evalAt=(v,i)=>{
 const q=(rows.length-1)*v,k=Math.min(Math.floor(q),rows.length-2),s=q-k;
 const a=rows[Math.max(k-1,0)][i],b=rows[k][i],c=rows[k+1][i],d=rows[Math.min(k+2,rows.length-1)][i];
 return b+.5*s*((c-a)+s*(2*a-5*b+4*c-d+s*(3*b-a-3*c+d)))};
 const dir=rows[0][0]<rows.at(-1)[0]?1:-1;
 for(let j=0;j<=ns;j++){
  let [t,u,v,w,d]=[0,1,2,3,4].map(i=>evalAt(j/ns,i));
  for(let k=0;k<n;k++){
   let a=k/n*tau, h=u+Math.max(.0001,w)*cos(a), l=v+Math.max(.0001,d)*sin(a), q=axis==='x'?[t,h,l]:axis==='y'?[l,t,h]:[h,l,t];
   if(shape){const c=shape(q,j/ns,a);if(c)col.push(c.r,c.g,c.b)}
   pos.push(...q);if(j){let i=(j-1)*n+k,r=(j-1)*n+(k+1)%n;
    if(dir>0)idx.push(i,r,i+n,r,r+n,i+n);else idx.push(i,i+n,r,r,i+n,r+n)}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(col.length)g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m);
}
