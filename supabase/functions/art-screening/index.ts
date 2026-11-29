// Authenticated, one attempt per stored post; no public approval in this stage.
// The request contains only a post ID. Never log image, text, tokens or API responses.
const origin="https://zaregoto-novel.github.io";
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
function json(body,status=200){return Response.json(body,{status,headers:cors})}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return json({ok:false},405);
 if(req.headers.get("origin")!==origin)return json({ok:false},403);
 const url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),key=Deno.env.get("OPENAI_API_KEY");
 const bearer=req.headers.get("authorization")||"";
 if(!url||!service||!key)return json({ok:false},503);
 if(!/^Bearer [A-Za-z0-9_.-]+$/.test(bearer))return json({ok:false},401);
 let claimed=false,id;
 async function rpc(name,args){
  const r=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("rpc_failed");return await r.json();
 }
 try{
  const auth=await fetch(url+"/auth/v1/user",{headers:{apikey:service,Authorization:bearer},signal:AbortSignal.timeout(8000)});
  if(!auth.ok)return json({ok:false},401);
  const user=await auth.json();
  if(!/^[0-9a-f-]{36}$/i.test(user.id||""))return json({ok:false},401);
  const raw=await req.text();if(raw.length>128)return json({ok:false},400);
  id=JSON.parse(raw).id;if(!Number.isSafeInteger(id)||id<1)return json({ok:false},400);
  const rows=await rpc("community_art_claim",{p_id:id,p_owner:user.id});
  if(!Array.isArray(rows)||rows.length!==1)return json({ok:false,error:"not_eligible"},409);
  claimed=true;
  const p=rows[0];
  const r=await fetch("https://api.openai.com/v1/moderations",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"omni-moderation-latest",input:[{type:"text",text:[p.subject,p.body].join("\n")},{type:"image_url",image_url:{url:p.image_data}}]}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error("moderation_failed");
  const d=await r.json(),m=d.results?.[0];
  if(typeof m?.flagged!=="boolean"||typeof m.categories?.["sexual/minors"]!=="boolean")throw Error("invalid_moderation");
  const result=m.categories["sexual/minors"]?"child_risk":m.flagged?"review":"clear";
  if(await rpc("community_art_record",{p_id:id,p_result:result})!==true)throw Error("record_failed");
  return json({ok:true,status:result==="child_risk"?"unavailable":"pending_review"});
 }catch{
  if(claimed)try{await rpc("community_art_record",{p_id:id,p_result:"error"})}catch{}
  return json({ok:false,error:"scan_incomplete"},502);
 }
});
