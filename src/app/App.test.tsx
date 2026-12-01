import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDefaultColorRepository } from "../data/colorRepository";
import { createFavoritesService } from "../features/favorites/favoritesService";
import { createSavedPalettesService } from "../features/saved-palettes/savedPalettesService";
import { createStorageBackupService } from "../storage/backupService";
import { createDatabase, type JapaneseColorDatabase } from "../storage/database";
import { createFavoritesRepository } from "../storage/favoritesRepository";
import { createPalettesRepository } from "../storage/palettesRepository";
import { App } from "./App";
import { LOCALE_STORAGE_KEY, LocaleProvider } from "./providers/LocaleProvider";
import { ThemeProvider } from "./providers/ThemeProvider";
import { AppRoutes } from "./router";

describe("App and Phase 2-3 UI flows", () => {
  const openDbs: JapaneseColorDatabase[] = [];

  function createIsolatedServices() {
    const repository = getDefaultColorRepository();
    const db = createDatabase(`test-ui-${Date.now()}-${Math.random()}`);
    openDbs.push(db);
    const favRepo = createFavoritesRepository(db);
    const palRepo = createPalettesRepository(db);
    return {
      repository,
      favoritesService: createFavoritesService(repository, favRepo),
      savedPalettesService: createSavedPalettesService(repository, palRepo),
      backupService: createStorageBackupService(favRepo, palRepo),
    };
  }

  afterEach(async () => {
    window.localStorage.removeItem(LOCALE_STORAGE_KEY);
    document.documentElement.lang = "ja";
    for (const db of openDbs.splice(0)) {
      db.close();
      await db.delete();
    }
  });

  it("renders the default search shell via App", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "和色検索" })).toBeInTheDocument();
    expect(screen.getByLabelText("キーワード検索")).toBeInTheDocument();
  });

  it("filters colors, navigates to detail, switches source values, and preserves swatch colors across theme toggles", () => {
    const repository = getDefaultColorRepository();
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <AppRoutes repository={repository} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const searchInput = screen.getByLabelText("キーワード検索");
    fireEvent.change(searchInput, { target: { value: "藍色" } });

    const aiiroCardLink = screen.getByRole("link", { name: /藍色/ });
    fireEvent.click(aiiroCardLink);

    expect(screen.getByRole("heading", { level: 1, name: "藍色" })).toBeInTheDocument();

    const swatch = screen.getByRole("img", { name: /藍色の色見本/ });
    expect(swatch).toHaveAttribute("data-hex", "#2E4B71");
    expect(screen.getByTestId("value-button-HEX")).toHaveTextContent("#2E4B71");

    const altVariantButton = screen.getByRole("button", { name: /#165E83（別解）/ });
    fireEvent.click(altVariantButton);

    const updatedSwatch = screen.getByRole("img", { name: /藍色の色見本/ });
    expect(updatedSwatch).toHaveAttribute("data-hex", "#165E83");
    expect(screen.getByTestId("value-button-HEX")).toHaveTextContent("#165E83");
    expect(screen.getByTestId("value-button-RGB")).toHaveTextContent("rgb(22, 94, 131)");

    const swatchBackgroundBefore = updatedSwatch.style.backgroundColor;

    const initialTheme = document.documentElement.dataset["theme"];
    const toggleButton = screen.getByRole("button", { name: /モードへ切替/ });
    fireEvent.click(toggleButton);

    expect(document.documentElement.dataset["theme"]).not.toBe(initialTheme);
    expect(screen.getByRole("img", { name: /藍色の色見本/ })).toHaveAttribute(
      "data-hex",
      "#165E83",
    );
    expect(screen.getByRole("img", { name: /藍色の色見本/ }).style.backgroundColor).toBe(
      swatchBackgroundBefore,
    );
    expect(screen.getByTestId("value-button-HEX")).toHaveTextContent("#165E83");
  });

  it("navigates to dictionary index and supports family filtering and random shuffle", () => {
    const repository = getDefaultColorRepository();
    const totalColors = repository.getPublishedEntries().length;
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/"]}>
          <AppRoutes repository={repository} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "赤" }));
    expect(screen.getByText(new RegExp(`${totalColors}件中`))).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ランダム表示" }));
    expect(screen.getByRole("button", { name: "通常順に戻す" })).toBeInTheDocument();

    const dictLinks = screen.getAllByRole("link", { name: "和色辞典" });
    fireEvent.click(dictLinks[0]!);

    expect(screen.getByRole("heading", { level: 1, name: "和色辞典" })).toBeInTheDocument();
    expect(screen.getByText(`合計 ${totalColors}色`)).toBeInTheDocument();
  });

  it("generates harmony from detail page, saves favorites and palettes to IndexedDB, and preserves swatches in dark mode", async () => {
    const { repository, favoritesService, savedPalettesService } = createIsolatedServices();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/dictionary/aiiro?valueId=aiiro-wiki-02"]}>
          <AppRoutes
            repository={repository}
            favoritesService={favoritesService}
            savedPalettesService={savedPalettesService}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    // 辞典からお気に入り登録
    fireEvent.click(screen.getByRole("button", { name: "☆ お気に入りに追加" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "★ お気に入り済み" })).toBeInTheDocument(),
    );

    // 「この色で配色を提案」で配色画面へ遷移
    fireEvent.click(screen.getByRole("link", { name: "この色で配色を提案" }));
    expect(screen.getByRole("heading", { level: 1, name: "和色配色提案" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "基準色系統" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "補色（+180° 方向）" }),
    ).toBeInTheDocument();

    // 配色セットを保存
    const nameInput = screen.getByLabelText("配色セットをローカル保存");
    fireEvent.change(nameInput, { target: { value: "藍色のテスト配色" } });
    fireEvent.click(screen.getByRole("button", { name: "配色を保存" }));
    await waitFor(() =>
      expect(screen.getByText("配色セット「藍色のテスト配色」を保存しました")).toBeInTheDocument(),
    );

    // テーマ切替しても基準色の色見本および全面実色スロットカードの背景が変わらないこと
    const baseSwatch = screen.getByRole("img", { name: "基準色 藍色の色見本" });
    expect(baseSwatch).toHaveAttribute("data-hex", "#165E83");
    const baseSlotCard = screen.getByTestId("harmony-slot-base-dark");
    expect(baseSlotCard).toHaveAttribute("data-hex", "#165E83");
    expect(baseSlotCard).toHaveAttribute("data-tone", "dark");
    const slotBgBefore = baseSlotCard.style.backgroundColor;

    const themeToggle = screen.getByRole("button", { name: /モードへ切替/ });
    fireEvent.click(themeToggle);
    expect(screen.getByRole("img", { name: "基準色 藍色の色見本" })).toHaveAttribute(
      "data-hex",
      "#165E83",
    );
    expect(screen.getByTestId("harmony-slot-base-dark").style.backgroundColor).toBe(slotBgBefore);

    // スロットカードの星アイコンボタンから別色をお気に入り追加できること
    const addFavoriteButtons = screen.getAllByRole("button", { name: /をお気に入りに追加$/ });
    expect(addFavoriteButtons.length).toBeGreaterThan(0);
    fireEvent.click(addFavoriteButtons[0]!);
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: /をお気に入りから解除$/ }).length,
      ).toBeGreaterThan(0),
    );

    // 保存一覧画面へ遷移し、お気に入り（2件）と配色セットが復元されること
    const savedLinks = screen.getAllByRole("link", { name: "保存一覧" });
    fireEvent.click(savedLinks[0]!);

    expect(
      screen.getByRole("heading", { level: 1, name: "お気に入り・保存配色" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 2, name: "お気に入り和色（2件）" }),
      ).toBeInTheDocument();
      expect(screen.getByText("藍色のテスト配色")).toBeInTheDocument();
    });
  });

  it("initializes harmony with a random base color when ?base= is omitted and supports ColorPickerDropdown switching", () => {
    const { repository, favoritesService, savedPalettesService } = createIsolatedServices();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/harmony"]}>
          <AppRoutes
            repository={repository}
            favoritesService={favoritesService}
            savedPalettesService={savedPalettesService}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const pickerTrigger = screen.getByRole("button", { name: /基準色を選択/ });
    const triggerSwatch = pickerTrigger.querySelector("[data-hex]");
    expect(triggerSwatch).not.toBeNull();
    const initialHex = triggerSwatch?.getAttribute("data-hex");
    expect(initialHex).toMatch(/^#[0-9A-F]{6}$/);

    // カスタムドロップダウンを開いて桜色へ変更
    fireEvent.click(pickerTrigger);
    const filterInput = screen.getByLabelText("基準色を絞り込む");
    fireEvent.change(filterInput, { target: { value: "桜色" } });
    const sakuraOption = screen.getByRole("option", { name: /桜色/ });
    expect(sakuraOption.querySelector('[data-hex="#F4DEDF"]')).not.toBeNull();
    fireEvent.click(sakuraOption);

    expect(
      screen.getByRole("button", { name: /基準色を選択/ }).querySelector('[data-hex="#F4DEDF"]'),
    ).not.toBeNull();
    expect(screen.getByRole("img", { name: "基準色 桜色の色見本" })).toHaveAttribute(
      "data-hex",
      "#F4DEDF",
    );

    // 基準色をランダムに変更ボタンが動作すること
    fireEvent.click(screen.getByRole("button", { name: "基準色をランダムに変更" }));
    const changedHex = screen
      .getByRole("button", { name: /基準色を選択/ })
      .querySelector("[data-hex]")
      ?.getAttribute("data-hex");
    expect(changedHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(changedHex).not.toBe("#F4DEDF");
  });

  it("defaults to Japanese and toggles bilingual JA / EN display and color naming", () => {
    const { repository, favoritesService, savedPalettesService } = createIsolatedServices();

    render(
      <ThemeProvider>
        <LocaleProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes
              repository={repository}
              favoritesService={favoritesService}
              savedPalettesService={savedPalettesService}
            />
          </MemoryRouter>
        </LocaleProvider>
      </ThemeProvider>,
    );

    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByRole("heading", { level: 1, name: "和色検索" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "桜色" })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("language-toggle"));

    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(
      screen.getByRole("heading", { level: 1, name: "Japanese Color Search" }),
    ).toBeInTheDocument();
    const sakuraCardHeading = screen.getByRole("heading", { level: 2, name: "Sakurairo (桜色)" });
    expect(sakuraCardHeading).toHaveAttribute("translate", "no");
    expect(screen.getByText("Cherry blossom pink")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("language-toggle"));

    expect(document.documentElement.lang).toBe("ja");
    expect(screen.getByRole("heading", { level: 1, name: "和色検索" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "桜色" })).toBeInTheDocument();
  });

  it("resets window scroll position to top when pathname changes", () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const repository = getDefaultColorRepository();

    try {
      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes repository={repository} />
          </MemoryRouter>
        </ThemeProvider>,
      );

      scrollToSpy.mockClear();
      const firstCardLink = screen.getAllByRole("link", { name: /の色見本/ })[0]!;
      fireEvent.click(firstCardLink);

      expect(scrollToSpy).toHaveBeenCalledWith(0, 0);
    } finally {
      scrollToSpy.mockRestore();
    }
  });

  it("supports palette bulk copy (CSS/JSON/CSV) on HarmonyPage and JSON backup export/import on SavedCollectionPage", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    try {
      const { repository, favoritesService, savedPalettesService, backupService } =
        createIsolatedServices();

      render(
        <ThemeProvider>
          <MemoryRouter initialEntries={["/harmony?base=aiiro-jis-01&seed=1"]}>
            <AppRoutes
              repository={repository}
              favoritesService={favoritesService}
              savedPalettesService={savedPalettesService}
              backupService={backupService}
            />
          </MemoryRouter>
        </ThemeProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "CSS変数" }));
      await waitFor(() =>
        expect(screen.getByText("CSS変数 形式で配色をコピーしました")).toBeInTheDocument(),
      );
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining("--wasoku-base-"));

      fireEvent.click(screen.getByRole("button", { name: "JSON" }));
      await waitFor(() =>
        expect(screen.getByText("JSON 形式で配色をコピーしました")).toBeInTheDocument(),
      );

      fireEvent.click(screen.getByRole("button", { name: "CSV" }));
      await waitFor(() =>
        expect(screen.getByText("CSV 形式で配色をコピーしました")).toBeInTheDocument(),
      );

      // 保存一覧画面でエクスポート・インポートを実行
      fireEvent.click(screen.getAllByRole("link", { name: "保存一覧" })[0]!);
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "ローカルバックアップ（JSON）" }),
        ).toBeInTheDocument(),
      );

      fireEvent.click(screen.getByRole("button", { name: "JSON をエクスポート" }));
      await waitFor(() =>
        expect(
          screen.getByText("バックアップを書き出しました（お気に入り 0件 / 保存配色 0件）"),
        ).toBeInTheDocument(),
      );

      const backupJson = JSON.stringify({
        app: "japanese-color-pwa",
        schemaVersion: 1,
        exportedAt: "2026-12-01T00:00:00.000Z",
        favorites: [
          {
            colorValueId: "sakurairo-jis-01",
            colorId: "sakurairo",
            nameSnapshot: "桜色",
            hexSnapshot: "#F4DEDF",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ],
        savedPalettes: [],
      });
      const fileInput = screen.getByLabelText("JSON をインポート") as HTMLInputElement;
      const mockFile = {
        text: async () => backupJson,
      } as unknown as File;
      fireEvent.change(fileInput, { target: { files: [mockFile] } });

      await waitFor(() =>
        expect(
          screen.getByText(
            "バックアップを読み込みました（お気に入り 新規1・更新0 / 保存配色 新規0・更新0）",
          ),
        ).toBeInTheDocument(),
      );
      expect(
        screen.getByRole("heading", { level: 2, name: "お気に入り和色（1件）" }),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, "clipboard", {
        value: originalClipboard,
        configurable: true,
      });
    }
  });
});
