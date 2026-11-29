import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateColor } from "../domain/color/colorConverter";
import { ColorValueDisplay } from "./ColorValueDisplay";

describe("ColorValueDisplay", () => {
  const originalClipboard = navigator.clipboard;

  afterEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it("copies exact formatted HEX, RGB, and HSV strings via both value click and copy icon click", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<ColorValueDisplay calculated={calculateColor("#165E83")} />);

    fireEvent.click(screen.getByTestId("value-button-HEX"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("#165E83"));
    expect(screen.getByRole("status")).toHaveTextContent("HEX #165E83 をコピーしました");

    fireEvent.click(screen.getByRole("button", { name: "RGB をコピーアイコンでコピー" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("rgb(22, 94, 131)"));
    expect(screen.getByRole("status")).toHaveTextContent("RGB rgb(22, 94, 131) をコピーしました");

    fireEvent.click(screen.getByTestId("value-button-HSV"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("hsv(200°, 83%, 51%)"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "HSV hsv(200°, 83%, 51%) をコピーしました",
    );
  });

  it("shows failure feedback when clipboard copy fails", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Permission denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<ColorValueDisplay calculated={calculateColor("#165E83")} />);
    fireEvent.click(screen.getByTestId("value-button-HEX"));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("HEX のコピーに失敗しました");
    });
  });

  it("supports compact variant and surfaceTone while preserving exact copy formats", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const { container } = render(
      <ColorValueDisplay
        calculated={calculateColor("#165E83")}
        variant="compact"
        surfaceTone="on-dark"
      />,
    );

    const root = container.firstElementChild;
    expect(root).toHaveAttribute("data-variant", "compact");
    expect(root).toHaveAttribute("data-tone", "on-dark");

    fireEvent.click(screen.getByTestId("value-button-HSV"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("hsv(200°, 83%, 51%)"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "HSV hsv(200°, 83%, 51%) をコピーしました",
    );
  });
});
