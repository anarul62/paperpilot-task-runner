import { EnglishLanguage } from "@/test/EnglishLanguage";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ account: vi.fn(), load: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a> }));
vi.mock("@/lib/user-data", () => ({ restoreSessionFromDb: calls.account }));
vi.mock("@/lib/promotion-message.functions", () => ({ getMemberPromotionMessage: calls.load }));
import { PromotionMessagePopup } from "./PromotionMessagePopup";
const message = { id: "default", target_uid: "", show_login: true, show_event: true, position: 0, enabled: true, title: "Member announcement", image_url: "https://example.com/promo.png", destination: "/deposit" };
function mount(deferred = false) {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 const onOpen = vi.fn();
 return { ...render(<QueryClientProvider client={client}><PromotionMessagePopup deferred={deferred} onOpenChange={onOpen} /></QueryClientProvider>, { wrapper: EnglishLanguage }), onOpen, client };
}
beforeEach(() => { vi.clearAllMocks(); window.sessionStorage.clear(); calls.account.mockResolvedValue({ uid: "1000000" }); calls.load.mockResolvedValue([message]); });
afterEach(cleanup);
describe("member promotion popup sequence", () => {
 it("browses multiple images and closes without reopening", async () => {
  calls.load.mockResolvedValue([message, { ...message, id: "second", title: "Second announcement" }]);
  mount(); await screen.findByRole("dialog", { name: "Member announcement" });
  expect(screen.getByRole("button", { name: "Previous popup" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next popup" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Next popup" }));
  await screen.findByRole("dialog", { name: "Second announcement" });
  expect(screen.getByRole("button", { name: "Next popup" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Previous popup" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Previous popup" }));
  await screen.findByRole("dialog", { name: "Member announcement" });
  fireEvent.click(screen.getByRole("button", { name: "Close promotion message" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
 });
 it("opens Event-only images again on each Reward Event request", async () => {
  calls.load.mockResolvedValue([{ ...message, show_login: false }]);
  const result = mount(); await waitFor(() => expect(calls.load).toHaveBeenCalled());
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  result.rerender(<QueryClientProvider client={result.client}><PromotionMessagePopup deferred={false} eventRequest={1} onOpenChange={result.onOpen} /></QueryClientProvider>);
  await screen.findByRole("dialog", { name: "Member announcement" });
  fireEvent.click(screen.getByRole("button", { name: "Close promotion message" }));
  result.rerender(<QueryClientProvider client={result.client}><PromotionMessagePopup deferred={false} eventRequest={2} onOpenChange={result.onOpen} /></QueryClientProvider>);
  await screen.findByRole("dialog", { name: "Member announcement" });
 });
 it("opens the chosen announcement once and follows the configured page", async () => {
  const result = mount(); await screen.findByRole("dialog", { name: "Member announcement" }); expect(screen.getByRole("link")).toHaveAttribute("href", "/deposit"); expect(result.onOpen).toHaveBeenCalledWith(true); fireEvent.click(screen.getByRole("button", { name: "Close promotion message" })); expect(result.onOpen).toHaveBeenLastCalledWith(false); expect(window.sessionStorage.getItem("promotion_message_seen_1000000")).toBe("1");
 });
 it("does not show disabled announcements", async () => { calls.load.mockResolvedValue([{ ...message, enabled: false }]); mount(); await waitFor(() => expect(calls.load).toHaveBeenCalled(), { timeout: 2000 }); expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); });
 it("waits until the reward popup closes", async () => {
  const result = mount(true); await waitFor(() => expect(calls.load).toHaveBeenCalled(), { timeout: 2000 }); expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); result.rerender(<QueryClientProvider client={result.client}><PromotionMessagePopup deferred={false} onOpenChange={result.onOpen} /></QueryClientProvider>); await screen.findByRole("dialog", { name: "Member announcement" });
 });
 it("shows again after the next successful login request", async () => {
  window.sessionStorage.setItem("promotion_message_seen_1000000", "1"); window.sessionStorage.setItem("promotion_message_requested", "1"); mount(); await screen.findByRole("dialog", { name: "Member announcement" }); expect(window.sessionStorage.getItem("promotion_message_requested")).toBeNull();
 });
});
