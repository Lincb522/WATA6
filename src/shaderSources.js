// Only source text is portable between browser sessions. The WebGPU device
// and WebGL context own their compiled programs and the related bindings.
// Digests are part of the app, never read from the same store as the text.
// Reproduce after editing a shader: node test/opticSources.mjs --manifest
const integrity={
 "gl.resolveVertex": "c3700eb23faa46880bc3208208da84fb615a4ebca31728b82f805eb93216d52a",
 "gl.accumulate": "69884f8e16f52832789c460bdc23fda10d0c74697720601a3a8c729858b3e64a",
 "gl.display": "9de2e6c3a9b02603d603e9c193f1d5bcb36d4954a979f70b35b964b442d6aac9",
 "gl.postVertex": "d120e19a5ffbf9f08715c7c2e857b199ef80218c84fb8c8839f73f9a866af03c",
 "gl.trace": "8af1f333a76626a2f4babc1d288b7e171d9ec75c10eeedcbb6169b7056da24fd",
 "gl.scatter": "641a1dc34b05533435fac09296167dc80d9884151d29c3a312c88a972b0e59d0",
 "gl.bright": "f9858fbe16596b4c2625f2cc312bc74b14619f456a535e16f706fe145d5aee27",
 "gl.optics": "82641f4e9ce85692337f9e437c8d3dd699eee7b57d8c6c96016f9505cf241715",
 "gpu.1x.scatter": "763e4868946ea09248ffd1339ace6fd5ff3f6486733dd79ff044d44069cfb18b",
 "gpu.1x.softLight": "70a3ab3e531f6ab6b9f85a3fdd010f9fd155332ba3bd4574d664b0cf228b78d0",
 "gpu.1x.optics": "a6a8a9b6fc16378ef84d1a2068df600cdc19780bea18295780ef27b1b54d20b0",
 "gpu.1x.temporal": "87a7cbea695353947ee0d03203fb8439aa4d16d53b12a89a788e324cd0645632",
 "gpu.1x.trace": "bea1130c43b7e950a2bb38ee9b8d7dce1fef8237c9c3109e88dc79832e56b1d3",
 "gpu.4x.scatter": "104b8e8a40cd32d8ddf11fc69647736d001cf9fc0eda277d2424c96cd8bd5a93",
 "gpu.4x.softLight": "4f51900d861329da531308973ca6679c348a4f371caf31eac3eebaeb7e5b37b1",
 "gpu.4x.optics": "e87ebf60f0aaf6887f54725ada5a00a09457ea34693872952f46ee38e78834cc",
 "gpu.4x.temporal": "3ff4f0e28a8adb94692bc68c25107fba476edc54a0d168fb323d93baed0ade09",
 "gpu.4x.trace": "f361ad933090aba0bd2f6b865c3331a1fda96d639e5408b61b1333e5ea3a86d5"
};

const dbName='tailwind.post.sources',store='shaders',localKey=dbName+'.1';
const recipes=new Map();
function empty(build){
 return {build,available:false,storage:'none',ready:new Map(),drawn:new Set(),generated:0,
   loaded:0,hits:0,saved:0,bytes:0,invalid:0};
}
let state=empty('');

// Registration is cheap. The templates, GLSL/WGSL translation and depth
// specialization run only if the verified source is missing.
export function postSource(id,compose){
 let bundled;
 const generate=()=>{
   if(bundled===undefined){bundled=compose();state.generated++}
   return bundled;
 };
 recipes.set(id,generate);
 return {
   read(){return state.ready.get(id)?.text??generate()},
   drawn(){
     if(!state.available||state.drawn.has(id))return;
     state.drawn.add(id);
     if(state.ready.get(id)?.loaded)state.hits++;
   },
   linked(renderer,material,vertex){
     if(!state.available||state.drawn.has(id))return;
     // Three records link diagnostics on the first draw. Do not force a
     // second synchronous query or clear WebGL errors owned by the app.
     const program=renderer.properties.get(material).currentProgram;
     if(program&&program.diagnostics?.runnable!==false&&!renderer.getContext().isContextLost()){
       vertex.drawn();this.drawn();
     }
   }
 };
}

// Used only by the independent source audit; tree-shaken from the app.
export function bundledPostSources(){
 return Array.from(recipes,([id,make])=>({id,text:make(),expected:integrity[id]}));
}

export function shaderSourceStats(){
 const {available,storage,loaded,hits,saved,bytes,invalid,generated}=state;
 return {available,storage,loaded,hits,saved,bytes,invalid,generated};
}

// A successful write in this session is not a previous-launch cache hit.
// MSAA changes the native depth binding; ordinary settings are uniforms.
export function shaderSourcesReady(backend,samples,rt=0,includeSaved=false){
 if(!state.available)return false;
 const complete=prefix=>{
   const ids=Object.keys(integrity).filter(id=>id.startsWith(prefix)&&(rt>0||!id.endsWith('.trace')));
   return ids.length>0&&ids.every(id=>includeSaved?state.ready.has(id):state.ready.get(id)?.loaded);
 };
 if(backend==='WebGL 2')return complete('gl.');
 if(backend!=='WebGPU')return false;
 if(samples==null)return complete('gpu.1x.')||complete('gpu.4x.');
 return complete(samples>0?'gpu.4x.':'gpu.1x.');
}

async function verify(id,text){
 if(typeof text!=='string'||!text.length||text.length>131072||!Object.hasOwn(integrity,id))return;
 const bytes=new TextEncoder().encode(text);
 if(!globalThis.crypto?.subtle){
   // In an insecure file context use the exact bundled string as authority.
   if(text===recipes.get(id)?.())return {text,bytes:bytes.length};
   return;
 }
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 if(hex===integrity[id])return {text,bytes:bytes.length};
}

// Some file origins allow localStorage but deny IndexedDB. A single bounded
// JSON value keeps this fallback atomic, including all verified variants.
function readLocal(build,rows){
 let text;
 try{text=localStorage.getItem(localKey)}catch{return false}
 if(text&&text.length<=262144)try{
   const row=JSON.parse(text);
   if(row?.build===build&&row.shaders){
     for(const id of Object.keys(integrity)){
       if(!rows.has(id)&&Object.hasOwn(row.shaders,id))rows.set(id,row.shaders[id]);
     }
   }
 }catch{} // A corrupt value is replaced after the next successful frame.
 return true;
}
function writeLocal(s,records){
 try{
   const shaders=Object.fromEntries([...s.ready,...records].map(([id,row])=>[id,row.text]));
   localStorage.setItem(localKey,JSON.stringify({build:s.build,shaders}));
   return true;
 }catch{return false}
}

// A fresh, short transaction avoids held connections across version changes.
// Resolve on transaction completion, not on success of an individual write.
// Blocked or unavailable offline storage must never block the renderer.
function transaction(mode,work){
 return new Promise(resolve=>{
   let db,tx,finished=false;
   const end=ok=>{
     if(finished)return;
     finished=true;clearTimeout(timer);
     if(!ok){try{tx?.abort()}catch{}}
     db?.close();resolve(ok);
   };
   const timer=setTimeout(()=>end(false),1100);
   try{
     const request=indexedDB.open(dbName,1);
     request.onblocked=request.onerror=()=>end(false);
     request.onupgradeneeded=()=>request.result.createObjectStore(store);
     request.onsuccess=()=>{
       db=request.result;
       if(finished){db.close();return}
       try{
         tx=db.transaction(store,mode);
         tx.oncomplete=()=>end(true);
         tx.onabort=tx.onerror=()=>end(false);
         work(tx.objectStore(store));
       }catch{end(false)}
     };
   }catch{end(false)}
 });
}

// Serialize saves and manual clears so a pending write cannot resurrect a
// cache after the player has cleared it. There is no storage I/O per frame.
let pending=Promise.resolve();
function sequence(work){
 const result=pending.then(work);
 pending=result.catch(()=>{});
 return result;
}

export function openShaderSources(build){
 return sequence(async()=>{
   const next=state=empty(build);
   try{
     if(typeof build!=='string'||!build)return shaderSourceStats();
     const rows=new Map();
     const idb=await transaction('readonly',table=>{
       // The GPU module loads after this transaction. Its WGSL factories
       // haven't registered yet. Read only IDs in the built-in manifest and
       // verify the bytes before any renderer can obtain the stored text.
       for(const id of Object.keys(integrity)){
         const request=table.get(id);
         request.onsuccess=()=>{
           const row=request.result;
           if(row?.build===build)rows.set(id,row.text);
         };
       }
     });
     if(!idb)rows.clear();
     const local=readLocal(build,rows);
     next.storage=idb?'indexedDB':local?'localStorage':'none';
     next.available=idb||local;
     if(next.available)await Promise.all(Array.from(rows,async([id,text])=>{
       const entry=await verify(id,text);
       if(!entry){next.invalid++;return}
       entry.loaded=true;next.ready.set(id,entry);next.bytes+=entry.bytes;next.loaded++;
     }));
   }catch{next.available=false}
   return shaderSourceStats();
 });
}

// The caller fences a successful frame before committing. An abandoned
// WebGPU attempt must not be persisted by a later WebGL fallback.
export function saveShaderSources(backend){
 return sequence(async()=>{
   const s=state;
   const prefix=backend==='WebGPU'?'gpu.':backend==='WebGL 2'?'gl.':null;
   if(!s.available||!prefix)return shaderSourceStats();
   try{
     const records=[];
     await Promise.all(Array.from(s.drawn,async id=>{
       if(!id.startsWith(prefix)||s.ready.has(id))return;
       const entry=await verify(id,recipes.get(id)());
       if(entry)records.push([id,entry]);
       else s.invalid++;
     }));
     if(records.length){
       let ok=s.storage==='indexedDB'&&await transaction('readwrite',table=>{
         for(const [id,entry] of records)table.put({build:s.build,text:entry.text},id);
       });
       if(!ok){
         ok=writeLocal(s,records);
         s.storage=ok?'localStorage':'none';
       }
       if(ok)for(const [id,entry] of records){
         s.ready.set(id,entry);s.saved++;s.bytes+=entry.bytes;
       }
       else s.available=false;
     }
   }catch{s.available=false}
   return shaderSourceStats();
 });
}

export function clearShaderSources(){
 return sequence(async()=>{
   const idb=await transaction('readwrite',table=>table.clear());
   let local=false;
   try{localStorage.removeItem(localKey);local=true}catch{}
   const ok=state.storage==='indexedDB'?idb:state.storage==='localStorage'?local:idb||local;
   if(ok){
     state=empty(state.build);
     state.available=!!state.build;
     state.storage=idb?'indexedDB':'localStorage';
   }
   return ok;
 });
}
