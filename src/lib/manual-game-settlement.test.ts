import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const userId = "11111111-1111-4111-8111-111111111111";
const uid = "1000001";
const round = "11655";
const result = z.object({ result: z.string(), balance: z.coerce.number().optional() });

async function verified(serial: string, bet: number, win: number, maxMultiplier = 1.05) {
  const { rows } = await db.query("SELECT public.settle_verified_round_event($1,$2,$3,$4,$5,$6,$7,$8) AS value", [
    uid, serial, "802", [round], bet, win, "BDT", maxMultiplier,
  ]);
  return result.parse(z.object({ value: z.unknown() }).parse(rows[0]).value);
}

describe("manual game callback settlement", () => {
  beforeAll(async () => {
    await db.exec(`
      CREATE TABLE public.app_accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, uid text UNIQUE NOT NULL,
        phone text NOT NULL DEFAULT '', balance numeric NOT NULL DEFAULT 0,
        demo boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.game_bet_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, phone text NOT NULL DEFAULT '',
        game_code text NOT NULL DEFAULT '', bet_amount numeric NOT NULL DEFAULT 0, win_amount numeric NOT NULL DEFAULT 0,
        profit_loss numeric NOT NULL DEFAULT 0, balance_before numeric NOT NULL DEFAULT 0,
        balance_after numeric NOT NULL DEFAULT 0, serial_number text, game_round text NOT NULL DEFAULT '',
        currency_code text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.site_games (game_id text PRIMARY KEY, category text NOT NULL);
      CREATE TABLE public.turnover_contributions (category text PRIMARY KEY, percentage numeric NOT NULL DEFAULT 0);
      CREATE TABLE public.verified_turnover_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, provider text NOT NULL,
        event_id text NOT NULL, category text NOT NULL, stake numeric NOT NULL,
        currency_code text NOT NULL DEFAULT 'BDT', occurred_at timestamptz NOT NULL,
        UNIQUE(provider, event_id)
      );
    `);
    const migration = await readFile("drizzle/migrations/0034_add_manual_game_callback_settlement.sql", "utf8");
    await db.exec(migration.split("\n").filter((line) => !/^(REVOKE|GRANT)\s/.test(line.trim())).join("\n"));
    await db.query("INSERT INTO public.app_accounts(user_id,uid,phone,balance) VALUES ($1,$2,$3,100)", [userId, uid, "8801700000000"]);
    await db.query("INSERT INTO public.site_games(game_id,category) VALUES ('802','slots')");
    await db.query("INSERT INTO public.turnover_contributions(category,percentage) VALUES ('slots',100)");
  });
  afterAll(() => db.close());

  it("settles one verified bet and one matching cashout, then rejects duplicates and excess", async () => {
    expect(await verified("bet-1", 10, 0)).toEqual({ result: "settled", balance: 90 });
    expect(await verified("bet-1", 10, 0)).toEqual({ result: "duplicate", balance: 90 });
    expect(await verified("win-1", 0, 10.5)).toEqual({ result: "settled", balance: 100.5 });
    expect(await verified("win-1", 0, 10.5)).toEqual({ result: "duplicate", balance: 100.5 });
    expect(await verified("win-too-large", 0, 1000)).toEqual({ result: "unverified", balance: 100.5 });
    expect(await verified("bet-too-large", 1000, 0)).toEqual({ result: "insufficient", balance: 100.5 });
    const { rows } = await db.query("SELECT COUNT(*)::int AS count FROM public.game_bet_logs");
    expect(z.object({ count: z.number() }).parse(rows[0]).count).toBe(2);
    const claims = await db.query("SELECT COUNT(*)::int AS count FROM public.manual_game_bet_claims");
    expect(z.object({ count: z.number() }).parse(claims.rows[0]).count).toBe(1);
  });

  it("does not let a demo-only event settle a real member account", async () => {
    const { rows } = await db.query("SELECT public.settle_manual_game_event($1,'demo-key-required','802','',1,0,'BDT',true) AS value", [uid]);
    expect(result.parse(z.object({ value: z.unknown() }).parse(rows[0]).value)).toEqual({ result: "key_required", balance: 100.5 });
  });
});
