import { requireMigrationAdmin } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getSearchConsoleReport = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        siteUrl: z.string().optional(),
        days: z.number().int().min(7).max(90).default(28),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { buildReport } = await import("./search-console.server");
    const { SITE_ORIGIN } = await import("./seo");
    try {
      return await buildReport(`${SITE_ORIGIN}/`, data.siteUrl, data.days);
    } catch (e) {
      return { status: "error" as const, message: (parseMigrationValue0(e)).message };
    }
  });

export const inspectSearchConsoleUrl = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z
      .object({
        password: z.string(),
        siteUrl: z.string().optional(),
        url: z.string().url(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { inspectUrl } = await import("./search-console.server");
    const { SITE_ORIGIN } = await import("./seo");
    try {
      return await inspectUrl(`${SITE_ORIGIN}/`, data.siteUrl, data.url);
    } catch (e) {
      return { status: "error" as const, message: (parseMigrationValue1(e)).message };
    }
  });

function parseMigrationValue0(input: unknown): Error {
  
  if (!migrationScoped11(input)) throw new Error("Invalid imported data");
  return input;
}

function parseMigrationValue1(input: unknown): Error {
  
  if (!migrationScoped12(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped11(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }

function migrationScoped12(value: unknown): value is Error { return (migrationRecord(value) && typeof value["name"] === "string" && typeof value["message"] === "string" && (value["stack"] === undefined || typeof value["stack"] === "string") && (value["cause"] === undefined || true)); }
