// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
let db: PGlite;
const uid = "00000000-0000-4000-8000-000000000101";
const other = "00000000-0000-4000-8000-000000000102";
const item = { id: "personal", enabled: true, title: "Personal", image_url: "https://example.com/one.png", destination: "", target_uid: "1234567", show_login: true, show_event: true, position: 0 };
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.user_id',true),'')::uuid $$;
    CREATE TABLE public.app_accounts(user_id uuid,uid text);
    CREATE TABLE public.promotion_message_settings(id text,enabled boolean,title text,image_url text,destination text);
    INSERT INTO public.promotion_message_settings VALUES('default',true,'Original','https://example.com/original.png','');
    INSERT INTO public.app_accounts VALUES('${uid}','1234567'),('${other}','7654321');`);
  for (const file of ["0016_multiple_targeted_promotion_announcements.sql", "0017_optimize_promotion_member_policy.sql"]) await db.exec(readFileSync(`drizzle/migrations/${file}`, "utf8"));
}, 30000);
afterAll(async () => { if (db) await db.close(); });
describe("promotion persistence and private member visibility", () => {
 it("preserves the prior announcement during migration", async () => {
  const result = await db.query<{ title: string }>("SELECT title FROM public.promotion_announcements WHERE id='default'");
  expect(result.rows[0]?.title).toBe("Original");
 });
 it("saves multiple images and resolves the target UID to account ownership", async () => {
  await db.query("SELECT public.save_promotion_announcements($1::jsonb)", [JSON.stringify([item, { ...item, id: "global", target_uid: "", title: "Global" }])]);
  const result = await db.query<{ target_user_id: string }>("SELECT target_user_id FROM public.promotion_announcements WHERE id='personal'");
  expect(result.rows[0]?.target_user_id).toBe(uid);
  const rows = await db.query("SELECT id FROM public.promotion_announcements"); expect(rows.rows).toHaveLength(2);
 });
 it("does not expose another member's targeted image through RLS", async () => {
  await db.exec(`SET ROLE authenticated; SELECT set_config('test.user_id','${other}',false);`);
  try {
    const result = await db.query<{ id: string }>("SELECT id FROM public.promotion_announcements ORDER BY id");
    expect(result.rows.map((row) => row.id)).toEqual(["global"]);
    await db.exec(`SELECT set_config('test.user_id','${uid}',false)`);
    const owner = await db.query("SELECT id FROM public.promotion_announcements"); expect(owner.rows).toHaveLength(2);
    await expect(db.query("SELECT public.save_promotion_announcements('[]'::jsonb)")).rejects.toThrow("permission denied");
  } finally { await db.exec("RESET ROLE"); }
 });
 it("rejects an unknown UID atomically without removing existing images", async () => {
  await expect(db.query("SELECT public.save_promotion_announcements($1::jsonb)", [JSON.stringify([{ ...item, title: "Should roll back" }, { ...item, id: "invalid", target_uid: "9999999" }])])).rejects.toThrow("Member UID not found");
  const result = await db.query<{ title: string }>("SELECT title FROM public.promotion_announcements WHERE id='personal'");
  expect(result.rows[0]?.title).toBe("Personal");
 });
});
