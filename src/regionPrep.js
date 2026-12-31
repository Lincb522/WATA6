// The same iterator is driven by background preparation and by the direct
// renderer (tests, replay, or a manual jump before prefetch has completed).
// No timers or transient "loading" versions of a scene are created here.
export function buildSteps(create){
  let job,result,finished=false
  function step(){
    if(finished)return true
    job??=create()
    const sample=job.next()
    if(sample.done){result=sample.value;finished=true;job=null}
    return finished
  }
  // Drop the result and the suspended generator. A partial build can already
  // own several sectors even though it has never reached the renderer.
  function reset(){
    if(!job&&!finished)return false
    result=job=undefined;finished=false
    return true
  }
  return {step,reset,get ready(){return finished},peek(){return result},take(){while(!step()){}return result}}
}

// Fit culling bounds away from the first visible draw. Instances need a
// second bound in local instance space, independent of their shared geometry.
function* measure(root){
  const stack=[root]
  let count=0
  while(stack.length){
    const obj=stack.pop(),g=obj.geometry
    for(const child of obj.children)stack.push(child)
    if(!obj.frustumCulled||!g||obj.isSkinnedMesh)continue
    if(!g.boundingSphere&&g.attributes.position){
      g.computeBoundingSphere()
      count+=g.attributes.position.count
    }
    if(obj.isInstancedMesh&&!obj.boundingSphere&&obj.count>0){
      obj.computeBoundingSphere()
      count+=obj.count*8
    }
    if(count>=12000){yield;count=0}
  }
}

// Collect only GPU resources owned by discarded trees. Shared scans, sprite
// quads and buffers still in use by a retained world must survive the switch.
function visitResources(root,visit){
  root.traverse(o=>{
    if(o.isInstancedMesh)visit(o)
    if(o.geometry&&!o.isSprite)visit(o.geometry)
    if(!o.material)return
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!m)continue
      visit(m)
      for(const key of ['map','normalMap','bumpMap','emissiveMap','alphaMap','aoMap','metalnessMap','roughnessMap','envMap','lightMap','displacementMap']){
        const map=m[key]
        if(map?.isTexture&&!map.isRenderTargetTexture)visit(map)
      }
    }
  })
}
function release(scene,trees,retained){
  if(!trees.size)return
  const resources=new Set()
  for(const tree of trees){
    tree.removeFromParent()
    visitResources(tree,item=>resources.add(item))
  }
  const protect=item=>resources.delete(item)
  for(const item of Object.values(scene.userData))protect(item)
  visitResources(scene,protect)
  for(const tree of retained)if(!tree.parent)visitResources(tree,protect)
  for(const item of resources)item.dispose()
}

export function regionPrep(...renderers){
  const plans=new Map(),bounds=new WeakMap()
  function* prepare(key){
    for(const part of renderers){
      if(!part.prepare)continue
      while(!part.prepare(key))yield
      for(const root of part.peek?.(key)||[]){
        if(!bounds.has(root))bounds.set(root,buildSteps(()=>measure(root)))
        const step=bounds.get(root)
        while(!step.step())yield
      }
    }
  }
  function prepareRegion(key,ms=4){
    if(!plans.has(key))plans.set(key,buildSteps(()=>prepare(key)))
    const plan=plans.get(key),until=performance.now()+ms
    do{if(plan.step())return true}while(performance.now()<until)
    return false
  }
  prepareRegion.peek=key=>renderers.flatMap(part=>part.peek?.(key)||[])
  prepareRegion.evict=(scene,keep)=>{
    const live=new Set(keep),removed=[],trees=new Set()
    // A launch uses orbit scenery, and carrier decks share the reef horizon.
    if(live.has('runway'))live.add('alps')
    if(live.has('alps')){live.add('runway');live.add('deck')}
    if(live.has('reef'))live.add('sub')
    if(live.has('launch')||live.has('reentry')||[...live].some(k=>k.startsWith('recovery/')))live.add('orbit')
    if(live.has('orbit')){live.add('launch');live.add('reentry')}
    for(const key of plans.keys()){
      if(live.has(key)||key.startsWith('recovery/')&&live.has('orbit'))continue
      plans.delete(key);removed.push(key)
    }
    for(const part of renderers)part.evict?.(live,trees)
    if(trees.size){
      const retained=new Set()
      for(const key of live){
        if(key.startsWith('recovery/'))continue
        for(const root of prepareRegion.peek(key))retained.add(root)
      }
      release(scene,trees,retained)
    }
    return removed
  }
  return prepareRegion
}

// Cache only deterministic generated pixels and Alpine vertex attributes.
// Keys and dimensions are private to this revision. Cache misses, private
// windows, file-origin restrictions and quota errors all use the same generator.
// A read never blocks the CPU path: start it when planning the region, consume
// a matching typed array only if it has already arrived at that step.
let db
const wanted=new Set(),ready=new Map()
function storage(){
  if(!db)db=new Promise(resolve=>{
    try{
      const req=indexedDB.open('tailwind-region-art',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('buffers')
      req.onsuccess=()=>{
        const handle=req.result
        handle.onversionchange=()=>handle.close()
        resolve(handle)
      }
      req.onerror=req.onblocked=()=>resolve()
    }catch{resolve()}
  })
  return db
}
export function requestArt(keys){
  const fresh=keys.filter(k=>!wanted.has(k))
  if(!fresh.length)return
  for(const k of fresh)wanted.add(k)
  storage().then(handle=>{
    if(!handle)return
    try{
      const store=handle.transaction('buffers').objectStore('buffers')
      for(const k of fresh){
        if(!wanted.has(k))continue
        const req=store.get(k)
        req.onsuccess=()=>{if(wanted.has(k)&&req.result)ready.set(k,req.result)}
      }
    }catch{}
  })
}
export function consumeArt(key,Type,n){
  const a=ready.get(key)
  wanted.delete(key);ready.delete(key)
  return a instanceof Type&&a.length===n?a:null
}
export function saveArt(key,bytes){
  storage().then(handle=>{
    if(!handle)return
    try{
      const tx=handle.transaction('buffers','readwrite')
      tx.onerror=e=>e.preventDefault()
      tx.objectStore('buffers').put(bytes,key)
    }catch{}
  })
}
