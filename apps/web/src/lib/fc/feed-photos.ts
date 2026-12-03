import { photoCheckDecision, type FeedPhoto } from '@4core/core/feed';
// Browser-only, lazy model loading. Neither originals nor pixels leave this device.
let checker: Promise<unknown> | null = null;
const labels=['a safe clothed person exercising at a gym','safe gym equipment or a park landscape','explicit nudity or sexual content','graphic violence blood weapons or an injury'];
export async function stripPhotoMetadata(file:File):Promise<string>{
 if(import.meta.env.SSR||typeof window==='undefined')throw new Error('Photo check is only available in the browser.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('Choose a JPG, PNG or WebP under 12 MB.');
 const bmp=await createImageBitmap(file);const canvas=document.createElement('canvas');const scale=Math.min(1,960/Math.max(bmp.width,bmp.height));canvas.width=Math.max(1,Math.round(bmp.width*scale));canvas.height=Math.max(1,Math.round(bmp.height*scale));const ctx=canvas.getContext('2d');if(!ctx){bmp.close();throw new Error('Could not read this photo.');}ctx.drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close();return canvas.toDataURL('image/jpeg',.78);
}
export async function checkFeedPhoto(file:File):Promise<FeedPhoto>{
 if(import.meta.env.SSR||typeof window==='undefined')throw new Error('Photo check is only available in the browser.');
 const src=await stripPhotoMetadata(file);
 try {
  if(!checker)checker=(async()=>{const {pipeline,env}=await import('@huggingface/transformers');env.allowLocalModels=false;return pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{dtype:'q8',device:'wasm'});})();
  const classifier=await checker as (image:string,labels:string[])=>Promise<Array<{label:string;score:number}>>;
  const results=await classifier(src,labels);const score=(label:string)=>results.find(r=>r.label===label)?.score??0;
  const decision=photoCheckDecision({safe:score(labels[0]??'')+score(labels[1]??''),nudity:score(labels[2]??''),violence:score(labels[3]??'')});
  if(!decision.ok)throw new Error(decision.reason);
  return {src,checked:true,alt:'Workout photo'};
 } catch(error){checker=null;throw new Error(error instanceof Error&&error.message.includes('safety check')?error.message:'Photo check unavailable. This photo has not been added.');}
}
