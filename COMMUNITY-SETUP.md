# 交流機能の初期設定（管理者用）
現時点は未接続。読者の投稿は受け付けない。専用Supabaseプロジェクトを作り、community-schema.sql をSQL Editorで実行する。匿名ログインを有効にし、Cloudflare Turnstileのサイトキーとシークレットを発行し、Supabase AuthのCAPTCHA保護を設定する。Turnstile許可ホストは現在のGitHub Pagesホストと移転先。シークレットはSupabase側のみに保存し、GitHubに書かない。community-config.js には公開可能なURL、publishable key、Turnstile site keyのみを入れる。匿名認証、読み取り、投稿、画像承認、連投制限、非公開処理をテストしてから受付開始のお知らせに変える。匿名利用は実名・メール登録不要だが、裏側で匿名認証IDが生成される。画像は承認前非公開。管理者専用の画像確認・公開承認・非公開・削除画面（moderation.html）を追加済み。community-moderation.sql を初期スキーマの後に実行し、専用の非匿名管理者アカウントを作成して、そのUUIDを novel_private.moderators に登録する。管理者ログインはCAPTCHA付き・セッション非永続化。管理権限はデータベース側で検証する。匿名ユーザーには管理者権限を与えない。実際の環境で権限・画像公開前非表示・削除を確認するまで運用開始しない。チャットは24時間分のみ表示され、古いデータは定期削除が必要。無料枠を超えないよう監視する。スパム・大量通信防止は完全ではない。
## URL移転
個人アカウントの名称は変更しない。新しい無料Organizationを作り、利用可能な名前を確認する。organization名.github.ioのリポジトリへ現在の全ファイルを移行し、Pagesをmain/rootで公開。旧URLの案内は新サイトの公開確認後に変更する。過去の公開コミットや旧URLから個人名が判明する可能性がある。カウンターの共通キーは維持するが、ブラウザーの管理者モードは新URLで再設定する。

## 安全機能（必須）
community-safety.sql を community-install.sql の後に実行する。初期状態は全交流停止。管理者認証後に moderation.html で停止・再開。投稿・一覧取得のサーバー側停止、複数URL、反復文字、メールアドレスらしい記述、重複投稿の自動隔離、全体の投稿数制限を追加。隔離は公開一覧から除外し、管理画面で理由確認・承認・完全削除ができる。AIによる意味や画像の判定は未実装。完全な荒らし防止ではない。再開前に匿名・管理者・停止時のAPI拒否をテスト。管理画面が使えない場合はSQL Editorで update novel_private.community_settings set enabled=false where singleton; を実行して緊急停止できる。
