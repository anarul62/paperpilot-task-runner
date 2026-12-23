import { describe, expect, it } from "vitest";
import { missingPaymentTypes } from "./payment-type-defaults";

describe("archive payment types", () => {
  it("restores all eight missing deposit methods", () => {
    expect(missingPaymentTypes([]).map(row => row.code)).toEqual(["nagad", "bkash", "sm-nagad", "sm-bkash", "usdt", "bep20", "jazzcash", "easypaisa"]);
  });
  it("never overwrites configured, disabled or deleted methods", () => {
    expect(missingPaymentTypes(["nagad", "bkash", "jazzcash"]).map(row => row.code)).toEqual(["sm-nagad", "sm-bkash", "usdt", "bep20", "easypaisa"]);
  });
  it("keeps unconfigured Pakistan and crypto methods disabled", () => {
    expect(missingPaymentTypes(["nagad", "bkash", "sm-nagad", "sm-bkash"]).every(row => !row.active)).toBe(true);
  });
});