// Connection test only. Never accepts user-submitted images or publishes posts.
// Run from the Supabase Dashboard with the dedicated x-art-test-key header.
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAA90lEQVR4nO2awRGCMBRExbE0acUaKIEabAV7izcORBT+Li5/su+YMGHf5GeSMHSllEtmruoAKBZQYwE1FlBzW+voh9c/c/xkGu8f29PPgAXUWECNBdRYQI0F1KyehUCmx7Bo6Z/jES8iC9S56y6uCbOEvqQPPLYRmsCuWEQHjkAgEMuBIBCOQnFABcAQuEP6faBtAUoRg4O0PQNnwAJq2hagnCvBQdqegTOACoAFgBchYQbCIShLiFNCgSisiyVtDewKRLwWMxfxxljcSz35q8QcLutnlZmD4tY0vw/IsYAaC6ixgBoLqEkv0Pm/UTEWUGMBNRZQ8wZLTjrqbafUQgAAAABJRU5ErkJggg==";
function json(body, status=200) {
 return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
Deno.serve(async (req) => {
 if(req.method!=="POST")return json({ok:false,error:"method_not_allowed"},405);
 const secret=Deno.env.get("ART_TEST_KEY");
 if(!secret||secret.length<24)return json({ok:false,error:"test_key_not_configured"},503);
 const supplied=req.headers.get("x-art-test-key")||"";
 if(supplied.length!==secret.length)return json({ok:false,error:"test_key_mismatch"},403);
 let diff=0;for(let i=0;i<secret.length;i++)diff|=secret.charCodeAt(i)^supplied.charCodeAt(i);
 if(diff!==0)return json({ok:false,error:"test_key_mismatch"},403);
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
