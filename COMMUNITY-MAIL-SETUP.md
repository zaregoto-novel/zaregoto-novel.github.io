# 掲示板メール通知（5分間隔）
1. Supabase SQL Editor で community-mail-notifications.sql を実行。表示された notification_token は秘密情報として控える。公開しない。
2. https://script.google.com/home/projects/create で新しい Google Apps Script を作成。community-mail-notifications.gs のコードを貼り付け保存する。
3. プロジェクトの設定 → スクリプト プロパティに NOTIFICATION_TOKEN（SQLの結果）と、必要なら NOTIFICATION_EMAIL（受信先1件）を追加する。未設定なら実行アカウントのメールアドレスを使用。
4. エディタの関数選択で setupNotifications を選び、実行して Google の権限を承認する。接続テストメールが届けば5分周期のトリガーを設置できた可能性が高い。トリガー一覧も確認する。
5. 健全なテスト投稿を行い、5分周期の通知を確認する。画像の承認制は変えない。新規投稿・承認待ち・隔離をまとめて通知する。承認済みへの変更それ自体は通知しない。
送信はGoogleの割り当て内で実行。失敗時はカーソルを更新せず次回再試行する。メール送信直後の異常終了では重複する可能性がある。大量投稿時は1000件ずつ処理する。休止・削除された投稿の本文や画像は通知しない。古いイベントは通知後に手動で整理できる。公開Webアプリのデプロイ不要。停止するには stopNotifications を実行する。
