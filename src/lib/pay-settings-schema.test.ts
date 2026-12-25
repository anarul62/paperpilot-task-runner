import { describe, expect, it } from "vitest";
import { paySettingsSchema } from "./pay-settings-schema";

const positions = ["order_nagad", "order_bkash", "order_sm_nagad", "order_sm_bkash"];

describe("gateway settings validation", () => {
  it("saves AstroPay credentials and activation with existing zero positions", () => {
    const input = {
      password: "test-panel-session",
      provider: "astropay",
      gateway_enabled: true,
      astro_merchant_key: "test-merchant",
      astro_secret_key: "test-secret",
      ...Object.fromEntries(positions.map((key) => [key, 0])),
    };
    expect(paySettingsSchema.parse(input)).toEqual(input);
  });

  it.each(positions)("keeps %s within the integer range 0–99", (key) => {
    for (const value of [0, 1, 99]) {
      expect(paySettingsSchema.safeParse({ password: "test", [key]: value }).success).toBe(true);
    }
    for (const value of [-1, 0.5, 100]) {
      expect(paySettingsSchema.safeParse({ password: "test", [key]: value }).success).toBe(false);
    }
  });
});