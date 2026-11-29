"use strict";
window.NovelChatAI=Object.freeze({create({db,verify,isOpen}){
 const el=id=>document.getElementById(id),status=el("ai-status"),join=el("ai-join"),leave=el("chat-leave"),consent=el("ai-consent"),log=el("ai-replies"),name=el("nickname"),roomStatus=el("room-status"),roster=el("chat-roster"),events=el("chat-events");
 const url=String(window.NOVEL_AI_ENDPOINT||"").replace(/\/$/,"");
 let ready=false,joined=false,available=false,pending=false,busy=false,polling=false,count=0,lastBeat=0,ownName="";
 const say=s=>{status.textContent=s};const roomSay=s=>{roomStatus.textContent=s};
 const errCode=r=>{const e=r?.error;return e?((e.status?"HTTP "+e.status+" / ":"")+(e.code||"unknown")):"invalid_response"};
 const valid=/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url);
 function buttons(){join.disabled=busy||!ready||!isOpen()||joined;leave.disabled=busy||!ready||!joined;name.readOnly=joined;consent.disabled=!available;}
 function setJoined(n){joined=typeof n==="string"&&n.length>0;ownName=joined?n:"";if(joined)name.value=ownName;buttons()}
 function draw(data){
  const names=Array.isArray(data.names)?data.names.filter(n=>typeof n==="string"):[];
  count=names.length;roster.textContent=names.length?names.join(" ／ "):"現在入室者はいません。";el("chat-count").textContent=String(count);
  const list=Array.isArray(data.events)?data.events.slice(0,20):[];
  events.replaceChildren();
  for(const e of list){if(typeof e.nickname!=="string"||!["join","leave"].includes(e.kind))continue;const p=document.createElement("div");p.className="chat-system-event";const t=new Date(e.created_at);p.textContent="【システム】 "+e.nickname+" さんが"+(e.kind==="join"?"入室しました。":"退室しました。")+" ("+t.toLocaleTimeString("ja-JP",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",second:"2-digit"})+")";events.append(p)}
  if(!events.children.length)events.textContent="まだ入退室記録はありません。";
 }
 async function poll(){
  if(polling||document.hidden)return;polling=true;
  try{
   if(!isOpen()){setJoined("");draw({});log.replaceChildren();roomSay("交流機能は停止中です。");return}
   if(joined&&Date.now()-lastBeat>=25000){lastBeat=Date.now();const t=await db.rpc("community_chat_heartbeat");if(t.error||t.data!==true){setJoined("");roomSay("入室が解除されました。再入室してください。")}}
   const r=await db.rpc("community_chat_roster");
   if(r.error||typeof r.data?.open!=="boolean"){ready=false;setJoined("");roster.textContent="入室者一覧を取得できません。";el("chat-count").textContent="―";roomSay("入室機能の接続エラー（"+errCode(r)+"）。通常のチャット投稿は利用できます。");return}
   ready=true;draw(r.data);
   if(!r.data.open){setJoined("");roomSay("交流機能は停止中です。");return}
   const was=joined;setJoined(r.data.own_name||"");
   if(joined&&!was)roomSay(ownName+" さんとして入室中です。");
   else if(!joined&&was)roomSay("入室が解除されました。再入室してください。");
   buttons();
  }catch{roomSay("入室者一覧を取得できません。再読み込みしてください。")}finally{polling=false}
 }
 async function enter(){
  if(busy||joined||!ready||!isOpen())return;
  busy=true;buttons();roomSay("入室処理中…");
  try{await verify();const nick=name.value.trim()||"名無し";
   const r=await db.rpc("community_chat_join",{p_nickname:nick});
   if(r.error||r.data?.ok!==true){const reason=r.data?.reason;roomSay(reason==="invalid_name"?"使用できない名前です。別の名前を入力してください。":reason==="limit"?"入室回数・人数の上限です。時間をおいて再試行してください。":reason==="already_joined"?"別の名前で入室中です。退室してから変更してください。":"入室できませんでした。（"+(r.error?errCode(r):String(reason||"unknown"))+"）");return}
   setJoined(r.data.nickname);lastBeat=Date.now();roomSay(ownName+" さんが入室しました。");await poll();
  }catch{roomSay("認証が完了していません。CAPTCHAの完了後、もう一度入室してください。")}finally{busy=false;buttons()}
 }
 async function exit(){
  if(busy||!joined)return;busy=true;buttons();const nick=ownName;
  try{const r=await db.rpc("community_chat_leave");if(r.error||r.data!==true)throw Error();setJoined("");roomSay(nick+" さんが退室しました。");await poll()}catch{roomSay("退室処理に失敗しました。もう一度お試しください。")}finally{busy=false;buttons()}
 }
 async function reply(id,body){
  if(!available||!ready||!isOpen()||!joined||!consent.checked||pending)return;
  if(count>1&&!/(鮫島|AI管理人|@ai)/i.test(body))return;
  pending=true;say("鮫島辰三（AI）が返答を考えています…");
  try{
   const s=await db.auth.getSession();const jwt=s.data.session?.access_token;if(!jwt){say("AI認証が切れています。再入室してください。");return}
   const r=await fetch(url+"/reply",{method:"POST",headers:{Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({id}),credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000)});
   const data=await r.json();if(!isOpen()||!joined||!consent.checked)return;
   if(data.ok===true&&typeof data.reply==="string"){
    const a=document.createElement("article");a.className="community-post";
    const q=document.createElement("p");q.textContent="あなた： "+body;
    const h=document.createElement("strong");h.className="chat-name";h.textContent="鮫島辰三（AI） ＞ ";
    const p=document.createElement("span");p.className="chat-body";p.textContent=data.reply;
    a.append(q,h,p);log.prepend(a);while(log.children.length>20)log.lastElementChild.remove();say("鮫島辰三（AI）が返信しました。");
   }else{
    const code=typeof data.reason==="string"&&/^[a-z0-9_]{1,50}$/.test(data.reason)?data.reason:"http_"+r.status;
    const msg={limit:"AIの利用上限です。",human_chat:"人間同士の会話を優先しています。",post_not_public:"確認待ち・非公開の投稿にはAIは返信しません。",post_not_found_or_not_owned:"投稿IDと認証を照合できませんでした。",post_expired:"投稿から時間が経過しました。",not_joined:"入室状態を確認できません。再入室してください。",duplicate:"この投稿はAI処理済みです。"}[code]||"今回はAI応答できませんでした。";
    say(msg+" 通常の投稿は完了しています。（原因コード："+code+"）");
   }
  }catch{say("AI応答の通信または応答解析に失敗しました。通常の投稿は完了しています。（原因コード：client_network_or_json）")}finally{pending=false}
 }
 async function start(){
  join.onclick=enter;leave.onclick=exit;buttons();roomSay("入室者一覧を取得中…");
  await poll();if(ready&&!joined)roomSay("名前を入力して入室してください。空欄なら名無しになります。");
  setInterval(()=>{if(!busy)poll().catch(()=>{})},10000);
  if(!valid){say("AI管理人は準備中です。通常チャットは利用できます。");return}
  try{const r=await fetch(url+"/health",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(5000)});const d=await r.json();available=r.ok&&d.ok===true&&d.version==="5";say(available?"AI応答を希望する場合はチェックしてください。":d.ok===true?"AIサーバーの最新版（v5）の再配信が必要です。":"AI管理人は現在お休み中です。");}catch{say("AI管理人に接続できません。通常チャットは利用できます。")}
  buttons();
 }
 return {start,beforePost:()=>{if(!ready)return true;if(joined)return true;roomSay("発言する前に入室するボタンを押してください。");join.focus();return false},afterPost:(id,body)=>{reply(id,body).catch(()=>{})}};
}});
