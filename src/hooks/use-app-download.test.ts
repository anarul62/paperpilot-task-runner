import { act, renderHook, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ mark: vi.fn(), config: vi.fn(), install: vi.fn(), installed: vi.fn(), account: vi.fn(), invalidate: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: calls.invalidate }) }));
vi.mock("@/lib/app-download.functions", () => ({ markMyAppDownload: calls.mark }));
vi.mock("@/lib/site.functions", () => ({ getSiteConfig: calls.config }));
vi.mock("@/lib/pwa-install", () => ({ promptInstallResult: calls.install, isInstalledApp: calls.installed }));
vi.mock("@/lib/user-data", () => ({ getCurrentAccount: calls.account }));
import { useAppDownload } from "./use-app-download";
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  calls.mark.mockResolvedValue({ recorded: true });
  calls.config.mockResolvedValue({ apkUrl: "" });
  calls.install.mockResolvedValue("unavailable");
  calls.installed.mockReturnValue(false);
  calls.account.mockReturnValue({ uid: "1000000" });
  calls.invalidate.mockResolvedValue(undefined);
});
describe("one-time app download recording", () => {
  it("instructions without an available app download do not complete a task", async () => {
    const { result } = renderHook(() => useAppDownload());
    await act(async () => { await result.current.download(); });
    expect(calls.mark).not.toHaveBeenCalled();
    expect(result.current.pending).toBe(false);
  });
  it("a dismissed native install never completes a task", async () => {
    calls.install.mockResolvedValue("dismissed");
    const { result } = renderHook(() => useAppDownload());
    await act(async () => { await result.current.download(); });
    expect(calls.mark).not.toHaveBeenCalled();
    expect(calls.config).not.toHaveBeenCalled();
  });
  it("an accepted install records the member and refreshes all reward readers", async () => {
    calls.install.mockResolvedValue("accepted");
    const recorded = vi.fn();
    const { result } = renderHook(() => useAppDownload(recorded));
    await act(async () => { await result.current.download(); });
    expect(calls.mark).toHaveBeenCalledTimes(1);
    expect(calls.invalidate).toHaveBeenCalledWith({ queryKey: ["daily-rewards"] });
    expect(recorded).toHaveBeenCalledTimes(1);
  });
  it("an already installed app uses the same member record without another prompt", async () => {
    calls.installed.mockReturnValue(true);
    const { result } = renderHook(() => useAppDownload());
    await act(async () => { await result.current.download(); });
    expect(calls.mark).toHaveBeenCalledTimes(1);
    expect(calls.install).not.toHaveBeenCalled();
  });
  it("signed-out downloads do not create member progress", async () => {
    calls.account.mockReturnValue(null);
    calls.install.mockResolvedValue("accepted");
    const { result } = renderHook(() => useAppDownload());
    await act(async () => { await result.current.download(); });
    expect(calls.mark).not.toHaveBeenCalled();
  });
});
