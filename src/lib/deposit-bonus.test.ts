import { describe, expect, it } from "vitest";
import { depositBonusSchema, parseDepositConfig, quoteDepositBonus } from "./deposit-config";

describe("deposit bonus preview configuration", () => {
  it("keeps old settings and starts with no bonus", () => {
    const config = parseDepositConfig({});
    expect(config.bkash.bonus.enabled).toBe(false);
    expect(quoteDepositBonus(config.bkash.bonus, 1000, true)).toBe(0);
    expect(config.bkash.amounts[0]).toBe(500);
  });
  it("persists different bonuses per payment method without replacing channels", () => {
    const config = parseDepositConfig({});
    config.bkash.bonus = depositBonusSchema.parse({ enabled: true, value: 10 });
    const reopened = parseDepositConfig(config);
    expect(reopened.bkash.bonus.value).toBe(10);
    expect(reopened.nagad.bonus.enabled).toBe(false);
    expect(reopened.bkash.channels).toEqual(config.bkash.channels);
  });
  it("only quotes a selected enabled promotion at its minimum and applies its cap", () => {
    const bonus = depositBonusSchema.parse({ enabled: true, value: 10, minimum: 500, maximumBonus: 100 });
    expect(quoteDepositBonus(bonus, 1000, false)).toBe(0);
    expect(quoteDepositBonus(bonus, 499, true)).toBe(0);
    expect(quoteDepositBonus(bonus, 500, true)).toBe(50);
    expect(quoteDepositBonus(bonus, 2000, true)).toBe(100);
  });
  it("quotes fixed amounts and rejects invalid financial configuration", () => {
    const bonus = depositBonusSchema.parse({ enabled: true, kind: "fixed", value: 75 });
    expect(quoteDepositBonus(bonus, 1000, true)).toBe(75);
    expect(quoteDepositBonus(bonus, Infinity, true)).toBe(0);
    expect(depositBonusSchema.safeParse({ enabled: true, value: 0 }).success).toBe(false);
    expect(depositBonusSchema.safeParse({ value: 101 }).success).toBe(false);
    expect(depositBonusSchema.safeParse({ minimum: -1 }).success).toBe(false);
  });
});
