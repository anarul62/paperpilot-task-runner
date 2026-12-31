import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMigrationAdmin } from "./migration-access";
import { parseWinnerUpload, rankedWinners, winnerRowsSchema } from "./recent-winners";

export const getRecentWinners = createServerFn({ method: "GET" }).handler(async () => {
  const { readPublicWinners } = await import("./recent-winners-public.server");
  const saved = await readPublicWinners();
  return { rows: saved.rows, leaders: rankedWinners(saved.rows) };
});
export const getAdminRecentWinners = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input)).handler(async ({ context }) => {
  const { assertPromotionPermission } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  const { readRecentWinners } = await import("./recent-winners.server");
  return readRecentWinners();
});
export const saveRecentWinners = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string(), version: z.number().int().nonnegative(), rows: winnerRowsSchema }).parse(input)).handler(async ({ data, context }) => {
  const { assertPromotionPermission } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  const { writeRecentWinners } = await import("./recent-winners.server");
  return writeRecentWinners(data.rows, data.version);
});
export const uploadRecentWinners = createServerFn({ method: "POST" }).middleware([requireMigrationAdmin]).inputValidator((input: unknown) => z.object({ password: z.string(), version: z.number().int().nonnegative(), json: z.string().max(1024 * 1024) }).parse(input)).handler(async ({ data, context }) => {
  const { assertPromotionPermission } = await import("./promotion-message.server");
  await assertPromotionPermission(context.userId);
  const { writeRecentWinners } = await import("./recent-winners.server");
  return writeRecentWinners(parseWinnerUpload(data.json), data.version);
});
