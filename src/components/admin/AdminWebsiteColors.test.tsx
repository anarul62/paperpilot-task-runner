import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_WEBSITE_THEME } from "@/lib/website-theme";
const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), invalidate: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({ ...await importOriginal<typeof import("@tanstack/react-router")>(), useRouter: () => ({ invalidate: calls.invalidate }) }));
vi.mock("@/lib/website-theme.functions", () => ({ getWebsiteTheme: calls.load, saveWebsiteTheme: calls.save }));
vi.mock("@/lib/branding.functions", () => ({ uploadWebsiteImage: vi.fn() }));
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
  it("saves the shared auth image independently of global presets and page locks", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText("Background image URL"), { target: { value: "https://images.example/auth.webp" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview Image" }));
    expect(calls.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "login" } });
    fireEvent.change(screen.getByLabelText("Section Mode"), { target: { value: "default" } });
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "global" } });
    fireEvent.click(screen.getByRole("button", { name: "Select sample 2: Mint Green Violet" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ theme: expect.objectContaining({ authBackground: "https://images.example/auth.webp", pages: { login: { mode: "default" } }, presetId: "sample-02" }) }) }));
  });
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

describe("independent page settings", () => {
  it("saves default locks and custom page colors without changing global or other pages", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "deposit" } });
    fireEvent.change(screen.getByLabelText("Section Mode"), { target: { value: "default" } });
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "account" } });
    fireEvent.change(screen.getByLabelText("Section Mode"), { target: { value: "custom" } });
    fireEvent.change(screen.getByLabelText("Header Color / Gradient color 1 picker"), { target: { value: "#123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ theme: expect.objectContaining({ enabled: false, presetId: "default", pages: { deposit: { mode: "default" }, account: { mode: "custom", theme: expect.objectContaining({ header: expect.objectContaining({ colors: ["#123456", "#130c24", "#130c24"] }) }) } } }) }) }));
  });
  it("changing or resetting global presets preserves all section overrides", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "my-cards" } });
    fireEvent.change(screen.getByLabelText("Section Mode"), { target: { value: "default" } });
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "global" } });
    fireEvent.click(screen.getByRole("button", { name: "Select sample 30: Night Blue Glow" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset Default" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ theme: { ...DEFAULT_WEBSITE_THEME, pages: { "my-cards": { mode: "default" } } } }) }));
  });
  it("only saves optional countdown fixes for the selected reward popup", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText("Section / Page"), { target: { value: "reward-popup" } });
    fireEvent.change(screen.getByLabelText("Section Mode"), { target: { value: "custom" } });
    fireEvent.click(screen.getByRole("button", { name: "Customize reward popup & countdown" }));
    fireEvent.change(screen.getByLabelText("Countdown text"), { target: { value: "#123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ theme: expect.objectContaining({ enabled: false, pages: { "reward-popup": { mode: "custom", theme: expect.objectContaining({ rewardAppearance: expect.objectContaining({ countdownText: "#123456" }) }) } } }) }) }));
  });
});
