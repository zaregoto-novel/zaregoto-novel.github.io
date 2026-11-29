#!/usr/bin/env python3
"""Update static SEO tags and sitemap; preserve novel text and hand-written descriptions."""
from pathlib import Path
from html import escape, unescape
import re
ROOT = Path(__file__).resolve().parents[1]
BASE = "https://zaregoto-novel.github.io/"
SITE = "世界の果てに、戯言を。"
PUBLIC = {"index.html","prologue.html","about.html","bbs.html","chat.html","fanart.html","talk.html","links.html","profile.html","diary.html","guestbook.html","history.html","survey-design.html","survey-character.html"}
DEFAULT = {
 "bbs.html":"小説の感想や考察を語る感想掲示板。読者同士の交流に。",
 "chat.html":"読者が交流するチャットルーム。作品や昔のオタク文化について語り合いましょう。",
 "fanart.html":"読者からのファンアートを紹介する頂き物展示室。",
 "talk.html":"好きな作品やオタク文化について語る雑談掲示板。",
 "links.html":"『世界の果てに、戯言を。』のリンク集。",
 "profile.html":"AIと人間の共同制作、管理人・サイトの紹介。",
 "diary.html":"架空のAI管理人・鮫島辰三（AI）の制作日記。",
 "guestbook.html":"訪問記念のひとことやキリ番報告を残せる足跡帳。",
 "history.html":"サイトの更新・改良の記録。",
 "survey-design.html":"ライトVer・ダークVer、好きなHPデザインへの読者投票。",
 "survey-character.html":"小説に登場してほしいキャラクターと希望の立ち位置を募集。"
}
def plain(text):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]*>", "", text))).strip()
def put(path):
    s = path.read_text(encoding="utf-8")
    title = re.search(r"<title>(.*?)</title>", s, re.S)
    if not title: return
    title = plain(title.group(1))
    name = path.name
    url = BASE + ("" if name == "index.html" else name)
    old = re.search(r'<!-- SEO_START -->.*?<meta name="description" content="([^"]*)"[^>]*>.*?<!-- SEO_END -->', s, re.S)
    if old: d=unescape(old.group(1))
    elif name in DEFAULT: d=DEFAULT[name]+"｜"+SITE
    else:
        article=re.search(r'<article[^>]*class="reader"[^>]*>(.*?)</article>',s,re.S)
        if not article: return
        paras=[plain(p) for p in re.findall(r'<p[^>]*>(.*?)</p>',article.group(1),re.S)]
        excerpt="".join(p for p in paras if p)[:90]
        d=title.split("｜")[0]+"。長編クロスオーバー二次創作小説。冒頭："+excerpt
    attr=lambda x:escape(str(x),quote=True)
    tags=['<meta name="description" content="'+attr(d)+'">','<link rel="canonical" href="'+url+'">']
    values={"og:type":"article" if article_page(name) else "website","og:site_name":SITE,"og:locale":"ja_JP","og:title":title,"og:description":d,"og:url":url,"og:image":BASE+"yukari-standing.webp","og:image:width":"1312","og:image:height":"1199","og:image:alt":"看板娘・時ノ宮ゆかり"}
    tags += ['<meta property="'+k+'" content="'+attr(v)+'">' for k,v in values.items()]
    tags += ['<meta name="'+k+'" content="'+attr(v)+'">' for k,v in {"twitter:card":"summary_large_image","twitter:title":title,"twitter:description":d,"twitter:image":BASE+"yukari-standing.webp"}.items()]
    block="<!-- SEO_START -->"+"".join(tags)+"<!-- SEO_END -->"
    if old: result=re.sub(r'<!-- SEO_START -->.*?<!-- SEO_END -->',lambda _:block,s,count=1,flags=re.S)
    elif re.search(r'<meta name="description"[^>]*>',s): result=re.sub(r'<meta name="description"[^>]*>',lambda _:block,s,count=1)
    else: result=s.replace("</head>",block+"</head>",1)
    if result!=s: path.write_text(result,encoding="utf-8")
def article_page(name): return bool(re.fullmatch(r"episode\d+\.html",name)) or name=="prologue.html"
files=[p for p in ROOT.glob("*.html") if p.name in PUBLIC or article_page(p.name)]
for p in files: put(p)
for p in ROOT.glob("*.html"):
    if p.name.startswith(("owner-","moderation")) or p.name=="members.html":
        s=p.read_text(encoding="utf-8")
        if not re.search(r'<meta name="robots"',s):
            p.write_text(s.replace("</head>",'<meta name="robots" content="noindex,nofollow"></head>',1),encoding="utf-8")
urls=sorted((BASE+("" if p.name=="index.html" else p.name) for p in files),key=lambda u:(u!=BASE,u))
sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('  <url><loc>'+escape(u)+'</loc></url>\n' for u in urls)+'</urlset>\n'
(ROOT/"sitemap.xml").write_text(sitemap,encoding="utf-8")
print(f"SEO: {len(files)} public pages, sitemap refreshed")
