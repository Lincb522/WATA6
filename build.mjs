import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {basename,dirname,extname,join,resolve} from 'node:path';
import {cp,mkdir,mkdtemp,readFile,readdir,rename,rm,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {instanceLayout} from './src/instanceLayout.mjs';
import {manifest} from './src/routes.js';
import {scorebook} from './src/scorebook.js';

const web=!process.argv.includes('--offline');
const destination=resolve(process.env.WATA6_WEB_DIR||process.env.PELICAN_WEB_DIR||'web');
const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,24);
const images={},compact={};
let output;
async function asset(name,data){
 const ext=extname(name);
 const url='/assets/'+basename(name,ext)+'-'+digest(data)+ext;
 if(!/^\/assets\/[a-zA-Z0-9_-]+-[0-9a-f]+\.(js|bin|jpg|m4a|mp4)$/.test(url))throw Error('Unsupported site path '+url);
 await writeFile(output+url,data);
 if(ext==='.js')await writeFile(output+url+'.gz',gzipSync(data,{level:9}));
 return url;
}

// Supply the texture map virtually, including on a fresh checkout with no
// generated embedded.js. The standalone player keeps its binary loaders.
const files={name:'pelican-assets',setup(builder){
 builder.onResolve({filter:/\/embedded\.js$/},()=>({path:'textures',namespace:'pelican'}));
 builder.onLoad({filter:/.*/,namespace:'pelican'},()=>({contents:'export default '+JSON.stringify({...images,compact})}));
 if(web)builder.onLoad({filter:/\.(bin|m4a|mp4)$/},async({path})=>({
   contents:'export default '+JSON.stringify(await asset(path,await readFile(path)))
 }));
}};

async function credits(inputs){
 const packages=new Set();
 for(const file of Object.keys(inputs)){
   const match=file.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//);
   if(match)packages.add(match[1]);
 }
 const licenses=[];
 for(const name of [...packages].sort()){
   const dir='node_modules/'+name;
   const file=(await readdir(dir)).sort().find(f=>/^licen[cs]e(\.(md|txt))?$/i.test(f));
   if(file)licenses.push(name+'\n'+await readFile(join(dir,file),'utf8'));
   else{
     const pkg=JSON.parse(await readFile(join(dir,'package.json'),'utf8'));
     licenses.push(name+' '+pkg.version+' · '+pkg.license);
   }
 }
 return licenses.length?'/* '+licenses.join('\n').replaceAll('/*','').replaceAll('*/','')+' */\n':'';
}

// Publish leaves first. Replacing esbuild's internal chunk names with hashes
// of the final bytes keeps the existing immutable nginx asset rules valid.
// Follow static edges only for modulepreload so GL never fetches WebGPU/TSL.
async function modules({outputFiles,metafile}){
 const meta=new Map(Object.entries(metafile.outputs).map(([path,info])=>[basename(path),info]));
 const bodies=new Map(outputFiles.map(f=>[basename(f.path),f.text]));
 const urls=new Map(),visiting=new Set(),preload=new Set();
 async function publish(file){
   if(urls.has(file))return urls.get(file);
   if(visiting.has(file))throw Error('Circular ESM chunks at '+file);
   visiting.add(file);
   const info=meta.get(file);
   let code=bodies.get(file);
   for(const child of new Set(info.imports.map(dep=>basename(dep.path)))){
     const specifier='./'+child;
     if(!code.includes(specifier))throw Error('Unresolved module '+specifier);
     code=code.replaceAll(specifier,'./'+basename(await publish(child)));
   }
   const label=info.entryPoint?basename(info.entryPoint,extname(info.entryPoint)):'shared';
   const name=file==='pelican.js'?'pelican':label.replace(/[^a-z0-9_-]/gi,'-');
   const url=await asset(name+'.js',await credits(info.inputs)+code);
   urls.set(file,url);
   visiting.delete(file);
   return url;
 }
 function staticImports(file){
   for(const edge of meta.get(file).imports){
     const child=basename(edge.path),url=urls.get(child);
     if(edge.kind!=='import-statement'||preload.has(url))continue;
     preload.add(url);
     staticImports(child);
   }
 }
 const entry=await publish('pelican.js');
 staticImports('pelican.js');
 const id=digest([...urls.values()].sort().join('\n'));
 console.log('Modules:',[...urls.values()].join('\n  '));
 const world=urls.get([...meta.keys()].find(k=>meta.get(k).entryPoint==='src/world/index.js'));
 if(!world)throw Error('Missing islands module');
 return {entry,id,world,preload:[entry,...preload]};
}

// Use the same device predicate as media.js. CSS media conditions alone miss
// iPadOS with an external mouse. Never preload both sizes of the same texture.
async function preloadImages(){
 const names=Object.keys(images).filter(key=>!/^earth(Surface|Night|Cloud|Mobile)$/.test(key));
 const urls=mobile=>JSON.stringify(names.map(key=>mobile&&compact[key]||images[key]));
 const script=await build({stdin:{resolveDir:process.cwd(),contents:`
   import {handheld} from './src/handheld.js'
   for(const url of handheld?${urls(true)}.slice(0,4):${urls(false)}){
     const link=document.createElement('link');
     link.rel='preload';link.as='image';link.crossOrigin='anonymous';link.href=url
     document.head.appendChild(link)
   }`},bundle:true,minify:true,write:false,format:'iife',target:['es2020']});
 return '<script>'+script.outputFiles[0].text+'</script>';
}

async function compile(){
 for(const name of (await readdir('textures')).filter(n=>n.endsWith('.jpg')).sort()){
   const data=await readFile('textures/'+name);
   images[basename(name,'.jpg')]=web?await asset(name,data):'data:image/jpeg;base64,'+data.toString('base64');
 }
 // Downsampled sky and orbital scans are committed alongside the originals.
 // Both online and standalone builds select the variant before image decode.
 for(const name of (await readdir('textures/mobile')).filter(n=>n.endsWith('.jpg')).sort()){
   const key=basename(name,'.jpg');
   if(!images[key])throw Error('Mobile texture has no full-size source: '+name);
   const data=await readFile('textures/mobile/'+name);
   compact[key]=web?await asset('mobile_'+name,data):'data:image/jpeg;base64,'+data.toString('base64');
 }
 const result=await build({
   entryPoints:{pelican:'src/main.js'},plugins:[instanceLayout,files],metafile:true,
   bundle:true,minify:true,legalComments:'inline',write:false,outdir:'assets',
   loader:{'.bin':'binary','.m4a':'binary','.mp4':'binary'},
   format:web?'esm':'iife',splitting:web,target:['es2021']
 });
 let page=await readFile('src/page.html','utf8');
 for(const [mark,source] of [['/*EXPEDITION_STYLE*/','expedition.css'],['/*PLATEAU_STYLE*/','world/plateau.css'],['/*INTERIORS_STYLE*/','world/interiors.css'],['/*WATA_STYLE*/','wata.css'],['/*PHONE_STYLE*/','phone.css'],['/*CUSTODY_STYLE*/','custody.css'],['/*PICKUPS_STYLE*/','world/pickups.css'],['/*STREET_STYLE*/','world/takeover.css'],['/*WEAPONS_STYLE*/','world/weapon.css'],['/*RECOVERY_STYLE*/','recoveryFilm.css'],['/*PRACTICE_STYLE*/','world/practice.css'],['/*LAUNCHER_STYLE*/','launcher.css'],['/*PLAY_STYLE*/','playCenter.css'],['<!--LAUNCHER-->','launcher.html'],['<!--WATA_MARK-->','mark.svg'],['<!--GUIDE-->','expedition.html'],['<!--ATLAS-->','hangar.html']]){
   const contents=await readFile('src/'+source,'utf8');
   page=page.replace(mark,()=>contents);
 }
 const {version}=JSON.parse(await readFile('package.json','utf8'));
 const release=version.replace(/^(\d+\.\d+)\.0$/,'$1');
 const deck=[
   ['riders','上海 · 浦江','落日追风','67% 0%'],
   ['aviator','海风国际机场','下一站，云端','68% 7%'],
   ['marina','蔚蓝群岛 · 白帆港','追浪出海','69% 15%'],
   ['summit','青藏高原 · 珠峰北坡','日照金山','67% 11%'],
   ['coast','海风新城 · 滨海公路','海岸来信','70% 4%'],
   ['midnight','蔚蓝小镇 · 加油站','午夜出逃','72% 0%']
 ];
 const jpeg=async(name,path)=>{
   const data=await readFile(path);
   return web?asset(name,data):'data:image/jpeg;base64,'+data.toString('base64')
 };
 for(const [id,file] of [['storm','disaster-tornado'],['range','practice-gallery']]){
   page=page.replace('__POST_'+id+'__',await jpeg('play-'+id+'.jpg','previews/upgrade/'+file+'.jpg'))
 }
 const slides=[];
 for(const [art,place,title,focus] of deck){
   const url=await jpeg(art+'.jpg','artwork/'+art+'.jpg');
   const preview=await jpeg('postcard-'+art+'.jpg','artwork/previews/'+art+'.jpg');
   page=page.replaceAll('__ART_'+art+'__',()=>url);
   page=page.replace('__POST_'+art+'__',preview)
   slides.push('<button class="artPick" data-src="'+url+'" data-place="'+place+'" data-title="'+title+'" data-focus="'+focus+'" aria-label="'+title+'" title="'+title+'" aria-pressed="'+(!slides.length)+'"><img src="'+preview+'" alt="" decoding="async"></button>')
 }
 const notes=await readFile('CHANGELOG.md','utf8');
 const content=notes.split(/^## /m).slice(1).map(section=>{
   const [title,...lines]=section.trim().split(/\n+/);
   return '<section><h3>'+title+'</h3>'+lines.map(line=>{
     const safe=line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
     if(safe.startsWith('### '))return '<h4>'+safe.slice(4)+'</h4>';
     return safe.startsWith('- ')?'<p class="item">'+safe.slice(2)+'</p>':'<p>'+safe+'</p>'
   }).join('')+'</section>'
 }).join('');
 const launcher=await build({entryPoints:['src/launcher.js'],bundle:true,minify:true,write:false,format:'iife',target:['es2020']});
 page=page.replace('<!--SLIDES-->',()=>slides.join('')).replace('<!--NOTES-->',()=>content)
   .replaceAll('__RELEASE__',release).replaceAll('__SEMVER__',version)
   .replace('/*LAUNCH_SCRIPT*/',()=>launcher.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
 const gate=(await build({entryPoints:['src/audioStart.js'],bundle:true,minify:true,write:false,
   legalComments:'none',format:'iife',target:['es2020']})).outputFiles[0].text;
 page=page.replace('/*AUDIO_START*/',()=>gate.replace(/<\/script/gi,'<\\/script'));
 const ids=[...manifest.map(v=>v[0]),'bike','glide','opening'];
 const songs=[],seen=new Set();
 for(const id of ids){
   if(!scorebook[id])throw Error('Missing track title for '+id);
   const name=id+'.m4a',data=await readFile('sound/bgm/'+name);
   const hash=digest(data);
   if(!data.length||seen.has(hash))throw Error('Empty or duplicate track '+id);
   seen.add(hash);
   const tag='<script type="application/octet-stream" id="score-'+id+'"';
   songs.push(tag+(web?' data-url="'+await asset(name,data)+'">': '>'+data.toString('base64'))+'</script>');
 }
 if(songs.length!==Object.keys(scorebook).length)throw Error('Unused scorebook entry');
 const opening=songs.splice(ids.indexOf('opening'),1)[0];
 page=page.replace('<!--OPENING_CUE-->',()=>opening).replace('<!--SOUNDTRACK-->',()=>songs.join('\n'));
 // Set the generation before any ESM dependency reads preheatStore.buildId.
 const generation=id=>'globalThis.__TAILWIND_BUILD__='+JSON.stringify(id)+';\n';
 if(web){
   const {entry,id,preload,world}=await modules(result);
   const links=[
     ...preload.map(url=>'<link rel="modulepreload" href="'+url+'">'),
     '<link rel="modulepreload" href="'+world+'" id="wataWorld">',
     await preloadImages()
   ].join('\n');
   const html=page.replace('</head>',links+'\n</head>')
     .replace('<script>/*APP*/</script>',`<script>${generation(id)}</script>\n<script type="module" src="${entry}" onerror="document.getElementById('bootHeading').textContent='下载中断，请刷新重试'"></script>`);
   await Promise.all([writeFile(join(output,'index.html'),html),writeFile(join(output,'index.html.gz'),gzipSync(html,{level:9}))]);
   console.log(destination,ids.length+' cues',id);
 }else{
   const code=result.outputFiles[0].text;
   const app=await credits(result.metafile.inputs)+generation(digest(code))+code;
   const html=page.replace('/*APP*/',()=>app.replace(/<\/script/gi,'<\\/script'));
   for(const name of ['WATA6.html'])await writeFile(name,html);
 }
}

// Build into a sibling directory. Leave the previous release intact on a
// failed compile, and never mix old immutable chunks into a new release.
async function website(){
 const parent=dirname(destination);
 await mkdir(parent,{recursive:true});
 const previous=await readdir(destination).catch(e=>{if(e.code!=='ENOENT')throw e;return null});
 if(previous?.length){
   const ours=previous.every(f=>['index.html','index.html.gz','assets','plateau-data','.DS_Store'].includes(f))
     &&previous.includes('index.html')&&/<title>(?:鹈鹕世界|WATG6|WATA6)/.test(await readFile(join(destination,'index.html'),'utf8'));
   if(!ours)throw Error('Refusing to replace unrelated directory '+destination);
 }
 const staging=await mkdtemp(join(parent,'.pelican-build-'));
 const backup=join(staging,'old');
 output=join(staging,'new');
 try{
   await mkdir(join(output,'assets'),{recursive:true});
   await compile();
   await cp('plateau-data',join(output,'plateau-data'),{recursive:true});
 }catch(error){
   await rm(staging,{recursive:true,force:true});
   throw error;
 }
 if(previous)await rename(destination,backup);
 try{await rename(output,destination)}
 catch(error){
   if(previous)await rename(backup,destination);
   throw error;
 }
 await rm(staging,{recursive:true,force:true});
}
if(web)await website();
else await compile();
