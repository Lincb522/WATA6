// Linear irradiance weights for the four prefiltered sky captures. Night
// and dusk overlap during the weather cycle, so keep their energy bounded.
export function skyWeights(out,w){
 const {night=0,dusk=0,cover=0,fog=0,storm=0}=w
 const twilight=dusk*(1-night)
 const noon=1-night-twilight
 const over=Math.min(1,cover+.72*fog)
 const cloud=noon*over
 return out.set(noon-cloud,cloud*(1-.71*storm),twilight,night)
}

// Volumetric sampling is relative to the local air column, not sea level.
// Do not project the coast's baked lightmap into mainland cities or valleys.
export function airColumn(w,course,y){
 const site=course?.world
 const surface=site?.aglBase??site?.floor
 w.floorLevel=Number.isFinite(surface)?Math.max(-10,surface):course?.region==='mesa'?y:0
 w.coastalSky=!course
 w.volumeGain=site?.inside||w.vacuum||w.submerged?0:(w.graphics.volume??1)
 w.volumeGain*=1-.88*(w.cruise||0)
 if(w.flooded||w.vacuum||w.submerged||site?.inside||!site||site.swimming||site.offroad||site.practice||course.deck)return
 const onFoot=site.foot&&!site.airborne
 const runway=course.region==='alps'&&site.ground
 if(!(onFoot||runway||course.region==='mesa')||Math.abs(site.grade||0)>.075)return
 // The mirrored camera can only represent a local horizontal plane. The
 // depth test at composition rejects sloped ground and raised surfaces.
 const amount=w.graphics.road&&w.wet>.13?(w.graphics.puddles??1)*w.wet:0
 if(amount>0&&Number.isFinite(surface)&&surface>=-.4){
   w.puddleLevel=surface+(onFoot?0:runway?.08:.045)
   w.puddleGain=amount
 }
}

// Stabilise the sun's projection in light space, including after origin
// rebases. Leave extra depth for towers and long airframes outside the
// camera, and split the footprint between the subject and the road ahead.
export function shadowFocus(sun,lightDir,camera,hero,w,course){
 if(!sun.castShadow)return
 const shadow=sun.shadow,n=shadow.mapSize.x,c=shadow.camera
 const large=course&&w.heroSize?Math.max(...w.heroSize):0
 const floor=course?.world
 const area=floor&&!floor.inside&&!(course.region==='alps'&&!floor.ground)
 const reach=area?Math.min(43,10+n*.0083):8
 // Include the ground when a launch camera is centred high on the stack.
 // Ease back to the vehicle frustum once clear of foreground structures.
 const flight=course?.launch||course?.returnFlight
 const low=flight?Math.min(1,Math.max(0,1-((flight.height||0)-22)/84)):0
 const siteRadius=course?.launch?Math.min(84,42+n*.016):Math.min(57,20+n*.012)
 const radius=Math.min(165,Math.max(reach,large*.73+2,course?.launch?26:0,Math.round(siteRadius*low)))
 const depth=radius*2+55
 if(c.right!==radius||c.far!==depth*2){
   Object.assign(c,{left:-radius,right:radius,bottom:-radius,top:radius,far:depth*2})
   c.updateProjectionMatrix()
 }
 const center=sun.target.position.copy(hero.position)
 if(low)center.y+=low*((course.launch?13:3)-center.y)*.75
 const view=camera.matrixWorld.elements
 const offset=area?Math.min(radius*.32,9):0
 center.x-=view[8]*offset;center.z-=view[10]*offset;center.y+=.64
 const {x,y,z}=lightDir,len=Math.hypot(x,z)
 const sx=z/len,sz=-x/len,ux=sz*y,uy=len,uz=-sx*y
 const texel=2*radius/n
 const stable=v=>Math.round(v/texel)*texel-v
 const mx=stable(center.x*sx+center.z*sz)
 const my=stable(center.x*ux+center.y*uy+center.z*uz)
 center.x+=mx*sx+my*ux;center.z+=mx*sz+my*uz;center.y+=my*uy
 sun.position.copy(center).addScaledVector(lightDir,depth)
 shadow.normalBias=Math.max(.0038,Math.min(.05,texel*.47))
 shadow.bias=-Math.min(.00016,.0045/depth+.000012)
}
