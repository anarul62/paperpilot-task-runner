import { beforeEach, describe, expect, it, vi } from "vitest";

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

const input = { phone: "member", gameId: "manual-test", origin: "https://site.example" };
beforeEach(() => {
  state.game = { launch_url: "", locked: false };
  state.config = { game_launch_url: "", api_get_game_url: "", api_key: "", api_secret_key: "", api_exit_url: "" };
  state.findAccount.mockReset().mockResolvedValue({ uid: "1000001", phone: "member", balance: 42 });
  state.provider.mockReset();
});
describe("manual game navigation without payment authority", () => {
  it("opens the administrator's manual link without a game signing secret or API call", async () => {
    state.game.launch_url = "https://game.example/play?mode=demo";
    state.config.api_key = "test-key"; state.config.api_get_game_url = "https://provider.example/launch";
    const result = await buildLaunchUrl(input);
    expect(result.url).toBe("https://game.example/play?mode=demo");
    expect(result.balance).toBe(42);
    expect(state.provider).not.toHaveBeenCalled();
    for (const key of ["token", "balance", "member_account", "callback_url"]) {
      expect(new URL(result.url).searchParams.has(key)).toBe(false);
    }
  });
  it("opens the configured global manual link", async () => {
    state.config.game_launch_url = "https://game.example/global";
    await expect(buildLaunchUrl(input)).resolves.toMatchObject({ url: "https://game.example/global" });
  });
  it("opens slug-resolved manual games even without a provider game code", async () => {
    await expect(buildLaunchUrl({ ...input, gameId: "", game: { launch_url: "https://game.example/slug", locked: false } }))
      .resolves.toMatchObject({ url: "https://game.example/slug" });
  });
  it("retains the existing built-in game mapping as navigation only", async () => {
    const result = await buildLaunchUrl({ ...input, gameId: "802" });
    expect(result.url).toBe("https://aviator.rdxclub1.com/");
    expect(new URL(result.url).searchParams.has("token")).toBe(false);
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
