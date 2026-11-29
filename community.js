"use strict";
(async function(){
const $=id=>document.getElementById(id),room=document.body.dataset.room,cfg=window.COMMUNITY_CONFIG||{};
const ownerMode=document.body.dataset.owner==="true",OWNER_NAME="鮫島辰三（人間）";
const status=$("community-status"),form=$("post-form"),send=$("send"),refresh=$("refresh"),posts=$("posts");
const say=(s,err=false)=>{const omit=document.body.dataset.room==="chat"&&s==="投稿受付中。ハンドルネームで参加できます。";status.textContent=omit?"":s;status.hidden=omit;status.style.display=omit?"none":"";status.classList.toggle("community-error",err)};
form.addEventListener("submit",e=>e.preventDefault());
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url||"")||!cfg.key||!cfg.turnstileSiteKey)return;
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

let chatAI=null,chatData=[];let db,widget,token="",session=null,submitting=false,reading=false,stamp="",open=false;
const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
const enabled=()=>{send.disabled=!open||submitting||(!session&&!token)};
async function verify(){
const active=await db.auth.getSession();session=active.data.session;if(ownerMode){if(!session)throw Error("管理者ログインの有効期限が切れました。");const verified=await db.rpc("community_is_moderator");if(verified.error||verified.data!==true){session=null;throw Error("管理者認証が必要です。")}return}if(session)return;
if(!token)throw Error("再読み込みして認証してください");
const result=await db.auth.signInAnonymously({options:{captchaToken:token}});
token="";if(widget!==undefined)turnstile.reset(widget);
if(result.error)throw result.error;
session=result.data.session;
}
async function checkOpen(){
const r=await db.rpc("community_status");
const was=open;open=!r.error&&r.data===true;enabled();
if(!open){chatData=[];if(chatAI)chatAI.clear();posts.replaceChildren();stamp="";say(r.error?"交流機能の状態を確認できません。":"掲示板・チャットは現在休止中です。");}
else if(!was)say("投稿受付中。ハンドルネームで参加できます。");
return open;
}
async function read(force=false){
if(reading)return;reading=true;
try{if(!await checkOpen())return;const r=await db.rpc("community_list",{p_room:room});if(r.error)throw r.error;
const data=r.data||[];if(room==="chat"){chatData=data;if(chatAI){chatAI.setPosts(data);return}data.sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||Number(a.id)-Number(b.id))}
const next=JSON.stringify(data.map(x=>[x.id,x.nickname]));
if(next===stamp&&!force)return;const scroll=posts.scrollTop,follow=!stamp||posts.scrollHeight-posts.clientHeight-scroll<36;stamp=next;posts.replaceChildren();
if(!data.length)posts.append(el("p","まだ投稿はありません。"));
for(const item of data){const a=el("article");a.className="community-post"+(item.nickname===OWNER_NAME?" owner-human-post":"");
const date=new Date(item.created_at);
if(room==="chat"){
 const name=el("strong",item.nickname+" ＞ ");name.className="chat-name";
 const body=el("span",item.body);body.className="chat-body";
 const time=el("span","("+date.toLocaleTimeString("ja-JP",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",second:"2-digit"})+")");time.className="chat-time";
 a.append(name,body,time);
}else{
 const h=el("strong","No."+item.id+"　"+(item.subject||item.nickname));h.className="post-title";a.append(h);
 const m=el("div",room==="art"?item.nickname+" 様より":"投稿者："+item.nickname);m.className="community-meta";
 const d=el("span","　"+date.toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"}));d.className="post-date";m.append(d);a.append(m,el("p",item.body));
}
if(room==="art"&&typeof item.image_data==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(item.image_data)){const im=el("img");im.src=item.image_data;im.loading="lazy";im.alt=item.subject||"ファンアート";a.append(im)}
posts.append(a)}
if(room==="chat")posts.scrollTop=follow?posts.scrollHeight:scroll;
}catch(e){say("投稿一覧を取得できません。時間をおいて再読み込みしてください。",true)}finally{reading=false}
}
async function screenArt(data){
 const img=new Image();img.src=data;await img.decode();
 const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("画像判定を開始できません");
 ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
 return await new Promise((resolve,reject)=>{
  const worker=new Worker("art-safety-worker.js?v=20261129-1",{type:"module"});
  let done=false;
  const finish=(error,result)=>{if(done)return;done=true;clearTimeout(timer);worker.terminate();error?reject(error):resolve(result)};
  const timer=setTimeout(()=>finish(Error("画像判定が時間切れになりました。画像は送信していません。")),90000);
  worker.onmessage=e=>{if(e.data?.ok!==true||typeof e.data.blocked!=="boolean")finish(Error("画像判定に失敗しました。画像は送信していません。"));else finish(null,e.data.blocked)};
  worker.onerror=()=>finish(Error("画像判定を読み込めませんでした。画像は送信していません。"));
  worker.onmessageerror=()=>finish(Error("画像判定に失敗しました。画像は送信していません。"));
  try{worker.postMessage(pixels)}catch(e){finish(Error("画像判定を開始できません。画像は送信していません。"))}
 });
}
async function artData(file){
if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw Error("対応画像はJPEG・PNG・WebP（10MBまで）です。");
const bitmap=await createImageBitmap(file);try{if(bitmap.width*bitmap.height>40000000)throw Error("画像が大きすぎます。");let scale=Math.min(1,960/Math.max(bitmap.width,bitmap.height));const c=document.createElement("canvas");c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);for(const q of [.82,.68,.54,.4,.28,.18]){const d=c.toDataURL("image/jpeg",q);if(d.length<=200000)return d}throw Error("画像を150KB程度まで圧縮できませんでした。別の画像を選んでください。")}finally{bitmap.close()}}
try{const sdk=await loadSupabase();db=sdk.createClient(cfg.url,cfg.key,ownerMode?{auth:{ownerPosting:true,persistSession:false}}:{});session=(await db.auth.getSession()).data.session;
if(ownerMode){const exit=$("owner-exit");if(exit)exit.onclick=async()=>{await db.auth.signOut();location.href="moderation-v8.html"};const verified=session?await db.rpc("community_is_moderator"):null;if(!session||verified?.error||verified?.data!==true){session=null;say("管理人専用投稿には管理者ログインが必要です。管理室から入り直してください。",true);return} $("nickname").value=OWNER_NAME;$("nickname").readOnly=true;const badge=$("owner-status");if(badge)badge.textContent="管理者認証済み： "+OWNER_NAME;}
if(room==="guest"){const ready=await db.rpc("community_guestbook_ready");if(ready.error||ready.data!==true){say("足跡帳はただいま準備中です。投稿受付開始までお待ちください。");return;}}refresh.disabled=false;refresh.onclick=()=>read(true);
if(!session&&!ownerMode){await loadTurnstile();widget=turnstile.render("#captcha",{sitekey:cfg.turnstileSiteKey,callback:t=>{token=t;enabled()},"expired-callback":()=>{token="";enabled()},"error-callback":code=>{token="";enabled();say(captchaError(code),true);return true}})}
enabled();await read(true);
if(room==="chat"&&window.NovelChatAI){chatAI=window.NovelChatAI.create({db,verify,isOpen:()=>open,ownerMode});chatAI.setPosts(chatData);chatAI.start().catch(()=>{});}
// Refresh chat and check emergency status every 10 seconds in visible tabs.
setInterval(()=>{if(document.hidden)return;if(room==="chat")read();else if(!reading)checkOpen().catch(()=>{open=false;enabled();posts.replaceChildren();stamp="";say("交流機能に接続できません。",true)})},10000);
if(room==="art")$("art").addEventListener("change",async()=>{try{const d=await artData($("art").files[0]);$("preview").src=d;$("preview").hidden=false}catch(e){$("preview").hidden=true;say(e.message,true)}});
form.addEventListener("submit",async e=>{e.preventDefault();if(!open||submitting||!form.reportValidity())return;if(room==="chat"&&chatAI&&!chatAI.beforePost())return;submitting=true;enabled();
try{let image=null;let body=$("message").value.trim();if(room==="art"){const method=$("art-method")?.value;if(!["手描き・デジタル制作","AI生成・AI補助"].includes(method))throw Error("制作方法を選択してください。");body="【制作方法："+method+"】\n"+body;if(body.length>2000)throw Error("コメントが長すぎます。");image=await artData($("art").files[0]);say("画像を非公開の承認待ちとして送信しています。");}await verify();
const r=await db.rpc("community_post",{p_room:room,p_nickname:ownerMode?OWNER_NAME:($("nickname").value.trim()||"名無し"),p_subject:$("subject")?.value.trim()||"",p_body:body,p_image:image});if(r.error)throw r.error;
if(room==="chat"&&chatAI&&!ownerMode)chatAI.afterPost(r.data,body);
let artScreened=false;
if(room==="art"){
 say("投稿を受け付けました。サーバー側でコメントを判定しています（画像は管理人確認後に公開）。");
 try{
  const s=await db.auth.getSession(),jwt=s.data.session?.access_token;
  if(jwt&&Number.isSafeInteger(r.data)&&r.data>0){
   const scan=await fetch(cfg.url+"/functions/v1/art-screening",{method:"POST",headers:{apikey:cfg.key,Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({id:r.data}),credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(45000)});
   if(scan.ok){const result=await scan.json();artScreened=result.ok===true;}
  }
 }catch{}
}
$("message").value="";if($("subject"))$("subject").value="";if($("art")){$("art").value="";$("preview").hidden=true}
say(room==="art"?(artScreened?"投稿を受け付けました。安全性を確認できた作品は管理人の承認後に公開します。":"投稿を受け付けました。コメント判定未完了のため公開されません。再投稿は不要です。"):"投稿を受け付けました。自動判定により確認待ちになる場合があります。");await read(true);
}catch(e){await checkOpen().catch(()=>{open=false});if(open)say(room==="art"&&e instanceof Error?e.message:"投稿できませんでした。入力内容・認証・投稿間隔を確認してください。",true)}finally{submitting=false;enabled()}});
}catch(e){say("交流機能の初期化エラー: "+(e instanceof Error?e.message:"不明なエラー"),true);console.error("Community initialization",e)}
})();
