import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { LanguageContext } from "@/lib/i18n/context";
const calls = vi.hoisted(() => ({ save: vi.fn(), upload: vi.fn(), currency: vi.fn() }));
vi.mock("@/lib/branding.functions", () => ({
  getBranding: () => Promise.resolve({ siteName: "Existing Site", noticeText: "Existing notice", logoUrl: "", iconUrl: "", splashUrl: "", navBarUrl: "", banners: [], languages: "bn,en" }),
  saveWebsiteSettings: calls.save, uploadWebsiteImage: calls.upload, saveSiteCurrency: calls.currency,
}));
vi.mock("@/lib/admin-data", () => ({ adminPass: () => "test-panel-session" }));
vi.mock("./AdminWebsiteColors", () => ({ AdminWebsiteColors: () => <button>Theme colors action</button> }));
vi.mock("./GoogleLoginCard", () => ({ GoogleLoginCard: () => <button>Google settings action</button> }));
vi.mock("./AdminPromotionMessage", () => ({ AdminPromotionMessage: () => <button>Promotion settings action</button> }));
vi.mock("./AdminRecentWinners", () => ({ AdminRecentWinners: () => <button>Recent winners settings action</button> }));
import { AdminWebsite } from "./AdminWebsite";

async function mount(search = "") {
  const root = createRootRoute();
  const route = createRoute({ getParentRoute: () => root, path: "/jdckkenffiejdnekcneei", validateSearch: z.object({ websiteSection: z.string().optional() }), component: AdminWebsite });
  const router = createRouter({ routeTree: root.addChildren([route]), history: createMemoryHistory({ initialEntries: [`/jdckkenffiejdnekcneei${search}`] }) });
  await router.load();
  await act(async () => { render(<LanguageContext.Provider value={{ language: "en", setLanguage: () => {}, currency: "৳", available: ["en", "bn"] }}><QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider></LanguageContext.Provider>); });
  return router;
}
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); calls.save.mockImplementation(({ data }) => Promise.resolve(data)); });
describe("Website Settings section dashboard", () => {
  it("opens every named section separately and returns to the compact dashboard", async () => {
    const router = await mount();
    const navigation = await screen.findByRole("navigation", { name: "Website settings sections" });
    const links = Array.from(navigation.querySelectorAll("a"));
    expect(links).toHaveLength(18);
    expect(screen.queryByRole("button", { name: "SAVE NAME" })).not.toBeInTheDocument();
    for (const link of links) {
      const name = link.textContent ?? "";
      fireEvent.click(screen.getByRole("link", { name }));
      await screen.findByRole("link", { name: "All Website Settings" });
      expect(screen.queryByRole("navigation", { name: "Website settings sections" })).not.toBeInTheDocument();
      expect(router.state.location.search).toHaveProperty("websiteSection");
      fireEvent.click(screen.getByRole("link", { name: "All Website Settings" }));
      await screen.findByRole("navigation", { name: "Website settings sections" });
    }
  });
  it("keeps unsaved input when switching sections and uses the existing save action", async () => {
    await mount();
    fireEvent.click(await screen.findByRole("link", { name: "Site Name" }));
    const input = await screen.findByRole("textbox");
    fireEvent.change(input, { target: { value: "Owner updated name" } });
    fireEvent.click(screen.getByRole("link", { name: "All Website Settings" }));
    fireEvent.click(await screen.findByRole("link", { name: "Notice / Announcement" }));
    await screen.findByRole("button", { name: "SAVE NOTICE" });
    expect(screen.queryByRole("button", { name: "SAVE NAME" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "All Website Settings" }));
    fireEvent.click(await screen.findByRole("link", { name: "Site Name" }));
    expect(await screen.findByRole("textbox")).toHaveValue("Owner updated name");
    fireEvent.click(screen.getByRole("button", { name: "SAVE NAME" }));
    await waitFor(() => expect(calls.save).toHaveBeenCalledWith({ data: expect.objectContaining({ password: "test-panel-session", siteName: "Owner updated name", noticeText: "Existing notice" }) }));
  });
  it("restores a selected section from its URL and falls back for an unknown section", async () => {
    const router = await mount('?websiteSection="promotion"');
    expect(await screen.findByRole("button", { name: "Promotion settings action" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Google settings action" })).not.toBeInTheDocument();
    await act(async () => { await router.navigate({ to: "/jdckkenffiejdnekcneei", search: { websiteSection: "unknown" } }); });
    expect(await screen.findByRole("navigation", { name: "Website settings sections" })).toBeVisible();
  });
});
