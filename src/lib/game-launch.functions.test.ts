import { describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  user: {}, admin: {},
  registrations: [] as { middleware: unknown[]; handler: (args: {
    data: { phone: string; gameId: string; origin: string; slug: string };
    context: { userId: string; account: { phone: string } };
  }) => Promise<unknown> }[],
  build: vi.fn().mockResolvedValue({ url: "https://game.example/", balance: 0 }),
  fetchGames: vi.fn().mockResolvedValue([{ id: "abcdef12-0000", name: "Manual", game_id: "", launch_url: "https://game.example/", locked: false }]),
}));
vi.mock("./migration-access", () => ({ requireMigrationUser: state.user, requireMigrationAdmin: state.admin }));
vi.mock("./game-launch.server", () => ({ buildLaunchUrl: state.build }));
vi.mock("./site.server", () => ({ fetchGames: state.fetchGames }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const registration = { middleware: [] as unknown[] };
  const builder = {
    middleware: (middleware: unknown[]) => { registration.middleware = middleware; return builder; },
    inputValidator: () => builder,
    handler: (handler: typeof state.registrations[number]["handler"]) => { state.registrations.push({ ...registration, handler }); return {}; },
  };
  return builder;
} }));
import "./game-launch.functions";
describe("manual game entry points", () => {
  it.each([0, 3])("requires verified member ownership on entry %s", (index) => {
    expect(state.registrations[index]?.middleware).toEqual([state.user]);
  });
  it.each([0, 3])("derives the launch identity from authenticated context on entry %s", async (index) => {
    state.build.mockClear();
    const registration = state.registrations[index];
    if (!registration) throw new Error("Missing game handler");
    await registration.handler({
      data: { phone: "untrusted-browser-phone", gameId: "manual", slug: "manual-abcdef12", origin: "https://site.example" },
      context: { userId: "verified-owner", account: { phone: "verified-member" } },
    });
    expect(state.build).toHaveBeenCalledWith(expect.objectContaining({ phone: "verified-member", userId: "verified-owner" }));
  });
});
