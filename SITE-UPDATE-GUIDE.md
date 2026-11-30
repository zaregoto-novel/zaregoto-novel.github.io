# Site update rules
- Site changes and diary entries: prepend dated entries under `<h2 id="history">更新履歴</h2>` in `history.html`. Keep all previous records.
- Novel publications: update the chapter list in `index.html`, keep the TOP `#latest-novel` section and its static link in sync; the latest display is also derived from the chapter list automatically. Do not add routine novel publication entries to `history.html`.
- Preserve the B retro theme, analytics and community safety. The members page is intentionally a decorative construction page, not a real membership service.

- 制作日記は必ず架空のAI管理人「鮫島辰三（AI）」の一人称（わし）で執筆し、各記事に `<p class="diary-author">執筆：鮫島辰三（AI）</p>` を付ける。人間の管理人は「鮫島辰三（人間）」として区別する。年配のオタクらしい親しみやすい語り口、当時風の表現を適度に用い、実体験や未実施の作業は捏造しない。

- 全公開HTMLに `<link rel="stylesheet" href="otaku-theme.css?v=8"><script src="site-design.js?v=7"></script>` を head の末尾に残す。新規小説ページにも入れること。既存の通常版とCオタク版の切替・時ノ宮ゆかりの画像・独立した明暗設定を維持する。

- 入口と両デザインのTOPは同じ `index.html` を使用する。クエリなし・ハッシュなしで入口、`?design=classic` で通常版、`?design=otaku` でオタク版を表示。入口の SITE_ENTRANCE_START/END、head 内の入口用 CSS と初期化スクリプトを保存する。小説の目次・最新話は従来通り index.html の既存セクションだけを更新する。小説・日記・更新履歴・掲示板・チャット等は両版で同じファイルとデータを使い、二重更新しない。既存の #contents / #latest-novel リンクは直接表示できる。新しい公開HTMLにも共通デザインスクリプトを入れる。

- オタク版C MAXは otaku-theme.css に集約。index.html の c-max-strip、c-max-side、c-max-banners はオタク版専用装飾で通常版では非表示。既存の目次・日記・交流機能は共通のまま維持する。

- 看板娘の9種類の差分は yukari-poses.webp と site-design.js の mountYukari / yukariCard、otaku-theme.css に共通化。通常版では非表示。新規小説ページにも共通スクリプトとCSSを残す。

- オタク版TOPの立ち絵2種は index.html の .yukari-standing と yukari-standing.webp、otaku-theme.css で表示する。通常版では非表示。TOP更新時に削除しない。

- オタク版のフォント構成はタイトル Rampart One、メニュー・ボタン DotGothic16、ゆかりの案内 Mochiy Pop One、NEW・お知らせ Reggae One。Google Fontsの共通CSSと代替フォントを利用し、通常版・入口・小説本文の明朝体は維持する。

- 入口TOPは全面左右二分割。左は通常版、右はC MAXの配色・フォント・時ノ宮ゆかりの立ち絵。各版の保存済み明暗設定に合わせ、スマホも左右二分割を維持する。入口用CSSと両リンクを保護する。

- 入口TOP V2では「世界の果てに、」と「戯言を。」を中央境界の左右に連続表示する。入口は比較しやすいよう固定の通常版明色／オタク版暗色を使用し、入室後の保存済み明暗設定は保持する。

- 入口TOP V3はバージョン名・説明文を省略し、大きな連続タイトルを主役にする。右半面はMochiy Pop Oneとピンクの縁取りを使った美少女ゲーム風ロゴ。左右のリンク・画像・既存コンテンツを維持する。

- 入口TOP V4ではタイトル全文を左右の半面に同じ幅で描き、中央でクリップして色・書体を切り替える。左右の共通グリッド行・画像領域・ENTERボタン寸法を保持する。

- 読者アンケート survey-design.html / survey-character.html は両版共通。poll.js と novel-db.js、community-survey.sql を使用。投票受付はSQL設定と既存の交流機能受付状態に従う。自由記述は管理人のみSQL Editorで閲覧し、公開集計はデザイン投票だけ。既存の掲示板や小説データは変更しない。

- 今後の公開名称は「ライトVer」「ダークVer」。内部の design=classic / design=otaku と投票の choice 値は互換性のため維持。キャラクターアンケートの既存 reason 欄は「どういう立ち位置で登場させたいか」として使う。過去の回答やDB設定を壊さない。

- ダークVerのゆかり追加イラストは yukari-welcome.webp / yukari-point.webp / yukari-present.webp / yukari-peace.webp / yukari-read.webp / yukari-invite.webp / yukari-cheer.webp / yukari-bye.webp。追加画像が未登録の場合は従来の高画質スプライトを表示する。画像を登録してもライトVerには表示しない。

- ダークVerの追加ゆかり配置は site-design.js の extraYukari と mountYukari、otaku-theme.css の yukari-extra-placement で管理する。TOPの目次区切りと各話の本文外・交流ページに配置し、ライトVerでは非表示。登録済みの8種類の高画質WebPを再利用する。

- SEO: 新規公開話には固有のタイトル・本文冒頭に基づく説明文、正規URL（designクエリなし）、OGP/Twitter共有情報をHTMLのheadに付ける。sitemap.xmlへ公開URLを追加。tools/update_seo.py を実行すれば既存の本文と明示的な紹介文を維持しつつ不足分を補完する。検索エンジン所有権確認用のタグやファイルは削除しない。

- チャットログ管理：community-chat-log-moderation.sql をSupabase SQL Editorで実行する。moderation-v8.html のチャット選択時に入退室イベントと自動挨拶が表示され、個別・一括で公開欄から除去できる。moderation_hidden は入室回数制限を維持するための非表示フラグであり、通常投稿、入室状態、AI利用回数には影響しない。既存の2日経過後の掃除は維持する。将来 roster RPC を更新する場合は moderation_hidden の条件を維持する。

## IndexNow
- 公開サイトマップに掲載されるルートHTMLのみを対象にする。管理者・会員向けURLは送信しない。認証用の公開テキストファイルを削除しない。
- mainへのHTML／サイトマップ更新時、IndexNow workflowが差分を検出し、公開確認後に通知する。制作日記・新話・修正を対象とする。初回または失敗時は Actions > IndexNow > Run workflow で全公開URLを通知できる。通知の受付は検索掲載を保証しない。

## 小説執筆方針（2026/11/30）
- 第61話以降は短い場面を多数切り替える形式を常用せず、中心人物と事件を絞り、場面の因果・行動・心理描写・会話を掘り下げる。必要に応じて数話単位で事件を展開する。
- 月姫は旧作を基準とし、遠野志貴は一人称「俺」、シエルは「先輩」、アルクェイドは「アルクェイド」。魔眼殺しの眼鏡を掛けた状態で通常は死の線を見ない。直死の魔眼を安易な万能能力にしない。
- 海皇紀のファン・ガンマ・ビゼンは老人語（じゃろう、じゃのう等）を使わせず、余裕と機転を持つ船長として描く。トゥバン・サノオ（表記は原作準拠）は兵法者であり単なる船員扱いを避ける。ファンはトゥバンを「おっさん」と呼ぶことがある。口調や人物設定の不確かな部分は原作の台詞を捏造せず自然な新規会話にする。
- 新規公開ページは共通CSS・JSの現在版（v=9）を使用する。

## 主要5人物の設定・描写チェック（第65話以降、2026/11/30）
原作小説の人物像を優先。2004年前後を軸にした本作の独自時間軸と、原作後年の変化を混同しない。公開前に次の一人称・呼称・行動原理をチェックする。原文の長い引用や未確認の原作台詞の断定はしない。
- 犀川創平（S&M）：一人称「僕」、萌絵は「西之園君」。N大学の工学系研究者。頭脳明晰だが世俗的な事柄には無頓着。煙草・コーヒーなどは場面に応じて。現象と仮説、定義と実証を分離する。萌絵の能力を尊重しつつ、質問の前提を疑い、答えを急がない。全知の解説役や人道的な説教役にはしない。
- 真賀田四季（S&M／四季）：一人称「私」。丁寧で簡潔な言葉、独立した思考と知的好奇心。人間と機械・自己と他者・時間などの定義を問い、相手の思考を観察する。道徳的な正解に導く母性的指導者、万能の予言者にしない。複数人格等は原作時期・文脈を確認し、設定を単純化しない。
- 哀川潤（戯言）：一人称「あたし」。人類最強の請負人。豪快で口が悪く、好奇心と行動力、自信、洞察力を持つ。腕力だけでなく状況把握・判断も描く。善意だけで行動する保護者にしない。いーちゃんの「哀川さん」呼びには時々名前で呼ぶよう訂正し、通常は「潤さん」。やり取りを毎回反復しない。女性らしさの固定観念で語尾を変えない。
- いーちゃん（戯言遣い）：地の文・台詞の一人称「ぼく」で統一。玖渚友は原則「玖渚」（関係・場面に応じ「友」）、哀川潤は上記。語り手として自分の解釈を事実と混同し、自己矛盾、皮肉、自己防衛、言葉遊びを見せる。実際には他人を気にかけることもあるが、自分を無私の善人・倫理の代弁者として描かない。実名を付けない。
- 玖渚友（青色サヴァン）：一人称「僕様ちゃん」、ぼくを「いーちゃん」と呼ぶ。青髪、コンピュータと情報処理の卓越した能力、独自の生活感覚、明るく無邪気に見えるテンション、いーちゃんへの強い関心。口癖「うに」等は適度に。一般常識に優れた万能の人格者・単なる可愛いマスコットにしない。技術的好奇心と対人認識のずれを描く。後年の変化を初期設定に混入させない。
- 5人全員が同じ倫理観でナギを導く展開を避け、知りたいこと、恐れること、選ぶ行動を区別する。ユーザーの既存指示（西之園君、潤の苗字呼び訂正）を優先。第64話以前は今回の修正対象外。
- 確認資料：講談社『すべてがFになる』https://www.kodansha.co.jp/book/products/0000158123 、アニメ公式キャラクター https://www.f-noitamina.com/character/ 、OVA公式 https://zaregoto-series.com/ova/ （キャストインタビュー含む）、講談社『人類最強の初恋』https://www.kodansha.co.jp/book/products/0000342075 。口調の補足はファン資料と従来のユーザー指定を参考にした。原作全巻との直接照合は未実施。
