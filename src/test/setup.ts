import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import "fake-indexeddb/auto";
import { afterEach, vi } from "vitest";

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: vi.fn(() => ({
    offlineReady: [false, vi.fn()],
    needRefresh: [false, vi.fn()],
    updateServiceWorker: vi.fn().mockResolvedValue(undefined),
  })),
}));

afterEach(() => {
  cleanup();
});
