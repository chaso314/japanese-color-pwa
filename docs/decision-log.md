# 決定事項・暫定事項・未決事項

## 1. 確定事項

| ID | 項目 | 決定 |
|---|---|---|
| D-001 | 開発形態 | Webサイト＋PWA |
| D-002 | 言語 | TypeScript |
| D-003 | データ方針 | 伝統色＋近現代の和色＋慣用色 |
| D-004 | 初期収録数 | MVP 50〜100色程度 |
| D-005 | 将来収録数 | 300〜500色程度を目標 |
| D-006 | 出典 | 公的・学術・団体・出版社等を優先 |
| D-007 | 色値差 | 出典ごとに保持し、平均化しない |
| D-008 | 配色 | 基準色・+120°・-120°・+180°の4系統 |
| D-009 | 明度 | 各系統で独立した3段階 |
| D-010 | 選定優先 | 色相差を最優先 |
| D-011 | 画像抽出 | 上位3クラスタを表示 |
| D-012 | コピー | HEX/RGB/HSV、値クリックとコピーアイコン |
| D-013 | オフライン | 初回オンライン後、主要機能をオフライン利用 |
| D-014 | 保存 | 初期版はIndexedDB、クラウド同期なし |
| D-015 | 初期構成 | ブラウザ内処理・サーバーレス |
| D-016 | 実装フェーズ順 | 案A（検索・辞典・配色・保存・PWAを先行し、画像抽出・3Dパレットを後段で実装） |
| D-017 | 公開パス・ルーター | GitHub Pages `base: "/japanese-color-pwa/"`（`VITE_BASE_PATH`で上書き可）、`HashRouter`（`react-router`） |
| D-018 | 開発ツール構成 | TypeScript 6.0系、ESLint (Flat Config) + Prettier、CSS Modules + CSS Custom Properties、Dexie（Phase 3で導入） |
| D-019 | CIELAB色空間条件 | Color.js 標準の D50 Lab（CIE 1931 2°・Bradford色順応）に統一 |
| D-020 | 代表値ポリシー | `status: "published"` の和色には `role: "preferred"` の色値をちょうど1件必須とする |
| D-021 | MVPデータ収集運用 | 個人利用のテスト開発目的のため、出典元ルール・利用条件を確認した上でエージェント単独でのデータ収集を許可 |
| D-022 | 色値表示・コピー形式 | HEX `#RRGGBB`、RGB `rgb(r, g, b)`、HSV `hsv(h°, s%, v%)`（整数丸め・360°→0°正規化）に統一 |
| D-023 | 色系統キーワード | `赤`, `橙`, `黄`, `黄緑`, `緑`, `青緑`, `青`, `紫`, `茶`, `白`, `灰`, `黒` の12系統（`tags`ベース） |
| D-024 | 検索対象 | 色名・読み（ひらがな/カタカナ正規化）・ローマ字・タグ・`#`付き HEX 部分一致（別出典含む） |
| D-025 | 色値参照・保存粒度 | 辞典詳細の切替・配色基準・今後の保存キーは `colorValueId` 単位で区別する |
| D-026 | 配色アルゴリズム詳細 | 色相差最優先で上位候補群（既定24件・45°内）を絞り、明（L*>=65/目標75）・中（45<=L*<65/目標55）・暗（L*<45/目標35）を独立選定（seed付きPRNG）。基準色は該当明度枠へ固定配置し、無彩色（C*ab<5）時は無彩色・低彩度系のみから選定し不足枠は不足表示 |
| D-027 | 永続化ストレージ設計 | Dexie（IndexedDB）を採用し、お気に入り（`colorValueId`単位）と12スロット配色セットをスナップショット付きで保存（非公開化時も表示維持） |
| D-028 | 配色基準色の選択UI・初期値 | 基準色選択は色名の前に不透明実色四角スウォッチを持つ絞り込み付きカスタムドロップダウンとし、`?base=` 未指定で配色提案を開いた際は公開和色からランダムに初期基準色を選ぶ |
| D-029 | PWA・オフライン更新方針 | `vite-plugin-pwa`（`registerType: "prompt"`）でアプリシェルと和色データを precache し、`dataset-version.json` 連動の `cacheId` と手動更新プロンプト＋オフライン通知を提供する（Vite 8 Rolldown でベンダーチャンク分割） |
| D-030 | 画像サンプリングと透過画素方針 | 選択範囲内を決定論的2Dグリッドで最大10,000画素サンプルし、`alpha < 128` は除外、`128 <= alpha < 255` は白背景（`#FFFFFF`）で合成、`alpha === 255` はそのまま D50 Lab へ変換する |
| D-031 | 画像クラスタリング・統合方式 | 重み付き一意RGBに対してシード付き k-means++（`k = 3`、最大100反復）を実行し、代表色間 `ΔE00 < 5` の近接クラスタを統合して0〜3クラスタを返す（単色・2色画像の不要分割を抑止） |
| D-032 | 小クラスタ保持方針 | 面積比の固定閾値による小クラスタ除外は行わず、高コントラストなアクセント色も最大3クラスタ内に保持する |
| D-033 | 画像代表色・メドイドおよび入力UI | 代表色は重み付きLab各軸中央値を `clip` 方式でHEX化し、最近傍実ピクセルをメドイドとして併記。入力はファイル選択・`capture="environment"`・`getUserMedia`ライブカメラ・ポインタ矩形範囲選択＋数値入力に対応し、Workerキャンセルを `requestId` 管理と `terminate()` で実装 |
| D-034 | 3Dパレット描画品質と上限点数 | Three.js `InstancedMesh` を用い表示上限を 600 点、`3D（標準）`（アンチエイリアス有効・最大DPR 2・16×12球）と `3D（軽量）`（アンチエイリアス無効・DPR 1・8×6球・low-power）を提供。ダンピング収束時に自動停止するオンデマンド描画を採用 |
| D-035 | WebGL非対応・低性能代替UI | `detectWebGLSupport()` 失敗時および `webglcontextlost` 発生時は自動かつ即時に 2D SVG 極座標マップ（角度=H・半径=S）＋明度帯フィルタ＋キーボード対応リストへフォールバックする |
| D-036 | Three.js遅延読み込みと実色維持 | `HsvCylinderCanvas` は `React.lazy`＋`vendor-three` チャンクへ分離し、`NoToneMapping`＋`SRGBColorSpace`＋`MeshBasicMaterial` によりダークモードでも和色マーカーの実色 HEX を不変表示（背景とガイドのみテーマ追従） |
| D-037 | 対応ブラウザ最低基準 | Chrome / Edge / Firefox / Safari の直近2メジャー版相当かつ HTTPS（または localhost）・Service Worker・IndexedDB 対応環境を基本対象とし、カメラ/WebGL 非対応時はフォールバックUIを提供 |
| D-038 | E2E検証とデータ品質自動検査 | `@playwright/test` によりサブパス (`/japanese-color-pwa/`) 上で検索・12色配色・クリップボードコピー・IndexedDB永続化・3Dパレット・動的生成PNG抽出（外部通信0件）・ダークモード・モバイル表示・SWオフライン再起動を自動検証 |
| D-039 | Dataset v0.2.0 和色拡張方針 | JIS Z 8102:2001 和名147色（rev.111583927）＋Wikipedia日本語版『日本の色の一覧』（rev.108566260）・『Category:色名』個別記事・Wikipedia英語版『Traditional colors of Japan』（rev.1372240562、CC BY-SA 4.0）を精査統合し、387色・851色値（複数出典213色）へ拡張。各出典の色値は統合せず独立保持し、説明文は独自生成して本文転載を行わない |
| D-040 | アプリ内日英バイリンガル対応（`JA / EN`）・Dataset v0.3.0 | 初期表示言語は常に日本語（`ja`）とし、`localStorage`（`"japanese-color-pwa:locale"`）で明示切替時のみ英語（`en`）を復元。Dataset v0.3.0 で全387色に `englishName` / `englishDescription` を追加し、英語モードでは `Sakurairo (桜色)` + 英語訳名を表示する一方、日本語モードの既存表記は一切変更しない。和色名および HEX / RGB / HSV 値には `translate="no"` を付与。Dependabot の `typescript`・`@types/node` メジャー更新は現行ツールチェーン整合（`typescript-eslint` / Node 24 LTS）のため `ignore` 設定とする |
| D-041 | 非Wikipedia出典拡張（Dataset v0.4.0）・MIT `LICENSE` 追加・ドキュメント再構成 | Wikipedia 依存脱却と出典多様化のため、OSA 1943 Munsell Renotation（`all.dat` / ASTM D1535 / C→D65 Bradford）を用いた JIS マンセル値の独自測色換算（200色値、`scripts/munsell/munsellConverter.ts`）と Wikidata CC0 1.0 精査データ（既存・異体字別解 82色値＋伝統/慣用10色・国鉄制定色40色、合計437色・1,187色値・6出典）を統合（併せて `giniro-jis-01` の `originalValue` 誤記を修正）。商業書籍由来の OSS や保護期間内著作物（和田三造 1967没）は不採用とし、J-STAGE 等学術論文は自動取得制限（HTTP 502）回避のため手動キュレーション手順として標準化。コード用にルート `LICENSE` (MIT) を追加し、トップ `README.md` を製品＋開発者向け玄関口へ刷新、仕様索引を `docs/README.md`・出典指針を `docs/data-sources.md` へ外出し、`docs/architecture.md` を最新 `package.json` 方針と同期 |
| D-042 | J-STAGE 査読論文『かさねの色目』第1表統合（Dataset v0.5.0） | J-STAGE の正規 PDF URL（`/-char/ja` なし `/_pdf` + 数秒リトライ）で PDF 直接取得・目視検証が可能であることを確認し、大前(1988)『季節の変化に伴う「かさねの色目」の色及び配色の変化』（日本家政学会誌 Vol.39 No.12, DOI `10.11428/jhej1987.39.1307`）第1表の73色から修飾句7件を除く66の独立伝統色名（既存41色の別解・新規25色）のマンセル値を抽出。`munsellConverter.ts` + OSA 1943 `all.dat` で sRGB 換算し `jstage-jhej-ohmae-1988`（`sourceType: "academic"`）として統合（合計462色・1,253色値・7出典）。なお同時に検証した他4報は集合分布図のみまたは市販色名事典の再引用のため見送り |
| D-043 | 462色実データでの配色アルゴリズム実測確定・`preferred` 選定ルール明文化 | [harmonyQuality.test.ts](../src/domain/harmony/harmonyQuality.test.ts) により全462色（`C*ab < 5`: 29色、`5 <= C*ab < 12`: 50色、`C*ab >= 12`: 383色）に対する `selectHarmony` の実測検証を実施。全公開色でスロット充足率 99% 以上・全12色揃い率 95% 以上、重複ゼロ、通常色での `hueDistance <= 45°` および平均明度 `L*(明) > L*(中) > L*(暗)` を確認し、暫定値 `C*ab = 5 / 12`・`L* = 75 / 55 / 35`・`candidatePoolSize = 24 / randomPoolSize = 3 / maxHueDistance = 45°` を現行確定運用値として採用。また [data-sources.md §5](./data-sources.md#5-preferred-代表値の選定ルールとレビュー手順) に `preferred` 選定優先順位と変更レビュー手順を明文化 |
| D-044 | 品質仕上げ・配色一括コピー・JSONバックアップ・英語メタデータ完全化（Dataset v0.5.1） | ① `vite.config.ts` で JSON データを `data-colors` / `data-color-values` チャンクへ分離し `> 600 kB` 警告を解消、`vitest.config.ts` の拡張子明記と `tsconfig.node.json` の `allowImportingTsExtensions` により Vite native config 互換警告を解消。② `paletteExporter.ts` により UI 表示と同一フォーマッタ（`formatHex`/`formatRgb`/`formatHsv`）で CSS 変数・JSON・CSV 一括コピーを実装し、`backupService.ts` で Zod 検証付き IndexedDB JSON エクスポート／非破壊マージインポートを追加。③ Dataset v0.5.1 として全公開由来 195件に `englishOrigin`、7出典すべてに英語出典メタデータ、35タグすべてに英語表示、1,253色値注記の英語変換を整備（英語検索・詳細画面対応、日本語モード不変） |
| D-045 | 画像色抽出のデフォルト最大枠フィット＆レスポンシブ自動再抽出（案A） | `1280×960` 実写画像相当の実測（PC 約 `210ms`・スマホ約 `400〜900ms`）を踏まえ、ドラッグ中の連続抽出は Worker バックプレッシャおよび 4.9 MB バッファ複製負荷を招くため採用せず案A（`pointermove` 中は枠描画のみ 60fps・`pointerup` 時 0ms 即時抽出・数値入力は `250ms` デバウンス後に自動抽出）を採用し、「この範囲から色を抽出」ボタンを廃止。併せて `.previewStage` を `width: fit-content` で実画像境界にフィットさせ縦長カメラ画像でも最大枠がズレないように修正し、`imageExtractionService.ts` に Worker 再利用型の単一スロット待機キュー（`superseded` 区分）を導入 |

## 2. 推奨設計

- React＋Vite
- vite-plugin-pwa
- Three.js
- Color.js
- Zod
- Dexie（IndexedDBラッパー）
- ESLint (Flat Config)＋Prettier
- CSS Modules＋CSS Custom Properties
- Vitest＋React Testing Library＋Playwright
- GitHub Pagesを初期公開先候補（`base: "/japanese-color-pwa/"`、開発時は `"/"`）
- HEXを色値原本とし、HSV/Labは実行時計算
- 画像解析はLab＋k-means++＋Web Worker
- 画像代表色はLab成分別中央値、メドイドを補助値として保持

## 3. 暫定値（実装・検証で調整）

| 項目 | 暫定値 |
|---|---|
| 低彩度判定 | C*ab < 5 |
| 低彩度参考領域 | 5 <= C*ab < 12 |
| 通常色 | C*ab >= 12 |
| 明度目標 | L*=75 / 55 / 35 |
| 画像サンプル | 最大約10,000画素 |
| k-means k | 3〜5候補 |
| k-means反復 | 最大100回案 |
| 配色候補プール | 上位10件案 |
| ランダム対象 | 上位5件案 |

これらは確定要件ではない。MVPデータ・固定テスト画像・実機性能で検証する。

## 4. 未決事項

1. ~~色値が複数ある場合のpreferred選定ルールとレビュー手順。~~ → **確定（D-043: [data-sources.md §5](./data-sources.md#5-preferred-代表値の選定ルールとレビュー手順)）**
2. ~~CIELABの白色点・色順応条件~~ → **確定（D-019: D50 Lab 統一）**
3. ~~低彩度閾値5/12の妥当性。~~ → **確定（D-043: 462色実測 `achromatic 29 / low-chroma 50 / reliable 383` で妥当性確認）**
4. ~~配色候補の上位候補数・ランダム抽選範囲。~~ → **確定（D-043: `candidatePoolSize = 24 / randomPoolSize = 3 / maxHueDistance = 45°`）**
5. ~~明度目標75/55/35の妥当性。~~ → **確定（D-043: 462色実測で充足率・明度階段 `L*(light) > L*(medium) > L*(dark)` を確認）**
6. ~~画像クラスタ数kの自動選択方式。~~ → **確定（D-031: k=3＋近接統合で0〜3クラスタ）**
7. ~~画像の半透明画素の扱い。~~ → **確定（D-030: alpha<128除外・白背景合成）**
8. ~~画像サンプリング方式と最大画素数。~~ → **確定（D-030: 2D均等グリッド最大10,000画素）**
9. ~~小クラスタを除外する閾値を設けるか。~~ → **確定（D-032: 固定閾値で除外せず保持）**
10. ~~preferred色値がない和色を公開可能にするか~~ → **確定（D-020: `published` は `preferred` 1件必須）**
11. ~~対応ブラウザの最低バージョン。~~ → **確定（D-037: Chrome/Edge/Firefox/Safari 直近2メジャー版相当）**
12. ~~3Dパレットの描画品質・点数上限。~~ → **確定（D-034〜D-036: InstancedMesh 上限600色・標準/軽量/2D代替・オンデマンド描画）**
13. ~~GitHub Pagesのルーター方式~~ → **確定（D-017: `HashRouter`＋`base: "/japanese-color-pwa/"`）**
14. ~~MVPに画像抽出・3Dパレットを含めるタイミング~~ → **確定（D-016: 案A、保存・PWA後に実装）**
15. ~~UI表示・コピー詳細（RGB/HSVフォーマット統一、色系統キーワード一覧、色値検索の有無、保存キー粒度）~~ → **確定（D-022〜D-025）**
16. ~~配色アルゴリズム詳細（色相絞り込みと明度3段階の結合手順、基準色の配置枠、無彩色時の4系統割当）~~ → **確定（D-026〜D-027）**

## 5. 判断ルール

- ユーザーが明示的に確定した項目は、技術的理由を説明せずに変更しない。
- 暫定値は検証結果に基づいて変更できるが、変更理由と影響を記録する。
- 未決事項は、実装に必要となる直前に選択肢・費用・リスクを提示する。
- 実データやライセンスの根拠がない値・説明・出典を捏造しない。
