// Visual dimensions match the rendered hulls. Drag in the flight model
// continues to use the total effective area of each deployed canopy group.
export const suspension={
 // [number, deployed radius, tether, spread, azimuth of first riser]
 rocket:[1,14.5,28.2,.07,0],
 capsule:[3,4.89,12.87,6.43,.43],
 probe:[1,4.28,10.6,.12,1.16],
 sailship:[2,3.46,12.53,4.46,-.36]
}
// Entry and final camera bearings; elevation, visible bow shock width,
// wake length relative to hull and stagnation area flattening.
export const profiles={
 rocket:      [-1.11,-2.58,.22,.69,1,.94],
 starship:    [-2.14,-2.58,.23,.246,1.25,.68],
 shuttle:     [ -.8,-1.12,.17,.535,1.21,.62],
 interceptor: [-2.38,-2.11,.12,.349,1.52,.49],
 probe:       [ -.49,-.42,.31,.24,.68,.83],
 sailship:    [ -1.9,-2.38,.15,.218,.94,.84],
 capsule:     [-1.48,-.75,.13,.38,.96,1],
 starliner:   [-2.46,-2.26,.18,.357,1.14,.92],
 saucer:      [ -.27,-.93,.45,.535,.79,.55]
}
