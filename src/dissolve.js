// Rotate the last resolved full-size image out of the TAA pair. Only the
// display pass can see it. Neither motion nor accumulation crosses a cut.
export function dissolve(){
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
 let previous,held,start=-Infinity
 return {
   reset(){previous=held=undefined;start=-Infinity},
   update(w,history,images,read,allocate){
     const key=w.liveView
     const now=performance.now()
     if(key!=null&&previous!=null&&key!==previous){
       history.reset()
       if(!w.hardCut&&!reduced?.matches){
         // Coalesce rapid scrubbing: don't flash through a barely shown view.
         if(now-start>80){
           const spare=held??allocate()
           held=images[read]
           images[read]=spare
           start=now
         }
       }else start=-Infinity
     }
     previous=key
     if(key==null)start=-Infinity
     const u=Math.min(1,(now-start+28)/188)
     return {image:held,mix:u*u*(3-2*u)}
   }
 }
}
