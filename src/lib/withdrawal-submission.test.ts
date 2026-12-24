import { describe, expect, it } from "vitest";
import { confirmPendingWithdrawal, withdrawalSubmissionError } from "./withdrawal-submission";

describe("confirmed withdrawal requests", () => {
  it("never confirms a rejected provider request", async () => {
    await expect(confirmPendingWithdrawal(() => Promise.reject(new Error("Provider setup required")))).rejects.toThrow("Provider setup required");
    expect(withdrawalSubmissionError(new Error("Provider setup required"))).toContain("ব্যালেন্স বদলানো হয়নি");
  });
  it("does not turn browser-selected success or an incomplete response into a pending request", async () => {
    await expect(confirmPendingWithdrawal(() => Promise.resolve({ status: "success" }))).rejects.toThrow("অনুরোধ নিশ্চিত হয়নি");
  });
  it("confirms only an actual pending record returned by the server", async () => {
    const row = await confirmPendingWithdrawal(() => Promise.resolve({ id: "00000000-0000-4000-8000-000000000001", order_sn: "W-10000", status: "pending" }));
    expect(row.status).toBe("pending");
  });
});