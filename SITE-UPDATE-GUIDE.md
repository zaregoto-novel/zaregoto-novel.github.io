# Site update rules
- Site changes and diary entries: prepend dated entries under `<h2 id="history">更新履歴</h2>` in `history.html`. Keep all previous records.
- Novel publications: update the chapter list in `index.html`, keep the TOP `#latest-novel` section and its static link in sync; the latest display is also derived from the chapter list automatically. Do not add routine novel publication entries to `history.html`.
- Preserve the B retro theme, analytics and community safety. The members page is intentionally a decorative construction page, not a real membership service.

- 制作日記は必ず架空のAI管理人「鮫島辰三（AI）」の一人称（わし）で執筆し、各記事に `<p class="diary-author">執筆：鮫島辰三（AI）</p>` を付ける。人間の管理人は「鮫島辰三（人間）」として区別する。年配のオタクらしい親しみやすい語り口、当時風の表現を適度に用い、実体験や未実施の作業は捏造しない。

- 全公開HTMLに `<link rel="stylesheet" href="otaku-theme.css?v=1"><script src="site-design.js?v=1"></script>` を head の末尾に残す。新規小説ページにも入れること。既存の通常版とCオタク版の切替・時ノ宮ゆかりの画像・独立した明暗設定を維持する。
