"use strict";
// Stable pseudorandom color per public nickname; no personal identifiers are exposed.
function chatColor(name){
 const palette=[["#59632a","#d9e3a6"],["#24569a","#a8caff"],["#22613b","#a4e1b8"],["#75418e","#e3b6ff"],["#8a4b12","#ffc48c"],["#14636a","#a0e4e8"],["#76517d","#e2bce9"],["#484a9c","#c3c5ff"],["#686017","#e4df95"],["#52676f","#c1dbe2"],["#376223","#c6e9a7"],["#306b83","#a8d9ec"]];
 if(name==="鮫島辰三（人間）")return ["#c00000","#ff6464"];
 let h=2166136261;for(const ch of name){h=Math.imul(h^ch.codePointAt(0),16777619);}
 return palette[(h>>>0)%palette.length];
}
function shortChatReply(value){
 const t=String(value||"").replace(/\s+/g," ").trim();
 const chars=Array.from(t);if(chars.length<=65)return t;
 const first=t.match(/^.{1,64}?[。！？!?]/u)?.[0];return first||chars.slice(0,64).join("")+"…";
}

function renderUnifiedChat(container,publicPosts,systemEvents,privateReplies,showAI=true){
 const visible=new Set(publicPosts.map(p=>String(p.id)));
 const items=[];
 for(const p of publicPosts){if(typeof p.body==="string")items.push({kind:"human",id:String(p.id),at:Date.parse(p.created_at)||0,name:String(p.nickname||"名無し"),body:p.body})}
 for(const e of systemEvents){if(typeof e.nickname==="string"&&["join","leave"].includes(e.kind)){const at=Date.parse(e.created_at)||0;items.push({kind:"system",id:String(e.id),at,body:e.nickname+" さんが"+(e.kind==="join"?"入室しました。":"退室しました。")});if(showAI)items.push({kind:"greeting",id:String(e.id),at:at+1,name:"鮫島辰三（AI）",body:e.nickname+(e.kind==="join"?"さん、いらっしゃい。":"さん、また来てな。")})}}
 for(const a of privateReplies){if(showAI&&visible.has(String(a.postId)))items.push({kind:"ai",id:String(a.postId),at:a.at,name:"鮫島辰三（AI）",body:a.body})}
 items.sort((a,b)=>a.at-b.at||(a.kind===b.kind?Number(a.id)-Number(b.id):({ai:3,greeting:2,human:1,system:0}[a.kind]-{ai:3,greeting:2,human:1,system:0}[b.kind])));
 const sig=JSON.stringify(items);
 if(container.dataset.chatSignature===sig)return;
 const scroll=container.scrollTop;const follow=!container.dataset.chatSignature||container.scrollHeight-container.clientHeight-scroll<36;
 container.dataset.chatSignature=sig;container.replaceChildren();
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 if(!items.length){container.append(el("p","","まだ発言はありません。"));return}
 for(const item of items){
  const a=el("article","community-post chat-"+item.kind+"-line"+(item.kind==="human"&&item.name==="鮫島辰三（人間）"?" owner-human-post":""));
  if(item.kind==="system"){a.append(el("span","chat-system-event","【システム】 "+item.body))}
  else{if(item.kind==="human"){const colors=chatColor(item.name);a.style.setProperty("--speaker-light",colors[0]);a.style.setProperty("--speaker-dark",colors[1]);}a.append(el("strong","chat-name",item.name+" ＞ "),el("span","chat-body",item.body));if(item.kind==="ai")a.append(el("small","chat-private-label","（自分のみ）"));if(item.kind==="greeting")a.append(el("small","chat-private-label","（自動挨拶）"))}
  if(item.at)a.append(el("span","chat-time","("+new Date(item.at).toLocaleTimeString("ja-JP",{timeZone:"Asia/Tokyo",hour:"2-digit",minute:"2-digit",second:"2-digit"})+")"));
  container.append(a);
 }
 container.scrollTop=follow?container.scrollHeight:scroll;
}

window.NovelChatAI=Object.freeze({create({db,verify,isOpen,ownerMode=false}){
 const el=id=>document.getElementById(id),status=el("ai-status"),join=el("ai-join"),leave=el("chat-leave"),consent=el("ai-consent"),log=el("posts"),name=el("nickname"),roomStatus=el("room-status"),roster=el("chat-roster");
 const url=String(window.NOVEL_AI_ENDPOINT||"").replace(/\/$/,"");
 let publicPosts=[],systemEvents=[],privateReplies=[];
 const render=()=>{if(isOpen())renderUnifiedChat(log,publicPosts,systemEvents,privateReplies,!consent.checked)};
 let ready=false,joined=false,available=false,pending=false,busy=false,polling=false,count=0,lastBeat=0,ownName="";
 const say=s=>{status.textContent=s};const roomSay=s=>{roomStatus.textContent=s};
 const errCode=r=>{const e=r?.error;return e?((e.status?"HTTP "+e.status+" / ":"")+(e.code||"unknown")):"invalid_response"};
 const valid=/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url);
 function buttons(){join.disabled=busy||!ready||!isOpen()||joined;leave.disabled=busy||!ready||!joined;name.readOnly=joined||ownerMode;consent.disabled=ownerMode;}
 function setJoined(n){joined=typeof n==="string"&&n.length>0;ownName=joined?n:"";if(joined)name.value=ownName;buttons()}
 function draw(data){
  const names=Array.isArray(data.names)?data.names.filter(n=>typeof n==="string"):[];
  count=names.length;roster.replaceChildren();if(!names.length)roster.textContent="現在入室者はいません。";else names.forEach((n,i)=>{if(i)roster.append(document.createTextNode(" ／ "));const span=document.createElement("span");span.textContent=n;const colors=chatColor(n);span.style.setProperty("--speaker-light",colors[0]);span.style.setProperty("--speaker-dark",colors[1]);span.className="chat-roster-name"+(n==="鮫島辰三（人間）"?" owner-human-name":"");roster.append(span)});el("chat-count").textContent=String(count);
  systemEvents=Array.isArray(data.events)?data.events.slice(0,20):[];render();
 }
 async function poll(){
  if(polling||document.hidden)return;polling=true;
  try{
   if(!isOpen()){setJoined("");publicPosts=[];systemEvents=[];privateReplies=[];delete log.dataset.chatSignature;log.replaceChildren();draw({});roomSay("交流機能は停止中です。");return}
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
  try{await verify();const nick=ownerMode?"鮫島辰三（人間）":name.value.trim()||"名無し";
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
  if(!available||!ready||!isOpen()||!joined||consent.checked||pending)return;
  if(count>1&&!/鮫島AI/i.test(body))return;
  pending=true;say("鮫島辰三（AI）が返答を考えています…");
  try{
   const s=await db.auth.getSession();const jwt=s.data.session?.access_token;if(!jwt){say("AI認証が切れています。再入室してください。");return}
   const r=await fetch(url+"/reply",{method:"POST",headers:{Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({id}),credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000)});
   const data=await r.json();if(!isOpen()||!joined||consent.checked)return;
   if(data.ok===true&&typeof data.reply==="string"){
    privateReplies.push({postId:id,body:shortChatReply(data.reply),at:Date.now()});privateReplies=privateReplies.slice(-30);render();say("鮫島辰三（AI）が返信しました。");
   }else{
    const code=typeof data.reason==="string"&&/^[a-z0-9_]{1,50}$/.test(data.reason)?data.reason:"http_"+r.status;
    const msg={limit:"サイト全体のAI利用上限（24時間100回）です。",human_chat:"人間同士の会話を優先しています。",post_not_public:"確認待ち・非公開の投稿にはAIは返信しません。",post_not_found_or_not_owned:"投稿IDと認証を照合できませんでした。",post_expired:"投稿から時間が経過しました。",not_joined:"入室状態を確認できません。再入室してください。",duplicate:"この投稿はAI処理済みです。"}[code]||"今回はAI応答できませんでした。";
    say(msg+" 通常の投稿は完了しています。（原因コード："+code+"）");
   }
  }catch{say("AI応答の通信または応答解析に失敗しました。通常の投稿は完了しています。（原因コード：client_network_or_json）")}finally{pending=false}
 }
 async function start(){
  try{consent.checked=ownerMode||localStorage.getItem("samejima-ai-optout")==="1"}catch{consent.checked=ownerMode}
  consent.onchange=()=>{try{localStorage.setItem("samejima-ai-optout",consent.checked?"1":"0")}catch{}render();say(consent.checked?"AI応答を停止しています。":available?"AI応答は有効です。複数人の時は鮫島AIと呼んでください。":"AIサーバーに接続できていません。")};
  join.onclick=enter;leave.onclick=exit;buttons();roomSay("入室者一覧を取得中…");
  await poll();if(ready&&!joined)roomSay("名前を入力して入室してください。空欄なら名無しになります。");
  setInterval(()=>{if(!busy)poll().catch(()=>{})},10000);
  if(ownerMode){say("管理人専用投稿モードではAIへの認証情報送信を避けるためAI応答を停止しています。");buttons();return}
  if(!valid){say("AI管理人は準備中です。通常チャットは利用できます。");return}
  try{const r=await fetch(url+"/health",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(5000)});const d=await r.json();available=r.ok&&d.ok===true&&["5","6"].includes(d.version);say(available?(consent.checked?"AI応答を停止しています。":"AI応答は有効です。複数人の時は鮫島AIと呼んでください。"):d.ok===true?"AIサーバーの再配信が必要です。":"AI管理人は現在お休み中です。");}catch{say("AI管理人に接続できません。通常チャットは利用できます。")}
  buttons();
 }
 return {start,setPosts:data=>{publicPosts=Array.isArray(data)?data:[];render()},clear:()=>{publicPosts=[];systemEvents=[];privateReplies=[];delete log.dataset.chatSignature;log.replaceChildren()},beforePost:()=>{if(!ready)return true;if(joined)return true;roomSay("発言する前に入室するボタンを押してください。");join.focus();return false},afterPost:(id,body)=>{reply(id,body).catch(()=>{})}};
}});
