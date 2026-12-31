import {scale,width,relief} from './overviewData.js'
import {inSurvey} from './geoid.js'

// Always resident, even with no service worker, network or cached tiles.
// Heights are decoded only once and stay independent of tile eviction.
let elevation
export function overviewHeight(lon,lat){
 if(!inSurvey(lon,lat))return -68
 if(!elevation)elevation=Float32Array.from(atob(relief),c=>{
   const n=c.charCodeAt(0)
   return n?(n-1)**2/8:-68
 })
 const u=(lon-67)*scale,v=(54-lat)*scale
 const i=Math.min(width-2,Math.floor(u)),j=Math.min(36*scale-1,Math.floor(v))
 const p=j*width+i,s=p+width,x=u-i,y=v-j
 return (elevation[p]*(1-x)+elevation[p+1]*x)*(1-y)+(elevation[s]*(1-x)+elevation[s+1]*x)*y
}
