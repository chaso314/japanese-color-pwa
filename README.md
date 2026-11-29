# 和色検索・配色提案 Webサイト＋PWA 仕様書

この一式は、Antigravity等のAIコーディングエージェントに渡すためのプロジェクト仕様書です。

## 最初に読むファイル

1. `AGENTS.md` — エージェント向けの作業規約・実装制約
2. `docs/requirements.md` — ユーザー要求・機能要件
3. `docs/architecture.md` — 技術構成・責務分割
4. `docs/data-schema.md` — JSON・型・データ品質
5. `docs/color-algorithms.md` — 色変換・配色選定
6. `docs/image-processing.md` — 画像色抽出・クラスタリング
7. `docs/ui-design.md` — 画面構成・操作
8. `docs/pwa-offline.md` — PWA・オフライン
9. `docs/testing.md` — テスト方針・合格基準
10. `docs/implementation-plan.md` — 実装フェーズ・完了条件
11. `docs/decision-log.md` — 決定事項・暫定事項・未決事項

## プロジェクトの概要

伝統色・近現代の和色・慣用色を検索し、和色だけを使った配色候補を提示する、レスポンシブWebサイト＋PWAを構築する。PC・スマートフォンで利用し、初回アクセス後は主要機能をオフラインでも利用できることを目指す。

## 基本方針

- TypeScriptを正式採用する。
- React＋Viteを基本構成とする。
- 初期版はサーバーレス。色計算・画像処理はブラウザ内で実行する。
- 和色データは出典を保持し、出典ごとの色値差を統合・平均化しない。
- 色値の原本は正規化したsRGB HEX（`#RRGGBB`）。HSV・Lab等は実行時に算出する。
- 配色選定は色相差を最優先する。
- 画像抽出の表示上位クラスタ数は3色。
- PWAの基本機能は2回目以降オフライン利用可能にする。
- 初期公開先はGitHub Pagesを想定する。公開先に依存するパス設定を検証する。

## 仕様の読み方

- **確定**：ユーザーが明示的に選択・承認した要件。
- **推奨**：仕様として採用を推奨する設計。
- **暫定**：実装・テストで妥当性を確認してから確定する値。
- **未決**：選択が必要だが、現時点では固定しない事項。

暫定値を確定仕様として扱わないこと。判断が必要な場合は、勝手にユーザー要件を変更せず、影響範囲と選択肢を提示する。

## 開発環境・採用技術（Phase 7 時点）

- Node.js `>= 20.19.0`（検証環境: `v24.14.1` / `npm 11.11.0`）

| 領域             | パッケージ                                        | 導入バージョン                  | 採用理由                                                |
| ---------------- | ------------------------------------------------- | ------------------------------- | ------------------------------------------------------- |
| UI               | `react` / `react-dom`                             | `19.3.1`                        | 仕様推奨構成。安定版 React 19 系                        |
| ルーティング     | `react-router`                                    | `7.18.7`                        | `HashRouter` による静的ホスティング対応                 |
| ビルド           | `vite`                                            | `8.4.0`                         | 高速な開発サーバーと静的ビルド                          |
| React プラグイン | `@vitejs/plugin-react`                            | `6.3.0`                         | Vite 8 正式対応版（Oxc ベース）                         |
| PWA              | `vite-plugin-pwa`                                 | `2.0.0`                         | Vite 8 対応・Workbox precache・手動更新プロンプト制御   |
| 3D描画           | `three`（型: `@types/three`）                     | `0.187.0`                       | 遅延読み込み HSV 円柱描画・InstancedMesh＋OrbitControls |
| 言語             | `typescript`                                      | `6.0.3`                         | 厳格型検査と `typescript-eslint` 互換性の両立           |
| 色計算           | `colorjs.io`                                      | `0.7.1`                         | sRGB / D50 Lab / HSV 変換と CIEDE2000（ΔE00）計算       |
| JSON検証         | `zod`                                             | `4.6.7`                         | `exactOptional` による厳格型整合と実行時データ検証      |
| ローカル保存     | `dexie`（テスト: `fake-indexeddb`）               | `4.4.7`（`6.2.8`）              | IndexedDB スキーマ・トランザクション管理とテスト再現    |
| テスト           | `vitest` / `@testing-library/react` / `happy-dom` | `5.1.2` / `16.3.3` / `21.0.4`   | Vite 8 互換の単体・コンポーネントテスト基盤             |
| E2Eテスト        | `@playwright/test`                                | `1.65.1`                        | 実ブラウザ（Chromium）E2E・オフライン・PWA検証          |
| Lint / Format    | `eslint` / `typescript-eslint` / `prettier`       | `10.16.0` / `8.74.0` / `3.10.1` | `any` 禁止・Flat Config・コード整形統一                 |

※ 色空間条件は全処理で **sRGB（D65）↔ CIELAB（D50 / CIE 1931 2° / Bradford色順応）** に統一している。

## 主な機能

1. **和色検索 (`/`)**: 色名・読み（ひらがな/カタカナ正規化）・ローマ字・英訳名・タグ・色系統・カテゴリ・`#` 始まり HEX 部分一致検索、ランダム表示切替。
2. **和色配色提案 (`/harmony`)**: 基準色・+120°・-120°・+180°（補色）の4系統×明度3段階＝計12色を収録済み和色のみから選定。無彩色時は低彩度/無彩色軸で提案し、不足枠は人工色で埋めず不足理由を明示。
3. **3D HSV色空間パレット (`/palette-3d`)**: Three.js 遅延読み込みによる HSV 円柱（H=角度・S=半径・V=高さ）可視化。標準/軽量モード、視点切替（斜め/上面/側面）、WebGL 非対応・低性能環境向けの 2D SVG 極座標マップ＆キーボード対応一覧。
4. **画像からの色抽出 (`/extract`)**: 画像ファイル選択・端末カメラ (`capture="environment"`)・ライブカメラ (`getUserMedia`)・矩形範囲選択に対応。Canvas + Web Worker 上で端末内処理（外部送信なし）し、上位3クラスタ＋近似和色を表示。
5. **和色辞典 (`/dictionary`, `/dictionary/:colorId`)**: 解説（日英対応）・由来・出典・利用条件・同一色名の出典別色値切替・近似色（CIEDE2000順）閲覧。
6. **お気に入り・保存配色 (`/saved`)**: IndexedDB によるローカル永続化（オフライン利用可）。
7. **日英バイリンガル表示 (`JA / EN`)**: ヘッダーの `JA / EN` トグルでアプリ内 UI・和色英語訳（`Sakurairo (桜色)` ＋ 英語名・英語解説）へ切替。日本語モードの既存表記は不変とし、和色名・HEX/RGB/HSV 値には `translate="no"` を付与してブラウザ自動翻訳による誤訳を防止。

## 開発・検証コマンド

```bash
npm run dev          # 開発サーバー起動 (base: "/")
npm run build        # 本番ビルド (base: "/japanese-color-pwa/"、VITE_BASE_PATH で変更可)
npm run preview      # ビルド成果物のプレビュー
npm run typecheck    # TypeScript strict 型検査 (app + node)
npm run lint         # ESLint 静的解析
npm run format       # Prettier コード整形
npm run format:check # Prettier 整形チェック
npm run test         # Vitest 単体・統合テスト実行
npm run test:e2e     # Playwright Chromium E2E テスト実行 (事前に npm run build 実行推奨)
```

## 対応ブラウザ・データ品質・既知の制約

- **対応ブラウザ対象**: モダンブラウザ（Chrome / Edge / Firefox / Safari の直近2メジャー版相当）。Service Worker・IndexedDB・HTTPS（ローカルは `localhost` / `127.0.0.1`）環境を前提とする。
- **初回オンライン要件**: 初回アクセスおよび PWA インストールにはオンライン接続が必要。初回ロード完了後は検索・辞典・配色提案・保存・3Dパレット・画像ファイル抽出をオフラインで利用可能。
- **データの出典と HEX 近似値**: 公開和色は現在 **387色・851色値（複数出典保持213色・Dataset v0.3.0）** を収録し、全387色に英訳名（`englishName`）・英語解説（`englishDescription`）を付与。`src/data/sources.json` に4つの公開出典・ライセンス（JIS Z 8102:2001 和名147色参考換算値・Wikipedia日本語版『日本の色の一覧』『Category:色名』記事群・Wikipedia英語版『Traditional colors of Japan』、CC BY-SA 4.0 等）・確認日を記録。HEX 値は歴史的染料や染織物を完全再現するものではなく、デジタル表示上の近似値。
- **色空間・3D表示の制約**: HSV 円柱は探索・ナビゲーション用途であり知覚均等ではない（色差・近似検索には D50 Lab の CIEDE2000 を使用）。WebGL 非対応端末では自動的に 2D SVG 極座標マップへフォールバックする。
- **カメラ・クリップボード権限**: ライブカメラおよび Clipboard API は HTTPS（または `localhost`）とユーザー権限許可が必要。非対応環境ではファイル選択やテキスト選択フォールバックが動作する。
- **同期対象外**: ユーザーアカウント・クラウド同期は初期版対象外（端末内 IndexedDB のみ保存）。

## GitHub Pages 公開パス設計・PWA オフライン

- `vite.config.ts` で `command === "build"` の場合は `base: "/japanese-color-pwa/"`（環境変数 `VITE_BASE_PATH` 指定時はその値）、開発サーバー起動時は `base: "/"` を使用する。
- `manifest.webmanifest` の `start_url` / `scope` と Service Worker スコープを `base` に連動させている。
- `registerType: "prompt"` により初回アクセスでアプリシェル・和色データを precache し、更新時は画面上のバナーからユーザー操作で切り替える（IndexedDB のお気に入り・保存配色は保持）。
- GitHub Actions によるデプロイ定義を `.github/workflows/deploy.yml` に用意している。
- 静的ホスティングでのリロード問題を避けるため、`HashRouter` を採用している。
