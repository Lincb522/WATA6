// node test/buildModules.mjs [web-root]
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {scorebook} from '../src/scorebook.js';

const root=process.argv[2]||process.env.PELICAN_WEB_DIR||'web';
const load=file=>readFile(join(root,file));
const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,24);
async function compressed(file){
 const data=await load(file);
 assert.ok(gunzipSync(await load(file+'.gz')).equals(data),file+' gzip mismatch');
 return data.toString('utf8');
}
const html=await compressed('index.html');
const assets=await readdir(join(root,'assets'));
const modules=new Map();
const referenced=new Set();
function collect(source){
 for(const [_,name] of source.matchAll(/(?:\/assets\/|\.\/)([a-zA-Z0-9_-]+-[0-9a-f]{24}\.(?:js|bin|jpg|m4a|mp4))/g)){
   referenced.add(name);
 }
}
collect(html);
for(const file of assets){
 if(file.endsWith('.gz')){
   assert.ok(file.endsWith('.js.gz')&&assets.includes(file.slice(0,-3)),file);
   continue;
 }
 const match=file.match(/^[a-zA-Z0-9_-]+-([0-9a-f]{24})\.(js|bin|jpg|m4a|mp4)$/);
 assert.ok(match,'Incompatible asset path '+file);
 assert.equal(hash(await load('assets/'+file)),match[1],file);
 if(match[2]==='js'){
   const code=await compressed('assets/'+file);
   assert.doesNotMatch(code,/\.\/chunk-[A-Z0-9]{8}\.js/);
   modules.set('/assets/'+file,code);
   collect(code);
 }
}
assert.deepEqual(referenced,new Set(assets.filter(file=>!file.endsWith('.gz'))),'Missing or obsolete assets');
const [,entry]=html.match(/<script type="module" src="([^"]+)"/)||[];
assert.ok(modules.has(entry),'Missing ESM entry');
const [,generation]=html.match(/globalThis\.__TAILWIND_BUILD__="([0-9a-f]+)"/)||[];
assert.equal(generation,hash([...modules.keys()].sort().join('\n')),'Warmup ID covers the entire module graph');
assert.ok(html.indexOf(generation)<html.indexOf('<script type="module"'));
const gpu=[...modules.keys()].find(url=>url.startsWith('/assets/gpuStage-'));
const preloads=[...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1]);
assert.ok(preloads.includes(entry)&&preloads.every(url=>modules.has(url)));
assert.ok(gpu&&!preloads.includes(gpu),'WebGPU must be lazy on GL');
assert.ok([...modules.values()].some(code=>code.includes('import("./'+gpu.slice(8)+'")')),'WebGPU dynamic import');
const cues=[...html.matchAll(/id="score-([^"]+)" data-url="\/assets\//g)].map(m=>m[1]);
assert.equal(cues[0],'opening');
assert.deepEqual(cues.sort(),Object.keys(scorebook).sort());
console.log('PASS',modules.size,'modules,',referenced.size,'assets,',cues.length,'cues, build',generation);
