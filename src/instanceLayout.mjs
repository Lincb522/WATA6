// Only change the instancing strategy in the bundled WebGPU renderer. The
// pinned Three build gives every small matrix UBO a distinct WGSL declaration
// (including a unique node id). Panning into a port then needs hundreds of
// render pipelines. Use Three's existing four-attribute path for all meshes.
// Instance counts, transforms and colors stay unchanged. The upload hooks
// use the existing renderer caches, including their disposal listeners. They
// never submit a draw or alter any active render target.
import {readFile} from 'node:fs/promises'
export const instanceLayout={
 name:'shared-instance-layout',
 setup(build){
   build.onLoad({filter:/\/three\/build\/three\.module\.js$/},async({path})=>{
     const source=await readFile(path,'utf8')
     const anchor='objects = new WebGLObjects( _gl, geometries, attributes, info );'
     if(source.split(anchor).length!==2)throw new Error('Review WebGL geometry cache hook')
     const hook=`
       _this.stageGeometry = geometry => {
         geometries.get(null,geometry);
         geometries.update(geometry);
         // Element arrays are VAO state. Use the default VAO for uploads.
         if(geometry.index){
           bindingStates.reset();
           attributes.update(geometry.index,_gl.ELEMENT_ARRAY_BUFFER);
         }
       };
     `
     // Observe the resources Three actually submits, including the shadow
     // pass, rather than walking every (often invisible) child on every frame.
     let contents=source.replace(anchor,anchor+hook)
     for(const [needle,line] of [
       ['const buffergeometry = geometries.get( object, geometry );',
        'if(info.trackUpload){info.trackUpload(geometry);if(object.isInstancedMesh)info.trackUpload(object)}'],
       ['function setTexture2D( texture, slot ) {',
        'if(info.trackUpload && !texture.isRenderTargetTexture && !texture.isExternalTexture && !texture.isVideoTexture && !texture.isDepthTexture && texture.image)info.trackUpload(texture);'],
       ['geometries.get(null,geometry);','info.trackUpload?.(geometry);']
     ]){
       if(contents.split(needle).length!==2)throw Error('Review WebGL residency hook: '+needle)
       contents=contents.replace(needle,needle+'\n'+line)
     }
     return {contents,loader:'js'}
   })
   build.onLoad({filter:/\/three\/build\/three\.webgpu\.js$/},async({path})=>{
     const source=await readFile(path,'utf8')
     const condition='if ( count <= 1000 )'
     const start=source.indexOf(condition)
     if(start<0||source.lastIndexOf(condition)!==start||!source.slice(start,start+320).includes('instanceMatrix.array')){
       throw new Error('Review Three InstanceNode buffer selection for this version')
     }
     const anchor='this._geometries = new Geometries( this._attributes, this.info );'
     if(source.split(anchor).length!==2)throw new Error('Review WebGPU geometry cache hook')
     const hook=`
       this.stageGeometry = geometry => {
         const record={geometry,material:{wireframe:false},getAttributes:()=>Object.values(geometry.attributes)};
         if(!this._geometries.has(record))this._geometries.updateForRender(record);
       };
     `
     // A player can enter a region while its native pipeline is still being
     // compiled. r180 assumes nobody will use the handle until compileAsync
     // resolves. Supply it on demand on that one race; normal draws then
     // use the plain value and no longer retain the descriptor or closure.
     const asyncCall='device.createRenderPipelineAsync( pipelineDescriptor ).then( pipeline => {'
     const begin=source.indexOf(asyncCall)
     const end=source.indexOf('promises.push( p );',begin)
     if(begin<0||end<begin||end-begin>250)throw new Error('Review pipeline completion')
     const pending=source.slice(source.lastIndexOf('const p = new Promise',begin),end)
     const complete=`
        let installed=false;
        const install=handle=>{
          if(!installed){
            Object.defineProperty(pipelineData,'pipeline',{value:handle,configurable:true,writable:true});
            installed=true;
          }
          return handle;
        };
        Object.defineProperty(pipelineData,'pipeline',{configurable:true,get(){
          return install(device.createRenderPipeline(pipelineDescriptor));
        }});
        const p=device.createRenderPipelineAsync(pipelineDescriptor).then(install);
     `
     // r180 normally captures the first mesh's instance arrays in its TSL
     // graph, and appends its UUID to the program key. Keep the graph shared
     // for equal vertex layouts and resolve these two inputs per draw object.
     // Each owner still has its own transform stream, colour and update flags.
     const fields=[
       // The lighting graph sorts lights by ID later. Use the same order
       // before hashing as well, including on the first reflected frame.
       ['this._lights = lights;', 'this._lights = sortLights( lights );'],
       ['class InstancedMeshNode extends InstanceNode {', `
         const transformStreams=new WeakMap();
         function transformColumn(source,offset){
           let columns=transformStreams.get(source);
           if(!columns){
             const data=new InstancedInterleavedBuffer(source.array,16,1);
             data.setUsage(source.usage);
             Object.defineProperty(data,'version',{get:()=>source.version});
             columns=[0,4,8,12].map(i=>{
               const attr=new InterleavedBufferAttribute(data,4,i);
               attr.isInstancedBufferAttribute=true;
               return attr;
             });
             transformStreams.set(source,columns);
           }
           return columns[offset/4];
         }
         class InstancedMeshNode extends InstanceNode {`],
       ['const buffer = new InstancedInterleavedBuffer( instanceMatrix.array, 16, 1 );',
        'const buffer = new InstancedInterleavedBuffer( instanceMatrix.array, 16, 1 ); if(this.instancedMesh)buffer.twTransform=true;'],
       ['this.bufferColor = buffer;', 'this.bufferColor = buffer; if(this.instancedMesh)buffer.twColor=true;'],
       ['attribute = nodeAttribute.node.attribute;',`attribute = nodeAttribute.node.attribute;
         if(attribute.data?.twTransform)attribute=transformColumn(this.object.instanceMatrix,attribute.offset);
         if(attribute.twColor)attribute=this.object.instanceColor;`],
       ["cacheKey += object.uuid + ',';",`cacheKey += (object.isInstancedMesh && !object.morphTexture && object.instanceMatrix?.isInstancedBufferAttribute
         ? 'tw-stream-'+(object.instanceColor?'rgb':'none') : object.uuid) + ',';`]
     ]
     let patched=source
     for(const [pattern,replacement] of fields){
       if(patched.split(pattern).length!==2)throw new Error('Check instance attribute layout: '+pattern)
       patched=patched.replace(pattern,replacement)
     }
     return {contents:patched.replace(condition,'if ( false )').replace(anchor,anchor+hook)
       .replace(pending,complete),loader:'js'}
   })
 }
}
