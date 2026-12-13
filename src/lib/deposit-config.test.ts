import { describe, expect, it } from "vitest";
import { parseDepositConfig, selectDepositChannel, depositConfigSchema } from "./deposit-config";

describe("deposit channel configuration", () => {
  it("routes Bangladesh channels to separate gateways", () => {
    const config = parseDepositConfig({});
    config.bkash.channels = config.bkash.channels.map((c, i) => ({ ...c, provider: i === 0 ? "lgpay" : "astropay" }));
    expect(selectDepositChannel(config, "bkash", "1").provider).toBe("lgpay");
    expect(selectDepositChannel(config, "bkash", "2").provider).toBe("astropay");
  });
  it("routes Pakistani channels independently", () => {
    const config = parseDepositConfig({});
    config.jazzcash.channels = config.jazzcash.channels.map(c => ({ ...c, provider: "boompay" }));
    config.easypaisa.channels = config.easypaisa.channels.map(c => ({ ...c, provider: "karopay" }));
    expect(selectDepositChannel(config, "jazzcash", "1").provider).toBe("boompay");
    expect(selectDepositChannel(config, "easypaisa", "1").provider).toBe("karopay");
  });
  it("persists edited displayed amounts per method", () => {
    const config = parseDepositConfig({});
    config.nagad.amounts = [600, 1200, 4000];
    expect(parseDepositConfig(config).nagad.amounts).toEqual([600, 1200, 4000]);
    expect(parseDepositConfig(config).bkash.amounts[0]).toBe(500);
  });
  it("rejects disabled channels instead of using a different gateway", () => {
    const config = parseDepositConfig({});
    config.bkash.channels = config.bkash.channels.map((c, i) => ({ ...c, enabled: i !== 0 }));
    expect(() => selectDepositChannel(config, "bkash", "1")).toThrow();
  });
  it("rejects gateways from the wrong country", () => {
    const config = parseDepositConfig({});
    config.nagad.channels = config.nagad.channels.map(c => ({ ...c, provider: "karopay" }));
    expect(depositConfigSchema.safeParse(config).success).toBe(false);
  });
});
import { normalizeAstroStatus } from "./astropay.server";
describe("astropay status", () => {
  it("treats SUCCESS text and 10 as paid", () => {
    expect(normalizeAstroStatus("SUCCESS")).toBe(10);
    expect(normalizeAstroStatus(10)).toBe(10);
    expect(normalizeAstroStatus("1")).toBe(1);
    expect(normalizeAstroStatus("FAILED")).toBe(9);
  });
});
