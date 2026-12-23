import { describe, expect, it } from "vitest";
import { parsePkGateways } from "./pk-gateways.server";

describe("Pakistan deposit settings", () => {
  it.each([undefined, null, {}, [], { jazzcash: null, easypaisa: {} }])("opens unconfigured settings safely: %j", raw => {
    const config = parsePkGateways(raw);
    expect(config.jazzcash.mode).toBe("manual");
    expect(config.easypaisa.mode).toBe("manual");
    expect(config.boompay.apiKey).toBe("");
  });
  it("preserves each configured mode and provider field", () => {
    const config = parsePkGateways({ jazzcash: { mode: "boompay" }, easypaisa: { mode: "karopay" }, boompay: { chJazzcash: "205", mchId: "merchant" } });
    expect(config.jazzcash.mode).toBe("boompay");
    expect(config.easypaisa.mode).toBe("karopay");
    expect(config.boompay.chJazzcash).toBe("205");
    expect(config.boompay.mchId).toBe("merchant");
  });
  it("falls back only for invalid modes without discarding valid fields", () => {
    const config = parsePkGateways({ jazzcash: { mode: "invalid" }, easypaisa: { mode: "starpago" }, starpago: { appId: "retained" } });
    expect(config.jazzcash.mode).toBe("manual");
    expect(config.easypaisa.mode).toBe("starpago");
    expect(config.starpago.appId).toBe("retained");
  });
});