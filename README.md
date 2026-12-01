# 和色パレット（Japanese Color Palette PWA）

> A serverless, offline-capable TypeScript PWA for searching 430+ traditional, modern, and conventional Japanese colors (_washoku_), exploring an interactive 3D HSV palette, extracting dominant colors from images on-device, and generating 4-direction × 3-lightness color harmonies from documented sources (with in-app JA / EN switching).

日本の伝統色・近現代の和色・慣用色を検索し、出典と測色根拠を確認しながら和色だけで構成された配色提案・3D探索・画像色抽出・辞典閲覧を行えるレスポンシブ Web サイト＋PWA です。初期版はサーバーレス設計で、色計算・画像処理・ローカル保存はすべてブラウザ内で完結します。

- **公開サイト（GitHub Pages）**: https://chaso314.github.io/japanese-color-pwa/

---

## 主な機能

1. **和色検索 (`/`)**: 色名・読み（ひらがな/カタカナ正規化）・ローマ字・英訳名・タグ・色系統・カテゴリ・`#` 始まり HEX 部分一致検索、ランダム表示切替。
2. **和色配色提案 (`/harmony`)**: 基準色・+120°・-120°・+180°（補色）の4系統×明度3段階＝計12色を収録済み和色のみから選定（色相差最優先）。無彩色時は低彩度/無彩色軸で提案し、不足枠は人工色で埋めず不足理由を明示。CSS 変数・JSON・CSV での一括コピーにも対応。
3. **3D HSV色空間パレット (`/palette-3d`)**: Three.js 遅延読み込みによる HSV 円柱（H=角度・S=半径・V=高さ）可視化。標準/軽量モード、視点プリセット（斜め/上面/側面）、WebGL 非対応・低性能環境向けの 2D SVG 極座標マップ＆キーボード対応一覧。
4. **画像からの色抽出 (`/extract`)**: 画像ファイル選択・端末カメラ (`capture="environment"`)・ライブカメラ (`getUserMedia`)・矩形範囲選択に対応。Canvas + Web Worker 上で端末内処理（外部送信なし）し、上位3クラスタ＋近似和色（CIEDE2000順）を表示。
5. **和色辞典 (`/dictionary`, `/dictionary/:colorId`)**: 解説（日英対応）・由来（日英対応）・タグ・出典・利用条件・同一色名の出典別色値切替（統合・平均化なし）・近似和色閲覧。
6. **お気に入り・保存配色 (`/saved`)**: IndexedDB（Dexie）によるローカル永続化（オフライン利用可）、保存配色の CSS / JSON / CSV 一括コピー、および Zod 検証付き JSON バックアップのエクスポート／非破壊インポート。
7. **日英バイリンガル表示 (`JA / EN`)**: ヘッダーの `JA / EN` トグルでアプリ内 UI・英語訳名（例: `Sakurairo (桜色)` / `Cherry blossom pink`）・英語解説・英語由来・タグ・出典メタデータを切替。日本語モードの既存表記は不変とし、和色名と HEX / RGB / HSV 値には `translate="no"` を付与。

---

## クイックスタート・開発コマンド

- **動作環境**: Node.js `>= 20.19.0`（Lockfile との整合検証環境: Node `v24.14.1`）

```bash
git clone https://github.com/chaso314/japanese-color-pwa.git
cd japanese-color-pwa
npm ci
npm run dev
```

| コマンド                                  | 用途                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                             | 開発サーバー起動 (`base: "/"`)                                           |
| `npm run build`                           | 本番ビルド (`base: "/japanese-color-pwa/"`、`VITE_BASE_PATH` で上書き可) |
| `npm run preview`                         | ビルド成果物のローカルプレビュー                                         |
| `npm run typecheck`                       | TypeScript strict 型検査 (`app` + `node`)                                |
| `npm run lint`                            | ESLint 静的解析（`any` 禁止・React Hooks 検証）                          |
| `npm run format` / `npm run format:check` | Prettier コード整形 / 整形チェック                                       |
| `npm run test`                            | Vitest 単体・統合テスト実行（データ検証・マンセル変換テスト含む）        |
| `npm run test:e2e`                        | Playwright Chromium E2E テスト実行（事前に `npm run build` 実行推奨）    |

---

## 技術構成概要

- **フロントエンド**: React + TypeScript (`strict: true`) + Vite + React Router (`HashRouter`)
- **PWA / 永続化**: `vite-plugin-pwa` (Workbox precache + 手動更新プロンプト) + Dexie (IndexedDB)
- **色空間・3D・画像**: `colorjs.io` (`sRGB D65 ↔ CIELAB D50 / CIE 1931 2° / Bradford`、CIEDE2000) + Three.js (`InstancedMesh`) + Web Worker (`k-means++`)
- **品質管理**: Zod（JSON 実行時検証）+ ESLint + Prettier + Vitest + Playwright

詳細なモジュール構成と導入パッケージ選定理由は [docs/architecture.md](file:///home/chaso4pop/Projects/japanese-color-pwa/docs/architecture.md)、現在バージョンの正本は [package.json](file:///home/chaso4pop/Projects/japanese-color-pwa/package.json) を参照してください。

---

## 和色データ・出典・既知の制約

- **収録規模（Dataset v0.5.1）**: 公開 **462色・1,253色値・7出典**（全公開色に日英解説・英訳名・英語由来・出典/注記英語メタデータを付与、[dataset-version.json](file:///home/chaso4pop/Projects/japanese-color-pwa/src/data/dataset-version.json)）。
- **出典の分離管理**: Wikimedia 系出典（Wikipedia日本語版/英語版・JIS参考換算値）に加え、非Wikipedia出典として **OSA 1943 修正マンセル表色系（ASTM D1535 + Illuminant C→D65 Bradford）による JIS Z 8102 マンセル値の独自測色換算**、**Wikidata (`CC0 1.0`) 構造化和色・国鉄制定色データ**、および **J-STAGE 査読学術論文（大前 1988『かさねの色目』第1表のマンセル測色値）** を統合し、同一色名でも出典ごとの色値差を統合せず独立保持しています（[sources.json](file:///home/chaso4pop/Projects/japanese-color-pwa/src/data/sources.json)）。
- **HEX 近似値に関する注記**: 表示される HEX / RGB / HSV 値は歴史的な天然染料・染織物の物理色を完全再現するものではなく、デジタル表示上の近似値です。
- **初回オンライン要件・ブラウザ前提**: 初回アクセスと PWA インストールにはオンライン接続が必要です。2回目以降は主要機能をオフライン利用できます。ライブカメラと Clipboard API は HTTPS（または `localhost`）とユーザー権限許可が必要です。ユーザーアカウント・クラウド同期は初期対象外です。
- **GitHub Pages 公開設計**: `vite.config.ts` で本番ビルド時に `base: "/japanese-color-pwa/"` を適用し、`manifest.webmanifest` / Service Worker / `HashRouter` と整合させています。自動デプロイ定義は [deploy.yml](file:///home/chaso4pop/Projects/japanese-color-pwa/.github/workflows/deploy.yml) にあります。

---

## ライセンス（コードとデータの分離）

- **ソースコード**: [LICENSE](file:///home/chaso4pop/Projects/japanese-color-pwa/LICENSE)（**MIT License**）の条件のもとで公開しています。
- **和色データ (`src/data/*.json`)**: 各出典のライセンスおよび利用条件（`CC BY-SA 4.0`、`CC0 1.0`、OSA 1943 修正マンセル公開科学テーブル等）に従います。各色値の帰属・出典 URL・確認日は [src/data/sources.json](file:///home/chaso4pop/Projects/japanese-color-pwa/src/data/sources.json) およびアプリ内の和色詳細画面、調査基準の詳細は [docs/data-sources.md](file:///home/chaso4pop/Projects/japanese-color-pwa/docs/data-sources.md) で確認できます。

---

## ドキュメント・規約

- [docs/README.md](file:///home/chaso4pop/Projects/japanese-color-pwa/docs/README.md) — 仕様書インデックス・仕様ラベル定義・設計原則
- [docs/data-sources.md](file:///home/chaso4pop/Projects/japanese-color-pwa/docs/data-sources.md) — 出典ガバナンス・非Wikipedia出典調査結果・追加手順
- [docs/architecture.md](file:///home/chaso4pop/Projects/japanese-color-pwa/docs/architecture.md) — システム構成・モジュール責務・採用技術
- [AGENTS.md](file:///home/chaso4pop/Projects/japanese-color-pwa/AGENTS.md) — 開発規約・確定要件
- [SECURITY.md](file:///home/chaso4pop/Projects/japanese-color-pwa/SECURITY.md) — セキュリティポリシー・脆弱性報告窓口
