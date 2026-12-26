// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, expect, it } from "vitest";

let db: PGlite;
// Boot the isolated database in the fixture hook, not the business-rule test.
beforeEach(async () => { db = new PGlite(); await db.waitReady; });
afterEach(async () => { await db.close(); });
it("counts only the caller's credited deposits and verified wagers, never pending deposits", async () => {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '00000000-0000-4000-8000-000000000001'::uuid $$;
    CREATE TABLE deposit_orders(user_id uuid,credited boolean,status text,paid_money numeric,amount numeric);
    CREATE TABLE verified_turnover_events(user_id uuid,stake numeric);
    INSERT INTO deposit_orders VALUES ('00000000-0000-4000-8000-000000000001',true,'paid',2000,2000),('00000000-0000-4000-8000-000000000001',false,'pending',9000,9000),('00000000-0000-4000-8000-000000000002',true,'paid',5000,5000);
    INSERT INTO verified_turnover_events VALUES ('00000000-0000-4000-8000-000000000001',1000),('00000000-0000-4000-8000-000000000002',6000);`);
    await db.exec(readFileSync("drizzle/migrations/0024_configurable_vip_levels.sql", "utf8"));
    const result = await db.query<{ totals: { deposit: number; bet: number } }>("SELECT my_vip_totals() AS totals");
    expect(result.rows[0]?.totals).toEqual({ deposit: 2000, bet: 1000 });
    const initial = await db.query<{ enabled: boolean; levels: unknown[] }>("SELECT enabled,levels FROM vip_control");
    expect(initial.rows[0]).toEqual({ enabled: false, levels: [] });
});
it("blocks members from reading the VIP rules table directly", async () => {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '00000000-0000-4000-8000-000000000001'::uuid $$;
    CREATE TABLE deposit_orders(user_id uuid,credited boolean,status text,paid_money numeric,amount numeric);
    CREATE TABLE verified_turnover_events(user_id uuid,stake numeric);`);
    await db.exec(readFileSync("drizzle/migrations/0024_configurable_vip_levels.sql", "utf8"));
    await db.exec(readFileSync("drizzle/migrations/0025_restrict_vip_control_reads.sql", "utf8"));
    const policies = await db.query("SELECT 1 FROM pg_policies WHERE tablename = 'vip_control'");
    expect(policies.rows).toHaveLength(0);
    await db.exec("SET ROLE authenticated");
    await expect(db.query("SELECT enabled FROM vip_control")).rejects.toThrow(/permission denied/);
    await db.exec("RESET ROLE; SET ROLE anon");
    await expect(db.query("SELECT enabled FROM vip_control")).rejects.toThrow(/permission denied/);
});
