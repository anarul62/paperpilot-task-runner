import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EnglishLanguage } from "@/test/EnglishLanguage";
import type { VipControl } from "@/lib/vip";
const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/vip.functions", () => ({ loadVipControl: calls.load, saveVipControl: calls.save }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-only" }));
import { AdminVip } from "./AdminVip";
let stored: VipControl;
beforeEach(() => { vi.clearAllMocks(); stored = { enabled: false, levels: [], version: 0 }; calls.load.mockImplementation(() => Promise.resolve(stored)); calls.save.mockImplementation(({ data }: { data: { control: VipControl } }) => { stored = { ...data.control, version: data.control.version + 1 }; return Promise.resolve(stored); }); });
afterEach(cleanup);
function mount() { return render(<QueryClientProvider client={new QueryClient()}><AdminVip /></QueryClientProvider>, { wrapper: EnglishLanguage }); }
it("saves administrator level requirements and preserves them on reopening", async () => {
  mount(); fireEvent.click(await screen.findByRole("button", { name: "Add VIP Level" }));
  fireEvent.click(screen.getByLabelText("Enable VIP Levels"));
  fireEvent.change(screen.getByLabelText("Required Deposit"), { target: { value: "2000" } });
  fireEvent.change(screen.getByLabelText("Required Bet"), { target: { value: "1000" } });
  fireEvent.click(screen.getByRole("button", { name: "Save VIP Rules" }));
  await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
  expect(stored).toEqual({ enabled: true, levels: [{ level: 1, deposit: 2000, bet: 1000 }], version: 1 });
  cleanup(); mount(); expect(await screen.findByLabelText("Required Deposit")).toHaveValue(2000);
  fireEvent.click(screen.getByRole("button", { name: "Remove Level" }));
  fireEvent.click(screen.getByRole("button", { name: "Save VIP Rules" }));
  await waitFor(() => expect(stored.levels).toEqual([]));
});
it("preserves unsaved edits when saving is refused", async () => {
  calls.save.mockRejectedValue(new Error("Unauthorized")); mount();
  fireEvent.click(await screen.findByRole("button", { name: "Add VIP Level" }));
  fireEvent.change(screen.getByLabelText("Required Deposit"), { target: { value: "2000" } });
  fireEvent.click(screen.getByRole("button", { name: "Save VIP Rules" }));
  await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole("button", { name: "Save VIP Rules" })).toBeEnabled());
  expect(screen.getByLabelText("Required Deposit")).toHaveValue(2000);
  expect(stored.levels).toEqual([]);
});
