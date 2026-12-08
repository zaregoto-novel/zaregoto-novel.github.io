# 高速概読 v8.0 診断台帳

2026-12-08：手動基準測定。GitHub単独読取856ms、Drive単独OCR読取5774ms（358画面、25249行）。統合取得・抽出3335ms、6抜粋実読・5採用、overviewの保存とcommit/main照合成功。統合コミット 7cf449c8e8f70838c5ea452004456506c5356323。手動の結果を定刻成功に加算しない。

定期実行の診断は A=GitHub単独、B=Drive単独（取得後に診断保存）、C=統合取得・分析・保存。実行予定・実開始と種別を区別し、実ツール結果のない報告は失敗扱い。原文・非公開IDを記録しない。診断は精読・概読の進捗に加算しない。

- A GitHub実接続: 2026-12-08T07:48:49.911Z UTC, read_ms=352, prior_blob=74cc511695fb6169ad13f6545e4d657b18c042e0; 実行種別は履歴照合で判定。

- A GitHub実接続: 2026-12-08T08:49:12.897Z UTC, read_ms=300, prior_blob=b48df17a7b53eb9599471da79546377d7ceac816; 実行種別は履歴照合で判定。

- A GitHub実接続: 2026-12-08T09:46:31.582Z UTC, read_ms=268, prior_blob=540c88459820a19121deed53b490541cccd7fb4b; 実行種別は履歴照合で判定。

- B Drive実取得: 2026-12-08T10:47:50.828Z UTC, drive_ms=1692, chars=166275, lines=5678, prior_blob=0f903bf6dea0a8a83c699cb4f05b1ac987fb7a6f; 実行種別は履歴照合で判定。

- B Drive実取得: 2026-12-08T11:51:43.607Z UTC, drive_ms=1688, chars=166275, lines=5678, prior_blob=5741bc58b5f078cd09c81a8a45d3eb7aa79c3978; 実行種別は履歴照合で判定。
