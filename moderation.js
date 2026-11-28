"use strict";
(async()=>{
const $=id=>document.getElementById(id),cfg=window.COMMUNITY_CONFIG||{},status=$("status"),form=$("login"),tools=$("tools"),posts=$("posts");
form.addEventListener("submit",e=>e.preventDefault());
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url||"")||!cfg.key||!cfg.turnstileSiteKey)return;
const say=s=>status.textContent=s;
async function loadSupabase(){if(typeof window.NovelDB?.createClient!=="function")throw Error("サイト内接続プログラムが読み込まれていません");return window.NovelDB}
let turnstileLoading;
function loadTurnstile(){
 if(turnstileLoading)return turnstileLoading;
 turnstileLoading=new Promise((resolve,reject)=>{
  const s=document.createElement("script");
  let finished=false;
  const finish=(error)=>{
   if(finished)return;
   finished=true;clearTimeout(timer);
   if(error){s.remove();reject(error)}
   else resolve();
  };
  const timer=setTimeout(()=>finish(new Error("Cloudflare認証の準備がタイムアウトしました")),25000);
  // Cloudflare invokes this callback after the explicit-render API is ready.
  // Do not call turnstile.ready() on a dynamically loaded asynchronous script.
  window.novelTurnstileLoaded=()=>{
   if(typeof window.turnstile?.render!=="function")finish(new Error("Turnstileの描画機能が利用できません"));
   else finish(null);
  };
  s.onerror=()=>finish(new Error("Cloudflare認証プログラムの通信に失敗しました"));
  s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=novelTurnstileLoaded";
  s.async=true;
  document.head.append(s);
 });
 return turnstileLoading;
}
function captchaError(code){return "CAPTCHA認証エラー ("+String(code||"不明")+")。"+(String(code)==="110200"?"Cloudflareで zaregoto-novel.github.io が許可されているか確認してください。":"再読み込みしても続く場合はエラー番号をお知らせください。")}

const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
let stage="初期化",db,token="",widget,logged=false,busy=false,generation=0,switchBusy=false;
const setEnabled=()=>{$("signin").disabled=busy||!token};
async function check(){const r=await db.rpc("community_is_moderator");return !r.error&&r.data===true}
function showLogin(){logged=false;generation++;posts.replaceChildren();tools.hidden=true;form.hidden=false;$("email").disabled=false;$("password").disabled=false;token="";if(widget!==undefined)turnstile.reset(widget);setEnabled()}
async function switchState(){
const r=await db.rpc("community_status");if(r.error||!logged){$("switch-state").textContent="状態を確認できません";$("pause").disabled=true;$("resume").disabled=true;return}
$("switch-state").textContent=r.data===true?"現在：交流機能は公開中":"現在：交流機能は停止中";$("pause").disabled=switchBusy||r.data!==true;$("resume").disabled=switchBusy||r.data===true;
}
async function setOpen(value){
if(!logged||switchBusy)return;if(value&&!confirm("全交流機能を公開・再開しますか？"))return;
switchBusy=true;$("pause").disabled=true;$("resume").disabled=true;
try{const r=await db.rpc("community_set_enabled",{p_enabled:value});if(r.error||r.data!==value)throw Error("Failed");say(value?"交流機能を再開しました。":"全交流機能を停止しました。")}catch{say("変更できませんでした。Supabaseで状態を確認してください。")}finally{switchBusy=false;await switchState()}
}
async function read(){
 if(!logged)return;const g=++generation;
 const r=await db.rpc("community_moderation_list",{p_room:$("room").value,p_pending:$("pending").checked});
 if(g!==generation||!logged)return;
 if(r.error){say("一覧の取得に失敗しました。管理権限を確認してください。");return}
 posts.replaceChildren();
 if(!r.data?.length){posts.append(el("p","該当する投稿はありません。"));return}
 for(const p of r.data){const a=el("article");a.className="community-post";
 a.append(el("strong","#"+p.id+" "+(p.subject||p.nickname)),el("p",p.nickname+" ／ "+new Date(p.created_at).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})+" ／ "+(p.hidden?(p.moderation_reason?"自動隔離":"非公開"):p.approved?"公開済み":"承認待ち")),el("p",p.body));if(p.moderation_reason)a.append(el("p","自動判定理由： "+p.moderation_reason));
 if(typeof p.image_data==="string"&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(p.image_data)){const im=el("img");im.src=p.image_data;im.alt=p.subject||"確認用画像";im.loading="lazy";a.append(im)}
 const buttons=el("div");buttons.className="mod-actions";
 for(const [action,label] of [["approve","公開承認"],["hide","非公開"],["delete","完全削除"]]){
 const b=el("button",label);b.type="button";b.onclick=async()=>{if(!logged||busy)return;if(action==="delete"&&!confirm("投稿 #"+p.id+" を完全に削除しますか？"))return;busy=true;b.disabled=true;try{const res=await db.rpc("community_moderate",{p_id:p.id,p_action:action});if(res.error)throw res.error;say("処理しました。");await read()}catch{say("処理できませんでした。")}finally{busy=false;b.disabled=false}};buttons.append(b)
 }a.append(buttons);posts.append(a)
 }
}
try{
 stage="サイト内接続プログラム";say("Supabaseに接続準備中…");const sdk=await loadSupabase();
 stage="Supabase初期化";db=sdk.createClient(cfg.url,cfg.key,{auth:{storageKey:"novel-moderator-session",persistSession:false,autoRefreshToken:false}});
 stage="Cloudflare認証読み込み";say("CAPTCHA認証を準備中…");await loadTurnstile();
 stage="Cloudflareウィジェット";
 widget=turnstile.render("#captcha",{sitekey:cfg.turnstileSiteKey,callback:t=>{token=t;setEnabled();say("認証確認済み。管理者アカウントでログインしてください。")},"expired-callback":()=>{token="";setEnabled()},"error-callback":code=>{token="";setEnabled();say(captchaError(code));return true}});
 $("email").disabled=false;$("password").disabled=false;
 say("CAPTCHA認証が完了したらログインしてください。");
 form.addEventListener("submit",async e=>{e.preventDefault();if(busy||!token)return;busy=true;setEnabled();try{
 const r=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value,options:{captchaToken:token}});$("password").value="";token="";
 if(r.error)throw Error("ログイン失敗 ("+(r.error.code||"unknown")+")");if(!await check()){await db.auth.signOut({scope:"local"});throw Error("管理人権限を確認できません")}
 logged=true;form.hidden=true;tools.hidden=false;say("管理者ログイン成功");await switchState();await read();
 }catch(e){$("password").value="";showLogin();say("認証に失敗しました。"+(e instanceof Error?e.message:"管理者権限を確認してください。"))}finally{busy=false;setEnabled()}});
 $("pause").onclick=()=>setOpen(false);$("resume").onclick=()=>setOpen(true);$("reload").onclick=()=>{switchState();read()};$("room").onchange=()=>{$("pending").checked=$("room").value==="art";read()};$("pending").onchange=read;
 $("logout").onclick=async()=>{logged=false;generation++;posts.replaceChildren();try{await db.auth.signOut({scope:"local"})}finally{showLogin();say("ログアウトしました。")}};
}catch(e){say("管理画面の初期化エラー［"+stage+"］: "+(e instanceof Error?e.message:"不明なエラー"));console.error("Community initialization",e)}
})();
