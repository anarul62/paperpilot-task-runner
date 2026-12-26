import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

describe("website theme persistence and access", () => {
  it("allows public theme reads, refuses public writes and preserves versioned saved selections", async () => {
    const db = new PGlite();
    try {
      await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
      await db.exec(readFileSync("drizzle/migrations/0029_website_theme_settings.sql", "utf8"));
      await db.exec(readFileSync("drizzle/migrations/0030_restrict_website_theme_writes.sql", "utf8"));
      for (const role of ["anon", "authenticated"]) {
        await db.exec(`RESET ROLE; SET ROLE ${role};`);
        expect((await db.query("SELECT id,version FROM public.website_theme_settings")).rows).toEqual([{ id: "default", version: 0 }]);
        await expect(db.exec("UPDATE public.website_theme_settings SET theme='{}' WHERE id='default'")).rejects.toThrow(/permission denied/);
      }
      await db.exec("RESET ROLE; SET ROLE service_role;");
      await db.exec("UPDATE public.website_theme_settings SET theme='{\"presetId\":\"sample-30\",\"enabled\":true}',version=version+1 WHERE id='default' AND version=0;");
      const configuration = { presetId: "sample-30", enabled: true, authBackground: "/api/public/branding/owned.webp", pages: { deposit: { mode: "default" }, account: { mode: "custom", theme: { presetId: "sample-02" } } } };
      await db.query("UPDATE public.website_theme_settings SET theme=$1 WHERE id='default' AND version=1", [JSON.stringify(configuration)]);
      // A stale window must not silently overwrite a newer selection.
      await db.exec("UPDATE public.website_theme_settings SET theme='{\"presetId\":\"sample-01\"}',version=version+1 WHERE id='default' AND version=0;");
      const saved = await db.query("SELECT theme,version FROM public.website_theme_settings WHERE id='default'");
      expect(saved.rows).toEqual([{ theme: configuration, version: 1 }]);
      await db.exec("UPDATE public.website_theme_settings SET theme='{\"presetId\":\"default\",\"enabled\":false}',version=version+1 WHERE id='default' AND version=1;");
      expect((await db.query("SELECT theme,version FROM public.website_theme_settings WHERE id='default'")).rows).toEqual([{ theme: { presetId: "default", enabled: false }, version: 2 }]);
    } finally { await db.close(); }
  });
});
