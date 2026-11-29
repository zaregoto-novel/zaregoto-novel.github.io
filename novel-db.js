"use strict";
// Small REST client for this site's fixed RPC/auth operations. No external SDK.
window.NovelDB=Object.freeze({createClient(url,key,options={}){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error("公開接続設定が不正です");
 const ownerPosting=options.auth?.ownerPosting===true;
 const persist=!ownerPosting&&options.auth?.persistSession!==false;
 const storageKey="novel-community-session-v1:"+url;
 let current=null,refreshing=null;
 function valid(s){return !!(s&&typeof s.access_token==="string"&&typeof s.refresh_token==="string"&&Number.isFinite(s.expires_at))}
 function getStored(){try{const s=JSON.parse(localStorage.getItem(storageKey)||"null");return valid(s)?s:null}catch{return null}}
 if(persist)current=getStored();
 function ownerSession(){try{const s=JSON.parse(sessionStorage.getItem("novel-owner-posting-v1")||"null");return s&&typeof s.access_token==="string"&&Number.isFinite(s.expires_at)&&s.expires_at>Math.floor(Date.now()/1000)+30?s:null}catch{return null}}
 function save(s){current=valid(s)?s:null;if(persist)try{if(current)localStorage.setItem(storageKey,JSON.stringify(current));else localStorage.removeItem(storageKey)}catch{}}
 async function request(path,body,bearer,method="POST"){
  try{
   const headers={apikey:key,"Content-Type":"application/json"};
   if(bearer)headers.Authorization="Bearer "+bearer;
   const r=await fetch(url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
   const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
   if(!r.ok)return {data:null,error:{message:"HTTP "+r.status,code:typeof data?.code==="string"?data.code:typeof data?.error_code==="string"?data.error_code:"http_error",status:r.status}};
   return {data,error:null};
  }catch{return {data:null,error:{message:"Supabaseへの通信に失敗しました",code:"network_error"}}}
 }
 function sessionFrom(data){if(!data||typeof data.access_token!=="string"||typeof data.refresh_token!=="string")return null;const s={access_token:data.access_token,refresh_token:data.refresh_token,expires_at:Number(data.expires_at)||Math.floor(Date.now()/1000)+Number(data.expires_in||3600)};return valid(s)?s:null}
 async function authRequest(path,body){const r=await request(path,body);if(r.error)return {data:{session:null},error:r.error};const s=sessionFrom(r.data);if(!s)return {data:{session:null},error:{code:"missing_session",message:"認証セッションがありません"}};save(s);return {data:{session:s},error:null}}
 async function ensure(){
  if(ownerPosting)return {data:{session:ownerSession()},error:null};
  if(refreshing)return refreshing;
  async function work(){
   if(persist){const latest=getStored();if(latest)current=latest}
   if(!current||current.expires_at>Math.floor(Date.now()/1000)+60)return {data:{session:current},error:null};
   const r=await request("/auth/v1/token?grant_type=refresh_token",{refresh_token:current.refresh_token});
   if(r.error){if(r.error.status===400||r.error.status===401||r.error.status===403)save(null);return {data:{session:null},error:r.error}}
   const s=sessionFrom(r.data);save(s);return {data:{session:s},error:s?null:{code:"missing_session",message:"再認証してください"}};
  }
  refreshing=(persist&&navigator.locks?.request?navigator.locks.request(storageKey,work):work()).finally(()=>{refreshing=null});return refreshing;
 }
 const allowed=new Set(["survey_results","survey_my_votes","survey_vote","community_status","community_list","community_post","community_is_moderator","community_set_enabled","community_moderation_list","community_moderate","community_guestbook_ready","community_ai_presence","community_ai_claim","community_chat_join","community_chat_heartbeat","community_chat_leave","community_chat_roster"]);
 return {
  auth:{
   getSession:ensure,
   signInAnonymously({options}={}){if(!persist||!options?.captchaToken)return Promise.resolve({data:{session:null},error:{code:"captcha_required"}});return authRequest("/auth/v1/signup",{data:{},gotrue_meta_security:{captcha_token:options.captchaToken}})},
   signInWithPassword({email,password,options}){if(ownerPosting||persist||!options?.captchaToken)return Promise.resolve({data:{session:null},error:{code:"captcha_required"}});return authRequest("/auth/v1/token?grant_type=password",{email,password,gotrue_meta_security:{captcha_token:options.captchaToken}})},
   async signOut(){if(ownerPosting){const token=ownerSession()?.access_token;try{sessionStorage.removeItem("novel-owner-posting-v1")}catch{};if(token)return request("/auth/v1/logout?scope=local",undefined,token);return {error:null}}const token=current?.access_token;save(null);if(token)return request("/auth/v1/logout?scope=local",undefined,token);return {error:null}}
  },
  async rpc(name,args={}){if(!allowed.has(name))return {data:null,error:{code:"unknown_rpc"}};const s=await ensure();if(s.error)return {data:null,error:s.error};return request("/rest/v1/rpc/"+name,args,s.data.session?.access_token)}
 };
}});
