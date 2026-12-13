import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./user-data", () => ({
  getCurrentAccount: () => ({ phone: "test-member", demo: true, balance: 100 }),
  getDeposits: () => [{ status: "success", amount: 1000 }],
  getWallet: () => "test-wallet",
  isDemoAccount: () => true,
}));

import { canClaim, claimCard } from "./reward-cards";

afterEach(() => vi.restoreAllMocks());

describe("reward settlement boundary", () => {
  it("never authorizes a client reward from demo flags, deposits or wallet data", () => {
    expect(canClaim()).toBe(false);
  });
  it("does not draw or persist a prize without verified server settlement", () => {
    const draw = vi.spyOn(Math, "random");
    const persist = vi.spyOn(Storage.prototype, "setItem");
    expect(claimCard()).toEqual({ ok: false });
    expect(draw).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
  });
});
