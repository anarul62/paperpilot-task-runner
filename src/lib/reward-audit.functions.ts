import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireMigrationAdmin } from "./migration-access";
import { rewardAuditFilterSchema } from "./reward-audit";

export const loadRewardAudit = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((input: unknown) => z.object({
    password: z.string().max(300),
    filters: rewardAuditFilterSchema,
  }).parse(input))
  .handler(async ({ context, data }) => {
    const { readRewardAudit } = await import("./reward-audit.server");
    return readRewardAudit(context.userId, data.filters);
  });