import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

describe("private per-domain license storage", () => {
  it("keeps keys isolated by domain and denies members and visitors", async () => {
    const db = new PGlite();
    try {
      await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
      await db.exec(readFileSync("drizzle/migrations/0027_domain_license_activation.sql", "utf8"));
      await db.exec("SET ROLE service_role; INSERT INTO public.domain_license_activations(domain,license_key) VALUES ('one.example','one-test-key'), ('two.example','two-test-key');");
      const saved = await db.query<{ license_key: string }>("SELECT license_key FROM public.domain_license_activations WHERE domain='one.example'");
      expect(saved.rows).toEqual([{ license_key: "one-test-key" }]);
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`RESET ROLE; SET ROLE ${role};`);
        await expect(db.query("SELECT license_key FROM public.domain_license_activations")).rejects.toThrow(/permission denied/);
        await expect(db.exec("UPDATE public.domain_license_activations SET license_key='tampered' WHERE domain='one.example'")).rejects.toThrow(/permission denied/);
      }
      await db.exec("RESET ROLE; SET ROLE service_role;");
      expect((await db.query<{ license_key: string }>("SELECT license_key FROM public.domain_license_activations WHERE domain='one.example'")).rows)
        .toEqual([{ license_key: "one-test-key" }]);
    } finally { await db.close(); }
  });
});