// Coordinates in the same CSS pixels as the landscape layout. The GPU
// draws directly at the logical aspect. No intermediate image resampling.
export const viewport={
 get sideways(){return typeof document!=='undefined'&&document.documentElement?.hasAttribute('data-sideways')},
 get width(){return this.sideways?innerHeight:innerWidth},
 get height(){return this.sideways?innerWidth:innerHeight},
 x(e){return this.sideways?e.clientY:e.clientX},
 y(e){return this.sideways?innerWidth-e.clientX:e.clientY},
 dy(e){return this.sideways?-e.movementX:e.movementY},
 rect(el){
    const r=el.getBoundingClientRect()
    return this.sideways?{left:r.top,right:r.bottom,top:innerWidth-r.right,bottom:innerWidth-r.left,width:r.height,height:r.width}:r
 }
}
