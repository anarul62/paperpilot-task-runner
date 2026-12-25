import { describe, expect, it } from "vitest";
import { vipControlSchema, vipLevel, vipProgress } from "./vip";
describe("administrator-defined VIP levels", () => {
  const control = { enabled: true, version: 0, levels: [{ level: 1, deposit: 2000, bet: 1000 }, { level: 2, deposit: 5000, bet: 3000 }] };
  it("requires both configured deposit and bet totals", () => {
    expect(vipLevel(control, { deposit: 2000, bet: 999 })).toBe(0);
    expect(vipLevel(control, { deposit: 1999, bet: 1000 })).toBe(0);
    expect(vipLevel(control, { deposit: 2000, bet: 1000 })).toBe(1);
  });
  it("uses highest eligible level and honours administrator on/off", () => {
    expect(vipLevel(control, { deposit: 5000, bet: 3000 })).toBe(2);
    expect(vipLevel({ ...control, enabled: false }, { deposit: 5000, bet: 3000 })).toBe(0);
  });
  it("rejects duplicate and negative level settings", () => {
    expect(vipControlSchema.safeParse({ ...control, levels: [control.levels[0], control.levels[0]] }).success).toBe(false);
    expect(vipControlSchema.safeParse({ ...control, levels: [{ level: 1, deposit: -1, bet: 0 }] }).success).toBe(false);
  });
  it("caps progress and permits a zero requirement", () => {
    expect(vipProgress(2000, 1000)).toBe(50);
    expect(vipProgress(2000, 3000)).toBe(100);
    expect(vipProgress(0, 0)).toBe(100);
  });
});
