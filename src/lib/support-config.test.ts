import { describe, expect, it } from "vitest";
import { DEFAULT_SUPPORT_CONFIG, countSupport, resolveSupportConfig } from "./support-config";

describe("support config", () => {
  it("falls back to defaults on invalid data", () => {
    expect(resolveSupportConfig("{bad")).toBe(DEFAULT_SUPPORT_CONFIG);
    expect(resolveSupportConfig(JSON.stringify({ welcome: "x", options: [] }))).toBe(DEFAULT_SUPPORT_CONFIG);
  });
  it("counts unread deposit/withdraw members and all members who messaged", () => {
    const c = countSupport([
      { uid: "1", sender: "user", topic: "deposit", read_by_admin: false },
      { uid: "1", sender: "user", topic: "deposit", read_by_admin: false },
      { uid: "2", sender: "user", topic: "withdraw", read_by_admin: true },
      { uid: "3", sender: "user", topic: "", read_by_admin: false },
      { uid: "4", sender: "admin", topic: "deposit", read_by_admin: false },
    ]);
    expect(c).toEqual({ deposit: 1, withdraw: 0, members: 3 });
  });
});
