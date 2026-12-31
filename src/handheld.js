// Includes iPadOS in desktop UA mode and app browsers with an external pointer.
const nav=globalThis.navigator
export const ios=/iPhone|iPad|iPod|EdgiOS/i.test(nav?.userAgent||'')||
 (nav?.platform==='MacIntel'&&nav.maxTouchPoints>1)
export const handheld=ios||/Android|Mobile/i.test(nav?.userAgent||'')||
 !!globalThis.matchMedia?.('(pointer: coarse)').matches
