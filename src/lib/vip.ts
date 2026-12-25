import { z } from "zod";
export const vipLevelSchema = z.object({
  level: z.number().int().min(1).max(50),
  deposit: z.number().min(0).max(1e12),
  bet: z.number().min(0).max(1e12),
});
export const vipControlSchema = z.object({
  enabled: z.boolean(),
  levels: z.array(vipLevelSchema).max(50).refine((rows) => new Set(rows.map((row) => row.level)).size === rows.length, "Duplicate VIP levels are not allowed"),
  version: z.number().int().min(0),
});
export const vipTotalsSchema = z.object({ deposit: z.number().min(0), bet: z.number().min(0) });
export type VipControl = z.infer<typeof vipControlSchema>;
export function vipLevel(control: VipControl, totals: z.infer<typeof vipTotalsSchema>) {
  if (!control.enabled) return 0;
  return control.levels.reduce((level, rule) => totals.deposit >= rule.deposit && totals.bet >= rule.bet ? Math.max(level, rule.level) : level, 0);
}
export function vipProgress(target: number, total: number) {
  return target <= 0 ? 100 : Math.min(100, Math.max(0, total / target * 100));
}
