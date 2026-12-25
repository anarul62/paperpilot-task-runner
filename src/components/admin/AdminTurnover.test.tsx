import { EnglishLanguage } from "@/test/EnglishLanguage";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TurnoverControl } from "@/lib/turnover";

const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/turnover.functions", () => ({ loadTurnoverControl: calls.load, saveTurnoverControl: calls.save }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "mock-panel-credential" }));
import { AdminTurnover } from "./AdminTurnover";

let stored: TurnoverControl;
beforeEach(() => {
  vi.clearAllMocks();
  stored = { settings: { enabled: false, deposit_multiplier: 1, withdrawal_lock: true }, contributions: [{ category: "slots", percentage: 100 }] };
  calls.load.mockImplementation(() => Promise.resolve(stored));
  calls.save.mockImplementation((input: { data: { control: TurnoverControl } }) => { stored = input.data.control; return Promise.resolve(stored); });
});
afterEach(cleanup);

function mount() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminTurnover /></QueryClientProvider>, { wrapper: EnglishLanguage });
}

describe("turnover control form", () => {
  it("saves the enabled state, multiplier and category contribution without losing the withdrawal lock", async () => {
    mount();
    const multiplier = await screen.findByLabelText("Deposit Turnover Multiplier");
    fireEvent.change(multiplier, { target: { value: "5" } });
    fireEvent.click(screen.getByLabelText("Enable Turnover Rules"));
    fireEvent.change(screen.getByLabelText("slots contribution %"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Turnover Rules" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
    expect(stored.settings).toEqual({ enabled: true, deposit_multiplier: 5, withdrawal_lock: true });
    expect(stored.contributions).toEqual([{ category: "slots", percentage: 20 }]);
    cleanup();
    mount();
    expect(await screen.findByLabelText("Deposit Turnover Multiplier")).toHaveValue(5);
    expect(screen.getByLabelText("Enable Turnover Rules")).toBeChecked();
  });
  it("keeps the edited values and allows retry after a refused save", async () => {
    calls.save.mockRejectedValue(new Error("Unauthorized"));
    mount();
    const multiplier = await screen.findByLabelText("Deposit Turnover Multiplier");
    fireEvent.change(multiplier, { target: { value: "10" } });
    const save = screen.getByRole("button", { name: "Save Turnover Rules" });
    fireEvent.click(save);
    await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(save).toBeEnabled());
    expect(multiplier).toHaveValue(10);
    expect(stored.settings.deposit_multiplier).toBe(1);
  });
});