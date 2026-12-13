import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPayment, parseLgResponse, PAYMENT_TIMEOUT_MS } from "./payment-request";

afterEach(() => vi.unstubAllGlobals());
describe("payment request recovery", () => {
  it("bounds waiting to 20 seconds", () => { expect(PAYMENT_TIMEOUT_MS).toBe(20000); });
  it("aborts a stalled provider once without retrying", async () => {
    const fetchMock = vi.fn((_url, init: RequestInit) => new Promise((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchPayment("https://example.com", { method: "POST" }, 10)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("accepts BOM-prefixed successful HTTPS checkout responses", () => {
    expect(parseLgResponse('\uFEFF{"status":1,"data":{"pay_url":"https://checkout.example.com/pay"}}', true).payUrl).toBe("https://checkout.example.com/pay");
  });
  it("rejects unsafe redirect protocols and HTTP errors", () => {
    expect(parseLgResponse('{"status":1,"data":{"pay_url":"javascript:alert(1)"}}', true).payUrl).toBe("");
    expect(parseLgResponse('{"status":1,"data":{"pay_url":"https://checkout.example.com"}}', false).payUrl).toBe("");
  });
});