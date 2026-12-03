import { expect, test } from "@playwright/test";
import { createStripedPngBuffer } from "./testPng";

test.describe("和色パレット E2E シナリオ", () => {
  test("検索→詳細→配色提案→コピー→IndexedDB保存→復元の一連フローが動作する", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: "http://127.0.0.1:4173",
    });

    // 1. サブパスで起動して「藍色」を検索→詳細を開く
    await page.goto("./");
    await expect(page.getByRole("heading", { level: 1, name: "和色検索" })).toBeVisible();

    const searchInput = page.getByRole("searchbox");
    await searchInput.fill("藍色");
    await page
      .getByRole("link", { name: /藍色の色見本/ })
      .first()
      .click();

    await expect(page.getByRole("heading", { level: 1, name: "藍色" })).toBeVisible();
    await expect(page.getByText(/デジタル表示上の近似値です/)).toBeVisible();

    // 2. 配色提案へ遷移し、基準色＋4系統×3段階＝12色の候補が表示されること
    await page.getByRole("link", { name: "この色で配色を提案" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "和色配色提案" })).toBeVisible();

    const harmonyGroups = page.getByRole("region", { name: "4系統の配色候補" });
    await expect(harmonyGroups.locator('[data-testid="value-button-HEX"]')).toHaveCount(12);

    // 3. HEX・RGB・HSV 表示値とクリップボードコピー値の一致確認
    const basePanel = page.getByRole("region", { name: "基準色設定と保存" });
    for (const kind of ["HEX", "RGB", "HSV"] as const) {
      const valueBtn = basePanel.getByTestId(`value-button-${kind}`);
      const displayedText = (await valueBtn.innerText()).trim();
      await valueBtn.click();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toBe(displayedText);
    }

    // 4. お気に入り・配色セットを IndexedDB に保存し、リロード後に復元確認
    await basePanel.getByRole("button", { name: /お気に入り登録/ }).click();
    await expect(basePanel.getByRole("button", { name: /お気に入り済み/ })).toBeVisible();

    await page.locator("#palette-name-input").fill("E2Eテスト配色");
    await page.getByRole("button", { name: "配色を保存" }).click();
    await expect(page.getByText(/配色セット「E2Eテスト配色」を保存しました/)).toBeVisible();

    await page.reload();
    await page.getByRole("link", { name: "保存一覧" }).first().click();
    await expect(
      page.getByRole("heading", { level: 1, name: "お気に入り・保存配色" }),
    ).toBeVisible();
    await expect(page.getByText("E2Eテスト配色")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: "藍色" })).toBeVisible();
  });

  test("3Dパレット探索と辞典詳細遷移が機能する", async ({ page }) => {
    await page.goto("./#/palette-3d");
    await expect(
      page.getByRole("heading", { level: 1, name: "3D HSV色空間パレット" }),
    ).toBeVisible();
    await expect(page.getByText(/均等な色空間ではありません/)).toBeVisible();

    const spatialView = page.locator(
      '[data-testid="hsv-3d-canvas"], [data-testid="fallback-2d-palette"]',
    );
    await expect(spatialView.first()).toBeVisible();

    // キーボード操作可能リストから「桜色」を検索・選択して詳細へ遷移
    const filterInput = page.getByRole("searchbox", { name: "3Dパレットの和色絞り込み" });
    await filterInput.fill("桜色");

    const listButton = page
      .getByRole("list", { name: "パレット収録和色一覧" })
      .getByRole("button", { name: /桜色/ })
      .first();
    await listButton.click();

    await expect(page.getByRole("heading", { level: 3, name: "桜色" })).toBeVisible();
    await page.getByRole("link", { name: "和色辞典で詳細を見る" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "桜色" })).toBeVisible();
  });

  test("画像色抽出は外部通信を行わず上位3クラスタ・矩形絞り込み・近似和色遷移ができる", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1:4173") &&
        !url.startsWith("blob:") &&
        !url.startsWith("data:")
      ) {
        externalRequests.push(url);
      }
    });

    await page.goto("./#/extract");
    await expect(page.getByText(/外部サーバーへ送信・保存されません/)).toBeVisible();

    // 50% #165E83 (22,94,131) / 30% #F8B500 (248,181,0) / 20% #C9171E (201,23,30)
    const pngBuffer = createStripedPngBuffer(60, 60, [
      { ratio: 0.5, r: 22, g: 94, b: 131 },
      { ratio: 0.3, r: 248, g: 181, b: 0 },
      { ratio: 0.2, r: 201, g: 23, b: 30 },
    ]);

    await page.getByTestId("image-file-input").setInputFiles({
      name: "test-stripes.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });

    await expect(page.getByRole("button", { name: /抽出第1位 #165E83/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /抽出第2位 #F8B500/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /抽出第3位 #C9171E/ })).toBeVisible();

    // 手動抽出ボタンがなく、上部 40% (#165E83 のみの領域) へ数値を変えるだけで自動再抽出されること
    await expect(page.getByRole("button", { name: "この範囲から色を抽出" })).toHaveCount(0);
    await page.getByLabel("Y (%)").fill("0");
    await page.getByLabel("高さ (%)").fill("40");

    await page.getByRole("button", { name: /抽出第1位 #165E83/ }).waitFor();
    await expect(page.getByRole("button", { name: /抽出第1位 #165E83/ })).toBeVisible();
    await expect(page.getByText("占有率 100.0%")).toBeVisible();

    // スクロールした状態から近似和色「辞典で見る」でページ遷移しても先頭へリセットされること
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const scrolledY = await page.evaluate(() => window.scrollY);
    expect(scrolledY).toBeGreaterThan(0);

    await page.getByRole("link", { name: "辞典で見る" }).first().click();
    await expect(page).toHaveURL(/#\/dictionary\//);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("画像からの色抽出");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    expect(externalRequests).toEqual([]);
  });

  test("ライト/ダークテーマ切替でボタンコントラスト・スウォッチ不変・モバイル表示を保つ", async ({
    page,
  }) => {
    await page.goto("./");

    // ライトモードで選択済みボタン文字色が白（高コントラスト）であること
    const redChip = page.getByRole("button", { name: "赤", exact: true });
    await redChip.click();
    const lightChipStyle = await redChip.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { color: style.color, backgroundColor: style.backgroundColor };
    });
    expect(lightChipStyle.backgroundColor).toBe("rgb(22, 94, 131)");
    expect(lightChipStyle.color).toBe("rgb(255, 255, 255)");

    const firstSwatch = page.getByRole("img", { name: /の色見本/ }).first();
    await expect(firstSwatch).toBeVisible();
    const bgBefore = await firstSwatch.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor,
    );
    const hexBefore = await firstSwatch.getAttribute("data-hex");

    await page.getByRole("button", { name: /モードへ切替/ }).click();

    const bgAfter = await firstSwatch.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    const hexAfter = await firstSwatch.getAttribute("data-hex");

    expect(hexAfter).toBe(hexBefore);
    expect(bgAfter).toBe(bgBefore);

    // モバイル画面 (390x844) での横スクロール溢れなし確認
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hashRoute of [
      "./",
      "./#/harmony",
      "./#/palette-3d",
      "./#/extract",
      "./#/dictionary",
    ]) {
      await page.goto(hashRoute);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    }
  });

  test("ヘッダーの JA / EN 切替で英語表示・translate=no・モバイルヘッダー幅が正しく動作する", async ({
    page,
  }) => {
    await page.goto("./");

    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("heading", { level: 1, name: "和色検索" })).toBeVisible();

    await page.getByTestId("language-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { level: 1, name: "Japanese Color Search" }),
    ).toBeVisible();

    // 英語検索と和色カードの英語＋ローマ字表記、translate="no" 属性の確認
    await page.getByRole("searchbox").fill("cherry blossom");
    const sakuraHeading = page.getByRole("heading", { level: 2, name: "Sakurairo (桜色)" });
    await expect(sakuraHeading).toBeVisible();
    await expect(sakuraHeading).toHaveAttribute("translate", "no");

    await page
      .getByRole("link", { name: /Sakurairo/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { level: 1, name: "Sakurairo (桜色)" })).toHaveAttribute(
      "translate",
      "no",
    );
    await expect(page.getByTestId("value-button-HEX")).toHaveAttribute("translate", "no");
    await expect(page.getByText(/Origin: Named after/)).toBeVisible();
    await expect(page.getByRole("link", { name: "#Cherry blossom" })).toBeVisible();

    // 英語モードでの一括コピー（CSS Vars）およびバックアップ UI 表示確認
    await page.getByRole("link", { name: "Propose Harmony" }).click();
    await page.getByRole("button", { name: "CSS Vars" }).click();
    await expect(page.getByText("Copied palette in CSS Vars format")).toBeVisible();

    await page.goto("./#/saved");
    await expect(
      page.getByRole("heading", { level: 2, name: "Local Backup (JSON)" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Export JSON" }).click();
    await expect(page.getByText(/Exported backup \(/)).toBeVisible();

    // 元の和色詳細へ戻り、日本語表示に戻したとき元の和色表記に戻ること
    await page.goto("./#/dictionary/sakurairo");

    // 390x844 モバイル画面でもヘッダーに JA / EN ＋ テーマトグルが横溢れせず収まること
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);

    // 日本語表示に戻したとき元の和色表記に戻ること
    await page.getByTestId("language-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("heading", { level: 1, name: "桜色" })).toBeVisible();
    await expect(page.getByText(/由来：山桜/)).toBeVisible();
  });

  test("Service Worker 登録後のオフライン再起動で主要機能が動作する", async ({ page, context }) => {
    await page.goto("./");

    // SW 登録完了を待機し、1回リロードしてページを制御下に置く
    await page.evaluate(async () => {
      if ("serviceWorker" in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.reload();

    const controlled = await page.evaluate(() =>
      Boolean("serviceWorker" in navigator && navigator.serviceWorker.controller),
    );
    expect(controlled).toBe(true);

    // オフライン切替後にリロードして検索・辞典・配色提案が利用できることを確認
    await context.setOffline(true);
    try {
      await page.reload();
      await expect(page.getByRole("heading", { level: 1, name: "和色検索" })).toBeVisible();
      await expect(page.getByText(/オフラインで動作中です/)).toBeVisible();

      await page.getByRole("searchbox").fill("桜色");
      await page
        .getByRole("link", { name: /桜色の色見本/ })
        .first()
        .click();
      await expect(page.getByRole("heading", { level: 1, name: "桜色" })).toBeVisible();

      await page.getByRole("link", { name: "この色で配色を提案" }).click();
      await expect(page.getByRole("heading", { level: 1, name: "和色配色提案" })).toBeVisible();
    } finally {
      await context.setOffline(false);
    }
  });
});
