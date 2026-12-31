// Same footprints for the rendered buildings and the free camera.
// [centre X/Z, full width, roof height, full depth] in pad coordinates.
export const launchHalls=[[-58,1,27,23,22],[-79,-4,12,14,21],[-45,-20,23,6,12],[52,-12,29,8,16],[18,34,26,4,8]]

export function clearPadBuildings(cam,at,alt,heroX){
 const dx=cam[0]-at[0],dz=cam[2]-at[2],range=Math.hypot(dx,dz)
 if(range<1e-3)return
 const ux=dx/range,uz=dz/range
 for(const [x,z,w,h,d] of launchHalls){
   const rx=x-heroX-at[0],rz=z-at[2]
   const along=ux*rx+uz*rz
   if(along<=0)continue
   const front=along-(w*Math.abs(ux)+d*Math.abs(uz))*.5
   const side=Math.abs(uz*rx-ux*rz)-(w*Math.abs(uz)+d*Math.abs(ux))*.5
   const margin=Math.min(range-front,-side)
   if(margin< -8)continue
   const u=Math.min(1,(margin+8)/7)
   const roof=h+2-alt
   const y=Math.max(roof,at[1]+(roof-at[1])*range/Math.max(1,front))
   cam[1]+=Math.max(0,y-cam[1])*u*u*(3-2*u)
 }
}
