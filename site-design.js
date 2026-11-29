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

const newPoseNames=["眼鏡で調べ物","虫眼鏡で探索","カメラで撮影","手紙を手に","懐中時計","紅茶でひと休み","驚き顔","拍手でお祝い","お辞儀"];
const newPoseFallback=[3,1,4,7,7,3,5,9,8];
let newAtlasPromise;
function getNewAtlas(){if(!newAtlasPromise)newAtlasPromise=new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src="yukari-new-poses.webp?v=1"});return newAtlasPromise}
function yukariCard(pose,title,line,link,label){
 const isNew=pose>=10&&pose<=18,basePose=isNew?newPoseFallback[pose-10]:pose;
 const card=document.createElement("aside");card.className="yukari-guide";card.dataset.pose=String(pose);
 const portrait=document.createElement("span");portrait.className="yukari-pose";portrait.setAttribute("role","img");portrait.setAttribute("aria-label","時ノ宮ゆかり："+(isNew?newPoseNames[pose-10]:["笑顔でお出迎え","指さし","ウインクとピース","読書中","両手を広げて紹介","照れ顔","おしゃべり","ノートに記入","笑顔で手を振る","元気に応援"][pose]));portrait.style.backgroundPosition=((basePose===9?2:basePose)%3)*50+"% "+Math.floor((basePose===9?2:basePose)/3)*50+"%";
 // Keep the existing high-resolution sprite visible until the additional art loads.
 const artNames=["welcome","point","peace","read","present","peace","invite","read","bye"];
 const artName=artNames[basePose]||"cheer";
 const img=document.createElement("img");img.className="yukari-extra-art";img.alt=portrait.getAttribute("aria-label");img.loading="lazy";img.decoding="async";img.hidden=true;
 img.addEventListener("load",()=>{if(!card.classList.contains("yukari-new-ready")){portrait.hidden=true;img.hidden=false;card.classList.add("yukari-art-ready")}},{once:true});
 img.addEventListener("error",()=>{img.remove();if(!card.classList.contains("yukari-new-ready"))portrait.hidden=false},{once:true});
 img.src="yukari-"+artName+".webp?v=1";
 const words=document.createElement("div");const name=document.createElement("small");name.className="yukari-name";name.textContent="★ 時ノ宮ゆかり ★";
 const head=document.createElement("strong");head.textContent=title;const text=document.createElement("p");text.textContent=line;words.append(name,head,text);
 if(link){const a=document.createElement("a");a.href=link;a.textContent=label||"こちらへ →";words.append(a)}
 card.append(portrait,img,words);
 if(isNew){const atlas=document.createElement("span");atlas.className="yukari-new-art";atlas.hidden=true;atlas.setAttribute("role","img");atlas.setAttribute("aria-label","時ノ宮ゆかり："+newPoseNames[pose-10]);atlas.style.backgroundPosition=((pose-10)%3)*50+"% "+Math.floor((pose-10)/3)*50+"%";card.insertBefore(atlas,words);getNewAtlas().then(ok=>{if(ok){card.classList.add("yukari-new-ready");portrait.hidden=true;img.hidden=true;atlas.hidden=false}})}
 return card
}
// Extra in-flow character appearances; never cover reading, forms or navigation.
function extraYukari(pose,title,line,link,label,style="compact"){
 const card=yukariCard(pose,title,line,link,label);
 card.classList.add("yukari-extra-placement","yukari-"+style);
 return card;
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
  const panel=latest.parentElement;
  if(panel){
   const survey=panel.querySelector('section[aria-label="アンケート"]');
   if(survey)survey.before(extraYukari(9,"アンケート受付中！","みんなの声を聞かせてね♪","survey-design.html?design=otaku","投票する →"));
   const ai=panel.querySelector(".ai-banner");
   if(ai)ai.after(extraYukari(4,"このサイトの秘密！","管理人さんとAIで作っている小説館なんだよ。","profile.html?design=otaku","管理人紹介 →"));
  }
  const latestLink=latest.querySelector("#latest-novel-link");
  if(latestLink)latest.append(extraYukari(9,"続きが待ちきれないっ！","今日も物語の続きを楽しんでね。",latestLink.getAttribute("href"),"最新話を読む →"));
  const workGrid=cross.querySelector(".work-grid");
  if(workGrid)workGrid.after(extraYukari(6,"あなたの推しはいるかな？","まだ登場していないキャラもリクエストしてね。","survey-character.html?design=otaku","キャラ希望投票 →"));
  const ch=Array.from(contents.querySelectorAll("a.chapter"));
  const messages=[[3,"ここから物語が広がっていくよ！","気になる話を選んでね。"],[2,"まだまだ続くよっ☆","気に入ったら感想も聞かせて！"],[9,"一緒に最後まで読もう！","ゆっくり楽しんでいってね♪"]];
  [15,30,45].forEach((n,i)=>{if(ch[n])ch[n].after(extraYukari(...messages[i],null,null,"ribbon"))});
  contents.append(extraYukari(8,"目次の最後までありがとう♪","読んだ感想を待ってるよ。","bbs.html?design=otaku","感想を書く →"));
  const mini=document.createElement("div");mini.className="yukari-guide-cluster";
  mini.append(extraYukari(0,"足跡を残してね！","訪問記念にひとこと♪","guestbook.html?design=otaku","足跡帳 →"),extraYukari(1,"更新をチェック！","新着情報はこちらっ。","history.html?design=otaku","更新履歴 →"),extraYukari(4,"雑談も大歓迎！","好きな作品の話をしようよ。","talk.html?design=otaku","雑談掲示板 →"),extraYukari(8,"お気に入りへ！","ほかのサイトにも遊びに行ってね。","links.html?design=otaku","リンク集 →"));
  surveyCluster.after(mini);
  if(menu){const items=Array.from(menu.querySelectorAll(":scope > a"));const a=items.find(n=>n.getAttribute("href")?.includes("fanart.html"));if(a)a.after(extraYukari(2,"交流はこちら☆","気軽に遊びにきてね！",null,null,"mini"));const m=items.find(n=>n.getAttribute("href")?.includes("members.html"));if(m)m.after(extraYukari(9,"工事中だよっ","完成を楽しみに待っててね♪",null,null,"mini"))}

  if(menu)menu.append(make(9,"ゆかりのおすすめ！","読者アンケートにも参加してね。みんなの一票が嬉しいな♪","survey-design.html?design=otaku","アンケート →"));
  // Nine new portraits: more in-flow positions, with the old artwork retained as fallback.
  const newCards=document.createElement("div");newCards.className="yukari-guide-cluster yukari-new-cluster";
  newCards.append(extraYukari(11,"懐かしいサイトを探検！","昔の個人サイトもたくさん集めたよ。","links.html?design=otaku","リンク集 →"),extraYukari(14,"更新時間をチェック♪","鮫島さんの制作日記や更新履歴を見てね。","history.html?design=otaku","更新履歴 →"),extraYukari(12,"思い出を一枚に！","イラストやファンアートの展示室もあるよ。","fanart.html?design=otaku","展示室 →"),extraYukari(13,"お便り待ってるね","足跡や感想を残してくれると嬉しいな。","guestbook.html?design=otaku","足跡帳 →"));
  mini.after(newCards);
  if(menu){menu.append(extraYukari(15,"ちょっとひと休み","紅茶でも飲んで、のんびりしてね。",null,null,"mini"));menu.append(extraYukari(10,"作品紹介もどうぞ","世界観や制作についてまとめているよ。","about.html?design=otaku","作品紹介 →","mini"))}
  latest.append(extraYukari(16,"えっ、もう読み終わったの！？","次のお話も楽しみに待っていてね♪",null,null,"ribbon"));
  const chapters=Array.from(contents.querySelectorAll("a.chapter"));
  [[7,10,"物語をじっくり考察！","登場人物の言葉にも注目してね。"],[22,16,"びっくりする展開も！？","ネタバレには気をつけてね。"],[37,15,"読書の合間に休憩♪","焦らず、好きなペースで読んでね。"],[52,17,"ここまで読んでくれたの？","ありがとう！ もう少しだよっ。"]].forEach(([n,p,t,l])=>{if(chapters[n])chapters[n].after(extraYukari(p,t,l,null,null,"ribbon"))});
  contents.append(extraYukari(18,"ご来訪ありがとうございます","感想も聞かせてもらえたら嬉しいです。","bbs.html?design=otaku","感想掲示板 →","ribbon"));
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
  const title=document.querySelector("main h1");if(title){const guide=make(...(data||[0,"ようこそ！","ごゆっくり楽しんでいってね♪"]));const gallery=["fanart.html","bbs.html","guestbook.html","talk.html"].includes(page)?document.querySelector("#posts"):null;if(gallery)gallery.after(guide);else title.after(guide)}
  if(page==="survey-design.html"||page==="survey-character.html"){const form=document.querySelector("#poll-form");if(form)form.after(make(9,"ご協力ありがとうっ！","投票は今後のサイトづくりの参考にするね。"))}
  const main=document.querySelector("main"),reader=main?.querySelector(".reader");
  const newGuide={"links.html":[11,"懐かしのネット巡回♪","リンク先にも遊びに行ってみてね。"],"history.html":[14,"更新の記録だよ","新しくなったところをチェック！"],"diary.html":[15,"紅茶を飲みながら","鮫島さんの日記を読んでみよう。"],"fanart.html":[12,"素敵な作品を記念に","投稿作品の展示を楽しんでね。"],"guestbook.html":[13,"お便りをありがとう！","訪問の記念に足跡を残してね。"],"bbs.html":[13,"感想をお待ちしています","気軽にひとこと書いてね。"],"talk.html":[15,"雑談しよっ♪","ゆっくりお話ししていってね。"],"chat.html":[15,"ひと休みしながらおしゃべり","みんなで楽しく交流しようね。"],"survey-design.html":[17,"投票ありがとう！","あなたの一票が励みになるよ。"],"survey-character.html":[16,"どんなキャラが来るのかな！？","みんなのリクエストが楽しみ！"],"profile.html":[18,"管理人さんのご紹介","これからもよろしくお願いします。"],"about.html":[10,"作品について","この小説の世界を紹介するね。"]}[page];
  if(main&&newGuide)main.append(extraYukari(...newGuide,null,null,"ribbon"));
  if(reader){
   reader.before(extraYukari(10,"今日はどんなお話かな？","じっくり物語を楽しんでね。",null,null,"ribbon"));
   reader.after(extraYukari(17,"最後まで読んでくれてありがとう！","よかったら感想も残してね♪",null,null,"ribbon"));
   reader.before(extraYukari(3,"読書の時間だよ♪","物語の世界へ、いってらっしゃい！",null,null,"ribbon"));
   reader.after(extraYukari(2,"おつかれさまっ！","今回のお話はどうだった？ 感想も聞かせてね。","bbs.html?design=otaku","感想掲示板 →"));
  }else if(main){
   const form=main.querySelector("#post-form");
   if(form)form.before(extraYukari(6,"ひとこと聞かせて♪","みんなで楽しい場所にしようね。",null,null,"ribbon"));
   const panels=Array.from(main.querySelectorAll(":scope > section"));
   if(panels.length>1)panels[panels.length-1].before(extraYukari(9,"ゆかりからのご案内！","ほかのページにも遊びに来てねっ。","index.html?design=otaku#contents","小説の部屋 →","ribbon"));
   main.append(extraYukari(8,"まだ帰っちゃだめだよ？","最新話やアンケートもチェックしてみてね♪","survey-character.html?design=otaku","キャラ希望投票 →"));
  }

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