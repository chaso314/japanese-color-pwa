# データ仕様・JSONスキーマ

## 1. 設計原則

- 色名、色値、出典を別エンティティにする。
- 同じ色名に複数色値を紐づけられる。
- 出典ごとの色値を平均・統合しない。
- 原本色値は正規化したsRGB HEX `#RRGGBB`。
- HSV・Labは実行時に計算する。永続化が必要になった場合は計算条件とアルゴリズムのバージョンを併記する。
- 公開データは出典とライセンス情報を追跡できるようにする。

## 2. JSONファイル

- `colors.json`: 色名マスター
- `color-values.json`: 色値と出典の関連
- `sources.json`: 出典マスター

各ファイルは配列として管理する。JSON Schema/Zodでファイル全体を検証する。

## 3. 型定義案

```ts
export type ColorCategory =
  | "traditional"
  | "modern"
  | "common";

export type Reliability = "A" | "B" | "C";
export type PublicationStatus =
  | "draft"
  | "published"
  | "deprecated";

export interface JapaneseColor {
  id: string;
  name: string;
  reading?: string;
  romanizedName?: string;
  englishName?: string;
  category: ColorCategory;
  description?: string;
  englishDescription?: string;
  origin?: string;
  englishOrigin?: string;
  tags: string[];
  status: PublicationStatus;
  createdAt: string; // ISO 8601 date
  updatedAt: string; // ISO 8601 date
}

export interface OriginalColorNotation {
  format: "HEX" | "RGB" | "MUNSELL" | "CMYK" | "OTHER";
  value: string;
  note?: string;
}

export interface ColorValue {
  id: string;
  colorId: string;
  sourceId: string;
  hex: string; // normalized sRGB #RRGGBB
  role: "preferred" | "alternative";
  reliability: Reliability;
  originalValue?: OriginalColorNotation;
  conversionNote?: string;
  englishConversionNote?: string;
  notes?: string;
  englishNotes?: string;
  reviewedAt?: string;
}

export interface ColorSource {
  id: string;
  title: string;
  englishTitle?: string;
  author?: string;
  englishAuthor?: string;
  publisher?: string;
  englishPublisher?: string;
  sourceType:
    | "public"
    | "academic"
    | "standard"
    | "book"
    | "organization"
    | "website"
    | "other";
  url?: string;
  license?: string;
  englishLicense?: string;
  usageTerms?: string;
  englishUsageTerms?: string;
  accessedAt?: string;
  notes?: string;
  englishNotes?: string;
}
```

## 4. 色値の代表値ポリシー

`role: "preferred"`は、色名ごとに最大1件とする。これは「唯一の正しい歴史的色」を意味せず、アプリ内の初期表示・配色計算に使う暫定代表値を意味する。

- preferredがある場合：初期表示・配色計算の基準にする。
- preferredがない場合：色値を自動選択せず、データ検証エラーまたは要確認として扱う。
- alternative：出典別の別解として表示できる。
- 同一色名の複数出典値はすべて保持する。
- 代表値の選定根拠は`notes`またはデータレビュー記録に残す。

公開色についてpreferredを必須にするかはデータ運用ルールで検証する。複数の値が同等に妥当な場合、ユーザーが出典を切り替えられるUIを検討する。

## 5. JSONサンプル

`colors.json`:

```json
[
  {
    "id": "aiiro",
    "name": "藍色",
    "reading": "あいいろ",
    "romanizedName": "aiiro",
    "category": "traditional",
    "description": "藍に関連する伝統色名。",
    "origin": "藍染",
    "tags": ["青", "染色"],
    "status": "published",
    "createdAt": "2026-11-01",
    "updatedAt": "2026-11-01"
  }
]
```

`color-values.json`:

```json
[
  {
    "id": "aiiro-value-001",
    "colorId": "aiiro",
    "sourceId": "source-001",
    "hex": "#165E83",
    "role": "preferred",
    "reliability": "A",
    "originalValue": {
      "format": "HEX",
      "value": "#165E83"
    },
    "notes": "実際の出典と値を確認して登録する。",
    "reviewedAt": "2026-11-01"
  }
]
```

`sources.json`:

```json
[
  {
    "id": "source-001",
    "title": "出典資料名",
    "author": "著者・編者",
    "publisher": "発行元",
    "sourceType": "book",
    "url": "https://example.org/",
    "license": "利用条件を確認して記載",
    "usageTerms": "転載・改変・商用利用の条件",
    "accessedAt": "2026-11-01"
  }
]
```

上記は構造確認用の架空サンプル。実際の色値・出典として公開データに流用しない。

## 6. Zod検証例

```ts
import { z } from "zod";

export const JapaneseColorSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  reading: z.string().min(1).exactOptional(),
  romanizedName: z.string().min(1).exactOptional(),
  englishName: z.string().min(1).exactOptional(),
  category: z.enum(["traditional", "modern", "common"]),
  description: z.string().min(1).exactOptional(),
  englishDescription: z.string().min(1).exactOptional(),
  origin: z.string().min(1).exactOptional(),
  englishOrigin: z.string().min(1).exactOptional(),
  tags: z.array(z.string().min(1)),
  status: z.enum(["draft", "published", "deprecated"]),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema
});

export const ColorValueSchema = z.object({
  id: z.string().min(1),
  colorId: z.string().min(1),
  sourceId: z.string().min(1),
  hex: NormalizedHexSchema,
  role: z.enum(["preferred", "alternative"]),
  reliability: z.enum(["A", "B", "C"]),
  originalValue: OriginalColorNotationSchema.exactOptional(),
  conversionNote: z.string().min(1).exactOptional(),
  englishConversionNote: z.string().min(1).exactOptional(),
  notes: z.string().min(1).exactOptional(),
  englishNotes: z.string().min(1).exactOptional(),
  reviewedAt: IsoDateSchema.exactOptional()
});
```

日付は単なる文字列検証にとどめず、実行時にISO形式として妥当かを確認する。JSON読み込み後、参照整合性・ID重複・preferred重複も検査する。

## 7. データ品質ルール

1. IDは不変。名称変更でIDを変えない。
2. `colorId`と`sourceId`の参照先が必ず存在する。
3. 公開色値には出典を必須とする。
4. 同一色名あたりpreferredは最大1件。
5. HEXは大文字小文字を正規化し、`#RRGGBB`に統一。
6. アルファチャンネルは原本色値に含めない。
7. 元資料がマンセル値等の場合、原記法を保持し、HEX変換の条件・方法を記録する。
8. 出典のライセンス・利用条件を確認する。
9. 由来の説明文と色値の根拠を混同しない。
10. データの追加・変更はレビュー可能な形で記録する。

## 8. バージョン管理

データセットのバージョンをアプリのビルド情報または独立した`dataset-version.json`で管理する。Service Worker更新時に旧アプリと新データが混在しないよう、キャッシュ名にデータセットまたはビルドバージョンを含める。
