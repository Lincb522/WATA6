// Keep the WebGPU renderer and TSL graph out of WebGL-only sessions.
// The caller owns feature detection, initialization errors and GL recovery.
export async function gpuStage(canvas) {
  const renderer = await import('./gpuStage.js');
  return renderer.gpuStage(canvas);
}
