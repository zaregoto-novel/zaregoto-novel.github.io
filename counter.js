"use strict";
function jstDay(t){return new Date(t+9*60*60*1000).toISOString().slice(0,10)}
function plan({now,last,owner,ownerDay}){
 const today=jstDay(now);
 const recent=last>0&&(now-last<30*60*1000);
 const countedToday=last>0&&jstDay(last)===today;
 if(owner){
  if(ownerDay===today)return "read";
  if(recent&&!countedToday)return "read";
  return countedToday?"claim-only":"claim-and-hit";
 }
 return recent?"read":"hit";
}
(async function startCounter(){
 const digits=document.getElementById("access-counter-digits");
 const status=document.getElementById("access-counter-status");
 const ownerNote=document.getElementById("access-counter-owner");
 if(!digits||!status||!ownerNote)return;
 const ns="zaregoto-novel-1474590211";
 const base="https://abacus.jasoncameron.dev/";
 const key="zaregoto-counter-v1:";
 let storage=true;
 const read=k=>{try{return localStorage.getItem(key+k)}catch{storage=false;return null}};
 const write=(k,v)=>{try{localStorage.setItem(key+k,String(v));return localStorage.getItem(key+k)===String(v)}catch{storage=false;return false}};
 const draw=(n)=>{
   if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid count");
   digits.replaceChildren(...String(n).padStart(7,"0").split("").map(c=>{const el=document.createElement("span");el.textContent=c;el.setAttribute("aria-hidden","true");return el}));
   digits.setAttribute("aria-label",`${n.toLocaleString("ja-JP")} 回`);
   status.textContent="累計アクセス（トップページ）";
 };
 async function api(action,name){
   const response=await fetch(base+action+"/"+ns+"/"+name,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)});
   if(action==="get"&&response.status===404){
     const body=await response.json();
     if(body.error==="Key not found")return 0;
   }
   if(!response.ok)throw Error("Counter unavailable");
   const data=await response.json();
   if(!Number.isSafeInteger(data.value)||data.value<0)throw Error("Invalid response");
   return data.value;
 }
 function setup(){
   const hash=location.hash;
   if(hash==="#owner-counter"||hash==="#visitor-counter"){
     if(!write("owner",hash==="#owner-counter"?"yes":"no"))status.textContent="ブラウザー設定を保存できません";
     history.replaceState(history.state,"",location.pathname+location.search);
   }
   ownerNote.hidden=read("owner")!=="yes";
 }
 async function run(){
   setup();
   const cache=read("total");
   if(cache!==null&&Number.isSafeInteger(Number(cache))&&Number(cache)>=0){draw(Number(cache));status.textContent="累計アクセス（更新中）"}
   const now=Date.now(),owner=read("owner")==="yes",today=jstDay(now),last=Number(read("last")||0);
   let action=storage?plan({now,last,owner,ownerDay:read("ownerDay")}):"read";
   try{
     let total;
     if(action==="hit"){
       // Reserve before sending: a lost response must not trigger a second increment on reload.
       if(write("last",now))total=await api("hit","top-visits");
     }else if(action.startsWith("claim-")){
       // Shared daily claim: only the first registered owner browser can add one visit.
       if(write("ownerDay",today)){
         const claimed=await api("hit","owner-"+today);
         if(claimed===1&&action==="claim-and-hit"&&write("last",now))total=await api("hit","top-visits");
       }
     }
     if(total===undefined)total=await api("get","top-visits");
     draw(total);write("total",total);
     if(!storage)status.textContent="累計アクセス（保存不可のため加算なし）";
   }catch{
     status.textContent=cache!==null?"累計アクセス（前回取得値・通信エラー）":"累計アクセス（取得できません）";
   }
 }
 function start(){
   if(navigator.locks&&typeof navigator.locks.request==="function"){
     navigator.locks.request(key+"lock",run).catch(()=>{status.textContent="アクセス数を取得できません"});
   }else run();
 }
 start();
 window.addEventListener("hashchange",()=>{if(location.hash==="#owner-counter"||location.hash==="#visitor-counter")start()});
})();
