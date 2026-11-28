// Connection test only. Never accepts user-submitted images or publishes posts.
// Run from the Supabase Dashboard with the service_role authorization.
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAzUlEQVR4nO2ZwQqDMBAFm9L/Lv3yeBUluollh4WZq1nZycNoYuu9vyrzpht4igI0CtAoQPMZXWht/aaZr5byCShAowCNAjQK0ChAowCNAjQK0ChAM9wTVzkyLZ+AAjQK0AxXoRza73gA2L9zy1+jfjGdW98T1wAErlvfE9HIfgbi3QcHpwpMdR8sKb8K5QksTH+k0ARiLE//bbkJ0ChAo0CM2W/MeLkJhFkO4brQBGZYCOG2JDuBKYfIYLeUzyi8qf8XrkI0CtAoQFNeYAOWnD1tJERBOQAAAABJRU5ErkJggg==";
function json(body, status=200) {
 return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
Deno.serve(async (req) => {
 if(req.method!=="POST")return json({ok:false,error:"method_not_allowed"},405);
 const role=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!role||req.headers.get("Authorization")!=="Bearer "+role)return json({ok:false,error:"forbidden"},403);
 const key=Deno.env.get("OPENAI_API_KEY");
 if(!key)return json({ok:false,error:"missing_openai_key"},503);
 try{
  const response=await fetch("https://api.openai.com/v1/moderations",{
   method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({model:"omni-moderation-latest",input:[{type:"image_url",image_url:{url:image}}]}),
   signal:AbortSignal.timeout(20000)
  });
  if(!response.ok)return json({ok:false,openai_status:response.status},502);
  const result=await response.json();
  const flagged=result.results?.[0]?.flagged;
  if(typeof flagged!=="boolean")return json({ok:false,error:"unexpected_response"},502);
  return json({ok:true,model:result.model,flagged,auto_publish_enabled:false,test:"fixed_safe_image_only"});
 }catch{return json({ok:false,error:"connection_failed"},502)}
});
