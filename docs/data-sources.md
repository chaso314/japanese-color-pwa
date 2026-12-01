# 和色データ出典ガバナンス・拡張ガイド

本ドキュメントは、[AGENTS.md §7（データ品質・ライセンス）](../AGENTS.md) に基づき、本アプリのデータ出典管理基準、**Wikipedia 以外からのデータ出典調査結果と採用可否判断**、および新規データ追加手順を定めたものです。

---

## 1. 出典採用の基本原則

1. **Web で閲覧可能＝転載許諾ではない**: ライセンスや利用条件が明記されていないサイトや、権利帰属が曖昧な二次まとめリポジトリから色値・解説文を転載しない。
2. **ライセンス・ロンダリングの回避**: GitHub 上で `MIT License` を掲げているデータ集であっても、元データが出版書籍や無許諾サイトからの無断抽出であることが明らかな場合は採用しない。
3. **一次出典・条件・確認日の追跡**: 公開するすべての色値に `sources.json` 上の出典 ID を紐づけ、`url`・`author` / `publisher`・`license`・`usageTerms`・`accessedAt` を記録する。
4. **独立管理**: 同一色名であっても出典間で HEX が異なる場合、統合・平均化せず `color-values.json` に独立レコードとして保持する。
5. **独自解説とバイリンガル整合**: 解説文（`description` / `englishDescription`）は著作権保護対象となる元記事本文を複製せず、測色事実や歴史的背景に基づいて独自に執筆する。

---

## 2. 現行収録出典一覧（Dataset v0.5.0 時点）

| `sourceId` | 区分 | ライセンス / 性質 | 役割 |
|---|---|---|---|
| `jis-z8102-2001` | `standard` | CC BY-SA 4.0（Wikipedia 掲載参考換算値・JIS マンセル記号参照） | JIS Z 8102:2001 慣用色名の代表 sRGB 参考値・マンセル原本記号 |
| `jis-z8102-2001-munsell-renotation` | `standard` | OSA 1943 修正マンセル公開科学テーブル（RIT / ASTM D1535）に基づく独自換算値 | JIS マンセル記号から標準測色手順（C→D65 Bradford）で再現算出した非Wikipedia別解値 |
| `jstage-jhej-ohmae-1988` | `academic` | J-STAGE オープンアクセス論文（数値・色表参照／解説独自生成） | 大前(1988)『日本家政学会誌』Vol.39 No.12『かさねの色目』第1表の66独立色マンセル値のOSA 1943換算（既存41色別解＋新規25色） |
| `wikidata-cc0-colors` | `public` | CC0 1.0 Universal（Public Domain） | Wikidata 構造化色データ（QID 紐付き和色別解・国鉄制定色等の近現代和色） |
| `wikipedia-jp-colors` | `website` | CC BY-SA 4.0 | Wikipedia日本語版『日本の色の一覧』参考 HEX |
| `wikipedia-jp-color-articles` | `website` | CC BY-SA 4.0 | Wikipedia日本語版『Category:色名』個別記事 Infobox 参考 HEX |
| `wikipedia-en-traditional-colors` | `website` | CC BY-SA 4.0 | Wikipedia英語版『Traditional colors of Japan』伝統色表 RGB/HEX・英訳名参考 |

---

## 3. 非Wikipedia出典の調査結果・採用可否マトリクス

今後のデータ拡張時に同じ調査や誤採用を繰り返さないよう、主要候補の評価結果を記録します。

| 候補ソース | 一次出典 / 内容 | 権利・技術的評価 | 採否 | 理由 |
|---|---|---|---|---|
| **OSA 1943 Munsell Renotation Data + ASTM D1535 独自換算** | RIT MCSL 公開データ (`all.dat` / `colour-science` BSD-3-Clause 梱包) ＋ ASTM D1535-08e1 明度式 | 規格本文の転載なし。科学的標準テーブルと変換数式による再現可能な算出値 | **採用 (`v0.4.0`)** | 変換条件（Illuminant C→D65 Bradford）が完全に追跡可能で信頼度 A の非Wikipedia基準値を提供できる |
| **Wikidata SPARQL (`Q1075` / `P465`)** | 構造化データ（日本語ラベル＋HEX、QID 追跡可） | **CC0 1.0**。ただし一部に一般色・X11混在や外部参考値が含まれる | **厳選採用 (`v0.4.0`)** | 日本語色名・国鉄色等を人手精査し、QID を `notes` に記録した上で採用（X11等の欧文ノイズは除外） |
| **J-STAGE オープンアクセス測色論文**（日本色彩学会誌・日本家政学会誌・繊維製品消費科学等） | 復原染布・『延喜式』・かさねの色目・天然染料の測色値（マンセル / $L^*a^*b^*$） | オープンアクセス論文。数値データ（事実）＋独自解説のみ参照可能。`/-char/ja` を除いた正規 `/_pdf` URL に対して数秒間隔リトライ付きで確認すれば PDF 取得可能 | **一部採用 (`v0.5.0`)・今後も推奨** | 大前(1988)『かさねの色目』第1表の66独立色を OSA 1943 換算で統合。今後も論文 PDF の一次表と測色条件（例: 市販色名辞典の二次引用有無）を精査の上で取り込む |
| **国立国会図書館デジタルコレクション / ジャパンサーチ** | 古典籍・江戸期染見本（パブリックドメイン / CC0 / CC BY） | 由来・歴史用語（`origin`）の一次裏付けに好適。ただし経年退色・撮影光源差により紙面画像からの HEX 直接抽出は不可 | **由来確認に推奨** | 色値の一次値ではなく、歴史的記述・表記の正確性向上に活用する |
| **GitHub 和色リポジトリ群**（`xiaohk/nippon-colors`, `antfu/iroiro`, `wsuzume/jpcolor`, `Atelier-Mirai/wa_no_iro` 等） | 商業書籍（PIE BOOKS『日本の伝統色』2007 等）や `NIPPON COLORS` のデータ抽出 | MIT 表記または LICENSE 無記載であっても、上流書籍・サイトの再配布許諾が確認できない | **不採用** | 二次スクレイピングによる著作権侵害（ライセンス・ロンダリング）リスク回避のため |
| **和田三造『配色総鑑』系 OSS**（`mattdesl/dictionary-of-colour-combinations` 等） | 『配色総鑑』(1933–34) / 復刻版由来の配色・色値 | 和田三造氏は **1967年没**。日本の著作権法（没後70年）では **2037年末まで保護期間内** | **不採用** | 日本国内法上の著作権保護期間が残存し、色名も洋名中心で本アプリ方針と異なる |
| **国内商業カラーガイド・色見本サイト**（DIC『日本の伝統色』, PCCS, `nipponcolors.com`, `colordic.org`, `i-iro.com` 等） | 独自編集色票・解説・登録商標 | `All rights reserved` / 商標権 / 再配布禁止 | **不採用** | 権利者からの明示的許諾がない限り使用しない |
| **R パッケージ `Nippon`** | CRAN アーカイブ済み (2019)。JIS Z 8102 (145色) + 商業書籍『色名辞典』(2005) | GPL 系かつ商業書籍参照が混在 | **不採用** | JIS 和名はすでに網羅しており、OSA 独自換算の方が透明かつ高精度 |

---

## 4. 新規データ・出典追加の手順とチェックリスト

### 4.1 マンセル値換算の再生成（JIS Z 8102 等）

1. [scripts/munsell/munsellConverter.ts](../scripts/munsell/munsellConverter.ts) に OSA 1943 Renotation + ASTM D1535-08e1 + Illuminant C→D65 Bradford の変換ロジックを実装・単体テスト済み。
2. 変換式の変更や新規マンセル値追加時は必ず `npm run test` で [munsellConverter.test.ts](../scripts/munsell/munsellConverter.test.ts) の通過を確認する。
3. sRGB 色域外クリップが発生した色値には `conversionNote` へ `sRGB色域外クリップ` を明記する。

### 4.2 学術論文（J-STAGE / 機関リポジトリ等）からの手動キュレーション手順

1. 自動スクレイピングで WAF/ゲートを迂回せず、人間が J-STAGE や大学機関リポジトリ（IRDB / CiNii Research）で論文本文・公開ライセンス・測色条件（光源・視野角：例 D65/2° または C/2°）を確認する。
2. `sources.json` に `sourceType: "academic"` で著者・論文タイトル・誌名・巻号・発行年・DOI/URL・確認日を登録する。
3. 論文記載の原本表記（`MUNSELL` または $L^*a^*b^*$）を `originalValue` へ正確に記録し、白色点・色順応を明示した上で sRGB HEX へ換算する（複数色値になる場合は `role: "alternative"` として独立追加）。
4. 新規和色を追加する場合は以下をすべて付与する：
   - `name`, `reading`, `romanizedName`, `englishName`
   - `category`（`traditional` / `modern` / `common`）
   - `description`, `englishDescription`（独自の簡潔な説明・Wikitext や日英混在不可）
   - `origin` および色系統キーワード（`赤`〜`黒`）を1つ以上含む `tags`
5. 最後に必ず `npm run typecheck && npm run lint && npm run test` を実行し、Zod 検証・参照整合性・`englishName` / `englishDescription` 品質・`(sourceId, hex)` 重複なしを確認する。

---

## 5. `preferred` 代表値の選定ルールとレビュー手順

同一色名に複数の出典別色値が存在する場合、`role: "preferred"`（色名あたり最大1件）は以下の優先順位で選定します（[color-data schema](./data-schema.md#4-色値の代表値ポリシー) 準拠）。

1. **公的規格の既存代表値（`jis-z8102-2001`）**：既存公開色の色見本および保存済みお気に入り（`colorValueId`）との後方互換性を保つため、原則として既存の JIS 代表値を維持し、OSA 1943 標準再換算値（`jis-z8102-2001-munsell-renotation`）や学術出典値は `role: "alternative"` として独立併記します。
2. **査読済み学術論文（`sourceType: "academic"`、信頼度 A）**：JIS 非採録の伝統色・平安襲色目（例：`jstage-jhej-ohmae-1988`）で一次測色表を有する場合は、学術出典値を `preferred` とします。
3. **構造化オープンデータ（`wikidata-cc0-colors`、`CC0 1.0`）**：JIS・学術出典のない近現代和色・国鉄制定色等の代表候補とします。
4. **Wikimedia 系出典（`wikipedia-jp-colors` → `wikipedia-jp-color-articles` → `wikipedia-en-traditional-colors`）**：上記いずれにも未収録の伝統色・慣用色について、参考 HEX・閲覧参照性を考慮して代表値を定めます。

### レビュー手順

- 新規追加色については上記 1〜4 に従って `preferred` を 1 件決定し、`color-values.json` の `notes` に選定根拠を残します。
- 既存公開色の `preferred` を変更する場合は、変更理由・視感/色差上の影響・保存済みデータ互換性を [decision-log.md](./decision-log.md) に記録した上で、[colorRepository.test.ts](../src/data/colorRepository.test.ts) および [harmonyQuality.test.ts](../src/domain/harmony/harmonyQuality.test.ts) の全通過を確認します。
