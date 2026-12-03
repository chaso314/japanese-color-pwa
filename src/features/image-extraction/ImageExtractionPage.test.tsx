import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDefaultColorRepository } from "../../data/colorRepository";
import { hexToRgb } from "../../domain/color/colorConverter";
import { AppRoutes } from "../../app/router";
import { ThemeProvider } from "../../app/providers/ThemeProvider";
import { ThemeToggle } from "../../components/ThemeToggle";
import {
  extractColorsSync,
  type DecodedImagePreview,
  type ImageExtractionRunner,
} from "./imageExtractionService";
import { ImageExtractionPage } from "./ImageExtractionPage";

function createTestImagePreview(): DecodedImagePreview {
  const width = 20;
  const height = 10;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const crimson = hexToRgb("#C9171E");
  const indigo = hexToRgb("#165E83");

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const rgb = x < 14 ? crimson : indigo;
      const offset = (y * width + x) * 4;
      rgba[offset] = rgb.r;
      rgba[offset + 1] = rgb.g;
      rgba[offset + 2] = rgb.b;
      rgba[offset + 3] = 255;
    }
  }

  return {
    image: {
      buffer: rgba.buffer,
      width,
      height,
      naturalWidth: width,
      naturalHeight: height,
    },
    previewUrl: "data:image/png;base64,iVBORw0KGgo=",
    revokePreviewUrl: () => {},
  };
}

function createImmediateRunner(): ImageExtractionRunner {
  return {
    extract: async ({ rgba, width, height, options, onProgress }) => {
      onProgress?.({ stage: "sampling", progress: 40, message: "サンプリング中" });
      return extractColorsSync(rgba, width, height, options);
    },
    cancel: () => {},
    dispose: () => {},
  };
}

describe("ImageExtractionPage", () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
    vi.restoreAllMocks();
  });

  it("displays privacy notice and allows extracting colors and viewing nearest Japanese colors", async () => {
    const repo = getDefaultColorRepository();
    const decodeMock = vi.fn(async () => createTestImagePreview());

    render(
      <ThemeProvider>
        <MemoryRouter>
          <ImageExtractionPage
            repository={repo}
            decodeImage={decodeMock}
            createRunner={createImmediateRunner}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByText(/外部サーバーへ送信・保存されません/)).toBeInTheDocument();

    const fileInput = screen.getByTestId("image-file-input");
    const fakeFile = new File(["png"], "sample.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(screen.getByText("第1位")).toBeInTheDocument();
    });

    expect(screen.getByText("第2位")).toBeInTheDocument();
    expect(screen.getByText(/代表色 #C9171E/)).toBeInTheDocument();
    expect(screen.getByText(/代表色 #165E83/)).toBeInTheDocument();

    // Switch active cluster to rank 2
    fireEvent.click(screen.getByRole("button", { name: /第2位/ }));
    expect(screen.getByText(/第2位の色詳細と近似和色/)).toBeInTheDocument();

    // Links to dictionary & harmony pages
    const dictLinks = screen.getAllByRole("link", { name: "辞典で見る" });
    expect(dictLinks.length).toBeGreaterThan(0);
    expect(dictLinks[0]?.getAttribute("href")).toMatch(/^\/dictionary\//);

    const harmonyLinks = screen.getAllByRole("link", { name: "この和色で配色提案" });
    expect(harmonyLinks[0]?.getAttribute("href")).toMatch(/^\/harmony\?base=/);
  });

  it("handles unsupported or denied live camera access gracefully", async () => {
    const repo = getDefaultColorRepository();
    const originalMediaDevices = navigator.mediaDevices;

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn(async () => {
          throw new DOMException("Permission denied", "NotAllowedError");
        }),
      },
    });

    try {
      render(
        <ThemeProvider>
          <MemoryRouter>
            <ImageExtractionPage repository={repo} createRunner={createImmediateRunner} />
          </MemoryRouter>
        </ThemeProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: "ライブカメラを起動" }));

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(
          /カメラへのアクセス権限が許可されませんでした/,
        );
      });
    } finally {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: originalMediaDevices,
      });
    }
  });

  it("keeps swatch background color unchanged when toggling to dark mode and renders /extract route", async () => {
    const repo = getDefaultColorRepository();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/extract"]}>
          <AppRoutes repository={repo} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "画像からの色抽出" })).toBeInTheDocument();

    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter>
          <ThemeToggle />
          <ImageExtractionPage
            repository={repo}
            decodeImage={async () => createTestImagePreview()}
            createRunner={createImmediateRunner}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const fileInputs = screen.getAllByTestId("image-file-input");
    fireEvent.change(fileInputs[fileInputs.length - 1]!, {
      target: { files: [new File(["png"], "dark.png", { type: "image/png" })] },
    });

    await waitFor(() => {
      expect(screen.getByRole("img", { name: "抽出第1位 #C9171E" })).toBeInTheDocument();
    });

    const swatchBefore = screen.getByRole("img", { name: "抽出第1位 #C9171E" });
    const bgBefore = swatchBefore.style.backgroundColor;
    expect(bgBefore).not.toBe("");
    expect(swatchBefore).toHaveAttribute("data-hex", "#C9171E");

    const toggleButtons = screen.getAllByRole("button", { name: /モードへ切替/ });
    const initialTheme = document.documentElement.dataset["theme"];
    fireEvent.click(toggleButtons[toggleButtons.length - 1]!);

    expect(document.documentElement.dataset["theme"]).not.toBe(initialTheme);
    const swatchAfter = screen.getByRole("img", { name: "抽出第1位 #C9171E" });
    expect(swatchAfter).toHaveAttribute("data-hex", "#C9171E");
    expect(swatchAfter.style.backgroundColor).toBe(bgBefore);
    unmount();
  });

  it("defaults to maximum frame, auto-extracts on numeric input change without extract button, and resets to full frame", async () => {
    const repo = getDefaultColorRepository();
    const decodeMock = vi.fn(async () => createTestImagePreview());

    render(
      <ThemeProvider>
        <MemoryRouter>
          <ImageExtractionPage
            repository={repo}
            decodeImage={decodeMock}
            createRunner={createImmediateRunner}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const fileInput = screen.getByTestId("image-file-input");
    fireEvent.change(fileInput, {
      target: { files: [new File(["png"], "crop.png", { type: "image/png" })] },
    });

    await waitFor(() => {
      expect(screen.getByText(/代表色 #C9171E/)).toBeInTheDocument();
    });

    // デフォルト最大フレーム (0, 0, 100, 100) かつ手動抽出ボタンが存在しないこと
    expect(screen.getByLabelText("X (%)")).toHaveValue(0);
    expect(screen.getByLabelText("Y (%)")).toHaveValue(0);
    expect(screen.getByLabelText("幅 (%)")).toHaveValue(100);
    expect(screen.getByLabelText("高さ (%)")).toHaveValue(100);
    expect(screen.queryByRole("button", { name: "この範囲から色を抽出" })).not.toBeInTheDocument();

    const resetButton = screen.getByRole("button", { name: "全範囲にリセット" });
    expect(resetButton).toBeDisabled();

    // 右側 25% (#165E83 のみの領域) に数値を変更するとボタン押下なしで自動更新されること
    fireEvent.change(screen.getByLabelText("X (%)"), { target: { value: "75" } });
    fireEvent.change(screen.getByLabelText("幅 (%)"), { target: { value: "25" } });

    await waitFor(
      () => {
        expect(screen.getByRole("button", { name: /抽出第1位 #165E83/ })).toBeInTheDocument();
      },
      { timeout: 1500 },
    );
    expect(screen.getByText("占有率 100.0%")).toBeInTheDocument();
    expect(resetButton).toBeEnabled();

    // リセットボタンで全範囲 (#C9171E + #165E83) に戻ること
    fireEvent.click(resetButton);
    await waitFor(() => {
      expect(screen.getByText(/代表色 #C9171E/)).toBeInTheDocument();
    });
    expect(screen.getByLabelText("X (%)")).toHaveValue(0);
    expect(screen.getByLabelText("幅 (%)")).toHaveValue(100);
  });

  it("extracts zero times during pointermove and updates immediately on pointerup without showing cancel notice on rapid drags", async () => {
    const repo = getDefaultColorRepository();
    const decodeMock = vi.fn(async () => createTestImagePreview());
    const extractSpy = vi.fn(async ({ rgba, width, height, options }) =>
      extractColorsSync(rgba, width, height, options),
    );
    const runnerFactory = (): ImageExtractionRunner => ({
      extract: extractSpy,
      cancel: () => {},
      dispose: () => {},
    });

    render(
      <ThemeProvider>
        <MemoryRouter>
          <ImageExtractionPage
            repository={repo}
            decodeImage={decodeMock}
            createRunner={runnerFactory}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const fileInput = screen.getByTestId("image-file-input");
    fireEvent.change(fileInput, {
      target: { files: [new File(["png"], "drag.png", { type: "image/png" })] },
    });

    await waitFor(() => {
      expect(screen.getByText(/代表色 #C9171E/)).toBeInTheDocument();
    });
    expect(extractSpy).toHaveBeenCalledTimes(1);

    const stage = screen.getByTestId("image-preview-stage");
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 100,
      right: 200,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    // 右側領域 (x: 150..200 = 75%..100%) をドラッグ
    fireEvent.pointerDown(stage, { clientX: 150, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 180, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 200, clientY: 100, pointerId: 1 });

    // pointermove 中は抽出を走らせない（初回読み込みの1回のみ）
    expect(extractSpy).toHaveBeenCalledTimes(1);

    fireEvent.pointerUp(stage, { clientX: 200, clientY: 100, pointerId: 1 });

    await waitFor(() => {
      expect(extractSpy).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /抽出第1位 #165E83/ })).toBeInTheDocument();
    });
    expect(screen.queryByText(/キャンセル/)).not.toBeInTheDocument();
  });
});
