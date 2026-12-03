import type { ColorFamilyKeyword } from "../features/color-search/searchService";
import type { BrightnessBand } from "../features/palette-3d/Fallback2DPalette";
import type { CameraPreset } from "../features/palette-3d/palette3dService";
import type { Locale } from "./localeTypes";

export interface MessageCatalog {
  layout: {
    skipToContent: string;
    brandTitle: string;
    brandTagline: string;
    primaryNavAriaLabel: string;
    mobileNavAriaLabel: string;
    nav: {
      search: { label: string; mobileLabel: string };
      harmony: { label: string; mobileLabel: string };
      palette3d: { label: string; mobileLabel: string };
      extract: { label: string; mobileLabel: string };
      dictionary: { label: string; mobileLabel: string };
      saved: { label: string; mobileLabel: string };
    };
    footerDisclaimer: string;
  };
  themeToggle: {
    toDarkAria: string;
    toLightAria: string;
    lightLabel: string;
    darkLabel: string;
  };
  languageToggle: {
    switchLabel: string;
  };
  pwaBanner: {
    regionAriaLabel: string;
    offlineNotice: string;
    updateAvailable: string;
    updateNow: string;
    later: string;
    offlineReady: string;
    close: string;
  };
  errorState: {
    backToSearch: string;
  };
  colorValueDisplay: {
    copiedFeedback: (key: string, value: string) => string;
    copyFailedFeedback: (key: string) => string;
    copyValueAria: (key: string, value: string) => string;
    copyIconAria: (key: string) => string;
  };
  colorPicker: {
    filterAriaLabel: string;
    filterPlaceholder: string;
    emptyText: string;
  };
  colorFamilies: Readonly<Record<ColorFamilyKeyword, string>>;
  app: {
    datasetLoadErrorDefault: string;
    storageUnavailableDefault: string;
    datasetValidationErrorTitle: string;
    unknownError: string;
  };
  search: {
    heading: string;
    lead: string;
    controlsAriaLabel: string;
    keywordLabel: string;
    keywordPlaceholder: string;
    clearButton: string;
    familyFilterAriaLabel: string;
    familyFilterTitle: string;
    allFamily: string;
    categoryFilterAriaLabel: string;
    categoryFilterTitle: string;
    allCategory: string;
    countSummary: (total: number, shown: number) => string;
    randomOrder: string;
    restoreOrder: string;
    emptyMessage: string;
    resetFilters: string;
    swatchAriaLabel: (name: string) => string;
    sourceCountBadge: (count: number) => string;
  };
  harmony: {
    heading: string;
    lead: string;
    notFoundTitle: string;
    notFoundMessage: string;
    basePanelAriaLabel: string;
    selectBaseLabel: string;
    altBadge: string;
    prefBadge: string;
    randomBaseButton: string;
    regenerateButton: string;
    favoriteAddedButton: string;
    favoriteAddButton: string;
    baseSwatchAriaLabel: (name: string) => string;
    sourceLineLabel: string;
    saveFormLabel: string;
    saveInputPlaceholder: (baseName: string) => string;
    saveButton: string;
    autoPaletteName: (baseName: string) => string;
    storageUnavailableFav: string;
    storageUnavailablePalette: string;
    favAddedFeedback: (name: string, hex: string) => string;
    favRemovedFeedback: (name: string, hex: string) => string;
    favSaveError: string;
    paletteSavedFeedback: (name: string) => string;
    paletteSaveError: string;
    groupsAriaLabel: string;
    targetHueLabel: (hue: number, referenceOnly: boolean) => string;
    achromaticReferenceOnly: string;
    tierTargetLightness: (tierLabel: string, lStar: number) => string;
    tierActualLightness: (tierLabel: string, lStar: number) => string;
    insufficientCandidates: string;
    missingFallbackReason: string;
    baseBadge: string;
    favRemoveAria: (name: string) => string;
    favAddAria: (name: string) => string;
    favRemoveTitle: string;
    favAddTitle: string;
    hueDistanceLabel: (deg: string) => string;
    lowChromaNote: string;
    achromaticNote: string;
    missingCandidateReasonText: (tierLabel: string, lStar: number) => string;
    bulkCopyLabel: string;
    bulkCopyCssButton: string;
    bulkCopyJsonButton: string;
    bulkCopyCsvButton: string;
    bulkCopySuccess: (formatLabel: string) => string;
    bulkCopyFailed: (formatLabel: string) => string;
  };
  palette3d: {
    heading: string;
    lead: string;
    infoBannerAriaLabel: string;
    infoBannerText: string;
    toolbarAriaLabel: string;
    viewModeAriaLabel: string;
    viewLabel: string;
    mode3dStandard: string;
    mode3dLow: string;
    mode2d: string;
    cameraPresetAriaLabel: string;
    cameraLabel: string;
    cameraPresets: Readonly<Record<CameraPreset, string>>;
    searchPlaceholder: string;
    searchAriaLabel: string;
    clearFilters: string;
    familyFilterAriaLabel: string;
    allFamilies: string;
    spatialViewAriaLabel: string;
    spatialMapHeading: (shown: number, total: number) => string;
    loading3d: string;
    fallbackNoWebgl: string;
    fallbackInitFailed: string;
    selectedSectionAriaLabel: string;
    selectedSectionHeading: string;
    detailLink: string;
    harmonyLink: string;
    neighborsHeading: string;
    noSelection: string;
    listHeading: string;
    emptyList: string;
    listAriaLabel: string;
    canvasAriaLabel: string;
    canvasHint: (count: number) => string;
  };
  fallback2d: {
    brightnessFilterAriaLabel: string;
    bands: Readonly<Record<BrightnessBand, string>>;
    mapAriaLabel: string;
    hueAxes: readonly [string, string, string, string, string, string];
    caption: (count: number) => string;
  };
  extract: {
    heading: string;
    lead: string;
    privacyAriaLabel: string;
    privacyTitle: string;
    privacyText: string;
    inputCardAriaLabel: string;
    step1Title: string;
    chooseFile: string;
    takePhoto: string;
    openLiveCamera: string;
    cameraPreviewAriaLabel: string;
    captureFrame: string;
    closeCamera: string;
    analyzingProgress: string;
    cancelledNotice: string;
    cancelExtraction: string;
    noOpaquePixels: string;
    extractErrorFallback: string;
    loadErrorFallback: string;
    defaultSourceLabel: string;
    cameraFrameLabel: string;
    cameraNotSupported: string;
    cameraNotReady: string;
    cameraCaptureErrorFallback: string;
    cameraPermissionDenied: string;
    cameraNotFound: string;
    cameraInUse: string;
    cameraGenericError: string;
    workerErrorFallback: string;
    progressMessages: {
      sampling: string;
      clustering: string;
      done: string;
    };
    rectSectionAriaLabel: string;
    step2Title: (sourceLabel: string) => string;
    previewAlt: (sourceLabel: string) => string;
    rectLead: string;
    rectXLabel: string;
    rectYLabel: string;
    rectWidthLabel: string;
    rectHeightLabel: string;
    resetRectButton: string;
    autoExtractReadyNote: string;
    autoUpdatingStatus: string;
    resultSectionAriaLabel: string;
    step3Title: string;
    resolutionLabel: (w: number, h: number) => string;
    validSamplesLabel: (countText: string) => string;
    transparentIgnoredLabel: (countText: string) => string;
    clustersAriaLabel: string;
    clusterSwatchAriaLabel: (rank: number, hex: string) => string;
    rankTitle: (rank: number) => string;
    ratioLabel: (pct: string) => string;
    clusterSubLabel: (hex: string) => string;
    selectedClusterAriaLabel: string;
    selectedClusterHeading: (rank: number) => string;
    repSwatchAriaLabel: (hex: string) => string;
    repTitle: string;
    repNote: string;
    medoidSwatchAriaLabel: (hex: string) => string;
    medoidTitle: (hex: string) => string;
    medoidNote: (r: number, g: number, b: number) => string;
    nearestHeading: string;
    viewInDictionary: string;
    proposeHarmony: string;
  };
  dictionary: {
    heading: string;
    lead: string;
    summaryAriaLabel: string;
    totalCount: (count: number) => string;
    traditionalCount: (count: number) => string;
    modernCount: (count: number) => string;
    commonCount: (count: number) => string;
    swatchAriaLabel: (name: string) => string;
  };
  detail: {
    notFoundTitle: string;
    notFoundMessage: string;
    breadcrumbsAriaLabel: string;
    backToSearch: string;
    backToDictionary: string;
    swatchAriaLabel: (name: string, hex: string) => string;
    originLabel: string;
    tagsAriaLabel: string;
    proposeHarmony: string;
    viewIn3d: string;
    favoriteAddedButton: string;
    favoriteAddButton: string;
    storageUnavailableFav: string;
    favAddedFeedback: (name: string, hex: string) => string;
    favRemovedFeedback: (name: string, hex: string) => string;
    favSaveError: string;
    variantsHeading: (count: number) => string;
    variantsNote: string;
    variantsGroupAriaLabel: string;
    preferredLabel: string;
    alternativeLabel: string;
    valuesHeading: string;
    hexApproximationNote: string;
    sourceMetaHeading: string;
    sourceTitle: string;
    sourceAuthorPublisher: string;
    reliability: string;
    originalNotation: string;
    conversionNote: string;
    valueNotes: string;
    licenseTerms: string;
    accessedAt: string;
    sourceUrl: string;
    nearestHeading: string;
    nearestSwatchAriaLabel: (name: string) => string;
  };
  saved: {
    heading: string;
    lead: string;
    loadErrorDefault: string;
    deleteErrorDefault: string;
    storageErrorTitle: string;
    loading: string;
    favoritesHeading: (count: number) => string;
    favoritesEmpty: string;
    swatchAriaLabel: (name: string) => string;
    deprecatedFavoriteNote: string;
    openDictionary: string;
    proposeHarmony: string;
    deleteButton: string;
    palettesHeading: (count: number) => string;
    palettesEmpty: string;
    paletteMeta: (baseName: string, baseHex: string, date: string) => string;
    openInHarmony: string;
    insufficientCandidates: string;
    deprecatedSuffix: string;
    copyPaletteAria: (formatLabel: string, paletteName: string) => string;
    bulkCopySuccess: (paletteName: string, formatLabel: string) => string;
    bulkCopyFailed: (formatLabel: string) => string;
    backupHeading: string;
    backupLead: string;
    exportBackupButton: string;
    importBackupButton: string;
    exportSuccess: (favCount: number, paletteCount: number) => string;
    importSuccess: (
      addedFavs: number,
      updatedFavs: number,
      addedPalettes: number,
      updatedPalettes: number,
    ) => string;
    backupUnavailable: string;
    backupErrorDefault: string;
  };
}

export const MESSAGES: Readonly<Record<Locale, MessageCatalog>> = {
  ja: {
    layout: {
      skipToContent: "メインコンテンツへスキップ",
      brandTitle: "和色パレット",
      brandTagline: "日本の伝統色・和色検索＆辞典",
      primaryNavAriaLabel: "メインナビゲーション",
      mobileNavAriaLabel: "モバイルナビゲーション",
      nav: {
        search: { label: "和色検索", mobileLabel: "検索" },
        harmony: { label: "配色提案", mobileLabel: "配色" },
        palette3d: { label: "3Dパレット", mobileLabel: "3D" },
        extract: { label: "画像抽出", mobileLabel: "抽出" },
        dictionary: { label: "和色辞典", mobileLabel: "辞典" },
        saved: { label: "保存一覧", mobileLabel: "保存" },
      },
      footerDisclaimer:
        "※ 表示する HEX・RGB・HSV 値は伝統染料・染織物などの物理色をデジタル表示用に近似した参考値です。和色データの出典およびライセンス条件（CC BY-SA 4.0 帰属表示等）は各色詳細ページで確認できます。",
    },
    themeToggle: {
      toDarkAria: "ダークモードへ切替",
      toLightAria: "ライトモードへ切替",
      lightLabel: "ライト",
      darkLabel: "ダーク",
    },
    languageToggle: {
      switchLabel: "Switch language to English",
    },
    pwaBanner: {
      regionAriaLabel: "アプリ状態通知",
      offlineNotice: "オフラインで動作中です（検索・辞典・配色提案・端末内保存を利用できます）",
      updateAvailable: "新しいバージョンが利用可能です（お気に入り・保存配色は保持されます）",
      updateNow: "今すぐ更新",
      later: "あとで",
      offlineReady: "オフライン利用の準備が完了しました",
      close: "閉じる",
    },
    errorState: {
      backToSearch: "和色検索へ戻る",
    },
    colorValueDisplay: {
      copiedFeedback: (key, value) => `${key} ${value} をコピーしました`,
      copyFailedFeedback: (key) =>
        `${key} のコピーに失敗しました。手動で選択してコピーしてください。`,
      copyValueAria: (key, value) => `${key} 値 ${value} をコピー`,
      copyIconAria: (key) => `${key} をコピーアイコンでコピー`,
    },
    colorPicker: {
      filterAriaLabel: "基準色を絞り込む",
      filterPlaceholder: "色名・読み・#HEX で絞り込み",
      emptyText: "一致する和色がありません",
    },
    colorFamilies: {
      赤: "赤",
      橙: "橙",
      黄: "黄",
      黄緑: "黄緑",
      緑: "緑",
      青緑: "青緑",
      青: "青",
      紫: "紫",
      茶: "茶",
      白: "白",
      灰: "灰",
      黒: "黒",
    },
    app: {
      datasetLoadErrorDefault: "和色データの読み込みに失敗しました。",
      storageUnavailableDefault: "端末内ストレージ（IndexedDB）を利用できません。",
      datasetValidationErrorTitle: "和色データセットの検証エラー",
      unknownError: "不明なエラーが発生しました。",
    },
    search: {
      heading: "和色検索",
      lead: "色名・読み・ローマ字・タグ・色系統（赤・青・黄など）・#HEX で収録済み和色を探せます。",
      controlsAriaLabel: "検索条件",
      keywordLabel: "キーワード検索",
      keywordPlaceholder: "例: 藍色 / あいいろ / aiiro / 染色 / #165E83",
      clearButton: "クリア",
      familyFilterAriaLabel: "色系統フィルタ",
      familyFilterTitle: "色系統",
      allFamily: "すべて",
      categoryFilterAriaLabel: "カテゴリフィルタ",
      categoryFilterTitle: "分類",
      allCategory: "すべて",
      countSummary: (total, shown) => `${total}件中 ${shown}件を表示`,
      randomOrder: "ランダム表示",
      restoreOrder: "通常順に戻す",
      emptyMessage: "条件に一致する和色が見つかりませんでした。",
      resetFilters: "検索条件をリセット",
      swatchAriaLabel: (name) => `${name}の色見本`,
      sourceCountBadge: (count) => `出典 ${count}件`,
    },
    harmony: {
      heading: "和色配色提案",
      lead: "基準色・+120°・-120°・補色（+180°）の4系統×明度3段階（計12色）を収録済み和色のみから提案します。",
      notFoundTitle: "配色基準となる和色が見つかりません",
      notFoundMessage: "収録済み和色から基準色を選び直してください。",
      basePanelAriaLabel: "基準色設定と保存",
      selectBaseLabel: "基準色を選択",
      altBadge: "別解",
      prefBadge: "代表値",
      randomBaseButton: "基準色をランダムに変更",
      regenerateButton: "別の候補を再生成",
      favoriteAddedButton: "★ 基準色をお気に入り済み",
      favoriteAddButton: "☆ 基準色をお気に入り登録",
      baseSwatchAriaLabel: (name) => `基準色 ${name}の色見本`,
      sourceLineLabel: "出典：",
      saveFormLabel: "配色セットをローカル保存",
      saveInputPlaceholder: (baseName) => `例: ${baseName}のプレゼン配色（空欄で自動命名）`,
      saveButton: "配色を保存",
      autoPaletteName: (baseName) => `${baseName}の配色`,
      storageUnavailableFav: "端末内ストレージを利用できないためお気に入りを保存できません。",
      storageUnavailablePalette: "端末内ストレージを利用できないため配色セットを保存できません。",
      favAddedFeedback: (name, hex) => `${name}（${hex}）をお気に入りに追加しました`,
      favRemovedFeedback: (name, hex) => `${name}（${hex}）をお気に入りから解除しました`,
      favSaveError: "お気に入り保存に失敗しました。",
      paletteSavedFeedback: (name) => `配色セット「${name}」を保存しました`,
      paletteSaveError: "配色セットの保存に失敗しました。",
      groupsAriaLabel: "4系統の配色候補",
      targetHueLabel: (hue, referenceOnly) => `目標色相: ${hue}°${referenceOnly ? "（参考）" : ""}`,
      achromaticReferenceOnly: "色相関係は参考（無彩色基準）",
      tierTargetLightness: (tierLabel, lStar) => `${tierLabel}（L*目標 ${lStar}）`,
      tierActualLightness: (tierLabel, lStar) => `${tierLabel}（L* ${lStar}）`,
      insufficientCandidates: "候補不足",
      missingFallbackReason: "該当する収録和色が見つかりません",
      baseBadge: "基準色",
      favRemoveAria: (name) => `${name}をお気に入りから解除`,
      favAddAria: (name) => `${name}をお気に入りに追加`,
      favRemoveTitle: "お気に入りから解除",
      favAddTitle: "お気に入りに追加",
      hueDistanceLabel: (deg) => `色相差: ${deg}° / `,
      lowChromaNote:
        "基準色の彩度がやや低いため、+120°/-120°/補色の色相関係は参考値として表示しています。",
      achromaticNote:
        "無彩色寄りの基準色であるため色相が安定せず、+120°/-120°/補色の色相関係は参考表示となります。",
      missingCandidateReasonText: (tierLabel, lStar) =>
        `目標色相・明度帯（${tierLabel} L*≈${lStar}）に合致する収録和色候補が不足しています`,
      bulkCopyLabel: "配色を一括コピー：",
      bulkCopyCssButton: "CSS変数",
      bulkCopyJsonButton: "JSON",
      bulkCopyCsvButton: "CSV",
      bulkCopySuccess: (formatLabel) => `${formatLabel} 形式で配色をコピーしました`,
      bulkCopyFailed: (formatLabel) =>
        `${formatLabel} 形式のコピーに失敗しました。ブラウザのコピー権限を確認してください。`,
    },
    palette3d: {
      heading: "3D HSV色空間パレット",
      lead: "収録和色を HSV 円柱モデル（色相 H = 角度・彩度 S = 半径・明度 V = 高さ）上に配置し、立体的に探索できます。",
      infoBannerAriaLabel: "HSV色空間の性質に関する注記",
      infoBannerText:
        "HSV円柱は探索・ナビゲーション用途のモデルであり、人間の知覚に対して均等な色空間ではありません（近似和色や色差比較には知覚色空間の CIEDE2000 を使用しています）。",
      toolbarAriaLabel: "表示設定と和色絞り込み",
      viewModeAriaLabel: "表示モード切替",
      viewLabel: "表示",
      mode3dStandard: "3D（標準）",
      mode3dLow: "3D（軽量）",
      mode2d: "2D代替表示",
      cameraPresetAriaLabel: "3D視点プリセット",
      cameraLabel: "視点",
      cameraPresets: {
        default: "斜め",
        top: "上面 (H-S)",
        side: "側面 (S-V)",
      },
      searchPlaceholder: "色名・読み・タグ・#HEX で絞り込み",
      searchAriaLabel: "3Dパレットの和色絞り込み",
      clearFilters: "絞り込み解除",
      familyFilterAriaLabel: "色系統フィルタ",
      allFamilies: "全系統",
      spatialViewAriaLabel: "空間ビュー",
      spatialMapHeading: (shown, total) => `空間マップ（表示中 ${shown} / ${total}色）`,
      loading3d: "3Dパレットを読み込んでいます…",
      fallbackNoWebgl:
        "この環境では WebGL が利用できないため、2D 極座標マップ＋和色一覧で表示しています。",
      fallbackInitFailed:
        "WebGL コンテキストの初期化に失敗したため、2D 代替ビューへ切り替えました。",
      selectedSectionAriaLabel: "選択中の和色と周辺色",
      selectedSectionHeading: "選択中の和色",
      detailLink: "和色辞典で詳細を見る",
      harmonyLink: "この色で配色提案",
      neighborsHeading: "3D空間上の周辺和色",
      noSelection: "和色が選択されていません。",
      listHeading: "一覧から選択（キーボード対応）",
      emptyList: "条件に一致する和色が見つかりませんでした。",
      listAriaLabel: "パレット収録和色一覧",
      canvasAriaLabel:
        "3D HSV 円柱パレット（ドラッグで回転・スクロールまたはピンチで拡大縮小・クリックで色選択）",
      canvasHint: (count) =>
        `ドラッグ: 回転 / ホイール・ピンチ: 拡大縮小 / タップ・クリック: 色選択（${count}色）`,
    },
    fallback2d: {
      brightnessFilterAriaLabel: "明度(V)による絞り込み",
      bands: {
        all: "すべて",
        high: "明 (V ≥ 0.7)",
        mid: "中 (0.35 ≤ V < 0.7)",
        low: "暗 (V < 0.35)",
      },
      mapAriaLabel: "HSV 色相・彩度 2D 極座標マップ",
      hueAxes: ["赤 0°", "黄 60°", "緑 120°", "水 180°", "青 240°", "紫 300°"],
      caption: (count) =>
        `2D 極座標ビュー（中心=無彩色・外周=高彩度・角度=色相 / 表示 ${count}件）`,
    },
    extract: {
      heading: "画像からの色抽出",
      lead: "写真やカメラ画像から主要な色を上位3クラスタまで抽出し、近い日本の伝統色・和色を調べます。",
      privacyAriaLabel: "プライバシーと色抽出の前提",
      privacyTitle: "端末内完結処理（サーバー送信なし）",
      privacyText:
        "選択・撮影した画像はブラウザ内の Canvas と Web Worker だけで解析され、外部サーバーへ送信・保存されません。光源や撮影環境により実際の染織色・物理色とは見え方が異なる場合があります。",
      inputCardAriaLabel: "画像入力",
      step1Title: "1. 画像を読み込む",
      chooseFile: "画像ファイルを選ぶ",
      takePhoto: "端末カメラで撮影",
      openLiveCamera: "ライブカメラを起動",
      cameraPreviewAriaLabel: "ライブカメラプレビュー",
      captureFrame: "このフレームを取り込む",
      closeCamera: "カメラを閉じる",
      analyzingProgress: "画像を解析しています…",
      cancelledNotice: "色抽出をキャンセルしました。",
      cancelExtraction: "抽出をキャンセル",
      noOpaquePixels:
        "選択範囲に不透明なピクセルが見つかりませんでした。範囲を広げるか別の画像を選択してください。",
      extractErrorFallback: "画像から色を抽出できませんでした。",
      loadErrorFallback: "選択された画像を読み込めませんでした。",
      defaultSourceLabel: "選択画像",
      cameraFrameLabel: "カメラ撮影フレーム",
      cameraNotSupported:
        "このブラウザではライブカメラを利用できません。「端末カメラで撮影」または「画像ファイルを選ぶ」をご利用ください。",
      cameraNotReady: "カメラ映像の準備が完了していません。少し待ってから再度お試しください。",
      cameraCaptureErrorFallback: "カメラ映像から静止画を取得できませんでした。",
      cameraPermissionDenied:
        "カメラへのアクセス権限が許可されませんでした。ブラウザ設定からカメラ許可を有効にするか、画像ファイル選択をご利用ください。",
      cameraNotFound: "利用可能なカメラが見つかりませんでした。画像ファイル選択をご利用ください。",
      cameraInUse: "他のアプリがカメラを使用中です。閉じてから再度お試しください。",
      cameraGenericError: "カメラを起動できませんでした。画像ファイル選択をご利用ください。",
      workerErrorFallback: "色抽出Workerでエラーが発生しました。",
      progressMessages: {
        sampling: "画像を解析しています…",
        clustering: "代表3色を抽出しています…",
        done: "色抽出が完了しました",
      },
      rectSectionAriaLabel: "抽出範囲の選択",
      step2Title: (sourceLabel) => `2. 解析範囲を調整する（${sourceLabel}）`,
      previewAlt: (sourceLabel) => `${sourceLabel} のプレビュー`,
      rectLead:
        "画像上をドラッグして範囲を描画するか、下の数値を入力すると、抽出結果が自動で更新されます。",
      rectXLabel: "X (%)",
      rectYLabel: "Y (%)",
      rectWidthLabel: "幅 (%)",
      rectHeightLabel: "高さ (%)",
      resetRectButton: "全範囲にリセット",
      autoExtractReadyNote: "範囲の変更に連動して「3. 抽出された主要色」が自動更新されます",
      autoUpdatingStatus: "新しい範囲の色を抽出中…",
      resultSectionAriaLabel: "抽出結果",
      step3Title: "3. 抽出された主要色（上位3クラスタ）",
      resolutionLabel: (w, h) => `解析解像度: ${w}×${h}`,
      validSamplesLabel: (countText) => `有効サンプル: ${countText}点`,
      transparentIgnoredLabel: (countText) => `透過除外: ${countText}点`,
      clustersAriaLabel: "抽出クラスタ一覧",
      clusterSwatchAriaLabel: (rank, hex) => `抽出第${rank}位 ${hex}`,
      rankTitle: (rank) => `第${rank}位`,
      ratioLabel: (pct) => `占有率 ${pct}%`,
      clusterSubLabel: (hex) => `代表色 ${hex}（クリックで近似和色を表示）`,
      selectedClusterAriaLabel: "選択クラスタの詳細と近似和色",
      selectedClusterHeading: (rank) => `第${rank}位の色詳細と近似和色（上位5件）`,
      repSwatchAriaLabel: (hex) => `代表色 ${hex}`,
      repTitle: "クラスタ代表色（重み付きLab中央値）",
      repNote:
        "実データ内の分布中央値から算出した代表色です（収録済み和色そのものではありません）。",
      medoidSwatchAriaLabel: (hex) => `メドイド実色 ${hex}`,
      medoidTitle: (hex) => `実ピクセル代表（メドイド）: ${hex}`,
      medoidNote: (r, g, b) =>
        `RGB(${r}, ${g}, ${b}) — 画像内に実際に存在した代表色に最も近いピクセル`,
      nearestHeading: "近似和色（CIEDE2000順）",
      viewInDictionary: "辞典で見る",
      proposeHarmony: "この和色で配色提案",
    },
    dictionary: {
      heading: "和色辞典",
      lead: "収録和色の一覧（読み順）です。各色を選択すると由来・出典・複数出典の色値差・近似色を確認できます。",
      summaryAriaLabel: "収録件数サマリ",
      totalCount: (count) => `合計 ${count}色`,
      traditionalCount: (count) => `伝統色 ${count}色`,
      modernCount: (count) => `近現代の和色 ${count}色`,
      commonCount: (count) => `慣用色 ${count}色`,
      swatchAriaLabel: (name) => `${name}の色見本`,
    },
    detail: {
      notFoundTitle: "指定された和色が見つかりません",
      notFoundMessage: "和色IDが存在しないか、現在公開されていない可能性があります。",
      breadcrumbsAriaLabel: "パンくず",
      backToSearch: "← 和色検索へ戻る",
      backToDictionary: "和色辞典一覧へ",
      swatchAriaLabel: (name, hex) => `${name}の色見本（${hex}）`,
      originLabel: "由来：",
      tagsAriaLabel: "関連タグ",
      proposeHarmony: "この色で配色を提案",
      viewIn3d: "3Dパレットで見る",
      favoriteAddedButton: "★ お気に入り済み",
      favoriteAddButton: "☆ お気に入りに追加",
      storageUnavailableFav: "端末内ストレージを利用できないためお気に入りを保存できません。",
      favAddedFeedback: (name, hex) => `${name}（${hex}）をお気に入りに登録しました`,
      favRemovedFeedback: (name, hex) => `${name}（${hex}）をお気に入りから解除しました`,
      favSaveError: "お気に入り保存に失敗しました。",
      variantsHeading: (count) => `出典別の色値（${count}件）`,
      variantsNote:
        "出典ごとの色値差を統合・平均化せずに保持しています。切り替えて比較・コピーできます。",
      variantsGroupAriaLabel: "出典別色値の切り替え",
      preferredLabel: "代表値",
      alternativeLabel: "別解",
      valuesHeading: "色値とコピー",
      hexApproximationNote:
        "※ HEX は歴史的な染料や物理色を完全再現するものではなく、デジタル表示上の近似値です。",
      sourceMetaHeading: "出典・信頼性情報",
      sourceTitle: "出典名",
      sourceAuthorPublisher: "著者・発行元",
      reliability: "信頼性区分",
      originalNotation: "原記法",
      conversionNote: "変換注記",
      valueNotes: "色値備考",
      licenseTerms: "ライセンス・利用条件",
      accessedAt: "確認日",
      sourceUrl: "参照URL",
      nearestHeading: "近似和色（CIEDE2000）",
      nearestSwatchAriaLabel: (name) => `${name}の色見本`,
    },
    saved: {
      heading: "お気に入り・保存配色",
      lead: "端末内（IndexedDB）に保存されたお気に入り和色と配色セットを管理します。",
      loadErrorDefault:
        "保存データの読み込みに失敗しました。検索・辞典・配色提案は引き続き利用できます。",
      deleteErrorDefault: "削除に失敗しました。",
      storageErrorTitle: "端末内保存を利用できません",
      loading: "保存データを読み込み中...",
      favoritesHeading: (count) => `お気に入り和色（${count}件）`,
      favoritesEmpty: "まだお気に入りがありません。和色辞典や配色提案から登録できます。",
      swatchAriaLabel: (name) => `${name}の色見本`,
      deprecatedFavoriteNote:
        "※ データ更新により現在は非公開または参照外です（保存時スナップショットを表示）",
      openDictionary: "辞典を開く",
      proposeHarmony: "配色提案",
      deleteButton: "削除",
      palettesHeading: (count) => `保存した配色セット（${count}件）`,
      palettesEmpty: "まだ保存された配色セットがありません。配色提案画面から保存できます。",
      paletteMeta: (baseName, baseHex, date) => `基準: ${baseName}（${baseHex}） / 保存日: ${date}`,
      openInHarmony: "配色画面で開く",
      insufficientCandidates: "候補不足",
      deprecatedSuffix: "（非公開）",
      copyPaletteAria: (formatLabel, paletteName) => `${paletteName}を${formatLabel}形式でコピー`,
      bulkCopySuccess: (paletteName, formatLabel) =>
        `配色セット「${paletteName}」を ${formatLabel} 形式でコピーしました`,
      bulkCopyFailed: (formatLabel) => `${formatLabel} 形式のコピーに失敗しました。`,
      backupHeading: "ローカルバックアップ（JSON）",
      backupLead:
        "お気に入り・保存配色を JSON ファイルとして書き出し、非破壊マージで再読み込みできます。",
      exportBackupButton: "JSON をエクスポート",
      importBackupButton: "JSON をインポート",
      exportSuccess: (favCount, paletteCount) =>
        `バックアップを書き出しました（お気に入り ${favCount}件 / 保存配色 ${paletteCount}件）`,
      importSuccess: (addedFavs, updatedFavs, addedPalettes, updatedPalettes) =>
        `バックアップを読み込みました（お気に入り 新規${addedFavs}・更新${updatedFavs} / 保存配色 新規${addedPalettes}・更新${updatedPalettes}）`,
      backupUnavailable: "端末内ストレージを利用できないためバックアップを操作できません。",
      backupErrorDefault: "バックアップ処理に失敗しました。",
    },
  },
  en: {
    layout: {
      skipToContent: "Skip to main content",
      brandTitle: "Washoku Palette",
      brandTagline: "Japanese Traditional Colors, Harmony & Dictionary PWA",
      primaryNavAriaLabel: "Primary navigation",
      mobileNavAriaLabel: "Mobile navigation",
      nav: {
        search: { label: "Search", mobileLabel: "Search" },
        harmony: { label: "Harmony", mobileLabel: "Harmony" },
        palette3d: { label: "3D Palette", mobileLabel: "3D" },
        extract: { label: "Extract", mobileLabel: "Extract" },
        dictionary: { label: "Dictionary", mobileLabel: "Dict" },
        saved: { label: "Saved", mobileLabel: "Saved" },
      },
      footerDisclaimer:
        "* Displayed HEX / RGB / HSV values are digital approximations rather than exact physical reproductions of historical dyes and textiles. Color values are managed independently per documented source.",
    },
    themeToggle: {
      toDarkAria: "Switch to dark mode",
      toLightAria: "Switch to light mode",
      lightLabel: "Light",
      darkLabel: "Dark",
    },
    languageToggle: {
      switchLabel: "表示言語を日本語に切り替え",
    },
    pwaBanner: {
      regionAriaLabel: "Application status notifications",
      offlineNotice:
        "Running offline (search, dictionary, color harmony, and local storage remain available)",
      updateAvailable:
        "A new version is available (your favorites and saved palettes are preserved)",
      updateNow: "Update now",
      later: "Later",
      offlineReady: "Ready to work offline",
      close: "Dismiss",
    },
    errorState: {
      backToSearch: "Back to color search",
    },
    colorValueDisplay: {
      copiedFeedback: (key, value) => `Copied ${key} ${value}`,
      copyFailedFeedback: (key) => `Failed to copy ${key}. Please select and copy it manually.`,
      copyValueAria: (key, value) => `Copy ${key} value ${value}`,
      copyIconAria: (key) => `Copy ${key} via icon`,
    },
    colorPicker: {
      filterAriaLabel: "Filter base colors",
      filterPlaceholder: "Filter by name, English gloss, or #HEX",
      emptyText: "No matching Japanese colors",
    },
    colorFamilies: {
      赤: "Red",
      橙: "Orange",
      黄: "Yellow",
      黄緑: "Yellow-Green",
      緑: "Green",
      青緑: "Blue-Green",
      青: "Blue",
      紫: "Purple",
      茶: "Brown",
      白: "White",
      灰: "Gray",
      黒: "Black",
    },
    app: {
      datasetLoadErrorDefault: "Failed to load the Japanese color dataset.",
      storageUnavailableDefault: "Local storage (IndexedDB) is unavailable.",
      datasetValidationErrorTitle: "Dataset validation error",
      unknownError: "An unknown error occurred.",
    },
    search: {
      heading: "Japanese Color Search",
      lead: "Search curated Japanese colors by kanji, reading, romaji, English name, tags, color family, or #HEX.",
      controlsAriaLabel: "Search filters",
      keywordLabel: "Keyword search",
      keywordPlaceholder: "e.g. aiiro / indigo / cherry blossom / #165E83",
      clearButton: "Clear",
      familyFilterAriaLabel: "Color family filter",
      familyFilterTitle: "Color Family",
      allFamily: "All",
      categoryFilterAriaLabel: "Category filter",
      categoryFilterTitle: "Category",
      allCategory: "All",
      countSummary: (total, shown) => `Showing ${shown} of ${total} colors`,
      randomOrder: "Shuffle",
      restoreOrder: "Default order",
      emptyMessage: "No recorded Japanese colors matched your filters.",
      resetFilters: "Reset filters",
      swatchAriaLabel: (name) => `Color swatch for ${name}`,
      sourceCountBadge: (count) => `${count} sources`,
    },
    harmony: {
      heading: "Color Harmony Generator",
      lead: "Generates 4 hue directions (Base, +120°, -120°, Complement +180°) × 3 lightness tiers (12 colors total) strictly from recorded Japanese colors.",
      notFoundTitle: "Base Japanese color not found",
      notFoundMessage: "Please select another base color from the curated dataset.",
      basePanelAriaLabel: "Base color settings and saving",
      selectBaseLabel: "Select base color",
      altBadge: "Alt",
      prefBadge: "Primary",
      randomBaseButton: "Random base color",
      regenerateButton: "Regenerate candidates",
      favoriteAddedButton: "★ Base color favorited",
      favoriteAddButton: "☆ Favorite base color",
      baseSwatchAriaLabel: (name) => `Base color swatch for ${name}`,
      sourceLineLabel: "Source: ",
      saveFormLabel: "Save palette locally",
      saveInputPlaceholder: (baseName) => `e.g. ${baseName} presentation (blank for auto-name)`,
      saveButton: "Save palette",
      autoPaletteName: (baseName) => `${baseName} Palette`,
      storageUnavailableFav: "Cannot save favorite because local storage is unavailable.",
      storageUnavailablePalette: "Cannot save palette because local storage is unavailable.",
      favAddedFeedback: (name, hex) => `Added ${name} (${hex}) to favorites`,
      favRemovedFeedback: (name, hex) => `Removed ${name} (${hex}) from favorites`,
      favSaveError: "Failed to save favorite.",
      paletteSavedFeedback: (name) => `Saved palette "${name}"`,
      paletteSaveError: "Failed to save palette.",
      groupsAriaLabel: "Four harmony direction groups",
      targetHueLabel: (hue, referenceOnly) =>
        `Target hue: ${hue}°${referenceOnly ? " (reference)" : ""}`,
      achromaticReferenceOnly: "Hue relation for reference (achromatic base)",
      tierTargetLightness: (tierLabel, lStar) => `${tierLabel} (Target L* ${lStar})`,
      tierActualLightness: (tierLabel, lStar) => `${tierLabel} (L* ${lStar})`,
      insufficientCandidates: "No match",
      missingFallbackReason: "No matching recorded Japanese color found",
      baseBadge: "Base",
      favRemoveAria: (name) => `Remove ${name} from favorites`,
      favAddAria: (name) => `Add ${name} to favorites`,
      favRemoveTitle: "Remove from favorites",
      favAddTitle: "Add to favorites",
      hueDistanceLabel: (deg) => `ΔHue: ${deg}° / `,
      lowChromaNote:
        "Because the base color has relatively low chroma, the +120° / -120° / complement hue relationships are shown as references.",
      achromaticNote:
        "Because the base color is near-achromatic and its hue angle is unstable, the +120° / -120° / complement relationships are shown for reference.",
      missingCandidateReasonText: (tierLabel, lStar) =>
        `Insufficient recorded candidates matching target hue and lightness (${tierLabel}, L*≈${lStar})`,
      bulkCopyLabel: "Bulk copy palette:",
      bulkCopyCssButton: "CSS Vars",
      bulkCopyJsonButton: "JSON",
      bulkCopyCsvButton: "CSV",
      bulkCopySuccess: (formatLabel) => `Copied palette in ${formatLabel} format`,
      bulkCopyFailed: (formatLabel) =>
        `Failed to copy palette in ${formatLabel} format. Please check clipboard permissions.`,
    },
    palette3d: {
      heading: "3D HSV Color Space Palette",
      lead: "Explore recorded Japanese colors arranged inside an HSV cylinder (Hue = angle, Saturation = radius, Value = height).",
      infoBannerAriaLabel: "Note on HSV color space properties",
      infoBannerText:
        "The HSV cylinder is a navigation and exploration model rather than a perceptually uniform space (nearest Japanese colors and color differences use perceptual CIEDE2000).",
      toolbarAriaLabel: "Display settings and color filter",
      viewModeAriaLabel: "Display mode",
      viewLabel: "View",
      mode3dStandard: "3D (Standard)",
      mode3dLow: "3D (Lite)",
      mode2d: "2D Fallback",
      cameraPresetAriaLabel: "3D camera presets",
      cameraLabel: "Camera",
      cameraPresets: {
        default: "Isometric",
        top: "Top (H-S)",
        side: "Side (S-V)",
      },
      searchPlaceholder: "Filter by name, English gloss, tags, or #HEX",
      searchAriaLabel: "Filter 3D palette colors",
      clearFilters: "Clear filters",
      familyFilterAriaLabel: "Color family filter",
      allFamilies: "All",
      spatialViewAriaLabel: "Spatial view",
      spatialMapHeading: (shown, total) => `Spatial Map (${shown} / ${total} colors)`,
      loading3d: "Loading 3D palette…",
      fallbackNoWebgl:
        "WebGL is unavailable in this environment, displaying the 2D polar map and color list instead.",
      fallbackInitFailed: "WebGL context initialization failed; switched to the 2D fallback view.",
      selectedSectionAriaLabel: "Selected color and spatial neighbors",
      selectedSectionHeading: "Selected Color",
      detailLink: "View in dictionary",
      harmonyLink: "Propose harmony",
      neighborsHeading: "Nearest Colors in 3D Space",
      noSelection: "No color selected.",
      listHeading: "Select from list (keyboard accessible)",
      emptyList: "No matching Japanese colors found.",
      listAriaLabel: "Palette color list",
      canvasAriaLabel:
        "3D HSV cylinder palette (drag to rotate, scroll or pinch to zoom, click to select a color)",
      canvasHint: (count) =>
        `Drag: Rotate / Scroll or Pinch: Zoom / Tap or Click: Select (${count} colors)`,
    },
    fallback2d: {
      brightnessFilterAriaLabel: "Filter by brightness (V)",
      bands: {
        all: "All",
        high: "Bright (V ≥ 0.7)",
        mid: "Mid (0.35 ≤ V < 0.7)",
        low: "Dark (V < 0.35)",
      },
      mapAriaLabel: "2D HSV Hue & Saturation Polar Map",
      hueAxes: ["Red 0°", "Yellow 60°", "Green 120°", "Cyan 180°", "Blue 240°", "Purple 300°"],
      caption: (count) =>
        `2D Polar View (center = neutral, outer = saturated, angle = hue / ${count} shown)`,
    },
    extract: {
      heading: "Image Color Extraction",
      lead: "Extract the top 3 dominant color clusters from an image or camera frame and find the closest Japanese traditional colors.",
      privacyAriaLabel: "Privacy and extraction notes",
      privacyTitle: "Processed Locally on Device (No Server Upload)",
      privacyText:
        "Selected or captured images are analyzed solely inside your browser using Canvas and a Web Worker and are never uploaded or stored externally. Lighting and camera white balance can affect appearance compared to physical textiles.",
      inputCardAriaLabel: "Image input",
      step1Title: "1. Load an Image",
      chooseFile: "Choose image file",
      takePhoto: "Capture with camera",
      openLiveCamera: "Open live camera",
      cameraPreviewAriaLabel: "Live camera preview",
      captureFrame: "Capture this frame",
      closeCamera: "Close camera",
      analyzingProgress: "Analyzing image…",
      cancelledNotice: "Color extraction was cancelled.",
      cancelExtraction: "Cancel extraction",
      noOpaquePixels:
        "No opaque pixels were found in the selected region. Expand the region or choose another image.",
      extractErrorFallback: "Failed to extract colors from the image.",
      loadErrorFallback: "Failed to load the selected image.",
      defaultSourceLabel: "Selected image",
      cameraFrameLabel: "Camera frame",
      cameraNotSupported:
        'Live camera access is unavailable in this browser. Use "Capture with camera" or "Choose image file" instead.',
      cameraNotReady: "Camera video is not ready yet. Please wait a moment and try again.",
      cameraCaptureErrorFallback: "Failed to capture a still image from the camera feed.",
      cameraPermissionDenied:
        "Camera permission was denied. Enable camera access in browser settings or choose an image file.",
      cameraNotFound: "No available camera was found. Please choose an image file instead.",
      cameraInUse: "The camera is currently in use by another application.",
      cameraGenericError: "Failed to start the camera. Please choose an image file instead.",
      workerErrorFallback: "An error occurred in the color extraction worker.",
      progressMessages: {
        sampling: "Analyzing image pixels…",
        clustering: "Clustering top 3 dominant colors…",
        done: "Color extraction complete",
      },
      rectSectionAriaLabel: "Analysis region selection",
      step2Title: (sourceLabel) => `2. Adjust Analysis Region (${sourceLabel})`,
      previewAlt: (sourceLabel) => `Preview of ${sourceLabel}`,
      rectLead:
        "Drag across the image to draw a frame or adjust the percentage inputs below to update dominant colors automatically.",
      rectXLabel: "X (%)",
      rectYLabel: "Y (%)",
      rectWidthLabel: "Width (%)",
      rectHeightLabel: "Height (%)",
      resetRectButton: "Reset to full image",
      autoExtractReadyNote: "Dominant colors update automatically as you adjust the region",
      autoUpdatingStatus: "Updating dominant colors for the new region…",
      resultSectionAriaLabel: "Extraction results",
      step3Title: "3. Extracted Dominant Colors (Top 3 Clusters)",
      resolutionLabel: (w, h) => `Analyzed size: ${w}×${h}`,
      validSamplesLabel: (countText) => `Valid samples: ${countText}`,
      transparentIgnoredLabel: (countText) => `Transparent ignored: ${countText}`,
      clustersAriaLabel: "Extracted cluster list",
      clusterSwatchAriaLabel: (rank, hex) => `Cluster #${rank} ${hex}`,
      rankTitle: (rank) => `Cluster #${rank}`,
      ratioLabel: (pct) => `Share ${pct}%`,
      clusterSubLabel: (hex) => `Representative ${hex} (click to view nearest colors)`,
      selectedClusterAriaLabel: "Selected cluster details and nearest Japanese colors",
      selectedClusterHeading: (rank) => `Cluster #${rank} Details & Nearest Colors (Top 5)`,
      repSwatchAriaLabel: (hex) => `Representative color ${hex}`,
      repTitle: "Cluster Representative (Weighted Lab Median)",
      repNote: "Computed from the pixel distribution median (not a recorded Japanese color).",
      medoidSwatchAriaLabel: (hex) => `Actual pixel medoid ${hex}`,
      medoidTitle: (hex) => `Closest Actual Pixel (Medoid): ${hex}`,
      medoidNote: (r, g, b) =>
        `RGB(${r}, ${g}, ${b}) — Closest actual pixel sampled inside the image`,
      nearestHeading: "Nearest Japanese Colors (by CIEDE2000)",
      viewInDictionary: "View in Dictionary",
      proposeHarmony: "Propose Harmony",
    },
    dictionary: {
      heading: "Japanese Color Dictionary",
      lead: "Browse recorded Japanese colors alphabetically. Open any entry to inspect its origin, source metadata, source variants, and nearest colors.",
      summaryAriaLabel: "Dataset summary counts",
      totalCount: (count) => `Total ${count} colors`,
      traditionalCount: (count) => `Traditional ${count}`,
      modernCount: (count) => `Modern ${count}`,
      commonCount: (count) => `Conventional ${count}`,
      swatchAriaLabel: (name) => `Color swatch for ${name}`,
    },
    detail: {
      notFoundTitle: "Japanese color not found",
      notFoundMessage: "The specified color ID does not exist or is currently unpublished.",
      breadcrumbsAriaLabel: "Breadcrumbs",
      backToSearch: "← Back to Search",
      backToDictionary: "Dictionary Index",
      swatchAriaLabel: (name, hex) => `Color swatch for ${name} (${hex})`,
      originLabel: "Origin: ",
      tagsAriaLabel: "Related tags",
      proposeHarmony: "Propose Harmony",
      viewIn3d: "View in 3D Palette",
      favoriteAddedButton: "★ Favorited",
      favoriteAddButton: "☆ Add to Favorites",
      storageUnavailableFav: "Cannot save favorite because local storage is unavailable.",
      favAddedFeedback: (name, hex) => `Added ${name} (${hex}) to favorites`,
      favRemovedFeedback: (name, hex) => `Removed ${name} (${hex}) from favorites`,
      favSaveError: "Failed to save favorite.",
      variantsHeading: (count) => `Color Values by Source (${count})`,
      variantsNote:
        "Differences across documented sources are preserved separately rather than averaged. Switch to compare and copy values.",
      variantsGroupAriaLabel: "Switch source color value",
      preferredLabel: "Primary",
      alternativeLabel: "Alt",
      valuesHeading: "Color Values & Copy",
      hexApproximationNote:
        "* HEX values are digital approximations and cannot exactly reproduce historical physical dyes or textiles.",
      sourceMetaHeading: "Source & Reliability",
      sourceTitle: "Source",
      sourceAuthorPublisher: "Author / Publisher",
      reliability: "Reliability Grade",
      originalNotation: "Original Value",
      conversionNote: "Conversion Note",
      valueNotes: "Value Notes",
      licenseTerms: "License & Usage Terms",
      accessedAt: "Verified Date",
      sourceUrl: "Reference URL",
      nearestHeading: "Nearest Japanese Colors (CIEDE2000)",
      nearestSwatchAriaLabel: (name) => `Color swatch for ${name}`,
    },
    saved: {
      heading: "Favorites & Saved Palettes",
      lead: "Manage Japanese colors and 12-color harmony palettes stored locally on your device (IndexedDB).",
      loadErrorDefault:
        "Failed to load saved data. Search, dictionary, and harmony tools remain available.",
      deleteErrorDefault: "Failed to remove item.",
      storageErrorTitle: "Local storage unavailable",
      loading: "Loading saved items...",
      favoritesHeading: (count) => `Favorite Colors (${count})`,
      favoritesEmpty: "No favorites yet. Add colors from the dictionary or harmony generator.",
      swatchAriaLabel: (name) => `Color swatch for ${name}`,
      deprecatedFavoriteNote:
        "* No longer published after a dataset update (showing saved snapshot)",
      openDictionary: "Open Dictionary",
      proposeHarmony: "Propose Harmony",
      deleteButton: "Remove",
      palettesHeading: (count) => `Saved Palettes (${count})`,
      palettesEmpty: "No saved palettes yet. Save palettes from the Color Harmony page.",
      paletteMeta: (baseName, baseHex, date) => `Base: ${baseName} (${baseHex}) / Saved: ${date}`,
      openInHarmony: "Open in Harmony",
      insufficientCandidates: "No match",
      deprecatedSuffix: " (Archived)",
      copyPaletteAria: (formatLabel, paletteName) => `Copy ${paletteName} as ${formatLabel}`,
      bulkCopySuccess: (paletteName, formatLabel) =>
        `Copied "${paletteName}" in ${formatLabel} format`,
      bulkCopyFailed: (formatLabel) => `Failed to copy palette in ${formatLabel} format.`,
      backupHeading: "Local Backup (JSON)",
      backupLead:
        "Export favorites and saved palettes to a JSON file, or import a backup non-destructively.",
      exportBackupButton: "Export JSON",
      importBackupButton: "Import JSON",
      exportSuccess: (favCount, paletteCount) =>
        `Exported backup (${favCount} favorites / ${paletteCount} palettes)`,
      importSuccess: (addedFavs, updatedFavs, addedPalettes, updatedPalettes) =>
        `Imported backup (favorites: +${addedFavs} new, ${updatedFavs} updated / palettes: +${addedPalettes} new, ${updatedPalettes} updated)`,
      backupUnavailable: "Local storage is unavailable for backup operations.",
      backupErrorDefault: "Backup operation failed.",
    },
  },
};
