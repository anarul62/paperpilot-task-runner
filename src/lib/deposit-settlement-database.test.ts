// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

const SETUP = `CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE app_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE, phone text UNIQUE, balance numeric DEFAULT 0, demo boolean DEFAULT false, updated_at timestamptz);
CREATE TABLE deposit_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_sn text UNIQUE, phone text, user_id uuid, amount numeric, status text DEFAULT 'pending', credited boolean DEFAULT false, paid_money numeric, paid_at timestamptz, callback_msg text);
INSERT INTO app_accounts(user_id, phone, balance, demo) VALUES ('00000000-0000-4000-8000-000000000001','017',40,false),('00000000-0000-4000-8000-000000000002','018',5,true);
INSERT INTO deposit_orders(order_sn, phone, amount) VALUES ('A1','017',500),('D1','018',500),('X1','099',500);`;

it("credits a confirmed deposit exactly once and keeps other wallet credits", async () => {
  const db = new PGlite();
  try {
    await db.exec(SETUP);
    await db.exec(readFileSync("drizzle/migrations/0026_atomic_deposit_settlement.sql", "utf8"));
    const settle = async (sn: string) => (await db.query<{ r: { result: string } }>("SELECT settle_deposit_order($1, 500, 'utr 1') AS r", [sn])).rows[0]?.r.result;
    expect(await settle("A1")).toBe("credited");
    // Another credit (such as a reward) lands between two callbacks for the same order.
    await db.exec("UPDATE app_accounts SET balance = balance + 10 WHERE phone = '017'");
    expect(await settle("A1")).toBe("already_credited");
    const account = await db.query<{ balance: string }>("SELECT balance FROM app_accounts WHERE phone = '017'");
    expect(Number(account.rows[0]?.balance)).toBe(550);
    const order = await db.query("SELECT status, credited, user_id, callback_msg FROM deposit_orders WHERE order_sn = 'A1'");
    expect(order.rows[0]).toEqual({ status: "paid", credited: true, user_id: "00000000-0000-4000-8000-000000000001", callback_msg: "utr 1" });

    expect(await settle("D1")).toBe("demo_account");
    expect(await settle("X1")).toBe("no_account");
    expect(await settle("NOPE")).toBe("missing");
    const untouched = await db.query("SELECT status, credited FROM deposit_orders WHERE order_sn IN ('D1','X1')");
    expect(untouched.rows).toEqual([{ status: "pending", credited: false }, { status: "pending", credited: false }]);

    await db.exec("SET ROLE authenticated");
    await expect(db.query("SELECT settle_deposit_order('A1')")).rejects.toThrow(/permission denied/);
  } finally { await db.close(); }
}, 30000);
