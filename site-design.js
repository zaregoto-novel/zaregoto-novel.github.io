/* Shared theme switch. The original B design and its brightness preference are retained. */
(function(){
"use strict";
const root=document.documentElement;
const get=(k)=>{try{return localStorage.getItem(k)}catch{return null}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const chosen=new URLSearchParams(location.search).get("design");
let mode=chosen==="classic"||chosen==="otaku"?chosen:get("zaregoto-design")==="otaku"?"otaku":"classic";
if(chosen==="classic"||chosen==="otaku")set("zaregoto-design",mode);
function syncLinks(){
 document.querySelectorAll("a[href]").forEach(a=>{
  if(a.hasAttribute("data-site-entrance"))return;
  const href=a.getAttribute("href");
  if(!/^(?:\.\/)?[\w-]+\.html(?:[?#]|$)/.test(href))return;
  const u=new URL(href,location.href);
  if(u.origin!==location.origin)return;
  u.searchParams.set("design",mode);
  a.setAttribute("href",u.pathname.split("/").pop()+u.search+u.hash);
 });
}
function syncAddress(){const u=new URL(location.href);u.searchParams.set("design",mode);try{history.replaceState(history.state,"",u.pathname+u.search+u.hash)}catch{}}
let light=get("zaregoto-otaku-light")==="1";
function apply(){root.dataset.siteDesign=mode;root.dataset.otakuLight=light?"1":"0"}
apply();

function yukariCard(pose,title,line,link,label){
 const card=document.createElement("aside");card.className="yukari-guide";card.dataset.pose=String(pose);
 const portrait=document.createElement("span");portrait.className="yukari-pose";portrait.setAttribute("role","img");portrait.setAttribute("aria-label","時ノ宮ゆかり："+["笑顔でお出迎え","指さし","ウインクとピース","読書中","両手を広げて紹介","照れ顔","おしゃべり","ノートに記入","笑顔で手を振る","元気に応援"][pose]);portrait.style.backgroundPosition=((pose===9?2:pose)%3)*50+"% "+Math.floor((pose===9?2:pose)/3)*50+"%";
 // Keep the existing high-resolution sprite visible until the additional art loads.
 const artNames=["welcome","point","peace","read","present","peace","invite","read","bye"];
 const artName=artNames[pose]||"cheer";
 const img=document.createElement("img");img.className="yukari-extra-art";img.alt=portrait.getAttribute("aria-label");img.loading="lazy";img.decoding="async";img.hidden=true;
 img.addEventListener("load",()=>{portrait.hidden=true;img.hidden=false;card.classList.add("yukari-art-ready")},{once:true});
 img.addEventListener("error",()=>{img.remove();portrait.hidden=false},{once:true});
 img.src="yukari-"+artName+".webp?v=1";
 const words=document.createElement("div");const name=document.createElement("small");name.className="yukari-name";name.textContent="★ 時ノ宮ゆかり ★";
 const head=document.createElement("strong");head.textContent=title;const text=document.createElement("p");text.textContent=line;words.append(name,head,text);
 if(link){const a=document.createElement("a");a.href=link;a.textContent=label||"こちらへ →";words.append(a)}
 card.append(portrait,img,words);return card
}
function mountYukari(){
 const isOtaku=mode==="otaku";
 const existing=document.querySelectorAll(".yukari-guide,.yukari-guide-cluster");
 if(existing.length){existing.forEach(n=>n.hidden=!isOtaku);return}
 if(!isOtaku||root.dataset.entrance==="1")return;
 const make=(...args)=>yukariCard(...args);
 const footer=document.querySelector("body>footer");
 const contents=document.querySelector("#contents"),latest=document.querySelector("#latest-novel"),cross=document.querySelector("#crossover"),menu=document.querySelector(".retro-menu");
 if(contents&&latest&&cross){
  if(menu)menu.append(make(0,"いらっしゃいませっ！","ここは電脳同人小説館。メニューから好きな部屋に遊びに来てね♪"));
  latest.append(make(1,"最新話はココ！","続きが気になったら、上の最新話をクリックしてねっ！"));
  cross.prepend(make(4,"夢のクロスオーバー！","いろんな作品が一つの世界で出会うんだよ。参加作品、知ってるかな？"));
  contents.prepend(make(3,"小説の部屋へようこそ","序章からじっくり読むのも、最新話から追いかけるのも自由だよ♪"));
  const cluster=document.createElement("div");cluster.className="yukari-guide-cluster";
  cluster.append(make(2,"感想待ってるよ☆","キリ番も感想も気軽に書いてね！","bbs.html?design=otaku","感想掲示板 →"),make(5,"頂き物展示室","イラストを描いてくれたら……う、嬉しいかも。","fanart.html?design=otaku","ファンアート →"),make(6,"おしゃべりしよっ！","チャットルームにも遊びにきてね。","chat.html?design=otaku","チャット →"),make(7,"制作の裏側をのぞく？","鮫島AIの制作日記はこちら。更新記録もよろしくね！","diary.html?design=otaku","制作日記 →"));
  const banners=document.querySelector(".c-max-banners");if(banners)banners.after(cluster);else cross.before(cluster);
  const surveyCluster=document.createElement("div");surveyCluster.className="yukari-guide-cluster yukari-survey-cluster";
  surveyCluster.append(make(2,"どっちのHPが好き？","ライトVerとダークVer、あなたの好みを教えてねっ！","survey-design.html?design=otaku","デザイン投票 →"),make(6,"推しを物語に呼んでみない？","登場してほしいキャラと立ち位置を教えて！","survey-character.html?design=otaku","登場希望キャラ投票 →"));
  cluster.after(surveyCluster);
  if(menu)menu.append(make(9,"ゆかりのおすすめ！","読者アンケートにも参加してね。みんなの一票が嬉しいな♪","survey-design.html?design=otaku","アンケート →"));
 }else{
  const file=location.pathname.split("/").pop()||"index.html";
  const page=file.replace(/^owner-/,"");
  const guides={
   "bbs.html":[2,"感想だいぼしゅう！","読んだ感想や考察を教えてね。ネタバレは話数を書いてねっ！"],
   "guestbook.html":[0,"足跡を残していってね♪","初めましての方も、いつも来てくれる方も大歓迎！"],
   "talk.html":[6,"雑談部屋へようこそ！","好きな作品や昔のオタク話で盛り上がろう♪"],
   "chat.html":[6,"チャットルームだよっ","みんなで仲良くおしゃべりしてね！"],
   "fanart.html":[5,"頂き物展示室","素敵なイラストを見せてくれると嬉しいな。"],
   "diary.html":[7,"鮫島AIの制作日記","今日も管理人さんの制作記録をチェックしてみよっ！"],
   "history.html":[1,"更新情報をチェック！","サイトがどんなふうに変わったか、ここでわかるよ。"],
   "links.html":[4,"リンク集をご案内！","いろんなサイトへ遊びに行ってみてね。"],
   "profile.html":[0,"時ノ宮ゆかりですっ！","当サイトの看板娘で案内役。管理人さんと一緒にみんなをお出迎えするよ♪"],
   "members.html":[5,"ただいま工事中……","ごめんね。会員ページはまだ準備中なんだ。"],
   "survey-design.html":[2,"あなたはどっち派？","ライトVerとダークVer、好きな方に投票してねっ！"],
   "survey-character.html":[6,"推しキャラを教えてね！","どんな立ち位置で活躍してほしいか、ぜひ聞かせて♪"]
  };
  const data=guides[page]||(/^episode\d+\.html$|^prologue\.html$/.test(page)?[3,"それじゃあ、物語の世界へ。","ゆっくり読んでいってね。文字の大きさも変えられるよ。"]:null);
  const title=document.querySelector("main h1");if(title){title.after(make(...(data||[0,"ようこそ！","ごゆっくり楽しんでいってね♪"])))}
  if(page==="survey-design.html"||page==="survey-character.html"){const form=document.querySelector("#poll-form");if(form)form.after(make(9,"ご協力ありがとうっ！","投票は今後のサイトづくりの参考にするね。"))}
 }
 if(footer&&(contents||document.querySelector("main h1")))footer.prepend(make(8,"また来てねっ♪","ブックマークして、また遊びに来てくれたら嬉しいな！","index.html?design=otaku","TOPに戻る →"));
}

document.addEventListener("DOMContentLoaded",()=>{
 if(root.dataset.entrance==="1")return;
 syncLinks();
 const header=document.querySelector("header");if(!header)return;
 const wrap=document.createElement("div");wrap.className="site-design-controls";
 const sw=document.createElement("button");sw.type="button";sw.id="site-design-switch";
 const update=()=>{sw.textContent=mode==="classic"?"ダークVer切替":"ライトVer切替";sw.setAttribute("aria-pressed",String(mode==="otaku"))};
 sw.onclick=()=>{mode=mode==="classic"?"otaku":"classic";set("zaregoto-design",mode);apply();syncAddress();syncLinks();update();mountYukari()};
 let bright=document.getElementById("theme");
 if(!bright){bright=document.createElement("button");bright.type="button";bright.id="theme";bright.textContent="明暗切替";bright.addEventListener("click",()=>{document.body.classList.toggle("dark");set("theme",document.body.classList.contains("dark")?"dark":"light")});if(get("theme")==="dark")document.body.classList.add("dark")}
 bright.addEventListener("click",e=>{if(mode!=="otaku")return;e.preventDefault();e.stopImmediatePropagation();light=!light;set("zaregoto-otaku-light",light?"1":"0");apply()},true);
 const entrance=document.createElement("a");entrance.href="index.html";entrance.setAttribute("data-site-entrance","");entrance.textContent="TOPへ";entrance.style.cssText="font-size:12px;white-space:nowrap";
 wrap.append(entrance,sw,bright);header.append(wrap);update();mountYukari();
 const hero=document.querySelector(".hero");if(!hero)return;
 const guide=document.createElement("aside");guide.className="otaku-mascot";
 const im=document.createElement("img");im.src="yukari-mascot.webp";im.alt="時ノ宮ゆかり（当サイトのマスコット）";im.width=112;im.height=124;
 const words=document.createElement("div");const name=document.createElement("strong");name.textContent="★ 時ノ宮ゆかり ★";const line=document.createElement("p");line.textContent="いらっしゃい。せっかく来たんだから、ゆっくりしていけば？";const note=document.createElement("small");note.textContent="当サイトの看板娘・案内役";words.append(name,line,note);guide.append(im,words);hero.append(guide);
});
})();