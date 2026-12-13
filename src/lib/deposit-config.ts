import { z } from "zod";

export const DEPOSIT_METHODS = ["bkash", "nagad", "jazzcash", "easypaisa", "sm-bkash", "sm-nagad", "usdt", "bep20"] as const;
export type DepositMethod = typeof DEPOSIT_METHODS[number];
export const BD_PROVIDERS = ["default", "lgpay", "astropay", "gopay"] as const;
export const PK_PROVIDERS = ["default", "boompay", "starpago", "karopay"] as const;
export const DEFAULT_AMOUNTS = [500, 1000, 2000, 5000, 8000, 10000, 20000, 30000];
const providerSchema = z.enum(["default", "lgpay", "astropay", "gopay", "boompay", "starpago", "karopay"]);
export const channelSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(40),
  enabled: z.boolean(),
  provider: providerSchema,
});
export const methodConfigSchema = z.object({
  amounts: z.array(z.number().int().positive().max(100000000)).min(1).max(20),
  channels: z.array(channelSchema).min(1).max(10),
}).superRefine((value, ctx) => {
  if (new Set(value.channels.map(c => c.id)).size !== value.channels.length) ctx.addIssue({ code: "custom", message: "Duplicate channel" });
  if (!value.channels.some(c => c.enabled)) ctx.addIssue({ code: "custom", message: "Enable at least one channel" });
  if (new Set(value.amounts).size !== value.amounts.length) ctx.addIssue({ code: "custom", message: "Duplicate amount" });
});
export const depositConfigSchema = z.object({ bkash: methodConfigSchema, nagad: methodConfigSchema, jazzcash: methodConfigSchema, easypaisa: methodConfigSchema, "sm-bkash": methodConfigSchema, "sm-nagad": methodConfigSchema, usdt: methodConfigSchema, bep20: methodConfigSchema }).superRefine((value, ctx) => {
  for (const method of DEPOSIT_METHODS) {
    const allowed: readonly string[] = method === "bkash" || method === "nagad" ? BD_PROVIDERS : method === "jazzcash" || method === "easypaisa" ? PK_PROVIDERS : ["default"];
    if (value[method].channels.some(c => !allowed.includes(c.provider))) ctx.addIssue({ code: "custom", path: [method], message: "Gateway does not support this method" });
  }
});
export type DepositConfig = z.infer<typeof depositConfigSchema>;
export type DepositChannel = z.infer<typeof channelSchema>;

export function parseDepositConfig(raw: unknown): DepositConfig {
  const obj = raw && typeof raw === "object" ? parseMigrationValue0(raw) : {};
  const config = Object.fromEntries(DEPOSIT_METHODS.map(method => {
    const parsed = methodConfigSchema.safeParse(obj[method]);
    return [method, parsed.success ? parsed.data : {
      amounts: [...DEFAULT_AMOUNTS],
      channels: Array.from({ length: 3 }, (_, i) => ({ id: String(i + 1), label: `Channel ${i + 1}`, enabled: true, provider: "default" as const })),
    }];
  }));
  return depositConfigSchema.parse(config);
}

/** Only server-stored routing is trusted. A missing ID means the first active channel. */
export function selectDepositChannel(config: DepositConfig, method: DepositMethod, id?: string) {
  const channels = config[method].channels.filter(c => c.enabled);
  const channel = id ? channels.find(c => c.id === id) : channels[0];
  if (!channel) throw new Error("এই পেমেন্ট চ্যানেল বন্ধ আছে — অন্য চ্যানেল বেছে নিন");
  return channel;
}
function parseMigrationValue0(input: unknown): Record<string, unknown> {
  
  if (!migrationScoped16(input)) throw new Error("Invalid imported data");
  return input;
}

function migrationRecord(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === "object" && !Array.isArray(value); }

function migrationScoped16(value: unknown): value is Record<string, unknown> { return (migrationRecord(value)); }
