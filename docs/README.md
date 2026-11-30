# 設計・仕様ドキュメント一覧

`docs/` 配下には、本プロジェクトの要件定義・設計仕様・意思決定履歴をまとめています。開発や機能改修の前に本インデックスから該当仕様を確認してください。

## 最初に読むファイル

1. [../AGENTS.md](../AGENTS.md) — エージェント・開発者向けの作業規約と変更禁止の確定要件
2. [requirements.md](./requirements.md) — ユーザー要求・機能要件
3. [architecture.md](./architecture.md) — 技術構成・モジュール責務・採用パッケージ方針
4. [data-sources.md](./data-sources.md) — 和色データ出典ポリシー・非Wikipedia調査結果・新規出典追加手順
5. [data-schema.md](./data-schema.md) — JSON スキーマ・型定義・データ品質基準
6. [color-algorithms.md](./color-algorithms.md) — 色空間変換・CIEDE2000・配色選定アルゴリズム
7. [image-processing.md](./image-processing.md) — 画像色抽出・サンプリング・クラスタリング仕様
8. [ui-design.md](./ui-design.md) — 画面構成・テーマ・アクセシビリティ・バイリンガル表示設計
9. [pwa-offline.md](./pwa-offline.md) — PWA・Service Worker・オフライン更新 UX
10. [testing.md](./testing.md) — テスト方針・合格基準
11. [implementation-plan.md](./implementation-plan.md) — 開発フェーズと完了条件
12. [decision-log.md](./decision-log.md) — 決定事項（ADRサマリ）・暫定値・未決事項

## プロジェクトの基本方針

- TypeScript を正式採用する（`strict: true`、原則 `any` 禁止）。
- React＋Vite を基本構成とする。
- 初期版はサーバーレスとし、色計算・画像処理・ローカル永続化は端末内で完結させる。
- 和色データは色名・色値・出典を分離して管理し、出典ごとの色値差を統合・平均化しない。
- 色値の原本は正規化した sRGB HEX（`#RRGGBB`）とし、HSV・D50 Lab 等は実行時に一貫した条件で算出する。
- 配色選定は色相差を最優先し、候補は収録済み和色のみから選定する（架空色を生成しない）。
- 画像抽出の上位クラスタ表示数は 3 色とする。
- PWA の基本機能は初回ロード後、2回目以降オフライン利用可能にする。
- 公開先は GitHub Pages（`/japanese-color-pwa/`）を前提にベースパス・`HashRouter`・Service Worker スコープを整合させる。

## 仕様の読み方

- **確定**：ユーザーが明示的に選択・承認した要件（エージェント判断で変更しない）。
- **推奨**：仕様として採用を推奨する設計。
- **暫定**：実装・テストで妥当性を確認しながら調整可能な値。
- **未決**：選択が必要だが、判断時期まで固定しない事項。
