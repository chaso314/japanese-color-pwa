import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PwaStatusBanner } from "./PwaStatusBanner";

function setNavigatorOnLine(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    value,
    configurable: true,
  });
}

describe("PwaStatusBanner", () => {
  afterEach(() => {
    setNavigatorOnLine(true);
    vi.mocked(useRegisterSW).mockReset();
  });

  it("renders nothing when online and no PWA status flags are active", () => {
    setNavigatorOnLine(true);
    vi.mocked(useRegisterSW).mockReturnValue({
      offlineReady: [false, vi.fn()],
      needRefresh: [false, vi.fn()],
      updateServiceWorker: vi.fn().mockResolvedValue(undefined),
    });

    const { container } = render(<PwaStatusBanner />);
    expect(container.firstChild).toBeNull();
  });

  it("shows offline notice when browser goes offline", () => {
    setNavigatorOnLine(true);
    vi.mocked(useRegisterSW).mockReturnValue({
      offlineReady: [false, vi.fn()],
      needRefresh: [false, vi.fn()],
      updateServiceWorker: vi.fn().mockResolvedValue(undefined),
    });

    render(<PwaStatusBanner />);
    act(() => {
      setNavigatorOnLine(false);
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByRole("status")).toHaveTextContent("オフラインで動作中です");
  });

  it("shows update prompt and triggers updateServiceWorker(true) on user action", () => {
    setNavigatorOnLine(true);
    const updateServiceWorker = vi.fn().mockResolvedValue(undefined);
    const setNeedRefresh = vi.fn();

    vi.mocked(useRegisterSW).mockReturnValue({
      offlineReady: [false, vi.fn()],
      needRefresh: [true, setNeedRefresh],
      updateServiceWorker,
    });

    render(<PwaStatusBanner />);
    expect(screen.getByRole("status")).toHaveTextContent("新しいバージョンが利用可能です");

    fireEvent.click(screen.getByRole("button", { name: "今すぐ更新" }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "あとで" }));
    expect(setNeedRefresh).toHaveBeenCalledWith(false);
  });

  it("shows offlineReady notice and allows dismissing", () => {
    setNavigatorOnLine(true);
    const setOfflineReady = vi.fn();

    vi.mocked(useRegisterSW).mockReturnValue({
      offlineReady: [true, setOfflineReady],
      needRefresh: [false, vi.fn()],
      updateServiceWorker: vi.fn().mockResolvedValue(undefined),
    });

    render(<PwaStatusBanner />);
    expect(screen.getByRole("status")).toHaveTextContent("オフライン利用の準備が完了しました");

    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(setOfflineReady).toHaveBeenCalledWith(false);
  });
});
