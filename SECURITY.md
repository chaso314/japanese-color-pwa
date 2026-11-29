# セキュリティポリシー (Security Policy)

## サポート対象バージョン

本プロジェクト（和色パレット PWA）は静的 Web アプリケーションとして配信されており、`main` ブランチの最新リリースのみがサポート・更新対象となります。

## セキュリティ設計上の前提

- サーバーサイド処理・ユーザーアカウント・外部データベースを持たないクライアント完結型 PWA です。
- 画像抽出（Canvas / Web Worker）やローカル保存（IndexedDB）はすべてブラウザ端末内で完結し、外部サーバーへ画像や個人情報を送信しません。

## 脆弱性の報告方法

セキュリティ上の脆弱性や懸念を発見された場合は、公開の Issue には記載せず、リポジトリの **Security → Advisories → Report a vulnerability**（Private vulnerability reporting）から非公開でご報告ください。
