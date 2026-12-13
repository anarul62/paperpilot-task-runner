import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: verification tokens for the <head> of every page. */
export const getVerificationTokens = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { fetchGsc, parseVerificationTokens } = await import("./gsc.server");
    return parseVerificationTokens((await fetchGsc()).metaTags);
  } catch {
    return [] as string[];
  }
});

export const getGscSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { fetchGsc } = await import("./gsc.server");
    return fetchGsc(true);
  });

const fileName = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_\-.]{3,80}\.(html|xml|txt)$/, "ফাইলের নাম যেমন google123abc.html")
  .refine((n) => !["sitemap.xml", "robots.txt"].includes(n.toLowerCase()), "এই নাম ব্যবহার করা যাবে না");

export const saveGscSettings = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        metaTags: z.string().max(4000),
        domain: z.string().trim().max(120),
        files: z.array(z.object({ name: fileName, content: z.string().max(20000) })).max(10),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_config")
      .upsert({ id: "default", gsc_meta_tags: data.metaTags, site_domain: data.domain, gsc_files: data.files });
    if (error) throw new Error(error.message);
    const { clearGscCache } = await import("./gsc.server");
    clearGscCache();
    return { ok: true };
  });
