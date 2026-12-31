import {StaticDrawUsage} from 'three'
import {fleet} from './routes.js'
import {deviceBudget} from './adaptive.js'

// Keep the same device tiers for manual presets and automatic calibration.
// The byte limits count resident vertex/index data, not browser heap or VRAM.
// Each cache also has an entry limit to bound small objects and update closures.
function initialCapacity(){
  return deviceBudget({cores:globalThis.navigator?.hardwareConcurrency,
    ram:globalThis.navigator?.deviceMemory,touch:globalThis.matchMedia?.('(pointer: coarse)')?.matches}).cabins
}
function arrays(g){
  return [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]
}
function geometryBytes(g){
  let bytes=0
  for(const a of arrays(g))if(a)bytes+=a.array.byteLength
  return bytes
}

// Static cockpit parts, wheels and other repeated assemblies can share a
// complete geometry. Never share individual BufferAttributes between different
// geometries: disposing one would also invalidate the other's vertex buffers.
// Sampled keys only locate candidates. Compare all attribute values before use.
function candidate(g){
  const p=g.attributes.position?.array
  if(!p||g.groups.length||g.drawRange.start||Number.isFinite(g.drawRange.count)||
     Object.keys(g.morphAttributes).length||g.isInstancedBufferGeometry)return null
  for(const a of arrays(g))if(a&&(a.isInterleavedBufferAttribute||a.usage!==StaticDrawUsage))return null
  return [p.length,g.index?.count,p[0],p[2],p[p.length>>1],p[p.length-2],g.attributes.color?.array[0]].join('/')
}
function sameAttribute(a,b){
  if(a===b)return true
  if(!a||!b||a.itemSize!==b.itemSize||a.normalized!==b.normalized||a.count!==b.count||
    a.gpuType!==b.gpuType||a.array.constructor!==b.array.constructor)return false
  const x=a.array,y=b.array
  for(let i=0;i<x.length;i++)if(!Object.is(x[i],y[i]))return false
  return true
}
function sameGeometry(a,b){
  if(!sameAttribute(a.index,b.index))return false
  const names=Object.keys(a.attributes)
  return names.length===Object.keys(b.attributes).length&&names.every(k=>sameAttribute(a.attributes[k],b.attributes[k]))
}

// A detached kit incurs no scene traversal, shadows, draw calls or control hits.
// Entries retain exactly the resources they own. Surface scans, labels, cockpit
// display textures, and shared sprite primitives belong to the renderer.
export function modelCache(build,mbPerItem,{canShare=()=>true,ownMaterials=true,maxEntries=66}={}){
  const rack=new Map(),owners=new Map(),geometryPool=new Map()
  let active=null,capacity=Math.min(maxEntries,initialCapacity()),bytes=0,builds=0,evictions=0,rawBytes=0
  const budget=()=>Math.round(capacity*mbPerItem*1048576)
  function acquire(id){
    const kit=build(id),resources=new Set(),before=new Set()
    const share=canShare(id)
    let original=0
    kit.group.traverse(o=>{
      if(o.geometry&&!o.isSprite){
        const g=o.geometry
        if(!before.has(g)){before.add(g);original+=geometryBytes(g)}
        const key=share&&!o.isInstancedMesh&&!o.isSkinnedMesh?candidate(g):null
        if(key){
          let pool=geometryPool.get(key)
          if(!pool){pool=[];geometryPool.set(key,pool)}
          const twin=pool.find(item=>sameGeometry(g,item))
          if(twin)o.geometry=twin
          else pool.push(g)
        }
        resources.add(o.geometry)
      }
      if(ownMaterials){
        if(Array.isArray(o.material)){for(const m of o.material)if(m)resources.add(m)}
        else if(o.material)resources.add(o.material)
      }
      if(o.isInstancedMesh)resources.add(o)
    })
    for(const res of resources){
      const count=owners.get(res)||0
      if(!count&&res.isBufferGeometry)bytes+=geometryBytes(res)
      owners.set(res,count+1)
    }
    builds++;rawBytes+=original
    const entry={kit,resources,original}
    rack.set(id,entry)
    return entry
  }
  function evict(id,entry){
    rack.delete(id);evictions++;rawBytes-=entry.original
    entry.kit.group.removeFromParent()
    for(const res of entry.resources){
      const n=owners.get(res)-1
      if(n){owners.set(res,n);continue}
      owners.delete(res)
      if(res.isBufferGeometry){
        bytes-=geometryBytes(res)
        const key=candidate(res),pool=geometryPool.get(key)
        if(pool){
          const at=pool.indexOf(res)
          if(at>=0)pool.splice(at,1)
          if(!pool.length)geometryPool.delete(key)
        }
      }
      res.dispose()
    }
  }
  function trim(incoming){
    // A single oversize active kit is allowed. A pending synchronous switch
    // may hold one more kit until select() replaces the mounted one.
    for(const [id,entry] of rack){
      if(rack.size<=capacity&&bytes<=budget())break
      if(entry.kit!==active&&entry.kit!==incoming)evict(id,entry)
    }
  }
  function get(id){
    const hit=rack.get(id)
    if(hit){
      if(hit.kit!==active){rack.delete(id);rack.set(id,hit)}
      return hit.kit
    }
    const {kit}=acquire(id)
    trim(kit)
    return kit
  }
  function prepare(id){
    if(rack.has(id))return true
    if(capacity===1&&active)return false
    acquire(id)
    trim()
    return rack.has(id)
  }
  function select(kit){
    if(kit===active)return
    if(active)active.group.removeFromParent()
    active=kit
    trim()
  }
  function limit(n=initialCapacity()){
    capacity=Number.isFinite(n)?Math.max(1,Math.min(maxEntries,Math.floor(n))):maxEntries
    trim()
  }
  const stats=()=>({capacity,count:rack.size,bytes,budget:budget(),builds,evictions,sharedBytes:rawBytes-bytes})
  const peek=id=>rack.get(id)?.kit.group??null
  return {get,select,limit,prepare,peek,stats}
}

export function fleetCache(hero,makeCraft){
  // A ship's soft flags are deformed in local space. Only rigid assemblies
  // participate in interning; marine kits still share authored surface maps.
  const store=modelCache(id=>{
    const kit=makeCraft(id)
    kit.group.visible=false
    return kit
  },2.65,{canShare:id=>fleet[id]?.region!=='reef'})
  function select(kit){
    store.select(kit)
    if(kit){
      kit.group.visible=true
      if(kit.group.parent!==hero)hero.add(kit.group)
    }
  }
  return {craft:store.get,prepare:store.prepare,peek:store.peek,limit:store.limit,select,stats:store.stats}
}
