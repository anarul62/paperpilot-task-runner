import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_WEBSITE_THEME } from "@/lib/website-theme";
const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), invalidate: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({ ...await importOriginal<typeof import("@tanstack/react-router")>(), useRouter: () => ({ invalidate: calls.invalidate }) }));
vi.mock("@/lib/website-theme.functions", () => ({ getWebsiteTheme: calls.load, saveWebsiteTheme: calls.save }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "signed-test-panel" }));
vi.mock("./ThemeLivePreview", () => ({ ThemeLivePreview: ({ theme }: { theme: { presetId: string; header: { colors: string[] } } }) => <div data-testid="live-preview">{theme.presetId} {theme.header.colors.join(" ")}</div> }));
import { AdminWebsiteColors } from "./AdminWebsiteColors";
async function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminWebsiteColors /></QueryClientProvider>);
  await screen.findByRole("button", { name: "Select sample 1: Emerald Purple Gold" });
}
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.load.mockResolvedValue({ theme: DEFAULT_WEBSITE_THEME, version: 3 }); calls.save.mockImplementation(({ data }) => Promise.resolve({ theme: data.theme, version: data.version + 1 })); calls.invalidate.mockResolvedValue(undefined); });
describe("website administrator color controls", () => {
  it("shows thirty selections with customization beneath every original sample", async () => {
    await mount();
    expect(screen.getAllByRole("button", { name: /^Select sample / })).toHaveLength(30);
    expect(screen.getAllByRole("button", { name: /^Customize sample / })).toHaveLength(30);
    expect(screen.getByRole("button", { name: "Save Changes" })).toBeDisabled();
  });
  it("previews selection and customization without saving until Save Changes", async () => {
    await mount();
    fireEvent.click(screen.getByRole("button", { name: "Customize sample 1: Emerald Purple Gold" }));
    expect(screen.getByTestId("live-preview")).toHaveTextContent("sample-01");
    fireEvent.change(screen.getByLabelText("Header Color / Gradient color 1 picker"), { target: { value: "#123456" } });
    expect(screen.getByTestId("live-preview")).toHaveTextContent("#123456");
    expect(calls.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ password: "signed-test-panel", version: 3, theme: expect.objectContaining({ presetId: "sample-01", header: expect.objectContaining({ colors: ["#123456", "#27114e", "#27114e"] }) }) }) }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Changes saved"));
  });
  it("reset stays a draft until saved and restores the original default", async () => {
    await mount(); fireEvent.click(screen.getByRole("button", { name: "Select sample 30: Night Blue Glow" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset Default" }));
    expect(calls.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: { password: "signed-test-panel", theme: DEFAULT_WEBSITE_THEME, version: 3 } }));
  });
  it("keeps the unsaved selection when saving is refused", async () => {
    calls.save.mockRejectedValue(new Error("Unauthorized")); await mount();
    fireEvent.click(screen.getByRole("button", { name: "Select sample 2: Mint Green Violet" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save Changes" })); });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Unauthorized"));
    expect(screen.getByTestId("live-preview")).toHaveTextContent("sample-02");
    expect(calls.invalidate).not.toHaveBeenCalled();
  });
});
