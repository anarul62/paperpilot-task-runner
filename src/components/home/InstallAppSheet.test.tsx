vi.mock("@/hooks/use-app-download", () => ({ useAppDownload: () => ({ download: vi.fn(), pending: false }) }));
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/branding", () => ({ useBranding: () => ({ siteName: "Test site", icon: "icon.png" }) }));
vi.mock("@/lib/site.functions", () => ({ getSiteConfig: vi.fn().mockResolvedValue({ apkUrl: "" }) }));
vi.mock("@/lib/pwa-install", () => ({ isInstalledApp: () => false, promptInstall: vi.fn() }));
import { InstallAppSheet } from "./InstallAppSheet";

beforeEach(() => { vi.useFakeTimers(); window.sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe("automatic ZIP app sheet", () => {
  it("opens from Account and Chrome continuation closes without an install", () => {
    window.sessionStorage.setItem("rdx_install_seen", "1");
    render(<InstallAppSheet request={1} />);
    expect(screen.getByRole("button", { name: /^APP$/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Chrome-এ খুলুন" }));
    expect(screen.queryByTestId("install-app-sheet")).not.toBeInTheDocument();
  });
  it("appears automatically on a fresh visit without a missing trigger flag", async () => {
    render(<InstallAppSheet />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(screen.getByRole("dialog", { name: "অ্যাপ ডাউনলোড" })).toBeInTheDocument();
  });
  it("waits until the reward popup closes before appearing", async () => {
    const view = render(<InstallAppSheet deferred />);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.queryByRole("dialog", { name: "অ্যাপ ডাউনলোড" })).not.toBeInTheDocument();
    view.rerender(<InstallAppSheet deferred={false} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(screen.getByRole("dialog", { name: "অ্যাপ ডাউনলোড" })).toBeInTheDocument();
  });
  it("does not repeat during the same browser session", async () => {
    window.sessionStorage.setItem("rdx_install_seen", "1");
    render(<InstallAppSheet />);
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.queryByRole("dialog", { name: "অ্যাপ ডাউনলোড" })).not.toBeInTheDocument();
  });
});
