import assert from 'node:assert/strict'
import * as T from 'three'
import {bathymetry,shelfDepth} from '../src/world/bathymetry.js'
import {reefRelief} from '../src/reefRelief.js'
import {createWater} from '../src/water.js'

// Exercise the real chart rasterizer and the substrate drawn by both APIs.
// A partially submerged test island overlaps a lagoon in front of the port.
const group=new T.Group()
const shore=new T.PlaneGeometry(32,32).rotateX(-Math.PI/2)
shore.translate(-126,-11,100)
const island=new T.Mesh(shore)
island.name='Limestone shelf'
group.add(island)
const chart=bathymetry(group),bed=group.children.find(o=>o!==island)
const {width,data}=chart.image
function cell(x,z){
 const k=(Math.floor((x+3584)/4)+width*Math.floor((z+2880)/4))*4
 return Array.from(data.slice(k,k+4))
}
assert.deepEqual(cell(0,980),[255,0,255,0])
assert.deepEqual(cell(-126,100),[11,0,8,255])
assert.equal(bed.material.map,reefRelief())
assert.equal(bed.material.map.wrapS,T.RepeatWrapping)
assert.equal(bed.material.map.wrapT,T.RepeatWrapping)
assert.equal(bed.geometry.getIndex().array.constructor,Uint16Array)
bed.geometry.computeBoundingBox()
assert(bed.geometry.boundingBox.max.y < -12,'The shelf should remain below the waves')
const ray=new T.Raycaster()
for(const [x,z] of [[-641,305],[-160,105],[530,428],[1700,258]]){
 const [coast,land,depth,alpha]=cell(x,z)
 assert.deepEqual([coast,land,alpha],[255,0,255],'Only the optical depth changes over the reef')
 const X=4*Math.floor(x/4)+2,Z=4*Math.floor(z/4)+2
 ray.set(new T.Vector3(X,-10,Z),new T.Vector3(0,-1,0))
 const hit=ray.intersectObject(bed)[0]
 assert(hit,'The chart needs a front-facing receiver under each transparent lagoon')
 assert(hit.normal&&hit.normal.y>.5,'Reef lighting needs a valid interpolated shoal normal')
 assert(Math.abs(hit.distance-depth*32/255)<.07)
 assert(Math.abs(hit.distance-shelfDepth(X,Z))<.5)
}
assert(cell(530,396)[2]>205,'The submarine needs an open dive channel')

// A switch from ship to rider must clear the keel uniform and ray chart.
const scene=new T.Scene()
const {water}=createWater(scene,new T.DataTexture(),{map:new T.Texture(),matrix:new T.Matrix4()},{})
scene.userData.soundings=chart
const effect=water.userData.effects,uniforms=water.material.uniforms
effect(new T.Vector3(-160,-10,105),.5,null,3,-1.57,true,1500,[6.5,1.54,2.23])
assert.deepEqual(uniforms.hullSize.value.toArray(),[6.5,2.23])
assert.equal(uniforms.bay.value,chart)
effect(new T.Vector3(),0,null,0)
assert.deepEqual(uniforms.hullSize.value.toArray(),[0,0])
assert.equal(uniforms.islands.value,0)
assert.notEqual(uniforms.bay.value,chart)
console.log('PASS · submerged terraces, chart agreement, open dive channel and boat/ride switch')
