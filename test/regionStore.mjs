// Simulate asynchronous structured-clone I/O. Compare recalculated and restored
// mountain attributes byte for byte, including UV and vertex normal channels.
import assert from 'node:assert/strict'
import * as T from 'three'
import {requestArt,consumeArt,saveArt} from '../src/regionPrep.js'
import {vistas} from '../src/vistas.js'
import {regionPrep} from '../src/regionPrep.js'
const records=new Map(),later=()=>new Promise(resolve=>setImmediate(resolve))
const complete=value=>{
 const request={result:structuredClone(value)}
 queueMicrotask(()=>request.onsuccess?.())
 return request
}
let writes=0
const store={
 get:k=>complete(records.get(k)),
 put:(a,k)=>{writes++;records.set(k,structuredClone(a))}
}
const handle={transaction(){return {objectStore(){return store}}}}
globalThis.indexedDB={open(){
 const request={result:handle}
 queueMicrotask(()=>request.onsuccess())
 return request
}}
async function restore(){
 const prepare=regionPrep(vistas(new T.Scene()))
 const graph=[]
 // Give the mock persistence callbacks a chance to run between CPU slices.
 while(!prepare('alps',0))await later()
 for(const root of prepare.peek('alps'))root.traverse(o=>{
   if(!o.isMesh||o.geometry.attributes.position.count<6000)return
   for(const name of ['position','normal','color','uv']){
     const values=o.geometry.attributes[name]?.array
     if(values)graph.push(values)
   }
 })
 return graph
}
const first=await restore()
await later()
assert.equal([...records.keys()].filter(k=>k.startsWith('alps-v2-')).length,50)
assert.ok(first.length>=200)
writes=0
const second=await restore()
await later()
assert.equal(writes,0,'A persisted mountain tile unexpectedly needed rebuilding')
assert.equal(first.length,second.length)
for(const [i,a] of first.entries())assert.deepEqual(a,second[i])
saveArt('bad',new Uint8Array(8));await later()
requestArt(['bad']);await later()
assert.equal(consumeArt('bad',Float32Array,8),null)
requestArt(['bad']);await later()
assert.equal(consumeArt('bad',Uint8Array,3),null)
const denied=await import('../src/regionPrep.js?noStorage')
globalThis.indexedDB={open(){throw Error('denied')}}
denied.requestArt(['missing'])
denied.saveArt('missing',new Float32Array(1))
await later()
assert.equal(denied.consumeArt('missing',Float32Array,1),null)
console.log('Cached terrain verified',first.length,'attributes. Private-storage fallback verified.')
