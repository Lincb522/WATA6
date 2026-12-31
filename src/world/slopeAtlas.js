import {mercator,origin} from './geoid.js'

const edge=768,pad=16,stride=edge+pad*2
const {PI,atan,sinh,cos,min,max,sqrt,floor,round}=Math
const degrees=360/2**20
const tileIDs=new WeakMap(),signatures=new WeakMap()
let sequence=0

// Decoded tiles are immutable. Cache their identity without retaining the
// store, old tile maps, or the terrain on the other side of the world.
function identity(grid){
 if(!grid)return 0
 if(!tileIDs.has(grid))tileIDs.set(grid,++sequence)
 return tileIDs.get(grid)
}
function heights(parts){
 const raster=new Float32Array(stride*stride).fill(NaN)
 for(let i=0;i<9;i++){
   const grid=parts[i]
   if(!grid)continue
   const start=(pad+(i/3|0)*256)*stride+pad+(i%3)*256
   for(let j=0;j<256;j++)raster.set(grid.subarray(j*256,j*256+256),start+j*stride)
 }
 return raster
}

// Difference of opposing grades. An absent side contributes nothing,
// so exposed tile edges can never turn into manufactured ridge lines.
function bend(a,b,h){
 return Number.isFinite(a+b)?a+b-2*h:0
}
function grade(a,b,h){
 if(Number.isFinite(a))return Number.isFinite(b)?(a-b)*.5:a-h
 return Number.isFinite(b)?h-b:0
}

export function slopeAtlas(tiles,pt,previous){
 const [u,v]=mercator(pt.lon,pt.lat,12),x=floor(u)-1,y=floor(v)-1
 const parts=Array.from({length:9},(_,i)=>tiles.get('12/'+(x+i%3)+'/'+(y+floor(i/3))))
 const keys=parts.map(identity),old=signatures.get(previous)
 if(previous?.x===x&&previous.y===y&&old&&keys.every((k,i)=>k===old[i]))return previous
 const atlas=make(x,y,parts.some(Boolean)?heights(parts):null)
 signatures.set(atlas,keys)
 return atlas
}

function make(x,y,grid){
 const data=new Uint8Array(4*edge*edge)
 if(!grid)return {data,width:edge,x,y,work:()=>true}
 // March south to north on a sheared lattice aligned with the sunlight.
 // Shift the *sampling points*, never the horizon buffer, to avoid blurring
 // a distant ridge by a succession of hundreds of bilinear resamplings.
 // Include rays that enter through the west edge during the sweep.
 const margin=Math.ceil(edge*.09/.946)+1
 const peaks=new Float32Array(edge+margin).fill(-Infinity),range=new Float32Array(edge+margin)
 let row=edge-1,shear=0
 function scan(j){
   const lat=atan(sinh(PI*(1-2*(256*y+j+.5)/2**20)))
   const ref=origin(0,lat*180/PI),dx=degrees*ref.east,dz=degrees*cos(lat)*ref.north
   const ix=1/dx,iz=1/dz,drop=dz*.23/.946
   const line=(j+pad)*stride+pad,shift=floor(shear),f=shear-shift
   let left=1
   for(let i=0;i<edge;i++){
     const k=line+i,p=4*(j*edge+i),h=grid[k]
     const ray=i+margin-shift
     if(!Number.isFinite(h)){
       peaks[ray]=-Infinity
       left=1
       continue
     }
     const gx=grade(grid[k-1],grid[k+1],h)*ix
     const gz=grade(grid[k-stride],grid[k+stride],h)*iz
     const up=1/sqrt(1+gx*gx+gz*gz)
     data[p]=round(127.5*(1+gx*up))
     data[p+1]=round(127.5*(1+gz*up))
     // Track gullies and spurs from individual 30m samples out to 0.5km.
     const xCurve=bend(grid[k-1],grid[k+1],h)+.31*bend(grid[k-4],grid[k+4],h)+.057*bend(grid[k-16],grid[k+16],h)
     const zCurve=bend(grid[k-stride],grid[k+stride],h)+.31*bend(grid[k-4*stride],grid[k+4*stride],h)+.057*bend(grid[k-16*stride],grid[k+16*stride],h)
     // Roll the tails off so distinct steep chutes keep their gradients.
     const valley=.74*up*(xCurve*ix+zCurve*iz)
     data[p+2]=round(127.5*(1+valley/sqrt(1+valley*valley)))
     const terrain=Number.isFinite(grid[k+1])?h+f*(grid[k+1]-h):h
     const rayHeight=peaks[ray]-drop,distance=range[ray]+dz
     // Widen the penumbra as the occluding ridge gets further away.
     const t=max(0,min(1,.5+(terrain-rayHeight)/(1.3+.072*distance)))
     const light=t*t*(3-2*t)
     if(terrain>=rayHeight){peaks[ray]=terrain;range[ray]=0}
     else{peaks[ray]=rayHeight;range[ray]=distance}
     data[p+3]=round(255*(light+f*(left-light)))
     left=light
   }
   shear+=dz*ix*.09/.946
 }
 function work(rows=16){
   for(let n=0;n<rows&&row>=0;n++)scan(row--)
   if(row<0)grid=null
   return row<0
 }
 return {data,width:edge,x,y,work}
}
