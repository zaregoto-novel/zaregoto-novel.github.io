"use strict";
// Local image screening. All inference happens in this worker; no image upload to a classifier API.
// This is only a first-pass check; database-side moderator approval remains mandatory.
let modelPromise;
function verdict(predictions){
 const classes=["Drawing","Neutral","Hentai","Porn","Sexy"];
 const scores=new Map();
 if(!Array.isArray(predictions))throw Error("Invalid model output");
 for(const p of predictions){
  if(!classes.includes(p.className)||scores.has(p.className)||!Number.isFinite(p.probability)||p.probability<0||p.probability>1)throw Error("Invalid model output");
  scores.set(p.className,p.probability);
 }
 if(scores.size!==classes.length||Math.abs([...scores.values()].reduce((a,b)=>a+b,0)-1)>0.03)throw Error("Incomplete model output");
 return scores.get("Porn")+scores.get("Hentai")+scores.get("Sexy")>=0.35;
}
async function getModel(){
 if(!modelPromise)modelPromise=(async()=>{
  const nsfw=await import("https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/+esm");
  const load=nsfw.load||nsfw.default?.load;
  if(typeof load!=="function")throw Error("Model library unavailable");
  return await load("MobileNetV2");
 })();
 return modelPromise;
}
self.onmessage=async e=>{
 try{
  const pixels=e.data;
  if(!(pixels instanceof ImageData)||pixels.width<1||pixels.height<1||pixels.width*pixels.height>1440000)throw Error("Invalid image");
  const model=await getModel();
  const predictions=await model.classify(pixels,5);
  self.postMessage({ok:true,blocked:verdict(predictions)});
 }catch{self.postMessage({ok:false})}
};
