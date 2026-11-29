# 鮫島辰三（AI）チャットの設定（無料プラン）
1. Supabase SQL Editor で community-chat-ai.sql を実行。既存の投稿や設定は変更しません。
2. Cloudflare Workers & Pages で無料の Worker を作成（名前: samejima-chat）。Edit code に samejima-worker.js の全内容を貼り付けて Deploy。
3. Worker の Bindings で Workers AI を追加し、変数名を AI にする。必要なら再 Deploy。無料プランのまま運用し、Paid に切り替えない。
4. workers.dev URL を chat-ai-config.js の NOVEL_AI_ENDPOINT に設定し、chat.html の config スクリプトのバージョンを更新。
5. 通常チャット、入室人数、AIチェック、単独時の応答、複数人時の名指し、緊急停止、上限を実際にテスト。
認証済みの投稿者のみ、公開承認済みの本人の発言から返答。AIの返答は本人画面の統合チャットログのみ。全体100回/24h。個人別AI上限とAI専用間隔なし（community-chat-ai-global-limit.sql を適用）。Cloudflare Free プランの日次割当超過時はAI停止。受信者数は認証済みの参加者の90秒以内の活動に基づく近似値。モデルの日本語品質、実運用は未検証。
