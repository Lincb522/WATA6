// Standalone builds embed Uint8Arrays. Website assets have immutable URLs.
export async function readAsset(value) {
  if (typeof value !== 'string') return value.slice().buffer;
  const response = await fetch(value);
  if (!response.ok) throw new Error(value + ' HTTP ' + response.status);
  return response.arrayBuffer();
}

// Older web views use callbacks, while newer decoders also return a Promise.
export function decodeClip(ctx,bytes){
 return new Promise((resolve,reject)=>{
   const job=ctx.decodeAudioData(bytes,resolve,reject);
   if(job?.then)job.then(resolve,reject);
 });
}
