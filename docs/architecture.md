# システム構成・モジュール設計

## 1. 技術構成

| 領域 | 採用技術 / 推奨構成 | 採用理由・補足 |
|---|---|---|
| UI | React / React DOM | コンポーネント分離と宣言的UI構築 |
| ルーティング | React Router (`HashRouter`) | GitHub Pages 等の静的ホスティングでのリロード対応 |
| 開発・ビルド | Vite + `@vitejs/plugin-react` | 高速な開発サーバー・本番バンドル最適化 |
| 言語 | TypeScript (`strict: true`) | 厳格な型検査（`noUncheckedIndexedAccess` / `exactOptionalPropertyTypes`） |
| PWA | `vite-plugin-pwa` | Workbox precache と手動更新プロンプト制御 |
| 3D描画 | Three.js（遅延読み込み） | HSV 円柱パレット描画（`InstancedMesh`＋`OrbitControls`） |
| 色変換 | `colorjs.io` | sRGB (D65) / CIELAB (D50) / HSV 変換と CIEDE2000（ΔE00）計算 |
| JSON検証 | Zod | `exactOptional` による厳格型整合と外部JSONの実行時データ検証 |
| ローカル保存 | Dexie (IndexedDB ラッパー) | お気に入り・保存配色の端末内永続化 |
| 単体・統合テスト | Vitest + Testing Library + `happy-dom` + `fake-indexeddb` | ドメイン計算・データ検証・UI・IndexedDB テスト |
| E2Eテスト | Playwright | 実ブラウザ（Chromium）でのサブパス・オフライン・PWA検証 |
| Lint / Format | ESLint (Flat Config) + `typescript-eslint` + Prettier | `any` 禁止・コード品質と整形の統一 |
| 画像解析 | Canvas API＋Web Worker | メインスレッド非ブロックでの Lab サンプリング＆k-means++ |
| 公開 | GitHub Pages + GitHub Actions | `base: "/japanese-color-pwa/"` 対応の自動デプロイ |

導入済みパッケージの具体的なバージョン正本は [package.json](../package.json) および `package-lock.json` で管理します（Dependabot 更新に伴うドキュメント陳腐化防止のため、本表ではパッチ番号を固定記載しません）。全色空間計算は **sRGB（D65）↔ CIELAB（D50 / CIE 1931 2° / Bradford色順応）** に統一しています。

## 2. 論理アーキテクチャ

```text
React UI
  ├─ Search / Harmony / 3D Palette / Image Extraction / Dictionary
  ├─ Color Swatch / Value Display / Copy / Theme
  ↓
Application Services
  ├─ Search Service
  ├─ Harmony Service
  ├─ Image Extraction Service
  ├─ Dictionary Service
  └─ Favorites / Saved Palette Service
  ↓
Domain
  ├─ Color Conversion / Color Difference
  ├─ Hue Analysis
  ├─ Harmony Selection
  └─ Clustering / Representative Color
  ↓
Infrastructure
  ├─ JSON Data Repository
  ├─ IndexedDB Repository
  ├─ Web Worker
  └─ PWA Cache
```

UIから直接色計算・JSON検索・IndexedDB操作を行わない。サービス層を介する。

## 3. 推奨ディレクトリ

```text
src/
├── app/
│   ├── App.tsx
│   ├── router.tsx
│   └── providers/
├── components/
│   ├── ColorSwatch.tsx
│   ├── ColorValueDisplay.tsx
│   ├── CopyButton.tsx
│   ├── LoadingState.tsx
│   └── ErrorState.tsx
├── features/
│   ├── color-search/
│   ├── harmony/
│   ├── palette-3d/
│   ├── image-extraction/
│   ├── dictionary/
│   ├── favorites/
│   └── saved-palettes/
├── domain/
│   ├── color/
│   │   ├── colorTypes.ts
│   │   ├── colorConverter.ts
│   │   ├── colorDifference.ts
│   │   ├── hueAnalyzer.ts
│   │   └── colorValidator.ts
│   ├── harmony/
│   │   ├── harmonyTypes.ts
│   │   └── harmonySelector.ts
│   └── image/
│       ├── clustering.ts
│       └── representativeColor.ts
├── data/
│   ├── colors.json
│   ├── color-values.json
│   ├── sources.json
│   ├── schemas/
│   └── colorRepository.ts
├── storage/
│   ├── database.ts
│   ├── favoritesRepository.ts
│   └── palettesRepository.ts
├── workers/
│   └── imageProcessing.worker.ts
├── hooks/
├── styles/
└── utils/
```

必要以上に細分化しない。初期実装で空のファイル・抽象クラスを大量に作らない。

## 4. モジュール責務

| モジュール | 責務 |
|---|---|
| `colorConverter` | HEX/RGB/HSV/Lab変換 |
| `colorDifference` | CIEDE2000等の色差計算 |
| `hueAnalyzer` | 色相・色度・色相信頼度判定 |
| `harmonySelector` | 4系統の和色候補選定 |
| `searchService` | 名前・読み・タグ・色値検索 |
| `imageSampler` | 画像の領域切り出し・画素サンプリング |
| `colorClustering` | Lab画素のクラスタリング |
| `representativeColor` | 中央値・メドイド計算 |
| `imageExtractionService` | 画像処理全体の調整 |
| `colorRepository` | JSON読み込み・検索 |
| `database` | IndexedDB初期化・バージョン管理 |
| `favoritesRepository` | お気に入り保存 |
| `palettesRepository` | 配色セット保存 |
| `imageProcessing.worker` | 重い画像処理の実行 |

## 5. 主要な型の方針

ドメイン型をUI型に依存させない。色値はHEXを原本とし、計算値は派生値として扱う。

```ts
export interface RGB {
  r: number; // 0..255
  g: number;
  b: number;
}

export interface HSV {
  h: number; // 0 <= h < 360
  s: number; // 0..1
  v: number; // 0..1
}

export interface Lab {
  l: number; // 0..100
  a: number;
  b: number;
}

export interface CalculatedColor {
  hex: string;
  rgb: RGB;
  hsv: HSV;
  lab: Lab;
}
```

## 6. 非同期・エラー処理

- JSONデータ検証失敗時は、起動時に開発者向けエラーを明示する。
- IndexedDB利用不可時は、保存機能を利用できない旨を表示し、検索等の基本機能は可能な限り維持する。
- Web Worker失敗時は、処理規模を制限したフォールバックを検討する。
- 画像処理にはキャンセル手段を設ける。
- 非同期処理中はローディング状態・失敗状態をUIで表現する。

## 7. 公開・ルーティング

GitHub Pagesを初期公開先候補とする。Project Pagesの場合、Viteの`base`、manifestの`start_url`・`scope`、Service Workerのscopeと登録URL、ルーターのベースパスを整合させる。

初期版はHashRouterを採用すると静的ホスティングでのリロード問題を回避しやすい。採用するルーターのバージョンと設定を確認する。
