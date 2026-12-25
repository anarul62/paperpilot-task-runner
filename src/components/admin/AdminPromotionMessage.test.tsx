import { EnglishLanguage } from "@/test/EnglishLanguage";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), upload: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel-session" }));
vi.mock("@/lib/promotion-message.functions", () => ({ getAdminPromotionAnnouncements: calls.load, savePromotionAnnouncements: calls.save }));
vi.mock("@/lib/branding.functions", () => ({ uploadWebsiteImage: calls.upload }));
vi.mock("./AdminShell", () => ({ admBtn: "button", admInput: "input", AdminCard: ({ children }: { children: React.ReactNode }) => <section>{children}</section> }));
import { AdminPromotionMessage } from "./AdminPromotionMessage";
const initial = { id: "default", target_uid: "", show_login: true, show_event: true, position: 0, enabled: false, title: "", image_url: "", destination: "" };
function mount() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><AdminPromotionMessage /></QueryClientProvider>, { wrapper: EnglishLanguage }); }
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.load.mockResolvedValue([initial]); calls.save.mockImplementation(({ data }) => Promise.resolve(data.messages)); });
describe("promotion message administrator control", () => {
  it("uploads an image to the selected popup without overwriting the first image", async () => {
    calls.load.mockResolvedValue([{ ...initial, image_url: "https://example.com/original.png" }, { ...initial, id: "second", position: 1 }]);
    calls.upload.mockResolvedValue({ url: "https://example.com/uploaded.png" });
    mount(); const second = within(await screen.findByRole("group", { name: "Popup 2" }));
    fireEvent.change(second.getByLabelText("Upload popup image"), { target: { files: [new File(["image"], "popup.png", { type: "image/png" })] } });
    await waitFor(() => expect(second.getByLabelText("Popup image URL")).toHaveValue("https://example.com/uploaded.png"));
    expect(within(screen.getByRole("group", { name: "Popup 1" })).getByLabelText("Popup image URL")).toHaveValue("https://example.com/original.png");
  });
  it("adds another image without replacing the original and saves a targeted Event-only popup", async () => {
    calls.load.mockResolvedValue([{ ...initial, title: "Original", image_url: "https://example.com/original.png" }]);
    mount(); await screen.findByRole("checkbox", { name: "Enable popup" });
    fireEvent.click(screen.getByRole("button", { name: "Add popup" }));
    const second = within(screen.getByRole("group", { name: "Popup 2" }));
    fireEvent.change(second.getByLabelText("Popup image URL"), { target: { value: "https://example.com/second.png" } });
    fireEvent.change(second.getByLabelText("Target member UID (optional)"), { target: { value: "1234567" } });
    fireEvent.click(second.getByRole("checkbox", { name: "Enable popup" }));
    fireEvent.click(second.getByRole("checkbox", { name: "Show after login / registration" }));
    fireEvent.click(screen.getByRole("button", { name: "Save promotion messages" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: { password: "test-panel-session", messages: [expect.objectContaining({ image_url: "https://example.com/original.png" }), expect.objectContaining({ image_url: "https://example.com/second.png", target_uid: "1234567", show_login: false, show_event: true, enabled: true })] } }));
  });
  it("saves on/off, chosen image, title and optional destination together", async () => {
    mount(); const checkbox = await screen.findByRole("checkbox", { name: "Enable popup" });
    fireEvent.click(checkbox); fireEvent.change(screen.getByLabelText("Popup title"), { target: { value: "Member notice" } }); fireEvent.change(screen.getByLabelText("Popup image URL"), { target: { value: "https://example.com/promo.png" } }); fireEvent.change(screen.getByLabelText("Destination page path (optional)"), { target: { value: "/deposit" } }); fireEvent.click(screen.getByRole("button", { name: "Save promotion messages" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalled()); expect(calls.save).toHaveBeenCalledWith({ data: { password: "test-panel-session", messages: [{ ...initial, enabled: true, title: "Member notice", image_url: "https://example.com/promo.png", destination: "/deposit" }] } });
  });
  it("retains the image-only draft after a failed save and allows retry", async () => {
    calls.save.mockRejectedValueOnce(new Error("Save unavailable")); mount(); await screen.findByRole("checkbox", { name: "Enable popup" }); fireEvent.change(screen.getByLabelText("Popup image URL"), { target: { value: "https://example.com/promo.png" } }); const button = screen.getByRole("button", { name: "Save promotion messages" }); fireEvent.click(button); await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1)); await waitFor(() => expect(button).toBeEnabled()); expect(screen.getByLabelText("Popup image URL")).toHaveValue("https://example.com/promo.png"); fireEvent.click(button); await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(2));
  });
});
