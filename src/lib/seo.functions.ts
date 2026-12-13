import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public: used by route loaders (SSR/prerender safe, no auth needed). */
export const getPageSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ path: z.string().max(120) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { fetchPageSeo, fetchSeoKeywords } = await import("./seo.server");
      const { fetchBranding } = await import("./branding.server");
      const [row, siteKeywords, siteName] = await Promise.all([
        fetchPageSeo(data.path),
        fetchSeoKeywords().catch(() => ""),
        fetchBranding().then((b) => b.siteName).catch(() => ""),
      ]);
      if (!row) return siteKeywords || siteName ? { site_keywords: siteKeywords, site_name: siteName } : null;
      return { ...row, site_keywords: siteKeywords, site_name: siteName };
    } catch {
      return null;
    }
  });

/** Public: dynamic content page lookup for admin-created paths. */
export const getDynamicPage = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ path: z.string().max(120) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { fetchPageRow } = await import("./seo.server");
      return await fetchPageRow(data.path);
    } catch {
      return null;
    }
  });

export const listPageSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { fetchAllPageSeo, fetchSeoEnabled, fetchSeoKeywords } = await import("./seo.server");
    assertAdmin(data.password);
    const [rows, seoEnabled, siteKeywords] = await Promise.all([
      fetchAllPageSeo(),
      fetchSeoEnabled(),
      fetchSeoKeywords().catch(() => ""),
    ]);
    return { rows, seoEnabled, siteKeywords };
  });

export const setSeoMasterSwitch = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), enabled: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { setSeoEnabled } = await import("./seo.server");
    assertAdmin(data.password);
    return setSeoEnabled(data.enabled);
  });

/** Site-wide Google search tags (admin managed). */
export const setSiteSeoKeywords = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), keywords: z.string().max(2000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { setSeoKeywords } = await import("./seo.server");
    assertAdmin(data.password);
    return setSeoKeywords(data.keywords.trim());
  });

export const savePageSeoEntry = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        path: z.string().min(1).max(120),
        label: z.string().max(80).default(""),
        title: z.string().max(120).default(""),
        description: z.string().max(320).default(""),
        image_url: z.string().max(600).default(""),
        enabled: z.boolean().default(true),
        heading: z.string().max(160).default(""),
        content: z.string().max(20000).default(""),
        keywords: z.string().max(1000).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { savePageSeo } = await import("./seo.server");
    const { password, ...row } = data;
    assertAdmin(password);
    return savePageSeo(row);
  });

export const deletePageSeoEntry = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({ password: z.string(), path: z.string().min(1).max(120) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    const { deletePageSeo } = await import("./seo.server");
    assertAdmin(data.password);
    return deletePageSeo(data.path);
  });
