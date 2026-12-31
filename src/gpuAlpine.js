import {MeshStandardNodeMaterial} from 'three/webgpu'
import {wgslFn,specularColor,specularF90,attribute,normalWorldGeometry,cameraPosition,cameraViewMatrix,vec4,vec3,uv,positionWorld,uniform,texture,sampler} from 'three/tsl'
import {alpineKernel} from './world/alpineSurface.js'
const face=wgslFn(alpineKernel(true))
export function alpineGPU(field,scan,folds,climate){
 const mat=new MeshStandardNodeMaterial({roughness:.93})
 const result=face(positionWorld,cameraPosition,normalWorldGeometry,uv(),attribute('alpine','vec4'),uniform(climate),
   uniform(surfaceSun),uniform(surfaceFlux),uniform(surfaceAir).x,
   texture(field),sampler(field),texture(scan),sampler(scan),texture(folds),sampler(folds)).toVar()
 mat.colorNode=result[0].xyz
 mat.roughnessNode=result[1].w
 mat.setupSpecular=()=>{
   specularColor.assign(vec3(result[0].w.mul(.04)))
   specularF90.assign(result[0].w)
 }
 mat.normalNode=cameraViewMatrix.mul(vec4(result[1].xyz,0)).xyz.normalize()
 mat.emissiveNode=result[2].xyz
 return mat
}

import {MeshLambertNodeMaterial} from 'three/webgpu'
import {diffuseColor,materialEmissive} from 'three/tsl'
import {leafKernel,surfaceSun,surfaceFlux,surfaceAir} from './surfaceLight.js'
const lamina=wgslFn(leafKernel(true))
alpineGPU.leafMaterial=(options,matte)=>{
 const m=matte?new MeshLambertNodeMaterial(options):new MeshStandardNodeMaterial(options)
 const side=lamina(diffuseColor.rgb,normalWorldGeometry,cameraPosition.sub(positionWorld).normalize(),
   uniform(surfaceSun),uniform(surfaceFlux),uniform(surfaceAir))
 m.emissiveNode=materialEmissive.add(side)
 return m
}
