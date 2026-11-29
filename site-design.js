/* Shared theme switch. The original B design and its brightness preference are retained. */
(function(){
"use strict";
const root=document.documentElement;
const get=(k)=>{try{return localStorage.getItem(k)}catch{return null}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let mode=get("zaregoto-design")==="otaku"?"otaku":"classic";
let light=get("zaregoto-otaku-light")==="1";
function apply(){root.dataset.siteDesign=mode;root.dataset.otakuLight=light?"1":"0"}
apply();
document.addEventListener("DOMContentLoaded",()=>{
 const header=document.querySelector("header");if(!header)return;
 const wrap=document.createElement("div");wrap.className="site-design-controls";
 const sw=document.createElement("button");sw.type="button";sw.id="site-design-switch";
 const update=()=>{sw.textContent=mode==="classic"?"★ オタクVer.":"通常Ver.へ戻る";sw.setAttribute("aria-pressed",String(mode==="otaku"))};
 sw.onclick=()=>{mode=mode==="classic"?"otaku":"classic";set("zaregoto-design",mode);apply();update()};
 let bright=document.getElementById("theme");
 if(!bright){bright=document.createElement("button");bright.type="button";bright.id="theme";bright.textContent="明暗切替";bright.addEventListener("click",()=>{document.body.classList.toggle("dark");set("theme",document.body.classList.contains("dark")?"dark":"light")});if(get("theme")==="dark")document.body.classList.add("dark")}
 bright.addEventListener("click",e=>{if(mode!=="otaku")return;e.preventDefault();e.stopImmediatePropagation();light=!light;set("zaregoto-otaku-light",light?"1":"0");apply()},true);
 wrap.append(sw,bright);header.append(wrap);update();
 const hero=document.querySelector(".hero");if(!hero)return;
 const guide=document.createElement("aside");guide.className="otaku-mascot";
 const im=document.createElement("img");im.src="yukari-mascot.webp";im.alt="時ノ宮ゆかり（当サイトのマスコット）";im.width=112;im.height=124;
 const words=document.createElement("div");const name=document.createElement("strong");name.textContent="★ 時ノ宮ゆかり ★";const line=document.createElement("p");line.textContent="いらっしゃい。せっかく来たんだから、ゆっくりしていけば？";const note=document.createElement("small");note.textContent="当サイトの看板娘・案内役";words.append(name,line,note);guide.append(im,words);hero.append(guide);
});
})();