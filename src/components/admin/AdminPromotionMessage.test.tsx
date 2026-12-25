import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), upload: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel-session" }));
vi.mock("@/lib/promotion-message.functions", () => ({ getAdminPromotionMessage: calls.load, savePromotionMessage: calls.save }));
vi.mock("@/lib/branding.functions", () => ({ uploadWebsiteImage: calls.upload }));
vi.mock("./AdminShell", () => ({ admBtn: "button", admInput: "input", AdminCard: ({ children }: { children: React.ReactNode }) => <section>{children}</section> }));
import { AdminPromotionMessage } from "./AdminPromotionMessage";
const initial = { enabled: false, title: "", image_url: "", destination: "" };
function mount() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><AdminPromotionMessage /></QueryClientProvider>); }
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.load.mockResolvedValue(initial); calls.save.mockImplementation(({ data }) => Promise.resolve(data.message)); });
describe("promotion message administrator control", () => {
  it("saves on/off, chosen image, title and optional destination together", async () => {
    mount(); const checkbox = await screen.findByRole("checkbox", { name: "Enable after login / registration" });
    fireEvent.click(checkbox); fireEvent.change(screen.getByLabelText("Popup title"), { target: { value: "Member notice" } }); fireEvent.change(screen.getByLabelText("Popup image URL"), { target: { value: "https://example.com/promo.png" } }); fireEvent.change(screen.getByLabelText("Destination page path (optional)"), { target: { value: "/deposit" } }); fireEvent.click(screen.getByRole("button", { name: "Save promotion message" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalled()); expect(calls.save).toHaveBeenCalledWith({ data: { password: "test-panel-session", message: { enabled: true, title: "Member notice", image_url: "https://example.com/promo.png", destination: "/deposit" } } });
  });
  it("retains the image-only draft after a failed save and allows retry", async () => {
    calls.save.mockRejectedValueOnce(new Error("Save unavailable")); mount(); await screen.findByRole("checkbox"); fireEvent.change(screen.getByLabelText("Popup image URL"), { target: { value: "https://example.com/promo.png" } }); const button = screen.getByRole("button", { name: "Save promotion message" }); fireEvent.click(button); await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(1)); await waitFor(() => expect(button).toBeEnabled()); expect(screen.getByLabelText("Popup image URL")).toHaveValue("https://example.com/promo.png"); fireEvent.click(button); await waitFor(() => expect(calls.save).toHaveBeenCalledTimes(2));
  });
});
