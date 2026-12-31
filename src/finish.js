import * as T from 'three'
import {reliefMap} from './surfaceDetail.js'

// All fleet vehicles share three small linear PBR maps. Relief, roughness
// and metal coverage use R/G/B respectively. Mip filtering removes sparkle
// when a model becomes small in an aerial shot.
const surfaces = new Map()
const treated = new WeakSet()
function surface(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind)
  const n = 256, data = new Uint8ClampedArray(n * n * 4)
  let state = 841927
  const noise = () => ((state = Math.imul(1664525, state) + 1013904223 | 0) >>> 0) / 4294967296
  const {sin, cos, PI} = Math
  const alloy = kind === 'alloy', rubber = kind === 'rubber'
  const lathe = Float32Array.from({length:n}, () => noise() - .5)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = 2 * PI * x / n, b = 2 * PI * y / n
    const pore = noise() - .5, grain = noise() - .5
    const haze = sin(3*a + 2*b + cos(5*b)) * cos(5*a - 4*b) + .4*sin(9*b - 7*a)
    const wave = .53*sin(21*a - 9*b + 2*sin(14*b)) + .41*cos(17*b + 16*a + sin(5*a))
    // Machining lines on the brightwork, orange peel on sprayed enamel,
    // and a coarser stipple on tyres, padded grips and upholstery.
    const lines = alloy ? lathe[(y + Math.round(1.4 * sin(a) + sin(3*a + b))) & 255] : 0
    const fleck = !rubber && pore > .454 && grain > .24 ? 1 : 0
    const i = 4 * (n*y+x)
    data[i] = 127 + 12*wave + 8*haze + 69*lines + (rubber ? 97 : 54)*grain + 29*fleck
    data[i+1] = 232 + 10*haze + 8*wave + 37*lines + 24*pore - 56*fleck
    data[i+2] = 247 + 5*haze + 13*lines + 9*grain
    data[i+3] = 255
  }
  // Tapered abrasions on polished and painted surfaces follow their stock.
  if (!rubber) for (let i=0; i<(alloy ? 116 : 36); i++) {
    const x = Math.floor(noise()*n), y = Math.floor(noise()*n)
    const slope = (noise()-.5)*(alloy ? .078 : .7), length = 5+Math.floor(noise()*48)
    for (let j=0; j<length; j++) {
      const index = 4 * ((((y+Math.round(slope*j))&255)*n)+((x+j)&255))
      const cut = sin(j*PI/length)
      data[index] -= 47*cut
      data[index+1] += 24*cut
      data[index+2] -= (alloy ? 13 : 24)*cut
    }
  }
  const texture = new T.DataTexture(new Uint8Array(data.buffer), n, n, T.RGBAFormat)
  texture.name = 'Bodywork · ' + kind
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  surfaces.set(kind, texture)
  return texture
}

// Merged workshops without UVs use a continuous, oblique projection in
// local metres. No seams at mesh boundaries, and grain moves with the part.
function coordinates(geometry) {
  if (geometry.hasAttribute('uv')) return
  const p = geometry.getAttribute('position')
  const uv = new Float32Array(2*p.count)
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    uv[2*i] = 1.82*x + .54*y - 1.37*z
    uv[2*i+1] = .23*x + 2.32*y + 1.09*z
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
}

export function finish(root) {
  root.traverse(o => {
    const m = o.material, geometry = o.geometry
    // Keep authored maps, illuminated instruments, glass,
    // plumes and transparent action effects unmodified. Never clone a shared
    // material, since the driving code animates its light and wetness values.
    if (!o.isMesh || !m?.isMeshStandardMaterial || m.isNodeMaterial ||
        !geometry?.hasAttribute('position') || m.transparent || m.opacity !== 1 ||
        m.alphaTest > 0 || m.transmission > 0 || m.userData.cycleFinish === 'glass' ||
        m.emissive.r + m.emissive.g + m.emissive.b > 0 || m.roughness < .18) return
    if (treated.has(m)) {
      coordinates(geometry)
      return
    }
    if (Object.values(m).some(value => value?.isTexture)) return
    const kind = m.metalness > .58 ? 'alloy' : m.roughness > .465 ? 'rubber' : 'enamel'
    const map = surface(kind)
    coordinates(geometry)
    m.roughnessMap = map
    m.normalMap = reliefMap(map)
    m.normalScale.setScalar(kind === 'rubber' ? .267 : kind === 'alloy' ? .125 : .078)
    if (m.metalness > .12) m.metalnessMap = map
    if (m.isMeshPhysicalMaterial && m.clearcoat > 0) m.clearcoatRoughnessMap = map
    m.needsUpdate = true
    treated.add(m)
  })
  return root
}
