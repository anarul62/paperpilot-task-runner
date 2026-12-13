import { requireMigrationAdmin, requireProviderSetup } from "./migration-access";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import type { PkGateways } from "./pk-gateways.server";

export type { PkGateways };

export const getPkGatewaysAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { loadPkGateways } = await import("./pk-gateways.server");
    return loadPkGateways();
  });

const mode = z.enum(["manual", "boompay", "starpago", "karopay"]);
const s = z.string().trim().max(300);
export const savePkGatewaysAdmin = createServerFn({ method: "POST" })
  .middleware([requireMigrationAdmin])
  .inputValidator((d: unknown) =>
    z.object({
      password: z.string(),
      cfg: z.object({
        jazzcash: z.object({ mode }),
        easypaisa: z.object({ mode }),
        boompay: z.object({ mchId: s, apiKey: s, apiUrl: s, chEasypaisa: s, chJazzcash: s }),
        starpago: z.object({ appId: s, appSecret: s, apiUrl: s }),
        karopay: z.object({ appId: s, signKey: s, apiUrl: s }),
      }),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertAdmin } = await import("./lgpay.server");
    assertAdmin(data.password);
    const { savePkGateways, loadPkGateways } = await import("./pk-gateways.server");
    await savePkGateways(data.cfg);
    return loadPkGateways();
  });

/** Public: starts a JazzCash/Easypaisa gateway payment and returns the pay page link. */
export const createPkPayOrder = createServerFn({ method: "POST" })
  .middleware([requireProviderSetup])
  .inputValidator((d: unknown) =>
    z.object({
      method: z.enum(["jazzcash", "easypaisa"]),
      amount: z.number().min(1).max(10000000),
      phone: z.string().min(1).max(40),
      uid: z.string().max(40).default(""),
      channelId: z.string().max(40).optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { createPkOrder } = await import("./pk-gateways.server");
    const origin = new URL(getRequest().url).origin;
    try {
      return { ...(await createPkOrder({ ...data, origin })), error: null as string | null };
    } catch (e) {
      return { orderSn: "", payUrl: "", error: e instanceof Error ? e.message : "failed" };
    }
  });
