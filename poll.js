"use strict";
(async()=>{
 const $=id=>document.getElementById(id),form=$("poll-form"),submit=$("poll-submit"),status=$("poll-status"),kind=document.body.dataset.survey,results=$("poll-results");
 let db,ready=false,voted=false,busy=false,token="",widget=null,session=null;
 const say=(msg,error=false)=>{status.textContent=msg;status.classList.toggle("poll-error",error)};
 const enable=()=>{submit.disabled=!ready||voted||busy||(!session&&!token)};
 async function refresh(){
  const r=await db.rpc("survey_results");
  if(r.error){ready=false;if(results)results.textContent="集計はまだ利用できません。";say("投票機能は現在準備中、または通信できません。",true);enable();return}
  ready=r.data?.open===true;
  if(results){
   results.replaceChildren();
   const counts=r.data?.counts||{},a=Number(counts.classic)||0,b=Number(counts.otaku)||0,total=a+b;
   const p=document.createElement("p");p.textContent="総投票数："+total+"票";results.append(p);
   for(const [name,count] of [["通常Ver.",a],["オタクVer.",b]]){const pct=total?count/total*100:0;const label=document.createElement("div");label.textContent=name+"："+count+"票（"+pct.toFixed(1)+"%）";const meter=document.createElement("div");meter.className="poll-meter";const bar=document.createElement("span");bar.style.width=pct+"%";meter.append(bar);results.append(label,meter)}
  }
  const s=await db.auth.getSession();session=s.data?.session||null;
  if(session){const m=await db.rpc("survey_my_votes");if(m.error){ready=false;say("投票状況を確認できません。",true);enable();return}voted=m.data?.[kind]===true}
  say(voted?"投票済みです。ご協力ありがとうございます。":ready?"投票受付中です。":"現在、投票受付を休止しています。");
  enable();
 }
 function loadCaptcha(){if(session||!ready)return;const script=document.createElement("script");window.pollCaptchaLoaded=()=>{widget=turnstile.render("#poll-captcha",{sitekey:window.COMMUNITY_CONFIG.turnstileSiteKey,callback:t=>{token=t;enable()},"expired-callback":()=>{token="";enable()},"error-callback":()=>{token="";say("認証に失敗しました。再読み込みしてください。",true);enable()}})};script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=pollCaptchaLoaded";script.async=true;script.onerror=()=>say("認証を読み込めません。再読み込みしてください。",true);document.head.append(script)}
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(!ready||voted||busy||!form.reportValidity())return;busy=true;enable();
  try{
   if(!session){const auth=await db.auth.signInAnonymously({options:{captchaToken:token}});token="";if(widget!==null)turnstile.reset(widget);if(auth.error||!auth.data.session)throw Error("匿名認証に失敗しました。");session=auth.data.session}
   const data=new FormData(form);
   const payload={p_kind:kind,p_choice:kind==="design"?data.get("choice"):null,p_work:kind==="character"?String(data.get("work")||"").trim():null,p_character:kind==="character"?String(data.get("character")||"").trim():null,p_reason:kind==="character"?String(data.get("reason")||"").trim():null};
   if(kind==="character"&&(!payload.p_work||!payload.p_character))throw Error("作品名とキャラクター名を入力してください。");
   const r=await db.rpc("survey_vote",payload);
   if(r.error)throw Error("投票できませんでした。入力内容や受付状況を確認してください。");
   voted=true;await refresh();say("投票済みです。ご協力ありがとうございます。"); 
  }catch(err){say(err.message,true)}finally{busy=false;enable()}
 });
 try{const cfg=window.COMMUNITY_CONFIG;db=window.NovelDB.createClient(cfg.url,cfg.key);await refresh();loadCaptcha();$("poll-refresh")?.addEventListener("click",refresh)}catch{say("投票機能を読み込めません。",true);enable()}
})();