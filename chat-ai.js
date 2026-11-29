"use strict";
window.NovelChatAI=Object.freeze({create({db,verify,isOpen}){
 const el=id=>document.getElementById(id),status=el("ai-status"),join=el("ai-join"),consent=el("ai-consent"),log=el("ai-replies");
 const url=String(window.NOVEL_AI_ENDPOINT||"").replace(/\/$/,"");
 let joined=false,available=false,pending=false,lastBeat=0,lastResult=0;
 const say=s=>{status.textContent=s};
 const valid=/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url);
 async function heartbeat(force=false){
  if(!available||!isOpen()||document.hidden)return -1;
  const s=await db.auth.getSession();if(!s.data.session)return -1;
  if(!force&&Date.now()-lastBeat<25000)return -1;
  lastBeat=Date.now();
  const r=await db.rpc("community_ai_presence");
  if(r.error||!Number.isInteger(r.data)||r.data<1){joined=false;say("入室人数を確認できません。AI応答は停止中。");return -1}
  joined=true;
  if(Date.now()-lastResult>120000)say("入室中の参加者：約"+r.data+"人。"+(r.data===1?"一人の場合、AIが返信します。":"複数人の場合は鮫島と名指しすると返信します。"));
  return r.data;
 }
 async function reply(id,body){
  if(!available||!isOpen())return;
  const count=await heartbeat(true);
  if(!consent.checked||!joined||count<1||pending||(count>1&&!/(鮫島|AI管理人|@ai)/i.test(body)))return;
  pending=true;say("鮫島辰三（AI）が返答を考えています…");
  try{
   const s=await db.auth.getSession();const jwt=s.data.session?.access_token;if(!jwt)return;
   const r=await fetch(url+"/reply",{method:"POST",headers:{Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({id}),credentials:"omit",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(35000)});
   const data=await r.json();
   if(!isOpen()||!consent.checked)return;
   if(data.ok===true&&typeof data.reply==="string"){
    const a=document.createElement("article");a.className="community-post";
    const q=document.createElement("p");q.textContent="あなた： "+body;
    const h=document.createElement("strong");h.className="chat-name";h.textContent="鮫島辰三（AI） ＞ ";
    const p=document.createElement("span");p.className="chat-body";p.textContent=data.reply;
    a.append(q,h,p);log.prepend(a);while(log.children.length>20)log.lastElementChild.remove();
    say("鮫島辰三（AI）が返信しました。");
   }else say(data.reason==="limit"?"AIの利用上限です。人間同士のチャットは引き続き利用できます。":data.reason==="human_chat"?"人間同士の会話を優先しています。":"今回はAI応答できませんでした。通常の投稿は完了しています。（原因コード："+(typeof data.reason==="string"&&/^[a-z0-9_]{1,40}$/.test(data.reason)?data.reason:"http_"+r.status)+"）");
  }catch{say("AI応答に接続できません。通常チャットは利用できます。")}finally{pending=false;lastResult=Date.now()}
 }
 async function start(){
  if(!valid){say("AI管理人は準備中です。通常チャットは利用できます。");return}
  try{const r=await fetch(url+"/health",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(5000)});available=r.ok&&(await r.json()).ok===true;}catch{}
  if(!available){say("AI管理人は現在お休み中です。");return}
  join.disabled=false;consent.disabled=false;
  join.onclick=async()=>{if(!isOpen()){say("交流機能は停止中です。");return}try{await verify();await heartbeat(true)}catch{say("CAPTCHAの完了後に入室してください。")}};
  consent.addEventListener("change",()=>{if(consent.checked)join.click()});
  say("入室すると人数を判定します。AI応答を希望する場合はチェックしてください。");
  await heartbeat(true);
  setInterval(()=>{if(!pending&&!document.hidden&&isOpen())heartbeat().catch(()=>{});else if(!isOpen()){joined=false;log.replaceChildren()}},30000);
 }
 return {start,afterPost:(id,body)=>{reply(id,body).catch(()=>{})}};
}});
