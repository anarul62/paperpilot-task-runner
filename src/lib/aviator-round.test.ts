import { describe, expect, it } from "vitest";
import { checkAviatorRound } from "./aviator-round.server";

const startedAt = "2026-12-31T13:00:25.035+00:00";
const startedMs = Date.parse(startedAt);
const object = (entries: Record<string, unknown>) => ({ t: 10, p: { k: Object.keys(entries), v: Object.values(entries) } });
const number = (value: number) => ({ t: 0, s: value });
const string = (value: string) => ({ t: 1, s: value });
const neverFetch: typeof fetch = async () => { throw new Error("must not fetch"); };

function response(value: unknown) {
  return new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("Aviator public round verification", () => {
  it("decodes the game server response and caps the multiplier at the crash point", async () => {
    const current = object({ result: object({
      round: object({ id: number(11655), crash_point: number(12.77), started_at: string(startedAt), duration_ms: number(29733) }),
      serverNow: number(startedMs + 10_000),
    }) });
    const history = object({ result: { t: 9, a: [object({ id: number(11654), crash: number(2.22), at: string(startedAt) })] } });
    const fetcher: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.includes("90481334")) return response(current);
      if (url.includes("107c805b")) return response(history);
      return response({});
    };
    const currentProof = await checkAviatorRound("https://aviator-roundhouse.lovable.app", "11655", fetcher);
    if (!currentProof || currentProof === "unsupported") throw new Error("the live round must be verifiable");
    expect(currentProof.rounds).toEqual(["11655"]);
    expect(currentProof.maxMultiplier).toBeGreaterThan(1);
    expect(currentProof.maxMultiplier).toBeLessThanOrEqual(12.77);
    const historyProof = await checkAviatorRound("https://aviator-roundhouse.lovable.app", "11654", fetcher);
    expect(historyProof).toEqual({ rounds: ["11654"], maxMultiplier: 2.22 });
  });

  it("reports a game that publishes no round data as unsupported, and an outage as unknown", async () => {
    expect(await checkAviatorRound("https://mines.example", "1", async () => new Response("<html></html>"))).toBe("unsupported");
    expect(await checkAviatorRound("https://mines.example", "1", async () => new Response("", { status: 502 }))).toBeNull();
  });

  it("refuses an insecure or local game origin", async () => {
    expect(await checkAviatorRound("http://localhost:8080", "1", neverFetch)).toBeNull();
    expect(await checkAviatorRound("https://127.0.0.1", "1", neverFetch)).toBeNull();
  });
});
