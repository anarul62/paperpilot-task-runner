import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  game: { launch_url: "", locked: false },
  config: { game_launch_url: "", api_get_game_url: "", api_key: "", api_secret_key: "", api_exit_url: "" },
  findAccount: vi.fn(), provider: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    const query = { select: () => query, eq: () => query, limit: () => query,
      maybeSingle: async () => ({ data: table === "site_games" ? state.game : state.config, error: null }) };
    return query;
  },
} }));
vi.mock("./accounts.server", () => ({ findAccountRow: state.findAccount }));
vi.mock("./game-provider.server", () => ({ launchProviderGame: state.provider }));
import { buildLaunchUrl, manualGameUrl } from "./game-launch.server";

const input = { userId: "owner-id", phone: "member", gameId: "manual-test", origin: "https://site.example" };
beforeEach(() => {
  vi.stubEnv("GAME_TOKEN_SECRET", "test-key-not-a-real-key");
  state.game = { launch_url: "", locked: false };
  state.config = { game_launch_url: "", api_get_game_url: "", api_key: "", api_secret_key: "", api_exit_url: "" };
  state.findAccount.mockReset().mockResolvedValue({ uid: "1000001", phone: "member", balance: 42 });
  state.provider.mockReset();
});
afterEach(() => vi.unstubAllEnvs());
describe("manual game launch with read-only balance authority", () => {
  it("opens the administrator's manual link with a read-only balance token and no API call", async () => {
    state.game.launch_url = "https://game.example/play?mode=demo";
    state.config.api_key = "test-key"; state.config.api_get_game_url = "https://provider.example/launch";
    const result = await buildLaunchUrl(input);
    expect(new URL(result.url).pathname).toBe("/play");
    expect(new URL(result.url).searchParams.get("mode")).toBe("demo");
    expect(result.balance).toBe(42);
    expect(state.provider).not.toHaveBeenCalled();
    for (const key of ["token", "balance", "member_account", "callback_url"]) {
      expect(new URL(result.url).searchParams.has(key)).toBe(true);
    }
  });
  it("opens the configured global manual link", async () => {
    state.config.game_launch_url = "https://game.example/global";
    expect(new URL((await buildLaunchUrl(input)).url).pathname).toBe("/global");
  });
  it("opens slug-resolved manual games even without a provider game code", async () => {
    expect(new URL((await buildLaunchUrl({ ...input, gameId: "", game: { launch_url: "https://game.example/slug", locked: false } })).url).pathname).toBe("/slug");
  });
  it("retains the existing built-in game mapping with a balance handshake", async () => {
    const result = await buildLaunchUrl({ ...input, gameId: "802" });
    expect(new URL(result.url).origin).toBe("https://aviator.rdxclub1.com");
    expect(new URL(result.url).searchParams.has("token")).toBe(true);
  });
  it("blocks locked games on both lookup paths", async () => {
    state.game = { launch_url: "https://game.example/", locked: true };
    await expect(buildLaunchUrl(input)).rejects.toThrow("লক");
    await expect(buildLaunchUrl({ ...input, game: state.game })).rejects.toThrow("লক");
  });
  it("keeps unverified API games disabled before contacting the provider", async () => {
    state.config.api_key = "test-key"; state.config.api_get_game_url = "https://provider.example/launch";
    await expect(buildLaunchUrl(input)).rejects.toThrow("provider setup and verification are required");
    expect(state.provider).not.toHaveBeenCalled();
  });
  it("reports missing configuration instead of opening an unrelated default website", async () => {
    await expect(buildLaunchUrl(input)).rejects.toThrow("গেম লিংক সেট করা নেই");
  });
  it("does not launch when the verified member account is missing", async () => {
    state.findAccount.mockResolvedValue(null);
    await expect(buildLaunchUrl(input)).rejects.toThrow("অ্যাকাউন্ট পাওয়া যায়নি");
  });
  it.each(["javascript:alert(1)", "data:text/html,test", "https://user:pass@game.example/", "https://site.example/play", "https://www.site.example/"])("rejects unsafe or self-reloading links: %s", (url) => {
      expect(() => manualGameUrl(url, input.origin)).toThrow();
    });
});

import { gameLaunchCode } from "./game-slug";
describe("manual game numeric search codes", () => {
  it("preserves numeric and string game identifiers", () => {
    expect(gameLaunchCode(802)).toBe("802");
    expect(gameLaunchCode("802")).toBe("802");
    expect(gameLaunchCode("manual-code")).toBe("manual-code");
  });
  it("rejects invalid search values", () => {
    expect(gameLaunchCode(undefined)).toBe("");
    expect(gameLaunchCode({})).toBe("");
    expect(gameLaunchCode(Number.NaN)).toBe("");
  });
});
