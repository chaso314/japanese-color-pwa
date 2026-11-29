# システム構成・モジュール設計

## 1. 技術構成

| 領域 | 推奨 |
|---|---|
| 言語 | TypeScript |
| UI | React |
| 開発・ビルド | Vite |
| PWA | vite-plugin-pwa |
| 3D | Three.js |
| 色変換 | Color.js |
| JSON検証 | Zod |
| ローカル保存 | IndexedDB（必要に応じてDexie等） |
| 単体・統合テスト | Vitest |
| E2E | Playwright |
| 画像解析 | Canvas API＋Web Worker |
| 公開 | GitHub Pagesを初期候補 |

導入時にパッケージの現行安定版・相互互換性を確認する。具体的なバージョンは実装開始時に決定し、lockfileで固定する。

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
