import { describe, expect, it } from "vitest";
import { gamingApiPayload, isGamingApi, launchProviderGame, providerLaunchPayload, providerLaunchResult } from "./game-provider.server";

const input = {
  endpoint: "https://provider.example/functions/v1/game-api",
  apiKey: "test-only-credential",
  memberId: "123456789",
  gameId: "royal-fishing",
  balance: 542.1,
  returnUrl: "https://site.example/",
};

describe("game provider protocols", () => {
  it("sends the uploaded provider's exact launch fields without a currency override", () => {
    expect(providerLaunchPayload(input)).toEqual({
      action: "game_launch", api_key: "test-only-credential", member_id: "123456789",
      game_uid: "royal-fishing", credit_amount: "542.1", return_url: "https://site.example/",
      platform: "desktop", language: "en",
    });
  });
  it("preserves the casinoapi token protocol", () => {
    expect(providerLaunchPayload({ ...input, endpoint: "https://casinoapi.example/launch" })).toEqual({
      token: "test-only-credential", user_id: "123456789", balance: 542.1,
      game_uid: "royal-fishing", language: "en", return: "https://site.example/",
    });
  });
  it.each([
    { data: { payload: { game_launch_url: "https://game.example/" } } },
    { data: { game_launch_url: "https://game.example/" } },
    { code: 0, data: { url: "https://game.example/" } },
    { payload: { game_launch_url: "https://game.example/" } },
  ])("reads each documented launch response", (response) => {
    expect(providerLaunchResult(response)).toEqual({ url: "https://game.example/" });
  });
  it("rejects unsafe URLs and provider failures", () => {
    expect(providerLaunchResult({ data: { url: "javascript:alert(1)" } }).url).toBeUndefined();
    expect(providerLaunchResult({ code: 10025, msg: "Insufficient GGR", data: { url: "https://game.example/" } })).toEqual({ error: "Insufficient GGR" });
  });
  it("posts the new contract and reads back the returned game URL", async () => {
    let sent: unknown;
    const request: typeof fetch = async (_url, init) => {
      sent = JSON.parse(migrationText(init?.body));
      return Response.json({ data: { payload: { game_launch_url: "https://game.example/play" } } });
    };
    await expect(launchProviderGame(input, request)).resolves.toBe("https://game.example/play");
    expect(sent).toEqual(providerLaunchPayload(input));
  });
});
describe("GamingAPI protocol", () => {
  const g = { ...input, endpoint: "https://apigaming.shop/v1/launch", apiKey: "DXk", secret: "sec", memberId: "100001", gameId: "3978", balance: 100 };
  it("signs api_key|user_id|game_uid|balance|ts with HMAC-SHA256", async () => {
    const p = await gamingApiPayload(g, 1_700_000_000_000);
    const { createHmac } = await import("node:crypto");
    expect(p.sig).toBe(createHmac("sha256", "sec").update("DXk|100001|3978|100|1700000000").digest("hex"));
    expect(p.api_key).toBe("DXk");
    expect(p.user_id).toBe("100001");
  });
  it("sends form-encoded fields and reads the game URL", async () => {
    let body = "", type = "";
    const request: typeof fetch = async (_u, init) => {
      body = migrationText(init?.body); type = String((parseMigrationValue0(init?.headers))["Content-Type"]);
      return Response.json({ ok: true, url: "https://game.example/x" });
    };
    await expect(launchProviderGame(g, request)).resolves.toBe("https://game.example/x");
    expect(type).toBe("application/x-www-form-urlencoded");
    expect(new URLSearchParams(body).get("game_uid")).toBe("3978");
  });
  it("does not affect other providers", () => {
    expect(isGamingApi("https://casinoapi.example/launch")).toBe(false);
    expect(isGamingApi("https://provider.example/functions/v1/game-api")).toBe(false);
  });
});

import { normalizeLaunchEndpoint } from "./game-provider.server";
describe("casinoapi endpoint", () => {
  it("adds /launch to base path", () => {
    expect(normalizeLaunchEndpoint("https://casinoapi.shop/api/public/v1")).toBe("https://casinoapi.shop/api/public/v1/launch");
  });
  it("sends JSON (not form) to casinoapi /v1/launch", () => {
    expect(isGamingApi("https://casinoapi.shop/api/public/v1/launch")).toBe(false);
  });
});

function parseMigrationValue0(input: unknown): Record<string, string> {
  
  if (!migrationScoped17(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped17(value: unknown): value is Record<string, string> { return (migrationRecord(value) && Object.values(value).every((entry0: unknown) => typeof entry0 === "string")); }

function migrationText(value: unknown): string { return typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
