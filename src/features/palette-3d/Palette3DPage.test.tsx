import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "../../app/providers/ThemeProvider";
import { AppRoutes } from "../../app/router";
import { ThemeToggle } from "../../components/ThemeToggle";
import { getDefaultColorRepository } from "../../data/colorRepository";
import { Palette3DPage } from "./Palette3DPage";

describe("Palette3DPage", () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it("falls back automatically to 2D view when WebGL is unavailable and shows HSV non-uniformity notice", () => {
    const repo = getDefaultColorRepository();

    render(
      <ThemeProvider>
        <MemoryRouter>
          <Palette3DPage repository={repo} webglSupported={false} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "3D HSV色空間パレット" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/均等な色空間ではありません/)).toBeInTheDocument();
    expect(screen.getByTestId("fallback-2d-palette")).toBeInTheDocument();
    expect(screen.getByText(/WebGL が利用できないため/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3D（標準）" })).toBeDisabled();
  });

  it("synchronizes color selection between 2D polar map, list, and detail card and supports ?color=", () => {
    const repo = getDefaultColorRepository();
    const targetEntry = repo.getPublishedEntries().find((e) => e.color.name === "藍色")!;

    render(
      <ThemeProvider>
        <MemoryRouter
          initialEntries={[`/palette-3d?color=${encodeURIComponent(targetEntry.color.id)}`]}
        >
          <AppRoutes repository={repo} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    // Selected detail shows 藍色 initially via ?color=
    expect(screen.getByRole("heading", { level: 3, name: "藍色" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "和色辞典で詳細を見る" })).toHaveAttribute(
      "href",
      `/dictionary/${encodeURIComponent(targetEntry.color.id)}`,
    );

    // Filter to 赤 and select another color from the keyboard-accessible list
    const searchInput = screen.getByRole("searchbox", { name: "3Dパレットの和色絞り込み" });
    fireEvent.change(searchInput, { target: { value: "朱" } });

    const listButtons = screen
      .getByRole("list", { name: "パレット収録和色一覧" })
      .querySelectorAll("button");
    expect(listButtons.length).toBeGreaterThan(0);
    fireEvent.click(listButtons[0]!);

    const selectedHex = screen.getByTestId("value-button-HEX").textContent;
    expect(selectedHex).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("keeps swatch background color unchanged in dark mode and provides link from dictionary detail", () => {
    const repo = getDefaultColorRepository();
    const sample = repo.getPublishedEntries()[0]!;

    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={[`/dictionary/${encodeURIComponent(sample.color.id)}`]}>
          <AppRoutes repository={repo} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const paletteLink = screen.getByRole("link", { name: "3Dパレットで見る" });
    expect(paletteLink).toHaveAttribute(
      "href",
      `/palette-3d?color=${encodeURIComponent(sample.color.id)}`,
    );
    unmount();

    render(
      <ThemeProvider>
        <MemoryRouter>
          <ThemeToggle />
          <Palette3DPage repository={repo} webglSupported={false} />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const heroSwatch = screen.getByRole("img", {
      name: `${sample.color.name} (${sample.preferredValue.calculated.hex})`,
    });
    const bgBefore = heroSwatch.style.backgroundColor;

    const toggleButton = screen.getByRole("button", { name: /モードへ切替/ });
    fireEvent.click(toggleButton);

    expect(heroSwatch).toHaveAttribute("data-hex", sample.preferredValue.calculated.hex);
    expect(heroSwatch.style.backgroundColor).toBe(bgBefore);
  });
});
