import { describe, expect, it } from "vitest";
import { gatewayDraftSchema, gatewayIntegrationBrief } from "./gateway-developer-guide";

describe("gateway integration brief", () => {
  it("keeps multiple gateways and their selected pay types separate", () => {
    expect(gatewayIntegrationBrief("gateway-one", "jazzcash")).toContain("/api/public/pay/gateway-one/notify");
    expect(gatewayIntegrationBrief("gateway-two", "bkash")).toContain("Pay Type: bkash");
    expect(gatewayIntegrationBrief("gateway-two", "bkash")).not.toContain("gateway-one");
  });
  it("rejects unsafe route names and unsupported pay types", () => {
    expect(gatewayDraftSchema.safeParse({ slug: "../../admin", method: "jazzcash" }).success).toBe(false);
    expect(gatewayDraftSchema.safeParse({ slug: "valid-gateway", method: "unknown" }).success).toBe(false);
  });
});